-- =====================================================================
-- Je Code — schéma du serveur (Supabase / PostgreSQL)
-- À coller une seule fois dans Supabase → SQL Editor → Run.
-- Peut être relancé sans danger (les objets existants sont remplacés).
--
-- Principes :
--  * Enseignants : comptes Supabase (courriel). Chacun ne voit que SES classes.
--  * Élèves : AUCUN courriel. Code de classe + prénom + code en images.
--    Les élèves passent uniquement par des fonctions (RPC) qui vérifient
--    un jeton de session ; ils n'ont aucun accès direct aux tables.
--  * Données minimales : prénom, code en images, résultats des défis.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------- Réglages du serveur (une seule ligne) ----------
create table if not exists public.config_serveur (
  id boolean primary key default true check (id),
  domaines text[] not null default '{}'   -- ex. {'ecolecatholique.ca'} ; vide = tout courriel accepté
);
insert into public.config_serveur (id) values (true) on conflict do nothing;

-- ---------- Tables ----------
create table if not exists public.enseignants (
  id uuid primary key references auth.users(id) on delete cascade,
  nom text not null default '',
  cree timestamptz not null default now()
);

create table if not exists public.classes (
  id uuid primary key default gen_random_uuid(),
  enseignant_id uuid not null references public.enseignants(id) on delete cascade,
  nom text not null check (length(nom) between 1 and 60),
  code text not null unique,
  niveau text not null default 'avance' check (niveau in ('debutant', 'avance')),
  parametres jsonb not null default '{}'::jsonb,   -- onglets permis, voix, etc.
  archivee boolean not null default false,
  cree timestamptz not null default now()
);

create table if not exists public.eleves (
  id uuid primary key default gen_random_uuid(),
  classe_id uuid not null references public.classes(id) on delete cascade,
  prenom text not null check (length(prenom) between 1 and 40),
  avatar int not null default 0,
  code_images text not null,                -- ex. '2-7-4' : code en images (pas un vrai mot de passe)
  actif boolean not null default true,
  echecs int not null default 0,
  bloque_jusqua timestamptz,
  cree timestamptz not null default now()
);
create index if not exists eleves_classe on public.eleves(classe_id);

create table if not exists public.planification (
  id uuid primary key default gen_random_uuid(),
  classe_id uuid not null references public.classes(id) on delete cascade,
  defi_id text not null,
  defi jsonb,                               -- contenu complet pour les défis créés par l'enseignant
  debut date,
  fin date,
  ordre int not null default 0,
  consigne text,
  cree timestamptz not null default now(),
  unique (classe_id, defi_id)
);

create table if not exists public.resultats (
  id uuid primary key default gen_random_uuid(),
  eleve_id uuid not null references public.eleves(id) on delete cascade,
  classe_id uuid not null references public.classes(id) on delete cascade,
  defi_id text not null,
  reussi boolean not null default false,
  etoile boolean not null default false,
  nb_instructions int,
  essais int not null default 0,
  programme jsonb,
  mis_a_jour timestamptz not null default now(),
  unique (eleve_id, defi_id)
);
create index if not exists resultats_classe on public.resultats(classe_id);

create table if not exists public.sessions_eleves (
  jeton uuid primary key default gen_random_uuid(),
  eleve_id uuid not null references public.eleves(id) on delete cascade,
  expire timestamptz not null default now() + interval '60 days'
);

-- ---------- Sécurité : RLS ----------
alter table public.config_serveur enable row level security;
alter table public.enseignants enable row level security;
alter table public.classes enable row level security;
alter table public.eleves enable row level security;
alter table public.planification enable row level security;
alter table public.resultats enable row level security;
alter table public.sessions_eleves enable row level security;

revoke all on public.config_serveur, public.enseignants, public.classes, public.eleves,
  public.planification, public.resultats, public.sessions_eleves from anon;
grant select, insert, update, delete on public.enseignants, public.classes, public.eleves,
  public.planification, public.resultats to authenticated;
revoke all on public.sessions_eleves, public.config_serveur from authenticated;

create or replace function public.mes_classes() returns setof uuid
language sql stable security definer set search_path = public as $$
  select id from public.classes where enseignant_id = auth.uid()
$$;

drop policy if exists ens_soi on public.enseignants;
create policy ens_soi on public.enseignants for all to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

drop policy if exists classes_proprio on public.classes;
create policy classes_proprio on public.classes for all to authenticated
  using (enseignant_id = auth.uid()) with check (enseignant_id = auth.uid());

drop policy if exists eleves_proprio on public.eleves;
create policy eleves_proprio on public.eleves for all to authenticated
  using (classe_id in (select public.mes_classes())) with check (classe_id in (select public.mes_classes()));

drop policy if exists planif_proprio on public.planification;
create policy planif_proprio on public.planification for all to authenticated
  using (classe_id in (select public.mes_classes())) with check (classe_id in (select public.mes_classes()));

drop policy if exists resultats_proprio on public.resultats;
create policy resultats_proprio on public.resultats for all to authenticated
  using (classe_id in (select public.mes_classes())) with check (classe_id in (select public.mes_classes()));

-- ---------- Fonctions de l'enseignant ----------
-- Crée la fiche enseignant à la première connexion (vérifie le domaine du courriel).
create or replace function public.inscrire_enseignant(p_nom text) returns public.enseignants
language plpgsql security definer set search_path = public as $$
declare
  courriel text := lower(coalesce(auth.jwt() ->> 'email', ''));
  doms text[];
  e public.enseignants;
begin
  if auth.uid() is null then raise exception 'Connexion requise.'; end if;
  select domaines into doms from public.config_serveur where id;
  if coalesce(array_length(doms, 1), 0) > 0 and split_part(courriel, '@', 2) <> all (doms) then
    raise exception 'Ce courriel n''est pas autorisé pour les comptes enseignants.';
  end if;
  insert into public.enseignants (id, nom) values (auth.uid(), left(coalesce(p_nom, ''), 80))
    on conflict (id) do update set nom = case when excluded.nom <> '' then excluded.nom else enseignants.nom end
    returning * into e;
  return e;
end $$;

create or replace function public.nouveau_code() returns text
language plpgsql volatile set search_path = public as $$
declare
  alphabet text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';  -- sans I, L, O, 0, 1
  c text;
begin
  loop
    c := '';
    for k in 1..6 loop c := c || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1); end loop;
    exit when not exists (select 1 from public.classes where code = c);
  end loop;
  return c;
end $$;

create or replace function public.creer_classe(p_nom text, p_niveau text default 'avance') returns public.classes
language plpgsql security definer set search_path = public as $$
declare cl public.classes;
begin
  if auth.uid() is null or not exists (select 1 from public.enseignants where id = auth.uid()) then
    raise exception 'Compte enseignant requis.';
  end if;
  insert into public.classes (enseignant_id, nom, code, niveau)
    values (auth.uid(), left(p_nom, 60), public.nouveau_code(), coalesce(p_niveau, 'avance'))
    returning * into cl;
  return cl;
end $$;

-- Ajoute des élèves (prénoms) avec un code en images aléatoire (3 images parmi 9).
create or replace function public.ajouter_eleves(p_classe uuid, p_prenoms text[]) returns setof public.eleves
language plpgsql security definer set search_path = public as $$
declare p text;
begin
  if not exists (select 1 from public.classes where id = p_classe and enseignant_id = auth.uid()) then
    raise exception 'Classe introuvable.';
  end if;
  foreach p in array p_prenoms loop
    p := btrim(p);
    if p <> '' then
      return query insert into public.eleves (classe_id, prenom, avatar, code_images)
        values (p_classe, left(p, 40), floor(random() * 12)::int,
                concat_ws('-', 1 + floor(random() * 9)::int, 1 + floor(random() * 9)::int, 1 + floor(random() * 9)::int))
        returning *;
    end if;
  end loop;
end $$;

create or replace function public.nouveau_code_images(p_eleve uuid) returns public.eleves
language plpgsql security definer set search_path = public as $$
declare el public.eleves;
begin
  update public.eleves set code_images = concat_ws('-', 1 + floor(random() * 9)::int, 1 + floor(random() * 9)::int, 1 + floor(random() * 9)::int),
         echecs = 0, bloque_jusqua = null
   where id = p_eleve and classe_id in (select public.mes_classes()) returning * into el;
  if el.id is null then raise exception 'Élève introuvable.'; end if;
  delete from public.sessions_eleves where eleve_id = p_eleve;
  return el;
end $$;

-- ---------- Fonctions de l'élève (aucun compte : jeton de session) ----------
create or replace function public.eleve_du_jeton(p_jeton uuid) returns public.eleves
language plpgsql stable security definer set search_path = public as $$
declare el public.eleves;
begin
  select e.* into el from public.sessions_eleves s join public.eleves e on e.id = s.eleve_id
   join public.classes c on c.id = e.classe_id
   where s.jeton = p_jeton and s.expire > now() and e.actif and not c.archivee;
  if el.id is null then raise exception 'SESSION_EXPIREE'; end if;
  return el;
end $$;

-- Étape 1 : le code de classe donne la liste des prénoms (pour choisir le sien).
create or replace function public.classe_par_code(p_code text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('nom', c.nom, 'niveau', c.niveau,
    'eleves', coalesce((select jsonb_agg(jsonb_build_object('id', e.id, 'prenom', e.prenom, 'avatar', e.avatar) order by e.prenom)
                        from public.eleves e where e.classe_id = c.id and e.actif), '[]'::jsonb))
  from public.classes c where c.code = upper(btrim(p_code)) and not c.archivee
$$;

-- Étape 2 : prénom + code en images → jeton de session.
create or replace function public.connexion_eleve(p_code text, p_eleve uuid, p_images text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare el public.eleves; j uuid;
begin
  select e.* into el from public.eleves e join public.classes c on c.id = e.classe_id
   where e.id = p_eleve and c.code = upper(btrim(p_code)) and e.actif and not c.archivee;
  -- Les erreurs sont renvoyées (pas levées) pour que le compteur d'échecs soit bien enregistré.
  if el.id is null then return jsonb_build_object('erreur', 'INTROUVABLE'); end if;
  if el.bloque_jusqua is not null and el.bloque_jusqua > now() then return jsonb_build_object('erreur', 'BLOQUE'); end if;
  if el.code_images <> p_images then
    update public.eleves set echecs = echecs + 1,
      bloque_jusqua = case when echecs + 1 >= 5 then now() + interval '5 minutes' else null end
      where id = el.id;
    return jsonb_build_object('erreur', 'MAUVAIS_CODE');
  end if;
  update public.eleves set echecs = 0, bloque_jusqua = null where id = el.id;
  delete from public.sessions_eleves where expire < now();
  insert into public.sessions_eleves (eleve_id) values (el.id) returning jeton into j;
  return jsonb_build_object('jeton', j);
end $$;

create or replace function public.session_eleve(p_jeton uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare el public.eleves; c public.classes;
begin
  el := public.eleve_du_jeton(p_jeton);
  select * into c from public.classes where id = el.classe_id;
  return jsonb_build_object('eleve', jsonb_build_object('id', el.id, 'prenom', el.prenom, 'avatar', el.avatar),
    'classe', jsonb_build_object('nom', c.nom, 'niveau', c.niveau, 'parametres', c.parametres));
end $$;

-- Défis planifiés déjà commencés (debut <= aujourd'hui), avec les résultats de l'élève.
create or replace function public.defis_eleve(p_jeton uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare el public.eleves;
begin
  el := public.eleve_du_jeton(p_jeton);
  return coalesce((select jsonb_agg(jsonb_build_object(
      'defi_id', p.defi_id, 'defi', p.defi, 'debut', p.debut, 'fin', p.fin, 'consigne', p.consigne,
      'reussi', coalesce(r.reussi, false), 'etoile', coalesce(r.etoile, false), 'essais', coalesce(r.essais, 0))
      order by p.ordre, p.debut nulls first, p.cree)
    from public.planification p
    left join public.resultats r on r.eleve_id = el.id and r.defi_id = p.defi_id
    where p.classe_id = el.classe_id and (p.debut is null or p.debut <= current_date)), '[]'::jsonb);
end $$;

-- Enregistre un essai. Une réussite ou une étoile ne se perd jamais.
create or replace function public.envoyer_resultat(p_jeton uuid, p_defi text, p_reussi boolean, p_etoile boolean,
  p_nb int, p_programme jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare el public.eleves; r public.resultats;
begin
  el := public.eleve_du_jeton(p_jeton);
  if not exists (select 1 from public.planification where classe_id = el.classe_id and defi_id = p_defi) then
    raise exception 'DEFI_NON_PLANIFIE';
  end if;
  if pg_column_size(p_programme) > 100000 then p_programme := null; end if;
  insert into public.resultats as x (eleve_id, classe_id, defi_id, reussi, etoile, nb_instructions, essais, programme)
    values (el.id, el.classe_id, p_defi, coalesce(p_reussi, false), coalesce(p_etoile, false), p_nb, 1, p_programme)
  on conflict (eleve_id, defi_id) do update set
    essais = x.essais + 1,
    reussi = x.reussi or excluded.reussi,
    etoile = x.etoile or excluded.etoile,
    nb_instructions = case when excluded.reussi then excluded.nb_instructions else x.nb_instructions end,
    programme = case when excluded.reussi or not x.reussi then excluded.programme else x.programme end,
    mis_a_jour = now()
  returning * into r;
  return jsonb_build_object('reussi', r.reussi, 'etoile', r.etoile, 'essais', r.essais);
end $$;

create or replace function public.deconnexion_eleve(p_jeton uuid) returns void
language sql security definer set search_path = public as $$
  delete from public.sessions_eleves where jeton = p_jeton
$$;

-- Appelée par la tâche GitHub qui garde le projet actif.
create or replace function public.ping() returns text language sql stable as $$ select 'ok'::text $$;

-- ---------- Droits d'exécution ----------
revoke all on function public.mes_classes(), public.nouveau_code(), public.eleve_du_jeton(uuid) from public, anon, authenticated;
grant execute on function public.mes_classes() to authenticated;
revoke all on function public.inscrire_enseignant(text), public.creer_classe(text, text), public.ajouter_eleves(uuid, text[]),
  public.nouveau_code_images(uuid) from public, anon;
grant execute on function public.inscrire_enseignant(text), public.creer_classe(text, text), public.ajouter_eleves(uuid, text[]),
  public.nouveau_code_images(uuid) to authenticated;
revoke all on function public.classe_par_code(text), public.connexion_eleve(text, uuid, text), public.session_eleve(uuid),
  public.defis_eleve(uuid), public.envoyer_resultat(uuid, text, boolean, boolean, int, jsonb), public.deconnexion_eleve(uuid) from public;
grant execute on function public.classe_par_code(text), public.connexion_eleve(text, uuid, text), public.session_eleve(uuid),
  public.defis_eleve(uuid), public.envoyer_resultat(uuid, text, boolean, boolean, int, jsonb), public.deconnexion_eleve(uuid),
  public.ping() to anon, authenticated;
