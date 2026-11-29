-- Molnet för spelen: versionslogg, skärmbilder och foton.
-- Klistra in alltihop i Supabase SQL Editor och kör det.
--
-- Ett och samma projekt räcker för alla dina spel. Varje rad märks med vilket spel den hör till
-- (kolumnen "spel", till exempel 'jans-spel') och vilken version (till exempel 18).
--
-- Bilderna själva ligger i Supabase Storage, i en hink per spel. Hinken heter som spelet
-- ('jans-spel'), och filerna heter till exempel jans-spel_version_0018_skarmbild-1.jpg. Hinken skapas av sig själv
-- första gången spelet skriver något. Databasen håller bara reda på vilka bilder som finns.
--
-- Första gången: BYT 'BYT-MIG' längre ner mot en egen familjekod innan du kör.
-- Skriptet går att köra flera gånger. Finns det redan en familjekod behålls den.
--
-- Alla får läsa. Bara den som kan familjekoden får skriva och ta bort.

-- Vilka spel som finns. Varje spel har en hink i Storage med samma namn.
create table if not exists public.spel (
  spel text primary key,
  skapad timestamptz not null default now()
);

create table if not exists public.versioner (
  spel text not null,                         -- spelets nyckel, t.ex. 'jans-spel-2-orcher'
  version int not null,
  titel text not null,
  text text not null default '',
  sha text,                                   -- git-commit, så att gamla versioner går att bygga och spela
  tid timestamptz not null default now(),
  primary key (spel, version)
);

create table if not exists public.bilder (
  id bigint generated always as identity primary key,
  spel text not null,
  version int not null,
  sort text not null check (sort in ('skarmbild', 'foto')),
  av text not null default '',                -- vem som tog fotot
  tagen timestamptz not null default now(),
  fil text not null,                          -- filnamnet i spelets hink, t.ex. 'jans-spel_version_0018_skarmbild-1.jpg'
  unique (spel, fil)
);
create index if not exists bilder_spel_version on public.bilder (spel, version, tagen);

create table if not exists public.hemligt (kod text primary key);
insert into public.hemligt select 'BYT-MIG' where not exists (select 1 from public.hemligt);

alter table public.spel enable row level security;
alter table public.versioner enable row level security;
alter table public.bilder enable row level security;
alter table public.hemligt enable row level security;   -- inga regler: går inte att läsa utifrån
drop policy if exists "alla far lasa" on public.spel;
drop policy if exists "alla far lasa" on public.versioner;
drop policy if exists "alla far lasa" on public.bilder;
create policy "alla far lasa" on public.spel for select using (true);
create policy "alla far lasa" on public.versioner for select using (true);
create policy "alla far lasa" on public.bilder for select using (true);

create or replace function public.ratt_kod(p_kod text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from hemligt where kod = p_kod) then
    raise exception 'Fel familjekod';
  end if;
end $$;

-- Ser till att spelet är registrerat och har sin hink i Storage.
-- Hinken är publik att läsa, tar högst 3 MB per fil och bara JPEG och PNG.
create or replace function public.se_till_spel(p_spel text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_spel !~ '^[a-z0-9][a-z0-9-]{1,60}$' then raise exception 'Ogiltigt spelnamn'; end if;
  insert into spel (spel) values (p_spel) on conflict do nothing;
  insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values (p_spel, p_spel, true, 3145728, array['image/jpeg', 'image/png'])
  on conflict (id) do nothing;
end $$;

-- Ny version i loggen (eller ändra en som redan finns).
create or replace function public.spara_version(p_kod text, p_spel text, p_version int, p_titel text, p_text text, p_sha text)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform ratt_kod(p_kod);
  perform se_till_spel(p_spel);
  insert into versioner (spel, version, titel, text, sha) values (p_spel, p_version, p_titel, p_text, p_sha)
  on conflict (spel, version) do update set titel = excluded.titel, text = excluded.text, sha = excluded.sha;
end $$;

-- Anmäl en ny bild (skärmbild från utvecklingen, eller foto taget i spelet).
-- Svaret är filnamnet som bilden ska laddas upp under i spelets hink, inom fem minuter.
-- Filnamnet byggs så här:  <spel>_version_<version med fyra siffror>_<bildnamn>.<typ>
-- till exempel             jans-spel_version_0018_skarmbild-1.jpg
drop function if exists public.ny_bild(text, text, int, text, text, text);
create or replace function public.ny_bild(p_kod text, p_spel text, p_version int, p_sort text, p_av text, p_namn text, p_typ text default 'jpg')
returns text language plpgsql security definer set search_path = public as $$
declare filnamn text;
begin
  perform ratt_kod(p_kod);
  perform se_till_spel(p_spel);
  if p_namn !~ '^[a-z0-9][a-z0-9-]{0,60}$' then raise exception 'Ogiltigt bildnamn'; end if;
  if p_typ not in ('jpg', 'png') then raise exception 'Bara jpg och png'; end if;
  filnamn := p_spel || '_version_' || lpad(p_version::text, 4, '0') || '_' || p_namn || '.' || p_typ;
  if exists (select 1 from bilder where spel = p_spel and fil = filnamn) then
    raise exception 'Det finns redan en bild som heter %', filnamn;
  end if;
  insert into bilder (spel, version, sort, av, fil) values (p_spel, p_version, p_sort, p_av, filnamn);
  return filnamn;
end $$;

-- Ta bort en bild ur loggen. Svaret är filnamnet, så att filen kan tas bort ur Storage efteråt.
create or replace function public.ta_bort_bild(p_kod text, p_id bigint)
returns text language plpgsql security definer set search_path = public as $$
declare sokvag text;
begin
  perform ratt_kod(p_kod);
  delete from bilder where id = p_id returning fil into sokvag;
  return sokvag;
end $$;

-- Ta bort en versions skärmbilder, så att ett omsläpp inte ger dubbletter. Svaret är deras filnamn.
create or replace function public.rensa_skarmbilder(p_kod text, p_spel text, p_version int)
returns setof text language plpgsql security definer set search_path = public as $$
begin
  perform ratt_kod(p_kod);
  return query delete from bilder where spel = p_spel and version = p_version and sort = 'skarmbild' returning fil;
end $$;

-- Finns spelets hink i Storage? Går att fråga utan familjekod (svaret är bara ja eller nej).
create or replace function public.finns_hink(p_spel text) returns boolean
language sql security definer set search_path = public as $$
  select exists (select 1 from storage.buckets where id = p_spel);
$$;
grant execute on function public.finns_hink(text) to anon;

revoke execute on function public.ratt_kod(text) from public, anon;
revoke execute on function public.se_till_spel(text) from public, anon;
grant select on public.spel, public.versioner, public.bilder to anon;
grant execute on function public.spara_version(text, text, int, text, text, text) to anon;
grant execute on function public.ny_bild(text, text, int, text, text, text, text) to anon;
grant execute on function public.ta_bort_bild(text, bigint) to anon;
grant execute on function public.rensa_skarmbilder(text, text, int) to anon;

-- --- Storage: reglerna för spelens hinkar ----------------------------------------
-- Reglerna gäller bara hinkar som hör till ett registrerat spel.

-- Ladda upp går bara under ett filnamn som nyss anmälts med ny_bild (alltså med rätt familjekod).
drop policy if exists "spelbilder ladda upp" on storage.objects;
create policy "spelbilder ladda upp" on storage.objects for insert to anon, authenticated
with check (
  exists (select 1 from public.bilder b
          where b.spel = objects.bucket_id and b.fil = objects.name and b.tagen > now() - interval '5 minutes')
);

drop policy if exists "spelbilder lasa" on storage.objects;
create policy "spelbilder lasa" on storage.objects for select to anon, authenticated
using (exists (select 1 from public.spel s where s.spel = objects.bucket_id));

-- Ta bort går bara för filer som inte längre finns i loggen (ta_bort_bild körs först).
drop policy if exists "spelbilder ta bort" on storage.objects;
create policy "spelbilder ta bort" on storage.objects for delete to anon, authenticated
using (
  exists (select 1 from public.spel s where s.spel = objects.bucket_id)
  and not exists (select 1 from public.bilder b where b.spel = objects.bucket_id and b.fil = objects.name)
);
