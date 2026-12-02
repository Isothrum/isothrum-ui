# Changelog

All notable changes to `@isothrum/editor` are recorded here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project
follows [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Changed

- **The menu no longer has "Open a GNS3 project".** A GNS3 project is still
  opened by dropping its `.gns3` file on the canvas.
- **The desktop app's menu has no About or Blog**, and its empty canvas no
  "How it works" link: those are the website's pages.
- **Cables are drawn over LANs.** A LAN sits under the cables (`zIndex: -1`), so
  a cable from a machine in a LAN stays in sight; and a machine placed or dragged
  into a LAN lands under its header, never over its name and toggles.
- **One Machine block in the toolbar.** The Container and VM blocks are one:
  its list has the containers, then the VMs, each under a heading. A machine's
  kind stays a choice in its window ("Runs as").
- **The Export window lists one row per provider, by a short name** (Docker,
  Kubernetes, Vagrant, Proxmox, ESXi, AWS…), no words in parentheses: the ways
  that run each machine in its own container or VM first, Docker on one VM
  (`cloud-docker`, `docker-vm`) folded under "Other ways to run". `hosted`,
  `esxi` and `external` have their rows. `resolved.json`, the shared
  `configure` folder and the `hybrid` target (gone in Isoloom 3.0) are not
  listed; the zip keeps what Isoloom writes. `TargetText` is now
  `{ hosted, external }` and a `Target` says whether it is `other`.
- **Examples by level.** The menu's Examples list six labs, each showing one more
  thing, none mixing containers and VMs: 1) one container; 2) a web server and
  its database on a LAN; 3) two LANs and a router; 4) VLANs on a switch; 5) two
  VMs on a LAN; 6) VMs on two LANs. The empty canvas's button loads level 1.
  `EXAMPLES` lists them; `exampleLab` (level 6, "office-lab") and `vlanExample`
  (level 4) stay, now with no container beside a VM.

## [1.1.1] — 2026-11-28

### Fixed

- **The package can be published with provenance.** `package.json` now names its
  repository (with `homepage` and `bugs`). npm refused the 1.1.0 publish because
  `repository.url` didn't match the repository named in the provenance. A test keeps
  the field in place.

## [1.1.0] — 2026-11-27

### Changed

- **Errors carry codes.** Importing a file that isn't a GNS3 project throws a
  `Gns3ImportError` (`code: "not-gns3" | "no-topology"`), and the projects API a
  `ProjectsApiError`. The editor picks its message by the code, so the words stay
  in the text layer (#8).
- **Links point at the Isothrum organization**, where isothrum-desktop,
  isothrum-ui and isothrum-website moved (#1).

### Development

- **CI runs the check.** `ci.yml` runs `npm run check` on pull requests into `dev`
  on Linux, macOS and Windows. `gate.yml` runs the same check before `main` and
  before a publish. `publish-npm.yml` waits on it, and its actions are pinned to
  commit SHAs (#5).
- **ESLint is part of the check**, with typescript-eslint strict type-checked,
  SonarJS and React hooks rules (#7).
- **Tests:**
  - One test file per module, named after it (#6).
  - Every editing hook has its tests, with fake timers (#9, #10).
  - Duplicate tests are merged into tables and weak ones rewritten (#11).
  - Tests assert error codes, not message text (#8).

## [1.0.0] — 2026-10-18

The first release.

[Unreleased]: https://github.com/Isothrum/isothrum-ui/compare/v1.1.0...HEAD
[1.1.0]: https://github.com/Isothrum/isothrum-ui/compare/v1.0.0...v1.1.0
[1.0.0]: https://github.com/Isothrum/isothrum-ui/releases/tag/v1.0.0
