DO $$ BEGIN
  CREATE TYPE public.count_status AS ENUM ('open', 'closed');
EXCEPTION WHEN duplicate_object THEN null; END $$;

CREATE TABLE IF NOT EXISTS public.inventory_counts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL,
  branch_id uuid NOT NULL,
  status public.count_status NOT NULL DEFAULT 'open',
  note text,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  closed_at timestamptz,
  closed_by uuid
);

CREATE TABLE IF NOT EXISTS public.inventory_count_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  count_id uuid NOT NULL REFERENCES public.inventory_counts(id) ON DELETE CASCADE,
  product_id uuid NOT NULL,
  product_name text NOT NULL,
  expires_at date,
  expected_qty numeric NOT NULL DEFAULT 0,
  counted_qty numeric,
  diff numeric GENERATED ALWAYS AS (COALESCE(counted_qty, 0) - expected_qty) STORED
);

CREATE INDEX IF NOT EXISTS idx_counts_company ON public.inventory_counts (company_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_count_items_count ON public.inventory_count_items (count_id);

ALTER TABLE public.inventory_counts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory_count_items ENABLE ROW LEVEL SECURITY;

CREATE POLICY "company members view counts"
  ON public.inventory_counts FOR SELECT TO authenticated
  USING (company_id = public.get_user_company(auth.uid()) OR public.is_super_admin(auth.uid()));

CREATE POLICY "company members manage counts"
  ON public.inventory_counts FOR ALL TO authenticated
  USING (company_id = public.get_user_company(auth.uid()) AND public.company_is_active(company_id))
  WITH CHECK (company_id = public.get_user_company(auth.uid()) AND public.company_is_active(company_id));

CREATE POLICY "company members view count items"
  ON public.inventory_count_items FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.inventory_counts c
    WHERE c.id = count_id
      AND (c.company_id = public.get_user_company(auth.uid()) OR public.is_super_admin(auth.uid()))));

CREATE POLICY "company members manage count items"
  ON public.inventory_count_items FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.inventory_counts c
    WHERE c.id = count_id AND c.company_id = public.get_user_company(auth.uid())))
  WITH CHECK (EXISTS (SELECT 1 FROM public.inventory_counts c
    WHERE c.id = count_id AND c.company_id = public.get_user_company(auth.uid())));
