// Panel samping detail Tracker untuk mengubah status 6 tahap, tanggal lamaran, catatan manual, dan membuka Dokumen/Tinjau Saran.

import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  STATUS_META,
  STATUS_ORDER,
  type ApplicationStatus,
} from '../../constants/status';
import type { ApplicationItem } from '../../types/jobtrack';
import { Button } from '../ui/Button';
import { SlideOverPanel } from '../ui/SlideOverPanel';

export interface TrackerDetailPanelProps {
  item: ApplicationItem | null;
  saving?: boolean;
  onClose: () => void;
  onSave: (
    applicationId: number,
    input: { status: ApplicationStatus; appliedAt: string | null; notes: string }
  ) => Promise<void>;
}

export function TrackerDetailPanel({
  item,
  saving = false,
  onClose,
  onSave,
}: TrackerDetailPanelProps) {
  const [status, setStatus] = useState<ApplicationStatus>('DISIMPAN');
  const [appliedAt, setAppliedAt] = useState('');
  const [notes, setNotes] = useState('');

  // Isi ulang state form setiap kali item yang dipilih berubah.
  useEffect(() => {
    if (!item) return;
    setStatus(item.status);
    setAppliedAt(item.appliedAt ? item.appliedAt.slice(0, 10) : '');
    setNotes(item.notes);
  }, [item]);

  async function handleSave() {
    if (!item || saving) return;
    await onSave(item.id, {
      status,
      appliedAt: appliedAt.trim() ? appliedAt.trim() : null,
      notes: notes.trim(),
    });
  }

  return (
    <SlideOverPanel
      open={Boolean(item)}
      title={item?.job.title ?? ''}
      subtitle={item?.job.company}
      onClose={onClose}
      footer={
        item ? (
          <>
            <Button variant="ghost" disabled={saving} onClick={onClose}>
              Batal
            </Button>
            <Button
              variant="primary"
              disabled={saving}
              onClick={() => void handleSave()}
            >
              {saving ? 'Menyimpan...' : 'Simpan'}
            </Button>
          </>
        ) : null
      }
    >
      {item ? (
        <div className="space-y-5">
          <div>
            <label
              htmlFor="tracker-status"
              className="block text-sm font-medium text-slate-700 mb-1.5"
            >
              Status
            </label>
            <select
              id="tracker-status"
              value={status}
              onChange={(e) => setStatus(e.target.value as ApplicationStatus)}
              className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-brand-line focus:border-brand"
            >
              {STATUS_ORDER.map((value) => (
                <option key={value} value={value}>
                  {STATUS_META[value].label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="tracker-applied-at"
              className="block text-sm font-medium text-slate-700 mb-1.5"
            >
              Tanggal Lamaran
            </label>
            <input
              id="tracker-applied-at"
              type="date"
              value={appliedAt}
              onChange={(e) => setAppliedAt(e.target.value)}
              className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-brand-line focus:border-brand"
            />
          </div>

          <div>
            <label
              htmlFor="tracker-notes"
              className="block text-sm font-medium text-slate-700 mb-1.5"
            >
              Catatan
            </label>
            <textarea
              id="tracker-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Contoh: Sudah follow up HR lewat email, jadwal tes teknis Senin."
              className="w-full min-h-[96px] p-3 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-brand-line focus:border-brand"
            />
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-2">
            <p className="text-xs font-medium text-slate-500">Tautan cepat</p>
            <div className="flex flex-wrap items-center gap-2">
              <Link
                to={`/lowongan/${item.jobId}/dokumen`}
                className="h-9 px-3 rounded-md border border-slate-300 bg-white text-slate-700 text-xs font-medium hover:bg-slate-50 inline-flex items-center gap-1.5 focus:outline-none focus:ring-2 focus:ring-brand-line"
              >
                <i className="fa-regular fa-file-lines" aria-hidden="true" />
                Buka Dokumen
              </Link>
              <Link
                to={`/lowongan/${item.jobId}/saran`}
                className="h-9 px-3 rounded-md border border-slate-300 bg-white text-slate-700 text-xs font-medium hover:bg-slate-50 inline-flex items-center gap-1.5 focus:outline-none focus:ring-2 focus:ring-brand-line"
              >
                <i className="fa-regular fa-lightbulb" aria-hidden="true" />
                Tinjau Saran
              </Link>
            </div>
          </div>
        </div>
      ) : null}
    </SlideOverPanel>
  );
}
