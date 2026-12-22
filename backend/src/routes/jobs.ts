// Router /api/jobs untuk daftar, detail, tambah manual, simpan idempoten, lewati, dan tandai terkirim manual.

import { Router, type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import { validateRequest } from '../middleware/validateRequest.js';
import { markJobAsSubmitted } from '../services/applicationService.js';
import { createJob, getJobById, listJobs, saveJob, skipJob } from '../services/jobService.js';

export const jobsRouter = Router();

const idParamSchema = z.object({
  id: z.coerce.number().int().positive('ID lowongan harus bilangan bulat positif.'),
});

const listJobsQuerySchema = z.object({
  cardState: z.enum(['ACTIVE', 'SAVED', 'SKIPPED']).optional(),
  q: z.string().optional(),
  location: z.string().optional(),
  workType: z.enum(['ONSITE', 'HYBRID', 'REMOTE']).optional(),
  sort: z.enum(['relevance', 'date', 'salary']).optional(),
});

const createJobSchema = z.object({
  title: z.string().trim().min(1, 'Judul posisi wajib diisi.'),
  company: z.string().trim().min(1, 'Nama perusahaan wajib diisi.'),
  location: z.string().trim().min(1, 'Lokasi wajib diisi.'),
  workType: z.enum(['ONSITE', 'HYBRID', 'REMOTE']),
  description: z.string().trim().min(1, 'Deskripsi wajib diisi.'),
  requirements: z.array(z.string().trim().min(1)).default([]),
  salaryRange: z.string().trim().nullable().optional(),
  applyMethod: z.enum(['EMAIL', 'PORTAL']),
  applyTarget: z.string().trim().min(1, 'Tujuan lamaran wajib diisi.'),
  subjectFormat: z.string().trim().nullable().optional(),
  deadline: z.string().trim().nullable().optional(),
  source: z.enum(['SEARCH', 'SCREENSHOT', 'MANUAL']).optional().default('MANUAL'),
});

function asyncRoute(handler: (req: Request, res: Response) => Promise<void>) {
  return (req: Request, res: Response, next: NextFunction) => {
    handler(req, res).catch(next);
  };
}

jobsRouter.get(
  '/',
  validateRequest({ query: listJobsQuerySchema }),
  asyncRoute(async (req, res) => {
    const items = await listJobs(req.query);
    res.status(200).json({ items });
  })
);

jobsRouter.get(
  '/:id',
  validateRequest({ params: idParamSchema }),
  asyncRoute(async (req, res) => {
    const job = await getJobById(Number(req.params.id));
    res.status(200).json(job);
  })
);

jobsRouter.post(
  '/',
  validateRequest({ body: createJobSchema }),
  asyncRoute(async (req, res) => {
    const job = await createJob(req.body);
    res.status(201).json(job);
  })
);

jobsRouter.post(
  '/:id/save',
  validateRequest({ params: idParamSchema }),
  asyncRoute(async (req, res) => {
    const result = await saveJob(Number(req.params.id));
    res.status(200).json(result);
  })
);

jobsRouter.post(
  '/:id/skip',
  validateRequest({ params: idParamSchema }),
  asyncRoute(async (req, res) => {
    await skipJob(Number(req.params.id));
    res.status(204).send();
  })
);

jobsRouter.post(
  '/:id/mark-submitted',
  validateRequest({ params: idParamSchema }),
  asyncRoute(async (req, res) => {
    const app = await markJobAsSubmitted(Number(req.params.id));
    res.status(200).json(app);
  })
);
