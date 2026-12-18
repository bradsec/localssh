import { type ModifierName, type ModifierState, type TerminalKey } from "../terminalKeys.js";
import { FONT_SIZE_MAX, FONT_SIZE_MIN } from "../storage/settingsStore.js";
import { useLayoutEffect, useRef, type PointerEvent as ReactPointerEvent } from "react";
import { ChevronDown, Keyboard } from "lucide-react";

/** Width of a key and the gap between keys, in px. Must match .key-bar__key in app.css. */
const KEY_WIDTH = 44;
const KEY_GAP = 4;
/** Inline padding of .key-bar__keys on both sides together, in px. Must match app.css. */
const ROW_PADDING = 10;
/** How far a press may move and still count as a tap, in CSS px. A common touch slop. */
const TAP_SLOP = 10;
/** A press this soon after the row last scrolled stops a fling rather than pressing a key. */
const FLING_CATCH_MS = 100;

export interface KeyBarProps {
  disabled?: boolean;
  /** The keys to show, in order. */
  keys: readonly TerminalKey[];
  /** Current terminal text size, for disabling the size keys at their limits. */
  fontSize: number;
  modifiers: ModifierState;
  /** Whether the terminal holds focus, which on a phone means the keyboard is up. */
  keyboardUp: boolean;
  onToggleKeyboard: () => void;
  onToggleModifier: (name: ModifierName) => void;
  onKey: (key: TerminalKey) => void;
  /** Called with how many keys are in view without sliding, whenever that changes. */
  onCapacityChange?: (n: number) => void;
}

interface Press {
  keyId: string;
  pointerId: number;
  x: number;
  y: number;
  scrollLeft: number;
  /** The row was still moving, so this touch stops it and sends nothing. */
  caught: boolean;
}

/**
 * The row of terminal keys that sits along the bottom of a touch session.
 *
 * Keyboard is fixed first and every other key sits in a row that slides
 * sideways under the finger, with an edge fade where keys continue off screen.
 *
 * Every button suppresses the default action of the pointer press that starts
 * it. That press would otherwise move focus off the terminal, and the on-screen
 * keyboard would close under whichever key was aimed at.
 */
export function KeyBar({
  disabled = false,
  keys,
  fontSize,
  modifiers,
  keyboardUp,
  onToggleKeyboard,
  onToggleModifier,
  onKey,
  onCapacityChange,
}: KeyBarProps) {
  const keepTerminalFocused = (event: { preventDefault: () => void }) => event.preventDefault();
  const rowRef = useRef<HTMLDivElement>(null);
  const pressRef = useRef<Press | null>(null);
  const lastScrollRef = useRef(Number.NEGATIVE_INFINITY);

  // The fades are set straight on the row, at most once a frame while it
  // scrolls, so sliding does not re-render the bar.
  const updateFades = () => {
    const row = rowRef.current;
    if (!row) return;
    const end = row.scrollWidth - row.clientWidth;
    row.toggleAttribute("data-more-before", row.scrollLeft > 1);
    row.toggleAttribute("data-more-after", row.scrollLeft < end - 1);
  };

  useLayoutEffect(() => {
    const row = rowRef.current;
    if (!row) return;
    let frame = 0;
    const onScroll = () => {
      lastScrollRef.current = performance.now();
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        updateFades();
      });
    };
    row.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      row.removeEventListener("scroll", onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);

  useLayoutEffect(() => {
    const row = rowRef.current;
    if (!row || typeof ResizeObserver === "undefined") return;
    const measure = () => {
      updateFades();
      const width = row.clientWidth;
      if (width <= 0) return;
      const fits = Math.max(0, Math.floor((width - ROW_PADDING + KEY_GAP) / (KEY_WIDTH + KEY_GAP)));
      onCapacityChange?.(fits);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(row);
    return () => observer.disconnect();
  }, [onCapacityChange]);

  // A change of keys changes how far the row reaches without resizing it.
  useLayoutEffect(updateFades, [keys]);

  const renderKey = (key: TerminalKey) => {
    const { modifier, action } = key;
    const atLimit =
      (action === "text-smaller" && fontSize <= FONT_SIZE_MIN) ||
      (action === "text-larger" && fontSize >= FONT_SIZE_MAX);
    const inactive = disabled || atLimit;
    const press = () => {
      if (inactive) return;
      if (modifier) onToggleModifier(modifier);
      else onKey(key);
    };
    // A drag that starts on a key slides the row and must not press the key,
    // so a key acts on release only for a press that stayed put. No pointer
    // capture is taken, which leaves the browser free to turn the touch into a
    // pan, and it then sends pointercancel.
    const onPointerDown = (event: ReactPointerEvent) => {
      event.preventDefault();
      pressRef.current = {
        keyId: key.id,
        pointerId: event.pointerId,
        x: event.clientX,
        y: event.clientY,
        scrollLeft: rowRef.current?.scrollLeft ?? 0,
        caught: performance.now() - lastScrollRef.current < FLING_CATCH_MS,
      };
    };
    const onPointerUp = (event: ReactPointerEvent) => {
      const start = pressRef.current;
      pressRef.current = null;
      if (!start || start.keyId !== key.id || start.pointerId !== event.pointerId) return;
      if (start.caught) return;
      if (Math.abs(event.clientX - start.x) > TAP_SLOP) return;
      if (Math.abs(event.clientY - start.y) > TAP_SLOP) return;
      if ((rowRef.current?.scrollLeft ?? 0) !== start.scrollLeft) return;
      press();
    };
    const classes = ["key-bar__key"];
    if (modifier) classes.push("key-bar__key--modifier", `key-bar__key--${modifiers[modifier]}`);
    // A one-character face is an arrow or a punctuation mark, and both are
    // drawn too small to aim at when set at the size of a word like "tab".
    else if (key.label.length === 1) classes.push("key-bar__key--glyph");
    return (
      <button
        key={key.id}
        className={classes.join(" ")}
        type="button"
        aria-label={key.ariaLabel}
        aria-pressed={modifier ? modifiers[modifier] !== "off" : undefined}
        aria-disabled={inactive}
        onPointerDown={onPointerDown}
        onMouseDown={keepTerminalFocused}
        onPointerUp={onPointerUp}
        onPointerCancel={() => {
          pressRef.current = null;
        }}
        onClick={(event) => {
          if (event.detail === 0) press();
        }}
        // Touch presses never focus a key, so this is a hardware keyboard or a
        // switch moving through the row, which has to bring the key into view.
        onFocus={(event) =>
          event.currentTarget.scrollIntoView?.({ block: "nearest", inline: "nearest" })
        }
      >
        {modifier ? key.label : <span aria-hidden="true">{key.label}</span>}
      </button>
    );
  };

  return (
    <div className="key-bar" role="toolbar" aria-label="Terminal keys">
      {!disabled && (
        <button
          className="key-bar__key key-bar__key--keyboard"
          type="button"
          aria-label={keyboardUp ? "Hide keyboard" : "Show keyboard"}
          aria-pressed={keyboardUp}
          onPointerDown={keepTerminalFocused}
          onMouseDown={keepTerminalFocused}
          // Raising the keyboard means focusing the terminal, and Safari opens it
          // only for a focus made during the gesture that asked for it, so this
          // acts on the release rather than waiting for the click that follows.
          onPointerUp={onToggleKeyboard}
          // Which leaves the click for the ways of pressing a button that send no
          // pointer events at all, such as Enter on a hardware keyboard.
          onClick={(event) => {
            if (event.detail === 0) onToggleKeyboard();
          }}
        >
          <KeyboardMark dismiss={keyboardUp} />
        </button>
      )}
      <div className="key-bar__keys" ref={rowRef} data-testid="key-bar-row">
        {keys.length > 0 ? (
          keys.map(renderKey)
        ) : (
          <p className="key-bar__empty">No keys. Add keys in Settings, Key bar.</p>
        )}
      </div>
    </div>
  );
}

/** A keyboard, gaining a chevron down under it when tapping would dismiss it. */
function KeyboardMark({ dismiss }: { dismiss: boolean }) {
  return (
    <>
      <Keyboard />
      {dismiss && (
        <ChevronDown
          className="key-bar__keyboard-dismiss-cue"
          size={14}
          data-testid="keyboard-dismiss-cue"
        />
      )}
    </>
  );
}
