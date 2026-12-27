"use server";

import { revalidatePath } from "next/cache";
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

export type AgencyFormInput = {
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
};

type NormalizedAgencyInput = {
  name: string;
  slug: string;
  initials: string;
  brand_color: string;
  commission_rate: number;
  active: boolean;
  contact_email: string | null;
  contact_whatsapp: string | null;
  base_currency: string;
  legal_name: string | null;
  tax_id: string | null;
  default_language: string;
  timezone: string;
  contact_person: string | null;
  enabled_payment_methods: string[];
  settlement_details: string | null;
  plan: string;
  internal_notes: string | null;
};

type AgencyDatabaseRecord = NormalizedAgencyInput & {
  id: string;
};

export type AgencyActionData = AgencyDatabaseRecord;

export type CreateAgencyResult =
  | {
      ok: true;
      data: AgencyActionData;
    }
  | { ok: false; error: string };

export type UpdateAgencyResult =
  | { ok: true; data: AgencyActionData }
  | { ok: false; error: string };

export type DeleteOrArchiveAgencyResult =
  | { ok: true; id: string; active: false }
  | { ok: false; error: string };

const agencySelectColumns =
  "id, name, slug, initials, brand_color, commission_rate, active, contact_email, contact_whatsapp, base_currency, legal_name, tax_id, default_language, timezone, contact_person, enabled_payment_methods, settlement_details, plan, internal_notes";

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

function validateAgencyInput(
  input: unknown,
): { ok: true; data: NormalizedAgencyInput } | { ok: false; error: string } {
  if (!input || typeof input !== "object") {
    return { ok: false, error: "Los datos de la agencia no son válidos." };
  }
  const fields = input as Record<string, unknown>;
  const stringFields = [
    "name",
    "slug",
    "color",
    "contactEmail",
    "contactWhatsapp",
    "baseCurrency",
    "legalName",
    "taxId",
    "defaultLanguage",
    "timeZone",
    "contactPerson",
    "settlementDetails",
    "plan",
    "internalNotes",
  ];
  if (
    stringFields.some(
      (field) =>
        fields[field] !== undefined &&
        fields[field] !== null &&
        typeof fields[field] !== "string",
    )
  ) {
    return { ok: false, error: "Uno o más campos de la agencia no son válidos." };
  }
  const getText = (key: string) =>
    typeof fields[key] === "string" ? (fields[key] as string).trim() : "";
  const name = getText("name");
  const color = getText("color");
  if (name.length < 2 || name.length > 100) {
    return {
      ok: false,
      error: "El nombre de la agencia debe tener entre 2 y 100 caracteres.",
    };
  }
  if (!/^#[0-9a-f]{6}$/i.test(color)) {
    return { ok: false, error: "El color de marca no es válido." };
  }
  const slug = slugifyAgencyValue(getText("slug") || name);
  const commissionRate =
    fields.commissionRate === undefined ? 1.5 : Number(fields.commissionRate);
  if (
    !Number.isFinite(commissionRate) ||
    commissionRate < 0 ||
    commissionRate > 100
  ) {
    return { ok: false, error: "La comisión debe estar entre 0 y 100%." };
  }
  const active = fields.active === undefined ? true : fields.active;
  if (typeof active !== "boolean") {
    return { ok: false, error: "El estado de la agencia no es válido." };
  }

  const contactEmail = getText("contactEmail");
  if (
    contactEmail.length > 254 ||
    (contactEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail))
  ) {
    return { ok: false, error: "El correo operativo no es válido." };
  }
  const contactWhatsappInput = getText("contactWhatsapp");
  const contactWhatsapp = contactWhatsappInput
    ? normalizeWhatsAppPhone(contactWhatsappInput)
    : null;
  if (contactWhatsappInput && !contactWhatsapp) {
    return {
      ok: false,
      error: "El WhatsApp operativo debe incluir un teléfono internacional válido.",
    };
  }

  const baseCurrency = getText("baseCurrency") || "USD";
  if (!["USD", "DOP", "EUR"].includes(baseCurrency)) {
    return { ok: false, error: "La moneda base no es válida." };
  }
  const defaultLanguage = getText("defaultLanguage") || "es";
  if (!["es", "en", "it"].includes(defaultLanguage)) {
    return { ok: false, error: "El idioma por defecto no es válido." };
  }
  const timeZone = getText("timeZone") || "America/Santo_Domingo";
  if (timeZone.length > 100 || !isValidTimeZone(timeZone)) {
    return { ok: false, error: "La zona horaria no es válida." };
  }
  const paymentMethodsInput =
    fields.enabledPaymentMethods === undefined
      ? ["tilopay"]
      : fields.enabledPaymentMethods;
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
  const legalName = getText("legalName");
  const taxId = getText("taxId");
  const contactPerson = getText("contactPerson");
  const settlementDetails = getText("settlementDetails");
  const plan = getText("plan") || "standard";
  const internalNotes = getText("internalNotes");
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
  const initials = name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();

  return {
    ok: true,
    data: {
      name,
      slug,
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
    },
  };
}

type AgencyAdminClientResult =
  | { ok: true; client: Awaited<ReturnType<typeof createClient>> }
  | { ok: false; error: string };

async function getAgencyAdminClient(): Promise<AgencyAdminClientResult> {
  let access;
  try {
    access = await getMatrixAdminAccess();
  } catch (error) {
    return {
      ok: false as const,
      error:
        error instanceof Error
          ? error.message
          : "No se pudo validar la sesión.",
    };
  }
  if (access.status !== "authorized") {
    return {
      ok: false as const,
      error:
        access.status === "forbidden"
          ? "No tienes permiso para gestionar agencias."
          : "La sesión expiró. Inicia sesión nuevamente.",
    };
  }

  try {
    return { ok: true, client: await createClient() };
  } catch (error) {
    return {
      ok: false as const,
      error:
        error instanceof Error
          ? error.message
          : "No se pudo preparar la sesión de Supabase.",
    };
  }
}

async function loadUsedAgencySlugs(
  supabase: Awaited<ReturnType<typeof createClient>>,
  slug: string,
  excludedAgencyId?: string,
): Promise<{ ok: true; slugs: Set<string> } | { ok: false; error: string }> {
  try {
    let query = supabase
      .from("agencies")
      .select("slug")
      .ilike("slug", `${slug}%`);
    if (excludedAgencyId) query = query.neq("id", excludedAgencyId);
    const result = await query;
    if (result.error) {
      return {
        ok: false,
        error: `No se pudieron comprobar los slugs de agencias: ${result.error.message}`,
      };
    }
    return {
      ok: true,
      slugs: new Set(
        (result.data ?? [])
          .map((row) => (typeof row.slug === "string" ? row.slug.toLowerCase() : ""))
          .filter(Boolean),
      ),
    };
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error
          ? error.message
          : "No se pudieron comprobar los slugs existentes.",
    };
  }
}

function agencyWriteError(
  error: { code?: string; message: string },
  verb: string,
): string {
  if (error.code === "42501") {
    return `RLS no permite ${verb} esta agencia.`;
  }
  if (error.code === "42703" || error.code === "PGRST204") {
    return `Faltan columnas del registro de agencias. Verifica la migración existente supabase/agency-registration-columns.sql. Detalle: ${error.message}`;
  }
  return `No se pudo ${verb} la agencia: ${error.message}`;
}

function agencyActionData(row: AgencyDatabaseRecord): AgencyActionData {
  return {
    ...row,
    commission_rate: Number(row.commission_rate),
    enabled_payment_methods: Array.isArray(row.enabled_payment_methods)
      ? row.enabled_payment_methods.filter(
          (method): method is string => typeof method === "string",
        )
      : [],
  };
}

export async function createAgencyAction(
  input: AgencyFormInput,
): Promise<CreateAgencyResult> {
  const validation = validateAgencyInput(input);
  if (!validation.ok) return validation;
  const agency = validation.data;
  const access = await getAgencyAdminClient();
  if (!access.ok) return access;

  const slugsResult = await loadUsedAgencySlugs(access.client, agency.slug);
  if (!slugsResult.ok) return slugsResult;
  const usedSlugs = slugsResult.slugs;
  let candidateSlug: string;
  try {
    candidateSlug = getUniqueAgencySlug(agency.slug, usedSlugs);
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
      result = await access.client
        .from("agencies")
        .insert({
          ...agency,
          slug: candidateSlug,
        })
        .select(agencySelectColumns)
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
      revalidatePath("/");
      return {
        ok: true,
        data: agencyActionData(result.data as AgencyDatabaseRecord),
      };
    }

    if (isSlugUniqueConflict(result.error)) {
      usedSlugs.add(candidateSlug.toLowerCase());
      try {
        candidateSlug = getUniqueAgencySlug(agency.slug, usedSlugs);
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

    return {
      ok: false,
      error: agencyWriteError(result.error, "crear"),
    };
  }

  return {
    ok: false,
    error:
      "No se pudo reservar un slug único tras varios intentos. Inténtalo nuevamente.",
  };
}

export async function updateAgencyAction(
  input: AgencyFormInput & { id: string },
): Promise<UpdateAgencyResult> {
  const id = typeof input?.id === "string" ? input.id.trim() : "";
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
    return { ok: false, error: "El identificador de la agencia no es válido." };
  }
  const validation = validateAgencyInput(input);
  if (!validation.ok) return validation;
  const agency = validation.data;
  const access = await getAgencyAdminClient();
  if (!access.ok) return access;

  const slugsResult = await loadUsedAgencySlugs(
    access.client,
    agency.slug,
    id,
  );
  if (!slugsResult.ok) return slugsResult;
  const usedSlugs = slugsResult.slugs;
  let candidateSlug: string;
  try {
    candidateSlug = getUniqueAgencySlug(agency.slug, usedSlugs);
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
      result = await access.client
        .from("agencies")
        .update({ ...agency, slug: candidateSlug })
        .eq("id", id)
        .select(agencySelectColumns)
        .maybeSingle();
    } catch (error) {
      return {
        ok: false,
        error:
          error instanceof Error
            ? error.message
            : "No se pudo actualizar la agencia.",
      };
    }

    if (result.error) {
      if (isSlugUniqueConflict(result.error)) {
        usedSlugs.add(candidateSlug.toLowerCase());
        try {
          candidateSlug = getUniqueAgencySlug(agency.slug, usedSlugs);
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
      return {
        ok: false,
        error: agencyWriteError(result.error, "actualizar"),
      };
    }
    if (!result.data) {
      return {
        ok: false,
        error:
          "No se encontró la agencia o RLS no permite actualizarla.",
      };
    }

    revalidatePath("/");
    return {
      ok: true,
      data: agencyActionData(result.data as AgencyDatabaseRecord),
    };
  }

  return {
    ok: false,
    error: "No se pudo reservar un slug único tras varios intentos.",
  };
}

export async function deleteOrArchiveAgencyAction(
  agencyId: string,
): Promise<DeleteOrArchiveAgencyResult> {
  const id = typeof agencyId === "string" ? agencyId.trim() : "";
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
    return { ok: false, error: "El identificador de la agencia no es válido." };
  }
  const access = await getAgencyAdminClient();
  if (!access.ok) return access;

  let result;
  try {
    result = await access.client
      .from("agencies")
      .update({ active: false })
      .eq("id", id)
      .select("id, active")
      .maybeSingle();
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error
          ? error.message
          : "No se pudo desactivar la agencia.",
    };
  }
  if (result.error) {
    return {
      ok: false,
      error: agencyWriteError(result.error, "desactivar"),
    };
  }
  if (!result.data) {
    return {
      ok: false,
      error:
        "No se encontró la agencia o RLS no permite desactivarla.",
    };
  }

  revalidatePath("/");
  return { ok: true, id: result.data.id, active: false };
}
