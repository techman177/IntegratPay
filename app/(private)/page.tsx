import { io } from "next/cache";
import Dashboard from "@/app/components/dashboard";
import {
  getMatrixAdminAccess,
  redirectForMatrixAdminAccess,
} from "@/lib/auth/matrix-admin";
import { createClient } from "@/lib/supabase/server";
import type { Agency, Payment } from "@/lib/demo-data";
import type {
  PaymentCurrency,
  PaymentLinkStatus,
} from "@/app/actions/payments";

type AgencyRow = {
  id: string;
  name: string;
  initials: string;
  brand_color: string;
  commission_rate: number | string;
  active: boolean;
};

type PaymentLinkRow = {
  id: string;
  short_code: string;
  agency_id: string;
  customer_name: string;
  reservation_code: string;
  currency: PaymentCurrency;
  amount: number | string;
  commission_amount: number | string;
  status: PaymentLinkStatus;
  whatsapp_message: string | null;
  created_at: string;
};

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
  const access = await getMatrixAdminAccess();

  if (access.status !== "authorized") {
    redirectForMatrixAdminAccess(access);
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

  if (supabase) {
    const [agencyResult, paymentResult] = await Promise.all([
      Promise.resolve(
        supabase
          .from("agencies")
          .select("id, name, initials, brand_color, commission_rate, active")
          .eq("active", true)
          .order("name", { ascending: true }),
      )
        .then((result) => ({ result, failure: null as unknown }))
        .catch((failure: unknown) => ({ result: null, failure })),
      Promise.resolve(
        supabase
          .from("payment_links")
          .select(
            "id, short_code, agency_id, customer_name, reservation_code, currency, amount, commission_amount, status, whatsapp_message, created_at",
          )
          .order("created_at", { ascending: false })
          .limit(50),
      )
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
    }
  }

  const initialAgencies: Agency[] = agencyRows.map((agency) => ({
    id: agency.id,
    name: agency.name,
    initials: agency.initials,
    color: agency.brand_color,
    active: agency.active,
    commission: Number(agency.commission_rate),
    volume: 0,
    payments: { tilopay: true, wetravel: false, binance: false },
  }));
  const initialPayments: Payment[] = paymentRows.map((payment) => ({
    id: payment.id,
    shortCode: payment.short_code,
    agencyId: payment.agency_id,
    tourist: payment.customer_name,
    reservation: payment.reservation_code,
    amount: Number(payment.amount),
    commissionAmount: Number(payment.commission_amount),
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
      profile={{
        fullName: access.profile.full_name,
        email: access.profile.email ?? access.user.email,
      }}
      initialAgencies={initialAgencies}
      initialPayments={initialPayments}
      loadError={loadErrors.length ? loadErrors.join(" · ") : null}
    />
  );
}
