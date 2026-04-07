import * as Sentry from "@sentry/nextjs";

type LogLevel = "info" | "warn" | "error";
interface LogContext { [key: string]: unknown; }

function log(level: LogLevel, message: string, context?: LogContext) {
  const entry = { timestamp: new Date().toISOString(), level, message, ...context };
  if (level === "error") {
    console.error(JSON.stringify(entry));
    if (process.env.NEXT_PUBLIC_SENTRY_DSN) {
      Sentry.captureException(new Error(message), { extra: context });
    }
  } else if (level === "warn") {
    console.warn(JSON.stringify(entry));
  } else {
    console.log(JSON.stringify(entry));
  }
}

export const logger = {
  info: (msg: string, ctx?: LogContext) => log("info", msg, ctx),
  warn: (msg: string, ctx?: LogContext) => log("warn", msg, ctx),
  error: (msg: string, ctx?: LogContext) => log("error", msg, ctx),
};
