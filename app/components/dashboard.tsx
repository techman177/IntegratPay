"use client";

import {
  useMemo,
  useSyncExternalStore,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import {
  createPaymentLinkAction,
  type CreatePaymentLinkInput,
  type NewPaymentStatus,
  type PaymentLinkRecord,
} from "@/app/actions/payments";
import {
  type Agency,
  type MatrixAgencySetting,
  type MatrixSummary,
  type MatrixTeamMember,
  type Payment,
  type PaymentCurrency,
  type Role,
} from "@/lib/demo-data";
import {
  calculateCommissionCents,
  formatCurrencyAmount,
} from "@/lib/payments/money";
import LogoutButton from "@/app/components/logout-button";

const subscribeToLocation = () => () => {};
const getClientOrigin = () => window.location.origin;
const getServerOrigin = () => "";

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
  | "spark";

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
  };
  return <svg {...shared}>{paths[name]}</svg>;
}

const roleLabels: Record<Role, string> = {
  admin: "Administrador Matriz",
  owner: "Dueño de Agencia",
  employee: "Empleado de Agencia",
};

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
    amount: Number(record.amount),
    currency: record.currency,
    status: paymentStatusLabel(record.status),
    date: new Date(record.created_at).toLocaleString("es-DO", {
      dateStyle: "short",
      timeStyle: "short",
    }),
    link: `/pay/${record.short_code}`,
    whatsappMessage: record.whatsapp_message,
    commissionAmount: Number(record.commission_amount),
  };
}

function formatPaymentCurrency(amount: number, currency: PaymentCurrency = "USD") {
  return formatCurrencyAmount(amount, currency);
}

function formatCommissionRate(rate: number) {
  return `${rate.toFixed(4).replace(/0+$/, "").replace(/\.$/, "")}%`;
}

function getWhatsAppMessage(payment: Payment, appBaseUrl: string) {
  if (!payment.whatsappMessage) return null;
  if (!appBaseUrl || !payment.shortCode) return payment.whatsappMessage;

  const paymentUrl = `${appBaseUrl.replace(/\/+$/, "")}/pay/${payment.shortCode}`;
  if (/Enlace:\s*\S+/u.test(payment.whatsappMessage)) {
    return payment.whatsappMessage.replace(
      /Enlace:\s*\S+/u,
      `Enlace: ${paymentUrl}`,
    );
  }
  return `${payment.whatsappMessage} Enlace: ${paymentUrl}`;
}

function getWhatsAppHref(payment: Payment, appBaseUrl: string) {
  const message = getWhatsAppMessage(payment, appBaseUrl);
  if (!message) return null;
  const phone = payment.customerPhone?.replace(/\D/g, "") ?? "";
  const recipient = phone ? `/${phone}` : "/";
  return `https://wa.me${recipient}?text=${encodeURIComponent(message)}`;
}

function formatCurrencyTotals(
  payments: Payment[],
  getAmount: (payment: Payment) => number,
): string {
  const totals: Record<PaymentCurrency, number> = { USD: 0, DOP: 0, EUR: 0 };
  payments.forEach((payment) => {
    totals[payment.currency ?? "USD"] += getAmount(payment);
  });
  const values = (Object.keys(totals) as PaymentCurrency[])
    .filter((currency) => totals[currency] !== 0)
    .map((currency) => formatPaymentCurrency(totals[currency], currency));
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
}: {
  initials: string;
  color: string;
  size?: "normal" | "small";
}) {
  return (
    <span className={`avatar ${size === "small" ? "avatar-small" : ""}`} style={{ backgroundColor: `${color}18`, color }}>
      {initials}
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
}: {
  title: string;
  subtitle: string;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title">
        <div className="modal-heading">
          <div><h2 id="modal-title">{title}</h2><p>{subtitle}</p></div>
          <button className="icon-button" type="button" onClick={onClose} aria-label="Cerrar"><Icon name="close" /></button>
        </div>
        {children}
      </section>
    </div>
  );
}

export default function Dashboard({
  profile,
  initialAgencies,
  initialPayments,
  matrixSummary,
  teamMembers,
  matrixAgencySettings,
  profileAgencySetting,
  profileAgencyConfigError,
  teamAccessError,
  loadError,
}: {
  profile: { fullName: string | null; email: string | null };
  initialAgencies: Agency[];
  initialPayments: Payment[];
  matrixSummary: MatrixSummary;
  teamMembers: MatrixTeamMember[];
  matrixAgencySettings: MatrixAgencySetting[];
  profileAgencySetting: MatrixAgencySetting | null;
  profileAgencyConfigError: string | null;
  teamAccessError: string | null;
  loadError: string | null;
}) {
  const [role, setRole] = useState<Role>("admin");
  const [agencies, setAgencies] = useState(initialAgencies);
  const [payments, setPayments] = useState(initialPayments);
  const [modal, setModal] = useState<"agency" | null>(null);
  const [query, setQuery] = useState("");
  const [notice, setNotice] = useState("");
  const agencyName = "Bahía Travel";
  const agencyColor = "#0e9f83";
  const [selectedAgencyId, setSelectedAgencyId] = useState(
    initialAgencies[0]?.id ?? "",
  );
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [description, setDescription] = useState("");
  const [currency, setCurrency] = useState<PaymentCurrency>("USD");
  const [amount, setAmount] = useState("");
  const [expiresAt, setExpiresAt] = useState("");
  const [initialStatus, setInitialStatus] =
    useState<NewPaymentStatus>("pending");
  const [paymentPending, setPaymentPending] = useState(false);
  const [paymentError, setPaymentError] = useState("");
  const [activeSection, setActiveSection] = useState("Resumen");
  const clientOrigin = useSyncExternalStore(
    subscribeToLocation,
    getClientOrigin,
    getServerOrigin,
  );
  const configuredAppUrl =
    process.env.NEXT_PUBLIC_APP_URL?.replace(/\/+$/, "") ?? "";
  const appBaseUrl = configuredAppUrl || clientOrigin;

  const filteredAgencies = useMemo(
    () => agencies.filter((agency) => agency.name.toLowerCase().includes(query.toLowerCase())),
    [agencies, query],
  );
  const selectableAgencies = initialAgencies;
  const selectedAgency = selectableAgencies.find(
    (agency) => agency.id === selectedAgencyId,
  );
  const paidPayments = payments.filter((payment) => payment.status === "Pagado");
  const pendingPayments = payments.filter((payment) => payment.status === "Pendiente");
  const paidVolume = formatCurrencyTotals(paidPayments, (payment) => payment.amount);
  const pendingVolume = formatCurrencyTotals(
    pendingPayments,
    (payment) => payment.amount,
  );
  const commission = formatCurrencyTotals(
    paidPayments,
    (payment) => payment.commissionAmount ?? 0,
  );
  const amountTextIsValid = /^\d+(?:\.\d{1,2})?$/.test(amount);
  const previewAmountValue = amountTextIsValid ? Number(amount) : 0;
  const previewAmountCandidate =
    Number.isFinite(previewAmountValue) && previewAmountValue > 0
      ? Math.round(previewAmountValue * 100)
      : 0;
  const previewAmountCents = Number.isSafeInteger(previewAmountCandidate)
    ? previewAmountCandidate
    : 0;
  const calculatedPreviewCommissionCents = calculateCommissionCents(
    previewAmountCents,
    selectedAgency?.commission ?? 0,
  );
  const previewCommissionCents = calculatedPreviewCommissionCents ?? 0;
  const previewNetCents = previewAmountCents - previewCommissionCents;
  const previewValid =
    Number.isSafeInteger(previewAmountCents) &&
    previewAmountCents > 0 &&
    calculatedPreviewCommissionCents !== null;
  const administratorName =
    profile.fullName?.trim() || profile.email || "Administrador Matriz";
  const administratorInitials = administratorName
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();

  function showNotice(message: string) {
    setNotice(message);
    window.setTimeout(() => setNotice(""), 2600);
  }

  function createAgency(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const name = formData.get("name")?.toString().trim();
    const color = formData.get("color")?.toString() || "#0e9f83";
    if (!name) return;
    const initials = name.split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
    setAgencies((current) => [...current, {
      id: `AG-${String(current.length + 1).padStart(3, "0")}`,
      name,
      initials,
      color,
      active: true,
      commission: 1.5,
      volume: 0,
      payments: { tilopay: true, wetravel: false, binance: false },
    }]);
    setModal(null);
    showNotice("Agencia creada correctamente");
  }

  async function createPayment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPaymentError("");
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
      customer_phone: customerPhone || undefined,
      customer_email: customerEmail || undefined,
      description: description || undefined,
      currency,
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
      setPayments((current) => [newPayment, ...current].slice(0, 50));
      setCustomerName("");
      setCustomerPhone("");
      setCustomerEmail("");
      setDescription("");
      setAmount("");
      setExpiresAt("");
      setInitialStatus("pending");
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

  async function copyWhatsApp(payment: Payment) {
    const message = getWhatsAppMessage(
      payment,
      configuredAppUrl || window.location.origin,
    );
    if (!message) {
      showNotice("Este enlace no tiene un mensaje de WhatsApp guardado.");
      return;
    }
    try {
      await navigator.clipboard.writeText(message);
      showNotice("Mensaje copiado. Ya puedes pegarlo en WhatsApp");
    } catch {
      showNotice("No se pudo copiar. Revisa los permisos del navegador");
    }
  }

  const isEmployee = role === "employee";
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <a className="brand" href="#" aria-label="IntegratPay inicio">
          <BrandMark /><span>integrat<span className="brand-pay">pay</span></span>
        </a>
        <div className="workspace-label">ESPACIO DE TRABAJO</div>
        <button className="workspace-switch" type="button">
          <Avatar initials={role === "admin" ? "IC" : "BT"} color={role === "admin" ? "#0e9f83" : agencyColor} size="small" />
          <span><strong>{role === "admin" ? "IntegratCore" : agencyName}</strong><small>{role === "admin" ? "Matriz" : "Agencia"}</small></span>
          <Icon name="chevron" size={15} />
        </button>
        <div className="nav-label">MENÚ PRINCIPAL</div>
        <nav className="sidebar-nav" aria-label="Navegación principal">
          <button className={`nav-item ${activeSection === "Resumen" ? "nav-active" : ""}`} onClick={() => setActiveSection("Resumen")}><Icon name="grid" /><span>Resumen</span></button>
          {role === "admin" ? (
            <button className={`nav-item ${activeSection === "Agencias" ? "nav-active" : ""}`} onClick={() => setActiveSection("Agencias")}><Icon name="building" /><span>Agencias</span><span className="nav-count">{agencies.length}</span></button>
          ) : (
            <button className={`nav-item ${activeSection === "Cobros" ? "nav-active" : ""}`} onClick={() => setActiveSection("Cobros")}><Icon name="receipt" /><span>Mis cobros</span></button>
          )}
          {role !== "employee" && <button className={`nav-item ${activeSection === "Equipo" ? "nav-active" : ""}`} onClick={() => setActiveSection("Equipo")}><Icon name="users" /><span>Equipo</span></button>}
          {!isEmployee && <button className={`nav-item ${activeSection === "Configuración" ? "nav-active" : ""}`} onClick={() => setActiveSection("Configuración")}><Icon name="settings" /><span>Configuración</span></button>}
        </nav>
        <div className="sidebar-bottom">
          <div className="help-card"><div className="help-icon"><Icon name="spark" size={17} /></div><strong>¿Necesitas ayuda?</strong><p>Estamos aquí para ayudarte.</p><button type="button" onClick={() => showNotice("Pronto podrás contactar a soporte")}>Contactar soporte <Icon name="arrow" size={14} /></button></div>
          <button className="profile-button" type="button">
            <span className="profile-avatar">{role === "admin" ? administratorInitials : role === "owner" ? "AR" : "LC"}</span>
            <span><strong>{role === "admin" ? administratorName : role === "owner" ? "Andrés Rojas" : "Lucía Castro"}</strong><small>{role === "admin" ? profile.email || roleLabels[role] : roleLabels[role]}</small></span>
            <Icon name="more" size={18} />
          </button>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div className="breadcrumb"><span>IntegratPay</span><Icon name="chevron" size={14} /><strong>{role === "admin" ? "Administración" : agencyName}</strong></div>
          <div className="topbar-actions">
            {process.env.NODE_ENV === "development" && (
              <div className="role-picker">
                <span>Vista de prueba</span>
                <select aria-label="Cambiar vista de rol" value={role} onChange={(event) => { setRole(event.target.value as Role); setActiveSection("Resumen"); }}>
                  <option value="admin">Administrador Matriz</option>
                  <option value="owner">Dueño de Agencia</option>
                  <option value="employee">Empleado de Agencia</option>
                </select>
                <Icon name="chevron" size={14} />
              </div>
            )}
            <LogoutButton />
            <button className="icon-button notification-button" type="button" aria-label="Notificaciones" onClick={() => showNotice("No tienes notificaciones nuevas")}><Icon name="bell" /><span /></button>
            <span className="topbar-divider" />
            <div className="account-chip" title={profile.email ?? undefined}><span className="profile-avatar">{role === "admin" ? administratorInitials : role === "owner" ? "AR" : "LC"}</span><Icon name="chevron" size={14} /></div>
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
              onCreate={() => setModal("agency")}
              section={activeSection}
              administratorName={administratorName}
              summary={matrixSummary}
              teamMembers={teamMembers}
              teamAccessError={teamAccessError}
              matrixAgencySettings={matrixAgencySettings}
              recentPayments={initialPayments}
            />
          ) : role === "owner" ? (
            <OwnerView
              agencyName={agencyName}
              agencyColor={agencyColor}
              payments={payments}
              paidVolume={paidVolume}
              pendingVolume={pendingVolume}
              commission={commission}
              profileAgencySetting={profileAgencySetting}
              profileAgencyConfigError={profileAgencyConfigError}
              section={activeSection}
            />
          ) : (
            <EmployeeView
              agencies={selectableAgencies}
              payments={payments}
              selectedAgencyId={selectedAgencyId}
              setSelectedAgencyId={setSelectedAgencyId}
              customerName={customerName}
              setCustomerName={setCustomerName}
              customerPhone={customerPhone}
              setCustomerPhone={setCustomerPhone}
              customerEmail={customerEmail}
              setCustomerEmail={setCustomerEmail}
              description={description}
              setDescription={setDescription}
              currency={currency}
              setCurrency={setCurrency}
              amount={amount}
              setAmount={setAmount}
              expiresAt={expiresAt}
              setExpiresAt={setExpiresAt}
              initialStatus={initialStatus}
              setInitialStatus={setInitialStatus}
              selectedAgency={selectedAgency}
              previewAmountCents={previewAmountCents}
              previewCommissionCents={previewCommissionCents}
              previewNetCents={previewNetCents}
              previewValid={previewValid}
              paymentPending={paymentPending}
              paymentError={paymentError}
              appBaseUrl={appBaseUrl}
              onCreate={createPayment}
              onCopy={copyWhatsApp}
              section={activeSection}
            />
          )}
        </div>
      </main>

      {modal === "agency" && (
        <Modal title="Crear una agencia" subtitle="Configura el espacio de trabajo de una nueva agencia." onClose={() => setModal(null)}>
          <form className="modal-form" onSubmit={createAgency}>
            <label>Nombre comercial<input name="name" placeholder="Ej. Costa Rica Tours" required autoFocus /></label>
            <div className="form-row">
              <label>Color principal<span className="color-field"><input name="color" type="color" defaultValue="#0e9f83" /><span>Elige el color de marca</span></span></label>
              <label>Comisión de plataforma<span className="input-suffix"><input value="1.5" readOnly /><span>%</span></span></label>
            </div>
            <label>Logo de la agencia<span className="upload-field"><Icon name="upload" /><span><strong>Subir logo</strong><small>PNG o JPG, hasta 2 MB</small></span><input type="file" accept="image/png,image/jpeg" aria-label="Subir logo de la agencia" /></span></label>
            <div className="modal-note"><span className="secure-dot" />Tilopay quedará preparado. WeTravel y Binance Pay estarán apagados.</div>
            <div className="modal-actions"><button className="button-secondary" type="button" onClick={() => setModal(null)}>Cancelar</button><button className="button-primary" type="submit">Crear agencia <Icon name="arrow" size={15} /></button></div>
          </form>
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
  section,
  administratorName,
  summary,
  teamMembers,
  teamAccessError,
  matrixAgencySettings,
  recentPayments,
}: {
  agencies: Agency[];
  allAgencies: Agency[];
  query: string;
  setQuery: (value: string) => void;
  onCreate: () => void;
  section: string;
  administratorName: string;
  summary: MatrixSummary;
  teamMembers: MatrixTeamMember[];
  teamAccessError: string | null;
  matrixAgencySettings: MatrixAgencySetting[];
  recentPayments: Payment[];
}) {
  if (section === "Equipo") {
    return (
      <MatrixTeamView
        members={teamMembers}
        loadError={teamAccessError}
      />
    );
  }

  if (section === "Configuración") {
    return <MatrixSettingsView agencies={matrixAgencySettings} />;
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
      />
    );
  }

  return (
    <>
      <div className="page-heading">
        <div><div className="eyebrow"><span className="eyebrow-dot" />PANEL MATRIZ</div><h1>Hola, {administratorName.split(/\s+/)[0]} <span className="heading-wave">✳</span></h1><p>Actividad real consultada desde Supabase y limitada por tus permisos.</p></div>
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

function AgencyManagementView({
  agencies,
  allAgencies,
  summary,
  query,
  setQuery,
  onCreate,
}: {
  agencies: Agency[];
  allAgencies: Agency[];
  summary: MatrixSummary;
  query: string;
  setQuery: (value: string) => void;
  onCreate: () => void;
}) {
  return (
    <>
      <div className="page-heading">
        <div><div className="eyebrow"><span className="eyebrow-dot" />PANEL MATRIZ</div><h1>Agencias registradas</h1><p>Agencias activas visibles bajo la sesión actual.</p></div>
        <button className="button-primary" type="button" onClick={onCreate}><Icon name="plus" size={17} />Crear agencia</button>
      </div>
      <section className="panel agency-panel">
        <div className="panel-header">
          <div><h2>Agencias activas <span className="count-pill">{allAgencies.length}</span></h2><p>Comisiones y volúmenes separados por moneda.</p></div>
          <div className="panel-tools">
            <label className="search-box"><Icon name="search" size={16} /><input aria-label="Buscar agencia" placeholder="Buscar agencia..." value={query} onChange={(event) => setQuery(event.target.value)} />{query && <button type="button" aria-label="Limpiar búsqueda" onClick={() => setQuery("")}><Icon name="close" size={14} /></button>}</label>
          </div>
        </div>
        <div className="agency-table-wrap">
          <table className="agency-table">
            <thead><tr><th>AGENCIA</th><th>VOLUMEN PAGADO POR MONEDA</th><th>COMISIÓN POR MONEDA</th><th>ESTADO</th></tr></thead>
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
                    <td><div className="agency-cell"><Avatar initials={agency.initials} color={agency.color} /><span><strong>{agency.name}</strong><small>{agency.commission}% de comisión</small></span></div></td>
                    <td className="money-cell">{paidAmounts.length ? paidAmounts.join(" · ") : "—"}</td>
                    <td className="commission-cell">{commissions.length ? commissions.join(" · ") : "—"}</td>
                    <td><span className="active-text">Activa</span></td>
                  </tr>
                );
              })}
              {agencies.length === 0 && <tr><td className="empty-table" colSpan={4}>No hay agencias activas visibles en esta sesión.</td></tr>}
            </tbody>
          </table>
        </div>
        <div className="table-footer"><span>Mostrando <strong>{agencies.length}</strong> de <strong>{allAgencies.length}</strong> agencias activas</span></div>
      </section>
      <p className="matrix-readonly-note">Los estados y métodos de pago no se pueden editar desde esta vista: no se confirmó un permiso de escritura seguro para esos campos.</p>
    </>
  );
}

function MatrixTeamView({
  members,
  loadError,
}: {
  members: MatrixTeamMember[];
  loadError: string | null;
}) {
  return (
    <>
      <div className="page-heading">
        <div><div className="eyebrow"><span className="eyebrow-dot" />PANEL MATRIZ</div><h1>Equipo matriz</h1><p>Perfiles visibles con la sesión actual y sujetos a RLS.</p></div>
        <button className="button-secondary" type="button" disabled>Invitar miembro (próximamente)</button>
      </div>
      {loadError && <p className="data-load-error" role="alert">No se pudo consultar el equipo: {loadError}</p>}
      <section className="panel agency-panel">
        <div className="panel-header"><div><h2>Perfiles visibles <span className="count-pill">{members.length}</span></h2><p>No se omiten ni se simulan perfiles si RLS no permite leerlos.</p></div></div>
        <div className="agency-table-wrap">
          <table className="agency-table matrix-team-table">
            <thead><tr><th>MIEMBRO</th><th>CORREO</th><th>ROL</th><th>AGENCIA</th><th>ESTADO</th></tr></thead>
            <tbody>
              {members.map((member) => (
                <tr key={member.id}>
                  <td className="matrix-team-name">{member.fullName?.trim() || "Nombre no registrado"}</td>
                  <td>{member.email || "No registrado"}</td>
                  <td>{matrixRoleLabel(member.role)}</td>
                  <td>{member.agencyName || "Agencia no disponible por RLS"}</td>
                  <td><span className={member.active ? "active-text" : "inactive-text"}>{member.active ? "Activo" : "Inactivo"}</span></td>
                </tr>
              ))}
              {!members.length && !loadError && <tr><td className="empty-table" colSpan={5}>No hay perfiles adicionales visibles mediante las políticas actuales.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>
      <p className="matrix-readonly-note">Perfiles y agencias se consultan con la sesión SSR y RLS. Si la agencia asignada no es visible, no se revela su identificador. Las invitaciones requieren un endpoint seguro y no se simulan.</p>
    </>
  );
}

function matrixRoleLabel(role: string) {
  if (role === "matrix_admin") return "Administrador Matriz";
  if (role === "agency_owner") return "Dueño de Agencia";
  if (role === "agency_employee") return "Empleado de Agencia";
  return role;
}

function MatrixSettingsView({ agencies }: { agencies: MatrixAgencySetting[] }) {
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
    </>
  );
}

function OwnerAgencySettingsView({
  agency,
  loadError,
}: {
  agency: MatrixAgencySetting | null;
  loadError: string | null;
}) {
  if (!agency) {
    return (
      <section className="panel owner-settings-unavailable">
        <div className="eyebrow"><span className="eyebrow-dot" />CONFIGURACIÓN DE AGENCIA</div>
        <h1>{loadError ? "No se pudo consultar la agencia" : "El perfil no tiene una agencia asignada"}</h1>
        <p>{loadError ?? "No se muestran datos de otras agencias. La agencia propia solo aparecerá cuando el perfil tenga un agency_id visible bajo RLS."}</p>
      </section>
    );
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
        <p className="matrix-readonly-note">Solo lectura. No se modifican datos porque el permiso UPDATE no está confirmado.</p>
      </section>
    </>
  );
}

function OwnerView({
  agencyName,
  agencyColor,
  payments,
  paidVolume,
  pendingVolume,
  commission,
  profileAgencySetting,
  profileAgencyConfigError,
  section,
}: {
  agencyName: string;
  agencyColor: string;
  payments: Payment[];
  paidVolume: string;
  pendingVolume: string;
  commission: string;
  profileAgencySetting: MatrixAgencySetting | null;
  profileAgencyConfigError: string | null;
  section: string;
}) {
  if (section === "Configuración") {
    return (
      <OwnerAgencySettingsView
        agency={profileAgencySetting}
        loadError={profileAgencyConfigError}
      />
    );
  }

  return (
    <>
      <div className="page-heading">
        <div><div className="eyebrow"><span className="eyebrow-dot" />ESPACIO DE AGENCIA</div><h1>Hola, Andrés <span className="heading-wave">✳</span></h1><p>Así va el movimiento de tu agencia este mes.</p></div>
        <button className="button-secondary" type="button" onClick={() => window.print()}><Icon name="arrow" size={15} />Descargar resumen</button>
      </div>
      <div className="stats-grid stats-three owner-stats">
        <StatCard label="Cobros recibidos" value={paidVolume} note="Por moneda · enlaces pagados" icon="arrow" />
        <StatCard label="Reservas pagadas" value={String(payments.filter((payment) => payment.status === "Pagado").length)} note="De este periodo" icon="receipt" tone="lavender" />
        <StatCard label="Pendiente de pago" value={pendingVolume} note="Por moneda · enlaces pendientes" icon="clock" tone="peach" />
      </div>
      <div className="owner-grid">
        <section className="panel brand-panel">
          <div className="panel-header"><div><h2>Identidad de tu agencia</h2><p>Personaliza cómo te ven tus clientes.</p></div><span className="settings-badge"><Icon name="settings" size={16} /></span></div>
          <div className="profile-form">
            <label className="logo-upload">Logo de agencia<span className="logo-dropzone"><Avatar initials={agencyName.split(/\s+/).map((part) => part[0]).slice(0, 2).join("").toUpperCase()} color={agencyColor} /><span><strong>Logo no configurado</strong><small>No hay una columna de logo confirmada en el esquema.</small></span></span></label>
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
        <div className="panel-header"><div><h2>{section === "Cobros" ? "Todos los cobros" : "Cobros recientes"}</h2><p>Consulta el estado de tus links de pago y reservas.</p></div><button className="text-link" type="button">Ver todos <Icon name="arrow" size={14} /></button></div>
        <PaymentTable payments={payments.slice(0, 4)} showDate />
      </section>
      <div className="owner-commission"><span className="commission-icon"><Icon name="receipt" size={18} /></span><span><strong>Comisión de plataforma</strong><small>Comisiones registradas en los cobros pagados, por moneda.</small></span><strong>{commission} <small>este mes</small></strong></div>
    </>
  );
}

function PaymentTable({ payments, showDate = false }: { payments: Payment[]; showDate?: boolean }) {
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
          <td><button className="table-more" type="button" aria-label={`Opciones del cobro ${payment.id}`}><Icon name="more" /></button></td>
        </tr>)}</tbody>
      </table>
    </div>
  );
}

function EmployeeView({
  agencies,
  payments,
  selectedAgencyId,
  setSelectedAgencyId,
  customerName,
  setCustomerName,
  customerPhone,
  setCustomerPhone,
  customerEmail,
  setCustomerEmail,
  description,
  setDescription,
  currency,
  setCurrency,
  amount,
  setAmount,
  expiresAt,
  setExpiresAt,
  initialStatus,
  setInitialStatus,
  selectedAgency,
  previewAmountCents,
  previewCommissionCents,
  previewNetCents,
  previewValid,
  paymentPending,
  paymentError,
  appBaseUrl,
  onCreate,
  onCopy,
  section,
}: {
  agencies: Agency[];
  payments: Payment[];
  selectedAgencyId: string;
  setSelectedAgencyId: (value: string) => void;
  customerName: string;
  setCustomerName: (value: string) => void;
  customerPhone: string;
  setCustomerPhone: (value: string) => void;
  customerEmail: string;
  setCustomerEmail: (value: string) => void;
  description: string;
  setDescription: (value: string) => void;
  currency: PaymentCurrency;
  setCurrency: (value: PaymentCurrency) => void;
  amount: string;
  setAmount: (value: string) => void;
  expiresAt: string;
  setExpiresAt: (value: string) => void;
  initialStatus: NewPaymentStatus;
  setInitialStatus: (value: NewPaymentStatus) => void;
  selectedAgency: Agency | undefined;
  previewAmountCents: number;
  previewCommissionCents: number;
  previewNetCents: number;
  previewValid: boolean;
  paymentPending: boolean;
  paymentError: string;
  appBaseUrl: string;
  onCreate: (event: FormEvent<HTMLFormElement>) => void | Promise<void>;
  onCopy: (payment: Payment) => void;
  section: string;
}) {
  return (
    <>
      <div className="page-heading employee-heading">
        <div><div className="eyebrow"><span className="eyebrow-dot" />BAHÍA TRAVEL</div><h1>Hola, Lucía <span className="heading-wave">✳</span></h1><p>Genera un link de cobro para tu próxima reserva.</p></div>
        <div className="secure-label"><span className="secure-dot" />Espacio seguro</div>
      </div>
      <div className="employee-layout">
        <section className="panel create-payment-panel">
          <div className="form-title-icon"><Icon name="link" size={19} /></div>
          <h2>Nuevo link de cobro</h2>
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
            <div className="payment-fields-row">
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
            <label htmlFor="payment-expires">Vencimiento <span>(opcional)</span>
              <input
                id="payment-expires"
                type="datetime-local"
                value={expiresAt}
                onChange={(event) => setExpiresAt(event.target.value)}
                disabled={paymentPending}
              />
            </label>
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
              <label htmlFor="payment-provider">Pasarela
                <input id="payment-provider" value="Tilopay" readOnly />
              </label>
            </div>
            <div className="payment-preview" aria-live="polite">
              <div><span>Desglose estimado</span><strong>{selectedAgency ? formatCommissionRate(selectedAgency.commission) : "—"}</strong></div>
              <p><span>Importe</span><strong>{formatPaymentCurrency(previewAmountCents / 100, currency)}</strong></p>
              <p><span>Comisión estimada</span><strong>{formatPaymentCurrency(previewCommissionCents / 100, currency)}</strong></p>
              <p><span>Neto para la agencia</span><strong>{formatPaymentCurrency(previewNetCents / 100, currency)}</strong></p>
              {!previewValid && amount && (
                <small>Escribe un importe positivo con hasta 2 decimales para ver el cálculo.</small>
              )}
            </div>
            {paymentError && (
              <p className="login-error payment-action-error" role="alert">
                {paymentError}
              </p>
            )}
            <div className="payment-secure-note"><span className="secure-dot" />El enlace se guarda de forma segura con tu sesión de IntegratPay.</div>
            <button
              className="button-primary create-link-button"
              type="submit"
              disabled={paymentPending || !agencies.length}
            >
              <Icon name="link" size={16} />
              {paymentPending ? "Creando enlace..." : "Generar link de cobro"}
            </button>
          </form>
        </section>
        <section className="employee-side-card">
          <div className="side-card-top"><span className="side-card-icon"><Icon name="spark" size={18} /></span><span className="side-card-label">SENCILLO Y SEGURO</span></div>
          <h3>Un cobro menos que perseguir.</h3><p>Comparte el link por WhatsApp. Te avisaremos cuando tu cliente complete el pago.</p>
          <div className="steps-list"><div><span>1</span><p>Genera el link<small>Solo necesitas los datos de la reserva.</small></p></div><div><span>2</span><p>Compártelo<small>Envía el mensaje listo por WhatsApp.</small></p></div><div><span>3</span><p>Confirma el pago<small>El estado se actualiza en tu lista.</small></p></div></div>
          <div className="support-note">¿Tienes dudas? <button type="button">Contacta a tu administrador</button></div>
        </section>
      </div>
      <section className="panel employee-links">
        <div className="panel-header"><div><h2>{section === "Cobros" ? "Mis links de cobro" : "Links recientes"} <span className="count-pill">{payments.length}</span></h2><p>Consulta el estado de los links que has generado.</p></div><button className="filter-button" type="button"><Icon name="clock" size={14} />Más recientes</button></div>
        <div className="agency-table-wrap">
          <table className="agency-table links-table">
            <thead><tr><th>DETALLE DEL COBRO</th><th>MONTO</th><th>ESTADO</th><th>FECHA</th><th>MENSAJE</th></tr></thead>
            <tbody>{payments.map((payment) => {
              const whatsappHref = getWhatsAppHref(payment, appBaseUrl);
              return (
                <tr key={payment.id}>
                  <td><div className="reservation-cell"><span className="reservation-icon"><Icon name="link" size={15} /></span><span><strong>{payment.tourist}</strong><small>{payment.reservation}</small><small className="payment-link-preview">{payment.link}</small></span></div></td>
                  <td className="money-cell">{formatPaymentCurrency(payment.amount, payment.currency)}</td>
                  <td><span className={`payment-status ${payment.status === "Pagado" ? "status-paid" : "status-pending"}`}><span />{payment.status}</span></td>
                  <td className="date-cell">{payment.date}</td>
                  <td>
                    <div className="message-actions">
                      <button className="copy-message-button" type="button" onClick={() => onCopy(payment)}><Icon name="copy" size={14} />Copiar para WhatsApp</button>
                      {whatsappHref && (
                        <a
                          className="whatsapp-send-button"
                          href={whatsappHref}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          Enviar por WhatsApp
                        </a>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}</tbody>
          </table>
        </div>
        <div className="table-footer"><span>Monedas disponibles: <strong>USD, DOP y EUR (€)</strong></span><button className="text-link">Ver todos <Icon name="arrow" size={14} /></button></div>
      </section>
      <p className="employee-footnote"><Icon name="check" size={14} />No tienes acceso a la configuración ni a los totales de la agencia.</p>
    </>
  );
}
