import { twoVlans } from "./create";
import { atPort, hubAt, toPort } from "./hub-layout";
import { DEFAULT_OS } from "./os";
import { routerPortX, switchPortX, type Draft, type LabNode, type MachineData, type MachineNode, type PortMode } from "./model";

/**
 * The labs the menu loads, as levels: each shows one more thing the editor does, drawn with real
 * devices (a hub is a network, machines hang under it by a cable to a port), and none mixes
 * containers and VMs (Isoloom runs a lab of containers on Docker, one of VMs on Vagrant).
 */

const base = { image: "", os: "", provision: "", ports: "", access: false };

const machine = (id: string, position: { x: number; y: number }, data: MachineData): MachineNode => ({ id, type: "machine", position, data });

/** How far under a hub's or a switch's top its machines hang. */
const BELOW = 190;
/** How far over a hub's or a switch's top a router stands. */
const ABOVE = -170;

/** Where a router goes for its port `port` (from 0) to stand straight over the point `x`. */
const routerOver = (x: number, port: number, y: number) => ({ x: x - routerPortX(port), y });

/** Level 1: one container alone, a web server. It needs no network drawn: the engine gives it one. */
function oneContainer(): Draft {
  const nodes: LabNode[] = [
    machine("m-web", { x: 0, y: 20 }, { ...base, name: "web", kind: "container", icon: "server", image: "nginx:1.27-alpine", ports: "80" }),
  ];
  return { name: "first-container", nodes, edges: [] };
}

/**
 * A hub with two machines cabled to it: `vm`, a workstation and a web server (level 5), else a
 * web server and its database (level 2).
 */
function onOneHub(vm: boolean): Draft {
  const hub = { x: 0, y: 0 };
  const [a, b]: MachineData[] = vm
    ? [
        { ...base, name: "user", kind: "vm", icon: "laptop", os: DEFAULT_OS, access: true },
        { ...base, name: "web", kind: "vm", icon: "monitor", os: DEFAULT_OS, provision: "provision/web.sh", ports: "80" },
      ]
    : [
        { ...base, name: "web", kind: "container", icon: "server", image: "nginx:1.27-alpine", ports: "80" },
        { ...base, name: "db", kind: "container", icon: "server", image: "postgres:16-alpine", ports: "5432" },
      ];
  const nodes: LabNode[] = [
    hubAt("h-lan", hub, { name: "lan", cidr: "10.10.1.0/24" }),
    // Each machine hangs straight under its port.
    machine(`m-${a.name}`, atPort(hub, 3, BELOW), a),
    machine(`m-${b.name}`, atPort(hub, 8, BELOW), b),
  ];
  const edges = [toPort("c-1", `m-${a.name}`, "top", "h-lan", 3, "eth0"), toPort("c-2", `m-${b.name}`, "top", "h-lan", 8, "eth0")];
  return { name: vm ? "vm-lab" : "web-and-db", nodes, edges };
}

/**
 * Two networks joined by a router: an office hub with `user`, a servers hub with `web` and `db`,
 * and over the gap between them a router with a port cabled to each. `vm`: the machines are VMs
 * (level 6), else containers (level 3).
 */
function twoLans(vm: boolean): Draft {
  const server = (name: string, image: string, ports: string): MachineData =>
    vm ? { ...base, name, kind: "vm", icon: "monitor", os: DEFAULT_OS, provision: `provision/${name}.sh`, ports } : { ...base, name, kind: "container", icon: "server", image, ports };
  const user: MachineData = vm ? { ...base, name: "user", kind: "vm", icon: "laptop", os: DEFAULT_OS, access: true } : { ...base, name: "user", kind: "container", icon: "container", image: "alpine:3.20" };
  const office = { x: 0, y: 0 };
  const servers = { x: 420, y: 0 };
  // The router's two ports lean toward the hubs' nearest ports: office's last, servers' first.
  const gap = (office.x + switchPortX(7) + servers.x + switchPortX(0)) / 2;
  const nodes: LabNode[] = [
    hubAt("h-office", office, { name: "office", cidr: "10.10.1.0/24" }),
    hubAt("h-servers", servers, { name: "servers", cidr: "10.10.2.0/24" }),
    machine("m-router", routerOver(gap - (routerPortX(1) - routerPortX(0)) / 2, 0, ABOVE), { ...base, name: "router", kind: "router", icon: "router" }),
    machine("m-user", atPort(office, 4, BELOW), user),
    machine("m-web", atPort(servers, 3, BELOW), server("web", "nginx:1.27-alpine", "80")),
    machine("m-db", atPort(servers, 8, BELOW), server("db", "postgres:16-alpine", "5432")),
  ];
  const edges = [
    toPort("c-1", "m-router", "eth0", "h-office", 8, "eth0"),
    toPort("c-2", "m-router", "eth1", "h-servers", 1, "eth1"),
    toPort("c-3", "m-user", "top", "h-office", 4, "eth0"),
    toPort("c-4", "m-web", "top", "h-servers", 3, "eth0"),
    toPort("c-5", "m-db", "top", "h-servers", 8, "eth0"),
  ];
  return { name: vm ? "office-lab" : "two-lans", nodes, edges };
}

/** The switch with its last port a trunk (it carries every VLAN). */
function withTrunk<T extends { ports: PortMode[] }>(data: T): T {
  return { ...data, ports: data.ports.map((mode, i) => (i === data.ports.length - 1 ? "trunk" : mode)) };
}

/**
 * Level 4: a switch with vlan10 and vlan20, two PCs on vlan10, a server on vlan20, and a router
 * on the trunk (router-on-a-stick: one address on each VLAN). Containers only.
 */
function vlanSwitch(): Draft {
  const sw = { x: 0, y: 0 };
  const nodes: LabNode[] = [
    // The last port is set as the trunk: the router stands over it, its first port plugged into it.
    { id: "s-sw1", type: "switch", position: sw, data: withTrunk({ ...twoVlans(), name: "sw1" }) },
    machine("m-router", routerOver(sw.x + switchPortX(7), 0, ABOVE), { ...base, name: "router", kind: "router", icon: "router" }),
    machine("m-pc1", { x: atPort(sw, 1, BELOW).x - 80, y: BELOW }, { ...base, name: "pc1", kind: "container", icon: "container", image: "alpine:3.20" }),
    machine("m-pc2", atPort(sw, 4, BELOW), { ...base, name: "pc2", kind: "container", icon: "container", image: "alpine:3.20" }),
    machine("m-srv", { x: atPort(sw, 7, BELOW).x + 60, y: BELOW }, { ...base, name: "srv", kind: "container", icon: "server", image: "nginx:1.27-alpine", ports: "80" }),
  ];
  const edges = [
    toPort("c-1", "m-router", "eth0", "s-sw1", 8, "eth0"),
    toPort("c-2", "m-pc1", "top", "s-sw1", 1, "eth0"),
    toPort("c-3", "m-pc2", "top", "s-sw1", 4, "eth0"),
    toPort("c-4", "m-srv", "top", "s-sw1", 7, "eth0"),
  ];
  return { name: "vlan-lab", nodes, edges };
}

/** One example of the ladder: its id (its title in the editor's text) and the lab it loads. */
export interface Example {
  id: "container" | "webDb" | "twoLans" | "vlans" | "vms" | "vmLans";
  /** What its machines are: every one a container, or every one a VM. */
  runs: "container" | "vm";
  make: () => Draft;
}

/** The examples, by level (level 1 first): containers first, then the same kinds of lab with VMs. */
export const EXAMPLES: readonly Example[] = [
  { id: "container", runs: "container", make: oneContainer },
  { id: "webDb", runs: "container", make: () => onOneHub(false) },
  { id: "twoLans", runs: "container", make: () => twoLans(false) },
  { id: "vlans", runs: "container", make: vlanSwitch },
  { id: "vms", runs: "vm", make: () => onOneHub(true) },
  { id: "vmLans", runs: "vm", make: () => twoLans(true) },
];

/** The office lab (level 6): two networks of VMs joined by a router. Kept for hosts that load it. */
export const exampleLab = (): Draft => twoLans(true);

/** The VLAN lab (level 4). Kept for hosts that load it. */
export const vlanExample = vlanSwitch;
