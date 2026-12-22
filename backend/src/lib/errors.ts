// Kelas error aplikasi terstandarisasi agar errorHandler selalu mengembalikan format JSON baku.

export interface ErrorDetail {
  field?: string;
  message: string;
}

export class AppError extends Error {
  constructor(
    public readonly statusCode: number,
    public readonly code: string,
    message: string,
    public readonly details?: ErrorDetail[]
  ) {
    super(message);
    this.name = 'AppError';
  }
}
