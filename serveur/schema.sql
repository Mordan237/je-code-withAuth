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

-- Version 2 : réglages par élève (fixés par l'enseignant) et emoji choisi par l'élève.
alter table public.eleves add column if not exists niveau text check (niveau in ('debutant', 'avance'));  -- null = niveau de la classe
alter table public.eleves add column if not exists modes text[];                                         -- null = méthodes de la classe
alter table public.eleves add column if not exists emoji text;
alter table public.eleves add column if not exists avatar_choisi boolean not null default false;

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

-- Méthodes de programmation permises à un élève (calculées côté serveur).
-- Ordre de priorité : choix de l'enseignant pour cet élève > méthodes de la classe
-- (réduites automatiquement pour les 4–7 ans si « niveauAuto » est activé).
create or replace function public.modes_effectifs(e public.eleves) returns text[]
language plpgsql stable security definer set search_path = public as $$
declare
  c public.classes;
  tous text[] := array['blocs', 'fleches', 'trace', 'texte', 'voix', 'telecommande', 'microbit'];
  jeunes text[] := array['blocs', 'fleches', 'trace', 'voix', 'telecommande', 'microbit'];
  base text[];
begin
  select * into c from public.classes where id = e.classe_id;
  if e.modes is not null and cardinality(e.modes) > 0 then
    return array(select m from unnest(tous) m where m = any(e.modes));
  end if;
  base := coalesce((select array_agg(x) from jsonb_array_elements_text(case when jsonb_typeof(c.parametres -> 'onglets') = 'array' then c.parametres -> 'onglets' else '[]'::jsonb end) x), '{}');
  if cardinality(base) = 0 then base := tous; end if;
  if coalesce((c.parametres ->> 'niveauAuto')::boolean, false) and coalesce(e.niveau, c.niveau) = 'debutant' then
    base := array(select m from unnest(base) m where m = any(jeunes));
  end if;
  base := array(select m from unnest(tous) m where m = any(base));
  if cardinality(base) = 0 then base := array['fleches']; end if;
  return base;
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
    'eleves', coalesce((select jsonb_agg(jsonb_build_object('id', e.id, 'prenom', e.prenom, 'avatar', e.avatar, 'emoji', e.emoji) order by e.prenom)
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
  return jsonb_build_object('eleve', jsonb_build_object('id', el.id, 'prenom', el.prenom, 'avatar', el.avatar,
      'emoji', el.emoji, 'avatar_choisi', el.avatar_choisi,
      'niveau', coalesce(el.niveau, c.niveau), 'modes', to_jsonb(public.modes_effectifs(el)), 'microbit', to_jsonb(public.langages_microbit(el))),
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


-- =====================================================================
-- Version 2 : emoji, projets personnels et projets collaboratifs
-- =====================================================================
create table if not exists public.projets (
  id uuid primary key default gen_random_uuid(),
  classe_id uuid not null references public.classes(id) on delete cascade,
  proprietaire uuid not null references public.eleves(id) on delete cascade,
  titre text not null check (length(titre) between 1 and 80),
  statut text not null default 'en_cours' check (statut in ('en_cours', 'termine')),
  contenu jsonb,
  apercu text,                 -- programme en langage texte, pour l'enseignant
  icone text,                  -- méthode principale (blocs, fleches…)
  version int not null default 1,
  modifie_par uuid references public.eleves(id) on delete set null,
  cree timestamptz not null default now(),
  mis_a_jour timestamptz not null default now()
);
create index if not exists projets_classe on public.projets(classe_id);

create table if not exists public.projet_membres (
  projet_id uuid not null references public.projets(id) on delete cascade,
  eleve_id uuid not null references public.eleves(id) on delete cascade,
  ajoute timestamptz not null default now(),
  primary key (projet_id, eleve_id)
);
create index if not exists membres_eleve on public.projet_membres(eleve_id);

alter table public.projets enable row level security;
alter table public.projet_membres enable row level security;
revoke all on public.projets, public.projet_membres from anon;
grant select, update, delete on public.projets to authenticated;
grant select, delete on public.projet_membres to authenticated;
drop policy if exists projets_proprio on public.projets;
create policy projets_proprio on public.projets for all to authenticated
  using (classe_id in (select public.mes_classes())) with check (classe_id in (select public.mes_classes()));
drop policy if exists membres_proprio on public.projet_membres;
create policy membres_proprio on public.projet_membres for all to authenticated
  using (projet_id in (select id from public.projets where classe_id in (select public.mes_classes())));

-- Un élève ne peut toucher qu'aux projets dont il est membre.
create or replace function public.projet_du_membre(p_jeton uuid, p_projet uuid) returns public.projets
language plpgsql stable security definer set search_path = public as $$
declare el public.eleves; pr public.projets;
begin
  el := public.eleve_du_jeton(p_jeton);
  select p.* into pr from public.projets p join public.projet_membres m on m.projet_id = p.id
   where p.id = p_projet and m.eleve_id = el.id;
  if pr.id is null then raise exception 'PROJET_INTROUVABLE'; end if;
  return pr;
end $$;

create or replace function public.choisir_emoji(p_jeton uuid, p_emoji text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare el public.eleves; c public.classes;
begin
  el := public.eleve_du_jeton(p_jeton);
  select * into c from public.classes where id = el.classe_id;
  if el.avatar_choisi and not coalesce((c.parametres ->> 'emojiModifiable')::boolean, true) then
    raise exception 'EMOJI_VERROUILLE';
  end if;
  if p_emoji is null or length(p_emoji) = 0 or length(p_emoji) > 16 then raise exception 'EMOJI_INVALIDE'; end if;
  update public.eleves set emoji = p_emoji, avatar_choisi = true where id = el.id;
  return jsonb_build_object('emoji', p_emoji);
end $$;

-- Camarades de classe (pour inviter) : seulement si la collaboration est permise.
create or replace function public.camarades(p_jeton uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare el public.eleves; c public.classes;
begin
  el := public.eleve_du_jeton(p_jeton);
  select * into c from public.classes where id = el.classe_id;
  if not coalesce((c.parametres ->> 'collaboration')::boolean, false) then return '[]'::jsonb; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', e.id, 'prenom', e.prenom, 'emoji', e.emoji, 'avatar', e.avatar) order by e.prenom)
    from public.eleves e where e.classe_id = el.classe_id and e.actif and e.id <> el.id), '[]'::jsonb);
end $$;

create or replace function public.mes_projets(p_jeton uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare el public.eleves;
begin
  el := public.eleve_du_jeton(p_jeton);
  return coalesce((select jsonb_agg(jsonb_build_object(
      'id', p.id, 'titre', p.titre, 'statut', p.statut, 'icone', p.icone, 'version', p.version,
      'cree', p.cree, 'mis_a_jour', p.mis_a_jour, 'proprietaire', p.proprietaire = el.id,
      'modifie_par', (select prenom from public.eleves where id = p.modifie_par),
      'membres', (select jsonb_agg(jsonb_build_object('id', e.id, 'prenom', e.prenom, 'emoji', e.emoji, 'avatar', e.avatar) order by e.prenom)
                  from public.projet_membres m2 join public.eleves e on e.id = m2.eleve_id where m2.projet_id = p.id))
      order by p.mis_a_jour desc)
    from public.projets p join public.projet_membres m on m.projet_id = p.id where m.eleve_id = el.id), '[]'::jsonb);
end $$;

create or replace function public.projet_ouvrir(p_jeton uuid, p_projet uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare pr public.projets;
begin
  pr := public.projet_du_membre(p_jeton, p_projet);
  return jsonb_build_object('id', pr.id, 'titre', pr.titre, 'statut', pr.statut, 'contenu', pr.contenu, 'version', pr.version,
    'equipe', (select count(*) from public.projet_membres where projet_id = pr.id),
    'modifie_par', (select prenom from public.eleves where id = pr.modifie_par), 'mis_a_jour', pr.mis_a_jour);
end $$;

create or replace function public.projet_version(p_jeton uuid, p_projet uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare pr public.projets;
begin
  pr := public.projet_du_membre(p_jeton, p_projet);
  return jsonb_build_object('version', pr.version, 'modifie_par', (select prenom from public.eleves where id = pr.modifie_par));
end $$;

-- v2.4 — Langages permis dans l'environnement micro:bit (MakeCode) :
-- réglage de classe « microbitLangages » : 'auto' (4–7 ans : blocs ; 8–12 ans : blocs, JavaScript, Python),
-- 'blocs' (blocs seulement) ou 'tous'. Python suit aussi le réglage « python » de la classe.
create or replace function public.langages_microbit(e public.eleves) returns text[]
language plpgsql stable security definer set search_path = public as $$
declare c public.classes; r text; py boolean;
begin
  select * into c from public.classes where id = e.classe_id;
  r := coalesce(c.parametres ->> 'microbitLangages', 'auto');
  py := coalesce((c.parametres ->> 'python')::boolean, true);
  if r = 'blocs' or (r = 'auto' and coalesce(e.niveau, c.niveau) = 'debutant') then return array['blocs']; end if;
  if py then return array['blocs', 'javascript', 'python']; end if;
  return array['blocs', 'javascript'];
end $$;

-- Vérifie que la méthode utilisée est permise à l'élève (les restrictions ne sont pas seulement visuelles).
create or replace function public.verifier_contenu(el public.eleves, p_contenu jsonb) returns void
language plpgsql stable security definer set search_path = public as $$
begin
  if p_contenu is not null and p_contenu ? 'modeActif' and not ((p_contenu ->> 'modeActif') = any(public.modes_effectifs(el))) then
    raise exception 'METHODE_NON_PERMISE';
  end if;
  -- Projet micro:bit enregistré en Python alors que Python n'est pas permis à cet élève.
  if p_contenu is not null and (p_contenu #>> '{modes,microbit,header,editor}') = 'pyprj'
     and not ('python' = any(public.langages_microbit(el))) then
    raise exception 'LANGAGE_NON_PERMIS';
  end if;
  if pg_column_size(p_contenu) > 400000 then raise exception 'PROJET_TROP_GROS'; end if;
end $$;

create or replace function public.projet_creer(p_jeton uuid, p_titre text, p_contenu jsonb, p_apercu text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare el public.eleves; pid uuid;
begin
  el := public.eleve_du_jeton(p_jeton);
  perform public.verifier_contenu(el, p_contenu);
  if (select count(*) from public.projets where proprietaire = el.id) >= 200 then raise exception 'TROP_DE_PROJETS'; end if;
  insert into public.projets (classe_id, proprietaire, titre, contenu, apercu, icone, modifie_par)
    values (el.classe_id, el.id, left(coalesce(nullif(btrim(p_titre), ''), 'Mon projet'), 80), p_contenu, left(p_apercu, 20000), p_contenu ->> 'modeActif', el.id)
    returning id into pid;
  insert into public.projet_membres (projet_id, eleve_id) values (pid, el.id);
  return jsonb_build_object('id', pid, 'version', 1);
end $$;

-- Enregistrement avec contrôle de version : si un camarade a enregistré entre-temps, on le signale.
create or replace function public.projet_enregistrer(p_jeton uuid, p_projet uuid, p_contenu jsonb, p_apercu text, p_version int, p_forcer boolean default false) returns jsonb
language plpgsql security definer set search_path = public as $$
declare el public.eleves; pr public.projets;
begin
  el := public.eleve_du_jeton(p_jeton);
  pr := public.projet_du_membre(p_jeton, p_projet);
  perform public.verifier_contenu(el, p_contenu);
  if pr.version <> p_version and not coalesce(p_forcer, false) then
    return jsonb_build_object('conflit', true, 'version', pr.version, 'modifie_par', (select prenom from public.eleves where id = pr.modifie_par));
  end if;
  update public.projets set contenu = p_contenu, apercu = left(p_apercu, 20000), icone = p_contenu ->> 'modeActif',
    version = pr.version + 1, modifie_par = el.id, mis_a_jour = now() where id = pr.id;
  return jsonb_build_object('version', pr.version + 1);
end $$;

create or replace function public.projet_modifier(p_jeton uuid, p_projet uuid, p_titre text, p_statut text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare pr public.projets;
begin
  pr := public.projet_du_membre(p_jeton, p_projet);
  update public.projets set titre = left(coalesce(nullif(btrim(p_titre), ''), titre), 80),
    statut = case when p_statut in ('en_cours', 'termine') then p_statut else statut end, mis_a_jour = now()
   where id = pr.id;
  return jsonb_build_object('ok', true);
end $$;

-- Inviter des camarades : seulement le créateur, seulement dans sa classe, et si l'enseignant le permet.
create or replace function public.projet_inviter(p_jeton uuid, p_projet uuid, p_eleves uuid[]) returns jsonb
language plpgsql security definer set search_path = public as $$
declare el public.eleves; pr public.projets; c public.classes; n int;
begin
  el := public.eleve_du_jeton(p_jeton);
  pr := public.projet_du_membre(p_jeton, p_projet);
  select * into c from public.classes where id = el.classe_id;
  if not coalesce((c.parametres ->> 'collaboration')::boolean, false) then raise exception 'COLLABORATION_FERMEE'; end if;
  if pr.proprietaire <> el.id then raise exception 'PAS_PROPRIETAIRE'; end if;
  insert into public.projet_membres (projet_id, eleve_id)
    select pr.id, e.id from public.eleves e where e.id = any(p_eleves) and e.classe_id = el.classe_id and e.actif
    on conflict do nothing;
  get diagnostics n = row_count;
  return jsonb_build_object('ajoutes', n);
end $$;

-- Quitter un projet partagé (le créateur, lui, le supprime).
create or replace function public.projet_quitter(p_jeton uuid, p_projet uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare el public.eleves; pr public.projets;
begin
  el := public.eleve_du_jeton(p_jeton);
  pr := public.projet_du_membre(p_jeton, p_projet);
  if pr.proprietaire = el.id then delete from public.projets where id = pr.id;
  else delete from public.projet_membres where projet_id = pr.id and eleve_id = el.id; end if;
  return jsonb_build_object('ok', true);
end $$;

revoke all on function public.modes_effectifs(public.eleves), public.langages_microbit(public.eleves), public.projet_du_membre(uuid, uuid), public.verifier_contenu(public.eleves, jsonb) from public, anon, authenticated;
revoke all on function public.choisir_emoji(uuid, text), public.camarades(uuid), public.mes_projets(uuid), public.projet_ouvrir(uuid, uuid),
  public.projet_version(uuid, uuid), public.projet_creer(uuid, text, jsonb, text), public.projet_enregistrer(uuid, uuid, jsonb, text, int, boolean),
  public.projet_modifier(uuid, uuid, text, text), public.projet_inviter(uuid, uuid, uuid[]), public.projet_quitter(uuid, uuid) from public;
grant execute on function public.choisir_emoji(uuid, text), public.camarades(uuid), public.mes_projets(uuid), public.projet_ouvrir(uuid, uuid),
  public.projet_version(uuid, uuid), public.projet_creer(uuid, text, jsonb, text), public.projet_enregistrer(uuid, uuid, jsonb, text, int, boolean),
  public.projet_modifier(uuid, uuid, text, text), public.projet_inviter(uuid, uuid, uuid[]), public.projet_quitter(uuid, uuid) to anon, authenticated;

-- =====================================================================
-- Version 3 : clavardage d'équipe
-- Les élèves d'un même projet collaboratif se parlent pendant qu'ils
-- travaillent. L'enseignant lit tout, participe, et ferme le clavardage
-- d'une équipe ou de toute la classe.
-- Les règles sont tenues ICI, au serveur : l'interface ne fait que les
-- refléter. Un élève qui contournerait la page se heurte aux mêmes refus.
-- =====================================================================

alter table public.projets add column if not exists chat_ferme boolean not null default false;

create table if not exists public.messages (
  id bigint generated always as identity primary key,
  projet_id uuid not null references public.projets(id) on delete cascade,
  classe_id uuid not null references public.classes(id) on delete cascade,
  eleve_id uuid references public.eleves(id) on delete set null,
  enseignant_id uuid references public.enseignants(id) on delete set null,
  prenom text not null,            -- figé : le message reste lisible même si l'élève quitte la classe
  texte text not null check (length(texte) between 1 and 300),
  signale boolean not null default false,
  signale_par uuid references public.eleves(id) on delete set null,
  traite boolean not null default false,   -- l'enseignant a vu le signalement
  cree timestamptz not null default now(),
  -- un message vient d'un élève OU d'un enseignant, jamais des deux ni d'aucun
  constraint messages_un_auteur check (num_nonnulls(eleve_id, enseignant_id) = 1)
);
create index if not exists messages_projet on public.messages(projet_id, id);
create index if not exists messages_purge on public.messages(cree) where not signale;
create index if not exists messages_signales on public.messages(classe_id) where signale and not traite;

-- Mots refusés. classe_id nul = liste de base, commune à toutes les classes.
create table if not exists public.mots_bloques (
  classe_id uuid references public.classes(id) on delete cascade,
  mot text not null check (length(mot) between 2 and 40)
);
create unique index if not exists mots_bloques_cle on public.mots_bloques(classe_id, mot) nulls not distinct;

alter table public.messages enable row level security;
alter table public.mots_bloques enable row level security;
revoke all on public.messages, public.mots_bloques from anon, authenticated;

-- ---------- Normalisation : minuscules, sans accents, sans ponctuation ----------
-- Sert à comparer « Idiot! », « idïot » et « i d i o t » au même mot.
create or replace function public.normaliser(p text) returns text
language sql immutable set search_path = public as $$
  select regexp_replace(
           regexp_replace(
             translate(lower(coalesce(p, '')),
               'àáâãäåçèéêëìíîïñòóôõöùúûüýÿœæ',
               'aaaaaaceeeeiiiinooooouuuuyyoa'),
             '[^a-z0-9]+', ' ', 'g'),
           '\s+', ' ', 'g')
$$;

-- Le mot est-il refusé dans cette classe ? Comparaison par mot entier.
create or replace function public.texte_refuse(p_classe uuid, p_texte text) returns text
language sql stable security definer set search_path = public as $$
  select m.mot from public.mots_bloques m
   where (m.classe_id is null or m.classe_id = p_classe)
     and (' ' || public.normaliser(p_texte) || ' ') like ('% ' || m.mot || ' %')
   limit 1
$$;

-- Liste de base : insultes courantes d'élèves. L'enseignant complète pour sa classe.
insert into public.mots_bloques(classe_id, mot) values
  (null,'idiot'),(null,'idiote'),(null,'imbecile'),(null,'stupide'),(null,'debile'),
  (null,'nul'),(null,'nulle'),(null,'bete'),(null,'laid'),(null,'laide'),(null,'moche'),
  (null,'gros'),(null,'grosse'),(null,'ferme ta gueule'),(null,'ta gueule'),(null,'merde'),
  (null,'con'),(null,'conne'),(null,'salaud'),(null,'salope'),(null,'crétin'),(null,'cretin'),
  (null,'tais toi'),(null,'je te deteste'),(null,'personne t aime')
on conflict do nothing;

-- ---------- Purge : sept jours, sauf un signalement non traité ----------
create or replace function public.chat_purge() returns void
language sql security definer set search_path = public as $$
  delete from public.messages
   where cree < now() - interval '7 days'
     and not (signale and not traite);
$$;

-- ---------- Le clavardage est-il ouvert pour ce projet ? ----------
create or replace function public.chat_etat(p_projet uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare pr public.projets; c public.classes;
begin
  select * into pr from public.projets where id = p_projet;
  if pr.id is null then raise exception 'PROJET_INTROUVABLE'; end if;
  select * into c from public.classes where id = pr.classe_id;
  return jsonb_build_object(
    'ouvert', coalesce((c.parametres ->> 'collaboration')::boolean, false)
              and coalesce((c.parametres ->> 'chat')::boolean, false)
              and not pr.chat_ferme,
    'classe_ouverte', coalesce((c.parametres ->> 'chat')::boolean, false),
    'equipe_fermee', pr.chat_ferme);
end $$;

-- ---------- Élève : lire ----------
create or replace function public.chat_lire(p_jeton uuid, p_projet uuid, p_depuis bigint default 0)
returns jsonb language plpgsql security definer set search_path = public as $$
declare el public.eleves; etat jsonb;
begin
  el := public.eleve_du_jeton(p_jeton);
  if not exists (select 1 from public.projet_membres where projet_id = p_projet and eleve_id = el.id)
    then raise exception 'NON_MEMBRE'; end if;
  perform public.chat_purge();
  etat := public.chat_etat(p_projet);
  return jsonb_build_object('etat', etat, 'messages', coalesce((
    select jsonb_agg(jsonb_build_object('id', m.id, 'prenom', m.prenom, 'texte', m.texte,
             'moi', m.eleve_id = el.id, 'enseignant', m.enseignant_id is not null,
             'signale', m.signale, 'cree', m.cree) order by m.id)
      from public.messages m where m.projet_id = p_projet and m.id > coalesce(p_depuis, 0)), '[]'::jsonb));
end $$;

-- ---------- Élève : écrire ----------
create or replace function public.chat_envoyer(p_jeton uuid, p_projet uuid, p_texte text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare el public.eleves; pr public.projets; mot text; t text; dernier timestamptz;
begin
  el := public.eleve_du_jeton(p_jeton);
  select * into pr from public.projets where id = p_projet;
  if not exists (select 1 from public.projet_membres where projet_id = p_projet and eleve_id = el.id)
    then raise exception 'NON_MEMBRE'; end if;
  if not (public.chat_etat(p_projet) ->> 'ouvert')::boolean then raise exception 'CHAT_FERME'; end if;

  t := btrim(coalesce(p_texte, ''));
  if length(t) = 0 then raise exception 'MESSAGE_VIDE'; end if;
  if length(t) > 300 then raise exception 'MESSAGE_TROP_LONG'; end if;

  -- Anti-inondation : un message à la fois, pas dix d'affilée.
  select max(cree) into dernier from public.messages where projet_id = p_projet and eleve_id = el.id;
  if dernier is not null and dernier > now() - interval '1.5 seconds' then raise exception 'TROP_VITE'; end if;

  mot := public.texte_refuse(pr.classe_id, t);
  if mot is not null then raise exception 'MOT_BLOQUE'; end if;

  insert into public.messages(projet_id, classe_id, eleve_id, prenom, texte)
    values (p_projet, pr.classe_id, el.id, el.prenom, t);
  return jsonb_build_object('ok', true);
end $$;

-- ---------- Élève : signaler un message ----------
create or replace function public.chat_signaler(p_jeton uuid, p_message bigint) returns jsonb
language plpgsql security definer set search_path = public as $$
declare el public.eleves; n int;
begin
  el := public.eleve_du_jeton(p_jeton);
  update public.messages m set signale = true, signale_par = el.id, traite = false
   where m.id = p_message and m.eleve_id is distinct from el.id
     and exists (select 1 from public.projet_membres pm where pm.projet_id = m.projet_id and pm.eleve_id = el.id);
  get diagnostics n = row_count;
  if n = 0 then raise exception 'SIGNALEMENT_IMPOSSIBLE'; end if;
  return jsonb_build_object('ok', true);
end $$;

-- ---------- Enseignant ----------
create or replace function public.chat_ens_lire(p_projet uuid, p_depuis bigint default 0) returns jsonb
language plpgsql security definer set search_path = public as $$
declare pr public.projets;
begin
  select * into pr from public.projets where id = p_projet;
  if pr.id is null or pr.classe_id not in (select public.mes_classes()) then raise exception 'ACCES_REFUSE'; end if;
  perform public.chat_purge();
  return jsonb_build_object('etat', public.chat_etat(p_projet), 'messages', coalesce((
    select jsonb_agg(jsonb_build_object('id', m.id, 'prenom', m.prenom, 'texte', m.texte,
             'enseignant', m.enseignant_id is not null, 'signale', m.signale, 'traite', m.traite,
             'cree', m.cree) order by m.id)
      from public.messages m where m.projet_id = p_projet and m.id > coalesce(p_depuis, 0)), '[]'::jsonb));
end $$;

create or replace function public.chat_ens_envoyer(p_projet uuid, p_texte text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare pr public.projets; ens public.enseignants; t text;
begin
  select * into pr from public.projets where id = p_projet;
  if pr.id is null or pr.classe_id not in (select public.mes_classes()) then raise exception 'ACCES_REFUSE'; end if;
  select * into ens from public.enseignants where id = auth.uid();
  t := btrim(coalesce(p_texte, ''));
  if length(t) = 0 then raise exception 'MESSAGE_VIDE'; end if;
  if length(t) > 300 then raise exception 'MESSAGE_TROP_LONG'; end if;
  -- L'enseignant écrit même dans un clavardage fermé : c'est ainsi qu'il explique pourquoi.
  insert into public.messages(projet_id, classe_id, enseignant_id, prenom, texte)
    values (p_projet, pr.classe_id, ens.id, coalesce(nullif(btrim(ens.nom), ''), 'Enseignant'), t);
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.chat_fermer(p_projet uuid, p_ferme boolean) returns jsonb
language plpgsql security definer set search_path = public as $$
declare pr public.projets;
begin
  select * into pr from public.projets where id = p_projet;
  if pr.id is null or pr.classe_id not in (select public.mes_classes()) then raise exception 'ACCES_REFUSE'; end if;
  update public.projets set chat_ferme = coalesce(p_ferme, true) where id = p_projet;
  return public.chat_etat(p_projet);
end $$;

-- Les signalements en attente, pour l'espace enseignant.
create or replace function public.chat_signales(p_classe uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if p_classe not in (select public.mes_classes()) then raise exception 'ACCES_REFUSE'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', m.id, 'projet', m.projet_id,
      'titre', (select titre from public.projets where id = m.projet_id),
      'prenom', m.prenom, 'texte', m.texte, 'cree', m.cree,
      'par', (select prenom from public.eleves where id = m.signale_par)) order by m.cree desc)
    from public.messages m where m.classe_id = p_classe and m.signale and not m.traite), '[]'::jsonb);
end $$;

create or replace function public.chat_traiter(p_message bigint, p_effacer boolean default false) returns jsonb
language plpgsql security definer set search_path = public as $$
declare cl uuid;
begin
  select classe_id into cl from public.messages where id = p_message;
  if cl is null or cl not in (select public.mes_classes()) then raise exception 'ACCES_REFUSE'; end if;
  if coalesce(p_effacer, false) then delete from public.messages where id = p_message;
  else update public.messages set traite = true where id = p_message; end if;
  return jsonb_build_object('ok', true);
end $$;

-- Mots refusés propres à la classe.
create or replace function public.mots_classe(p_classe uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if p_classe not in (select public.mes_classes()) then raise exception 'ACCES_REFUSE'; end if;
  return coalesce((select jsonb_agg(mot order by mot) from public.mots_bloques where classe_id = p_classe), '[]'::jsonb);
end $$;

create or replace function public.mots_modifier(p_classe uuid, p_mot text, p_ajouter boolean) returns jsonb
language plpgsql security definer set search_path = public as $$
declare m text;
begin
  if p_classe not in (select public.mes_classes()) then raise exception 'ACCES_REFUSE'; end if;
  m := public.normaliser(p_mot);
  if length(m) < 2 then raise exception 'MOT_TROP_COURT'; end if;
  if coalesce(p_ajouter, true) then
    insert into public.mots_bloques(classe_id, mot) values (p_classe, m) on conflict do nothing;
  else delete from public.mots_bloques where classe_id = p_classe and mot = m; end if;
  return public.mots_classe(p_classe);
end $$;

grant execute on function public.chat_lire(uuid, uuid, bigint), public.chat_envoyer(uuid, uuid, text),
  public.chat_signaler(uuid, bigint) to anon;
grant execute on function public.chat_ens_lire(uuid, bigint), public.chat_ens_envoyer(uuid, text),
  public.chat_fermer(uuid, boolean), public.chat_signales(uuid), public.chat_traiter(bigint, boolean),
  public.mots_classe(uuid), public.mots_modifier(uuid, text, boolean) to authenticated;

-- =====================================================================

-- =====================================================================
-- Version 4 : présence dans un projet d'équipe
-- Savoir qui travaille en ce moment, et qui est en train de modifier.
-- C'est ce qui évite les conflits : les élèves se coordonnent d'eux-mêmes.
-- Un battement toutes les 3 s sert aussi de vérification de version :
-- un seul aller-retour au lieu de deux.
-- =====================================================================

create table if not exists public.presences (
  projet_id uuid not null references public.projets(id) on delete cascade,
  eleve_id uuid not null references public.eleves(id) on delete cascade,
  prenom text not null,
  modifie boolean not null default false,   -- a touché au programme depuis peu
  vu timestamptz not null default now(),
  primary key (projet_id, eleve_id)
);
create index if not exists presences_vu on public.presences(vu);
alter table public.presences enable row level security;
revoke all on public.presences from anon, authenticated;

/* Battement : je dis que je suis là, et j'apprends qui d'autre l'est.
   Rend aussi la version du projet, pour économiser un appel. */

/* En quittant, on se retire tout de suite au lieu d'attendre les 20 s. */
create or replace function public.presence_partir(p_jeton uuid, p_projet uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare el public.eleves;
begin
  el := public.eleve_du_jeton(p_jeton);
  delete from public.presences where projet_id = p_projet and eleve_id = el.id;
  return jsonb_build_object('ok', true);
end $$;

grant execute on function public.presence_partir(uuid, uuid) to anon;

-- Exécution partagée : quand un élève lance le programme, ses coéquipiers
-- le lancent aussi. L'événement voyage dans le battement de présence déjà
-- existant : pas de nouvel aller-retour.
alter table public.presences add column if not exists execution jsonb;

/* Une version antérieure définissait presence() avec trois arguments.
   « create or replace » ne remplace pas une signature différente : les deux
   coexisteraient et PostgreSQL refuserait de choisir
   (« function public.presence(...) is not unique »). On retire l'ancienne. */
drop function if exists public.presence(uuid, uuid, boolean);

create or replace function public.presence(p_jeton uuid, p_projet uuid, p_modifie boolean default false, p_execution jsonb default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare el public.eleves; pr public.projets;
begin
  el := public.eleve_du_jeton(p_jeton);
  select * into pr from public.projets where id = p_projet;
  if pr.id is null then raise exception 'PROJET_INTROUVABLE'; end if;
  if not exists (select 1 from public.projet_membres where projet_id = p_projet and eleve_id = el.id)
    then raise exception 'NON_MEMBRE'; end if;

  insert into public.presences(projet_id, eleve_id, prenom, modifie, execution, vu)
    values (p_projet, el.id, el.prenom, coalesce(p_modifie, false), p_execution, now())
    on conflict (projet_id, eleve_id) do update
      set modifie = excluded.modifie, vu = now(), prenom = excluded.prenom,
          execution = coalesce(excluded.execution, public.presences.execution);

  delete from public.presences where vu < now() - interval '20 seconds';

  return jsonb_build_object(
    'version', pr.version,
    'modifie_par', (select prenom from public.eleves where id = pr.modifie_par),
    'autres', coalesce((select jsonb_agg(jsonb_build_object('prenom', p.prenom, 'modifie', p.modifie) order by p.prenom)
       from public.presences p where p.projet_id = p_projet and p.eleve_id <> el.id), '[]'::jsonb),
    /* La plus récente demande d'exécution d'un camarade, si elle a moins de
       10 s : au-delà, l'animation serait déjà finie et la rejouer n'aurait
       aucun sens. */
    'execution', (select p.execution from public.presences p
       where p.projet_id = p_projet and p.eleve_id <> el.id and p.execution is not null
         and (p.execution ->> 'at')::timestamptz > now() - interval '10 seconds'
       order by (p.execution ->> 'at')::timestamptz desc limit 1));
end $$;

grant execute on function public.presence(uuid, uuid, boolean, jsonb) to anon;
