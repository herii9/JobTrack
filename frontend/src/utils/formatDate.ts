// Utilitas pemformatan tanggal, waktu WIB, selisih deadline, dan inisial perusahaan dalam Bahasa Indonesia.

const FULL_MONTHS = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

const SHORT_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
];

const DAY_NAMES = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

/** Mem-parse string tanggal ISO (YYYY-MM-DD atau ISO timestamp) ke komponen UTC agar tidak bergeser oleh zona waktu lokal. */
function parseUtcDateParts(isoDate: string): { year: number; month: number; day: number; weekday: number } | null {
  const datePart = isoDate.slice(0, 10);
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(datePart);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  const utc = new Date(Date.UTC(year, month, day));
  if (Number.isNaN(utc.getTime())) return null;
  return { year, month, day, weekday: utc.getUTCDay() };
}

/** Mengubah tanggal ISO menjadi format lengkap Indonesia, misalnya "10 Juli 2025". */
export function formatFullDate(isoDate: string): string {
  const parts = parseUtcDateParts(isoDate);
  if (!parts) return isoDate;
  return `${parts.day} ${FULL_MONTHS[parts.month]} ${parts.year}`;
}

/** Mengubah tanggal ISO menjadi format hari dan tanggal lengkap, misalnya "Kamis, 10 Juli 2025". */
export function formatDayAndFullDate(isoDate: string): string {
  const parts = parseUtcDateParts(isoDate);
  if (!parts) return isoDate;
  return `${DAY_NAMES[parts.weekday]}, ${parts.day} ${FULL_MONTHS[parts.month]} ${parts.year}`;
}

/** Mengubah tanggal ISO menjadi format ringkas untuk kartu sempit, misalnya "14 Jul". */
export function formatShortDate(isoDate: string): string {
  const parts = parseUtcDateParts(isoDate);
  if (!parts) return isoDate;
  return `${parts.day} ${SHORT_MONTHS[parts.month]}`;
}

/** Mengubah timestamp ISO menjadi jam WIB bertanda titik, misalnya "09.12 WIB". */
export function formatWibTime(isoDateTime: string): string {
  const date = new Date(isoDateTime);
  if (Number.isNaN(date.getTime())) return isoDateTime;
  // Konversi eksplisit ke UTC+7 (WIB) agar konsisten di semua lingkungan browser/test.
  const wibMs = date.getTime() + 7 * 60 * 60 * 1000;
  const wibDate = new Date(wibMs);
  const hours = String(wibDate.getUTCHours()).padStart(2, '0');
  const minutes = String(wibDate.getUTCMinutes()).padStart(2, '0');
  return `${hours}.${minutes} WIB`;
}

/** Menghitung selisih hari bulat dari tanggal referensi (default hari ini) menuju deadline. */
export function getDaysRemaining(deadlineIso: string, referenceIso?: string): number {
  const target = parseUtcDateParts(deadlineIso);
  if (!target) return 0;

  const refParts = referenceIso
    ? parseUtcDateParts(referenceIso)
    : (() => {
        const now = new Date();
        return {
          year: now.getFullYear(),
          month: now.getMonth(),
          day: now.getDate(),
          weekday: now.getDay(),
        };
      })();

  if (!refParts) return 0;

  const targetMs = Date.UTC(target.year, target.month, target.day);
  const refMs = Date.UTC(refParts.year, refParts.month, refParts.day);
  return Math.round((targetMs - refMs) / (24 * 60 * 60 * 1000));
}

/** Mengambil 2 huruf inisial perusahaan dengan mengabaikan awalan badan usaha seperti PT/CV. */
export function getCompanyInitials(company: string): string {
  const cleaned = company.replace(/^(PT|CV|UD|PD|Yayasan)\s+/i, '').trim();
  const words = cleaned.split(/\s+/).filter(Boolean);
  if (words.length === 0) return 'JT';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[1][0]}`.toUpperCase();
}
