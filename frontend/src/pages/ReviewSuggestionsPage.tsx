// Layar Tinjau Saran: Stepper langkah 2, ringkasan skill cocok/kurang, progres keputusan, filter dokumen, dan keputusan per item.

import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { AppShell } from '../components/layout/AppShell';
import { SuggestionCard } from '../components/suggestions/SuggestionCard';
import { Banner } from '../components/ui/Banner';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { MatchScoreBar } from '../components/ui/MatchScoreBar';
import { Stepper } from '../components/ui/Stepper';
import { jobTrackService } from '../services';
import {
  ServiceError,
  type JobSuggestionsResponse,
  type SuggestionDecision,
  type SuggestionTargetDoc,
} from '../types/jobtrack';

type DocFilter = 'ALL' | SuggestionTargetDoc;

const FILTER_OPTIONS: ReadonlyArray<{ value: DocFilter; label: string }> = [
  { value: 'ALL', label: 'Semua' },
  { value: 'CV', label: 'CV' },
  { value: 'COVER_LETTER', label: 'Cover Letter' },
];

export function ReviewSuggestionsPage() {
  const { jobId: rawJobId } = useParams();
  const navigate = useNavigate();
  const parsedJobId = Number(rawJobId);
  const isValidJobId = Number.isInteger(parsedJobId) && parsedJobId > 0;

  const [data, setData] = useState<JobSuggestionsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [generatingSuggestions, setGeneratingSuggestions] = useState(false);
  const [notFound, setNotFound] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [generatingDoc, setGeneratingDoc] = useState(false);
  const [docFilter, setDocFilter] = useState<DocFilter>('ALL');

  const loadSuggestions = useCallback(async () => {
    if (!isValidJobId) {
      setNotFound(true);
      setLoading(false);
      return;
    }

    setLoading(true);
    setGeneratingSuggestions(false);
    setNotFound(false);
    setErrorMessage(null);

    try {
      let response = await jobTrackService.getSuggestions(parsedJobId);
      // Lowongan baru (mis. dari screenshot) belum punya saran, sehingga perlu digenerate otomatis.
      if (response.totalCount === 0) {
        setGeneratingSuggestions(true);
        response = await jobTrackService.generateSuggestions(parsedJobId);
      }
      setData(response);
    } catch (err) {
      if (err instanceof ServiceError && err.code === 'NOT_FOUND') {
        setNotFound(true);
      } else {
        const message =
          err instanceof ServiceError
            ? err.message
            : 'Gagal memuat saran penyesuaian. Silakan coba lagi.';
        setErrorMessage(message);
      }
    } finally {
      setGeneratingSuggestions(false);
      setLoading(false);
    }
  }, [isValidJobId, parsedJobId]);

  useEffect(() => {
    void loadSuggestions();
  }, [loadSuggestions]);

  async function handleDecide(
    suggestionId: number,
    decision: SuggestionDecision,
    editedText?: string | null
  ) {
    if (!data) return;
    setBusyId(suggestionId);
    setActionError(null);

    try {
      const updated = await jobTrackService.updateSuggestionDecision(
        data.job.id,
        suggestionId,
        { decision, editedText }
      );
      // Hitung ulang decidedCount dari list agar pergantian status item yang sama tidak dihitung ganda.
      setData((prev) => {
        if (!prev) return prev;
        const nextSuggestions = prev.suggestions.map((item) =>
          item.id === suggestionId ? updated : item
        );
        const nextDecidedCount = nextSuggestions.filter(
          (item) => item.decision !== 'PENDING'
        ).length;
        return {
          ...prev,
          suggestions: nextSuggestions,
          decidedCount: nextDecidedCount,
          totalCount: nextSuggestions.length,
        };
      });
    } catch (err) {
      const message =
        err instanceof ServiceError
          ? err.message
          : 'Gagal menyimpan keputusan saran. Silakan coba lagi.';
      setActionError(message);
    } finally {
      setBusyId(null);
    }
  }

  async function handleCreateDocument() {
    if (!data || generatingDoc) return;
    setGeneratingDoc(true);
    setActionError(null);

    try {
      await jobTrackService.generateDocument(data.job.id);
      navigate(`/lowongan/${data.job.id}/dokumen`);
    } catch (err) {
      const message =
        err instanceof ServiceError
          ? err.message
          : 'Gagal membuat dokumen. Silakan coba lagi.';
      setActionError(message);
    } finally {
      setGeneratingDoc(false);
    }
  }

  // Sorot menu sidebar sesuai asal lowongan (Screenshot atau Cari Lowongan).
  const activeNavOverride = data?.job.source === 'SCREENSHOT' ? 'screenshot' : 'cari';
  const filteredSuggestions = data
    ? data.suggestions.filter((item) => docFilter === 'ALL' || item.targetDoc === docFilter)
    : [];
  const progressPercent =
    data && data.totalCount > 0 ? Math.round((data.decidedCount / data.totalCount) * 100) : 0;

  return (
    <AppShell activeNavOverride={activeNavOverride}>
      {loading ? (
        generatingSuggestions ? (
          <div
            role="status"
            className="bg-white border border-slate-200 rounded-lg p-8 flex flex-col items-center justify-center text-center gap-3"
          >
            <i className="fa-solid fa-circle-notch fa-spin text-2xl text-brand" aria-hidden="true" />
            <p className="text-sm font-medium text-slate-900">
              AI sedang menganalisis kecocokan dan menyusun saran...
            </p>
            <p className="text-xs text-slate-500">
              Data identitas pribadi tidak dikirim ke penyedia AI.
            </p>
          </div>
        ) : (
          <div className="space-y-4" aria-label="Memuat saran penyesuaian">
            <div className="h-14 bg-slate-200 rounded-lg animate-pulse" />
            <div className="h-28 bg-slate-200 rounded-lg animate-pulse" />
            <div className="h-48 bg-slate-200 rounded-lg animate-pulse" />
          </div>
        )
      ) : notFound ? (
        <EmptyState
          iconClass="fa-solid fa-circle-exclamation"
          title="Lowongan tidak ditemukan"
          description="Data lowongan yang ingin ditinjau tidak tersedia atau sudah dihapus."
          actions={
            <Button variant="primary" onClick={() => navigate('/cari')}>
              Kembali ke Cari Lowongan
            </Button>
          }
        />
      ) : errorMessage ? (
        <Banner
          variant="error"
          title="Gagal memuat saran"
          description={errorMessage}
          actions={
            <>
              <Button variant="ghost" size="sm" onClick={() => navigate('/cari')}>
                Kembali
              </Button>
              <Button variant="secondary" size="sm" onClick={() => void loadSuggestions()}>
                Coba Lagi
              </Button>
            </>
          }
        />
      ) : data ? (
        <div className="space-y-6">
          <Stepper
            currentStep={2}
            channel={data.job.applyMethod === 'PORTAL' ? 'portal' : 'email'}
          />

          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="min-w-0">
              <h1 className="text-2xl font-semibold text-slate-900">Tinjau Saran</h1>
              <p className="text-sm text-slate-500 mt-1 truncate">
                {data.job.title} · {data.job.company}
              </p>
            </div>
            <Button
              variant="primary"
              disabled={generatingDoc}
              onClick={() => void handleCreateDocument()}
            >
              Buat Dokumen
            </Button>
          </div>

          {actionError ? (
            <Banner
              variant="error"
              title="Tindakan belum berhasil"
              description={actionError}
            />
          ) : null}

          <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900">Ringkasan Kecocokan</h2>
                <p className="text-sm text-slate-600 mt-1 flex items-start gap-2 max-w-prose">
                  <i
                    className="fa-regular fa-lightbulb text-brand mt-0.5 shrink-0"
                    aria-hidden="true"
                  />
                  <span>{data.job.matchReason}</span>
                </p>
              </div>
              <div className="shrink-0">
                <p className="text-xs text-slate-500 mb-1">Kecocokan</p>
                <MatchScoreBar score={data.job.matchScore} />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4 border-t border-slate-100">
              <div>
                <h3 className="text-xs font-semibold text-slate-700 mb-2">Skill cocok</h3>
                {data.matchedSkills.length === 0 ? (
                  <p className="text-xs text-slate-500">Belum ada skill yang cocok terdeteksi.</p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {data.matchedSkills.map((skill) => (
                      <span
                        key={skill}
                        className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-md bg-emerald-50 text-emerald-800 text-xs font-medium"
                      >
                        <i className="fa-solid fa-check text-[11px]" aria-hidden="true" />
                        {skill}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <h3 className="text-xs font-semibold text-slate-700 mb-2">Skill kurang</h3>
                {data.missingSkills.length === 0 ? (
                  <p className="text-xs text-slate-500">Tidak ada skill kurang yang terdeteksi.</p>
                ) : (
                  <div className="flex flex-wrap gap-3">
                    {data.missingSkills.map((skill) => (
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
                )}
                <p className="mt-2 text-xs text-slate-500">
                  Skill yang kurang tidak akan ditambahkan ke CV.
                </p>
              </div>
            </div>
          </section>

          <section className="bg-white border border-slate-200 rounded-lg p-5">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-sm font-semibold text-slate-900">
                    {data.decidedCount} dari {data.totalCount} perubahan diputuskan
                  </p>
                  <span className="text-xs font-semibold text-brand">{progressPercent}%</span>
                </div>
                <div
                  className="mt-2 h-1.5 rounded-full bg-slate-100 overflow-hidden"
                  role="progressbar"
                  aria-label="Progres keputusan saran"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={progressPercent}
                >
                  <div
                    className="h-full rounded-full bg-brand transition-all"
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
                <p className="mt-2 text-xs text-slate-500">
                  Hanya perubahan yang Disetujui atau Diedit yang diterapkan ke dokumen.
                </p>
              </div>

              <div
                role="tablist"
                aria-label="Filter dokumen saran"
                className="inline-flex p-1 rounded-lg bg-slate-200/70 shrink-0 self-start sm:self-center"
              >
                {FILTER_OPTIONS.map((option) => {
                  const isActive = docFilter === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => setDocFilter(option.value)}
                      className={`h-8 px-4 rounded-md text-xs transition-colors focus:outline-none focus:ring-2 focus:ring-brand-line ${
                        isActive
                          ? 'bg-white text-slate-900 shadow-sm font-medium'
                          : 'text-slate-500 hover:text-slate-800'
                      }`}
                    >
                      {option.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          <section className="space-y-4" aria-label="Daftar saran perubahan">
            {filteredSuggestions.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-lg p-6 text-center text-sm text-slate-500">
                Tidak ada saran perubahan untuk filter dokumen ini.
              </div>
            ) : (
              filteredSuggestions.map((item) => (
                <SuggestionCard
                  key={item.id}
                  item={item}
                  busy={busyId === item.id}
                  onDecide={handleDecide}
                />
              ))
            )}
          </section>

          <div className="pt-4 border-t border-slate-200 flex items-center justify-end gap-2">
            <Button
              variant="ghost"
              disabled={generatingDoc}
              onClick={() => navigate(-1)}
            >
              Kembali
            </Button>
            <Button
              variant="primary"
              disabled={generatingDoc}
              onClick={() => void handleCreateDocument()}
            >
              Buat Dokumen
            </Button>
          </div>
        </div>
      ) : null}
    </AppShell>
  );
}
