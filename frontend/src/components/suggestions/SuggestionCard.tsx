// Kartu perbandingan satu item saran perubahan CV atau Cover Letter (SEBELUM vs SESUDAH) dengan mode edit inline dan aksi keputusan.

import { useState } from 'react';
import type {
  AiSuggestionItem,
  SuggestionDecision,
  SuggestionTargetDoc,
} from '../../types/jobtrack';
import { Button } from '../ui/Button';

export interface SuggestionCardProps {
  item: AiSuggestionItem;
  busy?: boolean;
  onDecide: (
    suggestionId: number,
    decision: SuggestionDecision,
    editedText?: string | null
  ) => Promise<void>;
}

const DOC_BADGE_LABELS: Record<SuggestionTargetDoc, string> = {
  CV: 'CV',
  COVER_LETTER: 'Cover Letter',
};

const DECISION_PILLS: Record<SuggestionDecision, { label: string; className: string }> = {
  PENDING: { label: 'Menunggu', className: 'bg-slate-100 text-slate-700' },
  APPROVED: { label: 'Disetujui', className: 'bg-emerald-50 text-emerald-800' },
  EDITED: { label: 'Diedit', className: 'bg-sky-50 text-sky-800' },
  REJECTED: { label: 'Ditolak', className: 'bg-rose-50 text-rose-800' },
};

export function SuggestionCard({ item, busy = false, onDecide }: SuggestionCardProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [draftText, setDraftText] = useState(item.editedText ?? item.afterText);
  const [editError, setEditError] = useState<string | null>(null);

  const displayedAfterText = item.editedText ?? item.afterText;
  const pill = DECISION_PILLS[item.decision];

  function handleStartEdit() {
    // Isi ulang editor dengan teks sesudah terbaru agar batal sebelumnya tidak tertinggal.
    setDraftText(item.editedText ?? item.afterText);
    setEditError(null);
    setIsEditing(true);
  }

  function handleCancelEdit() {
    setDraftText(item.editedText ?? item.afterText);
    setEditError(null);
    setIsEditing(false);
  }

  async function handleSaveEdit() {
    const trimmed = draftText.trim();
    if (!trimmed) {
      setEditError('Wajib diisi');
      return;
    }
    setEditError(null);
    await onDecide(item.id, 'EDITED', trimmed);
    setIsEditing(false);
  }

  return (
    <article className="bg-white border border-slate-200 rounded-lg p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-brand-soft text-brand text-xs font-medium shrink-0">
            {DOC_BADGE_LABELS[item.targetDoc]}
          </span>
          <h3 className="text-sm font-semibold text-slate-900 truncate">{item.section}</h3>
        </div>
        <span
          className={`inline-flex items-center h-6 px-2 rounded-md text-xs font-medium shrink-0 ${pill.className}`}
        >
          {pill.label}
        </span>
      </div>

      <p className="mt-2 text-sm text-slate-600 flex items-start gap-2 max-w-prose">
        <i className="fa-regular fa-lightbulb text-brand mt-0.5 shrink-0" aria-hidden="true" />
        <span>{item.reason}</span>
      </p>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 mb-1.5">
            SEBELUM
          </p>
          <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 text-sm text-slate-700 whitespace-pre-line min-h-[96px]">
            {item.beforeText}
          </div>
        </div>

        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wide text-brand mb-1.5">
            SESUDAH
          </p>
          {isEditing ? (
            <div className="space-y-2">
              <textarea
                aria-label={`Edit saran ${item.section}`}
                value={draftText}
                onChange={(e) => {
                  setDraftText(e.target.value);
                  if (editError) setEditError(null);
                }}
                className={`w-full min-h-[96px] p-3.5 rounded-lg border text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-brand-line focus:border-brand resize-none ${
                  editError ? 'border-rose-400 bg-rose-50/40' : 'border-brand-line bg-white'
                }`}
              />
              {editError ? (
                <p className="text-xs text-rose-700 flex items-center gap-1">
                  <i className="fa-solid fa-circle-exclamation" aria-hidden="true" />
                  {editError}
                </p>
              ) : null}
              <div className="flex items-center justify-end gap-2">
                <Button variant="ghost" size="sm" disabled={busy} onClick={handleCancelEdit}>
                  Batal
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  disabled={busy}
                  onClick={() => void handleSaveEdit()}
                >
                  Simpan Edit
                </Button>
              </div>
            </div>
          ) : (
            <div className="bg-white border border-brand-line rounded-lg p-3.5 text-sm text-slate-900 whitespace-pre-line min-h-[96px]">
              {displayedAfterText}
            </div>
          )}
        </div>
      </div>

      {!isEditing ? (
        <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            iconClass="fa-solid fa-check"
            disabled={busy}
            onClick={() => void onDecide(item.id, 'APPROVED')}
          >
            Setuju
          </Button>
          <Button
            variant="secondary"
            size="sm"
            iconClass="fa-solid fa-pen"
            disabled={busy}
            onClick={handleStartEdit}
          >
            Edit
          </Button>
          <Button
            variant="destructive"
            size="sm"
            iconClass="fa-solid fa-xmark"
            disabled={busy}
            onClick={() => void onDecide(item.id, 'REJECTED')}
          >
            Tolak
          </Button>
        </div>
      ) : null}
    </article>
  );
}
