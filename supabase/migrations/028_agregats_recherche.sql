-- Migration 028 — Agrégats du tableau de bord, recherche plein texte
--
-- Suite de l'audit du 13 novembre 2026 (point 17 du plan d'action).
--
--  1. Tableau de bord. Les répartitions par type et par gravité, la chronologie,
--     les contributeurs et les « SDIS actifs » étaient calculés en JavaScript à
--     partir de lectures sans limite. L'API de la base plafonne une lecture à
--     1 000 lignes : au-delà, ces chiffres devenaient faux, sans erreur.
--     Ils sont calculés ici, en base. Un agrégat tient en une ligne.
--
--  2. Recherche. Elle se faisait en `ilike '%…%'` sur quatre colonnes, forme
--     qu'aucun index ne peut servir, et sensible aux accents. Elle passe par un
--     vecteur plein texte indexé.
--
-- Toutes les fonctions sont SECURITY INVOKER : elles s'exécutent sous
-- l'identité de l'appelant, donc derrière les policies de `rex`. Chacun
-- n'agrège et ne cherche que ce qu'il a le droit de lire.
--
-- Idempotente : ré-exécutable.
-- À APPLIQUER AVANT de déployer le code qui s'en sert : sans elle, le tableau de
-- bord et la recherche répondent par une erreur.

-- ============================================================
-- 1. Tableau de bord
-- ============================================================
-- `p_now` : instant de référence. Il vaut l'heure courante en usage normal ; il
-- n'est paramétré que pour que les tests ne dépendent pas de l'horloge.
--
-- Les mois sont ceux de l'heure de Paris : un REX saisi le 1er à 0 h 30 n'a pas
-- à être compté dans le mois précédent parce que le serveur est en UTC.

CREATE OR REPLACE FUNCTION dashboard_stats(p_now timestamptz DEFAULT now())
RETURNS jsonb
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = pg_catalog, public
AS $$
  WITH bounds AS (
    SELECT
      date_trunc('month', p_now AT TIME ZONE 'Europe/Paris')
        AT TIME ZONE 'Europe/Paris' AS month_start,
      (date_trunc('month', p_now AT TIME ZONE 'Europe/Paris') - interval '1 year')
        AT TIME ZONE 'Europe/Paris' AS year_start,
      p_now - interval '7 days' AS week_start
  ),
  r AS (
    SELECT
      count(*) AS total,
      -- SDIS ayant au moins un REX lisible par l'appelant : son horizon réel.
      count(DISTINCT rex.sdis_id) AS active_sdis,
      count(*) FILTER (WHERE rex.status = 'pending') AS pending,
      count(*) FILTER (
        WHERE rex.status = 'validated' AND rex.validated_at >= b.month_start
      ) AS validated_month,
      -- Douze mois glissants : la période du graphique d'évolution.
      count(*) FILTER (
        WHERE rex.status = 'validated' AND rex.validated_at >= b.year_start
      ) AS validated_year,
      count(DISTINCT rex.author_id) FILTER (WHERE rex.created_at >= b.month_start) AS contributors
    FROM bounds b LEFT JOIN rex ON true
  )
  SELECT jsonb_build_object(
    'totalRex', r.total,
    -- Taille de la table de référence (tous les SDIS de France) : ce n'est pas
    -- un indicateur d'activité, `activeSdis` l'est.
    'sdisCount', (SELECT count(*) FROM sdis),
    'activeSdis', r.active_sdis,
    'pendingValidation', r.pending,
    'validatedThisMonth', r.validated_month,
    'validatedLastYear', r.validated_year,
    'activeContributors', r.contributors,
    'commentsThisWeek',
      (SELECT count(*) FROM comments, bounds b WHERE comments.created_at >= b.week_start),
    'favoritesThisWeek',
      (SELECT count(*) FROM favorites, bounds b WHERE favorites.created_at >= b.week_start)
  )
  FROM r;
$$;

CREATE OR REPLACE FUNCTION dashboard_charts(p_now timestamptz DEFAULT now())
RETURNS jsonb
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = pg_catalog, public
AS $$
  WITH months AS (
    -- Douze mois, du plus ancien au mois courant, en heure de Paris.
    SELECT generate_series(
      date_trunc('month', p_now AT TIME ZONE 'Europe/Paris') - interval '11 months',
      date_trunc('month', p_now AT TIME ZONE 'Europe/Paris'),
      interval '1 month'
    ) AS m
  ),
  period AS (
    SELECT (min(m) AT TIME ZONE 'Europe/Paris') AS starts_at FROM months
  ),
  created AS (
    SELECT date_trunc('month', rex.created_at AT TIME ZONE 'Europe/Paris') AS m, count(*) AS n
      FROM rex, period
     WHERE rex.created_at >= period.starts_at
     GROUP BY 1
  ),
  validated AS (
    SELECT date_trunc('month', rex.validated_at AT TIME ZONE 'Europe/Paris') AS m, count(*) AS n
      FROM rex, period
     WHERE rex.validated_at IS NOT NULL AND rex.validated_at >= period.starts_at
     GROUP BY 1
  )
  SELECT jsonb_build_object(
    'timeline', (
      SELECT jsonb_agg(
               jsonb_build_object(
                 'month', to_char(months.m, 'YYYY-MM'),
                 'rex', COALESCE(created.n, 0),
                 'validated', COALESCE(validated.n, 0)
               )
               ORDER BY months.m
             )
        FROM months
        LEFT JOIN created ON created.m = months.m
        LEFT JOIN validated ON validated.m = months.m
    ),
    -- Toute la période, comme le total affiché sous le graphique. Tri stable :
    -- du plus fréquent au moins fréquent, puis par nom.
    'byType', (
      SELECT COALESCE(
               jsonb_agg(jsonb_build_object('name', t.type, 'value', t.n) ORDER BY t.n DESC, t.type),
               '[]'::jsonb
             )
        FROM (SELECT type, count(*) AS n FROM rex GROUP BY type) t
    ),
    'bySeverity', (
      SELECT COALESCE(
               jsonb_agg(
                 jsonb_build_object('name', s.severity, 'value', s.n) ORDER BY s.n DESC, s.severity
               ),
               '[]'::jsonb
             )
        FROM (SELECT severity, count(*) AS n FROM rex GROUP BY severity) s
    )
  );
$$;

-- Les auteurs qui ont le plus de REX lisibles par l'appelant, avec de quoi les
-- nommer. Le nom vient de `profiles` sous l'identité de l'appelant : il est NULL
-- quand la policy des profils ne le lui montre pas.
CREATE OR REPLACE FUNCTION dashboard_top_contributors(p_limit integer DEFAULT 5)
RETURNS TABLE (
  author_id uuid,
  rex_count bigint,
  full_name text,
  grade text,
  avatar_url text,
  sdis_code text
)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = pg_catalog, public
AS $$
  SELECT top.author_id, top.n, p.full_name::text, p.grade::text, p.avatar_url::text, s.code::text
    FROM (
      SELECT rex.author_id, count(*) AS n
        FROM rex
       GROUP BY rex.author_id
       ORDER BY n DESC, rex.author_id
       -- Borné : la taille demandée vient de l'appelant.
       LIMIT LEAST(GREATEST(COALESCE(p_limit, 5), 1), 20)
    ) top
    LEFT JOIN profiles p ON p.id = top.author_id
    LEFT JOIN sdis s ON s.id = p.sdis_id
   ORDER BY top.n DESC, top.author_id;
$$;

REVOKE ALL ON FUNCTION dashboard_stats(timestamptz) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION dashboard_charts(timestamptz) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION dashboard_top_contributors(integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION dashboard_stats(timestamptz) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION dashboard_charts(timestamptz) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION dashboard_top_contributors(integer) TO authenticated, service_role;

-- ============================================================
-- 2. Recherche plein texte
-- ============================================================
-- `unaccent` : « electrique » doit trouver « électrique ». L'extension est
-- installée dans le schéma `extensions`, comme le fait Supabase ; si elle existe
-- déjà ailleurs, elle y reste, et `rex_fts` la trouve par son `search_path`.
CREATE SCHEMA IF NOT EXISTS extensions;
GRANT USAGE ON SCHEMA extensions TO anon, authenticated, service_role;
CREATE EXTENSION IF NOT EXISTS unaccent WITH SCHEMA extensions;

-- Le texte cherchable d'un REX, sous forme de vecteur : titre, tags, type, lieu
-- et toutes les rubriques de texte. Le français pour la racine des mots
-- (« parkings » trouve « parking »), sans accents.
--
-- Les rubriques sont du HTML : l'analyseur de PostgreSQL écarte les balises, on
-- ne trouve donc pas « strong » dans tous les REX.
--
-- Déclarée IMMUTABLE pour pouvoir porter un index. Elle l'est dans les faits :
-- son résultat ne dépend que de ses arguments et du dictionnaire `unaccent`,
-- qui ne change pas en cours de vie.
--
-- Les colonnes sont passées UNE À UNE, et non la ligne entière. C'est ce qui
-- permet à PostgreSQL de savoir que l'index ne dépend ni du compteur de vues ni
-- de celui des favoris : une consultation ne le fait pas recalculer.
CREATE OR REPLACE FUNCTION rex_fts(
  p_title text,
  p_tags text[],
  p_type text,
  p_commune text,
  p_localisation text,
  p_description text,
  p_context text,
  p_means_deployed text,
  p_difficulties text,
  p_lessons_learned text,
  p_message_ambiance text,
  p_sitac text,
  p_elements_favorables text,
  p_elements_defavorables text,
  p_documentation_operationnelle text,
  p_objectifs text,
  p_donnees_sources text,
  p_methode_argumentation text,
  p_description_site text
)
RETURNS tsvector
LANGUAGE sql IMMUTABLE PARALLEL SAFE
SET search_path = public, extensions, pg_catalog
AS $$
  SELECT to_tsvector(
    'french'::regconfig,
    unaccent(
      concat_ws(
        ' ',
        p_title,
        array_to_string(p_tags, ' '),
        p_type,
        p_commune,
        p_localisation,
        p_description,
        p_context,
        p_means_deployed,
        p_difficulties,
        p_lessons_learned,
        p_message_ambiance,
        p_sitac,
        p_elements_favorables,
        p_elements_defavorables,
        p_documentation_operationnelle,
        p_objectifs,
        p_donnees_sources,
        p_methode_argumentation,
        p_description_site
      )
    )
  );
$$;

CREATE INDEX IF NOT EXISTS idx_rex_search_vector ON rex USING GIN (
  rex_fts(
    title,
    tags,
    type,
    commune,
    localisation,
    description,
    context,
    means_deployed,
    difficulties,
    lessons_learned,
    message_ambiance,
    sitac,
    elements_favorables,
    elements_defavorables,
    documentation_operationnelle,
    objectifs,
    donnees_sources,
    methode_argumentation,
    description_site
  )
);

-- ---- Interrogation -----------------------------------------------------------
--
-- Une condition de recherche posée directement sur `rex` par l'appelant ne peut
-- PAS se servir de l'index. PostgreSQL applique d'abord les policies, puis les
-- conditions de l'appelant, tant qu'il ne peut pas prouver que ces dernières ne
-- laissent rien fuiter d'une ligne interdite — et l'opérateur `@@` n'offre pas
-- cette garantie. Le vecteur serait alors recalculé pour chaque REX lisible, à
-- chaque recherche.
--
-- D'où trois étages :
--
--  1. `private.rex_fts_ids` (SECURITY DEFINER) interroge l'index et rend les
--     identifiants des REX qui contiennent les mots, TOUS SDIS confondus ;
--  2. `search_rex` (SECURITY INVOKER) ne garde, parmi eux, que les lignes que
--     l'appelant peut lire : c'est une lecture ordinaire de `rex`, derrière ses
--     policies, par égalité d'identifiant ;
--  3. l'API filtre, trie et pagine ce résultat comme une table.
--
-- Le schéma `private` (créé par la 027) n'est pas exposé par l'API : l'étage 1
-- n'est appelable que depuis SQL. S'il l'était, il dirait à n'importe quel
-- compte si un mot figure dans un REX qu'il ne peut pas lire.

CREATE SCHEMA IF NOT EXISTS private;
GRANT USAGE ON SCHEMA private TO authenticated, service_role;

-- Renvoi vers `rex_fts`, sans clause SET : PostgreSQL le remplace par son corps
-- à la planification et retrouve ainsi l'expression de l'index, sans que la
-- liste des dix-neuf colonnes soit écrite une troisième fois.
CREATE OR REPLACE FUNCTION private.search_vector(r rex)
RETURNS tsvector
LANGUAGE sql IMMUTABLE PARALLEL SAFE
AS $$
  SELECT public.rex_fts(
    r.title,
    r.tags,
    r.type,
    r.commune,
    r.localisation,
    r.description,
    r.context,
    r.means_deployed,
    r.difficulties,
    r.lessons_learned,
    r.message_ambiance,
    r.sitac,
    r.elements_favorables,
    r.elements_defavorables,
    r.documentation_operationnelle,
    r.objectifs,
    r.donnees_sources,
    r.methode_argumentation,
    r.description_site
  );
$$;

-- La saisie de l'utilisateur, transformée en requête : chaque mot doit être
-- présent, et compte à partir de son début (« désenf » trouve « désenfumage »).
-- Même traitement que le texte indexé : sans accents, racine française.
--
-- Seuls les lettres et les chiffres sont gardés : rien de ce que tape
-- l'utilisateur ne peut être lu comme un opérateur de requête. Douze mots au
-- plus. NULL quand il ne reste aucun mot.
CREATE OR REPLACE FUNCTION private.rex_search_query(q text)
RETURNS tsquery
LANGUAGE sql STABLE PARALLEL SAFE
SET search_path = public, extensions, pg_catalog
AS $$
  SELECT to_tsquery(
           'french'::regconfig,
           string_agg(quote_literal(word) || ':*', ' & ' ORDER BY position)
         )
    FROM (
      SELECT left(word, 60) AS word, position
        FROM regexp_split_to_table(lower(unaccent(COALESCE(q, ''))), '[^[:alnum:]]+')
             WITH ORDINALITY AS t(word, position)
       WHERE word <> ''
       ORDER BY position
       LIMIT 12
    ) words;
$$;

CREATE OR REPLACE FUNCTION private.rex_fts_ids(q text)
RETURNS SETOF uuid
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public, extensions, pg_catalog
AS $$
  SELECT rex.id
    FROM rex
   WHERE private.search_vector(rex) @@ private.rex_search_query(q);
$$;

REVOKE ALL ON FUNCTION private.search_vector(rex) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.rex_search_query(text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.rex_fts_ids(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.search_vector(rex) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.rex_search_query(text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.rex_fts_ids(text) TO authenticated, service_role;

-- Les REX lisibles par l'appelant qui contiennent tous les mots de `q`.
-- Rend des lignes de `rex` : l'API y applique ses filtres, son tri, sa
-- pagination et ses jointures comme sur la table.
--
-- Sans clause SET, et avec des noms qualifiés à la place : c'est ce qui permet
-- à PostgreSQL de fondre la fonction dans la requête de l'API. Les filtres et la
-- limite s'appliquent alors pendant la lecture, et seules les colonnes
-- demandées sont lues. Avec une clause SET, la fonction rendrait d'abord toutes
-- les lignes trouvées, entières — vecteur d'embedding compris.
CREATE OR REPLACE FUNCTION search_rex(q text)
RETURNS SETOF rex
LANGUAGE sql STABLE SECURITY INVOKER
AS $$
  SELECT r.*
    FROM public.rex r
   WHERE r.id IN (SELECT private.rex_fts_ids(q));
$$;

REVOKE ALL ON FUNCTION search_rex(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION search_rex(text) TO authenticated, service_role;

-- L'API garde en mémoire la liste des fonctions : on lui demande de la relire.
NOTIFY pgrst, 'reload schema';
