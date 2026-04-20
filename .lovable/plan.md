
User wants alfredocbb@gmail.com as super admin, then test the full flow. Looking at auth logs, that user already signed up and logged in successfully (user_id: ad869d84-2e07-43bd-9456-c11ad56e1de6). I need to check if they already have the super_admin role.

Let me plan: assign super_admin role to that user via DB insert, then verify by browsing the app.
