import type { ErrorCode } from "@sbh/shared";
import type { ContentfulStatusCode } from "hono/utils/http-status";

const STATUS: Record<ErrorCode, ContentfulStatusCode> = {
  bad_request: 400,
  unauthorized: 401,
  forbidden: 403,
  not_found: 404,
  conflict: 409,
  too_large: 413,
  not_implemented: 501,
  internal: 500,
};

/** Erreur métier : renvoyée au client sous la forme `{ error: { code, message, details? } }`. */
export class ApiError extends Error {
  constructor(
    readonly code: ErrorCode,
    message: string,
    readonly details?: unknown,
  ) {
    super(message);
  }
  get status(): ContentfulStatusCode {
    return STATUS[this.code];
  }
}

export const notFound = (what = "Ressource") => new ApiError("not_found", `${what} introuvable`);
export const forbidden = (message = "Accès refusé") => new ApiError("forbidden", message);
export const badRequest = (message: string, details?: unknown) =>
  new ApiError("bad_request", message, details);
export const conflict = (message: string) => new ApiError("conflict", message);
