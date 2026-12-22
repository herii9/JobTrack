// Router /api/applications untuk daftar tracker terfilter, pembaruan status/catatan manual, dan hapus entri.

import { Router, type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import { validateRequest } from '../middleware/validateRequest.js';
import {
  deleteApplication,
  listApplications,
  updateApplication,
} from '../services/applicationService.js';

export const applicationsRouter = Router();

const idParamSchema = z.object({
  id: z.coerce.number().int().positive('ID lamaran harus bilangan bulat positif.'),
});

const listQuerySchema = z.object({
  status: z
    .enum(['ALL', 'DISIMPAN', 'DISIAPKAN', 'TERKIRIM', 'INTERVIEW', 'DITERIMA', 'DITOLAK'])
    .optional(),
  search: z.string().optional(),
});

const patchApplicationSchema = z.object({
  status: z
    .enum(['DISIMPAN', 'DISIAPKAN', 'TERKIRIM', 'INTERVIEW', 'DITERIMA', 'DITOLAK'])
    .optional(),
  appliedAt: z.string().trim().nullable().optional(),
  notes: z.string().optional(),
});

function asyncRoute(handler: (req: Request, res: Response) => Promise<void>) {
  return (req: Request, res: Response, next: NextFunction) => {
    handler(req, res).catch(next);
  };
}

applicationsRouter.get(
  '/',
  validateRequest({ query: listQuerySchema }),
  asyncRoute(async (req, res) => {
    const items = await listApplications(req.query);
    res.status(200).json({ items });
  })
);

applicationsRouter.patch(
  '/:id',
  validateRequest({ params: idParamSchema, body: patchApplicationSchema }),
  asyncRoute(async (req, res) => {
    const updated = await updateApplication(Number(req.params.id), req.body);
    res.status(200).json(updated);
  })
);

applicationsRouter.delete(
  '/:id',
  validateRequest({ params: idParamSchema }),
  asyncRoute(async (req, res) => {
    await deleteApplication(Number(req.params.id));
    res.status(204).send();
  })
);
