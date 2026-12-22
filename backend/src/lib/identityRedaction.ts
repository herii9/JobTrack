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
  experiences?: Array<{ role: string; company: string; period: string; description: string }>;
  projects?: Array<{ name: string; techStack: string; description: string; url: string }>;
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

/** Menyusun peta penanda identitas dan satu baris kontak CV dari record Profile. */
export function buildIdentityMap(profile: ProfileIdentitySource): IdentityRedactionMap {
  const fullName = profile.fullName.trim();
  const email = profile.email.trim();
  const phone = profile.phone.trim();
  const location = profile.location.trim();
  const linkedinUrl = profile.linkedinUrl.trim();
  const githubUrl = profile.githubUrl.trim();
  const portfolioUrl = profile.portfolioUrl.trim();

  const links = [linkedinUrl, githubUrl, portfolioUrl].filter(Boolean);
  const linksLine = links.join(' | ');
  const contactParts = [email, phone, location, ...links].filter(Boolean);
  const contactLine = contactParts.join(' | ');

  const rawEntries: Array<{ token: string; value: string }> = [
    { token: '{{NAMA}}', value: fullName },
    { token: '{{EMAIL}}', value: email },
    { token: '{{TELEPON}}', value: phone },
    { token: '{{ALAMAT}}', value: location },
    { token: '{{TAUTAN}}', value: linkedinUrl },
    { token: '{{TAUTAN}}', value: githubUrl },
    { token: '{{TAUTAN}}', value: portfolioUrl },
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
    })),
    projects: (profile.projects ?? []).map((proj) => ({
      name: proj.name,
      techStack: proj.techStack,
      description: redactText(proj.description, map),
      url: proj.url.trim() ? '{{TAUTAN}}' : '',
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
