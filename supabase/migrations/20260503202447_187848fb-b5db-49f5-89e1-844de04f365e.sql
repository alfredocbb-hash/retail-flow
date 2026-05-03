-- Unique index for non-batched stock (no expires_at)
CREATE UNIQUE INDEX IF NOT EXISTS branch_stock_branch_product_no_expiry
  ON public.branch_stock (branch_id, product_id)
  WHERE expires_at IS NULL;

-- Backfill: for products with stock > 0 missing a branch_stock row in any branch of the company,
-- create one in the first branch of that company.
INSERT INTO public.branch_stock (branch_id, product_id, stock, min_stock)
SELECT b.id, p.id, p.stock, p.min_stock
FROM public.products p
JOIN LATERAL (
  SELECT id FROM public.branches
  WHERE company_id = p.company_id AND active = true
  ORDER BY created_at ASC
  LIMIT 1
) b ON true
WHERE p.stock > 0
  AND NOT EXISTS (
    SELECT 1 FROM public.branch_stock bs
    JOIN public.branches br ON br.id = bs.branch_id
    WHERE bs.product_id = p.id AND br.company_id = p.company_id
  );