export type Selector =
  | { kind: "css"; value: string }
  | { kind: "testId"; value: string }
  | { kind: "role"; role: string; name?: string }
  | { kind: "text"; value: string; tag?: string }
  | { kind: "chain"; selectors: Selector[] };

export type Step =
  | { type: "waitFor"; selector: Selector; timeoutMs?: number }
  | { type: "click"; selector: Selector }
  | { type: "type"; selector: Selector; value: string; clear?: boolean }
  | { type: "extract"; selector: Selector; as: string; attr?: string }
  | { type: "assert"; selector: Selector; equals?: string; contains?: string }
  | { type: "sleep"; ms: number }
  | { type: "log"; message: string };

export interface Workflow {
  id: string;
  name: string;
  description?: string;
  steps: Step[];
}

export interface StepTrace {
  index: number;
  step: Step;
  status: "ok" | "error";
  startedAt: number;
  durationMs: number;
  resolvedVia?: string;
  error?: string;
  extracted?: Record<string, unknown>;
}

export interface RunResult {
  workflowId: string;
  status: "ok" | "error";
  traces: StepTrace[];
  context: Record<string, unknown>;
  startedAt: number;
  durationMs: number;
}

export type LogLevel = "info" | "warn" | "error";

export interface SDKOptions {
  defaultTimeoutMs?: number;
  /**
   * "demo" slows steps down and visually highlights each target before
   * acting on it, so a human watching the screen can see what the SDK is
   * doing. "production" runs at full speed with no visual side-effects.
   */
  mode?: "demo" | "production";
  /** Per-step delay in demo mode. Default: 600ms. */
  demoStepDelayMs?: number;
  /** Per-character typing delay in demo mode. Default: 60ms. */
  demoTypeDelayMs?: number;
  onLog?: (level: LogLevel, message: string, meta?: unknown) => void;
  onStep?: (trace: StepTrace) => void;
  /**
   * Fires once per individual selector strategy attempted during a chain
   * resolution. Used by the panel to visually show fallback behavior.
   */
  onAttempt?: (info: { strategy: string; ok: boolean; stepIndex: number }) => void;
}
