-- Promote the owner to super_admin. Run by hand in the Supabase SQL editor, once.
-- 1. Sign up on the site and confirm your email first.
-- 2. Find your user id: Authentication → Users → click your user → copy "User UID".
-- 3. Paste it below (keep the quotes) and run. Use the UUID, not the email (decision D10 / Ines R1).

update public.profiles
set role = 'super_admin'
where id = '00000000-0000-0000-0000-000000000000';  -- <- your User UID here

-- Check: exactly one row should say super_admin.
select id, email, role from public.profiles where role = 'super_admin';

-- To demote later:
-- update public.profiles set role = 'user' where id = '<uuid>';
