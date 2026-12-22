// Konfigurasi Vitest backend: wajib memakai database terpisah jobtrack_test secara sekuensial agar antar tes tidak saling menimpa.

import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    globals: false,
    include: ['src/__tests__/**/*.test.ts'],
    setupFiles: ['src/__tests__/setup.ts'],
    fileParallelism: false,
  },
});
