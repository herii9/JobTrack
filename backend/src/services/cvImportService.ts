// Layanan Impor CV (PDF): ekstraksi lokal & redaksi sebelum AI, parsing terstruktur via callTextJson, dan simpan aditif.
// Privasi ketat: tidak ada log isi CV/identitas/prompt/respons AI, dan file PDF sementara selalu dihapus di blok finally.

import fs from 'node:fs';
import type { ExperienceCategory, SkillLevel } from '@prisma/client';
import { z } from 'zod';
import { callTextJson } from '../lib/aiClient.js';
import {
  assertNoIdentityLeak,
  mergeIdentityMaps,
  redactText,
  restoreIdentity,
  detectAndRedactCvText,
  type DetectedCvIdentity,
  type ProfileIdentitySource,
} from '../lib/identityRedaction.js';
import { extractTextFromPdfBuffer } from '../lib/pdfTextExtractor.js';
import { prisma } from '../lib/prisma.js';
import { ensureProfile, getFullProfile } from './profileService.js';

const EMPTY_IDENTITY: DetectedCvIdentity = {
  fullName: '',
  email: '',
  phone: '',
  location: '',
  linkedinUrl: '',
  githubUrl: '',
  portfolioUrl: '',
};

const rawOptionalStringSchema = z.string().optional().nullable();
const rawOptionalYearSchema = z.union([z.number(), z.string()]).optional().nullable();

const aiCvOutputSchema = z.object({
  headline: rawOptionalStringSchema,
  summary: rawOptionalStringSchema,
  educations: z
    .array(
      z.object({
        institution: rawOptionalStringSchema,
        degree: rawOptionalStringSchema,
        major: rawOptionalStringSchema,
        startYear: rawOptionalYearSchema,
        graduationYear: rawOptionalYearSchema,
        gpa: rawOptionalStringSchema,
      })
    )
    .optional()
    .nullable(),
  skills: z
    .array(
      z.object({
        name: rawOptionalStringSchema,
        level: rawOptionalStringSchema,
      })
    )
    .optional()
    .nullable(),
  experiences: z
    .array(
      z.object({
        role: rawOptionalStringSchema,
        company: rawOptionalStringSchema,
        period: rawOptionalStringSchema,
        description: rawOptionalStringSchema,
        category: rawOptionalStringSchema,
      })
    )
    .optional()
    .nullable(),
  projects: z
    .array(
      z.object({
        name: rawOptionalStringSchema,
        techStack: rawOptionalStringSchema,
        description: rawOptionalStringSchema,
        url: rawOptionalStringSchema,
        period: rawOptionalStringSchema,
      })
    )
    .optional()
    .nullable(),
  certifications: z
    .array(
      z.object({
        name: rawOptionalStringSchema,
        issuer: rawOptionalStringSchema,
        issuedAt: rawOptionalStringSchema,
      })
    )
    .optional()
    .nullable(),
});

function toValidYear(value: number | string | null | undefined): number {
  if (value === null || value === undefined || value === '') return 0;
  const num = Number(value);
  return Number.isFinite(num) && num >= 1950 && num <= 2100 ? Math.trunc(num) : 0;
}

function toSkillLevel(value: string | null | undefined): SkillLevel {
  const upper = (value ?? '').trim().toUpperCase();
  if (upper === 'DASAR' || upper === 'MENENGAH' || upper === 'MAHIR') return upper;
  return 'MENENGAH';
}

function toExperienceCategory(value: string | null | undefined): ExperienceCategory {
  const upper = (value ?? '').trim().toUpperCase();
  if (upper === 'ORGANISASI' || upper === 'PELATIHAN' || upper === 'KERJA') return upper;
  return 'KERJA';
}

export interface CvImportPreviewResult {
  redactedText: string;
  detectedIdentity: DetectedCvIdentity;
  stats: {
    charCount: number;
    redactedCount: number;
  };
}

export interface ParseRedactedCvInput {
  redactedText: string;
  detectedIdentity?: Partial<DetectedCvIdentity>;
}

export interface CvImportParsedData {
  identity: DetectedCvIdentity & {
    headline: string;
    summary: string;
  };
  educations: Array<{
    institution: string;
    degree: string;
    major: string;
    startYear: number;
    graduationYear: number;
    gpa: string;
  }>;
  skills: Array<{
    name: string;
    level: SkillLevel;
  }>;
  experiences: Array<{
    role: string;
    company: string;
    period: string;
    description: string;
    category: ExperienceCategory;
  }>;
  projects: Array<{
    name: string;
    techStack: string;
    description: string;
    url: string;
    period: string;
  }>;
  certifications: Array<{
    name: string;
    issuer: string;
    issuedAt: string;
  }>;
}

export interface CvImportApplySummary {
  updatedIdentityFields: string[];
  added: {
    educations: number;
    skills: number;
    experiences: number;
    projects: number;
    certifications: number;
  };
  skippedDuplicates: {
    educations: number;
    skills: number;
    experiences: number;
    projects: number;
    certifications: number;
  };
}

function normalizeKey(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, ' ');
}

function toIdentitySource(partial?: Partial<DetectedCvIdentity>): ProfileIdentitySource {
  return {
    fullName: (partial?.fullName ?? '').trim(),
    email: (partial?.email ?? '').trim(),
    phone: (partial?.phone ?? '').trim(),
    location: (partial?.location ?? '').trim(),
    linkedinUrl: (partial?.linkedinUrl ?? '').trim(),
    githubUrl: (partial?.githubUrl ?? '').trim(),
    portfolioUrl: (partial?.portfolioUrl ?? '').trim(),
  };
}

/** Membaca identitas Profile DB saat ini tanpa membuat baris baru (untuk memperketat peta redaksi). */
async function readExistingProfileIdentity(): Promise<ProfileIdentitySource | undefined> {
  const existing = await prisma.profile.findUnique({
    where: { id: 1 },
    select: {
      fullName: true,
      email: true,
      phone: true,
      location: true,
      linkedinUrl: true,
      githubUrl: true,
      portfolioUrl: true,
    },
  });
  return existing ?? undefined;
}

/** Tahap 1: ekstrak teks PDF lokal, redaksi identitas lokal, dan selalu hapus file PDF dari disk. */
export async function previewCvImport(filePath: string): Promise<CvImportPreviewResult> {
  try {
    const buffer = await fs.promises.readFile(filePath);
    const rawText = await extractTextFromPdfBuffer(buffer);
    const existingProfile = await readExistingProfileIdentity();
    const redacted = detectAndRedactCvText(rawText, existingProfile);

    // Log hanya angka ringkas tanpa isi teks CV atau identitas.
    console.info(
      `[cv-import] preview status=OK charCount=${redacted.redactedText.length} redactedCount=${redacted.redactedCount}`
    );

    return {
      redactedText: redacted.redactedText,
      detectedIdentity: redacted.detectedIdentity,
      stats: {
        charCount: redacted.redactedText.length,
        redactedCount: redacted.redactedCount,
      },
    };
  } finally {
    // Wajib hapus file PDF sementara segera setelah ekstraksi selesai (sukses maupun gagal).
    await fs.promises.unlink(filePath).catch(() => undefined);
  }
}

/** Tahap 2: kirim teks teredaksi yang telah dikonfirmasi ke AI, lalu isi ulang penanda secara lokal tanpa menulis DB. */
export async function parseRedactedCvWithAi(
  input: ParseRedactedCvInput
): Promise<CvImportParsedData> {
  const detectedIdentity = toIdentitySource(input.detectedIdentity);
  const existingProfile = await readExistingProfileIdentity();
  const map = mergeIdentityMaps(detectedIdentity, existingProfile ?? EMPTY_IDENTITY);

  // Redaksi ulang sebelum dikirim ke AI untuk menahan data identitas yang mungkin tersisa setelah suntingan pengguna.
  const safeText = redactText(input.redactedText, map).trim();

  const systemPrompt = [
    'Kamu adalah asisten ekstraksi data CV menjadi JSON terstruktur untuk Profil JobTrack.',
    'Aturan wajib:',
    '1. Gunakan HANYA fakta yang tertulis eksplisit di dalam teks CV. Dilarang mengarang informasi (0 karangan).',
    '2. Jika suatu field tidak ditemukan di teks CV, kosongkan dengan string kosong "" (atau 0 untuk startYear/graduationYear yang tidak tertulis).',
    '3. Untuk setiap item di array skills, setel skill.level ke "MENENGAH" kecuali teks CV menyebut level keahlian secara eksplisit (mis. Dasar/Pemula/Basic -> "DASAR", Mahir/Ahli/Expert -> "MAHIR"). Jangan menebak level.',
    '4. Pertahankan penanda {{NAMA}}, {{EMAIL}}, {{TELEPON}}, {{ALAMAT}}, {{TAUTAN}} apa adanya. Jangan mengarang nama, email, atau nomor telepon.',
    '5. Isi experiences[].category berdasarkan judul bagian di CV: PENGALAMAN -> "KERJA", ORGANISASI/PENGALAMAN ORGANISASI -> "ORGANISASI", PELATIHAN/Bootcamp/kursus -> "PELATIHAN" (jika ragu gunakan "KERJA"). Isi projects[].period bila tertulis di CV (kosongkan "" bila tidak tertulis).',
    '6. Kembalikan HANYA JSON valid dengan struktur: { "headline": string, "summary": string, "educations": [{ "institution": string, "degree": string, "major": string, "startYear": number, "graduationYear": number, "gpa": string }], "skills": [{ "name": string, "level": "DASAR"|"MENENGAH"|"MAHIR" }], "experiences": [{ "role": string, "company": string, "period": string, "description": string, "category": "KERJA"|"ORGANISASI"|"PELATIHAN" }], "projects": [{ "name": string, "techStack": string, "description": string, "url": string, "period": string }], "certifications": [{ "name": string, "issuer": string, "issuedAt": string }] }.',
  ].join('\n');

  const userPrompt = `Ekstrak data profil terstruktur dari teks CV teredaksi berikut:\n\n${safeText}`;

  // Pastikan nol kebocoran identitas sebelum permintaan keluar ke penyedia AI.
  assertNoIdentityLeak({ systemPrompt, userPrompt }, map);

  const aiResult = await callTextJson({
    systemPrompt,
    userPrompt,
    schema: aiCvOutputSchema,
  });

  // Isi ulang seluruh penanda dikenal dan buang penanda {{...}} tak dikenal secara lokal.
  const clean = (value: string | null | undefined) => restoreIdentity(value ?? '', map).trim();

  const parsed: CvImportParsedData = {
    identity: {
      fullName: detectedIdentity.fullName,
      headline: clean(aiResult.headline),
      email: detectedIdentity.email,
      phone: detectedIdentity.phone,
      location: detectedIdentity.location,
      linkedinUrl: detectedIdentity.linkedinUrl,
      githubUrl: detectedIdentity.githubUrl,
      portfolioUrl: detectedIdentity.portfolioUrl,
      summary: clean(aiResult.summary),
    },
    educations: (aiResult.educations ?? [])
      .map((item) => ({
        institution: clean(item.institution),
        degree: clean(item.degree),
        major: clean(item.major),
        startYear: toValidYear(item.startYear),
        graduationYear: toValidYear(item.graduationYear),
        gpa: clean(item.gpa),
      }))
      .filter((item) => item.institution.length > 0),
    skills: (aiResult.skills ?? [])
      .map((item) => ({
        name: clean(item.name),
        level: toSkillLevel(item.level),
      }))
      .filter((item) => item.name.length > 0),
    experiences: (aiResult.experiences ?? [])
      .map((item) => ({
        role: clean(item.role),
        company: clean(item.company),
        period: clean(item.period),
        description: clean(item.description),
        category: toExperienceCategory(item.category),
      }))
      .filter((item) => item.role.length > 0 || item.company.length > 0),
    projects: (aiResult.projects ?? [])
      .map((item) => ({
        name: clean(item.name),
        techStack: clean(item.techStack),
        description: clean(item.description),
        url: clean(item.url),
        period: clean(item.period),
      }))
      .filter((item) => item.name.length > 0),
    certifications: (aiResult.certifications ?? [])
      .map((item) => ({
        name: clean(item.name),
        issuer: clean(item.issuer),
        issuedAt: clean(item.issuedAt),
      }))
      .filter((item) => item.name.length > 0),
  };

  console.info(`[cv-import] parse status=OK inputChars=${safeText.length}`);
  return parsed;
}

const IDENTITY_FIELDS = [
  'fullName',
  'headline',
  'email',
  'phone',
  'location',
  'linkedinUrl',
  'githubUrl',
  'portfolioUrl',
  'summary',
] as const;

/** Tahap 3: simpan pratinjau terkonfirmasi secara aditif, melewati duplikat, dan tidak menimpa identitas terisi. */
export async function applyCvImportToProfile(input: CvImportParsedData): Promise<{
  profile: Awaited<ReturnType<typeof getFullProfile>>;
  summary: CvImportApplySummary;
}> {
  const summary: CvImportApplySummary = {
    updatedIdentityFields: [],
    added: { educations: 0, skills: 0, experiences: 0, projects: 0, certifications: 0 },
    skippedDuplicates: { educations: 0, skills: 0, experiences: 0, projects: 0, certifications: 0 },
  };

  await prisma.$transaction(async (tx) => {
    await ensureProfile();
    const current = await tx.profile.findUniqueOrThrow({
      where: { id: 1 },
      include: {
        educations: true,
        skills: true,
        experiences: true,
        projects: true,
        certifications: true,
      },
    });

    // Hanya isi field identitas Profile yang saat ini masih kosong di database.
    const identityUpdates: Partial<Record<(typeof IDENTITY_FIELDS)[number], string>> = {};
    for (const field of IDENTITY_FIELDS) {
      const incomingValue = (input.identity[field] ?? '').trim();
      const currentValue = (current[field] ?? '').trim();
      if (!currentValue && incomingValue) {
        identityUpdates[field] = incomingValue;
        summary.updatedIdentityFields.push(field);
      }
    }
    if (Object.keys(identityUpdates).length > 0) {
      await tx.profile.update({
        where: { id: 1 },
        data: identityUpdates,
      });
    }

    // Pendidikan: duplikat bila institusi sama DAN (jurusan sama ATAU tahun lulus sama > 0).
    const eduBucket = current.educations.map((e) => ({
      institution: normalizeKey(e.institution),
      major: normalizeKey(e.major),
      graduationYear: e.graduationYear,
    }));
    for (const item of input.educations) {
      const institution = item.institution.trim();
      if (!institution) continue;
      const instKey = normalizeKey(institution);
      const majorKey = normalizeKey(item.major);
      const isDuplicate = eduBucket.some(
        (existing) =>
          existing.institution === instKey &&
          (existing.major === majorKey ||
            (item.graduationYear > 0 && item.graduationYear === existing.graduationYear))
      );
      if (isDuplicate) {
        summary.skippedDuplicates.educations += 1;
        continue;
      }
      await tx.education.create({
        data: {
          profileId: 1,
          institution,
          degree: item.degree.trim(),
          major: item.major.trim(),
          startYear: item.startYear,
          graduationYear: item.graduationYear,
          gpa: item.gpa.trim(),
        },
      });
      eduBucket.push({
        institution: instKey,
        major: majorKey,
        graduationYear: item.graduationYear,
      });
      summary.added.educations += 1;
    }

    // Pengalaman: duplikat bila perusahaan & peran sama serta periode cocok/kosong.
    const expBucket = current.experiences.map((e) => ({
      company: normalizeKey(e.company),
      role: normalizeKey(e.role),
      period: normalizeKey(e.period),
    }));
    for (const item of input.experiences) {
      const role = item.role.trim();
      const company = item.company.trim();
      if (!role && !company) continue;
      const roleKey = normalizeKey(role);
      const companyKey = normalizeKey(company);
      const periodKey = normalizeKey(item.period);
      const isDuplicate = expBucket.some(
        (existing) =>
          existing.company === companyKey &&
          existing.role === roleKey &&
          (!periodKey || !existing.period || periodKey === existing.period)
      );
      if (isDuplicate) {
        summary.skippedDuplicates.experiences += 1;
        continue;
      }
      await tx.experience.create({
        data: {
          profileId: 1,
          role,
          company,
          period: item.period.trim(),
          description: item.description.trim(),
          category: item.category ?? 'KERJA',
        },
      });
      expBucket.push({ company: companyKey, role: roleKey, period: periodKey });
      summary.added.experiences += 1;
    }

    // Proyek: duplikat bila nama proyek (ternormalisasi) sama.
    const projNames = new Set(current.projects.map((p) => normalizeKey(p.name)));
    for (const item of input.projects) {
      const name = item.name.trim();
      if (!name) continue;
      const key = normalizeKey(name);
      if (projNames.has(key)) {
        summary.skippedDuplicates.projects += 1;
        continue;
      }
      await tx.project.create({
        data: {
          profileId: 1,
          name,
          techStack: item.techStack.trim(),
          description: item.description.trim(),
          url: item.url.trim(),
          period: (item.period ?? '').trim(),
        },
      });
      projNames.add(key);
      summary.added.projects += 1;
    }

    // Skill: duplikat bila nama skill (ternormalisasi) sama.
    const skillNames = new Set(current.skills.map((s) => normalizeKey(s.name)));
    for (const item of input.skills) {
      const name = item.name.trim();
      if (!name) continue;
      const key = normalizeKey(name);
      if (skillNames.has(key)) {
        summary.skippedDuplicates.skills += 1;
        continue;
      }
      await tx.skill.create({
        data: {
          profileId: 1,
          name,
          level: item.level,
        },
      });
      skillNames.add(key);
      summary.added.skills += 1;
    }

    // Sertifikasi: duplikat bila nama sertifikasi (ternormalisasi) sama.
    const certNames = new Set(current.certifications.map((c) => normalizeKey(c.name)));
    let nextSortOrder =
      current.certifications.reduce((max, c) => Math.max(max, c.sortOrder), -1) + 1;
    for (const item of input.certifications ?? []) {
      const name = item.name.trim();
      if (!name) continue;
      const key = normalizeKey(name);
      if (certNames.has(key)) {
        summary.skippedDuplicates.certifications += 1;
        continue;
      }
      await tx.certification.create({
        data: {
          profileId: 1,
          name,
          issuer: item.issuer.trim(),
          issuedAt: item.issuedAt.trim(),
          sortOrder: nextSortOrder++,
        },
      });
      certNames.add(key);
      summary.added.certifications += 1;
    }
  });

  const profile = await getFullProfile();
  return { profile, summary };
}
