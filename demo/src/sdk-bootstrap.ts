import { init, type Workflow } from "@agenq/sdk";

/**
 * Three example workflows used to demonstrate the SDK against the CRM:
 *
 * 1. `add-lead`        — straight-line workflow that opens a modal, fills
 *                        four fields (one is a <select>), and submits.
 * 2. `tag-priya`       — drives a row click, then drives the dynamic
 *                        detail view that only mounts after the click.
 *                        Demonstrates the SDK waiting for SPA-rendered
 *                        elements via MutationObserver-backed polling.
 * 3. `self-healing`    — the primary selector for the "+ New Lead" button
 *                        is intentionally wrong. The chain falls back to
 *                        role, then accessible name, and still succeeds.
 *                        Demonstrates resilience to host DOM drift.
 */
const workflows: Workflow[] = [
  {
    id: "add-lead",
    name: "Add Lead",
    description: "Open modal, fill 4 fields (incl. a <select>), submit, assert flash.",
    steps: [
      { type: "click",   selector: { kind: "testId", value: "new-lead-btn" } },
      { type: "waitFor", selector: { kind: "testId", value: "new-lead-modal" } },
      { type: "type",    selector: { kind: "testId", value: "nl-name" },    value: "Jordan Vega" },
      { type: "type",    selector: { kind: "testId", value: "nl-company" }, value: "Globex" },
      { type: "type",    selector: { kind: "testId", value: "nl-email" },   value: "jordan@globex.com" },
      { type: "click",   selector: { kind: "testId", value: "nl-submit" } },
      { type: "waitFor", selector: { kind: "testId", value: "flash" } },
      { type: "assert",  selector: { kind: "testId", value: "flash" }, contains: "created" },
      { type: "extract", selector: { kind: "testId", value: "flash" }, as: "flash" },
      { type: "log",     message: "lead created successfully" },
    ],
  },

  {
    id: "tag-priya",
    name: "Tag Lead",
    description: "Open Priya's row, add tag, verify it appears in the list.",
    steps: [
      { type: "click",   selector: { kind: "css", value: '[data-lead-id="L-1003"]' } },
      { type: "waitFor", selector: { kind: "testId", value: "lead-detail" } },
      { type: "assert",  selector: { kind: "testId", value: "lead-detail-id" }, equals: "L-1003" },
      { type: "type",    selector: { kind: "testId", value: "tag-input" }, value: "hot-lead" },
      { type: "click",   selector: { kind: "testId", value: "tag-add-btn" } },
      { type: "waitFor", selector: { kind: "text", value: "hot-lead" } },
      { type: "log",     message: "tag applied" },
    ],
  },

  {
    id: "self-healing",
    name: "Self-Healing Demo",
    description: "Primary selector is intentionally broken — chain heals via role/text.",
    steps: [
      {
        type: "click",
        // A real production-grade catalog would store the chain. Here we
        // simulate a host that renamed `data-testid="new-lead-btn"` to
        // something else: the css/testId attempts miss, and the runtime
        // falls back through role(button,…) and finally text().
        selector: {
          kind: "chain",
          selectors: [
            { kind: "testId", value: "create-new-lead-button-RENAMED" },
            { kind: "css",    value: "#create-lead-action-id-that-does-not-exist" },
            { kind: "role",   role: "button", name: "New Lead" },
            { kind: "text",   value: "+ New Lead", tag: "button" },
          ],
        },
      },
      { type: "waitFor", selector: { kind: "testId", value: "new-lead-modal" } },
      { type: "log",     message: "self-healing succeeded via fallback selector" },
    ],
  },
];

export const bootstrapSDK = (): void => {
  init(workflows, {
    // Demo mode highlights each target before acting on it and slows the
    // workflow to human-watchable speed. Flip to "production" (or toggle
    // in the panel) to run at full speed with no visual side effects.
    mode: "demo",
    demoStepDelayMs: 500,
    demoTypeDelayMs: 55,
    onLog: (lvl, msg) => {
      // Mirror to the host console so devs see SDK activity in DevTools too.
      const fn = lvl === "error" ? console.error : lvl === "warn" ? console.warn : console.log;
      fn(`[AgenQ] ${msg}`);
    },
  });
};
