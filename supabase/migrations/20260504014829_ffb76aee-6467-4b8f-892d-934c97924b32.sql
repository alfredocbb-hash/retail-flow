ALTER TABLE public.user_roles ADD COLUMN IF NOT EXISTS branch_id uuid REFERENCES public.branches(id) ON DELETE SET NULL;

DROP FUNCTION IF EXISTS public.get_company_users(uuid);
CREATE OR REPLACE FUNCTION public.get_company_users(_company_id uuid)
RETURNS TABLE(role_id uuid, user_id uuid, role app_role, full_name text,
              email text, created_at timestamptz, branch_id uuid, branch_name text)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT (public.is_super_admin(auth.uid())
          OR public.user_has_company_role(auth.uid(), _company_id, 'owner'::app_role)
          OR public.user_has_company_role(auth.uid(), _company_id, 'admin'::app_role)) THEN
    RAISE EXCEPTION 'forbidden';
  END IF;
  RETURN QUERY
  SELECT ur.id, ur.user_id, ur.role, p.full_name, u.email::text, ur.created_at,
         ur.branch_id, b.name
  FROM public.user_roles ur
  LEFT JOIN public.profiles p ON p.id = ur.user_id
  LEFT JOIN auth.users u ON u.id = ur.user_id
  LEFT JOIN public.branches b ON b.id = ur.branch_id
  WHERE ur.company_id = _company_id
  ORDER BY ur.created_at ASC;
END;
$$;