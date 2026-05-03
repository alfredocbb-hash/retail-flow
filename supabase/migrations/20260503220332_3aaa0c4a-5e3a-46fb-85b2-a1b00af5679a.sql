
-- Allow company admins to manage their team (excluding owner/super_admin)
CREATE POLICY "admin manages company team"
ON public.user_roles
FOR ALL
TO authenticated
USING (
  company_id IS NOT NULL
  AND user_has_company_role(auth.uid(), company_id, 'admin'::app_role)
  AND role <> 'super_admin'::app_role
  AND role <> 'owner'::app_role
)
WITH CHECK (
  company_id IS NOT NULL
  AND user_has_company_role(auth.uid(), company_id, 'admin'::app_role)
  AND role <> 'super_admin'::app_role
  AND role <> 'owner'::app_role
);

-- Allow owner/admin to view profiles of users in their company
CREATE POLICY "company managers view team profiles"
ON public.profiles
FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.user_roles ur
    WHERE ur.user_id = profiles.id
      AND ur.company_id IS NOT NULL
      AND (
        user_has_company_role(auth.uid(), ur.company_id, 'owner'::app_role)
        OR user_has_company_role(auth.uid(), ur.company_id, 'admin'::app_role)
      )
  )
);

-- Allow owner/admin to update profile names of team members (not owners/super_admins)
CREATE POLICY "company managers update team profiles"
ON public.profiles
FOR UPDATE
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.user_roles ur
    WHERE ur.user_id = profiles.id
      AND ur.company_id IS NOT NULL
      AND (
        user_has_company_role(auth.uid(), ur.company_id, 'owner'::app_role)
        OR user_has_company_role(auth.uid(), ur.company_id, 'admin'::app_role)
      )
  )
  AND NOT EXISTS (
    SELECT 1 FROM public.user_roles ur2
    WHERE ur2.user_id = profiles.id
      AND ur2.role IN ('owner'::app_role, 'super_admin'::app_role)
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.user_roles ur
    WHERE ur.user_id = profiles.id
      AND ur.company_id IS NOT NULL
      AND (
        user_has_company_role(auth.uid(), ur.company_id, 'owner'::app_role)
        OR user_has_company_role(auth.uid(), ur.company_id, 'admin'::app_role)
      )
  )
);

-- Ensure admin role has access to team module
INSERT INTO public.role_permissions (role, module, enabled)
VALUES ('admin'::app_role, 'team', true)
ON CONFLICT DO NOTHING;
