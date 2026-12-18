// Layar utama Dashboard yang menampilkan ringkasan pipeline, rekomendasi teratas, deadline terdekat, serta kondisi Dashboard Kosong.

import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { JobCard } from '../components/jobs/JobCard';
import { JobDetailPanel } from '../components/jobs/JobDetailPanel';
import { AppShell } from '../components/layout/AppShell';
import { Banner } from '../components/ui/Banner';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { STATUS_META, STATUS_ORDER } from '../constants/status';
import { useProfileSummary } from '../context/ProfileContext';
import { jobTrackService } from '../services';
import { ServiceError, type DashboardSummary, type JobDetail } from '../types/jobtrack';
import { formatDayAndFullDate, formatShortDate } from '../utils/formatDate';

const EMPTY_COUNTS = Object.fromEntries(
  STATUS_ORDER.map((status) => [status, 0])
) as DashboardSummary['countsByStatus'];

export function DashboardPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const isDemoEmpty = searchParams.get('demo') === 'empty';
  const { fullName } = useProfileSummary();

  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [savingId, setSavingId] = useState<number | null>(null);
  const [selectedJob, setSelectedJob] = useState<JobDetail | null>(null);

  const firstName = fullName.trim().split(/\s+/)[0] || 'Dimas';

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setErrorMessage(null);
    try {
      const data = await jobTrackService.getDashboard();
      if (isDemoEmpty) {
        setSummary({
          todayDate: data.todayDate,
          totalApplications: 0,
          countsByStatus: { ...EMPTY_COUNTS },
          topRecommendations: [],
          upcomingDeadlines: [],
        });
      } else {
        setSummary(data);
      }
    } catch (err) {
      const message =
        err instanceof ServiceError
          ? err.message
          : 'Gagal memuat ringkasan dashboard. Silakan coba lagi.';
      setErrorMessage(message);
    } finally {
      setLoading(false);
    }
  }, [isDemoEmpty]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  async function handleSaveJob(jobId: number) {
    setSavingId(jobId);
    try {
      const result = await jobTrackService.saveJob(jobId);
      setSelectedJob((prev) => (prev && prev.id === jobId ? result.job : prev));
      await loadDashboard();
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
      setSelectedJob((prev) => (prev && prev.id === jobId ? null : prev));
      await loadDashboard();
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

  const counts = summary?.countsByStatus ?? EMPTY_COUNTS;
  const totalApplications = summary?.totalApplications ?? 0;
  const isEmptyState =
    !loading &&
    !errorMessage &&
    summary !== null &&
    (isDemoEmpty ||
      (summary.totalApplications === 0 && summary.topRecommendations.length === 0));

  return (
    <AppShell>
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">
            Selamat pagi, {firstName}
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            {summary ? formatDayAndFullDate(summary.todayDate) : 'Memuat ringkasan...'}
          </p>
        </div>
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
          <Button
            variant="secondary"
            iconClass="fa-solid fa-magnifying-glass"
            onClick={() => navigate('/cari')}
          >
            Cari Lowongan
          </Button>
          <Button
            variant="primary"
            iconClass="fa-solid fa-plus"
            onClick={() => navigate('/screenshot')}
          >
            Tambah Lowongan
          </Button>
        </div>
      </div>

      {errorMessage ? (
        <div className="mt-6">
          <Banner
            variant="error"
            title="Gagal memuat dashboard"
            description={errorMessage}
            actions={
              <Button variant="secondary" size="sm" onClick={() => void loadDashboard()}>
                Coba Lagi
              </Button>
            }
          />
        </div>
      ) : null}

      <section
        aria-label="Statistik pipeline"
        className="mt-6 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-6 gap-4"
      >
        {STATUS_ORDER.map((status) => {
          const meta = STATUS_META[status];
          const value = counts[status] ?? 0;
          return (
            <div
              key={status}
              data-testid={`stat-card-${meta.label.toLowerCase()}`}
              className="bg-white border border-slate-200 rounded-lg p-4"
            >
              <div className="flex items-center gap-2">
                <span
                  className={`w-2 h-2 rounded-full shrink-0 ${meta.dotClass}`}
                  aria-hidden="true"
                />
                <span className="text-xs font-medium text-slate-500">{meta.label}</span>
              </div>
              <p
                className={`mt-2 text-2xl font-semibold ${
                  value === 0 ? 'text-slate-300' : 'text-slate-900'
                }`}
              >
                {value}
              </p>
            </div>
          );
        })}
      </section>

      {loading ? (
        <div className="mt-6 space-y-4" aria-label="Memuat dashboard">
          <div className="h-16 bg-slate-200 rounded-lg animate-pulse" />
          <div className="h-32 bg-slate-200 rounded-lg animate-pulse" />
        </div>
      ) : null}

      {!loading && totalApplications > 0 ? (
        <section className="mt-4 bg-white border border-slate-200 rounded-lg p-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-slate-900">Ringkasan Pipeline</h2>
            <span className="text-xs font-medium text-slate-500">
              {totalApplications} lamaran
            </span>
          </div>
          <div
            className="mt-3 h-2.5 flex gap-0.5 rounded-full overflow-hidden bg-slate-100"
            role="img"
            aria-label={`Distribusi ${totalApplications} lamaran`}
          >
            {STATUS_ORDER.map((status) => {
              const count = counts[status] ?? 0;
              if (count === 0) return null;
              const widthPercent = (count / totalApplications) * 100;
              return (
                <div
                  key={status}
                  className={STATUS_META[status].dotClass}
                  style={{ width: `${widthPercent}%` }}
                  title={`${STATUS_META[status].label}: ${count}`}
                />
              );
            })}
          </div>
        </section>
      ) : null}

      {isEmptyState ? (
        <div className="mt-6">
          <EmptyState
            iconClass="fa-solid fa-briefcase"
            title="Belum ada lowongan"
            description="Mulai cari lowongan atau unggah screenshot poster loker untuk mulai melacak lamaran."
            actions={
              <>
                <Button variant="primary" onClick={() => navigate('/cari')}>
                  Cari Lowongan
                </Button>
                <Button variant="secondary" onClick={() => navigate('/screenshot')}>
                  Tambah dari Screenshot
                </Button>
              </>
            }
          />
        </div>
      ) : null}

      {!loading && !errorMessage && !isEmptyState && summary ? (
        <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
          <section className="lg:col-span-8 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-900">Rekomendasi teratas</h2>
              <Link
                to="/cari"
                className="text-sm font-medium text-brand hover:text-brand-hover"
              >
                Lihat semua
              </Link>
            </div>
            {summary.topRecommendations.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-lg p-5 text-sm text-slate-500">
                Belum ada rekomendasi lowongan baru.
              </div>
            ) : (
              <div className="space-y-3">
                {summary.topRecommendations.map((job) => (
                  <JobCard
                    key={job.id}
                    job={job}
                    onSelect={setSelectedJob}
                    onSave={(id) => void handleSaveJob(id)}
                    onSkip={(id) => void handleSkipJob(id)}
                    savingId={savingId}
                    referenceDate={summary.todayDate}
                  />
                ))}
              </div>
            )}
          </section>

          <aside className="lg:col-span-4">
            <div className="bg-white border border-slate-200 rounded-lg p-5">
              <h2 className="text-base font-semibold text-slate-900">Deadline terdekat</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Lowongan aktif dengan batas waktu terdekat
              </p>

              {summary.upcomingDeadlines.length === 0 ? (
                <p className="mt-4 text-sm text-slate-500">Tidak ada deadline terdekat.</p>
              ) : (
                <ul className="mt-4 divide-y divide-slate-100">
                  {summary.upcomingDeadlines.map((item) => {
                    const isUrgent = item.daysRemaining < 7;
                    return (
                      <li key={item.jobId} className="py-3 first:pt-0 last:pb-0">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-slate-900 truncate">
                              {item.title}
                            </p>
                            <p className="text-xs text-slate-500 truncate">{item.company}</p>
                          </div>
                          <span
                            className={`inline-flex items-center h-6 px-2 rounded-md text-xs font-medium shrink-0 ${
                              isUrgent
                                ? 'bg-amber-50 text-amber-800'
                                : 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            {formatShortDate(item.deadline)}
                          </span>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </aside>
        </div>
      ) : null}

      <JobDetailPanel
        job={selectedJob}
        onClose={() => setSelectedJob(null)}
        onSave={handleSaveJob}
        onSkip={handleSkipJob}
        onReviewSuggestions={handleReviewSuggestions}
        referenceDate={summary?.todayDate}
      />
    </AppShell>
  );
}
