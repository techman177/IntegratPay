-- Additive columns used by the agency registration form.
-- Run this script manually before creating agencies with the expanded form.
-- Existing policies and permissions are intentionally unchanged.
ALTER TABLE public.agencies
  ADD COLUMN IF NOT EXISTS contact_email text,
  ADD COLUMN IF NOT EXISTS contact_whatsapp text,
  ADD COLUMN IF NOT EXISTS base_currency text NOT NULL DEFAULT 'USD',
  ADD COLUMN IF NOT EXISTS legal_name text,
  ADD COLUMN IF NOT EXISTS tax_id text,
  ADD COLUMN IF NOT EXISTS default_language text NOT NULL DEFAULT 'es',
  ADD COLUMN IF NOT EXISTS timezone text NOT NULL DEFAULT 'America/Santo_Domingo',
  ADD COLUMN IF NOT EXISTS contact_person text,
  ADD COLUMN IF NOT EXISTS enabled_payment_methods text[] NOT NULL DEFAULT ARRAY['tilopay']::text[],
  ADD COLUMN IF NOT EXISTS settlement_details text,
  ADD COLUMN IF NOT EXISTS plan text NOT NULL DEFAULT 'standard',
  ADD COLUMN IF NOT EXISTS internal_notes text;
