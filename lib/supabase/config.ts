export type SupabaseConfigurationErrorCode =
  | "SUPABASE_URL_MISSING"
  | "SUPABASE_URL_INVALID"
  | "SUPABASE_PUBLIC_KEY_MISSING"
  | "SUPABASE_PUBLIC_KEY_INVALID";

export class SupabaseConfigurationError extends Error {
  readonly code: SupabaseConfigurationErrorCode;

  constructor(code: SupabaseConfigurationErrorCode) {
    super("La configuración pública de Supabase es inválida.");
    this.name = "SupabaseConfigurationError";
    this.code = code;
  }
}

export function getSupabasePublicConfig() {
  const configuredUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const configuredKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!configuredUrl) {
    throw new SupabaseConfigurationError("SUPABASE_URL_MISSING");
  }

  if (!configuredKey) {
    throw new SupabaseConfigurationError("SUPABASE_PUBLIC_KEY_MISSING");
  }

  if (
    configuredUrl.trim() !== configuredUrl ||
    /\s|["'`]/.test(configuredUrl)
  ) {
    throw new SupabaseConfigurationError("SUPABASE_URL_INVALID");
  }

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(configuredUrl);
  } catch {
    throw new SupabaseConfigurationError("SUPABASE_URL_INVALID");
  }

  if (
    parsedUrl.protocol !== "https:" ||
    !parsedUrl.hostname.endsWith(".supabase.co") ||
    (parsedUrl.pathname !== "" && parsedUrl.pathname !== "/") ||
    parsedUrl.search ||
    parsedUrl.hash
  ) {
    throw new SupabaseConfigurationError("SUPABASE_URL_INVALID");
  }

  if (
    configuredKey.trim() !== configuredKey ||
    /\s|["'`]/.test(configuredKey)
  ) {
    throw new SupabaseConfigurationError("SUPABASE_PUBLIC_KEY_INVALID");
  }

  return { url: configuredUrl, anonKey: configuredKey };
}
