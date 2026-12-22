// Router /api/jobs/:jobId/suggestions untuk membaca, menghasilkan saran AI, dan menyimpan keputusan Setuju/Edit/Tolak.

import { Router, type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import { validateRequest } from '../middleware/validateRequest.js';
import {
  generateJobSuggestions,
  getJobSuggestions,
  updateSuggestionDecision,
} from '../services/suggestionService.js';

export const suggestionsRouter = Router({ mergeParams: true });

const jobIdParamSchema = z.object({
  jobId: z.coerce.number().int().positive('ID lowongan harus bilangan bulat positif.'),
});

const suggestionParamSchema = z.object({
  jobId: z.coerce.number().int().positive('ID lowongan harus bilangan bulat positif.'),
  suggestionId: z.coerce.number().int().positive('ID saran harus bilangan bulat positif.'),
});

const updateDecisionSchema = z
  .object({
    decision: z.enum(['APPROVED', 'EDITED', 'REJECTED']),
    editedText: z.string().nullable().optional(),
  })
  .refine(
    (data) => data.decision !== 'EDITED' || Boolean(data.editedText && data.editedText.trim()),
    {
      message: 'Teks edit wajib diisi saat memilih keputusan Edit.',
      path: ['editedText'],
    }
  );

function asyncRoute(handler: (req: Request, res: Response) => Promise<void>) {
  return (req: Request, res: Response, next: NextFunction) => {
    handler(req, res).catch(next);
  };
}

suggestionsRouter.get(
  '/',
  validateRequest({ params: jobIdParamSchema }),
  asyncRoute(async (req, res) => {
    const data = await getJobSuggestions(Number(req.params.jobId));
    res.status(200).json(data);
  })
);

suggestionsRouter.post(
  '/generate',
  validateRequest({ params: jobIdParamSchema }),
  asyncRoute(async (req, res) => {
    const data = await generateJobSuggestions(Number(req.params.jobId));
    res.status(200).json(data);
  })
);

suggestionsRouter.patch(
  '/:suggestionId',
  validateRequest({ params: suggestionParamSchema, body: updateDecisionSchema }),
  asyncRoute(async (req, res) => {
    const updated = await updateSuggestionDecision(
      Number(req.params.jobId),
      Number(req.params.suggestionId),
      req.body
    );
    res.status(200).json(updated);
  })
);
