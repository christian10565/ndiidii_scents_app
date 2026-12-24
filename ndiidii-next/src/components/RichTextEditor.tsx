'use client';

import { useEffect, useRef, useState } from 'react';

/** Ensure the URL is absolute so links go external, not internal. */
function normalizeUrl(raw: string): string {
  const url = raw.trim();
  if (!url) return '';
  return /^https?:\/\//i.test(url) ? url : `https://${url}`;
}

/**
 * Minimal WYSIWYG editor for the blog. A contentEditable div driven by a
 * toolbar over the (deprecated but universally supported) `document.execCommand`
 * API. The editor is uncontrolled — React never re-renders its content — so the
 * caret stays put while typing; the parent only receives the HTML on change.
 */
export default function RichTextEditor({ value, onChange }: { value: string; onChange: (html: string) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const [hasSelection, setHasSelection] = useState(false);

  useEffect(() => {
    if (ref.current && ref.current.innerHTML !== value) {
      ref.current.innerHTML = value;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const emit = () => {
    if (ref.current) onChange(ref.current.innerHTML);
  };

  const updateSelection = () => {
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed || !sel.anchorNode) {
      setHasSelection(false);
      return;
    }
    setHasSelection(ref.current?.contains(sel.anchorNode) ?? false);
  };

  const cmd = (command: string, arg?: string) => {
    ref.current?.focus();
    document.execCommand(command, false, arg);
    updateSelection();
    emit();
  };

  const addLink = () => {
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed) return; // only meaningful with a text selection
    const url = window.prompt('Link URL (https://…)');
    if (!url) return;
    ref.current?.focus();
    document.execCommand('createLink', false, normalizeUrl(url));
    emit();
  };

  const clearFormat = () => {
    ref.current?.focus();
    if (document.queryCommandState('insertUnorderedList')) document.execCommand('insertUnorderedList');
    if (document.queryCommandState('insertOrderedList')) document.execCommand('insertOrderedList');
    document.execCommand('formatBlock', false, 'p');
    document.execCommand('removeFormat');
    updateSelection();
    emit();
  };

  return (
    <div className="rte">
      <div className="rte__toolbar" role="toolbar" aria-label="Formatting">
        <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => cmd('bold')} title="Bold">
          <strong>B</strong>
        </button>
        <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => cmd('italic')} title="Italic">
          <em>I</em>
        </button>
        <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => cmd('underline')} title="Underline">
          <u>U</u>
        </button>
        <span className="rte__sep" />
        <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => cmd('formatBlock', 'h2')} title="Heading">
          H2
        </button>
        <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => cmd('formatBlock', 'h3')} title="Subheading">
          H3
        </button>
        <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => cmd('formatBlock', 'p')} title="Paragraph">
          ¶
        </button>
        <span className="rte__sep" />
        <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => cmd('insertUnorderedList')} title="Bullet list">
          • List
        </button>
        <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => cmd('insertOrderedList')} title="Numbered list">
          1. List
        </button>
        <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => cmd('formatBlock', 'blockquote')} title="Quote">
          ❝
        </button>
        <span className="rte__sep" />
        <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={addLink} title="Add link" disabled={!hasSelection}>
          Link
        </button>
        <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={clearFormat} title="Remove all formatting from the selection" disabled={!hasSelection}>
          Clear formatting
        </button>
      </div>
      <div
        ref={ref}
        className="rte__area"
        contentEditable
        suppressContentEditableWarning
        data-placeholder="Write here…"
        onInput={emit}
        onBlur={emit}
        onSelect={updateSelection}
        onMouseUp={updateSelection}
        onKeyUp={updateSelection}
      />
    </div>
  );
}
