import { describe, expect, test } from "vitest";
import { composeLab, composeOf, isComposeFile, mayHoldCompose, type Imported } from "./compose-import";
import { isLan, isMachine } from "./model";
import { compile } from "@/test/builders";
import { shippedEngine, verdict } from "@/test/shipped-engine";

const SHOP = `services:
  web:
    image: nginx:1.27
    ports: ["8080:80"]
    networks: [front, back]
  db:
    image: postgres:16
    networks: [back]
  job:
    build: ./app
networks:
  front:
  back:
    internal: true
`;

const read = async (text: string): Promise<Imported> => JSON.parse((await shippedEngine()).import_compose_json(text, "shop", "compose.yaml")) as Imported;

describe("isComposeFile", () => {
  test.each(["compose.yaml", "compose.yml", "docker-compose.yml", "Docker-Compose.YAML", "compose.prod.yml"])("%s is one", (name) => {
    expect(isComposeFile(name)).toBe(true);
  });

  test.each(["isoloom.yml", "notes.txt", "compose.json", "my-compose.yml.bak"])("%s isn't", (name) => {
    expect(isComposeFile(name)).toBe(false);
  });
});

describe("composeLab", () => {
  test("draws each network used as a LAN, a service on one network inside it, one on several under them with a cable to each", async () => {
    const lab = composeLab(await read(SHOP));
    expect(lab.name).toBe("shop");
    expect(lab.nodes.filter(isLan).map((l) => [l.data.name, l.data.internet])).toEqual([["front", true], ["back", false], ["net", true]]);
    const at = Object.fromEntries(lab.nodes.filter(isMachine).map((m) => [m.data.name, m.position.y]));
    expect(at.db).toBe(at.job);
    expect(at.web).toBeGreaterThan(at.db + 200);
    expect(lab.edges.map((e) => [e.source, e.target])).toEqual([["m-web", "l-front"], ["m-web", "l-back"]]);
  });

  test("the drawing is the Compose file's lab: same machines on the same networks, and nothing for Isoloom to fix", async () => {
    const lab = composeLab(await read(SHOP));
    const t = compile(lab.nodes, lab.edges, lab.name);
    expect(Object.fromEntries(Object.entries(t.nodes).map(([n, m]) => [n, Object.keys(m.networks).sort((a, b) => a.localeCompare(b))]))).toEqual({ web: ["back", "front"], db: ["back"], job: ["net"] });
    expect(t.nodes.web.services).toEqual([{ port: 80 }]);
    const v = await verdict(JSON.parse(JSON.stringify(t)));
    expect([v.ok, v.error, v.problems]).toEqual([true, null, []]);
  });

  test("a file that isn't Compose says why, and draws nothing", async () => {
    const r = await read("hello: world\n");
    expect([r.ok, r.machines]).toEqual([false, []]);
    expect(r.error).toBeTruthy();
  });
});

describe("composeOf", () => {
  const file = (name: string) => new File(["services: {}"], name);
  const folder = (name: string, files: File[]) => ({
    isFile: false,
    isDirectory: true,
    name,
    createReader: () => ({
      readEntries: (ok: (entries: unknown[]) => void) => {
        ok(files.map((f) => ({ isFile: true, isDirectory: false, name: f.name, file: (done: (f: File) => void) => { done(f); } })));
      },
    }),
  });

  test("takes a Compose file dropped as is", async () => {
    const compose = file("docker-compose.yml");
    expect(await composeOf({ files: [file("notes.txt"), compose], folders: [] })).toEqual({ file: compose, project: null });
  });

  test("takes the one at the top of a dropped folder, the project named after the folder", async () => {
    const compose = file("compose.yaml");
    const dropped = { files: [], folders: [folder("shop", [file("README.md"), compose])] } as unknown as Parameters<typeof composeOf>[0];
    expect(mayHoldCompose(dropped)).toBe(true);
    expect(await composeOf(dropped)).toEqual({ file: compose, project: "shop" });
  });

  test("finds none in a drop without one", async () => {
    const dropped = { files: [file("notes.txt")], folders: [] };
    expect(mayHoldCompose(dropped)).toBe(false);
    expect(await composeOf(dropped)).toBeNull();
  });
});
