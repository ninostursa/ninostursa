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
  select case when extract(month from d)::int = any(coalesce(alt_months, '{}')) then alt_days else days_per_week end from employees where id = p_emp
$$;
create or replace function cycle_hours(p_emp uuid, d date) returns numeric language sql stable set search_path = public, pg_temp as $$
  select case when extract(month from d)::int = any(coalesce(alt_months, '{}')) then alt_hours else hours_per_week end from employees where id = p_emp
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

-- Soll-Minuten: Wochenstunden / 7 für jeden Kalendertag ab Eintritt (Gastronomie: auch Wochenende, Feiertage senken das Soll nicht)
create or replace function soll_minutes(p_emp uuid, p_from date, p_to date) returns int
language sql stable set search_path = public, pg_temp as $$
  select coalesce(round(sum(cycle_hours(p_emp, g.d::date) * 60 / 7)), 0)::int
    from employees e, generate_series(greatest(p_from, coalesce(e.entry_date, p_from)), p_to, interval '1 day') g(d)
   where e.id = p_emp and e.hours_per_week is not null
$$;

-- Ist-Minuten: gearbeitete Zeit plus gutgeschriebene Krankenstands-, Urlaubs- und Zeitausgleichstage
create or replace function ist_minutes(p_emp uuid, p_from date, p_to date) returns int
language sql stable set search_path = public, pg_temp as $$
  select (select coalesce(sum(work_minutes(x.von, x.bis, x.pause_min)), 0) from entries x
           where x.employee_id = p_emp and x.kind = 'w' and x.bis is not null and x.work_date between p_from and p_to)
       + (select coalesce(sum(round(cycle_hours(p_emp, week_start(c.work_date)) * 60 / cycle_days(p_emp, week_start(c.work_date)))), 0)
            from counted_leave(p_emp, p_from) c where c.work_date <= p_to)::int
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
  insert into entries(employee_id, work_date, kind, von, bis, pause_min, updated_at)
  values (p_emp, p_date, p_kind,
          case when p_kind = 'w' then p_von end, case when p_kind = 'w' then p_bis end,
          case when p_kind = 'w' then coalesce(p_pause, 0) else 0 end, now())
  on conflict (employee_id, work_date) do update
    set kind = excluded.kind, von = excluded.von, bis = excluded.bis, pause_min = excluded.pause_min, updated_at = now()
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
                    and (r.work_date between f and t or r.status = 'pending' or r.work_date >= vienna_today() - 1)));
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
  select 'Chef ' || coalesce((select email from chefs where user_id = auth.uid()), '?')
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
    'last_backup', (select value from settings where key = 'last_backup'));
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
  insert into settings(key, value) values ('last_backup', jsonb_build_object('at', now(), 'by', chef_actor()))
  on conflict (key) do update set value = excluded.value;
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
    elsif not e.has_entry and e.cyc is not null and e.week_n < e.cyc then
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

-- ---------------------------------------------------------------- Rechte

revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function
  device_employees(text), emp_login(text, text, text), emp_logout(text), emp_month(text, int, int),
  emp_save(text, date, text, time, time, int), emp_request(text, date, text, time, time, int, text),
  emp_cancel_request(text, uuid),
  push_public_key(), push_unsubscribe(text), emp_push_subscribe(text, text, text, text), emp_push_test(text)
to anon, authenticated;
grant execute on function
  chef_status(), chef_overview(int, int), chef_save_entry(uuid, date, text, time, time, int),
  chef_decide(uuid, boolean, text), chef_add_employee(text, text, text, int, numeric, date, numeric, numeric, numeric, int, numeric, int[], numeric),
  chef_update_employee(uuid, text, boolean, int, numeric, date, numeric, date, numeric, int, numeric, int[]),
  chef_leave_adjust(uuid, text, numeric, text), chef_leave(uuid),
  chef_set_pin(uuid, text), chef_unlock(uuid), chef_register_device(text), chef_remove_device(text), chef_set_chef(uuid, boolean), chef_set_role(uuid, text),
  chef_history(uuid, date), chef_backup(),
  chef_push_subscribe(text, text, text), chef_push_test(), chef_push_info(), chef_push_hour(int)
to authenticated;
-- nur für die Edge Function „push“
do $$ begin
  grant execute on function push_claim(int), push_set_vapid(text, jsonb), push_result(jsonb) to service_role;
exception when undefined_object then raise notice 'Rolle service_role fehlt (nur lokal)'; end $$;
