import { useEffect, useLayoutEffect, useRef } from "react";
import { getBlockPlainText } from "../utils/blockHelpers.js";

function getOffsetWithinRoot(root, container, containerOffset) {
  if (container === root) {
    let offset = 0;
    for (let i = 0; i < Math.min(containerOffset, root.childNodes.length); i += 1) {
      offset += (root.childNodes[i].textContent ?? "").length;
    }
    return offset;
  }

  let offset = 0;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let node = walker.nextNode();
  while (node) {
    if (node === container) {
      return offset + containerOffset;
    }
    offset += node.textContent.length;
    node = walker.nextNode();
  }

  // Fallback when container is an element descendant (e.g., <span>)
  if (container.nodeType === Node.ELEMENT_NODE && root.contains(container)) {
    const preRange = document.createRange();
    preRange.selectNodeContents(root);
    preRange.setEnd(container, containerOffset);
    return preRange.toString().length;
  }

  return offset;
}

export function getSelectionOffsetsInElement(root) {
  if (!root || typeof window === "undefined") return null;
  const selection = window.getSelection();
  if (!selection || selection.rangeCount === 0) return null;
  const range = selection.getRangeAt(0);
  if (!root.contains(range.startContainer) || !root.contains(range.endContainer)) {
    return null;
  }

  const start = getOffsetWithinRoot(root, range.startContainer, range.startOffset);
  const end = getOffsetWithinRoot(root, range.endContainer, range.endOffset);
  return {
    start: Math.min(start, end),
    end: Math.max(start, end),
  };
}

export function setSelectionOffsetsInElement(root, start, end = start) {
  if (!root || typeof window === "undefined") return;
  const selection = window.getSelection();
  if (!selection) return;

  const textNodes = [];
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let node = walker.nextNode();
  while (node) {
    textNodes.push(node);
    node = walker.nextNode();
  }

  const range = document.createRange();
  if (textNodes.length === 0) {
    range.setStart(root, 0);
    range.collapse(true);
    selection.removeAllRanges();
    selection.addRange(range);
    return;
  }

  const totalLen = textNodes.reduce((sum, n) => sum + n.textContent.length, 0);
  const clampedStart = Math.max(0, Math.min(start, totalLen));
  const clampedEnd = Math.max(clampedStart, Math.min(end, totalLen));

  function locate(targetOffset) {
    let seen = 0;
    for (const textNode of textNodes) {
      const len = textNode.textContent.length;
      if (targetOffset <= seen + len) {
        return { node: textNode, offset: targetOffset - seen };
      }
      seen += len;
    }
    const last = textNodes[textNodes.length - 1];
    return { node: last, offset: last.textContent.length };
  }

  const startPos = locate(clampedStart);
  const endPos = locate(clampedEnd);
  range.setStart(startPos.node, startPos.offset);
  range.setEnd(endPos.node, endPos.offset);
  selection.removeAllRanges();
  selection.addRange(range);
}

function spanClassName(styles = []) {
  const set = new Set(styles);
  return [
    set.has("bold") ? "font-bold" : "",
    set.has("italic") ? "italic" : "",
    set.has("underline") ? "underline underline-offset-4" : "",
  ]
    .filter(Boolean)
    .join(" ");
}

function syncDomSpans(el, spans) {
  const plainText = spans.map((s) => s.text).join("");
  if (plainText.length === 0) {
    if (el.childNodes.length > 0) {
      el.textContent = "";
    }
    return;
  }

  // Skip DOM mutation if the existing <span> children already match identically
  const existingChildren = el.children;
  if (
    el.childNodes.length === spans.length &&
    existingChildren.length === spans.length
  ) {
    let matches = true;
    for (let i = 0; i < spans.length; i += 1) {
      const child = existingChildren[i];
      if (
        child.tagName !== "SPAN" ||
        child.textContent !== spans[i].text ||
        child.className !== spanClassName(spans[i].styles)
      ) {
        matches = false;
        break;
      }
    }
    if (matches) return;
  }

  const fragment = document.createDocumentFragment();
  for (const span of spans) {
    if (!span.text) continue;
    const node = document.createElement("span");
    const cls = spanClassName(span.styles);
    if (cls) node.className = cls;
    node.textContent = span.text;
    fragment.appendChild(node);
  }
  el.replaceChildren(fragment);
}

function getBlockTypographyClass(type) {
  switch (type) {
    case "h1":
      return "mt-3 text-2xl font-bold tracking-tight leading-snug";
    case "h2":
      return "mt-2.5 text-xl font-bold leading-snug";
    case "h3":
      return "mt-2 text-lg font-semibold leading-snug";
    default:
      return "text-base leading-relaxed";
  }
}

export function RichTextBlock({
  block,
  listPrefix,
  placeholder,
  registerHandle,
  onFocusBlock,
  onSelectionChange,
  onTextInput,
  onToggleInlineStyle,
  onEnter,
  onBackspaceAtStart,
  onNavigateBlock,
}) {
  const editableRef = useRef(null);
  const pendingSelectionRef = useRef(null);
  const plainText = getBlockPlainText(block);
  const isEmpty = plainText.length === 0;

  useEffect(() => {
    if (!registerHandle) return undefined;
    registerHandle(block.id, {
      focusAt(start, end = start) {
        const el = editableRef.current;
        if (!el) return;
        pendingSelectionRef.current = { start, end };
        el.focus();
        setSelectionOffsetsInElement(el, start, end);
      },
      queueSelection(start, end = start) {
        pendingSelectionRef.current = { start, end };
      },
      getSelectionOffsets() {
        return getSelectionOffsetsInElement(editableRef.current);
      },
    });
    return () => registerHandle(block.id, null);
  }, [block.id, registerHandle]);

  useLayoutEffect(() => {
    const el = editableRef.current;
    if (!el) return;

    const isFocused = document.activeElement === el;
    const savedOffsets = pendingSelectionRef.current ?? (isFocused ? getSelectionOffsetsInElement(el) : null);
    pendingSelectionRef.current = null;

    syncDomSpans(el, block.spans);

    if (isFocused && savedOffsets) {
      setSelectionOffsetsInElement(el, savedOffsets.start, savedOffsets.end);
    }
  }, [block.spans]);

  function notifySelection() {
    const offsets = getSelectionOffsetsInElement(editableRef.current);
    if (offsets) {
      onSelectionChange(block.id, offsets);
    }
  }

  function handleInput() {
    const el = editableRef.current;
    if (!el) return;
    const nextText = (el.textContent ?? "").replace(/\u00a0/g, " ");
    const offsets = getSelectionOffsetsInElement(el) ?? {
      start: nextText.length,
      end: nextText.length,
    };
    pendingSelectionRef.current = offsets;
    onTextInput(block.id, nextText, offsets);
  }

  function handlePaste(event) {
    event.preventDefault();
    const el = editableRef.current;
    if (!el) return;
    const pasted = (event.clipboardData?.getData("text/plain") ?? "").replace(/\r?\n/g, " ");
    const offsets = getSelectionOffsetsInElement(el) ?? {
      start: plainText.length,
      end: plainText.length,
    };
    const nextText = plainText.slice(0, offsets.start) + pasted + plainText.slice(offsets.end);
    const nextCaret = offsets.start + pasted.length;
    pendingSelectionRef.current = { start: nextCaret, end: nextCaret };
    onTextInput(block.id, nextText, { start: nextCaret, end: nextCaret });
  }

  function handleKeyDown(event) {
    const isMod = (event.ctrlKey || event.metaKey) && !event.altKey;
    const key = event.key.toLowerCase();

    if (isMod && (key === "b" || key === "i" || key === "u")) {
      event.preventDefault();
      if (event.repeat) return;
      const styleMap = { b: "bold", i: "italic", u: "underline" };
      const offsets = getSelectionOffsetsInElement(editableRef.current) ?? {
        start: plainText.length,
        end: plainText.length,
      };
      pendingSelectionRef.current = offsets;
      onToggleInlineStyle(block.id, styleMap[key], offsets);
      return;
    }

    if (event.key === "Enter") {
      event.preventDefault();
      const offsets = getSelectionOffsetsInElement(editableRef.current) ?? {
        start: plainText.length,
        end: plainText.length,
      };
      onEnter(block.id, offsets.start);
      return;
    }

    if (event.key === "Backspace") {
      const offsets = getSelectionOffsetsInElement(editableRef.current);
      if (offsets && offsets.start === 0 && offsets.end === 0) {
        event.preventDefault();
        onBackspaceAtStart(block.id);
      }
      return;
    }

    if (event.key === "ArrowUp") {
      const offsets = getSelectionOffsetsInElement(editableRef.current);
      if (offsets && offsets.start === 0 && offsets.end === 0) {
        event.preventDefault();
        onNavigateBlock(block.id, "up");
      }
      return;
    }

    if (event.key === "ArrowDown") {
      const offsets = getSelectionOffsetsInElement(editableRef.current);
      if (offsets && offsets.start === plainText.length && offsets.end === plainText.length) {
        event.preventDefault();
        onNavigateBlock(block.id, "down");
      }
    }
  }

  const typographyClass = getBlockTypographyClass(block.type);

  return (
    <div className={`flex items-baseline gap-2.5 ${listPrefix ? "pl-3" : ""}`}>
      {listPrefix && (
        <span
          aria-hidden="true"
          className="min-w-[1.25rem] shrink-0 select-none text-base font-medium"
          style={{ color: "var(--brand-primary)" }}
        >
          {listPrefix}
        </span>
      )}
      <div
        ref={editableRef}
        contentEditable
        suppressContentEditableWarning
        role="textbox"
        aria-multiline="true"
        aria-label={placeholder || undefined}
        data-placeholder={placeholder || ""}
        onFocus={() => {
          onFocusBlock(block.id);
          notifySelection();
        }}
        onInput={handleInput}
        onPaste={handlePaste}
        onKeyDown={handleKeyDown}
        onKeyUp={(event) => {
          if (
            event.key === "Control" ||
            event.key === "Meta" ||
            event.key === "Alt" ||
            event.key === "Shift" ||
            event.ctrlKey ||
            event.metaKey
          ) {
            return;
          }
          notifySelection();
        }}
        onMouseUp={notifySelection}
        className={`rich-block-editable min-h-[1.6rem] flex-1 rounded-md px-1 py-0.5 ${typographyClass} ${
          isEmpty ? "is-empty" : ""
        }`}
      />
    </div>
  );
}
