import "server-only";

export type SafeDiagnostic = {
  type: string;
  code: string | null;
  status: number | null;
};

export type SupabaseFailureKind =
  | "configuration"
  | "credentials"
  | "email-unconfirmed"
  | "network"
  | "unavailable"
  | "rate-limit"
  | "other";

function isErrorLike(
  error: unknown,
): error is { name?: unknown; code?: unknown; status?: unknown } {
  return typeof error === "object" && error !== null;
}

function safeToken(value: unknown): string | null {
  if (typeof value !== "string" || !/^[A-Za-z0-9_.-]{1,64}$/.test(value)) {
    return null;
  }

  return value;
}

export function getSafeDiagnostic(error: unknown): SafeDiagnostic {
  const type = safeToken(
    error instanceof Error
      ? error.name
      : isErrorLike(error)
        ? error.name
        : null,
  ) ?? "UnknownError";
  const code = isErrorLike(error) ? safeToken(error.code) : null;
  const status =
    isErrorLike(error) &&
    typeof error.status === "number" &&
    Number.isInteger(error.status)
      ? error.status
      : null;

  return { type, code, status };
}

export function classifySupabaseFailure(
  error: unknown,
): SupabaseFailureKind {
  const diagnostic = getSafeDiagnostic(error);

  if (diagnostic.code === "invalid_credentials") {
    return "credentials";
  }

  if (
    diagnostic.code?.startsWith("SUPABASE_") ||
    diagnostic.code === "invalid_api_key" ||
    (diagnostic.status === 401 &&
      (!diagnostic.code || diagnostic.code === "no_authorization")) ||
    diagnostic.status === 403 ||
    diagnostic.status === 404
  ) {
    return "configuration";
  }

  if (diagnostic.code === "email_not_confirmed") {
    return "email-unconfirmed";
  }

  if (
    diagnostic.code === "over_request_rate_limit" ||
    diagnostic.code === "over_email_send_rate_limit"
  ) {
    return "rate-limit";
  }

  if (
    diagnostic.type === "AuthRetryableFetchError" ||
    diagnostic.type === "FetchError" ||
    diagnostic.type === "TypeError" ||
    diagnostic.code === "request_timeout" ||
    diagnostic.status === 0
  ) {
    return "network";
  }

  if (diagnostic.status !== null && diagnostic.status >= 500) {
    return "unavailable";
  }

  return "other";
}

export function logAuthDiagnostic(
  event: string,
  error: unknown,
): SafeDiagnostic {
  const diagnostic = getSafeDiagnostic(error);
  const safeEvent = safeToken(event) ?? "auth-error";
  console.error(`[auth] ${safeEvent}`, {
    type: diagnostic.type,
    code: diagnostic.code,
  });
  return diagnostic;
}
