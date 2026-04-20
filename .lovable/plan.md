
User says "no me deja editar la empresa" while on /super-admin. They're a super_admin. Looking at the super-admin page, the only "edit" actions on a company card are:
- Plan select (changePlan → UPDATE companies)
- Subscription switch (toggleStatus → UPDATE companies + INSERT subscription_logs)

There is no full "edit empresa" form (name, contact email, logo). The user likely expects to click on the company and edit its full details. The plan/switch should work via "super_admin manages companies" RLS (ALL command).

Two possibilities:
1. They literally can't change plan/switch (RLS issue) — unlikely since policy uses `is_super_admin` ALL.
2. They want to edit other fields (name, email, logo) and there's no UI for it.

Most likely #2 — the UI lacks an edit dialog. Plan: add an "Edit company" dialog reachable from each card, allowing super_admin to update name, contact_email, plan_type, subscription_status, and logo_url.

Keep it simple and concise.
