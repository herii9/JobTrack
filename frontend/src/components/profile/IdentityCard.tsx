// Kartu identitas profil pengguna (padding 24px, avatar 64px, baris kontak berikon) dengan mode edit inline dan validasi wajib isi.

import { useEffect, useState } from 'react';
import { getProfileInitials } from '../../context/ProfileContext';
import type { ProfileIdentity } from '../../types/jobtrack';
import { Button } from '../ui/Button';

export interface IdentityCardProps {
  identity: ProfileIdentity;
  saving?: boolean;
  onSave: (input: ProfileIdentity) => Promise<void>;
}

const INPUT_CLASS =
  'w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-brand-line focus:border-brand';

export function IdentityCard({ identity, saving = false, onSave }: IdentityCardProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [form, setForm] = useState<ProfileIdentity>(identity);
  const [errors, setErrors] = useState<{ fullName?: string; email?: string }>({});

  useEffect(() => {
    setForm(identity);
    setErrors({});
  }, [identity]);

  function handleStartEdit() {
    setForm(identity);
    setErrors({});
    setIsEditing(true);
  }

  function handleCancel() {
    setForm(identity);
    setErrors({});
    setIsEditing(false);
  }

  async function handleSubmit() {
    const nextErrors: { fullName?: string; email?: string } = {};
    if (!form.fullName.trim()) nextErrors.fullName = 'Wajib diisi';
    if (!form.email.trim()) {
      nextErrors.email = 'Wajib diisi';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      nextErrors.email = 'Format email tidak valid';
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    await onSave({
      fullName: form.fullName.trim(),
      headline: form.headline.trim(),
      email: form.email.trim(),
      phone: form.phone.trim(),
      location: form.location.trim(),
      linkedinUrl: form.linkedinUrl.trim(),
      githubUrl: form.githubUrl.trim(),
      portfolioUrl: form.portfolioUrl.trim(),
      summary: form.summary.trim(),
    });
    setIsEditing(false);
  }

  const displayName = identity.fullName.trim() || 'Pengguna JobTrack';
  const initials = getProfileInitials(identity.fullName);

  return (
    <section className="bg-white border border-slate-200 rounded-lg p-6">
      {isEditing ? (
        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            void handleSubmit();
          }}
          className="space-y-4"
        >
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-base font-semibold text-slate-900">Edit Identitas</h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label htmlFor="id-fullname" className="block text-sm font-medium text-slate-700 mb-1.5">
                Nama Lengkap <span className="text-rose-600">*</span>
              </label>
              <input
                id="id-fullname"
                type="text"
                value={form.fullName}
                onChange={(e) => {
                  setForm((p) => ({ ...p, fullName: e.target.value }));
                  if (errors.fullName) setErrors((p) => ({ ...p, fullName: undefined }));
                }}
                className={`${INPUT_CLASS} ${errors.fullName ? 'border-rose-400 bg-rose-50/40' : ''}`}
              />
              {errors.fullName ? (
                <p className="mt-1 text-xs text-rose-700 flex items-center gap-1">
                  <i className="fa-solid fa-circle-exclamation" aria-hidden="true" />
                  {errors.fullName}
                </p>
              ) : null}
            </div>

            <div>
              <label htmlFor="id-headline" className="block text-sm font-medium text-slate-700 mb-1.5">
                Keterangan / Headline
              </label>
              <input
                id="id-headline"
                type="text"
                value={form.headline}
                onChange={(e) => setForm((p) => ({ ...p, headline: e.target.value }))}
                placeholder="Contoh: Fresh graduate Informatika"
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label htmlFor="id-email" className="block text-sm font-medium text-slate-700 mb-1.5">
                Email <span className="text-rose-600">*</span>
              </label>
              <input
                id="id-email"
                type="email"
                value={form.email}
                onChange={(e) => {
                  setForm((p) => ({ ...p, email: e.target.value }));
                  if (errors.email) setErrors((p) => ({ ...p, email: undefined }));
                }}
                className={`${INPUT_CLASS} ${errors.email ? 'border-rose-400 bg-rose-50/40' : ''}`}
              />
              {errors.email ? (
                <p className="mt-1 text-xs text-rose-700 flex items-center gap-1">
                  <i className="fa-solid fa-circle-exclamation" aria-hidden="true" />
                  {errors.email}
                </p>
              ) : null}
            </div>

            <div>
              <label htmlFor="id-phone" className="block text-sm font-medium text-slate-700 mb-1.5">
                Nomor Telepon
              </label>
              <input
                id="id-phone"
                type="text"
                value={form.phone}
                onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
                placeholder="Contoh: 0812-3456-7890"
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label htmlFor="id-location" className="block text-sm font-medium text-slate-700 mb-1.5">
                Lokasi
              </label>
              <input
                id="id-location"
                type="text"
                value={form.location}
                onChange={(e) => setForm((p) => ({ ...p, location: e.target.value }))}
                placeholder="Contoh: Bandung, Jawa Barat"
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label htmlFor="id-linkedin" className="block text-sm font-medium text-slate-700 mb-1.5">
                LinkedIn URL
              </label>
              <input
                id="id-linkedin"
                type="url"
                value={form.linkedinUrl}
                onChange={(e) => setForm((p) => ({ ...p, linkedinUrl: e.target.value }))}
                placeholder="https://linkedin.com/in/..."
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label htmlFor="id-github" className="block text-sm font-medium text-slate-700 mb-1.5">
                GitHub URL
              </label>
              <input
                id="id-github"
                type="url"
                value={form.githubUrl}
                onChange={(e) => setForm((p) => ({ ...p, githubUrl: e.target.value }))}
                placeholder="https://github.com/..."
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label htmlFor="id-portfolio" className="block text-sm font-medium text-slate-700 mb-1.5">
                Portofolio URL
              </label>
              <input
                id="id-portfolio"
                type="url"
                value={form.portfolioUrl}
                onChange={(e) => setForm((p) => ({ ...p, portfolioUrl: e.target.value }))}
                placeholder="https://..."
                className={INPUT_CLASS}
              />
            </div>
          </div>

          <div>
            <label htmlFor="id-summary" className="block text-sm font-medium text-slate-700 mb-1.5">
              Ringkasan Profil
            </label>
            <textarea
              id="id-summary"
              value={form.summary}
              onChange={(e) => setForm((p) => ({ ...p, summary: e.target.value }))}
              placeholder="Ringkasan singkat latar belakang dan fokus kariermu."
              className="w-full min-h-[96px] p-3 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-brand-line focus:border-brand"
            />
          </div>

          <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
            <Button variant="ghost" disabled={saving} onClick={handleCancel}>
              Batal
            </Button>
            <Button type="submit" variant="primary" disabled={saving}>
              {saving ? 'Menyimpan...' : 'Simpan Identitas'}
            </Button>
          </div>
        </form>
      ) : (
        <div className="flex flex-col sm:flex-row sm:items-start gap-5">
          <div
            className="w-16 h-16 rounded-full bg-brand-soft text-brand text-xl font-semibold flex items-center justify-center shrink-0"
            aria-hidden="true"
          >
            {initials}
          </div>

          <div className="flex-1 min-w-0">
            <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
              <div>
                <h2 className="text-xl font-semibold text-slate-900">{displayName}</h2>
                <p className="text-sm text-slate-500 mt-0.5">
                  {identity.headline || 'Belum ada keterangan profil'}
                </p>
              </div>
              <Button
                variant="secondary"
                size="sm"
                iconClass="fa-solid fa-pen"
                onClick={handleStartEdit}
              >
                Edit Identitas
              </Button>
            </div>

            <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm text-slate-600">
              {identity.email ? (
                <span className="inline-flex items-center gap-1.5">
                  <i className="fa-regular fa-envelope text-slate-400" aria-hidden="true" />
                  {identity.email}
                </span>
              ) : null}
              {identity.phone ? (
                <span className="inline-flex items-center gap-1.5">
                  <i className="fa-solid fa-phone text-slate-400 text-xs" aria-hidden="true" />
                  {identity.phone}
                </span>
              ) : null}
              {identity.location ? (
                <span className="inline-flex items-center gap-1.5">
                  <i className="fa-solid fa-location-dot text-slate-400 text-xs" aria-hidden="true" />
                  {identity.location}
                </span>
              ) : null}
            </div>

            {(identity.linkedinUrl || identity.githubUrl || identity.portfolioUrl) ? (
              <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1.5 text-xs">
                {identity.linkedinUrl ? (
                  <a
                    href={identity.linkedinUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-brand hover:underline inline-flex items-center gap-1"
                  >
                    <i className="fa-brands fa-linkedin" aria-hidden="true" />
                    LinkedIn
                  </a>
                ) : null}
                {identity.githubUrl ? (
                  <a
                    href={identity.githubUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-brand hover:underline inline-flex items-center gap-1"
                  >
                    <i className="fa-brands fa-github" aria-hidden="true" />
                    GitHub
                  </a>
                ) : null}
                {identity.portfolioUrl ? (
                  <a
                    href={identity.portfolioUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-brand hover:underline inline-flex items-center gap-1"
                  >
                    <i className="fa-solid fa-globe" aria-hidden="true" />
                    Portofolio
                  </a>
                ) : null}
              </div>
            ) : null}

            {identity.summary ? (
              <p className="mt-4 text-sm text-slate-700 leading-relaxed max-w-prose">
                {identity.summary}
              </p>
            ) : null}
          </div>
        </div>
      )}
    </section>
  );
}
