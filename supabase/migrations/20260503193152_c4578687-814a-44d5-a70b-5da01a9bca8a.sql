
-- 1. invoice_sequences
CREATE TABLE public.invoice_sequences (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL,
  branch_id uuid NOT NULL,
  punto_venta integer NOT NULL,
  tipo_comprobante text NOT NULL,
  last_number bigint NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (branch_id, punto_venta, tipo_comprobante)
);
ALTER TABLE public.invoice_sequences ENABLE ROW LEVEL SECURITY;
CREATE POLICY "company members view sequences" ON public.invoice_sequences
  FOR SELECT TO authenticated
  USING (company_id = get_user_company(auth.uid()) OR is_super_admin(auth.uid()));
CREATE POLICY "company members manage sequences" ON public.invoice_sequences
  FOR ALL TO authenticated
  USING (company_id = get_user_company(auth.uid()) AND company_is_active(company_id))
  WITH CHECK (company_id = get_user_company(auth.uid()) AND company_is_active(company_id));
CREATE TRIGGER trg_invoice_sequences_updated BEFORE UPDATE ON public.invoice_sequences
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 2. fiscal_logs
CREATE TABLE public.fiscal_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL,
  sale_id uuid,
  provider text NOT NULL DEFAULT 'simulator',
  status text NOT NULL,
  cae text,
  cae_vencimiento date,
  numero_comprobante text,
  request jsonb,
  response jsonb,
  error text,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.fiscal_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "company members view fiscal_logs" ON public.fiscal_logs
  FOR SELECT TO authenticated
  USING (company_id = get_user_company(auth.uid()) OR is_super_admin(auth.uid()));
CREATE POLICY "company members insert fiscal_logs" ON public.fiscal_logs
  FOR INSERT TO authenticated
  WITH CHECK (company_id = get_user_company(auth.uid()));
CREATE INDEX idx_fiscal_logs_sale ON public.fiscal_logs(sale_id);

-- 3. Sales fiscal columns
ALTER TABLE public.sales
  ADD COLUMN IF NOT EXISTS subtotal_neto numeric NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS iva_21 numeric NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS iva_105 numeric NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS iva_27 numeric NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS exento numeric NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS punto_venta integer;

-- 4. next_invoice_number atomic
CREATE OR REPLACE FUNCTION public.next_invoice_number(
  _company_id uuid,
  _branch_id uuid,
  _punto_venta integer,
  _tipo text
) RETURNS bigint
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  next_num bigint;
BEGIN
  INSERT INTO public.invoice_sequences (company_id, branch_id, punto_venta, tipo_comprobante, last_number)
  VALUES (_company_id, _branch_id, _punto_venta, _tipo, 1)
  ON CONFLICT (branch_id, punto_venta, tipo_comprobante)
  DO UPDATE SET last_number = invoice_sequences.last_number + 1, updated_at = now()
  RETURNING last_number INTO next_num;
  RETURN next_num;
END;
$$;
