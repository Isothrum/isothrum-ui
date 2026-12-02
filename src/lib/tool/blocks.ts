import { PRESETS, shortcutOf, type Preset } from "./presets";
import type { EditorText } from "./text";

/** The toolbar's blocks: a hub, a switch, a router, a firewall, a machine (container or VM), and the saved devices. */

/** The switch tool's id in the toolbar (devices use their preset ids). */
export const SWITCH_TOOL = "switch";
/** The hub tool's id in the toolbar: a network of its own, machines cabled to its ports. */
export const HUB_TOOL = "hub";
export const NOTE_TOOL = "note";

/** One kind a block places: a preset (a device), the hub tool or the switch tool. */
export interface BlockOption {
  tool: string;
  label: string;
  hint: string;
  preset?: Preset;
  key?: string | null;
  /** The part of the block's list it is in (the machine block: containers, then VMs). */
  section?: string;
}
export interface Block {
  id: string;
  label: string;
  options: BlockOption[];
}

/** What a device runs: its OS (a VM), or its image. */
const runs = (p: Preset) => (p.data.kind === "vm" ? p.data.os : p.data.image);

/** A device's name and hint in the toolbar: the built-in ones by id (the hint, unless the text gives one, is what it runs), a saved one by its name. */
function presetText(p: Preset, t: EditorText): { label: string; hint: string } {
  if (p.group !== "mine") {
    const d = (t.devices as Partial<Record<string, { label: string; hint?: string }>>)[p.id];
    return d ? { label: d.label, hint: d.hint ?? runs(p) } : { label: p.id, hint: "" };
  }
  let what = p.data.image;
  if (p.data.kind === "vm") what = p.data.os;
  else if (p.data.kind === "router") what = t.myDeviceRouter;
  return { label: p.label ?? p.prefix, hint: t.myDevice(what) };
}

/** The blocks of the toolbar, each listing the kinds it places (the switch block starts with the switch tool). */
export function deviceBlocks(presets: Preset[], mine: Preset[], t: EditorText): Block[] {
  const kinds = (ids: string[], section?: string) =>
    ids.flatMap((id): BlockOption[] => {
      const p = presets.find((x) => x.id === id);
      return p ? [{ tool: p.id, ...presetText(p, t), preset: p, key: shortcutOf(p.id), ...(section && { section }) }] : [];
    });
  const switchTool: BlockOption = { tool: SWITCH_TOOL, label: t.toolbar.switch, hint: t.toolbar.switchTitle, key: "S" };
  const hubTool: BlockOption = { tool: HUB_TOOL, label: t.toolbar.hub, hint: t.toolbar.hubTitle, key: "L" };
  const blocks: Block[] = [
    // A network is a device now: a hub (one network), or a switch (VLANs).
    { id: "hub", label: t.toolbar.blocks.hub, options: [hubTool] },
    // One switch and one router, the simplest of each: the FRR and Cisco ones aren't offered (a lab that has one still opens).
    { id: "switch", label: t.toolbar.blocks.switch, options: [switchTool] },
    { id: "router", label: t.toolbar.blocks.router, options: kinds(["router"]) },
    { id: "firewall", label: t.toolbar.blocks.firewall, options: kinds(["firewall"]) },
    // Containers and VMs are drawn, cabled and addressed alike: one block, its kind a choice in it.
    {
      id: "machine",
      label: t.toolbar.blocks.machine,
      options: [...kinds(["container", "web", "database", "desktop"], t.toolbar.blocks.container), ...kinds(["linux-vm", "ubuntu-vm", "kali-vm", "windows-vm", "workstation"], t.toolbar.blocks.vm)],
    },
  ];
  if (mine.length) blocks.push({ id: "mine", label: t.toolbar.blocks.mine, options: kinds(mine.map((d) => d.id)) });
  return blocks;
}

/** What the tool being placed is called, if any (a hub, a switch, a note, or a device). */
export function toolLabel(tool: string | null, presets: Preset[], t: EditorText): { label: string } | undefined {
  if (tool === HUB_TOOL) return { label: t.toolbar.hub };
  if (tool === SWITCH_TOOL) return { label: t.toolbar.switch };
  if (tool === NOTE_TOOL) return { label: t.toolbar.note };
  const picked = presets.find((p) => p.id === tool);
  return picked && presetText(picked, t);
}

/** Every device the toolbar can place: the built-in ones, then the saved ones. */
export const allPresets = (mine: Preset[]): Preset[] => [...PRESETS, ...mine];

/** The line under the toolbar: what a click does now. */
export function hintFor(tool: string | null, label: string | undefined, state: { hand: boolean; nodes: number; edges: number }, t: EditorText): string {
  if (label !== undefined) {
    if (tool === HUB_TOOL) return t.hints.hub;
    return tool === NOTE_TOOL ? t.hints.note : t.hints.place(label);
  }
  if (state.hand) return t.hints.hand;
  return state.nodes >= 2 && state.edges === 0 ? t.hints.cable : t.hints.select;
}
