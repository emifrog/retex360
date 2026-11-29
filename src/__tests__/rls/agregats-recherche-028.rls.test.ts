import type { PGlite } from '@electric-sql/pglite';
import { createTestDb, asUser, sqlThrows } from './harness';
import {
  SDIS_A,
  USER_A,
  USER_B,
  VALIDATOR_A,
  REX_A_VALIDATED_SDIS,
  REX_A_VALIDATED_INTER,
  REX_A_PENDING,
  REX_A_DRAFT,
  REX_B_VALIDATED_SDIS,
  REX_B_VALIDATED_INTER,
  COMMENT_A,
  COMMENT_B,
} from './fixtures';

/**
 * Couvre la migration 028 — agrégats du tableau de bord et recherche plein texte.
 *
 * Tableau de bord : les répartitions, les contributeurs et les « SDIS actifs »
 * étaient calculés en JavaScript à partir de lectures sans limite, que l'API de
 * la base plafonne à 1 000 lignes. Au-delà, les chiffres devenaient faux sans
 * erreur. Ils sont désormais calculés en base, sous l'identité de l'appelant :
 * chacun n'agrège que ce qu'il a le droit de lire.
 *
 * Recherche : `ilike '%…%'` sur quatre colonnes, sans index possible. Elle passe
 * par un vecteur plein texte indexé, insensible aux accents.
 */
describe('RLS — migration 028 (agrégats, recherche)', () => {
  let db: PGlite;

  // Instant de référence des tests : rien ne dépend de l'heure réelle.
  const NOW = '2026-11-15T10:00:00Z';

  beforeAll(async () => {
    db = await createTestDb();
  });
  afterAll(async () => {
    await db?.close();
  });
  beforeEach(async () => {
    await db.exec('BEGIN');
  });
  afterEach(async () => {
    await db.exec('ROLLBACK');
  });

  /** Écriture de préparation, sous le rôle de service et sans identité d'utilisateur. */
  const asService = async (sql: string, params: unknown[] = []) => {
    await db.exec('RESET ROLE');
    await db.query(`SELECT set_config('request.jwt.claim.sub', '', false)`);
    await db.query(`SELECT set_config('request.jwt.claims', '{}', false)`);
    return db.query(sql, params);
  };

  /** Dates fixes sur les REX que l'agent A peut lire. */
  const datedSeed = async () => {
    await asService(
      `UPDATE rex SET created_at = '2026-11-02T08:00:00Z' WHERE id = ANY($1::uuid[])`,
      [[REX_A_VALIDATED_SDIS, REX_A_VALIDATED_INTER, REX_A_PENDING, REX_A_DRAFT]]
    );
    await asService(`UPDATE rex SET created_at = '2026-09-10T08:00:00Z' WHERE id = $1`, [
      REX_B_VALIDATED_INTER,
    ]);
    await asService(`UPDATE rex SET validated_at = '2026-11-03T09:00:00Z' WHERE id = $1`, [
      REX_A_VALIDATED_SDIS,
    ]);
    await asService(`UPDATE rex SET validated_at = '2026-06-10T09:00:00Z' WHERE id = $1`, [
      REX_A_VALIDATED_INTER,
    ]);
    // Plus d'un an avant le mois courant : hors des douze mois glissants.
    await asService(`UPDATE rex SET validated_at = '2025-10-20T09:00:00Z' WHERE id = $1`, [
      REX_B_VALIDATED_INTER,
    ]);
    await asService(`UPDATE comments SET created_at = '2026-11-12T09:00:00Z' WHERE id = $1`, [
      COMMENT_A,
    ]);
    await asService(`UPDATE comments SET created_at = '2026-10-01T09:00:00Z' WHERE id = $1`, [
      COMMENT_B,
    ]);
  };

  const stats = async (user: typeof USER_A) => {
    const { rows } = await asUser(db, user, () =>
      db.query<{ s: Record<string, number> }>(`SELECT dashboard_stats($1::timestamptz) AS s`, [NOW])
    );
    return rows[0].s;
  };

  const charts = async (user: typeof USER_A) => {
    const { rows } = await asUser(db, user, () =>
      db.query<{
        c: {
          timeline: { month: string; rex: number; validated: number }[];
          byType: { name: string; value: number }[];
          bySeverity: { name: string; value: number }[];
        };
      }>(`SELECT dashboard_charts($1::timestamptz) AS c`, [NOW])
    );
    return rows[0].c;
  };

  // --------------------------------------------------------------------------
  // Chiffres clés
  // --------------------------------------------------------------------------
  describe('dashboard_stats()', () => {
    beforeEach(datedSeed);

    it("compte ce que l'appelant peut lire, pas la table entière", async () => {
      // Agent A : ses quatre REX, plus le REX partagé du SDIS B.
      const a = await stats(USER_A);
      expect(a.totalRex).toBe(5);
      expect(a.pendingValidation).toBe(1);
      expect(a.activeSdis).toBe(2);

      // Validateur A : pas le brouillon de l'agent A.
      const v = await stats(VALIDATOR_A);
      expect(v.totalRex).toBe(4);
    });

    it('borne les périodes à partir de la date de référence', async () => {
      const a = await stats(USER_A);
      expect(a.validatedThisMonth).toBe(1);
      expect(a.validatedLastYear).toBe(2);
      // Auteurs distincts ce mois-ci : l'agent A seul (le REX de B date de septembre).
      expect(a.activeContributors).toBe(1);
      expect(a.commentsThisWeek).toBe(1);
      expect(a.favoritesThisWeek).toBe(0);
    });

    it('donne la taille de la table de référence des SDIS', async () => {
      const { rows } = await asService(`SELECT count(*)::int AS n FROM sdis`);
      const a = await stats(USER_A);
      expect(a.sdisCount).toBe((rows[0] as { n: number }).n);
    });

    it('reste exact au-delà de mille lignes', async () => {
      // Le plafond de 1 000 lignes tronquait les listes dont le JavaScript
      // tirait ces chiffres. Un agrégat tient en une ligne : rien à tronquer.
      await asService(
        `INSERT INTO rex (sdis_id, author_id, title, intervention_date, type, severity, status, visibility, created_at)
         SELECT $1, $2, 'Brouillon de volume n° ' || n, '2026-10-01', 'NRBC', 'critique', 'draft', 'sdis',
                '2026-11-05T08:00:00Z'
           FROM generate_series(1, 1200) AS n`,
        [SDIS_A, USER_A.id]
      );
      const a = await stats(USER_A);
      expect(a.totalRex).toBe(1205);

      const c = await charts(USER_A);
      expect(c.byType.find((t) => t.name === 'NRBC')?.value).toBe(1200);
      expect(c.byType.reduce((sum, t) => sum + t.value, 0)).toBe(1205);
      expect(c.timeline[c.timeline.length - 1].rex).toBe(1204);
    });

    it('est refusée à un visiteur non connecté', async () => {
      const error = await asUser(db, null, () => sqlThrows(db, `SELECT dashboard_stats()`));
      expect(error).toMatch(/permission denied/i);
    });
  });

  // --------------------------------------------------------------------------
  // Graphiques
  // --------------------------------------------------------------------------
  describe('dashboard_charts()', () => {
    beforeEach(datedSeed);

    it('rend douze mois, du plus ancien au mois courant', async () => {
      const { timeline } = await charts(USER_A);
      expect(timeline).toHaveLength(12);
      expect(timeline[0].month).toBe('2025-12');
      expect(timeline[11].month).toBe('2026-11');
    });

    it('range créations et validations dans leur mois', async () => {
      const { timeline } = await charts(USER_A);
      const byMonth = Object.fromEntries(timeline.map((m) => [m.month, m]));
      expect(byMonth['2026-11']).toMatchObject({ rex: 4, validated: 1 });
      expect(byMonth['2026-09']).toMatchObject({ rex: 1, validated: 0 });
      expect(byMonth['2026-06']).toMatchObject({ rex: 0, validated: 1 });
      // La validation d'octobre 2025 est hors période.
      expect(timeline.reduce((sum, m) => sum + m.validated, 0)).toBe(2);
    });

    it("compte un REX dans le mois de l'heure de Paris", async () => {
      // 31 octobre 23 h 30 UTC, c'est déjà le 1er novembre à Paris.
      await asService(`UPDATE rex SET created_at = '2026-10-31T23:30:00Z' WHERE id = $1`, [
        REX_A_DRAFT,
      ]);
      const { timeline } = await charts(USER_A);
      const byMonth = Object.fromEntries(timeline.map((m) => [m.month, m]));
      expect(byMonth['2026-11'].rex).toBe(4);
      expect(byMonth['2026-10'].rex).toBe(0);
    });

    it('répartit par type et par gravité, du plus fréquent au moins fréquent', async () => {
      const { byType, bySeverity } = await charts(USER_A);
      expect(byType).toEqual([
        { name: 'Incendie', value: 2 },
        { name: 'SAV', value: 2 },
        { name: 'FDF', value: 1 },
      ]);
      expect(bySeverity).toEqual([
        { name: 'majeur', value: 2 },
        { name: 'significatif', value: 2 },
        { name: 'critique', value: 1 },
      ]);
    });

    it('donne à chaque SDIS ses propres répartitions', async () => {
      // Agent B : ses quatre REX (2 FDF, 2 Incendie), plus le REX partagé de A.
      const { byType } = await charts(USER_B);
      expect(byType).toEqual([
        { name: 'Incendie', value: 3 },
        { name: 'FDF', value: 2 },
      ]);
    });

    it('rend des listes vides, pas `null`, quand rien n’est lisible', async () => {
      await asService(`DELETE FROM rex`);
      const c = await charts(USER_A);
      expect(c.byType).toEqual([]);
      expect(c.bySeverity).toEqual([]);
      expect(c.timeline).toHaveLength(12);
    });
  });

  // --------------------------------------------------------------------------
  // Contributeurs
  // --------------------------------------------------------------------------
  describe('dashboard_top_contributors()', () => {
    const top = async (user: typeof USER_A, limit = 5) => {
      const { rows } = await asUser(db, user, () =>
        db.query<{
          author_id: string;
          rex_count: number;
          full_name: string | null;
          sdis_code: string | null;
        }>(
          `SELECT author_id, rex_count::int AS rex_count, full_name, sdis_code
             FROM dashboard_top_contributors($1)`,
          [limit]
        )
      );
      return rows;
    };

    it('classe les auteurs par nombre de REX lisibles', async () => {
      const rows = await top(USER_A);
      expect(rows.map((r) => [r.author_id, r.rex_count])).toEqual([
        [USER_A.id, 4],
        [USER_B.id, 1],
      ]);
      expect(rows[0]).toMatchObject({ full_name: 'Agent A', sdis_code: '06' });
    });

    it("nomme l'auteur d'un REX partagé par un autre SDIS", async () => {
      const rows = await top(USER_A);
      expect(rows[1]).toMatchObject({ full_name: 'Agent B', sdis_code: '13' });
    });

    it('respecte la taille demandée, bornée', async () => {
      expect(await top(USER_A, 1)).toHaveLength(1);
      // Une taille absurde ne fait pas lire toute la table des profils.
      expect((await top(USER_A, 100000)).length).toBeLessThanOrEqual(20);
    });
  });

  // --------------------------------------------------------------------------
  // Recherche plein texte
  // --------------------------------------------------------------------------
  describe('recherche plein texte', () => {
    beforeEach(async () => {
      await asService(
        `UPDATE rex SET title = 'Feu de parking souterrain',
                        description = '<p>Désenfumage <strong>hors service</strong> au niveau -2.</p>',
                        lessons_learned = '<ul><li>Reconnaître les colonnes sèches</li></ul>',
                        commune = 'Nice',
                        tags = ARRAY['parking', 'désenfumage']
          WHERE id = $1`,
        [REX_A_VALIDATED_INTER]
      );
      await asService(
        `UPDATE rex SET title = 'Accident électrique en poste source',
                        description = '<p>Électrisation d''un agent.</p>'
          WHERE id = $1`,
        [REX_A_VALIDATED_SDIS]
      );
      await asService(
        `UPDATE rex SET title = 'Feu de parking aérien', description = '<p>Brouillon.</p>' WHERE id = $1`,
        [REX_B_VALIDATED_SDIS]
      );
    });

    /** Ce que rend la recherche à `user` pour la saisie `q`, telle que tapée. */
    const search = async (user: typeof USER_A, q: string) => {
      const { rows } = await asUser(db, user, () =>
        db.query<{ id: string }>(`SELECT id FROM search_rex($1) ORDER BY id`, [q])
      );
      return rows.map((r) => r.id);
    };

    it('trouve par le titre, le corps, les enseignements, la commune et les tags', async () => {
      expect(await search(USER_A, 'souterrain')).toEqual([REX_A_VALIDATED_INTER]);
      expect(await search(USER_A, 'colonnes')).toEqual([REX_A_VALIDATED_INTER]);
      expect(await search(USER_A, 'Nice')).toEqual([REX_A_VALIDATED_INTER]);
    });

    it('ignore les accents, dans le texte comme dans la saisie', async () => {
      expect(await search(USER_A, 'electrique')).toEqual([REX_A_VALIDATED_SDIS]);
      expect(await search(USER_A, 'ÉLECTRIQUE')).toEqual([REX_A_VALIDATED_SDIS]);
      expect(await search(USER_A, 'desenfumage')).toEqual([REX_A_VALIDATED_INTER]);
    });

    it('trouve un mot à partir de son début, et ses formes voisines', async () => {
      expect(await search(USER_A, 'désenf')).toEqual([REX_A_VALIDATED_INTER]);
      // « électrisation » et « électrique » partagent leur racine.
      expect(await search(USER_A, 'électr')).toEqual([REX_A_VALIDATED_SDIS]);
      expect(await search(USER_A, 'parkings')).toEqual([REX_A_VALIDATED_INTER]);
    });

    it('exige tous les mots, quel que soit leur ordre', async () => {
      expect(await search(USER_A, 'souterrain feu parking')).toEqual([REX_A_VALIDATED_INTER]);
      expect(await search(USER_A, 'feu électrique')).toEqual([]);
    });

    it("n'indexe pas les balises du texte riche", async () => {
      expect(await search(USER_A, 'strong')).toEqual([]);
      expect(await search(USER_A, 'ul')).toEqual([]);
    });

    it("ne rend que les REX que l'appelant peut lire", async () => {
      // « Feu de parking aérien » est un REX « SDIS seul » du SDIS B.
      expect(await search(USER_A, 'parking')).toEqual([REX_A_VALIDATED_INTER]);
      expect(await search(USER_B, 'parking')).toEqual(
        [REX_A_VALIDATED_INTER, REX_B_VALIDATED_SDIS].sort()
      );
      expect(await search(USER_A, 'aérien')).toEqual([]);
    });

    it('ne lit dans la saisie ni opérateur ni syntaxe de requête', async () => {
      // Tout ce qui n'est ni lettre ni chiffre sépare des mots, rien de plus.
      expect(await search(USER_A, "parking' | 'aerien")).toEqual([]);
      expect(await search(USER_A, 'parking & !souterrain')).toEqual([REX_A_VALIDATED_INTER]);
      expect(await search(USER_A, 'feu:* (parking)')).toEqual([REX_A_VALIDATED_INTER]);
    });

    it('ne rend rien, sans erreur, pour une saisie sans mot', async () => {
      expect(await search(USER_A, '')).toEqual([]);
      expect(await search(USER_A, '  ?!… ')).toEqual([]);
      // Uniquement des mots vides du français.
      expect(await search(USER_A, 'le la de')).toEqual([]);
    });

    it('se filtre et se pagine comme une table', async () => {
      // Ce que fait l'API par-dessus : conditions, tri et limite sur le résultat.
      const { rows } = await asUser(db, USER_B, () =>
        db.query<{ id: string }>(
          `SELECT id FROM search_rex('parking') WHERE visibility = 'sdis' ORDER BY created_at DESC LIMIT 5`
        )
      );
      expect(rows.map((r) => r.id)).toEqual([REX_B_VALIDATED_SDIS]);
    });

    it("se fond dans la requête de l'appelant", async () => {
      // Sinon la fonction rendrait d'abord toutes les lignes trouvées, entières,
      // avant que les filtres et la limite de l'API ne s'appliquent.
      const { rows } = await asUser(db, USER_A, () =>
        db.query<{ 'QUERY PLAN': string }>(
          `EXPLAIN SELECT id FROM search_rex('parking') WHERE type = 'Incendie' LIMIT 5`
        )
      );
      const plan = rows.map((r) => r['QUERY PLAN']).join(' ');
      expect(plan).not.toMatch(/Function Scan on search_rex/);
      expect(plan).toMatch(/on rex/);
    });

    it('est refusée à un visiteur non connecté', async () => {
      const error = await asUser(db, null, () => sqlThrows(db, `SELECT id FROM search_rex('feu')`));
      expect(error).toMatch(/permission denied/i);
    });

    it("s'appuie sur l'index", async () => {
      // La requête de l'étage 1, telle que l'exécute `private.rex_fts_ids`.
      await db.exec('RESET ROLE');
      await db.exec('SET LOCAL enable_seqscan = off');
      const { rows } = await db.query<{ 'QUERY PLAN': string }>(
        `EXPLAIN SELECT rex.id FROM rex
          WHERE private.search_vector(rex) @@ private.rex_search_query('parking')`
      );
      const plan = rows.map((r) => r['QUERY PLAN']).join(' ');
      expect(plan).toMatch(/Index Scan on idx_rex_search_vector/);
    });

    it("laisse la mise à jour d'un compteur hors de l'index", async () => {
      // L'index ne dépend que des colonnes de texte : compter une vue ne doit pas
      // le faire recalculer. Un index bâti sur la ligne entière l'aurait imposé à
      // chaque consultation.
      const { rows } = await asService(
        `SELECT pg_get_indexdef(indexrelid) AS def FROM pg_index
          WHERE indexrelid = 'idx_rex_search_vector'::regclass`
      );
      const def = (rows[0] as { def: string }).def;
      expect(def).not.toMatch(/views_count|favorites_count|rex\.\*/);
      expect(def).toMatch(/title/);
    });

    it("garde hors de l'API la fonction qui cherche tous SDIS confondus", async () => {
      // Appelée directement, elle dirait si un mot figure dans un REX illisible.
      // Elle vit dans `private`, que l'API n'expose pas.
      const { rows } = await asService(
        `SELECT n.nspname AS schema FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
          WHERE p.proname IN ('rex_fts_ids', 'rex_search_query', 'search_vector')`
      );
      expect(rows).toHaveLength(3);
      expect((rows as { schema: string }[]).every((r) => r.schema === 'private')).toBe(true);
    });
  });
});
