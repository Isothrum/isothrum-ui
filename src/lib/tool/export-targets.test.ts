import { describe, expect, test } from "vitest";
import { groupByTarget } from "./export-targets";

const text = { hosted: "Hosting service", external: "Existing machines" };
const file = (path: string) => ({ path, contents: "" });
const target = (dir: string) => groupByTarget([file(`.isoloom/${dir}/main.tf`)], text)[0];

describe("groupByTarget", () => {
  test("groups files by target, subfolders with their target", () => {
    const groups = groupByTarget([file(".isoloom/docker/compose.yml"), file(".isoloom/docker/checks/web.sh"), file(".isoloom/vagrant/Vagrantfile")], text);
    expect(groups.map((g) => [g.dir, g.files.length])).toEqual([
      ["docker", 2],
      ["vagrant", 1],
    ]);
  });

  test("names each way by its provider, shortly, with no words in parentheses", () => {
    const dirs = ["docker", "hosted", "kubernetes", "vagrant", "proxmox", "esxi", "cloud-vm/aws", "cloud-vm/gcp", "external"];
    expect(dirs.map((d) => target(d).name)).toEqual(["Docker", "Hosting service", "Kubernetes", "Vagrant", "Proxmox", "ESXi", "AWS", "Google Cloud", "Existing machines"]);
  });

  test("names Docker, with the command that starts it and the tool's own", () => {
    expect(target("docker")).toMatchObject({ isoloom: "isoloom run docker", run: "docker compose -f .isoloom/docker/compose.yml up -d", other: false });
  });

  test("a cloud output is one folder per cloud, run with Terraform", () => {
    expect(target("cloud-vm/gcp")).toMatchObject({ isoloom: "isoloom run cloud-vm --cloud gcp", run: "cd .isoloom/cloud-vm/gcp && terraform init && terraform apply" });
  });

  test("lists every machine in its own container or VM first, in order, Docker on one VM after them as other ways", () => {
    const dirs = ["cloud-docker/aws/main.tf", "docker-vm/Vagrantfile", "docker-vm/proxmox/main.tf", "external/site.yml", "cloud-vm/aws/main.tf", "vagrant/Vagrantfile", "kubernetes/environment.yaml", "docker/compose.yml"];
    const groups = groupByTarget(dirs.map((d) => file(`.isoloom/${d}`)), text);
    expect(groups.map((g) => [g.dir, g.name, g.other])).toEqual([
      ["docker", "Docker", false],
      ["kubernetes", "Kubernetes", false],
      ["vagrant", "Vagrant", false],
      ["cloud-vm/aws", "AWS", false],
      ["external", "Existing machines", false],
      ["docker-vm", "Vagrant", true],
      ["docker-vm/proxmox", "Proxmox", true],
      ["cloud-docker/aws", "AWS", true],
    ]);
  });

  test("leaves out what isn't a way to run, and the hybrid target Isoloom no longer offers", () => {
    const paths = [".isoloom/resolved.json", ".isoloom/.gitignore", ".isoloom/configure/lib/configure.sh", ".isoloom/hybrid/Vagrantfile", ".isoloom/docker/compose.yml"];
    expect(groupByTarget(paths.map(file), text).map((g) => g.dir)).toEqual(["docker"]);
  });

  test("docker-vm's Proxmox module has no Isoloom command", () => {
    expect(target("docker-vm/proxmox")).toMatchObject({ isoloom: null, other: true });
  });

  test("an unknown cloud keeps its folder's name, an unknown target its folder and no command, after the known ones", () => {
    expect(target("cloud-vm/mars").name).toBe("mars");
    expect(target("mystery")).toMatchObject({ name: "mystery", isoloom: null, run: "" });
    expect(groupByTarget([file(".isoloom/mystery/x"), file(".isoloom/external/site.yml")], text).map((g) => g.dir)).toEqual(["external", "mystery"]);
  });
});
