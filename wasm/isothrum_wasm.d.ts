/* tslint:disable */
/* eslint-disable */

/**
 * The download: a zip with `README.md` and `isoloom.yml` at the root, the project's own files
 * where it points, and each target's files in a visible folder of its own (`docker/`,
 * `kubernetes/`, `vagrant/`, `cloud-docker/aws/`...).
 *
 * # Errors
 *
 * A JavaScript `Error` saying why: the topology is malformed or doesn't compile, Isoloom finds
 * problems in the spec, no target generates any file for the project, or the zip can't be
 * written.
 */
export function bundle(topology_json: string): Uint8Array;

/**
 * One target's zip (`target_dir`: `docker`, `vagrant`, `cloud-docker/aws`..., a folder of the
 * plan's files under `.isoloom/`): `README.md`, `isoloom.yml`, every one of the project's own
 * files, and that target's files in its visible folder (`docker/`), with the folders they use.
 *
 * # Errors
 *
 * A JavaScript `Error` saying why: as [`bundle`], or the project generates nothing for
 * `target_dir`.
 */
export function bundle_target(topology_json: string, target_dir: string): Uint8Array;

/**
 * JSON for the caller: Isoloom's lists ([`Choices`](crate::Choices)), what its OS, appliance and
 * protocol fields offer.
 *
 * # Errors
 *
 * A JavaScript `Error` if the JSON couldn't be written, which its values (strings, lists and
 * maps of them) never cause.
 */
export function choices_json(): string;

/**
 * JSON for the caller: a Compose file as something to draw ([`Imported`](crate::Imported)): its
 * networks and machines, the drafted `isoloom.yml`, and the notes on what the file said that the
 * draft doesn't carry; one that says why when the file can't be read.
 *
 * # Errors
 *
 * A JavaScript `Error` if the JSON couldn't be written, which its values never cause.
 */
export function import_compose_json(compose_yaml: string, name: string, source: string): string;

/**
 * JSON for a JavaScript caller: the project's own [`File`](crate::File)s, next to `isoloom.yml`
 * where its paths point (the appliances' configurations, the provisioning steps' starters).
 *
 * # Errors
 *
 * A JavaScript `Error` saying why: the topology is malformed or doesn't compile.
 */
export function own_files_json(topology_json: string): string;

/**
 * JSON for the caller: a [`Plan`](crate::Plan), one that says why it has nothing when the
 * topology gives none.
 *
 * # Errors
 *
 * A JavaScript `Error` if the JSON couldn't be written, which its values (strings, booleans,
 * nulls, lists and maps of them) never cause.
 */
export function plan_json(topology_json: string): string;

export type InitInput = RequestInfo | URL | Response | BufferSource | WebAssembly.Module;

export interface InitOutput {
    readonly memory: WebAssembly.Memory;
    readonly bundle: (a: number, b: number) => [number, number, number, number];
    readonly bundle_target: (a: number, b: number, c: number, d: number) => [number, number, number, number];
    readonly choices_json: () => [number, number, number, number];
    readonly import_compose_json: (a: number, b: number, c: number, d: number, e: number, f: number) => [number, number, number, number];
    readonly own_files_json: (a: number, b: number) => [number, number, number, number];
    readonly plan_json: (a: number, b: number) => [number, number, number, number];
    readonly __wbindgen_exn_store: (a: number) => void;
    readonly __externref_table_alloc: () => number;
    readonly __wbindgen_externrefs: WebAssembly.Table;
    readonly __wbindgen_malloc: (a: number, b: number) => number;
    readonly __wbindgen_realloc: (a: number, b: number, c: number, d: number) => number;
    readonly __wbindgen_free: (a: number, b: number, c: number) => void;
    readonly __externref_table_dealloc: (a: number) => void;
    readonly __wbindgen_start: () => void;
}

export type SyncInitInput = BufferSource | WebAssembly.Module;

/**
 * Instantiates the given `module`, which can either be bytes or
 * a precompiled `WebAssembly.Module`.
 *
 * @param {{ module: SyncInitInput }} module - Passing `SyncInitInput` directly is deprecated.
 *
 * @returns {InitOutput}
 */
export function initSync(module: { module: SyncInitInput } | SyncInitInput): InitOutput;

/**
 * If `module_or_path` is {RequestInfo} or {URL}, makes a request and
 * for everything else, calls `WebAssembly.instantiate` directly.
 *
 * @param {{ module_or_path: InitInput | Promise<InitInput> }} module_or_path - Passing `InitInput` directly is deprecated.
 *
 * @returns {Promise<InitOutput>}
 */
export default function __wbg_init (module_or_path?: { module_or_path: InitInput | Promise<InitInput> } | InitInput | Promise<InitInput>): Promise<InitOutput>;
