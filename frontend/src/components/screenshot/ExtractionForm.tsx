// Form hasil ekstraksi screenshot lowongan lengkap dengan indikator keyakinan AI, penanda Perlu dicek, dan validasi wajib isi.

import { useEffect, useState } from 'react';
import type {
  ApplyMethod,
  ConfirmScreenshotJobInput,
  ScreenshotFieldConfidence,
  WorkType,
} from '../../types/jobtrack';
import { Button } from '../ui/Button';

export interface ExtractionFormValues {
  title: string;
  company: string;
  location: string;
  workType: WorkType;
  applyMethod: ApplyMethod;
  applyTarget: string;
  subjectFormat: string;
  salaryRange: string;
  deadline: string;
  description: string;
  requirementsText: string;
}

export interface ExtractionFormProps {
  uploadIds: number[];
  initialValues: ExtractionFormValues;
  confidence: Record<string, ScreenshotFieldConfidence>;
  highlightEmptyRequired?: boolean;
  submitting?: boolean;
  onCancel: () => void;
  onSubmit: (
    input: ConfirmScreenshotJobInput,
    nextStep: 'tracker' | 'saran'
  ) => Promise<void>;
}

type FieldKey = keyof ExtractionFormValues;

export const EMPTY_EXTRACTION_VALUES: ExtractionFormValues = {
  title: '',
  company: '',
  location: '',
  workType: 'ONSITE',
  applyMethod: 'EMAIL',
  applyTarget: '',
  subjectFormat: '',
  salaryRange: '',
  deadline: '',
  description: '',
  requirementsText: '',
};

const REQUIRED_FIELDS: ReadonlyArray<FieldKey> = ['title', 'company', 'applyTarget'];

const BASE_INPUT_CLASS =
  'w-full h-10 px-3 rounded-lg border text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-brand-line focus:border-brand';

export function ExtractionForm({
  uploadIds,
  initialValues,
  confidence,
  highlightEmptyRequired = false,
  submitting = false,
  onCancel,
  onSubmit,
}: ExtractionFormProps) {
  const [values, setValues] = useState<ExtractionFormValues>(initialValues);
  const [editedFields, setEditedFields] = useState<Record<string, boolean>>({});
  const [errors, setErrors] = useState<Partial<Record<FieldKey, string>>>({});

  // Sinkronkan ulang form saat hasil ekstraksi baru masuk atau pengguna mereset form.
  useEffect(() => {
    setValues(initialValues);
    setEditedFields({});
    setErrors({});
  }, [initialValues]);

  function updateField<K extends FieldKey>(key: K, value: ExtractionFormValues[K]) {
    setValues((prev) => ({ ...prev, [key]: value }));
    setEditedFields((prev) => ({ ...prev, [key]: true }));
    if (errors[key]) {
      setErrors((prev) => ({ ...prev, [key]: undefined }));
    }
  }

  function validate(): boolean {
    const nextErrors: Partial<Record<FieldKey, string>> = {};
    for (const key of REQUIRED_FIELDS) {
      if (!values[key].trim()) {
        nextErrors[key] = 'Wajib diisi';
      }
    }
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  }

  async function handleSave(nextStep: 'tracker' | 'saran') {
    if (submitting || !validate()) return;
    const requirements = values.requirementsText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);

    await onSubmit(
      {
        uploadIds,
        title: values.title.trim(),
        company: values.company.trim(),
        location: values.location.trim(),
        workType: values.workType,
        applyMethod: values.applyMethod,
        applyTarget: values.applyTarget.trim(),
        subjectFormat:
          values.applyMethod === 'EMAIL' ? values.subjectFormat.trim() || undefined : undefined,
        salaryRange: values.salaryRange.trim() || undefined,
        deadline: values.deadline || undefined,
        description: values.description.trim(),
        requirements,
        saveToTracker: true,
      },
      nextStep
    );
  }

  function getFieldStateClass(key: FieldKey): string {
    const isRequiredEmpty =
      highlightEmptyRequired && REQUIRED_FIELDS.includes(key) && !values[key].trim();
    if (errors[key] || isRequiredEmpty) {
      return 'border-rose-400 bg-rose-50/40';
    }
    const conf = confidence[key];
    if (conf?.needsReview && !editedFields[key]) {
      return 'border-amber-300 bg-amber-50/40';
    }
    return 'border-slate-300 bg-white';
  }

  function renderConfidenceBadge(key: FieldKey) {
    const conf = confidence[key];
    if (!conf) return null;
    if (conf.needsReview && !editedFields[key]) {
      return (
        <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 text-xs font-medium">
          <i className="fa-solid fa-triangle-exclamation mr-1" aria-hidden="true" />
          Perlu dicek
        </span>
      );
    }
    if (!conf.needsReview) {
      return (
        <span className="text-xs font-medium text-emerald-700">AI {conf.score}%</span>
      );
    }
    return null;
  }

  function renderError(key: FieldKey) {
    if (!errors[key]) return null;
    return (
      <p className="mt-1 text-xs text-rose-700 flex items-center gap-1">
        <i className="fa-solid fa-circle-exclamation" aria-hidden="true" />
        {errors[key]}
      </p>
    );
  }

  const isEmail = values.applyMethod === 'EMAIL';

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        void handleSave('saran');
      }}
      className="bg-white border border-slate-200 rounded-lg p-5 space-y-5"
    >
      <div>
        <h2 className="text-base font-semibold text-slate-900">Detail lowongan</h2>
        <p className="text-sm text-slate-500 mt-0.5">
          Periksa dan koreksi hasil pembacaan sebelum menyimpan ke Tracker.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <label htmlFor="ext-title" className="text-sm font-medium text-slate-700">
              Posisi <span className="text-rose-600">*</span>
            </label>
            {renderConfidenceBadge('title')}
          </div>
          <input
            id="ext-title"
            type="text"
            value={values.title}
            onChange={(e) => updateField('title', e.target.value)}
            placeholder="Contoh: Frontend Developer (React)"
            className={`${BASE_INPUT_CLASS} ${getFieldStateClass('title')}`}
          />
          {renderError('title')}
        </div>

        <div>
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <label htmlFor="ext-company" className="text-sm font-medium text-slate-700">
              Perusahaan <span className="text-rose-600">*</span>
            </label>
            {renderConfidenceBadge('company')}
          </div>
          <input
            id="ext-company"
            type="text"
            value={values.company}
            onChange={(e) => updateField('company', e.target.value)}
            placeholder="Contoh: PT Mitra Data Nusantara"
            className={`${BASE_INPUT_CLASS} ${getFieldStateClass('company')}`}
          />
          {renderError('company')}
        </div>

        <div>
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <label htmlFor="ext-location" className="text-sm font-medium text-slate-700">
              Lokasi
            </label>
            {renderConfidenceBadge('location')}
          </div>
          <input
            id="ext-location"
            type="text"
            value={values.location}
            onChange={(e) => updateField('location', e.target.value)}
            placeholder="Contoh: Jakarta Selatan"
            className={`${BASE_INPUT_CLASS} ${getFieldStateClass('location')}`}
          />
        </div>

        <div>
          <label
            htmlFor="ext-worktype"
            className="block text-sm font-medium text-slate-700 mb-1.5"
          >
            Tipe Kerja
          </label>
          <select
            id="ext-worktype"
            value={values.workType}
            onChange={(e) => updateField('workType', e.target.value as WorkType)}
            className={`${BASE_INPUT_CLASS} border-slate-300 bg-white`}
          >
            <option value="ONSITE">Onsite</option>
            <option value="HYBRID">Hybrid</option>
            <option value="REMOTE">Remote</option>
          </select>
        </div>

        <div>
          <label
            htmlFor="ext-applymethod"
            className="block text-sm font-medium text-slate-700 mb-1.5"
          >
            Cara Melamar
          </label>
          <select
            id="ext-applymethod"
            value={values.applyMethod}
            onChange={(e) => updateField('applyMethod', e.target.value as ApplyMethod)}
            className={`${BASE_INPUT_CLASS} border-slate-300 bg-white`}
          >
            <option value="EMAIL">Email</option>
            <option value="PORTAL">Portal</option>
          </select>
        </div>

        <div>
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <label htmlFor="ext-applytarget" className="text-sm font-medium text-slate-700">
              {isEmail ? 'Alamat Email Lamaran' : 'Link Portal Lamaran'}{' '}
              <span className="text-rose-600">*</span>
            </label>
            {renderConfidenceBadge('applyTarget')}
          </div>
          <input
            id="ext-applytarget"
            type={isEmail ? 'email' : 'url'}
            value={values.applyTarget}
            onChange={(e) => updateField('applyTarget', e.target.value)}
            placeholder={
              isEmail
                ? 'Contoh: hr@perusahaan.co.id'
                : 'Contoh: https://karir.perusahaan.id/lowongan'
            }
            className={`${BASE_INPUT_CLASS} ${getFieldStateClass('applyTarget')}`}
          />
          {renderError('applyTarget')}
        </div>

        {isEmail ? (
          <div className="md:col-span-2">
            <label
              htmlFor="ext-subjectformat"
              className="block text-sm font-medium text-slate-700 mb-1.5"
            >
              Format Subjek Email (opsional)
            </label>
            <input
              id="ext-subjectformat"
              type="text"
              value={values.subjectFormat}
              onChange={(e) => updateField('subjectFormat', e.target.value)}
              placeholder="Contoh: Lamaran_Frontend_NamaLengkap"
              className={`${BASE_INPUT_CLASS} border-slate-300 bg-white`}
            />
          </div>
        ) : null}

        <div>
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <label htmlFor="ext-salary" className="text-sm font-medium text-slate-700">
              Rentang Gaji
            </label>
            {renderConfidenceBadge('salaryRange')}
          </div>
          <input
            id="ext-salary"
            type="text"
            value={values.salaryRange}
            onChange={(e) => updateField('salaryRange', e.target.value)}
            placeholder="Contoh: Rp 8.000.000 – Rp 12.000.000 / bulan"
            className={`${BASE_INPUT_CLASS} ${getFieldStateClass('salaryRange')}`}
          />
        </div>

        <div>
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <label htmlFor="ext-deadline" className="text-sm font-medium text-slate-700">
              Batas Lamaran / Deadline
            </label>
            {renderConfidenceBadge('deadline')}
          </div>
          <input
            id="ext-deadline"
            type="date"
            value={values.deadline}
            onChange={(e) => updateField('deadline', e.target.value)}
            className={`${BASE_INPUT_CLASS} ${getFieldStateClass('deadline')}`}
          />
        </div>
      </div>

      <div>
        <label
          htmlFor="ext-description"
          className="block text-sm font-medium text-slate-700 mb-1.5"
        >
          Deskripsi Pekerjaan
        </label>
        <textarea
          id="ext-description"
          value={values.description}
          onChange={(e) => updateField('description', e.target.value)}
          placeholder="Ringkasan tanggung jawab dan peran pekerjaan."
          className="w-full min-h-[96px] p-3 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-brand-line focus:border-brand"
        />
      </div>

      <div>
        <label
          htmlFor="ext-requirements"
          className="block text-sm font-medium text-slate-700 mb-1.5"
        >
          Persyaratan (satu syarat per baris)
        </label>
        <textarea
          id="ext-requirements"
          value={values.requirementsText}
          onChange={(e) => updateField('requirementsText', e.target.value)}
          placeholder={'React\nTypeScript\nGit'}
          className="w-full min-h-[96px] p-3 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-brand-line focus:border-brand"
        />
      </div>

      <div className="pt-4 border-t border-slate-200 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2">
        <Button variant="ghost" disabled={submitting} onClick={onCancel}>
          Batal
        </Button>
        <Button
          variant="secondary"
          disabled={submitting}
          onClick={() => void handleSave('tracker')}
          data-action="save-tracker"
        >
          Simpan ke Tracker
        </Button>
        <Button
          variant="primary"
          disabled={submitting}
          onClick={() => void handleSave('saran')}
          data-action="save-review"
        >
          Simpan &amp; Tinjau Saran
        </Button>
      </div>
    </form>
  );
}
