// Router /api/dashboard untuk ringkasan statistik 6 status, rekomendasi, dan deadline terdekat.

import { Router, type NextFunction, type Request, type Response } from 'express';
import { getDashboardSummary } from '../services/applicationService.js';

export const dashboardRouter = Router();

dashboardRouter.get('/', (req: Request, res: Response, next: NextFunction) => {
  void getDashboardSummary()
    .then((summary) => res.status(200).json(summary))
    .catch(next);
});
