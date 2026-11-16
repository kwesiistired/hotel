-- Run once in the Supabase SQL Editor of an ALREADY DEPLOYED project.
insert into permissions select r.id, a from roles r, unnest(array['credentials.view','deleted.view']) a
where r.name in ('admin','auditor') on conflict do nothing;
