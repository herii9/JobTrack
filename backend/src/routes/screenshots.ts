// Router /api/screenshots untuk ekstraksi AI Vision, pratinjau gambar aman, dan konfirmasi menjadi lowongan.

import { Router, type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import { uploadScreenshotsMiddleware } from '../middleware/uploadScreenshot.js';
import { validateRequest } from '../middleware/validateRequest.js';
import {
  confirmScreenshotJob,
  extractFromUploads,
  getScreenshotPreviewFile,
} from '../services/screenshotService.js';

export const screenshotsRouter = Router();

const idParamSchema = z.object({
  id: z.coerce.number().int().positive('ID screenshot harus bilangan bulat positif.'),
});

const confirmSchema = z.object({
  uploadIds: z.array(z.number().int().positive()).default([]),
  title: z.string().trim().min(1, 'Judul posisi wajib diisi.'),
  company: z.string().trim().min(1, 'Nama perusahaan wajib diisi.'),
  location: z.string().trim().min(1, 'Lokasi wajib diisi.'),
  workType: z.enum(['ONSITE', 'HYBRID', 'REMOTE']),
  applyMethod: z.enum(['EMAIL', 'PORTAL']),
  applyTarget: z.string().trim().min(1, 'Tujuan lamaran wajib diisi.'),
  subjectFormat: z.string().trim().optional().default(''),
  salaryRange: z.string().trim().optional().default(''),
  deadline: z.string().trim().optional().default(''),
  // Deskripsi opsional karena poster lowongan terkadang hanya memuat daftar syarat tanpa paragraf deskripsi.
  description: z.string().trim().optional().default(''),
  requirements: z.array(z.string().trim().min(1)).default([]),
  saveToTracker: z.boolean().default(true),
});

function asyncRoute(handler: (req: Request, res: Response) => Promise<void>) {
  return (req: Request, res: Response, next: NextFunction) => {
    handler(req, res).catch(next);
  };
}

screenshotsRouter.post(
  '/extract',
  uploadScreenshotsMiddleware,
  asyncRoute(async (req, res) => {
    const files = (req.files as Express.Multer.File[] | undefined) ?? [];
    const baseUrl = `${req.protocol}://${req.get('host')}`;
    const result = await extractFromUploads(files, baseUrl);
    res.status(200).json(result);
  })
);

screenshotsRouter.get(
  '/:id/preview',
  validateRequest({ params: idParamSchema }),
  asyncRoute(async (req, res) => {
    const fileInfo = await getScreenshotPreviewFile(Number(req.params.id));
    res.setHeader('Content-Type', fileInfo.mimeType);
    res.sendFile(fileInfo.filePath);
  })
);

screenshotsRouter.post(
  '/confirm',
  validateRequest({ body: confirmSchema }),
  asyncRoute(async (req, res) => {
    const result = await confirmScreenshotJob(req.body);
    res.status(201).json(result);
  })
);
