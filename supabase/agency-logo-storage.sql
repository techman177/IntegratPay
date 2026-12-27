ALTER TABLE public.agencies
  ADD COLUMN IF NOT EXISTS agency_logo_url text;

INSERT INTO storage.buckets (
  id,
  name,
  public,
  file_size_limit,
  allowed_mime_types
)
VALUES (
  'agency-logos',
  'agency-logos',
  true,
  2097152,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif']
)
ON CONFLICT (id) DO UPDATE
SET public = EXCLUDED.public,
    file_size_limit = EXCLUDED.file_size_limit,
    allowed_mime_types = EXCLUDED.allowed_mime_types;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_policies
    WHERE schemaname = 'storage'
      AND tablename = 'objects'
      AND policyname = 'agency logos upload by assigned agency'
  ) THEN
    CREATE POLICY "agency logos upload by assigned agency"
      ON storage.objects
      FOR INSERT
      TO authenticated
      WITH CHECK (
        bucket_id = 'agency-logos'
        AND EXISTS (
          SELECT 1
          FROM public.profiles AS profile
          WHERE profile.id = (SELECT auth.uid())
            AND profile.active
            AND (
              profile.role = 'matrix_admin'
              OR (
                profile.role IN ('agency_owner', 'agency_employee')
                AND profile.agency_id::text = (storage.foldername(name))[1]
              )
            )
        )
      );
  END IF;
END
$$;

CREATE OR REPLACE FUNCTION public.set_agency_logo_url(
  p_agency_id uuid,
  p_logo_url text
)
RETURNS TABLE (agency_id uuid, agency_logo_url text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_role text;
  v_profile_agency_id uuid;
  v_active boolean;
  v_object_name text;
BEGIN
  SELECT profile.role, profile.agency_id, profile.active
    INTO v_role, v_profile_agency_id, v_active
    FROM public.profiles AS profile
    WHERE profile.id = (SELECT auth.uid());

  IF NOT FOUND OR NOT COALESCE(v_active, false) THEN
    RAISE EXCEPTION 'Active profile required' USING ERRCODE = '42501';
  END IF;

  IF v_role <> 'matrix_admin'
    AND (
      v_role NOT IN ('agency_owner', 'agency_employee')
      OR v_profile_agency_id IS DISTINCT FROM p_agency_id
    )
  THEN
    RAISE EXCEPTION 'Cannot update another agency logo' USING ERRCODE = '42501';
  END IF;

  IF p_logo_url IS NULL
    OR p_logo_url !~ (
      '^https://[^/]+/storage/v1/object/public/agency-logos/'
      || p_agency_id::text
      || '/[0-9a-f-]+[.](jpg|png|webp|gif|avif)$'
    )
  THEN
    RAISE EXCEPTION 'Invalid agency logo URL' USING ERRCODE = '22023';
  END IF;

  v_object_name := split_part(
    p_logo_url,
    '/storage/v1/object/public/agency-logos/',
    2
  );
  IF NOT EXISTS (
    SELECT 1
    FROM storage.objects AS object
    WHERE object.bucket_id = 'agency-logos'
      AND object.name = v_object_name
      AND object.name LIKE p_agency_id::text || '/%'
  ) THEN
    RAISE EXCEPTION 'Agency logo object not found' USING ERRCODE = '22023';
  END IF;

  RETURN QUERY
    UPDATE public.agencies AS agency
    SET agency_logo_url = p_logo_url
    WHERE agency.id = p_agency_id
    RETURNING agency.id, agency.agency_logo_url;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Agency not found' USING ERRCODE = 'P0002';
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.set_agency_logo_url(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_agency_logo_url(uuid, text) TO authenticated;
