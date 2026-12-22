// Layanan OAuth Gmail (hanya scope gmail.compose) dan pembuatan Draft Gmail tanpa pernah memanggil fungsi kirim.
// Token OAuth disimpan terenkripsi AES-256-GCM di MySQL lokal dan tidak pernah masuk log atau respons API.

import crypto from 'node:crypto';
import { google } from 'googleapis';
import { env } from '../config/env.js';
import { decryptSecret, encryptSecret } from '../lib/crypto.js';
import { AppError } from '../lib/errors.js';
import { buildRawMimeEmail, type MimeAttachment } from '../lib/mimeBuilder.js';
import { prisma } from '../lib/prisma.js';
import { ensureDocumentPdfBuffer } from './pdfService.js';

export const GMAIL_SCOPES = ['https://www.googleapis.com/auth/gmail.compose'] as const;
const GMAIL_SINGLETON_ID = 1;
const STATE_TTL_MS = 10 * 60 * 1000;

// Penyimpanan sementara CSRF state OAuth di memori (kedaluwarsa 10 menit).
const oauthStates = new Map<string, number>();

function isGmailConfigured(): boolean {
  return Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET && env.TOKEN_ENCRYPTION_KEY);
}

function createOAuthClient() {
  if (!isGmailConfigured()) {
    throw new AppError(
      503,
      'GMAIL_NOT_CONFIGURED',
      'Kredensial Gmail OAuth belum dikonfigurasi pada server. Periksa file .env.'
    );
  }
  return new google.auth.OAuth2(
    env.GOOGLE_CLIENT_ID,
    env.GOOGLE_CLIENT_SECRET,
    env.GOOGLE_REDIRECT_URI
  );
}

function pruneExpiredStates() {
  const now = Date.now();
  for (const [key, expiresAt] of oauthStates.entries()) {
    if (expiresAt <= now) {
      oauthStates.delete(key);
    }
  }
}

export async function getGmailStatus() {
  const conn = await prisma.gmailConnection.findUnique({ where: { id: GMAIL_SINGLETON_ID } });
  return {
    configured: isGmailConfigured(),
    connected: Boolean(conn?.encryptedRefreshToken),
    email: conn?.email ?? null,
    connectedAt: conn?.connectedAt ? conn.connectedAt.toISOString() : null,
  };
}

/** Menghasilkan URL persetujuan Google OAuth dengan scope tunggal gmail.compose dan CSRF state. */
export function buildGmailAuthUrl(): { authUrl: string } {
  const client = createOAuthClient();
  pruneExpiredStates();

  const state = crypto.randomBytes(24).toString('hex');
  oauthStates.set(state, Date.now() + STATE_TTL_MS);

  const authUrl = client.generateAuthUrl({
    access_type: 'offline',
    prompt: 'consent',
    scope: [...GMAIL_SCOPES],
    state,
  });

  return { authUrl };
}

/** Menukar authorization code menjadi token, mengenkripsinya secara lokal, dan menyimpannya ke GmailConnection. */
export async function handleGmailCallback(code: string, state: string): Promise<void> {
  pruneExpiredStates();
  const expiresAt = oauthStates.get(state);
  oauthStates.delete(state);

  if (!expiresAt || expiresAt <= Date.now()) {
    throw new AppError(400, 'INVALID_OAUTH_STATE', 'Sesi otorisasi Gmail tidak valid atau kedaluwarsa.');
  }

  const client = createOAuthClient();
  const { tokens } = await client.getToken(code);
  if (!tokens.refresh_token && !tokens.access_token) {
    throw new AppError(502, 'GMAIL_API_ERROR', 'Google tidak mengembalikan token OAuth yang valid.');
  }

  client.setCredentials(tokens);

  // Pengambilan email bersifat opsional; bila gagal karena batas scope, koneksi tetap dianggap sukses.
  let accountEmail: string | null = null;
  try {
    const gmail = google.gmail({ version: 'v1', auth: client });
    const profileRes = await gmail.users.getProfile({ userId: 'me' });
    accountEmail = profileRes.data.emailAddress ?? null;
  } catch {
    accountEmail = null;
  }

  const existing = await prisma.gmailConnection.findUnique({ where: { id: GMAIL_SINGLETON_ID } });
  const encryptedAccessToken = tokens.access_token
    ? encryptSecret(tokens.access_token)
    : existing?.encryptedAccessToken ?? null;
  const encryptedRefreshToken = tokens.refresh_token
    ? encryptSecret(tokens.refresh_token)
    : existing?.encryptedRefreshToken ?? null;

  await prisma.gmailConnection.upsert({
    where: { id: GMAIL_SINGLETON_ID },
    update: {
      email: accountEmail ?? existing?.email ?? null,
      encryptedAccessToken,
      encryptedRefreshToken,
      expiryDate: tokens.expiry_date ? new Date(tokens.expiry_date) : null,
      scope: GMAIL_SCOPES[0],
      connectedAt: new Date(),
    },
    create: {
      id: GMAIL_SINGLETON_ID,
      email: accountEmail,
      encryptedAccessToken,
      encryptedRefreshToken,
      expiryDate: tokens.expiry_date ? new Date(tokens.expiry_date) : null,
      scope: GMAIL_SCOPES[0],
      connectedAt: new Date(),
    },
  });
}

/** Menghapus seluruh token OAuth lokal dari tabel GmailConnection. */
export async function disconnectGmail(): Promise<void> {
  await prisma.gmailConnection.deleteMany({ where: { id: GMAIL_SINGLETON_ID } });
}

async function clearStoredTokens() {
  await prisma.gmailConnection.updateMany({
    where: { id: GMAIL_SINGLETON_ID },
    data: {
      encryptedAccessToken: null,
      encryptedRefreshToken: null,
      expiryDate: null,
    },
  });
}

/** Membuat Draft Gmail dari emailTo/emailSubject/emailBody tersimpan + lampiran PDF pl14 sesuai checkbox pengguna. */
export async function createJobGmailDraft(
  jobId: number,
  input: { attachCv: boolean; attachCoverLetter: boolean }
) {
  const job = await prisma.jobPosting.findUnique({
    where: { id: jobId },
    include: { document: true },
  });

  if (!job) {
    throw new AppError(404, 'NOT_FOUND', 'Lowongan tidak ditemukan.');
  }

  if (job.applyMethod === 'PORTAL') {
    throw new AppError(400, 'VALIDATION_ERROR', 'Lowongan jalur portal tidak menggunakan Draft Gmail.');
  }

  const conn = await prisma.gmailConnection.findUnique({ where: { id: GMAIL_SINGLETON_ID } });
  if (!conn?.encryptedRefreshToken) {
    throw new AppError(
      412,
      'GMAIL_NOT_CONNECTED',
      'Akun Gmail belum terhubung. Hubungkan Gmail di Pengaturan terlebih dahulu.'
    );
  }

  if (!job.document) {
    throw new AppError(404, 'NOT_FOUND', 'Dokumen untuk lowongan ini belum dibuat.');
  }

  if (!job.document.emailTo.trim()) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Alamat email tujuan belum diisi.');
  }

  const client = createOAuthClient();
  const refreshToken = decryptSecret(conn.encryptedRefreshToken);
  const accessToken = conn.encryptedAccessToken
    ? decryptSecret(conn.encryptedAccessToken)
    : undefined;

  client.setCredentials({
    refresh_token: refreshToken,
    ...(accessToken ? { access_token: accessToken } : {}),
    ...(conn.expiryDate ? { expiry_date: conn.expiryDate.getTime() } : {}),
  });

  // Simpan ulang token terenkripsi jika Google otomatis memperbarui access_token.
  client.on('tokens', (tokens) => {
    void prisma.gmailConnection
      .update({
        where: { id: GMAIL_SINGLETON_ID },
        data: {
          ...(tokens.access_token
            ? { encryptedAccessToken: encryptSecret(tokens.access_token) }
            : {}),
          ...(tokens.refresh_token
            ? { encryptedRefreshToken: encryptSecret(tokens.refresh_token) }
            : {}),
          ...(tokens.expiry_date ? { expiryDate: new Date(tokens.expiry_date) } : {}),
        },
      })
      .catch(() => {
        // Jangan mencatat token ke log jika pembaruan gagal.
      });
  });

  const attachments: MimeAttachment[] = [];
  if (input.attachCv) {
    const cvPdf = await ensureDocumentPdfBuffer(jobId, 'cv');
    attachments.push({
      filename: cvPdf.fileName,
      mimeType: 'application/pdf',
      content: cvPdf.buffer,
    });
  }
  if (input.attachCoverLetter) {
    const clPdf = await ensureDocumentPdfBuffer(jobId, 'cover_letter');
    attachments.push({
      filename: clPdf.fileName,
      mimeType: 'application/pdf',
      content: clPdf.buffer,
    });
  }

  const raw = buildRawMimeEmail({
    to: job.document.emailTo.trim(),
    subject: job.document.emailSubject,
    body: job.document.emailBody,
    attachments,
  });

  const gmail = google.gmail({ version: 'v1', auth: client });
  let draftId = '';

  try {
    // Hanya memanggil drafts.create — aplikasi DILARANG mengirim email secara langsung.
    const res = await gmail.users.drafts.create({
      userId: 'me',
      requestBody: {
        message: { raw },
      },
    });
    draftId = res.data.id ?? '';
    if (!draftId) {
      throw new AppError(502, 'GMAIL_API_ERROR', 'Gmail tidak mengembalikan ID draft.');
    }
  } catch (err) {
    if (err instanceof AppError) throw err;
    const message = err instanceof Error ? err.message : String(err);
    if (message.includes('invalid_grant')) {
      await clearStoredTokens();
      throw new AppError(
        412,
        'GMAIL_TOKEN_EXPIRED',
        'Koneksi Gmail kedaluwarsa. Hubungkan ulang Gmail di Pengaturan, atau salin isi email di bawah.'
      );
    }
    throw new AppError(
      502,
      'GMAIL_API_ERROR',
      'Gagal membuat draft di Gmail. Anda dapat menyalin isi email secara manual.'
    );
  }

  const createdAt = new Date();
  await prisma.jobDocument.update({
    where: { jobPostingId: jobId },
    data: {
      gmailDraftId: draftId,
      gmailDraftCreatedAt: createdAt,
    },
  });

  return {
    draftId,
    gmailUrl: 'https://mail.google.com/mail/u/0/#drafts',
    attachedCv: input.attachCv,
    attachedCoverLetter: input.attachCoverLetter,
    createdAt: createdAt.toISOString(),
  };
}
