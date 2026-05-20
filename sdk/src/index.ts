import { WorkflowRuntime } from "./runtime";
import { mountPanel, type PanelHandle } from "./panel";
import type { RunResult, SDKOptions, Workflow } from "./types";

export type { Workflow, Step, Selector, RunResult, StepTrace, SDKOptions } from "./types";
export { resolve, waitForSelector, describe } from "./selector";

/**
 * Public SDK surface. The host page calls `init` once with a workflow catalog,
 * and the SDK either runs them programmatically via `run(id)` or via the
 * floating panel mounted in the page.
 */
export interface SDKInstance {
  run: (workflowId: string) => Promise<RunResult>;
  register: (workflow: Workflow) => void;
  destroy: () => void;
}

export const init = (
  workflows: Workflow[] = [],
  opts: SDKOptions & { panel?: boolean } = {},
): SDKInstance => {
  const catalog = new Map<string, Workflow>();
  for (const w of workflows) catalog.set(w.id, w);

  let panel: PanelHandle | null = null;
  const runtime = new WorkflowRuntime({
    ...opts,
    onLog: (lvl, msg, meta) => {
      panel?.log(lvl, msg);
      opts.onLog?.(lvl, msg, meta);
    },
    onStep: (t) => {
      panel?.step(t);
      opts.onStep?.(t);
    },
    onAttempt: (info) => {
      panel?.attempt(info);
      opts.onAttempt?.(info);
    },
  });

  const run = async (id: string): Promise<RunResult> => {
    const wf = catalog.get(id);
    if (!wf) throw new Error(`unknown workflow: ${id}`);
    const result = await runtime.run(wf);
    panel?.result(result);
    return result;
  };

  if (opts.panel !== false) {
    panel = mountPanel(
      [...catalog.values()],
      (id) => { void run(id); },
      {
        initialMode: opts.mode ?? "production",
        onModeChange: (mode) => runtime.setMode(mode),
      },
    );
  }

  return {
    run,
    register: (w) => { catalog.set(w.id, w); },
    destroy: () => panel?.destroy(),
  };
};
