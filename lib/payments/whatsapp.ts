export type PaymentMessageLanguage = "es" | "en" | "it";

export type PaymentWhatsAppMessageInput = {
  language: PaymentMessageLanguage;
  agencyName: string;
  customerName: string;
  amount: string;
  serviceDescription: string | null;
  reservationNote: string | null;
  reference: string;
  paymentUrl: string;
};

export function normalizeWhatsAppPhone(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const input = value.trim();
  if (!input || /[^0-9+\s()-]/.test(input)) return null;

  let digits = input.replace(/[+\s()-]/g, "");
  if (/^(809|829|849)\d{7}$/.test(digits)) digits = `1${digits}`;
  return /^[1-9]\d{7,14}$/.test(digits) ? digits : null;
}

export function buildWhatsAppUrl(
  phone: string | null,
  message: string,
): string | null {
  const normalizedPhone = normalizeWhatsAppPhone(phone);
  if (!normalizedPhone || !message.trim()) return null;
  return `https://wa.me/${normalizedPhone}?text=${encodeURIComponent(message)}`;
}

export function buildPaymentWhatsAppMessage({
  language,
  agencyName,
  customerName,
  amount,
  serviceDescription,
  reservationNote,
  reference,
  paymentUrl,
}: PaymentWhatsAppMessageInput): string {
  const safeCustomer = customerName.replace(/\s+/g, " ").trim();
  const safeAgency = agencyName.replace(/\s+/g, " ").trim();
  const safeDescription = serviceDescription?.replace(/\s+/g, " ").trim();
  const safeNote = reservationNote?.replace(/\s+/g, " ").trim();
  const localized = {
    es: {
      greeting: `Hola ${safeCustomer},`,
      agency: `Te compartimos tu enlace de pago de ${safeAgency}.`,
      service: safeDescription ? `Servicio: ${safeDescription}.` : null,
      amount: `Monto: ${amount}.`,
      note: safeNote ? `Nota de reserva: ${safeNote}.` : null,
      reference: `Referencia: ${reference}.`,
      link: `Enlace de pago: ${paymentUrl}`,
    },
    en: {
      greeting: `Hello ${safeCustomer},`,
      agency: `Here is your payment link from ${safeAgency}.`,
      service: safeDescription ? `Service: ${safeDescription}.` : null,
      amount: `Amount: ${amount}.`,
      note: safeNote ? `Reservation note: ${safeNote}.` : null,
      reference: `Reference: ${reference}.`,
      link: `Payment link: ${paymentUrl}`,
    },
    it: {
      greeting: `Ciao ${safeCustomer},`,
      agency: `Ecco il tuo link di pagamento di ${safeAgency}.`,
      service: safeDescription ? `Servizio: ${safeDescription}.` : null,
      amount: `Importo: ${amount}.`,
      note: safeNote ? `Nota della prenotazione: ${safeNote}.` : null,
      reference: `Riferimento: ${reference}.`,
      link: `Link di pagamento: ${paymentUrl}`,
    },
  } satisfies Record<
    PaymentMessageLanguage,
    {
      greeting: string;
      agency: string;
      service: string | null;
      amount: string;
      note: string | null;
      reference: string;
      link: string;
    }
  >;

  const lines = localized[language];
  return [
    lines.greeting,
    lines.agency,
    lines.service,
    lines.amount,
    lines.note,
    lines.reference,
    lines.link,
  ]
    .filter((line): line is string => line !== null)
    .join("\n");
}
