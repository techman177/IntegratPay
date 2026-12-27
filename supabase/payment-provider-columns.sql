ALTER TABLE public.payment_links
  ADD COLUMN IF NOT EXISTS market text NOT NULL DEFAULT 'usa',
  ADD COLUMN IF NOT EXISTS wetravel_link text,
  ADD COLUMN IF NOT EXISTS handypay_link text,
  ADD COLUMN IF NOT EXISTS pagadito_link text,
  ADD COLUMN IF NOT EXISTS binance_pay_link text;
