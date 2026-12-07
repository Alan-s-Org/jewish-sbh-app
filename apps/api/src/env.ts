/** Liaisons et variables du Worker (voir wrangler.jsonc). */
export interface Env {
  DB: D1Database;
  MEDIA: R2Bucket;
  APPLE_AUDIENCES: string;
  RAV_EMAILS: string;
  CORS_ORIGINS: string;
  PUBLIC_URL: string;
  DEV_AUTH?: string;
  /** JSON du compte de service Firebase (secret, Lot C). */
  FCM_SERVICE_ACCOUNT?: string;
}

export const csv = (v: string | undefined): string[] =>
  (v ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
