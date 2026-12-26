import type { Response } from 'express';

export interface ApiErrorEnvelope {
  error: string;
  correlationId?: string;
  message?: string;
  [key: string]: unknown;
}

export function sendApiError(
  res: Response,
  status: number,
  error: string,
  extra?: Omit<ApiErrorEnvelope, 'error'>
): Response {
  const payload: ApiErrorEnvelope = {
    error,
    ...(extra ?? {}),
  };
  return res.status(status).json(payload);
}
