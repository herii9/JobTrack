// Factory Express app terpisah dari server.ts agar dapat diuji langsung dengan Supertest tanpa membuka port.

import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import { env } from './config/env.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { applicationsRouter } from './routes/applications.js';
import { dashboardRouter } from './routes/dashboard.js';
import { documentsRouter } from './routes/documents.js';
import { gmailDraftRouter, gmailRouter } from './routes/gmail.js';
import { healthRouter } from './routes/health.js';
import { createJobSearchRouter } from './routes/jobSearch.js';
import { jobsRouter } from './routes/jobs.js';
import { profileRouter } from './routes/profile.js';
import { screenshotsRouter } from './routes/screenshots.js';
import { settingsRouter } from './routes/settings.js';
import { suggestionsRouter } from './routes/suggestions.js';
import type { JobSearchService } from './services/jobSearchService.js';

export interface CreateAppOptions {
  jobSearchService?: JobSearchService;
}

export function createApp(options: CreateAppOptions = {}): Express {
  const app = express();

  app.use(helmet());
  app.use(cors({ origin: env.FRONTEND_URL }));
  app.use(express.json({ limit: '2mb' }));

  app.use('/api/health', healthRouter);
  app.use('/api/profile', profileRouter);
  app.use('/api/settings', settingsRouter);
  app.use('/api/dashboard', dashboardRouter);
  app.use('/api/job-search', createJobSearchRouter(options.jobSearchService));
  app.use('/api/jobs/:jobId/suggestions', suggestionsRouter);
  app.use('/api/jobs/:jobId/documents', documentsRouter);
  app.use('/api/jobs/:jobId/gmail-draft', gmailDraftRouter);
  app.use('/api/jobs', jobsRouter);
  app.use('/api/applications', applicationsRouter);
  app.use('/api/screenshots', screenshotsRouter);
  app.use('/api/gmail', gmailRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
