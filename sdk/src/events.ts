/**
 * React installs a `_valueTracker` on controlled inputs and compares the
 * tracked value against the current value to decide whether to fire onChange.
 * Assigning `el.value = x` directly bypasses the native setter, so the tracker
 * never sees the change. We call the native setter explicitly so React's
 * change detection picks the new value up.
 *
 * Reference: facebook/react#11488 — this is the canonical workaround that
 * automation libraries (Cypress, Testing Library) use under the hood.
 */
const setNativeValue = (el: HTMLInputElement | HTMLTextAreaElement, value: string): void => {
  const proto = Object.getPrototypeOf(el);
  const desc = Object.getOwnPropertyDescriptor(proto, "value");
  const setter = desc?.set;
  const protoSetter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set
    ?? Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")?.set;

  if (setter && setter !== protoSetter && protoSetter) {
    protoSetter.call(el, value);
  } else if (setter) {
    setter.call(el, value);
  } else {
    el.value = value;
  }
};

export const realClick = (el: HTMLElement): void => {
  el.focus?.();
  const opts: MouseEventInit = { bubbles: true, cancelable: true, view: window, button: 0 };
  el.dispatchEvent(new MouseEvent("mousedown", opts));
  el.dispatchEvent(new MouseEvent("mouseup", opts));
  el.dispatchEvent(new MouseEvent("click", opts));
};

export const realType = async (
  el: HTMLInputElement | HTMLTextAreaElement,
  value: string,
  clear = true,
  perCharDelayMs = 0,
): Promise<void> => {
  el.focus();
  if (clear) {
    setNativeValue(el, "");
    el.dispatchEvent(new Event("input", { bubbles: true }));
  }
  // Per-character so React-controlled inputs that gate on length, debounce,
  // or compute derived state see realistic progression.
  let current = clear ? "" : el.value;
  for (const ch of value) {
    current += ch;
    setNativeValue(el, current);
    el.dispatchEvent(new InputEvent("input", { bubbles: true, data: ch, inputType: "insertText" }));
    if (perCharDelayMs > 0) {
      await new Promise<void>((res) => setTimeout(res, perCharDelayMs));
    }
  }
  el.dispatchEvent(new Event("change", { bubbles: true }));
  el.dispatchEvent(new FocusEvent("blur", { bubbles: true }));
};
