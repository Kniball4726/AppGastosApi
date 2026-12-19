import type { Response } from "express";

export function sendData<T>(response: Response, status: number, data: T): Response {
  return response.status(status).json({ data });
}

export function sendError(
  response: Response,
  status: number,
  code: string,
  message: string,
): Response {
  return response.status(status).json({ error: { code, message } });
}
