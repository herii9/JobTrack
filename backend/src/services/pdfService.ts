// Layanan generator & unduh PDF ramah ATS memakai @jobtrack/document-renderer (identik dengan pratinjau Frontend) + Puppeteer.

import fs from 'node:fs/promises';
import path from 'node:path';
import { renderPrintableDocumentHtml } from '@jobtrack/document-renderer';
import { env } from '../config/env.js';
import { AppError } from '../lib/errors.js';
import { getLocalInterFontCss } from '../lib/localInterFontCss.js';
import { getPdfBrowser } from '../lib/pdfBrowser.js';
import { prisma } from '../lib/prisma.js';

export type PdfDocType = 'cv' | 'cover_letter';

/** Menyanitasi nama file unduhan agar hanya memuat karakter aman [A-Za-z0-9._-]. */
export function buildSafePdfFileName(docType: PdfDocType, fullName: string): string {
  const prefix = docType === 'cv' ? 'CV' : 'Cover-Letter';
  const sanitized = fullName
    .trim()
    .replace(/\s+/g, '-')
    .replace(/[^A-Za-z0-9._-]/g, '');
  const baseName = sanitized || 'Kandidat';
  return `${prefix}-${baseName}.pdf`;
}

function resolveStorageDir(): string {
  return path.resolve(process.cwd(), env.STORAGE_DIR);
}

/** Mencetak ulang PDF A4 ramah ATS menggunakan @jobtrack/document-renderer dan menyimpannya ke STORAGE_DIR. */
export async function generateDocumentPdf(
  jobId: number,
  docType: PdfDocType
): Promise<{ jobId: number; docType: PdfDocType; fileName: string; filePath: string; buffer: Buffer; generatedAt: string }> {
  const [doc, profile] = await Promise.all([
    prisma.jobDocument.findUnique({ where: { jobPostingId: jobId } }),
    prisma.profile.findUnique({ where: { id: 1 }, select: { fullName: true } }),
  ]);

  if (!doc) {
    throw new AppError(404, 'NOT_FOUND', 'Dokumen untuk lowongan ini belum dibuat.');
  }

  const markdown = docType === 'cv' ? doc.cvMarkdown : doc.coverLetterMarkdown;
  const fileName = buildSafePdfFileName(docType, profile?.fullName ?? '');

  // Memakai renderer & CSS template yang sama persis dengan pratinjau Frontend agar hasil 100% konsisten.
  const html = renderPrintableDocumentHtml(
    { kind: docType, markdown },
    {
      title: fileName,
      extraFontCss: getLocalInterFontCss(),
    }
  );

  const storageDir = resolveStorageDir();
  await fs.mkdir(storageDir, { recursive: true });
  const filePath = path.join(storageDir, `job-${jobId}-${docType}.pdf`);

  let page;
  try {
    const browser = await getPdfBrowser();
    page = await browser.newPage();
    await page.setContent(html, { waitUntil: 'load' });
    // Cetak teks vektor dengan page.pdf() (bukan screenshot) agar teks dapat diseleksi dan terbaca ATS.
    const pdfUint8 = await page.pdf({
      format: 'A4',
      printBackground: true,
      preferCSSPageSize: true,
    });
    const buffer = Buffer.from(pdfUint8);
    await fs.writeFile(filePath, buffer);

    const relativePath = path.relative(process.cwd(), filePath);
    await prisma.jobDocument.update({
      where: { jobPostingId: jobId },
      data:
        docType === 'cv'
          ? { cvPdfPath: relativePath }
          : { coverLetterPdfPath: relativePath },
    });

    return {
      jobId,
      docType,
      fileName,
      filePath,
      buffer,
      generatedAt: new Date().toISOString(),
    };
  } catch (err) {
    if (err instanceof AppError) throw err;
    throw new AppError(500, 'PDF_GENERATION_ERROR', 'Gagal membuat file PDF. Silakan coba lagi.');
  } finally {
    if (page) {
      await page.close();
    }
  }
}

/** Mengambil buffer PDF tersimpan bila masih valid, atau otomatis mencetak ulang bila belum ada / sudah di-invalidasi. */
export async function ensureDocumentPdfBuffer(
  jobId: number,
  docType: PdfDocType
): Promise<{ buffer: Buffer; fileName: string; filePath: string }> {
  const [doc, profile] = await Promise.all([
    prisma.jobDocument.findUnique({ where: { jobPostingId: jobId } }),
    prisma.profile.findUnique({ where: { id: 1 }, select: { fullName: true } }),
  ]);

  if (!doc) {
    throw new AppError(404, 'NOT_FOUND', 'Dokumen untuk lowongan ini belum dibuat.');
  }

  const storedPath = docType === 'cv' ? doc.cvPdfPath : doc.coverLetterPdfPath;
  const fileName = buildSafePdfFileName(docType, profile?.fullName ?? '');

  if (storedPath) {
    const absPath = path.resolve(process.cwd(), storedPath);
    try {
      const buffer = await fs.readFile(absPath);
      return { buffer, fileName, filePath: absPath };
    } catch {
      // Bila file hilang di disk, lanjut regenerasi otomatis di bawah.
    }
  }

  const generated = await generateDocumentPdf(jobId, docType);
  return {
    buffer: generated.buffer,
    fileName: generated.fileName,
    filePath: generated.filePath,
  };
}
