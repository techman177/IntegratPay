"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useSyncExternalStore,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import Image from "next/image";
import AgencyLogo from "@/app/components/agency-logo";
import {
  createAgencyAction,
  deleteOrArchiveAgencyAction,
  uploadAgencyLogoAction,
  updateAgencyAction,
  type AgencyActionData,
  type UploadAgencyLogoResult,
} from "@/app/actions/agencies";
import {
  cancelPaymentLinkAction,
  createPaymentLinkAction,
  duplicatePaymentLinkAction,
  exportPaymentLinksCsvAction,
  loadPaymentLinksPageAction,
  updatePaymentLinksAction,
  type CreatePaymentLinkInput,
  type NewPaymentStatus,
  type PaymentLinkFilters,
  type PaymentLinkManagementRecord,
  type PaymentLinkRecord,
} from "@/app/actions/payments";
import {
  inviteTeamMemberAction,
  updateTeamMemberAction,
  type TeamRole,
} from "@/app/actions/team";
import {
  type Agency,
  type MatrixSummary,
  type MatrixTeamMember,
  type Payment,
  type PaymentCurrency,
  type PaymentMarket,
  type Role,
} from "@/lib/demo-data";
import { formatCurrencyAmount } from "@/lib/payments/money";
import {
  buildWhatsAppUrl,
  normalizeWhatsAppPhone,
  type PaymentMessageLanguage,
} from "@/lib/payments/whatsapp";
import LogoutButton from "@/app/components/logout-button";

const subscribeToLocation = () => () => {};
const getClientOrigin = () => window.location.origin;
const getServerOrigin = () => "";
const paymentManagementPageSize = 50;
const storageErrorValue = "\u0000storage-error";

function subscribeToBrandLogos(listener: () => void) {
  window.addEventListener("storage", listener);
  window.addEventListener("integratpay:brand-logos", listener);
  return () => {
    window.removeEventListener("storage", listener);
    window.removeEventListener("integratpay:brand-logos", listener);
  };
}

function subscribeToReadNotifications(listener: () => void) {
  window.addEventListener("storage", listener);
  window.addEventListener("integratpay:read-notifications", listener);
  return () => {
    window.removeEventListener("storage", listener);
    window.removeEventListener("integratpay:read-notifications", listener);
  };
}

function getBrandLogoSnapshot() {
  try {
    return window.localStorage.getItem("integratpay:brand-logos") ?? "";
  } catch {
    return storageErrorValue;
  }
}

function getReadNotificationsSnapshot() {
  try {
    return window.localStorage.getItem("integratpay:read-notifications") ?? "";
  } catch {
    return storageErrorValue;
  }
}

const getEmptyStorageSnapshot = () => "";

type IconName =
  | "grid"
  | "building"
  | "receipt"
  | "users"
  | "settings"
  | "bell"
  | "chevron"
  | "plus"
  | "arrow"
  | "clock"
  | "check"
  | "copy"
  | "link"
  | "upload"
  | "search"
  | "more"
  | "close"
  | "spark"
  | "download";

function Icon({ name, size = 18 }: { name: IconName; size?: number }) {
  const shared = {
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.8,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true as const,
  };
  const paths: Record<IconName, ReactNode> = {
    grid: <><rect x="3.5" y="3.5" width="7" height="7" rx="1.5" /><rect x="13.5" y="3.5" width="7" height="7" rx="1.5" /><rect x="3.5" y="13.5" width="7" height="7" rx="1.5" /><rect x="13.5" y="13.5" width="7" height="7" rx="1.5" /></>,
    building: <><path d="M4 20V7.5L12 4l8 3.5V20" /><path d="M2.5 20h19M8 9v2m8-2v2m-8 3v2m8-2v2M10 20v-4h4v4" /></>,
    receipt: <><path d="M6 3.5h12v17l-3-1.8-3 1.8-3-1.8-3 1.8z" /><path d="M9 8h6m-6 4h6m-6 4h3" /></>,
    users: <><path d="M16 20v-1.5a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4V20" /><circle cx="9.5" cy="7" r="3.5" /><path d="M17 11a3.5 3.5 0 0 0 0-7m4 16v-1.5a4 4 0 0 0-3-3.87" /></>,
    settings: <><circle cx="12" cy="12" r="3" /><path d="m19.4 15 .1.1a1.8 1.8 0 1 1-2.5 2.5l-.1-.1a1.8 1.8 0 0 0-3 .9v.2a1.8 1.8 0 1 1-3.6 0v-.2a1.8 1.8 0 0 0-3-.9l-.1.1a1.8 1.8 0 1 1-2.5-2.5l.1-.1a1.8 1.8 0 0 0-.9-3H3.7a1.8 1.8 0 1 1 0-3.6h.2a1.8 1.8 0 0 0 .9-3l-.1-.1a1.8 1.8 0 1 1 2.5-2.5l.1.1a1.8 1.8 0 0 0 3-.9v-.2a1.8 1.8 0 1 1 3.6 0v.2a1.8 1.8 0 0 0 3 .9l.1-.1a1.8 1.8 0 1 1 2.5 2.5l-.1.1a1.8 1.8 0 0 0 .9 3h.2a1.8 1.8 0 1 1 0 3.6h-.2a1.8 1.8 0 0 0-.9 3Z" /></>,
    bell: <><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9m-8 12a2 2 0 0 0 4 0" /></>,
    chevron: <path d="m9 18 6-6-6-6" />,
    plus: <><path d="M12 5v14m-7-7h14" /></>,
    arrow: <><path d="M7 17 17 7M7 7h10v10" /></>,
    clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
    check: <path d="m5 12 4 4L19 6" />,
    copy: <><rect x="8" y="8" width="12" height="12" rx="2" /><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3" /></>,
    link: <><path d="M10 13a5 5 0 0 0 7.1 0l3-3A5 5 0 0 0 13 2.9l-1.7 1.7" /><path d="M14 11a5 5 0 0 0-7.1 0l-3 3A5 5 0 0 0 11 21.1l1.7-1.7" /></>,
    upload: <><path d="M12 16V4m-4 4 4-4 4 4" /><path d="M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3" /></>,
    search: <><circle cx="10.8" cy="10.8" r="6.8" /><path d="m16 16 4.5 4.5" /></>,
    more: <><circle cx="5" cy="12" r="1" /><circle cx="12" cy="12" r="1" /><circle cx="19" cy="12" r="1" /></>,
    close: <><path d="m18 6-12 12M6 6l12 12" /></>,
    spark: <><path d="m12 3 1.9 5.8L20 11l-6.1 2.2L12 19l-2-5.8L4 11l6-2.2z" /><path d="m19 14 1.2 2.8L23 18l-2.8 1.2L19 22l-1.2-2.8L15 18l2.8-1.2z" /></>,
    download: <><path d="M12 3v12m-4-4 4 4 4-4" /><path d="M5 16v4h14v-4" /></>,
  };
  return <svg {...shared}>{paths[name]}</svg>;
}

const roleLabels: Record<Role, string> = {
  admin: "Administrador Matriz",
  owner: "Dueño de Agencia",
  employee: "Empleado de Agencia",
};

type DashboardNotification = {
  id: string;
  title: string;
  detail: string;
  date: string;
};

function isValidHttpsUrl(value: string): boolean {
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

function csvEscape(value: string | number): string {
  const text = String(value);
  const safeText = /^[\s]*[=+\-@]/.test(text) ? `'${text}` : text;
  return `"${safeText.replace(/"/g, '""')}"`;
}

function paymentStatusLabel(status: PaymentLinkRecord["status"]): Payment["status"] {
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

function dashboardPayment(record: PaymentLinkRecord): Payment {
  return {
    id: record.id,
    shortCode: record.short_code,
    agencyId: record.agency_id,
    tourist: record.customer_name,
    customerPhone: record.customer_phone,
    reservation: record.reservation_code,
    market: record.market,
    wetravelLink: record.wetravel_link,
    handyPayLink: record.handypay_link,
    pagaditoLink: record.pagadito_link,
    binancePayLink: record.binance_pay_link,
    amount: Number(record.amount),
    currency: record.currency,
    status: paymentStatusLabel(record.status),
    date: new Date(record.created_at).toLocaleString("es-DO", {
      dateStyle: "short",
      timeStyle: "short",
    }),
    link: `/pay/${record.short_code}`,
    whatsappMessage: record.whatsapp_message,
  };
}

function dashboardManagedPayment(
  record: PaymentLinkManagementRecord,
): Payment {
  return {
    id: record.id,
    shortCode: record.short_code,
    tourist: record.customer_name,
    reservation: record.reservation_code,
    market: record.market,
    wetravelLink: record.wetravel_link,
    handyPayLink: record.handypay_link,
    pagaditoLink: record.pagadito_link,
    binancePayLink: record.binance_pay_link,
    amount: Number(record.amount),
    currency: record.currency,
    status: paymentStatusLabel(record.status),
    date: new Date(record.created_at).toLocaleString("es-DO", {
      dateStyle: "short",
      timeStyle: "short",
    }),
    link: `/pay/${record.short_code}`,
  };
}

function formatPaymentCurrency(amount: number, currency: PaymentCurrency = "USD") {
  return formatCurrencyAmount(amount, currency);
}

function getWhatsAppMessage(payment: Payment, appBaseUrl: string) {
  if (!payment.whatsappMessage) return null;
  if (!appBaseUrl || !payment.shortCode) return payment.whatsappMessage;

  const paymentUrl = `${appBaseUrl.replace(/\/+$/, "")}/pay/${payment.shortCode}`;
  const paymentLinkLine =
    /((?:Enlace(?: de pago)?|Payment link|Link di pagamento):\s*)(?:https?:\/\/\S+|\/pay\/\S+)/iu;
  if (paymentLinkLine.test(payment.whatsappMessage)) {
    return payment.whatsappMessage.replace(
      paymentLinkLine,
      (_match, label: string) => `${label}${paymentUrl}`,
    );
  }
  return `${payment.whatsappMessage}\nEnlace de pago: ${paymentUrl}`;
}

function getWhatsAppHref(
  payment: Payment,
  appBaseUrl: string,
  messageOverride?: string,
) {
  const message =
    messageOverride ?? getWhatsAppMessage(payment, appBaseUrl) ?? "";
  if (!message) return null;
  const phone = normalizeWhatsAppPhone(payment.customerPhone);
  return buildWhatsAppUrl(phone, message);
}

type PaymentChannel = "whatsapp" | "email" | "sms" | "link";
type PaymentChannelAction = "copied" | "opened";
type LastPaymentChannel = {
  channel: PaymentChannel;
  action: PaymentChannelAction;
};
type CreatedPaymentContact = {
  email: string;
  agencyName: string;
  reservationNote: string;
  language: PaymentMessageLanguage;
};

const paymentChannelNames: Record<PaymentChannel, string> = {
  whatsapp: "WhatsApp",
  email: "Correo",
  sms: "SMS",
  link: "Enlace",
};

function isValidEmailAddress(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

function getPublicPaymentUrl(payment: Payment, appBaseUrl: string): string {
  if (/^https?:\/\//i.test(payment.link)) return payment.link;
  const baseUrl = appBaseUrl.replace(/\/+$/, "");
  return `${baseUrl}${payment.link.startsWith("/") ? payment.link : `/${payment.link}`}`;
}

function buildPaymentEmail(
  payment: Payment,
  contact: CreatedPaymentContact,
  appBaseUrl: string,
) {
  const copy = {
    es: {
      subject: `Enlace de pago para tu traslado · ${payment.reservation}`,
      greeting: `Hola ${payment.tourist},`,
      agency: `${contact.agencyName} te comparte el enlace de pago de tu traslado.`,
      amount: "Monto",
      note: "Nota de reserva",
      reference: "Referencia",
      link: "Enlace de pago",
    },
    en: {
      subject: `Payment link for your transfer · ${payment.reservation}`,
      greeting: `Hello ${payment.tourist},`,
      agency: `${contact.agencyName} shared the payment link for your transfer.`,
      amount: "Amount",
      note: "Reservation note",
      reference: "Reference",
      link: "Payment link",
    },
    it: {
      subject: `Link di pagamento per il trasferimento · ${payment.reservation}`,
      greeting: `Ciao ${payment.tourist},`,
      agency: `${contact.agencyName} ti invia il link di pagamento del trasferimento.`,
      amount: "Importo",
      note: "Nota della prenotazione",
      reference: "Riferimento",
      link: "Link di pagamento",
    },
  } satisfies Record<
    PaymentMessageLanguage,
    {
      subject: string;
      greeting: string;
      agency: string;
      amount: string;
      note: string;
      reference: string;
      link: string;
    }
  >;
  const messages = copy[contact.language] ?? copy.es;
  const paymentUrl = getPublicPaymentUrl(payment, appBaseUrl);
  const body = [
    messages.greeting,
    "",
    messages.agency,
    `${messages.amount}: ${formatPaymentCurrency(payment.amount, payment.currency)}`,
    contact.reservationNote
      ? `${messages.note}: ${contact.reservationNote}`
      : null,
    `${messages.reference}: ${payment.reservation}`,
    `${messages.link}: ${paymentUrl}`,
  ]
    .filter((line): line is string => line !== null)
    .join("\n");
  const formatted = `Asunto: ${messages.subject}\n\n${body}`;
  const emailHref = isValidEmailAddress(contact.email)
    ? `mailto:${encodeURIComponent(contact.email.trim()).replace(/%40/gi, "@")}?subject=${encodeURIComponent(messages.subject)}&body=${encodeURIComponent(body)}`
    : null;

  return { subject: messages.subject, body, formatted, emailHref };
}

function buildPaymentSms(
  payment: Payment,
  contact: CreatedPaymentContact,
  appBaseUrl: string,
) {
  const copy = {
    es: {
      payment: "Enlace de pago",
      amount: "Monto",
      note: "Nota",
      reference: "Ref.",
    },
    en: {
      payment: "Payment link",
      amount: "Amount",
      note: "Note",
      reference: "Ref.",
    },
    it: {
      payment: "Link di pagamento",
      amount: "Importo",
      note: "Nota",
      reference: "Rif.",
    },
  } satisfies Record<
    PaymentMessageLanguage,
    { payment: string; amount: string; note: string; reference: string }
  >;
  const messages = copy[contact.language] ?? copy.es;
  const note = contact.reservationNote
    ? ` ${messages.note}: ${contact.reservationNote}.`
    : "";
  return `${contact.agencyName}: ${messages.payment}. ${messages.amount}: ${formatPaymentCurrency(payment.amount, payment.currency)}.${note} ${messages.reference} ${payment.reservation}. ${getPublicPaymentUrl(payment, appBaseUrl)}`;
}

function buildSmsHref(phone: string | null, message: string): string | null {
  if (!phone || !message.trim()) return null;
  return `sms:${phone}?body=${encodeURIComponent(message)}`;
}

function formatSummaryTotals(
  summary: MatrixSummary,
  field: "paidAmount" | "pendingAmount",
): string {
  const values = (["USD", "DOP", "EUR"] as PaymentCurrency[])
    .filter((currency) => summary.currencies[currency][field] !== 0)
    .map((currency) =>
      formatPaymentCurrency(summary.currencies[currency][field], currency),
    );
  return values.length ? values.join(" · ") : formatPaymentCurrency(0, "USD");
}

function BrandMark({ color = "#0e9f83" }: { color?: string }) {
  return (
    <span className="brand-mark" style={{ backgroundColor: color }}>
      <span />
      <span />
      <span />
    </span>
  );
}

function Avatar({
  initials,
  color,
  size = "normal",
  imageUrl,
}: {
  initials: string;
  color: string;
  size?: "normal" | "small";
  imageUrl?: string | null;
}) {
  const [failedImage, setFailedImage] = useState({ url: "", failed: false });
  const imageFailed = failedImage.url === imageUrl && failedImage.failed;
  return (
    <span className={`avatar ${size === "small" ? "avatar-small" : ""}`} style={{ backgroundColor: `${color}18`, color }}>
      {imageUrl && !imageFailed ? (
        <Image
          src={imageUrl}
          alt=""
          width={size === "small" ? 34 : 38}
          height={size === "small" ? 34 : 38}
          unoptimized
          onError={() => setFailedImage({ url: imageUrl, failed: true })}
        />
      ) : initials}
    </span>
  );
}

function WorkspaceAvatar({ imageUrl }: { imageUrl?: string }) {
  const [failedImage, setFailedImage] = useState({ url: "", failed: false });
  const imageFailed = failedImage.url === imageUrl && failedImage.failed;
  return (
    <span className="workspace-brand-avatar" aria-hidden="true">
      {imageUrl && !imageFailed ? (
        <Image
          src={imageUrl}
          alt=""
          width={34}
          height={34}
          unoptimized
          onError={() => setFailedImage({ url: imageUrl ?? "", failed: true })}
        />
      ) : <BrandMark />}
    </span>
  );
}

function StatCard({
  label,
  value,
  note,
  icon,
  tone = "mint",
}: {
  label: string;
  value: string;
  note: string;
  icon: IconName;
  tone?: string;
}) {
  return (
    <article className="stat-card">
      <div className={`stat-icon ${tone}`}><Icon name={icon} size={19} /></div>
      <p className="stat-label">{label}</p>
      <p className="stat-value">{value}</p>
      <p className="stat-note">{note}</p>
    </article>
  );
}

function Modal({
  title,
  subtitle,
  onClose,
  children,
  className,
}: {
  title: string;
  subtitle: string;
  onClose: () => void;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className={`modal${className ? ` ${className}` : ""}`} role="dialog" aria-modal="true" aria-labelledby="modal-title">
        <div className="modal-heading">
          <div><h2 id="modal-title">{title}</h2><p>{subtitle}</p></div>
          <button className="icon-button" type="button" onClick={onClose} aria-label="Cerrar"><Icon name="close" /></button>
        </div>
        {children}
      </section>
    </div>
  );
}

function agencySlugPreview(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 100)
    .replace(/-+$/g, "") || "agencia";
}

function agencyFormInputFromData(formData: FormData) {
  const getValue = (key: string) => formData.get(key)?.toString() ?? "";
  return {
    name: getValue("name"),
    slug: getValue("slug"),
    color: getValue("color") || "#0e9f83",
    commissionRate: Number(getValue("commission_rate")),
    contactEmail: getValue("contact_email"),
    contactWhatsapp: getValue("contact_whatsapp"),
    baseCurrency: getValue("base_currency"),
    legalName: getValue("legal_name"),
    taxId: getValue("tax_id"),
    defaultLanguage: getValue("default_language"),
    timeZone: getValue("timezone"),
    contactPerson: getValue("contact_person"),
    enabledPaymentMethods: formData
      .getAll("enabled_payment_methods")
      .map((value) => value.toString()),
    settlementDetails: getValue("settlement_details"),
    active: getValue("status") === "active",
    plan: getValue("plan"),
    internalNotes: getValue("internal_notes"),
  };
}

function dashboardAgencyFromRecord(
  record: AgencyActionData,
  previous?: Agency,
): Agency {
  return {
    id: record.id,
    name: record.name,
    slug: record.slug,
    initials: record.initials,
    color: record.brand_color,
    logoUrl: previous?.logoUrl ?? null,
    active: record.active,
    commission: Number(record.commission_rate),
    volume: previous?.volume ?? 0,
    contactEmail: record.contact_email,
    contactWhatsapp: record.contact_whatsapp,
    baseCurrency:
      record.base_currency === "DOP" || record.base_currency === "EUR"
        ? record.base_currency
        : "USD",
    legalName: record.legal_name,
    taxId: record.tax_id,
    defaultLanguage:
      record.default_language === "en" || record.default_language === "it"
        ? record.default_language
        : "es",
    timeZone: record.timezone,
    contactPerson: record.contact_person,
    enabledPaymentMethods: record.enabled_payment_methods,
    settlementDetails: record.settlement_details,
    plan: record.plan,
    internalNotes: record.internal_notes,
    payments: {
      tilopay: record.enabled_payment_methods.includes("tilopay"),
      wetravel: record.enabled_payment_methods.includes("wetravel"),
      binance: record.enabled_payment_methods.includes("binance_pay"),
    },
  };
}

function AgencyCreationForm({
  pending,
  error,
  agency,
  onSubmit,
  onCancel,
}: {
  pending: boolean;
  error: string;
  agency?: Agency;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onCancel: () => void;
}) {
  const [commercialName, setCommercialName] = useState(agency?.name ?? "");
  const [slug, setSlug] = useState(
    agency?.slug ?? agencySlugPreview(agency?.name ?? ""),
  );
  const [slugEdited, setSlugEdited] = useState(Boolean(agency));

  return (
    <form className="modal-form agency-creation-form" onSubmit={onSubmit}>
      <label>Nombre comercial
        <input
          name="name"
          value={commercialName}
          onChange={(event) => {
            const value = event.currentTarget.value;
            setCommercialName(value);
            if (!slugEdited) setSlug(agencySlugPreview(value));
          }}
          placeholder="Ej. Costa Rica Tours"
          required
          autoFocus
          maxLength={100}
          disabled={pending}
        />
      </label>
      <label>Slug automático (editable)
        <input
          name="slug"
          value={slug}
          onChange={(event) => {
            setSlug(event.currentTarget.value.toLowerCase().replace(/[^a-z0-9-]/g, ""));
            setSlugEdited(true);
          }}
          placeholder="costa-rica-tours"
          required
          maxLength={100}
          pattern="[a-z0-9]+(?:-[a-z0-9]+)*"
          title="Usa minúsculas, números y guiones entre palabras."
          autoComplete="off"
          disabled={pending}
        />
      </label>
      <div className="form-row">
        <label>Correo operativo
          <input name="contact_email" type="email" defaultValue={agency?.contactEmail ?? ""} placeholder="operaciones@agencia.com" maxLength={254} disabled={pending} />
        </label>
        <label>WhatsApp operativo
          <input name="contact_whatsapp" type="tel" defaultValue={agency?.contactWhatsapp ?? ""} placeholder="+1 809 555 0100" maxLength={32} disabled={pending} />
        </label>
      </div>
      <div className="form-row">
        <label>Moneda base
          <select name="base_currency" defaultValue={agency?.baseCurrency ?? "USD"} disabled={pending}>
            <option value="USD">USD · Dólar</option>
            <option value="DOP">DOP · Peso dominicano</option>
            <option value="EUR">EUR · Euro</option>
          </select>
        </label>
        <label>Color principal
          <span className="color-field">
            <input name="color" type="color" defaultValue={agency?.color ?? "#0e9f83"} disabled={pending} />
            <span>Elige el color de marca</span>
          </span>
        </label>
      </div>
      <div className="form-row">
        <label>Comisión de plataforma
          <span className="input-suffix">
            <input name="commission_rate" type="number" min="0" max="100" step="0.01" defaultValue={agency?.commission ?? 1.5} required disabled={pending} />
            <span>%</span>
          </span>
        </label>
        <label>Estado
          <select name="status" defaultValue={agency?.active === false ? "inactive" : "active"} disabled={pending}>
            <option value="active">Activa</option>
            <option value="inactive">Suspendida</option>
          </select>
        </label>
      </div>
      <details className="agency-registration-details">
        <summary>Datos administrativos adicionales (opcional)</summary>
        <div className="agency-registration-fields">
          <div className="form-row">
            <label>Razón social
              <input name="legal_name" defaultValue={agency?.legalName ?? ""} maxLength={160} disabled={pending} />
            </label>
            <label>RNC/NIT/ID fiscal
              <input name="tax_id" defaultValue={agency?.taxId ?? ""} maxLength={100} disabled={pending} />
            </label>
          </div>
          <div className="form-row">
            <label>Idioma por defecto
              <select name="default_language" defaultValue={agency?.defaultLanguage ?? "es"} disabled={pending}>
                <option value="es">Español</option>
                <option value="en">English</option>
                <option value="it">Italiano</option>
              </select>
            </label>
            <label>Zona horaria
              <input name="timezone" defaultValue={agency?.timeZone ?? "America/Santo_Domingo"} maxLength={100} disabled={pending} />
            </label>
          </div>
          <label>Nombre del dueño o usuario (para el saludo)
            <input name="contact_person" defaultValue={agency?.contactPerson ?? ""} placeholder="Ej. Hansel, Lucía, Carlos" maxLength={120} disabled={pending} />
          </label>
          <fieldset className="agency-gateway-fieldset" disabled={pending}>
            <legend>Pasarelas habilitadas</legend>
            <div className="agency-gateway-list">
              {[
                ["tilopay", "Tilopay"],
                ["wetravel", "WeTravel"],
                ["handypay", "HandyPay"],
                ["pagadito", "Pagadito"],
                ["binance_pay", "Binance Pay"],
                ["western_union", "Western Union"],
              ].map(([value, label]) => (
                <label className="checkbox-field" key={value}>
                  <input
                    type="checkbox"
                    name="enabled_payment_methods"
                    value={value}
                    defaultChecked={
                      agency
                        ? (agency.enabledPaymentMethods ?? ["tilopay"]).includes(value)
                        : value === "tilopay"
                    }
                  />
                  {label}
                </label>
              ))}
            </div>
          </fieldset>
          <label>Datos de liquidación
            <textarea name="settlement_details" defaultValue={agency?.settlementDetails ?? ""} maxLength={2000} rows={3} disabled={pending} />
            <small>Evita incluir contraseñas, tokens o credenciales bancarias.</small>
          </label>
          <div className="form-row">
            <label>Plan
              <input name="plan" defaultValue={agency?.plan ?? "standard"} maxLength={60} disabled={pending} />
            </label>
            <label>Notas internas
              <input name="internal_notes" defaultValue={agency?.internalNotes ?? ""} maxLength={2000} disabled={pending} />
            </label>
          </div>
        </div>
      </details>
      <div className="modal-note"><span className="secure-dot" />El guardado se intenta con la sesión de administrador y queda sujeto a RLS. La información de liquidación no debe incluir credenciales.</div>
      {error && <p className="login-error" role="alert">{error}</p>}
      <div className="modal-actions">
        <button className="button-secondary" type="button" onClick={onCancel} disabled={pending}>Cancelar</button>
        <button className="button-primary" type="submit" disabled={pending}>{pending ? "Guardando..." : agency ? "Guardar cambios" : "Crear agencia"} <Icon name="arrow" size={15} /></button>
      </div>
    </form>
  );
}

export default function Dashboard({
  userRole,
  initialAgencyId,
  profile,
  initialAgencies,
  initialPayments,
  paymentListCount,
  matrixSummary,
  teamMembers,
  profileAgencySetting,
  profileAgencyConfigError,
  teamAccessError,
  loadError,
}: {
  userRole: Role;
  initialAgencyId: string | null;
  profile: { fullName: string | null; email: string | null };
  initialAgencies: Agency[];
  initialPayments: Payment[];
  paymentListCount: number;
  matrixSummary: MatrixSummary;
  teamMembers: MatrixTeamMember[];
  profileAgencySetting: Agency | null;
  profileAgencyConfigError: string | null;
  teamAccessError: string | null;
  loadError: string | null;
}) {
  const role = userRole;
  const [agencies, setAgencies] = useState(initialAgencies);
  const [payments, setPayments] = useState(initialPayments);
  const [agencySummary, setAgencySummary] = useState(matrixSummary);
  const [teamMembersState, setTeamMembersState] = useState(teamMembers);
  const [managedPayments, setManagedPayments] = useState(initialPayments);
  const [managedPaymentCount, setManagedPaymentCount] =
    useState(paymentListCount);
  const [paymentPageOffset, setPaymentPageOffset] = useState(0);
  const [paymentPagePending, setPaymentPagePending] = useState(false);
  const [paymentPageError, setPaymentPageError] = useState("");
  const [paymentFilters, setPaymentFilters] = useState<PaymentLinkFilters>({
    status: "all",
    currency: "all",
    market: "all",
  });
  const [paymentDetail, setPaymentDetail] = useState<Payment | null>(null);
  const [duplicatePendingId, setDuplicatePendingId] = useState("");
  const [cancelPaymentPendingId, setCancelPaymentPendingId] = useState("");
  const [cancelPaymentError, setCancelPaymentError] = useState("");
  const [exportPending, setExportPending] = useState(false);
  const [exportError, setExportError] = useState("");
  const [paymentLinkEdit, setPaymentLinkEdit] = useState<Payment | null>(null);
  const [editMarket, setEditMarket] = useState<PaymentMarket>("usa");
  const [editWeTravelLink, setEditWeTravelLink] = useState("");
  const [editHandyPayLink, setEditHandyPayLink] = useState("");
  const [editPagaditoLink, setEditPagaditoLink] = useState("");
  const [editBinancePayLink, setEditBinancePayLink] = useState("");
  const [editPending, setEditPending] = useState(false);
  const [editError, setEditError] = useState("");
  const [modal, setModal] = useState<"agency" | null>(null);
  const [agencyCreationPending, setAgencyCreationPending] = useState(false);
  const [agencyCreationError, setAgencyCreationError] = useState("");
  const [agencyBeingEdited, setAgencyBeingEdited] = useState<Agency | null>(null);
  const [agencyToDeactivate, setAgencyToDeactivate] = useState<Agency | null>(null);
  const [agencyActionPending, setAgencyActionPending] = useState(false);
  const [agencyActionError, setAgencyActionError] = useState("");
  const [query, setQuery] = useState("");
  const [notice, setNotice] = useState("");
  const [workspaceId, setWorkspaceId] = useState(initialAgencyId ?? "matrix");
  const [workspaceMenuOpen, setWorkspaceMenuOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [profileDialogOpen, setProfileDialogOpen] = useState(false);
  const [logoError, setLogoError] = useState("");
  const [agencyStatusFilter, setAgencyStatusFilter] = useState<
    "all" | "active" | "inactive"
  >("all");
  const [teamDialogOpen, setTeamDialogOpen] = useState(false);
  const [editingTeamMember, setEditingTeamMember] =
    useState<MatrixTeamMember | null>(null);
  const [teamActionPending, setTeamActionPending] = useState(false);
  const [teamActionError, setTeamActionError] = useState("");
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<TeamRole>("agency_employee");
  const [inviteAgencyId, setInviteAgencyId] = useState("");
  const [memberRole, setMemberRole] = useState<TeamRole>("agency_employee");
  const [memberAgencyId, setMemberAgencyId] = useState("");
  const [memberActive, setMemberActive] = useState(true);
  const [selectedAgencyId, setSelectedAgencyId] = useState(
    initialAgencyId ?? initialAgencies.find((agency) => agency.active)?.id ?? "",
  );
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [description, setDescription] = useState("");
  const [reservationNote, setReservationNote] = useState("");
  const [messageLanguage, setMessageLanguage] =
    useState<PaymentMessageLanguage>("es");
  const [currency, setCurrency] = useState<PaymentCurrency>("USD");
  const [market, setMarket] = useState<PaymentMarket>("usa");
  const [weTravelLink, setWeTravelLink] = useState("");
  const [handyPayLink, setHandyPayLink] = useState("");
  const [pagaditoLink, setPagaditoLink] = useState("");
  const [binancePayLink, setBinancePayLink] = useState("");
  const [amount, setAmount] = useState("");
  const [expiresAt, setExpiresAt] = useState("");
  const [initialStatus, setInitialStatus] =
    useState<NewPaymentStatus>("pending");
  const [paymentPending, setPaymentPending] = useState(false);
  const [paymentError, setPaymentError] = useState("");
  const [createdPayment, setCreatedPayment] = useState<Payment | null>(null);
  const [createdPaymentContact, setCreatedPaymentContact] =
    useState<CreatedPaymentContact | null>(null);
  const [whatsAppMessageDraft, setWhatsAppMessageDraft] = useState("");
  const [whatsAppFeedback, setWhatsAppFeedback] = useState("");
  const [lastPaymentChannels, setLastPaymentChannels] = useState<
    Record<string, LastPaymentChannel>
  >({});
  const [activeSection, setActiveSection] = useState("Resumen");
  const clientOrigin = useSyncExternalStore(
    subscribeToLocation,
    getClientOrigin,
    getServerOrigin,
  );
  const savedLogoData = useSyncExternalStore(
    subscribeToBrandLogos,
    getBrandLogoSnapshot,
    getEmptyStorageSnapshot,
  );
  const savedNotificationData = useSyncExternalStore(
    subscribeToReadNotifications,
    getReadNotificationsSnapshot,
    getEmptyStorageSnapshot,
  );
  const storedLogoState = useMemo(() => {
    if (!savedLogoData) return { values: {} as Record<string, string>, error: "" };
    if (savedLogoData === storageErrorValue) {
      return {
        values: {} as Record<string, string>,
        error: "No se pudieron leer los logotipos guardados en este navegador.",
      };
    }
    try {
      const parsed: unknown = JSON.parse(savedLogoData);
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        return {
          values: {} as Record<string, string>,
          error: "El formato de los logotipos guardados no es válido.",
        };
      }
      const values: Record<string, string> = {};
      for (const [key, value] of Object.entries(parsed)) {
        if (typeof value === "string" && isValidHttpsUrl(value)) values[key] = value;
      }
      return { values, error: "" };
    } catch {
      return {
        values: {} as Record<string, string>,
        error: "No se pudieron interpretar los logotipos guardados.",
      };
    }
  }, [savedLogoData]);
  const logoUrls = storedLogoState.values;
  const notificationReadIds = useMemo<string[]>(() => {
    if (!savedNotificationData || savedNotificationData === storageErrorValue) {
      return [];
    }
    try {
      const parsed: unknown = JSON.parse(savedNotificationData);
      return Array.isArray(parsed) &&
        parsed.every((id) => typeof id === "string")
        ? parsed
        : [];
    } catch {
      return [];
    }
  }, [savedNotificationData]);
  const visibleLogoError = logoError || storedLogoState.error;
  const configuredAppUrl =
    process.env.NEXT_PUBLIC_APP_URL?.replace(/\/+$/, "") ?? "";
  const appBaseUrl = configuredAppUrl || clientOrigin;

  function recordPaymentChannel(
    paymentId: string,
    channel: PaymentChannel,
    action: PaymentChannelAction,
  ) {
    setLastPaymentChannels((current) => ({
      ...current,
      [paymentId]: { channel, action },
    }));
  }

  const filteredAgencies = useMemo(
    () =>
      agencies.filter((agency) => {
        const inWorkspace = workspaceId === "matrix" || agency.id === workspaceId;
        const matchesQuery = agency.name.toLowerCase().includes(query.toLowerCase());
        const matchesStatus =
          agencyStatusFilter === "all" ||
          (agencyStatusFilter === "active" ? agency.active : !agency.active);
        return inWorkspace && matchesQuery && matchesStatus;
      }),
    [agencies, query, workspaceId, agencyStatusFilter],
  );
  const selectableAgencies = agencies.filter((agency) => agency.active);
  const currentAgency = agencies.find((agency) => agency.id === workspaceId) ?? null;
  const currentProfileAgencySetting = profileAgencySetting
    ? agencies.find((agency) => agency.id === profileAgencySetting.id) ??
      profileAgencySetting
    : null;
  const agencyName = currentAgency?.name ?? "Espacio de agencia";
  const agencyColor = currentAgency?.color ?? "#0e9f83";
  const notifications = useMemo<DashboardNotification[]>(
    () =>
      payments.slice(0, 8).map((payment) => ({
        id: `payment-${payment.id}`,
        title:
          payment.status === "Pagado"
            ? "Pago confirmado"
            : `Cobro ${payment.status.toLowerCase()}`,
        detail: `${payment.reservation} · ${formatPaymentCurrency(payment.amount, payment.currency)}`,
        date: payment.date,
      })),
    [payments],
  );
  const unreadNotificationCount = notifications.filter(
    (item) => !notificationReadIds.includes(item.id),
  ).length;
  const administratorName =
    profile.fullName?.trim() ||
    profile.email ||
    (role === "admin" ? "Administrador Matriz" : "Usuario de agencia");
  const administratorInitials = profile.fullName?.trim()
    ? profile.fullName
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((part) => part[0])
        .join("")
        .toUpperCase()
    : "NR";

  function showNotice(message: string) {
    setNotice(message);
    window.setTimeout(() => setNotice(""), 2600);
  }

  async function createAgency(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const input = agencyFormInputFromData(formData);
    setAgencyCreationError("");
    setAgencyCreationPending(true);
    try {
      const result = await createAgencyAction(input);
      if (!result.ok) {
        setAgencyCreationError(result.error);
        return;
      }
      const newAgency = dashboardAgencyFromRecord(result.data);
      setAgencies((current) => [...current, newAgency]);
      setSelectedAgencyId(result.data.id);
      setModal(null);
      showNotice(`Agencia creada · ${result.data.slug}`);
    } catch (error) {
      setAgencyCreationError(
        error instanceof Error ? error.message : "No se pudo crear la agencia.",
      );
    } finally {
      setAgencyCreationPending(false);
    }
  }

  async function updateAgency(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!agencyBeingEdited) return;
    const formData = new FormData(event.currentTarget);
    setAgencyActionError("");
    setAgencyActionPending(true);
    try {
      const result = await updateAgencyAction({
        id: agencyBeingEdited.id,
        ...agencyFormInputFromData(formData),
      });
      if (!result.ok) {
        setAgencyActionError(result.error);
        return;
      }
      setAgencies((current) =>
        current.map((agency) =>
          agency.id === result.data.id
            ? dashboardAgencyFromRecord(result.data, agency)
            : agency,
        ),
      );
      setAgencyBeingEdited(null);
      showNotice("Agencia actualizada correctamente");
    } catch (error) {
      setAgencyActionError(
        error instanceof Error ? error.message : "No se pudo actualizar la agencia.",
      );
    } finally {
      setAgencyActionPending(false);
    }
  }

  async function deactivateAgency() {
    if (!agencyToDeactivate) return;
    setAgencyActionError("");
    setAgencyActionPending(true);
    try {
      const result = await deleteOrArchiveAgencyAction(agencyToDeactivate.id);
      if (!result.ok) {
        setAgencyActionError(result.error);
        return;
      }
      setAgencies((current) =>
        current.map((agency) =>
          agency.id === result.id ? { ...agency, active: false } : agency,
        ),
      );
      if (selectedAgencyId === result.id) {
        setSelectedAgencyId(
          agencies.find((agency) => agency.id !== result.id && agency.active)?.id ??
            "",
        );
      }
      if (workspaceId === result.id) setWorkspaceId("matrix");
      setAgencyToDeactivate(null);
      showNotice("Agencia desactivada; se conservaron sus links e historial");
    } catch (error) {
      setAgencyActionError(
        error instanceof Error ? error.message : "No se pudo desactivar la agencia.",
      );
    } finally {
      setAgencyActionPending(false);
    }
  }

  async function createPayment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const createAnother =
      event.nativeEvent instanceof SubmitEvent &&
      event.nativeEvent.submitter instanceof HTMLButtonElement &&
      event.nativeEvent.submitter.dataset.createAnother === "true";
    setPaymentError("");
    setWhatsAppFeedback("");
    if (!selectableAgencies.length) {
      setPaymentError(
        "Primero debe existir una agencia activa en la tabla agencies.",
      );
      return;
    }
    if (!selectedAgencyId) {
      setPaymentError("Selecciona una agencia activa.");
      return;
    }
    const normalizedCustomerPhone = normalizeWhatsAppPhone(customerPhone);
    const phoneWarning = !customerPhone.trim()
      ? "El cobro se guardó, pero no se indicó un teléfono del cliente."
      : !normalizedCustomerPhone
        ? "El cobro se guardó, pero el teléfono ingresado no es válido para WhatsApp."
        : "";

    let expiresAtIso: string | undefined;
    if (expiresAt) {
      const expiry = new Date(expiresAt);
      if (Number.isNaN(expiry.getTime())) {
        setPaymentError("La fecha de vencimiento no es válida.");
        return;
      }
      expiresAtIso = expiry.toISOString();
    }

    const input: CreatePaymentLinkInput = {
      agency_id: selectedAgencyId,
      customer_name: customerName,
      customer_phone: customerPhone,
      customer_email: customerEmail || undefined,
      description: description || undefined,
      reservation_note: reservationNote || undefined,
      message_language: messageLanguage,
      public_base_url:
        configuredAppUrl || clientOrigin || window.location.origin,
      currency,
      market,
      wetravel_link: weTravelLink,
      handypay_link: handyPayLink,
      pagadito_link: pagaditoLink,
      binance_pay_link: binancePayLink,
      amount,
      expires_at: expiresAtIso,
      status: initialStatus,
    };

    setPaymentPending(true);
    try {
      const result = await createPaymentLinkAction(input);
      if (!result.ok) {
        setPaymentError(result.error);
        return;
      }

      const newPayment = dashboardPayment(result.data);
      setCreatedPayment(newPayment);
      setCreatedPaymentContact({
        email: customerEmail.trim(),
        agencyName:
          selectableAgencies.find((agency) => agency.id === selectedAgencyId)
            ?.name ?? "Agencia",
        reservationNote: reservationNote.trim(),
        language: messageLanguage,
      });
      setWhatsAppMessageDraft(
        getWhatsAppMessage(newPayment, appBaseUrl) ?? "",
      );
      if (result.data.whatsapp_url) {
        setWhatsAppFeedback(
          "Teléfono válido. Revisa o edita el mensaje antes de abrir WhatsApp.",
        );
      } else {
        setWhatsAppFeedback(
          phoneWarning ||
            "El cobro se guardó, pero no se pudo generar el enlace de WhatsApp.",
        );
      }
      setPayments((current) => [newPayment, ...current].slice(0, 50));
      if (paymentPageOffset === 0) {
        setManagedPayments((current) => [newPayment, ...current].slice(0, 50));
      }
      setManagedPaymentCount((current) => current + 1);
      setCustomerName("");
      setCustomerPhone("");
      setCustomerEmail("");
      setDescription("");
      setReservationNote("");
      setAmount("");
      if (!createAnother) {
        setWeTravelLink("");
        setHandyPayLink("");
        setPagaditoLink("");
        setBinancePayLink("");
        setExpiresAt("");
        setInitialStatus("pending");
      }
      showNotice("Enlace de pago creado correctamente");
    } catch (error) {
      setPaymentError(
        error instanceof Error
          ? error.message
          : "No se pudo completar la solicitud.",
      );
    } finally {
      setPaymentPending(false);
    }
  }

  function filtersForWorkspace(
    filters: PaymentLinkFilters,
    selectedWorkspace = workspaceId,
  ): PaymentLinkFilters {
    return {
      ...filters,
      agency_id: selectedWorkspace === "matrix" ? "all" : selectedWorkspace,
    };
  }

  async function loadPaymentPage(
    offset: number,
    filters = paymentFilters,
    selectedWorkspace = workspaceId,
  ) {
    setPaymentPageError("");
    setPaymentPagePending(true);
    try {
      const result = await loadPaymentLinksPageAction(
        offset,
        filtersForWorkspace(filters, selectedWorkspace),
      );
      if (!result.ok) {
        setPaymentPageError(result.error);
        return;
      }

      setManagedPayments(result.data.map(dashboardManagedPayment));
      setManagedPaymentCount(result.count);
      setPaymentPageOffset(offset);
    } catch (error) {
      setPaymentPageError(
        error instanceof Error
          ? error.message
          : "No se pudieron consultar los enlaces de pago.",
      );
    } finally {
      setPaymentPagePending(false);
    }
  }

  function updatePaymentFilter(
    key: "status" | "currency" | "market",
    value: string,
  ) {
    const nextFilters: PaymentLinkFilters = { ...paymentFilters };
    if (key === "status") {
      nextFilters.status = value as PaymentLinkFilters["status"];
    } else if (key === "currency") {
      nextFilters.currency = value as PaymentLinkFilters["currency"];
    } else {
      nextFilters.market = value as PaymentLinkFilters["market"];
    }
    setPaymentFilters(nextFilters);
    void loadPaymentPage(0, nextFilters);
  }

  async function duplicatePayment(payment: Payment) {
    setDuplicatePendingId(payment.id);
    setPaymentPageError("");
    try {
      const result = await duplicatePaymentLinkAction(payment.id);
      if (!result.ok) {
        setPaymentPageError(result.error);
        return;
      }
      const duplicate = dashboardPayment(result.data);
      setPayments((current) => [duplicate, ...current].slice(0, 50));
      setManagedPaymentCount((current) => current + 1);
      showNotice("Cobro duplicado como un nuevo enlace pendiente");
      await loadPaymentPage(0, paymentFilters);
    } catch (error) {
      setPaymentPageError(
        error instanceof Error ? error.message : "No se pudo duplicar el cobro.",
      );
    } finally {
      setDuplicatePendingId("");
    }
  }

  async function cancelPayment(paymentId: string) {
    const paymentBeingCancelled =
      payments.find((payment) => payment.id === paymentId) ??
      managedPayments.find((payment) => payment.id === paymentId);
    setCancelPaymentPendingId(paymentId);
    setCancelPaymentError("");
    try {
      const result = await cancelPaymentLinkAction(paymentId);
      if (!result.ok) {
        setCancelPaymentError(result.error);
        return;
      }
      setPayments((current) =>
        current.map((payment) =>
          payment.id === result.id
            ? { ...payment, status: "Cancelado" }
            : payment,
        ),
      );
      setManagedPayments((current) =>
        current.map((payment) =>
          payment.id === result.id
            ? { ...payment, status: "Cancelado" }
            : payment,
        ),
      );
      if (paymentBeingCancelled?.status === "Pendiente") {
        const currency = paymentBeingCancelled.currency ?? "USD";
        setAgencySummary((current) => {
          const currencyTotals = current.currencies[currency];
          const pendingCount = Math.max(0, currencyTotals.pendingCount - 1);
          const pendingAmountCents = Math.max(
            0,
            Math.round(currencyTotals.pendingAmount * 100) -
              Math.round(paymentBeingCancelled.amount * 100),
          );
          return {
            ...current,
            pendingCount: Math.max(0, current.pendingCount - 1),
            currencies: {
              ...current.currencies,
              [currency]: {
                ...currencyTotals,
                pendingCount,
                pendingAmount: pendingAmountCents / 100,
              },
            },
          };
        });
      }
      setCreatedPayment((current) =>
        current?.id === result.id ? null : current,
      );
      showNotice("Link cancelado; se conserva en el historial");
    } catch (error) {
      setCancelPaymentError(
        error instanceof Error ? error.message : "No se pudo cancelar el link.",
      );
    } finally {
      setCancelPaymentPendingId("");
    }
  }

  async function exportPaymentsCsv() {
    setExportError("");
    setExportPending(true);
    try {
      const result = await exportPaymentLinksCsvAction(
        filtersForWorkspace(paymentFilters),
      );
      if (!result.ok) {
        setExportError(result.error);
        return;
      }
      downloadCsv(result.csv, "integratpay-cobros.csv");
    } catch (error) {
      setExportError(
        error instanceof Error ? error.message : "No se pudo exportar el CSV.",
      );
    } finally {
      setExportPending(false);
    }
  }

  function exportSummaryCsv() {
    const rows: (string | number)[][] = [
      ["Tipo", "Moneda", "Pendientes", "Importe pendiente", "Pagados", "Importe pagado"],
      ["Agencias visibles", "", agencySummary.agencyCount, "", "", ""],
      ...(["USD", "DOP", "EUR"] as PaymentCurrency[]).map((currency) => {
        const totals = agencySummary.currencies[currency];
        return [
          "Resumen",
          currency,
          totals.pendingCount,
          totals.pendingAmount.toFixed(2),
          totals.paidCount,
          totals.paidAmount.toFixed(2),
        ];
      }),
    ];
    downloadCsv(
      rows.map((row) => row.map(csvEscape).join(",")).join("\r\n"),
      "integratpay-resumen.csv",
    );
  }

  function downloadCsv(csv: string, filename: string) {
    const url = URL.createObjectURL(
      new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }),
    );
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = filename;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  async function copyPublicLink(payment: Payment) {
    const url = getPublicPaymentUrl(payment, appBaseUrl);
    try {
      await navigator.clipboard.writeText(url);
      recordPaymentChannel(payment.id, "link", "copied");
      showNotice("Enlace público copiado");
    } catch {
      showNotice("No se pudo copiar. Revisa los permisos del navegador");
    }
  }

  function saveBrandLogo(key: string, value: string) {
    const trimmedValue = value.trim();
    if (trimmedValue && !isValidHttpsUrl(trimmedValue)) {
      setLogoError("El logotipo debe ser una URL HTTPS válida.");
      return false;
    }
    const nextLogos = { ...logoUrls };
    if (trimmedValue) nextLogos[key] = trimmedValue;
    else delete nextLogos[key];
    try {
      window.localStorage.setItem("integratpay:brand-logos", JSON.stringify(nextLogos));
      window.dispatchEvent(new Event("integratpay:brand-logos"));
      setLogoError("");
      return true;
    } catch {
      setLogoError(
        "No se pudo guardar el logotipo en este navegador. No se cambiaron los datos de Supabase.",
      );
      return false;
    }
  }

  async function uploadAgencyLogo(
    agencyId: string,
    file: File,
  ): Promise<UploadAgencyLogoResult> {
    const formData = new FormData();
    formData.set("agencyId", agencyId);
    formData.set("file", file);

    try {
      const result = await uploadAgencyLogoAction(formData);
      if (!result.ok) return result;
      setAgencies((current) =>
        current.map((agency) =>
          agency.id === result.agencyId
            ? { ...agency, logoUrl: result.logoUrl }
            : agency,
        ),
      );
      showNotice("Logotipo de agencia actualizado");
      return result;
    } catch (error) {
      return {
        ok: false,
        error:
          error instanceof Error
            ? error.message
            : "No se pudo subir el logotipo de la agencia.",
      };
    }
  }

  function persistReadNotifications(readIds: string[]) {
    try {
      window.localStorage.setItem(
        "integratpay:read-notifications",
        JSON.stringify(readIds),
      );
      window.dispatchEvent(new Event("integratpay:read-notifications"));
    } catch {
      showNotice("No se pudo guardar el estado leído en este navegador");
    }
  }

  function markNotificationRead(id: string) {
    persistReadNotifications([...new Set([...notificationReadIds, id])]);
  }

  function markAllNotificationsRead() {
    persistReadNotifications([
      ...new Set([...notificationReadIds, ...notifications.map((item) => item.id)]),
    ]);
  }

  function selectWorkspace(id: string) {
    setWorkspaceId(id);
    setWorkspaceMenuOpen(false);
    setActiveSection(id === "matrix" ? "Resumen" : "Cobros");
    setQuery("");
    setPaymentPageOffset(0);
    void loadPaymentPage(0, paymentFilters, id);
  }

  async function inviteMember(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setTeamActionError("");
    setTeamActionPending(true);
    try {
      const result = await inviteTeamMemberAction({
        email: inviteEmail,
        role: inviteRole,
        agency_id: inviteRole === "matrix_admin" ? null : inviteAgencyId || null,
      });
      setTeamActionError(result.error);
    } catch (error) {
      setTeamActionError(
        error instanceof Error ? error.message : "No se pudo enviar la invitación.",
      );
    } finally {
      setTeamActionPending(false);
    }
  }

  function openTeamMemberEditor(member: MatrixTeamMember) {
    setEditingTeamMember(member);
    setMemberRole(
      member.role === "matrix_admin" ||
        member.role === "agency_owner" ||
        member.role === "agency_employee"
        ? member.role
        : "agency_employee",
    );
    setMemberAgencyId(member.agencyId ?? "");
    setMemberActive(member.active);
    setTeamActionError("");
  }

  async function saveTeamMember(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editingTeamMember) return;
    setTeamActionError("");
    setTeamActionPending(true);
    try {
      const result = await updateTeamMemberAction({
        id: editingTeamMember.id,
        role: memberRole,
        agency_id: memberRole === "matrix_admin" ? null : memberAgencyId || null,
        active: memberActive,
      });
      if (!result.ok) {
        setTeamActionError(result.error);
        return;
      }
      const agency = agencies.find((item) => item.id === result.data.agency_id);
      setTeamMembersState((current) =>
        current.map((member) =>
          member.id === editingTeamMember.id
            ? {
                ...member,
                role: result.data.role,
                agencyId: result.data.agency_id,
                agencyName: result.data.agency_id
                  ? agency?.name ?? "Agencia asignada, no visible por RLS"
                  : "Matriz / Sin agencia",
                active: result.data.active,
              }
            : member,
        ),
      );
      setEditingTeamMember(null);
      showNotice("Perfil del equipo actualizado");
    } catch (error) {
      setTeamActionError(
        error instanceof Error ? error.message : "No se pudo guardar el perfil.",
      );
    } finally {
      setTeamActionPending(false);
    }
  }

  function openPaymentLinkEditor(payment: Payment) {
    setPaymentLinkEdit(payment);
    setEditMarket(payment.market ?? "usa");
    setEditWeTravelLink(payment.wetravelLink ?? "");
    setEditHandyPayLink(payment.handyPayLink ?? "");
    setEditPagaditoLink(payment.pagaditoLink ?? "");
    setEditBinancePayLink(payment.binancePayLink ?? "");
    setEditError("");
  }

  async function savePaymentLinks(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!paymentLinkEdit) return;

    setEditError("");
    setEditPending(true);
    try {
      const result = await updatePaymentLinksAction({
        id: paymentLinkEdit.id,
        market: editMarket,
        wetravel_link: editWeTravelLink,
        handypay_link: editHandyPayLink,
        pagadito_link: editPagaditoLink,
        binance_pay_link: editBinancePayLink,
      });
      if (!result.ok) {
        setEditError(result.error);
        return;
      }

      setPayments((current) =>
        current.map((payment) =>
          payment.id === result.data.id
            ? {
                ...payment,
                market: result.data.market,
                wetravelLink: result.data.wetravel_link,
                handyPayLink: result.data.handypay_link,
                pagaditoLink: result.data.pagadito_link,
                binancePayLink: result.data.binance_pay_link,
              }
            : payment,
        ),
      );
      setManagedPayments((current) =>
        current.map((payment) =>
          payment.id === result.data.id
            ? {
                ...payment,
                market: result.data.market,
                wetravelLink: result.data.wetravel_link,
                handyPayLink: result.data.handypay_link,
                pagaditoLink: result.data.pagadito_link,
                binancePayLink: result.data.binance_pay_link,
              }
            : payment,
        ),
      );
      setPaymentLinkEdit(null);
      showNotice("Opciones de pago actualizadas");
    } catch (error) {
      setEditError(
        error instanceof Error
          ? error.message
          : "No se pudieron guardar las opciones de pago.",
      );
    } finally {
      setEditPending(false);
    }
  }

  async function copyWhatsApp(payment: Payment, messageOverride?: string) {
    const message =
      messageOverride ??
      getWhatsAppMessage(payment, configuredAppUrl || window.location.origin);
    if (!message) {
      showNotice("Este enlace no tiene un mensaje de WhatsApp guardado.");
      return;
    }
    try {
      await navigator.clipboard.writeText(message);
      recordPaymentChannel(payment.id, "whatsapp", "copied");
      showNotice("Mensaje copiado. Ya puedes pegarlo en WhatsApp");
    } catch {
      showNotice("No se pudo copiar. Revisa los permisos del navegador");
    }
  }

  function resendWhatsApp(payment: Payment, messageOverride?: string) {
    const href = getWhatsAppHref(payment, appBaseUrl, messageOverride);
    if (!href) {
      showNotice("El teléfono guardado no es válido o el mensaje no está disponible.");
      return;
    }
    window.open(href, "_blank", "noopener,noreferrer");
    recordPaymentChannel(payment.id, "whatsapp", "opened");
    showNotice("Si WhatsApp no se abrió, permite popups y vuelve a intentarlo.");
  }

  const isEmployee = role === "employee";
  const isMatrixAdmin = role === "admin";
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <a className="brand" href="#" aria-label="IntegratPay inicio">
          <BrandMark /><span>integrat<span className="brand-pay">pay</span></span>
        </a>
        <div className="workspace-label">ESPACIO DE TRABAJO</div>
        <div className="workspace-control">
          <button
            className="workspace-switch"
            type="button"
            disabled={!isMatrixAdmin}
            aria-expanded={isMatrixAdmin && workspaceMenuOpen}
            aria-haspopup={isMatrixAdmin ? "menu" : undefined}
            onClick={() => {
              if (isMatrixAdmin) setWorkspaceMenuOpen((open) => !open);
            }}
          >
            {workspaceId === "matrix" ? (
              <WorkspaceAvatar imageUrl={logoUrls.workspace} />
            ) : (
              <Avatar
                initials={currentAgency?.initials ?? "AG"}
                color={agencyColor}
                size="small"
                imageUrl={currentAgency?.logoUrl ?? logoUrls[workspaceId]}
              />
            )}
            <span><strong>{workspaceId === "matrix" ? "IntegratCore" : agencyName}</strong><small>{workspaceId === "matrix" ? "Matriz" : "Agencia"}</small></span>
            {isMatrixAdmin && <Icon name="chevron" size={15} />}
          </button>
          {isMatrixAdmin && workspaceMenuOpen && (
            <div className="workspace-menu" role="menu" aria-label="Espacios de trabajo">
              <button type="button" role="menuitemradio" aria-checked={workspaceId === "matrix"} onClick={() => selectWorkspace("matrix")}>
                <WorkspaceAvatar imageUrl={logoUrls.workspace} />
                <span><strong>IntegratCore</strong><small>Matriz</small></span>
              </button>
              {agencies.filter((agency) => agency.active).map((agency) => (
                <button type="button" role="menuitemradio" aria-checked={workspaceId === agency.id} key={agency.id} onClick={() => selectWorkspace(agency.id)}>
                  <Avatar initials={agency.initials} color={agency.color} size="small" imageUrl={agency.logoUrl ?? logoUrls[agency.id]} />
                  <span><strong>{agency.name}</strong><small>Agencia</small></span>
                </button>
              ))}
              {!agencies.some((agency) => agency.active) && <p>No hay agencias activas visibles.</p>}
            </div>
          )}
        </div>
        <div className="nav-label">MENÚ PRINCIPAL</div>
        <nav className="sidebar-nav" aria-label="Navegación principal">
          <button className={`nav-item ${activeSection === "Resumen" ? "nav-active" : ""}`} onClick={() => setActiveSection("Resumen")}><Icon name="grid" /><span>Resumen</span></button>
          {role === "admin" ? (
            <>
              <button className={`nav-item ${activeSection === "Agencias" ? "nav-active" : ""}`} onClick={() => setActiveSection("Agencias")}><Icon name="building" /><span>Agencias</span><span className="nav-count">{agencies.length}</span></button>
            <button className={`nav-item ${activeSection === "Cobros" ? "nav-active" : ""}`} onClick={() => { setActiveSection("Cobros"); void loadPaymentPage(0); }}><Icon name="receipt" /><span>Cobros</span><span className="nav-count">{managedPaymentCount}</span></button>
            </>
          ) : (
            <button className={`nav-item ${activeSection === "Cobros" ? "nav-active" : ""}`} onClick={() => { setActiveSection("Cobros"); void loadPaymentPage(0); }}><Icon name="receipt" /><span>Mis cobros</span><span className="nav-count">{managedPaymentCount}</span></button>
          )}
          {role === "admin" && <button className={`nav-item ${activeSection === "Equipo" ? "nav-active" : ""}`} onClick={() => setActiveSection("Equipo")}><Icon name="users" /><span>Equipo</span></button>}
          {!isEmployee && <button className={`nav-item ${activeSection === "Configuración" ? "nav-active" : ""}`} onClick={() => setActiveSection("Configuración")}><Icon name="settings" /><span>Configuración</span></button>}
        </nav>
        <div className="sidebar-bottom">
          <div className="help-card"><div className="help-icon"><Icon name="spark" size={17} /></div><strong>¿Necesitas ayuda?</strong><p>Estamos aquí para ayudarte.</p><button type="button" onClick={() => showNotice("Pronto podrás contactar a soporte")}>Contactar soporte <Icon name="arrow" size={14} /></button></div>
          <button className="profile-button" type="button" onClick={() => setProfileDialogOpen(true)}>
            <span className="profile-avatar">{administratorInitials || "NR"}</span>
            <span><strong>{administratorName}</strong><small>{profile.email || roleLabels[role]}</small></span>
            <Icon name="more" size={18} />
          </button>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div className="breadcrumb"><span>IntegratPay</span><Icon name="chevron" size={14} /><strong>{role === "admin" && workspaceId === "matrix" ? "Administración" : agencyName}</strong></div>
          <div className="topbar-actions">
            <div className="popover-anchor">
              <button
                className="icon-button notification-button"
                type="button"
                aria-label={`Notificaciones, ${unreadNotificationCount} sin leer`}
                aria-expanded={notificationsOpen}
                onClick={() => {
                  setNotificationsOpen((open) => !open);
                  setProfileMenuOpen(false);
                }}
              >
                <Icon name="bell" />
                {unreadNotificationCount > 0 && <span />}
              </button>
              {notificationsOpen && (
                <section className="popover notification-popover" aria-label="Bandeja de notificaciones">
                  <div className="popover-heading">
                    <div><strong>Notificaciones</strong><small>{unreadNotificationCount ? `${unreadNotificationCount} sin leer` : "Todo al día"}</small></div>
                    <button type="button" onClick={markAllNotificationsRead} disabled={!unreadNotificationCount}>Marcar todo leído</button>
                  </div>
                  {notifications.length ? (
                    <ul>
                      {notifications.map((item) => {
                        const isRead = notificationReadIds.includes(item.id);
                        return (
                          <li key={item.id} className={isRead ? "notification-read" : ""}>
                            <span className="notification-indicator" />
                            <div><strong>{item.title}</strong><small>{item.detail}</small><small>{item.date}</small></div>
                            {!isRead && <button type="button" onClick={() => markNotificationRead(item.id)}>Leída</button>}
                          </li>
                        );
                      })}
                    </ul>
                  ) : <p className="popover-empty">No hay notificaciones por ahora.</p>}
                </section>
              )}
            </div>
            <span className="topbar-divider" />
            <div className="popover-anchor">
              <button
                className="account-chip"
                type="button"
                aria-label={`Perfil de ${administratorName}`}
                title={profile.email ?? undefined}
                aria-expanded={profileMenuOpen}
                aria-haspopup="menu"
                onClick={() => {
                  setProfileMenuOpen((open) => !open);
                  setNotificationsOpen(false);
                }}
              >
                <span className="profile-avatar">{administratorInitials || "NR"}</span><Icon name="chevron" size={14} />
              </button>
              {profileMenuOpen && (
                <div className="popover profile-popover" role="menu" aria-label="Opciones de perfil">
                  <div className="profile-popover-heading"><span className="profile-avatar">{administratorInitials || "NR"}</span><span><strong>{administratorName}</strong><small>{profile.email ?? "Correo no disponible"}</small></span></div>
                  <button type="button" role="menuitem" onClick={() => { setProfileDialogOpen(true); setProfileMenuOpen(false); }}>Mi perfil</button>
                  <LogoutButton />
                </div>
              )}
            </div>
          </div>
        </header>

        <div className="page-content">
          {loadError && (
            <div className="data-load-error" role="alert">
              No se pudieron cargar algunos datos: {loadError}
            </div>
          )}
          {role === "admin" ? (
            <AdminView
              agencies={filteredAgencies}
              allAgencies={agencies}
              query={query}
              setQuery={setQuery}
              onCreate={() => {
                setAgencyCreationError("");
                setModal("agency");
              }}
              onEditAgency={(agency) => {
                setAgencyActionError("");
                setAgencyBeingEdited(agency);
              }}
              onDeactivateAgency={(agency) => {
                setAgencyActionError("");
                setAgencyToDeactivate(agency);
              }}
              agencyActionPending={agencyActionPending}
              agencyActionError={agencyActionError}
              section={activeSection}
              administratorName={administratorName}
              summary={agencySummary}
              teamMembers={teamMembersState}
              teamAccessError={teamAccessError}
              recentPayments={payments}
              managedPayments={managedPayments}
              managedPaymentCount={managedPaymentCount}
              paymentPageOffset={paymentPageOffset}
              paymentPagePending={paymentPagePending}
              paymentPageError={paymentPageError}
              onPaymentPageChange={loadPaymentPage}
              onEditPayment={openPaymentLinkEditor}
              paymentFilters={paymentFilters}
              onPaymentFilterChange={updatePaymentFilter}
              onDuplicatePayment={duplicatePayment}
              duplicatePendingId={duplicatePendingId}
              onCopyPublicLink={copyPublicLink}
              onViewPayment={setPaymentDetail}
              onExportPayments={exportPaymentsCsv}
              onExportSummary={exportSummaryCsv}
              exportPending={exportPending}
              exportError={exportError}
              agencyStatusFilter={agencyStatusFilter}
              onAgencyStatusFilterChange={setAgencyStatusFilter}
              logoUrls={logoUrls}
              logoError={visibleLogoError}
              onSaveBrandLogo={saveBrandLogo}
              onUploadAgencyLogo={uploadAgencyLogo}
              onInviteMember={() => {
                setTeamDialogOpen(true);
                setTeamActionError("");
                setInviteEmail("");
                setInviteRole("agency_employee");
                setInviteAgencyId(selectableAgencies[0]?.id ?? "");
              }}
              onEditTeamMember={openTeamMemberEditor}
              teamActionError={teamActionError}
            />
          ) : role === "owner" && activeSection !== "Cobros" ? (
            <OwnerView
              agencyName={agencyName}
              agencyColor={agencyColor}
              profileFullName={profile.fullName}
              payments={payments}
              summary={agencySummary}
              profileAgencySetting={currentProfileAgencySetting}
              profileAgencyConfigError={profileAgencyConfigError}
              agencyLogoUrl={
                currentProfileAgencySetting?.logoUrl ??
                logoUrls[currentProfileAgencySetting?.id ?? ""] ??
                null
              }
              onUploadAgencyLogo={uploadAgencyLogo}
              onCopyLink={copyPublicLink}
              onCancelPayment={cancelPayment}
              cancelPendingId={cancelPaymentPendingId}
              cancelError={cancelPaymentError}
              section={activeSection}
            />
          ) : (
            role === "employee" && activeSection === "Resumen" ? (
              <AgencySummaryView
                agencyName={agencyName}
                summary={agencySummary}
                recentPayments={payments}
                onCopyLink={copyPublicLink}
                onCancelPayment={cancelPayment}
                cancelPendingId={cancelPaymentPendingId}
                cancelError={cancelPaymentError}
              />
            ) : (
              <EmployeeView
                agencies={selectableAgencies}
                payments={activeSection === "Cobros" ? managedPayments : payments}
                paymentCount={managedPaymentCount}
                paymentOffset={paymentPageOffset}
                paymentPagePending={paymentPagePending}
                paymentPageError={paymentPageError}
                onPaymentPageChange={loadPaymentPage}
                selectedAgencyId={selectedAgencyId}
                selectedAgencyName={
                  selectableAgencies.find(
                    (agency) => agency.id === selectedAgencyId,
                  )?.name ?? ""
                }
                agencyLogoUrl={
                  selectableAgencies.find(
                    (agency) => agency.id === selectedAgencyId,
                  )?.logoUrl ??
                  logoUrls[selectedAgencyId] ??
                  null
                }
                onUploadAgencyLogo={uploadAgencyLogo}
                setSelectedAgencyId={setSelectedAgencyId}
                customerName={customerName}
                setCustomerName={setCustomerName}
                customerPhone={customerPhone}
                setCustomerPhone={setCustomerPhone}
                customerEmail={customerEmail}
                setCustomerEmail={setCustomerEmail}
                description={description}
                setDescription={setDescription}
                reservationNote={reservationNote}
                setReservationNote={setReservationNote}
                messageLanguage={messageLanguage}
                setMessageLanguage={setMessageLanguage}
                currency={currency}
                setCurrency={setCurrency}
                market={market}
                setMarket={setMarket}
                weTravelLink={weTravelLink}
                setWeTravelLink={setWeTravelLink}
                handyPayLink={handyPayLink}
                setHandyPayLink={setHandyPayLink}
                pagaditoLink={pagaditoLink}
                setPagaditoLink={setPagaditoLink}
                binancePayLink={binancePayLink}
                setBinancePayLink={setBinancePayLink}
                amount={amount}
                setAmount={setAmount}
                expiresAt={expiresAt}
                setExpiresAt={setExpiresAt}
                initialStatus={initialStatus}
                setInitialStatus={setInitialStatus}
                paymentPending={paymentPending}
                paymentError={paymentError}
                createdPayment={createdPayment}
                createdPaymentContact={createdPaymentContact}
                whatsAppMessageDraft={whatsAppMessageDraft}
                setWhatsAppMessageDraft={setWhatsAppMessageDraft}
                whatsAppFeedback={whatsAppFeedback}
                lastPaymentChannels={lastPaymentChannels}
                onRecordPaymentChannel={recordPaymentChannel}
                cancelPaymentPendingId={cancelPaymentPendingId}
                cancelPaymentError={cancelPaymentError}
                onCancelPayment={cancelPayment}
                appBaseUrl={appBaseUrl}
                onCreate={createPayment}
                onCopy={copyWhatsApp}
                onCopyLink={copyPublicLink}
                onResendWhatsApp={resendWhatsApp}
                section={activeSection}
              />
            )
          )}
        </div>
      </main>

      {modal === "agency" && (
        <Modal
          title="Crear una agencia"
          subtitle="Configura el espacio de trabajo y los datos básicos de registro."
          className="agency-creation-modal"
          onClose={() => !agencyCreationPending && setModal(null)}
        >
          <AgencyCreationForm
            pending={agencyCreationPending}
            error={agencyCreationError}
            onSubmit={createAgency}
            onCancel={() => setModal(null)}
          />
        </Modal>
      )}

      {agencyBeingEdited && (
        <Modal
          title={`Editar agencia · ${agencyBeingEdited.name}`}
          subtitle="Actualiza los datos registrados de esta agencia."
          className="agency-creation-modal"
          onClose={() => !agencyActionPending && setAgencyBeingEdited(null)}
        >
          <AgencyCreationForm
            agency={agencyBeingEdited}
            pending={agencyActionPending}
            error={agencyActionError}
            onSubmit={updateAgency}
            onCancel={() => setAgencyBeingEdited(null)}
          />
        </Modal>
      )}

      {agencyToDeactivate && (
        <Modal
          title="Desactivar agencia"
          subtitle={agencyToDeactivate.name}
          onClose={() => !agencyActionPending && setAgencyToDeactivate(null)}
        >
          <div className="agency-deactivate-content">
            <p>La agencia dejará de estar disponible para nuevos cobros. Sus links, pagos y comisiones se conservarán; no se borrará ningún registro.</p>
            {agencyActionError && <p className="login-error" role="alert">{agencyActionError}</p>}
            <div className="modal-actions">
              <button className="button-secondary" type="button" onClick={() => setAgencyToDeactivate(null)} disabled={agencyActionPending}>Volver</button>
              <button className="button-danger" type="button" onClick={() => void deactivateAgency()} disabled={agencyActionPending || !agencyToDeactivate.active}>
                {agencyActionPending ? "Desactivando..." : "Desactivar agencia"}
              </button>
            </div>
          </div>
        </Modal>
      )}

      {paymentLinkEdit && (
        <Modal
          title={`Opciones de pago · ${paymentLinkEdit.reservation}`}
          subtitle="Enlaces guardados para esta reserva. Si quedan vacíos, se usarán los valores por defecto."
          onClose={() => !editPending && setPaymentLinkEdit(null)}
        >
          <form className="modal-form" onSubmit={savePaymentLinks}>
            <label htmlFor="edit-payment-market">Mercado
              <select
                id="edit-payment-market"
                value={editMarket}
                onChange={(event) => setEditMarket(event.target.value as PaymentMarket)}
                disabled={editPending}
              >
                <option value="colombia">Colombia</option>
                <option value="usa">Estados Unidos</option>
                <option value="europa">Europa</option>
              </select>
            </label>
            <label htmlFor="edit-wetravel-link">Enlace individual de WeTravel
              <input id="edit-wetravel-link" type="url" value={editWeTravelLink} onChange={(event) => setEditWeTravelLink(event.target.value)} placeholder="https://" disabled={editPending} />
            </label>
            <label htmlFor="edit-binance-link">Enlace individual de Binance Pay
              <input id="edit-binance-link" type="url" value={editBinancePayLink} onChange={(event) => setEditBinancePayLink(event.target.value)} placeholder="https://" disabled={editPending} />
            </label>
            <label htmlFor="edit-handypay-link">Enlace individual de HandyPay
              <input id="edit-handypay-link" type="url" value={editHandyPayLink} onChange={(event) => setEditHandyPayLink(event.target.value)} placeholder="https://" disabled={editPending} />
            </label>
            <label htmlFor="edit-pagadito-link">Enlace individual de Pagadito
              <input id="edit-pagadito-link" type="url" value={editPagaditoLink} onChange={(event) => setEditPagaditoLink(event.target.value)} placeholder="https://" disabled={editPending} />
            </label>
            {editError && <p className="login-error" role="alert">{editError}</p>}
            <div className="modal-actions">
              <button className="button-secondary" type="button" onClick={() => setPaymentLinkEdit(null)} disabled={editPending}>Cancelar</button>
              <button className="button-primary" type="submit" disabled={editPending}>{editPending ? "Guardando..." : "Guardar enlaces"}</button>
            </div>
          </form>
        </Modal>
      )}

      {teamDialogOpen && (
        <Modal
          title="Invitar miembro"
          subtitle="Asigna un rol y, si aplica, una agencia."
          onClose={() => !teamActionPending && setTeamDialogOpen(false)}
        >
          <form className="modal-form" onSubmit={inviteMember}>
            <label htmlFor="invite-email">Correo electrónico
              <input id="invite-email" type="email" value={inviteEmail} onChange={(event) => setInviteEmail(event.target.value)} required disabled={teamActionPending} />
            </label>
            <label htmlFor="invite-role">Rol
              <select id="invite-role" value={inviteRole} onChange={(event) => setInviteRole(event.target.value as TeamRole)} disabled={teamActionPending}>
                <option value="agency_employee">Empleado de agencia</option>
                <option value="agency_owner">Dueño de agencia</option>
                <option value="matrix_admin">Administrador Matriz</option>
              </select>
            </label>
            {inviteRole !== "matrix_admin" && (
              <label htmlFor="invite-agency">Agencia
                <select id="invite-agency" value={inviteAgencyId} onChange={(event) => setInviteAgencyId(event.target.value)} required disabled={teamActionPending || !selectableAgencies.length}>
                  <option value="">Selecciona una agencia</option>
                  {selectableAgencies.map((agency) => <option key={agency.id} value={agency.id}>{agency.name}</option>)}
                </select>
              </label>
            )}
            <p className="matrix-readonly-note">El proyecto aún no incluye un servicio de invitaciones seguro. El formulario no creará cuentas ni enviará correos hasta que exista una Edge Function/RPC autorizada.</p>
            {teamActionError && <p className="login-error" role="alert">{teamActionError}</p>}
            <div className="modal-actions"><button className="button-secondary" type="button" onClick={() => setTeamDialogOpen(false)} disabled={teamActionPending}>Cerrar</button><button className="button-primary" type="submit" disabled={teamActionPending || (inviteRole !== "matrix_admin" && !selectableAgencies.length)}>{teamActionPending ? "Validando..." : "Comprobar disponibilidad"}</button></div>
          </form>
        </Modal>
      )}

      {editingTeamMember && (
        <Modal
          title={`Gestionar · ${editingTeamMember.fullName?.trim() || editingTeamMember.email || "Miembro"}`}
          subtitle="Los cambios se intentan con tu sesión y están protegidos por RLS."
          onClose={() => !teamActionPending && setEditingTeamMember(null)}
        >
          <form className="modal-form" onSubmit={saveTeamMember}>
            <label htmlFor="member-role">Rol
              <select id="member-role" value={memberRole} onChange={(event) => setMemberRole(event.target.value as TeamRole)} disabled={teamActionPending}>
                <option value="agency_employee">Empleado de agencia</option>
                <option value="agency_owner">Dueño de agencia</option>
                <option value="matrix_admin">Administrador Matriz</option>
              </select>
            </label>
            {memberRole !== "matrix_admin" && (
              <label htmlFor="member-agency">Agencia
                <select id="member-agency" value={memberAgencyId} onChange={(event) => setMemberAgencyId(event.target.value)} required disabled={teamActionPending}>
                  <option value="">Selecciona una agencia activa</option>
                  {selectableAgencies.map((agency) => <option key={agency.id} value={agency.id}>{agency.name}</option>)}
                </select>
              </label>
            )}
            <label className="checkbox-field"><input type="checkbox" checked={memberActive} onChange={(event) => setMemberActive(event.target.checked)} disabled={teamActionPending} /> Perfil activo</label>
            {teamActionError && <p className="login-error" role="alert">{teamActionError}</p>}
            <div className="modal-actions"><button className="button-secondary" type="button" onClick={() => setEditingTeamMember(null)} disabled={teamActionPending}>Cancelar</button><button className="button-primary" type="submit" disabled={teamActionPending}>{teamActionPending ? "Guardando..." : "Guardar cambios"}</button></div>
          </form>
        </Modal>
      )}

      {paymentDetail && (
        <Modal
          title={`Detalle del cobro · ${paymentDetail.reservation}`}
          subtitle="Vista administrativa sin datos de contacto ni desglose de comisión."
          onClose={() => setPaymentDetail(null)}
        >
          <dl className="payment-detail-list">
            <div><dt>Estado</dt><dd>{paymentDetail.status}</dd></div>
            <div><dt>Importe</dt><dd>{formatPaymentCurrency(paymentDetail.amount, paymentDetail.currency)}</dd></div>
            <div><dt>Mercado</dt><dd>{paymentDetail.market ?? "No especificado"}</dd></div>
            <div><dt>Fecha de creación</dt><dd>{paymentDetail.date}</dd></div>
            <div><dt>Referencia</dt><dd>{paymentDetail.reservation}</dd></div>
          </dl>
          <div className="modal-actions"><button className="button-secondary" type="button" onClick={() => void copyPublicLink(paymentDetail)}><Icon name="copy" size={14} />Copiar enlace público</button><button className="button-primary" type="button" onClick={() => setPaymentDetail(null)}>Cerrar</button></div>
        </Modal>
      )}

      {profileDialogOpen && (
        <Modal
          title="Mi perfil"
          subtitle="Perfil consultado con la sesión actual."
          onClose={() => setProfileDialogOpen(false)}
        >
          <dl className="payment-detail-list">
            <div><dt>Nombre</dt><dd>{administratorName}</dd></div>
            <div><dt>Correo</dt><dd>{profile.email ?? "No disponible"}</dd></div>
            <div><dt>Vista</dt><dd>{roleLabels[role]}</dd></div>
          </dl>
          <p className="matrix-readonly-note">El perfil se muestra en solo lectura porque no hay un permiso de actualización confirmado.</p>
          <div className="profile-dialog-actions"><LogoutButton /><button className="button-primary" type="button" onClick={() => setProfileDialogOpen(false)}>Cerrar</button></div>
        </Modal>
      )}

      {notice && <div role="status" className="toast"><span className="toast-check"><Icon name="check" size={15} /></span>{notice}</div>}
    </div>
  );
}

function AdminView({
  agencies,
  allAgencies,
  query,
  setQuery,
  onCreate,
  onEditAgency,
  onDeactivateAgency,
  agencyActionPending,
  agencyActionError,
  section,
  administratorName,
  summary,
  teamMembers,
  teamAccessError,
  recentPayments,
  managedPayments,
  managedPaymentCount,
  paymentPageOffset,
  paymentPagePending,
  paymentPageError,
  onPaymentPageChange,
  onEditPayment,
  paymentFilters,
  onPaymentFilterChange,
  onDuplicatePayment,
  duplicatePendingId,
  onCopyPublicLink,
  onViewPayment,
  onExportPayments,
  onExportSummary,
  exportPending,
  exportError,
  agencyStatusFilter,
  onAgencyStatusFilterChange,
  logoUrls,
  logoError,
  onSaveBrandLogo,
  onUploadAgencyLogo,
  onInviteMember,
  onEditTeamMember,
  teamActionError,
}: {
  agencies: Agency[];
  allAgencies: Agency[];
  query: string;
  setQuery: (value: string) => void;
  onCreate: () => void;
  onEditAgency: (agency: Agency) => void;
  onDeactivateAgency: (agency: Agency) => void;
  agencyActionPending: boolean;
  agencyActionError: string;
  section: string;
  administratorName: string;
  summary: MatrixSummary;
  teamMembers: MatrixTeamMember[];
  teamAccessError: string | null;
  recentPayments: Payment[];
  managedPayments: Payment[];
  managedPaymentCount: number;
  paymentPageOffset: number;
  paymentPagePending: boolean;
  paymentPageError: string;
  onPaymentPageChange: (offset: number) => void;
  onEditPayment: (payment: Payment) => void;
  paymentFilters: PaymentLinkFilters;
  onPaymentFilterChange: (
    key: "status" | "currency" | "market",
    value: string,
  ) => void;
  onDuplicatePayment: (payment: Payment) => void;
  duplicatePendingId: string;
  onCopyPublicLink: (payment: Payment) => void;
  onViewPayment: (payment: Payment) => void;
  onExportPayments: () => void;
  onExportSummary: () => void;
  exportPending: boolean;
  exportError: string;
  agencyStatusFilter: "all" | "active" | "inactive";
  onAgencyStatusFilterChange: (value: "all" | "active" | "inactive") => void;
  logoUrls: Record<string, string>;
  logoError: string;
  onSaveBrandLogo: (key: string, value: string) => boolean;
  onUploadAgencyLogo: (
    agencyId: string,
    file: File,
  ) => Promise<UploadAgencyLogoResult>;
  onInviteMember: () => void;
  onEditTeamMember: (member: MatrixTeamMember) => void;
  teamActionError: string;
}) {
  if (section === "Equipo") {
    return (
      <MatrixTeamView
        members={teamMembers}
        loadError={teamAccessError}
        onInvite={onInviteMember}
        onEditMember={onEditTeamMember}
        actionError={teamActionError}
      />
    );
  }

  if (section === "Configuración") {
    return (
      <MatrixSettingsView
        agencies={allAgencies}
        logoUrls={logoUrls}
        logoError={logoError}
        onSaveBrandLogo={onSaveBrandLogo}
        onUploadAgencyLogo={onUploadAgencyLogo}
      />
    );
  }

  if (section === "Cobros") {
    return (
      <PaymentLinksAdminView
        payments={managedPayments}
        count={managedPaymentCount}
        offset={paymentPageOffset}
        pending={paymentPagePending}
        error={paymentPageError}
        onPageChange={onPaymentPageChange}
        onEditPayment={onEditPayment}
        filters={paymentFilters}
        onFilterChange={onPaymentFilterChange}
        onDuplicate={onDuplicatePayment}
        duplicatePendingId={duplicatePendingId}
        onCopyPublicLink={onCopyPublicLink}
        onView={onViewPayment}
        onExport={onExportPayments}
        exportPending={exportPending}
        exportError={exportError}
      />
    );
  }

  if (section === "Agencias") {
    return (
      <AgencyManagementView
        agencies={agencies}
        allAgencies={allAgencies}
        summary={summary}
        query={query}
        setQuery={setQuery}
        onCreate={onCreate}
        onEditAgency={onEditAgency}
        onDeactivateAgency={onDeactivateAgency}
        actionPending={agencyActionPending}
        actionError={agencyActionError}
        statusFilter={agencyStatusFilter}
        onStatusFilterChange={onAgencyStatusFilterChange}
        logoUrls={logoUrls}
      />
    );
  }

  return (
    <>
      <div className="page-heading">
        <div><div className="eyebrow"><span className="eyebrow-dot" />PANEL MATRIZ</div><h1>Hola, {administratorName.split(/\s+/)[0]}</h1><p>Actividad real consultada desde Supabase y limitada por tus permisos.</p></div>
        <button className="button-secondary" type="button" onClick={onExportSummary}><Icon name="download" size={15} />Exportar resumen CSV</button>
      </div>
      <div className="stats-grid stats-four">
        <StatCard label="Agencias" value={String(summary.agencyCount)} note="Registros visibles por RLS" icon="building" />
        <StatCard label="Links" value={String(summary.linkCount)} note="Todos los estados" icon="link" tone="lavender" />
        <StatCard label="Pendientes" value={String(summary.pendingCount)} note="Links por cobrar" icon="clock" tone="peach" />
        <StatCard label="Pagados" value={String(summary.paidCount)} note="Links cobrados" icon="check" />
      </div>

      <section className="currency-summary-grid" aria-label="Totales separados por moneda">
        {(["USD", "DOP", "EUR"] as PaymentCurrency[]).map((currency) => {
          const totals = summary.currencies[currency];
          return (
            <article className="panel currency-summary-card" key={currency}>
              <div className="currency-summary-heading">
                <h2>{currency}{currency === "EUR" ? " · €" : currency === "USD" ? " · US$" : " · RD$"}</h2>
                <span>Resumen por moneda</span>
              </div>
              <dl>
                <div><dt>Pendiente ({totals.pendingCount})</dt><dd>{formatPaymentCurrency(totals.pendingAmount, currency)}</dd></div>
                <div><dt>Pagado ({totals.paidCount})</dt><dd>{formatPaymentCurrency(totals.paidAmount, currency)}</dd></div>
                <div><dt>Comisión IntegratPay</dt><dd>{formatPaymentCurrency(totals.commissionAmount, currency)}</dd></div>
                <div><dt>Neto para agencias</dt><dd>{formatPaymentCurrency(totals.netAgencyAmount, currency)}</dd></div>
              </dl>
              <p>Comisión y neto sumados de enlaces pagados.</p>
            </article>
          );
        })}
      </section>

      <section className="panel matrix-recent-panel">
        <div className="panel-header">
          <div><h2>Actividad reciente <span className="count-pill">{Math.min(recentPayments.length, 6)}</span></h2><p>Últimos enlaces consultados, según las políticas RLS.</p></div>
        </div>
        {recentPayments.length ? (
          <div className="matrix-recent-list">
            {recentPayments.slice(0, 6).map((payment) => (
              <div className="matrix-recent-row" key={payment.id}>
                <span className="reservation-icon"><Icon name="link" size={15} /></span>
                <span className="matrix-recent-description"><strong>{payment.tourist}</strong><small>{payment.reservation} · {payment.date}</small></span>
                <span className={`payment-status ${payment.status === "Pagado" ? "status-paid" : "status-pending"}`}>{payment.status}</span>
                <strong className="matrix-recent-amount">{formatPaymentCurrency(payment.amount, payment.currency)}</strong>
              </div>
            ))}
          </div>
        ) : (
          <p className="matrix-empty-state">Todavía no hay enlaces visibles para esta cuenta.</p>
        )}
      </section>
    </>
  );
}

function PaymentLinksAdminView({
  payments,
  count,
  offset,
  pending,
  error,
  onPageChange,
  onEditPayment,
  filters,
  onFilterChange,
  onDuplicate,
  duplicatePendingId,
  onCopyPublicLink,
  onView,
  onExport,
  exportPending,
  exportError,
}: {
  payments: Payment[];
  count: number;
  offset: number;
  pending: boolean;
  error: string;
  onPageChange: (offset: number) => void;
  onEditPayment: (payment: Payment) => void;
  filters: PaymentLinkFilters;
  onFilterChange: (
    key: "status" | "currency" | "market",
    value: string,
  ) => void;
  onDuplicate: (payment: Payment) => void;
  duplicatePendingId: string;
  onCopyPublicLink: (payment: Payment) => void;
  onView: (payment: Payment) => void;
  onExport: () => void;
  exportPending: boolean;
  exportError: string;
}) {
  return (
    <>
      <div className="page-heading">
        <div><div className="eyebrow"><span className="eyebrow-dot" />PANEL MATRIZ</div><h1>Enlaces de pago</h1><p>Edita los métodos disponibles para cada reserva.</p></div>
        <button className="button-secondary" type="button" onClick={onExport} disabled={exportPending}>
          <Icon name="download" size={15} />{exportPending ? "Preparando CSV..." : "Exportar cobros CSV"}
        </button>
      </div>
      <section className="panel agency-panel">
        <div className="panel-header">
          <div><h2>Reservas <span className="count-pill">{count}</span></h2><p>Los campos vacíos utilizan los valores por defecto del servidor.</p></div>
          <div className="filter-controls" aria-label="Filtros de cobros">
            <label>Estado
              <select value={filters.status ?? "all"} onChange={(event) => onFilterChange("status", event.target.value)}>
                <option value="all">Todos</option>
                <option value="pending">Pendiente</option>
                <option value="draft">Borrador</option>
                <option value="paid">Pagado</option>
                <option value="expired">Vencido</option>
                <option value="cancelled">Cancelado</option>
                <option value="refunded">Reembolsado</option>
              </select>
            </label>
            <label>Moneda
              <select value={filters.currency ?? "all"} onChange={(event) => onFilterChange("currency", event.target.value)}>
                <option value="all">Todas</option>
                <option value="USD">USD</option>
                <option value="DOP">DOP</option>
                <option value="EUR">EUR</option>
              </select>
            </label>
            <label>Mercado
              <select value={filters.market ?? "all"} onChange={(event) => onFilterChange("market", event.target.value)}>
                <option value="all">Todos</option>
                <option value="colombia">Colombia</option>
                <option value="usa">EE. UU.</option>
                <option value="europa">Europa</option>
              </select>
            </label>
          </div>
        </div>
        <div className="agency-table-wrap">
          <table className="agency-table payment-admin-table">
            <thead><tr><th>RESERVA</th><th>CLIENTE</th><th>MERCADO</th><th>MÉTODOS PERSONALIZADOS</th><th>ESTADO</th><th>ACCIONES</th></tr></thead>
            <tbody>
              {payments.map((payment) => {
                const configuredMethods = [
                  payment.wetravelLink && "WeTravel",
                  payment.binancePayLink && "Binance Pay",
                  payment.handyPayLink && "HandyPay",
                  payment.pagaditoLink && "Pagadito",
                ].filter(Boolean);
                return (
                  <tr key={payment.id}>
                    <td><strong>{payment.reservation}</strong><small className="admin-reservation-id">{payment.id}</small></td>
                    <td>{payment.tourist}</td>
                    <td>{payment.market ?? "usa"}</td>
                    <td>{configuredMethods.length ? configuredMethods.join(", ") : "Usa valores por defecto"}</td>
                    <td><span className={`payment-status ${payment.status === "Pagado" ? "status-paid" : "status-pending"}`}><span />{payment.status}</span></td>
                    <td>
                      <div className="quick-actions">
                        <button className="button-secondary" type="button" onClick={() => onCopyPublicLink(payment)} aria-label={`Copiar enlace público ${payment.reservation}`} title="Copiar enlace público"><Icon name="copy" size={14} /></button>
                        <button className="button-secondary" type="button" onClick={() => onDuplicate(payment)} disabled={duplicatePendingId === payment.id} aria-label={`Duplicar ${payment.reservation}`} title="Duplicar">{duplicatePendingId === payment.id ? "…" : <Icon name="plus" size={14} />}</button>
                        <button className="button-secondary" type="button" onClick={() => onView(payment)} aria-label={`Ver detalle ${payment.reservation}`} title="Ver detalle"><Icon name="receipt" size={14} /></button>
                        <button className="button-secondary edit-payment-links-button" type="button" onClick={() => onEditPayment(payment)}>Editar</button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {!payments.length && <tr><td className="empty-table" colSpan={6}>No hay enlaces visibles en esta cuenta.</td></tr>}
            </tbody>
          </table>
        </div>
        {error && <p className="data-load-error" role="alert">{error}</p>}
        {exportError && <p className="data-load-error" role="alert">{exportError}</p>}
        <div className="table-footer payment-admin-pagination">
          <span>
            {count
              ? `Mostrando ${offset + 1}–${Math.min(offset + payments.length, count)} de ${count}`
              : "No hay enlaces de pago"}
          </span>
          <div>
            <button
              className="button-secondary"
              type="button"
              onClick={() => onPageChange(Math.max(0, offset - paymentManagementPageSize))}
              disabled={pending || offset === 0}
            >
              Anteriores
            </button>
            <button
              className="button-secondary"
              type="button"
              onClick={() => onPageChange(offset + paymentManagementPageSize)}
              disabled={pending || offset + payments.length >= count}
            >
              {pending ? "Cargando..." : "Siguientes"}
            </button>
          </div>
        </div>
      </section>
    </>
  );
}

function AgencyManagementView({
  agencies,
  allAgencies,
  summary,
  query,
  setQuery,
  onCreate,
  onEditAgency,
  onDeactivateAgency,
  actionPending,
  actionError,
  statusFilter,
  onStatusFilterChange,
  logoUrls,
}: {
  agencies: Agency[];
  allAgencies: Agency[];
  summary: MatrixSummary;
  query: string;
  setQuery: (value: string) => void;
  onCreate: () => void;
  onEditAgency: (agency: Agency) => void;
  onDeactivateAgency: (agency: Agency) => void;
  actionPending: boolean;
  actionError: string;
  statusFilter: "all" | "active" | "inactive";
  onStatusFilterChange: (value: "all" | "active" | "inactive") => void;
  logoUrls: Record<string, string>;
}) {
  return (
    <>
      <div className="page-heading">
        <div><div className="eyebrow"><span className="eyebrow-dot" />PANEL MATRIZ</div><h1>Agencias registradas</h1><p>Agencias visibles bajo la sesión actual y las políticas RLS.</p></div>
        <button className="button-primary" type="button" onClick={onCreate}><Icon name="plus" size={17} />Crear agencia</button>
      </div>
      <section className="panel agency-panel">
        <div className="panel-header">
          <div><h2>Agencias <span className="count-pill">{allAgencies.length}</span></h2><p>Comisiones y volúmenes separados por moneda.</p></div>
          <div className="panel-tools">
            <label className="search-box"><Icon name="search" size={16} /><input aria-label="Buscar agencia" placeholder="Buscar agencia..." value={query} onChange={(event) => setQuery(event.target.value)} />{query && <button type="button" aria-label="Limpiar búsqueda" onClick={() => setQuery("")}><Icon name="close" size={14} /></button>}</label>
            <label className="compact-filter">Estado
              <select aria-label="Filtrar agencias por estado" value={statusFilter} onChange={(event) => onStatusFilterChange(event.target.value as "all" | "active" | "inactive")}>
                <option value="all">Todos</option><option value="active">Activas</option><option value="inactive">Suspendidas</option>
              </select>
            </label>
          </div>
        </div>
        {actionError && <p className="data-load-error agency-action-error" role="alert">{actionError}</p>}
        <div className="agency-table-wrap">
          <table className="agency-table">
            <thead><tr><th>AGENCIA</th><th>VOLUMEN PAGADO POR MONEDA</th><th>COMISIÓN POR MONEDA</th><th>ESTADO</th><th>ACCIONES</th></tr></thead>
            <tbody>
              {agencies.map((agency) => {
                const paidByCurrency = summary.paidByAgency[agency.id] ?? {};
                const paidAmounts = (["USD", "DOP", "EUR"] as PaymentCurrency[])
                  .filter((currency) => (paidByCurrency[currency]?.amount ?? 0) > 0)
                  .map((currency) => formatPaymentCurrency(paidByCurrency[currency]?.amount ?? 0, currency));
                const commissions = (["USD", "DOP", "EUR"] as PaymentCurrency[])
                  .filter((currency) => (paidByCurrency[currency]?.commission ?? 0) > 0)
                  .map((currency) => formatPaymentCurrency(paidByCurrency[currency]?.commission ?? 0, currency));
                return (
                  <tr key={agency.id}>
                    <td><div className="agency-cell"><AgencyLogo logoUrl={agency.logoUrl ?? logoUrls[agency.id] ?? null} alt={`Logo de ${agency.name}`} /><span><strong>{agency.name}</strong><small>{agency.commission}% de comisión</small></span></div></td>
                    <td className="money-cell">{paidAmounts.length ? paidAmounts.join(" · ") : "—"}</td>
                    <td className="commission-cell">{commissions.length ? commissions.join(" · ") : "—"}</td>
                    <td><span className={agency.active ? "active-text" : "inactive-text"}>{agency.active ? "Activa" : "Suspendida"}</span></td>
                    <td>
                      <div className="agency-row-actions">
                        <button className="agency-edit-button" type="button" onClick={() => onEditAgency(agency)} disabled={actionPending}>Editar</button>
                        <button className="agency-deactivate-button" type="button" onClick={() => onDeactivateAgency(agency)} disabled={actionPending || !agency.active}>
                          {agency.active ? "Eliminar / Desactivar" : "Inactiva"}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {agencies.length === 0 && <tr><td className="empty-table" colSpan={5}>No hay agencias que coincidan con estos filtros.</td></tr>}
            </tbody>
          </table>
        </div>
        <div className="table-footer"><span>Mostrando <strong>{agencies.length}</strong> de <strong>{allAgencies.length}</strong> agencias visibles</span></div>
      </section>
      <p className="matrix-readonly-note">Los cambios se guardan con la sesión de administrador y quedan sujetos a las políticas RLS; si no tienes permiso, se mostrará el error y no se simulará el guardado.</p>
    </>
  );
}

function MatrixTeamView({
  members,
  loadError,
  onInvite,
  onEditMember,
  actionError,
}: {
  members: MatrixTeamMember[];
  loadError: string | null;
  onInvite: () => void;
  onEditMember: (member: MatrixTeamMember) => void;
  actionError: string;
}) {
  return (
    <>
      <div className="page-heading">
        <div><div className="eyebrow"><span className="eyebrow-dot" />PANEL MATRIZ</div><h1>Equipo matriz</h1><p>Perfiles visibles con la sesión actual y sujetos a RLS.</p></div>
        <button className="button-primary" type="button" onClick={onInvite}><Icon name="plus" size={15} />Invitar miembro</button>
      </div>
      {loadError && <p className="data-load-error" role="alert">No se pudo consultar el equipo: {loadError}</p>}
      {actionError && !loadError && <p className="data-load-error" role="alert">{actionError}</p>}
      <section className="panel agency-panel">
        <div className="panel-header"><div><h2>Perfiles visibles <span className="count-pill">{members.length}</span></h2><p>No se omiten ni se simulan perfiles si RLS no permite leerlos.</p></div></div>
        <div className="agency-table-wrap">
          <table className="agency-table matrix-team-table">
            <thead><tr><th>MIEMBRO</th><th>CORREO</th><th>ROL</th><th>AGENCIA</th><th>ESTADO</th><th>GESTIÓN</th></tr></thead>
            <tbody>
              {members.map((member) => (
                <tr key={member.id}>
                  <td className="matrix-team-name">{member.fullName?.trim() || "Nombre no registrado"}</td>
                  <td>{member.email || "No registrado"}</td>
                  <td>{matrixRoleLabel(member.role)}</td>
                  <td>{member.agencyName || "Agencia no disponible por RLS"}</td>
                  <td><span className={member.active ? "active-text" : "inactive-text"}>{member.active ? "Activo" : "Inactivo"}</span></td>
                  <td><button className="button-secondary" type="button" onClick={() => onEditMember(member)}>Gestionar</button></td>
                </tr>
              ))}
              {!members.length && !loadError && <tr><td className="empty-table" colSpan={6}>No hay perfiles visibles mediante las políticas actuales.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>
      <p className="matrix-readonly-note">Perfiles y agencias se consultan con la sesión SSR y RLS. La gestión de roles intenta actualizar con la sesión actual; si RLS lo impide, se informa sin omitir políticas. Las invitaciones requieren una Edge Function o RPC segura.</p>
    </>
  );
}

function matrixRoleLabel(role: string) {
  if (role === "matrix_admin") return "Administrador Matriz";
  if (role === "agency_owner") return "Dueño de Agencia";
  if (role === "agency_employee") return "Empleado de Agencia";
  return role;
}

function MatrixSettingsView({
  agencies,
  logoUrls,
  logoError,
  onSaveBrandLogo,
  onUploadAgencyLogo,
}: {
  agencies: Agency[];
  logoUrls: Record<string, string>;
  logoError: string;
  onSaveBrandLogo: (key: string, value: string) => boolean;
  onUploadAgencyLogo: (
    agencyId: string,
    file: File,
  ) => Promise<UploadAgencyLogoResult>;
}) {
  return (
    <>
      <div className="page-heading">
        <div><div className="eyebrow"><span className="eyebrow-dot" />PANEL MATRIZ</div><h1>Configuración</h1><p>Datos actuales de la plataforma, en modo de solo lectura.</p></div>
      </div>
      <section className="stats-grid stats-three matrix-platform-grid">
        <article className="panel matrix-platform-card"><span>PLATAFORMA</span><strong>IntegratPay</strong><small>Matriz IntegratCore</small></article>
        <article className="panel matrix-platform-card"><span>MONEDAS EN LA APLICACIÓN</span><strong>USD · DOP · EUR (€)</strong><small>EUR requiere ampliar el CHECK de currency en Supabase</small></article>
        <article className="panel matrix-platform-card"><span>PASARELA CON TARJETA</span><strong>Próximamente</strong><small>No se procesa ningún pago desde esta vista</small></article>
      </section>
      <section className="panel agency-panel">
        <div className="panel-header"><div><h2>Configuración por agencia <span className="count-pill">{agencies.length}</span></h2><p>Comisión y estado leídos de public.agencies.</p></div></div>
        <div className="agency-table-wrap">
          <table className="agency-table">
            <thead><tr><th>AGENCIA</th><th>COMISIÓN ACTUAL</th><th>ESTADO</th><th>EDICIÓN</th></tr></thead>
            <tbody>
              {agencies.map((agency) => (
                <tr key={agency.id}>
                  <td className="matrix-team-name">{agency.name}</td>
                  <td>{agency.commission.toFixed(2)}%</td>
                  <td><span className={agency.active ? "active-text" : "inactive-text"}>{agency.active ? "Activa" : "Suspendida"}</span></td>
                  <td><span className="readonly-tag">Solo lectura</span></td>
                </tr>
              ))}
              {!agencies.length && <tr><td className="empty-table" colSpan={4}>No hay agencias visibles o no se pudieron cargar.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>
      <p className="matrix-readonly-note">Los campos se consultan desde Supabase. No se ofrece edición porque no hay un permiso UPDATE confirmado por el RLS disponible en el proyecto.</p>
      <section className="panel branding-settings-panel">
        <div className="panel-header"><div><h2>Marca y logotipos</h2><p>El logo de IntegratCore se guarda en este navegador; los logos oficiales de agencia se guardan en Supabase Storage.</p></div></div>
        <div className="branding-editors">
          <BrandLogoEditor
            title="Espacio IntegratCore"
            description="Se usa el isotipo actual cuando no hay logo válido."
            value={logoUrls.workspace ?? ""}
            onSave={(value) => onSaveBrandLogo("workspace", value)}
          />
          {agencies.map((agency) => (
            <AgencyLogoUpload
              key={agency.id}
              agencyId={agency.id}
              title={agency.name}
              description="Logo oficial de esta agencia."
              value={agency.logoUrl ?? logoUrls[agency.id] ?? null}
              onUpload={onUploadAgencyLogo}
            />
          ))}
          {!agencies.length && <p className="matrix-readonly-note">No hay agencias visibles para configurar un logotipo.</p>}
          {logoError && <p className="data-load-error" role="alert">{logoError}</p>}
        </div>
      </section>
    </>
  );
}

function AgencyLogoUpload({
  agencyId,
  title,
  description,
  value,
  onUpload,
}: {
  agencyId: string;
  title: string;
  description: string;
  value: string | null;
  onUpload: (
    agencyId: string,
    file: File,
  ) => Promise<UploadAgencyLogoResult>;
}) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);
  const previewObjectUrl = useRef("");

  useEffect(() => {
    return () => {
      if (previewObjectUrl.current) {
        URL.revokeObjectURL(previewObjectUrl.current);
      }
    };
  }, []);

  function clearPreview() {
    if (previewObjectUrl.current) {
      URL.revokeObjectURL(previewObjectUrl.current);
      previewObjectUrl.current = "";
    }
    setPreviewUrl("");
  }

  function selectFile(file: File | undefined) {
    setError("");
    setFeedback("");
    clearPreview();
    if (!file) {
      setSelectedFile(null);
      return;
    }
    if (file.size === 0 || file.size > 2 * 1024 * 1024) {
      setError("La imagen debe pesar más de 0 y no superar 2 MB.");
      setSelectedFile(null);
      if (fileInput.current) fileInput.current.value = "";
      return;
    }
    if (
      file.type &&
      file.type !== "application/octet-stream" &&
      !file.type.startsWith("image/")
    ) {
      setError("Selecciona un archivo de imagen.");
      setSelectedFile(null);
      if (fileInput.current) fileInput.current.value = "";
      return;
    }
    setSelectedFile(file);
    previewObjectUrl.current = URL.createObjectURL(file);
    setPreviewUrl(previewObjectUrl.current);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedFile) {
      setError("Selecciona una imagen antes de subirla.");
      return;
    }
    setPending(true);
    setError("");
    setFeedback("");
    try {
      const result = await onUpload(agencyId, selectedFile);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setSelectedFile(null);
      clearPreview();
      if (fileInput.current) fileInput.current.value = "";
      setFeedback("Logotipo subido y guardado en la agencia.");
    } catch (uploadError) {
      setError(
        uploadError instanceof Error
          ? uploadError.message
          : "No se pudo subir el logotipo de la agencia.",
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <form className="branding-editor agency-logo-upload" onSubmit={submit}>
      <div><strong>{title}</strong><small>{description}</small></div>
      <div className="branding-logo-preview">
        {previewUrl ? (
          <span className="agency-brand-logo">
            <Image
              src={previewUrl}
              alt={`Vista previa del logo de ${title}`}
              width={38}
              height={38}
              unoptimized
            />
          </span>
        ) : (
          <AgencyLogo
            logoUrl={value}
            alt={`Vista previa del logo de ${title}`}
          />
        )}
        <span>
          <strong>{previewUrl ? "Vista previa seleccionada" : "Logo oficial"}</strong>
          <small>PNG, JPG, WebP, GIF o AVIF · máximo 2 MB</small>
        </span>
      </div>
      <label className="agency-logo-file-input">
        <span>Seleccionar imagen</span>
        <input
          ref={fileInput}
          type="file"
          accept="image/*"
          aria-label={`Seleccionar logo de ${title}`}
          onChange={(event) => selectFile(event.currentTarget.files?.[0])}
          disabled={pending}
        />
      </label>
      <div className="branding-editor-actions">
        <button
          className="button-primary"
          type="submit"
          disabled={pending || !selectedFile}
        >
          {pending ? "Subiendo..." : "Subir logo"}
        </button>
      </div>
      {error && <small className="agency-logo-upload-error" role="alert">{error}</small>}
      {feedback && <small className="agency-logo-upload-success" role="status">{feedback}</small>}
    </form>
  );
}

function BrandLogoEditor({
  title,
  description,
  value,
  previewName,
  onSave,
}: {
  title: string;
  description: string;
  value: string;
  previewName?: string;
  onSave: (value: string) => boolean;
}) {
  const [draftState, setDraftState] = useState({ source: value, value });
  const [message, setMessage] = useState("");
  const draft = draftState.source === value ? draftState.value : value;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (onSave(draft)) {
      setMessage(draft.trim() ? "Guardado en este navegador." : "Logotipo eliminado.");
    } else {
      setMessage("");
    }
  }

  return (
    <form className="branding-editor" onSubmit={submit}>
      <div><strong>{title}</strong><small>{description}</small></div>
      {previewName && (
        <div className="branding-logo-preview">
          <AgencyLogo
            logoUrl={draft.trim() || null}
            alt={`Vista previa del logo de ${previewName}`}
          />
          <span><strong>Vista previa</strong><small>Si no hay un logo HTTPS válido, se muestra el isotipo de IntegratPay.</small></span>
        </div>
      )}
      <label>
        <span className="sr-only">URL HTTPS del logotipo para {title}</span>
        <input
          type="url"
          value={draft}
          onChange={(event) => { setDraftState({ source: value, value: event.target.value }); setMessage(""); }}
          placeholder="https://ejemplo.com/logo.png"
        />
      </label>
      <div className="branding-editor-actions">
        <button className="button-secondary" type="submit">Guardar URL</button>
        <button className="text-link" type="button" onClick={() => { setDraftState({ source: value, value: "" }); if (onSave("")) setMessage("Logotipo eliminado."); }}>Quitar</button>
      </div>
      {message && <small role="status">{message}</small>}
    </form>
  );
}

function OwnerAgencySettingsView({
  agency,
  loadError,
  onUploadAgencyLogo,
}: {
  agency: Agency | null;
  loadError: string | null;
  onUploadAgencyLogo: (
    agencyId: string,
    file: File,
  ) => Promise<UploadAgencyLogoResult>;
}) {
  const [copyFeedback, setCopyFeedback] = useState("");
  if (!agency) {
    return (
      <section className="panel owner-settings-unavailable">
        <div className="eyebrow"><span className="eyebrow-dot" />CONFIGURACIÓN DE AGENCIA</div>
        <h1>{loadError ? "No se pudo consultar la agencia" : "El perfil no tiene una agencia asignada"}</h1>
        <p>{loadError ?? "No se muestran datos de otras agencias. La agencia propia solo aparecerá cuando el perfil tenga un agency_id visible bajo RLS."}</p>
      </section>
    );
  }

  const enabledMethods = agency.enabledPaymentMethods ?? [];
  const paymentMethodLabels: Record<string, string> = {
    tilopay: "Tilopay",
    wetravel: "WeTravel",
    handypay: "HandyPay",
    pagadito: "Pagadito",
    binance_pay: "Binance Pay",
    western_union: "Western Union",
  };
  const settlementDetails = agency.settlementDetails?.trim() ?? "";

  async function copySettlementDetails() {
    if (!settlementDetails) return;
    try {
      await navigator.clipboard.writeText(settlementDetails);
      setCopyFeedback("Datos de cobro copiados.");
    } catch {
      setCopyFeedback("No se pudieron copiar los datos de cobro. Revisa los permisos del navegador.");
    }
  }

  return (
    <>
      <div className="page-heading">
        <div><div className="eyebrow"><span className="eyebrow-dot" />CONFIGURACIÓN DE AGENCIA</div><h1>{agency.name}</h1><p>Datos de tu agencia consultados bajo tu sesión y las políticas RLS.</p></div>
      </div>
      <section className="panel owner-settings-card">
        <dl>
          <div><dt>Nombre comercial</dt><dd>{agency.name}</dd></div>
          <div><dt>Comisión de plataforma</dt><dd>{agency.commission.toFixed(2)}%</dd></div>
          <div><dt>Estado</dt><dd><span className={agency.active ? "active-text" : "inactive-text"}>{agency.active ? "Activa" : "Suspendida"}</span></dd></div>
        </dl>
        <p className="matrix-readonly-note">Solo un administrador matriz puede cambiar la comisión o el estado de la agencia.</p>
      </section>
      <section className="panel owner-settings-card">
        <AgencyLogoUpload
          agencyId={agency.id}
          title={`Logo de ${agency.name}`}
          description="Puedes actualizar el logo oficial de tu propia agencia."
          value={agency.logoUrl ?? null}
          onUpload={onUploadAgencyLogo}
        />
      </section>
      <section className="panel owner-settings-card owner-settlement-card">
        <div className="panel-header">
          <div><h2>Datos para recibir cobros</h2><p>Información de cobro registrada para tu agencia.</p></div>
        </div>
        <dl>
          <div>
            <dt>Métodos habilitados</dt>
            <dd>
              {enabledMethods.length
                ? enabledMethods.map((method) => paymentMethodLabels[method] ?? method).join(", ")
                : "No hay métodos habilitados"}
            </dd>
          </div>
        </dl>
        {enabledMethods.includes("western_union") && (
          <p className="matrix-readonly-note">Western Union está habilitado para esta agencia.</p>
        )}
        <div className="settlement-details">
          <strong>Instrucciones de pago y liquidación</strong>
          {settlementDetails ? (
            <pre>{settlementDetails}</pre>
          ) : (
            <p>No hay datos de cobro registrados para esta agencia.</p>
          )}
          <button
            className="button-secondary"
            type="button"
            onClick={() => void copySettlementDetails()}
            disabled={!settlementDetails}
          >
            <Icon name="copy" size={14} />Copiar datos de cobro
          </button>
          {copyFeedback && <small role="status">{copyFeedback}</small>}
        </div>
        <p className="matrix-readonly-note">Puedes actualizar el logotipo de tu agencia. El color, la comisión y el estado solo los puede cambiar el administrador matriz.</p>
      </section>
    </>
  );
}

function OwnerView({
  agencyName,
  agencyColor,
  profileFullName,
  agencyLogoUrl,
  onUploadAgencyLogo,
  payments,
  summary,
  profileAgencySetting,
  profileAgencyConfigError,
  onCopyLink,
  onCancelPayment,
  cancelPendingId,
  cancelError,
  section,
}: {
  agencyName: string;
  agencyColor: string;
  profileFullName: string | null;
  agencyLogoUrl: string | null;
  onUploadAgencyLogo: (
    agencyId: string,
    file: File,
  ) => Promise<UploadAgencyLogoResult>;
  payments: Payment[];
  summary: MatrixSummary;
  profileAgencySetting: Agency | null;
  profileAgencyConfigError: string | null;
  onCopyLink: (payment: Payment) => void;
  onCancelPayment: (paymentId: string) => void | Promise<void>;
  cancelPendingId: string;
  cancelError: string;
  section: string;
}) {
  if (section === "Configuración") {
    return (
      <OwnerAgencySettingsView
        agency={profileAgencySetting}
        loadError={profileAgencyConfigError}
        onUploadAgencyLogo={onUploadAgencyLogo}
      />
    );
  }

  return (
    <>
      <div className="page-heading">
        <div><div className="eyebrow"><span className="eyebrow-dot" />ESPACIO DE AGENCIA</div><h1>Hola{profileFullName?.trim() ? `, ${profileFullName.trim()}` : ""}</h1><p>Así va el movimiento de tu agencia este mes.</p></div>
        <button className="button-secondary" type="button" onClick={() => window.print()}><Icon name="arrow" size={15} />Descargar resumen</button>
      </div>
      <div className="stats-grid stats-three owner-stats">
        <StatCard label="Cobros recibidos" value={formatSummaryTotals(summary, "paidAmount")} note="Por moneda · enlaces pagados" icon="arrow" />
        <StatCard label="Reservas pagadas" value={String(summary.paidCount)} note="Todos los enlaces de tu agencia" icon="receipt" tone="lavender" />
        <StatCard label="Pendiente de pago" value={formatSummaryTotals(summary, "pendingAmount")} note="Por moneda · enlaces pendientes" icon="clock" tone="peach" />
      </div>
      <div className="owner-grid">
        <section className="panel brand-panel">
          <div className="panel-header"><div><h2>Identidad de tu agencia</h2><p>El logotipo oficial se puede cambiar desde Configuración.</p></div><span className="settings-badge"><Icon name="settings" size={16} /></span></div>
          <div className="profile-form">
            <label className="logo-upload">Logo de agencia<span className="logo-dropzone"><AgencyLogo logoUrl={agencyLogoUrl} alt={`Logo de ${agencyName}`} /><span><strong>{agencyLogoUrl ? "Logo de la agencia" : "Identidad IntegratPay"}</strong><small>{agencyLogoUrl ? "Imagen cargada desde su URL HTTPS." : "Se muestra el isotipo seguro de IntegratPay."}</small></span></span></label>
            <label>Nombre comercial<input value={agencyName} readOnly /></label>
            <label>Color principal<span className="brand-color-field"><input type="color" value={agencyColor} disabled /><span className="color-hex">{agencyColor.toUpperCase()}</span><span className="color-preview" style={{ backgroundColor: agencyColor }} /></span></label>
            <div className="profile-form-footer"><span>Solo lectura: no hay permiso UPDATE confirmado.</span><button className="button-secondary" type="button" disabled>Edición no habilitada</button></div>
          </div>
        </section>
        <section className="panel team-panel">
          <div className="panel-header"><div><h2>Tu equipo</h2><p>La gestión de miembros aún no está habilitada.</p></div></div>
          <p className="matrix-empty-state">No se muestran perfiles de ejemplo. Las invitaciones requieren un endpoint seguro de servidor.</p>
          <button className="invite-button" type="button" disabled>Invitar miembro (próximamente)</button>
        </section>
      </div>
      <section className="panel owner-transactions">
        <div className="panel-header"><div><h2>Cobros recientes</h2><p>Consulta los enlaces de pago de tu agencia.</p></div></div>
        {cancelError && <p className="data-load-error payment-cancel-error" role="alert">{cancelError}</p>}
        <PaymentTable
          payments={payments.slice(0, 4)}
          showDate
          onCopyLink={onCopyLink}
          onCancelPayment={onCancelPayment}
          cancelPendingId={cancelPendingId}
        />
      </section>
    </>
  );
}

function AgencySummaryView({
  agencyName,
  summary,
  recentPayments,
  onCopyLink,
  onCancelPayment,
  cancelPendingId,
  cancelError,
}: {
  agencyName: string;
  summary: MatrixSummary;
  recentPayments: Payment[];
  onCopyLink: (payment: Payment) => void;
  onCancelPayment: (paymentId: string) => void | Promise<void>;
  cancelPendingId: string;
  cancelError: string;
}) {
  return (
    <>
      <div className="page-heading">
        <div><div className="eyebrow"><span className="eyebrow-dot" />ESPACIO DE AGENCIA</div><h1>Resumen · {agencyName}</h1><p>Actividad de tu agencia, calculada solo con sus enlaces de pago.</p></div>
      </div>
      <div className="stats-grid stats-four">
        <StatCard label="Links" value={String(summary.linkCount)} note="Todos los estados" icon="link" tone="lavender" />
        <StatCard label="Pendientes" value={String(summary.pendingCount)} note="Links por cobrar" icon="clock" tone="peach" />
        <StatCard label="Pagados" value={String(summary.paidCount)} note="Links cobrados" icon="check" />
        <StatCard label="Agencia" value={String(summary.agencyCount)} note="Espacio asignado a tu perfil" icon="building" />
      </div>
      <section className="currency-summary-grid" aria-label="Totales de tu agencia separados por moneda">
        {(["USD", "DOP", "EUR"] as PaymentCurrency[]).map((currency) => {
          const totals = summary.currencies[currency];
          return (
            <article className="panel currency-summary-card" key={currency}>
              <div className="currency-summary-heading">
                <h2>{currency}{currency === "EUR" ? " · €" : currency === "USD" ? " · US$" : " · RD$"}</h2>
                <span>Resumen de tu agencia</span>
              </div>
              <dl>
                <div><dt>Pendiente ({totals.pendingCount})</dt><dd>{formatPaymentCurrency(totals.pendingAmount, currency)}</dd></div>
                <div><dt>Pagado ({totals.paidCount})</dt><dd>{formatPaymentCurrency(totals.paidAmount, currency)}</dd></div>
              </dl>
            </article>
          );
        })}
      </section>
      <section className="panel owner-transactions">
        <div className="panel-header"><div><h2>Cobros recientes</h2><p>Últimos enlaces de pago de tu agencia.</p></div></div>
        {cancelError && <p className="data-load-error payment-cancel-error" role="alert">{cancelError}</p>}
        <PaymentTable
          payments={recentPayments.slice(0, 6)}
          showDate
          onCopyLink={onCopyLink}
          onCancelPayment={onCancelPayment}
          cancelPendingId={cancelPendingId}
        />
      </section>
    </>
  );
}

function PaymentTable({
  payments,
  showDate = false,
  onCopyLink,
  onCancelPayment,
  cancelPendingId,
}: {
  payments: Payment[];
  showDate?: boolean;
  onCopyLink: (payment: Payment) => void;
  onCancelPayment: (paymentId: string) => void | Promise<void>;
  cancelPendingId: string;
}) {
  return (
    <div className="agency-table-wrap">
      <table className="agency-table payment-table">
        <thead><tr><th>RESERVA</th><th>TURISTA</th><th>MONTO</th><th>ESTADO</th>{showDate && <th>FECHA</th>}<th /></tr></thead>
        <tbody>{payments.map((payment) => <tr key={payment.id}>
          <td><div className="reservation-cell"><span className="reservation-icon"><Icon name="receipt" size={15} /></span><span><strong>{payment.reservation}</strong><small>{payment.id}</small></span></div></td>
          <td className="tourist-cell">{payment.tourist}</td>
          <td className="money-cell">{formatPaymentCurrency(payment.amount, payment.currency)}</td>
          <td><span className={`payment-status ${payment.status === "Pagado" ? "status-paid" : "status-pending"}`}><span />{payment.status}</span></td>
          {showDate && <td className="date-cell">{payment.date}</td>}
          <td>
            <AgencyPaymentActions
              payment={payment}
              onCopyLink={onCopyLink}
              onCancelPayment={onCancelPayment}
              cancelPending={cancelPendingId === payment.id}
            />
          </td>
        </tr>)}</tbody>
      </table>
    </div>
  );
}

function AgencyPaymentActions({
  payment,
  onCopyLink,
  onCancelPayment,
  cancelPending,
}: {
  payment: Payment;
  onCopyLink: (payment: Payment) => void;
  onCancelPayment: (paymentId: string) => void | Promise<void>;
  cancelPending: boolean;
}) {
  const [confirmCancel, setConfirmCancel] = useState(false);
  const canCancel = ["Pendiente", "Borrador", "Vencido"].includes(
    payment.status,
  );
  const href = payment.link ?? (payment.shortCode ? `/pay/${payment.shortCode}` : null);

  return (
    <details className="agency-payment-menu">
      <summary className="table-more" aria-label={`Opciones del cobro ${payment.reservation}`}>
        <Icon name="more" />
      </summary>
      <div className="agency-payment-menu-items" role="menu">
        <button type="button" role="menuitem" onClick={() => onCopyLink(payment)}>
          <Icon name="copy" size={14} />Copiar link de pago
        </button>
        {href ? (
          <a href={href} target="_blank" rel="noopener noreferrer" role="menuitem">
            <Icon name="arrow" size={14} />Abrir link de pago
          </a>
        ) : (
          <span>Enlace no disponible</span>
        )}
        {canCancel && !confirmCancel && (
          <button type="button" role="menuitem" onClick={() => setConfirmCancel(true)}>
            Cancelar cobro
          </button>
        )}
        {canCancel && confirmCancel && (
          <div className="agency-payment-cancel-confirmation">
            <span>¿Cancelar este cobro?</span>
            <button
              type="button"
              onClick={() => {
                setConfirmCancel(false);
                void onCancelPayment(payment.id);
              }}
              disabled={cancelPending}
            >
              {cancelPending ? "Cancelando..." : "Confirmar"}
            </button>
            <button
              type="button"
              onClick={() => setConfirmCancel(false)}
              disabled={cancelPending}
            >
              Volver
            </button>
          </div>
        )}
        {!canCancel && (
          <span>{payment.status === "Pagado" ? "Pagado · protegido" : payment.status}</span>
        )}
      </div>
    </details>
  );
}

function EmployeeView({
  agencies,
  payments,
  paymentCount,
  paymentOffset,
  paymentPagePending,
  paymentPageError,
  onPaymentPageChange,
  selectedAgencyId,
  selectedAgencyName,
  agencyLogoUrl,
  onUploadAgencyLogo,
  setSelectedAgencyId,
  customerName,
  setCustomerName,
  customerPhone,
  setCustomerPhone,
  customerEmail,
  setCustomerEmail,
  description,
  setDescription,
  reservationNote,
  setReservationNote,
  messageLanguage,
  setMessageLanguage,
  currency,
  setCurrency,
  market,
  setMarket,
  weTravelLink,
  setWeTravelLink,
  handyPayLink,
  setHandyPayLink,
  pagaditoLink,
  setPagaditoLink,
  binancePayLink,
  setBinancePayLink,
  amount,
  setAmount,
  expiresAt,
  setExpiresAt,
  initialStatus,
  setInitialStatus,
  paymentPending,
  paymentError,
  createdPayment,
  createdPaymentContact,
  whatsAppMessageDraft,
  setWhatsAppMessageDraft,
  whatsAppFeedback,
  lastPaymentChannels,
  onRecordPaymentChannel,
  cancelPaymentPendingId,
  cancelPaymentError,
  onCancelPayment,
  appBaseUrl,
  onCreate,
  onCopy,
  onCopyLink,
  onResendWhatsApp,
  section,
}: {
  agencies: Agency[];
  payments: Payment[];
  paymentCount: number;
  paymentOffset: number;
  paymentPagePending: boolean;
  paymentPageError: string;
  onPaymentPageChange: (offset: number) => void;
  selectedAgencyId: string;
  selectedAgencyName: string;
  agencyLogoUrl: string | null;
  onUploadAgencyLogo: (
    agencyId: string,
    file: File,
  ) => Promise<UploadAgencyLogoResult>;
  setSelectedAgencyId: (value: string) => void;
  customerName: string;
  setCustomerName: (value: string) => void;
  customerPhone: string;
  setCustomerPhone: (value: string) => void;
  customerEmail: string;
  setCustomerEmail: (value: string) => void;
  description: string;
  setDescription: (value: string) => void;
  reservationNote: string;
  setReservationNote: (value: string) => void;
  messageLanguage: PaymentMessageLanguage;
  setMessageLanguage: (value: PaymentMessageLanguage) => void;
  currency: PaymentCurrency;
  setCurrency: (value: PaymentCurrency) => void;
  market: PaymentMarket;
  setMarket: (value: PaymentMarket) => void;
  weTravelLink: string;
  setWeTravelLink: (value: string) => void;
  handyPayLink: string;
  setHandyPayLink: (value: string) => void;
  pagaditoLink: string;
  setPagaditoLink: (value: string) => void;
  binancePayLink: string;
  setBinancePayLink: (value: string) => void;
  amount: string;
  setAmount: (value: string) => void;
  expiresAt: string;
  setExpiresAt: (value: string) => void;
  initialStatus: NewPaymentStatus;
  setInitialStatus: (value: NewPaymentStatus) => void;
  paymentPending: boolean;
  paymentError: string;
  createdPayment: Payment | null;
  createdPaymentContact: CreatedPaymentContact | null;
  whatsAppMessageDraft: string;
  setWhatsAppMessageDraft: (value: string) => void;
  whatsAppFeedback: string;
  lastPaymentChannels: Record<string, LastPaymentChannel>;
  onRecordPaymentChannel: (
    paymentId: string,
    channel: PaymentChannel,
    action: PaymentChannelAction,
  ) => void;
  cancelPaymentPendingId: string;
  cancelPaymentError: string;
  onCancelPayment: (paymentId: string) => void | Promise<void>;
  appBaseUrl: string;
  onCreate: (event: FormEvent<HTMLFormElement>) => void | Promise<void>;
  onCopy: (payment: Payment, messageOverride?: string) => void;
  onCopyLink: (payment: Payment) => void;
  onResendWhatsApp: (payment: Payment, messageOverride?: string) => void;
  section: string;
}) {
  const selectedAgency =
    agencies.find((agency) => agency.id === selectedAgencyId) ?? null;
  const employeeAgencyName =
    selectedAgency?.name.trim() || selectedAgencyName.trim() || "Tu agencia";
  const greetingName =
    selectedAgency?.contactPerson?.trim() || employeeAgencyName;
  const normalizedCustomerPhone = normalizeWhatsAppPhone(customerPhone);
  const [expiryControlsVisible, setExpiryControlsVisible] = useState(false);
  const [agencyLogoSettingsOpen, setAgencyLogoSettingsOpen] = useState(false);
  const [channelFeedback, setChannelFeedback] = useState<{
    paymentId: string;
    message: string;
  } | null>(null);
  const [confirmCancelId, setConfirmCancelId] = useState("");
  const recentPayments =
    section === "Cobros"
      ? payments
      : payments.filter((payment) => payment.status !== "Cancelado");
  const createdPhoneIsValid = createdPayment
    ? normalizeWhatsAppPhone(createdPayment.customerPhone) !== null
    : false;
  const createdWhatsAppHref = createdPayment
    ? getWhatsAppHref(
        createdPayment,
        appBaseUrl,
        whatsAppMessageDraft,
      )
    : null;
  const emailPreview =
      createdPayment && createdPaymentContact
        ? buildPaymentEmail(createdPayment, createdPaymentContact, appBaseUrl)
        : null;
  const smsPreview =
      createdPayment && createdPaymentContact
        ? buildPaymentSms(createdPayment, createdPaymentContact, appBaseUrl)
        : null;
  const smsHref = createdPayment
      ? buildSmsHref(
          normalizeWhatsAppPhone(createdPayment.customerPhone),
          smsPreview ?? "",
        )
      : null;
  const lastChannel = createdPayment
      ? lastPaymentChannels[createdPayment.id]
      : null;

  async function copyAlternateChannel(
      channel: "email" | "sms",
      message: string,
  ) {
      if (!createdPayment || !message.trim()) return;
      try {
        await navigator.clipboard.writeText(message);
        onRecordPaymentChannel(createdPayment.id, channel, "copied");
        setChannelFeedback(
          {
            paymentId: createdPayment.id,
            message: `${paymentChannelNames[channel]} copiado al portapapeles.`,
          },
        );
      } catch {
        setChannelFeedback(
          {
            paymentId: createdPayment.id,
            message: `No se pudo copiar ${paymentChannelNames[channel]}. Revisa los permisos del navegador.`,
          },
        );
      }
  }

  return (
    <>
      <div className="page-heading employee-heading">
        <div><div className="eyebrow"><span className="eyebrow-dot" />{employeeAgencyName}</div><h1>Hola, {greetingName}</h1><p>Genera un link de cobro para tu próxima reserva.</p></div>
        <div className="employee-heading-actions">
          {section === "Cobros" && (
            <button
              className="button-primary"
              type="button"
              onClick={() => document.getElementById("agency-payment-create-form")?.scrollIntoView({ behavior: "smooth" })}
            >
              <Icon name="plus" size={15} />Nuevo cobro
            </button>
          )}
          <div className="secure-label"><span className="secure-dot" />Espacio seguro</div>
          <button
            className="agency-config-button"
            type="button"
            aria-label="Configuración de agencia"
            title="Configuración de agencia"
            onClick={() => setAgencyLogoSettingsOpen(true)}
            disabled={!selectedAgencyId || !selectedAgencyName}
          >
            <Icon name="settings" size={15} />
          </button>
        </div>
      </div>
      {createdPayment && (
        <section className="panel saved-payment-preview" aria-label="Canales para compartir el enlace de pago">
          <div className="saved-payment-preview-main">
            <div className="saved-payment-preview-copy">
              <div className="eyebrow"><span className="eyebrow-dot" />ENLACE GUARDADO</div>
              <strong>{createdPayment.reservation} · {formatPaymentCurrency(createdPayment.amount, createdPayment.currency)}</strong>
              <label className="saved-whatsapp-message">
                <span>Mensaje de WhatsApp (editable)</span>
                <textarea
                  aria-label="Vista previa editable del mensaje de WhatsApp"
                  rows={6}
                  value={whatsAppMessageDraft}
                  onChange={(event) =>
                    setWhatsAppMessageDraft(event.target.value)
                  }
                />
              </label>
              <small
                className={`saved-whatsapp-phone-status${createdPhoneIsValid ? " saved-whatsapp-phone-valid" : " saved-whatsapp-phone-invalid"}`}
                role="status"
              >
                {createdPhoneIsValid
                  ? "Teléfono válido. Revisa el mensaje y envíalo cuando esté listo."
                  : "No hay un teléfono válido. El envío directo está deshabilitado; usa Copiar mensaje o Copiar enlace."}
              </small>
              {whatsAppFeedback && (
                <small className="saved-whatsapp-feedback" role="status">
                  {whatsAppFeedback}
                </small>
              )}
              {lastChannel && (
                <small className="last-payment-channel">
                  Último canal: {paymentChannelNames[lastChannel.channel]} ·{" "}
                  {lastChannel.action === "copied" ? "copiado" : "abierto"}
                </small>
              )}
            </div>
            <div className="saved-payment-preview-actions">
              <button className="button-secondary" type="button" onClick={() => onCopy(createdPayment, whatsAppMessageDraft)}><Icon name="copy" size={14} />Copiar mensaje</button>
              <button className="button-secondary" type="button" onClick={() => onCopyLink(createdPayment)}><Icon name="link" size={14} />Copiar link</button>
              <button className="button-secondary direct-whatsapp-button" type="button" onClick={() => onResendWhatsApp(createdPayment, whatsAppMessageDraft)} disabled={!createdWhatsAppHref}><Icon name="arrow" size={14} />Enviar por WhatsApp</button>
            </div>
          </div>
          {emailPreview && smsPreview && (
            <div className="alternate-payment-channels">
              <section className="alternate-channel-card" aria-labelledby="payment-email-title">
                <h3 id="payment-email-title">Correo electrónico</h3>
                <p className="alternate-channel-recipient">
                  <strong>Para:</strong>{" "}
                  {createdPaymentContact?.email || "Sin correo configurado"}
                </p>
                <p className="alternate-channel-subject">
                  <strong>Asunto:</strong> {emailPreview.subject}
                </p>
                <pre>{emailPreview.body}</pre>
                <small
                  className={`alternate-channel-status${emailPreview.emailHref ? " alternate-channel-valid" : " alternate-channel-invalid"}`}
                  role="status"
                >
                  {emailPreview.emailHref
                    ? "Correo válido; puedes abrirlo o copiar el texto."
                    : "No hay correo válido. El envío directo está deshabilitado; usa Copiar correo."}
                </small>
                <div className="alternate-channel-actions">
                  <button
                    className="button-secondary"
                    type="button"
                    onClick={() =>
                      void copyAlternateChannel("email", emailPreview.formatted)
                    }
                  >
                    Copiar correo
                  </button>
                  {emailPreview.emailHref ? (
                    <a
                      className="button-secondary alternate-channel-send"
                      href={emailPreview.emailHref}
                      onClick={() => {
                        onRecordPaymentChannel(createdPayment.id, "email", "opened");
                        setChannelFeedback({
                          paymentId: createdPayment.id,
                          message: "Se solicitó abrir el correo con el asunto y cuerpo preparados.",
                        });
                      }}
                    >
                      Abrir correo
                    </a>
                  ) : (
                    <button className="button-secondary" type="button" disabled>
                      Abrir correo
                    </button>
                  )}
                </div>
              </section>
              <section className="alternate-channel-card" aria-labelledby="payment-sms-title">
                <h3 id="payment-sms-title">Mensaje de texto (SMS)</h3>
                <pre>{smsPreview}</pre>
                <small
                  className={`alternate-channel-status${createdPhoneIsValid ? " alternate-channel-valid" : " alternate-channel-invalid"}`}
                  role="status"
                >
                  {createdPhoneIsValid
                    ? "Usa el mismo teléfono validado para WhatsApp."
                    : "No hay teléfono válido. El envío directo está deshabilitado; usa Copiar SMS."}
                </small>
                <div className="alternate-channel-actions">
                  <button
                    className="button-secondary"
                    type="button"
                    onClick={() =>
                      void copyAlternateChannel("sms", smsPreview)
                    }
                  >
                    Copiar SMS
                  </button>
                  {smsHref ? (
                    <a
                      className="button-secondary alternate-channel-send"
                      href={smsHref}
                      onClick={() => {
                        onRecordPaymentChannel(createdPayment.id, "sms", "opened");
                        setChannelFeedback({
                          paymentId: createdPayment.id,
                          message: "Se solicitó abrir Mensajes con el texto preparado.",
                        });
                      }}
                    >
                      Enviar SMS
                    </a>
                  ) : (
                    <button className="button-secondary" type="button" disabled>
                      Enviar SMS
                    </button>
                  )}
                </div>
              </section>
            </div>
          )}
          {channelFeedback?.paymentId === createdPayment.id && (
            <small className="alternate-channel-feedback" role="status">
              {channelFeedback.message}
            </small>
          )}
        </section>
      )}
      <div className="employee-layout">
        <section className="panel create-payment-panel" id="agency-payment-create-form">
          <div className="create-payment-heading">
            <div className="form-title-icon"><Icon name="link" size={19} /></div>
            <div className="create-payment-heading-copy">
              <span className="create-payment-badge">LINK DE COBRO</span>
              <h2>Nuevo link de cobro</h2>
            </div>
          </div>
          <p className="form-intro">Completa los datos de la reserva para generar un link de pago.</p>
          <form className="payment-form" onSubmit={onCreate}>
            {agencies.length === 0 && (
              <p className="payment-warning" role="status">
                Primero debe existir una agencia activa en la tabla agencies para crear un enlace.
              </p>
            )}
            <label htmlFor="payment-agency">Agencia
              <select
                id="payment-agency"
                value={selectedAgencyId}
                onChange={(event) => setSelectedAgencyId(event.target.value)}
                required
                disabled={!agencies.length || paymentPending}
              >
                <option value="">Selecciona una agencia</option>
                {agencies.map((agency) => (
                  <option value={agency.id} key={agency.id}>{agency.name}</option>
                ))}
              </select>
            </label>
            <label htmlFor="payment-customer">Nombre del cliente
              <input
                id="payment-customer"
                value={customerName}
                onChange={(event) => setCustomerName(event.target.value)}
                placeholder="Ej. Sofía Ramírez"
                required
                disabled={paymentPending}
              />
            </label>
            <div className="payment-fields-row">
              <label htmlFor="payment-phone">Teléfono <span>(opcional)</span>
                <input
                  id="payment-phone"
                  type="tel"
                  value={customerPhone}
                  onChange={(event) => setCustomerPhone(event.target.value)}
                  placeholder="+1 809 555 0100"
                  disabled={paymentPending}
                />
              </label>
              <label htmlFor="payment-email">Correo electrónico <span>(opcional)</span>
                <input
                  id="payment-email"
                  type="email"
                  value={customerEmail}
                  onChange={(event) => setCustomerEmail(event.target.value)}
                  placeholder="cliente@correo.com"
                  disabled={paymentPending}
                />
              </label>
            </div>
            <p
              className={`payment-phone-status${normalizedCustomerPhone ? " payment-phone-valid" : " payment-phone-invalid"}`}
              role="status"
            >
              {normalizedCustomerPhone
                ? "Teléfono válido para WhatsApp."
                : customerPhone.trim()
                  ? "Teléfono no válido para WhatsApp. Podrás copiar el mensaje y el enlace, pero no enviarlo directamente."
                  : "Sin teléfono: podrás copiar el mensaje y el enlace, pero no habrá envío directo por WhatsApp."}
            </p>
            <label htmlFor="payment-description">Descripción del servicio <span>(opcional)</span>
              <textarea
                id="payment-description"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                placeholder="Ej. Traslado del aeropuerto al hotel"
                rows={2}
                disabled={paymentPending}
              />
            </label>
            <label htmlFor="payment-reservation-note">Nota de reserva <span>(opcional; máximo 120 caracteres)</span>
              <input
                id="payment-reservation-note"
                value={reservationNote}
                onChange={(event) => setReservationNote(event.target.value)}
                placeholder="Ej. pickup, hotel o vuelo"
                maxLength={120}
                disabled={paymentPending}
              />
            </label>
            <div className="payment-fields-row">
              <label htmlFor="payment-message-language">Idioma del mensaje
                <select
                  id="payment-message-language"
                  value={messageLanguage}
                  onChange={(event) => setMessageLanguage(event.target.value as PaymentMessageLanguage)}
                  disabled={paymentPending}
                >
                  <option value="es">Español</option>
                  <option value="en">English</option>
                  <option value="it">Italiano</option>
                </select>
              </label>
            </div>
            <div className="payment-fields-row">
              <label htmlFor="payment-market">Mercado
                <select
                  id="payment-market"
                  value={market}
                  onChange={(event) => setMarket(event.target.value as PaymentMarket)}
                  disabled={paymentPending}
                >
                  <option value="colombia">Colombia</option>
                  <option value="usa">Estados Unidos</option>
                  <option value="europa">Europa</option>
                </select>
              </label>
              <label htmlFor="payment-currency">Moneda
                <select
                  id="payment-currency"
                  value={currency}
                  onChange={(event) => setCurrency(event.target.value as PaymentCurrency)}
                  disabled={paymentPending}
                >
                  <option value="USD">USD · US$</option>
                  <option value="DOP">DOP · RD$</option>
                  <option value="EUR">EUR · €</option>
                </select>
              </label>
            </div>
            <details className="payment-provider-links">
              <summary>Enlaces individuales por pasarela (opcional)</summary>
              <label htmlFor="payment-wetravel-link">Enlace individual de WeTravel <span>(opcional; debe usar HTTPS)</span>
                <input id="payment-wetravel-link" type="url" value={weTravelLink} onChange={(event) => setWeTravelLink(event.target.value)} placeholder="https://" disabled={paymentPending} />
              </label>
              <label htmlFor="payment-binance-link">Enlace individual de Binance Pay <span>(opcional; debe usar HTTPS)</span>
                <input id="payment-binance-link" type="url" value={binancePayLink} onChange={(event) => setBinancePayLink(event.target.value)} placeholder="https://" disabled={paymentPending} />
              </label>
              <label htmlFor="payment-handypay-link">Enlace individual de HandyPay <span>(opcional; debe usar HTTPS)</span>
                <input id="payment-handypay-link" type="url" value={handyPayLink} onChange={(event) => setHandyPayLink(event.target.value)} placeholder="https://" disabled={paymentPending} />
              </label>
              <label htmlFor="payment-pagadito-link">Enlace individual de Pagadito <span>(opcional; debe usar HTTPS)</span>
                <input id="payment-pagadito-link" type="url" value={pagaditoLink} onChange={(event) => setPagaditoLink(event.target.value)} placeholder="https://" disabled={paymentPending} />
              </label>
            </details>
            <div className="payment-fields-row">
              <label htmlFor="payment-amount">Importe
                <input
                  id="payment-amount"
                  type="number"
                  value={amount}
                  onChange={(event) => setAmount(event.target.value)}
                  placeholder="0.00"
                  min="0.01"
                  step="0.01"
                  required
                  disabled={paymentPending}
                />
              </label>
            </div>
            {currency === "EUR" && (
              <p className="payment-warning">
                Antes de guardar enlaces en EUR, asegúrate de habilitar EUR en
                la restricción CHECK de currency en Supabase.
              </p>
            )}
            <div className="payment-expiry-field">
              <label htmlFor="payment-expires">Vencimiento <span>(opcional)</span></label>
              <input
                id="payment-expires"
                type="datetime-local"
                value={expiresAt}
                onFocus={() => setExpiryControlsVisible(true)}
                onChange={(event) => {
                  setExpiresAt(event.target.value);
                  setExpiryControlsVisible(true);
                }}
                disabled={paymentPending}
              />
              {expiryControlsVisible && (
                <span className="expiry-field-actions">
                  <button
                    className="expiry-clear-button"
                    type="button"
                    onClick={() => {
                      setExpiresAt("");
                      setExpiryControlsVisible(false);
                    }}
                    disabled={paymentPending}
                  >
                    Limpiar
                  </button>
                  <button
                    className="expiry-accept-button"
                    type="button"
                    onClick={() => setExpiryControlsVisible(false)}
                    disabled={paymentPending}
                  >
                    Aceptar
                  </button>
                </span>
              )}
            </div>
            <div className="payment-fields-row">
              <label htmlFor="payment-status">Estado inicial
                <select
                  id="payment-status"
                  value={initialStatus}
                  onChange={(event) => setInitialStatus(event.target.value as NewPaymentStatus)}
                  disabled={paymentPending}
                >
                  <option value="pending">Pendiente</option>
                  <option value="draft">Borrador</option>
                </select>
              </label>
              <label htmlFor="payment-provider">Opciones de pago
                <input id="payment-provider" value="Enlaces configurables" readOnly />
              </label>
            </div>
            <p className="payment-secure-note">Los enlaces individuales usan HTTPS. Si dejas un campo vacío, se utiliza la configuración general del servidor.</p>
            {paymentError && (
              <p className="login-error payment-action-error" role="alert">
                {paymentError}
              </p>
            )}
            <div className="payment-secure-note"><span className="secure-dot" />El enlace se guarda de forma segura con tu sesión de IntegratPay.</div>
            <div className="payment-create-actions">
              <button
                className="button-primary create-link-button"
                type="submit"
                disabled={paymentPending || !agencies.length}
              >
                <Icon name="link" size={16} />
                {paymentPending ? "Creando enlace..." : "Generar link de cobro"}
              </button>
              <button
                className="button-secondary create-another-button"
                type="submit"
                data-create-another="true"
                disabled={paymentPending || !agencies.length}
              >
                {paymentPending ? "Creando enlace..." : "Generar y crear otro"}
              </button>
            </div>
          </form>
        </section>
      </div>
      {agencyLogoSettingsOpen && selectedAgencyName && (
        <Modal
          title={`Configuración de agencia · ${selectedAgencyName}`}
          subtitle="Sube el logotipo oficial de tu propia agencia."
          onClose={() => setAgencyLogoSettingsOpen(false)}
        >
          <div className="agency-logo-settings-content">
            <AgencyLogoUpload
              agencyId={selectedAgencyId}
              title={`Logo de ${selectedAgencyName}`}
              description="La imagen se guarda en Supabase Storage y se muestra en los enlaces públicos."
              value={agencyLogoUrl}
              onUpload={onUploadAgencyLogo}
            />
          </div>
        </Modal>
      )}
      <section className="panel employee-links">
        <div className="panel-header"><div><h2>{section === "Cobros" ? "Mis cobros" : "Links recientes"} <span className="count-pill">{section === "Cobros" ? paymentCount : recentPayments.length}</span></h2><p>Consulta los enlaces de pago de tu agencia.</p></div><span className="filter-button"><Icon name="clock" size={14} />Más recientes</span></div>
        {cancelPaymentError && (
          <p className="data-load-error payment-cancel-error" role="alert">
            {cancelPaymentError}
          </p>
        )}
        {paymentPageError && section === "Cobros" && (
          <p className="data-load-error payment-cancel-error" role="alert">
            No se pudieron cargar los cobros: {paymentPageError}
          </p>
        )}
        <div className="agency-table-wrap">
          <table className="agency-table links-table">
            <thead><tr><th>DETALLE DEL COBRO</th><th>MONTO</th><th>ESTADO</th><th>FECHA</th><th>ACCIONES</th></tr></thead>
            <tbody>{recentPayments.map((payment) => {
              const whatsappHref = getWhatsAppHref(payment, appBaseUrl);
              const lastPaymentChannel = lastPaymentChannels[payment.id];
              return (
                <tr key={payment.id}>
                  <td>
                    <div className="reservation-cell">
                      <span className="reservation-icon"><Icon name="link" size={15} /></span>
                      <span>
                        <strong>{payment.tourist}</strong>
                        <small>{payment.reservation}</small>
                        <small className="payment-link-preview">{payment.link ?? `/pay/${payment.shortCode}`}</small>
                        {lastPaymentChannel && (
                          <small className="last-payment-channel">
                            Último canal: {paymentChannelNames[lastPaymentChannel.channel]} ·{" "}
                            {lastPaymentChannel.action === "copied" ? "copiado" : "abierto"}
                          </small>
                        )}
                      </span>
                    </div>
                  </td>
                  <td className="money-cell">{formatPaymentCurrency(payment.amount, payment.currency)}</td>
                  <td><span className={`payment-status ${payment.status === "Pagado" ? "status-paid" : "status-pending"}`}><span />{payment.status}</span></td>
                  <td className="date-cell">{payment.date}</td>
                  <td>
                    <div className="message-actions">
                      <button className="copy-message-button" type="button" onClick={() => onCopyLink(payment)}><Icon name="copy" size={14} />Copiar link</button>
                      {(payment.link || payment.shortCode) && (
                        <a
                          className="whatsapp-send-button"
                          href={payment.link ?? `/pay/${payment.shortCode}`}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          Abrir link
                        </a>
                      )}
                      <button className="copy-message-button" type="button" onClick={() => onCopy(payment)}><Icon name="copy" size={14} />Copiar para WhatsApp</button>
                      {whatsappHref && (
                        <a
                          className="whatsapp-send-button"
                          href={whatsappHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() =>
                            onRecordPaymentChannel(payment.id, "whatsapp", "opened")
                          }
                        >
                          Reenviar por WhatsApp
                        </a>
                      )}
                      {!["Pendiente", "Borrador", "Vencido"].includes(payment.status) ? (
                        <span className="payment-archive-protected">{payment.status} · protegido</span>
                      ) : confirmCancelId === payment.id ? (
                        <span className="payment-cancel-confirmation" role="group" aria-label={`Confirmar cancelación de ${payment.reservation}`}>
                          <span>¿Cancelar?</span>
                          <button
                            className="cancel-payment-confirm"
                            type="button"
                            onClick={() => void onCancelPayment(payment.id)}
                            disabled={cancelPaymentPendingId === payment.id}
                          >
                            {cancelPaymentPendingId === payment.id ? "Cancelando..." : "Confirmar"}
                          </button>
                          <button
                            className="cancel-payment-back"
                            type="button"
                            onClick={() => setConfirmCancelId("")}
                            disabled={cancelPaymentPendingId === payment.id}
                          >
                            Volver
                          </button>
                        </span>
                      ) : (
                        <button
                          className="cancel-payment-button"
                          type="button"
                          onClick={() => setConfirmCancelId(payment.id)}
                          disabled={Boolean(cancelPaymentPendingId)}
                        >
                          Cancelar link
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
              {!recentPayments.length && (
                <tr><td className="empty-table" colSpan={5}>No hay links recientes para mostrar.</td></tr>
              )}
            </tbody>
          </table>
        </div>
        {section === "Cobros" ? (
          <div className="table-footer payment-admin-pagination">
            <span>
              {paymentCount
                ? `Mostrando ${paymentOffset + 1}–${Math.min(paymentOffset + recentPayments.length, paymentCount)} de ${paymentCount}`
                : "No hay cobros para esta agencia"}
            </span>
            <div>
              <button
                className="button-secondary"
                type="button"
                onClick={() => onPaymentPageChange(Math.max(0, paymentOffset - paymentManagementPageSize))}
                disabled={paymentPagePending || paymentOffset === 0}
              >
                Anteriores
              </button>
              <button
                className="button-secondary"
                type="button"
                onClick={() => onPaymentPageChange(paymentOffset + paymentManagementPageSize)}
                disabled={paymentPagePending || paymentOffset + recentPayments.length >= paymentCount}
              >
                {paymentPagePending ? "Cargando..." : "Siguientes"}
              </button>
            </div>
          </div>
        ) : (
          <div className="table-footer"><span>Monedas disponibles: <strong>USD, DOP y EUR (€)</strong></span></div>
        )}
      </section>
      <p className="employee-footnote"><Icon name="check" size={14} />Los datos y el Resumen corresponden únicamente a tu agency_id.</p>
    </>
  );
}
