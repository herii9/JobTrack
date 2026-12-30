// Wrapper client OpenAI-compatible untuk AI Vision & teks dengan validasi keluaran JSON menggunakan Zod.
// Model dan baseURL dibaca dari .env agar penyedia AI bisa diganti tanpa mengubah kode aplikasi (PRD Bagian 8).

import OpenAI from 'openai';
import type { ZodType, ZodTypeDef } from 'zod';
import { env } from '../config/env.js';
import { AppError } from './errors.js';

const DEFAULT_TEXT_MAX_TOKENS = 4096;
const RETRY_TEXT_MAX_TOKENS = 8192;
const DEFAULT_TRANSIENT_RETRY_DELAY_MS = 1500;
const MAX_TOTAL_RETRIES = 1;
const DAILY_QUOTA_PATTERN = /per[\s_-]?day|daily|daily_quota|insufficient_quota|\brpd\b|quota.*day/i;

let retryDelayMs = DEFAULT_TRANSIENT_RETRY_DELAY_MS;

/** Mengatur jeda backoff retry untuk keperluan pengujian unit (null mengembalikan default). */
export function setAiRetryDelayMsForTest(ms: number | null): void {
  retryDelayMs = ms === null ? DEFAULT_TRANSIENT_RETRY_DELAY_MS : ms;
}

interface ProviderErrorMeta {
  name: string;
  status: number | null;
  code: string;
}

type ProviderErrorKind = 'daily_quota' | 'rate_limit' | 'overloaded' | 'other';

function sleep(ms: number): Promise<void> {
  if (ms <= 0) return Promise.resolve();
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Mengekstrak hanya metadata aman dari galat penyedia AI tanpa pesan mentah, prompt, respons, atau API key. */
function extractProviderErrorMeta(err: unknown): ProviderErrorMeta {
  if (typeof err !== 'object' || err === null) {
    return { name: 'UnknownError', status: null, code: 'none' };
  }

  const record = err as Record<string, unknown>;
  const name = typeof record.name === 'string' && record.name.trim() ? record.name.trim() : 'UnknownError';
  const status =
    typeof record.status === 'number'
      ? record.status
      : typeof record.statusCode === 'number'
        ? record.statusCode
        : null;

  const nestedError =
    typeof record.error === 'object' && record.error !== null
      ? (record.error as Record<string, unknown>)
      : null;

  const rawCode = record.code ?? nestedError?.code ?? record.type;
  const code =
    typeof rawCode === 'string' && rawCode.trim()
      ? rawCode.trim()
      : typeof rawCode === 'number'
        ? String(rawCode)
        : 'none';

  return { name, status, code };
}

/** Mendeteksi galat kuota harian (RPD) hanya di memori tanpa pernah mencatat isi pesan/detail ke log. */
function isDailyQuotaError(err: unknown, meta: ProviderErrorMeta): boolean {
  const candidates: string[] = [meta.code];

  if (typeof err === 'object' && err !== null) {
    const record = err as Record<string, unknown>;
    if (typeof record.message === 'string') candidates.push(record.message);

    const nestedError =
      typeof record.error === 'object' && record.error !== null
        ? (record.error as Record<string, unknown>)
        : null;

    if (nestedError) {
      if (typeof nestedError.message === 'string') candidates.push(nestedError.message);
      if (Array.isArray(nestedError.details)) {
        for (const detail of nestedError.details) {
          if (typeof detail === 'string') {
            candidates.push(detail);
          } else if (typeof detail === 'object' && detail !== null) {
            const detailRecord = detail as Record<string, unknown>;
            if (typeof detailRecord.quotaId === 'string') candidates.push(detailRecord.quotaId);
            if (typeof detailRecord.quotaMetric === 'string') candidates.push(detailRecord.quotaMetric);
            if (typeof detailRecord.description === 'string') candidates.push(detailRecord.description);
            if (Array.isArray(detailRecord.violations)) {
              for (const violation of detailRecord.violations) {
                if (typeof violation === 'object' && violation !== null) {
                  const v = violation as Record<string, unknown>;
                  if (typeof v.quotaId === 'string') candidates.push(v.quotaId);
                  if (typeof v.quotaMetric === 'string') candidates.push(v.quotaMetric);
                  if (typeof v.description === 'string') candidates.push(v.description);
                }
              }
            }
          }
        }
      }
    }
  }

  return candidates.some((text) => DAILY_QUOTA_PATTERN.test(text));
}

/** Mengklasifikasikan galat penyedia AI: kuota harian (RPD), batas laju sementara (RPM/429), overloaded (503), atau lainnya. */
function classifyProviderError(err: unknown, meta: ProviderErrorMeta): ProviderErrorKind {
  const normalizedCode = meta.code.toLowerCase();
  if (
    meta.status === 429 ||
    normalizedCode.includes('rate_limit') ||
    normalizedCode.includes('resource_exhausted') ||
    normalizedCode.includes('insufficient_quota')
  ) {
    return isDailyQuotaError(err, meta) ? 'daily_quota' : 'rate_limit';
  }

  if (
    meta.status === 503 ||
    normalizedCode.includes('overload') ||
    normalizedCode.includes('unavailable')
  ) {
    return 'overloaded';
  }

  return 'other';
}

/** Memetakan galat penyedia AI ke AppError berbahasa Indonesia yang jelas bagi pengguna. */
function mapProviderErrorToAppError(err: unknown, defaultMessage: string): AppError {
  if (err instanceof AppError) return err;

  const kind = classifyProviderError(err, extractProviderErrorMeta(err));
  if (kind === 'daily_quota') {
    return new AppError(
      429,
      'AI_DAILY_QUOTA_EXCEEDED',
      'Kuota harian layanan AI habis. Coba lagi setelah pukul 15.00 WIB atau ganti model di konfigurasi.'
    );
  }
  if (kind === 'rate_limit') {
    return new AppError(
      429,
      'AI_RATE_LIMITED',
      'Batas permintaan layanan AI tercapai. Tunggu sekitar satu menit lalu coba lagi.'
    );
  }
  if (kind === 'overloaded') {
    return new AppError(
      503,
      'AI_OVERLOADED',
      'Layanan AI sedang sibuk. Coba lagi sebentar lagi.'
    );
  }
  return new AppError(502, 'AI_SERVICE_ERROR', defaultMessage);
}

export interface VisionImageInput {
  mimeType: string;
  base64: string;
}

export interface CallVisionJsonParams<T> {
  systemPrompt: string;
  userPrompt: string;
  images: VisionImageInput[];
  schema: ZodType<T, ZodTypeDef, unknown>;
}

export interface CallTextJsonParams<T> {
  systemPrompt: string;
  userPrompt: string;
  schema: ZodType<T, ZodTypeDef, unknown>;
}

let cachedClient: OpenAI | null = null;
let cachedSignature = '';

/** Menginisialisasi OpenAI client secara lazy dan menolak panggilan bila AI_API_KEY atau AI_MODEL belum dikonfigurasi. */
function getAiClient(): { client: OpenAI; model: string } {
  if (!env.AI_API_KEY || !env.AI_MODEL) {
    throw new AppError(
      503,
      'AI_NOT_CONFIGURED',
      'Layanan AI belum dikonfigurasi pada server. Periksa AI_API_KEY dan AI_MODEL di file .env.'
    );
  }

  const signature = `${env.AI_API_KEY}|${env.AI_BASE_URL}`;
  if (!cachedClient || cachedSignature !== signature) {
    // Nonaktifkan retry bawaan OpenAI SDK agar total percobaan ulang dikendalikan sepenuhnya oleh aiClient.
    cachedClient = new OpenAI({
      apiKey: env.AI_API_KEY,
      baseURL: env.AI_BASE_URL || undefined,
      maxRetries: 0,
    });
    cachedSignature = signature;
  }

  return { client: cachedClient, model: env.AI_MODEL };
}

/** Menghapus pembungkus markdown code fence (```json ... ```) bila penyedia AI menyertakannya. */
export function stripJsonCodeFence(rawText: string): string {
  const trimmed = rawText.trim();
  const fenced = /^```(?:json)?\s*\r?\n?([\s\S]*?)\r?\n?```$/i.exec(trimmed);
  return fenced ? fenced[1].trim() : trimmed;
}

/** Mengurai string JSON mentah dari AI tanpa mencatat isi teks mentah ke log. */
function parseJsonSafely(rawText: string | null | undefined): { ok: true; data: unknown } | { ok: false; error: AppError } {
  if (!rawText || !rawText.trim()) {
    return {
      ok: false,
      error: new AppError(502, 'AI_SERVICE_ERROR', 'Layanan AI mengembalikan respons kosong.'),
    };
  }

  const cleaned = stripJsonCodeFence(rawText);
  try {
    return { ok: true, data: JSON.parse(cleaned) };
  } catch {
    return {
      ok: false,
      error: new AppError(502, 'AI_SERVICE_ERROR', 'Respons AI bukan JSON yang valid.'),
    };
  }
}

/** Memvalidasi objek JSON terhadap skema Zod dan mencatat hanya path field yang gagal (tanpa nilai sensitif). */
function validateWithSchema<T>(parsed: unknown, schema: ZodType<T, ZodTypeDef, unknown>): T {
  const validated = schema.safeParse(parsed);
  if (!validated.success) {
    const issuePaths = validated.error.issues
      .map((issue) => `${issue.path.join('.') || '<root>'}(${issue.code})`)
      .join(', ');
    console.warn(`[aiClient] Zod validation failed paths=${issuePaths}`);
    throw new AppError(
      502,
      'AI_SERVICE_ERROR',
      'Format respons AI tidak sesuai struktur yang diharapkan.'
    );
  }
  return validated.data;
}

/** Memanggil model AI Vision untuk mengekstrak JSON tervalidasi dengan budget retry tunggal (maks 1 ulang total). */
export async function callVisionJson<T>(params: CallVisionJsonParams<T>): Promise<T> {
  const { client, model } = getAiClient();
  const defaultMessage = 'Gagal memanggil layanan AI Vision. Silakan coba lagi.';

  const contentParts: OpenAI.Chat.Completions.ChatCompletionContentPart[] = [
    { type: 'text', text: params.userPrompt },
    ...params.images.map(
      (img): OpenAI.Chat.Completions.ChatCompletionContentPartImage => ({
        type: 'image_url',
        image_url: {
          url: `data:${img.mimeType};base64,${img.base64}`,
        },
      })
    ),
  ];

  // Satu budget retry bersama untuk 429 RPM/503 dan JSON tidak valid; RPD habis tidak pernah diulang.
  for (let retryCount = 0; retryCount <= MAX_TOTAL_RETRIES; retryCount += 1) {
    let completion: OpenAI.Chat.Completions.ChatCompletion;
    try {
      completion = await client.chat.completions.create({
        model,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: params.systemPrompt },
          { role: 'user', content: contentParts },
        ],
      });
    } catch (err) {
      if (err instanceof AppError) throw err;

      const meta = extractProviderErrorMeta(err);
      const kind = classifyProviderError(err, meta);
      // Log aman: hanya metadata galat tanpa message, prompt, gambar, respons, atau API key.
      console.error(
        `[aiClient] callVisionJson failed retry=${retryCount} kind=${kind} name=${meta.name} status=${meta.status ?? 'none'} code=${meta.code}`
      );

      if (kind !== 'daily_quota' && (kind === 'rate_limit' || kind === 'overloaded') && retryCount < MAX_TOTAL_RETRIES) {
        await sleep(retryDelayMs);
        continue;
      }

      throw mapProviderErrorToAppError(err, defaultMessage);
    }

    const choice = completion.choices[0];
    const finishReason = choice?.finish_reason ?? 'unknown';
    const completionTokens = completion.usage?.completion_tokens ?? 0;
    // Log aman: hanya metadata token dan finish_reason tanpa isi gambar/base64 maupun hasil ekstraksi.
    console.info(
      `[aiClient] callVisionJson retry=${retryCount} finish_reason=${finishReason} completion_tokens=${completionTokens}`
    );

    const parsedResult = parseJsonSafely(choice?.message?.content);
    if (!parsedResult.ok) {
      if (retryCount < MAX_TOTAL_RETRIES) {
        continue;
      }
      throw parsedResult.error;
    }

    return validateWithSchema(parsedResult.data, params.schema);
  }

  throw new AppError(502, 'AI_SERVICE_ERROR', 'Respons AI bukan JSON yang valid.');
}

/** Memanggil model AI teks untuk menghasilkan JSON tervalidasi dengan budget retry tunggal (maks 1 ulang total). */
export async function callTextJson<T>(params: CallTextJsonParams<T>): Promise<T> {
  const { client, model } = getAiClient();
  const defaultMessage = 'Gagal memanggil layanan AI. Silakan coba lagi.';
  let useExpandedTokens = false;

  // Satu budget retry bersama untuk 429 RPM/503, finish_reason=length, dan JSON tidak valid; RPD habis tidak pernah diulang.
  for (let retryCount = 0; retryCount <= MAX_TOTAL_RETRIES; retryCount += 1) {
    const maxTokens = useExpandedTokens ? RETRY_TEXT_MAX_TOKENS : DEFAULT_TEXT_MAX_TOKENS;
    let completion: OpenAI.Chat.Completions.ChatCompletion;
    try {
      completion = await client.chat.completions.create({
        model,
        max_tokens: maxTokens,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: params.systemPrompt },
          { role: 'user', content: params.userPrompt },
        ],
      });
    } catch (err) {
      if (err instanceof AppError) throw err;

      const meta = extractProviderErrorMeta(err);
      const kind = classifyProviderError(err, meta);
      // Log aman: hanya metadata galat tanpa message, prompt, respons, atau API key.
      console.error(
        `[aiClient] callTextJson failed retry=${retryCount} kind=${kind} name=${meta.name} status=${meta.status ?? 'none'} code=${meta.code}`
      );

      if (kind !== 'daily_quota' && (kind === 'rate_limit' || kind === 'overloaded') && retryCount < MAX_TOTAL_RETRIES) {
        await sleep(retryDelayMs);
        continue;
      }

      throw mapProviderErrorToAppError(err, defaultMessage);
    }

    const choice = completion.choices[0];
    const finishReason = choice?.finish_reason ?? 'unknown';
    const completionTokens = completion.usage?.completion_tokens ?? 0;
    const rawContent = choice?.message?.content;

    // Log aman: tanpa isi profil, CV, prompt, maupun respons AI.
    console.info(
      `[aiClient] callTextJson retry=${retryCount} finish_reason=${finishReason} completion_tokens=${completionTokens} max_tokens=${maxTokens}`
    );

    // Jika keluaran terpotong batas token dan kuota retry masih ada, ulangi sekali dengan batas lebih tinggi.
    if (finishReason === 'length' && retryCount < MAX_TOTAL_RETRIES) {
      useExpandedTokens = true;
      continue;
    }

    const parsedResult = parseJsonSafely(rawContent);
    if (!parsedResult.ok) {
      if (retryCount < MAX_TOTAL_RETRIES) {
        useExpandedTokens = true;
        continue;
      }
      throw parsedResult.error;
    }

    return validateWithSchema(parsedResult.data, params.schema);
  }

  throw new AppError(502, 'AI_SERVICE_ERROR', 'Respons AI bukan JSON yang valid.');
}
