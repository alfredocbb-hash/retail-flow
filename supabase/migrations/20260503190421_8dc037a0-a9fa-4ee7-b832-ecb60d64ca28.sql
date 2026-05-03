
-- Branch type enum
CREATE TYPE public.branch_type AS ENUM ('retail', 'warehouse');

-- Branches
CREATE TABLE public.branches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL,
  name text NOT NULL,
  type public.branch_type NOT NULL DEFAULT 'retail',
  source_branch_id uuid REFERENCES public.branches(id) ON DELETE SET NULL,
  address text,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_branches_company ON public.branches(company_id);

ALTER TABLE public.branches ENABLE ROW LEVEL SECURITY;

CREATE POLICY "company members view branches" ON public.branches
  FOR SELECT TO authenticated
  USING (company_id = public.get_user_company(auth.uid()) OR public.is_super_admin(auth.uid()));

CREATE POLICY "owner manages branches" ON public.branches
  FOR ALL TO authenticated
  USING (public.user_has_company_role(auth.uid(), company_id, 'owner'::app_role))
  WITH CHECK (public.user_has_company_role(auth.uid(), company_id, 'owner'::app_role));

CREATE TRIGGER trg_branches_updated_at
  BEFORE UPDATE ON public.branches
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Branch stock
CREATE TABLE public.branch_stock (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  branch_id uuid NOT NULL REFERENCES public.branches(id) ON DELETE CASCADE,
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  stock numeric NOT NULL DEFAULT 0,
  min_stock numeric NOT NULL DEFAULT 0,
  expires_at date,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX uq_branch_stock_lot
  ON public.branch_stock(branch_id, product_id, COALESCE(expires_at, '9999-12-31'::date));
CREATE INDEX idx_branch_stock_product ON public.branch_stock(product_id);

ALTER TABLE public.branch_stock ENABLE ROW LEVEL SECURITY;

CREATE POLICY "company members view branch_stock" ON public.branch_stock
  FOR SELECT TO authenticated
  USING (
    EXISTS (SELECT 1 FROM public.branches b
            WHERE b.id = branch_id
              AND (b.company_id = public.get_user_company(auth.uid())
                   OR public.is_super_admin(auth.uid())))
  );

CREATE POLICY "company members manage branch_stock" ON public.branch_stock
  FOR ALL TO authenticated
  USING (
    EXISTS (SELECT 1 FROM public.branches b
            WHERE b.id = branch_id
              AND b.company_id = public.get_user_company(auth.uid())
              AND public.company_is_active(b.company_id))
  )
  WITH CHECK (
    EXISTS (SELECT 1 FROM public.branches b
            WHERE b.id = branch_id
              AND b.company_id = public.get_user_company(auth.uid())
              AND public.company_is_active(b.company_id))
  );

CREATE TRIGGER trg_branch_stock_updated_at
  BEFORE UPDATE ON public.branch_stock
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Add branch_id to sales / sale_items
ALTER TABLE public.sales ADD COLUMN branch_id uuid REFERENCES public.branches(id);
ALTER TABLE public.sale_items ADD COLUMN branch_id uuid REFERENCES public.branches(id);
CREATE INDEX idx_sales_branch ON public.sales(branch_id);

-- Backfill: create "Casa Central" for each company and move products.stock there
DO $$
DECLARE
  c RECORD;
  new_branch_id uuid;
BEGIN
  FOR c IN SELECT id FROM public.companies LOOP
    INSERT INTO public.branches (company_id, name, type, active)
    VALUES (c.id, 'Casa Central', 'retail', true)
    RETURNING id INTO new_branch_id;

    INSERT INTO public.branch_stock (branch_id, product_id, stock, min_stock)
    SELECT new_branch_id, p.id, p.stock, p.min_stock
    FROM public.products p
    WHERE p.company_id = c.id;

    UPDATE public.sales SET branch_id = new_branch_id WHERE company_id = c.id AND branch_id IS NULL;
    UPDATE public.sale_items SET branch_id = new_branch_id WHERE company_id = c.id AND branch_id IS NULL;
  END LOOP;
END $$;

-- Disable legacy stock decrement trigger usage (keep function, but no trigger references it).
-- Stock decrement now happens via process-sale server function against branch_stock.
DROP TRIGGER IF EXISTS trg_decrement_stock ON public.sale_items;
