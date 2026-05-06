
-- 1) Feature flag + slug en companies
ALTER TABLE public.companies
  ADD COLUMN IF NOT EXISTS module_customer_portal boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS customer_portal_slug text UNIQUE,
  ADD COLUMN IF NOT EXISTS portal_min_order numeric NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS portal_welcome text;

-- 2) Customers: vínculo con auth + habilitación en portal
ALTER TABLE public.customers
  ADD COLUMN IF NOT EXISTS user_id uuid,
  ADD COLUMN IF NOT EXISTS portal_enabled boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS price_list_id uuid;

CREATE UNIQUE INDEX IF NOT EXISTS customers_user_id_company_uniq
  ON public.customers(company_id, user_id) WHERE user_id IS NOT NULL;

-- 3) Roles nuevos
DO $$ BEGIN
  ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'customer';
EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN
  ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'driver';
EXCEPTION WHEN others THEN NULL; END $$;

-- 4) Enums de orders
DO $$ BEGIN
  CREATE TYPE public.order_status AS ENUM
    ('pending','confirmed','preparing','ready','in_transit','delivered','cancelled');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.order_payment_status AS ENUM ('unpaid','paid','partial');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.order_delivery_method AS ENUM ('pickup','delivery');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 5) Tablas
CREATE TABLE IF NOT EXISTS public.orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL,
  customer_id uuid NOT NULL,
  branch_id uuid,
  delivery_branch_id uuid,
  status public.order_status NOT NULL DEFAULT 'pending',
  payment_status public.order_payment_status NOT NULL DEFAULT 'unpaid',
  delivery_method public.order_delivery_method NOT NULL DEFAULT 'pickup',
  delivery_address text,
  delivery_notes text,
  requested_date timestamptz,
  subtotal numeric NOT NULL DEFAULT 0,
  discount numeric NOT NULL DEFAULT 0,
  total numeric NOT NULL DEFAULT 0,
  notes text,
  sale_id uuid,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS orders_company_idx ON public.orders(company_id);
CREATE INDEX IF NOT EXISTS orders_customer_idx ON public.orders(customer_id);
CREATE INDEX IF NOT EXISTS orders_status_idx ON public.orders(status);

CREATE TABLE IF NOT EXISTS public.order_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  product_id uuid,
  product_name text NOT NULL,
  qty numeric NOT NULL,
  unit_price numeric NOT NULL,
  discount numeric NOT NULL DEFAULT 0,
  subtotal numeric NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS order_items_order_idx ON public.order_items(order_id);

CREATE TABLE IF NOT EXISTS public.order_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  status public.order_status NOT NULL,
  note text,
  location text,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS order_events_order_idx ON public.order_events(order_id);

CREATE TABLE IF NOT EXISTS public.deliveries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  driver_id uuid,
  assigned_at timestamptz,
  picked_up_at timestamptz,
  delivered_at timestamptz,
  signature_url text,
  proof_photo_url text,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS deliveries_driver_idx ON public.deliveries(driver_id);
CREATE INDEX IF NOT EXISTS deliveries_order_idx ON public.deliveries(order_id);

-- updated_at triggers
DROP TRIGGER IF EXISTS trg_orders_updated_at ON public.orders;
CREATE TRIGGER trg_orders_updated_at BEFORE UPDATE ON public.orders
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_deliveries_updated_at ON public.deliveries;
CREATE TRIGGER trg_deliveries_updated_at BEFORE UPDATE ON public.deliveries
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 6) Helpers
CREATE OR REPLACE FUNCTION public.is_portal_customer_of(_user_id uuid, _company_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.customers c
    WHERE c.user_id = _user_id AND c.company_id = _company_id AND c.portal_enabled = true
  )
$$;

CREATE OR REPLACE FUNCTION public.get_customer_id_for_user(_user_id uuid, _company_id uuid)
RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT id FROM public.customers
  WHERE user_id = _user_id AND company_id = _company_id LIMIT 1
$$;

CREATE OR REPLACE FUNCTION public.user_owns_order(_user_id uuid, _order_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.orders o
    JOIN public.customers c ON c.id = o.customer_id
    WHERE o.id = _order_id AND c.user_id = _user_id
  )
$$;

CREATE OR REPLACE FUNCTION public.driver_assigned_to_order(_user_id uuid, _order_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.deliveries d
    WHERE d.order_id = _order_id AND d.driver_id = _user_id
  )
$$;

-- 7) RLS
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.deliveries ENABLE ROW LEVEL SECURITY;

-- orders
CREATE POLICY "company members manage orders" ON public.orders
  FOR ALL TO authenticated
  USING (company_id = get_user_company(auth.uid()) OR is_super_admin(auth.uid()))
  WITH CHECK (company_id = get_user_company(auth.uid()));

CREATE POLICY "customer views own orders" ON public.orders
  FOR SELECT TO authenticated
  USING (public.user_owns_order(auth.uid(), id));

CREATE POLICY "customer creates own orders" ON public.orders
  FOR INSERT TO authenticated
  WITH CHECK (
    customer_id = public.get_customer_id_for_user(auth.uid(), company_id)
    AND public.is_portal_customer_of(auth.uid(), company_id)
    AND EXISTS (SELECT 1 FROM public.companies c
                WHERE c.id = company_id AND c.module_customer_portal = true
                AND c.subscription_status IN ('active','trial'))
  );

CREATE POLICY "driver views assigned orders" ON public.orders
  FOR SELECT TO authenticated
  USING (public.driver_assigned_to_order(auth.uid(), id));

-- order_items
CREATE POLICY "company members manage order_items" ON public.order_items
  FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_id
         AND (o.company_id = get_user_company(auth.uid()) OR is_super_admin(auth.uid()))))
  WITH CHECK (EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_id
         AND o.company_id = get_user_company(auth.uid())));

CREATE POLICY "customer views own order_items" ON public.order_items
  FOR SELECT TO authenticated
  USING (public.user_owns_order(auth.uid(), order_id));

CREATE POLICY "customer creates own order_items" ON public.order_items
  FOR INSERT TO authenticated
  WITH CHECK (public.user_owns_order(auth.uid(), order_id));

CREATE POLICY "driver views assigned order_items" ON public.order_items
  FOR SELECT TO authenticated
  USING (public.driver_assigned_to_order(auth.uid(), order_id));

-- order_events
CREATE POLICY "company members manage order_events" ON public.order_events
  FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_id
         AND (o.company_id = get_user_company(auth.uid()) OR is_super_admin(auth.uid()))))
  WITH CHECK (EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_id
         AND o.company_id = get_user_company(auth.uid())));

CREATE POLICY "customer views own order_events" ON public.order_events
  FOR SELECT TO authenticated
  USING (public.user_owns_order(auth.uid(), order_id));

CREATE POLICY "driver views assigned order_events" ON public.order_events
  FOR SELECT TO authenticated
  USING (public.driver_assigned_to_order(auth.uid(), order_id));

CREATE POLICY "driver inserts assigned order_events" ON public.order_events
  FOR INSERT TO authenticated
  WITH CHECK (public.driver_assigned_to_order(auth.uid(), order_id));

-- deliveries
CREATE POLICY "company members manage deliveries" ON public.deliveries
  FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_id
         AND (o.company_id = get_user_company(auth.uid()) OR is_super_admin(auth.uid()))))
  WITH CHECK (EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_id
         AND o.company_id = get_user_company(auth.uid())));

CREATE POLICY "driver views own deliveries" ON public.deliveries
  FOR SELECT TO authenticated USING (driver_id = auth.uid());

CREATE POLICY "driver updates own deliveries" ON public.deliveries
  FOR UPDATE TO authenticated USING (driver_id = auth.uid())
  WITH CHECK (driver_id = auth.uid());

CREATE POLICY "customer views own deliveries" ON public.deliveries
  FOR SELECT TO authenticated
  USING (public.user_owns_order(auth.uid(), order_id));
