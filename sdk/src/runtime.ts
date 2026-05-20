import type { RunResult, SDKOptions, Selector, Step, StepTrace, Workflow } from "./types";
import { describe, resolve, waitForSelector } from "./selector";
import { realClick, realType } from "./events";
import { clearHighlight, flashHighlight } from "./highlight";

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

export class WorkflowRuntime {
  private readonly opts: Required<Pick<SDKOptions, "defaultTimeoutMs" | "mode" | "demoStepDelayMs" | "demoTypeDelayMs">> & SDKOptions;

  constructor(opts: SDKOptions = {}) {
    this.opts = {
      defaultTimeoutMs: 5000,
      mode: "production",
      demoStepDelayMs: 600,
      demoTypeDelayMs: 60,
      ...opts,
    };
  }

  private get isDemo(): boolean { return this.opts.mode === "demo"; }

  setMode(mode: "demo" | "production"): void {
    this.opts.mode = mode;
    if (mode !== "demo") clearHighlight();
  }

  async run(workflow: Workflow): Promise<RunResult> {
    const startedAt = Date.now();
    const traces: StepTrace[] = [];
    const context: Record<string, unknown> = {};
    let status: "ok" | "error" = "ok";

    this.opts.onLog?.("info", `▶ workflow start: ${workflow.name}`, { id: workflow.id });

    for (let i = 0; i < workflow.steps.length; i++) {
      const step = workflow.steps[i];
      const t0 = performance.now();
      const trace: StepTrace = {
        index: i,
        step,
        status: "ok",
        startedAt: Date.now(),
        durationMs: 0,
      };
      try {
        const via = await this.runStep(step, context, i);
        if (via) trace.resolvedVia = via;
        trace.durationMs = performance.now() - t0;
        traces.push(trace);
        this.opts.onStep?.(trace);
      } catch (err) {
        trace.status = "error";
        trace.error = err instanceof Error ? err.message : String(err);
        trace.durationMs = performance.now() - t0;
        traces.push(trace);
        this.opts.onStep?.(trace);
        status = "error";
        this.opts.onLog?.("error", `step ${i} failed: ${trace.error}`);
        break;
      }
    }

    const result: RunResult = {
      workflowId: workflow.id,
      status,
      traces,
      context,
      startedAt,
      durationMs: Date.now() - startedAt,
    };
    this.opts.onLog?.("info", `■ workflow ${status}: ${workflow.name} (${result.durationMs}ms)`);
    if (this.isDemo) clearHighlight();
    return result;
  }

  /**
   * Build an attempt listener for the resolver. In demo mode it also
   * pauses briefly between failed attempts so a human watching can
   * follow the chain falling through each strategy.
   */
  private attemptListener(stepIndex: number): ((i: { strategy: string; ok: boolean }) => void) | undefined {
    if (!this.opts.onAttempt && !this.isDemo) return undefined;
    return (info) => {
      this.opts.onAttempt?.({ ...info, stepIndex });
    };
  }

  /**
   * Demo-mode wrapper around waitForSelector that synchronously walks the
   * chain *before* the real call, surfacing each failed attempt to the UI
   * with a short pause between them so the fallback is humanly visible.
   * In production mode this is a no-op pass-through.
   */
  private async resolveWithVisibleAttempts(
    selector: Selector,
    stepIndex: number,
  ): Promise<{ element: HTMLElement; via: string }> {
    const listener = this.attemptListener(stepIndex);
    if (this.isDemo && selector.kind === "chain") {
      // Pre-walk the chain visibly, pausing between each failed strategy.
      for (const inner of selector.selectors) {
        const r = resolve(inner);
        const strategy = describeStrategy(inner);
        listener?.({ strategy, ok: !!r });
        await sleep(420);
        if (r) {
          // Briefly flash the element we ultimately landed on so the
          // viewer connects the green log line to the on-screen element.
          await flashHighlight(r.element, 250);
          return { element: r.element, via: `chain→${r.via}` };
        }
      }
      // No member matched — fall through to waitForSelector so the
      // normal timeout / retry behavior kicks in (e.g. element not
      // mounted yet). It may still resolve once the DOM updates.
    }
    const r = await waitForSelector(
      selector,
      this.opts.defaultTimeoutMs,
      document,
      listener,
    );
    return { element: r.element, via: r.via };
  }

  private async runStep(step: Step, context: Record<string, unknown>, stepIndex: number): Promise<string | undefined> {
    if (this.isDemo) await sleep(this.opts.demoStepDelayMs);
    switch (step.type) {
      case "waitFor": {
        const r = await waitForSelector(step.selector, step.timeoutMs ?? this.opts.defaultTimeoutMs, document, this.attemptListener(stepIndex));
        if (this.isDemo) await flashHighlight(r.element, 300);
        return r.via;
      }
      case "click": {
        const r = await this.resolveWithVisibleAttempts(step.selector, stepIndex);
        if (this.isDemo) await flashHighlight(r.element);
        realClick(r.element);
        return r.via;
      }
      case "type": {
        const r = await this.resolveWithVisibleAttempts(step.selector, stepIndex);
        const el = r.element as HTMLInputElement | HTMLTextAreaElement;
        if (!("value" in el)) throw new Error(`type target is not an input: ${describe(step.selector)}`);
        if (this.isDemo) await flashHighlight(el, 250);
        await realType(el, step.value, step.clear ?? true, this.isDemo ? this.opts.demoTypeDelayMs : 0);
        return r.via;
      }
      case "extract": {
        const r = resolve(step.selector, document, this.attemptListener(stepIndex));
        if (!r) throw new Error(`extract target not found: ${describe(step.selector)}`);
        const v = step.attr ? r.element.getAttribute(step.attr) : r.element.textContent?.trim();
        context[step.as] = v;
        return r.via;
      }
      case "assert": {
        const r = resolve(step.selector, document, this.attemptListener(stepIndex));
        if (!r) throw new Error(`assert target not found: ${describe(step.selector)}`);
        const text = (r.element.textContent ?? "").trim();
        if (step.equals !== undefined && text !== step.equals) {
          throw new Error(`assert equals failed: expected "${step.equals}", got "${text}"`);
        }
        if (step.contains !== undefined && !text.includes(step.contains)) {
          throw new Error(`assert contains failed: "${text}" missing "${step.contains}"`);
        }
        return r.via;
      }
      case "sleep": {
        await sleep(step.ms);
        return undefined;
      }
      case "log": {
        this.opts.onLog?.("info", step.message);
        return undefined;
      }
    }
  }
}

const describeStrategy = (s: Selector): string => {
  switch (s.kind) {
    case "css":    return `css(${s.value})`;
    case "testId": return `testId(${s.value})`;
    case "role":   return `role(${s.role}${s.name ? `,${s.name}` : ""})`;
    case "text":   return `text(${s.value})`;
    case "chain":  return `chain[${s.selectors.length}]`;
  }
};
