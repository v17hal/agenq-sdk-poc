/**
 * Visual highlight overlay used in demo mode. Draws a brief outline
 * directly on top of the element the SDK is about to interact with, so
 * a human watching the screen can see the robot driving the UI.
 *
 * The overlay is a fixed-position div outside the host's layout flow, so
 * it cannot affect host scroll/reflow. Position is derived from the
 * element's bounding rect at draw time.
 */
const OVERLAY_ID = "agenq-highlight-overlay";

const ensureOverlay = (): HTMLDivElement => {
  let el = document.getElementById(OVERLAY_ID) as HTMLDivElement | null;
  if (el) return el;
  el = document.createElement("div");
  el.id = OVERLAY_ID;
  el.style.cssText = [
    "position:fixed",
    "pointer-events:none",
    "z-index:2147483646",
    "border:2px solid #58a6ff",
    "border-radius:4px",
    "background:rgba(88,166,255,0.15)",
    "box-shadow:0 0 0 4px rgba(88,166,255,0.25)",
    "transition:all 120ms ease-out",
    "opacity:0",
  ].join(";");
  document.body.appendChild(el);
  return el;
};

export const flashHighlight = async (target: HTMLElement, durationMs = 450): Promise<void> => {
  const overlay = ensureOverlay();
  const r = target.getBoundingClientRect();
  overlay.style.left = `${r.left - 3}px`;
  overlay.style.top = `${r.top - 3}px`;
  overlay.style.width = `${r.width + 6}px`;
  overlay.style.height = `${r.height + 6}px`;
  overlay.style.opacity = "1";
  // Scroll target into view if off-screen so the human can see it.
  if (r.top < 0 || r.bottom > window.innerHeight) {
    target.scrollIntoView({ block: "center", behavior: "smooth" });
  }
  await new Promise<void>((res) => setTimeout(res, durationMs));
  overlay.style.opacity = "0";
};

export const clearHighlight = (): void => {
  const el = document.getElementById(OVERLAY_ID);
  if (el) el.style.opacity = "0";
};
