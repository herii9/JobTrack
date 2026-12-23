// Router /api/job-search untuk info kuota bulanan dan pencarian lowongan manual dengan cache 24 jam.

import { Router, type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import { validateRequest } from '../middleware/validateRequest.js';
import {
  createJobSearchService,
  type JobSearchService,
} from '../services/jobSearchService.js';
import { getQuotaInfo } from '../services/quotaService.js';

const searchQuerySchema = z.object({
  q: z.string().optional().default(''),
  location: z.string().optional().default(''),
  workType: z.enum(['ALL', 'ONSITE', 'HYBRID', 'REMOTE']).optional().default('ALL'),
  datePosted: z.enum(['ALL', 'TODAY', '3DAYS', 'WEEK', 'MONTH']).optional().default('ALL'),
  sort: z.enum(['relevance', 'date', 'salary']).optional().default('relevance'),
  triggerSearch: z
    .enum(['true', 'false'])
    .optional()
    .default('false')
    .transform((v) => v === 'true'),
  page: z.coerce.number().int().min(1).optional().default(1),
});

function asyncRoute(handler: (req: Request, res: Response) => Promise<void>) {
  return (req: Request, res: Response, next: NextFunction) => {
    handler(req, res).catch(next);
  };
}

export function createJobSearchRouter(service: JobSearchService = createJobSearchService()) {
  const router = Router();

  router.get(
    '/quota',
    asyncRoute(async (_req, res) => {
      const quota = await getQuotaInfo();
      res.status(200).json(quota);
    })
  );

  router.get(
    '/',
    validateRequest({ query: searchQuerySchema }),
    asyncRoute(async (req, res) => {
      const q = req.query as unknown as z.infer<typeof searchQuerySchema>;
      const result = await service.searchJobs(q);
      res.status(200).json(result);
    })
  );

  return router;
}
