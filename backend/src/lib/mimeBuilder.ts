// Pembentuk pesan email RFC 2822 base64url dengan 0, 1, atau 2 lampiran PDF untuk Draft Gmail.

import crypto from 'node:crypto';

export interface MimeAttachment {
  filename: string;
  mimeType: string;
  content: Buffer;
}

export interface BuildMimeEmailParams {
  to: string;
  subject: string;
  body: string;
  attachments?: MimeAttachment[];
}

function encodeBase64Url(input: string): string {
  return Buffer.from(input, 'utf8')
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

function encodeSubjectHeader(subject: string): string {
  return `=?UTF-8?B?${Buffer.from(subject, 'utf8').toString('base64')}?=`;
}

/** Menyusun pesan email RFC 2822 dalam format base64url siap dikirim ke gmail.users.drafts.create. */
export function buildRawMimeEmail(params: BuildMimeEmailParams): string {
  const attachments = params.attachments ?? [];
  const headers = [
    `To: ${params.to}`,
    `Subject: ${encodeSubjectHeader(params.subject)}`,
    'MIME-Version: 1.0',
  ];

  if (attachments.length === 0) {
    headers.push('Content-Type: text/plain; charset="UTF-8"');
    headers.push('Content-Transfer-Encoding: 8bit');
    const message = `${headers.join('\r\n')}\r\n\r\n${params.body}`;
    return encodeBase64Url(message);
  }

  const boundary = `jobtrack_${crypto.randomUUID().replace(/-/g, '')}`;
  headers.push(`Content-Type: multipart/mixed; boundary="${boundary}"`);

  const parts: string[] = [
    `--${boundary}`,
    'Content-Type: text/plain; charset="UTF-8"',
    'Content-Transfer-Encoding: 8bit',
    '',
    params.body,
  ];

  for (const att of attachments) {
    const safeFilename = att.filename.replace(/["\r\n]/g, '');
    const b64 = att.content.toString('base64').replace(/(.{76})/g, '$1\r\n');
    parts.push(
      `--${boundary}`,
      `Content-Type: ${att.mimeType}; name="${safeFilename}"`,
      `Content-Disposition: attachment; filename="${safeFilename}"`,
      'Content-Transfer-Encoding: base64',
      '',
      b64
    );
  }

  parts.push(`--${boundary}--`, '');
  const message = `${headers.join('\r\n')}\r\n\r\n${parts.join('\r\n')}`;
  return encodeBase64Url(message);
}
