import { describe, expect, test } from "vitest";
import { HUB_TOOL, NOTE_TOOL, SWITCH_TOOL, allPresets, deviceBlocks, hintFor, toolLabel } from "./blocks";
import { PRESETS, type Preset } from "./presets";
import { en } from "./text/en";

const mine: Preset = { id: "my-1", group: "mine", label: "gateway", prefix: "gateway", data: { ...PRESETS[0].data } };
const blocks = deviceBlocks(allPresets([mine]), [mine], en);
const options = (id: string) => blocks.find((b) => b.id === id)?.options ?? [];

describe("deviceBlocks", () => {
  test("has the hub, switch, router, firewall and machine blocks, then the saved devices", () => {
    expect(blocks.map((b) => b.id)).toEqual(["hub", "switch", "router", "firewall", "machine", "mine"]);
    expect(deviceBlocks(PRESETS, [], en).map((b) => b.id)).not.toContain("mine");
  });

  test("the hub, the switch and the router blocks each place one thing, the simplest", () => {
    expect(options("hub").map((o) => [o.tool, o.key])).toEqual([[HUB_TOOL, "L"]]);
    expect(options("switch").map((o) => [o.tool, o.key])).toEqual([[SWITCH_TOOL, "S"]]);
    expect(options("router").map((o) => o.tool)).toEqual(["router"]);
  });

  test("names a built-in device in the editor's words, its hint what it runs when the text gives none", () => {
    expect(options("router")[0]).toMatchObject({ tool: "router", label: "Router", hint: en.devices.router.hint, key: "1" });
    expect(options("machine")[0]).toMatchObject({ label: "Linux container", hint: "alpine:3.20" });
    expect(options("machine").find((o) => o.tool === "linux-vm")).toMatchObject({ label: "Linux VM", hint: "debian@12" });
  });

  test("lists the machine block's containers, then its VMs, each under its heading", () => {
    expect(options("machine").map((o) => [o.tool, o.section])).toEqual([
      ["container", "Containers"],
      ["web", "Containers"],
      ["database", "Containers"],
      ["desktop", "Containers"],
      ["linux-vm", "Virtual machines"],
      ["ubuntu-vm", "Virtual machines"],
      ["kali-vm", "Virtual machines"],
      ["windows-vm", "Virtual machines"],
      ["workstation", "Virtual machines"],
    ]);
  });

  test("names a saved device by its name, its hint what it runs", () => {
    expect(options("mine")).toEqual([{ tool: "my-1", label: "gateway", hint: en.myDevice(en.myDeviceRouter), preset: mine, key: null }]);
  });
});

describe("toolLabel", () => {
  test("names the hub, switch and note tools", () => {
    expect([HUB_TOOL, SWITCH_TOOL, NOTE_TOOL].map((t) => toolLabel(t, PRESETS, en)?.label)).toEqual(["Hub", "Switch", "Note"]);
  });

  test("names a device by its preset, and nothing when no tool or an unknown one is picked", () => {
    expect(toolLabel("web", PRESETS, en)?.label).toBe("Web server");
    expect([toolLabel(null, PRESETS, en), toolLabel("nope", PRESETS, en)]).toEqual([undefined, undefined]);
  });

  test("names a device the text doesn't know by its id", () => {
    const odd: Preset = { ...PRESETS[0], id: "odd" };
    expect(toolLabel("odd", [odd], en)).toEqual({ label: "odd", hint: "" });
  });
});

describe("hintFor", () => {
  const state = { hand: false, nodes: 0, edges: 0 };

  test("says how to place the tool picked", () => {
    expect(hintFor(HUB_TOOL, "Hub", state, en)).toBe(en.hints.hub);
    expect(hintFor(NOTE_TOOL, "Note", state, en)).toBe(en.hints.note);
    expect(hintFor("web", "Web server", state, en)).toBe(en.hints.place("Web server"));
  });

  test("with no tool: how to move the canvas, then how to cable two machines, then how to select", () => {
    expect(hintFor(null, undefined, { ...state, hand: true }, en)).toBe(en.hints.hand);
    expect(hintFor(null, undefined, { ...state, nodes: 2 }, en)).toBe(en.hints.cable);
    expect(hintFor(null, undefined, { ...state, nodes: 2, edges: 1 }, en)).toBe(en.hints.select);
  });
});
