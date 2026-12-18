// Panel samping detail lowongan dengan informasi syarat, cara melamar, dan aksi Lewati/Simpan/Tinjau Saran.

import { useState } from 'react';
import type { JobDetail, WorkType } from '../../types/jobtrack';
import { formatFullDate, getDaysRemaining } from '../../utils/formatDate';
import { Button } from '../ui/Button';
import { MatchScoreBar } from '../ui/MatchScoreBar';
import { SlideOverPanel } from '../ui/SlideOverPanel';

export interface JobDetailPanelProps {
  job: JobDetail | null;
  onClose: () => void;
  onSave: (jobId: number) => Promise<void>;
  onSkip: (jobId: number) => Promise<void>;
  onReviewSuggestions: (job: JobDetail) => Promise<void>;
  referenceDate?: string;
}

const WORK_TYPE_LABELS: Record<WorkType, string> = {
  ONSITE: 'Onsite',
  HYBRID: 'Hybrid',
  REMOTE: 'Remote',
};

export function JobDetailPanel({
  job,
  onClose,
  onSave,
  onSkip,
  onReviewSuggestions,
  referenceDate,
}: JobDetailPanelProps) {
  const [submitting, setSubmitting] = useState(false);

  const isSaved = job?.cardState === 'SAVED';
  const daysRemaining =
    job?.deadline ? getDaysRemaining(job.deadline, referenceDate) : null;
  const isUrgentDeadline = daysRemaining !== null && daysRemaining < 7;

  async function handleAction(action: () => Promise<void>) {
    if (submitting) return;
    setSubmitting(true);
    try {
      await action();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <SlideOverPanel
      open={Boolean(job)}
      title={job?.title ?? ''}
      subtitle={
        job
          ? `${job.company} · ${job.location} · ${WORK_TYPE_LABELS[job.workType]}`
          : undefined
      }
      onClose={onClose}
      footer={
        job ? (
          <>
            <Button
              variant="ghost"
              disabled={submitting}
              onClick={() => void handleAction(() => onSkip(job.id))}
            >
              Lewati
            </Button>
            <Button
              variant="secondary"
              disabled={submitting || isSaved}
              onClick={() => void handleAction(() => onSave(job.id))}
            >
              {isSaved ? 'Tersimpan' : 'Simpan'}
            </Button>
            <Button
              variant="primary"
              disabled={submitting}
              onClick={() => void handleAction(() => onReviewSuggestions(job))}
            >
              Tinjau Saran
            </Button>
          </>
        ) : null
      }
    >
      {job ? (
        <div className="space-y-5">
          <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-2">
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs font-medium text-slate-500">Kecocokan profil</span>
              <MatchScoreBar score={job.matchScore} />
            </div>
            <p className="text-sm text-slate-700 flex items-start gap-2">
              <i className="fa-regular fa-lightbulb text-brand mt-0.5 shrink-0" aria-hidden="true" />
              <span>{job.matchReason}</span>
            </p>
          </div>

          <div className="space-y-2 text-sm">
            {job.salaryRange ? (
              <div className="flex items-center gap-2 text-slate-700">
                <i className="fa-solid fa-wallet text-slate-400 w-4 text-center" aria-hidden="true" />
                <span>{job.salaryRange}</span>
              </div>
            ) : null}

            <div className="flex items-center gap-2 text-slate-700">
              <i
                className={`${
                  job.applyMethod === 'EMAIL'
                    ? 'fa-regular fa-envelope'
                    : 'fa-solid fa-arrow-up-right-from-square'
                } text-slate-400 w-4 text-center`}
                aria-hidden="true"
              />
              <span className="break-all">
                {job.applyMethod === 'EMAIL' ? 'Email: ' : 'Portal: '}
                {job.applyTarget}
              </span>
            </div>

            {job.deadline ? (
              <div className="pt-1">
                <span
                  className={`inline-flex items-center gap-1.5 h-6 px-2 rounded-md text-xs font-medium ${
                    isUrgentDeadline
                      ? 'bg-amber-50 text-amber-800'
                      : 'bg-slate-100 text-slate-700'
                  }`}
                >
                  Deadline {formatFullDate(job.deadline)}
                </span>
              </div>
            ) : null}
          </div>

          <div>
            <h3 className="text-sm font-semibold text-slate-900">Deskripsi Pekerjaan</h3>
            <p className="mt-1.5 text-sm text-slate-700 leading-relaxed max-w-prose">
              {job.description}
            </p>
          </div>

          {job.requirements.length > 0 ? (
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Persyaratan</h3>
              <ul className="mt-1.5 list-disc list-inside space-y-1 text-sm text-slate-700">
                {job.requirements.map((req) => (
                  <li key={req}>{req}</li>
                ))}
              </ul>
            </div>
          ) : null}

          {(job.matchedSkills.length > 0 || job.missingSkills.length > 0) ? (
            <div className="space-y-3">
              {job.matchedSkills.length > 0 ? (
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">Skill cocok</h3>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {job.matchedSkills.map((skill) => (
                      <span
                        key={skill}
                        className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-md text-xs font-medium bg-emerald-50 text-emerald-800"
                      >
                        <i className="fa-solid fa-check text-[11px]" aria-hidden="true" />
                        {skill}
                      </span>
                    ))}
                  </div>
                </div>
              ) : null}

              {job.missingSkills.length > 0 ? (
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">Skill kurang</h3>
                  <div className="mt-2 flex flex-wrap gap-3">
                    {job.missingSkills.map((skill) => (
                      <span
                        key={skill}
                        className="inline-flex items-center gap-1.5 text-xs text-slate-700"
                      >
                        <i
                          className="fa-solid fa-triangle-exclamation text-amber-500"
                          aria-hidden="true"
                        />
                        {skill}
                      </span>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}
    </SlideOverPanel>
  );
}
