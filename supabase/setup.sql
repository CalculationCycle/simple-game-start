-- Molnet för spelet: versionslogg, skärmbilder och foton.
-- Klistra in alltihop i Supabase SQL Editor och kör det en gång.
-- BYT FÖRST 'BYT-MIG' längre ner mot en egen familjekod.
--
-- Alla får läsa. Bara den som kan familjekoden får skriva och ta bort.

create table public.versioner (
  version int primary key,
  titel text not null,
  text text not null default '',
  sha text,                                   -- git-commit, så att gamla versioner går att bygga och spela
  tid timestamptz not null default now()
);

create table public.bilder (
  id bigint generated always as identity primary key,
  version int not null,
  sort text not null check (sort in ('skarmbild', 'foto')),
  av text not null default '',                -- vem som tog fotot
  tagen timestamptz not null default now(),
  bild text not null                          -- bilden som data-URL (JPEG)
);
create index bilder_version on public.bilder (version, tagen);

create table public.hemligt (kod text primary key);
insert into public.hemligt values ('BYT-MIG');

alter table public.versioner enable row level security;
alter table public.bilder enable row level security;
alter table public.hemligt enable row level security;   -- inga regler: går inte att läsa utifrån
create policy "alla far lasa" on public.versioner for select using (true);
create policy "alla far lasa" on public.bilder for select using (true);

create function public.ratt_kod(p_kod text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from hemligt where kod = p_kod) then
    raise exception 'Fel familjekod';
  end if;
end $$;

-- Ny version i loggen (eller ändra en som redan finns).
create function public.spara_version(p_kod text, p_version int, p_titel text, p_text text, p_sha text)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform ratt_kod(p_kod);
  insert into versioner (version, titel, text, sha) values (p_version, p_titel, p_text, p_sha)
  on conflict (version) do update set titel = excluded.titel, text = excluded.text, sha = excluded.sha;
end $$;

-- Skärmbild (från utvecklingen) eller foto (taget i spelet).
create function public.spara_bild(p_kod text, p_version int, p_sort text, p_av text, p_bild text)
returns bigint language plpgsql security definer set search_path = public as $$
declare nytt bigint;
begin
  perform ratt_kod(p_kod);
  if length(p_bild) > 3000000 then
    raise exception 'Bilden ar for stor';
  end if;
  insert into bilder (version, sort, av, bild) values (p_version, p_sort, p_av, p_bild) returning id into nytt;
  return nytt;
end $$;

create function public.ta_bort_bild(p_kod text, p_id bigint)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform ratt_kod(p_kod);
  delete from bilder where id = p_id;
end $$;

-- Tar bort en versions skärmbilder, så att ett omsläpp inte ger dubbletter.
create function public.rensa_skarmbilder(p_kod text, p_version int)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform ratt_kod(p_kod);
  delete from bilder where version = p_version and sort = 'skarmbild';
end $$;

revoke execute on function public.ratt_kod(text) from public, anon;
grant select on public.versioner, public.bilder to anon;
grant execute on function public.spara_version(text, int, text, text, text) to anon;
grant execute on function public.spara_bild(text, int, text, text, text) to anon;
grant execute on function public.ta_bort_bild(text, bigint) to anon;
grant execute on function public.rensa_skarmbilder(text, int) to anon;
