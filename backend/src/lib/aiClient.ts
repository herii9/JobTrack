// Wrapper client OpenAI-compatible untuk AI Vision & teks dengan validasi keluaran JSON menggunakan Zod.
// Model dan baseURL dibaca dari .env agar penyedia AI bisa diganti tanpa mengubah kode aplikasi (PRD Bagian 8).

import OpenAI from 'openai';
import type { ZodType } from 'zod';
import { env } from '../config/env.js';
import { AppError } from './errors.js';

export interface VisionImageInput {
  mimeType: string;
  base64: string;
}

export interface CallVisionJsonParams<T> {
  systemPrompt: string;
  userPrompt: string;
  images: VisionImageInput[];
  schema: ZodType<T>;
}

export interface CallTextJsonParams<T> {
  systemPrompt: string;
  userPrompt: string;
  schema: ZodType<T>;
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
    cachedClient = new OpenAI({
      apiKey: env.AI_API_KEY,
      baseURL: env.AI_BASE_URL || undefined,
    });
    cachedSignature = signature;
  }

  return { client: cachedClient, model: env.AI_MODEL };
}

/** Mengurai teks JSON mentah dari AI lalu memvalidasinya terhadap skema Zod yang diberikan. */
function parseAndValidateJson<T>(rawText: string | null | undefined, schema: ZodType<T>): T {
  if (!rawText || !rawText.trim()) {
    throw new AppError(502, 'AI_SERVICE_ERROR', 'Layanan AI mengembalikan respons kosong.');
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new AppError(502, 'AI_SERVICE_ERROR', 'Respons AI bukan JSON yang valid.');
  }

  const validated = schema.safeParse(parsed);
  if (!validated.success) {
    throw new AppError(
      502,
      'AI_SERVICE_ERROR',
      'Format respons AI tidak sesuai struktur yang diharapkan.'
    );
  }

  return validated.data;
}

/** Memanggil model AI Vision untuk mengekstrak JSON tervalidasi dari satu atau beberapa gambar (base64). */
export async function callVisionJson<T>(params: CallVisionJsonParams<T>): Promise<T> {
  const { client, model } = getAiClient();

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

  try {
    const completion = await client.chat.completions.create({
      model,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: params.systemPrompt },
        { role: 'user', content: contentParts },
      ],
    });

    // Jangan mencatat isi gambar/base64 maupun teks hasil ekstraksi lengkap demi privasi.
    const rawContent = completion.choices[0]?.message?.content;
    return parseAndValidateJson(rawContent, params.schema);
  } catch (err) {
    if (err instanceof AppError) throw err;
    throw new AppError(
      502,
      'AI_SERVICE_ERROR',
      'Gagal memanggil layanan AI Vision. Silakan coba lagi.'
    );
  }
}

/** Memanggil model AI teks untuk menghasilkan JSON tervalidasi (digunakan pada fitur Saran AI pl13). */
export async function callTextJson<T>(params: CallTextJsonParams<T>): Promise<T> {
  const { client, model } = getAiClient();

  try {
    const completion = await client.chat.completions.create({
      model,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: params.systemPrompt },
        { role: 'user', content: params.userPrompt },
      ],
    });

    const rawContent = completion.choices[0]?.message?.content;
    return parseAndValidateJson(rawContent, params.schema);
  } catch (err) {
    if (err instanceof AppError) throw err;
    throw new AppError(
      502,
      'AI_SERVICE_ERROR',
      'Gagal memanggil layanan AI. Silakan coba lagi.'
    );
  }
}
