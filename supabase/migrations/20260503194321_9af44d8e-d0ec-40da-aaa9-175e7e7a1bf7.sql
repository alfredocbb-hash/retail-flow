
CREATE TABLE public.role_permissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  role app_role NOT NULL,
  module text NOT NULL,
  enabled boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (role, module)
);

ALTER TABLE public.role_permissions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "anyone authenticated reads role_permissions"
  ON public.role_permissions FOR SELECT TO authenticated
  USING (true);

CREATE POLICY "super_admin manages role_permissions"
  ON public.role_permissions FOR ALL TO authenticated
  USING (public.is_super_admin(auth.uid()))
  WITH CHECK (public.is_super_admin(auth.uid()));

CREATE TRIGGER role_permissions_updated_at
  BEFORE UPDATE ON public.role_permissions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Seed defaults
INSERT INTO public.role_permissions (role, module, enabled) VALUES
  ('owner','pos',true),
  ('owner','sales',true),
  ('owner','products',true),
  ('owner','customers',true),
  ('owner','inventory',true),
  ('owner','inventory_recv',true),
  ('owner','inventory_trans',true),
  ('owner','inventory_adj',true),
  ('owner','inventory_count',true),
  ('owner','dashboard',true),
  ('owner','admin_company',true),
  ('owner','admin_branches',true),
  ('owner','admin_team',true),
  ('owner','admin_subs',true),
  ('owner','admin_settings',true),
  ('owner','invoicing',true),
  ('cashier','pos',true),
  ('cashier','customers',true),
  ('cashier','sales',false),
  ('cashier','products',false),
  ('cashier','inventory',false),
  ('cashier','inventory_recv',false),
  ('cashier','inventory_trans',false),
  ('cashier','inventory_adj',false),
  ('cashier','inventory_count',false),
  ('cashier','dashboard',false),
  ('cashier','admin_company',false),
  ('cashier','admin_branches',false),
  ('cashier','admin_team',false),
  ('cashier','admin_subs',false),
  ('cashier','admin_settings',false),
  ('cashier','invoicing',false);

CREATE OR REPLACE FUNCTION public.has_module_access(_role app_role, _module text)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT COALESCE(
    (SELECT enabled FROM public.role_permissions WHERE role = _role AND module = _module),
    true
  )
$$;
