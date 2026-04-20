
User created a test company. Now another user (alfredobernard2025@gmail.com, id 5d549fc1...) tries to log in but can't enter. Looking at network requests:

- Login succeeds (200)
- GET user_roles for that user → returns `[]` (empty)

So the user has no role assigned. In `app.tsx`, when `roles.length === 0`, it shows "Esperando asignación". That's why they can't enter.

The super admin created the company but didn't assign this user as owner. The "owner email" field in the create dialog only searches by name in `profiles` (fuzzy ilike), which is buggy and didn't work.

Need to add a way for super admin to assign existing users as owner/cashier of a company. Best approach: in the super admin edit dialog (or a new "Manage users" section per company), let super admin pick a registered user by email and assign role + company.

Since we can't query auth.users from client, we need either:
1. An edge function / server function with admin client to look up by email
2. Use profiles table — but profiles only has full_name, not email

Best: create a server function using `supabaseAdmin` to look up user by email and insert role.

Plan should be concise: add user assignment UI in super admin.
