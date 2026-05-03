-- Enum de tipos de movimiento
DO $$ BEGIN
  CREATE TYPE public.stock_movement_type AS ENUM (
    'initial',
    'purchase',
    'sale',
    'transfer_in',
    'transfer_out',
    'adjustment',
    'loss',
    'count_adjustment'
  );
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

CREATE TABLE IF NOT EXISTS public.stock_movements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL,
  branch_id uuid NOT NULL,
  product_id uuid NOT NULL,
  type public.stock_movement_type NOT NULL,
  qty numeric NOT NULL,
  unit_cost numeric NOT NULL DEFAULT 0,
  expires_at date,
  related_id uuid,
  related_type text,
  note text,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_stock_movements_branch_product
  ON public.stock_movements (branch_id, product_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_stock_movements_company
  ON public.stock_movements (company_id, created_at DESC);

ALTER TABLE public.stock_movements ENABLE ROW LEVEL SECURITY;

CREATE POLICY "company members view stock_movements"
  ON public.stock_movements FOR SELECT
  TO authenticated
  USING (
    company_id = public.get_user_company(auth.uid())
    OR public.is_super_admin(auth.uid())
  );

CREATE POLICY "company members insert stock_movements"
  ON public.stock_movements FOR INSERT
  TO authenticated
  WITH CHECK (
    company_id = public.get_user_company(auth.uid())
    AND public.company_is_active(company_id)
    AND EXISTS (
      SELECT 1 FROM public.branches b
      WHERE b.id = branch_id AND b.company_id = stock_movements.company_id
    )
  );

-- Backfill: un movimiento "initial" por cada lote actual con stock > 0
INSERT INTO public.stock_movements (company_id, branch_id, product_id, type, qty, expires_at, note, created_at)
SELECT b.company_id, bs.branch_id, bs.product_id, 'initial', bs.stock, bs.expires_at,
       'Carga inicial automática', now()
FROM public.branch_stock bs
JOIN public.branches b ON b.id = bs.branch_id
WHERE bs.stock > 0
ON CONFLICT DO NOTHING;
