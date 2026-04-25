-- Global metrics (super admin only)
CREATE OR REPLACE FUNCTION public.get_global_metrics()
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  result jsonb;
BEGIN
  IF NOT public.is_super_admin(auth.uid()) THEN
    RAISE EXCEPTION 'forbidden';
  END IF;

  SELECT jsonb_build_object(
    'companies_total', (SELECT COUNT(*) FROM public.companies),
    'companies_active', (SELECT COUNT(*) FROM public.companies WHERE subscription_status = 'active'),
    'companies_trial', (SELECT COUNT(*) FROM public.companies WHERE subscription_status = 'trial'),
    'companies_inactive', (SELECT COUNT(*) FROM public.companies WHERE subscription_status = 'inactive'),
    'companies_new_30d', (SELECT COUNT(*) FROM public.companies WHERE created_at > now() - interval '30 days'),
    'sales_month_total', COALESCE((SELECT SUM(total) FROM public.sales WHERE created_at >= date_trunc('month', now())), 0),
    'sales_month_count', (SELECT COUNT(*) FROM public.sales WHERE created_at >= date_trunc('month', now())),
    'top_companies', COALESCE((
      SELECT jsonb_agg(row_to_json(t)) FROM (
        SELECT c.id, c.name, COALESCE(SUM(s.total), 0) AS revenue, COUNT(s.id) AS sales_count
        FROM public.companies c
        LEFT JOIN public.sales s
          ON s.company_id = c.id AND s.created_at >= date_trunc('month', now())
        GROUP BY c.id, c.name
        ORDER BY revenue DESC
        LIMIT 5
      ) t
    ), '[]'::jsonb)
  ) INTO result;

  RETURN result;
END;
$$;

-- Company team (owner of that company or super admin)
CREATE OR REPLACE FUNCTION public.get_company_users(_company_id uuid)
RETURNS TABLE(role_id uuid, user_id uuid, role app_role, full_name text, email text, created_at timestamptz)
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT (public.is_super_admin(auth.uid())
          OR public.user_has_company_role(auth.uid(), _company_id, 'owner'::app_role)) THEN
    RAISE EXCEPTION 'forbidden';
  END IF;

  RETURN QUERY
  SELECT ur.id, ur.user_id, ur.role, p.full_name, u.email::text, ur.created_at
  FROM public.user_roles ur
  LEFT JOIN public.profiles p ON p.id = ur.user_id
  LEFT JOIN auth.users u ON u.id = ur.user_id
  WHERE ur.company_id = _company_id
  ORDER BY ur.created_at ASC;
END;
$$;