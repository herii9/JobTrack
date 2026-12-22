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
  cvMarkdown: z.string().min(1),
  coverLetterMarkdown: z.string().min(1),
  emailSubject: z.string().optional().default(''),
  emailBody: z.string().optional().default(''),
});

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

  const systemPrompt = [
    'Anda adalah penyusun CV ATS satu kolom, Cover Letter, dan draft email lamaran yang jujur.',
    'Gunakan HANYA fakta dari profil master (0 skill atau pengalaman karangan).',
    'DILARANG menambahkan skill dari daftar forbiddenMissingSkills ke CV.',
    'Gunakan penanda {{NAMA}}, {{KONTAK}} apa adanya. Jangan mengarang nama, email, atau telepon.',
    'Struktur cvMarkdown wajib mengikuti konvensi: # {{NAMA}}, baris berikutnya {{KONTAK}}, heading bagian kapital (## RINGKASAN PROFIL / ## SUMMARY, ## PENGALAMAN / ## EXPERIENCE, ## PENDIDIKAN / ## EDUCATION, ## PROYEK / ## PROJECTS, ## KEAHLIAN / ## SKILLS), dan baris entri memakai ### Judul || Periode.',
    `Seluruh dokumen wajib ditulis dalam ${langLabel}.`,
    'Kembalikan JSON murni.',
  ].join(' ');

  const userPrompt = JSON.stringify({
    language: settings.documentLanguage,
    applyMethod: job.applyMethod,
    subjectFormat: isEmail ? (job.subjectFormat ?? '') : '',
    forbiddenMissingSkills: missingSkills,
    approvedSuggestions: appliedSuggestions,
    profile: safeProfile,
    job: {
      title: job.title,
      company: job.company,
      location: job.location,
      description: redactText(job.description, identityMap),
      requirements: toStringArray(job.requirements),
    },
    outputFormat: {
      cvMarkdown: 'string Markdown',
      coverLetterMarkdown: 'string Markdown (penutup memakai {{NAMA}})',
      emailSubject: isEmail
        ? 'string mengikuti subjectFormat bila tersedia'
        : 'string kosong',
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

  // Isi ulang seluruh penanda identitas secara lokal sebelum disimpan ke database.
  const cvMarkdown = restoreIdentity(aiResult.cvMarkdown, identityMap);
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
