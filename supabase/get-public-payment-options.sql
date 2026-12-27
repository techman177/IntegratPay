CREATE OR REPLACE FUNCTION public.get_public_payment_options(p_short_code text)
RETURNS TABLE (
  market text,
  wetravel_link text,
  handypay_link text,
  pagadito_link text,
  binance_pay_link text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT
    payment_links.market,
    payment_links.wetravel_link,
    payment_links.handypay_link,
    payment_links.pagadito_link,
    payment_links.binance_pay_link
  FROM public.payment_links AS payment_links
  WHERE p_short_code ~ '^[A-Za-z0-9_-]{8}$'
    AND payment_links.short_code = p_short_code
    AND payment_links.status = 'pending'
    AND (
      payment_links.expires_at IS NULL
      OR payment_links.expires_at > now()
    )
  LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.get_public_payment_options(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_payment_options(text) TO anon, authenticated;
