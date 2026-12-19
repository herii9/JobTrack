// Layar Tambah dari Screenshot dalam layout 2 kolom dengan dukungan kondisi Memproses, Gagal Baca, dan pengisian manual.

import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { AppShell } from '../components/layout/AppShell';
import {
  EMPTY_EXTRACTION_VALUES,
  ExtractionForm,
  type ExtractionFormValues,
} from '../components/screenshot/ExtractionForm';
import { ExtractionProgress } from '../components/screenshot/ExtractionProgress';
import {
  ScreenshotDropzone,
  type ScreenshotFileItem,
} from '../components/screenshot/ScreenshotDropzone';
import { Banner } from '../components/ui/Banner';
import { Button } from '../components/ui/Button';
import { jobTrackService } from '../services';
import {
  ServiceError,
  type ConfirmScreenshotJobInput,
  type ScreenshotFieldConfidence,
} from '../types/jobtrack';

type PagePhase = 'idle' | 'processing' | 'error' | 'ready';

const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024;
const MAX_FILES = 5;
const DEFAULT_OCR_ERROR_MESSAGE =
  'Teks terlalu kecil atau buram. Unggah ulang dengan resolusi minimal 1080 px.';

export function ScreenshotPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const demoMode = searchParams.get('demo');

  const [files, setFiles] = useState<ScreenshotFileItem[]>([]);
  const [selectedPreviewId, setSelectedPreviewId] = useState<string | null>(null);
  const [phase, setPhase] = useState<PagePhase>('idle');
  const [uploadError, setUploadError] = useState<{ title: string; message: string } | null>(null);
  const [ocrErrorMessage, setOcrErrorMessage] = useState<string>(DEFAULT_OCR_ERROR_MESSAGE);
  const [uploadIds, setUploadIds] = useState<number[]>([]);
  const [formValues, setFormValues] = useState<ExtractionFormValues>(EMPTY_EXTRACTION_VALUES);
  const [confidence, setConfidence] = useState<Record<string, ScreenshotFieldConfidence>>({});
  const [submitting, setSubmitting] = useState(false);

  // Simpan referensi preview URL aktif agar semuanya bisa di-revoke saat unmount.
  const objectUrlsRef = useRef<string[]>([]);

  function revokeAllPreviewUrls() {
    for (const url of objectUrlsRef.current) {
      URL.revokeObjectURL(url);
    }
    objectUrlsRef.current = [];
  }

  useEffect(() => {
    return () => {
      revokeAllPreviewUrls();
    };
  }, []);

  // Inisialisasi simulasi kondisi khusus lewat query param (?demo=processing / ?demo=ocr-error).
  useEffect(() => {
    if (demoMode === 'processing') {
      setPhase('processing');
      setUploadError(null);
      return;
    }
    if (demoMode === 'ocr-error') {
      setPhase('error');
      setOcrErrorMessage(DEFAULT_OCR_ERROR_MESSAGE);
      setUploadError(null);
      setFormValues(EMPTY_EXTRACTION_VALUES);
      setConfidence({});
    }
  }, [demoMode]);

  async function processFiles(items: ScreenshotFileItem[]) {
    setPhase('processing');
    setUploadError(null);
    setFiles((prev) =>
      prev.map((item) =>
        items.some((t) => t.id === item.id) ? { ...item, status: 'processing' } : item
      )
    );

    try {
      const result = await jobTrackService.extractScreenshots(items.map((item) => item.file));
      setUploadIds(result.uploadIds);

      if (result.status === 'FAILED') {
        const message = result.errorMessage ?? DEFAULT_OCR_ERROR_MESSAGE;
        setOcrErrorMessage(message);
        setPhase('error');
        setFormValues(EMPTY_EXTRACTION_VALUES);
        setConfidence({});
        setFiles((prev) => prev.map((item) => ({ ...item, status: 'error' })));
        return;
      }

      setFormValues({
        title: result.extracted.title,
        company: result.extracted.company,
        location: result.extracted.location,
        workType: result.extracted.workType,
        applyMethod: result.extracted.applyMethod,
        applyTarget: result.extracted.applyTarget,
        subjectFormat: result.extracted.subjectFormat,
        salaryRange: result.extracted.salaryRange,
        deadline: result.extracted.deadline,
        description: result.extracted.description,
        requirementsText: result.extracted.requirements.join('\n'),
      });
      setConfidence(result.confidence);
      setFiles((prev) => prev.map((item) => ({ ...item, status: 'done' })));
      setPhase('ready');
    } catch (err) {
      const message =
        err instanceof ServiceError
          ? err.message
          : 'Gagal membaca screenshot. Silakan unggah ulang atau isi manual.';
      setOcrErrorMessage(message);
      setPhase('error');
      setFiles((prev) => prev.map((item) => ({ ...item, status: 'error' })));
    }
  }

  function handleFilesAdded(incoming: File[]) {
    setUploadError(null);

    if (files.length + incoming.length > MAX_FILES) {
      setUploadError({
        title: 'Jumlah file melebihi batas',
        message: 'Maksimal 5 gambar dapat diunggah sekaligus untuk satu lowongan.',
      });
      return;
    }

    const invalidType = incoming.find((file) => !ALLOWED_MIME_TYPES.has(file.type));
    if (invalidType) {
      setUploadError({
        title: 'File tidak didukung',
        message: 'Gunakan gambar berformat JPG, PNG, atau WebP.',
      });
      return;
    }

    const oversized = incoming.find((file) => file.size > MAX_FILE_SIZE_BYTES);
    if (oversized) {
      setUploadError({
        title: 'Ukuran file terlalu besar',
        message: 'Ukuran maksimal setiap gambar adalah 5 MB. Kompres gambar lalu unggah ulang.',
      });
      return;
    }

    const nextItems: ScreenshotFileItem[] = incoming.map((file, idx) => {
      const previewUrl = URL.createObjectURL(file);
      objectUrlsRef.current.push(previewUrl);
      return {
        id: `${file.name}-${Date.now()}-${idx}`,
        file,
        previewUrl,
        status: 'ready',
      };
    });

    const combined = [...files, ...nextItems];
    setFiles(combined);
    setSelectedPreviewId((prev) => prev ?? nextItems[0].id);
    void processFiles(combined);
  }

  function handleRemoveFile(id: string) {
    setFiles((prev) => {
      const target = prev.find((item) => item.id === id);
      if (target) {
        URL.revokeObjectURL(target.previewUrl);
        objectUrlsRef.current = objectUrlsRef.current.filter((u) => u !== target.previewUrl);
      }
      const next = prev.filter((item) => item.id !== id);
      if (selectedPreviewId === id) {
        setSelectedPreviewId(next[0]?.id ?? null);
      }
      if (next.length === 0) {
        setPhase('idle');
        setFormValues(EMPTY_EXTRACTION_VALUES);
        setConfidence({});
        setUploadIds([]);
      }
      return next;
    });
  }

  function handleResetUpload() {
    revokeAllPreviewUrls();
    setFiles([]);
    setSelectedPreviewId(null);
    setUploadIds([]);
    setFormValues(EMPTY_EXTRACTION_VALUES);
    setConfidence({});
    setUploadError(null);
    setPhase('idle');
  }

  function handleSwitchToManual() {
    setPhase('ready');
  }

  async function handleConfirm(input: ConfirmScreenshotJobInput, redirectTo: 'tracker' | 'saran') {
    setSubmitting(true);
    setUploadError(null);
    try {
      const result = await jobTrackService.confirmScreenshotJob(input);
      if (redirectTo === 'tracker') {
        navigate('/tracker');
      } else {
        navigate(`/lowongan/${result.job.id}/saran`);
      }
    } catch (err) {
      const message =
        err instanceof ServiceError ? err.message : 'Gagal menyimpan lowongan dari screenshot.';
      setUploadError({ title: 'Gagal menyimpan lowongan', message });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AppShell>
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Tambah dari Screenshot</h1>
        <p className="text-sm text-slate-500 mt-1">
          Unggah tangkapan layar lowongan kerja, lalu tinjau hasil pembacaan sebelum disimpan.
        </p>
      </div>

      {uploadError ? (
        <div className="mt-6">
          <Banner
            variant="error"
            title={uploadError.title}
            description={uploadError.message}
          />
        </div>
      ) : null}

      {phase === 'error' ? (
        <div className="mt-6">
          <Banner
            variant="error"
            title="Gambar tidak dapat dibaca"
            description={ocrErrorMessage}
            actions={
              <>
                <Button variant="secondary" size="sm" onClick={handleResetUpload}>
                  Unggah ulang
                </Button>
                <Button variant="primary" size="sm" onClick={handleSwitchToManual}>
                  Isi manual
                </Button>
              </>
            }
          />
        </div>
      ) : null}

      <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-5" aria-label="Unggah screenshot">
          <ScreenshotDropzone
            files={files}
            selectedPreviewId={selectedPreviewId}
            isError={phase === 'error'}
            errorMessage={ocrErrorMessage}
            disabled={phase === 'processing' || submitting}
            onFilesAdded={handleFilesAdded}
            onRemoveFile={handleRemoveFile}
            onSelectPreview={setSelectedPreviewId}
          />
        </section>

        <section className="lg:col-span-7" aria-label="Form hasil ekstraksi">
          {phase === 'processing' ? (
            <ExtractionProgress />
          ) : (
            <ExtractionForm
              uploadIds={uploadIds}
              initialValues={formValues}
              confidence={confidence}
              highlightEmptyRequired={phase === 'error'}
              submitting={submitting}
              onCancel={() => navigate('/')}
              onSubmit={(input, nextStep) => handleConfirm(input, nextStep)}
            />
          )}
        </section>
      </div>
    </AppShell>
  );
}
