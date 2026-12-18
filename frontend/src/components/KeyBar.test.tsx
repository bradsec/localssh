import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { KeyBar, type KeyBarProps } from "./KeyBar.js";
import { DEFAULT_KEY_ORDER, KEY_BAR_KEYS, NO_MODIFIERS } from "../terminalKeys.js";

const DEFAULT_KEYS = DEFAULT_KEY_ORDER.map((id) => KEY_BAR_KEYS.find((key) => key.id === id)!);

// jsdom lays nothing out, so the row's box is stubbed: 326px is the row at a
// 390px portrait screen, and 22 keys of 44px with 4px gaps and 5px padding
// make it 1066px wide.
let row = { clientWidth: 326, scrollWidth: 1066 };
let resizeCallbacks: (() => void)[] = [];

beforeEach(() => {
  row = { clientWidth: 326, scrollWidth: 1066 };
  resizeCallbacks = [];
  vi.stubGlobal(
    "ResizeObserver",
    class {
      constructor(callback: () => void) {
        resizeCallbacks.push(callback);
      }
      observe() {}
      disconnect() {}
      unobserve() {}
    },
  );
  const isRow = (element: HTMLElement) => element.classList.contains("key-bar__keys");
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockImplementation(function (
    this: HTMLElement,
  ) {
    return isRow(this) ? row.clientWidth : 0;
  });
  vi.spyOn(HTMLElement.prototype, "scrollWidth", "get").mockImplementation(function (
    this: HTMLElement,
  ) {
    return isRow(this) ? row.scrollWidth : 0;
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function renderBar(props: Partial<KeyBarProps> = {}) {
  const onKey = vi.fn();
  const onToggleModifier = vi.fn();
  const onToggleKeyboard = vi.fn();
  const onCapacityChange = vi.fn();
  const view = render(
    <KeyBar
      keys={DEFAULT_KEYS}
      fontSize={14}
      modifiers={NO_MODIFIERS}
      keyboardUp={false}
      onToggleKeyboard={onToggleKeyboard}
      onToggleModifier={onToggleModifier}
      onKey={onKey}
      onCapacityChange={onCapacityChange}
      {...props}
    />,
  );
  const rowElement = screen.getByTestId("key-bar-row");
  return { ...view, onKey, onToggleModifier, onToggleKeyboard, onCapacityChange, rowElement };
}

const nextFrame = () =>
  act(() => new Promise<void>((resolve) => requestAnimationFrame(() => resolve())));

function scrollRowTo(element: HTMLElement, left: number) {
  element.scrollLeft = left;
  fireEvent.scroll(element);
}

/** A touch press on a key: down at one point, optionally moved, then up. */
function press(
  key: HTMLElement,
  {
    dx = 0,
    dy = 0,
    cancel = false,
    between,
  }: Partial<{
    dx: number;
    dy: number;
    cancel: boolean;
    between: () => void;
  }> = {},
) {
  const start = { pointerId: 1, pointerType: "touch", clientX: 100, clientY: 800 };
  fireEvent.pointerDown(key, start);
  between?.();
  if (cancel) fireEvent.pointerCancel(key, start);
  const end = { ...start, clientX: start.clientX + dx, clientY: start.clientY + dy };
  fireEvent.pointerUp(key, end);
}

describe("KeyBar row", () => {
  it("shows Keyboard, then every key in order, and no More keys", () => {
    renderBar();
    const bar = screen.getByRole("toolbar", { name: "Terminal keys" });
    const names = within(bar)
      .getAllByRole("button")
      .map((button) => button.getAttribute("aria-label") ?? button.textContent);
    expect(names[0]).toBe("Show keyboard");
    expect(names.slice(1, 9)).toEqual([
      "ctrl",
      "Escape",
      "Tab",
      "Enter",
      "Up arrow",
      "Down arrow",
      "Left arrow",
      "Right arrow",
    ]);
    expect(names).toHaveLength(1 + 22);
    expect(within(screen.getByTestId("key-bar-row")).getAllByRole("button")).toHaveLength(22);
    expect(screen.queryByRole("button", { name: "More keys" })).toBeNull();
    expect(screen.queryByRole("group", { name: "More keys" })).toBeNull();
  });

  it.each([
    [256, 5],
    [311, 6],
    [326, 6],
    [366, 7],
  ])("reports %ipx of row as %i keys in view without sliding", (width, keys) => {
    row.clientWidth = width;
    const { onCapacityChange } = renderBar();
    expect(onCapacityChange).toHaveBeenLastCalledWith(keys);
  });

  it("measures again when the row resizes", () => {
    const { onCapacityChange } = renderBar();
    row.clientWidth = 256;
    act(() => resizeCallbacks.forEach((callback) => callback()));
    expect(onCapacityChange).toHaveBeenLastCalledWith(5);
  });

  it("fades the edges keys continue past, and neither when nothing overflows", async () => {
    const { rowElement } = renderBar();
    expect(rowElement).toHaveAttribute("data-more-after");
    expect(rowElement).not.toHaveAttribute("data-more-before");

    scrollRowTo(rowElement, 100);
    await nextFrame();
    expect(rowElement).toHaveAttribute("data-more-after");
    expect(rowElement).toHaveAttribute("data-more-before");

    scrollRowTo(rowElement, row.scrollWidth - row.clientWidth);
    await nextFrame();
    expect(rowElement).not.toHaveAttribute("data-more-after");
    expect(rowElement).toHaveAttribute("data-more-before");

    scrollRowTo(rowElement, 0);
    row.scrollWidth = row.clientWidth;
    act(() => resizeCallbacks.forEach((callback) => callback()));
    expect(rowElement).not.toHaveAttribute("data-more-after");
    expect(rowElement).not.toHaveAttribute("data-more-before");
  });

  it("checks the fades again when the keys change", () => {
    const { rowElement, rerender } = renderBar();
    row.scrollWidth = row.clientWidth;
    rerender(
      <KeyBar
        keys={DEFAULT_KEYS.slice(0, 3)}
        fontSize={14}
        modifiers={NO_MODIFIERS}
        keyboardUp={false}
        onToggleKeyboard={() => {}}
        onToggleModifier={() => {}}
        onKey={() => {}}
      />,
    );
    expect(rowElement).not.toHaveAttribute("data-more-after");
  });

  it("says where to add keys inside the row when there are none", () => {
    renderBar({ keys: [] });
    expect(
      within(screen.getByTestId("key-bar-row")).getByText(
        "No keys. Add keys in Settings, Key bar.",
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Show keyboard" })).toBeInTheDocument();
  });
});

describe("KeyBar drag versus tap", () => {
  it("sends a key on a tap", () => {
    const { onKey } = renderBar();
    press(screen.getByRole("button", { name: "Right arrow" }));
    expect(onKey).toHaveBeenCalledTimes(1);
    expect(onKey).toHaveBeenCalledWith(expect.objectContaining({ id: "right" }));
  });

  it("keeps the terminal's focus by cancelling the press's default", () => {
    renderBar();
    const key = screen.getByRole("button", { name: "Tab" });
    const down = new PointerEvent("pointerdown", { bubbles: true, cancelable: true });
    key.dispatchEvent(down);
    expect(down.defaultPrevented).toBe(true);
  });

  it("sends a tap that moved 6px", () => {
    const { onKey } = renderBar();
    press(screen.getByRole("button", { name: "Tab" }), { dx: 6, dy: -6 });
    expect(onKey).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["sideways", { dx: 60 }],
    ["vertically", { dy: 20 }],
    ["just past the slop", { dx: -11 }],
  ])("sends nothing when the press moved %s", (_name, move) => {
    const { onKey } = renderBar();
    press(screen.getByRole("button", { name: "Escape" }), move);
    expect(onKey).not.toHaveBeenCalled();
  });

  it("sends nothing when the browser took the touch for a pan", () => {
    const { onKey } = renderBar();
    press(screen.getByRole("button", { name: "Escape" }), { cancel: true });
    expect(onKey).not.toHaveBeenCalled();
  });

  it("sends nothing when the row moved under the press", () => {
    const { onKey, rowElement } = renderBar();
    press(screen.getByRole("button", { name: "Escape" }), {
      between: () => {
        rowElement.scrollLeft = 3;
      },
    });
    expect(onKey).not.toHaveBeenCalled();
  });

  it("does not arm ctrl on a drag that starts on it, and arms it on a tap", () => {
    const { onToggleModifier } = renderBar();
    const ctrl = screen.getByRole("button", { name: "ctrl" });
    press(ctrl, { dx: 60 });
    expect(onToggleModifier).not.toHaveBeenCalled();
    press(ctrl);
    expect(onToggleModifier).toHaveBeenCalledWith("ctrl");
  });

  it("treats a press that catches a moving row as a stop, and the next tap sends", () => {
    let now = 1_000;
    vi.spyOn(performance, "now").mockImplementation(() => now);
    const { onKey, rowElement } = renderBar();
    const tab = screen.getByRole("button", { name: "Tab" });
    scrollRowTo(rowElement, 40);
    now += 50;
    press(tab);
    expect(onKey).not.toHaveBeenCalled();
    now += 200;
    press(tab);
    expect(onKey).toHaveBeenCalledTimes(1);
  });

  it("ignores a release from another pointer or a press that began on another key", () => {
    const { onKey } = renderBar();
    const tab = screen.getByRole("button", { name: "Tab" });
    fireEvent.pointerDown(tab, { pointerId: 1, clientX: 10, clientY: 10 });
    fireEvent.pointerUp(tab, { pointerId: 2, clientX: 10, clientY: 10 });
    fireEvent.pointerDown(screen.getByRole("button", { name: "Escape" }), {
      pointerId: 3,
      clientX: 10,
      clientY: 10,
    });
    fireEvent.pointerUp(tab, { pointerId: 3, clientX: 10, clientY: 10 });
    fireEvent.pointerUp(tab, { pointerId: 4, clientX: 10, clientY: 10 });
    expect(onKey).not.toHaveBeenCalled();
  });

  it("sends on a hardware Enter or Space click, which has no pointer", () => {
    const { onKey } = renderBar();
    fireEvent.click(screen.getByRole("button", { name: "Right arrow" }), { detail: 0 });
    expect(onKey).toHaveBeenCalledTimes(1);
  });

  it("slides but sends nothing while disabled", () => {
    const { onKey, onToggleModifier } = renderBar({ disabled: true });
    expect(screen.queryByRole("button", { name: /keyboard/i })).toBeNull();
    const escape = screen.getByRole("button", { name: "Escape" });
    expect(escape).toHaveAttribute("aria-disabled", "true");
    press(escape);
    press(screen.getByRole("button", { name: "ctrl" }));
    expect(onKey).not.toHaveBeenCalled();
    expect(onToggleModifier).not.toHaveBeenCalled();
  });
});

describe("KeyBar keyboard focus", () => {
  it("scrolls a focused key into view", () => {
    const scrollIntoView = vi.fn();
    HTMLElement.prototype.scrollIntoView = scrollIntoView;
    try {
      renderBar();
      const right = screen.getByRole("button", { name: "Right arrow" });
      act(() => right.focus());
      expect(scrollIntoView).toHaveBeenCalledWith({ block: "nearest", inline: "nearest" });
      expect(scrollIntoView.mock.contexts[0]).toBe(right);
    } finally {
      delete (HTMLElement.prototype as Partial<HTMLElement>).scrollIntoView;
    }
  });
});
