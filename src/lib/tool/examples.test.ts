import { describe, expect, test } from "vitest";
import { EXAMPLES, exampleLab, vlanExample } from "./examples";
import { canvasIssues } from "./issues";
import { isMachine } from "./model";
import { compile } from "@/test/builders";
import { issueText, sw1Networks } from "@/test/fixtures";
import { verdict } from "@/test/shipped-engine";

const networksOf = (t: ReturnType<typeof compile>) => Object.fromEntries(Object.entries(t.nodes).map(([n, m]) => [n, m.networks]));
const example = (id: string) => {
  const d = (EXAMPLES.find((e) => e.id === id) ?? EXAMPLES[0]).make();
  return compile(d.nodes, d.edges, d.name);
};

describe("EXAMPLES", () => {
  test("go from one container to VMs across two LANs, level by level", () => {
    expect(EXAMPLES.map((e) => e.id)).toEqual(["container", "webDb", "twoLans", "vlans", "vms", "vmLans"]);
  });

  test.each(EXAMPLES.map((e) => [e.id, e] as const))("%s never mixes containers and VMs", (_, e) => {
    const kinds = new Set(e.make().nodes.filter(isMachine).map((n) => n.data.kind).filter((k) => k !== "router"));
    expect(kinds.size).toBe(1);
  });

  test.each(EXAMPLES.map((e) => [e.id, e] as const))("%s has nothing to fix, on the canvas or for Isoloom", async (_, e) => {
    const d = e.make();
    expect(canvasIssues(d.nodes, issueText)).toEqual([]);
    const v = await verdict(JSON.parse(JSON.stringify(compile(d.nodes, d.edges, d.name))));
    expect([v.ok, v.error, v.problems]).toEqual([true, null, []]);
  });
});

describe("the levels", () => {
  test("level 1 is one container alone: no LAN drawn, the engine gives it one", () => {
    expect(networksOf(example("container"))).toEqual({ web: {} });
  });

  test("level 2 puts the web server and its database on one LAN, with their services", () => {
    const t = example("webDb");
    expect(networksOf(t)).toEqual({ web: { lan: null }, db: { lan: null } });
    expect([t.nodes.web.services, t.nodes.db.services]).toEqual([[{ port: 80 }], [{ port: 5432 }]]);
  });

  test.each([
    ["twoLans", "container"],
    ["vmLans", "vm"],
  ])("%s puts user on the office LAN, the servers on theirs, and the router on both", (id) => {
    expect(networksOf(example(id))).toEqual({ user: { office: null }, router: { office: null, servers: null }, web: { servers: null }, db: { servers: null } });
  });

  test("level 4 puts the PCs on vlan10, the server on vlan20 and the router on the trunk, both VLANs under the switch", () => {
    const t = example("vlans");
    expect(networksOf(t)).toEqual({ router: { vlan10: null, vlan20: null }, pc1: { vlan10: null }, pc2: { vlan10: null }, srv: { vlan20: null } });
    expect(t.networks).toEqual(sw1Networks);
  });

  test("the VM levels have a workstation to work from", () => {
    expect([example("vms").nodes.user.access, example("vmLans").nodes.user.access]).toEqual([true, true]);
  });
});

test("exampleLab and vlanExample stay the office lab (level 6) and the VLAN lab (level 4)", () => {
  expect(exampleLab()).toEqual(EXAMPLES[5].make());
  expect(vlanExample()).toEqual(EXAMPLES[3].make());
  expect(exampleLab().name).toBe("office-lab");
});
