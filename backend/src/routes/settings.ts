// Router /api/settings dengan validasi Zod untuk preferensi pencarian dan bahasa dokumen ID/EN.

import { Router, type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import { validateRequest } from '../middleware/validateRequest.js';
import { getSettings, updateSettings } from '../services/settingsService.js';

export const settingsRouter = Router();

const updateSettingsSchema = z.object({
  preferences: z.object({
    targetRoles: z.array(z.string().trim().min(1)),
    preferredLocations: z.array(z.string().trim().min(1)),
    workTypes: z.array(z.enum(['ONSITE', 'HYBRID', 'REMOTE'])),
    minMatchScore: z.number().int().min(0).max(100),
  }),
  documentLanguage: z.enum(['ID', 'EN']),
});

function asyncRoute(handler: (req: Request, res: Response) => Promise<void>) {
  return (req: Request, res: Response, next: NextFunction) => {
    handler(req, res).catch(next);
  };
}

settingsRouter.get(
  '/',
  asyncRoute(async (_req, res) => {
    const data = await getSettings();
    res.status(200).json(data);
  })
);

settingsRouter.put(
  '/',
  validateRequest({ body: updateSettingsSchema }),
  asyncRoute(async (req, res) => {
    const data = await updateSettings(req.body);
    res.status(200).json(data);
  })
);
