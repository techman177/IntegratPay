import { formatCurrencyAmount } from "@/lib/payments/money";

export type Role = "admin" | "owner" | "employee";
export type PaymentCurrency = "USD" | "DOP" | "EUR";
export type PaymentMarket = "colombia" | "usa" | "europa";
export type MatrixCurrencyTotals = {
  pendingAmount: number;
  paidAmount: number;
  commissionAmount: number;
  netAgencyAmount: number;
  pendingCount: number;
  paidCount: number;
};
export type MatrixSummary = {
  agencyCount: number;
  linkCount: number;
  pendingCount: number;
  paidCount: number;
  currencies: Record<PaymentCurrency, MatrixCurrencyTotals>;
  paidByAgency: Record<
    string,
    Partial<Record<PaymentCurrency, { amount: number; commission: number }>>
  >;
};
export type MatrixTeamMember = {
  id: string;
  agencyId: string | null;
  fullName: string | null;
  email: string | null;
  role: string;
  agencyName: string | null;
  active: boolean;
};
export type MatrixAgencySetting = {
  id: string;
  name: string;
  commission: number;
  active: boolean;
};
export type PaymentStatus =
  | "Pendiente"
  | "Pagado"
  | "Borrador"
  | "Vencido"
  | "Cancelado"
  | "Reembolsado";

export type Agency = {
  id: string;
  name: string;
  slug?: string;
  initials: string;
  color: string;
  logoUrl?: string | null;
  active: boolean;
  commission: number;
  volume: number;
  contactEmail?: string | null;
  contactWhatsapp?: string | null;
  baseCurrency?: PaymentCurrency;
  legalName?: string | null;
  taxId?: string | null;
  defaultLanguage?: "es" | "en" | "it";
  timeZone?: string;
  contactPerson?: string | null;
  enabledPaymentMethods?: string[];
  settlementDetails?: string | null;
  plan?: string;
  internalNotes?: string | null;
  payments: {
    tilopay: boolean;
    wetravel: boolean;
    binance: boolean;
  };
};

export type Payment = {
  id: string;
  shortCode?: string;
  agencyId?: string;
  tourist: string;
  customerPhone?: string | null;
  reservation: string;
  market?: PaymentMarket;
  wetravelLink?: string | null;
  handyPayLink?: string | null;
  pagaditoLink?: string | null;
  binancePayLink?: string | null;
  amount: number;
  currency?: PaymentCurrency;
  status: PaymentStatus;
  date: string;
  link: string;
  whatsappMessage?: string | null;
};

export const initialAgencies: Agency[] = [
  {
    id: "AG-001",
    name: "Bahía Travel",
    initials: "BT",
    color: "#0e9f83",
    active: true,
    commission: 1.5,
    volume: 28450,
    payments: { tilopay: true, wetravel: false, binance: false },
  },
  {
    id: "AG-002",
    name: "Pura Vida Adventures",
    initials: "PV",
    color: "#e99154",
    active: true,
    commission: 1.5,
    volume: 18920,
    payments: { tilopay: true, wetravel: false, binance: false },
  },
  {
    id: "AG-003",
    name: "Monteverde Tours",
    initials: "MT",
    color: "#7773c9",
    active: false,
    commission: 1.5,
    volume: 12680,
    payments: { tilopay: true, wetravel: false, binance: false },
  },
  {
    id: "AG-004",
    name: "Caribe Shuttle",
    initials: "CS",
    color: "#d77c8c",
    active: true,
    commission: 1.5,
    volume: 9760,
    payments: { tilopay: true, wetravel: false, binance: false },
  },
];

export const initialPayments: Payment[] = [
  {
    id: "IP-2841",
    tourist: "Sofía Ramírez",
    reservation: "BHT-2025-084",
    amount: 245,
    status: "Pagado",
    date: "Hoy, 10:42 a. m.",
    link: "https://integratpay.com/p/IP-2841",
  },
  {
    id: "IP-2840",
    tourist: "James Wilson",
    reservation: "BHT-2025-083",
    amount: 380,
    status: "Pendiente",
    date: "Hoy, 9:18 a. m.",
    link: "https://integratpay.com/p/IP-2840",
  },
  {
    id: "IP-2839",
    tourist: "María Fernández",
    reservation: "BHT-2025-082",
    amount: 160,
    status: "Pagado",
    date: "Ayer, 4:35 p. m.",
    link: "https://integratpay.com/p/IP-2839",
  },
  {
    id: "IP-2838",
    tourist: "Oliver Smith",
    reservation: "BHT-2025-081",
    amount: 520,
    status: "Pagado",
    date: "Ayer, 1:07 p. m.",
    link: "https://integratpay.com/p/IP-2838",
  },
];

export const formatCurrency = (
  value: number,
  currency: PaymentCurrency = "USD",
) => formatCurrencyAmount(value, currency);
