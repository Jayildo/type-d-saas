import * as Sentry from "@sentry/nextjs";

export function captureApiError(error: unknown, context?: Record<string, unknown>) {
  if (process.env.NEXT_PUBLIC_SENTRY_DSN) {
    Sentry.captureException(error, {
      extra: context,
    });
  }
  // 항상 콘솔에도 출력
  console.error(error);
}
