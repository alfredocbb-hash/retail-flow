-- Datos fiscales para empresas
ALTER TABLE public.companies
  ADD COLUMN IF NOT EXISTS cuit text,
  ADD COLUMN IF NOT EXISTS razon_social text,
  ADD COLUMN IF NOT EXISTS condicion_iva text,
  ADD COLUMN IF NOT EXISTS punto_venta integer DEFAULT 1,
  ADD COLUMN IF NOT EXISTS direccion text,
  ADD COLUMN IF NOT EXISTS modo_fiscal text NOT NULL DEFAULT 'interno';

-- Datos fiscales para clientes
ALTER TABLE public.customers
  ADD COLUMN IF NOT EXISTS cuit text,
  ADD COLUMN IF NOT EXISTS condicion_iva text;

-- Alícuota IVA en productos
ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS iva_rate numeric NOT NULL DEFAULT 21;

-- Datos fiscales en ventas
ALTER TABLE public.sales
  ADD COLUMN IF NOT EXISTS tipo_comprobante text NOT NULL DEFAULT 'ticket',
  ADD COLUMN IF NOT EXISTS numero_comprobante text,
  ADD COLUMN IF NOT EXISTS cae text,
  ADD COLUMN IF NOT EXISTS cae_vencimiento date,
  ADD COLUMN IF NOT EXISTS qr_fiscal text,
  ADD COLUMN IF NOT EXISTS estado_fiscal text NOT NULL DEFAULT 'pendiente',
  ADD COLUMN IF NOT EXISTS error_fiscal text;