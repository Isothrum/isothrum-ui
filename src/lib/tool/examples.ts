import { twoVlans } from "./create";
import { DEFAULT_OS } from "./os";
import { LAN_BEHAVIOR, MACHINE_W, type CableEdge, type Draft, type LabNode, type LanData, type LanNode, type MachineData, type MachineNode, type PortMode } from "./model";

/**
 * The labs the menu loads, as levels: each shows one more thing the editor does, and none mixes
 * containers and VMs (Isoloom runs a lab of containers on Docker, one of VMs on Vagrant).
 */

const base = { image: "", os: "", provision: "", ports: "", access: false };

const machine = (id: string, position: { x: number; y: number }, data: MachineData): MachineNode => ({ id, type: "machine", position, data });

const lan = (id: string, area: { x: number; y: number; w: number; h: number }, data: LanData): LanNode => ({
  ...LAN_BEHAVIOR,
  id,
  type: "lan",
  position: { x: area.x, y: area.y },
  width: area.w,
  height: area.h,
  data,
});

/** A cable from `source` to `target`, its handles and port labels as [source's, target's]. */
const cable = (id: string, [source, target]: [string, string], [sh, th]: [string, string], [aPort, bPort]: [string, string]): CableEdge => ({
  id,
  type: "cable",
  source,
  sourceHandle: sh,
  target,
  targetHandle: th,
  data: { aPort, bPort },
});

/** Level 1: one container alone, a web server. It needs no LAN drawn: the engine gives it one. */
function oneContainer(): Draft {
  const nodes: LabNode[] = [
    machine("m-web", { x: 0, y: 20 }, { ...base, name: "web", kind: "container", icon: "server", image: "nginx:1.27-alpine", ports: "80" }),
  ];
  return { name: "first-container", nodes, edges: [] };
}

/** Level 2: two containers on one LAN, a web server and its database. */
function webAndDb(): Draft {
  const nodes: LabNode[] = [
    lan("l-lan", { x: -40, y: -40, w: 420, h: 260 }, { name: "lan", cidr: "10.10.1.0/24", internet: true }),
    machine("m-web", { x: 20, y: 60 }, { ...base, name: "web", kind: "container", icon: "server", image: "nginx:1.27-alpine", ports: "80" }),
    machine("m-db", { x: 200, y: 60 }, { ...base, name: "db", kind: "container", icon: "server", image: "postgres:16-alpine", ports: "5432" }),
  ];
  return { name: "web-and-db", nodes, edges: [] };
}

/**
 * Two LANs joined by a router: an office LAN with `user`, a servers LAN with `web` and `db`, and
 * a router on the office LAN's right edge cabled to the servers LAN. `vm`: the machines are VMs
 * (level 6), else containers (level 3).
 */
function twoLans(vm: boolean): Draft {
  const server = (name: string, image: string, ports: string): MachineData =>
    vm ? { ...base, name, kind: "vm", icon: "monitor", os: DEFAULT_OS, provision: `provision/${name}.sh`, ports } : { ...base, name, kind: "container", icon: "server", image, ports };
  const user: MachineData = vm ? { ...base, name: "user", kind: "vm", icon: "laptop", os: DEFAULT_OS, access: true } : { ...base, name: "user", kind: "container", icon: "container", image: "alpine:3.20" };
  const nodes: LabNode[] = [
    // Two LANs of the same height side by side, the router under the gap, a cable up to each.
    lan("l-office", { x: 0, y: 0, w: 300, h: 260 }, { name: "office", cidr: "10.10.1.0/24", internet: true }),
    lan("l-servers", { x: 380, y: 0, w: 420, h: 260 }, { name: "servers", cidr: "10.10.2.0/24", internet: true }),
    machine("m-user", { x: 150 - MACHINE_W / 2, y: 100 }, user),
    machine("m-router", { x: 340 - MACHINE_W / 2, y: 360 }, { ...base, name: "router", kind: "router", icon: "router" }),
    machine("m-web", { x: 440, y: 100 }, server("web", "nginx:1.27-alpine", "80")),
    machine("m-db", { x: 620, y: 100 }, server("db", "postgres:16-alpine", "5432")),
  ];
  const edges = [cable("c-1", ["m-router", "l-office"], ["port", "bottom"], ["eth0", ""]), cable("c-2", ["m-router", "l-servers"], ["port", "bottom"], ["eth1", ""])];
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
  const nodes: LabNode[] = [
    // The last port is set as the trunk: the router plugs into it.
    { id: "s-sw1", type: "switch", position: { x: 40, y: 0 }, data: withTrunk({ ...twoVlans(), name: "sw1" }) },
    machine("m-router", { x: 180, y: -230 }, { ...base, name: "router", kind: "router", icon: "router" }),
    machine("m-pc1", { x: -140, y: 220 }, { ...base, name: "pc1", kind: "container", icon: "container", image: "alpine:3.20" }),
    machine("m-pc2", { x: 40, y: 220 }, { ...base, name: "pc2", kind: "container", icon: "container", image: "alpine:3.20" }),
    machine("m-srv", { x: 300, y: 220 }, { ...base, name: "srv", kind: "container", icon: "server", image: "nginx:1.27-alpine", ports: "80" }),
  ];
  const onSwitch = (id: string, m: string, mh: string, port: string, labels: [string, string]) => cable(id, [m, "s-sw1"], [mh, port], labels);
  const edges = [
    onSwitch("c-1", "m-router", "port", "p8", ["eth0", "8"]),
    onSwitch("c-2", "m-pc1", "top", "p1", ["eth0", "1"]),
    onSwitch("c-3", "m-pc2", "top", "p2", ["eth0", "2"]),
    onSwitch("c-4", "m-srv", "top", "p5", ["eth0", "5"]),
  ];
  return { name: "vlan-lab", nodes, edges };
}

/** Level 5: two VMs on one LAN, a workstation to work from and a web server it reaches. */
function twoVms(): Draft {
  const nodes: LabNode[] = [
    lan("l-lan", { x: -40, y: -40, w: 420, h: 260 }, { name: "lan", cidr: "10.10.1.0/24", internet: true }),
    machine("m-user", { x: 0, y: 40 }, { ...base, name: "user", kind: "vm", icon: "laptop", os: DEFAULT_OS, access: true }),
    machine("m-web", { x: 220, y: 40 }, { ...base, name: "web", kind: "vm", icon: "monitor", os: DEFAULT_OS, provision: "provision/web.sh", ports: "80" }),
  ];
  return { name: "vm-lab", nodes, edges: [] };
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
  { id: "webDb", runs: "container", make: webAndDb },
  { id: "twoLans", runs: "container", make: () => twoLans(false) },
  { id: "vlans", runs: "container", make: vlanSwitch },
  { id: "vms", runs: "vm", make: twoVms },
  { id: "vmLans", runs: "vm", make: () => twoLans(true) },
];

/** The office lab (level 6): two LANs of VMs joined by a router. Kept for hosts that load it. */
export const exampleLab = (): Draft => twoLans(true);

/** The VLAN lab (level 4). Kept for hosts that load it. */
export const vlanExample = vlanSwitch;
