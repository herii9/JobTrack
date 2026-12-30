// Tes regresi aiClient: pembersihan code fence ```json, retry saat JSON terpotong/tidak valid, dan log aman tanpa isi sensitif.

import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';

const mockCreate = vi.fn();
const mockOpenAIConstructor = vi.fn();

vi.mock('openai', () => ({
  default: vi.fn().mockImplementation((...args: unknown[]) => {
    mockOpenAIConstructor(...args);
    return {
      chat: {
        completions: {
          create: (...createArgs: unknown[]) => mockCreate(...createArgs),
        },
      },
    };
  }),
}));

vi.mock('../config/env.js', () => ({
  env: {
    AI_API_KEY: 'test-key-not-real',
    AI_BASE_URL: '',
    AI_MODEL: 'test-model',
  },
}));

import { callTextJson, setAiRetryDelayMsForTest, stripJsonCodeFence } from '../lib/aiClient.js';

describe('aiClient', () => {
  const sampleSchema = z.object({
    matchScore: z.number(),
    summary: z.string(),
  });

  beforeEach(() => {
    mockCreate.mockReset();
    setAiRetryDelayMsForTest(0);
  });

  afterAll(() => {
    setAiRetryDelayMsForTest(null);
  });

  it('membersihkan pembungkus markdown code fence ```json sebelum parse', async () => {
    mockCreate.mockResolvedValueOnce({
      choices: [
        {
          finish_reason: 'stop',
          message: {
            content: '```json\n{"matchScore": 85, "summary": "Cocok"}\n```',
          },
        },
      ],
      usage: { completion_tokens: 18 },
    });

    const result = await callTextJson({
      systemPrompt: 'sys',
      userPrompt: 'usr',
      schema: sampleSchema,
    });

    expect(result).toEqual({ matchScore: 85, summary: 'Cocok' });
    expect(mockCreate).toHaveBeenCalledTimes(1);
    expect(stripJsonCodeFence('```\n{"a":1}\n```')).toBe('{"a":1}');
  });

  it('mengulangi panggilan satu kali dengan max_tokens lebih besar bila finish_reason = length (JSON terpotong)', async () => {
    mockCreate
      .mockResolvedValueOnce({
        choices: [
          {
            finish_reason: 'length',
            message: { content: '{"matchScore": 80, "summary": "Terpot' },
          },
        ],
        usage: { completion_tokens: 4096 },
      })
      .mockResolvedValueOnce({
        choices: [
          {
            finish_reason: 'stop',
            message: { content: '{"matchScore": 80, "summary": "Utuh"}' },
          },
        ],
        usage: { completion_tokens: 120 },
      });

    const result = await callTextJson({
      systemPrompt: 'sys',
      userPrompt: 'usr',
      schema: sampleSchema,
    });

    expect(result).toEqual({ matchScore: 80, summary: 'Utuh' });
    expect(mockCreate).toHaveBeenCalledTimes(2);
    expect(mockCreate.mock.calls[0][0].max_tokens).toBe(4096);
    expect(mockCreate.mock.calls[1][0].max_tokens).toBe(8192);
  });

  it('melempar AI_SERVICE_ERROR setelah retry satu kali bila JSON tetap tidak valid', async () => {
    mockCreate
      .mockResolvedValueOnce({
        choices: [{ finish_reason: 'stop', message: { content: '{rusak' } }],
        usage: { completion_tokens: 10 },
      })
      .mockResolvedValueOnce({
        choices: [{ finish_reason: 'stop', message: { content: '{tetap rusak' } }],
        usage: { completion_tokens: 12 },
      });

    await expect(
      callTextJson({
        systemPrompt: 'sys',
        userPrompt: 'usr',
        schema: sampleSchema,
      })
    ).rejects.toMatchObject({
      statusCode: 502,
      code: 'AI_SERVICE_ERROR',
    });
    expect(mockCreate).toHaveBeenCalledTimes(2);
  });

  it('mencatat hanya path field Zod yang gagal tanpa membocorkan isi prompt atau respons AI', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    mockCreate.mockResolvedValueOnce({
      choices: [
        {
          finish_reason: 'stop',
          message: { content: '{"matchScore": "bukan-angka", "summary": "RAHASIA_RESPONS"}' },
        },
      ],
      usage: { completion_tokens: 20 },
    });

    await expect(
      callTextJson({
        systemPrompt: 'RAHASIA_SYSTEM',
        userPrompt: 'RAHASIA_USER',
        schema: sampleSchema,
      })
    ).rejects.toMatchObject({
      statusCode: 502,
      code: 'AI_SERVICE_ERROR',
    });

    expect(warnSpy).toHaveBeenCalledTimes(1);
    const logged = warnSpy.mock.calls[0].join(' ');
    expect(logged).toContain('matchScore');
    expect(logged).not.toContain('RAHASIA_RESPONS');
    expect(logged).not.toContain('RAHASIA_SYSTEM');
    expect(logged).not.toContain('RAHASIA_USER');
    warnSpy.mockRestore();
  });

  it('mengulangi panggilan satu kali saat error 429 lalu berhasil, serta mencatat metadata galat aman', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const rateLimitErr = Object.assign(new Error('RAHASIA_PROVIDER_MESSAGE'), {
      name: 'RateLimitError',
      status: 429,
      code: 'rate_limit_exceeded',
    });

    mockCreate
      .mockRejectedValueOnce(rateLimitErr)
      .mockResolvedValueOnce({
        choices: [
          {
            finish_reason: 'stop',
            message: { content: '{"matchScore": 90, "summary": "Berhasil setelah retry"}' },
          },
        ],
        usage: { completion_tokens: 24 },
      });

    const result = await callTextJson({
      systemPrompt: 'RAHASIA_SYSTEM',
      userPrompt: 'RAHASIA_USER',
      schema: sampleSchema,
    });

    expect(result).toEqual({ matchScore: 90, summary: 'Berhasil setelah retry' });
    expect(mockCreate).toHaveBeenCalledTimes(2);
    expect(errorSpy).toHaveBeenCalledTimes(1);
    const logged = errorSpy.mock.calls[0].join(' ');
    expect(logged).toContain('name=RateLimitError');
    expect(logged).toContain('status=429');
    expect(logged).toContain('code=rate_limit_exceeded');
    expect(logged).not.toContain('RAHASIA_PROVIDER_MESSAGE');
    expect(logged).not.toContain('RAHASIA_SYSTEM');
    expect(logged).not.toContain('RAHASIA_USER');
    errorSpy.mockRestore();
  });

  it('memetakan error 429 berulang ke AI_RATE_LIMITED dengan pesan Indonesia yang jelas', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const rateLimitErr = Object.assign(new Error('Quota exceeded'), {
      name: 'RateLimitError',
      status: 429,
      code: 'rate_limit_exceeded',
    });

    mockCreate.mockRejectedValueOnce(rateLimitErr).mockRejectedValueOnce(rateLimitErr);

    await expect(
      callTextJson({
        systemPrompt: 'sys',
        userPrompt: 'usr',
        schema: sampleSchema,
      })
    ).rejects.toMatchObject({
      statusCode: 429,
      code: 'AI_RATE_LIMITED',
      message: 'Batas permintaan layanan AI tercapai. Tunggu sekitar satu menit lalu coba lagi.',
    });

    expect(mockCreate).toHaveBeenCalledTimes(2);
    expect(errorSpy).toHaveBeenCalledTimes(2);
    errorSpy.mockRestore();
  });

  it('mengulangi panggilan satu kali saat error 503/overloaded lalu berhasil', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const overloadedErr = Object.assign(new Error('RAHASIA_503'), {
      name: 'InternalServerError',
      status: 503,
      error: { code: 'overloaded_error' },
    });

    mockCreate
      .mockRejectedValueOnce(overloadedErr)
      .mockResolvedValueOnce({
        choices: [
          {
            finish_reason: 'stop',
            message: { content: '{"matchScore": 75, "summary": "Pulih"}' },
          },
        ],
        usage: { completion_tokens: 16 },
      });

    const result = await callTextJson({
      systemPrompt: 'sys',
      userPrompt: 'usr',
      schema: sampleSchema,
    });

    expect(result).toEqual({ matchScore: 75, summary: 'Pulih' });
    expect(mockCreate).toHaveBeenCalledTimes(2);
    expect(errorSpy).toHaveBeenCalledTimes(1);
    const logged = errorSpy.mock.calls[0].join(' ');
    expect(logged).toContain('status=503');
    expect(logged).toContain('code=overloaded_error');
    expect(logged).not.toContain('RAHASIA_503');
    errorSpy.mockRestore();
  });

  it('memetakan error 503/overloaded berulang ke AI_OVERLOADED dengan pesan Indonesia yang jelas', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const overloadedErr = Object.assign(new Error('Service unavailable'), {
      name: 'APIError',
      status: 503,
      code: 'service_unavailable',
    });

    mockCreate.mockRejectedValueOnce(overloadedErr).mockRejectedValueOnce(overloadedErr);

    await expect(
      callTextJson({
        systemPrompt: 'sys',
        userPrompt: 'usr',
        schema: sampleSchema,
      })
    ).rejects.toMatchObject({
      statusCode: 503,
      code: 'AI_OVERLOADED',
      message: 'Layanan AI sedang sibuk. Coba lagi sebentar lagi.',
    });

    expect(mockCreate).toHaveBeenCalledTimes(2);
    expect(errorSpy).toHaveBeenCalledTimes(2);
    errorSpy.mockRestore();
  });

  it('menonaktifkan retry bawaan OpenAI SDK (maxRetries: 0)', async () => {
    mockCreate.mockResolvedValueOnce({
      choices: [{ finish_reason: 'stop', message: { content: '{"matchScore": 80, "summary": "OK"}' } }],
      usage: { completion_tokens: 10 },
    });

    await callTextJson({ systemPrompt: 'sys', userPrompt: 'usr', schema: sampleSchema });
    expect(mockOpenAIConstructor).toHaveBeenCalledWith(
      expect.objectContaining({ maxRetries: 0 })
    );
  });

  it('tidak mengulang panggilan saat error kuota harian (RPD) habis dan menampilkan pesan 15.00 WIB', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const dailyQuotaErr = Object.assign(
      new Error('RAHASIA_RPD_MESSAGE GenerateRequestsPerDayPerProjectPerModel-FreeTier exceeded'),
      {
        name: 'RateLimitError',
        status: 429,
        code: 'rate_limit_exceeded',
        error: {
          details: [{ violations: [{ quotaId: 'GenerateRequestsPerDayPerProjectPerModel-FreeTier' }] }],
        },
      }
    );

    mockCreate.mockRejectedValueOnce(dailyQuotaErr);

    await expect(
      callTextJson({
        systemPrompt: 'RAHASIA_SYSTEM',
        userPrompt: 'RAHASIA_USER',
        schema: sampleSchema,
      })
    ).rejects.toMatchObject({
      statusCode: 429,
      code: 'AI_DAILY_QUOTA_EXCEEDED',
      message: 'Kuota harian layanan AI habis. Coba lagi setelah pukul 15.00 WIB atau ganti model di konfigurasi.',
    });

    expect(mockCreate).toHaveBeenCalledTimes(1);
    expect(errorSpy).toHaveBeenCalledTimes(1);
    const logged = errorSpy.mock.calls[0].join(' ');
    expect(logged).toContain('kind=daily_quota');
    expect(logged).toContain('status=429');
    expect(logged).not.toContain('RAHASIA_RPD_MESSAGE');
    expect(logged).not.toContain('RAHASIA_SYSTEM');
    expect(logged).not.toContain('RAHASIA_USER');
    errorSpy.mockRestore();
  });

  it('memakai satu budget retry gabungan: 429 RPM lalu JSON rusak berhenti tepat di 2 panggilan', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const rateLimitErr = Object.assign(new Error('RPM limit'), {
      name: 'RateLimitError',
      status: 429,
      code: 'rate_limit_exceeded',
    });

    mockCreate
      .mockRejectedValueOnce(rateLimitErr)
      .mockResolvedValueOnce({
        choices: [{ finish_reason: 'stop', message: { content: '{json rusak' } }],
        usage: { completion_tokens: 8 },
      });

    await expect(
      callTextJson({
        systemPrompt: 'sys',
        userPrompt: 'usr',
        schema: sampleSchema,
      })
    ).rejects.toMatchObject({
      statusCode: 502,
      code: 'AI_SERVICE_ERROR',
    });

    expect(mockCreate).toHaveBeenCalledTimes(2);
    expect(errorSpy).toHaveBeenCalledTimes(1);
    errorSpy.mockRestore();
  });
});
