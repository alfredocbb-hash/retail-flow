DO $$ BEGIN
  CREATE TYPE public.transfer_status AS ENUM ('draft', 'in_transit', 'received', 'cancelled');
EXCEPTION WHEN duplicate_object THEN null; END $$;

CREATE TABLE IF NOT EXISTS public.stock_transfers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL,
  from_branch_id uuid NOT NULL,
  to_branch_id uuid NOT NULL,
  status public.transfer_status NOT NULL DEFAULT 'draft',
  note text,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  sent_at timestamptz,
  received_at timestamptz,
  CHECK (from_branch_id <> to_branch_id)
);

CREATE TABLE IF NOT EXISTS public.stock_transfer_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  transfer_id uuid NOT NULL REFERENCES public.stock_transfers(id) ON DELETE CASCADE,
  product_id uuid NOT NULL,
  product_name text NOT NULL,
  qty numeric NOT NULL CHECK (qty > 0),
  expires_at date
);

CREATE INDEX IF NOT EXISTS idx_transfers_company ON public.stock_transfers (company_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_transfer_items_transfer ON public.stock_transfer_items (transfer_id);

ALTER TABLE public.stock_transfers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stock_transfer_items ENABLE ROW LEVEL SECURITY;

CREATE POLICY "company members view transfers"
  ON public.stock_transfers FOR SELECT TO authenticated
  USING (company_id = public.get_user_company(auth.uid()) OR public.is_super_admin(auth.uid()));

CREATE POLICY "company members manage transfers"
  ON public.stock_transfers FOR ALL TO authenticated
  USING (company_id = public.get_user_company(auth.uid()) AND public.company_is_active(company_id))
  WITH CHECK (company_id = public.get_user_company(auth.uid()) AND public.company_is_active(company_id));

CREATE POLICY "company members view transfer items"
  ON public.stock_transfer_items FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.stock_transfers t
    WHERE t.id = transfer_id
      AND (t.company_id = public.get_user_company(auth.uid()) OR public.is_super_admin(auth.uid()))));

CREATE POLICY "company members manage transfer items"
  ON public.stock_transfer_items FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.stock_transfers t
    WHERE t.id = transfer_id AND t.company_id = public.get_user_company(auth.uid())))
  WITH CHECK (EXISTS (SELECT 1 FROM public.stock_transfers t
    WHERE t.id = transfer_id AND t.company_id = public.get_user_company(auth.uid())));
