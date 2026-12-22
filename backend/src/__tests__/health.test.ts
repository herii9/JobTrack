// Tes integrasi untuk GET /api/health, respons 404 JSON, dan format error baku.

import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../app.js';

describe('Backend Health & Error Format', () => {
  const app = createApp();

  it('GET /api/health mengembalikan 200 dengan status ok dan database connected', async () => {
    const res = await request(app).get('/api/health');

    expect(res.status).toBe(200);
    expect(res.body).toEqual(
      expect.objectContaining({
        status: 'ok',
        database: 'connected',
      })
    );
    expect(typeof res.body.timestamp).toBe('string');
  });

  it('GET /api/route-tidak-ada mengembalikan 404 JSON berformat baku NOT_FOUND', async () => {
    const res = await request(app).get('/api/route-tidak-ada');

    expect(res.status).toBe(404);
    expect(res.body).toEqual({
      error: expect.objectContaining({
        code: 'NOT_FOUND',
        message: expect.any(String),
      }),
    });
  });
});
