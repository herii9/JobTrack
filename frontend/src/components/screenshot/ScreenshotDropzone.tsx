// Komponen dropzone multi-gambar untuk unggah screenshot lowongan, lengkap dengan daftar file dan pratinjau buram saat galat baca.

import { useRef, useState, type DragEvent } from 'react';
import { Button } from '../ui/Button';

export type UploadedFileStatus = 'ready' | 'processing' | 'done' | 'error';

export interface ScreenshotFileItem {
  id: string;
  file: File;
  previewUrl: string;
  status: UploadedFileStatus;
}

export interface ScreenshotDropzoneProps {
  files: ScreenshotFileItem[];
  selectedPreviewId: string | null;
  isError: boolean;
  errorMessage?: string;
  disabled?: boolean;
  onFilesAdded: (files: File[]) => void;
  onRemoveFile: (id: string) => void;
  onSelectPreview: (id: string) => void;
}

const STATUS_PILL_MAP: Record<UploadedFileStatus, { label: string; className: string }> = {
  ready: { label: 'Siap', className: 'bg-slate-100 text-slate-700' },
  processing: { label: 'Dibaca', className: 'bg-brand-soft text-brand' },
  done: { label: 'Selesai', className: 'bg-emerald-50 text-emerald-800' },
  error: { label: 'Gagal baca', className: 'bg-rose-50 text-rose-800' },
};

/** Memformat ukuran byte ke satuan KB atau MB agar mudah dibaca pengguna. */
function formatFileSize(bytes: number): string {
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function ScreenshotDropzone({
  files,
  selectedPreviewId,
  isError,
  errorMessage = 'Teks terlalu kecil atau buram. Unggah ulang dengan resolusi minimal 1080 px.',
  disabled = false,
  onFilesAdded,
  onRemoveFile,
  onSelectPreview,
}: ScreenshotDropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragOver, setIsDragOver] = useState(false);

  const selectedFile =
    files.find((item) => item.id === selectedPreviewId) ?? files[0] ?? null;

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setIsDragOver(false);
    if (disabled) return;
    const droppedFiles = Array.from(event.dataTransfer.files);
    if (droppedFiles.length > 0) {
      onFilesAdded(droppedFiles);
    }
  }

  return (
    <div className="space-y-4">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          if (!disabled) setIsDragOver(true);
        }}
        onDragLeave={() => setIsDragOver(false)}
        onDrop={handleDrop}
        className={`border border-dashed rounded-lg p-6 text-center transition-colors ${
          isDragOver
            ? 'border-brand bg-brand-soft/40'
            : 'border-slate-300 bg-white'
        }`}
      >
        <div className="w-12 h-12 rounded-full bg-brand-soft text-brand mx-auto flex items-center justify-center">
          <i className="fa-solid fa-cloud-arrow-up text-xl" aria-hidden="true" />
        </div>
        <h2 className="mt-3 text-base font-semibold text-slate-900">
          Seret &amp; lepas screenshot di sini
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          Bisa mengunggah beberapa gambar untuk satu lowongan.
        </p>

        <input
          ref={inputRef}
          type="file"
          multiple
          accept="image/jpeg,image/png,image/webp"
          className="sr-only"
          aria-label="Pilih file screenshot"
          disabled={disabled}
          onChange={(e) => {
            const picked = Array.from(e.target.files ?? []);
            if (picked.length > 0) {
              onFilesAdded(picked);
            }
            // Kosongkan value agar pengguna dapat mengunggah ulang file yang sama.
            e.target.value = '';
          }}
        />

        <div className="mt-4">
          <Button
            variant="secondary"
            disabled={disabled}
            onClick={() => inputRef.current?.click()}
          >
            Pilih file
          </Button>
        </div>

        <p className="mt-3 text-xs text-slate-500">
          Format JPG, PNG, atau WebP · Maks. 5 MB/file · Maks. 5 gambar
        </p>
      </div>

      {/* Peringatan privasi sesuai aturan pl12 & PRD Bagian 10 sebelum gambar dikirim ke penyedia AI. */}
      <p className="text-xs text-slate-500 flex items-start gap-1.5">
        <i className="fa-solid fa-circle-info mt-0.5 shrink-0" aria-hidden="true" />
        <span>
          Unggah hanya tangkapan layar lowongan. Jangan sertakan data pribadi (CV, KTP, nomor telepon).
        </span>
      </p>

      {files.length > 0 ? (
        <div className="bg-white border border-slate-200 rounded-lg divide-y divide-slate-100">
          {files.map((item) => {
            const pill = STATUS_PILL_MAP[item.status];
            const isItemError = item.status === 'error';
            const isSelected = selectedFile?.id === item.id;
            return (
              <div
                key={item.id}
                onClick={() => onSelectPreview(item.id)}
                className={`p-3 flex items-center gap-3 cursor-pointer transition-colors ${
                  isSelected ? 'bg-slate-50' : 'hover:bg-slate-50/70'
                }`}
              >
                <img
                  src={item.previewUrl}
                  alt={item.file.name}
                  className={`w-16 h-12 rounded-md object-cover border shrink-0 ${
                    isItemError ? 'border-rose-400' : 'border-slate-200'
                  }`}
                />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-slate-900 truncate">
                    {item.file.name}
                  </p>
                  <div className="mt-0.5 flex items-center gap-2 text-xs text-slate-500">
                    <span>{formatFileSize(item.file.size)}</span>
                    <span
                      className={`inline-flex items-center h-5 px-2 rounded-md text-xs font-medium ${pill.className}`}
                    >
                      {pill.label}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  aria-label={`Hapus ${item.file.name}`}
                  disabled={disabled}
                  onClick={(e) => {
                    e.stopPropagation();
                    onRemoveFile(item.id);
                  }}
                  className="h-9 w-9 rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-700 inline-flex items-center justify-center shrink-0 focus:outline-none focus:ring-2 focus:ring-brand-line disabled:opacity-50"
                >
                  <i className="fa-solid fa-trash-can text-sm" aria-hidden="true" />
                </button>
              </div>
            );
          })}
        </div>
      ) : null}

      {selectedFile ? (
        <div className="bg-white border border-slate-200 rounded-lg p-3">
          <div className="relative overflow-hidden rounded-md border border-slate-200 bg-slate-100">
            <img
              src={selectedFile.previewUrl}
              alt={`Pratinjau ${selectedFile.file.name}`}
              className={`w-full max-h-[380px] object-contain ${
                isError ? 'blur-[2px]' : ''
              }`}
            />
            {isError ? (
              <div className="absolute inset-0 bg-slate-900/45 flex items-center justify-center p-4">
                <div className="bg-white border border-rose-200 rounded-lg p-4 max-w-xs text-center shadow-sm">
                  <i
                    className="fa-solid fa-circle-exclamation text-rose-600 text-xl"
                    aria-hidden="true"
                  />
                  <p className="mt-2 text-sm font-medium text-rose-800">
                    Gambar tidak terbaca
                  </p>
                  <p className="mt-1 text-xs text-rose-700">{errorMessage}</p>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
