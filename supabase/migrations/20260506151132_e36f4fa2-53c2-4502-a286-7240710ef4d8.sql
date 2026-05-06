
ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS description text,
  ADD COLUMN IF NOT EXISTS featured boolean NOT NULL DEFAULT false;

ALTER TABLE public.companies
  ADD COLUMN IF NOT EXISTS portal_branch_id uuid;

INSERT INTO storage.buckets (id, name, public)
VALUES ('product-images', 'product-images', true)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "product images public read" ON storage.objects;
CREATE POLICY "product images public read" ON storage.objects
  FOR SELECT USING (bucket_id = 'product-images');

DROP POLICY IF EXISTS "company members upload product images" ON storage.objects;
CREATE POLICY "company members upload product images" ON storage.objects
  FOR INSERT TO authenticated WITH CHECK (
    bucket_id = 'product-images'
    AND (storage.foldername(name))[1] = public.get_user_company(auth.uid())::text
  );

DROP POLICY IF EXISTS "company members update product images" ON storage.objects;
CREATE POLICY "company members update product images" ON storage.objects
  FOR UPDATE TO authenticated USING (
    bucket_id = 'product-images'
    AND (storage.foldername(name))[1] = public.get_user_company(auth.uid())::text
  );

DROP POLICY IF EXISTS "company members delete product images" ON storage.objects;
CREATE POLICY "company members delete product images" ON storage.objects
  FOR DELETE TO authenticated USING (
    bucket_id = 'product-images'
    AND (storage.foldername(name))[1] = public.get_user_company(auth.uid())::text
  );
