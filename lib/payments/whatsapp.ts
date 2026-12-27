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

function cleanMessageValue(value: string): string {
  return value
    .replace(/[()|]/g, " ")
    .replace(/\s+/g, " ")
    .replace(/\.{2,}/g, ".")
    .trim()
    .replace(/\.$/, "");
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
  const safeCustomer = cleanMessageValue(customerName) || "cliente";
  const safeAgency = cleanMessageValue(agencyName) || "la agencia";
  const safeDescription = serviceDescription
    ? cleanMessageValue(serviceDescription)
    : "";
  const safeAmount = cleanMessageValue(amount);
  const safeNote = reservationNote ? cleanMessageValue(reservationNote) : "";
  const safeReference = cleanMessageValue(reference);
  const localized = {
    es: {
      greeting: `Hola, ${safeCustomer} 👋`,
      introduction: `Te compartimos tu enlace de pago seguro de *${safeAgency}*:`,
      service: "Servicio",
      defaultService: "Traslado",
      amount: "Monto",
      note: "Nota de reserva",
      reference: "Referencia",
      pay: "*Paga aquí:*",
      closing: "Gracias por tu reserva.",
    },
    en: {
      greeting: `Hello, ${safeCustomer} 👋`,
      introduction: `Here is your secure payment link from *${safeAgency}*:`,
      service: "Service",
      defaultService: "Transfer",
      amount: "Amount",
      note: "Reservation note",
      reference: "Reference",
      pay: "*Pay here:*",
      closing: "Thank you for your reservation.",
    },
    it: {
      greeting: `Ciao, ${safeCustomer} 👋`,
      introduction: `Ecco il tuo link di pagamento sicuro di *${safeAgency}*:`,
      service: "Servizio",
      defaultService: "Trasferimento",
      amount: "Importo",
      note: "Nota della prenotazione",
      reference: "Riferimento",
      pay: "*Paga qui:*",
      closing: "Grazie per la prenotazione.",
    },
  } satisfies Record<
    PaymentMessageLanguage,
    {
      greeting: string;
      introduction: string;
      service: string;
      defaultService: string;
      amount: string;
      note: string;
      reference: string;
      pay: string;
      closing: string;
    }
  >;

  const copy = localized[language];
  const lines = [
    copy.greeting,
    "",
    copy.introduction,
    "",
    `*${copy.service}:* ${safeDescription || copy.defaultService}`,
    `*${copy.amount}:* ${safeAmount}`,
    `*${copy.reference}:* ${safeReference}`,
  ];
  if (safeNote) lines.push("", `${copy.note}: ${safeNote}`);
  lines.push(
    "",
    copy.pay,
    paymentUrl.trim(),
    "",
    copy.closing,
    "",
    "Los datos exactos para enviar por Western Union aparecen dentro del enlace.",
  );
  return lines.join("\n");
}
