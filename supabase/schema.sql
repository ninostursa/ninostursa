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
  kind        text not null check (kind in ('w', 'f', 'ks', 'u')),  -- Arbeit, Frei, Krankenstand, Urlaub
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
  kind          text not null check (kind in ('w', 'f', 'ks', 'u', 'del')),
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
-- Keine Policies: niemand liest Tabellen direkt. Alles läuft über die Funktionen unten.
revoke all on employees, sessions, devices, entries, requests, audit, chefs, settings from anon, authenticated;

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
create or replace function entry_problem(p_kind text, p_von time, p_bis time, p_pause int) returns text
language plpgsql immutable as $$
begin
  if p_kind not in ('w', 'f', 'ks', 'u') then return 'Unbekannte Art.'; end if;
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
  prob := entry_problem(p_kind, p_von, p_bis, p_pause);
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
    prob := entry_problem(p_kind, p_von, p_bis, p_pause);
    if prob is not null then return jsonb_build_object('ok', false, 'error', prob); end if;
    if p_kind = 'w' and p_bis is null then
      return jsonb_build_object('ok', false, 'error', 'Bitte auch das Ende („bis“) eintragen.');
    end if;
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
  perform write_entry(p_emp, p_date, p_kind, p_von, p_bis, p_pause, chef_actor());
  -- Ein offener Antrag für diesen Tag ist damit erledigt.
  update requests set status = 'cancelled', decided_at = now(), decided_by = chef_actor(),
         decision_note = 'Vom Chef direkt eingetragen'
   where employee_id = p_emp and work_date = p_date and status = 'pending';
  return jsonb_build_object('ok', true);
end $$;

create or replace function chef_decide(p_id uuid, p_approve boolean, p_note text) returns jsonb
language plpgsql volatile security definer set search_path = public, extensions, pg_temp as $$
declare r requests;
begin
  perform require_chef();
  select * into r from requests where id = p_id and status = 'pending' for update;
  if r.id is null then return jsonb_build_object('ok', false, 'error', 'Dieser Antrag ist schon erledigt.'); end if;
  if p_approve then
    perform write_entry(r.employee_id, r.work_date, r.kind, r.von, r.bis, r.pause_min, chef_actor() || ' (Freigabe)');
  end if;
  update requests set status = case when p_approve then 'approved' else 'rejected' end,
         decided_at = now(), decided_by = chef_actor(), decision_note = nullif(trim(coalesce(p_note, '')), '')
   where id = p_id;
  return jsonb_build_object('ok', true);
end $$;

-- Neuer Mitarbeiter. p_pin ist die Sozialversicherungsnummer (Leerzeichen sind erlaubt).
-- Gespeichert wird nur ein bcrypt-Hash, nie die Nummer selbst.
drop function if exists chef_add_employee(text, text, text);
create or replace function chef_add_employee(p_name text, p_username text, p_pin text, p_days int, p_hours numeric) returns jsonb
language plpgsql volatile security definer set search_path = public, extensions, pg_temp as $$
declare u text := lower(trim(coalesce(p_username, ''))); pin text := digits_only(p_pin);
begin
  perform require_chef();
  if p_days is null or p_days not between 1 and 7 then return jsonb_build_object('ok', false, 'error', 'Bitte die Arbeitstage pro Woche angeben (1 bis 7).'); end if;
  if p_hours is null or p_hours not between 1 and 80 then return jsonb_build_object('ok', false, 'error', 'Bitte die Stunden pro Woche angeben (1 bis 80).'); end if;
  if length(trim(coalesce(p_name, ''))) = 0 then return jsonb_build_object('ok', false, 'error', 'Bitte einen Namen eingeben.'); end if;
  if u !~ '^[a-z0-9._-]{2,40}$' then
    return jsonb_build_object('ok', false, 'error', 'Der Benutzername darf nur Kleinbuchstaben, Ziffern, Punkt, Minus und _ enthalten.'); end if;
  if not svnr_ok(pin) then
    return jsonb_build_object('ok', false, 'error', 'Die Sozialversicherungsnummer ist ungültig. Sie hat 10 Ziffern, bitte nochmal kontrollieren.'); end if;
  if exists (select 1 from employees where username = u) then
    return jsonb_build_object('ok', false, 'error', 'Diesen Benutzernamen gibt es schon.'); end if;
  insert into employees(name, username, pin_hash, days_per_week, hours_per_week)
  values (trim(p_name), u, crypt(pin, gen_salt('bf', 10)), p_days, p_hours);
  return jsonb_build_object('ok', true);
end $$;

-- Name, Aktiv-Status und Arbeitszyklus ändern. null lässt den jeweiligen Wert, wie er ist.
drop function if exists chef_update_employee(uuid, text, boolean);
create or replace function chef_update_employee(p_id uuid, p_name text, p_active boolean, p_days int default null, p_hours numeric default null) returns jsonb
language plpgsql volatile security definer set search_path = public, extensions, pg_temp as $$
begin
  perform require_chef();
  if p_days is not null and p_days not between 1 and 7 then return jsonb_build_object('ok', false, 'error', 'Die Arbeitstage pro Woche müssen zwischen 1 und 7 liegen.'); end if;
  if p_hours is not null and p_hours not between 1 and 80 then return jsonb_build_object('ok', false, 'error', 'Die Stunden pro Woche müssen zwischen 1 und 80 liegen.'); end if;
  update employees set name = coalesce(nullif(trim(p_name), ''), name), active = coalesce(p_active, active),
         days_per_week = coalesce(p_days, days_per_week), hours_per_week = coalesce(p_hours, hours_per_week) where id = p_id;
  if p_active = false then delete from sessions where employee_id = p_id; end if;
  return jsonb_build_object('ok', found);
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
                   'days_per_week', days_per_week, 'hours_per_week', hours_per_week, 'created_at', created_at)), '[]'::jsonb) from employees),
    'entries', (select coalesce(jsonb_agg(to_jsonb(x)), '[]'::jsonb) from entries x),
    'requests', (select coalesce(jsonb_agg(to_jsonb(r)), '[]'::jsonb) from requests r),
    'audit', (select coalesce(jsonb_agg(to_jsonb(a)), '[]'::jsonb) from audit a));
  insert into settings(key, value) values ('last_backup', jsonb_build_object('at', now(), 'by', chef_actor()))
  on conflict (key) do update set value = excluded.value;
  return res;
end $$;

-- ---------------------------------------------------------------- Rechte

revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function
  device_employees(text), emp_login(text, text, text), emp_logout(text), emp_month(text, int, int),
  emp_save(text, date, text, time, time, int), emp_request(text, date, text, time, time, int, text),
  emp_cancel_request(text, uuid)
to anon, authenticated;
grant execute on function
  chef_status(), chef_overview(int, int), chef_save_entry(uuid, date, text, time, time, int),
  chef_decide(uuid, boolean, text), chef_add_employee(text, text, text, int, numeric), chef_update_employee(uuid, text, boolean, int, numeric),
  chef_set_pin(uuid, text), chef_unlock(uuid), chef_register_device(text), chef_remove_device(text), chef_set_chef(uuid, boolean), chef_set_role(uuid, text),
  chef_history(uuid, date), chef_backup()
to authenticated;
