// Layanan ekstraksi screenshot lowongan via AI Vision (tanpa membaca data Profil/UserSettings demi privasi), preview aman, dan konfirmasi menjadi JobPosting.

import fs from 'node:fs/promises';
import path from 'node:path';
import type { ApplyMethod, WorkType } from '@prisma/client';
import { z } from 'zod';
import { callVisionJson } from '../lib/aiClient.js';
import { AppError } from '../lib/errors.js';
import { prisma } from '../lib/prisma.js';
import { resolveUploadDir } from '../middleware/uploadScreenshot.js';
import { mapJobDetail } from './jobService.js';

const UNREADABLE_ERROR_MESSAGE =
  'Teks terlalu kecil atau buram. Unggah ulang dengan resolusi minimal 1080 px.';

const EMPTY_EXTRACTED = {
  title: '',
  company: '',
  location: '',
  workType: 'ONSITE' as WorkType,
  applyMethod: 'EMAIL' as ApplyMethod,
  applyTarget: '',
  subjectFormat: '',
  salaryRange: '',
  deadline: '',
  description: '',
  requirements: [] as string[],
};

// Skema respons AI Vision yang divalidasi Zod sebelum dikirim ke frontend atau disimpan ke database.
const visionExtractionSchema = z.object({
  readable: z.boolean(),
  extracted: z
    .object({
      title: z.string().default(''),
      company: z.string().default(''),
      location: z.string().default(''),
      workType: z.enum(['ONSITE', 'HYBRID', 'REMOTE']).default('ONSITE'),
      applyMethod: z.enum(['EMAIL', 'PORTAL']).default('EMAIL'),
      applyTarget: z.string().default(''),
      subjectFormat: z.string().default(''),
      salaryRange: z.string().default(''),
      deadline: z.string().default(''),
      description: z.string().default(''),
      requirements: z.array(z.string()).default([]),
    })
    .default(EMPTY_EXTRACTED),
  confidence: z.record(z.number().min(0).max(100)).default({}),
});

export interface ConfirmScreenshotJobPayload {
  uploadIds: number[];
  title: string;
  company: string;
  location: string;
  workType: WorkType;
  applyMethod: ApplyMethod;
  applyTarget: string;
  subjectFormat?: string;
  salaryRange?: string;
  deadline?: string;
  description: string;
  requirements: string[];
  saveToTracker: boolean;
}

const SYSTEM_PROMPT = [
  'Anda adalah asisten ekstraksi informasi lowongan kerja dari tangkapan layar.',
  'Ekstrak hanya informasi lowongan yang terlihat jelas pada gambar dan kembalikan JSON murni.',
  'Jangan mengarang data yang tidak terlihat; isi string kosong jika tidak ditemukan dan beri skor keyakinan 0.',
].join(' ');

const USER_PROMPT = [
  'Baca seluruh gambar tangkapan layar lowongan ini lalu kembalikan JSON dengan format:',
  '{',
  '  "readable": true/false (false jika gambar buram, kosong, atau teks tidak terbaca),',
  '  "extracted": {',
  '    "title": "",',
  '    "company": "",',
  '    "location": "",',
  '    "workType": "ONSITE" | "HYBRID" | "REMOTE",',
  '    "applyMethod": "EMAIL" | "PORTAL",',
  '    "applyTarget": "",',
  '    "subjectFormat": "",',
  '    "salaryRange": "",',
  '    "deadline": "YYYY-MM-DD atau kosong",',
  '    "description": "ringkasan singkat dari seluruh teks lowongan yang terbaca (tugas, syarat, benefit); jangan mengarang di luar teks gambar",',
  '    "requirements": ["daftar syarat/skill yang terbaca pada gambar"]',
  '  },',
  '  "confidence": { "title": 0-100, "company": 0-100, "location": 0-100, "applyTarget": 0-100, "deadline": 0-100 }',
  '}',
].join('\n');

function toDateOnly(value: Date | null): string | null {
  if (!value) return null;
  return value.toISOString().slice(0, 10);
}

function parseOptionalDate(raw?: string): Date | null {
  if (!raw || !raw.trim()) return null;
  const parsed = new Date(raw.length === 10 ? `${raw}T00:00:00.000Z` : raw);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

/** Mengubah peta skor 0–100 dari AI menjadi objek confidence dengan flag needsReview bila skor < 80. */
function buildConfidenceMap(rawScores: Record<string, number>) {
  const result: Record<string, { score: number; needsReview: boolean }> = {};
  for (const [field, score] of Object.entries(rawScores)) {
    const clamped = Math.max(0, Math.min(100, Math.round(score)));
    result[field] = {
      score: clamped,
      needsReview: clamped < 80,
    };
  }
  return result;
}

/** Menyimpan file upload ke DB, memanggil AI Vision hanya dengan gambar lowongan, lalu memperbarui status ekstraksi. */
export async function extractFromUploads(files: Express.Multer.File[], baseUrl: string) {
  if (!files || files.length === 0) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Pilih minimal satu gambar screenshot lowongan.');
  }

  // Simpan record awal di DB dengan status PENDING (sesuai enum ExtractionStatus di schema.prisma).
  const uploadRows = await Promise.all(
    files.map((file) =>
      prisma.screenshotUpload.create({
        data: {
          originalName: file.originalname,
          filePath: file.path,
          mimeType: file.mimetype,
          sizeBytes: file.size,
          extractionStatus: 'PENDING',
        },
      })
    )
  );

  const uploadIds = uploadRows.map((row) => row.id);
  const previewUrls = uploadIds.map((id) => `${baseUrl}/api/screenshots/${id}/preview`);

  // Baca gambar sebagai base64; jangan pernah mencatat isi base64 atau hasil ekstraksi ke log.
  const images = await Promise.all(
    files.map(async (file) => {
      const buffer = await fs.readFile(file.path);
      return {
        mimeType: file.mimetype,
        base64: buffer.toString('base64'),
      };
    })
  );

  try {
    const aiResult = await callVisionJson({
      systemPrompt: SYSTEM_PROMPT,
      userPrompt: USER_PROMPT,
      images,
      schema: visionExtractionSchema,
    });

    if (!aiResult.readable) {
      await prisma.screenshotUpload.updateMany({
        where: { id: { in: uploadIds } },
        data: {
          extractionStatus: 'FAILED',
          errorMessage: UNREADABLE_ERROR_MESSAGE,
        },
      });

      return {
        uploadIds,
        status: 'FAILED' as const,
        errorMessage: UNREADABLE_ERROR_MESSAGE,
        previewUrls,
        extracted: EMPTY_EXTRACTED,
        confidence: {},
      };
    }

    const confidenceMap = buildConfidenceMap(aiResult.confidence ?? {});

    await prisma.screenshotUpload.updateMany({
      where: { id: { in: uploadIds } },
      data: {
        extractionStatus: 'COMPLETED',
        extractedData: aiResult.extracted,
        confidenceMap,
        errorMessage: null,
      },
    });

    return {
      uploadIds,
      status: 'COMPLETED' as const,
      previewUrls,
      extracted: aiResult.extracted,
      confidence: confidenceMap,
    };
  } catch (err) {
    await prisma.screenshotUpload.updateMany({
      where: { id: { in: uploadIds } },
      data: {
        extractionStatus: 'FAILED',
        errorMessage:
          err instanceof AppError ? err.message : 'Gagal memproses screenshot dengan layanan AI.',
      },
    });
    throw err;
  }
}

/** Mengambil path file preview terverifikasi berdasarkan ID database dan mencegah path traversal di luar UPLOAD_DIR. */
export async function getScreenshotPreviewFile(id: number) {
  const row = await prisma.screenshotUpload.findUnique({ where: { id } });
  if (!row) {
    throw new AppError(404, 'NOT_FOUND', 'File screenshot tidak ditemukan.');
  }

  const uploadDir = resolveUploadDir();
  const resolvedPath = path.resolve(row.filePath);
  const relative = path.relative(uploadDir, resolvedPath);

  if (relative.startsWith('..') || path.isAbsolute(relative)) {
    throw new AppError(404, 'NOT_FOUND', 'File screenshot tidak valid.');
  }

  return {
    filePath: resolvedPath,
    mimeType: row.mimeType,
  };
}

/** Mengonfirmasi hasil ekstraksi screenshot menjadi JobPosting bersumber SCREENSHOT dan opsional menyimpannya ke Tracker. */
export async function confirmScreenshotJob(input: ConfirmScreenshotJobPayload) {
  return prisma.$transaction(async (tx) => {
    const job = await tx.jobPosting.create({
      data: {
        title: input.title,
        company: input.company,
        location: input.location,
        workType: input.workType,
        description: input.description,
        requirements: input.requirements,
        salaryRange: input.salaryRange?.trim() ? input.salaryRange.trim() : null,
        applyMethod: input.applyMethod,
        applyTarget: input.applyTarget,
        subjectFormat: input.subjectFormat?.trim() ? input.subjectFormat.trim() : null,
        deadline: parseOptionalDate(input.deadline),
        postedAt: new Date(),
        source: 'SCREENSHOT',
        matchScore: 0,
        matchReason: '',
        matchedSkills: [],
        missingSkills: [],
        cardState: input.saveToTracker ? 'SAVED' : 'ACTIVE',
      },
    });

    if (input.uploadIds.length > 0) {
      await tx.screenshotUpload.updateMany({
        where: { id: { in: input.uploadIds } },
        data: { jobPostingId: job.id },
      });
    }

    let applicationPayload = undefined;
    if (input.saveToTracker) {
      const appRow = await tx.application.create({
        data: {
          jobPostingId: job.id,
          status: 'DISIMPAN',
          notes: '',
        },
      });
      applicationPayload = {
        id: appRow.id,
        jobId: appRow.jobPostingId,
        status: appRow.status,
        appliedAt: toDateOnly(appRow.appliedAt),
        notes: appRow.notes,
        statusUpdatedAt: appRow.statusUpdatedAt.toISOString(),
        hasDocument: false,
        job: mapJobDetail(job),
      };
    }

    return {
      job: mapJobDetail(job),
      ...(applicationPayload ? { application: applicationPayload } : {}),
    };
  });
}
