// Layanan Dokumen: generasi CV, Cover Letter, dan draft Email awal dari profil + saran APPROVED/EDITED dengan redaksi identitas dua arah.

import type { ApplicationStatus } from '@prisma/client';
import { z } from 'zod';
import { callTextJson } from '../lib/aiClient.js';
import { AppError } from '../lib/errors.js';
import {
  assertNoIdentityLeak,
  buildIdentityMap,
  redactProfileForAi,
  redactText,
  restoreIdentity,
} from '../lib/identityRedaction.js';
import { prisma } from '../lib/prisma.js';
import { ensureProfile } from './profileService.js';
import { ensureSettings } from './settingsService.js';

const generatedDocumentSchema = z.object({
  cvSummary: z.string().optional().default(''),
  technicalSkillGroups: z
    .array(
      z.object({
        category: z.string(),
        skills: z.array(z.string()),
      })
    )
    .optional()
    .default([]),
  experienceBullets: z
    .array(
      z.object({
        experienceId: z.coerce.number().int(),
        bullets: z.array(z.string()),
      })
    )
    .optional()
    .default([]),
  projectBullets: z
    .array(
      z.object({
        projectId: z.coerce.number().int(),
        bullets: z.array(z.string()),
      })
    )
    .optional()
    .default([]),
  coverLetterMarkdown: z.string().min(1),
  emailSubject: z.string().optional().default(''),
  emailBody: z.string().optional().default(''),
});

const CV_HEADINGS = {
  ID: {
    summary: 'RINGKASAN PROFIL',
    skills: 'KEAHLIAN TEKNIS',
    experience: 'PENGALAMAN',
    projects: 'PROYEK',
    education: 'PENDIDIKAN',
    trainingAndCert: 'PELATIHAN DAN SERTIFIKASI',
    organizations: 'ORGANISASI',
    languages: 'BAHASA',
    othersGroup: 'Lainnya',
    defaultGroup: 'Keahlian',
    gpaLabel: 'IPK',
    gpaFrom: 'dari 4.00',
  },
  EN: {
    summary: 'PROFESSIONAL SUMMARY',
    skills: 'TECHNICAL SKILLS',
    experience: 'EXPERIENCE',
    projects: 'PROJECTS',
    education: 'EDUCATION',
    trainingAndCert: 'TRAINING AND CERTIFICATIONS',
    organizations: 'ORGANIZATIONS',
    languages: 'LANGUAGES',
    othersGroup: 'Others',
    defaultGroup: 'Skills',
    gpaLabel: 'GPA',
    gpaFrom: 'of 4.00',
  },
} as const;

const SKILL_LEVEL_DISPLAY: Record<'ID' | 'EN', Record<'DASAR' | 'MENENGAH' | 'MAHIR', string>> = {
  ID: { DASAR: 'Dasar', MENENGAH: 'Menengah', MAHIR: 'Mahir' },
  EN: { DASAR: 'Basic', MENENGAH: 'Intermediate', MAHIR: 'Advanced' },
};

const KNOWN_LANGUAGES = new Set([
  'indonesia',
  'bahasa indonesia',
  'inggris',
  'english',
  'arab',
  'arabic',
  'mandarin',
  'chinese',
  'jepang',
  'japanese',
  'jerman',
  'german',
  'prancis',
  'french',
  'melayu',
  'malay',
  'korea',
  'korean',
  'spanyol',
  'spanish',
  'belanda',
  'dutch',
  'jawa',
  'sunda',
]);

function isLanguageSkill(name: string): boolean {
  return KNOWN_LANGUAGES.has(name.trim().toLowerCase().replace(/\s+/g, ' '));
}

function splitDescriptionToBullets(description: string): string[] {
  const cleaned = description.replace(/\r\n/g, '\n').trim();
  if (!cleaned) return [];
  const lines = cleaned
    .split('\n')
    .map((line) => line.replace(/^[-*•]\s*/, '').trim())
    .filter(Boolean);
  return lines.length > 0 ? lines : [cleaned];
}

export interface SaveDocumentPayload {
  cvMarkdown: string;
  coverLetterMarkdown: string;
  emailTo?: string;
  emailSubject?: string;
  emailBody?: string;
}

function toStringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : [];
}

function mapDocumentResponse(
  job: { id: number; applyMethod: 'EMAIL' | 'PORTAL'; applyTarget: string },
  doc: {
    cvMarkdown: string;
    coverLetterMarkdown: string;
    emailTo: string;
    emailSubject: string;
    emailBody: string;
    updatedAt: Date;
    gmailDraftId: string | null;
    gmailDraftCreatedAt: Date | null;
  },
  applicationStatus: ApplicationStatus | null
) {
  return {
    jobId: job.id,
    applyMethod: job.applyMethod,
    applyTarget: job.applyTarget,
    cvMarkdown: doc.cvMarkdown,
    coverLetterMarkdown: doc.coverLetterMarkdown,
    emailTo: doc.emailTo,
    emailSubject: doc.emailSubject,
    emailBody: doc.emailBody,
    updatedAt: doc.updatedAt.toISOString(),
    gmailDraftId: doc.gmailDraftId,
    gmailDraftCreatedAt: doc.gmailDraftCreatedAt ? doc.gmailDraftCreatedAt.toISOString() : null,
    applicationStatus,
  };
}

export async function getJobDocument(jobId: number) {
  const job = await prisma.jobPosting.findUnique({
    where: { id: jobId },
    include: {
      document: true,
      application: { select: { status: true } },
    },
  });

  if (!job) {
    throw new AppError(404, 'NOT_FOUND', 'Lowongan tidak ditemukan.');
  }

  if (!job.document) {
    return {
      jobId: job.id,
      applyMethod: job.applyMethod,
      applyTarget: job.applyTarget,
      cvMarkdown: '',
      coverLetterMarkdown: '',
      emailTo: job.applyMethod === 'EMAIL' ? job.applyTarget : '',
      emailSubject: '',
      emailBody: '',
      updatedAt: new Date().toISOString(),
      gmailDraftId: null,
      gmailDraftCreatedAt: null,
      applicationStatus: job.application?.status ?? null,
    };
  }

  return mapDocumentResponse(job, job.document, job.application?.status ?? null);
}

/** Menghasilkan dokumen awal CV/CL/Email hanya dari saran APPROVED/EDITED, tanpa mengirim identitas ke AI. */
export async function generateJobDocument(jobId: number) {
  await ensureProfile();
  const [profile, settings, job] = await Promise.all([
    prisma.profile.findUniqueOrThrow({
      where: { id: 1 },
      include: {
        educations: { orderBy: { id: 'asc' } },
        skills: { orderBy: { id: 'asc' } },
        experiences: { orderBy: { id: 'asc' } },
        projects: { orderBy: { id: 'asc' } },
        certifications: { orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }] },
      },
    }),
    ensureSettings(),
    prisma.jobPosting.findUnique({
      where: { id: jobId },
      include: {
        suggestions: { orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }] },
        application: true,
      },
    }),
  ]);

  if (!job) {
    throw new AppError(404, 'NOT_FOUND', 'Lowongan tidak ditemukan.');
  }

  const identityMap = buildIdentityMap(profile);
  const safeProfile = redactProfileForAi(profile, identityMap);
  const missingSkills = toStringArray(job.missingSkills);
  const langLabel =
    settings.documentLanguage === 'EN' ? 'Bahasa Inggris (English)' : 'Bahasa Indonesia';

  // Hanya terapkan saran yang disetujui (APPROVED) atau diedit (EDITED); abaikan PENDING & REJECTED (PRD 6.4).
  const appliedSuggestions = job.suggestions
    .filter((item) => item.decision === 'APPROVED' || item.decision === 'EDITED')
    .map((item) => ({
      targetDoc: item.targetDoc,
      section: redactText(item.section, identityMap),
      appliedText: redactText(
        item.decision === 'EDITED' ? (item.editedText ?? item.afterText) : item.afterText,
        identityMap
      ),
    }));

  const isEmail = job.applyMethod === 'EMAIL';

  // Pisahkan skill bahasa dari skill teknis agar AI hanya mengelompokkan skill teknis.
  const languageSkills = profile.skills.filter((skill) => isLanguageSkill(skill.name));
  const techSkills = profile.skills.filter((skill) => !isLanguageSkill(skill.name));
  const missingSkillsLower = new Set(missingSkills.map((s) => s.trim().toLowerCase()));
  const workExperiences = profile.experiences.filter((exp) => exp.category === 'KERJA');

  const systemPrompt = [
    'Anda adalah penyusun konten CV ATS, Cover Letter, dan draft email lamaran yang jujur.',
    'Bagian faktual CV (identitas, pendidikan, pelatihan/sertifikasi, organisasi, bahasa, judul/periode/organisasi/teknologi entri) akan dirakit lokal secara deterministik oleh sistem.',
    'Tugas Anda untuk CV HANYA mengisi: cvSummary (ringkasan profil 2–4 kalimat), technicalSkillGroups (kelompokkan HANYA technicalSkills milik kandidat ke kategori relevan seperti Web, Mobile, Tools), experienceBullets (poin bullet untuk workExperiences berdasarkan experienceId), dan projectBullets (poin bullet untuk projects berdasarkan projectId).',
    'Gunakan HANYA fakta dari profil master dan approvedSuggestions (0 skill, pengalaman, atau sertifikasi karangan).',
    'DILARANG memasukkan skill dari daftar forbiddenMissingSkills ke technicalSkillGroups atau ringkasan.',
    'Gunakan penanda {{NAMA}}, {{KONTAK}} apa adanya. Jangan mengarang nama, email, atau telepon.',
    `Seluruh teks keluaran wajib ditulis dalam ${langLabel}.`,
    'Kembalikan JSON murni sesuai outputFormat.',
  ].join(' ');

  const userPrompt = JSON.stringify({
    language: settings.documentLanguage,
    applyMethod: job.applyMethod,
    subjectFormat: isEmail ? (job.subjectFormat ?? '') : '',
    forbiddenMissingSkills: missingSkills,
    approvedSuggestions: appliedSuggestions,
    technicalSkills: techSkills.map((skill) => ({ name: skill.name, level: skill.level })),
    workExperiences: workExperiences.map((exp) => ({
      id: exp.id,
      role: exp.role,
      company: exp.company,
      period: exp.period,
      description: redactText(exp.description, identityMap),
    })),
    projects: profile.projects.map((proj) => ({
      id: proj.id,
      name: proj.name,
      period: redactText(proj.period ?? '', identityMap),
      techStack: proj.techStack,
      description: redactText(proj.description, identityMap),
    })),
    profile: safeProfile,
    job: {
      title: job.title,
      company: job.company,
      location: job.location,
      description: redactText(job.description, identityMap),
      requirements: toStringArray(job.requirements),
    },
    outputFormat: {
      cvSummary: 'string ringkasan profil 2-4 kalimat',
      technicalSkillGroups: [{ category: 'string (mis. Web / Mobile / Tools)', skills: ['string'] }],
      experienceBullets: [{ experienceId: 'number', bullets: ['string'] }],
      projectBullets: [{ projectId: 'number', bullets: ['string'] }],
      coverLetterMarkdown: 'string Markdown (penutup memakai {{NAMA}})',
      emailSubject: isEmail ? 'string mengikuti subjectFormat bila tersedia' : 'string kosong',
      emailBody: isEmail ? 'string (penutup memakai {{NAMA}})' : 'string kosong',
    },
  });

  // Verifikasi tidak ada nilai identitas tersisa sebelum dikirim ke AI.
  assertNoIdentityLeak({ systemPrompt, userPrompt }, identityMap);

  const aiResult = await callTextJson({
    systemPrompt,
    userPrompt,
    schema: generatedDocumentSchema,
  });

  const assembledCv = assembleCvMarkdown({
    language: settings.documentLanguage,
    profile,
    techSkills,
    languageSkills,
    missingSkillsLower,
    aiSummary: aiResult.cvSummary ?? '',
    aiSkillGroups: aiResult.technicalSkillGroups ?? [],
    aiExperienceBullets: aiResult.experienceBullets ?? [],
    aiProjectBullets: aiResult.projectBullets ?? [],
  });

  // Isi ulang seluruh penanda identitas secara lokal sebelum disimpan ke database.
  const cvMarkdown = restoreIdentity(assembledCv, identityMap);
  const coverLetterMarkdown = restoreIdentity(aiResult.coverLetterMarkdown, identityMap);
  const emailTo = isEmail ? job.applyTarget : '';
  const emailSubject = isEmail ? restoreIdentity(aiResult.emailSubject ?? '', identityMap) : '';
  const emailBody = isEmail ? restoreIdentity(aiResult.emailBody ?? '', identityMap) : '';

  const [savedDoc, updatedApp] = await prisma.$transaction(async (tx) => {
    const doc = await tx.jobDocument.upsert({
      where: { jobPostingId: jobId },
      update: {
        cvMarkdown,
        coverLetterMarkdown,
        emailTo,
        emailSubject,
        emailBody,
        cvPdfPath: null,
        coverLetterPdfPath: null,
      },
      create: {
        jobPostingId: jobId,
        cvMarkdown,
        coverLetterMarkdown,
        emailTo,
        emailSubject,
        emailBody,
      },
    });

    let app = job.application;
    if (!app) {
      app = await tx.application.create({
        data: {
          jobPostingId: jobId,
          status: 'DISIAPKAN',
          notes: '',
        },
      });
    } else if (app.status === 'DISIMPAN') {
      // Hanya naikkan dari DISIMPAN ke DISIAPKAN; jangan pernah menurunkan status yang lebih maju.
      app = await tx.application.update({
        where: { id: app.id },
        data: { status: 'DISIAPKAN', statusUpdatedAt: new Date() },
      });
    }

    return [doc, app] as const;
  });

  return mapDocumentResponse(job, savedDoc, updatedApp?.status ?? null);
}

/** Menyimpan suntingan manual pengguna dan mengosongkan path PDF bila Markdown berubah agar PDF selalu terbaru. */
export async function saveJobDocument(jobId: number, input: SaveDocumentPayload) {
  const job = await prisma.jobPosting.findUnique({
    where: { id: jobId },
    include: {
      document: true,
      application: { select: { status: true } },
    },
  });

  if (!job) {
    throw new AppError(404, 'NOT_FOUND', 'Lowongan tidak ditemukan.');
  }

  const prev = job.document;
  const cvChanged = !prev || prev.cvMarkdown !== input.cvMarkdown;
  const clChanged = !prev || prev.coverLetterMarkdown !== input.coverLetterMarkdown;

  const saved = await prisma.jobDocument.upsert({
    where: { jobPostingId: jobId },
    update: {
      cvMarkdown: input.cvMarkdown,
      coverLetterMarkdown: input.coverLetterMarkdown,
      emailTo: input.emailTo ?? prev?.emailTo ?? '',
      emailSubject: input.emailSubject ?? prev?.emailSubject ?? '',
      emailBody: input.emailBody ?? prev?.emailBody ?? '',
      ...(cvChanged ? { cvPdfPath: null } : {}),
      ...(clChanged ? { coverLetterPdfPath: null } : {}),
    },
    create: {
      jobPostingId: jobId,
      cvMarkdown: input.cvMarkdown,
      coverLetterMarkdown: input.coverLetterMarkdown,
      emailTo: input.emailTo ?? (job.applyMethod === 'EMAIL' ? job.applyTarget : ''),
      emailSubject: input.emailSubject ?? '',
      emailBody: input.emailBody ?? '',
    },
  });

  return mapDocumentResponse(job, saved, job.application?.status ?? null);
}

interface AssembleCvInput {
  language: 'ID' | 'EN';
  profile: {
    summary: string;
    educations: Array<{
      institution: string;
      degree: string;
      major: string;
      startYear: number;
      graduationYear: number;
      gpa: string;
    }>;
    experiences: Array<{
      id: number;
      role: string;
      company: string;
      period: string;
      description: string;
      category: 'KERJA' | 'ORGANISASI' | 'PELATIHAN';
    }>;
    projects: Array<{
      id: number;
      name: string;
      techStack: string;
      description: string;
      period: string;
    }>;
    certifications: Array<{
      name: string;
      issuer: string;
      issuedAt: string;
    }>;
  };
  techSkills: Array<{ name: string; level: 'DASAR' | 'MENENGAH' | 'MAHIR' }>;
  languageSkills: Array<{ name: string; level: 'DASAR' | 'MENENGAH' | 'MAHIR' }>;
  missingSkillsLower: Set<string>;
  aiSummary: string;
  aiSkillGroups: Array<{ category: string; skills: string[] }>;
  aiExperienceBullets: Array<{ experienceId: number; bullets: string[] }>;
  aiProjectBullets: Array<{ projectId: number; bullets: string[] }>;
}

/**
 * Merakit Markdown CV dengan susunan tetap pl19: bagian faktual disusun deterministik
 * dari Profil agar nama, tanggal, institusi, dan sertifikasi tidak pernah diubah atau dikarang AI.
 */
function assembleCvMarkdown(input: AssembleCvInput): string {
  const { language, profile, techSkills, languageSkills, missingSkillsLower } = input;
  const h = CV_HEADINGS[language];
  const sections: string[] = ['# {{NAMA}}\n{{KONTAK}}'];

  // 1. Ringkasan Profil
  const summaryText = input.aiSummary.trim() || profile.summary.trim();
  if (summaryText) {
    sections.push(`## ${h.summary}\n${summaryText}`);
  }

  // 2. Keahlian Teknis (hanya skill teknis milik Profil dan bukan missingSkills)
  const ownedTechByLower = new Map<string, string>();
  for (const skill of techSkills) {
    const cleanName = skill.name.trim();
    const key = cleanName.toLowerCase();
    if (cleanName && !missingSkillsLower.has(key) && !ownedTechByLower.has(key)) {
      ownedTechByLower.set(key, cleanName);
    }
  }
  if (ownedTechByLower.size > 0) {
    const placed = new Set<string>();
    const groupLines: string[] = [];
    for (const group of input.aiSkillGroups) {
      const category = group.category.trim();
      if (!category) continue;
      const validNames: string[] = [];
      for (const rawSkill of group.skills) {
        const key = rawSkill.trim().toLowerCase();
        const canonical = ownedTechByLower.get(key);
        if (!canonical || placed.has(key)) continue;
        placed.add(key);
        validNames.push(canonical);
      }
      if (validNames.length > 0) {
        groupLines.push(`- **${category}:** ${validNames.join(', ')}`);
      }
    }
    const remaining: string[] = [];
    for (const [key, canonical] of ownedTechByLower.entries()) {
      if (!placed.has(key)) {
        remaining.push(canonical);
      }
    }
    if (remaining.length > 0) {
      const fallbackLabel = groupLines.length > 0 ? h.othersGroup : h.defaultGroup;
      groupLines.push(`- **${fallbackLabel}:** ${remaining.join(', ')}`);
    }
    sections.push(`## ${h.skills}\n${groupLines.join('\n')}`);
  }

  // 3. Pengalaman (category === 'KERJA')
  const workExperiences = profile.experiences.filter((exp) => exp.category === 'KERJA');
  if (workExperiences.length > 0) {
    const bulletMap = new Map<number, string[]>();
    for (const entry of input.aiExperienceBullets) {
      const cleaned = entry.bullets.map((b) => b.replace(/^[-*•]\s*/, '').trim()).filter(Boolean);
      if (cleaned.length > 0) bulletMap.set(entry.experienceId, cleaned);
    }
    const blocks = workExperiences.map((exp) => {
      const role = exp.role.trim();
      const period = exp.period.trim();
      const company = exp.company.trim();
      const header = period ? `### ${role} || ${period}` : `### ${role}`;
      const lines = [header];
      if (company) lines.push(`*${company}*`);
      const bullets = bulletMap.get(exp.id) ?? splitDescriptionToBullets(exp.description);
      for (const bullet of bullets) lines.push(`- ${bullet}`);
      return lines.join('\n');
    });
    sections.push(`## ${h.experience}\n${blocks.join('\n\n')}`);
  }

  // 4. Proyek
  if (profile.projects.length > 0) {
    const bulletMap = new Map<number, string[]>();
    for (const entry of input.aiProjectBullets) {
      const cleaned = entry.bullets.map((b) => b.replace(/^[-*•]\s*/, '').trim()).filter(Boolean);
      if (cleaned.length > 0) bulletMap.set(entry.projectId, cleaned);
    }
    const blocks = profile.projects.map((proj) => {
      const lines = [`### ${proj.name.trim()}`];
      const metaParts = [proj.period.trim(), proj.techStack.trim()].filter(Boolean);
      if (metaParts.length > 0) {
        lines.push(`*${metaParts.join(' | ')}*`);
      }
      const bullets = bulletMap.get(proj.id) ?? splitDescriptionToBullets(proj.description);
      for (const bullet of bullets) lines.push(`- ${bullet}`);
      return lines.join('\n');
    });
    sections.push(`## ${h.projects}\n${blocks.join('\n\n')}`);
  }

  // 5. Pendidikan (abaikan tahun bernilai 0)
  if (profile.educations.length > 0) {
    const blocks = profile.educations.map((edu) => {
      const degreeMajor = [edu.degree.trim(), edu.major.trim()].filter(Boolean).join(' ');
      const titleParts = [edu.institution.trim(), degreeMajor].filter(Boolean);
      const lines = [`### ${titleParts.join(' | ')}`];

      const period =
        edu.startYear > 0 && edu.graduationYear > 0
          ? `${edu.startYear} – ${edu.graduationYear}`
          : edu.startYear > 0
            ? String(edu.startYear)
            : edu.graduationYear > 0
              ? String(edu.graduationYear)
              : '';
      const gpa = edu.gpa.trim() ? `${h.gpaLabel} ${edu.gpa.trim()} ${h.gpaFrom}` : '';
      const metaParts = [period, gpa].filter(Boolean);
      if (metaParts.length > 0) {
        lines.push(`*${metaParts.join(' | ')}*`);
      }
      return lines.join('\n');
    });
    sections.push(`## ${h.education}\n${blocks.join('\n\n')}`);
  }

  // 6. Pelatihan dan Sertifikasi (gabungan Experience.PELATIHAN + Certification)
  const trainings = profile.experiences.filter((exp) => exp.category === 'PELATIHAN');
  const certLines: string[] = [];
  for (const training of trainings) {
    const role = training.role.trim();
    const company = training.company.trim();
    const title =
      company && company.toLowerCase() !== role.toLowerCase() ? `${role}, ${company}` : role;
    if (!title) continue;
    const period = training.period.trim();
    certLines.push(period ? `- ${title} || ${period}` : `- ${title}`);
    for (const bullet of splitDescriptionToBullets(training.description)) {
      certLines.push(`- ${bullet}`);
    }
  }
  for (const cert of profile.certifications) {
    const name = cert.name.trim();
    if (!name) continue;
    const issuer = cert.issuer.trim();
    const title = issuer ? `${name}, ${issuer}` : name;
    const issuedAt = cert.issuedAt.trim();
    certLines.push(issuedAt ? `- ${title} || ${issuedAt}` : `- ${title}`);
  }
  if (certLines.length > 0) {
    sections.push(`## ${h.trainingAndCert}\n${certLines.join('\n')}`);
  }

  // 7. Organisasi (category === 'ORGANISASI')
  const organizations = profile.experiences.filter((exp) => exp.category === 'ORGANISASI');
  if (organizations.length > 0) {
    const blocks = organizations.map((org) => {
      const titleParts = [org.role.trim(), org.company.trim()].filter(Boolean);
      const lines = [`### ${titleParts.join(' | ')}`];
      if (org.period.trim()) lines.push(`*${org.period.trim()}*`);
      for (const bullet of splitDescriptionToBullets(org.description)) {
        lines.push(`- ${bullet}`);
      }
      return lines.join('\n');
    });
    sections.push(`## ${h.organizations}\n${blocks.join('\n\n')}`);
  }

  // 8. Bahasa (hanya skill bahasa dari Profil, level ditampilkan jujur tanpa mengarang)
  if (languageSkills.length > 0) {
    const labels = SKILL_LEVEL_DISPLAY[language];
    const items = languageSkills
      .map((skill) => `${skill.name.trim()} (${labels[skill.level]})`)
      .join(', ');
    sections.push(`## ${h.languages}\n${items}`);
  }

  return sections.join('\n\n');
}
