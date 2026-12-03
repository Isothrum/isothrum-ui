import { hubData } from "./create";
import { MACHINE_W, SWITCH_PORTS, switchPortX, switchWidth, type CableEdge, type SwitchNode } from "./model";

/** Laying out a hub and what hangs on it: the examples and a drawn Compose file place them this way. */

/** A hub at `at` for the network `name` on `cidr`, with `ports` ports (eight unless more are needed). */
export function hubAt(id: string, at: { x: number; y: number }, net: { name: string; cidr: string; internet?: boolean }, ports = SWITCH_PORTS): SwitchNode {
  const data = hubData(net.name, net.cidr, net.internet ?? true);
  return { id, type: "switch", position: at, data: { ...data, ports: Array.from({ length: Math.max(SWITCH_PORTS, ports) }, () => null) } };
}

/** Where a machine goes to hang straight under (or stand straight over) port `port` (from 1) of a hub at `hub`: `dy` below its top. */
export function atPort(hub: { x: number; y: number }, port: number, dy: number): { x: number; y: number } {
  return { x: hub.x + switchPortX(port - 1) - MACHINE_W / 2, y: hub.y + dy };
}

/** A cable from a device's `handle` to port `port` (from 1) of the hub or switch `hubId`, its ends labelled [the device's, the port's number]. */
export function toPort(id: string, device: string, handle: string, hubId: string, port: number, label: string): CableEdge {
  return { id, type: "cable", source: device, sourceHandle: handle, target: hubId, targetHandle: `p${String(port)}`, data: { aPort: label, bPort: String(port) } };
}

/**
 * The ports (from 1) of a hub with `ports` ports for `count` devices in a row centered under it,
 * `step` apart: each takes the free port nearest to its middle, so the cables run nearly straight.
 */
export function portsFor(count: number, ports: number, step: number, taken: Set<number> = new Set()): number[] {
  const middle = switchWidth(ports) / 2;
  return Array.from({ length: count }, (_, i) => {
    const x = middle + (i - (count - 1) / 2) * step;
    return nearestFree(x, ports, taken);
  });
}

/** The free port (from 1) whose middle is nearest to `x` (from the hub's left); it is taken from then on. */
export function nearestFree(x: number, ports: number, taken: Set<number>): number {
  let best = 0;
  for (let p = 1; p <= ports; p++) {
    if (taken.has(p)) continue;
    if (!best || Math.abs(switchPortX(p - 1) - x) < Math.abs(switchPortX(best - 1) - x)) best = p;
  }
  taken.add(best);
  return best;
}
