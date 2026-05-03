ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'admin';
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'supervisor';
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'stocker';

ALTER TABLE public.companies
  ADD COLUMN IF NOT EXISTS user_limit integer NOT NULL DEFAULT 3;