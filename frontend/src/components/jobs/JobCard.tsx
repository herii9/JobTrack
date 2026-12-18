// Kartu ringkasan lowongan yang dipakai bersama oleh layar Dashboard dan Cari Lowongan.

import type { JobDetail, WorkType } from '../../types/jobtrack';
import {
  formatFullDate,
  getCompanyInitials,
  getDaysRemaining,
} from '../../utils/formatDate';
import { Button } from '../ui/Button';
import { MatchScoreBar } from '../ui/MatchScoreBar';

export interface JobCardProps {
  job: JobDetail;
  onSelect: (job: JobDetail) => void;
  onSave: (jobId: number) => void;
  onSkip: (jobId: number) => void;
  savingId?: number | null;
  referenceDate?: string;
}

const WORK_TYPE_LABELS: Record<WorkType, string> = {
  ONSITE: 'Onsite',
  HYBRID: 'Hybrid',
  REMOTE: 'Remote',
};

export function JobCard({
  job,
  onSelect,
  onSave,
  onSkip,
  savingId,
  referenceDate,
}: JobCardProps) {
  const initials = getCompanyInitials(job.company);
  const daysRemaining = job.deadline ? getDaysRemaining(job.deadline, referenceDate) : null;
  const isUrgentDeadline = daysRemaining !== null && daysRemaining < 7;
  const isSaved = job.cardState === 'SAVED';
  const isBusy = savingId === job.id;

  return (
    <article
      tabIndex={0}
      role="button"
      onClick={() => onSelect(job)}
      onKeyDown={(e) => {
        // Buka panel detail saat kartu diaktifkan lewat keyboard tanpa mencegat tombol di dalamnya.
        if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          onSelect(job);
        }
      }}
      className="bg-white border border-slate-200 rounded-lg p-5 hover:border-brand-line transition-colors cursor-pointer flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 focus:outline-none focus:ring-2 focus:ring-brand-line"
    >
      <div className="flex items-start gap-4 min-w-0">
        <div
          className="w-11 h-11 rounded-lg bg-slate-100 text-slate-700 text-sm font-semibold flex items-center justify-center shrink-0"
          aria-hidden="true"
        >
          {initials}
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="text-base font-semibold text-slate-900 leading-snug">{job.title}</h3>
          <p className="text-sm text-slate-500 mt-0.5">
            {job.company} · {job.location} · {WORK_TYPE_LABELS[job.workType]}
          </p>
          <p className="text-sm text-slate-700 mt-2 flex items-start gap-1.5 max-w-prose">
            <i className="fa-regular fa-lightbulb text-brand mt-0.5 shrink-0" aria-hidden="true" />
            <span>{job.matchReason}</span>
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-slate-500">
            {job.postedAt ? <span>Diposting {formatFullDate(job.postedAt)}</span> : null}
            {job.deadline ? (
              <span
                className={`inline-flex items-center gap-1 h-6 px-2 rounded-md font-medium ${
                  isUrgentDeadline
                    ? 'bg-amber-50 text-amber-800'
                    : 'bg-slate-100 text-slate-700'
                }`}
              >
                Deadline {formatFullDate(job.deadline)}
              </span>
            ) : null}
          </div>
        </div>
      </div>

      <div className="flex flex-row lg:flex-col lg:items-end justify-between gap-3 shrink-0 border-t lg:border-t-0 pt-3 lg:pt-0 border-slate-100">
        <div className="lg:text-right">
          <p className="text-xs text-slate-500 mb-1">Kecocokan</p>
          <MatchScoreBar score={job.matchScore} />
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            disabled={isBusy}
            onClick={(e) => {
              // Hentikan propagasi agar klik tombol aksi tidak ikut membuka panel detail.
              e.stopPropagation();
              onSkip(job.id);
            }}
          >
            Lewati
          </Button>
          {isSaved ? (
            <span className="inline-flex items-center gap-1.5 h-9 px-3 rounded-md text-xs font-medium bg-emerald-50 text-emerald-800">
              <i className="fa-solid fa-check" aria-hidden="true" />
              Tersimpan
            </span>
          ) : (
            <Button
              variant="secondary"
              size="sm"
              disabled={isBusy}
              onClick={(e) => {
                e.stopPropagation();
                onSave(job.id);
              }}
            >
              Simpan
            </Button>
          )}
        </div>
      </div>
    </article>
  );
}
