export type Role = "admin" | "owner" | "employee";
export type PaymentCurrency = "USD" | "DOP";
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
  initials: string;
  color: string;
  active: boolean;
  commission: number;
  volume: number;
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
  reservation: string;
  amount: number;
  currency?: PaymentCurrency;
  status: PaymentStatus;
  date: string;
  link: string;
  whatsappMessage?: string | null;
  commissionAmount?: number;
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

export const formatCurrency = (value: number) =>
  new Intl.NumberFormat("es-CR", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(value);
