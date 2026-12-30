// Empat kartu bagian profil master (Pendidikan, Skill, Pengalaman & Magang, Proyek) dengan tambah, edit, dan hapus inline tanpa window.confirm.

import { useState } from 'react';
import type {
  CertificationInput,
  CertificationItem,
  EducationInput,
  EducationItem,
  ExperienceCategory,
  ExperienceInput,
  ExperienceItem,
  ProjectInput,
  ProjectItem,
  SkillInput,
  SkillItem,
  SkillLevel,
} from '../../types/jobtrack';
import { Button } from '../ui/Button';

export interface ProfileSectionsProps {
  educations: EducationItem[];
  skills: SkillItem[];
  experiences: ExperienceItem[];
  projects: ProjectItem[];
  certifications: CertificationItem[];
  onCreateEducation: (input: EducationInput) => Promise<void>;
  onUpdateEducation: (id: number, input: EducationInput) => Promise<void>;
  onDeleteEducation: (id: number) => Promise<void>;
  onCreateSkill: (input: SkillInput) => Promise<void>;
  onUpdateSkill: (id: number, input: SkillInput) => Promise<void>;
  onDeleteSkill: (id: number) => Promise<void>;
  onCreateExperience: (input: ExperienceInput) => Promise<void>;
  onUpdateExperience: (id: number, input: ExperienceInput) => Promise<void>;
  onDeleteExperience: (id: number) => Promise<void>;
  onCreateProject: (input: ProjectInput) => Promise<void>;
  onUpdateProject: (id: number, input: ProjectInput) => Promise<void>;
  onDeleteProject: (id: number) => Promise<void>;
  onCreateCertification: (input: CertificationInput) => Promise<void>;
  onUpdateCertification: (id: number, input: CertificationInput) => Promise<void>;
  onDeleteCertification: (id: number) => Promise<void>;
}

const INPUT_CLASS =
  'w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-brand-line focus:border-brand';

const SKILL_LEVEL_LABELS: Record<SkillLevel, { label: string; className: string }> = {
  DASAR: { label: 'Dasar', className: 'bg-slate-100 text-slate-700' },
  MENENGAH: { label: 'Menengah', className: 'bg-sky-50 text-sky-800' },
  MAHIR: { label: 'Mahir', className: 'bg-emerald-50 text-emerald-800' },
};

const EXPERIENCE_CATEGORY_LABELS: Record<
  ExperienceCategory,
  { label: string; className: string }
> = {
  KERJA: { label: 'Pekerjaan / Magang', className: 'bg-slate-100 text-slate-700' },
  ORGANISASI: { label: 'Organisasi', className: 'bg-violet-50 text-violet-800' },
  PELATIHAN: { label: 'Pelatihan', className: 'bg-amber-50 text-amber-800' },
};

/** Tombol hapus 2 langkah inline untuk menggantikan window.confirm() sesuai panduan design.md. */
function InlineDeleteButton({ onConfirm }: { onConfirm: () => Promise<void> }) {
  const [confirming, setConfirming] = useState(false);

  if (confirming) {
    return (
      <span className="inline-flex items-center gap-1">
        <span className="text-xs text-slate-500 mr-1">Hapus?</span>
        <Button
          variant="destructive"
          size="sm"
          onClick={async () => {
            await onConfirm();
            setConfirming(false);
          }}
        >
          Ya, Hapus
        </Button>
        <Button variant="ghost" size="sm" onClick={() => setConfirming(false)}>
          Batal
        </Button>
      </span>
    );
  }

  return (
    <Button variant="destructive" size="sm" onClick={() => setConfirming(true)}>
      Hapus
    </Button>
  );
}

export function ProfileSections({
  educations,
  skills,
  experiences,
  projects,
  certifications,
  onCreateEducation,
  onUpdateEducation,
  onDeleteEducation,
  onCreateSkill,
  onUpdateSkill,
  onDeleteSkill,
  onCreateExperience,
  onUpdateExperience,
  onDeleteExperience,
  onCreateProject,
  onUpdateProject,
  onDeleteProject,
  onCreateCertification,
  onUpdateCertification,
  onDeleteCertification,
}: ProfileSectionsProps) {
  // State form Pendidikan
  const [eduMode, setEduMode] = useState<'closed' | 'new' | number>('closed');
  const [eduForm, setEduForm] = useState<EducationInput>({
    institution: '',
    degree: 'S1',
    major: '',
    startYear: 2021,
    graduationYear: 2025,
    gpa: '',
  });

  // State form Skill
  const [skillMode, setSkillMode] = useState<'closed' | 'new' | number>('closed');
  const [skillForm, setSkillForm] = useState<SkillInput>({ name: '', level: 'MENENGAH' });

  // State form Pengalaman
  const [expMode, setExpMode] = useState<'closed' | 'new' | number>('closed');
  const [expForm, setExpForm] = useState<ExperienceInput>({
    role: '',
    company: '',
    period: '',
    description: '',
    category: 'KERJA',
  });

  // State form Proyek
  const [projMode, setProjMode] = useState<'closed' | 'new' | number>('closed');
  const [projForm, setProjForm] = useState<ProjectInput>({
    name: '',
    techStack: '',
    description: '',
    url: '',
    period: '',
  });

  // State form Sertifikasi
  const [certMode, setCertMode] = useState<'closed' | 'new' | number>('closed');
  const [certForm, setCertForm] = useState<CertificationInput>({
    name: '',
    issuer: '',
    issuedAt: '',
  });

  async function saveEducation() {
    if (!eduForm.institution.trim() || !eduForm.major.trim()) return;
    if (eduMode === 'new') await onCreateEducation(eduForm);
    else if (typeof eduMode === 'number') await onUpdateEducation(eduMode, eduForm);
    setEduMode('closed');
  }

  async function saveSkill() {
    if (!skillForm.name.trim()) return;
    const payload = { ...skillForm, name: skillForm.name.trim() };
    if (skillMode === 'new') await onCreateSkill(payload);
    else if (typeof skillMode === 'number') await onUpdateSkill(skillMode, payload);
    setSkillMode('closed');
  }

  async function saveExperience() {
    if (!expForm.role.trim() || !expForm.company.trim()) return;
    if (expMode === 'new') await onCreateExperience(expForm);
    else if (typeof expMode === 'number') await onUpdateExperience(expMode, expForm);
    setExpMode('closed');
  }

  async function saveProject() {
    if (!projForm.name.trim()) return;
    if (projMode === 'new') await onCreateProject(projForm);
    else if (typeof projMode === 'number') await onUpdateProject(projMode, projForm);
    setProjMode('closed');
  }

  async function saveCertification() {
    if (!certForm.name.trim()) return;
    const payload: CertificationInput = {
      name: certForm.name.trim(),
      issuer: certForm.issuer.trim(),
      issuedAt: certForm.issuedAt.trim(),
    };
    if (certMode === 'new') await onCreateCertification(payload);
    else if (typeof certMode === 'number') await onUpdateCertification(certMode, payload);
    setCertMode('closed');
  }

  return (
    <div className="space-y-6">
      {/* Pendidikan */}
      <section className="bg-white border border-slate-200 rounded-lg p-5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Pendidikan</h2>
            <p className="text-sm text-slate-500">Riwayat pendidikan formal.</p>
          </div>
          <Button
            variant="secondary"
            size="sm"
            iconClass="fa-solid fa-plus"
            onClick={() => {
              setEduForm({
                institution: '',
                degree: 'S1',
                major: '',
                startYear: 2021,
                graduationYear: 2025,
                gpa: '',
              });
              setEduMode('new');
            }}
          >
            Tambah Pendidikan
          </Button>
        </div>

        {eduMode !== 'closed' ? (
          <div className="mt-4 p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <input
                aria-label="Institusi"
                type="text"
                value={eduForm.institution}
                onChange={(e) => setEduForm((p) => ({ ...p, institution: e.target.value }))}
                placeholder="Nama universitas"
                className={INPUT_CLASS}
              />
              <input
                aria-label="Jurusan"
                type="text"
                value={eduForm.major}
                onChange={(e) => setEduForm((p) => ({ ...p, major: e.target.value }))}
                placeholder="Jurusan (contoh: Informatika)"
                className={INPUT_CLASS}
              />
              <input
                aria-label="Jenjang"
                type="text"
                value={eduForm.degree}
                onChange={(e) => setEduForm((p) => ({ ...p, degree: e.target.value }))}
                placeholder="Jenjang (contoh: S1)"
                className={INPUT_CLASS}
              />
              <input
                aria-label="IPK"
                type="text"
                value={eduForm.gpa}
                onChange={(e) => setEduForm((p) => ({ ...p, gpa: e.target.value }))}
                placeholder="IPK (contoh: 3.68)"
                className={INPUT_CLASS}
              />
              <input
                aria-label="Tahun Masuk"
                type="number"
                value={eduForm.startYear > 0 ? eduForm.startYear : ''}
                onChange={(e) =>
                  setEduForm((p) => ({ ...p, startYear: Number(e.target.value) || 0 }))
                }
                placeholder="Tahun masuk"
                className={INPUT_CLASS}
              />
              <input
                aria-label="Tahun Lulus"
                type="number"
                value={eduForm.graduationYear > 0 ? eduForm.graduationYear : ''}
                onChange={(e) =>
                  setEduForm((p) => ({ ...p, graduationYear: Number(e.target.value) || 0 }))
                }
                placeholder="Tahun lulus"
                className={INPUT_CLASS}
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="ghost" size="sm" onClick={() => setEduMode('closed')}>
                Batal
              </Button>
              <Button variant="primary" size="sm" onClick={() => void saveEducation()}>
                Simpan Pendidikan
              </Button>
            </div>
          </div>
        ) : null}

        <div className="mt-4 divide-y divide-slate-100">
          {educations.length === 0 ? (
            <p className="text-sm text-slate-500 py-2">Belum ada data pendidikan.</p>
          ) : (
            educations.map((item) => (
              <div
                key={item.id}
                className="py-3 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2"
              >
                <div>
                  <p className="text-sm font-semibold text-slate-900">{item.institution}</p>
                  <p className="text-sm text-slate-600">
                    {item.degree} {item.major}
                    {item.startYear > 0 && item.graduationYear > 0
                      ? ` · ${item.startYear}–${item.graduationYear}`
                      : item.startYear > 0
                        ? ` · ${item.startYear}`
                        : item.graduationYear > 0
                          ? ` · ${item.graduationYear}`
                          : ''}
                    {item.gpa ? ` · IPK ${item.gpa}` : ''}
                  </p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setEduForm({
                        institution: item.institution,
                        degree: item.degree,
                        major: item.major,
                        startYear: item.startYear,
                        graduationYear: item.graduationYear,
                        gpa: item.gpa,
                      });
                      setEduMode(item.id);
                    }}
                  >
                    Edit
                  </Button>
                  <InlineDeleteButton onConfirm={() => onDeleteEducation(item.id)} />
                </div>
              </div>
            ))
          )}
        </div>
      </section>

      {/* Skill */}
      <section className="bg-white border border-slate-200 rounded-lg p-5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Skill</h2>
            <p className="text-sm text-slate-500">
              Keahlian teknis dan tingkat penguasaan sebagai acuan jujur CV.
            </p>
          </div>
          <Button
            variant="secondary"
            size="sm"
            iconClass="fa-solid fa-plus"
            onClick={() => {
              setSkillForm({ name: '', level: 'MENENGAH' });
              setSkillMode('new');
            }}
          >
            Tambah Skill
          </Button>
        </div>

        {skillMode !== 'closed' ? (
          <div className="mt-4 p-4 rounded-lg bg-slate-50 border border-slate-200 flex flex-col sm:flex-row gap-3 items-end">
            <div className="flex-1 w-full">
              <label htmlFor="skill-name" className="block text-xs font-medium text-slate-700 mb-1">
                Nama Skill
              </label>
              <input
                id="skill-name"
                type="text"
                value={skillForm.name}
                onChange={(e) => setSkillForm((p) => ({ ...p, name: e.target.value }))}
                placeholder="Contoh: Docker"
                className={INPUT_CLASS}
              />
            </div>
            <div className="w-full sm:w-44">
              <label htmlFor="skill-level" className="block text-xs font-medium text-slate-700 mb-1">
                Tingkat Skill
              </label>
              <select
                id="skill-level"
                value={skillForm.level}
                onChange={(e) =>
                  setSkillForm((p) => ({ ...p, level: e.target.value as SkillLevel }))
                }
                className={INPUT_CLASS}
              >
                <option value="DASAR">Dasar</option>
                <option value="MENENGAH">Menengah</option>
                <option value="MAHIR">Mahir</option>
              </select>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <Button variant="ghost" size="sm" onClick={() => setSkillMode('closed')}>
                Batal
              </Button>
              <Button variant="primary" size="sm" onClick={() => void saveSkill()}>
                Simpan Skill
              </Button>
            </div>
          </div>
        ) : null}

        <div className="mt-4 divide-y divide-slate-100">
          {skills.length === 0 ? (
            <p className="text-sm text-slate-500 py-2">Belum ada skill ditambahkan.</p>
          ) : (
            skills.map((item) => {
              const badge = SKILL_LEVEL_LABELS[item.level];
              return (
                <div
                  key={item.id}
                  data-testid={`skill-item-${item.id}`}
                  className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="text-sm font-medium text-slate-900 truncate">
                      {item.name}
                    </span>
                    <span
                      className={`inline-flex items-center h-6 px-2 rounded-md text-xs font-medium shrink-0 ${badge.className}`}
                    >
                      {badge.label}
                    </span>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setSkillForm({ name: item.name, level: item.level });
                        setSkillMode(item.id);
                      }}
                    >
                      Edit
                    </Button>
                    <InlineDeleteButton onConfirm={() => onDeleteSkill(item.id)} />
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>

      {/* Pengalaman & Magang */}
      <section className="bg-white border border-slate-200 rounded-lg p-5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Pengalaman &amp; Magang</h2>
            <p className="text-sm text-slate-500">Pengalaman kerja, magang, atau organisasi.</p>
          </div>
          <Button
            variant="secondary"
            size="sm"
            iconClass="fa-solid fa-plus"
            onClick={() => {
              setExpForm({ role: '', company: '', period: '', description: '', category: 'KERJA' });
              setExpMode('new');
            }}
          >
            Tambah Pengalaman
          </Button>
        </div>

        {expMode !== 'closed' ? (
          <div className="mt-4 p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
              <input
                aria-label="Peran"
                type="text"
                value={expForm.role}
                onChange={(e) => setExpForm((p) => ({ ...p, role: e.target.value }))}
                placeholder="Posisi / peran"
                className={INPUT_CLASS}
              />
              <input
                aria-label="Perusahaan"
                type="text"
                value={expForm.company}
                onChange={(e) => setExpForm((p) => ({ ...p, company: e.target.value }))}
                placeholder="Nama perusahaan / instansi"
                className={INPUT_CLASS}
              />
              <input
                aria-label="Periode"
                type="text"
                value={expForm.period}
                onChange={(e) => setExpForm((p) => ({ ...p, period: e.target.value }))}
                placeholder="Contoh: Jun–Des 2024"
                className={INPUT_CLASS}
              />
              <select
                aria-label="Kategori Pengalaman"
                value={expForm.category}
                onChange={(e) =>
                  setExpForm((p) => ({ ...p, category: e.target.value as ExperienceCategory }))
                }
                className={INPUT_CLASS}
              >
                <option value="KERJA">Pekerjaan / Magang</option>
                <option value="ORGANISASI">Organisasi</option>
                <option value="PELATIHAN">Pelatihan</option>
              </select>
            </div>
            <textarea
              aria-label="Deskripsi Pengalaman"
              value={expForm.description}
              onChange={(e) => setExpForm((p) => ({ ...p, description: e.target.value }))}
              placeholder="Ringkasan tanggung jawab dan hasil utama."
              className="w-full min-h-[96px] p-3 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-brand-line focus:border-brand"
            />
            <div className="flex justify-end gap-2">
              <Button variant="ghost" size="sm" onClick={() => setExpMode('closed')}>
                Batal
              </Button>
              <Button variant="primary" size="sm" onClick={() => void saveExperience()}>
                Simpan Pengalaman
              </Button>
            </div>
          </div>
        ) : null}

        <div className="mt-4 divide-y divide-slate-100">
          {experiences.length === 0 ? (
            <p className="text-sm text-slate-500 py-2">Belum ada pengalaman atau magang.</p>
          ) : (
            experiences.map((item) => {
              const categoryMeta =
                EXPERIENCE_CATEGORY_LABELS[item.category ?? 'KERJA'] ??
                EXPERIENCE_CATEGORY_LABELS.KERJA;
              return (
                <div
                  key={item.id}
                  data-testid={`experience-item-${item.id}`}
                  className="py-3 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-semibold text-slate-900">
                        {item.role} · {item.company}
                      </p>
                      <span
                        className={`inline-flex items-center h-5 px-2 rounded-md text-xs font-medium shrink-0 ${categoryMeta.className}`}
                      >
                        {categoryMeta.label}
                      </span>
                    </div>
                    {item.period ? (
                      <p className="text-xs text-slate-500 mt-0.5">{item.period}</p>
                    ) : null}
                    <p className="text-sm text-slate-700 mt-1.5 max-w-prose">
                      {item.description}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setExpForm({
                          role: item.role,
                          company: item.company,
                          period: item.period,
                          description: item.description,
                          category: item.category ?? 'KERJA',
                        });
                        setExpMode(item.id);
                      }}
                    >
                      Edit
                    </Button>
                    <InlineDeleteButton onConfirm={() => onDeleteExperience(item.id)} />
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>

      {/* Proyek */}
      <section className="bg-white border border-slate-200 rounded-lg p-5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Proyek</h2>
            <p className="text-sm text-slate-500">Proyek pribadi, kuliah, atau tugas akhir.</p>
          </div>
          <Button
            variant="secondary"
            size="sm"
            iconClass="fa-solid fa-plus"
            onClick={() => {
              setProjForm({ name: '', techStack: '', description: '', url: '', period: '' });
              setProjMode('new');
            }}
          >
            Tambah Proyek
          </Button>
        </div>

        {projMode !== 'closed' ? (
          <div className="mt-4 p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <input
                aria-label="Nama Proyek"
                type="text"
                value={projForm.name}
                onChange={(e) => setProjForm((p) => ({ ...p, name: e.target.value }))}
                placeholder="Nama proyek"
                className={INPUT_CLASS}
              />
              <input
                aria-label="Periode Proyek"
                type="text"
                value={projForm.period}
                onChange={(e) => setProjForm((p) => ({ ...p, period: e.target.value }))}
                placeholder="Periode (opsional, contoh: Agu 2025 – Jun 2026)"
                className={INPUT_CLASS}
              />
              <input
                aria-label="Tech Stack"
                type="text"
                value={projForm.techStack}
                onChange={(e) => setProjForm((p) => ({ ...p, techStack: e.target.value }))}
                placeholder="Contoh: React, Node.js, JWT"
                className={INPUT_CLASS}
              />
            </div>
            <input
              aria-label="Tautan Proyek"
              type="url"
              value={projForm.url}
              onChange={(e) => setProjForm((p) => ({ ...p, url: e.target.value }))}
              placeholder="https://github.com/..."
              className={INPUT_CLASS}
            />
            <textarea
              aria-label="Deskripsi Proyek"
              value={projForm.description}
              onChange={(e) => setProjForm((p) => ({ ...p, description: e.target.value }))}
              placeholder="Ringkasan fitur dan kontribusi."
              className="w-full min-h-[96px] p-3 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-brand-line focus:border-brand"
            />
            <div className="flex justify-end gap-2">
              <Button variant="ghost" size="sm" onClick={() => setProjMode('closed')}>
                Batal
              </Button>
              <Button variant="primary" size="sm" onClick={() => void saveProject()}>
                Simpan Proyek
              </Button>
            </div>
          </div>
        ) : null}

        <div className="mt-4 divide-y divide-slate-100">
          {projects.length === 0 ? (
            <p className="text-sm text-slate-500 py-2">Belum ada proyek ditambahkan.</p>
          ) : (
            projects.map((item) => {
              const metaParts = [item.period?.trim() ?? '', item.techStack.trim()].filter(Boolean);
              return (
                <div
                  key={item.id}
                  data-testid={`project-item-${item.id}`}
                  className="py-3 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900">{item.name}</p>
                    {metaParts.length > 0 ? (
                      <p className="text-xs text-slate-500 mt-0.5">{metaParts.join(' · ')}</p>
                    ) : null}
                    <p className="text-sm text-slate-700 mt-1.5 max-w-prose">
                      {item.description}
                    </p>
                    {item.url ? (
                      <a
                        href={item.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs text-brand hover:underline inline-flex items-center gap-1 mt-1"
                      >
                        {item.url}
                        <i
                          className="fa-solid fa-arrow-up-right-from-square text-[10px]"
                          aria-hidden="true"
                        />
                      </a>
                    ) : null}
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setProjForm({
                          name: item.name,
                          techStack: item.techStack,
                          description: item.description,
                          url: item.url,
                          period: item.period ?? '',
                        });
                        setProjMode(item.id);
                      }}
                    >
                      Edit
                    </Button>
                    <InlineDeleteButton onConfirm={() => onDeleteProject(item.id)} />
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>

      {/* Sertifikasi */}
      <section className="bg-white border border-slate-200 rounded-lg p-5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Sertifikasi</h2>
            <p className="text-sm text-slate-500">Sertifikat kompetensi atau pelatihan.</p>
          </div>
          <Button
            variant="secondary"
            size="sm"
            iconClass="fa-solid fa-plus"
            onClick={() => {
              setCertForm({ name: '', issuer: '', issuedAt: '' });
              setCertMode('new');
            }}
          >
            Tambah Sertifikasi
          </Button>
        </div>

        {certMode !== 'closed' ? (
          <div className="mt-4 p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <input
                aria-label="Nama Sertifikasi"
                type="text"
                value={certForm.name}
                onChange={(e) => setCertForm((p) => ({ ...p, name: e.target.value }))}
                placeholder="Nama sertifikasi (contoh: BNSP Junior Web Developer)"
                className={INPUT_CLASS}
              />
              <input
                aria-label="Penerbit Sertifikasi"
                type="text"
                value={certForm.issuer}
                onChange={(e) => setCertForm((p) => ({ ...p, issuer: e.target.value }))}
                placeholder="Penerbit (opsional)"
                className={INPUT_CLASS}
              />
              <input
                aria-label="Tanggal Sertifikasi"
                type="text"
                value={certForm.issuedAt}
                onChange={(e) => setCertForm((p) => ({ ...p, issuedAt: e.target.value }))}
                placeholder="Tanggal (contoh: Mei 2026)"
                className={INPUT_CLASS}
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="ghost" size="sm" onClick={() => setCertMode('closed')}>
                Batal
              </Button>
              <Button variant="primary" size="sm" onClick={() => void saveCertification()}>
                Simpan Sertifikasi
              </Button>
            </div>
          </div>
        ) : null}

        <div className="mt-4 divide-y divide-slate-100">
          {certifications.length === 0 ? (
            <p className="text-sm text-slate-500 py-2">Belum ada data sertifikasi.</p>
          ) : (
            certifications.map((item) => {
              const metaParts = [item.issuer.trim(), item.issuedAt.trim()].filter(Boolean);
              return (
                <div
                  key={item.id}
                  data-testid={`certification-item-${item.id}`}
                  className="py-3 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2"
                >
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{item.name}</p>
                    {metaParts.length > 0 ? (
                      <p className="text-sm text-slate-600">{metaParts.join(' · ')}</p>
                    ) : null}
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setCertForm({
                          name: item.name,
                          issuer: item.issuer,
                          issuedAt: item.issuedAt,
                        });
                        setCertMode(item.id);
                      }}
                    >
                      Edit
                    </Button>
                    <InlineDeleteButton onConfirm={() => onDeleteCertification(item.id)} />
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>
    </div>
  );
}
