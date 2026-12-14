import { useEffect, useId, useRef, useState } from "react";

/**
 * Native HTML <dialog> modal following Modern Web Guidance:
 * - Uses showModal() for built-in inert page, Esc dismissal, and focus return.
 * - Omits redundant role="dialog" / aria-modal.
 * - Focuses the safe Cancel action first on destructive confirmations.
 * - Supports an optional `countdownMs` (e.g. 2000ms) left-to-right animated danger fill
 *   before the confirm button becomes clickable.
 */
export function ConfirmDialog({
  open,
  title,
  body,
  confirmLabel,
  confirmCountdownLabel,
  cancelLabel,
  onConfirm,
  onCancel,
  isDanger = true,
  countdownMs = 0,
}) {
  const dialogRef = useRef(null);
  const titleId = useId();
  const [remainingMs, setRemainingMs] = useState(0);
  const [animKey, setAnimKey] = useState(0);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    if (!open || countdownMs <= 0) {
      setRemainingMs(0);
      return undefined;
    }

    const startedAt = Date.now();
    setRemainingMs(countdownMs);
    setAnimKey((prev) => prev + 1);

    const intervalId = setInterval(() => {
      const elapsed = Date.now() - startedAt;
      const next = Math.max(0, countdownMs - elapsed);
      setRemainingMs(next);
      if (next <= 0) {
        clearInterval(intervalId);
      }
    }, 100);

    return () => clearInterval(intervalId);
  }, [open, countdownMs]);

  const isCountingDown = open && countdownMs > 0 && remainingMs > 0;
  const countdownSeconds = Math.max(1, Math.ceil(remainingMs / 1000));
  const activeConfirmLabel =
    isCountingDown && typeof confirmCountdownLabel === "function"
      ? confirmCountdownLabel(countdownSeconds)
      : confirmLabel;

  function handleClose() {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const chosen = dialog.returnValue;
    dialog.returnValue = "";
    if (chosen === "confirm" && !isCountingDown) {
      onConfirm();
    } else {
      onCancel();
    }
  }

  return (
    <dialog ref={dialogRef} aria-labelledby={titleId} onClose={handleClose}>
      <h1 id={titleId} className="text-lg font-bold">
        {title}
      </h1>
      <p className="mt-2 text-sm leading-relaxed" style={{ color: "var(--text-muted)" }}>
        {body}
      </p>
      <form method="dialog" className="mt-6 flex flex-wrap justify-end gap-2">
        <button
          type="submit"
          value="cancel"
          autoFocus
          className="ssc-btn-surface min-h-[44px] rounded-xl border px-4 py-2 text-sm font-semibold"
          style={{
            borderColor: "var(--border-subtle)",
            backgroundColor: "var(--bg-surface)",
            color: "var(--text-primary)",
          }}
        >
          {cancelLabel}
        </button>

        {countdownMs > 0 && isDanger ? (
          <button
            type="submit"
            value="confirm"
            disabled={isCountingDown}
            className="relative min-h-[44px] min-w-[116px] overflow-hidden rounded-xl border px-4 py-2 text-sm font-semibold"
            style={{
              borderColor: isCountingDown ? "var(--error-border)" : "var(--error-solid)",
              backgroundColor: "var(--error-bg)",
              color: "var(--error-text)",
            }}
          >
            {/* Base muted text visible ahead of the left-to-right fill wave */}
            <span className="relative z-0 opacity-65">{activeConfirmLabel}</span>

            {/* Sweeping active danger layer clipped smoothly from left to right */}
            {open && (
              <span
                key={animKey}
                aria-hidden="true"
                className="ssc-danger-fill-wave absolute inset-0 z-10 flex items-center justify-center px-4 py-2"
                style={{
                  animationDuration: `${countdownMs}ms`,
                  backgroundColor: "var(--error-solid)",
                  color: "var(--error-on-solid)",
                }}
              >
                {activeConfirmLabel}
              </span>
            )}
          </button>
        ) : (
          <button
            type="submit"
            value="confirm"
            className={`${isDanger ? "ssc-btn-danger" : "ssc-btn-primary"} min-h-[44px] rounded-xl border px-4 py-2 text-sm font-semibold`}
            style={
              isDanger
                ? {
                    borderColor: "var(--error-border)",
                    backgroundColor: "transparent",
                    color: "var(--error-text)",
                  }
                : {
                    borderColor: "transparent",
                    backgroundColor: "var(--brand-primary)",
                    color: "var(--brand-on-primary)",
                  }
            }
          >
            {confirmLabel}
          </button>
        )}
      </form>
    </dialog>
  );
}
