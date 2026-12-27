-- Stundenliste: Datenbank für Supabase
-- Einmal komplett im Supabase SQL Editor ausführen (Projekt → SQL Editor → New query → Run).
--
-- Grundregeln
--  * Mitarbeiter melden sich mit Benutzername + PIN an. Die PIN ist ihre Sozialversicherungsnummer. Alles, was sie tun,
--    läuft über die Funktionen emp_* weiter unten; direkt auf Tabellen kommen sie nie.
--  * Ein Tag ist für Mitarbeiter bis zum Folgetag 10:00 (Wiener Zeit) offen, danach gesperrt.
--    Für gesperrte Tage stellen sie einen Nachtrag-Antrag, den ein Chef freigibt oder ablehnt.
--  * Chefs melden sich mit E-Mail + Passwort an (Supabase Auth). Das erste Chef-Konto
--    wird automatisch freigeschaltet und ist Superadmin. Nur ein Superadmin kann weitere
--    Chefs freischalten, entfernen oder zum Superadmin machen.
--  * Die Datei kann gefahrlos erneut ausgeführt werden (z. B. nach einem Update).
--  * Jede Änderung an Einträgen wird im Protokoll (audit) festgehalten.

create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------- Tabellen

create table if not exists employees (
  id              uuid primary key default gen_random_uuid(),
  name            text not null check (length(trim(name)) between 1 and 60),
  username        text not null unique check (username ~ '^[a-z0-9._-]{2,40}$'),
  pin_hash        text not null,
  active          boolean not null default true,
  failed_attempts int not null default 0,
  locked_until    timestamptz,
  created_at      timestamptz not null default now()
);

-- Arbeitszyklus: an wie vielen Tagen pro Woche und wie viele Stunden pro Woche.
-- Daraus ergeben sich die Stunden, die für einen Krankenstands- oder Urlaubstag gutgeschrieben werden.
alter table employees add column if not exists days_per_week int;
alter table employees add column if not exists hours_per_week numeric(5, 2);
do $$ begin
  alter table employees add constraint employees_workload_check
    check ((days_per_week is null or days_per_week between 1 and 7) and (hours_per_week is null or hours_per_week between 1 and 80));
exception when duplicate_object then null; end $$;

-- Wechselsystem: in den Monaten alt_months (1–12) gilt statt des Grundzyklus alt_days / alt_hours
alter table employees add column if not exists alt_days int;
alter table employees add column if not exists alt_hours numeric(5, 2);
alter table employees add column if not exists alt_months int[];
do $$ begin
  alter table employees add constraint employees_alt_check check (
    (alt_months is null and alt_days is null and alt_hours is null) or
    (alt_days between 1 and 7 and alt_hours between 1 and 80 and cardinality(alt_months) between 1 and 11 and alt_months <@ array[1,2,3,4,5,6,7,8,9,10,11,12]));
exception when duplicate_object then null; end $$;

-- Urlaub: Anspruch in Arbeitstagen pro Arbeitsjahr, Eintrittsdatum, und ab welchem Stichtag die App rechnet
-- (mit dem Resturlaub, der an diesem Tag noch offen war).
alter table employees add column if not exists entry_date date;
alter table employees add column if not exists vac_per_year numeric(5, 2);
alter table employees add column if not exists leave_from date;
alter table employees add column if not exists vac_open numeric(6, 2) not null default 0;
do $$ begin
  alter table employees add constraint employees_vac_check check (vac_per_year is null or vac_per_year between 0 and 60);
exception when duplicate_object then null; end $$;

-- Gutschriften und Korrekturen: Zeitausgleich-Tage (za) und Urlaubs-Korrekturen (u), nur durch Chefs
create table if not exists leave_adjust (
  id          uuid primary key default gen_random_uuid(),
  employee_id uuid not null references employees(id) on delete cascade,
  kind        text not null check (kind in ('u', 'za')),
  days        numeric(6, 2) not null check (days <> 0 and days between -365 and 365),
  note        text,
  created_at  timestamptz not null default now(),
  created_by  text not null
);
create index if not exists leave_adjust_emp on leave_adjust(employee_id);
-- 'ot' = Überstunden-Buchung in Stunden (z. B. Übertrag, Auszahlung, Umbuchung in Zeitausgleich)
alter table leave_adjust drop constraint if exists leave_adjust_kind_check;
alter table leave_adjust add constraint leave_adjust_kind_check check (kind in ('u', 'za', 'ot'));
alter table leave_adjust drop constraint if exists leave_adjust_days_check;
alter table leave_adjust add constraint leave_adjust_days_check check (days <> 0 and days between -2000 and 2000);

create table if not exists sessions (
  token_hash  text primary key,
  employee_id uuid not null references employees(id) on delete cascade,
  on_tablet   boolean not null default false,
  created_at  timestamptz not null default now(),
  expires_at  timestamptz not null
);
create index if not exists sessions_employee on sessions(employee_id);

create table if not exists devices (
  token_hash text primary key,
  name       text not null,
  created_at timestamptz not null default now()
);

create table if not exists entries (
  employee_id uuid not null references employees(id) on delete cascade,
  work_date   date not null,
  kind        text not null,  -- Arbeit, Frei, Krankenstand, Urlaub, Zeitausgleich (Prüfung siehe unten)
  von         time,
  bis         time,
  pause_min   int not null default 0 check (pause_min between 0 and 600),
  updated_at  timestamptz not null default now(),
  primary key (employee_id, work_date),
  check ((kind = 'w' and von is not null) or (kind <> 'w' and von is null and bis is null))
);

create table if not exists requests (
  id            uuid primary key default gen_random_uuid(),
  employee_id   uuid not null references employees(id) on delete cascade,
  work_date     date not null,
  kind          text not null,
  von           time,
  bis           time,
  pause_min     int not null default 0,
  note          text check (length(note) <= 300),
  status        text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'cancelled')),
  created_at    timestamptz not null default now(),
  decided_at    timestamptz,
  decided_by    text,
  decision_note text check (length(decision_note) <= 300)
);
create unique index if not exists requests_one_pending on requests(employee_id, work_date) where status = 'pending';

alter table entries drop constraint if exists entries_kind_check;
alter table entries add constraint entries_kind_check check (kind in ('w', 'f', 'ks', 'u', 'za'));
-- true = vom Dienstplan übernommen (Frei, Urlaub, GT, Krankenstand); ein echter Eintrag setzt es wieder auf false
alter table entries add column if not exists from_plan boolean not null default false;
alter table requests drop constraint if exists requests_kind_check;
alter table requests add constraint requests_kind_check check (kind in ('w', 'f', 'ks', 'u', 'za', 'del'));

create table if not exists audit (
  id          bigserial primary key,
  at          timestamptz not null default now(),
  employee_id uuid,
  work_date   date,
  action      text not null,
  actor       text,
  old         jsonb,
  new         jsonb
);
create index if not exists audit_emp_date on audit(employee_id, work_date);

create table if not exists chefs (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  email      text,
  approved   boolean not null default false,
  created_at timestamptz not null default now()
);
alter table chefs add column if not exists role text not null default 'chef';
do $$ begin
  alter table chefs add constraint chefs_role_check check (role in ('admin', 'chef'));
exception when duplicate_object then null; end $$;
-- Gibt es noch keinen Superadmin, wird der älteste freigeschaltete Chef einer.
update chefs set role = 'admin'
 where user_id = (select user_id from chefs where approved order by created_at limit 1)
   and not exists (select 1 from chefs where role = 'admin' and approved);

create table if not exists settings (
  key   text primary key,
  value jsonb
);

alter table employees enable row level security;
alter table sessions  enable row level security;
alter table devices   enable row level security;
alter table entries   enable row level security;
alter table requests  enable row level security;
alter table audit     enable row level security;
alter table chefs     enable row level security;
alter table settings  enable row level security;
alter table leave_adjust enable row level security;
-- Keine Policies: niemand liest Tabellen direkt. Alles läuft über die Funktionen unten.
revoke all on employees, sessions, devices, entries, requests, audit, chefs, settings, leave_adjust from anon, authenticated;

-- ---------------------------------------------------------------- Hilfsfunktionen

-- Bis wann ein Tag für Mitarbeiter bearbeitbar ist: Folgetag 10:00 Wiener Zeit.
create or replace function edit_deadline(d date) returns timestamptz
language sql stable as $$
  select ((d + 1) + time '10:00') at time zone 'Europe/Vienna'
$$;

create or replace function vienna_today() returns date
language sql stable as $$
  select (now() at time zone 'Europe/Vienna')::date
$$;

create or replace function is_editable(d date) returns boolean
language sql stable as $$
  select d <= vienna_today() and now() < edit_deadline(d)
$$;

-- Montag der Woche von d bzw. Sonntag der Woche von d
create or replace function week_start(d date) returns date language sql immutable as $$ select d - (extract(isodow from d)::int - 1) $$;
create or replace function week_end(d date) returns date language sql immutable as $$ select d + (7 - extract(isodow from d)::int) $$;

create or replace function work_minutes(von time, bis time, pause_min int) returns int
language sql immutable as $$
  select case when von is null or bis is null then 0
    else greatest(0, ((extract(epoch from bis - von)::int / 60 + 1440) % 1440) - coalesce(pause_min, 0)) end
$$;

-- Österreichische Sozialversicherungsnummer: 10 Ziffern, 4. Ziffer ist die Prüfziffer.
-- Zyklus, der an Tag d gilt (Wechselsystem nach Monaten)
create or replace function cycle_days(p_emp uuid, d date) returns int language sql stable set search_path = public, pg_temp as $$
  select case when extract(month from d)::int = any(coalesce(alt_months, '{}')) then coalesce(alt_days, days_per_week) else days_per_week end from employees where id = p_emp
$$;
create or replace function cycle_hours(p_emp uuid, d date) returns numeric language sql stable set search_path = public, pg_temp as $$
  select case when extract(month from d)::int = any(coalesce(alt_months, '{}')) then coalesce(alt_hours, hours_per_week) else hours_per_week end from employees where id = p_emp
$$;

-- Gesetzliche Feiertage in Österreich
create or replace function is_holiday(d date) returns boolean language plpgsql immutable as $$
declare y int := extract(year from d); a int; b int; c int; dd int; e int; f int; g int; h int; i int; k int; l int; m int; easter date;
begin
  if to_char(d, 'MM-DD') in ('01-01', '01-06', '05-01', '08-15', '10-26', '11-01', '12-08', '12-25', '12-26') then return true; end if;
  a := y % 19; b := y / 100; c := y % 100; dd := b / 4; e := b % 4; f := (b + 8) / 25; g := (b - f + 1) / 3;
  h := (19 * a + b - dd - g + 15) % 30; i := c / 4; k := c % 4; l := (32 + 2 * e + 2 * i - h - k) % 7; m := (a + 11 * h + 22 * l) / 451;
  easter := make_date(y, (h + l - 7 * m + 114) / 31, ((h + l - 7 * m + 114) % 31) + 1);
  return d - easter in (1, 39, 50, 60);
end $$;

-- Tage mit Krankenstand, Urlaub oder Zeitausgleich, die gezählt werden: pro Woche (Mo–So) höchstens so viele,
-- wie laut Zyklus gearbeitet wird, abzüglich der Arbeitstage dieser Woche, in Datumsreihenfolge.
-- Beim Wechselsystem gilt für die ganze Woche der Zyklus ihres Montags.
-- Urlaub und Zeitausgleich an einem Feiertag zählen nicht (der Feiertag ist ohnehin frei).
create or replace function counted_leave(p_emp uuid, p_from date)
returns table(work_date date, kind text)
language sql stable set search_path = public, pg_temp as $$
  with e as (select x.work_date, x.kind, week_start(x.work_date) wk from entries x
              where x.employee_id = p_emp and x.work_date >= week_start(p_from)),
       w as (select wk, count(*) filter (where e.kind = 'w') worked from e group by wk),
       r as (select e.*, row_number() over (partition by e.wk order by e.work_date) rn from e
              where e.kind in ('ks', 'u', 'za') and not (e.kind in ('u', 'za') and is_holiday(e.work_date)))
  select r.work_date, r.kind from r join w using (wk)
   where r.rn <= coalesce(cycle_days(p_emp, r.wk), 7) - w.worked and r.work_date >= p_from
$$;

-- Urlaubsanspruch, der vom Eintritt bis einschließlich d entstanden ist (österreichische Regel):
-- im ersten Arbeitsjahr in den ersten 6 Monaten anteilig, danach der volle Jahresanspruch,
-- ab dem zweiten Arbeitsjahr jeweils der volle Anspruch am Beginn des Arbeitsjahres.
create or replace function vac_granted(p_emp uuid, d date) returns numeric
language sql stable set search_path = public, pg_temp as $$
  select case when e.vac_per_year is null or e.entry_date is null or d < e.entry_date then 0
              else (case when d < (e.entry_date + interval '6 months')::date
                         then e.vac_per_year * (d - e.entry_date + 1) / 365.0 else e.vac_per_year end)
                   + e.vac_per_year * extract(year from age(d, e.entry_date)) end
    from employees e where e.id = p_emp
$$;

-- Stand von Urlaub und Zeitausgleich am Tag p_asof (verbraucht = alle gezählten Tage ab dem Stichtag, auch geplante)
create or replace function leave_json(p_emp uuid, p_asof date) returns jsonb
language plpgsql stable set search_path = public, pg_temp as $$
declare e employees; fr date; ug numeric; ua numeric; uu numeric; za numeric; zu numeric; zh int;
begin
  select * into e from employees where id = p_emp;
  fr := coalesce(e.leave_from, e.entry_date, e.created_at::date);
  ug := vac_granted(p_emp, p_asof) - vac_granted(p_emp, fr - 1);
  select coalesce(sum(days) filter (where kind = 'u'), 0), coalesce(sum(days) filter (where kind = 'za'), 0) into ua, za
    from leave_adjust where employee_id = p_emp;
  select count(*) filter (where kind = 'u'), count(*) filter (where kind = 'za') into uu, zu from counted_leave(p_emp, fr);
  -- Guttag für Arbeit an einem Feiertag (ab dem Stichtag), aber nur, wenn in dieser Woche (Mo–So) trotzdem alle Tage
  -- laut Zyklus geleistet wurden. Geleistet = Dienste plus gerechnete Krankenstands-, Urlaubs- und Zeitausgleichstage.
  -- Pro Woche: min(Feiertage mit Dienst, max(0, geleistete Tage - Zyklustage + Feiertage mit Dienst)).
  with e as (select x.work_date, x.kind, x.bis, week_start(x.work_date) wk from entries x
              where x.employee_id = p_emp and x.work_date >= week_start(fr)),
       w as (select wk, count(*) filter (where kind = 'w' and bis is not null) worked,
                    count(*) filter (where kind = 'w' and bis is not null and work_date >= fr and is_holiday(work_date)) hol
               from e group by wk),
       cl as (select week_start(c.work_date) wk, count(*) n from counted_leave(p_emp, week_start(fr)) c group by 1)
  select coalesce(sum(least(w.hol, greatest(0, w.worked + coalesce(cl.n, 0) - coalesce(cycle_days(p_emp, w.wk), 7) + w.hol))), 0)
    into zh from w left join cl using (wk) where w.hol > 0;
  return jsonb_build_object('entry_date', e.entry_date, 'vac_per_year', e.vac_per_year, 'leave_from', fr, 'vac_open', e.vac_open,
    'u_granted', round(ug, 2), 'u_adjust', ua, 'u_used', uu, 'u_left', round(e.vac_open + ug + ua - uu, 2),
    'za_total', za + zh, 'za_hol', zh, 'za_used', zu, 'za_left', za + zh - zu, 'asof', p_asof);
end $$;

-- Soll-Minuten: Wochenstunden / 7 für jeden Kalendertag ab Eintritt (Gastronomie: auch Wochenende, Feiertage senken das Soll nicht;
-- dafür zählen freie Feiertage im Ist, siehe holiday_credit)
create or replace function soll_minutes(p_emp uuid, p_from date, p_to date) returns int
language sql stable set search_path = public, pg_temp as $$
  select coalesce(round(sum(cycle_hours(p_emp, g.d::date) * 60 / 7)), 0)::int
    from employees e, generate_series(greatest(p_from, coalesce(e.entry_date, p_from)), p_to, interval '1 day') g(d)
   where e.id = p_emp and e.hours_per_week is not null
$$;

-- Bezahlte Feiertage: Feiertag ohne Dienst oder Krankenstand (auch frei, Urlaub oder ZA) zählt mit den Tagesstunden laut
-- Zyklus, solange in dieser Woche (Mo–So) noch Tage laut Zyklus fehlen (Dienste und gezählte KR/U/ZA-Tage abgezogen).
-- Weitere Feiertage sind normale freie Tage. Ab Eintritt. Muss zur Rechnung in app.js (calcMonth) passen.
create or replace function holiday_credit(p_emp uuid, p_from date, p_to date) returns table(work_date date)
language sql stable set search_path = public, pg_temp as $$
  with h as (select g::date d, week_start(g::date) wk
               from employees e, generate_series(week_start(greatest(p_from, coalesce(e.entry_date, p_from))), p_to, interval '1 day') g
              where e.id = p_emp and e.days_per_week is not null and e.hours_per_week is not null and is_holiday(g::date)
                and g::date >= coalesce(e.entry_date, g::date)
                and not exists (select 1 from entries x where x.employee_id = p_emp and x.work_date = g::date and x.kind in ('w', 'ks'))),
       r as (select h.*, row_number() over (partition by h.wk order by h.d) rn from h)
  select r.d from r
   where r.d >= p_from
     and r.rn <= coalesce(cycle_days(p_emp, r.wk), 7)
          - (select count(*) from entries x where x.employee_id = p_emp and x.kind = 'w' and x.work_date between r.wk and r.wk + 6)
          - (select count(*) from counted_leave(p_emp, r.wk) c where c.work_date <= r.wk + 6)
$$;

-- Ist-Minuten: gearbeitete Zeit plus gutgeschriebene Krankenstands-, Urlaubs-, Zeitausgleichstage und bezahlte Feiertage
create or replace function ist_minutes(p_emp uuid, p_from date, p_to date) returns int
language sql stable set search_path = public, pg_temp as $$
  select (select coalesce(sum(work_minutes(x.von, x.bis, x.pause_min)), 0) from entries x
           where x.employee_id = p_emp and x.kind = 'w' and x.bis is not null and x.work_date between p_from and p_to)
       + (select coalesce(sum(round(cycle_hours(p_emp, week_start(c.work_date)) * 60 / cycle_days(p_emp, week_start(c.work_date)))), 0)
            from counted_leave(p_emp, p_from) c where c.work_date <= p_to)::int
       + (select coalesce(sum(round(cycle_hours(p_emp, week_start(h.work_date)) * 60 / cycle_days(p_emp, week_start(h.work_date)))), 0)
            from holiday_credit(p_emp, p_from, p_to) h)::int
$$;

-- Überstunden-Konto bis p_upto (höchstens bis heute): Ist minus Soll ab dem Stichtag plus Buchungen der Chefs
create or replace function ot_json(p_emp uuid, p_upto date) returns jsonb
language plpgsql stable set search_path = public, pg_temp as $$
declare e employees; fr date; up date := least(p_upto, vienna_today()); diff int := 0; booked numeric;
begin
  select * into e from employees where id = p_emp;
  fr := coalesce(e.leave_from, e.entry_date, e.created_at::date);
  if e.hours_per_week is not null and e.days_per_week is not null and up >= fr then
    diff := ist_minutes(p_emp, fr, up) - soll_minutes(p_emp, fr, up);
  end if;
  select coalesce(sum(days), 0) into booked from leave_adjust
   where employee_id = p_emp and kind = 'ot' and (created_at at time zone 'Europe/Vienna')::date <= p_upto;
  return jsonb_build_object('from', fr, 'upto', up, 'diff_min', diff, 'booked_h', booked,
    'balance_min', diff + round(booked * 60)::int, 'no_cycle', e.hours_per_week is null or e.days_per_week is null);
end $$;

-- 2.5 -> '2,5', 3.00 -> '3'
create or replace function fmt_days(n numeric) returns text language sql immutable as $$
  select replace(rtrim(rtrim(to_char(round(n, 2), 'FM999990.00'), '0'), '.'), '.', ',')
$$;

-- Prüft, ob nach dem Eintrag (p_kind am p_date) noch genug Urlaub bzw. Zeitausgleich da ist. Ändert nichts.
create or replace function leave_problem(p_emp uuid, p_date date, p_kind text) returns text
language plpgsql volatile set search_path = public, pg_temp as $$
declare j jsonb;
begin
  if p_kind not in ('u', 'za') then return null; end if;
  begin
    insert into entries(employee_id, work_date, kind) values (p_emp, p_date, p_kind)
    on conflict (employee_id, work_date) do update set kind = excluded.kind, von = null, bis = null, pause_min = 0;
    j := leave_json(p_emp, p_date);
    raise exception using errcode = 'LP001';
  exception when sqlstate 'LP001' then null;
  end;
  if p_kind = 'u' and (j->>'u_left')::numeric < -0.004 then
    return 'Nicht genug Urlaub: Es sind nur noch ' || fmt_days(greatest((j->>'u_left')::numeric + 1, 0)) || ' Tage übrig. Bitte beim Chef melden.';
  end if;
  if p_kind = 'za' and (j->>'za_left')::numeric < -0.004 then
    return 'Nicht genug Zeitausgleich: Es sind nur noch ' || fmt_days(greatest((j->>'za_left')::numeric + 1, 0)) || ' Tage übrig. Bitte beim Chef melden.';
  end if;
  return null;
end $$;

create or replace function svnr_ok(p text) returns boolean
language plpgsql immutable as $$
declare w int[] := array[3, 7, 9, 0, 5, 8, 4, 2, 1, 6]; s int := 0; i int;
begin
  if coalesce(p, '') !~ '^[0-9]{10}$' then return false; end if;
  for i in 1..10 loop s := s + w[i] * substr(p, i, 1)::int; end loop;
  return s % 11 <> 10 and s % 11 = substr(p, 4, 1)::int;
end $$;

create or replace function digits_only(p text) returns text
language sql immutable as $$ select regexp_replace(coalesce(p, ''), '[^0-9]', '', 'g') $$;

create or replace function hash_token(t text) returns text
language sql immutable set search_path = public, extensions, pg_temp as $$
  select encode(digest(t, 'sha256'), 'hex')
$$;

create or replace function new_token() returns text
language sql volatile set search_path = public, extensions, pg_temp as $$
  select encode(gen_random_bytes(32), 'hex')
$$;

-- Prüft das Mitarbeiter-Token und liefert die Mitarbeiter-ID.
create or replace function session_employee(p_token text) returns uuid
language plpgsql stable security definer set search_path = public, extensions, pg_temp as $$
declare v uuid;
begin
  select s.employee_id into v from sessions s join employees e on e.id = s.employee_id
   where s.token_hash = hash_token(coalesce(p_token, '')) and s.expires_at > now() and e.active;
  if v is null then raise exception 'not_logged_in' using errcode = 'P0001'; end if;
  return v;
end $$;

create or replace function is_chef() returns boolean
language sql stable security definer set search_path = public, extensions, pg_temp as $$
  select exists (select 1 from chefs where user_id = auth.uid() and approved)
$$;

create or replace function is_admin() returns boolean
language sql stable security definer set search_path = public, extensions, pg_temp as $$
  select exists (select 1 from chefs where user_id = auth.uid() and approved and role = 'admin')
$$;

create or replace function require_admin() returns void
language plpgsql stable security definer set search_path = public, extensions, pg_temp as $$
begin
  if not is_admin() then raise exception 'not_admin' using errcode = 'P0001'; end if;
end $$;

create or replace function require_chef() returns void
language plpgsql stable security definer set search_path = public, extensions, pg_temp as $$
begin
  if not is_chef() then raise exception 'not_chef' using errcode = 'P0001'; end if;
end $$;

-- Prüft einen Eintrag. Liefert null wenn ok, sonst einen Fehlertext.
-- Mitarbeiter dürfen Beginn und Ende nur in Viertelstunden eintragen (00, 15, 30, 45). Der Chef darf jede Minute.
create or replace function quarter_problem(p_kind text, p_von time, p_bis time) returns text
language sql immutable as $$
  select case when p_kind = 'w' and (extract(minute from p_von)::int % 15 <> 0 or extract(second from p_von) <> 0
                                     or extract(minute from p_bis)::int % 15 <> 0 or extract(second from p_bis) <> 0)
              then 'Bitte Beginn und Ende in Viertelstunden angeben (:00, :15, :30 oder :45).' end
$$;

create or replace function entry_problem(p_kind text, p_von time, p_bis time, p_pause int) returns text
language plpgsql immutable as $$
begin
  if p_kind not in ('w', 'f', 'ks', 'u', 'za') then return 'Unbekannte Art.'; end if;
  if p_kind <> 'w' then return null; end if;
  if p_von is null then return 'Bitte die Beginnzeit eintragen.'; end if;
  if coalesce(p_pause, 0) < 0 or coalesce(p_pause, 0) > 600 then return 'Die Pause ist ungültig.'; end if;
  if p_bis is not null then
    if p_bis = p_von then return '„von“ und „bis“ sind gleich.'; end if;
    if coalesce(p_pause, 0) >= ((extract(epoch from p_bis - p_von)::int / 60 + 1440) % 1440) then
      return 'Die Pause ist länger als die Arbeitszeit.'; end if;
  end if;
  return null;
end $$;

-- Schreibt einen Eintrag (oder löscht ihn bei kind = 'del') und protokolliert die Änderung.
create or replace function write_entry(p_emp uuid, p_date date, p_kind text, p_von time, p_bis time, p_pause int, p_actor text)
returns void
language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare o entries; n entries;
begin
  select * into o from entries where employee_id = p_emp and work_date = p_date;
  if p_kind = 'del' then
    delete from entries where employee_id = p_emp and work_date = p_date;
    if found then
      insert into audit(employee_id, work_date, action, actor, old) values (p_emp, p_date, 'delete', p_actor, to_jsonb(o));
    end if;
    return;
  end if;
  insert into entries(employee_id, work_date, kind, von, bis, pause_min, updated_at, from_plan)
  values (p_emp, p_date, p_kind,
          case when p_kind = 'w' then p_von end, case when p_kind = 'w' then p_bis end,
          case when p_kind = 'w' then coalesce(p_pause, 0) else 0 end, now(), false)
  on conflict (employee_id, work_date) do update
    set kind = excluded.kind, von = excluded.von, bis = excluded.bis, pause_min = excluded.pause_min, updated_at = now(), from_plan = false
  returning * into n;
  insert into audit(employee_id, work_date, action, actor, old, new)
  values (p_emp, p_date, case when o is null then 'insert' else 'update' end, p_actor,
          case when o is null then null else to_jsonb(o) end, to_jsonb(n));
end $$;

create or replace function entries_json(p_emp uuid, p_from date, p_to date) returns jsonb
language sql stable security definer set search_path = public, extensions, pg_temp as $$
  select coalesce(jsonb_agg(jsonb_build_object(
           'employee_id', employee_id, 'date', work_date, 'kind', kind,
           'von', to_char(von, 'HH24:MI'), 'bis', to_char(bis, 'HH24:MI'), 'pause', pause_min,
           'minutes', work_minutes(von, bis, pause_min)) order by work_date), '[]'::jsonb)
    from entries where (p_emp is null or employee_id = p_emp) and work_date between p_from and p_to
$$;

create or replace function request_json(r requests) returns jsonb
language sql stable as $$
  select jsonb_build_object('id', r.id, 'employee_id', r.employee_id, 'date', r.work_date, 'kind', r.kind,
    'von', to_char(r.von, 'HH24:MI'), 'bis', to_char(r.bis, 'HH24:MI'), 'pause', r.pause_min,
    'minutes', work_minutes(r.von, r.bis, r.pause_min), 'note', r.note, 'status', r.status,
    'created_at', r.created_at, 'decided_at', r.decided_at, 'decided_by', r.decided_by, 'decision_note', r.decision_note)
$$;

-- ---------------------------------------------------------------- Mitarbeiter (Handy und Tablet)

-- Namensliste für ein vom Chef freigeschaltetes Betriebs-Tablet.
create or replace function device_employees(p_device text) returns jsonb
language plpgsql stable security definer set search_path = public, extensions, pg_temp as $$
begin
  if not exists (select 1 from devices where token_hash = hash_token(coalesce(p_device, ''))) then
    raise exception 'unknown_device' using errcode = 'P0001';
  end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('username', username, 'name', name) order by name), '[]'::jsonb)
            from employees where active);
end $$;

-- Anmeldung mit Benutzername und PIN (= Sozialversicherungsnummer).
-- Nach 5 falschen Versuchen 15 Minuten Sperre, nach 10 gesperrt bis ein Chef freigibt.
create or replace function emp_login(p_username text, p_pin text, p_device text default null) returns jsonb
language plpgsql volatile security definer set search_path = public, extensions, pg_temp as $$
declare e employees; tok text; tablet boolean;
begin
  select * into e from employees where username = lower(trim(coalesce(p_username, ''))) and active;
  if e.id is null then
    perform pg_sleep(0.5);
    return jsonb_build_object('ok', false, 'error', 'Benutzername oder PIN ist falsch.');
  end if;
  if e.locked_until = 'infinity' then
    return jsonb_build_object('ok', false, 'error', 'Das Konto ist wegen zu vieler falscher Versuche gesperrt. Bitte den Chef bitten, es freizugeben.');
  end if;
  if e.locked_until is not null and e.locked_until > now() then
    return jsonb_build_object('ok', false, 'error',
      'Zu viele falsche Versuche. Bitte um ' || to_char(e.locked_until at time zone 'Europe/Vienna', 'HH24:MI') || ' Uhr wieder versuchen oder den Chef fragen.');
  end if;
  if e.pin_hash <> crypt(digits_only(p_pin), e.pin_hash) then
    update employees set failed_attempts = failed_attempts + 1,
           locked_until = case when failed_attempts + 1 >= 10 then 'infinity'::timestamptz
                               when failed_attempts + 1 >= 5 then now() + interval '15 minutes' end
     where id = e.id;
    return jsonb_build_object('ok', false, 'error',
      case when e.failed_attempts + 1 >= 10 then 'Das Konto ist jetzt gesperrt. Bitte den Chef bitten, es freizugeben.'
           when e.failed_attempts + 1 >= 5 then 'Zu viele falsche Versuche. Das Konto ist 15 Minuten gesperrt.'
           else 'Benutzername oder PIN ist falsch.' end);
  end if;
  update employees set failed_attempts = 0, locked_until = null where id = e.id;
  tablet := p_device is not null and exists (select 1 from devices where token_hash = hash_token(p_device));
  tok := new_token();
  delete from sessions where expires_at < now();
  insert into sessions(token_hash, employee_id, on_tablet, expires_at)
  values (hash_token(tok), e.id, tablet, now() + case when tablet then interval '15 minutes' else interval '180 days' end);
  return jsonb_build_object('ok', true, 'token', tok, 'name', e.name, 'username', e.username);
end $$;

create or replace function emp_logout(p_token text) returns void
language sql volatile security definer set search_path = public, extensions, pg_temp as $$
  delete from sessions where token_hash = hash_token(coalesce(p_token, ''))
$$;

-- Monatsblatt des angemeldeten Mitarbeiters.
create or replace function emp_month(p_token text, p_year int, p_month int) returns jsonb
language plpgsql stable security definer set search_path = public, extensions, pg_temp as $$
declare me uuid := session_employee(p_token); f date := make_date(p_year, p_month, 1); t date;
begin
  t := (f + interval '1 month - 1 day')::date;
  return jsonb_build_object(
    'name', (select name from employees where id = me),
    'days_per_week', (select days_per_week from employees where id = me),
    'hours_per_week', (select hours_per_week from employees where id = me),
    'alt_days', (select alt_days from employees where id = me),
    'alt_hours', (select alt_hours from employees where id = me),
    'alt_months', (select to_jsonb(alt_months) from employees where id = me),
    'leave', leave_json(me, vienna_today()),
    'ot', ot_json(me, t),
    'today', vienna_today(),
    'now', now(),
    'editable', (select coalesce(jsonb_agg(jsonb_build_object('date', d, 'until', edit_deadline(d)) order by d), '[]'::jsonb)
                   from (values (vienna_today() - 1), (vienna_today())) v(d) where is_editable(d)),
    -- ganze Wochen (für die Gutschrift-Regel) und immer gestern und heute (offene Tage am Monatswechsel)
    'entries', entries_json(me, least(week_start(f), vienna_today() - 1), greatest(week_end(t), vienna_today())),
    'requests', (select coalesce(jsonb_agg(request_json(r) order by r.created_at), '[]'::jsonb) from requests r
                  where r.employee_id = me and r.status <> 'cancelled'
                    and (r.work_date between f and t or r.status = 'pending' or r.work_date >= vienna_today() - 1)),
    -- Dienstplan: Monat (ganze Wochen) und die nächsten zwei Wochen
    'plan', (select coalesce(jsonb_agg(jsonb_build_object('day', p.day, 'code', p.code, 'von', to_char(p.von, 'HH24:MI'), 'note', p.note) order by p.day), '[]'::jsonb)
               from plan p where p.employee_id = me
                and p.day between least(week_start(f), vienna_today() - 1) and greatest(week_end(t), vienna_today() + 13)),
    'default_von', (select value->>'von' from settings where key = 'plan'),
    'leave_requests', (select coalesce(jsonb_agg(leave_request_json(r) order by r.from_date), '[]'::jsonb) from leave_requests r
                        where r.employee_id = me and r.status <> 'cancelled'
                          and (r.status = 'pending' or r.to_date >= vienna_today() - 30 or (r.from_date <= t and r.to_date >= f))),
    'confirm', confirm_json(me, f),
    'wishes', (select coalesce(jsonb_agg(wish_json(w) order by w.from_date), '[]'::jsonb) from plan_wishes w
                where w.employee_id = me and w.status in ('pending', 'accepted', 'rejected') and (w.status = 'pending' or w.to_date >= vienna_today())),
    'sick_notes', sick_list(me, least(f, vienna_today() - 30), greatest(t, vienna_today() + 30)));
end $$;

create or replace function emp_save(p_token text, p_date date, p_kind text, p_von time, p_bis time, p_pause int)
returns jsonb
language plpgsql volatile security definer set search_path = public, extensions, pg_temp as $$
declare me uuid := session_employee(p_token); prob text;
begin
  if not is_editable(p_date) then
    return jsonb_build_object('ok', false, 'locked', true, 'error', 'Dieser Tag ist gesperrt. Bitte einen Nachtrag beim Chef beantragen.');
  end if;
  if p_kind = 'del' then
    perform write_entry(me, p_date, 'del', null, null, 0, 'Mitarbeiter');
    return jsonb_build_object('ok', true);
  end if;
  prob := coalesce(entry_problem(p_kind, p_von, p_bis, p_pause), quarter_problem(p_kind, p_von, p_bis));
  if prob is not null then return jsonb_build_object('ok', false, 'error', prob); end if;
  prob := leave_problem(me, p_date, p_kind);
  if prob is not null then return jsonb_build_object('ok', false, 'error', prob); end if;
  perform write_entry(me, p_date, p_kind, p_von, p_bis, p_pause, 'Mitarbeiter');
  return jsonb_build_object('ok', true);
end $$;

-- Nachtrag-Antrag für einen gesperrten Tag. Ersetzt einen noch offenen Antrag für denselben Tag.
create or replace function emp_request(p_token text, p_date date, p_kind text, p_von time, p_bis time, p_pause int, p_note text)
returns jsonb
language plpgsql volatile security definer set search_path = public, extensions, pg_temp as $$
declare me uuid := session_employee(p_token); prob text;
begin
  if is_editable(p_date) then
    return jsonb_build_object('ok', false, 'error', 'Dieser Tag ist noch offen. Bitte direkt eintragen.');
  end if;
  if p_date > vienna_today() then
    return jsonb_build_object('ok', false, 'error', 'Für zukünftige Tage gibt es keinen Nachtrag.');
  end if;
  if p_kind <> 'del' then
    prob := coalesce(entry_problem(p_kind, p_von, p_bis, p_pause), quarter_problem(p_kind, p_von, p_bis));
    if prob is not null then return jsonb_build_object('ok', false, 'error', prob); end if;
    if p_kind = 'w' and p_bis is null then
      return jsonb_build_object('ok', false, 'error', 'Bitte auch das Ende („bis“) eintragen.');
    end if;
    prob := leave_problem(me, p_date, p_kind);
    if prob is not null then return jsonb_build_object('ok', false, 'error', prob); end if;
  end if;
  update requests set status = 'cancelled', decided_at = now(), decided_by = 'Mitarbeiter'
   where employee_id = me and work_date = p_date and status = 'pending';
  insert into requests(employee_id, work_date, kind, von, bis, pause_min, note)
  values (me, p_date, p_kind, case when p_kind = 'w' then p_von end, case when p_kind = 'w' then p_bis end,
          case when p_kind = 'w' then coalesce(p_pause, 0) else 0 end, nullif(trim(coalesce(p_note, '')), ''));
  return jsonb_build_object('ok', true);
end $$;

create or replace function emp_cancel_request(p_token text, p_id uuid) returns jsonb
language plpgsql volatile security definer set search_path = public, extensions, pg_temp as $$
declare me uuid := session_employee(p_token);
begin
  update requests set status = 'cancelled', decided_at = now(), decided_by = 'Mitarbeiter'
   where id = p_id and employee_id = me and status = 'pending';
  return jsonb_build_object('ok', found);
end $$;

-- Die PIN ist die Sozialversicherungsnummer und wird nur vom Chef eingetragen.
drop function if exists emp_change_pin(text, text, text);

-- ---------------------------------------------------------------- Chefs

-- Neues Chef-Konto: das erste wird sofort freigeschaltet und Superadmin,
-- jedes weitere muss ein Superadmin freigeben.
create or replace function handle_new_user() returns trigger
language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare first boolean;
begin
  first := not exists (select 1 from chefs where approved);
  insert into chefs(user_id, email, approved, role)
  values (new.id, new.email, first, case when first then 'admin' else 'chef' end)
  on conflict (user_id) do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function handle_new_user();

create or replace function chef_actor() returns text
language sql stable security definer set search_path = public, extensions, pg_temp as $$
  select coalesce((select case when role = 'admin' then 'Superadmin ' else 'Chef ' end || coalesce(email, '?') from chefs where user_id = auth.uid()), 'Chef ?')
$$;

create or replace function chef_status() returns jsonb
language sql stable security definer set search_path = public, extensions, pg_temp as $$
  select jsonb_build_object('signed_in', auth.uid() is not null,
    'approved', coalesce((select approved from chefs where user_id = auth.uid()), false),
    'admin', is_admin(),
    'email', (select email from chefs where user_id = auth.uid()))
$$;

-- Alles, was das Chef-Dashboard für einen Monat braucht.
create or replace function chef_overview(p_year int, p_month int) returns jsonb
language plpgsql stable security definer set search_path = public, extensions, pg_temp as $$
declare f date := make_date(p_year, p_month, 1); t date;
begin
  perform require_chef();
  t := (f + interval '1 month - 1 day')::date;
  return jsonb_build_object(
    'today', vienna_today(),
    'now', now(),
    'employees', (select coalesce(jsonb_agg(jsonb_build_object('id', e.id, 'name', e.name, 'username', e.username,
                     'active', e.active, 'locked', e.locked_until is not null and e.locked_until > now(),
                     'days_per_week', e.days_per_week, 'hours_per_week', e.hours_per_week,
                     'alt_days', e.alt_days, 'alt_hours', e.alt_hours, 'alt_months', to_jsonb(e.alt_months),
                     'leave', leave_json(e.id, vienna_today()), 'ot', ot_json(e.id, t),
                     'last_entry', (select max(work_date) from entries x where x.employee_id = e.id)) order by e.name), '[]'::jsonb)
                   from employees e),
    'entries', entries_json(null, week_start(f), week_end(t)),
    'pending', (select coalesce(jsonb_agg(request_json(r) || jsonb_build_object(
                    'current', (select jsonb_build_object('kind', x.kind, 'von', to_char(x.von, 'HH24:MI'), 'bis', to_char(x.bis, 'HH24:MI'),
                                  'pause', x.pause_min, 'minutes', work_minutes(x.von, x.bis, x.pause_min))
                                  from entries x where x.employee_id = r.employee_id and x.work_date = r.work_date))
                  order by r.created_at), '[]'::jsonb)
                  from requests r where r.status = 'pending'),
    'open_shifts', (select coalesce(jsonb_agg(jsonb_build_object('employee_id', x.employee_id, 'date', x.work_date,
                       'von', to_char(x.von, 'HH24:MI')) order by x.work_date), '[]'::jsonb)
                     from entries x join employees e on e.id = x.employee_id
                    where x.kind = 'w' and x.bis is null and not is_editable(x.work_date) and e.active),
    'recent_decisions', (select coalesce(jsonb_agg(j order by (j->>'decided_at') desc), '[]'::jsonb) from (
                          select request_json(r) j from requests r where r.status in ('approved', 'rejected')
                           order by r.decided_at desc limit 15) s),
    'is_admin', is_admin(),
    'chefs', (select coalesce(jsonb_agg(jsonb_build_object('user_id', user_id, 'email', email, 'approved', approved,
                 'role', role, 'me', user_id = auth.uid()) order by created_at), '[]'::jsonb) from chefs),
    'devices', (select coalesce(jsonb_agg(jsonb_build_object('id', left(token_hash, 12), 'name', name, 'created_at', created_at)
                 order by created_at), '[]'::jsonb) from devices),
    'last_backup', (select value from settings where key = 'last_backup'),
    'backups', (select coalesce(jsonb_agg(jsonb_build_object('at', at, 'by', by) order by at desc), '[]'::jsonb)
                  from (select * from backup_log order by at desc limit 6) b),
    'backup_month_done', backup_done_month(vienna_today()),
    -- Heute: Plan und Einträge von gestern und heute (für „Wer ist heute da?“)
    'today_plan', (select coalesce(jsonb_agg(jsonb_build_object('employee_id', p.employee_id, 'day', p.day, 'code', p.code,
                      'von', to_char(p.von, 'HH24:MI'), 'note', p.note)), '[]'::jsonb) from plan p where p.day = vienna_today()),
    'today_entries', entries_json(null, vienna_today() - 1, vienna_today()),
    'leave_pending', (select coalesce(jsonb_agg(leave_request_json(r) order by r.created_at), '[]'::jsonb) from leave_requests r where r.status = 'pending'),
    'leave_recent', (select coalesce(jsonb_agg(j order by (j->>'decided_at') desc), '[]'::jsonb) from (
                      select leave_request_json(r) j from leave_requests r where r.status in ('approved', 'rejected')
                       order by r.decided_at desc limit 8) s),
    'wish_pending', (select coalesce(jsonb_agg(wish_json(w) order by w.from_date), '[]'::jsonb) from plan_wishes w where w.status = 'pending'),
    'sick_new', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'employee_id', employee_id, 'day', day, 'mime', mime,
                    'created_at', created_at) order by created_at), '[]'::jsonb) from sick_notes where seen_at is null),
    'sick_notes', sick_list(null, week_start(f), week_end(t)),
    'confirms', (select coalesce(jsonb_object_agg(e.id, confirm_json(e.id, f)), '{}'::jsonb) from employees e
                  where exists (select 1 from month_confirm c where c.employee_id = e.id and c.ym = f)));
end $$;

create or replace function chef_save_entry(p_emp uuid, p_date date, p_kind text, p_von time, p_bis time, p_pause int)
returns jsonb
language plpgsql volatile security definer set search_path = public, extensions, pg_temp as $$
declare prob text;
begin
  perform require_chef();
  if p_kind <> 'del' then
    prob := entry_problem(p_kind, p_von, p_bis, p_pause);
    if prob is not null then return jsonb_build_object('ok', false, 'error', prob); end if;
  end if;
  prob := case when p_kind in ('u', 'za') then leave_problem(p_emp, p_date, p_kind) end;
  perform write_entry(p_emp, p_date, p_kind, p_von, p_bis, p_pause, chef_actor());
  -- Ein offener Antrag für diesen Tag ist damit erledigt.
  update requests set status = 'cancelled', decided_at = now(), decided_by = chef_actor(),
         decision_note = 'Vom Chef direkt eingetragen'
   where employee_id = p_emp and work_date = p_date and status = 'pending';
  -- Chefs dürfen über das Guthaben hinaus eintragen, bekommen aber einen Hinweis.
  return jsonb_build_object('ok', true, 'warning', case when prob is not null then
    'Gespeichert. Achtung: ' || case when p_kind = 'u' then 'Urlaub' else 'Zeitausgleich' end || ' ist damit im Minus.' end);
end $$;

create or replace function chef_decide(p_id uuid, p_approve boolean, p_note text) returns jsonb
language plpgsql volatile security definer set search_path = public, extensions, pg_temp as $$
declare r requests; warn text;
begin
  perform require_chef();
  select * into r from requests where id = p_id and status = 'pending' for update;
  if r.id is null then return jsonb_build_object('ok', false, 'error', 'Dieser Antrag ist schon erledigt.'); end if;
  if p_approve then
    warn := case when r.kind in ('u', 'za') then leave_problem(r.employee_id, r.work_date, r.kind) end;
    perform write_entry(r.employee_id, r.work_date, r.kind, r.von, r.bis, r.pause_min, chef_actor() || ' (Freigabe)');
  end if;
  update requests set status = case when p_approve then 'approved' else 'rejected' end,
         decided_at = now(), decided_by = chef_actor(), decision_note = nullif(trim(coalesce(p_note, '')), '')
   where id = p_id;
  return jsonb_build_object('ok', true, 'warning', case when warn is not null then
    'Freigegeben. Achtung: ' || case when r.kind = 'u' then 'Urlaub' else 'Zeitausgleich' end || ' ist damit im Minus.' end);
end $$;

-- Neuer Mitarbeiter. p_pin ist die Sozialversicherungsnummer (Leerzeichen sind erlaubt).
-- Gespeichert wird nur ein bcrypt-Hash, nie die Nummer selbst.
-- Prüft den zweiten Zyklus (Wechselsystem). Leere oder fehlende Monatsliste = kein Wechselsystem.
create or replace function alt_problem(p_days int, p_hours numeric, p_months int[]) returns text language plpgsql immutable as $$
begin
  if coalesce(cardinality(p_months), 0) = 0 then return null; end if;
  if cardinality(p_months) > 11 then return 'Beim Wechselsystem muss mindestens ein Monat beim Grundzyklus bleiben.'; end if;
  if not p_months <@ array[1,2,3,4,5,6,7,8,9,10,11,12] then return 'Ungültige Monate.'; end if;
  if p_days is null or p_days not between 1 and 7 then return 'Wechselsystem: Arbeitstage pro Woche 1 bis 7.'; end if;
  if p_hours is null or p_hours not between 1 and 80 then return 'Wechselsystem: Stunden pro Woche 1 bis 80.'; end if;
  return null;
end $$;

-- p_entry: Eintrittsdatum, p_vac: Urlaubstage pro Arbeitsjahr,
-- p_vac_open: Resturlaub heute (nur bei Eintritt in der Vergangenheit; null = ab Eintritt berechnen),
-- p_za: Zeitausgleich-Guthaben in Tagen zum Start.
drop function if exists chef_add_employee(text, text, text);
drop function if exists chef_add_employee(text, text, text, int, numeric);
drop function if exists chef_add_employee(text, text, text, int, numeric, date, numeric, numeric, numeric);
drop function if exists chef_add_employee(text, text, text, int, numeric, date, numeric, numeric, numeric, int, numeric, int[]);
create or replace function chef_add_employee(p_name text, p_username text, p_pin text, p_days int, p_hours numeric,
  p_entry date, p_vac numeric, p_vac_open numeric default null, p_za numeric default 0,
  p_alt_days int default null, p_alt_hours numeric default null, p_alt_months int[] default null, p_ot numeric default 0) returns jsonb
language plpgsql volatile security definer set search_path = public, extensions, pg_temp as $$
declare u text := lower(trim(coalesce(p_username, ''))); pin text := digits_only(p_pin); nid uuid; prob text;
begin
  perform require_chef();
  if p_entry is null then return jsonb_build_object('ok', false, 'error', 'Bitte das Eintrittsdatum angeben.'); end if;
  if p_vac is null or p_vac not between 0 and 60 then return jsonb_build_object('ok', false, 'error', 'Bitte die Urlaubstage pro Jahr angeben (0 bis 60).'); end if;
  if coalesce(p_vac_open, 0) not between -60 and 200 or coalesce(p_za, 0) not between -365 and 365 then
    return jsonb_build_object('ok', false, 'error', 'Resturlaub oder Guttage sind ungültig.'); end if;
  if coalesce(p_ot, 0) not between -2000 and 2000 then
    return jsonb_build_object('ok', false, 'error', 'Die Plus-Stunden sind ungültig (-2000 bis 2000).'); end if;
  if p_days is null or p_days not between 1 and 7 then return jsonb_build_object('ok', false, 'error', 'Bitte die Arbeitstage pro Woche angeben (1 bis 7).'); end if;
  if p_hours is null or p_hours not between 1 and 80 then return jsonb_build_object('ok', false, 'error', 'Bitte die Stunden pro Woche angeben (1 bis 80).'); end if;
  if length(trim(coalesce(p_name, ''))) = 0 then return jsonb_build_object('ok', false, 'error', 'Bitte einen Namen eingeben.'); end if;
  if u !~ '^[a-z0-9._-]{2,40}$' then
    return jsonb_build_object('ok', false, 'error', 'Der Benutzername darf nur Kleinbuchstaben, Ziffern, Punkt, Minus und _ enthalten.'); end if;
  if not svnr_ok(pin) then
    return jsonb_build_object('ok', false, 'error', 'Die Sozialversicherungsnummer ist ungültig. Sie hat 10 Ziffern, bitte nochmal kontrollieren.'); end if;
  if exists (select 1 from employees where username = u) then
    return jsonb_build_object('ok', false, 'error', 'Diesen Benutzernamen gibt es schon.'); end if;
  prob := alt_problem(p_alt_days, p_alt_hours, p_alt_months);
  if prob is not null then return jsonb_build_object('ok', false, 'error', prob); end if;
  insert into employees(name, username, pin_hash, days_per_week, hours_per_week, entry_date, vac_per_year, leave_from, vac_open,
                        alt_days, alt_hours, alt_months)
  values (trim(p_name), u, crypt(pin, gen_salt('bf', 10)), p_days, p_hours, p_entry, p_vac,
          -- ohne Resturlaub-Angabe rechnet die App ab dem Eintritt, sonst ab heute mit dem angegebenen Resturlaub
          case when p_vac_open is null or p_entry >= vienna_today() then p_entry else vienna_today() end,
          case when p_vac_open is null or p_entry >= vienna_today() then 0 else p_vac_open end,
          case when cardinality(p_alt_months) > 0 then p_alt_days end, case when cardinality(p_alt_months) > 0 then p_alt_hours end,
          case when cardinality(p_alt_months) > 0 then p_alt_months end)
  returning id into nid;
  if coalesce(p_za, 0) <> 0 then
    insert into leave_adjust(employee_id, kind, days, note, created_by) values (nid, 'za', p_za, 'Guttage beim Anlegen', chef_actor());
  end if;
  -- Plus-Stunden (oder Minusstunden) aus der Zeit vor der App: Startwert des Überstunden-Kontos
  if coalesce(p_ot, 0) <> 0 then
    insert into leave_adjust(employee_id, kind, days, note, created_by) values (nid, 'ot', round(p_ot, 2), 'Plus-Stunden beim Anlegen', chef_actor());
  end if;
  return jsonb_build_object('ok', true);
end $$;

-- Name, Aktiv-Status, Arbeitszyklus und Urlaubsdaten ändern. null lässt den jeweiligen Wert, wie er ist.
drop function if exists chef_update_employee(uuid, text, boolean);
drop function if exists chef_update_employee(uuid, text, boolean, int, numeric);
drop function if exists chef_update_employee(uuid, text, boolean, int, numeric, date, numeric, date, numeric);
-- p_alt_months: null = Wechselsystem unverändert, leere Liste = Wechselsystem aus
create or replace function chef_update_employee(p_id uuid, p_name text, p_active boolean, p_days int default null, p_hours numeric default null,
  p_entry date default null, p_vac numeric default null, p_leave_from date default null, p_vac_open numeric default null,
  p_alt_days int default null, p_alt_hours numeric default null, p_alt_months int[] default null) returns jsonb
language plpgsql volatile security definer set search_path = public, extensions, pg_temp as $$
declare prob text := alt_problem(p_alt_days, p_alt_hours, p_alt_months);
begin
  perform require_chef();
  if prob is not null then return jsonb_build_object('ok', false, 'error', prob); end if;
  if p_vac is not null and p_vac not between 0 and 60 then return jsonb_build_object('ok', false, 'error', 'Die Urlaubstage pro Jahr müssen zwischen 0 und 60 liegen.'); end if;
  if p_vac_open is not null and p_vac_open not between -60 and 200 then return jsonb_build_object('ok', false, 'error', 'Der Resturlaub ist ungültig.'); end if;
  if p_days is not null and p_days not between 1 and 7 then return jsonb_build_object('ok', false, 'error', 'Die Arbeitstage pro Woche müssen zwischen 1 und 7 liegen.'); end if;
  if p_hours is not null and p_hours not between 1 and 80 then return jsonb_build_object('ok', false, 'error', 'Die Stunden pro Woche müssen zwischen 1 und 80 liegen.'); end if;
  update employees set name = coalesce(nullif(trim(p_name), ''), name), active = coalesce(p_active, active),
         days_per_week = coalesce(p_days, days_per_week), hours_per_week = coalesce(p_hours, hours_per_week),
         entry_date = coalesce(p_entry, entry_date), vac_per_year = coalesce(p_vac, vac_per_year),
         leave_from = coalesce(p_leave_from, leave_from, p_entry), vac_open = coalesce(p_vac_open, vac_open),
         alt_days   = case when p_alt_months is null then alt_days   when cardinality(p_alt_months) = 0 then null else p_alt_days end,
         alt_hours  = case when p_alt_months is null then alt_hours  when cardinality(p_alt_months) = 0 then null else p_alt_hours end,
         alt_months = case when p_alt_months is null then alt_months when cardinality(p_alt_months) = 0 then null else p_alt_months end
   where id = p_id;
  if p_active = false then delete from sessions where employee_id = p_id; end if;
  return jsonb_build_object('ok', found);
end $$;

-- Zeitausgleich-Tage gutschreiben, Urlaub korrigieren oder Überstunden buchen (positiv = dazu, negativ = weg; 'ot' in Stunden)
create or replace function chef_leave_adjust(p_emp uuid, p_kind text, p_days numeric, p_note text) returns jsonb
language plpgsql volatile security definer set search_path = public, extensions, pg_temp as $$
begin
  perform require_chef();
  if p_kind not in ('u', 'za', 'ot') then return jsonb_build_object('ok', false, 'error', 'Unbekannte Art.'); end if;
  if p_days is null or p_days = 0 or (p_kind = 'ot' and abs(p_days) > 2000) or (p_kind <> 'ot' and abs(p_days) > 365) then
    return jsonb_build_object('ok', false, 'error', case when p_kind = 'ot' then 'Bitte die Stunden angeben.' else 'Bitte die Anzahl der Tage angeben.' end); end if;
  if not exists (select 1 from employees where id = p_emp) then return jsonb_build_object('ok', false, 'error', 'Mitarbeiter nicht gefunden.'); end if;
  insert into leave_adjust(employee_id, kind, days, note, created_by)
  values (p_emp, p_kind, round(p_days, 2), nullif(trim(coalesce(p_note, '')), ''), chef_actor());
  return jsonb_build_object('ok', true);
end $$;

create or replace function chef_leave(p_emp uuid) returns jsonb
language plpgsql stable security definer set search_path = public, extensions, pg_temp as $$
begin
  perform require_chef();
  return jsonb_build_object('leave', leave_json(p_emp, vienna_today()), 'ot', ot_json(p_emp, vienna_today()),
    'adjust', (select coalesce(jsonb_agg(jsonb_build_object('kind', kind, 'days', days, 'note', note, 'at', created_at, 'by', created_by)
                order by created_at desc), '[]'::jsonb) from leave_adjust where employee_id = p_emp));
end $$;

-- Sozialversicherungsnummer neu eintragen (z. B. Tippfehler beim Anlegen). Hebt auch eine Sperre auf.
create or replace function chef_set_pin(p_id uuid, p_pin text) returns jsonb
language plpgsql volatile security definer set search_path = public, extensions, pg_temp as $$
declare pin text := digits_only(p_pin);
begin
  perform require_chef();
  if not svnr_ok(pin) then
    return jsonb_build_object('ok', false, 'error', 'Die Sozialversicherungsnummer ist ungültig. Sie hat 10 Ziffern, bitte nochmal kontrollieren.'); end if;
  update employees set pin_hash = crypt(pin, gen_salt('bf', 10)), failed_attempts = 0, locked_until = null where id = p_id;
  delete from sessions where employee_id = p_id;
  return jsonb_build_object('ok', found);
end $$;

-- Sperre wegen falscher Versuche aufheben.
create or replace function chef_unlock(p_id uuid) returns jsonb
language plpgsql volatile security definer set search_path = public, extensions, pg_temp as $$
begin
  perform require_chef();
  update employees set failed_attempts = 0, locked_until = null where id = p_id;
  return jsonb_build_object('ok', found);
end $$;

-- Dieses Gerät als Betriebs-Tablet freischalten. Das Token wird nur einmal zurückgegeben.
create or replace function chef_register_device(p_name text) returns jsonb
language plpgsql volatile security definer set search_path = public, extensions, pg_temp as $$
declare tok text := new_token();
begin
  perform require_chef();
  insert into devices(token_hash, name) values (hash_token(tok), coalesce(nullif(trim(p_name), ''), 'Tablet'));
  return jsonb_build_object('ok', true, 'token', tok);
end $$;

create or replace function chef_remove_device(p_id text) returns jsonb
language plpgsql volatile security definer set search_path = public, extensions, pg_temp as $$
begin
  perform require_chef();
  delete from devices where left(token_hash, 12) = p_id;
  return jsonb_build_object('ok', found);
end $$;

-- Nur Superadmins: Chef freischalten (true) oder Chef-Zugang entfernen (false).
create or replace function chef_set_chef(p_user uuid, p_approved boolean) returns jsonb
language plpgsql volatile security definer set search_path = public, extensions, pg_temp as $$
begin
  perform require_admin();
  if p_user = auth.uid() then return jsonb_build_object('ok', false, 'error', 'Das eigene Konto kann man hier nicht ändern.'); end if;
  if p_approved then update chefs set approved = true where user_id = p_user;
  else delete from chefs where user_id = p_user; end if;
  return jsonb_build_object('ok', true);
end $$;

-- Nur Superadmins: Rolle ändern ('admin' = Superadmin, 'chef' = Chef).
create or replace function chef_set_role(p_user uuid, p_role text) returns jsonb
language plpgsql volatile security definer set search_path = public, extensions, pg_temp as $$
begin
  perform require_admin();
  if p_role not in ('admin', 'chef') then return jsonb_build_object('ok', false, 'error', 'Unbekannte Rolle.'); end if;
  if p_user = auth.uid() then return jsonb_build_object('ok', false, 'error', 'Die eigene Rolle kann man nicht ändern.'); end if;
  update chefs set role = p_role where user_id = p_user and approved;
  if not found then return jsonb_build_object('ok', false, 'error', 'Dieses Konto ist noch nicht freigeschaltet.'); end if;
  return jsonb_build_object('ok', true);
end $$;

-- Verlauf eines Tages (wer hat wann was geändert).
create or replace function chef_history(p_emp uuid, p_date date) returns jsonb
language plpgsql stable security definer set search_path = public, extensions, pg_temp as $$
begin
  perform require_chef();
  return (select coalesce(jsonb_agg(jsonb_build_object('at', at, 'action', action, 'actor', actor, 'old', old, 'new', new) order by at), '[]'::jsonb)
            from audit where employee_id = p_emp and work_date = p_date);
end $$;

-- Komplette Sicherung aller Daten (ohne PINs und Anmeldungen).
create or replace function chef_backup() returns jsonb
language plpgsql volatile security definer set search_path = public, extensions, pg_temp as $$
declare res jsonb;
begin
  perform require_chef();
  res := jsonb_build_object(
    'format', 'stundenliste-backup-1', 'created_at', now(),
    'employees', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'name', name, 'username', username, 'active', active,
                   'days_per_week', days_per_week, 'hours_per_week', hours_per_week, 'entry_date', entry_date, 'vac_per_year', vac_per_year,
                   'alt_days', alt_days, 'alt_hours', alt_hours, 'alt_months', to_jsonb(alt_months),
                   'leave_from', leave_from, 'vac_open', vac_open, 'created_at', created_at)), '[]'::jsonb) from employees),
    'leave_adjust', (select coalesce(jsonb_agg(to_jsonb(l)), '[]'::jsonb) from leave_adjust l),
    'entries', (select coalesce(jsonb_agg(to_jsonb(x)), '[]'::jsonb) from entries x),
    'requests', (select coalesce(jsonb_agg(to_jsonb(r)), '[]'::jsonb) from requests r),
    'audit', (select coalesce(jsonb_agg(to_jsonb(a)), '[]'::jsonb) from audit a));
  res := res || jsonb_build_object(
    'plan', (select coalesce(jsonb_agg(to_jsonb(p)), '[]'::jsonb) from plan p),
    'plan_depts', (select coalesce(jsonb_agg(to_jsonb(d)), '[]'::jsonb) from plan_depts d),
    'plan_dept_members', (select coalesce(jsonb_agg(to_jsonb(m)), '[]'::jsonb) from plan_dept_members m),
    'leave_requests', (select coalesce(jsonb_agg(to_jsonb(r)), '[]'::jsonb) from leave_requests r),
    'plan_wishes', (select coalesce(jsonb_agg(to_jsonb(w)), '[]'::jsonb) from plan_wishes w),
    'month_confirm', (select coalesce(jsonb_agg(to_jsonb(c)), '[]'::jsonb) from month_confirm c),
    -- Krankmeldungen nur als Liste (die Dateien selbst bleiben in der Datenbank)
    'sick_notes', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'employee_id', employee_id, 'day', day, 'mime', mime,
                    'created_at', created_at, 'bytes', octet_length(data))), '[]'::jsonb) from sick_notes));
  insert into settings(key, value) values ('last_backup', jsonb_build_object('at', now(), 'by', chef_actor()))
  on conflict (key) do update set value = excluded.value;
  insert into backup_log(by) values (chef_actor());
  return res;
end $$;

-- ---------------------------------------------------------------- Push-Benachrichtigungen
-- Ablauf: Ereignisse (Nachtrag, Entscheidung, Erinnerung) legen Nachrichten in push_queue ab. Jede Minute prüft pg_cron
-- (push_tick), ob etwas zu senden ist, und ruft dann die Edge Function „push“ auf. Die holt die Nachrichten mit
-- push_claim ab, verschlüsselt sie (Web Push) und meldet mit push_result zurück, was angekommen ist.

-- Geräte, die Benachrichtigungen bekommen (ein Eintrag pro Browser/Handy)
create table if not exists push_subs (
  id           uuid primary key default gen_random_uuid(),
  endpoint     text not null unique check (endpoint ~ '^https://' and length(endpoint) < 1000),
  p256dh       text not null check (length(p256dh) between 40 and 200),
  auth         text not null check (length(auth) between 10 and 100),
  employee_id  uuid references employees(id) on delete cascade,
  chef_user_id uuid references chefs(user_id) on delete cascade,
  created_at   timestamptz not null default now(),
  check ((employee_id is null) <> (chef_user_id is null))
);
create index if not exists push_subs_emp on push_subs(employee_id);
create index if not exists push_subs_chef on push_subs(chef_user_id);

create table if not exists push_queue (
  id          bigserial primary key,
  sub_id      uuid not null references push_subs(id) on delete cascade,
  payload     jsonb not null,
  created_at  timestamptz not null default now(),
  tries       int not null default 0,
  claimed_at  timestamptz,
  sent_at     timestamptz,
  last_status int
);
create index if not exists push_queue_open on push_queue(id) where sent_at is null;

-- Einstellungen und Schlüssel (der private Schlüssel ist nur für die Edge Function lesbar)
create table if not exists push_config (
  id            int primary key default 1 check (id = 1),
  function_url  text,
  vapid_public  text,
  vapid_private jsonb,
  reminder_hour int not null default 8 check (reminder_hour between 0 and 9),
  last_reminder date
);
-- Adresse der Edge Function dieses Projekts
insert into push_config(id, function_url) values (1, 'https://qhsykjhqmlvrodrqdfwi.supabase.co/functions/v1/push')
on conflict (id) do nothing;

alter table push_subs   enable row level security;
alter table push_queue  enable row level security;
alter table push_config enable row level security;
revoke all on push_subs, push_queue, push_config from anon, authenticated;

-- Erweiterungen für den Minuten-Takt und den Aufruf der Edge Function. Lokal ohne Supabase fehlen sie: dann ohne Takt.
do $$ begin
  create extension if not exists pg_net with schema extensions;
exception when others then raise notice 'pg_net nicht verfügbar: %', sqlerrm; end $$;
do $$ begin
  create extension if not exists pg_cron;
exception when others then raise notice 'pg_cron nicht verfügbar: %', sqlerrm; end $$;

-- Edge Function anstoßen (asynchron, nach dem Speichern). Fehlt pg_net, passiert einfach nichts.
create or replace function push_kick() returns void
language plpgsql volatile security definer set search_path = public, extensions, pg_temp as $$
declare u text := (select function_url from push_config where id = 1);
begin
  if u is null then return; end if;
  perform net.http_post(url := u, body := '{}'::jsonb, headers := '{"Content-Type": "application/json"}'::jsonb, timeout_milliseconds := 20000);
exception when others then null;
end $$;

create or replace function push_msg(p_title text, p_body text, p_tag text) returns jsonb
language sql immutable as $$
  select jsonb_build_object('title', p_title, 'body', p_body, 'tag', p_tag, 'url', './')
$$;
create or replace function push_to_emp(p_emp uuid, p_title text, p_body text, p_tag text) returns int
language sql volatile security definer set search_path = public, extensions, pg_temp as $$
  with i as (insert into push_queue(sub_id, payload) select id, push_msg(p_title, p_body, p_tag) from push_subs where employee_id = p_emp returning 1)
  select count(*)::int from i
$$;
-- an alle freigegebenen Chefs, mit p_admin nur an Superadmins
create or replace function push_to_chefs(p_title text, p_body text, p_tag text, p_admin boolean default false) returns int
language sql volatile security definer set search_path = public, extensions, pg_temp as $$
  with i as (insert into push_queue(sub_id, payload)
             select s.id, push_msg(p_title, p_body, p_tag) from push_subs s join chefs c on c.user_id = s.chef_user_id
              where c.approved and (not p_admin or c.role = 'admin') returning 1)
  select count(*)::int from i
$$;

create or replace function push_day(d date) returns text language sql immutable as $$
  select (array['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'])[extract(isodow from d)::int] || ' ' || to_char(d, 'DD.MM.')
$$;
create or replace function push_what(r requests) returns text language sql immutable as $$
  select case r.kind when 'w' then 'Arbeit ' || to_char(r.von, 'HH24:MI') || '–' || coalesce(to_char(r.bis, 'HH24:MI'), '?')
                     when 'f' then 'Frei' when 'ks' then 'Krankenstand' when 'u' then 'Urlaub' when 'za' then 'Zeitausgleich'
                     when 'del' then 'Eintrag löschen' else r.kind end
$$;

-- Nachtrag gestellt → Chefs; Nachtrag entschieden → Mitarbeiter
create or replace function push_on_request() returns trigger
language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare n int := 0; nm text;
begin
  if new.status = 'pending' and (tg_op = 'INSERT' or old.status is distinct from 'pending') then
    select name into nm from employees where id = new.employee_id;
    n := push_to_chefs('Neuer Nachtrag: ' || nm, push_day(new.work_date) || ' · ' || push_what(new) ||
                       coalesce(' · „' || new.note || '“', ''), 'nachtrag-' || new.employee_id || '-' || new.work_date);
  elsif tg_op = 'UPDATE' and old.status = 'pending' and new.status in ('approved', 'rejected') then
    n := push_to_emp(new.employee_id, case when new.status = 'approved' then 'Nachtrag freigegeben' else 'Nachtrag abgelehnt' end,
                     'Dein Nachtrag für ' || push_day(new.work_date) || ' (' || push_what(new) || ')' ||
                     case when new.status = 'approved' then ' wurde freigegeben.' else ' wurde abgelehnt.' end ||
                     coalesce(' Chef: „' || new.decision_note || '“', ''), 'nachtrag-' || new.id);
  end if;
  if n > 0 then perform push_kick(); end if;
  return null;
end $$;
drop trigger if exists push_requests on requests;
create trigger push_requests after insert or update of status on requests for each row execute function push_on_request();

-- Neues Chef-Konto wartet → Superadmins
create or replace function push_on_chef() returns trigger
language plpgsql security definer set search_path = public, extensions, pg_temp as $$
begin
  if not new.approved and push_to_chefs('Neues Chef-Konto', coalesce(new.email, '?') || ' wartet auf Freigabe (Einstellungen → Chefs).',
                                        'chef-' || new.user_id, true) > 0 then
    perform push_kick();
  end if;
  return null;
end $$;
drop trigger if exists push_chefs on chefs;
create trigger push_chefs after insert on chefs for each row execute function push_on_chef();

-- Morgen-Erinnerung für den Vortag (bis 10:00 ist er noch offen):
--  · Dienst ohne Ende („bis“ fehlt)
--  · gar nichts eingetragen, obwohl die Woche laut Arbeitszyklus noch nicht voll ist
--    (ist sie voll, gilt der Tag als frei und es kommt keine Erinnerung)
create or replace function push_reminders(p_day date) returns int
language plpgsql volatile security definer set search_path = public, extensions, pg_temp as $$
declare e record; n int := 0; dd text := push_day(p_day);
begin
  for e in select emp.id, x.kind, x.bis, x.work_date is not null as has_entry,
                  (select p.code from plan p where p.employee_id = emp.id and p.day = p_day) as plan_code,
                  (select count(*) from entries y where y.employee_id = emp.id and y.kind <> 'f'
                      and y.work_date between week_start(p_day) and week_end(p_day)) as week_n,
                  cycle_days(emp.id, week_start(p_day)) as cyc,
                  exists (select 1 from requests r where r.employee_id = emp.id and r.work_date = p_day and r.status = 'pending') as req
             from employees emp left join entries x on x.employee_id = emp.id and x.work_date = p_day
            where emp.active and (emp.entry_date is null or emp.entry_date <= p_day)
              and exists (select 1 from push_subs s where s.employee_id = emp.id) loop
    if e.req then continue; end if;
    if e.kind = 'w' and e.bis is null then
      n := n + push_to_emp(e.id, 'Ende fehlt', 'Bei deinem Dienst am ' || dd || ' fehlt noch das Ende. Bitte bis heute 10:00 Uhr eintragen.', 'erinnerung');
    elsif not e.has_entry and e.plan_code = 'w' then
      n := n + push_to_emp(e.id, 'Dienst nicht eingetragen', 'Laut Dienstplan hattest du am ' || dd || ' Dienst. Bitte bis heute 10:00 Uhr Beginn und Ende eintragen.', 'erinnerung');
    elsif not e.has_entry and e.plan_code is null and e.cyc is not null and e.week_n < e.cyc then
      n := n + push_to_emp(e.id, 'Gestern nichts eingetragen', 'Falls du am ' || dd || ' gearbeitet hast: bitte bis heute 10:00 Uhr eintragen.', 'erinnerung');
    end if;
  end loop;
  return n;
end $$;

-- Läuft jede Minute (pg_cron): Erinnerung einmal am Morgen, alte Nachrichten aufräumen, bei Bedarf senden lassen.
create or replace function push_tick() returns void
language plpgsql volatile security definer set search_path = public, extensions, pg_temp as $$
declare c push_config; h int := extract(hour from now() at time zone 'Europe/Vienna')::int; td date := vienna_today();
begin
  select * into c from push_config where id = 1;
  if c.id is null then return; end if;
  if h >= c.reminder_hour and h < 10 and c.last_reminder is distinct from td then
    update push_config set last_reminder = td where id = 1;
    perform push_reminders(td - 1);
    perform push_daily(td);
  end if;
  delete from push_queue where created_at < now() - interval '7 days';
  if c.vapid_public is null or exists (select 1 from push_queue where sent_at is null and tries < 5
                                         and (claimed_at is null or claimed_at < now() - interval '2 minutes')) then
    perform push_kick();
  end if;
end $$;

do $$ begin
  -- gleicher Name: ein vorhandener Auftrag wird überschrieben, nicht verdoppelt
  perform cron.schedule('stundenliste-push', '* * * * *', 'select public.push_tick()');
exception when others then raise notice 'Kein Minuten-Takt eingerichtet: %', sqlerrm; end $$;

-- Nur für die Edge Function (service_role): Schlüssel, Nachrichten abholen, Ergebnis melden
create or replace function push_claim(p_limit int default 200) returns jsonb
language plpgsql volatile security definer set search_path = public, extensions, pg_temp as $$
declare c push_config; items jsonb;
begin
  select * into c from push_config where id = 1;
  with pick as (select q.id from push_queue q
                 where q.sent_at is null and q.tries < 5 and (q.claimed_at is null or q.claimed_at < now() - interval '2 minutes')
                 order by q.id limit least(greatest(p_limit, 1), 500) for update skip locked),
       u as (update push_queue q set tries = q.tries + 1, claimed_at = now() from pick where q.id = pick.id returning q.id, q.sub_id, q.payload)
  select coalesce(jsonb_agg(jsonb_build_object('id', u.id, 'endpoint', s.endpoint, 'p256dh', s.p256dh, 'auth', s.auth, 'payload', u.payload)), '[]'::jsonb)
    into items from u join push_subs s on s.id = u.sub_id;
  return jsonb_build_object('vapid_public', c.vapid_public, 'vapid_private', c.vapid_private, 'items', items);
end $$;

-- setzt die Schlüssel nur, wenn noch keine da sind, und liefert die gültigen zurück
drop function if exists push_set_vapid(text, jsonb);
create or replace function push_set_vapid(p_public text, p_private jsonb) returns jsonb
language plpgsql volatile security definer set search_path = public, extensions, pg_temp as $$
begin
  update push_config set vapid_public = p_public, vapid_private = p_private where id = 1 and vapid_public is null;
  return (select jsonb_build_object('vapid_public', vapid_public, 'vapid_private', vapid_private) from push_config where id = 1);
end $$;

-- p_results: [{id, status}] — 2xx = angekommen, 404/410 = Gerät gibt es nicht mehr (wird entfernt)
create or replace function push_result(p_results jsonb) returns void
language plpgsql volatile security definer set search_path = public, extensions, pg_temp as $$
begin
  update push_queue q set sent_at = case when (r->>'status')::int between 200 and 299 then now() end,
         last_status = (r->>'status')::int
    from jsonb_array_elements(p_results) r where q.id = (r->>'id')::bigint;
  delete from push_subs s using push_queue q, jsonb_array_elements(p_results) r
   where q.id = (r->>'id')::bigint and s.id = q.sub_id and (r->>'status')::int in (404, 410);
end $$;

-- Für die App
create or replace function push_public_key() returns text
language sql stable security definer set search_path = public, extensions, pg_temp as $$
  select vapid_public from push_config where id = 1
$$;
create or replace function push_save(p_endpoint text, p_p256dh text, p_auth text, p_emp uuid, p_chef uuid) returns jsonb
language plpgsql volatile security definer set search_path = public, extensions, pg_temp as $$
begin
  insert into push_subs(endpoint, p256dh, auth, employee_id, chef_user_id) values (p_endpoint, p_p256dh, p_auth, p_emp, p_chef)
  on conflict (endpoint) do update set p256dh = excluded.p256dh, auth = excluded.auth,
     employee_id = excluded.employee_id, chef_user_id = excluded.chef_user_id;
  return jsonb_build_object('ok', true);
exception when check_violation then
  return jsonb_build_object('ok', false, 'error', 'Dieses Gerät meldet ungültige Daten für Benachrichtigungen.');
end $$;
create or replace function emp_push_subscribe(p_token text, p_endpoint text, p_p256dh text, p_auth text) returns jsonb
language plpgsql volatile security definer set search_path = public, extensions, pg_temp as $$
declare me uuid := session_employee(p_token);
begin
  if exists (select 1 from sessions where token_hash = hash_token(p_token) and on_tablet) then
    return jsonb_build_object('ok', false, 'error', 'Auf dem Betriebs-Tablet gibt es keine persönlichen Benachrichtigungen.'); end if;
  return push_save(p_endpoint, p_p256dh, p_auth, me, null);
end $$;
create or replace function chef_push_subscribe(p_endpoint text, p_p256dh text, p_auth text) returns jsonb
language plpgsql volatile security definer set search_path = public, extensions, pg_temp as $$
begin
  perform require_chef();
  return push_save(p_endpoint, p_p256dh, p_auth, null, auth.uid());
end $$;
-- Abmelden vom Gerät: wer die (geheime) Geräteadresse kennt, darf sie löschen
create or replace function push_unsubscribe(p_endpoint text) returns void
language sql volatile security definer set search_path = public, extensions, pg_temp as $$
  delete from push_subs where endpoint = p_endpoint
$$;
create or replace function emp_push_test(p_token text) returns jsonb
language plpgsql volatile security definer set search_path = public, extensions, pg_temp as $$
declare me uuid := session_employee(p_token);
begin
  if push_to_emp(me, 'Test', 'Benachrichtigungen funktionieren.', 'test') = 0 then
    return jsonb_build_object('ok', false, 'error', 'Für dich ist noch kein Gerät eingetragen.'); end if;
  perform push_kick();
  return jsonb_build_object('ok', true);
end $$;
create or replace function chef_push_test() returns jsonb
language plpgsql volatile security definer set search_path = public, extensions, pg_temp as $$
declare n int;
begin
  perform require_chef();
  with i as (insert into push_queue(sub_id, payload) select id, push_msg('Test', 'Benachrichtigungen funktionieren.', 'test')
               from push_subs where chef_user_id = auth.uid() returning 1) select count(*) into n from i;
  if n = 0 then return jsonb_build_object('ok', false, 'error', 'Für dich ist noch kein Gerät eingetragen.'); end if;
  perform push_kick();
  return jsonb_build_object('ok', true);
end $$;
-- Für die Chef-Einstellungen: wer hat Benachrichtigungen an, läuft der Takt, gibt es Fehler
create or replace function chef_push_info() returns jsonb
language sql stable security definer set search_path = public, extensions, pg_temp as $$
  select jsonb_build_object(
    'ready', (select vapid_public is not null from push_config where id = 1),
    'reminder_hour', (select reminder_hour from push_config where id = 1),
    'employees', (select count(distinct employee_id) from push_subs where employee_id is not null),
    'chefs', (select count(distinct chef_user_id) from push_subs where chef_user_id is not null),
    'sent_24h', (select count(*) from push_queue where sent_at > now() - interval '1 day'),
    'waiting', (select count(*) from push_queue where sent_at is null and tries < 5),
    'failed', (select count(*) from push_queue where sent_at is null and tries >= 5 and created_at > now() - interval '7 days'))
  where is_chef()
$$;
create or replace function chef_push_hour(p_hour int) returns jsonb
language plpgsql volatile security definer set search_path = public, extensions, pg_temp as $$
begin
  perform require_chef();
  if p_hour is null or p_hour not between 0 and 9 then return jsonb_build_object('ok', false, 'error', 'Bitte eine Uhrzeit zwischen 0 und 9 Uhr wählen.'); end if;
  update push_config set reminder_hour = p_hour where id = 1;
  return jsonb_build_object('ok', true);
end $$;

-- ---------------------------------------------------------------- Dienstplan
-- Der Chef plant pro Mitarbeiter und Tag: Dienst (X, mit Beginn und Notiz), Frei, Urlaub, Guttag/Zeitausgleich (GT) oder Krankenstand.
-- Frei, Urlaub, GT und Krankenstand werden sofort als Eintrag übernommen (entries.from_plan). Ein geplanter Dienst nicht:
-- den trägt der Mitarbeiter selbst ein, Beginn ist dann schon vorausgefüllt, er ergänzt nur das Ende.
-- Echte Einträge (vom Mitarbeiter oder Chef) werden vom Plan nie überschrieben.
alter table employees add column if not exists plan_color text;
alter table employees add column if not exists plan_pos int;
alter table employees add column if not exists in_plan boolean not null default true;
alter table employees add column if not exists plan_changed_at timestamptz;
alter table employees add column if not exists plan_notified_at timestamptz;
do $$ begin
  alter table employees add constraint employees_plan_color_check check (plan_color is null or plan_color ~ '^#[0-9a-fA-F]{6}$');
exception when duplicate_object then null; end $$;

create table if not exists plan (
  employee_id uuid not null references employees(id) on delete cascade,
  day         date not null,
  code        text not null check (code in ('w', 'f', 'u', 'za', 'ks')),
  von         time,
  note        text check (length(note) <= 40),
  updated_at  timestamptz not null default now(),
  updated_by  text,
  primary key (employee_id, day),
  check (code = 'w' or (von is null and note is null))
);
create index if not exists plan_day on plan(day);

-- Abteilungen für den Dienstplan (z. B. Küche, Service). Eine Person kann in mehreren sein, jede Abteilung hat ihre eigene Reihenfolge.
-- Pro Person und Tag gibt es trotzdem nur einen Plan-Eintrag: wer in zwei Abteilungen ist, sieht in beiden denselben Tag.
create table if not exists plan_depts (
  id    uuid primary key default gen_random_uuid(),
  name  text not null check (length(btrim(name)) between 1 and 40),
  pos   int not null default 0
);
create unique index if not exists plan_depts_name on plan_depts(lower(btrim(name)));
create table if not exists plan_dept_members (
  dept_id     uuid not null references plan_depts(id) on delete cascade,
  employee_id uuid not null references employees(id) on delete cascade,
  pos         int not null default 0,
  primary key (dept_id, employee_id)
);
alter table plan_depts add column if not exists times jsonb not null default '{}'::jsonb;
alter table plan_depts enable row level security;
alter table plan_dept_members enable row level security;
revoke all on plan_depts, plan_dept_members from anon, authenticated;

-- Urlaubs- und Zeitausgleichsanträge (Zeitraum). Freigabe trägt die Tage in den Dienstplan und damit als Eintrag ein.
create table if not exists leave_requests (
  id            uuid primary key default gen_random_uuid(),
  employee_id   uuid not null references employees(id) on delete cascade,
  kind          text not null check (kind in ('u', 'za')),
  from_date     date not null,
  to_date       date not null,
  note          text check (length(note) <= 300),
  chk           jsonb,
  status        text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'cancelled')),
  created_at    timestamptz not null default now(),
  decided_at    timestamptz,
  decided_by    text,
  decision_note text check (length(decision_note) <= 300),
  check (to_date >= from_date and to_date - from_date <= 92)
);
create index if not exists leave_requests_emp on leave_requests(employee_id, from_date);

-- Dienstplanwünsche der Mitarbeiter: in einem Zeitraum frei, später anfangen, früher gehen oder sonstiges.
-- Optional nur an bestimmten Wochentagen (1 = Mo … 7 = So). Der Chef berücksichtigt oder lehnt ab.
create table if not exists plan_wishes (
  id            uuid primary key default gen_random_uuid(),
  employee_id   uuid not null references employees(id) on delete cascade,
  kind          text not null check (kind in ('frei', 'spaeter', 'frueher', 'sonst')),
  from_date     date not null,
  to_date       date not null,
  von           time,
  bis           time,
  weekdays      int[],
  note          text check (length(note) <= 300),
  status        text not null default 'pending' check (status in ('pending', 'accepted', 'rejected', 'cancelled')),
  created_at    timestamptz not null default now(),
  decided_at    timestamptz,
  decided_by    text,
  decision_note text check (length(decision_note) <= 300),
  check (to_date >= from_date and to_date - from_date <= 366)
);
create index if not exists plan_wishes_emp on plan_wishes(employee_id, from_date);
alter table plan_wishes enable row level security;
revoke all on plan_wishes from anon, authenticated;

-- Bestätigung der Monatsliste durch den Mitarbeiter
create table if not exists month_confirm (
  employee_id  uuid not null references employees(id) on delete cascade,
  ym           date not null,             -- Monatserster
  confirmed_at timestamptz not null default now(),
  ist_min      int,
  primary key (employee_id, ym)
);

-- Krankmeldungen (Foto oder PDF), direkt in der Datenbank
create table if not exists sick_notes (
  id          uuid primary key default gen_random_uuid(),
  employee_id uuid not null references employees(id) on delete cascade,
  day         date not null,
  mime        text not null check (mime in ('image/jpeg', 'image/png', 'image/webp', 'application/pdf')),
  data        bytea not null check (octet_length(data) between 100 and 4000000),
  created_at  timestamptz not null default now(),
  seen_at     timestamptz,
  seen_by     text
);
create index if not exists sick_notes_emp on sick_notes(employee_id, day);

-- Datenschutz: Fotos von Krankmeldungen nach 12 Monaten automatisch löschen (der Krankenstand in der Liste bleibt)
create or replace function sick_cleanup() returns int
language plpgsql volatile security definer set search_path = public, extensions, pg_temp as $$
declare n int;
begin
  delete from sick_notes where day < (vienna_today() - interval '12 months')::date;
  get diagnostics n = row_count;
  return n;
end $$;
do $$ begin
  perform cron.schedule('stundenliste-cleanup', '17 3 * * *', 'select public.sick_cleanup()');
exception when others then raise notice 'Keine tägliche Löschung eingerichtet: %', sqlerrm; end $$;

-- Wer wann gesichert hat
create table if not exists backup_log (
  id bigserial primary key,
  at timestamptz not null default now(),
  by text
);

alter table plan enable row level security;
alter table leave_requests enable row level security;
alter table month_confirm enable row level security;
alter table sick_notes enable row level security;
alter table backup_log enable row level security;
revoke all on plan, leave_requests, month_confirm, sick_notes, backup_log from anon, authenticated;

create or replace function plan_label(p plan) returns text language sql immutable as $$
  select case p.code when 'w' then coalesce(to_char(p.von, 'HH24:MI'), 'Dienst') || coalesce(' ' || p.note, '')
                     when 'f' then 'frei' when 'u' then 'Urlaub' when 'za' then 'Guttag' else 'Krankenstand' end
$$;

-- Nach einer Änderung im Plan: Frei/Urlaub/GT/Krankenstand als Eintrag übernehmen bzw. wieder entfernen.
create or replace function plan_sync(p_emp uuid, p_day date, p_actor text) returns void
language plpgsql volatile security definer set search_path = public, extensions, pg_temp as $$
declare p plan; x entries; has_x boolean;
begin
  select * into p from plan where employee_id = p_emp and day = p_day;
  select * into x from entries where employee_id = p_emp and work_date = p_day;
  has_x := found;
  if has_x and not x.from_plan then return; end if;   -- echter Eintrag: Plan ändert nichts
  if p.code is null or p.code = 'w' then
    if has_x then perform write_entry(p_emp, p_day, 'del', null, null, 0, p_actor); end if;
    return;
  end if;
  if has_x and x.kind = p.code then return; end if;
  perform write_entry(p_emp, p_day, p.code, null, null, 0, p_actor);
  update entries set from_plan = true where employee_id = p_emp and work_date = p_day;
end $$;

-- Eine Planzelle setzen (p_code null = leeren)
create or replace function plan_put(p_emp uuid, p_day date, p_code text, p_von time, p_note text, p_actor text) returns void
language plpgsql volatile security definer set search_path = public, extensions, pg_temp as $$
begin
  if p_code is null then
    delete from plan where employee_id = p_emp and day = p_day;
  else
    insert into plan(employee_id, day, code, von, note, updated_at, updated_by)
    values (p_emp, p_day, p_code, case when p_code = 'w' then p_von end,
            case when p_code = 'w' then nullif(trim(coalesce(p_note, '')), '') end, now(), p_actor)
    on conflict (employee_id, day) do update set code = excluded.code, von = excluded.von, note = excluded.note,
      updated_at = now(), updated_by = excluded.updated_by;
  end if;
  if p_day >= vienna_today() then update employees set plan_changed_at = now() where id = p_emp; end if;
  perform plan_sync(p_emp, p_day, p_actor);
end $$;

create or replace function chef_plan_set(p_emp uuid, p_day date, p_code text, p_von time, p_note text) returns jsonb
language plpgsql volatile security definer set search_path = public, extensions, pg_temp as $$
declare j jsonb;
begin
  perform require_chef();
  if p_code is not null and p_code not in ('w', 'f', 'u', 'za', 'ks') then return jsonb_build_object('ok', false, 'error', 'Unbekannte Art.'); end if;
  if length(coalesce(p_note, '')) > 40 then return jsonb_build_object('ok', false, 'error', 'Die Notiz darf höchstens 40 Zeichen haben.'); end if;
  if not exists (select 1 from employees where id = p_emp) then return jsonb_build_object('ok', false, 'error', 'Mitarbeiter nicht gefunden.'); end if;
  perform plan_put(p_emp, p_day, p_code, p_von, p_note, chef_actor() || ' (Dienstplan)');
  if p_code in ('u', 'za') then
    j := leave_json(p_emp, p_day);
    if (p_code = 'u' and (j->>'u_left')::numeric < -0.004) or (p_code = 'za' and (j->>'za_left')::numeric < -0.004) then
      return jsonb_build_object('ok', true, 'warning', 'Gespeichert. Achtung: ' || case when p_code = 'u' then 'Urlaub' else 'Guttage' end || ' damit im Minus.');
    end if;
  end if;
  return jsonb_build_object('ok', true);
end $$;

-- Urlaub, Guttage oder Krankenstand über einen Zeitraum in den Plan schreiben, passend zum Arbeitszyklus:
-- pro Woche (Mo–So) nur so viele Tage wie laut Zyklus gearbeitet wird, abzüglich der anderen Arbeits- und
-- Abwesenheitstage dieser Woche. Die übrigen Tage werden FREI. Feiertage, laut Plan freie Tage und Tage
-- mit echtem Dienst bleiben unberührt (siehe leave_range_days).
create or replace function leave_fill(p_emp uuid, p_from date, p_to date, p_code text, p_actor text) returns jsonb
language plpgsql volatile security definer set search_path = public, extensions, pg_temp as $$
declare wk date; d date; slots int; cyc int; nk int := 0; nf int := 0; elig date[];
begin
  select array_agg(x order by x) into elig from leave_range_days(p_emp, p_from, p_to) x;
  elig := coalesce(elig, '{}');
  for wk in select distinct week_start(x) from unnest(elig) x order by 1 loop
    cyc := cycle_days(p_emp, wk);
    if cyc is null then slots := 7;
    else
      select cyc - count(*) into slots
        from generate_series(wk, wk + 6, interval '1 day') g(day)
        left join entries x on x.employee_id = p_emp and x.work_date = g.day::date
        left join plan p on p.employee_id = p_emp and p.day = g.day::date
       where g.day::date <> all(elig)
         and coalesce(x.kind, p.code) in ('w', 'u', 'za', 'ks')
         and not (coalesce(x.kind, p.code) in ('u', 'za') and is_holiday(g.day::date));
    end if;
    for d in select x from unnest(elig) x where week_start(x) = wk order by x loop
      if slots > 0 then perform plan_put(p_emp, d, p_code, null, null, p_actor); nk := nk + 1; slots := slots - 1;
      else perform plan_put(p_emp, d, 'f', null, null, p_actor); nf := nf + 1; end if;
    end loop;
  end loop;
  return jsonb_build_object('count', nk, 'free', nf);
end $$;

-- Zeitraum auf einmal: Urlaub, Guttage, Krankenstand oder frei von bis (höchstens 92 Tage).
-- Bei U/GT/KS bleiben Feiertage, laut Plan freie Tage und Tage mit echtem Dienst-Eintrag unberührt.
create or replace function chef_plan_set_range(p_emp uuid, p_from date, p_to date, p_code text) returns jsonb
language plpgsql volatile security definer set search_path = public, extensions, pg_temp as $$
declare d date; n int := 0; nf int := 0; r jsonb; j jsonb; act text;
begin
  perform require_chef();
  if p_code not in ('f', 'u', 'za', 'ks') then return jsonb_build_object('ok', false, 'error', 'Für einen Zeitraum nur Frei, Urlaub, Guttag oder Krankenstand.'); end if;
  if p_to < p_from then return jsonb_build_object('ok', false, 'error', '„bis“ liegt vor „von“.'); end if;
  if p_to - p_from > 92 then return jsonb_build_object('ok', false, 'error', 'Höchstens drei Monate auf einmal.'); end if;
  if not exists (select 1 from employees where id = p_emp) then return jsonb_build_object('ok', false, 'error', 'Mitarbeiter nicht gefunden.'); end if;
  act := chef_actor() || ' (Zeitraum)';
  if p_code = 'f' then
    for d in select g::date from generate_series(p_from, p_to, interval '1 day') g loop
      perform plan_put(p_emp, d, 'f', null, null, act); n := n + 1;
    end loop;
  else
    r := leave_fill(p_emp, p_from, p_to, p_code, act);
    n := (r->>'count')::int; nf := (r->>'free')::int;
  end if;
  if p_code in ('u', 'za') then
    j := leave_json(p_emp, p_to);
    if (p_code = 'u' and (j->>'u_left')::numeric < -0.004) or (p_code = 'za' and (j->>'za_left')::numeric < -0.004) then
      return jsonb_build_object('ok', true, 'count', n, 'free', nf, 'skipped', (p_to - p_from + 1) - n - nf,
        'warning', 'Gespeichert. Achtung: ' || case when p_code = 'u' then 'Urlaub' else 'Guttage' end || ' damit im Minus.');
    end if;
  end if;
  return jsonb_build_object('ok', true, 'count', n, 'free', nf, 'skipped', (p_to - p_from + 1) - n - nf);
end $$;

-- Alles für Wochenplan und Urlaubskalender (höchstens 62 Tage)
create or replace function chef_plan_range(p_from date, p_to date) returns jsonb
language plpgsql stable security definer set search_path = public, extensions, pg_temp as $$
begin
  perform require_chef();
  if p_to < p_from or p_to - p_from > 62 then raise exception 'Zeitraum ungültig' using errcode = 'P0001'; end if;
  return jsonb_build_object('today', vienna_today(), 'from', p_from, 'to', p_to,
    'default_von', (select value->>'von' from settings where key = 'plan'),
    'employees', (select coalesce(jsonb_agg(jsonb_build_object('id', e.id, 'name', e.name, 'color', e.plan_color, 'pos', e.plan_pos,
                     'in_plan', e.in_plan, 'entry_date', e.entry_date, 'leave', leave_json(e.id, vienna_today()),
                     'changed', e.plan_changed_at > coalesce(e.plan_notified_at, '-infinity'))
                   order by e.plan_pos nulls last, e.name), '[]'::jsonb) from employees e where e.active),
    'plan', (select coalesce(jsonb_agg(jsonb_build_object('employee_id', employee_id, 'day', day, 'code', code,
                 'von', to_char(von, 'HH24:MI'), 'note', note)), '[]'::jsonb) from plan where day between p_from and p_to),
    'entries', entries_json(null, p_from, p_to),
    'default_times', coalesce((select value->'days' from settings where key = 'plan'), '{}'::jsonb),
    'depts', (select coalesce(jsonb_agg(jsonb_build_object('id', d.id, 'name', d.name, 'times', d.times,
                'members', (select coalesce(jsonb_agg(m.employee_id order by m.pos, e.name), '[]'::jsonb)
                              from plan_dept_members m join employees e on e.id = m.employee_id where m.dept_id = d.id and e.active))
                order by d.pos, d.name), '[]'::jsonb) from plan_depts d),
    'leave_requests', (select coalesce(jsonb_agg(leave_request_json(r) order by r.from_date), '[]'::jsonb) from leave_requests r
                        where r.status in ('pending', 'approved') and r.from_date <= p_to and r.to_date >= p_from),
    'wishes', (select coalesce(jsonb_agg(wish_json(w) order by w.created_at), '[]'::jsonb) from plan_wishes w
                where w.status in ('pending', 'accepted') and w.from_date <= p_to and w.to_date >= p_from));
end $$;

-- Vorwoche übernehmen: Dienste und freie Tage der Woche davor, nur in leere Zellen (optional nur eine Abteilung)
drop function if exists chef_plan_copy(date);
create or replace function chef_plan_copy(p_week date, p_dept uuid default null) returns jsonb
language plpgsql volatile security definer set search_path = public, extensions, pg_temp as $$
declare r record; n int := 0; mon date := week_start(p_week);
begin
  perform require_chef();
  for r in select p.* from plan p join employees e on e.id = p.employee_id
            where e.active and p.day between mon - 7 and mon - 1 and p.code in ('w', 'f')
              and (case when p_dept is null then e.in_plan
                        else exists (select 1 from plan_dept_members m where m.dept_id = p_dept and m.employee_id = e.id) end)
              and not exists (select 1 from plan q where q.employee_id = p.employee_id and q.day = p.day + 7) loop
    perform plan_put(r.employee_id, r.day + 7, r.code, r.von, r.note, chef_actor() || ' (Dienstplan)');
    n := n + 1;
  end loop;
  return jsonb_build_object('ok', true, 'count', n);
end $$;

-- Wer im Plan erscheint, Farbe und Reihenfolge: {"items": [{"id": ..., "in_plan": true, "color": "#f5c99b", "pos": 1}, ...]}
-- Mit "dept": in_plan heißt dann „gehört zu dieser Abteilung“, pos ist die Reihenfolge in der Abteilung.
create or replace function chef_plan_people(p_items jsonb) returns jsonb
language plpgsql volatile security definer set search_path = public, extensions, pg_temp as $$
declare i jsonb; dp uuid := nullif(p_items->>'dept', '')::uuid;
begin
  perform require_chef();
  if dp is not null and not exists (select 1 from plan_depts where id = dp) then
    return jsonb_build_object('ok', false, 'error', 'Diese Abteilung gibt es nicht mehr.');
  end if;
  for i in select * from jsonb_array_elements(coalesce(p_items->'items', '[]'::jsonb)) loop
    update employees set plan_color = case when i->>'color' ~ '^#[0-9a-fA-F]{6}$' then i->>'color' else plan_color end
     where id = (i->>'id')::uuid;
    if dp is null then
      update employees set in_plan = coalesce((i->>'in_plan')::boolean, in_plan), plan_pos = coalesce((i->>'pos')::int, plan_pos)
       where id = (i->>'id')::uuid;
    elsif coalesce((i->>'in_plan')::boolean, false) then
      insert into plan_dept_members(dept_id, employee_id, pos) values (dp, (i->>'id')::uuid, coalesce((i->>'pos')::int, 0))
      on conflict (dept_id, employee_id) do update set pos = excluded.pos;
    else
      delete from plan_dept_members where dept_id = dp and employee_id = (i->>'id')::uuid;
    end if;
  end loop;
  return jsonb_build_object('ok', true);
end $$;

-- Abteilungen anlegen, umbenennen, sortieren, löschen: {"items": [{"id": null|uuid, "name": "Küche"}, ...]} in der gewünschten Reihenfolge.
-- Abteilungen, die nicht mehr in der Liste stehen, werden gelöscht (der Plan selbst bleibt).
-- Abteilungen einer Person auf einmal setzen (aus dem Dienstplan: Namen antippen)
create or replace function chef_plan_emp_depts(p_emp uuid, p_depts uuid[]) returns jsonb
language plpgsql volatile security definer set search_path = public, extensions, pg_temp as $$
begin
  perform require_chef();
  if not exists (select 1 from employees where id = p_emp) then return jsonb_build_object('ok', false, 'error', 'Mitarbeiter nicht gefunden.'); end if;
  delete from plan_dept_members where employee_id = p_emp and dept_id <> all(coalesce(p_depts, '{}'));
  insert into plan_dept_members(dept_id, employee_id, pos)
  select d.id, p_emp, coalesce((select max(m.pos) + 1 from plan_dept_members m where m.dept_id = d.id), 0)
    from plan_depts d where d.id = any(coalesce(p_depts, '{}'))
  on conflict (dept_id, employee_id) do nothing;
  return jsonb_build_object('ok', true);
end $$;

create or replace function chef_plan_depts(p_items jsonb) returns jsonb
language plpgsql volatile security definer set search_path = public, extensions, pg_temp as $$
declare i jsonb; n int := 0; keep uuid[] := '{}'; nid uuid; nm text;
begin
  perform require_chef();
  for i in select * from jsonb_array_elements(coalesce(p_items->'items', '[]'::jsonb)) loop
    nm := btrim(coalesce(i->>'name', ''));
    if nm = '' then continue; end if;
    if length(nm) > 40 then return jsonb_build_object('ok', false, 'error', 'Name zu lang (höchstens 40 Zeichen).'); end if;
    n := n + 1;
    nid := nullif(i->>'id', '')::uuid;
    if nid is not null and exists (select 1 from plan_depts where id = nid) then
      update plan_depts set name = '#' || id::text where id = nid;  -- vorübergehend, damit Tauschen von Namen klappt
      keep := keep || nid;
    else
      insert into plan_depts(name, pos) values ('#' || gen_random_uuid()::text, n) returning id into nid;
      keep := keep || nid;
    end if;
  end loop;
  delete from plan_depts where not (id = any(keep));
  n := 0;
  for i in select * from jsonb_array_elements(coalesce(p_items->'items', '[]'::jsonb)) loop
    nm := btrim(coalesce(i->>'name', ''));
    if nm = '' then continue; end if;
    n := n + 1;
    begin
      update plan_depts set name = nm, pos = n where id = keep[n];
    exception when unique_violation then
      raise exception 'Die Abteilung „%“ gibt es doppelt.', nm using errcode = 'P0001';
    end;
  end loop;
  return jsonb_build_object('ok', true, 'ids', to_jsonb(keep));
end $$;

-- Beginn, wenn im Plan nur „X“ ohne Uhrzeit steht (null = keiner)
create or replace function chef_plan_default(p_von time) returns jsonb
language plpgsql volatile security definer set search_path = public, extensions, pg_temp as $$
begin
  perform require_chef();
  insert into settings(key, value) values ('plan', jsonb_build_object('von', to_char(p_von, 'HH24:MI')))
  on conflict (key) do update set value = coalesce(settings.value, '{}'::jsonb) || jsonb_build_object('von', to_char(p_von, 'HH24:MI'));
  return jsonb_build_object('ok', true);
end $$;

-- Beginnzeiten bei „X“ je Wochentag: {"1": "14:00", ..., "7": "12:00", "h": null}  (1 = Montag, 7 = Sonntag, h = Feiertag; leer = jedes Mal eintragen)
-- p_dept null = für Personen ohne Abteilung bzw. die Ansicht „Alle“
create or replace function chef_plan_times(p_dept uuid, p_times jsonb) returns jsonb
language plpgsql volatile security definer set search_path = public, extensions, pg_temp as $$
declare k text; v text; t jsonb := '{}'::jsonb;
begin
  perform require_chef();
  for k in select unnest(array['1', '2', '3', '4', '5', '6', '7', 'h']) loop
    v := nullif(btrim(coalesce(p_times->>k, '')), '');
    if v is not null then
      if v !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' then return jsonb_build_object('ok', false, 'error', 'Ungültige Uhrzeit: ' || v); end if;
      t := t || jsonb_build_object(k, v);
    end if;
  end loop;
  if p_dept is null then
    insert into settings(key, value) values ('plan', jsonb_build_object('days', t))
    on conflict (key) do update set value = (coalesce(settings.value, '{}'::jsonb) - 'von') || jsonb_build_object('days', t);
  else
    update plan_depts set times = t where id = p_dept;
    if not found then return jsonb_build_object('ok', false, 'error', 'Diese Abteilung gibt es nicht mehr.'); end if;
  end if;
  return jsonb_build_object('ok', true);
end $$;

-- Mitarbeiter mit geändertem Plan per Push informieren (Übersicht der nächsten 14 Tage)
drop function if exists chef_plan_notify();
create or replace function chef_plan_notify(p_dept uuid default null) returns jsonb
language plpgsql volatile security definer set search_path = public, extensions, pg_temp as $$
declare e record; n int := 0; m int := 0; body text; td date := vienna_today();
begin
  perform require_chef();
  for e in select x.id from employees x where x.active and x.plan_changed_at > coalesce(x.plan_notified_at, '-infinity')
            and (p_dept is null or exists (select 1 from plan_dept_members d where d.dept_id = p_dept and d.employee_id = x.id)) loop
    select string_agg(push_day(p.day) || ' ' || plan_label(p), ' · ' order by p.day) into body
      from plan p where p.employee_id = e.id and p.day between td and td + 13 and p.code in ('w', 'u', 'za');
    m := m + push_to_emp(e.id, 'Dienstplan aktualisiert', coalesce('Deine nächsten Tage: ' || body, 'In den nächsten zwei Wochen ist für dich kein Dienst geplant.'), 'dienstplan');
    update employees set plan_notified_at = now() where id = e.id;
    n := n + 1;
  end loop;
  if m > 0 then perform push_kick(); end if;
  return jsonb_build_object('ok', true, 'employees', n, 'messages', m);
end $$;

-- Dienstplan der Kollegen für Mitarbeiter: wer an welchem Tag im Dienst ist (gestern bis drei Wochen voraus).
-- Gruppen = Abteilungen der Person, sonst alle im Dienstplan. Krankenstand wird anderen nicht angezeigt.
create or replace function emp_team_plan(p_token text) returns jsonb
language plpgsql stable security definer set search_path = public, extensions, pg_temp as $$
declare me uuid := session_employee(p_token); td date := vienna_today(); grp jsonb; ids uuid[];
begin
  select coalesce(jsonb_agg(jsonb_build_object('id', d.id, 'name', d.name,
           'members', (select coalesce(jsonb_agg(m.employee_id order by m.pos, e.name), '[]'::jsonb)
                         from plan_dept_members m join employees e on e.id = m.employee_id where m.dept_id = d.id and e.active))
           order by d.pos, d.name), '[]'::jsonb) into grp
    from plan_depts d where exists (select 1 from plan_dept_members m where m.dept_id = d.id and m.employee_id = me);
  if jsonb_array_length(grp) = 0 then
    select jsonb_build_array(jsonb_build_object('id', null, 'name', 'Alle',
             'members', coalesce(jsonb_agg(e.id order by e.plan_pos nulls last, e.name), '[]'::jsonb))) into grp
      from employees e where e.active and (e.in_plan or e.id = me);
  end if;
  select array_agg(distinct (x #>> '{}')::uuid) into ids from jsonb_array_elements(grp) g, jsonb_array_elements(g->'members') x;
  ids := coalesce(ids, '{}') || me;
  return jsonb_build_object('today', vienna_today(), 'me', me, 'groups', grp,
    'people', (select coalesce(jsonb_object_agg(e.id, jsonb_build_object('name', e.name, 'color', e.plan_color, 'ci', e.ci)), '{}'::jsonb)
                 from (select x.id, x.name, x.plan_color, row_number() over (order by x.plan_pos nulls last, x.name) - 1 as ci
                         from employees x where x.active) e where e.id = any(ids)),
    'plan', (select coalesce(jsonb_agg(jsonb_build_object('e', p.employee_id, 'day', p.day, 'code', p.code,
                 'von', to_char(p.von, 'HH24:MI'), 'note', p.note) order by p.day), '[]'::jsonb)
               from plan p where p.employee_id = any(ids) and p.day between td - 1 and td + 20
                 and (p.code <> 'ks' or p.employee_id = me)),
    -- tatsächliche Einträge von gestern und heute (gehen vor dem Plan; Krankenstand nur als „nicht da“)
    'worked', (select coalesce(jsonb_agg(jsonb_build_object('e', x.employee_id, 'day', x.work_date,
                 'kind', case when x.kind = 'ks' and x.employee_id <> me then 'x' else x.kind end,
                 'von', to_char(x.von, 'HH24:MI'), 'bis', to_char(x.bis, 'HH24:MI'))), '[]'::jsonb)
               from entries x where x.employee_id = any(ids) and x.work_date between td - 1 and td));
end $$;

-- ---------------------------------------------------------------- Urlaubsanträge
create or replace function leave_request_json(r leave_requests) returns jsonb language sql stable as $$
  select jsonb_build_object('id', r.id, 'employee_id', r.employee_id, 'kind', r.kind, 'from', r.from_date, 'to', r.to_date,
    'note', r.note, 'chk', r.chk, 'status', r.status, 'created_at', r.created_at, 'decided_at', r.decided_at,
    'decided_by', r.decided_by, 'decision_note', r.decision_note)
$$;

-- Tage eines Zeitraums, die als Urlaub/GT eingetragen werden: ohne Feiertage, ohne laut Plan freie Tage, ohne schon gearbeitete Tage
create or replace function leave_range_days(p_emp uuid, p_from date, p_to date) returns setof date
language sql stable set search_path = public, pg_temp as $$
  select g::date from generate_series(p_from, p_to, interval '1 day') g
   where not is_holiday(g::date)
     and not exists (select 1 from plan p where p.employee_id = p_emp and p.day = g::date and p.code = 'f')
     and not exists (select 1 from entries x where x.employee_id = p_emp and x.work_date = g::date and not x.from_plan and x.kind in ('w', 'f'))
$$;

-- Was ein Antrag bewirken würde (ändert nichts): Tage, gezählte Tage, Rest danach
create or replace function leave_range_check(p_emp uuid, p_kind text, p_from date, p_to date) returns jsonb
language plpgsql volatile security definer set search_path = public, extensions, pg_temp as $$
declare j0 jsonb := leave_json(p_emp, p_to); j1 jsonb; n int; k text := case when p_kind = 'u' then 'u' else 'za' end;
begin
  select count(*) into n from leave_range_days(p_emp, p_from, p_to);
  begin
    insert into entries(employee_id, work_date, kind)
    select p_emp, d, k from leave_range_days(p_emp, p_from, p_to) d
    on conflict (employee_id, work_date) do update set kind = excluded.kind, von = null, bis = null, pause_min = 0;
    j1 := leave_json(p_emp, p_to);
    raise exception using errcode = 'LP001';
  exception when sqlstate 'LP001' then null;
  end;
  return jsonb_build_object('days', n,
    'counted', (j1->>(k || '_used'))::numeric - (j0->>(k || '_used'))::numeric,
    'left_before', (j0->>(k || '_left'))::numeric, 'left_after', (j1->>(k || '_left'))::numeric);
end $$;

create or replace function leave_range_problem(p_emp uuid, p_kind text, p_from date, p_to date) returns text
language plpgsql stable as $$
begin
  if p_kind not in ('u', 'za') then return 'Unbekannte Art.'; end if;
  if p_from is null or p_to is null then return 'Bitte Beginn und Ende angeben.'; end if;
  if p_to < p_from then return 'Das Ende liegt vor dem Beginn.'; end if;
  if p_from < vienna_today() then return 'Beantragen geht nur für heute oder später. Für vergangene Tage bitte einen Nachtrag stellen.'; end if;
  if p_to - p_from > 92 then return 'Höchstens drei Monate auf einmal.'; end if;
  if p_from > vienna_today() + 550 then return 'Das liegt zu weit in der Zukunft.'; end if;
  return null;
end $$;

create or replace function emp_leave_preview(p_token text, p_kind text, p_from date, p_to date) returns jsonb
language plpgsql volatile security definer set search_path = public, extensions, pg_temp as $$
declare me uuid := session_employee(p_token); prob text := leave_range_problem(me, p_kind, p_from, p_to);
begin
  if prob is not null then return jsonb_build_object('ok', false, 'error', prob); end if;
  return jsonb_build_object('ok', true) || leave_range_check(me, p_kind, p_from, p_to);
end $$;

create or replace function emp_leave_request(p_token text, p_kind text, p_from date, p_to date, p_note text) returns jsonb
language plpgsql volatile security definer set search_path = public, extensions, pg_temp as $$
declare me uuid := session_employee(p_token); prob text := leave_range_problem(me, p_kind, p_from, p_to); chk jsonb;
begin
  if prob is not null then return jsonb_build_object('ok', false, 'error', prob); end if;
  if exists (select 1 from leave_requests where employee_id = me and status in ('pending', 'approved')
              and from_date <= p_to and to_date >= p_from) then
    return jsonb_build_object('ok', false, 'error', 'Für diese Tage gibt es schon einen Antrag.'); end if;
  chk := leave_range_check(me, p_kind, p_from, p_to);
  if (chk->>'days')::int = 0 then
    return jsonb_build_object('ok', false, 'error', 'In diesem Zeitraum gibt es keinen Arbeitstag (nur Feiertage oder laut Dienstplan frei).'); end if;
  if (chk->>'left_after')::numeric < -0.004 then
    return jsonb_build_object('ok', false, 'error', 'Nicht genug ' || case when p_kind = 'u' then 'Urlaub' else 'Guttage' end ||
      ': Der Antrag zählt ' || fmt_days((chk->>'counted')::numeric) || ' Tage, übrig sind ' || fmt_days((chk->>'left_before')::numeric) || '. Bitte beim Chef melden.'); end if;
  insert into leave_requests(employee_id, kind, from_date, to_date, note, chk)
  values (me, p_kind, p_from, p_to, nullif(trim(coalesce(p_note, '')), ''), chk);
  return jsonb_build_object('ok', true);
end $$;

create or replace function emp_leave_cancel(p_token text, p_id uuid) returns jsonb
language plpgsql volatile security definer set search_path = public, extensions, pg_temp as $$
declare me uuid := session_employee(p_token);
begin
  update leave_requests set status = 'cancelled', decided_at = now(), decided_by = 'Mitarbeiter'
   where id = p_id and employee_id = me and status = 'pending';
  return jsonb_build_object('ok', found, 'error', case when not found then 'Nur offene Anträge können zurückgezogen werden. Bei genehmigtem Urlaub bitte den Chef fragen.' end);
end $$;

create or replace function chef_leave_decide(p_id uuid, p_approve boolean, p_note text) returns jsonb
language plpgsql volatile security definer set search_path = public, extensions, pg_temp as $$
declare r leave_requests; d date; j jsonb; warn text; act text;
begin
  perform require_chef();
  act := chef_actor();
  select * into r from leave_requests where id = p_id and status = 'pending' for update;
  if r.id is null then return jsonb_build_object('ok', false, 'error', 'Dieser Antrag ist schon erledigt.'); end if;
  if p_approve then
    perform leave_fill(r.employee_id, r.from_date, r.to_date, r.kind, act || ' (Urlaubsantrag)');
    j := leave_json(r.employee_id, r.to_date);
    if (r.kind = 'u' and (j->>'u_left')::numeric < -0.004) or (r.kind = 'za' and (j->>'za_left')::numeric < -0.004) then
      warn := 'Genehmigt. Achtung: ' || case when r.kind = 'u' then 'Urlaub' else 'Guttage' end || ' damit im Minus.';
    end if;
  end if;
  update leave_requests set status = case when p_approve then 'approved' else 'rejected' end, decided_at = now(),
         decided_by = act, decision_note = nullif(trim(coalesce(p_note, '')), '')
   where id = p_id;
  return jsonb_build_object('ok', true, 'warning', warn);
end $$;

create or replace function push_range(a date, b date) returns text language sql immutable as $$
  select push_day(a) || case when b > a then ' – ' || push_day(b) else '' end
$$;
create or replace function push_on_leave() returns trigger
language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare what text := case when new.kind = 'u' then 'Urlaub' else 'Zeitausgleich (Guttage)' end; n int := 0;
begin
  if tg_op = 'INSERT' and new.status = 'pending' then
    n := push_to_chefs('Urlaubsantrag', (select name from employees where id = new.employee_id) || ' | ' || push_range(new.from_date, new.to_date) ||
      ' · ' || what || coalesce(' · „' || new.note || '“', ''), 'urlaub');
  elsif tg_op = 'UPDATE' and old.status = 'pending' and new.status in ('approved', 'rejected') then
    n := push_to_emp(new.employee_id, case when new.status = 'approved' then what || ' genehmigt' else what || ' abgelehnt' end,
      push_range(new.from_date, new.to_date) || coalesce(' · „' || new.decision_note || '“', ''), 'urlaub');
  end if;
  if n > 0 then perform push_kick(); end if;
  return null;
end $$;
drop trigger if exists push_on_leave on leave_requests;
create trigger push_on_leave after insert or update of status on leave_requests for each row execute function push_on_leave();

-- ---------------------------------------------------------------- Dienstplanwünsche
create or replace function wish_json(w plan_wishes) returns jsonb language sql stable as $$
  select jsonb_build_object('id', w.id, 'employee_id', w.employee_id, 'kind', w.kind, 'from', w.from_date, 'to', w.to_date,
    'von', to_char(w.von, 'HH24:MI'), 'bis', to_char(w.bis, 'HH24:MI'), 'weekdays', w.weekdays, 'note', w.note,
    'status', w.status, 'created_at', w.created_at, 'decided_at', w.decided_at, 'decided_by', w.decided_by, 'decision_note', w.decision_note)
$$;
-- Kurztext, z. B. „ab 16:00 · Di, Do“
create or replace function wish_text(w plan_wishes) returns text language sql immutable as $$
  select case w.kind when 'frei' then 'frei' when 'spaeter' then 'erst ab ' || to_char(w.von, 'HH24:MI')
                     when 'frueher' then 'nur bis ' || to_char(w.bis, 'HH24:MI') else coalesce(w.note, 'Wunsch') end ||
    case when coalesce(cardinality(w.weekdays), 0) between 1 and 6 then ' · nur ' ||
      (select string_agg((array['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'])[d], ', ' order by d) from unnest(w.weekdays) d) else '' end
$$;
-- Tage eines Wunsches (Zeitraum, gefiltert nach Wochentagen)
create or replace function wish_days(w plan_wishes) returns setof date language sql immutable as $$
  select g::date from generate_series(w.from_date, w.to_date, interval '1 day') g
   where coalesce(cardinality(w.weekdays), 0) = 0 or extract(isodow from g)::int = any (w.weekdays)
$$;

create or replace function emp_wish_add(p_token text, p_kind text, p_from date, p_to date, p_von time, p_bis time, p_weekdays int[], p_note text) returns jsonb
language plpgsql volatile security definer set search_path = public, extensions, pg_temp as $$
declare me uuid := session_employee(p_token); n text := nullif(btrim(coalesce(p_note, '')), ''); wd int[];
begin
  if p_kind not in ('frei', 'spaeter', 'frueher', 'sonst') then return jsonb_build_object('ok', false, 'error', 'Bitte auswählen, was du dir wünschst.'); end if;
  if p_from is null or p_to is null then return jsonb_build_object('ok', false, 'error', 'Bitte ersten und letzten Tag wählen.'); end if;
  if p_to < p_from then return jsonb_build_object('ok', false, 'error', 'Der letzte Tag liegt vor dem ersten.'); end if;
  if p_from < vienna_today() then return jsonb_build_object('ok', false, 'error', 'Wünsche gehen nur für heute oder später.'); end if;
  if p_to - p_from > 366 then return jsonb_build_object('ok', false, 'error', 'Höchstens ein Jahr auf einmal.'); end if;
  if p_from > vienna_today() + 550 then return jsonb_build_object('ok', false, 'error', 'Das liegt zu weit in der Zukunft.'); end if;
  if p_kind = 'spaeter' and p_von is null then return jsonb_build_object('ok', false, 'error', 'Bitte angeben, ab wann du frühestens anfangen kannst.'); end if;
  if p_kind = 'frueher' and p_bis is null then return jsonb_build_object('ok', false, 'error', 'Bitte angeben, bis wann du höchstens bleiben kannst.'); end if;
  if p_kind = 'sonst' and n is null then return jsonb_build_object('ok', false, 'error', 'Bitte kurz beschreiben, was du dir wünschst.'); end if;
  if length(coalesce(n, '')) > 300 then return jsonb_build_object('ok', false, 'error', 'Die Notiz darf höchstens 300 Zeichen haben.'); end if;
  select array_agg(distinct d order by d) into wd from unnest(coalesce(p_weekdays, '{}')) d where d between 1 and 7;
  if cardinality(wd) = 7 then wd := null; end if;
  if (select count(*) from plan_wishes where employee_id = me and status = 'pending') >= 20 then
    return jsonb_build_object('ok', false, 'error', 'Du hast schon 20 offene Wünsche. Bitte warte, bis der Chef sie bearbeitet hat.'); end if;
  insert into plan_wishes(employee_id, kind, from_date, to_date, von, bis, weekdays, note)
  values (me, p_kind, p_from, p_to, case when p_kind = 'spaeter' then p_von end, case when p_kind = 'frueher' then p_bis end, wd, n);
  return jsonb_build_object('ok', true);
end $$;

create or replace function emp_wish_cancel(p_token text, p_id uuid) returns jsonb
language plpgsql volatile security definer set search_path = public, extensions, pg_temp as $$
declare me uuid := session_employee(p_token);
begin
  update plan_wishes set status = 'cancelled', decided_at = now(), decided_by = 'Mitarbeiter'
   where id = p_id and employee_id = me and status in ('pending', 'accepted');
  return jsonb_build_object('ok', found, 'error', case when not found then 'Dieser Wunsch ist schon erledigt.' end);
end $$;

-- Berücksichtigen (p_apply: bei „frei“ die Tage im Plan auf FREI setzen, bei „später“ den Beginn geplanter Dienste anpassen)
-- Tage mit Urlaub, Guttag, Krankenstand oder echtem Eintrag bleiben unberührt.
create or replace function chef_wish_decide(p_id uuid, p_accept boolean, p_note text, p_apply boolean default false) returns jsonb
language plpgsql volatile security definer set search_path = public, extensions, pg_temp as $$
declare w plan_wishes; d date; p plan; act text; n int := 0;
begin
  perform require_chef();
  act := chef_actor();
  select * into w from plan_wishes where id = p_id and status = 'pending' for update;
  if w.id is null then return jsonb_build_object('ok', false, 'error', 'Dieser Wunsch ist schon erledigt.'); end if;
  if p_accept and p_apply and w.kind in ('frei', 'spaeter') then
    for d in select * from wish_days(w) loop
      if exists (select 1 from entries x where x.employee_id = w.employee_id and x.work_date = d and not x.from_plan) then continue; end if;
      select * into p from plan where employee_id = w.employee_id and day = d;
      if w.kind = 'frei' and (p.code is null or p.code = 'w') then
        perform plan_put(w.employee_id, d, 'f', null, null, act || ' (Dienstplanwunsch)'); n := n + 1;
      elsif w.kind = 'spaeter' and p.code = 'w' and (p.von is null or p.von < w.von) then
        perform plan_put(w.employee_id, d, 'w', w.von, p.note, act || ' (Dienstplanwunsch)'); n := n + 1;
      end if;
    end loop;
  end if;
  update plan_wishes set status = case when p_accept then 'accepted' else 'rejected' end, decided_at = now(),
         decided_by = act, decision_note = nullif(btrim(coalesce(p_note, '')), '')
   where id = p_id;
  return jsonb_build_object('ok', true, 'changed', n);
end $$;

create or replace function push_on_wish() returns trigger
language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare n int := 0;
begin
  if tg_op = 'INSERT' and new.status = 'pending' then
    n := push_to_chefs('Dienstplanwunsch', (select name from employees where id = new.employee_id) || ' | ' || push_range(new.from_date, new.to_date) ||
      ' · ' || wish_text(new) || case when new.kind <> 'sonst' then coalesce(' · „' || new.note || '“', '') else '' end, 'wunsch');
  elsif tg_op = 'UPDATE' and old.status = 'pending' and new.status in ('accepted', 'rejected') then
    n := push_to_emp(new.employee_id, case when new.status = 'accepted' then 'Dienstplanwunsch berücksichtigt' else 'Dienstplanwunsch abgelehnt' end,
      push_range(new.from_date, new.to_date) || ' · ' || wish_text(new) || coalesce(' · „' || new.decision_note || '“', ''), 'wunsch');
  elsif tg_op = 'UPDATE' and old.status = 'accepted' and new.status = 'cancelled' then
    n := push_to_chefs('Dienstplanwunsch zurückgezogen', (select name from employees where id = new.employee_id) || ' | ' ||
      push_range(new.from_date, new.to_date) || ' · ' || wish_text(new) || ' · wird nicht mehr gebraucht', 'wunsch');
  end if;
  if n > 0 then perform push_kick(); end if;
  return null;
end $$;
drop trigger if exists push_on_wish on plan_wishes;
create trigger push_on_wish after insert or update of status on plan_wishes for each row execute function push_on_wish();

-- ---------------------------------------------------------------- Monatsbestätigung
create or replace function confirm_json(p_emp uuid, p_ym date) returns jsonb
language sql stable security definer set search_path = public, extensions, pg_temp as $$
  select jsonb_build_object('at', c.confirmed_at, 'ist_min', c.ist_min,
    'changed', exists (select 1 from audit a where a.employee_id = p_emp and a.at > c.confirmed_at
                        and a.work_date between p_ym and (p_ym + interval '1 month - 1 day')::date))
    from month_confirm c where c.employee_id = p_emp and c.ym = p_ym
$$;

create or replace function emp_confirm_month(p_token text, p_year int, p_month int) returns jsonb
language plpgsql volatile security definer set search_path = public, extensions, pg_temp as $$
declare me uuid := session_employee(p_token); f date := make_date(p_year, p_month, 1); t date;
begin
  t := (f + interval '1 month - 1 day')::date;
  if t >= vienna_today() or is_editable(t) then
    return jsonb_build_object('ok', false, 'error', 'Bestätigen geht erst, wenn der Monat vorbei ist (ab dem 1. um 10 Uhr).'); end if;
  if exists (select 1 from entries where employee_id = me and work_date between f and t and kind = 'w' and bis is null) then
    return jsonb_build_object('ok', false, 'error', 'Bei mindestens einem Dienst fehlt noch das Ende. Bitte zuerst einen Nachtrag stellen.'); end if;
  if exists (select 1 from requests where employee_id = me and work_date between f and t and status = 'pending') then
    return jsonb_build_object('ok', false, 'error', 'Es warten noch Nachträge auf den Chef. Bitte danach bestätigen.'); end if;
  insert into month_confirm(employee_id, ym, confirmed_at, ist_min) values (me, f, now(), ist_minutes(me, f, t))
  on conflict (employee_id, ym) do update set confirmed_at = now(), ist_min = excluded.ist_min;
  return jsonb_build_object('ok', true);
end $$;

-- ---------------------------------------------------------------- Krankmeldungen
-- p_to: letzter Krankenstandstag laut Krankmeldung (voraussichtlich). Die Tage kommen gleich als KR in Dienstplan
-- und Stundenliste, passend zum Arbeitszyklus (wie beim Zeitraum im Dienstplan). Tage mit echtem Dienst bleiben unberührt.
drop function if exists emp_sick_note_add(text, date, text, text);
create or replace function emp_sick_note_add(p_token text, p_day date, p_mime text, p_data text, p_to date default null) returns jsonb
language plpgsql volatile security definer set search_path = public, extensions, pg_temp as $$
declare me uuid := session_employee(p_token); b bytea; nid uuid; n int; t date := coalesce(p_to, p_day); fill jsonb;
begin
  if p_day is null or p_day < vienna_today() - 120 or p_day > vienna_today() + 30 then
    return jsonb_build_object('ok', false, 'error', 'Bitte ein Datum aus den letzten vier Monaten wählen.'); end if;
  if t < p_day then return jsonb_build_object('ok', false, 'error', 'Der letzte Krankenstandstag liegt vor dem ersten.'); end if;
  if t - p_day > 41 then return jsonb_build_object('ok', false, 'error', 'Höchstens sechs Wochen auf einmal. Für länger bitte beim Chef melden.'); end if;
  if p_mime not in ('image/jpeg', 'image/png', 'image/webp', 'application/pdf') then
    return jsonb_build_object('ok', false, 'error', 'Bitte ein Foto oder eine PDF-Datei schicken.'); end if;
  begin b := decode(p_data, 'base64'); exception when others then b := null; end;
  if b is null or octet_length(b) < 100 then return jsonb_build_object('ok', false, 'error', 'Die Datei ist leer oder beschädigt.'); end if;
  if octet_length(b) > 4000000 then return jsonb_build_object('ok', false, 'error', 'Die Datei ist zu groß (höchstens 4 MB).'); end if;
  if (select count(*) from sick_notes where employee_id = me and created_at > now() - interval '1 day') >= 10 then
    return jsonb_build_object('ok', false, 'error', 'Heute wurden schon 10 Dateien geschickt. Bitte beim Chef melden.'); end if;
  insert into sick_notes(employee_id, day, mime, data) values (me, p_day, p_mime, b) returning id into nid;
  fill := leave_fill(me, p_day, t, 'ks', (select name from employees where id = me) || ' (Krankmeldung)');
  n := push_to_chefs('Krankmeldung', (select name from employees where id = me) || ' | ' || push_range(p_day, t) ||
    case when (fill->>'count')::int > 0 then ' · ' || (fill->>'count') || ' × KR eingetragen' else '' end, 'krank-' || nid);
  if n > 0 then perform push_kick(); end if;
  return jsonb_build_object('ok', true, 'id', nid, 'count', (fill->>'count')::int, 'free', (fill->>'free')::int);
end $$;

-- Eigene Krankmeldung ansehen (ändert nichts, „vom Chef angesehen“ bleibt wie es ist)
create or replace function emp_sick_note(p_token text, p_id uuid) returns jsonb
language plpgsql stable security definer set search_path = public, extensions, pg_temp as $$
declare me uuid := session_employee(p_token); s sick_notes;
begin
  select * into s from sick_notes where id = p_id and employee_id = me;
  if s.id is null then return jsonb_build_object('ok', false, 'error', 'Nicht gefunden.'); end if;
  return jsonb_build_object('ok', true, 'mime', s.mime, 'data', encode(s.data, 'base64'), 'day', s.day,
    'employee', (select name from employees where id = me), 'created_at', s.created_at, 'seen', s.seen_at is not null);
end $$;

create or replace function emp_sick_note_delete(p_token text, p_id uuid) returns jsonb
language plpgsql volatile security definer set search_path = public, extensions, pg_temp as $$
declare me uuid := session_employee(p_token);
begin
  delete from sick_notes where id = p_id and employee_id = me and seen_at is null;
  return jsonb_build_object('ok', found, 'error', case when not found then 'Der Chef hat sie schon angesehen. Bitte beim Chef melden.' end);
end $$;

create or replace function chef_sick_note(p_id uuid) returns jsonb
language plpgsql volatile security definer set search_path = public, extensions, pg_temp as $$
declare s sick_notes;
begin
  perform require_chef();
  update sick_notes set seen_at = coalesce(seen_at, now()), seen_by = coalesce(seen_by, chef_actor()) where id = p_id returning * into s;
  if s.id is null then return jsonb_build_object('ok', false, 'error', 'Nicht gefunden.'); end if;
  return jsonb_build_object('ok', true, 'mime', s.mime, 'data', encode(s.data, 'base64'), 'day', s.day,
    'employee', (select name from employees where id = s.employee_id), 'created_at', s.created_at);
end $$;

create or replace function chef_sick_note_delete(p_id uuid) returns jsonb
language plpgsql volatile security definer set search_path = public, extensions, pg_temp as $$
begin
  perform require_chef();
  delete from sick_notes where id = p_id;
  return jsonb_build_object('ok', found);
end $$;

create or replace function sick_list(p_emp uuid, p_from date, p_to date) returns jsonb
language sql stable security definer set search_path = public, extensions, pg_temp as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'employee_id', employee_id, 'day', day, 'mime', mime,
           'created_at', created_at, 'seen', seen_at is not null) order by day, created_at), '[]'::jsonb)
    from sick_notes where (p_emp is null or employee_id = p_emp) and day between p_from and p_to
$$;

-- ---------------------------------------------------------------- Tägliche Erinnerungen (Sicherung, Monatsbestätigung)
create or replace function backup_done_month(td date) returns boolean
language sql stable security definer set search_path = public, extensions, pg_temp as $$
  select exists (select 1 from backup_log where (at at time zone 'Europe/Vienna')::date >= date_trunc('month', td)::date)
      or coalesce(((select (value->>'at')::timestamptz from settings where key = 'last_backup') at time zone 'Europe/Vienna')::date
                  >= date_trunc('month', td)::date, false)
$$;

create or replace function push_daily(td date) returns void
language plpgsql volatile security definer set search_path = public, extensions, pg_temp as $$
declare e record; pm date := (date_trunc('month', td) - interval '1 month')::date;
        mn text[] := array['Jänner','Februar','März','April','Mai','Juni','Juli','August','September','Oktober','November','Dezember'];
begin
  -- Sicherung: im laufenden Monat noch keine -> am 1., 8., 15., 22. und 29. an alle Superadmins
  if extract(day from td)::int in (1, 8, 15, 22, 29) and not backup_done_month(td) then
    perform push_to_chefs('Sicherung fällig', 'Für ' || mn[extract(month from td)::int] || ' gibt es noch keine Sicherung. Bitte in der App unter Einstellungen → „Sicherung herunterladen“.', 'sicherung', true);
  end if;
  -- Monat bestätigen: am 2. und 6. an alle, die im Vormonat Einträge haben und noch nicht bestätigt haben
  if extract(day from td)::int in (2, 6) then
    for e in select emp.id from employees emp where emp.active
               and exists (select 1 from entries x where x.employee_id = emp.id and x.work_date >= pm and x.work_date < pm + interval '1 month')
               and not exists (select 1 from month_confirm c where c.employee_id = emp.id and c.ym = pm) loop
      perform push_to_emp(e.id, 'Stunden bestätigen', 'Bitte deine Stunden für ' || mn[extract(month from pm)::int] || ' kontrollieren und unten in der Monatsliste bestätigen.', 'bestaetigen');
    end loop;
  end if;
end $$;

-- ---------------------------------------------------------------- Rechte

revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function
  device_employees(text), emp_login(text, text, text), emp_logout(text), emp_month(text, int, int),
  emp_save(text, date, text, time, time, int), emp_request(text, date, text, time, time, int, text),
  emp_cancel_request(text, uuid),
  push_public_key(), push_unsubscribe(text), emp_push_subscribe(text, text, text, text), emp_push_test(text),
  emp_leave_preview(text, text, date, date), emp_leave_request(text, text, date, date, text), emp_leave_cancel(text, uuid),
  emp_confirm_month(text, int, int), emp_sick_note_add(text, date, text, text, date), emp_sick_note(text, uuid), emp_sick_note_delete(text, uuid),
  emp_team_plan(text), emp_wish_add(text, text, date, date, time, time, int[], text), emp_wish_cancel(text, uuid)
to anon, authenticated;
grant execute on function
  chef_status(), chef_overview(int, int), chef_save_entry(uuid, date, text, time, time, int),
  chef_decide(uuid, boolean, text), chef_add_employee(text, text, text, int, numeric, date, numeric, numeric, numeric, int, numeric, int[], numeric),
  chef_update_employee(uuid, text, boolean, int, numeric, date, numeric, date, numeric, int, numeric, int[]),
  chef_leave_adjust(uuid, text, numeric, text), chef_leave(uuid),
  chef_set_pin(uuid, text), chef_unlock(uuid), chef_register_device(text), chef_remove_device(text), chef_set_chef(uuid, boolean), chef_set_role(uuid, text),
  chef_history(uuid, date), chef_backup(),
  chef_push_subscribe(text, text, text), chef_push_test(), chef_push_info(), chef_push_hour(int),
  chef_plan_set(uuid, date, text, time, text), chef_plan_set_range(uuid, date, date, text), chef_plan_range(date, date), chef_plan_copy(date, uuid), chef_plan_people(jsonb), chef_plan_depts(jsonb), chef_plan_times(uuid, jsonb), chef_plan_emp_depts(uuid, uuid[]),
  chef_plan_default(time), chef_plan_notify(uuid), chef_leave_decide(uuid, boolean, text),
  chef_sick_note(uuid), chef_sick_note_delete(uuid), chef_wish_decide(uuid, boolean, text, boolean)
to authenticated;
-- nur für die Edge Function „push“
do $$ begin
  grant execute on function push_claim(int), push_set_vapid(text, jsonb), push_result(jsonb) to service_role;
exception when undefined_object then raise notice 'Rolle service_role fehlt (nur lokal)'; end $$;
