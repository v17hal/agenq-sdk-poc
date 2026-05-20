import type { RunResult, StepTrace, Workflow } from "./types";
import { describe } from "./selector";

/**
 * Renders a floating control panel inside a closed Shadow DOM so the host
 * app's CSS cannot touch it. The panel is intentionally minimal — its job
 * is to demonstrate the SDK driving the host, not to be a polished UI.
 */
export interface PanelHandle {
  log: (level: "info" | "warn" | "error", message: string) => void;
  step: (trace: StepTrace) => void;
  attempt: (info: { strategy: string; ok: boolean }) => void;
  result: (result: RunResult) => void;
  destroy: () => void;
}

export interface MountPanelOptions {
  initialMode?: "demo" | "production";
  onModeChange?: (mode: "demo" | "production") => void;
}

export const mountPanel = (
  workflows: Workflow[],
  onRun: (id: string) => void,
  panelOpts: MountPanelOptions = {},
): PanelHandle => {
  const host = document.createElement("div");
  host.id = "agenq-sdk-root";
  host.style.cssText = "position:fixed;bottom:16px;right:16px;z-index:2147483647;";
  document.body.appendChild(host);
  const shadow = host.attachShadow({ mode: "closed" });

  const style = document.createElement("style");
  style.textContent = `
    :host, * { box-sizing: border-box; }
    .panel {
      width: 360px; max-height: 70vh; display: flex; flex-direction: column;
      font: 12px/1.4 ui-monospace, Menlo, Consolas, monospace;
      color: #e6edf3; background: #0d1117; border: 1px solid #30363d;
      border-radius: 10px; overflow: hidden;
      box-shadow: 0 12px 32px rgba(0,0,0,.4);
    }
    .hdr {
      display:flex; align-items:center; justify-content:space-between;
      padding: 10px 12px; background: #161b22; border-bottom: 1px solid #30363d;
    }
    .hdr b { font-size: 13px; color: #58a6ff; letter-spacing: .5px; }
    .hdr small { color: #7d8590; }
    .body { overflow:auto; padding: 8px 12px; }
    .wf { padding: 8px; border: 1px solid #30363d; border-radius: 6px; margin-bottom: 8px; }
    .wf .row { display:flex; justify-content:space-between; align-items:center; gap:8px; }
    .wf h4 { margin: 0; font-size: 12px; color: #e6edf3; }
    .wf p { margin: 4px 0 0; color: #7d8590; font-size: 11px; }
    button.run {
      background: #238636; color: white; border: 0; padding: 4px 10px;
      border-radius: 4px; cursor: pointer; font: inherit;
    }
    button.run:hover { background: #2ea043; }
    button.run:disabled { background: #30363d; cursor: not-allowed; }
    .mode {
      display:flex; align-items:center; gap:6px; font-size:11px; color:#7d8590;
    }
    .mode button {
      background:#21262d; color:#c9d1d9; border:1px solid #30363d;
      padding:2px 8px; border-radius:4px; cursor:pointer; font:inherit; font-size:11px;
    }
    .mode button.active { background:#1f6feb; color:white; border-color:#1f6feb; }
    .log {
      border-top: 1px solid #30363d; padding: 8px 12px;
      max-height: 220px; overflow:auto; background: #010409;
    }
    .log .line { white-space: pre-wrap; word-break: break-word; }
    .ok { color: #3fb950; }
    .err { color: #f85149; }
    .warn { color: #d29922; }
    .muted { color: #7d8590; }
    .attempt-miss { color: #d29922; padding-left: 14px; }
    .attempt-hit  { color: #3fb950; padding-left: 14px; font-weight: 600; }
    .clear {
      background:transparent; color:#7d8590; border:1px solid #30363d;
      border-radius:4px; padding:2px 6px; cursor:pointer; font:inherit;
    }
  `;

  const root = document.createElement("div");
  root.className = "panel";
  root.innerHTML = `
    <div class="hdr">
      <b>AgenQ SDK</b>
      <div class="mode">
        <button id="mode-demo">Demo</button>
        <button id="mode-prod">Fast</button>
      </div>
    </div>
    <div class="body" id="wfs"></div>
    <div class="log" id="log">
      <div class="line muted">SDK ready. Pick a workflow.</div>
    </div>
  `;
  shadow.append(style, root);

  const wfsEl = root.querySelector<HTMLDivElement>("#wfs")!;
  const logEl = root.querySelector<HTMLDivElement>("#log")!;
  const demoBtn = root.querySelector<HTMLButtonElement>("#mode-demo")!;
  const prodBtn = root.querySelector<HTMLButtonElement>("#mode-prod")!;

  let currentMode: "demo" | "production" = panelOpts.initialMode ?? "demo";
  const renderMode = () => {
    demoBtn.classList.toggle("active", currentMode === "demo");
    prodBtn.classList.toggle("active", currentMode === "production");
  };
  demoBtn.onclick = () => {
    if (currentMode === "demo") return;
    currentMode = "demo"; renderMode();
    panelOpts.onModeChange?.(currentMode);
    append("muted", `· mode → demo (highlights + step delays)`);
  };
  prodBtn.onclick = () => {
    if (currentMode === "production") return;
    currentMode = "production"; renderMode();
    panelOpts.onModeChange?.(currentMode);
    append("muted", `· mode → fast (production speed, no visuals)`);
  };
  renderMode();

  let running = false;
  const setRunning = (v: boolean) => {
    running = v;
    wfsEl.querySelectorAll<HTMLButtonElement>("button.run").forEach((b) => (b.disabled = v));
  };

  for (const wf of workflows) {
    const card = document.createElement("div");
    card.className = "wf";
    card.innerHTML = `
      <div class="row">
        <h4></h4>
        <button class="run">Run</button>
      </div>
      <p></p>
    `;
    card.querySelector("h4")!.textContent = wf.name;
    card.querySelector("p")!.textContent = wf.description ?? `${wf.steps.length} steps`;
    card.querySelector<HTMLButtonElement>("button.run")!.onclick = () => {
      if (running) return;
      setRunning(true);
      onRun(wf.id);
    };
    wfsEl.appendChild(card);
  }

  // Clear-log control
  const clearBtn = document.createElement("button");
  clearBtn.className = "clear";
  clearBtn.textContent = "clear log";
  clearBtn.style.cssText = "margin: 4px 0 0; float: right;";
  clearBtn.onclick = () => { logEl.innerHTML = ""; };
  wfsEl.appendChild(clearBtn);

  function append(cls: string, text: string) {
    const div = document.createElement("div");
    div.className = `line ${cls}`;
    div.textContent = text;
    logEl.appendChild(div);
    logEl.scrollTop = logEl.scrollHeight;
  }

  return {
    log: (level, msg) => append(level === "error" ? "err" : level === "warn" ? "warn" : "muted", `· ${msg}`),
    attempt: (info) => {
      const cls = info.ok ? "attempt-hit" : "attempt-miss";
      const sym = info.ok ? "✓ hit " : "✗ miss";
      append(cls, `   ${sym} ${info.strategy}`);
    },
    step: (t) => {
      const cls = t.status === "ok" ? "ok" : "err";
      const sym = t.status === "ok" ? "✓" : "✗";
      const via = t.resolvedVia ? ` [${t.resolvedVia}]` : "";
      const detail = t.error ? ` — ${t.error}` : "";
      const label = labelForStep(t);
      append(cls, `${sym} ${label}${via} (${t.durationMs.toFixed(0)}ms)${detail}`);
    },
    result: (r) => {
      append(r.status === "ok" ? "ok" : "err",
        `── ${r.status.toUpperCase()} · ${r.traces.length} steps · ${r.durationMs}ms ──`);
      setRunning(false);
    },
    destroy: () => host.remove(),
  };
};

const labelForStep = (t: StepTrace): string => {
  const s = t.step;
  switch (s.type) {
    case "waitFor": return `waitFor ${describe(s.selector)}`;
    case "click":   return `click ${describe(s.selector)}`;
    case "type":    return `type "${s.value}" → ${describe(s.selector)}`;
    case "extract": return `extract ${describe(s.selector)} → ${s.as}`;
    case "assert":  return `assert ${describe(s.selector)}`;
    case "sleep":   return `sleep ${s.ms}ms`;
    case "log":     return `log "${s.message}"`;
  }
};
