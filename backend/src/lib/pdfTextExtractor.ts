// Ekstraktor teks lokal dari buffer PDF menggunakan pdf-parse v2 tanpa AI Vision.
// Menolak file non-PDF (magic bytes) serta PDF hasil scan/foto yang tidak memiliki lapisan teks cukup.

import { PDFParse } from 'pdf-parse';
import { AppError } from './errors.js';

const MIN_NON_WHITESPACE_CHARS = 40;
export const PDF_NO_TEXT_MESSAGE =
  'PDF tidak berisi teks. Gunakan PDF yang dibuat dari dokumen digital, bukan hasil scan.';

/** Mengekstrak dan merapikan teks dari buffer PDF; melempar error terstruktur jika bukan PDF atau hasil scan. */
export async function extractTextFromPdfBuffer(buffer: Buffer): Promise<string> {
  // Verifikasi magic bytes "%PDF-" agar file non-PDF yang menyamar MIME tetap ditolak.
  if (buffer.length < 5 || buffer.subarray(0, 5).toString('ascii') !== '%PDF-') {
    throw new AppError(
      400,
      'INVALID_FILE_TYPE',
      'Hanya file PDF (application/pdf) yang diperbolehkan.'
    );
  }

  const parser = new PDFParse({ data: buffer });
  let rawText = '';
  try {
    const result = await parser.getText();
    rawText = result.text ?? '';
  } catch {
    throw new AppError(400, 'PDF_NO_TEXT', PDF_NO_TEXT_MESSAGE);
  } finally {
    await parser.destroy().catch(() => undefined);
  }

  // Normalisasi newline dan spasi berlebih agar deteksi baris nama serta pratinjau di UI rapi.
  const normalized = rawText
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  // Tolak PDF hasil scan/gambar yang hampir tidak memiliki lapisan teks digital.
  const compactLength = normalized.replace(/\s+/g, '').length;
  if (compactLength < MIN_NON_WHITESPACE_CHARS) {
    throw new AppError(400, 'PDF_NO_TEXT', PDF_NO_TEXT_MESSAGE);
  }

  return normalized;
}
