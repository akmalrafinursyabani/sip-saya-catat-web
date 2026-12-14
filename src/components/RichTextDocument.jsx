import { useEffect, useLayoutEffect, useRef } from "react";
import { getBlockPlainText } from "../utils/blockHelpers.js";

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

function getBlockClassName(type, hasListPrefix) {
  const base = "rich-doc-block rounded-md px-1 py-0.5";
  const listClass = hasListPrefix ? "rich-doc-list-item" : "";
  switch (type) {
    case "h1":
      return `${base} mt-3 text-2xl font-bold tracking-tight leading-snug`;
    case "h2":
      return `${base} mt-2.5 text-xl font-bold leading-snug`;
    case "h3":
      return `${base} mt-2 text-lg font-semibold leading-snug`;
    default:
      return `${base} ${listClass} text-base leading-relaxed`.trim();
  }
}

function getBlockElements(root) {
  return Array.from(root.children).filter(
    (child) => child.nodeType === Node.ELEMENT_NODE,
  );
}

function getLocalOffsetInBlock(blockEl, container, containerOffset) {
  if (container === blockEl) {
    let offset = 0;
    for (let i = 0; i < Math.min(containerOffset, blockEl.childNodes.length); i += 1) {
      offset += (blockEl.childNodes[i].textContent ?? "").length;
    }
    return offset;
  }

  let offset = 0;
  const walker = document.createTreeWalker(blockEl, NodeFilter.SHOW_TEXT);
  let node = walker.nextNode();
  while (node) {
    if (node === container) {
      return offset + containerOffset;
    }
    offset += node.textContent.length;
    node = walker.nextNode();
  }

  if (container.nodeType === Node.ELEMENT_NODE && blockEl.contains(container)) {
    const preRange = document.createRange();
    preRange.selectNodeContents(blockEl);
    preRange.setEnd(container, containerOffset);
    return preRange.toString().length;
  }

  return offset;
}

function resolveNodeToFlatOffset(root, container, containerOffset) {
  const blockEls = getBlockElements(root);
  if (blockEls.length === 0) return 0;

  if (container === root) {
    if (containerOffset <= 0) return 0;
    const clampedIdx = Math.min(containerOffset, blockEls.length);
    let total = 0;
    for (let i = 0; i < clampedIdx; i += 1) {
      total += (blockEls[i].textContent ?? "").length;
      if (i < clampedIdx - 1) total += 1;
    }
    return total;
  }

  let running = 0;
  for (let i = 0; i < blockEls.length; i += 1) {
    const blockEl = blockEls[i];
    if (blockEl === container || blockEl.contains(container)) {
      return running + getLocalOffsetInBlock(blockEl, container, containerOffset);
    }
    running += (blockEl.textContent ?? "").length + 1;
  }

  return Math.max(0, running - 1);
}

export function getDocumentSelection(root) {
  if (!root || typeof window === "undefined") return null;
  const selection = window.getSelection();
  if (!selection || !selection.anchorNode || !selection.focusNode) return null;
  if (!root.contains(selection.anchorNode) || !root.contains(selection.focusNode)) {
    return null;
  }

  const anchor = resolveNodeToFlatOffset(root, selection.anchorNode, selection.anchorOffset);
  const focus = resolveNodeToFlatOffset(root, selection.focusNode, selection.focusOffset);
  return {
    anchor,
    focus,
    start: Math.min(anchor, focus),
    end: Math.max(anchor, focus),
  };
}

function locateFlatOffsetInDom(root, targetFlat) {
  const blockEls = getBlockElements(root);
  if (blockEls.length === 0) {
    return { node: root, offset: 0 };
  }

  let remaining = Math.max(0, targetFlat);
  for (let i = 0; i < blockEls.length; i += 1) {
    const blockEl = blockEls[i];
    const blockLen = (blockEl.textContent ?? "").length;

    if (remaining <= blockLen || i === blockEls.length - 1) {
      const localTarget = Math.min(remaining, blockLen);
      const walker = document.createTreeWalker(blockEl, NodeFilter.SHOW_TEXT);
      let textNode = walker.nextNode();
      let seen = 0;
      let lastTextNode = null;

      while (textNode) {
        lastTextNode = textNode;
        const len = textNode.textContent.length;
        if (localTarget <= seen + len) {
          return { node: textNode, offset: localTarget - seen };
        }
        seen += len;
        textNode = walker.nextNode();
      }

      if (lastTextNode) {
        return { node: lastTextNode, offset: lastTextNode.textContent.length };
      }
      return { node: blockEl, offset: 0 };
    }

    remaining -= blockLen + 1;
  }

  const lastBlock = blockEls[blockEls.length - 1];
  return { node: lastBlock, offset: 0 };
}

export function setDocumentSelection(root, anchorFlat, focusFlat = anchorFlat) {
  if (!root || typeof window === "undefined") return;
  const selection = window.getSelection();
  if (!selection) return;

  const anchorPos = locateFlatOffsetInDom(root, anchorFlat);
  const focusPos = locateFlatOffsetInDom(root, focusFlat);

  if (typeof selection.setBaseAndExtent === "function") {
    selection.setBaseAndExtent(
      anchorPos.node,
      anchorPos.offset,
      focusPos.node,
      focusPos.offset,
    );
    return;
  }

  const range = document.createRange();
  const isBackward = anchorFlat > focusFlat;
  const startPos = isBackward ? focusPos : anchorPos;
  const endPos = isBackward ? anchorPos : focusPos;
  range.setStart(startPos.node, startPos.offset);
  range.setEnd(endPos.node, endPos.offset);
  selection.removeAllRanges();
  selection.addRange(range);
}

function syncBlockChildren(blockEl, spans) {
  const plainText = spans.map((s) => s.text).join("");
  if (plainText.length === 0) {
    if (
      blockEl.childNodes.length === 1 &&
      blockEl.firstChild?.nodeName === "BR"
    ) {
      return;
    }
    blockEl.replaceChildren(document.createElement("br"));
    return;
  }

  const existingChildren = blockEl.children;
  if (
    blockEl.childNodes.length === spans.length &&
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
  blockEl.replaceChildren(fragment);
}

function syncDocumentDom(root, blocks, listPrefixes) {
  const existingById = new Map();
  for (const child of Array.from(root.children)) {
    const id = child.getAttribute?.("data-block-id");
    if (id) existingById.set(id, child);
  }

  const desiredNodes = blocks.map((block, index) => {
    const prefix = listPrefixes[index] ?? "";
    let blockEl = existingById.get(block.id);
    if (!blockEl || blockEl.tagName !== "DIV") {
      blockEl = document.createElement("div");
      blockEl.setAttribute("data-block-id", block.id);
    }

    if (blockEl.getAttribute("data-block-type") !== block.type) {
      blockEl.setAttribute("data-block-type", block.type);
    }
    if (prefix) {
      if (blockEl.getAttribute("data-list-prefix") !== prefix) {
        blockEl.setAttribute("data-list-prefix", prefix);
      }
    } else if (blockEl.hasAttribute("data-list-prefix")) {
      blockEl.removeAttribute("data-list-prefix");
    }

    const nextClass = getBlockClassName(block.type, Boolean(prefix));
    if (blockEl.className !== nextClass) {
      blockEl.className = nextClass;
    }

    syncBlockChildren(blockEl, block.spans);
    return blockEl;
  });

  // Update root children only if order or membership changed (zero churn on normal typing!)
  const sameOrder =
    root.childNodes.length === desiredNodes.length &&
    desiredNodes.every((node, i) => root.childNodes[i] === node);

  if (!sameOrder) {
    root.replaceChildren(...desiredNodes);
  }
}

function readDomBlocksSnapshot(root) {
  const blockEls = getBlockElements(root);
  if (blockEls.length === 0) {
    const raw = (root.textContent ?? "").replace(/\u00a0/g, " ");
    return {
      alignedIds: null,
      flatText: raw,
      lines: [raw],
    };
  }

  const lines = blockEls.map((el) => (el.textContent ?? "").replace(/\u00a0/g, " "));
  const ids = blockEls.map((el) => el.getAttribute("data-block-id") ?? null);
  return {
    alignedIds: ids,
    flatText: lines.join("\n"),
    lines,
  };
}

export function RichTextDocument({
  blocks,
  listPrefixes,
  placeholder,
  registerHandle,
  onSelectionChange,
  onDomInput,
  onToggleInlineStyle,
  onEnter,
  onBackspace,
  onDeleteKey,
  onPastePlainText,
}) {
  const editorRef = useRef(null);
  const pendingSelectionRef = useRef(null);
  const isSyncingDomRef = useRef(false);
  const isComposingRef = useRef(false);

  const isDocEmpty =
    blocks.length === 1 &&
    blocks[0].type === "body" &&
    getBlockPlainText(blocks[0]).length === 0;

  useEffect(() => {
    if (!registerHandle) return undefined;
    registerHandle({
      focusAt(anchor, focus = anchor) {
        const el = editorRef.current;
        if (!el) return;
        pendingSelectionRef.current = { anchor, focus };
        el.focus();
        setDocumentSelection(el, anchor, focus);
      },
      queueSelection(anchor, focus = anchor) {
        pendingSelectionRef.current = { anchor, focus };
      },
      getSelection() {
        return getDocumentSelection(editorRef.current);
      },
    });
    return () => registerHandle(null);
  }, [registerHandle]);

  useLayoutEffect(() => {
    const el = editorRef.current;
    if (!el) return;

    const isFocused = document.activeElement === el;
    const savedSel =
      pendingSelectionRef.current ?? (isFocused ? getDocumentSelection(el) : null);
    pendingSelectionRef.current = null;

    isSyncingDomRef.current = true;
    try {
      syncDocumentDom(el, blocks, listPrefixes);
      if (isFocused && savedSel) {
        setDocumentSelection(el, savedSel.anchor, savedSel.focus);
      }
    } finally {
      isSyncingDomRef.current = false;
    }
  }, [blocks, listPrefixes]);

  useEffect(() => {
    function handleSelectionChangeEvent() {
      if (isSyncingDomRef.current) return;
      const el = editorRef.current;
      if (!el || document.activeElement !== el) return;
      const sel = getDocumentSelection(el);
      if (sel) {
        onSelectionChange(sel);
      }
    }

    document.addEventListener("selectionchange", handleSelectionChangeEvent);
    return () => document.removeEventListener("selectionchange", handleSelectionChangeEvent);
  }, [onSelectionChange]);

  function handleInput() {
    if (isComposingRef.current) return;
    const el = editorRef.current;
    if (!el) return;
    const snapshot = readDomBlocksSnapshot(el);
    const sel = getDocumentSelection(el) ?? {
      anchor: snapshot.flatText.length,
      focus: snapshot.flatText.length,
      start: snapshot.flatText.length,
      end: snapshot.flatText.length,
    };
    pendingSelectionRef.current = sel;
    onDomInput(snapshot, sel);
  }

  function handlePaste(event) {
    event.preventDefault();
    const el = editorRef.current;
    if (!el) return;
    const pasted = event.clipboardData?.getData("text/plain") ?? "";
    const sel = getDocumentSelection(el) ?? {
      anchor: 0,
      focus: 0,
      start: 0,
      end: 0,
    };
    onPastePlainText(pasted, sel);
  }

  function handleKeyDown(event) {
    if (isComposingRef.current) return;
    const el = editorRef.current;
    if (!el) return;

    const isMod = (event.ctrlKey || event.metaKey) && !event.altKey;
    const key = event.key.toLowerCase();

    if (isMod && (key === "b" || key === "i" || key === "u")) {
      event.preventDefault();
      if (event.repeat) return;
      const styleMap = { b: "bold", i: "italic", u: "underline" };
      const sel = getDocumentSelection(el) ?? { anchor: 0, focus: 0, start: 0, end: 0 };
      pendingSelectionRef.current = sel;
      onToggleInlineStyle(styleMap[key], sel);
      return;
    }

    if (event.key === "Enter") {
      event.preventDefault();
      const sel = getDocumentSelection(el) ?? { anchor: 0, focus: 0, start: 0, end: 0 };
      onEnter(sel);
      return;
    }

    if (event.key === "Backspace") {
      const sel = getDocumentSelection(el);
      if (sel && onBackspace(sel)) {
        event.preventDefault();
      }
      return;
    }

    if (event.key === "Delete") {
      const sel = getDocumentSelection(el);
      if (sel && onDeleteKey(sel)) {
        event.preventDefault();
      }
    }
  }

  return (
    <div
      ref={editorRef}
      contentEditable
      suppressContentEditableWarning
      role="textbox"
      aria-multiline="true"
      aria-label={placeholder}
      data-placeholder={placeholder}
      onCompositionStart={() => {
        isComposingRef.current = true;
      }}
      onCompositionEnd={() => {
        isComposingRef.current = false;
        handleInput();
      }}
      onInput={handleInput}
      onPaste={handlePaste}
      onKeyDown={handleKeyDown}
      className={`rich-doc-surface flex min-h-[52vh] flex-1 cursor-text flex-col gap-1 focus:outline-none ${
        isDocEmpty ? "is-empty" : ""
      }`}
    />
  );
}
