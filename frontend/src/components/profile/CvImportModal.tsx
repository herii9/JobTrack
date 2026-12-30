// Modal Impor CV (PDF) 3 langkah: Unggah PDF -> Pratinjau Teks Teredaksi sebelum AI -> Pratinjau Profil Dapat Diedit.
// Memastikan tidak ada panggilan AI sebelum klik "Kirim ke AI" dan tidak ada penyimpanan DB sebelum klik "Simpan ke Profil".

import { useState, type ChangeEvent, type DragEvent } from 'react';
import { jobTrackService } from '../../services';
import {
  ServiceError,
  type CvDetectedIdentity,
  type CvImportApplyResponse,
  type CvImportParsedData,
  type ExperienceCategory,
  type SkillLevel,
} from '../../types/jobtrack';
import { Banner } from '../ui/Banner';
import { Button } from '../ui/Button';

export interface CvImportModalProps {
  open: boolean;
  onClose: () => void;
  onApplied: (result: CvImportApplyResponse) => Promise<void> | void;
}

type ImportStep = 'upload' | 'redact' | 'review';

const INPUT_CLASS =
  'w-full h-9 px-3 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-brand-line focus:border-brand';

const MAX_PDF_BYTES = 5 * 1024 * 1024;

export function CvImportModal({ open, onClose, onApplied }: CvImportModalProps) {
  const [step, setStep] = useState<ImportStep>('upload');
  const [busy, setBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [redactedText, setRedactedText] = useState('');
  const [detectedIdentity, setDetectedIdentity] = useState<CvDetectedIdentity | null>(null);
  const [parsed, setParsed] = useState<CvImportParsedData | null>(null);
  const [dragging, setDragging] = useState(false);

  if (!open) return null;

  function resetAndClose() {
    setStep('upload');
    setBusy(false);
    setErrorMessage(null);
    setRedactedText('');
    setDetectedIdentity(null);
    setParsed(null);
    setDragging(false);
    onClose();
  }

  async function processFile(file: File | undefined) {
    if (!file) return;
    setErrorMessage(null);

    if (file.type && file.type !== 'application/pdf') {
      setErrorMessage('Hanya file PDF (application/pdf) yang diperbolehkan.');
      return;
    }
    if (file.size > MAX_PDF_BYTES) {
      setErrorMessage('Ukuran file PDF maksimal 5 MB.');
      return;
    }

    setBusy(true);
    try {
      const preview = await jobTrackService.previewCvImport(file);
      setRedactedText(preview.redactedText);
      setDetectedIdentity(preview.detectedIdentity);
      setStep('redact');
    } catch (err) {
      setErrorMessage(
        err instanceof ServiceError ? err.message : 'Gagal membaca file PDF. Silakan coba lagi.'
      );
    } finally {
      setBusy(false);
    }
  }

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    void processFile(file);
    event.target.value = '';
  }

  function handleDrop(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault();
    setDragging(false);
    const file = event.dataTransfer.files?.[0];
    void processFile(file);
  }

  async function handleSendToAi() {
    if (!redactedText.trim()) {
      setErrorMessage('Teks CV teredaksi tidak boleh kosong.');
      return;
    }
    setBusy(true);
    setErrorMessage(null);
    try {
      const result = await jobTrackService.parseCvImport({
        redactedText,
        detectedIdentity: detectedIdentity ?? undefined,
      });
      setParsed(result);
      setStep('review');
    } catch (err) {
      setErrorMessage(
        err instanceof ServiceError
          ? err.message
          : 'Gagal menyusun data profil dengan AI. Silakan coba lagi.'
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleApply() {
    if (!parsed) return;
    setBusy(true);
    setErrorMessage(null);
    try {
      const result = await jobTrackService.applyCvImport(parsed);
      await onApplied(result);
      resetAndClose();
    } catch (err) {
      setErrorMessage(
        err instanceof ServiceError ? err.message : 'Gagal menyimpan hasil impor ke profil.'
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cv-import-modal-title"
    >
      <div className="bg-white rounded-xl border border-slate-200 shadow-xl w-full max-w-3xl max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
          <div>
            <h2 id="cv-import-modal-title" className="text-lg font-semibold text-slate-900">
              Impor CV (PDF)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {step === 'upload'
                ? 'Langkah 1 dari 3: Unggah file PDF digital'
                : step === 'redact'
                  ? 'Langkah 2 dari 3: Periksa teks teredaksi sebelum dikirim ke AI'
                  : 'Langkah 3 dari 3: Tinjau dan sunting data profil sebelum disimpan'}
            </p>
          </div>
          <Button variant="ghost" size="sm" onClick={resetAndClose} disabled={busy}>
            Tutup
          </Button>
        </div>

        {/* Body */}
        <div className="px-6 py-5 overflow-y-auto space-y-4 flex-1">
          {errorMessage ? (
            <Banner variant="error" title="Gagal memproses CV" description={errorMessage} />
          ) : null}

          {step === 'upload' ? (
            <div className="space-y-3">
              <label
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={handleDrop}
                className={`flex flex-col items-center justify-center border-2 border-dashed rounded-xl p-10 text-center cursor-pointer transition-colors ${
                  dragging
                    ? 'border-brand bg-brand-soft'
                    : 'border-slate-300 bg-slate-50 hover:border-brand'
                }`}
              >
                <i
                  className="fa-solid fa-file-pdf text-3xl text-brand mb-3"
                  aria-hidden="true"
                />
                <span className="text-sm font-medium text-slate-900">
                  {busy ? 'Membaca teks PDF...' : 'Klik untuk memilih file PDF atau seret ke sini'}
                </span>
                <span className="text-xs text-slate-500 mt-1">
                  Hanya 1 file PDF digital (maks 5 MB). PDF hasil scan/foto tidak dapat dibaca.
                </span>
                <input
                  type="file"
                  accept="application/pdf,.pdf"
                  aria-label="Pilih file PDF CV"
                  onChange={handleFileChange}
                  disabled={busy}
                  className="sr-only"
                />
              </label>
              <Banner
                variant="info"
                title="Privasi terjaga"
                description="Teks diekstrak secara lokal, identitas pribadi diredaksi menjadi penanda sebelum ditampilkan, dan file PDF langsung dihapus dari server."
              />
            </div>
          ) : null}

          {step === 'redact' ? (
            <div className="space-y-3">
              <Banner
                variant="warning"
                title="Teks ini akan dikirim ke layanan AI"
                description="Nama, email, telepon, alamat, dan tautan sudah diredaksi menjadi penanda ({{NAMA}}, {{EMAIL}}, dll.). Nama kampus, perusahaan, dan proyek tetap terkirim. Sunting teks di bawah bila ada data sensitif lain yang ingin dihapus sebelum mengirim."
              />
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label
                    htmlFor="cv-redacted-textarea"
                    className="text-sm font-medium text-slate-700"
                  >
                    Teks CV teredaksi
                  </label>
                  <span className="text-xs text-slate-500">{redactedText.length} karakter</span>
                </div>
                <textarea
                  id="cv-redacted-textarea"
                  aria-label="Teks CV teredaksi"
                  rows={12}
                  value={redactedText}
                  onChange={(e) => setRedactedText(e.target.value)}
                  disabled={busy}
                  className="w-full p-3 rounded-lg border border-slate-300 bg-white text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-brand-line focus:border-brand"
                />
              </div>
            </div>
          ) : null}

          {step === 'review' && parsed ? (
            <div className="space-y-5">
              <Banner
                variant="info"
                title="Periksa sebelum disimpan"
                description="Data di bawah akan ditambahkan ke Profil kamu. Item duplikat dilewati, dan field identitas yang sudah terisi tidak akan ditimpa."
              />

              {/* Identitas & Ringkasan */}
              <section className="space-y-3">
                <h3 className="text-sm font-semibold text-slate-900">Identitas & Ringkasan</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                  <input
                    aria-label="Impor Nama Lengkap"
                    placeholder="Nama lengkap"
                    value={parsed.identity.fullName}
                    onChange={(e) =>
                      setParsed((p) =>
                        p ? { ...p, identity: { ...p.identity, fullName: e.target.value } } : p
                      )
                    }
                    className={INPUT_CLASS}
                  />
                  <input
                    aria-label="Impor Headline"
                    placeholder="Headline"
                    value={parsed.identity.headline}
                    onChange={(e) =>
                      setParsed((p) =>
                        p ? { ...p, identity: { ...p.identity, headline: e.target.value } } : p
                      )
                    }
                    className={INPUT_CLASS}
                  />
                  <input
                    aria-label="Impor Email"
                    placeholder="Email"
                    value={parsed.identity.email}
                    onChange={(e) =>
                      setParsed((p) =>
                        p ? { ...p, identity: { ...p.identity, email: e.target.value } } : p
                      )
                    }
                    className={INPUT_CLASS}
                  />
                  <input
                    aria-label="Impor Telepon"
                    placeholder="Telepon"
                    value={parsed.identity.phone}
                    onChange={(e) =>
                      setParsed((p) =>
                        p ? { ...p, identity: { ...p.identity, phone: e.target.value } } : p
                      )
                    }
                    className={INPUT_CLASS}
                  />
                  <input
                    aria-label="Impor Lokasi"
                    placeholder="Lokasi"
                    value={parsed.identity.location}
                    onChange={(e) =>
                      setParsed((p) =>
                        p ? { ...p, identity: { ...p.identity, location: e.target.value } } : p
                      )
                    }
                    className={`${INPUT_CLASS} md:col-span-2`}
                  />
                </div>
                <textarea
                  aria-label="Impor Ringkasan"
                  placeholder="Ringkasan profil"
                  rows={2}
                  value={parsed.identity.summary}
                  onChange={(e) =>
                    setParsed((p) =>
                      p ? { ...p, identity: { ...p.identity, summary: e.target.value } } : p
                    )
                  }
                  className="w-full p-2.5 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-brand-line focus:border-brand"
                />
              </section>

              {/* Pendidikan */}
              <section className="space-y-2">
                <h3 className="text-sm font-semibold text-slate-900">
                  Pendidikan ({parsed.educations.length})
                </h3>
                {parsed.educations.map((edu, idx) => (
                  <div
                    key={idx}
                    className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-2"
                  >
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                      <input
                        aria-label={`Pendidikan ${idx + 1} Institusi`}
                        placeholder="Institusi"
                        value={edu.institution}
                        onChange={(e) =>
                          setParsed((p) =>
                            p
                              ? {
                                  ...p,
                                  educations: p.educations.map((item, i) =>
                                    i === idx ? { ...item, institution: e.target.value } : item
                                  ),
                                }
                              : p
                          )
                        }
                        className={INPUT_CLASS}
                      />
                      <input
                        aria-label={`Pendidikan ${idx + 1} Jurusan`}
                        placeholder="Jurusan"
                        value={edu.major}
                        onChange={(e) =>
                          setParsed((p) =>
                            p
                              ? {
                                  ...p,
                                  educations: p.educations.map((item, i) =>
                                    i === idx ? { ...item, major: e.target.value } : item
                                  ),
                                }
                              : p
                          )
                        }
                        className={INPUT_CLASS}
                      />
                      <input
                        aria-label={`Pendidikan ${idx + 1} Tahun Masuk`}
                        type="number"
                        placeholder="Tahun masuk"
                        // Tampilkan kosong bila tahun tidak ditemukan (0), bukan "0".
                        value={edu.startYear > 0 ? edu.startYear : ''}
                        onChange={(e) =>
                          setParsed((p) =>
                            p
                              ? {
                                  ...p,
                                  educations: p.educations.map((item, i) =>
                                    i === idx
                                      ? { ...item, startYear: Number(e.target.value) || 0 }
                                      : item
                                  ),
                                }
                              : p
                          )
                        }
                        className={INPUT_CLASS}
                      />
                      <input
                        aria-label={`Pendidikan ${idx + 1} Tahun Lulus`}
                        type="number"
                        placeholder="Tahun lulus"
                        // Tampilkan kosong bila tahun tidak ditemukan (0), bukan "0".
                        value={edu.graduationYear > 0 ? edu.graduationYear : ''}
                        onChange={(e) =>
                          setParsed((p) =>
                            p
                              ? {
                                  ...p,
                                  educations: p.educations.map((item, i) =>
                                    i === idx
                                      ? { ...item, graduationYear: Number(e.target.value) || 0 }
                                      : item
                                  ),
                                }
                              : p
                          )
                        }
                        className={INPUT_CLASS}
                      />
                    </div>
                    <div className="flex justify-end">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() =>
                          setParsed((p) =>
                            p
                              ? { ...p, educations: p.educations.filter((_, i) => i !== idx) }
                              : p
                          )
                        }
                      >
                        Hapus
                      </Button>
                    </div>
                  </div>
                ))}
              </section>

              {/* Pengalaman */}
              <section className="space-y-2">
                <h3 className="text-sm font-semibold text-slate-900">
                  Pengalaman ({parsed.experiences.length})
                </h3>
                {parsed.experiences.map((exp, idx) => (
                  <div
                    key={idx}
                    className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-2"
                  >
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                      <input
                        aria-label={`Pengalaman ${idx + 1} Posisi`}
                        placeholder="Posisi"
                        value={exp.role}
                        onChange={(e) =>
                          setParsed((p) =>
                            p
                              ? {
                                  ...p,
                                  experiences: p.experiences.map((item, i) =>
                                    i === idx ? { ...item, role: e.target.value } : item
                                  ),
                                }
                              : p
                          )
                        }
                        className={INPUT_CLASS}
                      />
                      <input
                        aria-label={`Pengalaman ${idx + 1} Perusahaan`}
                        placeholder="Perusahaan"
                        value={exp.company}
                        onChange={(e) =>
                          setParsed((p) =>
                            p
                              ? {
                                  ...p,
                                  experiences: p.experiences.map((item, i) =>
                                    i === idx ? { ...item, company: e.target.value } : item
                                  ),
                                }
                              : p
                          )
                        }
                        className={INPUT_CLASS}
                      />
                      <input
                        aria-label={`Pengalaman ${idx + 1} Periode`}
                        placeholder="Periode"
                        value={exp.period}
                        onChange={(e) =>
                          setParsed((p) =>
                            p
                              ? {
                                  ...p,
                                  experiences: p.experiences.map((item, i) =>
                                    i === idx ? { ...item, period: e.target.value } : item
                                  ),
                                }
                              : p
                          )
                        }
                        className={INPUT_CLASS}
                      />
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2 items-center">
                      <select
                        aria-label={`Pengalaman ${idx + 1} Kategori`}
                        value={exp.category ?? 'KERJA'}
                        onChange={(e) =>
                          setParsed((p) =>
                            p
                              ? {
                                  ...p,
                                  experiences: p.experiences.map((item, i) =>
                                    i === idx
                                      ? { ...item, category: e.target.value as ExperienceCategory }
                                      : item
                                  ),
                                }
                              : p
                          )
                        }
                        className={INPUT_CLASS}
                      >
                        <option value="KERJA">Pekerjaan / Magang</option>
                        <option value="ORGANISASI">Organisasi</option>
                        <option value="PELATIHAN">Pelatihan</option>
                      </select>
                      <div className="flex justify-end">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() =>
                            setParsed((p) =>
                              p
                                ? { ...p, experiences: p.experiences.filter((_, i) => i !== idx) }
                                : p
                            )
                          }
                        >
                          Hapus
                        </Button>
                      </div>
                    </div>
                  </div>
                ))}
              </section>

              {/* Proyek */}
              <section className="space-y-2">
                <h3 className="text-sm font-semibold text-slate-900">
                  Proyek ({parsed.projects.length})
                </h3>
                {parsed.projects.map((proj, idx) => (
                  <div
                    key={idx}
                    className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-2"
                  >
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                      <input
                        aria-label={`Proyek ${idx + 1} Nama`}
                        placeholder="Nama proyek"
                        value={proj.name}
                        onChange={(e) =>
                          setParsed((p) =>
                            p
                              ? {
                                  ...p,
                                  projects: p.projects.map((item, i) =>
                                    i === idx ? { ...item, name: e.target.value } : item
                                  ),
                                }
                              : p
                          )
                        }
                        className={INPUT_CLASS}
                      />
                      <input
                        aria-label={`Proyek ${idx + 1} Periode`}
                        placeholder="Periode (opsional)"
                        value={proj.period ?? ''}
                        onChange={(e) =>
                          setParsed((p) =>
                            p
                              ? {
                                  ...p,
                                  projects: p.projects.map((item, i) =>
                                    i === idx ? { ...item, period: e.target.value } : item
                                  ),
                                }
                              : p
                          )
                        }
                        className={INPUT_CLASS}
                      />
                      <input
                        aria-label={`Proyek ${idx + 1} Tech Stack`}
                        placeholder="Tech stack"
                        value={proj.techStack}
                        onChange={(e) =>
                          setParsed((p) =>
                            p
                              ? {
                                  ...p,
                                  projects: p.projects.map((item, i) =>
                                    i === idx ? { ...item, techStack: e.target.value } : item
                                  ),
                                }
                              : p
                          )
                        }
                        className={INPUT_CLASS}
                      />
                    </div>
                    <div className="flex justify-end">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() =>
                          setParsed((p) =>
                            p ? { ...p, projects: p.projects.filter((_, i) => i !== idx) } : p
                          )
                        }
                      >
                        Hapus
                      </Button>
                    </div>
                  </div>
                ))}
              </section>

              {/* Sertifikasi */}
              <section className="space-y-2">
                <h3 className="text-sm font-semibold text-slate-900">
                  Sertifikasi ({(parsed.certifications ?? []).length})
                </h3>
                {(parsed.certifications ?? []).map((cert, idx) => (
                  <div
                    key={idx}
                    className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-2"
                  >
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                      <input
                        aria-label={`Sertifikasi ${idx + 1} Nama`}
                        placeholder="Nama sertifikasi"
                        value={cert.name}
                        onChange={(e) =>
                          setParsed((p) =>
                            p
                              ? {
                                  ...p,
                                  certifications: (p.certifications ?? []).map((item, i) =>
                                    i === idx ? { ...item, name: e.target.value } : item
                                  ),
                                }
                              : p
                          )
                        }
                        className={INPUT_CLASS}
                      />
                      <input
                        aria-label={`Sertifikasi ${idx + 1} Penerbit`}
                        placeholder="Penerbit (opsional)"
                        value={cert.issuer}
                        onChange={(e) =>
                          setParsed((p) =>
                            p
                              ? {
                                  ...p,
                                  certifications: (p.certifications ?? []).map((item, i) =>
                                    i === idx ? { ...item, issuer: e.target.value } : item
                                  ),
                                }
                              : p
                          )
                        }
                        className={INPUT_CLASS}
                      />
                      <input
                        aria-label={`Sertifikasi ${idx + 1} Tanggal`}
                        placeholder="Tanggal (opsional)"
                        value={cert.issuedAt}
                        onChange={(e) =>
                          setParsed((p) =>
                            p
                              ? {
                                  ...p,
                                  certifications: (p.certifications ?? []).map((item, i) =>
                                    i === idx ? { ...item, issuedAt: e.target.value } : item
                                  ),
                                }
                              : p
                          )
                        }
                        className={INPUT_CLASS}
                      />
                    </div>
                    <div className="flex justify-end">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() =>
                          setParsed((p) =>
                            p
                              ? {
                                  ...p,
                                  certifications: (p.certifications ?? []).filter(
                                    (_, i) => i !== idx
                                  ),
                                }
                              : p
                          )
                        }
                      >
                        Hapus
                      </Button>
                    </div>
                  </div>
                ))}
              </section>

              {/* Skill */}
              <section className="space-y-2">
                <h3 className="text-sm font-semibold text-slate-900">
                  Skill ({parsed.skills.length})
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                  {parsed.skills.map((skill, idx) => (
                    <div
                      key={idx}
                      className="flex items-center gap-2 p-2 rounded-lg bg-slate-50 border border-slate-200"
                    >
                      <input
                        aria-label={`Skill ${idx + 1} Nama`}
                        value={skill.name}
                        onChange={(e) =>
                          setParsed((p) =>
                            p
                              ? {
                                  ...p,
                                  skills: p.skills.map((item, i) =>
                                    i === idx ? { ...item, name: e.target.value } : item
                                  ),
                                }
                              : p
                          )
                        }
                        className={INPUT_CLASS}
                      />
                      <select
                        aria-label={`Skill ${idx + 1} Level`}
                        value={skill.level}
                        onChange={(e) =>
                          setParsed((p) =>
                            p
                              ? {
                                  ...p,
                                  skills: p.skills.map((item, i) =>
                                    i === idx
                                      ? { ...item, level: e.target.value as SkillLevel }
                                      : item
                                  ),
                                }
                              : p
                          )
                        }
                        className="h-9 px-2 rounded-lg border border-slate-300 bg-white text-xs text-slate-900"
                      >
                        <option value="DASAR">Dasar</option>
                        <option value="MENENGAH">Menengah</option>
                        <option value="MAHIR">Mahir</option>
                      </select>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() =>
                          setParsed((p) =>
                            p ? { ...p, skills: p.skills.filter((_, i) => i !== idx) } : p
                          )
                        }
                      >
                        Hapus
                      </Button>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          ) : null}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-slate-200 flex items-center justify-end gap-2">
          <Button variant="ghost" onClick={resetAndClose} disabled={busy}>
            Batal
          </Button>
          {step === 'redact' ? (
            <Button variant="primary" onClick={() => void handleSendToAi()} disabled={busy}>
              {busy ? 'Memproses AI...' : 'Kirim ke AI'}
            </Button>
          ) : null}
          {step === 'review' ? (
            <Button variant="primary" onClick={() => void handleApply()} disabled={busy}>
              {busy ? 'Menyimpan...' : 'Simpan ke Profil'}
            </Button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
