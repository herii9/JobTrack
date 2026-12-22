// Utilitas enkripsi lokal AES-256-GCM untuk mengamankan token OAuth Gmail di database MySQL lokal.

import crypto from 'node:crypto';
import { env } from '../config/env.js';
import { AppError } from './errors.js';

function getEncryptionKey(): Buffer {
  if (!env.TOKEN_ENCRYPTION_KEY) {
    throw new AppError(
      503,
      'GMAIL_NOT_CONFIGURED',
      'Kunci enkripsi token Gmail belum dikonfigurasi. Periksa TOKEN_ENCRYPTION_KEY di file .env.'
    );
  }
  return crypto.createHash('sha256').update(env.TOKEN_ENCRYPTION_KEY).digest();
}

/** Mengenkripsi teks rahasia (token OAuth) menjadi format ivHex:authTagHex:cipherHex. */
export function encryptSecret(plainText: string): string {
  const key = getEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plainText, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return `${iv.toString('hex')}:${authTag.toString('hex')}:${encrypted.toString('hex')}`;
}

/** Mendekripsi string terenkripsi AES-256-GCM dan melempar error jika ciphertext dimodifikasi. */
export function decryptSecret(cipherText: string): string {
  const key = getEncryptionKey();
  const parts = cipherText.split(':');
  if (parts.length !== 3) {
    throw new AppError(500, 'TOKEN_DECRYPT_ERROR', 'Format token terenkripsi tidak valid.');
  }
  const [ivHex, authTagHex, dataHex] = parts;
  const iv = Buffer.from(ivHex, 'hex');
  const authTag = Buffer.from(authTagHex, 'hex');
  const data = Buffer.from(dataHex, 'hex');

  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(authTag);
  const decrypted = Buffer.concat([decipher.update(data), decipher.final()]);
  return decrypted.toString('utf8');
}
