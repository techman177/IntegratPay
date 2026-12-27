"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import {
  calculateCommissionCents,
  formatCurrencyAmount,
} from "@/lib/payments/money";
import { isValidPaymentHttpsLink } from "@/lib/payments/methods";
import {
  getMatrixAdminAccess,
  getProfileAccess,
} from "@/lib/auth/matrix-admin";
import { createClient } from "@/lib/supabase/server";
import type { PaymentMarket } from "@/lib/demo-data";
import {
  buildPaymentWhatsAppMessage,
  buildWhatsAppUrl,
  normalizeWhatsAppPhone,
  type PaymentMessageLanguage,
} from "@/lib/payments/whatsapp";

export type PaymentCurrency = "USD" | "DOP" | "EUR";
export type NewPaymentStatus = "pending" | "draft";
export type PaymentLinkStatus =
  | NewPaymentStatus
  | "paid"
  | "expired"
  | "cancelled"
  | "refunded";

export type CreatePaymentLinkInput = {
  agency_id: string;
  customer_name: string;
  customer_phone?: string;
  customer_email?: string;
  description?: string;
  currency?: PaymentCurrency;
  amount: string | number;
  expires_at?: string;
  status?: NewPaymentStatus;
  market?: PaymentMarket;
  wetravel_link?: string;
  handypay_link?: string;
  pagadito_link?: string;
  binance_pay_link?: string;
  reservation_note?: string;
  message_language?: PaymentMessageLanguage;
  public_base_url?: string;
};

export type PaymentLinkRecord = {
  id: string;
  short_code: string;
  agency_id: string;
  customer_name: string;
  customer_phone: string | null;
  customer_email: string | null;
  reservation_code: string;
  description: string | null;
  market: PaymentMarket;
  wetravel_link: string | null;
  handypay_link: string | null;
  pagadito_link: string | null;
  binance_pay_link: string | null;
  currency: PaymentCurrency;
  amount: number;
  provider: "tilopay";
  status: PaymentLinkStatus;
  whatsapp_message: string | null;
  whatsapp_url: string | null;
  expires_at: string | null;
  created_at: string;
};

export type CreatePaymentLinkResult =
  | { ok: true; data: PaymentLinkRecord }
  | { ok: false; error: string };

export type UpdatePaymentLinksInput = {
  id: string;
  market: PaymentMarket;
  wetravel_link: string;
  handypay_link: string;
  pagadito_link: string;
  binance_pay_link: string;
};

export type UpdatePaymentLinksResult =
  | { ok: true; data: UpdatePaymentLinksInput }
  | { ok: false; error: string };

export type PaymentLinkManagementRecord = {
  id: string;
  short_code: string;
  customer_name: string;
  reservation_code: string;
  market: PaymentMarket;
  wetravel_link: string | null;
  handypay_link: string | null;
  pagadito_link: string | null;
  binance_pay_link: string | null;
  currency: PaymentCurrency;
  amount: number;
  status: PaymentLinkStatus;
  created_at: string;
};

export type PaymentLinksPageResult =
  | {
      ok: true;
      data: PaymentLinkManagementRecord[];
      count: number;
    }
  | { ok: false; error: string };

export type CancelPaymentLinkResult =
  | { ok: true; id: string }
  | { ok: false; error: string };

export type PaymentLinkFilters = {
    status?: PaymentLinkStatus | "all";
    currency?: PaymentCurrency | "all";
    market?: PaymentMarket | "all";
    agency_id?: string | "all";
};

export type PaymentLinksCsvResult =
    | { ok: true; csv: string }
    | { ok: false; error: string };

const sessionExpiredMessage = "Sesión expirada. Inicia sesión nuevamente.";
const paymentLinksPageSize = 50;
const insertedColumns =
  "id, short_code, agency_id, customer_name, customer_phone, customer_email, reservation_code, description, market, wetravel_link, handypay_link, pagadito_link, binance_pay_link, currency, amount, provider, status, whatsapp_message, expires_at, created_at";

function failureMessage(error: unknown): string {
  return error instanceof Error
    ? error.message
    : "No se pudo completar la solicitud.";
}

function makeReservationCode(): string {
  const date = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const suffix = randomBytes(2).toString("hex").toUpperCase();
  return `IP-${date}-${suffix}`;
}

function makeShortCode(): string {
  return randomBytes(6).toString("base64url");
}

function parsePaymentMarket(value: unknown): PaymentMarket | null {
  return value === "colombia" || value === "usa" || value === "europa"
    ? value
    : null;
}

function parseProviderLink(
  value: unknown,
  fieldName: string,
): { ok: true; link: string | null } | { ok: false; error: string } {
  if (value !== undefined && value !== null && typeof value !== "string") {
    return { ok: false, error: `El enlace de ${fieldName} no es válido.` };
  }

  const link = typeof value === "string" ? value.trim() : "";
  if (link && !isValidPaymentHttpsLink(link)) {
    return {
      ok: false,
      error: `El enlace de ${fieldName} debe comenzar con https:// y ser válido.`,
    };
  }

  return { ok: true, link: link || null };
}

function normalizePublicBaseUrl(value: string): string | null {
  try {
    const url = new URL(value);
    if (
      (url.protocol !== "https:" && url.protocol !== "http:") ||
      !url.hostname ||
      url.username ||
      url.password ||
      (process.env.NODE_ENV === "production" && url.protocol !== "https:")
    ) {
      return null;
    }
    return url.origin;
  } catch {
    return null;
  }
}

export async function createPaymentLinkAction(
  input: CreatePaymentLinkInput,
): Promise<CreatePaymentLinkResult> {
  if (!input || typeof input !== "object") {
    return { ok: false, error: "Los datos del cobro no son válidos." };
  }

  const agencyId =
    typeof input.agency_id === "string" ? input.agency_id.trim() : "";
  if (!agencyId) {
    return { ok: false, error: "Selecciona una agencia activa." };
  }
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(agencyId)) {
    return { ok: false, error: "El identificador de la agencia no es válido." };
  }

  const customerName =
    typeof input.customer_name === "string" ? input.customer_name.trim() : "";
  if (!customerName) {
    return { ok: false, error: "Escribe el nombre del cliente." };
  }

  const optionalFields = [
    ["customer_phone", input.customer_phone],
    ["customer_email", input.customer_email],
    ["description", input.description],
    ["reservation_note", input.reservation_note],
    ["public_base_url", input.public_base_url],
  ] as const;
  for (const [fieldName, value] of optionalFields) {
    if (value !== undefined && value !== null && typeof value !== "string") {
      return { ok: false, error: `El campo ${fieldName} no es válido.` };
    }
  }

  const customerPhone = normalizeWhatsAppPhone(input.customer_phone);
  const customerEmail =
    typeof input.customer_email === "string"
      ? input.customer_email.trim() || null
      : null;
  const description =
    typeof input.description === "string"
      ? input.description.trim() || null
      : null;
  const reservationNote =
    typeof input.reservation_note === "string"
      ? input.reservation_note.trim()
      : "";
  if (reservationNote.length > 120) {
    return { ok: false, error: "La nota de reserva no puede superar 120 caracteres." };
  }
  const messageLanguage =
    input.message_language === undefined ? "es" : input.message_language;
  if (
    messageLanguage !== "es" &&
    messageLanguage !== "en" &&
    messageLanguage !== "it"
  ) {
    return { ok: false, error: "Selecciona un idioma válido para el mensaje." };
  }
  const publicBaseUrlInput =
    process.env.NEXT_PUBLIC_APP_URL?.trim() ||
    (typeof input.public_base_url === "string"
      ? input.public_base_url.trim()
      : "");
  const publicBaseUrl = publicBaseUrlInput
    ? normalizePublicBaseUrl(publicBaseUrlInput)
    : null;
  if (publicBaseUrlInput && !publicBaseUrl) {
    return {
      ok: false,
      error: "La URL pública de la aplicación no es válida para WhatsApp.",
    };
  }

  if (
    customerEmail &&
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail)
  ) {
    return {
      ok: false,
      error: "Escribe un correo electrónico válido o deja el campo vacío.",
    };
  }

  const currency =
    input.currency === undefined ? "USD" : input.currency;
  if (currency !== "USD" && currency !== "DOP" && currency !== "EUR") {
    return { ok: false, error: "La moneda debe ser USD, DOP o EUR." };
  }

  const amountText =
    typeof input.amount === "number"
      ? String(input.amount)
      : typeof input.amount === "string"
        ? input.amount.trim()
        : "";
  if (!/^\d+(?:\.\d{1,2})?$/.test(amountText)) {
    return {
      ok: false,
      error: "El importe debe ser numérico y tener como máximo 2 decimales.",
    };
  }
  const amountValue = Number(amountText);
  if (!Number.isFinite(amountValue) || amountValue <= 0) {
    return { ok: false, error: "El importe debe ser mayor que cero." };
  }
  const amountCents = Math.round(amountValue * 100);
  if (!Number.isSafeInteger(amountCents) || amountCents <= 0) {
    return { ok: false, error: "El importe está fuera del rango permitido." };
  }

  const expiresAtValue =
    typeof input.expires_at === "string" ? input.expires_at.trim() : "";
  let expiresAt: string | null = null;
  if (expiresAtValue) {
    const expiresDate = new Date(expiresAtValue);
    if (
      Number.isNaN(expiresDate.getTime()) ||
      expiresDate.getTime() <= Date.now()
    ) {
      return {
        ok: false,
        error: "La fecha de vencimiento debe ser válida y estar en el futuro.",
      };
    }
    expiresAt = expiresDate.toISOString();
  } else if (input.expires_at !== undefined && input.expires_at !== null && typeof input.expires_at !== "string") {
    return { ok: false, error: "La fecha de vencimiento no es válida." };
  }

  const status = input.status === undefined ? "pending" : input.status;
  if (status !== "pending" && status !== "draft") {
    return {
      ok: false,
      error: "El estado inicial debe ser pending o draft.",
    };
  }

  const market = input.market === undefined ? "usa" : parsePaymentMarket(input.market);
  if (!market) {
    return { ok: false, error: "Selecciona un mercado válido." };
  }

  const providerLinks = {
    wetravel_link: parseProviderLink(input.wetravel_link, "WeTravel"),
    handypay_link: parseProviderLink(input.handypay_link, "HandyPay"),
    pagadito_link: parseProviderLink(input.pagadito_link, "Pagadito"),
    binance_pay_link: parseProviderLink(input.binance_pay_link, "Binance Pay"),
  };
  const invalidProviderLink = Object.values(providerLinks).find(
    (result) => !result.ok,
  );
  if (invalidProviderLink && !invalidProviderLink.ok) {
    return { ok: false, error: invalidProviderLink.error };
  }

  let supabase;
  try {
    supabase = await createClient();
  } catch (error) {
    return { ok: false, error: failureMessage(error) };
  }

  let access;
  try {
    access = await getProfileAccess();
  } catch (error) {
    return { ok: false, error: failureMessage(error) };
  }
  if (access.status !== "authorized") {
    return {
      ok: false,
      error:
        access.status === "forbidden"
          ? "Tu perfil no tiene permiso para crear cobros."
          : sessionExpiredMessage,
    };
  }
  if (
    access.profile.role !== "matrix_admin" &&
    access.profile.agency_id !== agencyId
  ) {
    return {
      ok: false,
      error: "No tienes permiso para crear cobros para esta agencia.",
    };
  }

  let agencyResult;
  try {
    agencyResult = await supabase
      .from("agencies")
      .select("id, name, commission_rate")
      .eq("id", agencyId)
      .eq("active", true)
      .maybeSingle();
  } catch (error) {
    return { ok: false, error: failureMessage(error) };
  }
  if (agencyResult.error) {
    return { ok: false, error: agencyResult.error.message };
  }
  if (!agencyResult.data) {
    return {
      ok: false,
      error: "La agencia seleccionada no existe, está inactiva o no tienes acceso.",
    };
  }

  const commissionRate = Number(agencyResult.data.commission_rate);
  if (!Number.isFinite(commissionRate) || commissionRate < 0 || commissionRate > 100) {
    return {
      ok: false,
      error: "La tasa de comisión de la agencia no es válida.",
    };
  }

  const commissionRateSnapshot = Number(commissionRate.toFixed(4));
  const commissionCents = calculateCommissionCents(
    amountCents,
    commissionRateSnapshot,
  );
  if (commissionCents === null) {
    return { ok: false, error: "El importe está fuera del rango permitido." };
  }
  const netAgencyCents = amountCents - commissionCents;
  if (
    !Number.isSafeInteger(commissionCents) ||
    !Number.isSafeInteger(netAgencyCents)
  ) {
    return { ok: false, error: "El importe está fuera del rango permitido." };
  }

  const amount = Number((amountCents / 100).toFixed(2));
  const reservationCode = makeReservationCode();

  for (let attempt = 0; attempt <= 3; attempt += 1) {
    const shortCode = makeShortCode();
    const paymentUrl = `${publicBaseUrl ?? ""}/pay/${shortCode}`;
    const whatsappMessage = buildPaymentWhatsAppMessage({
      language: messageLanguage,
      agencyName: agencyResult.data.name,
      customerName,
      amount: formatCurrencyAmount(amount, currency),
      serviceDescription: description,
      reservationNote: reservationNote || null,
      reference: reservationCode,
      paymentUrl,
    });
    const whatsappUrl = buildWhatsAppUrl(customerPhone, whatsappMessage);

    let insertResult;
    try {
      insertResult = await supabase
        .from("payment_links")
        .insert({
          short_code: shortCode,
          agency_id: agencyId,
          created_by: access.user.id,
          customer_name: customerName,
          customer_phone: customerPhone,
          customer_email: customerEmail,
          reservation_code: reservationCode,
          description,
          market,
          wetravel_link: providerLinks.wetravel_link.ok
            ? providerLinks.wetravel_link.link
            : null,
          handypay_link: providerLinks.handypay_link.ok
            ? providerLinks.handypay_link.link
            : null,
          pagadito_link: providerLinks.pagadito_link.ok
            ? providerLinks.pagadito_link.link
            : null,
          binance_pay_link: providerLinks.binance_pay_link.ok
            ? providerLinks.binance_pay_link.link
            : null,
          currency,
          amount,
          commission_rate_snapshot: commissionRateSnapshot,
          provider: "tilopay",
          status,
          whatsapp_message: whatsappMessage,
          expires_at: expiresAt,
        })
        .select(insertedColumns)
        .single();
    } catch (error) {
      return { ok: false, error: failureMessage(error) };
    }

    if (insertResult.error) {
      if (insertResult.error.code === "23505" && attempt < 3) {
        continue;
      }
      return { ok: false, error: insertResult.error.message };
    }
    if (!insertResult.data) {
      return {
        ok: false,
        error: "Supabase no devolvió el enlace de pago creado.",
      };
    }

    const row = insertResult.data;
    const insertedRow: PaymentLinkRecord = {
      id: row.id,
      short_code: row.short_code,
      agency_id: row.agency_id,
      customer_name: row.customer_name,
      customer_phone: row.customer_phone,
      customer_email: row.customer_email,
      reservation_code: row.reservation_code,
      description: row.description,
      market: row.market,
      wetravel_link: row.wetravel_link,
      handypay_link: row.handypay_link,
      pagadito_link: row.pagadito_link,
      binance_pay_link: row.binance_pay_link,
      currency: row.currency,
      amount: Number(row.amount),
      provider: row.provider,
      status: row.status,
      whatsapp_message: row.whatsapp_message,
      whatsapp_url: whatsappUrl,
      expires_at: row.expires_at,
      created_at: row.created_at,
    };
    revalidatePath("/");
    return { ok: true, data: insertedRow };
  }

  return {
    ok: false,
    error: "No se pudo generar un código único después de varios intentos.",
  };
}

export async function updatePaymentLinksAction(
  input: UpdatePaymentLinksInput,
): Promise<UpdatePaymentLinksResult> {
  if (!input || typeof input !== "object") {
    return { ok: false, error: "Los datos de los enlaces no son válidos." };
  }

  const id = typeof input.id === "string" ? input.id.trim() : "";
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
    return { ok: false, error: "El identificador del cobro no es válido." };
  }

  const market = parsePaymentMarket(input.market);
  if (!market) {
    return { ok: false, error: "Selecciona un mercado válido." };
  }

  const providerLinks = {
    wetravel_link: parseProviderLink(input.wetravel_link, "WeTravel"),
    handypay_link: parseProviderLink(input.handypay_link, "HandyPay"),
    pagadito_link: parseProviderLink(input.pagadito_link, "Pagadito"),
    binance_pay_link: parseProviderLink(input.binance_pay_link, "Binance Pay"),
  };
  const invalidProviderLink = Object.values(providerLinks).find(
    (result) => !result.ok,
  );
  if (invalidProviderLink && !invalidProviderLink.ok) {
    return { ok: false, error: invalidProviderLink.error };
  }

  let access;
  try {
    access = await getMatrixAdminAccess();
  } catch (error) {
    return { ok: false, error: failureMessage(error) };
  }
  if (access.status !== "authorized") {
    return {
      ok: false,
      error:
        access.status === "forbidden"
          ? "No tienes permiso para editar enlaces de pago."
          : sessionExpiredMessage,
    };
  }

  let supabase;
  try {
    supabase = await createClient();
  } catch (error) {
    return { ok: false, error: failureMessage(error) };
  }

  let result;
  try {
    result = await supabase
      .from("payment_links")
      .update({
        market,
        wetravel_link: providerLinks.wetravel_link.ok
          ? providerLinks.wetravel_link.link
          : null,
        handypay_link: providerLinks.handypay_link.ok
          ? providerLinks.handypay_link.link
          : null,
        pagadito_link: providerLinks.pagadito_link.ok
          ? providerLinks.pagadito_link.link
          : null,
        binance_pay_link: providerLinks.binance_pay_link.ok
          ? providerLinks.binance_pay_link.link
          : null,
      })
      .eq("id", id)
      .select(
        "id, market, wetravel_link, handypay_link, pagadito_link, binance_pay_link",
      )
      .maybeSingle();
  } catch (error) {
    return { ok: false, error: failureMessage(error) };
  }
  if (result.error) {
    return { ok: false, error: result.error.message };
  }
  if (!result.data) {
    return {
      ok: false,
      error: "No se encontró el cobro o no tienes permiso para editarlo.",
    };
  }

  revalidatePath("/");
  return {
    ok: true,
    data: {
      id: result.data.id,
      market: result.data.market,
      wetravel_link: result.data.wetravel_link ?? "",
      handypay_link: result.data.handypay_link ?? "",
      pagadito_link: result.data.pagadito_link ?? "",
      binance_pay_link: result.data.binance_pay_link ?? "",
    },
  };
}

export async function loadPaymentLinksPageAction(
  offset: number,
  filters: PaymentLinkFilters = {},
): Promise<PaymentLinksPageResult> {
  if (!Number.isSafeInteger(offset) || offset < 0) {
    return { ok: false, error: "La página solicitada no es válida." };
  }
  const validationError = validatePaymentLinkFilters(filters);
  if (validationError) return { ok: false, error: validationError };

  let access;
  try {
    access = await getProfileAccess();
  } catch (error) {
    return { ok: false, error: failureMessage(error) };
  }
  if (access.status !== "authorized") {
    return {
      ok: false,
      error:
        access.status === "forbidden"
          ? "No tienes permiso para consultar los enlaces de pago."
          : sessionExpiredMessage,
    };
  }

  let supabase;
  try {
    supabase = await createClient();
  } catch (error) {
    return { ok: false, error: failureMessage(error) };
  }

  let result;
  try {
    let query = supabase
      .from("payment_links")
      .select(
        "id, short_code, customer_name, reservation_code, market, wetravel_link, handypay_link, pagadito_link, binance_pay_link, currency, amount, status, created_at",
        { count: "exact" },
      )
      .order("created_at", { ascending: false })
      .order("id", { ascending: false });
    if (access.profile.role === "matrix_admin") {
      if (filters.agency_id && filters.agency_id !== "all") {
        query = query.eq("agency_id", filters.agency_id);
      }
    } else {
      if (!access.profile.agency_id) {
        return {
          ok: false,
          error: "Tu perfil no tiene una agencia asignada.",
        };
      }
      query = query.eq("agency_id", access.profile.agency_id);
    }
    if (filters.status && filters.status !== "all") {
      query = query.eq("status", filters.status);
    }
    if (filters.currency && filters.currency !== "all") {
      query = query.eq("currency", filters.currency);
    }
    if (filters.market && filters.market !== "all") {
      query = query.eq("market", filters.market);
    }
    result = await query.range(offset, offset + paymentLinksPageSize - 1);
  } catch (error) {
    return { ok: false, error: failureMessage(error) };
  }
  if (result.error) {
    return { ok: false, error: result.error.message };
  }
  if (result.count === null) {
    return {
      ok: false,
      error: "Supabase no devolvió el total de enlaces de pago.",
    };
  }
  return {
    ok: true,
    data: (result.data ?? []) as PaymentLinkManagementRecord[],
    count: result.count,
  };
}

export async function cancelPaymentLinkAction(
  paymentId: string,
): Promise<CancelPaymentLinkResult> {
  const id = typeof paymentId === "string" ? paymentId.trim() : "";
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
    return { ok: false, error: "El identificador del cobro no es válido." };
  }

  let supabase;
  try {
    supabase = await createClient();
  } catch (error) {
    return { ok: false, error: failureMessage(error) };
  }

  let access;
  try {
    access = await getProfileAccess();
  } catch (error) {
    return { ok: false, error: failureMessage(error) };
  }
  if (access.status !== "authorized") {
    return {
      ok: false,
      error:
        access.status === "forbidden"
          ? "Tu perfil no tiene permiso para cancelar cobros."
          : sessionExpiredMessage,
    };
  }

  let result;
  try {
    let query = supabase
      .from("payment_links")
      .update({ status: "cancelled" })
      .eq("id", id)
      .in("status", ["pending", "draft", "expired"]);
    if (access.profile.role !== "matrix_admin") {
      query = query.eq("agency_id", access.profile.agency_id);
    }
    result = await query.select("id, status").maybeSingle();
  } catch (error) {
    return { ok: false, error: failureMessage(error) };
  }
  if (result.error) {
    const permissionDenied = result.error.code === "42501";
    const statusNotAllowed =
      result.error.code === "23514" || result.error.code === "22P02";
    return {
      ok: false,
      error: permissionDenied
        ? "Tu rol no tiene permiso para cancelar este link según las políticas RLS."
        : statusNotAllowed
          ? `El esquema de Supabase no admite el estado "cancelled". Se requiere una migración aditiva del estado de payment_links. Detalle: ${result.error.message}`
          : `No se pudo cancelar el link: ${result.error.message}`,
    };
  }
  if (!result.data) {
    let currentStatus;
    try {
      let query = supabase
        .from("payment_links")
        .select("status")
        .eq("id", id);
      if (access.profile.role !== "matrix_admin") {
        query = query.eq("agency_id", access.profile.agency_id);
      }
      currentStatus = await query.maybeSingle();
    } catch (error) {
      return { ok: false, error: failureMessage(error) };
    }
    if (currentStatus.error) {
      return { ok: false, error: currentStatus.error.message };
    }
    if (currentStatus.data?.status === "paid") {
      return {
        ok: false,
        error: "Los cobros pagados no se pueden cancelar desde el panel de agencia.",
      };
    }
    if (
      currentStatus.data &&
      !["pending", "draft", "expired"].includes(currentStatus.data.status)
    ) {
      return {
        ok: false,
        error: "Este cobro no se puede cancelar en su estado actual.",
      };
    }
    if (!currentStatus.data) {
      return {
        ok: false,
        error: "El link no existe o no está visible según las políticas RLS.",
      };
    }
    return {
      ok: false,
      error: "RLS no permitió actualizar el estado de este link.",
    };
  }
  if (result.data.status !== "cancelled") {
    return {
      ok: false,
      error: "Supabase no confirmó la cancelación del link.",
    };
  }

  revalidatePath("/");
  return { ok: true, id };
}

export async function duplicatePaymentLinkAction(
  paymentId: string,
): Promise<CreatePaymentLinkResult> {
    const id = typeof paymentId === "string" ? paymentId.trim() : "";
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
      return { ok: false, error: "El identificador del cobro no es válido." };
    }

    let access;
    try {
      access = await getMatrixAdminAccess();
    } catch (error) {
      return { ok: false, error: failureMessage(error) };
    }
    if (access.status !== "authorized") {
      return {
        ok: false,
        error:
          access.status === "forbidden"
            ? "No tienes permiso para duplicar enlaces de pago."
            : sessionExpiredMessage,
      };
    }

    let supabase;
    try {
      supabase = await createClient();
    } catch (error) {
      return { ok: false, error: failureMessage(error) };
    }

    let result;
    try {
      result = await supabase
        .from("payment_links")
        .select(
          "agency_id, customer_name, customer_phone, customer_email, description, currency, amount, market, wetravel_link, handypay_link, pagadito_link, binance_pay_link",
        )
        .eq("id", id)
        .maybeSingle();
    } catch (error) {
      return { ok: false, error: failureMessage(error) };
    }
    if (result.error) return { ok: false, error: result.error.message };
    if (!result.data) {
      return { ok: false, error: "No se encontró el cobro o RLS no permite leerlo." };
    }

    return createPaymentLinkAction({
      agency_id: result.data.agency_id,
      customer_name: result.data.customer_name,
      customer_phone: result.data.customer_phone ?? undefined,
      customer_email: result.data.customer_email ?? undefined,
      description: result.data.description ?? undefined,
      currency: result.data.currency,
      amount: Number(result.data.amount).toFixed(2),
      market: result.data.market,
      wetravel_link: result.data.wetravel_link ?? "",
      handypay_link: result.data.handypay_link ?? "",
      pagadito_link: result.data.pagadito_link ?? "",
      binance_pay_link: result.data.binance_pay_link ?? "",
      status: "pending",
    });
}

export async function exportPaymentLinksCsvAction(
  filters: PaymentLinkFilters = {},
): Promise<PaymentLinksCsvResult> {
    const validationError = validatePaymentLinkFilters(filters);
    if (validationError) return { ok: false, error: validationError };

    let access;
    try {
      access = await getMatrixAdminAccess();
    } catch (error) {
      return { ok: false, error: failureMessage(error) };
    }
    if (access.status !== "authorized") {
      return {
        ok: false,
        error:
          access.status === "forbidden"
            ? "No tienes permiso para exportar cobros."
            : sessionExpiredMessage,
      };
    }

    let supabase;
    try {
      supabase = await createClient();
    } catch (error) {
      return { ok: false, error: failureMessage(error) };
    }

    const csvRows = [
      ["Reserva", "Estado", "Moneda", "Importe", "Mercado", "Fecha UTC"],
    ];
    for (let offset = 0; ; offset += 1000) {
      let result;
      try {
        let query = supabase
          .from("payment_links")
          .select("reservation_code, status, currency, amount, market, created_at")
          .order("created_at", { ascending: false })
          .order("id", { ascending: false });
        if (filters.status && filters.status !== "all") {
          query = query.eq("status", filters.status);
        }
        if (filters.currency && filters.currency !== "all") {
          query = query.eq("currency", filters.currency);
        }
        if (filters.market && filters.market !== "all") {
          query = query.eq("market", filters.market);
        }
        if (filters.agency_id && filters.agency_id !== "all") {
          query = query.eq("agency_id", filters.agency_id);
        }
        result = await query.range(offset, offset + 999);
      } catch (error) {
        return { ok: false, error: failureMessage(error) };
      }
      if (result.error) return { ok: false, error: result.error.message };

      const rows = result.data ?? [];
      for (const row of rows) {
        csvRows.push([
          row.reservation_code,
          row.status,
          row.currency,
          Number(row.amount).toFixed(2),
          row.market,
          row.created_at,
        ]);
      }
      if (rows.length < 1000) break;
    }

    return {
      ok: true,
      csv: csvRows
        .map((row) => row.map(csvCell).join(","))
        .join("\r\n"),
    };
}

function validatePaymentLinkFilters(
  filters: PaymentLinkFilters,
): string | null {
    if (!filters || typeof filters !== "object") {
      return "Los filtros de cobros no son válidos.";
    }
    const validStatuses: PaymentLinkStatus[] = [
      "pending",
      "draft",
      "paid",
      "expired",
      "cancelled",
      "refunded",
    ];
    if (
      filters.status !== undefined &&
      filters.status !== "all" &&
      !validStatuses.includes(filters.status)
    ) {
      return "El filtro de estado no es válido.";
    }
    const validCurrencies: PaymentCurrency[] = ["USD", "DOP", "EUR"];
    if (
      filters.currency !== undefined &&
      filters.currency !== "all" &&
      !validCurrencies.includes(filters.currency)
    ) {
      return "El filtro de moneda no es válido.";
    }
    const validMarkets: PaymentMarket[] = ["colombia", "usa", "europa"];
    if (
      filters.market !== undefined &&
      filters.market !== "all" &&
      !validMarkets.includes(filters.market)
    ) {
      return "El filtro de mercado no es válido.";
    }
    if (
      filters.agency_id !== undefined &&
      filters.agency_id !== "all" &&
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        filters.agency_id,
      )
    ) {
      return "El filtro de agencia no es válido.";
    }
    return null;
}

function csvCell(value: string): string {
  const safeValue = /^[\s]*[=+\-@]/.test(value) ? `'${value}` : value;
  return `"${safeValue.replace(/"/g, '""')}"`;
}
