export function FriendlyBanner({ title, message, actionLabel, onAction, isError = false }) {
  return (
    <div
      role={isError ? "alert" : "status"}
      className="rounded-2xl border p-4 text-sm"
      style={{
        backgroundColor: isError ? "var(--error-bg)" : "var(--bg-subtle)",
        color: isError ? "var(--error-text)" : "var(--text-primary)",
        borderColor: isError ? "var(--error-border)" : "var(--border-subtle)",
      }}
    >
      {title && <p className="mb-1 font-semibold">{title}</p>}
      <p className="leading-relaxed">{message}</p>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-3 inline-flex min-h-[44px] items-center rounded-xl px-4 py-2 text-sm font-semibold transition-opacity hover:opacity-90"
          style={{
            backgroundColor: "var(--brand-primary)",
            color: "var(--brand-on-primary)",
          }}
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}
