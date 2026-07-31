'use client';

/**
 * MarkdownEditor
 *
 * A reusable split-pane markdown editor backed by @uiw/react-md-editor.
 * Dynamically imported so it never runs on the server (avoids SSR issues
 * with the editor's DOM dependencies).
 *
 * Usage:
 *   <MarkdownEditor value={value} onChange={setValue} />
 *   <MarkdownEditor value={value} onChange={setValue} preview="preview" />
 */

import dynamic from 'next/dynamic';
import '@uiw/react-md-editor/markdown-editor.css';
import '@uiw/react-markdown-preview/markdown.css';

const MDEditor = dynamic(() => import('@uiw/react-md-editor').then((mod) => mod.default), {
  ssr: false,
});

const MDPreview = dynamic(() => import('@uiw/react-markdown-preview').then((mod) => mod.default), {
  ssr: false,
});

interface MarkdownEditorProps {
  value: string;
  onChange: (value: string) => void;
  /** Editor height in px. Defaults to 200. */
  height?: number;
  /** 'live' (split), 'edit', or 'preview'. Defaults to 'live'. */
  preview?: 'live' | 'edit' | 'preview';
  placeholder?: string;
  disabled?: boolean;
}

export function MarkdownEditor({
  value,
  onChange,
  height = 200,
  preview = 'live',
  disabled = false,
}: MarkdownEditorProps) {
  return (
    <div data-color-mode="light">
      <MDEditor
        value={value}
        onChange={(v) => onChange(v ?? '')}
        preview={preview}
        height={height}
        visibleDragbar={false}
        textareaProps={{ disabled }}
      />
    </div>
  );
}

interface MarkdownPreviewProps {
  value: string;
  /** Min height in px so the preview panel doesn't collapse when empty. Defaults to 200. */
  height?: number;
}

export function MarkdownPreview({ value, height = 200 }: MarkdownPreviewProps) {
  return (
    <div
      data-color-mode="light"
      style={{ minHeight: height }}
      className="prose prose-sm max-w-none rounded-md border px-3 py-2 text-sm"
    >
      {value.trim() ? (
        <MDPreview source={value} />
      ) : (
        <p className="italic text-muted-foreground">Nothing to preview yet.</p>
      )}
    </div>
  );
}

/**
 * MarkdownContent — render markdown prose inline, no editor chrome.
 * Use this wherever a description or body of text needs to be displayed.
 */
export function MarkdownContent({ value, className = '' }: { value: string; className?: string }) {
  if (!value?.trim()) return null;
  return (
    <div
      data-color-mode="auto"
      className={`prose prose-sm dark:prose-invert max-w-none [&_.wmde-markdown-var]:![--color-canvas-default:transparent] [&_.wmde-markdown]:![background-color:transparent] ${className}`}
    >
      <MDPreview source={value} />
    </div>
  );
}
