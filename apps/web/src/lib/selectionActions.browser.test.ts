import { describe, expect, it, vi } from "vite-plus/test";
import { observeSelectionActions } from "./selectionActions";

describe("observeSelectionActions", () => {
  it("consumes Escape only while an action element is shown", () => {
    using stack = new DisposableStack();
    // A side chat pane listens around the viewport; the main chat listens on the window.
    const pane = stack.adopt(document.body.appendChild(document.createElement("div")), (e) =>
      e.remove(),
    );
    const element = pane.appendChild(document.createElement("div"));
    let actionElement: HTMLElement | null = document.createElement("button");
    const onDismiss = vi.fn(() => {
      actionElement = null;
    });
    const actions = observeSelectionActions({
      element,
      getActionElement: () => actionElement,
      onSelection: () => {},
      onDismiss,
    });
    stack.defer(() => actions.dispose());
    const reached: string[] = [];
    const onPane = () => reached.push("pane");
    const onWindow = () => reached.push("window");
    pane.addEventListener("keydown", onPane);
    window.addEventListener("keydown", onWindow);
    stack.defer(() => {
      pane.removeEventListener("keydown", onPane);
      window.removeEventListener("keydown", onWindow);
    });
    const escape = (target: EventTarget) => {
      const event = new KeyboardEvent("keydown", {
        key: "Escape",
        bubbles: true,
        cancelable: true,
      });
      target.dispatchEvent(event);
      return event.defaultPrevented;
    };

    expect(escape(element)).toBe(true);
    expect(reached).toEqual([]);
    expect(escape(element)).toBe(false);
    expect(reached).toEqual(["pane", "window"]);

    reached.length = 0;
    actionElement = document.createElement("button");
    expect(escape(document.body)).toBe(true);
    expect(reached).toEqual([]);
    expect(onDismiss).toHaveBeenCalledTimes(3);
  });

  it("dismisses a hidden action on outside pointerdown and focusin without consuming Escape", () => {
    using stack = new DisposableStack();
    const element = stack.adopt(document.body.appendChild(document.createElement("div")), (e) =>
      e.remove(),
    );
    const outside = stack.adopt(document.body.appendChild(document.createElement("button")), (e) =>
      e.remove(),
    );
    let active = true;
    const onDismiss = vi.fn(() => {
      active = false;
    });
    const actions = observeSelectionActions({
      element,
      getActionElement: () => null,
      hasAction: () => active,
      onSelection: () => {},
      onDismiss,
    });
    stack.defer(() => actions.dispose());

    outside.dispatchEvent(
      new PointerEvent("pointerdown", { bubbles: true, button: 0, isPrimary: true }),
    );
    expect(onDismiss).toHaveBeenCalledTimes(1);
    expect(active).toBe(false);
    window.dispatchEvent(
      new PointerEvent("pointerup", { bubbles: true, button: 0, isPrimary: true }),
    );

    active = true;
    outside.focus();
    expect(onDismiss).toHaveBeenCalledTimes(2);
    expect(active).toBe(false);

    active = true;
    const esc = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
    outside.dispatchEvent(esc);
    expect(esc.defaultPrevented).toBe(false);
    expect(onDismiss).toHaveBeenCalledTimes(3);
    expect(active).toBe(false);
  });
});
