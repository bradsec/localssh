import { describe, expect, it } from "vitest";
import {
  applyModifiers,
  controlCode,
  cycleModifier,
  DEFAULT_KEY_ORDER,
  LEGACY_DEFAULT_KEY_ORDER_1,
  keySequence,
  KEY_BAR_KEYS,
  NO_MODIFIERS,
  resolveKeyOrder,
  spendModifiers,
  type ModifierState,
} from "./terminalKeys.js";

describe("cycleModifier", () => {
  it("goes off, armed for one key, locked, and back off", () => {
    expect(cycleModifier("off")).toBe("once");
    expect(cycleModifier("once")).toBe("locked");
    expect(cycleModifier("locked")).toBe("off");
  });
});

describe("controlCode", () => {
  it("maps letters to their control code in either case", () => {
    expect(controlCode("c")).toBe("\x03");
    expect(controlCode("C")).toBe("\x03");
    expect(controlCode("a")).toBe("\x01");
    expect(controlCode("z")).toBe("\x1a");
  });

  it("maps the punctuation that carries a control code", () => {
    expect(controlCode("[")).toBe("\x1b");
    expect(controlCode("\\")).toBe("\x1c");
    expect(controlCode("?")).toBe("\x7f");
    expect(controlCode(" ")).toBe("\x00");
  });

  it("reports characters with no control code", () => {
    expect(controlCode("1")).toBeNull();
    expect(controlCode("é")).toBeNull();
    expect(controlCode("ab")).toBeNull();
  });
});

describe("keySequence", () => {
  it("sends a key's literal bytes", () => {
    const escape = KEY_BAR_KEYS.find((key) => key.id === "esc");
    expect(escape && keySequence(escape, false)).toBe("\x1b");
  });

  it("labels Backspace clearly without changing its bytes or accessible name", () => {
    const backspace = KEY_BAR_KEYS.find((key) => key.id === "backspace");
    expect(backspace).toMatchObject({ label: "bksp", ariaLabel: "Backspace" });
    expect(backspace && keySequence(backspace, false)).toBe("\x7f");
  });

  // Full-screen programs such as vim and less switch cursor keys to the
  // application encoding, and the other one is ignored or echoed as text.
  it("encodes cursor keys for the terminal's current mode", () => {
    const up = KEY_BAR_KEYS.find((key) => key.id === "up");
    if (!up) throw new Error("expected an up key");

    expect(keySequence(up, false)).toBe("\x1b[A");
    expect(keySequence(up, true)).toBe("\x1bOA");
  });

  it("gives every byte key on the bar something to send", () => {
    for (const key of KEY_BAR_KEYS) {
      if (key.modifier || key.action) continue;
      expect(keySequence(key, false)).not.toBe("");
    }
  });

  it("sends ESC [ Z for Shift Tab, spoken as Shift Tab", () => {
    const key = KEY_BAR_KEYS.find((entry) => entry.id === "shift-tab");
    expect(key && keySequence(key, false)).toBe("\x1b[Z");
    expect(key?.ariaLabel).toBe("Shift Tab");
  });

  it("carries modifiers and text size as ordinary items that send no bytes", () => {
    const byId = (id: string) => KEY_BAR_KEYS.find((key) => key.id === id);
    expect(byId("ctrl")?.modifier).toBe("ctrl");
    expect(byId("alt")?.modifier).toBe("alt");
    expect(byId("text-smaller")).toMatchObject({
      action: "text-smaller",
      ariaLabel: "Text smaller",
    });
    expect(byId("text-larger")).toMatchObject({ action: "text-larger", ariaLabel: "Text larger" });
    expect(keySequence(byId("ctrl")!, false)).toBe("");
  });
});

describe("DEFAULT_KEY_ORDER", () => {
  it("follows the designed order and names every key once", () => {
    expect(DEFAULT_KEY_ORDER).toEqual([
      "ctrl",
      "esc",
      "tab",
      "enter",
      "up",
      "down",
      "left",
      "right",
      "backspace",
      "shift-tab",
      "alt",
      "ctrl-c",
      "ctrl-d",
      "ctrl-z",
      "home",
      "end",
      "pipe",
      "slash",
      "tilde",
      "dash",
      "text-smaller",
      "text-larger",
    ]);
    expect([...DEFAULT_KEY_ORDER].sort()).toEqual(KEY_BAR_KEYS.map((key) => key.id).sort());
  });

  it("puts all four arrows side by side on the first bar, up and down first", () => {
    const at = (id: string) => DEFAULT_KEY_ORDER.indexOf(id);
    expect([at("up"), at("down"), at("left"), at("right")]).toEqual([4, 5, 6, 7]);
  });
});

describe("LEGACY_DEFAULT_KEY_ORDER_1", () => {
  it("is the order shipped before the arrows moved together", () => {
    expect(LEGACY_DEFAULT_KEY_ORDER_1.slice(4, 12)).toEqual([
      "up",
      "down",
      "backspace",
      "shift-tab",
      "alt",
      "ctrl-c",
      "left",
      "right",
    ]);
    expect([...LEGACY_DEFAULT_KEY_ORDER_1].sort()).toEqual([...DEFAULT_KEY_ORDER].sort());
  });
});

describe("resolveKeyOrder", () => {
  it("falls back to the default for anything but an array", () => {
    expect(resolveKeyOrder(undefined)).toEqual(DEFAULT_KEY_ORDER);
    expect(resolveKeyOrder("esc")).toEqual(DEFAULT_KEY_ORDER);
  });

  it("drops unknown ids, non-strings and duplicates, keeping order", () => {
    expect(resolveKeyOrder(["tab", "bogus", 4, "esc", "tab"])).toEqual(["tab", "esc"]);
  });

  it("keeps an empty list", () => {
    expect(resolveKeyOrder([])).toEqual([]);
    expect(resolveKeyOrder(["bogus"])).toEqual([]);
  });
});

describe("applyModifiers", () => {
  const armed = (state: Partial<ModifierState>): ModifierState => ({ ...NO_MODIFIERS, ...state });

  it("passes input through untouched when nothing is armed", () => {
    expect(applyModifiers("c", NO_MODIFIERS)).toEqual({ data: "c", next: NO_MODIFIERS });
  });

  it("turns the next character into a control code", () => {
    const result = applyModifiers("r", armed({ ctrl: "once" }));

    expect(result.data).toBe("\x12");
    expect(result.next).toEqual(NO_MODIFIERS);
  });

  it("prefixes Alt input with Escape, which is how Meta is carried", () => {
    expect(applyModifiers("b", armed({ alt: "once" })).data).toBe("\x1bb");
    expect(applyModifiers("\x1b[C", armed({ alt: "once" })).data).toBe("\x1b\x1b[C");
  });

  it("combines Ctrl and Alt", () => {
    expect(applyModifiers("c", armed({ ctrl: "once", alt: "once" })).data).toBe("\x1b\x03");
  });

  it("keeps a locked modifier armed", () => {
    const state = armed({ ctrl: "locked" });
    const first = applyModifiers("a", state);
    const second = applyModifiers("b", first.next);

    expect(first.data).toBe("\x01");
    expect(second.data).toBe("\x02");
    expect(second.next).toEqual(state);
  });

  // A pasted string or a bar key's escape sequence has no single character for
  // Ctrl to act on, so it must arrive as typed rather than mangled.
  it("leaves multi-character input alone for Ctrl", () => {
    const result = applyModifiers("ls -l", armed({ ctrl: "once" }));

    expect(result.data).toBe("ls -l");
    expect(result.next).toEqual(NO_MODIFIERS);
  });

  it("leaves a character with no control code alone", () => {
    expect(applyModifiers("1", armed({ ctrl: "once" })).data).toBe("1");
  });

  it("ignores empty input rather than spending a modifier on it", () => {
    const state = armed({ ctrl: "once" });
    expect(applyModifiers("", state)).toEqual({ data: "", next: state });
  });
});

describe("spendModifiers", () => {
  it("returns the same state when nothing is armed for one key", () => {
    const state: ModifierState = { ctrl: "locked", alt: "off" };
    expect(spendModifiers(state)).toBe(state);
  });

  it("clears only the modifiers armed for one key", () => {
    expect(spendModifiers({ ctrl: "once", alt: "locked" })).toEqual({
      ctrl: "off",
      alt: "locked",
    });
  });
});
