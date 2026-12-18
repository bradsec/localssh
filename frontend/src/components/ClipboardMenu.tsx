import { useEffect, useRef, useState } from "react";
import { Clipboard } from "lucide-react";
import { LearnMore } from "./Help.js";
import { readClipboardText, writeClipboardText } from "../clipboard.js";
import { useToast } from "../toast.js";

export interface ClipboardMenuProps {
  /** Whether the terminal currently holds a selection that can be copied. */
  hasSelection: boolean;
  /** The current terminal selection. */
  getSelection: () => string;
  /** Sends text to the session as a paste. */
  onPaste: (text: string) => void;
}

/**
 * A toolbar menu that gives a touch device an explicit way to copy terminal
 * text and paste into the session, neither of which a tablet browser offers
 * over an xterm surface without a hardware keyboard.
 *
 * The paste field is the reliable path: the async Clipboard API is unavailable
 * on the plain-HTTP LAN deployment, so "Paste from clipboard" is best effort and
 * pasting into the field with the on-screen callout always works.
 */
export function ClipboardMenu({ hasSelection, getSelection, onPaste }: ClipboardMenuProps) {
  const toast = useToast();
  const detailsRef = useRef<HTMLDetailsElement>(null);
  const pasteFieldRef = useRef<HTMLTextAreaElement>(null);
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState("");
  const [copied, setCopied] = useState(false);
  const [manualCopy, setManualCopy] = useState("");
  // Set while a blocked browser clipboard has the user on the manual route.
  const [blocked, setBlocked] = useState(false);

  useEffect(() => {
    if (!open) return;

    const panel = detailsRef.current?.closest(".actions-menu__panel");
    const closeOnOutside = (event: Event) => {
      // Collapsing an inline section before click moves the tapped control.
      if (event.type !== "click" && panel?.contains(event.target as Node)) return;
      if (
        event.type === "focusin" &&
        (event.target as Element).hasAttribute("data-clipboard-staging")
      )
        return;
      // Help opened from this menu sits on top of it: keep the menu, and the
      // text staged for a manual copy, until Help hands focus back.
      if ((event.target as Element).closest?.("[data-help-dialog]")) return;
      if (!detailsRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      detailsRef.current?.querySelector("summary")?.focus();
    };

    panel?.addEventListener("click", closeOnOutside);
    document.addEventListener("pointerdown", closeOnOutside);
    document.addEventListener("focusin", closeOnOutside);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      panel?.removeEventListener("click", closeOnOutside);
      document.removeEventListener("pointerdown", closeOnOutside);
      document.removeEventListener("focusin", closeOnOutside);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [open]);

  const copySelection = async () => {
    const text = getSelection();
    if (!text) {
      setStatus("No terminal text is selected. Select terminal text, then try Copy selection.");
      return;
    }
    const ok = await writeClipboardText(text);
    setCopied(ok);
    setBlocked(!ok);
    setManualCopy(ok ? "" : text);
    setStatus(
      ok
        ? ""
        : "The browser blocked the copy. Select the text below and use your device's Copy action.",
    );
    toast(
      ok
        ? "Copied the selection."
        : "The browser blocked the copy. Select the text below and use your device's Copy action.",
      ok ? "success" : "warning",
    );
  };

  const sendPaste = (text: string) => {
    if (!text) return;
    onPaste(text);
    if (pasteFieldRef.current) pasteFieldRef.current.value = "";
    setStatus("Pasted into the session.");
    setOpen(false);
  };

  const pasteFromClipboard = async () => {
    const text = await readClipboardText();
    if (text === null) {
      setBlocked(true);
      setStatus("The browser could not read the clipboard. Paste into the box below instead.");
      pasteFieldRef.current?.focus();
      return;
    }
    if (!text) {
      setStatus("The clipboard is empty.");
      return;
    }
    sendPaste(text);
  };

  const summaryLabel = copied
    ? "Clipboard, selection copied"
    : hasSelection
      ? "Clipboard, selection ready to copy"
      : "Clipboard";

  return (
    <details
      className="clipboard-menu"
      ref={detailsRef}
      open={open}
      onToggle={(event) => {
        const nextOpen = event.currentTarget.open;
        setOpen(nextOpen);
        if (!nextOpen) {
          setStatus("");
          setCopied(false);
          setBlocked(false);
          setManualCopy("");
          if (pasteFieldRef.current) pasteFieldRef.current.value = "";
        }
      }}
    >
      <summary role="button" aria-label={summaryLabel}>
        <Clipboard />
        <span className="toolbar-label">Clipboard</span>
      </summary>
      <div className="clipboard-menu__panel">
        <p className="clipboard-menu__hint">
          Select terminal text to copy it. Paste is sent straight to the session.
        </p>
        <button
          type="button"
          className="clipboard-menu__action"
          disabled={!hasSelection}
          onClick={copySelection}
        >
          Copy selection
        </button>
        {manualCopy && (
          <label className="clipboard-menu__field">
            <span>Selection to copy manually</span>
            <textarea
              readOnly
              rows={3}
              value={manualCopy}
              onFocus={(event) => event.currentTarget.select()}
            />
          </label>
        )}
        <label className="clipboard-menu__field">
          <span>Paste here</span>
          <textarea
            ref={pasteFieldRef}
            rows={2}
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="none"
            spellCheck={false}
            onPaste={(event) => {
              const text = event.clipboardData.getData("text");
              if (!text) return;
              event.preventDefault();
              sendPaste(text);
            }}
          />
        </label>
        <div className="clipboard-menu__row">
          <button type="button" className="clipboard-menu__action" onClick={pasteFromClipboard}>
            Paste from clipboard
          </button>
          <button
            type="button"
            className="clipboard-menu__action"
            onClick={() => sendPaste(pasteFieldRef.current?.value ?? "")}
          >
            Paste text
          </button>
        </div>
        <p className="clipboard-menu__feedback" aria-live="polite">
          {status}
        </p>
        {blocked && <LearnMore topic="clipboard" />}
      </div>
    </details>
  );
}
