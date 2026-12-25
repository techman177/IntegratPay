import type { PaymentCurrency } from "@/lib/demo-data";

const currencySymbols: Record<PaymentCurrency, string> = {
  USD: "US$",
  DOP: "RD$",
  EUR: "€",
};

export function formatCurrencyAmount(
  amount: number,
  currency: PaymentCurrency,
): string {
  const formattedAmount = new Intl.NumberFormat("es-DO", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);

  return `${currencySymbols[currency]} ${formattedAmount}`;
}

export function calculateCommissionCents(
  amountCents: number,
  commissionRatePercent: number,
): number | null {
  if (
    !Number.isSafeInteger(amountCents) ||
    amountCents < 0 ||
    !Number.isFinite(commissionRatePercent) ||
    commissionRatePercent < 0
  ) {
    return null;
  }

  const scaledRate = Math.round(commissionRatePercent * 10000);
  const numerator = amountCents * scaledRate;
  const roundedNumerator = numerator + 500000;

  if (
    !Number.isSafeInteger(scaledRate) ||
    !Number.isSafeInteger(numerator) ||
    !Number.isSafeInteger(roundedNumerator)
  ) {
    return null;
  }

  return Math.floor(roundedNumerator / 1000000);
}
