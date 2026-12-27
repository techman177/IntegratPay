import { io } from "next/cache";
import Dashboard from "@/app/components/dashboard";
import {
  getProfileAccess,
  redirectForProfileAccess,
} from "@/lib/auth/matrix-admin";
import { createClient } from "@/lib/supabase/server";
import type {
  Agency,
  MatrixAgencySetting,
  MatrixSummary,
  MatrixTeamMember,
  Payment,
  PaymentMarket,
} from "@/lib/demo-data";
import type {
  PaymentCurrency,
  PaymentLinkStatus,
} from "@/app/actions/payments";

type AgencyRow = {
  id: string;
  name: string;
  slug: string;
  initials: string;
  brand_color: string;
  agency_logo_url: string | null;
  commission_rate: number | string;
  active: boolean;
  contact_email: string | null;
  contact_whatsapp: string | null;
  base_currency: PaymentCurrency;
  legal_name: string | null;
  tax_id: string | null;
  default_language: string;
  timezone: string;
  contact_person: string | null;
  enabled_payment_methods: string[] | null;
  settlement_details: string | null;
  plan: string;
  internal_notes: string | null;
};

type PaymentLinkRow = {
  id: string;
  short_code: string;
  agency_id: string;
  customer_name: string;
  customer_phone: string | null;
  reservation_code: string;
  market: PaymentMarket;
  wetravel_link: string | null;
  handypay_link: string | null;
  pagadito_link: string | null;
  binance_pay_link: string | null;
  currency: PaymentCurrency;
  amount: number | string;
  status: PaymentLinkStatus;
  whatsapp_message: string | null;
  created_at: string;
};

type MatrixPaymentRow = {
  agency_id: string;
  currency: PaymentCurrency;
  amount: number | string;
  commission_amount: number | string;
  net_agency_amount: number | string;
  status: PaymentLinkStatus;
};

type ProfileRow = {
  id: string;
  agency_id: string | null;
  role: string;
  active: boolean;
  full_name: string | null;
  email: string | null;
};

const currencies: PaymentCurrency[] = ["USD", "DOP", "EUR"];

function createEmptyMatrixSummary(agencyCount: number): MatrixSummary {
  return {
    agencyCount,
    linkCount: 0,
    pendingCount: 0,
    paidCount: 0,
    paidByAgency: {},
    currencies: {
      USD: emptyCurrencyTotals(),
      DOP: emptyCurrencyTotals(),
      EUR: emptyCurrencyTotals(),
    },
  };
}

function emptyCurrencyTotals() {
  return {
    pendingAmount: 0,
    paidAmount: 0,
    commissionAmount: 0,
    netAgencyAmount: 0,
    pendingCount: 0,
    paidCount: 0,
  };
}

function toCents(value: number | string): number {
  const amount = Number(value);
  const cents = Math.round(amount * 100);
  if (!Number.isFinite(amount) || !Number.isSafeInteger(cents)) {
    throw new Error("Supabase devolvió un importe no válido para el resumen.");
  }
  return cents;
}

function addCents(current: number, value: number | string): number {
  const total = current + toCents(value);
  if (!Number.isSafeInteger(total)) {
    throw new Error("El total por moneda excede el rango seguro.");
  }
  return total;
}

function summarizePayments(
  rows: MatrixPaymentRow[],
  agencyCount: number,
): MatrixSummary {
  const summary = createEmptyMatrixSummary(agencyCount);
  const centsByCurrency: Record<
    PaymentCurrency,
    {
      pendingAmount: number;
      paidAmount: number;
      commissionAmount: number;
      netAgencyAmount: number;
    }
  > = {
    USD: { pendingAmount: 0, paidAmount: 0, commissionAmount: 0, netAgencyAmount: 0 },
    DOP: { pendingAmount: 0, paidAmount: 0, commissionAmount: 0, netAgencyAmount: 0 },
    EUR: { pendingAmount: 0, paidAmount: 0, commissionAmount: 0, netAgencyAmount: 0 },
  };

  for (const row of rows) {
    if (!currencies.includes(row.currency)) {
      throw new Error("Supabase devolvió una moneda no compatible.");
    }
    summary.linkCount += 1;
    const totals = summary.currencies[row.currency];
    const cents = centsByCurrency[row.currency];

    if (row.status === "pending") {
      summary.pendingCount += 1;
      totals.pendingCount += 1;
      cents.pendingAmount = addCents(cents.pendingAmount, row.amount);
    } else if (row.status === "paid") {
      summary.paidCount += 1;
      totals.paidCount += 1;
      cents.paidAmount = addCents(cents.paidAmount, row.amount);
      cents.commissionAmount = addCents(cents.commissionAmount, row.commission_amount);
      cents.netAgencyAmount = addCents(cents.netAgencyAmount, row.net_agency_amount);
      const agencyCents = summary.paidByAgency[row.agency_id] ??= {};
      const agencyCurrency = agencyCents[row.currency] ??= {
        amount: 0,
        commission: 0,
      };
      agencyCurrency.amount =
        addCents(Math.round(agencyCurrency.amount * 100), row.amount) / 100;
      agencyCurrency.commission =
        addCents(Math.round(agencyCurrency.commission * 100), row.commission_amount) / 100;
    }
  }

  for (const currency of currencies) {
    const cents = centsByCurrency[currency];
    const totals = summary.currencies[currency];
    totals.pendingAmount = cents.pendingAmount / 100;
    totals.paidAmount = cents.paidAmount / 100;
    totals.commissionAmount = cents.commissionAmount / 100;
    totals.netAgencyAmount = cents.netAgencyAmount / 100;
  }

  return summary;
}

async function loadMatrixPaymentRows(
  supabase: Awaited<ReturnType<typeof createClient>>,
  agencyId: string | null,
): Promise<MatrixPaymentRow[]> {
  const pageSize = 1000;
  const rows: MatrixPaymentRow[] = [];

  for (let offset = 0; ; offset += pageSize) {
    let query = supabase
      .from("payment_links")
      .select("agency_id, currency, amount, commission_amount, net_agency_amount, status")
      .order("created_at", { ascending: false })
      .order("id", { ascending: false });
    if (agencyId !== null) query = query.eq("agency_id", agencyId);
    const { data, error } = await query.range(offset, offset + pageSize - 1);

    if (error) {
      throw new Error(error.message);
    }

    const page = (data ?? []) as MatrixPaymentRow[];
    rows.push(...page);
    if (page.length < pageSize) return rows;
  }
}

function paymentStatusLabel(status: PaymentLinkStatus): Payment["status"] {
  switch (status) {
    case "draft":
      return "Borrador";
    case "pending":
      return "Pendiente";
    case "paid":
      return "Pagado";
    case "expired":
      return "Vencido";
    case "cancelled":
      return "Cancelado";
    case "refunded":
      return "Reembolsado";
  }
}

function loadErrorMessage(error: unknown): string {
  return error instanceof Error
    ? error.message
    : "Error inesperado al consultar Supabase.";
}

export default async function Home() {
  await io();
  const access = await getProfileAccess();

  if (access.status !== "authorized") {
    redirectForProfileAccess(access);
  }
  if (
    access.profile.role !== "matrix_admin" &&
    access.profile.agency_id === null
  ) {
    redirectForProfileAccess({ status: "forbidden" });
  }

  const loadErrors: string[] = [];
  let supabase: Awaited<ReturnType<typeof createClient>> | null = null;
  try {
    supabase = await createClient();
  } catch (error) {
    loadErrors.push(`No se pudo preparar la sesión de datos: ${loadErrorMessage(error)}`);
  }

  let agencyRows: AgencyRow[] = [];
  let paymentRows: PaymentLinkRow[] = [];
  let paymentCount = 0;
  let matrixPaymentRows: MatrixPaymentRow[] = [];
  let teamRows: ProfileRow[] = [];
  let matrixAgencyRows: MatrixAgencySetting[] = [];
  const agencyId =
    access.profile.role === "matrix_admin" ? null : access.profile.agency_id;

  if (supabase) {
    let agenciesQuery = supabase
      .from("agencies")
      .select("id, name, slug, initials, brand_color, agency_logo_url, commission_rate, active, contact_email, contact_whatsapp, base_currency, legal_name, tax_id, default_language, timezone, contact_person, enabled_payment_methods, settlement_details, plan, internal_notes")
      .order("name", { ascending: true });
    if (agencyId !== null) agenciesQuery = agenciesQuery.eq("id", agencyId);

    let paymentsQuery = supabase
      .from("payment_links")
      .select(
        "id, short_code, agency_id, customer_name, customer_phone, reservation_code, market, wetravel_link, handypay_link, pagadito_link, binance_pay_link, currency, amount, status, whatsapp_message, created_at",
        { count: "exact" },
      )
      .order("created_at", { ascending: false })
      .limit(50);
    if (agencyId !== null) paymentsQuery = paymentsQuery.eq("agency_id", agencyId);

    const [agencyResult, paymentResult] = await Promise.all([
      Promise.resolve(agenciesQuery)
        .then((result) => ({ result, failure: null as unknown }))
        .catch((failure: unknown) => ({ result: null, failure })),
      Promise.resolve(paymentsQuery)
        .then((result) => ({ result, failure: null as unknown }))
        .catch((failure: unknown) => ({ result: null, failure })),
    ]);

    if (agencyResult.failure) {
      loadErrors.push(
        `Agencias: ${loadErrorMessage(agencyResult.failure)}`,
      );
    } else if (agencyResult.result?.error) {
      loadErrors.push(`Agencias: ${agencyResult.result.error.message}`);
    } else {
      agencyRows = (agencyResult.result?.data ?? []) as AgencyRow[];
    }

    if (paymentResult.failure) {
      loadErrors.push(
        `Enlaces de pago: ${loadErrorMessage(paymentResult.failure)}`,
      );
    } else if (paymentResult.result?.error) {
      loadErrors.push(`Enlaces de pago: ${paymentResult.result.error.message}`);
    } else {
      paymentRows = (paymentResult.result?.data ?? []) as PaymentLinkRow[];
      if (paymentResult.result?.count === null) {
        loadErrors.push("Enlaces de pago: Supabase no devolvió el total de enlaces.");
      } else {
        paymentCount = paymentResult.result?.count ?? 0;
      }
    }

    try {
      matrixPaymentRows = await loadMatrixPaymentRows(supabase, agencyId);
    } catch (error) {
      loadErrors.push(`Resumen: ${loadErrorMessage(error)}`);
    }

    const [teamResult, matrixAgencyResult] = await Promise.all([
      access.profile.role === "matrix_admin"
        ? Promise.resolve(
            supabase
              .from("profiles")
              .select("id, agency_id, role, active, full_name, email")
              .order("full_name", { ascending: true }),
          )
            .then((result) => ({ result, failure: null as unknown }))
            .catch((failure: unknown) => ({ result: null, failure }))
        : Promise.resolve({ result: null, failure: null as unknown }),
      access.profile.role === "matrix_admin"
        ? Promise.resolve(
            supabase
              .from("agencies")
              .select("id, name, commission_rate, active")
              .order("name", { ascending: true }),
          )
            .then((result) => ({ result, failure: null as unknown }))
            .catch((failure: unknown) => ({ result: null, failure }))
        : Promise.resolve({ result: null, failure: null as unknown }),
    ]);

    if (teamResult.failure) {
      loadErrors.push(`Equipo: ${loadErrorMessage(teamResult.failure)}`);
    } else if (teamResult.result?.error) {
      loadErrors.push(`Equipo: ${teamResult.result.error.message}`);
    } else {
      teamRows = (teamResult.result?.data ?? []) as ProfileRow[];
    }

    if (matrixAgencyResult.failure) {
      loadErrors.push(`Configuración de agencias: ${loadErrorMessage(matrixAgencyResult.failure)}`);
    } else if (matrixAgencyResult.result?.error) {
      loadErrors.push(`Configuración de agencias: ${matrixAgencyResult.result.error.message}`);
    } else {
      matrixAgencyRows = ((matrixAgencyResult.result?.data ?? []) as {
        id: string;
        name: string;
        commission_rate: number | string;
        active: boolean;
      }[]).map((agency) => ({
        id: agency.id,
        name: agency.name,
        commission: Number(agency.commission_rate),
        active: agency.active,
      }));
    }

    if (access.profile.role !== "matrix_admin") {
      matrixAgencyRows = agencyRows.map((agency) => ({
        id: agency.id,
        name: agency.name,
        commission: Number(agency.commission_rate),
        active: agency.active,
      }));
    }
  }

  let matrixSummary = createEmptyMatrixSummary(matrixAgencyRows.length);
  try {
    matrixSummary = summarizePayments(matrixPaymentRows, matrixAgencyRows.length);
  } catch (error) {
    loadErrors.push(`Resumen: ${loadErrorMessage(error)}`);
  }

  const teamMembers: MatrixTeamMember[] = teamRows.map((member) => ({
    id: member.id,
    agencyId: member.agency_id,
    fullName: member.full_name,
    email: member.email,
    role: member.role,
    agencyName:
      member.agency_id === null
        ? "Matriz / Sin agencia"
        : matrixAgencyRows.find((agency) => agency.id === member.agency_id)?.name ??
          "Agencia asignada, no visible por RLS",
    active: member.active,
  }));
  const currentProfile = teamRows.find((member) => member.id === access.user.id);
  const profileAgencyConfigError =
    access.profile.agency_id &&
    !matrixAgencyRows.some((agency) => agency.id === access.profile.agency_id)
      ? "El perfil tiene una agencia asignada, pero no es visible en la consulta permitida por RLS."
      : access.profile.role === "matrix_admin" && !currentProfile
        ? "No se pudo leer agency_id del perfil autenticado bajo las políticas RLS."
        : null;

  const initialAgencies: Agency[] = agencyRows.map((agency) => ({
    id: agency.id,
    name: agency.name,
    slug: agency.slug,
    initials: agency.initials,
    color: agency.brand_color,
    logoUrl: agency.agency_logo_url,
    active: agency.active,
    commission: Number(agency.commission_rate),
    volume: 0,
    contactEmail: agency.contact_email,
    contactWhatsapp: agency.contact_whatsapp,
    baseCurrency:
      agency.base_currency === "DOP" || agency.base_currency === "EUR"
        ? agency.base_currency
        : "USD",
    legalName: agency.legal_name,
    taxId: agency.tax_id,
    defaultLanguage:
      agency.default_language === "en" || agency.default_language === "it"
        ? agency.default_language
        : "es",
    timeZone: agency.timezone || "America/Santo_Domingo",
    contactPerson: agency.contact_person,
    enabledPaymentMethods: agency.enabled_payment_methods ?? ["tilopay"],
    settlementDetails: agency.settlement_details,
    plan: agency.plan || "standard",
    internalNotes: agency.internal_notes,
    payments: { tilopay: true, wetravel: false, binance: false },
  }));
  const profileAgencySetting = access.profile.agency_id
    ? initialAgencies.find((agency) => agency.id === access.profile.agency_id) ?? null
    : null;
  const initialPayments: Payment[] = paymentRows.map((payment) => ({
    id: payment.id,
    shortCode: payment.short_code,
    agencyId: payment.agency_id,
    tourist: payment.customer_name,
    customerPhone: payment.customer_phone,
    reservation: payment.reservation_code,
    market: payment.market,
    wetravelLink: payment.wetravel_link,
    handyPayLink: payment.handypay_link,
    pagaditoLink: payment.pagadito_link,
    binancePayLink: payment.binance_pay_link,
    amount: Number(payment.amount),
    currency: payment.currency,
    status: paymentStatusLabel(payment.status),
    date: new Date(payment.created_at).toLocaleString("es-DO", {
      dateStyle: "short",
      timeStyle: "short",
    }),
    link: `/pay/${payment.short_code}`,
    whatsappMessage: payment.whatsapp_message,
  }));

  return (
    <Dashboard
      userRole={
        access.profile.role === "matrix_admin"
          ? "admin"
          : access.profile.role === "agency_owner"
            ? "owner"
            : "employee"
      }
      initialAgencyId={access.profile.agency_id}
      profile={{
        fullName: access.profile.full_name,
        email: access.profile.email ?? access.user.email,
      }}
      initialAgencies={initialAgencies}
      initialPayments={initialPayments}
      paymentListCount={paymentCount}
      matrixSummary={matrixSummary}
      teamMembers={teamMembers}
      profileAgencySetting={profileAgencySetting}
      profileAgencyConfigError={profileAgencyConfigError}
      teamAccessError={
        loadErrors.find((error) => error.startsWith("Equipo:"))?.replace("Equipo: ", "") ??
        null
      }
      loadError={loadErrors.length ? loadErrors.join(" · ") : null}
    />
  );
}
