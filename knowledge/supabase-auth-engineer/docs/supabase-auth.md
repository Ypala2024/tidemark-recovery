# Login: Supabase Auth (email + Google) and one super admin

- Client: `@supabase/supabase-js@2` from a CDN; `createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY)`.
- Email: `auth.signUp`, `auth.signInWithPassword`, `auth.resetPasswordForEmail`, `auth.signOut`.
- Google: `auth.signInWithOAuth({ provider: 'google', options: { redirectTo } })`. Needs a Google Cloud OAuth client (Web), with the Supabase callback URL as redirect URI.
- **profiles** table: `id` (= auth.users.id), `email`, `role` (`user` | `super_admin`, default `user`). RLS: a user reads only their own row and **can never change `role`** (trigger resets it unless the request comes from the SQL editor/service role).
- Promote the owner once with `supabase/manual/promote-super-admin.sql`.
- URL Configuration: Site URL = the Netlify address; redirect URLs `https://<site>.netlify.app/**` and `http://localhost:8888/**`.
- **Never** use the secret/service_role key in this app.

Sources: https://supabase.com/docs/guides/auth · https://supabase.com/docs/guides/auth/social-login/auth-google · https://supabase.com/docs/guides/database/postgres/row-level-security (retrieved 13 Dec 2026). Same pattern already proven in `Ypala2024/tidemark` (`supabase/schema.sql`).

Retrieved: 13 Dec 2026
