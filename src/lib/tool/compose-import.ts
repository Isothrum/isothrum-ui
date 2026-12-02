import { LAN_BEHAVIOR, MACHINE_W, type CableEdge, type Draft, type LabNode, type LanNode, type MachineNode } from "./model";
import type { Engine } from "./engine";

/**
 * A Compose file drawn as a lab. Isoloom's own import reads the file (`import_compose_json` in
 * the engine): each of its networks is a LAN, each service a container in its LAN; a service on
 * several networks sits under the LANs, cabled to each.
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
const PAD = 40;
const STEP = MACHINE_W + 60;
const LAN_H = 260;

/** The lab a reading draws: LANs in a row, their machines inside, the ones on several LANs under them. */
export function composeLab(imported: Imported): Draft {
  const inside = (net: string) => imported.machines.filter((m) => m.networks.length === 1 && m.networks[0] === net);
  const between = imported.machines.filter((m) => m.networks.length !== 1);
  const used = imported.networks.filter((n) => imported.machines.some((m) => m.networks.includes(n.name)));
  let x = 0;
  const lans: LanNode[] = used.map((n) => {
    const w = Math.max(300, PAD * 2 + Math.max(1, inside(n.name).length) * STEP - 60);
    const lan: LanNode = { ...LAN_BEHAVIOR, id: `l-${n.name}`, type: "lan", position: { x, y: 0 }, width: w, height: LAN_H, data: { name: n.name, cidr: n.cidr, internet: n.internet } };
    x += w + GAP;
    return lan;
  });
  const total = Math.max(0, x - GAP);
  const node = (m: Imported["machines"][number], position: { x: number; y: number }): MachineNode => ({
    id: `m-${m.name}`,
    type: "machine",
    position,
    data: { name: m.name, kind: "container", icon: m.ports.length ? "server" : "container", image: m.image || `${m.name}:latest`, os: "", provision: "", ports: m.ports.join(", "), access: false },
  });
  const housed = lans.flatMap((l) => inside(l.data.name).map((m, i) => node(m, { x: l.position.x + PAD + i * STEP, y: 100 })));
  const start = (total - (between.length * STEP - 60)) / 2;
  const outside = between.map((m, i) => node(m, { x: start + i * STEP, y: LAN_H + 110 }));
  const edges: CableEdge[] = between.flatMap((m) =>
    m.networks.map((net, i) => ({ id: `c-${m.name}-${net}`, type: "cable", source: `m-${m.name}`, sourceHandle: "top", target: `l-${net}`, targetHandle: "bottom", data: { aPort: `eth${String(i)}`, bPort: "" } })),
  );
  const nodes: LabNode[] = [...lans, ...housed, ...outside];
  return { name: imported.name, nodes, edges };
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
