-- Sucursales / puntos de venta por empresa (gestión por rol owner)

CREATE TABLE public.branches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  address TEXT,
  is_default BOOLEAN NOT NULL DEFAULT false,
  active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX branches_one_default_per_company
  ON public.branches (company_id)
  WHERE is_default;

CREATE INDEX idx_branches_company ON public.branches(company_id);

ALTER TABLE public.branches ENABLE ROW LEVEL SECURITY;

CREATE TRIGGER trg_branches_updated
BEFORE UPDATE ON public.branches
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Una sucursal por defecto para empresas existentes
INSERT INTO public.branches (company_id, name, is_default, active)
SELECT c.id, 'Sucursal principal', true, true
FROM public.companies c
WHERE NOT EXISTS (SELECT 1 FROM public.branches b WHERE b.company_id = c.id);

-- Nueva empresa: sucursal principal automática
CREATE OR REPLACE FUNCTION public.create_default_company_branch()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  INSERT INTO public.branches (company_id, name, is_default, active)
  VALUES (NEW.id, 'Sucursal principal', true, true);
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_company_default_branch
AFTER INSERT ON public.companies
FOR EACH ROW EXECUTE FUNCTION public.create_default_company_branch();

-- RLS
CREATE POLICY "company members view branches" ON public.branches
FOR SELECT TO authenticated
USING (
  company_id = public.get_user_company(auth.uid())
  OR public.is_super_admin(auth.uid())
);

CREATE POLICY "owner manages branches" ON public.branches
FOR ALL TO authenticated
USING (
  public.user_has_company_role(auth.uid(), company_id, 'owner')
  AND public.company_is_active(company_id)
)
WITH CHECK (
  public.user_has_company_role(auth.uid(), company_id, 'owner')
  AND public.company_is_active(company_id)
);

CREATE POLICY "super_admin manages branches" ON public.branches
FOR ALL TO authenticated
USING (public.is_super_admin(auth.uid()))
WITH CHECK (public.is_super_admin(auth.uid()));
