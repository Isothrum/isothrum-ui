import type { Engine } from "./engine";
import { hubAt, nearestFree, portsFor, toPort } from "./hub-layout";
import { MACHINE_W, SWITCH_PORTS, switchWidth, type CableEdge, type Draft, type LabNode, type MachineNode } from "./model";

/**
 * A Compose file drawn as a lab. Isoloom's own import reads the file (`import_compose_json` in
 * the engine): each of its networks is a hub, each service a container cabled to a port of its
 * network's hub; a service on several networks stands over the hubs, cabled to each.
 */

/** What the engine makes of a Compose file (`Imported` in isoloom-wasm). */
export interface Imported {
  ok: boolean;
  error: string | null;
  name: string;
  yaml: string;
  networks: { name: string; cidr: string; internet: boolean }[];
  machines: { name: string; image: string; build: string | null; ports: number[]; networks: string[] }[];
  notes: { at: string; kind: string; text: string }[];
}

/** A Compose file by its name: `compose.yaml`, `docker-compose.yml`, `compose.prod.yml`... */
export const isComposeFile = (name: string): boolean => /^(docker-)?compose(\.[\w-]+)*\.ya?ml$/i.test(name);

/** The engine's reading of a Compose file; a crash becomes a reading that says so. */
export function importCompose(engine: Engine, text: string, name: string, source: string): Imported {
  try {
    return JSON.parse(engine.import_compose_json(text, name, source)) as Imported;
  } catch (e) {
    return { ok: false, error: String(e), name, yaml: "", networks: [], machines: [], notes: [] };
  }
}

const GAP = 80;
const STEP = MACHINE_W + 30;
/** How far under a hub's top its machines hang, and how far over it the machines on several networks stand. */
const BELOW = 190;
const ABOVE = -230;

type Service = Imported["machines"][number];

/** A network's hub and the services only on it, with the room they take in the row of hubs. */
interface Slot {
  net: Imported["networks"][number];
  own: Service[];
  /** Its ports: one per service on the network, eight at least. */
  ports: number;
  /** Where its hub is. */
  x: number;
  /** The ports (from 1) taken so far. */
  taken: Set<number>;
}

/** The networks that have a service, side by side: each as wide as its hub or its row of machines, whichever is wider. */
function slotsOf(imported: Imported): Slot[] {
  let left = 0;
  return imported.networks
    .filter((n) => imported.machines.some((m) => m.networks.includes(n.name)))
    .map((net) => {
      const members = imported.machines.filter((m) => m.networks.includes(net.name));
      const own = members.filter((m) => m.networks.length === 1);
      const ports = Math.max(SWITCH_PORTS, members.length);
      const room = Math.max(switchWidth(ports), own.length * STEP - 30);
      const slot: Slot = { net, own, ports, x: left + (room - switchWidth(ports)) / 2, taken: new Set() };
      left += room + GAP;
      return slot;
    });
}

/**
 * The lab a reading draws: a hub per network in a row, the services on one network hanging under
 * its hub, each cabled to the port over it, and the services on several networks standing over
 * the hubs, a cable down to a port of each.
 */
export function composeLab(imported: Imported): Draft {
  const slots = slotsOf(imported);
  const node = (m: Service, position: { x: number; y: number }): MachineNode => ({
    id: `m-${m.name}`,
    type: "machine",
    position,
    data: { name: m.name, kind: "container", icon: m.ports.length ? "server" : "container", image: m.image || `${m.name}:latest`, os: "", provision: "", ports: m.ports.join(", "), access: false },
  });
  const hubs = slots.map((s) => hubAt(`h-${s.net.name}`, { x: s.x, y: 0 }, s.net, s.ports));
  const machines: MachineNode[] = [];
  const edges: CableEdge[] = [];
  for (const s of slots) {
    portsFor(s.own.length, s.ports, STEP, s.taken).forEach((port, i) => {
      const m = s.own[i];
      const middle = s.x + switchWidth(s.ports) / 2 + (i - (s.own.length - 1) / 2) * STEP;
      machines.push(node(m, { x: middle - MACHINE_W / 2, y: BELOW }));
      edges.push(toPort(`c-${m.name}-${s.net.name}`, `m-${m.name}`, "top", `h-${s.net.name}`, port, "eth0"));
    });
  }
  // A service on several networks stands over the middle of its hubs; one on none (the engine gives it a network) at the row's start.
  const several = imported.machines.filter((m) => m.networks.length !== 1);
  const wanted = several.map((m) => {
    const mine = slots.filter((s) => m.networks.includes(s.net.name));
    return mine.length ? mine.reduce((sum, s) => sum + s.x + switchWidth(s.ports) / 2, 0) / mine.length : 0;
  });
  spread(wanted, STEP).forEach((middle, i) => {
    const m = several[i];
    machines.push(node(m, { x: middle - MACHINE_W / 2, y: ABOVE }));
    slots
      .filter((s) => m.networks.includes(s.net.name))
      .forEach((s, k) => {
        const port = nearestFree(middle - s.x, s.ports, s.taken);
        edges.push(toPort(`c-${m.name}-${s.net.name}`, `m-${m.name}`, "bottom", `h-${s.net.name}`, port, `eth${String(k)}`));
      });
  });
  const nodes: LabNode[] = [...hubs, ...machines];
  return { name: imported.name, nodes, edges };
}

/** Places wanted, in their order, at least `step` apart: each stays where it wants unless the one before is in the way. */
function spread(wanted: number[], step: number): number[] {
  const order = wanted.map((x, i) => ({ x, i })).sort((a, b) => a.x - b.x);
  const out = new Array<number>(wanted.length).fill(0);
  let last = -Infinity;
  for (const { x, i } of order) {
    last = Math.max(x, last + step);
    out[i] = last;
  }
  return out;
}

/** A dropped folder's entry, as browsers give it (`webkitGetAsEntry`). */
interface Entry {
  isFile: boolean;
  isDirectory: boolean;
  name: string;
  file?: (ok: (f: File) => void, no: (e: unknown) => void) => void;
  createReader?: () => { readEntries: (ok: (entries: Entry[]) => void, no: (e: unknown) => void) => void };
}

/** What a drop carries that may hold a Compose file: taken during the event, read after it. */
export interface Dropped {
  files: File[];
  folders: Entry[];
}

/** A drop's files and folders. Call it in the drop handler: the browser empties the drop after it. */
export function droppedOf(transfer: DataTransfer): Dropped {
  const items = [...((transfer as { items?: DataTransferItemList }).items ?? [])];
  const entries = items.flatMap((i) => {
    const entry = (i as unknown as { webkitGetAsEntry?: () => Entry | null }).webkitGetAsEntry?.();
    return entry ? [entry] : [];
  });
  return { files: [...transfer.files], folders: entries.filter((e) => e.isDirectory) };
}

/** Whether a drop may hold a Compose file: one by its name, or a folder to look into. */
export const mayHoldCompose = (d: Dropped): boolean => d.folders.length > 0 || d.files.some((f) => isComposeFile(f.name));

/** The Compose file of a drop and the project's name (its folder's, or none): a file dropped as is, or the one at the top of a dropped folder. */
export async function composeOf(d: Dropped): Promise<{ file: File; project: string | null } | null> {
  const direct = d.files.find((f) => isComposeFile(f.name));
  if (direct) return { file: direct, project: null };
  for (const folder of d.folders) {
    const entries = await new Promise<Entry[]>((ok) => {
      const reader = folder.createReader?.();
      if (reader) reader.readEntries(ok, () => { ok([]); });
      else ok([]);
    });
    const found = entries.find((e) => e.isFile && isComposeFile(e.name));
    const file = found?.file;
    if (found && file) return { file: await new Promise<File>((ok, no) => { file.call(found, ok, no); }), project: folder.name };
  }
  return null;
}
