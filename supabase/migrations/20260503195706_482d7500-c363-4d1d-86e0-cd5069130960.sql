
ALTER TABLE public.customers ADD COLUMN IF NOT EXISTS discount_default numeric NOT NULL DEFAULT 0;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS unit text NOT NULL DEFAULT 'unidad';
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS volume_m3 numeric NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS public.discount_rules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL,
  name text NOT NULL,
  active boolean NOT NULL DEFAULT true,
  priority int NOT NULL DEFAULT 100,
  scope text NOT NULL CHECK (scope IN ('customer','product','category','global')),
  customer_id uuid,
  product_id uuid,
  category text,
  metric text NOT NULL CHECK (metric IN ('qty','volume_m3','amount')),
  min_value numeric NOT NULL DEFAULT 0,
  discount_type text NOT NULL CHECK (discount_type IN ('percent','fixed')),
  discount_value numeric NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_discount_rules_company ON public.discount_rules(company_id, active);
CREATE INDEX IF NOT EXISTS idx_discount_rules_customer ON public.discount_rules(customer_id);
CREATE INDEX IF NOT EXISTS idx_discount_rules_product ON public.discount_rules(product_id);

ALTER TABLE public.discount_rules ENABLE ROW LEVEL SECURITY;

CREATE POLICY "company members view discount_rules" ON public.discount_rules
  FOR SELECT TO authenticated
  USING ((company_id = get_user_company(auth.uid())) OR is_super_admin(auth.uid()));

CREATE POLICY "owner manages discount_rules" ON public.discount_rules
  FOR ALL TO authenticated
  USING (user_has_company_role(auth.uid(), company_id, 'owner'::app_role) AND company_is_active(company_id))
  WITH CHECK (user_has_company_role(auth.uid(), company_id, 'owner'::app_role) AND company_is_active(company_id));

CREATE TRIGGER trg_discount_rules_updated_at
  BEFORE UPDATE ON public.discount_rules
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

INSERT INTO public.role_permissions (role, module, enabled) VALUES
  ('super_admin','discounts',true),
  ('owner','discounts',true),
  ('cashier','discounts',false)
ON CONFLICT DO NOTHING;
