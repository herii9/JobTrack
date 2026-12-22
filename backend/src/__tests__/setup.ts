// Guard database test: memastikan seluruh tes backend wajib memakai database jobtrack_test, bukan database development.

import 'dotenv/config';
import { beforeAll } from 'vitest';

function deriveTestDatabaseUrl(): string {
  if (process.env.TEST_DATABASE_URL) {
    return process.env.TEST_DATABASE_URL;
  }
  const baseUrl = process.env.DATABASE_URL;
  if (!baseUrl) {
    throw new Error('DATABASE_URL tidak ditemukan. Set DATABASE_URL atau TEST_DATABASE_URL untuk tes backend.');
  }
  const parsed = new URL(baseUrl);
  const currentDb = parsed.pathname.replace(/^\//, '');
  if (!currentDb.endsWith('_test')) {
    parsed.pathname = `/${currentDb}_test`;
  }
  return parsed.toString();
}

const testUrl = deriveTestDatabaseUrl();
const parsedTestUrl = new URL(testUrl);
const testDbName = parsedTestUrl.pathname.replace(/^\//, '');

if (testDbName !== 'jobtrack_test') {
  throw new Error(
    `Pengaman tes aktif: DATABASE_URL tes harus mengarah ke "jobtrack_test", tetapi didapat "${testDbName}".`
  );
}

process.env.DATABASE_URL = testUrl;
process.env.NODE_ENV = 'test';

beforeAll(async () => {
  // Import prisma setelah process.env.DATABASE_URL diarahkan ke jobtrack_test.
  const { prisma } = await import('../lib/prisma.js');
  const rows = await prisma.$queryRaw<Array<{ db: string | null }>>`SELECT DATABASE() AS db`;
  const activeDb = rows[0]?.db ?? null;
  if (activeDb !== 'jobtrack_test') {
    throw new Error(
      `Pengaman tes aktif: koneksi MySQL aktif adalah "${activeDb}", bukan "jobtrack_test". Tes dibatalkan agar data development aman.`
    );
  }
});
