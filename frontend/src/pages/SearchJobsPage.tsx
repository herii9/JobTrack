// Layar Cari Lowongan dengan filter kata kunci/lokasi/tanggal/tipe kerja, sortir, kuota bulanan, dan kondisi Kuota Habis.

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { JobCard } from '../components/jobs/JobCard';
import { JobDetailPanel } from '../components/jobs/JobDetailPanel';
import { AppShell } from '../components/layout/AppShell';
import { Banner } from '../components/ui/Banner';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { jobTrackService } from '../services';
import {
  ServiceError,
  type DatePostedFilter,
  type JobDetail,
  type SearchQuotaInfo,
  type WorkType,
} from '../types/jobtrack';
import { formatFullDate } from '../utils/formatDate';

interface FilterState {
  q: string;
  location: string;
  datePosted: DatePostedFilter;
  workType: WorkType | 'ALL';
  sort: 'relevance' | 'date' | 'salary';
}

const DEFAULT_FILTERS: FilterState = {
  q: '',
  location: '',
  datePosted: 'ALL',
  workType: 'ALL',
  sort: 'relevance',
};

const DATE_LABELS: Record<Exclude<DatePostedFilter, 'ALL'>, string> = {
  TODAY: '24 jam terakhir',
  '3DAYS': '3 hari terakhir',
  WEEK: '7 hari terakhir',
  MONTH: '30 hari terakhir',
};

const WORK_TYPE_LABELS: Record<Exclude<WorkType, never>, string> = {
  ONSITE: 'Onsite',
  HYBRID: 'Hybrid',
  REMOTE: 'Remote',
};

export function SearchJobsPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const isDemoQuotaExhausted = searchParams.get('demo') === 'quota-exhausted';

  const [filters, setFilters] = useState<FilterState>(DEFAULT_FILTERS);
  const [appliedFilters, setAppliedFilters] = useState<FilterState>(DEFAULT_FILTERS);
  const [items, setItems] = useState<JobDetail[]>([]);
  const [quota, setQuota] = useState<SearchQuotaInfo | null>(null);
  const [quotaExhausted, setQuotaExhausted] = useState(false);
  const [loading, setLoading] = useState(true);
  const [searching, setSearching] = useState(false);
  const [savingId, setSavingId] = useState<number | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [selectedJob, setSelectedJob] = useState<JobDetail | null>(null);

  const runSearch = useCallback(
    async (target: FilterState, triggerSearch: boolean) => {
      if (triggerSearch) {
        setSearching(true);
      } else {
        setLoading(true);
      }
      setErrorMessage(null);

      try {
        const res = await jobTrackService.searchJobs({
          q: target.q || undefined,
          location: target.location || undefined,
          workType: target.workType,
          datePosted: target.datePosted,
          sort: target.sort,
          triggerSearch: isDemoQuotaExhausted ? false : triggerSearch,
        });

        setItems(res.items);
        setAppliedFilters(target);

        if (res.fallbackFromDb && !res.quotaExhausted) {
          setErrorMessage(
            res.errorMessage ??
              'Pencarian ke sumber lowongan sedang gagal. Menampilkan hasil tersimpan dari database.'
          );
        }

        if (isDemoQuotaExhausted) {
          setQuota({
            ...res.quota,
            used: res.quota.limit,
            remaining: 0,
            exhausted: true,
          });
          setQuotaExhausted(true);
        } else {
          setQuota(res.quota);
          setQuotaExhausted(res.quotaExhausted);
        }
      } catch (err) {
        const message =
          err instanceof ServiceError
            ? err.message
            : 'Gagal memuat daftar lowongan. Silakan coba lagi.';
        setErrorMessage(message);
      } finally {
        setLoading(false);
        setSearching(false);
      }
    },
    [isDemoQuotaExhausted]
  );

  // Muat awal memakai triggerSearch: false agar tidak memotong kuota pencarian bulanan.
  useEffect(() => {
    void runSearch(DEFAULT_FILTERS, false);
  }, [runSearch]);

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (quotaExhausted) return;
    void runSearch(filters, true);
  }

  function handleRemoveFilter(key: 'q' | 'location' | 'datePosted' | 'workType') {
    const next: FilterState = {
      ...appliedFilters,
      [key]: key === 'datePosted' || key === 'workType' ? 'ALL' : '',
    };
    setFilters(next);
    void runSearch(next, false);
  }

  function handleResetFilters() {
    setFilters(DEFAULT_FILTERS);
    void runSearch(DEFAULT_FILTERS, false);
  }

  async function handleSaveJob(jobId: number) {
    setSavingId(jobId);
    try {
      const result = await jobTrackService.saveJob(jobId);
      setItems((prev) => prev.map((j) => (j.id === jobId ? result.job : j)));
      setSelectedJob((prev) => (prev && prev.id === jobId ? result.job : prev));
    } catch (err) {
      const message =
        err instanceof ServiceError ? err.message : 'Gagal menyimpan lowongan.';
      setErrorMessage(message);
    } finally {
      setSavingId(null);
    }
  }

  async function handleSkipJob(jobId: number) {
    setSavingId(jobId);
    try {
      await jobTrackService.skipJob(jobId);
      setItems((prev) => prev.filter((j) => j.id !== jobId));
      setSelectedJob((prev) => (prev && prev.id === jobId ? null : prev));
    } catch (err) {
      const message =
        err instanceof ServiceError ? err.message : 'Gagal melewati lowongan.';
      setErrorMessage(message);
    } finally {
      setSavingId(null);
    }
  }

  async function handleReviewSuggestions(job: JobDetail) {
    if (job.cardState !== 'SAVED') {
      await jobTrackService.saveJob(job.id);
    }
    navigate(`/lowongan/${job.id}/saran`);
  }

  const activeChips: Array<{
    key: 'q' | 'location' | 'datePosted' | 'workType';
    label: string;
  }> = [];
  if (appliedFilters.q.trim()) {
    activeChips.push({ key: 'q', label: `Kata kunci: ${appliedFilters.q.trim()}` });
  }
  if (appliedFilters.location.trim()) {
    activeChips.push({ key: 'location', label: `Lokasi: ${appliedFilters.location.trim()}` });
  }
  if (appliedFilters.datePosted !== 'ALL') {
    activeChips.push({
      key: 'datePosted',
      label: `Tanggal: ${DATE_LABELS[appliedFilters.datePosted]}`,
    });
  }
  if (appliedFilters.workType !== 'ALL') {
    activeChips.push({
      key: 'workType',
      label: `Tipe: ${WORK_TYPE_LABELS[appliedFilters.workType]}`,
    });
  }

  const quotaUsedPercent =
    quota && quota.limit > 0
      ? Math.min(100, Math.round((quota.used / quota.limit) * 100))
      : 0;

  return (
    <AppShell>
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Cari Lowongan</h1>
          <p className="text-sm text-slate-500 mt-1">
            Temukan lowongan sesuai profil dan simpan ke pipeline lamaran.
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg px-4 py-3 min-w-[260px]">
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs font-medium text-slate-500">Kuota pencarian bulanan</span>
            {quota ? (
              <span className="text-xs font-semibold text-slate-700">
                {quota.remaining} dari {quota.limit} tersisa bulan ini
              </span>
            ) : null}
          </div>
          <div className="mt-2 h-1.5 rounded-full bg-slate-100 overflow-hidden">
            <div
              data-testid="quota-progress-fill"
              className={`h-full rounded-full transition-all ${
                quotaExhausted ? 'bg-rose-600' : 'bg-brand'
              }`}
              style={{ width: `${quotaExhausted ? 100 : quotaUsedPercent}%` }}
            />
          </div>
        </div>
      </div>

      {quotaExhausted && quota ? (
        <div className="mt-6">
          <Banner
            variant="warning"
            iconClass="fa-regular fa-clock text-amber-600"
            title="Kuota pencarian bulan ini habis"
            description={`Hasil pencarian terakhir tetap tersedia untuk ditinjau dan disimpan. Kuota akan direset pada ${formatFullDate(quota.resetDate)}.`}
          />
        </div>
      ) : null}

      {errorMessage ? (
        <div className="mt-6">
          <Banner
            variant="error"
            title="Gagal memuat pencarian"
            description={errorMessage}
            actions={
              <Button
                variant="secondary"
                size="sm"
                onClick={() => void runSearch(appliedFilters, false)}
              >
                Coba Lagi
              </Button>
            }
          />
        </div>
      ) : null}

      <form
        onSubmit={handleSubmit}
        className="mt-6 bg-white border border-slate-200 rounded-lg p-5"
      >
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
          <div className="md:col-span-3">
            <label
              htmlFor="search-keyword"
              className="block text-sm font-medium text-slate-700 mb-1.5"
            >
              Kata kunci
            </label>
            <div className="relative">
              <i
                className="fa-solid fa-magnifying-glass absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-sm"
                aria-hidden="true"
              />
              <input
                id="search-keyword"
                type="text"
                value={filters.q}
                onChange={(e) => setFilters((prev) => ({ ...prev, q: e.target.value }))}
                placeholder="Contoh: Frontend React"
                className="w-full h-10 pl-9 pr-3 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-brand-line focus:border-brand"
              />
            </div>
          </div>

          <div className="md:col-span-2">
            <label
              htmlFor="search-location"
              className="block text-sm font-medium text-slate-700 mb-1.5"
            >
              Lokasi
            </label>
            <input
              id="search-location"
              type="text"
              value={filters.location}
              onChange={(e) => setFilters((prev) => ({ ...prev, location: e.target.value }))}
              placeholder="Contoh: Jakarta Selatan"
              className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-brand-line focus:border-brand"
            />
          </div>

          <div className="md:col-span-2">
            <label
              htmlFor="search-date"
              className="block text-sm font-medium text-slate-700 mb-1.5"
            >
              Tanggal posting
            </label>
            <select
              id="search-date"
              value={filters.datePosted}
              onChange={(e) => {
                const nextDate = e.target.value as DatePostedFilter;
                setFilters((prev) => ({ ...prev, datePosted: nextDate }));
                void runSearch({ ...appliedFilters, datePosted: nextDate }, false);
              }}
              className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-brand-line focus:border-brand"
            >
              <option value="ALL">Semua tanggal</option>
              <option value="TODAY">24 jam terakhir</option>
              <option value="3DAYS">3 hari terakhir</option>
              <option value="WEEK">7 hari terakhir</option>
              <option value="MONTH">30 hari terakhir</option>
            </select>
          </div>

          <div className="md:col-span-2">
            <label
              htmlFor="search-worktype"
              className="block text-sm font-medium text-slate-700 mb-1.5"
            >
              Tipe kerja
            </label>
            <select
              id="search-worktype"
              value={filters.workType}
              onChange={(e) => {
                const nextWorkType = e.target.value as WorkType | 'ALL';
                setFilters((prev) => ({ ...prev, workType: nextWorkType }));
                void runSearch({ ...appliedFilters, workType: nextWorkType }, false);
              }}
              className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-brand-line focus:border-brand"
            >
              <option value="ALL">Semua tipe</option>
              <option value="ONSITE">Onsite</option>
              <option value="HYBRID">Hybrid</option>
              <option value="REMOTE">Remote</option>
            </select>
          </div>

          <div className="md:col-span-2">
            <label
              htmlFor="search-sort"
              className="block text-sm font-medium text-slate-700 mb-1.5"
            >
              Urutkan
            </label>
            <select
              id="search-sort"
              value={filters.sort}
              onChange={(e) => {
                const nextSort = e.target.value as FilterState['sort'];
                const next = { ...filters, sort: nextSort };
                setFilters(next);
                void runSearch({ ...appliedFilters, sort: nextSort }, false);
              }}
              className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-brand-line focus:border-brand"
            >
              <option value="relevance">Relevansi</option>
              <option value="date">Tanggal terbaru</option>
              <option value="salary">Gaji tertinggi</option>
            </select>
          </div>

          <div className="md:col-span-1">
            <Button
              type="submit"
              variant="primary"
              disabled={quotaExhausted || searching}
              iconClass={
                quotaExhausted ? 'fa-solid fa-lock' : 'fa-solid fa-magnifying-glass'
              }
              className="w-full"
            >
              Cari
            </Button>
          </div>
        </div>

        {activeChips.length > 0 ? (
          <div className="mt-4 flex flex-wrap items-center gap-2">
            {activeChips.map((chip) => (
              <span
                key={chip.key}
                className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-md bg-brand-soft text-brand text-xs font-medium"
              >
                <span>{chip.label}</span>
                <button
                  type="button"
                  onClick={() => handleRemoveFilter(chip.key)}
                  aria-label={`Hapus filter ${chip.label}`}
                  className="hover:text-brand-hover focus:outline-none"
                >
                  <i className="fa-solid fa-xmark text-xs" aria-hidden="true" />
                </button>
              </span>
            ))}
          </div>
        ) : null}
      </form>

      <section className="mt-6 space-y-3" aria-label="Daftar lowongan">
        {loading || searching ? (
          <div className="space-y-3" aria-label="Memuat daftar lowongan">
            <div className="h-32 bg-slate-200 rounded-lg animate-pulse" />
            <div className="h-32 bg-slate-200 rounded-lg animate-pulse" />
          </div>
        ) : items.length === 0 ? (
          <EmptyState
            iconClass="fa-solid fa-magnifying-glass"
            title="Tidak ada lowongan yang sesuai"
            description="Ubah kata kunci atau reset filter untuk melihat lowongan lain yang tersedia."
            actions={
              <Button variant="secondary" onClick={handleResetFilters}>
                Reset Filter
              </Button>
            }
          />
        ) : (
          items.map((job) => (
            <JobCard
              key={job.id}
              job={job}
              onSelect={setSelectedJob}
              onSave={(id) => void handleSaveJob(id)}
              onSkip={(id) => void handleSkipJob(id)}
              savingId={savingId}
            />
          ))
        )}
      </section>

      <JobDetailPanel
        job={selectedJob}
        onClose={() => setSelectedJob(null)}
        onSave={handleSaveJob}
        onSkip={handleSkipJob}
        onReviewSuggestions={handleReviewSuggestions}
      />
    </AppShell>
  );
}
