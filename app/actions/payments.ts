"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { calculateCommissionCents } from "@/lib/payments/money";
import { createClient } from "@/lib/supabase/server";

export type PaymentCurrency = "USD" | "DOP";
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
  currency: PaymentCurrency;
  amount: number;
  commission_rate_snapshot: number;
  commission_amount: number;
  net_agency_amount: number;
  provider: "tilopay";
  status: PaymentLinkStatus;
  whatsapp_message: string | null;
  expires_at: string | null;
  created_at: string;
};

export type CreatePaymentLinkResult =
  | { ok: true; data: PaymentLinkRecord }
  | { ok: false; error: string };

const sessionExpiredMessage = "Sesión expirada. Inicia sesión nuevamente.";
const insertedColumns =
  "id, short_code, agency_id, customer_name, customer_phone, customer_email, reservation_code, description, currency, amount, commission_rate_snapshot, commission_amount, net_agency_amount, provider, status, whatsapp_message, expires_at, created_at";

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

function formatAmount(amount: number): string {
  return amount.toFixed(2);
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
  ] as const;
  for (const [fieldName, value] of optionalFields) {
    if (value !== undefined && value !== null && typeof value !== "string") {
      return { ok: false, error: `El campo ${fieldName} no es válido.` };
    }
  }

  const customerPhone =
    typeof input.customer_phone === "string"
      ? input.customer_phone.trim() || null
      : null;
  const customerEmail =
    typeof input.customer_email === "string"
      ? input.customer_email.trim() || null
      : null;
  const description =
    typeof input.description === "string"
      ? input.description.trim() || null
      : null;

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
  if (currency !== "USD" && currency !== "DOP") {
    return { ok: false, error: "La moneda debe ser USD o DOP." };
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

  let supabase;
  try {
    supabase = await createClient();
  } catch (error) {
    return { ok: false, error: failureMessage(error) };
  }

  let authResult;
  try {
    authResult = await supabase.auth.getUser();
  } catch (error) {
    return { ok: false, error: failureMessage(error) };
  }
  if (authResult.error) {
    if (authResult.error.name === "AuthSessionMissingError") {
      return { ok: false, error: sessionExpiredMessage };
    }
    return { ok: false, error: authResult.error.message };
  }
  if (!authResult.data.user) {
    return { ok: false, error: sessionExpiredMessage };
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
    const paymentPath = `/pay/${shortCode}`;
    const paymentUrl = paymentPath;
    const whatsappMessage = [
      `Hola ${customerName},`,
      `Aquí tienes tu enlace de pago para ${agencyResult.data.name}.`,
      ...(description ? [`Servicio: ${description}.`] : []),
      `Monto: ${currency} ${formatAmount(amount)}.`,
      `Código de reserva: ${reservationCode}.`,
      `Enlace: ${paymentUrl}`,
    ].join(" ");

    let insertResult;
    try {
      insertResult = await supabase
        .from("payment_links")
        .insert({
          short_code: shortCode,
          agency_id: agencyId,
          created_by: authResult.data.user.id,
          customer_name: customerName,
          customer_phone: customerPhone,
          customer_email: customerEmail,
          reservation_code: reservationCode,
          description,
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
      currency: row.currency,
      amount: Number(row.amount),
      commission_rate_snapshot: Number(row.commission_rate_snapshot),
      commission_amount: Number(row.commission_amount),
      net_agency_amount: Number(row.net_agency_amount),
      provider: row.provider,
      status: row.status,
      whatsapp_message: row.whatsapp_message,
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
