import type { NodeChange } from "@xyflow/react";
import { describe, expect, test } from "vitest";
import type { LabNode } from "./model";
import { paletteSpot, placeAppliance, placeHub, placeMachine, placeSwitch, snapMoves } from "./placement";
import { PRESETS, type Preset } from "./presets";
import { autoRouter, firewall, hubNode, lan, machine, switchNode } from "@/test/builders";

const preset = (id: string): Preset => PRESETS.find((p) => p.id === id) ?? PRESETS[0];
/** The 400 by 300 office LAN at the origin, selected. */
const office = { ...lan("office"), selected: true };
const far = { x: 1000, y: 1000 };

test("paletteSpot staggers devices placed from the palette around the view's center", () => {
  expect(paletteSpot({ x: 500, y: 400 }, [])).toEqual({ x: 444, y: 360 });
  expect(paletteSpot({ x: 500, y: 400 }, Array.from({ length: 6 }, (_, i) => machine(String(i))))).toEqual({ x: 468, y: 384 });
});

describe("placeAppliance", () => {
  test("a firewall lands on a LAN area's border when placed near it, the rest unselected", () => {
    const placed = placeAppliance(preset("firewall"), { x: 330, y: 100 }, false, [office], [office]);
    expect(placed.map((n) => [n.type, n.selected])).toEqual([
      ["lan", false],
      ["machine", true],
    ]);
    expect(placed[1].position).toEqual({ x: 340, y: 100 });
  });

  test("a router lands where it is put, even near a LAN area's border: it joins networks by its ports", () => {
    const placed = placeAppliance(preset("router"), { x: 330, y: 100 }, false, [office], [office]);
    expect(placed[1].position).toEqual({ x: 330, y: 100 });
  });

  test("neither comes with a network of its own: away from everything, the device alone is added", () => {
    for (const id of ["router", "firewall"]) expect(placeAppliance(preset(id), far, false, [office], [office]).map((n) => n.type)).toEqual(["lan", "machine"]);
  });

  test("centers a dropped router you configure on the point, as a machine would be", () => {
    const placed = placeAppliance(preset("router-frr"), far, true, [], []);
    expect(placed.at(-1)?.position).toEqual({ x: 976, y: 1021 });
  });
});

test("placeMachine adds the machine selected, the rest unselected", () => {
  const placed = placeMachine(preset("web"), { x: 5, y: 5 }, [{ ...machine("old"), selected: true }]);
  expect(placed.map((n) => [n.type !== "note" && n.data.name, n.selected])).toEqual([
    ["old", false],
    ["web1", true],
  ]);
});

test("placeMachine puts a machine placed over a LAN's header just under it", () => {
  const placed = placeMachine(preset("web"), { x: 100, y: 10 }, [office]);
  expect(placed[1].position).toEqual({ x: 100, y: 44 });
});

describe("placeSwitch", () => {
  test("lands on a LAN's border when placed near it", () => {
    const placed = placeSwitch({ x: 217, y: 293 }, [office], [office]);
    expect(placed).toHaveLength(2);
    expect(placed[1].position).toEqual({ x: 47, y: 263 });
  });

  test("comes with no area away from any LAN: its VLANs are its ports", () => {
    expect(placeSwitch(far, [], []).map((n) => n.type)).toEqual(["switch"]);
  });
});

describe("placeHub", () => {
  test("adds a hub centered on the point, selected: a network of its own with the next free name and block", () => {
    const placed = placeHub({ x: 500, y: 400 }, [office, { ...hubNode("lan1", { cidr: "10.10.2.0/24" }), selected: true }]);
    const hub = placed.at(-1);
    expect(placed.map((n) => n.selected)).toEqual([false, false, true]);
    expect(hub?.type === "switch" && hub.data).toMatchObject({ name: "lan2", vlans: [], hub: { cidr: "10.10.3.0/24", internet: true } });
    expect(hub?.position).toEqual({ x: 347, y: 363 });
  });
});

describe("snapMoves", () => {
  const nodes: LabNode[] = [office, firewall("fw"), autoRouter("r"), switchNode("sw"), hubNode("hub"), machine("web")];
  const move = (id: string, position = { x: 330, y: 100 }): NodeChange<LabNode> => ({ type: "position", id, position });

  test("a firewall dragged near a LAN area's border lands on it", () => {
    expect(snapMoves([move("fw")], nodes, [office])[0]).toEqual(move("fw", { x: 340, y: 100 }));
  });

  test("a router and a hub stay where they are dragged: they join networks by their ports", () => {
    const changes = [move("r"), move("hub", { x: 47, y: 250 })];
    expect(snapMoves(changes, nodes, [office])).toEqual(changes);
  });

  test("switches land on it too, by their own size", () => {
    expect(snapMoves([move("sw", { x: 47, y: 250 })], nodes, [office])[0]).toEqual(move("sw", { x: 47, y: 263 }));
  });

  test("other machines dragged over a LAN's header land just under it", () => {
    expect(snapMoves([move("web", { x: 100, y: 10 })], nodes, [office])[0]).toEqual(move("web", { x: 100, y: 44 }));
  });

  test("a machine moved with its LAN is carried as it is", () => {
    const changes = [move("office", { x: 0, y: -50 }), move("web", { x: 100, y: -30 })];
    expect(snapMoves(changes, nodes, [office])[1]).toBe(changes[1]);
  });

  test("other machines, and other changes, are left as they are", () => {
    const changes: NodeChange<LabNode>[] = [move("web"), { type: "select", id: "r", selected: true }];
    const snapped = snapMoves(changes, nodes, [office]);
    expect(snapped[0]).toBe(changes[0]);
    expect(snapped[1]).toBe(changes[1]);
  });
});
