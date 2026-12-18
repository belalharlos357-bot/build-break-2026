import * as Sentry from "@sentry/react";

const SENTRY_DSN = import.meta.env.VITE_SENTRY_DSN?.trim() || "";

let initialized = false;

export function initSentry() {
  if (initialized || !SENTRY_DSN) return;
  Sentry.init({
    dsn: SENTRY_DSN,
    environment: import.meta.env.MODE,
    tracesSampleRate: 1.0,
  });
  initialized = true;
}

export function isSentryConfigured(): boolean {
  return Boolean(SENTRY_DSN);
}

export function captureWarRoomError(
  error: Error,
  context?: Record<string, string>
): string {
  if (SENTRY_DSN) {
    return Sentry.captureException(error, {
      tags: context,
    });
  }
  return `sim_${Date.now().toString(36)}`;
}

export { Sentry };
