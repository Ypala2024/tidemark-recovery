---
name: supabase-auth
description: Supabase Auth setup for Tidemark Recovery: email/password, Google, profiles table and the super_admin role check. Use for any login or role code.
---

# supabase-auth

- Browser: `supabase.createClient(url, publishableKey)` with values from `/api/config`.
- Sign up/in: `signUp`, `signInWithPassword`, `resetPasswordForEmail(email, {redirectTo})`, `signInWithOAuth({provider:'google', options:{redirectTo: location.origin + '/agents.html'}})`.
- Server check (every agent function):
  1. `Authorization: Bearer <access_token>` from the browser session.
  2. `GET {SUPABASE_URL}/auth/v1/user` with headers `apikey: <publishable>` and the bearer → user.
  3. `GET {SUPABASE_URL}/rest/v1/profiles?id=eq.<user.id>&select=role` with the same headers → must be `super_admin`.
- SQL in `supabase/migrations/001_profiles.sql`; promote with `supabase/manual/promote-super-admin.sql`.
