// Router /api/gmail untuk OAuth (status, auth-url, callback, disconnect) dan pembuatan Draft Gmail per lowongan.

import { Router, type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import { env } from '../config/env.js';
import { validateRequest } from '../middleware/validateRequest.js';
import {
  buildGmailAuthUrl,
  createJobGmailDraft,
  disconnectGmail,
  getGmailStatus,
  handleGmailCallback,
} from '../services/gmailService.js';

export const gmailRouter = Router();
export const gmailDraftRouter = Router({ mergeParams: true });

const jobIdParamSchema = z.object({
  jobId: z.coerce.number().int().positive('ID lowongan harus bilangan bulat positif.'),
});

const createDraftBodySchema = z.object({
  attachCv: z.boolean().default(true),
  attachCoverLetter: z.boolean().default(true),
});

function asyncRoute(handler: (req: Request, res: Response) => Promise<void>) {
  return (req: Request, res: Response, next: NextFunction) => {
    handler(req, res).catch(next);
  };
}

gmailRouter.get(
  '/status',
  asyncRoute(async (_req, res) => {
    const status = await getGmailStatus();
    res.status(200).json(status);
  })
);

gmailRouter.get('/auth-url', (_req, res, next) => {
  try {
    const result = buildGmailAuthUrl();
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
});

gmailRouter.get('/callback', (req, res) => {
  const code = typeof req.query.code === 'string' ? req.query.code : '';
  const state = typeof req.query.state === 'string' ? req.query.state : '';
  const errorParam = typeof req.query.error === 'string' ? req.query.error : '';

  if (errorParam || !code || !state) {
    res.redirect(302, `${env.FRONTEND_URL}/pengaturan?gmail=error`);
    return;
  }

  void handleGmailCallback(code, state)
    .then(() => {
      res.redirect(302, `${env.FRONTEND_URL}/pengaturan?gmail=connected`);
    })
    .catch(() => {
      res.redirect(302, `${env.FRONTEND_URL}/pengaturan?gmail=error`);
    });
});

gmailRouter.delete(
  '/connection',
  asyncRoute(async (_req, res) => {
    await disconnectGmail();
    res.status(204).send();
  })
);

gmailDraftRouter.post(
  '/',
  validateRequest({ params: jobIdParamSchema, body: createDraftBodySchema }),
  asyncRoute(async (req, res) => {
    const result = await createJobGmailDraft(Number(req.params.jobId), req.body);
    res.status(201).json(result);
  })
);
