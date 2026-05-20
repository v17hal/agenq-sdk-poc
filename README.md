# AgenQ SDK — MVP / Proof of Concept

A working proof of concept for an injectable JavaScript SDK that executes
declarative workflows against a host web application's live DOM — the core
capability described in the AgenQ Frontend SDK Engineer role.

## What this demonstrates

This POC stands up the hard parts of the problem end-to-end:

1. **Resilient selector resolution** — a chained resolver (data-attrs → ARIA →
   text → structural) with confidence scoring and a self-healing fallback when
   the host DOM changes.
2. **React-safe action execution** — synthetic events that correctly trip
   React's internal `_valueTracker`, so `type` and `click` actions register the
   same way a real user interaction would.
3. **Workflow runtime** — a declarative JSON workflow format with `find`,
   `click`, `type`, `extract`, `assert`, `waitFor`, and `branch` steps,
   executed by an interpreter with retry, timeout, and per-step tracing.
4. **DOM observation** — `MutationObserver`-backed wait primitives for SPA
   route changes and dynamic content.
5. **Sandboxed in-page UI** — a floating control panel rendered inside a Shadow
   DOM so the SDK's UI cannot collide with the host app's CSS.
6. **Embed model** — the SDK is delivered as a single ES module the host loads
   with one line, then calls `AgenQ.run(workflow)` from anywhere.

## What's intentionally out of scope for the MVP

- Cross-origin iframe coordination (designed for, not wired up)
- Auth / backend wire-up (the SDK is standalone here)
- Production bundling / CSP hardening (the architecture supports it)
- Telemetry pipeline (event hooks exist; no transport)

These are the next layers and are straightforward to add once the foundation
is approved.

## Running the demo

```bash
npm install
npm run dev
```

Open the printed URL. You'll see a CRM-style React app (the *host product*) with
a floating **AgenQ** panel in the bottom-right. The panel ships three example
workflows:

- **Add Lead** — fills the new-lead form and submits it
- **Bulk Tag** — opens each lead, applies a tag, saves
- **Self-Healing Demo** — runs a workflow whose original selector has been
  intentionally broken to show the fallback resolver finding the element anyway

Click *Run* on any workflow to watch the SDK drive the host app. Every step is
logged in the panel with timing and the resolved element.

## File map

- `sdk/src/selector.ts` — selector engine
- `sdk/src/events.ts` — React-compatible event synthesis
- `sdk/src/runtime.ts` — workflow interpreter
- `sdk/src/panel.ts` — Shadow-DOM control panel
- `demo/src/App.tsx` — host React app (mimics an enterprise CRM)

## Tech choices and why

- **TypeScript, zero runtime deps in the SDK** — every kB matters when you're
  injected into someone else's app, and zero deps means no version conflicts
  with the host.
- **Vite for the demo only** — fastest path to a runnable POC; the SDK itself
  is framework-agnostic.
- **Shadow DOM for SDK UI** — the only reliable way to render UI inside an
  arbitrary host without CSS bleed.

## Suggested next milestones

1. Production bundle (tsup, dual ESM/CJS, source maps, < 15kB gzipped target)
2. Cross-frame coordination over `postMessage`
3. Workflow recorder (click-through to generate the JSON)
4. Selector telemetry → backend (which selectors heal, which break)
5. Playwright-driven test harness against real React/Angular fixtures
