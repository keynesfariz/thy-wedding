begin;
select no_plan();
select ok(not has_function_privilege('anon',p.oid,'execute')
  and not has_function_privilege('authenticated',p.oid,'execute')
  and has_function_privilege('service_role',p.oid,'execute'), p.proname || ' is server only')
from pg_proc p where pronamespace='public'::regnamespace and proname like 'invitation_%';
select is((select count(*) from public.invitation_availability('missing')),0::bigint,'unknown slug is closed');
select * from finish();
rollback;
