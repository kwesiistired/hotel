create table roles(id serial primary key, name text unique not null);
insert into roles(name) values ('admin'),('auditor'),('manager'),('receptionist'),('housekeeping'),('guest');

create table users(
  id uuid primary key default gen_random_uuid(),
  full_name text, email text unique not null,
  password_hash text not null,          -- Argon2id encoded string
  salt text not null,                   -- 16 random bytes (hex), unique per user
  role_id int not null references roles(id),
  totp_secret text,                     -- AES-256-GCM encrypted
  totp_enabled boolean default false,
  created_at timestamptz default now()
);
-- Deleted users are archived here, never lost
create table deleted_users(like users, deleted_at timestamptz default now(), deleted_by uuid);

create table permissions(role_id int references roles(id), action text, primary key(role_id, action));
create table rooms(id serial primary key, number text unique, type text, price numeric, status text default 'available');
-- no FK on guest_id so booking history survives user deletion
create table bookings(id serial primary key, guest_id uuid, room_id int references rooms(id),
  check_in date, check_out date, status text default 'booked', created_at timestamptz default now());
create table housekeeping_tasks(id serial primary key, room_id int references rooms(id), task text, done boolean default false);
create table audit_log(id bigserial primary key, actor uuid, action text, target uuid, detail text, at timestamptz default now());
create table config_snapshots(id serial primary key, config jsonb, created_by uuid, created_at timestamptz default now());

-- RLS on, no policies: only the Edge Functions (service role) can touch data
alter table roles enable row level security; alter table users enable row level security;
alter table deleted_users enable row level security; alter table permissions enable row level security;
alter table rooms enable row level security; alter table bookings enable row level security;
alter table housekeeping_tasks enable row level security; alter table audit_log enable row level security;
alter table config_snapshots enable row level security;

create function delete_user(uid uuid, by uuid) returns void language plpgsql security definer as $$
begin
  insert into deleted_users select u.*, now(), by from users u where u.id = uid;
  delete from users where id = uid;
end $$;

-- auditor = everything admin has EXCEPT roles.change (and admin targets, enforced in code)
insert into permissions select r.id, a from roles r, unnest(array[
 'users.view','users.create','users.delete','roles.change','rooms.manage','bookings.view',
 'bookings.manage','housekeeping.update','audit.view','backup.run','config.restore']) a where r.name='admin';
insert into permissions select r.id, a from roles r, unnest(array[
 'users.view','users.create','users.delete','rooms.manage','bookings.view',
 'bookings.manage','housekeeping.update','audit.view','backup.run','config.restore']) a where r.name='auditor';
insert into permissions select r.id, a from roles r, unnest(array['users.view','rooms.manage','bookings.view','bookings.manage','housekeeping.update','audit.view']) a where r.name='manager';
insert into permissions select r.id, a from roles r, unnest(array['bookings.view','bookings.manage']) a where r.name='receptionist';
insert into permissions select r.id, a from roles r, unnest(array['housekeeping.update']) a where r.name='housekeeping';
insert into permissions select r.id, a from roles r, unnest(array['bookings.own']) a where r.name='guest';

-- sample hotel data
insert into rooms(number,type,price,status) values
('101','Single',80,'available'),('102','Single',80,'occupied'),('201','Double',120,'available'),
('202','Double',120,'cleaning'),('301','Suite',250,'available'),('302','Suite',260,'occupied'),('401','Penthouse',500,'available');
insert into housekeeping_tasks(room_id,task) values (4,'Full clean'),(2,'Restock minibar'),(6,'Change linen');

-- nightly backup 02:00 UTC (fill in project ref + CRON_SECRET, then run once)
-- create extension if not exists pg_cron; create extension if not exists pg_net;
-- select cron.schedule('nightly-backup','0 2 * * *', $$ select net.http_post(
--   url:='https://<PROJECT_REF>.supabase.co/functions/v1/backup',
--   headers:='{"x-cron-secret":"<CRON_SECRET>"}'::jsonb) $$);
