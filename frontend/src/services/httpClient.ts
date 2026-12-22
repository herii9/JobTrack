// Wrapper fetch terstandarisasi untuk JSON, FormData, dan Blob dengan konversi error HTTP baku ke ServiceError.

import { ServiceError } from '../types/jobtrack';

const viteEnv = (import.meta as ImportMeta & { env?: Record<string, string | undefined> }).env;
const API_BASE_URL = viteEnv?.VITE_API_BASE_URL ?? 'http://localhost:3001';
const NETWORK_ERROR_MESSAGE =
  'Tidak dapat terhubung ke server. Periksa koneksi lalu coba lagi.';

interface ApiErrorBody {
  error?: {
    code?: string;
    message?: string;
    details?: Array<{ field?: string; message: string }>;
  };
}

function buildUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) {
    return path;
  }
  const normalizedBase = API_BASE_URL.replace(/\/+$/, '');
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `${normalizedBase}${normalizedPath}`;
}

async function safeFetch(path: string, init?: RequestInit): Promise<Response> {
  try {
    return await fetch(buildUrl(path), init);
  } catch {
    throw new ServiceError('NETWORK_ERROR', NETWORK_ERROR_MESSAGE);
  }
}

async function parseErrorResponse(response: Response): Promise<ServiceError> {
  try {
    const body = (await response.json()) as ApiErrorBody;
    if (body?.error?.code && body?.error?.message) {
      return new ServiceError(body.error.code, body.error.message, body.error.details);
    }
  } catch {
    // Abaikan error parsing JSON jika server mengembalikan respons non-JSON.
  }
  return new ServiceError(
    `HTTP_${response.status}`,
    `Permintaan gagal dengan status ${response.status}.`
  );
}

/** Mengirim permintaan HTTP JSON dan mengembalikan body ter-parse, atau melempar ServiceError. */
export async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body !== undefined && !(init.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await safeFetch(path, { ...init, headers });
  if (!response.ok) {
    throw await parseErrorResponse(response);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}

/** Mengunggah FormData (misalnya screenshot) tanpa menimpa header Content-Type multipart boundary. */
export async function apiUpload<T>(path: string, formData: FormData): Promise<T> {
  return apiRequest<T>(path, {
    method: 'POST',
    body: formData,
  });
}

/** Mengunduh respons biner (misalnya PDF CV atau Cover Letter) sebagai Blob. */
export async function apiDownloadBlob(path: string, init: RequestInit = {}): Promise<Blob> {
  const response = await safeFetch(path, init);
  if (!response.ok) {
    throw await parseErrorResponse(response);
  }
  return response.blob();
}
