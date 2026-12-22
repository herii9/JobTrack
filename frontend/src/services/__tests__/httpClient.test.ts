// Unit test httpClient: parsing JSON sukses, error baku -> ServiceError, error jaringan, dan download Blob.

import { afterEach, describe, expect, it, vi } from 'vitest';
import { ServiceError } from '../../types/jobtrack';
import { apiDownloadBlob, apiRequest } from '../httpClient';

describe('httpClient', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('mengembalikan body JSON ter-parse saat request GET/POST berhasil', async () => {
    const mockFetch = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify({ status: 'ok', count: 3 }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );

    const data = await apiRequest<{ status: string; count: number }>('/api/health');
    expect(data).toEqual({ status: 'ok', count: 3 });
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });

  it('melempar ServiceError dengan code, message, dan details saat response 400 berformat baku', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Wajib diisi',
            details: [{ field: 'email', message: 'Wajib diisi' }],
          },
        }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      )
    );

    await expect(apiRequest('/api/profile', { method: 'POST' })).rejects.toMatchObject({
      name: 'ServiceError',
      code: 'VALIDATION_ERROR',
      message: 'Wajib diisi',
      details: [{ field: 'email', message: 'Wajib diisi' }],
    });
  });

  it('melempar ServiceError NETWORK_ERROR saat fetch gagal karena jaringan', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValueOnce(new TypeError('Failed to fetch'));

    try {
      await apiRequest('/api/health');
      expect.unreachable('Seharusnya melempar ServiceError');
    } catch (err) {
      expect(err).toBeInstanceOf(ServiceError);
      expect((err as ServiceError).code).toBe('NETWORK_ERROR');
      expect((err as ServiceError).message).toBe(
        'Tidak dapat terhubung ke server. Periksa koneksi lalu coba lagi.'
      );
    }
  });

  it('apiDownloadBlob mengembalikan Blob saat response 200 application/pdf', async () => {
    const pdfBytes = new Blob(['%PDF-1.4 dummy'], { type: 'application/pdf' });
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(pdfBytes, {
        status: 200,
        headers: { 'Content-Type': 'application/pdf' },
      })
    );

    const blob = await apiDownloadBlob('/api/jobs/1/pdf?type=cv');
    // Hindari instanceof Blob karena jsdom dan undici Node memiliki konstruktor Blob yang berbeda.
    expect(blob.size).toBe(13);
    expect(blob.type).toBe('application/pdf');
    expect(typeof blob.arrayBuffer).toBe('function');
  });
});
