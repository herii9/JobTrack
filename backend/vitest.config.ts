// Konfigurasi Vitest backend: memakai database terpisah jobtrack_test bila tersedia agar data development tidak terganggu.

import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    globals: false,
    include: ['src/__tests__/**/*.test.ts'],
  },
});
