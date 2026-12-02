import type { XYPosition } from "@xyflow/react";
import { LAN_BEHAVIOR, LAN_H, LAN_W, SWITCH_H, SWITCH_PORTS, SWITCH_W, freeName, isHub, isLan, uid, type LabNode, type LanNode, type MachineData, type MachineNode, type NoteNode, type SwitchNode } from "./model";
import type { Preset } from "./presets";

/** New nodes, as the toolbar places them. */

export function newNote(position: XYPosition): NoteNode {
  return { id: uid("n"), type: "note", position, width: 200, height: 90, selected: true, data: { text: "", shape: "text", color: "yellow" } };
}

/** vlan10 and vlan20: a new switch's VLANs (ports 1–4 and 5–8, both on the trunk). */
export function twoVlans(): SwitchNode["data"] {
  return {
    name: "",
    vlans: [
      { id: 10, cidr: "10.10.10.0/24" },
      { id: 20, cidr: "10.10.20.0/24" },
    ],
    ports: [10, 10, 10, 10, 20, 20, 20, 20],
  };
}

/** A new switch with vlan10 on ports 1–4, vlan20 on ports 5–8, both on the trunk. */
export function newSwitch(center: XYPosition, nodes: LabNode[]): SwitchNode {
  return {
    id: uid("s"),
    type: "switch",
    position: { x: center.x - 170, y: center.y - 40 },
    data: { ...twoVlans(), name: freeName("sw", nodes) },
  };
}

/** A hub's fields: one network named `name`, on `cidr`, every port on it. */
export function hubData(name: string, cidr: string, internet = true): SwitchNode["data"] {
  return { name, vlans: [], ports: Array.from({ length: SWITCH_PORTS }, () => null), hub: { cidr, internet } };
}

/** A new hub centered on `center`: a network of its own (`lan1`, `lan2`...) with the next free 10.10.<n>.0/24. */
export function newHub(center: XYPosition, nodes: LabNode[]): SwitchNode {
  return {
    id: uid("s"),
    type: "switch",
    position: { x: center.x - SWITCH_W / 2, y: center.y - SWITCH_H / 2 },
    data: hubData(freeName("lan", nodes), `10.10.${String(freeThird(nodes))}.0/24`),
  };
}

export function newMachine(preset: Preset, position: XYPosition, nodes: LabNode[]): MachineNode {
  const name = freeName(preset.prefix, nodes);
  const data: MachineData = { ...preset.data, name };
  // Isoloom needs a VM's provisioning steps, except on the access machine (the runner supplies it).
  if (data.kind === "vm" && !data.access && !data.provision) {
    data.provision = `provision/${name}.${data.os.startsWith("windows") ? "ps1" : "sh"}`;
  }
  return { id: uid("m"), type: "machine", position, data };
}

/** The third number of each LAN's and each hub's 10.10.<n>.0/24 block. */
export function usedThirds(nodes: LabNode[]): Set<number> {
  const blocks = [...nodes.filter(isLan).map((n) => n.data.cidr), ...nodes.filter(isHub).map((n) => n.data.hub.cidr)];
  return new Set(
    blocks
      .map((cidr) => /^10\.10\.(\d+)\./.exec(cidr)?.[1])
      .filter(Boolean)
      .map(Number),
  );
}

/** The first `n` no LAN or hub uses yet in 10.10.<n>.0/24. */
function freeThird(nodes: LabNode[]): number {
  const used = usedThirds(nodes);
  let third = 1;
  while (used.has(third)) third++;
  return third;
}

/** A LAN area centered on `center`, with the next free 10.10.<n>.0/24 (the toolbar no longer places one: a hub is the network now; labs drawn before still have them). */
export function newLan(center: XYPosition, nodes: LabNode[]): LanNode {
  const third = freeThird(nodes);
  return {
    ...LAN_BEHAVIOR,
    id: uid("l"),
    type: "lan",
    position: { x: center.x - LAN_W / 2, y: center.y - LAN_H / 2 },
    width: LAN_W,
    height: LAN_H,
    data: { name: freeName("lan", nodes), cidr: `10.10.${String(third)}.0/24`, internet: true },
  };
}
