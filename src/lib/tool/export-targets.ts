import type { GeneratedFile } from "./engine";

/**
 * The Isoloom outputs in a lab's zip, as the Export window lists them: one row per provider,
 * named shortly, with the command that starts it from the unzipped folder (Isoloom's, and the
 * tool's own). The ways that run every machine in its own container or VM come first; Docker on
 * one VM is listed apart, under "other ways to run". What isn't a way to run (Isoloom's
 * `resolved.json`, shared helper folders) isn't listed, though the zip keeps it.
 */

/** The words the names take that aren't a product's name (the editor's text). */
export interface TargetText {
  /** `hosted`: the Compose file, for a hosting service that runs it. */
  hosted: string;
  /** `external`: machines that already exist, set up over SSH. */
  external: string;
}

export interface Target {
  dir: string;
  files: GeneratedFile[];
  name: string;
  isoloom: string | null;
  run: string;
  /** Docker on one VM (cloud-docker, docker-vm): listed apart, under "other ways to run". */
  other: boolean;
}

const CLOUDS: Partial<Record<string, string>> = {
  aws: "AWS",
  azure: "Azure",
  gcp: "Google Cloud",
  digitalocean: "DigitalOcean",
  linode: "Linode",
  oci: "Oracle Cloud",
};

/** The order of the main ways (containers, then VMs, then machines that exist already), then of the other ways. */
const ORDER = ["docker", "hosted", "kubernetes", "vagrant", "proxmox", "esxi", "cloud-vm", "external"];
const OTHER_ORDER = ["docker-vm", "cloud-docker"];

/** What Isoloom writes beside the targets, and the targets it no longer offers (`hybrid`): not listed. */
const NOT_LISTED = new Set(["resolved.json", ".gitignore", ".generated", "configure", "hybrid"]);

type Described = Pick<Target, "name" | "isoloom" | "run" | "other">;

const cloudName = (cloud: string | undefined) => CLOUDS[cloud ?? ""] ?? String(cloud);

function describe(dir: string, t: TargetText): Described {
  const [target, cloud] = dir.split("/") as [string, string | undefined];
  const terraform = `cd .isoloom/${dir} && terraform init && terraform apply`;
  const main = (name: string, isoloom: string | null, run: string): Described => ({ name, isoloom, run, other: false });
  switch (target) {
    case "docker":
      return main("Docker", "isoloom run docker", "docker compose -f .isoloom/docker/compose.yml up -d");
    case "hosted":
      return main(t.hosted, null, "");
    case "kubernetes":
      return main("Kubernetes", "isoloom run kubernetes", "kubectl kustomize --load-restrictor LoadRestrictionsNone .isoloom/kubernetes | kubectl apply -f -");
    case "vagrant":
      return main("Vagrant", "isoloom run vagrant", "cd .isoloom/vagrant && vagrant up");
    case "proxmox":
      return main("Proxmox", "isoloom run proxmox", terraform);
    case "esxi":
      return main("ESXi", null, terraform);
    case "cloud-vm":
      return main(cloudName(cloud), `isoloom run cloud-vm --cloud ${String(cloud)}`, terraform);
    case "external":
      return main(t.external, null, "ansible-playbook -i .isoloom/external/inventory.ini .isoloom/external/site.yml");
    // Docker on one VM: the other ways.
    case "cloud-docker":
      return { name: cloudName(cloud), isoloom: `isoloom run cloud-docker --cloud ${String(cloud)}`, run: terraform, other: true };
    case "docker-vm":
      return cloud === "proxmox"
        ? { name: "Proxmox", isoloom: null, run: terraform, other: true }
        : { name: "Vagrant", isoloom: "isoloom run docker-vm", run: "cd .isoloom/docker-vm && vagrant up", other: true };
    default:
      return main(dir, null, "");
  }
}

/** The folder a generated file belongs to: `<target>`, or `<target>/<cloud>` for a cloud output and docker-vm's Proxmox module. */
function folderOf(path: string): string {
  const parts = path.replace(/^\.isoloom\//, "").split("/");
  // Every other subfolder (checks/, …) belongs to its target.
  const deeper = parts.length > 2 && (parts[0] === "cloud-docker" || parts[0] === "cloud-vm" || (parts[0] === "docker-vm" && parts[1] === "proxmox"));
  return deeper ? `${parts[0]}/${parts[1]}` : parts[0];
}

/** Where a target is listed: the main ways in their order (an unknown one after them), then the other ways. */
function rank(t: Target): number {
  const target = t.dir.split("/")[0];
  if (t.other) return ORDER.length + 1 + OTHER_ORDER.indexOf(target);
  const at = ORDER.indexOf(target);
  return at === -1 ? ORDER.length : at;
}

/** Generated files grouped by where they run (`.isoloom/<target>[/<cloud>]/…`), the main ways first. */
export function groupByTarget(files: GeneratedFile[], t: TargetText): Target[] {
  const groups = new Map<string, GeneratedFile[]>();
  for (const f of files) {
    const dir = folderOf(f.path);
    if (NOT_LISTED.has(dir)) continue;
    groups.set(dir, [...(groups.get(dir) ?? []), f]);
  }
  const targets = [...groups.entries()].map(([dir, fs]) => ({ dir, files: fs, ...describe(dir, t) }));
  return targets.map((g, i) => ({ g, i })).sort((a, b) => rank(a.g) - rank(b.g) || a.i - b.i).map(({ g }) => g);
}
