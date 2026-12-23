// Middleware Multer untuk unggah sementara 1 file PDF CV (maks 5 MB) dengan nama file UUID yang aman.

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { NextFunction, Request, Response } from 'express';
import multer, { MulterError } from 'multer';
import { AppError } from '../lib/errors.js';

const MAX_CV_FILE_SIZE_BYTES = 5 * 1024 * 1024;

/** Memastikan direktori sementara unggahan PDF CV tersedia sebelum file ditulis. */
export function resolveCvUploadDir(): string {
  const absDir = path.resolve(process.cwd(), 'uploads/cv-imports');
  fs.mkdirSync(absDir, { recursive: true });
  return absDir;
}

// Gunakan UUID agar nama asli file pengguna tidak pernah dipakai sebagai path disk (cegah path traversal).
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, resolveCvUploadDir());
  },
  filename: (_req, _file, cb) => {
    cb(null, `${crypto.randomUUID()}.pdf`);
  },
});

const upload = multer({
  storage,
  limits: {
    fileSize: MAX_CV_FILE_SIZE_BYTES,
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype !== 'application/pdf') {
      cb(
        new AppError(
          400,
          'INVALID_FILE_TYPE',
          'Hanya file PDF (application/pdf) yang diperbolehkan.'
        )
      );
      return;
    }
    cb(null, true);
  },
});

/** Middleware Express untuk menerima 1 file PDF pada field multipart "file" dan memetakan error Multer ke AppError. */
export function uploadCvPdfMiddleware(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  upload.single('file')(req, res, (err: unknown) => {
    if (!err) {
      next();
      return;
    }
    if (err instanceof AppError) {
      next(err);
      return;
    }
    if (err instanceof MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        next(new AppError(400, 'FILE_TOO_LARGE', 'Ukuran file PDF maksimal 5 MB.'));
        return;
      }
      next(new AppError(400, 'VALIDATION_ERROR', 'Permintaan unggah PDF tidak valid.'));
      return;
    }
    next(err);
  });
}
