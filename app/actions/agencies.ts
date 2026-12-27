"use server";

import { getMatrixAdminAccess } from "@/lib/auth/matrix-admin";
import { normalizeWhatsAppPhone } from "@/lib/payments/whatsapp";
import { createClient } from "@/lib/supabase/server";

const agencyPaymentMethods = [
  "tilopay",
  "wetravel",
  "handypay",
  "pagadito",
  "binance_pay",
  "western_union",
] as const;

type AgencyPaymentMethod = (typeof agencyPaymentMethods)[number];

export type CreateAgencyResult =
  | {
      ok: true;
      data: {
        id: string;
        name: string;
        slug: string;
        initials: string;
        brand_color: string;
        commission_rate: number;
        active: boolean;
      };
    }
  | { ok: false; error: string };

function slugifyAgencyValue(value: string): string {
  return (
    value
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 100)
      .replace(/-+$/g, "") || "agencia"
  );
}

function getUniqueAgencySlug(base: string, usedSlugs: Set<string>): string {
  if (!usedSlugs.has(base.toLowerCase())) return base;

  for (let suffix = 2; suffix < 10000; suffix += 1) {
    const suffixText = `-${suffix}`;
    const candidate = `${base.slice(0, 100 - suffixText.length).replace(/-+$/g, "")}${suffixText}`;
    if (!usedSlugs.has(candidate.toLowerCase())) return candidate;
  }

  throw new Error("No se pudo generar un slug único para la agencia.");
}

function isValidTimeZone(value: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

function isSlugUniqueConflict(error: {
  code?: string;
  message?: string;
  details?: string;
  hint?: string;
}): boolean {
  return (
    error.code === "23505" &&
    /slug/i.test(
      `${error.message ?? ""} ${error.details ?? ""} ${error.hint ?? ""}`,
    )
  );
}

export async function createAgencyAction(input: {
  name: string;
  slug?: string;
  color: string;
  commissionRate?: number;
  contactEmail?: string;
  contactWhatsapp?: string;
  baseCurrency?: string;
  legalName?: string;
  taxId?: string;
  defaultLanguage?: string;
  timeZone?: string;
  contactPerson?: string;
  enabledPaymentMethods?: string[];
  settlementDetails?: string;
  active?: boolean;
  plan?: string;
  internalNotes?: string;
}): Promise<CreateAgencyResult> {
  if (!input || typeof input !== "object") {
    return { ok: false, error: "Los datos de la agencia no son válidos." };
  }
  const name = typeof input?.name === "string" ? input.name.trim() : "";
  const color = typeof input?.color === "string" ? input.color.trim() : "";
  if (name.length < 2 || name.length > 100) {
    return {
      ok: false,
      error: "El nombre de la agencia debe tener entre 2 y 100 caracteres.",
    };
  }
  if (!/^#[0-9a-f]{6}$/i.test(color)) {
    return { ok: false, error: "El color de marca no es válido." };
  }
  const slug = slugifyAgencyValue(
    typeof input.slug === "string" && input.slug.trim()
      ? input.slug.trim()
      : name,
  );
  const commissionRate =
    input.commissionRate === undefined ? 1.5 : Number(input.commissionRate);
  if (
    !Number.isFinite(commissionRate) ||
    commissionRate < 0 ||
    commissionRate > 100
  ) {
    return { ok: false, error: "La comisión debe estar entre 0 y 100%." };
  }
  const active = input.active === undefined ? true : input.active;
  if (typeof active !== "boolean") {
    return { ok: false, error: "El estado de la agencia no es válido." };
  }

  const contactEmail =
    typeof input.contactEmail === "string" ? input.contactEmail.trim() : "";
  if (
    contactEmail.length > 254 ||
    (contactEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail))
  ) {
    return { ok: false, error: "El correo operativo no es válido." };
  }
  const contactWhatsappInput =
    typeof input.contactWhatsapp === "string"
      ? input.contactWhatsapp.trim()
      : "";
  const contactWhatsapp = contactWhatsappInput
    ? normalizeWhatsAppPhone(contactWhatsappInput)
    : null;
  if (contactWhatsappInput && !contactWhatsapp) {
    return {
      ok: false,
      error: "El WhatsApp operativo debe incluir un teléfono internacional válido.",
    };
  }

  const baseCurrency = input.baseCurrency ?? "USD";
  if (!["USD", "DOP", "EUR"].includes(baseCurrency)) {
    return { ok: false, error: "La moneda base no es válida." };
  }
  const defaultLanguage = input.defaultLanguage ?? "es";
  if (!["es", "en", "it"].includes(defaultLanguage)) {
    return { ok: false, error: "El idioma por defecto no es válido." };
  }
  const timeZone =
    typeof input.timeZone === "string" && input.timeZone.trim()
      ? input.timeZone.trim()
      : "America/Santo_Domingo";
  if (timeZone.length > 100 || !isValidTimeZone(timeZone)) {
    return { ok: false, error: "La zona horaria no es válida." };
  }
  const paymentMethodsInput =
    input.enabledPaymentMethods === undefined
      ? ["tilopay"]
      : input.enabledPaymentMethods;
  if (
    !Array.isArray(paymentMethodsInput) ||
    paymentMethodsInput.some(
      (method) =>
        typeof method !== "string" ||
        !agencyPaymentMethods.includes(method as AgencyPaymentMethod),
    )
  ) {
    return { ok: false, error: "La selección de pasarelas no es válida." };
  }
  const enabledPaymentMethods = [...new Set(paymentMethodsInput)];
  const legalName = typeof input.legalName === "string" ? input.legalName.trim() : "";
  const taxId = typeof input.taxId === "string" ? input.taxId.trim() : "";
  const contactPerson =
    typeof input.contactPerson === "string" ? input.contactPerson.trim() : "";
  const settlementDetails =
    typeof input.settlementDetails === "string"
      ? input.settlementDetails.trim()
      : "";
  const plan =
    typeof input.plan === "string" && input.plan.trim()
      ? input.plan.trim()
      : "standard";
  const internalNotes =
    typeof input.internalNotes === "string" ? input.internalNotes.trim() : "";
  if (
    legalName.length > 160 ||
    taxId.length > 100 ||
    contactPerson.length > 120 ||
    settlementDetails.length > 2000 ||
    plan.length > 60 ||
    internalNotes.length > 2000
  ) {
    return {
      ok: false,
      error: "Uno o más datos adicionales superan el máximo permitido.",
    };
  }

  let access;
  try {
    access = await getMatrixAdminAccess();
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : "No se pudo validar la sesión.",
    };
  }
  if (access.status !== "authorized") {
    return {
      ok: false,
      error:
        access.status === "forbidden"
          ? "No tienes permiso para crear agencias."
          : "La sesión expiró. Inicia sesión nuevamente.",
    };
  }

  let supabase;
  try {
    supabase = await createClient();
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error
          ? error.message
          : "No se pudo preparar la sesión de Supabase.",
    };
  }

  const initials = name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();

  let slugQuery;
  try {
    slugQuery = await supabase
      .from("agencies")
      .select("slug")
      .ilike("slug", `${slug}%`);
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error
          ? error.message
          : "No se pudieron comprobar los slugs existentes.",
    };
  }
  if (slugQuery.error) {
    return {
      ok: false,
      error: `No se pudieron comprobar los slugs de agencias: ${slugQuery.error.message}`,
    };
  }
  const usedSlugs = new Set(
    (slugQuery.data ?? [])
      .map((row) => (typeof row.slug === "string" ? row.slug.toLowerCase() : ""))
      .filter(Boolean),
  );
  let candidateSlug: string;
  try {
    candidateSlug = getUniqueAgencySlug(slug, usedSlugs);
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error
          ? error.message
          : "No se pudo generar un slug único para la agencia.",
    };
  }

  for (let attempt = 0; attempt < 10; attempt += 1) {
    let result;
    try {
      result = await supabase
        .from("agencies")
        .insert({
          name,
          slug: candidateSlug,
          initials,
          brand_color: color,
          commission_rate: commissionRate,
          active,
          contact_email: contactEmail || null,
          contact_whatsapp: contactWhatsapp,
          base_currency: baseCurrency,
          legal_name: legalName || null,
          tax_id: taxId || null,
          default_language: defaultLanguage,
          timezone: timeZone,
          contact_person: contactPerson || null,
          enabled_payment_methods: enabledPaymentMethods,
          settlement_details: settlementDetails || null,
          plan,
          internal_notes: internalNotes || null,
        })
        .select("id, name, slug, initials, brand_color, commission_rate, active")
        .single();
    } catch (error) {
      return {
        ok: false,
        error:
          error instanceof Error
            ? error.message
            : "No se pudo crear la agencia.",
      };
    }

    if (!result.error) {
      return {
        ok: true,
        data: {
          ...result.data,
          commission_rate: Number(result.data.commission_rate),
        },
      };
    }

    if (isSlugUniqueConflict(result.error)) {
      usedSlugs.add(candidateSlug.toLowerCase());
      try {
        candidateSlug = getUniqueAgencySlug(slug, usedSlugs);
      } catch (error) {
        return {
          ok: false,
          error:
            error instanceof Error
              ? error.message
              : "No se pudo generar un slug único para la agencia.",
        };
      }
      continue;
    }

    const schemaError =
      result.error.code === "42703" || result.error.code === "PGRST204";
    return {
      ok: false,
      error: schemaError
        ? `Faltan columnas del registro de agencias. Aplica supabase/agency-registration-columns.sql. Detalle: ${result.error.message}`
        : `RLS o el esquema no permiten crear agencias: ${result.error.message}`,
    };
  }

  return {
    ok: false,
    error:
      "No se pudo reservar un slug único tras varios intentos. Inténtalo nuevamente.",
  };
}
