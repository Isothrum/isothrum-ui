import { useCallback } from "react";
import { migrateEdges } from "@/lib/tool/cables";
import { composeLab, composeOf, importCompose, type Dropped } from "@/lib/tool/compose-import";
import type { Engine } from "@/lib/tool/engine";
import { EXAMPLES } from "@/lib/tool/examples";
import { Gns3ImportError, fromGns3 } from "@/lib/tool/gns3-import";
import { isHub, isLan, isMachine, isSwitch, type CableData, type Draft, type MachineData } from "@/lib/tool/model";
import type { EditorText } from "@/lib/tool/text";
import { replaceLab, type Lab } from "./use-lab";

type FitView = (options: { padding: number; maxZoom: number }) => unknown;

/** A file that isn't a GNS3 project, in the editor's words. */
function gns3ErrorText(t: EditorText, err: Gns3ImportError): string {
  return err.code === "not-gns3" ? t.gns3.notGns3 : t.gns3.noTopology;
}

/** After replacing the whole lab: fits once React Flow has measured the new nodes. */
export function useFitWhenDrawn(fitView: FitView) {
  return useCallback(
    (options = { padding: 0.4, maxZoom: 1 }) => {
      setTimeout(() => void fitView(options), 120);
    },
    [fitView],
  );
}

/** Editing the lab from its windows and menus: a machine's or a cable's fields, examples, a GNS3 project. */
export function useLabActions(lab: Lab, fitWhenDrawn: (options?: { padding: number; maxZoom: number }) => void, setToast: (message: string) => void, t: EditorText, engine: Engine | null = null) {
  const { nodes, setNodes, setEdges } = lab;
  return {
    updateMachine: (id: string, patch: Partial<MachineData>) => {
      const next = nodes.map((n) => (n.id === id && isMachine(n) ? { ...n, data: { ...n.data, ...patch } } : n));
      setNodes(next);
      // Turning a router into a real one (or back) changes its connection points: its cables move
      // onto free ports, or back onto its single port.
      if ("kind" in patch) setEdges((es) => migrateEdges(es, next));
    },
    updateCable: (id: string, patch: Partial<CableData>) => {
      setEdges((es) => es.map((e) => (e.id === id && e.data ? { ...e, data: { ...e.data, ...patch } } : e)));
    },
    /** An example (level 1 unless another is given) replaces the lab. */
    loadExample: (make: () => Draft = EXAMPLES[0].make) => {
      replaceLab(lab, make());
      fitWhenDrawn();
    },
    clearLab: () => {
      setNodes([]);
      setEdges([]);
    },
    /** A GNS3 project opens as a lab (Undo brings back the one that was there). */
    importGns3: async (file: File) => {
      try {
        const { lab: opened, warnings } = fromGns3(await file.text(), t.gns3);
        replaceLab(lab, opened);
        fitWhenDrawn({ padding: 0.3, maxZoom: 1 });
        const machines = opened.nodes.filter(isMachine).length;
        const lans = opened.nodes.filter(isLan).length;
        setToast([t.toasts.gns3Opened(opened.name, machines, lans), ...warnings, t.toasts.undoBringsBack].join(" "));
      } catch (err) {
        setToast(err instanceof Gns3ImportError ? gns3ErrorText(t, err) : t.toasts.gns3Unreadable);
      }
    },
    /** A Compose file (one picked, or dropped, or the one in a dropped folder) opens as a lab (Undo brings back the one that was there). */
    importCompose: async (dropped: Dropped | File) => {
      try {
        const found = "name" in dropped ? { file: dropped, project: null } : await composeOf(dropped);
        if (!found || !engine) {
          setToast(found ? t.toasts.composeUnreadable : t.toasts.composeNone);
          return;
        }
        const read = importCompose(engine, await found.file.text(), found.project ?? "lab", found.file.name);
        if (!read.ok) {
          setToast([t.toasts.composeUnreadable, read.error].filter(Boolean).join(" "));
          return;
        }
        const opened = composeLab(read);
        replaceLab(lab, opened);
        fitWhenDrawn({ padding: 0.3, maxZoom: 1 });
        const notes = read.notes.length ? [t.toasts.composeNotes(read.notes.length)] : [];
        setToast([t.toasts.composeOpened(opened.name, read.machines.length, opened.nodes.filter((n) => isSwitch(n) && isHub(n)).length), ...notes, t.toasts.undoBringsBack].join(" "));
      } catch {
        setToast(t.toasts.composeUnreadable);
      }
    },
  };
}
