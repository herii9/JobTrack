// Router /api/profile dengan validasi Zod ketat untuk identitas dan CRUD 4 sub-bagian profil.

import { Router, type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import { AppError } from '../lib/errors.js';
import { uploadCvPdfMiddleware } from '../middleware/uploadCvPdf.js';
import { validateRequest } from '../middleware/validateRequest.js';
import {
  applyCvImportToProfile,
  parseRedactedCvWithAi,
  previewCvImport,
} from '../services/cvImportService.js';
import {
  createCertification,
  createEducation,
  createExperience,
  createProject,
  createSkill,
  deleteCertification,
  deleteEducation,
  deleteExperience,
  deleteProject,
  deleteSkill,
  getFullProfile,
  updateCertification,
  updateEducation,
  updateExperience,
  updateProfileIdentity,
  updateProject,
  updateSkill,
} from '../services/profileService.js';

export const profileRouter = Router();

const idParamSchema = z.object({
  id: z.coerce.number().int().positive('ID harus berupa bilangan bulat positif.'),
});

const identitySchema = z.object({
  fullName: z.string().trim().min(1, 'Nama lengkap wajib diisi.'),
  headline: z.string().trim().optional().default(''),
  email: z.string().trim().email('Format email tidak valid.'),
  phone: z.string().trim().optional().default(''),
  location: z.string().trim().optional().default(''),
  linkedinUrl: z.string().trim().optional().default(''),
  githubUrl: z.string().trim().optional().default(''),
  portfolioUrl: z.string().trim().optional().default(''),
  summary: z.string().trim().optional().default(''),
});

const educationSchema = z.object({
  institution: z.string().trim().min(1, 'Nama institusi wajib diisi.'),
  degree: z.string().trim().min(1, 'Jenjang wajib diisi.'),
  major: z.string().trim().min(1, 'Jurusan wajib diisi.'),
  startYear: z.coerce.number().int().min(1950).max(2100),
  graduationYear: z.coerce.number().int().min(1950).max(2100),
  gpa: z.string().trim().optional().default(''),
});

const skillSchema = z.object({
  name: z.string().trim().min(1, 'Nama skill wajib diisi.'),
  level: z.enum(['DASAR', 'MENENGAH', 'MAHIR']),
});

const experienceSchema = z.object({
  role: z.string().trim().min(1, 'Posisi wajib diisi.'),
  company: z.string().trim().min(1, 'Nama perusahaan wajib diisi.'),
  period: z.string().trim().min(1, 'Periode wajib diisi.'),
  description: z.string().trim().min(1, 'Deskripsi wajib diisi.'),
  category: z.enum(['KERJA', 'ORGANISASI', 'PELATIHAN']).optional().default('KERJA'),
});

const projectSchema = z.object({
  name: z.string().trim().min(1, 'Nama proyek wajib diisi.'),
  techStack: z.string().trim().min(1, 'Tech stack wajib diisi.'),
  description: z.string().trim().min(1, 'Deskripsi proyek wajib diisi.'),
  url: z.string().trim().optional().default(''),
  period: z.string().trim().optional().default(''),
});

const certificationSchema = z.object({
  name: z.string().trim().min(1, 'Nama sertifikasi wajib diisi.'),
  issuer: z.string().trim().optional().default(''),
  issuedAt: z.string().trim().optional().default(''),
  sortOrder: z.coerce.number().int().min(0).optional().default(0),
});

// Skema impor CV sengaja toleran terhadap string kosong agar field opsional yang tidak ditemukan di CV tidak gagal validasi.
const detectedIdentitySchema = z
  .object({
    fullName: z.string().trim().optional().default(''),
    email: z.string().trim().optional().default(''),
    phone: z.string().trim().optional().default(''),
    location: z.string().trim().optional().default(''),
    linkedinUrl: z.string().trim().optional().default(''),
    githubUrl: z.string().trim().optional().default(''),
    portfolioUrl: z.string().trim().optional().default(''),
  })
  .optional()
  .default({});

const parseCvSchema = z.object({
  redactedText: z.string().trim().min(1, 'Teks CV teredaksi wajib diisi.'),
  detectedIdentity: detectedIdentitySchema,
});

const applyCvSchema = z.object({
  identity: z
    .object({
      fullName: z.string().trim().optional().default(''),
      headline: z.string().trim().optional().default(''),
      email: z.string().trim().optional().default(''),
      phone: z.string().trim().optional().default(''),
      location: z.string().trim().optional().default(''),
      linkedinUrl: z.string().trim().optional().default(''),
      githubUrl: z.string().trim().optional().default(''),
      portfolioUrl: z.string().trim().optional().default(''),
      summary: z.string().trim().optional().default(''),
    })
    .optional()
    .default({}),
  educations: z
    .array(
      z.object({
        institution: z.string().trim().optional().default(''),
        degree: z.string().trim().optional().default(''),
        major: z.string().trim().optional().default(''),
        startYear: z.coerce.number().int().min(0).max(2100).optional().default(0),
        graduationYear: z.coerce.number().int().min(0).max(2100).optional().default(0),
        gpa: z.string().trim().optional().default(''),
      })
    )
    .optional()
    .default([]),
  skills: z
    .array(
      z.object({
        name: z.string().trim().optional().default(''),
        level: z.enum(['DASAR', 'MENENGAH', 'MAHIR']).optional().default('MENENGAH'),
      })
    )
    .optional()
    .default([]),
  experiences: z
    .array(
      z.object({
        role: z.string().trim().optional().default(''),
        company: z.string().trim().optional().default(''),
        period: z.string().trim().optional().default(''),
        description: z.string().trim().optional().default(''),
        category: z.enum(['KERJA', 'ORGANISASI', 'PELATIHAN']).optional().default('KERJA'),
      })
    )
    .optional()
    .default([]),
  projects: z
    .array(
      z.object({
        name: z.string().trim().optional().default(''),
        techStack: z.string().trim().optional().default(''),
        description: z.string().trim().optional().default(''),
        url: z.string().trim().optional().default(''),
        period: z.string().trim().optional().default(''),
      })
    )
    .optional()
    .default([]),
  certifications: z
    .array(
      z.object({
        name: z.string().trim().optional().default(''),
        issuer: z.string().trim().optional().default(''),
        issuedAt: z.string().trim().optional().default(''),
      })
    )
    .optional()
    .default([]),
});

function asyncRoute(handler: (req: Request, res: Response) => Promise<void>) {
  return (req: Request, res: Response, next: NextFunction) => {
    handler(req, res).catch(next);
  };
}

profileRouter.get(
  '/',
  asyncRoute(async (_req, res) => {
    const data = await getFullProfile();
    res.status(200).json(data);
  })
);

profileRouter.put(
  '/identity',
  validateRequest({ body: identitySchema }),
  asyncRoute(async (req, res) => {
    const data = await updateProfileIdentity(req.body);
    res.status(200).json(data);
  })
);

// Educations
profileRouter.post(
  '/educations',
  validateRequest({ body: educationSchema }),
  asyncRoute(async (req, res) => {
    const data = await createEducation(req.body);
    res.status(201).json(data);
  })
);
profileRouter.put(
  '/educations/:id',
  validateRequest({ params: idParamSchema, body: educationSchema }),
  asyncRoute(async (req, res) => {
    const data = await updateEducation(Number(req.params.id), req.body);
    res.status(200).json(data);
  })
);
profileRouter.delete(
  '/educations/:id',
  validateRequest({ params: idParamSchema }),
  asyncRoute(async (req, res) => {
    await deleteEducation(Number(req.params.id));
    res.status(204).send();
  })
);

// Skills
profileRouter.post(
  '/skills',
  validateRequest({ body: skillSchema }),
  asyncRoute(async (req, res) => {
    const data = await createSkill(req.body);
    res.status(201).json(data);
  })
);
profileRouter.put(
  '/skills/:id',
  validateRequest({ params: idParamSchema, body: skillSchema }),
  asyncRoute(async (req, res) => {
    const data = await updateSkill(Number(req.params.id), req.body);
    res.status(200).json(data);
  })
);
profileRouter.delete(
  '/skills/:id',
  validateRequest({ params: idParamSchema }),
  asyncRoute(async (req, res) => {
    await deleteSkill(Number(req.params.id));
    res.status(204).send();
  })
);

// Experiences
profileRouter.post(
  '/experiences',
  validateRequest({ body: experienceSchema }),
  asyncRoute(async (req, res) => {
    const data = await createExperience(req.body);
    res.status(201).json(data);
  })
);
profileRouter.put(
  '/experiences/:id',
  validateRequest({ params: idParamSchema, body: experienceSchema }),
  asyncRoute(async (req, res) => {
    const data = await updateExperience(Number(req.params.id), req.body);
    res.status(200).json(data);
  })
);
profileRouter.delete(
  '/experiences/:id',
  validateRequest({ params: idParamSchema }),
  asyncRoute(async (req, res) => {
    await deleteExperience(Number(req.params.id));
    res.status(204).send();
  })
);

// Projects
profileRouter.post(
  '/projects',
  validateRequest({ body: projectSchema }),
  asyncRoute(async (req, res) => {
    const data = await createProject(req.body);
    res.status(201).json(data);
  })
);
profileRouter.put(
  '/projects/:id',
  validateRequest({ params: idParamSchema, body: projectSchema }),
  asyncRoute(async (req, res) => {
    const data = await updateProject(Number(req.params.id), req.body);
    res.status(200).json(data);
  })
);
profileRouter.delete(
  '/projects/:id',
  validateRequest({ params: idParamSchema }),
  asyncRoute(async (req, res) => {
    await deleteProject(Number(req.params.id));
    res.status(204).send();
  })
);

// Certifications
profileRouter.post(
  '/certifications',
  validateRequest({ body: certificationSchema }),
  asyncRoute(async (req, res) => {
    const data = await createCertification(req.body);
    res.status(201).json(data);
  })
);
profileRouter.put(
  '/certifications/:id',
  validateRequest({ params: idParamSchema, body: certificationSchema }),
  asyncRoute(async (req, res) => {
    const data = await updateCertification(Number(req.params.id), req.body);
    res.status(200).json(data);
  })
);
profileRouter.delete(
  '/certifications/:id',
  validateRequest({ params: idParamSchema }),
  asyncRoute(async (req, res) => {
    await deleteCertification(Number(req.params.id));
    res.status(204).send();
  })
);

// Impor CV (PDF lokal -> pratinjau redaksi -> parse AI terkonfirmasi -> simpan aditif)
profileRouter.post(
  '/import-cv/preview',
  uploadCvPdfMiddleware,
  asyncRoute(async (req, res) => {
    if (!req.file) {
      throw new AppError(400, 'VALIDATION_ERROR', 'File PDF CV wajib diunggah.');
    }
    const data = await previewCvImport(req.file.path);
    res.status(200).json(data);
  })
);

profileRouter.post(
  '/import-cv/parse',
  validateRequest({ body: parseCvSchema }),
  asyncRoute(async (req, res) => {
    const data = await parseRedactedCvWithAi(req.body);
    res.status(200).json(data);
  })
);

profileRouter.post(
  '/import-cv/apply',
  validateRequest({ body: applyCvSchema }),
  asyncRoute(async (req, res) => {
    const data = await applyCvImportToProfile(req.body);
    res.status(200).json(data);
  })
);
