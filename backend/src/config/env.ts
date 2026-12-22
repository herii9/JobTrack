// Parsing dan validasi variabel lingkungan backend menggunakan Zod agar konfigurasi gagal cepat jika tidak valid.

import 'dotenv/config';
import { z } from 'zod';

const envSchema = z.object({
  HOST: z.string().min(1).default('127.0.0.1'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3001),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  FRONTEND_URL: z.string().url().default('http://localhost:5173'),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL wajib diisi di .env'),

  AI_API_KEY: z.string().default(''),
  AI_BASE_URL: z.string().default(''),
  AI_MODEL: z.string().default(''),

  RAPIDAPI_KEY: z.string().default(''),
  RAPIDAPI_HOST: z.string().default('jsearch.p.rapidapi.com'),
  CAREERJET_AFFID: z.string().default(''),
  JOB_SEARCH_MONTHLY_QUOTA: z.coerce.number().int().min(1).default(200),
  JOB_SEARCH_RESET_DAY: z.coerce.number().int().min(1).max(28).default(1),

  GOOGLE_CLIENT_ID: z.string().default(''),
  GOOGLE_CLIENT_SECRET: z.string().default(''),
  GOOGLE_REDIRECT_URI: z.string().default('http://localhost:3001/api/gmail/callback'),
  TOKEN_ENCRYPTION_KEY: z.string().default(''),

  UPLOAD_DIR: z.string().default('uploads/screenshots'),
  STORAGE_DIR: z.string().default('storage/pdfs'),
});

export type Env = z.infer<typeof envSchema>;

export const env: Env = envSchema.parse(process.env);
