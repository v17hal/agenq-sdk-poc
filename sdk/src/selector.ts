import type { Selector } from "./types";

export interface ResolveResult {
  element: HTMLElement;
  via: string;
  confidence: number;
}

const isVisible = (el: Element): boolean => {
  const he = el as HTMLElement;
  if (!he.isConnected) return false;
  const rect = he.getBoundingClientRect();
  if (rect.width === 0 && rect.height === 0) return false;
  const style = getComputedStyle(he);
  if (style.visibility === "hidden" || style.display === "none") return false;
  return true;
};

const queryCss = (root: ParentNode, value: string): HTMLElement | null => {
  try {
    const el = root.querySelector(value);
    return el && isVisible(el) ? (el as HTMLElement) : null;
  } catch {
    return null;
  }
};

const queryTestId = (root: ParentNode, value: string): HTMLElement | null => {
  return (
    queryCss(root, `[data-testid="${CSS.escape(value)}"]`) ??
    queryCss(root, `[data-test="${CSS.escape(value)}"]`) ??
    queryCss(root, `[data-qa="${CSS.escape(value)}"]`)
  );
};

const queryRole = (root: ParentNode, role: string, name?: string): HTMLElement | null => {
  const candidates = Array.from(root.querySelectorAll<HTMLElement>(`[role="${CSS.escape(role)}"]`));
  // Also include implicit roles for common tags
  const implicitRoleMap: Record<string, string[]> = {
    button: ["button"],
    link: ["a[href]"],
    textbox: ["input:not([type=hidden])", "textarea"],
    heading: ["h1", "h2", "h3", "h4", "h5", "h6"],
  };
  for (const sel of implicitRoleMap[role] ?? []) {
    candidates.push(...Array.from(root.querySelectorAll<HTMLElement>(sel)));
  }
  const visible = candidates.filter(isVisible);
  if (!name) return visible[0] ?? null;
  const lower = name.toLowerCase();
  return (
    visible.find((el) => {
      const accName = (
        el.getAttribute("aria-label") ??
        el.getAttribute("title") ??
        el.textContent ??
        ""
      ).trim().toLowerCase();
      return accName === lower || accName.includes(lower);
    }) ?? null
  );
};

const queryText = (root: ParentNode, value: string, tag?: string): HTMLElement | null => {
  const lower = value.toLowerCase();
  const scope = tag ? root.querySelectorAll<HTMLElement>(tag) : root.querySelectorAll<HTMLElement>("*");
  let best: { el: HTMLElement; score: number } | null = null;
  for (const el of Array.from(scope)) {
    if (!isVisible(el)) continue;
    const text = (el.textContent ?? "").trim().toLowerCase();
    if (!text) continue;
    if (text === lower) {
      // Prefer most specific (deepest) exact match
      const depth = depthOf(el);
      if (!best || depth > best.score) best = { el, score: depth };
    } else if (!best && text.includes(lower) && text.length < lower.length * 4) {
      best = { el, score: 0 };
    }
  }
  return best?.el ?? null;
};

const depthOf = (el: Element): number => {
  let d = 0;
  let cur: Element | null = el;
  while (cur) {
    d++;
    cur = cur.parentElement;
  }
  return d;
};

/**
 * Per-attempt callback used so the UI layer can render each strategy
 * the resolver tries — that's what makes the self-healing behavior
 * visible to a human watching the demo.
 */
export type AttemptListener = (info: { strategy: string; ok: boolean }) => void;

/**
 * Resolve a selector against the document, trying its primary strategy first
 * and then falling back through other strategies if a `chain` is provided.
 *
 * Returns the matched element plus the strategy that succeeded — the runtime
 * logs this so we can see when the SDK is self-healing past a stale selector.
 */
export const resolve = (
  selector: Selector,
  root: ParentNode = document,
  onAttempt?: AttemptListener,
): ResolveResult | null => {
  const tryOne = (s: Selector, emitLeaf: boolean): ResolveResult | null => {
    switch (s.kind) {
      case "css": {
        const el = queryCss(root, s.value);
        const strategy = `css(${s.value})`;
        if (emitLeaf) onAttempt?.({ strategy, ok: !!el });
        return el ? { element: el, via: strategy, confidence: 0.9 } : null;
      }
      case "testId": {
        const el = queryTestId(root, s.value);
        const strategy = `testId(${s.value})`;
        if (emitLeaf) onAttempt?.({ strategy, ok: !!el });
        return el ? { element: el, via: strategy, confidence: 1.0 } : null;
      }
      case "role": {
        const el = queryRole(root, s.role, s.name);
        const strategy = `role(${s.role}${s.name ? `,${s.name}` : ""})`;
        if (emitLeaf) onAttempt?.({ strategy, ok: !!el });
        return el ? { element: el, via: strategy, confidence: 0.8 } : null;
      }
      case "text": {
        const el = queryText(root, s.value, s.tag);
        const strategy = `text(${s.value})`;
        if (emitLeaf) onAttempt?.({ strategy, ok: !!el });
        return el ? { element: el, via: strategy, confidence: 0.6 } : null;
      }
      case "chain": {
        // Within a chain we always emit each child attempt — that's the
        // whole point of demoing the fallback behavior.
        for (const inner of s.selectors) {
          const r = tryOne(inner, true);
          if (r) return { ...r, via: `chain→${r.via}` };
        }
        return null;
      }
    }
  };
  // Top-level non-chain calls don't emit attempts — the resolver is
  // polled by waitForSelector and would otherwise flood the log.
  return tryOne(selector, selector.kind === "chain" ? false : false);
};

/**
 * Poll `resolve` until it returns, or timeout.
 *
 * `onAttempt` only fires for the *final* successful resolution pass, so
 * we get one clean set of attempt events per chain — not one per
 * requestAnimationFrame tick while we wait for the modal to mount.
 */
export const waitForSelector = (
  selector: Selector,
  timeoutMs = 5000,
  root: ParentNode = document,
  onAttempt?: AttemptListener,
): Promise<ResolveResult> => {
  return new Promise((res, rej) => {
    const started = Date.now();
    const check = () => {
      // First pass: silent — just probe whether anything matches.
      const r = resolve(selector, root);
      if (r) {
        // Second pass with listener attached, so the UI sees each
        // child of a chain in order (and we never log misses during
        // the waiting period itself).
        resolve(selector, root, onAttempt);
        return res(r);
      }
      if (Date.now() - started >= timeoutMs) {
        return rej(new Error(`waitForSelector timed out: ${describe(selector)}`));
      }
      requestAnimationFrame(check);
    };
    check();
  });
};

export const describe = (s: Selector): string => {
  switch (s.kind) {
    case "css": return `css:${s.value}`;
    case "testId": return `testId:${s.value}`;
    case "role": return `role:${s.role}${s.name ? `[${s.name}]` : ""}`;
    case "text": return `text:${s.value}`;
    case "chain": return `chain[${s.selectors.map(describe).join("|")}]`;
  }
};
