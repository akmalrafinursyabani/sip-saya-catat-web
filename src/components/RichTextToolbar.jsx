import { useLocale } from "../context/LocaleContext.jsx";

function ToolbarButton({
  active,
  label,
  title,
  shortcut,
  onClick,
  children,
  className = "",
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      aria-label={label}
      aria-keyshortcuts={shortcut}
      title={title || label}
      onMouseDown={(event) => {
        // Keep focus & text selection inside the active rich-text block
        event.preventDefault();
      }}
      onClick={onClick}
      className={`inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border px-2.5 text-sm font-semibold transition-colors ${className}`}
      style={{
        backgroundColor: active ? "var(--brand-container)" : "var(--bg-canvas)",
        color: active ? "var(--brand-on-container)" : "var(--text-primary)",
        borderColor: active ? "var(--brand-primary)" : "var(--border-subtle)",
      }}
    >
      {children}
    </button>
  );
}

export function RichTextToolbar({
  activeBlockType = "body",
  activeStyles = new Set(),
  onSelectBlockType,
  onToggleInlineStyle,
}) {
  const { t } = useLocale();

  const blockOptions = [
    { type: "h1", short: "H1", label: t("toolbarH1") },
    { type: "h2", short: "H2", label: t("toolbarH2") },
    { type: "h3", short: "H3", label: t("toolbarH3") },
    { type: "body", short: "Body", label: t("toolbarBody") },
  ];

  const inlineOptions = [
    {
      style: "bold",
      short: "B",
      label: t("toolbarBold"),
      shortcut: "Control+B Meta+B",
      className: "font-extrabold",
    },
    {
      style: "italic",
      short: "I",
      label: t("toolbarItalic"),
      shortcut: "Control+I Meta+I",
      className: "italic font-serif text-base",
    },
    {
      style: "underline",
      short: "U",
      label: t("toolbarUnderline"),
      shortcut: "Control+U Meta+U",
      className: "underline underline-offset-4",
    },
  ];

  const listOptions = [
    { type: "bullet_list", short: "•", label: t("toolbarBulletList") },
    { type: "numbered_list", short: "1.", label: t("toolbarNumberedList") },
    { type: "alpha_list", short: "a.", label: t("toolbarAlphaList") },
  ];

  return (
    <div
      role="toolbar"
      aria-label={t("toolbarLabel")}
      className="sticky top-0 z-10 flex flex-wrap items-center gap-1.5 rounded-2xl border p-2 shadow-xs"
      style={{
        backgroundColor: "var(--bg-surface)",
        borderColor: "var(--border-subtle)",
      }}
    >
      <div className="flex flex-wrap items-center gap-1.5">
        {blockOptions.map((option) => (
          <ToolbarButton
            key={option.type}
            active={activeBlockType === option.type}
            label={option.label}
            onClick={() => onSelectBlockType(option.type)}
          >
            {option.short}
          </ToolbarButton>
        ))}
      </div>

      <span
        aria-hidden="true"
        className="mx-1 hidden h-6 w-px sm:inline-block"
        style={{ backgroundColor: "var(--border-subtle)" }}
      />

      <div className="flex flex-wrap items-center gap-1.5">
        {inlineOptions.map((option) => (
          <ToolbarButton
            key={option.style}
            active={activeStyles.has(option.style)}
            label={option.label}
            title={option.label}
            shortcut={option.shortcut}
            className={option.className}
            onClick={() => onToggleInlineStyle(option.style)}
          >
            {option.short}
          </ToolbarButton>
        ))}
      </div>

      <span
        aria-hidden="true"
        className="mx-1 hidden h-6 w-px sm:inline-block"
        style={{ backgroundColor: "var(--border-subtle)" }}
      />

      <div className="flex flex-wrap items-center gap-1.5">
        {listOptions.map((option) => (
          <ToolbarButton
            key={option.type}
            active={activeBlockType === option.type}
            label={option.label}
            onClick={() =>
              onSelectBlockType(activeBlockType === option.type ? "body" : option.type)
            }
          >
            {option.short}
          </ToolbarButton>
        ))}
      </div>
    </div>
  );
}
