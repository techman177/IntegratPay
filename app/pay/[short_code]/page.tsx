import { Suspense } from "react";
import Link from "next/link";
import AgencyLogo from "@/app/components/agency-logo";
import PublicPaymentCheckout from "@/app/components/public-payment-checkout";
import { io } from "next/cache";
import type { PaymentCurrency, PaymentMarket } from "@/lib/demo-data";
import { formatCurrencyAmount } from "@/lib/payments/money";
import {
  getPublicPaymentMethods,
  type PaymentProviderLinks,
} from "@/lib/payments/methods";
import { createClient } from "@/lib/supabase/server";

type PublicPaymentStatus = "pending" | "paid" | "expired" | "cancelled";

type PublicPaymentLink = {
  agency_name: string;
  agency_logo_url: string | null;
  customer_name: string;
  description: string | null;
  reservation_code: string;
  amount: number;
  currency: PaymentCurrency;
  status: PublicPaymentStatus;
};

type PublicPaymentPageProps = {
  params: Promise<{ short_code: string }>;
};

type PublicPaymentOptions = PaymentProviderLinks & {
  market: PaymentMarket;
};

const publicStatusLabels: Record<PublicPaymentStatus, string> = {
  pending: "Pendiente",
  paid: "Pagado",
  expired: "Expirado",
  cancelled: "Cancelado",
};

function parsePublicPayment(value: unknown): PublicPaymentLink | null {
  if (typeof value !== "object" || value === null) return null;
  const row = value as Record<string, unknown>;
  if (
    typeof row.agency_name !== "string" ||
    typeof row.customer_name !== "string" ||
    typeof row.reservation_code !== "string" ||
    (row.currency !== "USD" &&
      row.currency !== "DOP" &&
      row.currency !== "EUR") ||
    typeof row.status !== "string" ||
    !Object.hasOwn(publicStatusLabels, row.status)
  ) {
    return null;
  }

  const amount = Number(row.amount);
  if (!Number.isFinite(amount) || amount <= 0) return null;
  const agencyLogoUrl =
    typeof row.agency_logo_url === "string" &&
    isSafeAgencyLogoUrl(row.agency_logo_url)
      ? row.agency_logo_url
      : null;

  return {
    agency_name: row.agency_name,
    agency_logo_url: agencyLogoUrl,
    customer_name: row.customer_name,
    description:
      typeof row.description === "string" ? row.description : null,
    reservation_code: row.reservation_code,
    amount,
    currency: row.currency,
    status: row.status as PublicPaymentStatus,
  };
}

function isSafeAgencyLogoUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return (
      url.protocol === "https:" &&
      Boolean(url.hostname) &&
      !url.username &&
      !url.password
    );
  } catch {
    return false;
  }
}

function parsePublicPaymentOptions(value: unknown): PublicPaymentOptions | null {
  if (!Array.isArray(value) || !value.length) return null;
  const row = value[0];
  if (typeof row !== "object" || row === null) return null;
  const options = row as Record<string, unknown>;
  if (
    options.market !== "colombia" &&
    options.market !== "usa" &&
    options.market !== "europa"
  ) {
    return null;
  }

  return {
    market: options.market,
    wetravel_link:
      typeof options.wetravel_link === "string" ? options.wetravel_link : null,
    handypay_link:
      typeof options.handypay_link === "string" ? options.handypay_link : null,
    pagadito_link:
      typeof options.pagadito_link === "string" ? options.pagadito_link : null,
    binance_pay_link:
      typeof options.binance_pay_link === "string"
        ? options.binance_pay_link
        : null,
  };
}

export default function PublicPaymentPage({
  params,
}: PublicPaymentPageProps) {
  return (
    <Suspense fallback={<PublicPaymentLoading />}>
      <PublicPaymentContent params={params} />
    </Suspense>
  );
}

async function PublicPaymentContent({ params }: PublicPaymentPageProps) {
  await io();
  const { short_code: shortCode } = await params;
  if (!/^[A-Za-z0-9_-]{8}$/.test(shortCode)) {
    return <PublicPaymentNotFound />;
  }

  let supabase: Awaited<ReturnType<typeof createClient>>;
  try {
    supabase = await createClient();
  } catch {
    return <PublicPaymentUnavailable />;
  }

  let result;
  try {
    result = await supabase.rpc("get_public_payment_link", {
      p_short_code: shortCode,
    });
  } catch {
    return <PublicPaymentUnavailable />;
  }
  if (result.error) {
    return <PublicPaymentUnavailable />;
  }

  const record = Array.isArray(result.data)
    ? parsePublicPayment(result.data[0])
    : null;
  if (!record) {
    return <PublicPaymentNotFound />;
  }

  let providerOptions: PublicPaymentOptions | null = null;
  try {
    const optionsResult = await supabase.rpc("get_public_payment_options", {
      p_short_code: shortCode,
    });
    if (optionsResult.error) {
      console.error(
        "No se pudieron consultar los enlaces personalizados de pago.",
        optionsResult.error.message,
      );
    } else {
      providerOptions = parsePublicPaymentOptions(optionsResult.data);
    }
  } catch (error) {
    console.error(
      "No se pudieron consultar los enlaces personalizados de pago.",
      error,
    );
  }

  const paymentMethods = getPublicPaymentMethods(
    providerOptions?.market ?? "usa",
    record.reservation_code,
    providerOptions ?? {
      wetravel_link: null,
      handypay_link: null,
      pagadito_link: null,
      binance_pay_link: null,
    },
  ).map((method) =>
    record.status === "pending"
      ? method
      : { ...method, href: null, enabled: false },
  );

  return (
    <main className="public-payment-page">
      <article className="public-payment-card">
        <Link className="public-payment-brand" href="/login" aria-label="IntegratPay">
          <span className="auth-brand-mark"><i /><i /><i /></span>
          <span>integrat<span>pay</span></span>
        </Link>
        <div className="public-agency">
          <AgencyLogo
            logoUrl={record.agency_logo_url}
            alt={`Logo de ${record.agency_name}`}
            size="public"
          />
          <span><small>ENLACE DE PAGO DE</small><strong>{record.agency_name}</strong></span>
        </div>
        <div className="public-payment-heading">
          <span>Hola, {record.customer_name}</span>
          <h1>Detalle de tu pago</h1>
        </div>
        <div className="public-payment-amount">
          <small>TOTAL A PAGAR</small>
          <strong>{formatCurrencyAmount(record.amount, record.currency)}</strong>
        </div>
        <dl className="public-payment-details">
          <div>
            <dt>Concepto</dt>
            <dd>{record.description?.trim() || "Servicio de traslado"}</dd>
          </div>
          <div>
            <dt>Referencia</dt>
            <dd>{record.reservation_code}</dd>
          </div>
          <div>
            <dt>Estado del enlace</dt>
            <dd>
              <span className={`public-status public-status-${record.status}`}>
                {publicStatusLabels[record.status]}
              </span>
            </dd>
          </div>
        </dl>
        <PublicPaymentCheckout
          methods={paymentMethods}
          canPay={record.status === "pending"}
          amount={record.amount.toFixed(2)}
        />
        <p className="public-payment-footer">Pagos seguros con IntegratPay</p>
      </article>
    </main>
  );
}

function PublicPaymentNotFound() {
  return (
    <PublicPaymentMessage
      title="No encontramos este enlace"
      message="Verifica que el enlace esté completo o solicita uno nuevo a la agencia."
    />
  );
}

function PublicPaymentUnavailable() {
  return (
    <PublicPaymentMessage
      title="No pudimos consultar el enlace"
      message="Intenta nuevamente más tarde o contacta a la agencia."
    />
  );
}

function PublicPaymentMessage({
  title,
  message,
}: {
  title: string;
  message: string;
}) {
  return (
    <main className="public-payment-page">
      <article className="public-payment-card public-payment-message">
        <Link className="public-payment-brand" href="/login" aria-label="IntegratPay">
          <span className="auth-brand-mark"><i /><i /><i /></span>
          <span>integrat<span>pay</span></span>
        </Link>
        <span className="public-message-icon" aria-hidden="true">!</span>
        <h1>{title}</h1>
        <p>{message}</p>
        <Link className="public-back-link" href="/login">Ir a IntegratPay</Link>
      </article>
    </main>
  );
}

function PublicPaymentLoading() {
  return (
    <main className="public-payment-page">
      <article className="public-payment-card public-payment-loading">
        <span className="auth-brand-mark"><i /><i /><i /></span>
        <span>Consultando el enlace de pago...</span>
      </article>
    </main>
  );
}
