
REVOKE EXECUTE ON FUNCTION public.is_portal_customer_of(uuid, uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.get_customer_id_for_user(uuid, uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.user_owns_order(uuid, uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.driver_assigned_to_order(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_portal_customer_of(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_customer_id_for_user(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.user_owns_order(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.driver_assigned_to_order(uuid, uuid) TO authenticated;
