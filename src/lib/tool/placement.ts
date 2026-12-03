import type { NodeChange, XYPosition } from "@xyflow/react";
import { newHub, newMachine, newSwitch } from "./create";
import { belowLanHeader, snapToLanEdge } from "./geometry";
import { MACHINE_H, MACHINE_W, ROUTER_H, ROUTER_W, SWITCH_H, SWITCH_W, isAppliance, isHub, isLan, isMachine, isSwitch, sizeOf, unselected, type LabNode, type LanNode } from "./model";
import type { Preset } from "./presets";

/** Placing devices: where they land, and what comes with them. */

/** A device placed from the palette (no point given): in the middle of the view, staggered so machines added in a row don't stack exactly. */
export function paletteSpot(viewCenter: XYPosition, nodes: LabNode[]): XYPosition {
  const step = (nodes.length % 5) * 24;
  return { x: viewCenter.x - 56 + step, y: viewCenter.y - 40 + step };
}

/**
 * The nodes after placing a router or firewall at `position`. `dropped`: placed at a point (a
 * click, a drop), centered there like a machine. A router is on a network by a cable from one
 * of its ports, so it lands where it is put; a firewall near a LAN area's border lands on it, as
 * when dragged. Neither comes with a network of its own: a hub is one.
 */
export function placeAppliance(preset: Preset, position: XYPosition, dropped: boolean, nodes: LabNode[], lans: LanNode[]): LabNode[] {
  const router = preset.data.icon === "router";
  const size = router ? { w: ROUTER_W, h: ROUTER_H } : { w: MACHINE_W, h: MACHINE_H };
  const at = dropped ? { x: position.x + MACHINE_W / 2 - size.w / 2, y: position.y + MACHINE_H / 2 - size.h / 2 } : position;
  const landed = router ? at : snapToLanEdge(at, lans, size);
  return [...unselected(nodes), { ...newMachine(preset, landed, nodes), selected: true }];
}

/** The nodes after placing a machine at `position`, selected (under a LAN's header, not over it). */
export function placeMachine(preset: Preset, position: XYPosition, nodes: LabNode[]): LabNode[] {
  const at = belowLanHeader(position, { w: MACHINE_W, h: MACHINE_H }, nodes.filter(isLan));
  return [...unselected(nodes), { ...newMachine(preset, at, nodes), selected: true }];
}

/**
 * The nodes after placing a switch at `at`: on a LAN's edge when near one. It comes with no area:
 * its VLANs are its ports, and a machine joins one by a cable to a port of that VLAN (an area
 * for one VLAN only had its machines look like they were on that one, whatever their port).
 */
export function placeSwitch(at: XYPosition, nodes: LabNode[], lans: LanNode[]): LabNode[] {
  const sw = newSwitch(at, nodes);
  const snapped = snapToLanEdge(sw.position, lans, { w: SWITCH_W, h: SWITCH_H });
  return [...unselected(nodes), { ...sw, position: snapped, selected: true }];
}

/** The nodes after placing a hub centered on `at`: a network of its own, machines join it by a cable to one of its ports. */
export function placeHub(at: XYPosition, nodes: LabNode[]): LabNode[] {
  return [...unselected(nodes), { ...newHub(at, nodes), selected: true }];
}

/**
 * Firewalls and switches are magnetic: dragged near a LAN's border, they land on it.
 * Other machines dragged into a LAN stay under its header (a LAN moved with them carries them as they are).
 */
export function snapMoves(changes: NodeChange<LabNode>[], nodes: LabNode[], lans: LanNode[]): NodeChange<LabNode>[] {
  const moving = new Set(changes.flatMap((c) => (c.type === "position" ? [c.id] : [])));
  const still = lans.filter((l) => !moving.has(l.id));
  return changes.map((c) => {
    if (c.type !== "position" || !c.position) return c;
    const n = nodes.find((x) => x.id === c.id);
    if (n && isAppliance(n)) return { ...c, position: snapToLanEdge(c.position, lans, sizeOf(n)) };
    if (n && isSwitch(n) && !isHub(n)) return { ...c, position: snapToLanEdge(c.position, lans, { w: SWITCH_W, h: SWITCH_H }) };
    if (n && isMachine(n)) {
      const at = belowLanHeader(c.position, sizeOf(n), still);
      if (at !== c.position) return { ...c, position: at };
    }
    return c;
  });
}
