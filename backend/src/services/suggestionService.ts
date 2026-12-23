// Layanan Saran AI: analisis kecocokan profil vs lowongan dengan redaksi identitas dua arah, filter skill kurang pada CV, dan keputusan Setuju/Edit/Tolak.

import type { AiSuggestion, SuggestionDecision } from '@prisma/client';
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
import { mapJobDetail } from './jobService.js';
import { ensureProfile } from './profileService.js';
import { ensureSettings } from './settingsService.js';

const suggestionAiSchema = z.object({
  matchScore: z.number().min(0).max(100),
  matchReason: z.string().default(''),
  matchedSkills: z.array(z.string()).default([]),
  missingSkills: z.array(z.string()).default([]),
  suggestions: z
    .array(
      z.object({
        targetDoc: z.enum(['CV', 'COVER_LETTER']),
        section: z.string().min(1),
        beforeText: z.string().default(''),
        afterText: z.string().min(1),
        reason: z.string().default(''),
      })
    )
    .default([]),
});

function toStringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : [];
}

function mapSuggestionItem(row: AiSuggestion) {
  return {
    id: row.id,
    jobId: row.jobPostingId,
    targetDoc: row.targetDoc,
    section: row.section,
    beforeText: row.beforeText,
    afterText: row.afterText,
    reason: row.reason,
    decision: row.decision,
    editedText: row.editedText ?? null,
  };
}

/** Menolak saran target CV yang mencoba menyisipkan skill dari missingSkills yang tidak dimiliki di Profile. */
function introducesMissingSkill(
  beforeText: string,
  afterText: string,
  missingSkills: string[],
  ownedSkillsLower: Set<string>
): boolean {
  const beforeLower = beforeText.toLowerCase();
  const afterLower = afterText.toLowerCase();

  return missingSkills.some((skill) => {
    const skillClean = skill.trim();
    const skillLower = skillClean.toLowerCase();
    if (!skillLower || ownedSkillsLower.has(skillLower)) return false;
    return afterLower.includes(skillLower) && !beforeLower.includes(skillLower);
  });
}

async function buildSuggestionsResponse(jobId: number) {
  const job = await prisma.jobPosting.findUnique({
    where: { id: jobId },
    include: {
      suggestions: { orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }] },
    },
  });

  if (!job) {
    throw new AppError(404, 'NOT_FOUND', 'Lowongan tidak ditemukan.');
  }

  const decidedCount = job.suggestions.filter((item) => item.decision !== 'PENDING').length;

  return {
    job: mapJobDetail(job),
    matchedSkills: toStringArray(job.matchedSkills),
    missingSkills: toStringArray(job.missingSkills),
    suggestions: job.suggestions.map(mapSuggestionItem),
    decidedCount,
    totalCount: job.suggestions.length,
  };
}

export async function getJobSuggestions(jobId: number) {
  return buildSuggestionsResponse(jobId);
}

/** Menghasilkan analisis kecocokan dan saran CV/CL dengan redaksi identitas sebelum panggilan AI dan pengisian ulang lokal sesudahnya. */
export async function generateJobSuggestions(jobId: number) {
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
    prisma.jobPosting.findUnique({ where: { id: jobId } }),
  ]);

  if (!job) {
    throw new AppError(404, 'NOT_FOUND', 'Lowongan tidak ditemukan.');
  }

  const identityMap = buildIdentityMap(profile);
  const safeProfile = redactProfileForAi(profile, identityMap);
  const langLabel =
    settings.documentLanguage === 'EN' ? 'Bahasa Inggris (English)' : 'Bahasa Indonesia';

  const systemPrompt = [
    'Anda adalah asisten karir jujur untuk fresh graduate Informatika.',
    'Gunakan HANYA fakta pengalaman, pendidikan, proyek, sertifikasi, dan skill dari profil yang diberikan (0 skill/pengalaman/sertifikasi karangan).',
    'DILARANG menambahkan skill yang tidak dimiliki kandidat (missingSkills) ke saran CV.',
    'Gunakan penanda {{NAMA}}, {{KONTAK}} apa adanya. Jangan mengarang nama, email, atau telepon.',
    `Seluruh saran teks (beforeText, afterText, reason, matchReason) wajib dalam ${langLabel}.`,
    'Kembalikan JSON murni tanpa penjelasan tambahan.',
  ].join(' ');

  const userPrompt = JSON.stringify({
    instruction:
      'Analisis kecocokan profil dengan lowongan berikut dan buat minimal 4 saran penyesuaian (CV dan COVER_LETTER).',
    outputFormat: {
      matchScore: '0-100',
      matchReason: 'string',
      matchedSkills: ['string'],
      missingSkills: ['string'],
      suggestions: [
        {
          targetDoc: 'CV | COVER_LETTER',
          section: 'string',
          beforeText: 'string',
          afterText: 'string',
          reason: 'string',
        },
      ],
    },
    profile: safeProfile,
    job: {
      title: job.title,
      company: job.company,
      location: job.location,
      workType: job.workType,
      description: redactText(job.description, identityMap),
      requirements: toStringArray(job.requirements),
    },
  });

  // Pastikan tidak ada nilai identitas yang tersisa sebelum payload dikirim ke penyedia AI.
  assertNoIdentityLeak({ systemPrompt, userPrompt }, identityMap);

  const aiResult = await callTextJson({
    systemPrompt,
    userPrompt,
    schema: suggestionAiSchema,
  });

  const ownedSkillsLower = new Set(profile.skills.map((s) => s.name.trim().toLowerCase()));
  const missingSkills = aiResult.missingSkills ?? [];

  // Buang saran CV yang mencoba menambahkan skill dari missingSkills, lalu isi ulang penanda identitas lokal.
  const validSuggestions = (aiResult.suggestions ?? [])
    .filter((item) => {
      if (item.targetDoc !== 'CV') return true;
      return !introducesMissingSkill(item.beforeText ?? '', item.afterText, missingSkills, ownedSkillsLower);
    })
    .map((item, idx) => ({
      jobPostingId: jobId,
      targetDoc: item.targetDoc,
      section: restoreIdentity(item.section, identityMap),
      beforeText: restoreIdentity(item.beforeText ?? '', identityMap),
      afterText: restoreIdentity(item.afterText, identityMap),
      reason: restoreIdentity(item.reason ?? '', identityMap),
      decision: 'PENDING' as SuggestionDecision,
      editedText: null,
      sortOrder: idx,
    }));

  const clampedScore = Math.max(0, Math.min(100, Math.round(aiResult.matchScore)));

  await prisma.$transaction(async (tx) => {
    await tx.aiSuggestion.deleteMany({ where: { jobPostingId: jobId } });
    if (validSuggestions.length > 0) {
      await tx.aiSuggestion.createMany({ data: validSuggestions });
    }
    await tx.jobPosting.update({
      where: { id: jobId },
      data: {
        matchScore: clampedScore,
        matchReason: restoreIdentity(aiResult.matchReason ?? '', identityMap),
        matchedSkills: aiResult.matchedSkills ?? [],
        missingSkills,
      },
    });
  });

  return buildSuggestionsResponse(jobId);
}

export async function updateSuggestionDecision(
  jobId: number,
  suggestionId: number,
  input: { decision: SuggestionDecision; editedText?: string | null }
) {
  const existing = await prisma.aiSuggestion.findFirst({
    where: { id: suggestionId, jobPostingId: jobId },
  });
  if (!existing) {
    throw new AppError(404, 'NOT_FOUND', 'Item saran tidak ditemukan.');
  }

  const updated = await prisma.aiSuggestion.update({
    where: { id: suggestionId },
    data: {
      decision: input.decision,
      editedText: input.decision === 'EDITED' ? (input.editedText ?? '').trim() : null,
    },
  });

  return mapSuggestionItem(updated);
}
