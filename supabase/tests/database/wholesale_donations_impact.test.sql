begin;

create extension if not exists pgtap with schema extensions;
select no_plan();

select ok((select relrowsecurity from pg_catalog.pg_class where oid = 'public.organizations'::regclass), 'organization profiles enable RLS');
select ok((select relrowsecurity from pg_catalog.pg_class where oid = 'public.donation_requests'::regclass), 'donation requests enable RLS');
select ok((select relrowsecurity from pg_catalog.pg_class where oid = 'public.donation_offers'::regclass), 'donation offers enable RLS');
select ok(not has_table_privilege('anon', 'public.donation_offers', 'SELECT,INSERT,UPDATE,DELETE'), 'anonymous users cannot read or alter donation offers');
select ok(not has_table_privilege('authenticated', 'public.donation_offers', 'INSERT,UPDATE,DELETE'), 'donation offers change only through guarded server functions');
select ok(not has_column_privilege('authenticated', 'public.organizations', 'owner_id', 'SELECT'), 'public organization queries never expose the owner user id');
select ok(not has_column_privilege('authenticated', 'public.donation_offers', 'donor_id', 'SELECT'), 'donation offers do not expose donor user ids');
select ok(has_function_privilege('authenticated', 'public.get_my_organization()', 'EXECUTE'), 'a guarded RPC returns only the current account organization');
select ok(not has_function_privilege('anon', 'public.get_my_organization()', 'EXECUTE'), 'anonymous users cannot read private organization ownership');
select ok(has_function_privilege('authenticated', 'public.submit_donation_offer(uuid,numeric,text)', 'EXECUTE'), 'authenticated users can submit a guarded donation offer');
select ok(not has_function_privilege('anon', 'public.submit_donation_offer(uuid,numeric,text)', 'EXECUTE'), 'anonymous users cannot submit donation offers');
select ok(has_function_privilege('authenticated', 'public.transition_donation_offer(uuid,text,numeric)', 'EXECUTE'), 'participants can request guarded donation transitions');
select ok(not has_function_privilege('service_role', 'public.transition_donation_offer(uuid,text,numeric)', 'EXECUTE'), 'service role cannot bypass donation transitions');
select ok(has_column_privilege('authenticated', 'public.listings', 'wholesale_min_quantity', 'INSERT,UPDATE'), 'sellers can save their volume threshold through listing RLS');
select ok(has_column_privilege('authenticated', 'public.listings', 'wholesale_price_mxn_minor', 'INSERT,UPDATE'), 'sellers can save their wholesale price through listing RLS');
select is((select proconfig from pg_catalog.pg_proc where oid = 'public.submit_donation_offer(uuid,numeric,text)'::regprocedure), array['search_path=""'], 'donation submission pins an empty search path');
select is((select proconfig from pg_catalog.pg_proc where oid = 'public.transition_donation_offer(uuid,text,numeric)'::regprocedure), array['search_path=""'], 'donation transitions pin an empty search path');

select * from finish();
rollback;
