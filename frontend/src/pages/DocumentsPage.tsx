// Layar Dokumen: editor Markdown + pratinjau ATS satu kolom untuk varian Email (Draft Gmail tanpa kirim), Portal, dan kondisi Gmail Belum Terhubung.

import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { DocumentPreviewPaper } from '../components/documents/DocumentPreviewPaper';
import { MarkdownEditor } from '../components/documents/MarkdownEditor';
import { AppShell } from '../components/layout/AppShell';
import { Banner } from '../components/ui/Banner';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { Stepper } from '../components/ui/Stepper';
import { jobTrackService } from '../services';
import {
  ServiceError,
  type GmailDraftResult,
  type JobDetail,
  type JobDocumentData,
  type PdfDocType,
  type SettingsData,
} from '../types/jobtrack';

type ActiveDocTab = 'cv' | 'cover_letter' | 'email';

export function DocumentsPage() {
  const { jobId: rawJobId } = useParams();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const demoMode = searchParams.get('demo');

  const parsedJobId = Number(rawJobId);
  const isValidJobId = Number.isInteger(parsedJobId) && parsedJobId > 0;

  const [job, setJob] = useState<JobDetail | null>(null);
  const [doc, setDoc] = useState<JobDocumentData | null>(null);
  const [settings, setSettings] = useState<SettingsData | null>(null);
  const [activeTab, setActiveTab] = useState<ActiveDocTab>('cv');

  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [cvMarkdown, setCvMarkdown] = useState('');
  const [coverLetterMarkdown, setCoverLetterMarkdown] = useState('');
  const [emailTo, setEmailTo] = useState('');
  const [emailSubject, setEmailSubject] = useState('');
  const [emailBody, setEmailBody] = useState('');
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);

  // Checkbox lampiran default tercentang dan dapat dicentang/dilepas sebelum draft dibuat.
  const [attachCv, setAttachCv] = useState(true);
  const [attachCoverLetter, setAttachCoverLetter] = useState(true);

  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [creatingDraft, setCreatingDraft] = useState(false);
  const [draftResult, setDraftResult] = useState<GmailDraftResult | null>(null);
  const [draftError, setDraftError] = useState<{ code: string; message: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const [markingSubmitted, setMarkingSubmitted] = useState(false);
  const [actionMessage, setActionMessage] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    if (!isValidJobId) {
      setNotFound(true);
      setLoading(false);
      return;
    }

    setLoading(true);
    setNotFound(false);
    setErrorMessage(null);

    try {
      const [jobData, docData, settingsData] = await Promise.all([
        jobTrackService.getJobById(parsedJobId),
        jobTrackService.getDocument(parsedJobId),
        jobTrackService.getSettings(),
      ]);

      setJob(jobData);
      setDoc(docData);
      setSettings(settingsData);
      setCvMarkdown(docData.cvMarkdown);
      setCoverLetterMarkdown(docData.coverLetterMarkdown);
      setEmailTo(docData.emailTo);
      setEmailSubject(docData.emailSubject);
      setEmailBody(docData.emailBody);
      setDirty(false);
    } catch (err) {
      if (err instanceof ServiceError && err.code === 'NOT_FOUND') {
        setNotFound(true);
      } else {
        setErrorMessage(
          err instanceof ServiceError
            ? err.message
            : 'Gagal memuat dokumen lamaran. Silakan coba lagi.'
        );
      }
    } finally {
      setLoading(false);
    }
  }, [isValidJobId, parsedJobId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function handleSaveDocument() {
    if (!doc || saving) return;
    setSaving(true);
    setErrorMessage(null);
    try {
      const updated = await jobTrackService.saveDocument(doc.jobId, {
        cvMarkdown,
        coverLetterMarkdown,
        emailTo,
        emailSubject,
        emailBody,
      });
      setDoc(updated);
      setDirty(false);
      setActionMessage('Perubahan dokumen berhasil disimpan.');
      window.setTimeout(() => setActionMessage(null), 2500);
    } catch (err) {
      setErrorMessage(
        err instanceof ServiceError ? err.message : 'Gagal menyimpan perubahan dokumen.'
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDownloadPdf() {
    if (!doc || downloadingPdf) return;
    const targetType: PdfDocType = activeTab === 'cover_letter' ? 'cover_letter' : 'cv';
    setDownloadingPdf(true);
    setErrorMessage(null);
    try {
      const blob = await jobTrackService.downloadDocumentPdf(doc.jobId, targetType);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${targetType === 'cv' ? 'CV' : 'Cover-Letter'}-Job-${doc.jobId}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setErrorMessage(
        err instanceof ServiceError ? err.message : 'Gagal mengunduh file PDF.'
      );
    } finally {
      setDownloadingPdf(false);
    }
  }

  async function handleCopyEmail() {
    const text = [`Kepada: ${emailTo}`, `Subjek: ${emailSubject}`, '', emailBody].join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setErrorMessage('Gagal menyalin email ke clipboard.');
    }
  }

  async function handleCreateGmailDraft() {
    if (!doc || creatingDraft) return;
    setCreatingDraft(true);
    setDraftError(null);
    setDraftResult(null);

    try {
      const result = await jobTrackService.createGmailDraft(doc.jobId, {
        attachCv,
        attachCoverLetter,
      });
      setDraftResult(result);
    } catch (err) {
      if (err instanceof ServiceError) {
        setDraftError({ code: err.code, message: err.message });
      } else {
        setDraftError({
          code: 'GMAIL_API_ERROR',
          message: 'Gagal membuat draft di Gmail. Kamu tetap bisa menyalin isi email secara manual.',
        });
      }
    } finally {
      setCreatingDraft(false);
    }
  }

  async function handleMarkSubmitted() {
    if (!doc || markingSubmitted) return;
    setMarkingSubmitted(true);
    setErrorMessage(null);
    try {
      const updatedApp = await jobTrackService.markJobAsSubmitted(doc.jobId);
      setDoc((prev) =>
        prev ? { ...prev, applicationStatus: updatedApp.status } : prev
      );
    } catch (err) {
      setErrorMessage(
        err instanceof ServiceError
          ? err.message
          : 'Gagal memperbarui status lamaran menjadi Terkirim.'
      );
    } finally {
      setMarkingSubmitted(false);
    }
  }

  const activeNavOverride = job?.source === 'SCREENSHOT' ? 'screenshot' : 'cari';
  const isPortal = doc?.applyMethod === 'PORTAL';
  const gmailConnected =
    Boolean(settings?.gmail.connected) && demoMode !== 'gmail-disconnected';
  const isAlreadySubmitted = doc?.applicationStatus === 'TERKIRIM';

  const tabs: ReadonlyArray<{ value: ActiveDocTab; label: string }> = isPortal
    ? [
        { value: 'cv', label: 'CV' },
        { value: 'cover_letter', label: 'Cover Letter' },
      ]
    : [
        { value: 'cv', label: 'CV' },
        { value: 'cover_letter', label: 'Cover Letter' },
        { value: 'email', label: 'Email' },
      ];

  const currentMarkdown =
    activeTab === 'cv'
      ? cvMarkdown
      : activeTab === 'cover_letter'
        ? coverLetterMarkdown
        : emailBody;

  const currentLabel =
    activeTab === 'cv'
      ? 'Editor Markdown CV'
      : activeTab === 'cover_letter'
        ? 'Editor Markdown Cover Letter'
        : 'Editor Isi Email';

  return (
    <AppShell activeNavOverride={activeNavOverride}>
      {loading ? (
        <div className="space-y-4" aria-label="Memuat dokumen lamaran">
          <div className="h-14 bg-slate-200 rounded-lg animate-pulse" />
          <div className="h-[560px] bg-slate-200 rounded-lg animate-pulse" />
        </div>
      ) : notFound ? (
        <EmptyState
          iconClass="fa-solid fa-circle-exclamation"
          title="Dokumen tidak ditemukan"
          description="Lowongan atau dokumen yang ingin dibuka tidak tersedia."
          actions={
            <Button variant="primary" onClick={() => navigate('/cari')}>
              Kembali ke Cari Lowongan
            </Button>
          }
        />
      ) : job && doc ? (
        <div className="space-y-6">
          <Stepper currentStep={3} channel={isPortal ? 'portal' : 'email'} />

          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl font-semibold text-slate-900">Dokumen</h1>
                {!isPortal ? (
                  <span
                    className={`inline-flex items-center gap-1.5 h-6 px-2 rounded-md text-xs font-medium ${
                      gmailConnected
                        ? 'bg-emerald-50 text-emerald-800'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    <i
                      className={
                        gmailConnected
                          ? 'fa-solid fa-circle-check text-[11px]'
                          : 'fa-regular fa-clock text-[11px]'
                      }
                      aria-hidden="true"
                    />
                    {gmailConnected ? 'Gmail terhubung' : 'Gmail belum terhubung'}
                  </span>
                ) : null}
              </div>
              <p className="text-sm text-slate-500 mt-1 truncate">
                {job.title} · {job.company}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {!isPortal ? (
                <>
                  <Button
                    variant="ghost"
                    iconClass="fa-regular fa-copy"
                    onClick={() => void handleCopyEmail()}
                  >
                    {copied ? 'Tersalin' : 'Salin Email'}
                  </Button>
                  <Button
                    variant="secondary"
                    iconClass="fa-solid fa-file-arrow-down"
                    disabled={downloadingPdf}
                    onClick={() => void handleDownloadPdf()}
                  >
                    Unduh PDF
                  </Button>
                  <Button
                    variant="primary"
                    iconClass={
                      gmailConnected ? 'fa-regular fa-envelope' : 'fa-solid fa-lock'
                    }
                    disabled={!gmailConnected || creatingDraft}
                    onClick={() => void handleCreateGmailDraft()}
                  >
                    {creatingDraft ? 'Membuat Draft...' : 'Buat Draft Gmail'}
                  </Button>
                </>
              ) : (
                <>
                  <Button
                    variant="secondary"
                    iconClass="fa-solid fa-file-arrow-down"
                    disabled={downloadingPdf}
                    onClick={() => void handleDownloadPdf()}
                  >
                    Unduh PDF
                  </Button>
                  <Button
                    variant="secondary"
                    disabled={markingSubmitted || isAlreadySubmitted}
                    onClick={() => void handleMarkSubmitted()}
                  >
                    {isAlreadySubmitted ? 'Sudah Terkirim' : 'Tandai Terkirim'}
                  </Button>
                  <a
                    href={doc.applyTarget}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="h-10 px-4 rounded-lg bg-brand text-white text-sm font-medium hover:bg-brand-hover inline-flex items-center justify-center gap-2 focus:outline-none focus:ring-2 focus:ring-brand-line"
                  >
                    <i
                      className="fa-solid fa-arrow-up-right-from-square text-sm"
                      aria-hidden="true"
                    />
                    Buka Link Lamaran
                  </a>
                </>
              )}
            </div>
          </div>

          {!isPortal && !gmailConnected ? (
            <Banner
              variant="warning"
              iconClass="fa-regular fa-envelope text-amber-600"
              title="Gmail belum terhubung"
              description="Hubungkan akun Gmail di Pengaturan untuk membuat draft otomatis. Unduh PDF dan Salin Email tetap bisa digunakan."
              actions={
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => navigate('/pengaturan')}
                >
                  Hubungkan Gmail
                </Button>
              }
            />
          ) : null}

          {draftResult ? (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="flex items-start gap-3">
                <i
                  className="fa-solid fa-circle-check text-emerald-600 mt-0.5 shrink-0"
                  aria-hidden="true"
                />
                <div>
                  <p className="text-sm font-medium text-emerald-900">
                    Draft berhasil dibuat di Gmail
                  </p>
                  <p className="text-sm text-emerald-800 mt-0.5">
                    Setelah mengirim dari Gmail, perbarui status menjadi Terkirim di Tracker.
                  </p>
                </div>
              </div>
              <a
                href={draftResult.gmailUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="h-9 px-3 rounded-md border border-emerald-300 bg-white text-emerald-800 text-xs font-medium hover:bg-emerald-50 inline-flex items-center gap-1.5 shrink-0"
              >
                Buka Draft di Gmail
                <i
                  className="fa-solid fa-arrow-up-right-from-square text-[11px]"
                  aria-hidden="true"
                />
              </a>
            </div>
          ) : null}

          {draftError ? (
            <Banner
              variant="error"
              title="Gagal membuat draft Gmail"
              description={draftError.message}
              actions={
                <>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => void handleCopyEmail()}
                  >
                    {copied ? 'Tersalin' : 'Salin Email'}
                  </Button>
                  {draftError.code === 'GMAIL_TOKEN_EXPIRED' ? (
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => navigate('/pengaturan')}
                    >
                      Hubungkan Ulang Gmail
                    </Button>
                  ) : null}
                </>
              }
            />
          ) : null}

          {errorMessage ? (
            <Banner
              variant="error"
              title="Terjadi kendala"
              description={errorMessage}
            />
          ) : null}

          {actionMessage ? (
            <div className="rounded-lg bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800 flex items-center gap-2">
              <i className="fa-solid fa-circle-check" aria-hidden="true" />
              <span>{actionMessage}</span>
            </div>
          ) : null}

          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div
              role="tablist"
              aria-label="Jenis dokumen"
              className="inline-flex p-1 rounded-lg bg-slate-200/70 self-start"
            >
              {tabs.map((tab) => {
                const isActive = activeTab === tab.value;
                return (
                  <button
                    key={tab.value}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setActiveTab(tab.value)}
                    className={`h-8 px-4 rounded-md text-xs transition-colors focus:outline-none focus:ring-2 focus:ring-brand-line ${
                      isActive
                        ? 'bg-white text-slate-900 shadow-sm font-medium'
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {!isPortal ? (
              <div className="flex flex-wrap items-center gap-4 text-sm text-slate-700">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={attachCv}
                    onChange={(e) => setAttachCv(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-brand focus:ring-brand-line"
                  />
                  <span>Lampirkan CV (PDF)</span>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={attachCoverLetter}
                    onChange={(e) => setAttachCoverLetter(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-brand focus:ring-brand-line"
                  />
                  <span>Lampirkan Cover Letter (PDF)</span>
                </label>
              </div>
            ) : null}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-6 space-y-4">
              {activeTab === 'email' && !isPortal ? (
                <div className="bg-white border border-slate-200 rounded-lg p-4 grid grid-cols-1 gap-3">
                  <div>
                    <label
                      htmlFor="email-to"
                      className="block text-sm font-medium text-slate-700 mb-1.5"
                    >
                      Kepada
                    </label>
                    <input
                      id="email-to"
                      type="email"
                      value={emailTo}
                      onChange={(e) => {
                        setEmailTo(e.target.value);
                        setDirty(true);
                      }}
                      className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-brand-line focus:border-brand"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="email-subject"
                      className="block text-sm font-medium text-slate-700 mb-1.5"
                    >
                      Subjek
                    </label>
                    <input
                      id="email-subject"
                      type="text"
                      value={emailSubject}
                      onChange={(e) => {
                        setEmailSubject(e.target.value);
                        setDirty(true);
                      }}
                      className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-brand-line focus:border-brand"
                    />
                  </div>
                </div>
              ) : null}

              <MarkdownEditor
                label={currentLabel}
                value={currentMarkdown}
                updatedAt={doc.updatedAt}
                dirty={dirty}
                saving={saving}
                onChange={(nextValue) => {
                  if (activeTab === 'cv') setCvMarkdown(nextValue);
                  else if (activeTab === 'cover_letter') setCoverLetterMarkdown(nextValue);
                  else setEmailBody(nextValue);
                  setDirty(true);
                }}
                onSave={() => void handleSaveDocument()}
              />
            </div>

            <div className="lg:col-span-6">
              <DocumentPreviewPaper
                kind={activeTab}
                markdown={currentMarkdown}
                emailMeta={
                  activeTab === 'email'
                    ? { to: emailTo, subject: emailSubject }
                    : undefined
                }
              />
            </div>
          </div>
        </div>
      ) : null}
    </AppShell>
  );
}
