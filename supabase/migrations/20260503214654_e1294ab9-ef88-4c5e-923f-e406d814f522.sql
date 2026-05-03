-- Helper: count distinct users per company
CREATE OR REPLACE FUNCTION public.company_user_count(_company_id uuid)
RETURNS integer
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT COUNT(DISTINCT user_id)::int FROM public.user_roles WHERE company_id = _company_id
$$;

-- RLS: owners manage non-owner roles within their company
DROP POLICY IF EXISTS "owner manages company team" ON public.user_roles;
CREATE POLICY "owner manages company team" ON public.user_roles
FOR ALL TO authenticated
USING (
  company_id IS NOT NULL
  AND user_has_company_role(auth.uid(), company_id, 'owner'::app_role)
  AND role <> 'super_admin'::app_role
  AND role <> 'owner'::app_role
)
WITH CHECK (
  company_id IS NOT NULL
  AND user_has_company_role(auth.uid(), company_id, 'owner'::app_role)
  AND role <> 'super_admin'::app_role
  AND role <> 'owner'::app_role
);

-- Default permissions for new roles
-- admin: everything except subscription
INSERT INTO public.role_permissions (role, module, enabled) VALUES
  ('admin','pos',true),('admin','sales',true),('admin','invoicing',true),
  ('admin','products',true),('admin','customers',true),
  ('admin','inventory',true),('admin','inventory_recv',true),('admin','inventory_trans',true),
  ('admin','inventory_adj',true),('admin','inventory_count',true),
  ('admin','dashboard',true),
  ('admin','admin_company',true),('admin','admin_branches',true),('admin','admin_team',true),
  ('admin','admin_subs',false),('admin','admin_settings',true)
ON CONFLICT (role, module) DO NOTHING;

-- supervisor: operativo + inventario, sin administración
INSERT INTO public.role_permissions (role, module, enabled) VALUES
  ('supervisor','pos',true),('supervisor','sales',true),('supervisor','invoicing',true),
  ('supervisor','products',true),('supervisor','customers',true),
  ('supervisor','inventory',true),('supervisor','inventory_recv',true),('supervisor','inventory_trans',true),
  ('supervisor','inventory_adj',true),('supervisor','inventory_count',true),
  ('supervisor','dashboard',true),
  ('supervisor','admin_company',false),('supervisor','admin_branches',false),('supervisor','admin_team',false),
  ('supervisor','admin_subs',false),('supervisor','admin_settings',false)
ON CONFLICT (role, module) DO NOTHING;

-- stocker (repositor): solo inventario
INSERT INTO public.role_permissions (role, module, enabled) VALUES
  ('stocker','pos',false),('stocker','sales',false),('stocker','invoicing',false),
  ('stocker','products',true),('stocker','customers',false),
  ('stocker','inventory',true),('stocker','inventory_recv',true),('stocker','inventory_trans',true),
  ('stocker','inventory_adj',true),('stocker','inventory_count',true),
  ('stocker','dashboard',false),
  ('stocker','admin_company',false),('stocker','admin_branches',false),('stocker','admin_team',false),
  ('stocker','admin_subs',false),('stocker','admin_settings',false)
ON CONFLICT (role, module) DO NOTHING;