// Middleware Multer untuk unggah multi-screenshot lokal dengan validasi MIME ketat, batas 5 MB/file, dan maks 5 file.

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { NextFunction, Request, Response } from 'express';
import multer, { MulterError } from 'multer';
import { env } from '../config/env.js';
import { AppError } from '../lib/errors.js';

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024;
const MAX_FILES_PER_REQUEST = 5;

const MIME_TO_EXT: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

/** Memastikan direktori penyimpanan screenshot lokal tersedia sebelum file ditulis. */
export function resolveUploadDir(): string {
  const absDir = path.resolve(process.cwd(), env.UPLOAD_DIR);
  fs.mkdirSync(absDir, { recursive: true });
  return absDir;
}

// Gunakan nama file UUID + ekstensi aman agar originalname pengguna tidak pernah menyentuh path disk (cegah path traversal).
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, resolveUploadDir());
  },
  filename: (_req, file, cb) => {
    const ext = MIME_TO_EXT[file.mimetype] ?? '.bin';
    cb(null, `${crypto.randomUUID()}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: {
    fileSize: MAX_FILE_SIZE_BYTES,
    files: MAX_FILES_PER_REQUEST,
  },
  fileFilter: (_req, file, cb) => {
    if (!MIME_TO_EXT[file.mimetype]) {
      cb(
        new AppError(
          400,
          'INVALID_FILE_TYPE',
          'Hanya file gambar JPG, PNG, atau WebP yang diperbolehkan.'
        )
      );
      return;
    }
    cb(null, true);
  },
});

/** Middleware Express untuk field multipart "files" (1–5 gambar) dengan pemetaan MulterError ke AppError baku. */
export function uploadScreenshotsMiddleware(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  upload.array('files', MAX_FILES_PER_REQUEST)(req, res, (err: unknown) => {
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
        next(new AppError(400, 'FILE_TOO_LARGE', 'Ukuran setiap gambar maksimal 5 MB.'));
        return;
      }
      if (err.code === 'LIMIT_FILE_COUNT') {
        next(new AppError(400, 'VALIDATION_ERROR', 'Maksimal 5 gambar per permintaan.'));
        return;
      }
      next(new AppError(400, 'VALIDATION_ERROR', 'Permintaan unggah file tidak valid.'));
      return;
    }
    next(err);
  });
}
