import { useEffect, useId, useRef } from "react";

/**
 * Native HTML <dialog> modal following Modern Web Guidance:
 * - Uses showModal() for built-in inert page, Esc dismissal, and focus return.
 * - Omits redundant role="dialog" / aria-modal.
 * - Focuses the safe Cancel action first on destructive confirmations.
 */
export function ConfirmDialog({
  open,
  title,
  body,
  confirmLabel,
  cancelLabel,
  onConfirm,
  onCancel,
  isDanger = true,
}) {
  const dialogRef = useRef(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  function handleClose() {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const chosen = dialog.returnValue;
    dialog.returnValue = "";
    if (chosen === "confirm") {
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
      </form>
    </dialog>
  );
}
