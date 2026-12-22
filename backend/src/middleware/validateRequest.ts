// Middleware validasi request menggunakan Zod untuk body, query, dan params.

import type { NextFunction, Request, Response } from 'express';
import { type AnyZodObject, ZodError } from 'zod';
import { AppError, type ErrorDetail } from '../lib/errors.js';

export interface RequestSchemas {
  body?: AnyZodObject;
  query?: AnyZodObject;
  params?: AnyZodObject;
}

function mapZodIssues(error: ZodError): ErrorDetail[] {
  return error.issues.map((issue) => ({
    field: issue.path.length > 0 ? issue.path.join('.') : undefined,
    message: issue.message,
  }));
}

/** Memvalidasi bagian body/query/params dan melempar AppError 400 VALIDATION_ERROR bila tidak sesuai skema. */
export function validateRequest(schemas: RequestSchemas) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    try {
      if (schemas.params) {
        req.params = schemas.params.parse(req.params);
      }
      if (schemas.query) {
        req.query = schemas.query.parse(req.query);
      }
      if (schemas.body) {
        req.body = schemas.body.parse(req.body);
      }
      next();
    } catch (err) {
      if (err instanceof ZodError) {
        next(new AppError(400, 'VALIDATION_ERROR', 'Data yang dikirim belum valid.', mapZodIssues(err)));
        return;
      }
      next(err);
    }
  };
}
