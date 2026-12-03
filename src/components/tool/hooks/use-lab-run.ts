import { useEffect, useEffectEvent, useState } from "react";
import { ownFiles, type Engine, type Plan } from "@/lib/tool/engine";
import type { EditorText } from "@/lib/tool/text";
import type { DesktopState, LiveLab, RunState, useAutoStart, useRunPanel } from "./use-desktop";
import type { Captures } from "./use-captures";

interface Deps {
  state: DesktopState;
  panel: ReturnType<typeof useRunPanel>;
  autoStart: ReturnType<typeof useAutoStart>;
  live: LiveLab;
  captures: Captures;
  lab: { labName: string; topology: string; plan: Plan | null; engine: Engine | null; hasVms: boolean };
  t: EditorText;
}

/** Where the spec a lab was started from is kept (the app's own storage), by the lab's name. */
const startedKey = (labName: string) => `isothrum.started.${labName}`;

function readStarted(labName: string): string | null {
  try {
    return window.localStorage.getItem(startedKey(labName));
  } catch {
    return null;
  }
}

function writeStarted(labName: string, spec: string | null) {
  try {
    if (spec === null) window.localStorage.removeItem(startedKey(labName));
    else window.localStorage.setItem(startedKey(labName), spec);
  } catch {
    // No storage here: the change is only known until the app closes.
  }
}

/** Running the lab on this machine (desktop): `environment_up` from the engine's spec, and `environment_down`. */
export function useLabRun({ state, panel, autoStart, live, captures, lab, t }: Deps) {
  const { invoke, run, setRun } = state;
  // The spec the running lab was started from, kept across restarts of the app (none when unknown).
  const [startedHere, setStartedHere] = useState<{ lab: string; spec: string } | null>(null);
  const started = startedHere?.lab === lab.labName ? startedHere.spec : readStarted(lab.labName);
  const setStarted = (spec: string | null) => {
    writeStarted(lab.labName, spec);
    setStartedHere(spec === null ? null : { lab: lab.labName, spec });
  };
  async function runLab() {
    if (!invoke || !lab.plan?.isoloom_yml) return;
    setRun("starting");
    panel.setRunLog(lab.hasVms ? t.run.startingVmsLog : t.run.startingLog);
    try {
      const files = lab.engine ? ownFiles(lab.engine, lab.topology) : [];
      const yaml = lab.plan.isoloom_yml;
      panel.setRunLog(await invoke<string>("environment_up", { name: lab.labName, yaml, files }));
      setStarted(yaml);
      setRun("running");
    } catch (e) {
      // A start that failed is the one launch that opens the Run window by itself: its log says why.
      panel.setRunLog(String(e));
      panel.setRunOpen(true);
      setRun("stopped");
    }
  }
  async function stopLab() {
    if (!invoke) return;
    setRun("stopping");
    setStarted(null);
    try {
      panel.setRunLog(await invoke<string>("environment_down", { name: lab.labName }));
    } catch (e) {
      panel.setRunLog(String(e));
    }
    captures.clearCaptures();
    live.setLinks([]);
    live.setLive(null);
    setRun("stopped");
  }
  // The auto-start waits for the engine: the lab runs from the spec it makes.
  const spec = lab.plan?.isoloom_yml;
  const { autoStartPending, setAutoStartPending } = autoStart;
  const startPending = useEffectEvent((current: RunState) => {
    setAutoStartPending(false);
    if (current === "stopped") void runLab();
  });
  useEffect(() => {
    if (!autoStartPending || !spec) return;
    queueMicrotask(() => {
      startPending(run);
    });
  }, [autoStartPending, spec, run]);
  /** The drawing changed since the lab started: the running lab is still the one that was drawn then. */
  const changed = run === "running" && spec !== undefined && spec !== started;
  /** Stops the lab and starts it from the drawing as it is now. */
  async function applyChanges() {
    await stopLab();
    await runLab();
  }
  return { runLab, stopLab, changed, applyChanges };
}
