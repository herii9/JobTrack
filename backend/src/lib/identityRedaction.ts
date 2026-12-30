// Helper redaksi identitas sebelum permintaan dikirim ke AI dan pengisian ulang lokal setelah respons diterima.
// Menjaga agar nama, email, telepon, alamat, dan tautan dari Profile tidak pernah bocor ke prompt AI.

import { AppError } from './errors.js';

export interface ProfileIdentitySource {
  fullName: string;
  email: string;
  phone: string;
  location: string;
  linkedinUrl: string;
  githubUrl: string;
  portfolioUrl: string;
}

export interface RedactableProfile extends ProfileIdentitySource {
  headline: string;
  summary: string;
  educations?: Array<{
    institution: string;
    degree: string;
    major: string;
    startYear: number;
    graduationYear: number;
    gpa: string;
  }>;
  skills?: Array<{ name: string; level: string }>;
  experiences?: Array<{
    role: string;
    company: string;
    period: string;
    description: string;
    category?: string;
  }>;
  projects?: Array<{
    name: string;
    techStack: string;
    description: string;
    url: string;
    period?: string;
  }>;
  certifications?: Array<{ name: string; issuer: string; issuedAt: string }>;
}

export interface IdentityRedactionMap {
  fullName: string;
  email: string;
  phone: string;
  location: string;
  linkedinUrl: string;
  githubUrl: string;
  portfolioUrl: string;
  contactLine: string;
  linksLine: string;
  /** Daftar nilai rahasia beserta penanda untuk redaksi dan pengecekan kebocoran. */
  entries: Array<{ token: string; value: string }>;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Menghapus protokol dan www. dari URL agar baris kontak CV tampil ringkas tanpa teks biru/protokol (pl19). */
export function stripUrlProtocol(url: string): string {
  return url
    .trim()
    .replace(/^https?:\/\//i, '')
    .replace(/^www\./i, '')
    .replace(/\/+$/, '');
}

/** Menyusun peta penanda identitas dan satu baris kontak CV dari record Profile. */
export function buildIdentityMap(profile: ProfileIdentitySource): IdentityRedactionMap {
  const fullName = profile.fullName.trim();
  const email = profile.email.trim();
  const phone = profile.phone.trim();
  const location = profile.location.trim();
  const linkedinUrl = profile.linkedinUrl.trim();
  const githubUrl = profile.githubUrl.trim();
  const portfolioUrl = profile.portfolioUrl.trim();

  const rawLinks = [linkedinUrl, githubUrl, portfolioUrl].filter(Boolean);
  const displayLinks = rawLinks.map(stripUrlProtocol).filter(Boolean);
  const linksLine = displayLinks.join(' | ');
  // Urutan baris kontak CV acuan (pl19): telepon | email | lokasi | tautan tanpa protokol.
  const contactParts = [phone, email, location, ...displayLinks].filter(Boolean);
  const contactLine = contactParts.join(' | ');

  const rawEntries: Array<{ token: string; value: string }> = [
    { token: '{{NAMA}}', value: fullName },
    { token: '{{EMAIL}}', value: email },
    { token: '{{TELEPON}}', value: phone },
    { token: '{{ALAMAT}}', value: location },
    { token: '{{TAUTAN}}', value: linkedinUrl },
    { token: '{{TAUTAN}}', value: githubUrl },
    { token: '{{TAUTAN}}', value: portfolioUrl },
    // Lindungi juga versi URL tanpa protokol agar tidak lolos saat redaksi atau assertNoIdentityLeak.
    ...displayLinks.map((value) => ({ token: '{{TAUTAN}}', value })),
  ].filter((entry) => entry.value.length > 0);

  // Urutkan dari nilai terpanjang agar substring pendek tidak memotong URL atau nama lengkap lebih dulu.
  rawEntries.sort((a, b) => b.value.length - a.value.length);

  return {
    fullName,
    email,
    phone,
    location,
    linkedinUrl,
    githubUrl,
    portfolioUrl,
    contactLine,
    linksLine,
    entries: rawEntries,
  };
}

/** Mengganti setiap kemunculan nilai identitas pada teks bebas dengan penanda yang sesuai. */
export function redactText(text: string, map: IdentityRedactionMap): string {
  if (!text) return '';
  let result = text;
  for (const entry of map.entries) {
    const pattern = new RegExp(escapeRegExp(entry.value), 'gi');
    result = result.replace(pattern, entry.token);
  }
  return result;
}

/** Membuat salinan profil untuk prompt AI tanpa field identitas dan meredaksi teks bebas yang mungkin memuat identitas. */
export function redactProfileForAi(profile: RedactableProfile, map: IdentityRedactionMap) {
  return {
    fullName: '{{NAMA}}',
    contact: '{{KONTAK}}',
    headline: redactText(profile.headline, map),
    summary: redactText(profile.summary, map),
    educations: (profile.educations ?? []).map((edu) => ({
      institution: redactText(edu.institution, map),
      degree: edu.degree,
      major: edu.major,
      startYear: edu.startYear,
      graduationYear: edu.graduationYear,
      gpa: edu.gpa,
    })),
    skills: (profile.skills ?? []).map((skill) => ({
      name: skill.name,
      level: skill.level,
    })),
    experiences: (profile.experiences ?? []).map((exp) => ({
      role: exp.role,
      company: exp.company,
      period: exp.period,
      description: redactText(exp.description, map),
      category: exp.category ?? 'KERJA',
    })),
    projects: (profile.projects ?? []).map((proj) => ({
      name: proj.name,
      techStack: proj.techStack,
      description: redactText(proj.description, map),
      url: proj.url.trim() ? '{{TAUTAN}}' : '',
      period: redactText(proj.period ?? '', map),
    })),
    certifications: (profile.certifications ?? []).map((cert) => ({
      name: redactText(cert.name, map),
      issuer: redactText(cert.issuer, map),
      issuedAt: redactText(cert.issuedAt, map),
    })),
  };
}

/** Mengisi ulang seluruh penanda dikenal dengan data asli Profile lalu membuang penanda tak dikenal. */
export function restoreIdentity(text: string, map: IdentityRedactionMap): string {
  if (!text) return '';
  let result = text
    .replace(/\{\{KONTAK\}\}/g, map.contactLine)
    .replace(/\{\{NAMA\}\}/g, map.fullName)
    .replace(/\{\{EMAIL\}\}/g, map.email)
    .replace(/\{\{TELEPON\}\}/g, map.phone)
    .replace(/\{\{ALAMAT\}\}/g, map.location)
    .replace(/\{\{TAUTAN\}\}/g, map.linksLine);

  // Buang penanda {{...}} tak dikenal maupun sisa kurung kurawal ganda agar tidak pernah bocor ke dokumen akhir.
  result = result.replace(/\{\{[^}]*\}\}/g, '');
  result = result.replace(/\{\{|\}\}/g, '');
  return result;
}

/** Memastikan tidak ada nilai identitas yang tersisa di payload sebelum dikirim ke penyedia AI. */
export function assertNoIdentityLeak(payload: unknown, map: IdentityRedactionMap): void {
  const serialized = typeof payload === 'string' ? payload : JSON.stringify(payload);
  const lower = serialized.toLowerCase();

  for (const entry of map.entries) {
    // Abaikan nilai sangat pendek (< 3 karakter) agar tidak salah deteksi pada kata umum.
    if (entry.value.length < 3) continue;
    if (lower.includes(entry.value.toLowerCase())) {
      throw new AppError(
        500,
        'IDENTITY_LEAK_DETECTED',
        'Permintaan AI dibatalkan karena masih memuat data identitas pribadi.'
      );
    }
  }
}

export type DetectedCvIdentity = ProfileIdentitySource;

export interface CvRedactionResult {
  redactedText: string;
  detectedIdentity: DetectedCvIdentity;
  map: IdentityRedactionMap;
  redactedCount: number;
}

const CV_HEADING_PATTERNS = [
  /^(curriculum\s+vitae|cv|resume|daftar\s+riwayat\s+hidup|profil\s+singkat|tentang\s+saya)$/i,
  /^(pendidikan|education|pengalaman|experience|proyek|projects|keahlian|skills|ringkasan|summary)$/i,
];

const EMAIL_REGEX = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
const PHONE_REGEX = /(?:\+62|62|08)(?:[\s.-]?\d){7,13}\b|\+\d{1,3}(?:[\s.-]?\d){7,13}\b/g;
const URL_REGEX = /(?:https?:\/\/|www\.)[^\s|,;)>]+|(?:linkedin\.com|github\.com)\/[^\s|,;)>]+/gi;
const LABELED_ADDRESS_REGEX =
  /^\s*(?:alamat|address|domisili|location|lokasi|kota)\s*[:\-]\s*(.+)$/gim;
const STREET_LINE_REGEX =
  /^\s*(?:jl\.?|jalan|gg\.?|gang|perum\.?|kp\.?|komplek|rt\s*\d+|rw\s*\d+).{4,}$/gim;

function cleanUrlTrailingPunctuation(raw: string): string {
  return raw.replace(/[.,;:!?)]+$/g, '').trim();
}

function isHeadingOrContactLine(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed) return true;
  if (CV_HEADING_PATTERNS.some((re) => re.test(trimmed))) return true;
  if (/@|\+?\d[\d\s.-]{6,}|https?:\/\/|www\.|linkedin\.com|github\.com/i.test(trimmed)) return true;
  if (/^(alamat|address|domisili|location|lokasi|kota|email|telepon|telp|hp|phone)\s*[:\-]/i.test(trimmed)) {
    return true;
  }
  return false;
}

/** Mendeteksi identitas pribadi dasar (nama, email, telepon, alamat, tautan) dari teks mentah CV secara lokal. */
export function detectCvIdentity(rawText: string): {
  identity: DetectedCvIdentity;
  extraUrls: string[];
  addressSpans: string[];
} {
  const normalized = rawText.replace(/\r\n/g, '\n');

  // 1. Deteksi email pertama yang muncul di dokumen.
  const emailMatches = normalized.match(EMAIL_REGEX) ?? [];
  const email = emailMatches[0]?.trim() ?? '';

  // 2. Deteksi nomor telepon (prioritaskan format Indonesia +62 / 08).
  const phoneMatches = normalized.match(PHONE_REGEX) ?? [];
  const phone = phoneMatches[0]?.trim() ?? '';

  // 3. Deteksi semua URL/tautan dan klasifikasikan LinkedIn, GitHub, serta portofolio.
  const rawUrls = (normalized.match(URL_REGEX) ?? []).map(cleanUrlTrailingPunctuation).filter(Boolean);
  let linkedinUrl = '';
  let githubUrl = '';
  let portfolioUrl = '';
  const extraUrls: string[] = [];

  for (const url of rawUrls) {
    const lower = url.toLowerCase();
    if (lower.includes('linkedin.com')) {
      if (!linkedinUrl) linkedinUrl = url;
    } else if (lower.includes('github.com')) {
      if (!githubUrl) githubUrl = url;
    } else if (!portfolioUrl) {
      portfolioUrl = url;
    }
    extraUrls.push(url);
  }

  // 4. Deteksi alamat/lokasi dari label eksplisit atau pola nama jalan di baris terpisah.
  const addressSpans: string[] = [];
  let location = '';
  for (const match of normalized.matchAll(LABELED_ADDRESS_REGEX)) {
    const value = match[1]?.trim();
    if (value) {
      addressSpans.push(value);
      if (!location) location = value;
    }
  }
  for (const match of normalized.matchAll(STREET_LINE_REGEX)) {
    const value = match[0]?.trim();
    if (value) {
      addressSpans.push(value);
      if (!location) location = value;
    }
  }

  // 5. Deteksi baris nama dari 5 baris non-kosong teratas yang bukan heading CV maupun baris kontak.
  const topLines = normalized
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .slice(0, 5);

  let fullName = '';
  for (const line of topLines) {
    if (isHeadingOrContactLine(line)) continue;
    const wordCount = line.split(/\s+/).length;
    if (wordCount >= 1 && wordCount <= 5 && line.length <= 60 && !/[|•]/.test(line)) {
      fullName = line;
      break;
    }
  }

  return {
    identity: {
      fullName,
      email,
      phone,
      location,
      linkedinUrl,
      githubUrl,
      portfolioUrl,
    },
    extraUrls,
    addressSpans,
  };
}

/** Menggabungkan dua sumber identitas (mis. hasil deteksi CV + Profile DB) beserta nilai tambahan ke satu peta redaksi. */
export function mergeIdentityMaps(
  primary: ProfileIdentitySource,
  secondary?: ProfileIdentitySource,
  extraEntries: Array<{ token: string; value: string }> = []
): IdentityRedactionMap {
  const baseMap = buildIdentityMap(primary);
  const combined: Array<{ token: string; value: string }> = [...baseMap.entries];

  if (secondary) {
    const secondaryMap = buildIdentityMap(secondary);
    combined.push(...secondaryMap.entries);
  }
  combined.push(...extraEntries.filter((entry) => entry.value.trim().length > 0));

  // Hilangkan duplikat nilai (case-insensitive) dan urutkan dari string terpanjang.
  const seen = new Set<string>();
  const deduped: Array<{ token: string; value: string }> = [];
  for (const entry of combined) {
    const trimmed = entry.value.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    deduped.push({ token: entry.token, value: trimmed });
  }
  deduped.sort((a, b) => b.value.length - a.value.length);

  return {
    ...baseMap,
    entries: deduped,
  };
}

/** Mendeteksi identitas lokal dari teks CV, menggabungkannya dengan Profile DB bila ada, lalu mengembalikan teks teredaksi. */
export function detectAndRedactCvText(
  rawText: string,
  existingProfile?: ProfileIdentitySource
): CvRedactionResult {
  const detected = detectCvIdentity(rawText);
  const extraEntries: Array<{ token: string; value: string }> = [
    ...detected.extraUrls.map((value) => ({ token: '{{TAUTAN}}', value })),
    ...detected.addressSpans.map((value) => ({ token: '{{ALAMAT}}', value })),
  ];

  // Tangkap juga email atau nomor telepon tambahan yang muncul lebih dari satu kali dengan nilai berbeda.
  for (const email of rawText.match(EMAIL_REGEX) ?? []) {
    extraEntries.push({ token: '{{EMAIL}}', value: email.trim() });
  }
  for (const phone of rawText.match(PHONE_REGEX) ?? []) {
    extraEntries.push({ token: '{{TELEPON}}', value: phone.trim() });
  }

  const map = mergeIdentityMaps(detected.identity, existingProfile, extraEntries);
  const redactedText = redactText(rawText.replace(/\r\n/g, '\n'), map);

  // Hitung berapa entri unik dari peta redaksi yang benar-benar tergantikan di dalam teks.
  const lowerRaw = rawText.toLowerCase();
  const redactedCount = map.entries.filter((entry) =>
    lowerRaw.includes(entry.value.toLowerCase())
  ).length;

  return {
    redactedText,
    detectedIdentity: detected.identity,
    map,
    redactedCount,
  };
}
