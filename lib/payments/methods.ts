import "server-only";
import type { PaymentMarket } from "@/lib/demo-data";

export type PaymentMethodId =
  | "wetravel"
  | "handypay"
  | "pagadito"
  | "binance_pay"
  | "western_union";

export type PaymentProviderLinks = {
  wetravel_link: string | null;
  handypay_link: string | null;
  pagadito_link: string | null;
  binance_pay_link: string | null;
};

export type PublicPaymentMethod = {
  id: PaymentMethodId;
  name: string;
  description: string;
  href: string | null;
  detail: string | null;
  enabled: boolean;
};

const colombiaOrder: PaymentMethodId[] = [
  "binance_pay",
  "wetravel",
  "handypay",
  "pagadito",
  "western_union",
];

const usaAndEuropeOrder: PaymentMethodId[] = [
  "wetravel",
  "handypay",
  "pagadito",
  "binance_pay",
  "western_union",
];

export function isValidPaymentHttpsLink(value: string): boolean {
  if (!value.startsWith("https://")) return false;

  try {
    const url = new URL(value);
    return url.protocol === "https:" && Boolean(url.hostname);
  } catch {
    return false;
  }
}

function configuredLink(value: string | null | undefined): string | null {
  const link = value?.trim();
  return link && isValidPaymentHttpsLink(link) ? link : null;
}

function makeWhatsAppLink(phone: string, reservationCode: string): string | null {
  const digits = phone.replace(/\D/g, "");
  if (!/^\d{8,15}$/.test(digits)) return null;

  const message = `Hola, necesito coordinar un pago por Western Union para la reserva ${reservationCode}.`;
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

export function getPublicPaymentMethods(
  market: PaymentMarket,
  reservationCode: string,
  links: PaymentProviderLinks,
): PublicPaymentMethod[] {
  const wetravelLink =
    configuredLink(links.wetravel_link) ??
    configuredLink(process.env.WETRAVEL_DEFAULT_LINK);
  const handypayLink =
    configuredLink(links.handypay_link) ??
    configuredLink(process.env.HANDYPAY_DEFAULT_LINK);
  const pagaditoLink =
    configuredLink(links.pagadito_link) ??
    configuredLink(process.env.PAGADITO_DEFAULT_LINK);
  const binanceLink =
    configuredLink(links.binance_pay_link) ??
    configuredLink(process.env.BINANCE_DEFAULT_LINK);
  const binancePayId = process.env.BINANCE_PAY_ID?.trim() || null;
  const westernUnionEnabled =
    process.env.WESTERN_UNION_ENABLED?.toLowerCase() === "true";
  const westernUnionLink = westernUnionEnabled
    ? makeWhatsAppLink(
        process.env.HANSEL_WHATSAPP ?? "",
        reservationCode,
      )
    : null;

  const methods: Record<PaymentMethodId, PublicPaymentMethod> = {
    wetravel: {
      id: "wetravel",
      name: "WeTravel",
      description: "Tarjeta internacional · USD",
      href: wetravelLink,
      detail: null,
      enabled: wetravelLink !== null,
    },
    handypay: {
      id: "handypay",
      name: "HandyPay",
      description: "Tarjeta o enlace de respaldo",
      href: handypayLink,
      detail: null,
      enabled: handypayLink !== null,
    },
    pagadito: {
      id: "pagadito",
      name: "Pagadito",
      description: "Tarjeta · USD",
      href: pagaditoLink,
      detail: null,
      enabled: pagaditoLink !== null,
    },
    binance_pay: {
      id: "binance_pay",
      name: "Binance Pay",
      description: "Pago en USDT",
      href: binanceLink,
      detail: binanceLink ? null : binancePayId ? `ID: ${binancePayId}` : null,
      enabled: binanceLink !== null || binancePayId !== null,
    },
    western_union: {
      id: "western_union",
      name: "Western Union",
      description: "Coordinado por WhatsApp",
      href: westernUnionLink,
      detail: null,
      enabled: westernUnionLink !== null,
    },
  };

  const order =
    market === "colombia" ? colombiaOrder : usaAndEuropeOrder;
  return order.map((method) => methods[method]);
}
