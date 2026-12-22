// Router /api/jobs/:jobId/documents untuk membaca, menghasilkan dokumen awal, dan menyimpan edit manual.

import { Router, type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import { validateRequest } from '../middleware/validateRequest.js';
import {
  generateJobDocument,
  getJobDocument,
  saveJobDocument,
} from '../services/documentService.js';

export const documentsRouter = Router({ mergeParams: true });

const jobIdParamSchema = z.object({
  jobId: z.coerce.number().int().positive('ID lowongan harus bilangan bulat positif.'),
});

const saveDocumentSchema = z.object({
  cvMarkdown: z.string(),
  coverLetterMarkdown: z.string(),
  emailTo: z.string().optional().default(''),
  emailSubject: z.string().optional().default(''),
  emailBody: z.string().optional().default(''),
});

function asyncRoute(handler: (req: Request, res: Response) => Promise<void>) {
  return (req: Request, res: Response, next: NextFunction) => {
    handler(req, res).catch(next);
  };
}

documentsRouter.get(
  '/',
  validateRequest({ params: jobIdParamSchema }),
  asyncRoute(async (req, res) => {
    const data = await getJobDocument(Number(req.params.jobId));
    res.status(200).json(data);
  })
);

documentsRouter.post(
  '/generate',
  validateRequest({ params: jobIdParamSchema }),
  asyncRoute(async (req, res) => {
    const data = await generateJobDocument(Number(req.params.jobId));
    res.status(200).json(data);
  })
);

documentsRouter.put(
  '/',
  validateRequest({ params: jobIdParamSchema, body: saveDocumentSchema }),
  asyncRoute(async (req, res) => {
    const data = await saveJobDocument(Number(req.params.jobId), req.body);
    res.status(200).json(data);
  })
);
