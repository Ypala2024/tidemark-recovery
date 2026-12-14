# Verifying a user on the server
Source: https://supabase.com/docs/reference/javascript/auth-getuser · https://supabase.com/docs/guides/api · Retrieved: 13 Dec 2026

`getUser()` validates the access token with the Auth server. The REST equivalent is `GET {SUPABASE_URL}/auth/v1/user` with headers `apikey: <publishable key>` and `Authorization: Bearer <access token>`; it returns the user or 401.
Then read the role through PostgREST: `GET {SUPABASE_URL}/rest/v1/profiles?id=eq.<id>&select=role` with the same headers (RLS lets a user read their own row).
