// Layar Tracker: mengelola tampilan Papan Kanban 6 kolom dan Tabel, filter pencarian/status, serta pembaruan lewat TrackerDetailPanel.

import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AppShell } from '../components/layout/AppShell';
import { TrackerDetailPanel } from '../components/tracker/TrackerDetailPanel';
import { TrackerKanbanBoard } from '../components/tracker/TrackerKanbanBoard';
import { TrackerTable } from '../components/tracker/TrackerTable';
import { Banner } from '../components/ui/Banner';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import {
  STATUS_META,
  STATUS_ORDER,
  type ApplicationStatus,
} from '../constants/status';
import { jobTrackService } from '../services';
import { ServiceError, type ApplicationItem } from '../types/jobtrack';

type ViewMode = 'board' | 'table';

export function TrackerPage() {
  const navigate = useNavigate();

  const [viewMode, setViewMode] = useState<ViewMode>('board');
  const [applications, setApplications] = useState<ApplicationItem[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<ApplicationStatus | 'ALL'>('ALL');
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [selectedItem, setSelectedItem] = useState<ApplicationItem | null>(null);
  const [saving, setSaving] = useState(false);

  const loadApplications = useCallback(async () => {
    setLoading(true);
    setErrorMessage(null);
    try {
      const data = await jobTrackService.listApplications();
      setApplications(data);
    } catch (err) {
      setErrorMessage(
        err instanceof ServiceError
          ? err.message
          : 'Gagal memuat daftar lamaran. Silakan coba lagi.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadApplications();
  }, [loadApplications]);

  async function handleSaveApplication(
    applicationId: number,
    input: { status: ApplicationStatus; appliedAt: string | null; notes: string }
  ) {
    setSaving(true);
    setErrorMessage(null);
    try {
      const updated = await jobTrackService.updateApplication(applicationId, input);
      // Perbarui state lokal langsung agar Papan dan Tabel sinkron tanpa reload halaman.
      setApplications((prev) =>
        prev.map((item) => (item.id === applicationId ? updated : item))
      );
      setSelectedItem(null);
    } catch (err) {
      setErrorMessage(
        err instanceof ServiceError
          ? err.message
          : 'Gagal menyimpan perubahan status lamaran.'
      );
    } finally {
      setSaving(false);
    }
  }

  function handleResetFilters() {
    setSearchQuery('');
    setStatusFilter('ALL');
  }

  const normalizedSearch = searchQuery.trim().toLowerCase();
  const filteredItems = applications.filter((item) => {
    if (statusFilter !== 'ALL' && item.status !== statusFilter) {
      return false;
    }
    if (!normalizedSearch) return true;
    return (
      item.job.title.toLowerCase().includes(normalizedSearch) ||
      item.job.company.toLowerCase().includes(normalizedSearch) ||
      item.notes.toLowerCase().includes(normalizedSearch)
    );
  });

  const hasActiveFilter = Boolean(normalizedSearch) || statusFilter !== 'ALL';

  return (
    <AppShell>
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Tracker</h1>
          <p className="text-sm text-slate-500 mt-1">
            {applications.length} lamaran dilacak
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Tampilan Tracker"
          className="inline-flex p-1 rounded-lg bg-slate-200/70 self-start sm:self-center"
        >
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'board'}
            onClick={() => setViewMode('board')}
            className={`h-8 px-4 rounded-md text-xs transition-colors inline-flex items-center gap-1.5 focus:outline-none focus:ring-2 focus:ring-brand-line ${
              viewMode === 'board'
                ? 'bg-white text-slate-900 shadow-sm font-medium'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <i className="fa-solid fa-columns" aria-hidden="true" />
            Papan
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'table'}
            onClick={() => setViewMode('table')}
            className={`h-8 px-4 rounded-md text-xs transition-colors inline-flex items-center gap-1.5 focus:outline-none focus:ring-2 focus:ring-brand-line ${
              viewMode === 'table'
                ? 'bg-white text-slate-900 shadow-sm font-medium'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <i className="fa-solid fa-table-list" aria-hidden="true" />
            Tabel
          </button>
        </div>
      </div>

      {errorMessage ? (
        <div className="mt-6">
          <Banner
            variant="error"
            title="Terjadi kendala"
            description={errorMessage}
            actions={
              <Button
                variant="secondary"
                size="sm"
                onClick={() => void loadApplications()}
              >
                Coba Lagi
              </Button>
            }
          />
        </div>
      ) : null}

      {applications.length > 0 ? (
        <div className="mt-6 bg-white border border-slate-200 rounded-lg p-4 flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <i
              className="fa-solid fa-magnifying-glass absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-sm"
              aria-hidden="true"
            />
            <input
              type="text"
              aria-label="Cari lamaran"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari posisi, perusahaan, atau catatan..."
              className="w-full h-10 pl-9 pr-3 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-brand-line focus:border-brand"
            />
          </div>
          <select
            aria-label="Filter status"
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as ApplicationStatus | 'ALL')
            }
            className="h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 sm:w-52 focus:outline-none focus:ring-2 focus:ring-brand-line focus:border-brand"
          >
            <option value="ALL">Semua status</option>
            {STATUS_ORDER.map((status) => (
              <option key={status} value={status}>
                {STATUS_META[status].label}
              </option>
            ))}
          </select>
        </div>
      ) : null}

      <div className="mt-6">
        {loading ? (
          <div className="space-y-3" aria-label="Memuat Tracker">
            <div className="h-64 bg-slate-200 rounded-lg animate-pulse" />
          </div>
        ) : applications.length === 0 ? (
          <EmptyState
            iconClass="fa-solid fa-columns"
            title="Belum ada lamaran dilacak"
            description="Simpan lowongan dari menu Cari Lowongan atau Tambah dari Screenshot untuk mulai melacak progres."
            actions={
              <Button variant="primary" onClick={() => navigate('/cari')}>
                Cari Lowongan
              </Button>
            }
          />
        ) : filteredItems.length === 0 && hasActiveFilter ? (
          <div className="bg-white border border-slate-200 rounded-lg p-6 text-center">
            <p className="text-sm text-slate-600">
              Tidak ada lamaran yang cocok dengan pencarian atau filter status ini.
            </p>
            <div className="mt-4">
              <Button variant="secondary" size="sm" onClick={handleResetFilters}>
                Reset Filter
              </Button>
            </div>
          </div>
        ) : viewMode === 'board' ? (
          <TrackerKanbanBoard items={filteredItems} onSelect={setSelectedItem} />
        ) : (
          <TrackerTable items={filteredItems} onSelect={setSelectedItem} />
        )}
      </div>

      <TrackerDetailPanel
        item={selectedItem}
        saving={saving}
        onClose={() => setSelectedItem(null)}
        onSave={handleSaveApplication}
      />
    </AppShell>
  );
}
