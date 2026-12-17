export type ApplicationStatus =
  | 'DISIMPAN'
  | 'DISIAPKAN'
  | 'TERKIRIM'
  | 'INTERVIEW'
  | 'DITERIMA'
  | 'DITOLAK';

export type NavKey =
  | 'dashboard'
  | 'cari'
  | 'screenshot'
  | 'tracker'
  | 'profil'
  | 'pengaturan';

export interface StatusMeta {
  value: ApplicationStatus;
  label: string;
  pillBg: string;
  pillText: string;
  dotClass: string;
}

export const STATUS_ORDER: readonly ApplicationStatus[] = [
  'DISIMPAN',
  'DISIAPKAN',
  'TERKIRIM',
  'INTERVIEW',
  'DITERIMA',
  'DITOLAK',
] as const;

export const STATUS_META: Record<ApplicationStatus, StatusMeta> = {
  DISIMPAN: {
    value: 'DISIMPAN',
    label: 'Disimpan',
    pillBg: 'bg-slate-100',
    pillText: 'text-slate-700',
    dotClass: 'bg-slate-400',
  },
  DISIAPKAN: {
    value: 'DISIAPKAN',
    label: 'Disiapkan',
    pillBg: 'bg-amber-50',
    pillText: 'text-amber-800',
    dotClass: 'bg-amber-500',
  },
  TERKIRIM: {
    value: 'TERKIRIM',
    label: 'Terkirim',
    pillBg: 'bg-sky-50',
    pillText: 'text-sky-800',
    dotClass: 'bg-sky-500',
  },
  INTERVIEW: {
    value: 'INTERVIEW',
    label: 'Interview',
    pillBg: 'bg-violet-50',
    pillText: 'text-violet-800',
    dotClass: 'bg-violet-500',
  },
  DITERIMA: {
    value: 'DITERIMA',
    label: 'Diterima',
    pillBg: 'bg-emerald-50',
    pillText: 'text-emerald-800',
    dotClass: 'bg-emerald-600',
  },
  DITOLAK: {
    value: 'DITOLAK',
    label: 'Ditolak',
    pillBg: 'bg-rose-50',
    pillText: 'text-rose-800',
    dotClass: 'bg-rose-600',
  },
};

export interface MatchScoreStyle {
  clamped: number;
  textClass: string;
  barClass: string;
}

export function getMatchScoreStyle(score: number): MatchScoreStyle {
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  if (clamped >= 80) {
    return { clamped, textClass: 'text-emerald-700', barClass: 'bg-emerald-600' };
  }
  if (clamped >= 60) {
    return { clamped, textClass: 'text-amber-700', barClass: 'bg-amber-500' };
  }
  return { clamped, textClass: 'text-slate-600', barClass: 'bg-slate-400' };
}
