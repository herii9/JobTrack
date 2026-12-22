// Layar Pengaturan versi sederhana: preferensi pencarian & slider skor, koneksi Gmail (scope gmail.compose), status sumber lowongan & AI (read-only), serta bahasa dokumen ID/EN.

import { useEffect, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AppShell } from '../components/layout/AppShell';
import { Button } from '../components/ui/Button';
import { jobTrackService } from '../services';
import type {
  DocumentLanguage,
  SettingsData,
  WorkType,
} from '../types/jobtrack';

const WORK_TYPE_OPTIONS: Array<{ value: WorkType; label: string }> = [
  { value: 'ONSITE', label: 'Onsite' },
  { value: 'HYBRID', label: 'Hybrid' },
  { value: 'REMOTE', label: 'Remote' },
];

const LANGUAGE_OPTIONS: Array<{ value: DocumentLanguage; label: string; description: string }> = [
  {
    value: 'ID',
    label: 'Bahasa Indonesia (ID)',
    description: 'CV dan cover letter dibuat dalam Bahasa Indonesia formal.',
  },
  {
    value: 'EN',
    label: 'Bahasa Inggris (EN)',
    description: 'CV dan cover letter dibuat dalam Bahasa Inggris profesional.',
  },
];

interface EditableSettings {
  targetRoles: string[];
  preferredLocations: string[];
  workTypes: WorkType[];
  minMatchScore: number;
  documentLanguage: DocumentLanguage;
}

function toEditable(data: SettingsData): EditableSettings {
  return {
    targetRoles: [...data.preferences.targetRoles],
    preferredLocations: [...data.preferences.preferredLocations],
    workTypes: [...data.preferences.workTypes],
    minMatchScore: data.preferences.minMatchScore,
    documentLanguage: data.documentLanguage,
  };
}

export function SettingsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [settings, setSettings] = useState<SettingsData | null>(null);
  const [draft, setDraft] = useState<EditableSettings | null>(null);
  const [roleInput, setRoleInput] = useState('');
  const [locationInput, setLocationInput] = useState('');

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [gmailBusy, setGmailBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [gmailBanner, setGmailBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  // Memuat pengaturan awal dari service dan membaca status callback OAuth Gmail jika ada.
  const loadSettings = async () => {
    setLoading(true);
    setErrorMessage(null);
    try {
      const data = await jobTrackService.getSettings();
      setSettings(data);
      setDraft(toEditable(data));
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Gagal memuat pengaturan. Silakan coba lagi.'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadSettings();
  }, []);

  // Tangani query param ?gmail=connected atau ?gmail=error setelah redirect callback OAuth (dipakai penuh saat pl15).
  useEffect(() => {
    const gmailStatus = searchParams.get('gmail');
    if (!gmailStatus) return;

    if (gmailStatus === 'connected') {
      setGmailBanner({ type: 'success', text: 'Akun Gmail berhasil terhubung.' });
    } else if (gmailStatus === 'error') {
      setGmailBanner({
        type: 'error',
        text: 'Gagal menghubungkan akun Gmail. Silakan coba lagi.',
      });
    }

    const next = new URLSearchParams(searchParams);
    next.delete('gmail');
    setSearchParams(next, { replace: true });
  }, [searchParams, setSearchParams]);

  // Menambah chip target posisi tanpa duplikat (case-insensitive).
  const handleAddRole = () => {
    const trimmed = roleInput.trim();
    if (!trimmed || !draft) return;
    if (draft.targetRoles.some((item) => item.toLowerCase() === trimmed.toLowerCase())) {
      setRoleInput('');
      return;
    }
    setDraft({ ...draft, targetRoles: [...draft.targetRoles, trimmed] });
    setRoleInput('');
  };

  const handleRemoveRole = (value: string) => {
    if (!draft) return;
    setDraft({
      ...draft,
      targetRoles: draft.targetRoles.filter((item) => item !== value),
    });
  };

  // Menambah chip lokasi prioritas tanpa duplikat (case-insensitive).
  const handleAddLocation = () => {
    const trimmed = locationInput.trim();
    if (!trimmed || !draft) return;
    if (draft.preferredLocations.some((item) => item.toLowerCase() === trimmed.toLowerCase())) {
      setLocationInput('');
      return;
    }
    setDraft({ ...draft, preferredLocations: [...draft.preferredLocations, trimmed] });
    setLocationInput('');
  };

  const handleRemoveLocation = (value: string) => {
    if (!draft) return;
    setDraft({
      ...draft,
      preferredLocations: draft.preferredLocations.filter((item) => item !== value),
    });
  };

  const handleToggleWorkType = (value: WorkType) => {
    if (!draft) return;
    const exists = draft.workTypes.includes(value);
    const next = exists
      ? draft.workTypes.filter((item) => item !== value)
      : [...draft.workTypes, value];
    setDraft({ ...draft, workTypes: next });
  };

  // Mengembalikan seluruh perubahan form ke snapshot terakhir yang tersimpan.
  const handleCancel = () => {
    if (!settings) return;
    setDraft(toEditable(settings));
    setRoleInput('');
    setLocationInput('');
    setErrorMessage(null);
    setSuccessMessage(null);
  };

  // Menyimpan preferensi dan bahasa dokumen ke service.
  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!draft) return;

    setSaving(true);
    setErrorMessage(null);
    setSuccessMessage(null);
    try {
      const updated = await jobTrackService.updateSettings({
        preferences: {
          targetRoles: draft.targetRoles,
          preferredLocations: draft.preferredLocations,
          workTypes: draft.workTypes,
          minMatchScore: draft.minMatchScore,
        },
        documentLanguage: draft.documentLanguage,
      });
      setSettings(updated);
      setDraft(toEditable(updated));
      setSuccessMessage('Pengaturan berhasil disimpan.');
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Gagal menyimpan pengaturan. Silakan coba lagi.'
      );
    } finally {
      setSaving(false);
    }
  };

  // Menghubungkan Gmail: pada mode dummy (authUrl mock://) langsung muat ulang status terbaru.
  const handleConnectGmail = async () => {
    setGmailBusy(true);
    setGmailBanner(null);
    try {
      const { authUrl } = await jobTrackService.getGmailAuthUrl();
      if (authUrl.startsWith('mock://')) {
        const refreshed = await jobTrackService.getSettings();
        setSettings(refreshed);
        setGmailBanner({ type: 'success', text: 'Akun Gmail berhasil terhubung.' });
      } else {
        // Memakai assign agar aman untuk redirect OAuth Google pada fase backend (pl15).
        window.location.assign(authUrl);
      }
    } catch (err) {
      setGmailBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Gagal memulai koneksi Gmail.',
      });
    } finally {
      setGmailBusy(false);
    }
  };

  // Memutuskan koneksi Gmail tanpa window.confirm sesuai batasan desain.
  const handleDisconnectGmail = async () => {
    setGmailBusy(true);
    setGmailBanner(null);
    try {
      await jobTrackService.disconnectGmail();
      const refreshed = await jobTrackService.getSettings();
      setSettings(refreshed);
      setGmailBanner({ type: 'success', text: 'Koneksi Gmail berhasil diputuskan.' });
    } catch (err) {
      setGmailBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Gagal memutuskan koneksi Gmail.',
      });
    } finally {
      setGmailBusy(false);
    }
  };

  return (
    <AppShell>
      <div className="max-w-3xl space-y-5">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Pengaturan</h1>
          <p className="mt-1 text-sm text-slate-500">
            Kelola preferensi pencarian lowongan, koneksi Gmail, status layanan, dan bahasa dokumen.
          </p>
        </div>

        {loading ? (
          <div className="space-y-4" aria-label="Memuat pengaturan">
            {[1, 2, 3, 4].map((item) => (
              <div
                key={item}
                className="h-32 animate-pulse rounded-lg border border-slate-200 bg-white p-5"
              />
            ))}
          </div>
        ) : !settings || !draft ? (
          <div
            role="alert"
            className="flex items-start justify-between gap-4 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
          >
            <div className="flex items-start gap-2.5">
              <i className="fa-solid fa-circle-exclamation mt-0.5" aria-hidden="true" />
              <span>{errorMessage ?? 'Data pengaturan tidak tersedia.'}</span>
            </div>
            <Button variant="secondary" size="sm" onClick={() => void loadSettings()}>
              Coba Lagi
            </Button>
          </div>
        ) : (
          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-5">
            {errorMessage ? (
              <div
                role="alert"
                className="flex items-center gap-2.5 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
              >
                <i className="fa-solid fa-circle-exclamation" aria-hidden="true" />
                <span>{errorMessage}</span>
              </div>
            ) : null}

            {successMessage ? (
              <div
                role="status"
                className="flex items-center gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
              >
                <i className="fa-solid fa-circle-check" aria-hidden="true" />
                <span>{successMessage}</span>
              </div>
            ) : null}

            {/* Kartu 1: Preferensi Pencarian */}
            <section className="rounded-lg border border-slate-200 bg-white p-5">
              <h2 className="text-base font-semibold text-slate-900">Preferensi</h2>
              <p className="mt-1 text-sm text-slate-500">
                Digunakan untuk menyaring dan memberi skor kecocokan lowongan yang sesuai.
              </p>

              <div className="mt-5 space-y-5">
                {/* Target posisi */}
                <div>
                  <label htmlFor="target-role-input" className="block text-sm font-medium text-slate-700">
                    Target Posisi
                  </label>
                  <div className="mt-2 flex gap-2">
                    <input
                      id="target-role-input"
                      type="text"
                      value={roleInput}
                      onChange={(e) => setRoleInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddRole();
                        }
                      }}
                      placeholder="Contoh: React Developer"
                      className="h-10 flex-1 rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand-line"
                    />
                    <Button variant="secondary" onClick={handleAddRole}>
                      Tambah
                    </Button>
                  </div>
                  {draft.targetRoles.length > 0 ? (
                    <div className="mt-2.5 flex flex-wrap gap-2">
                      {draft.targetRoles.map((role) => (
                        <span
                          key={role}
                          className="inline-flex items-center gap-1.5 rounded-md bg-brand-soft px-2.5 py-1 text-xs font-medium text-brand"
                        >
                          {role}
                          <button
                            type="button"
                            onClick={() => handleRemoveRole(role)}
                            aria-label={`Hapus posisi ${role}`}
                            className="rounded text-brand/70 hover:text-brand focus:outline-none"
                          >
                            <i className="fa-solid fa-xmark" aria-hidden="true" />
                          </button>
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="mt-2 text-xs text-slate-500">Belum ada target posisi ditambahkan.</p>
                  )}
                </div>

                {/* Lokasi prioritas */}
                <div>
                  <label htmlFor="location-input" className="block text-sm font-medium text-slate-700">
                    Lokasi Prioritas
                  </label>
                  <div className="mt-2 flex gap-2">
                    <input
                      id="location-input"
                      type="text"
                      value={locationInput}
                      onChange={(e) => setLocationInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddLocation();
                        }
                      }}
                      placeholder="Contoh: Yogyakarta"
                      className="h-10 flex-1 rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand-line"
                    />
                    <Button variant="secondary" onClick={handleAddLocation}>
                      Tambah
                    </Button>
                  </div>
                  {draft.preferredLocations.length > 0 ? (
                    <div className="mt-2.5 flex flex-wrap gap-2">
                      {draft.preferredLocations.map((location) => (
                        <span
                          key={location}
                          className="inline-flex items-center gap-1.5 rounded-md bg-brand-soft px-2.5 py-1 text-xs font-medium text-brand"
                        >
                          {location}
                          <button
                            type="button"
                            onClick={() => handleRemoveLocation(location)}
                            aria-label={`Hapus lokasi ${location}`}
                            className="rounded text-brand/70 hover:text-brand focus:outline-none"
                          >
                            <i className="fa-solid fa-xmark" aria-hidden="true" />
                          </button>
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="mt-2 text-xs text-slate-500">Belum ada lokasi prioritas ditambahkan.</p>
                  )}
                </div>

                {/* Tipe kerja */}
                <div>
                  <span className="block text-sm font-medium text-slate-700">Tipe Kerja</span>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {WORK_TYPE_OPTIONS.map((option) => {
                      const active = draft.workTypes.includes(option.value);
                      return (
                        <label
                          key={option.value}
                          className={`inline-flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-sm transition-colors ${
                            active
                              ? 'border-brand bg-brand-soft font-medium text-brand'
                              : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={active}
                            onChange={() => handleToggleWorkType(option.value)}
                            className="h-4 w-4 accent-[#1E3A8A]"
                          />
                          <span>{option.label}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>

                {/* Slider skor kecocokan minimum */}
                <div>
                  <div className="flex items-center justify-between">
                    <label htmlFor="min-match-score" className="text-sm font-medium text-slate-700">
                      Skor Kecocokan Minimum
                    </label>
                    <span className="text-sm font-semibold tabular-nums text-brand">
                      {draft.minMatchScore}%
                    </span>
                  </div>
                  <input
                    id="min-match-score"
                    type="range"
                    min={0}
                    max={100}
                    step={1}
                    value={draft.minMatchScore}
                    onChange={(e) =>
                      setDraft({ ...draft, minMatchScore: Number(e.target.value) })
                    }
                    className="mt-2 w-full accent-[#1E3A8A]"
                  />
                  <div className="mt-1 flex justify-between text-xs text-slate-400">
                    <span>0%</span>
                    <span>50%</span>
                    <span>100%</span>
                  </div>
                </div>
              </div>
            </section>

            {/* Kartu 2: Koneksi Gmail */}
            <section className="rounded-lg border border-slate-200 bg-white p-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">Koneksi Gmail</h2>
                  <p className="mt-1 text-sm text-slate-500">
                    Hanya meminta izin membuat draft (scope <code className="rounded bg-slate-100 px-1 py-0.5 text-xs text-slate-700">gmail.compose</code>). JobTrack tidak pernah mengirim email secara otomatis.
                  </p>
                </div>

                {settings.gmail.connected ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-800">
                    <i className="fa-solid fa-circle-check" aria-hidden="true" />
                    Terhubung
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">
                    <i className="fa-regular fa-circle" aria-hidden="true" />
                    Belum terhubung
                  </span>
                )}
              </div>

              {gmailBanner ? (
                <div
                  role={gmailBanner.type === 'error' ? 'alert' : 'status'}
                  className={`mt-4 flex items-center gap-2 rounded-md border px-3 py-2 text-xs ${
                    gmailBanner.type === 'error'
                      ? 'border-rose-200 bg-rose-50 text-rose-800'
                      : 'border-emerald-200 bg-emerald-50 text-emerald-800'
                  }`}
                >
                  <i
                    className={
                      gmailBanner.type === 'error'
                        ? 'fa-solid fa-circle-exclamation'
                        : 'fa-solid fa-circle-check'
                    }
                    aria-hidden="true"
                  />
                  <span>{gmailBanner.text}</span>
                </div>
              ) : null}

              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
                <div className="text-sm text-slate-700">
                  {settings.gmail.connected ? (
                    <span>
                      Akun aktif:{' '}
                      <span className="font-medium text-slate-900">
                        {settings.gmail.email ?? 'Terhubung'}
                      </span>
                    </span>
                  ) : (
                    <span className="text-slate-500">
                      Hubungkan akun Gmail untuk menyimpan draft lamaran beserta lampiran PDF.
                    </span>
                  )}
                </div>

                {settings.gmail.connected ? (
                  <Button
                    variant="destructive"
                    size="sm"
                    disabled={gmailBusy}
                    onClick={() => void handleDisconnectGmail()}
                  >
                    Putuskan
                  </Button>
                ) : (
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={gmailBusy}
                    onClick={() => void handleConnectGmail()}
                    iconClass="fa-solid fa-envelope"
                  >
                    Hubungkan Gmail
                  </Button>
                )}
              </div>
            </section>

            {/* Kartu 3: Status Sumber Lowongan & AI (Read-only, tanpa input kunci rahasia) */}
            <section className="rounded-lg border border-slate-200 bg-white p-5">
              <h2 className="text-base font-semibold text-slate-900">
                Status Sumber Lowongan & AI
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Konfigurasi kredensial layanan dikelola melalui lingkungan server lokal.
              </p>

              <div className="mt-4 divide-y divide-slate-100">
                <div className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0">
                  <div>
                    <p className="text-sm font-medium text-slate-900">
                      Sumber Lowongan — {settings.integrations.jobSearchProviderName}
                    </p>
                    <p className="mt-0.5 text-xs tabular-nums text-slate-500">
                      {settings.quota.remaining} dari {settings.quota.limit} tersisa bulan ini
                    </p>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${
                      settings.integrations.jobSearchConfigured
                        ? 'bg-emerald-50 text-emerald-800'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    <i
                      className={
                        settings.integrations.jobSearchConfigured
                          ? 'fa-solid fa-circle-check'
                          : 'fa-solid fa-circle-minus'
                      }
                      aria-hidden="true"
                    />
                    {settings.integrations.jobSearchConfigured ? 'Terkonfigurasi' : 'Belum dikonfigurasi'}
                  </span>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 py-3 last:pb-0">
                  <div>
                    <p className="text-sm font-medium text-slate-900">
                      Layanan AI — {settings.integrations.aiModelName}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Digunakan untuk ekstraksi screenshot, saran penyesuaian, dan draf dokumen.
                    </p>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${
                      settings.integrations.aiConfigured
                        ? 'bg-emerald-50 text-emerald-800'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    <i
                      className={
                        settings.integrations.aiConfigured
                          ? 'fa-solid fa-circle-check'
                          : 'fa-solid fa-circle-minus'
                      }
                      aria-hidden="true"
                    />
                    {settings.integrations.aiConfigured ? 'Terkonfigurasi' : 'Belum dikonfigurasi'}
                  </span>
                </div>
              </div>
            </section>

            {/* Kartu 4: Bahasa Dokumen (tanpa pilihan gaya bahasa) */}
            <section className="rounded-lg border border-slate-200 bg-white p-5">
              <h2 className="text-base font-semibold text-slate-900">Bahasa Dokumen</h2>
              <p className="mt-1 text-sm text-slate-500">
                Pilih bahasa bawaan untuk penyusunan CV dan cover letter.
              </p>

              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {LANGUAGE_OPTIONS.map((option) => {
                  const selected = draft.documentLanguage === option.value;
                  return (
                    <label
                      key={option.value}
                      className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3.5 transition-colors ${
                        selected
                          ? 'border-brand bg-brand-soft/60'
                          : 'border-slate-200 bg-white hover:bg-slate-50'
                      }`}
                    >
                      <input
                        type="radio"
                        name="documentLanguage"
                        value={option.value}
                        checked={selected}
                        onChange={() =>
                          setDraft({ ...draft, documentLanguage: option.value })
                        }
                        className="mt-0.5 h-4 w-4 accent-[#1E3A8A]"
                      />
                      <div>
                        <p className="text-sm font-medium text-slate-900">{option.label}</p>
                        <p className="mt-0.5 text-xs text-slate-500">{option.description}</p>
                      </div>
                    </label>
                  );
                })}
              </div>
            </section>

            {/* Footer Aksi */}
            <div className="flex items-center justify-end gap-3 pt-1">
              <Button variant="ghost" onClick={handleCancel} disabled={saving}>
                Batal
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? 'Menyimpan...' : 'Simpan Perubahan'}
              </Button>
            </div>
          </form>
        )}
      </div>
    </AppShell>
  );
}
