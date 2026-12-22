// Editor Markdown sederhana dengan toolbar 5 sintaks dasar, textarea tinggi tetap, dan footer waktu edit serta tombol Simpan.

import { useRef } from 'react';
import { formatWibTime } from '../../utils/formatDate';
import { Button } from '../ui/Button';

export interface MarkdownEditorProps {
  label: string;
  value: string;
  updatedAt: string;
  dirty?: boolean;
  saving?: boolean;
  onChange: (nextValue: string) => void;
  onSave: () => void;
}

type FormatAction = 'bold' | 'italic' | 'heading' | 'list' | 'link';

const TOOLBAR_ITEMS: ReadonlyArray<{
  action: FormatAction;
  label: string;
  iconClass: string;
}> = [
  { action: 'bold', label: 'Tebal', iconClass: 'fa-solid fa-bold' },
  { action: 'italic', label: 'Miring', iconClass: 'fa-solid fa-italic' },
  { action: 'heading', label: 'Judul bagian', iconClass: 'fa-solid fa-heading' },
  { action: 'list', label: 'Daftar poin', iconClass: 'fa-solid fa-list-ul' },
  { action: 'link', label: 'Tautan', iconClass: 'fa-solid fa-link' },
];

/** Menyisipkan sintaks Markdown di posisi kursor atau membungkus teks yang diseleksi. */
function applyMarkdownSyntax(
  source: string,
  start: number,
  end: number,
  action: FormatAction
): { nextValue: string; cursorPos: number } {
  const selected = source.slice(start, end);
  let insertion = '';

  switch (action) {
    case 'bold':
      insertion = `**${selected || 'teks tebal'}**`;
      break;
    case 'italic':
      insertion = `*${selected || 'teks miring'}*`;
      break;
    case 'heading':
      insertion = `\n## ${selected || 'Judul Bagian'}\n`;
      break;
    case 'list':
      insertion = `\n- ${selected || 'Poin baru'}`;
      break;
    case 'link':
      insertion = `[${selected || 'Teks tautan'}](https://)`;
      break;
  }

  const nextValue = source.slice(0, start) + insertion + source.slice(end);
  return { nextValue, cursorPos: start + insertion.length };
}

export function MarkdownEditor({
  label,
  value,
  updatedAt,
  dirty = false,
  saving = false,
  onChange,
  onSave,
}: MarkdownEditorProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  function handleToolbarClick(action: FormatAction) {
    const el = textareaRef.current;
    const start = el?.selectionStart ?? value.length;
    const end = el?.selectionEnd ?? value.length;
    const { nextValue, cursorPos } = applyMarkdownSyntax(value, start, end, action);
    onChange(nextValue);

    requestAnimationFrame(() => {
      if (textareaRef.current) {
        textareaRef.current.focus();
        textareaRef.current.setSelectionRange(cursorPos, cursorPos);
      }
    });
  }

  return (
    <div className="bg-white border border-slate-200 rounded-lg overflow-hidden flex flex-col">
      <div className="px-3 py-2 border-b border-slate-200 bg-slate-50 flex items-center gap-1 flex-wrap">
        {TOOLBAR_ITEMS.map((item) => (
          <button
            key={item.action}
            type="button"
            aria-label={item.label}
            title={item.label}
            onClick={() => handleToolbarClick(item.action)}
            className="h-9 w-9 rounded-md text-slate-600 hover:bg-slate-200/70 hover:text-slate-900 inline-flex items-center justify-center focus:outline-none focus:ring-2 focus:ring-brand-line"
          >
            <i className={`${item.iconClass} text-sm`} aria-hidden="true" />
          </button>
        ))}
      </div>

      <textarea
        ref={textareaRef}
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full min-h-[560px] resize-none p-4 text-sm text-slate-900 leading-relaxed focus:outline-none focus:ring-2 focus:ring-inset focus:ring-brand-line"
      />

      <div className="px-4 py-3 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs text-slate-500">
          Terakhir diedit {formatWibTime(updatedAt)}
          {dirty ? ' · Belum disimpan' : ''}
        </span>
        <Button variant="secondary" size="sm" disabled={saving} onClick={onSave}>
          {saving ? 'Menyimpan...' : 'Simpan'}
        </Button>
      </div>
    </div>
  );
}
