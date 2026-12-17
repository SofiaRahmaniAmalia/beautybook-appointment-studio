create type public.app_role as enum ('admin', 'user');
create type public.booking_status as enum ('pending', 'confirmed', 'completed', 'cancelled');

-- roles
create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  role public.app_role not null,
  unique (user_id, role)
);
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;
revoke execute on function public.has_role(uuid, public.app_role) from public, anon;
grant execute on function public.has_role(uuid, public.app_role) to authenticated, service_role;

create policy "Users read own roles" on public.user_roles
  for select to authenticated using (user_id = (select auth.uid()));

-- profiles
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  phone text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
grant select, insert, update on public.profiles to authenticated;
grant all on public.profiles to service_role;
alter table public.profiles enable row level security;
create policy "Read own profile or admin" on public.profiles
  for select to authenticated
  using (id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin')));
create policy "Insert own profile" on public.profiles
  for insert to authenticated with check (id = (select auth.uid()));
create policy "Update own profile" on public.profiles
  for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- services
create table public.services (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text not null default '',
  category text not null default 'Lainnya',
  duration_minutes integer not null default 60 check (duration_minutes > 0 and duration_minutes <= 480),
  price integer not null default 0 check (price >= 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
grant select on public.services to anon;
grant select, insert, update, delete on public.services to authenticated;
grant all on public.services to service_role;
alter table public.services enable row level security;
create policy "Public reads active services" on public.services
  for select to anon using (is_active);
create policy "Signed-in reads active services, admin all" on public.services
  for select to authenticated
  using (is_active or (select public.has_role((select auth.uid()), 'admin')));
create policy "Admin inserts services" on public.services
  for insert to authenticated with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admin updates services" on public.services
  for update to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')))
  with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admin deletes services" on public.services
  for delete to authenticated using ((select public.has_role((select auth.uid()), 'admin')));

-- business hours (jadwal)
create table public.business_hours (
  day_of_week smallint primary key check (day_of_week between 0 and 6),
  is_open boolean not null default true,
  open_time time not null default '09:00',
  close_time time not null default '20:00',
  check (close_time > open_time)
);
grant select on public.business_hours to anon;
grant select, update on public.business_hours to authenticated;
grant all on public.business_hours to service_role;
alter table public.business_hours enable row level security;
create policy "Anyone reads business hours" on public.business_hours
  for select to anon, authenticated using (true);
create policy "Admin updates business hours" on public.business_hours
  for update to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')))
  with check ((select public.has_role((select auth.uid()), 'admin')));

-- bookings
create table public.bookings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  service_id uuid not null references public.services(id),
  booking_date date not null,
  start_time time not null,
  end_time time not null default '00:00',
  price integer not null default 0,
  status public.booking_status not null default 'pending',
  notes text not null default '',
  created_at timestamptz not null default now()
);
create index bookings_user_date_idx on public.bookings (user_id, booking_date desc);
create index bookings_service_id_idx on public.bookings (service_id);
create index bookings_date_time_idx on public.bookings (booking_date, start_time);
grant select, insert, update on public.bookings to authenticated;
grant all on public.bookings to service_role;
alter table public.bookings enable row level security;
create policy "Read own bookings or admin" on public.bookings
  for select to authenticated
  using (user_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin')));
create policy "Create own bookings" on public.bookings
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "Admin updates bookings" on public.bookings
  for update to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')))
  with check ((select public.has_role((select auth.uid()), 'admin')));

-- booking validation
create or replace function public.validate_booking()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  svc record;
  hrs record;
  local_now timestamp := now() at time zone 'Asia/Makassar';
begin
  select duration_minutes, price, is_active into svc from public.services where id = new.service_id;
  if not found or not svc.is_active then
    raise exception 'Layanan tidak tersedia';
  end if;

  new.end_time := new.start_time + make_interval(mins => svc.duration_minutes);
  new.price := svc.price;
  new.status := 'pending';

  if new.end_time <= new.start_time then
    raise exception 'Jam di luar jam buka salon';
  end if;
  if new.booking_date < local_now::date
     or (new.booking_date = local_now::date and new.start_time <= local_now::time) then
    raise exception 'Waktu yang dipilih sudah lewat';
  end if;

  select * into hrs from public.business_hours
    where day_of_week = extract(dow from new.booking_date)::smallint;
  if not found or not hrs.is_open then
    raise exception 'Salon tutup pada hari tersebut';
  end if;
  if new.start_time < hrs.open_time or new.end_time > hrs.close_time then
    raise exception 'Jam di luar jam buka salon';
  end if;

  perform pg_advisory_xact_lock(hashtext('booking:' || new.booking_date::text));
  if exists (
    select 1 from public.bookings b
    where b.booking_date = new.booking_date
      and b.status in ('pending', 'confirmed')
      and b.start_time < new.end_time
      and b.end_time > new.start_time
  ) then
    raise exception 'Jam tersebut sudah dipesan';
  end if;

  return new;
end;
$$;
revoke execute on function public.validate_booking() from public, anon, authenticated;
create trigger bookings_validate before insert on public.bookings
  for each row execute function public.validate_booking();

-- taken slots for a date, without exposing who booked
create or replace function public.get_booked_slots(_date date)
returns table (start_time time, end_time time)
language sql
stable
security definer
set search_path = public
as $$
  select b.start_time, b.end_time from public.bookings b
  where b.booking_date = _date and b.status in ('pending', 'confirmed')
$$;
revoke execute on function public.get_booked_slots(date) from public, anon;
grant execute on function public.get_booked_slots(date) to authenticated, service_role;

-- client cancels own booking
create or replace function public.cancel_booking(_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.bookings set status = 'cancelled'
  where id = _id and user_id = auth.uid() and status in ('pending', 'confirmed');
  if not found then
    raise exception 'Pesanan tidak bisa dibatalkan';
  end if;
end;
$$;
revoke execute on function public.cancel_booking(uuid) from public, anon;
grant execute on function public.cancel_booking(uuid) to authenticated, service_role;

-- signup: profile + role (first account becomes admin)
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', ''))
  on conflict (id) do nothing;

  perform pg_advisory_xact_lock(hashtext('beautybook:first-admin'));
  if not exists (select 1 from public.user_roles where role = 'admin') then
    insert into public.user_roles (user_id, role) values (new.id, 'admin') on conflict do nothing;
  else
    insert into public.user_roles (user_id, role) values (new.id, 'user') on conflict do nothing;
  end if;
  return new;
end;
$$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- seed
insert into public.business_hours (day_of_week, is_open, open_time, close_time) values
  (0, false, '10:00', '17:00'),
  (1, true, '09:00', '20:00'),
  (2, true, '09:00', '20:00'),
  (3, true, '09:00', '20:00'),
  (4, true, '09:00', '20:00'),
  (5, true, '09:00', '20:00'),
  (6, true, '09:00', '18:00');

insert into public.services (name, description, category, duration_minutes, price) values
  ('Potong Rambut', 'Konsultasi gaya, cuci, potong, dan blow dry.', 'Rambut', 60, 85000),
  ('Creambath', 'Pijat kepala dan perawatan krim untuk rambut lebih lembut.', 'Rambut', 60, 120000),
  ('Pewarnaan Rambut', 'Pewarnaan satu warna dengan perawatan pelindung.', 'Rambut', 120, 350000),
  ('Smoothing', 'Pelurusan rambut tahan lama dengan hasil alami.', 'Rambut', 180, 450000),
  ('Facial Glow', 'Pembersihan mendalam, masker, dan pijat wajah.', 'Wajah', 60, 175000),
  ('Manicure', 'Perawatan kuku tangan lengkap dengan kuteks.', 'Kuku', 30, 75000),
  ('Pedicure', 'Perawatan kuku kaki, scrub, dan kuteks.', 'Kuku', 60, 95000),
  ('Makeup Pesta', 'Riasan lengkap untuk acara spesial.', 'Makeup', 90, 300000);