/**
 * @jest-environment node
 */
import { shapeStats, shapeCharts, shapeContributors } from '@/lib/dashboard';

/**
 * Les agrégats du tableau de bord viennent désormais de la base (migration
 * 028). Ce module met en forme ce qu'elle rend : libellés, couleurs, noms. Il
 * refuse aussi ce qui n'a pas la forme attendue — l'écran doit alors dire que
 * les chiffres sont indisponibles, pas en afficher de faux.
 */
describe('Tableau de bord — mise en forme', () => {
  describe('shapeStats', () => {
    const raw = {
      totalRex: 1205,
      sdisCount: 97,
      activeSdis: 2,
      pendingValidation: 1,
      validatedThisMonth: 1,
      validatedLastYear: 2,
      activeContributors: 1,
      commentsThisWeek: 1,
      favoritesThisWeek: 0,
    };

    it('rend les chiffres tels que calculés', () => {
      expect(shapeStats(raw)).toEqual(raw);
    });

    it("refuse un résultat incomplet plutôt que d'y mettre des zéros", () => {
      const partial: Record<string, unknown> = { ...raw };
      delete partial.activeSdis;
      expect(shapeStats(partial)).toBeNull();
      expect(shapeStats(null)).toBeNull();
      expect(shapeStats({ ...raw, totalRex: 'beaucoup' })).toBeNull();
    });
  });

  describe('shapeCharts', () => {
    const raw = {
      timeline: [
        { month: '2025-12', rex: 0, validated: 0 },
        { month: '2026-01', rex: 3, validated: 2 },
        { month: '2026-08', rex: 1, validated: 0 },
      ],
      byType: [
        { name: 'Incendie urbain', value: 12 },
        { name: 'Type inconnu', value: 1 },
      ],
      bySeverity: [
        { name: 'majeur', value: 7 },
        { name: 'critique', value: 2 },
      ],
    };

    it('nomme les mois en français', () => {
      expect(shapeCharts(raw)?.timeline).toEqual([
        { month: 'Déc', rex: 0, validated: 0 },
        { month: 'Jan', rex: 3, validated: 2 },
        { month: 'Août', rex: 1, validated: 0 },
      ]);
    });

    it('colore les types, avec une teinte neutre pour un type inconnu', () => {
      expect(shapeCharts(raw)?.byType).toEqual([
        { name: 'Incendie urbain', value: 12, color: '#3b82f6' },
        { name: 'Type inconnu', value: 1, color: '#6b7280' },
      ]);
    });

    it('nomme et colore les gravités', () => {
      expect(shapeCharts(raw)?.bySeverity).toEqual([
        { name: 'Majeur', value: 7, color: '#f97316' },
        { name: 'Critique', value: 2, color: '#ef4444' },
      ]);
    });

    it('accepte des répartitions vides', () => {
      expect(shapeCharts({ timeline: [], byType: [], bySeverity: [] })).toEqual({
        timeline: [],
        byType: [],
        bySeverity: [],
      });
    });

    it('refuse une forme inattendue', () => {
      expect(shapeCharts(null)).toBeNull();
      expect(shapeCharts({ timeline: 'x', byType: [], bySeverity: [] })).toBeNull();
      expect(shapeCharts({ ...raw, byType: [{ name: 'SAV' }] })).toBeNull();
    });
  });

  describe('shapeContributors', () => {
    it('classe, nomme avec le grade, et rattache au SDIS', () => {
      expect(
        shapeContributors([
          {
            author_id: 'a',
            rex_count: 4,
            full_name: 'Marie Durand',
            grade: 'Cne',
            avatar_url: null,
            sdis_code: '06',
          },
          {
            author_id: 'b',
            rex_count: '1',
            full_name: 'Paul Martin',
            grade: null,
            avatar_url: 'https://exemple.test/p.png',
            sdis_code: '13',
          },
        ])
      ).toEqual([
        { rank: 1, name: 'Cne Marie Durand', sdis: 'SDIS 06', count: 4, avatar_url: null },
        {
          rank: 2,
          name: 'Paul Martin',
          sdis: 'SDIS 13',
          count: 1,
          avatar_url: 'https://exemple.test/p.png',
        },
      ]);
    });

    it("dit « Inconnu » quand le profil n'est pas lisible par l'appelant", () => {
      expect(
        shapeContributors([
          {
            author_id: 'a',
            rex_count: 2,
            full_name: null,
            grade: null,
            avatar_url: null,
            sdis_code: null,
          },
        ])
      ).toEqual([{ rank: 1, name: 'Inconnu', sdis: 'Non renseigné', count: 2, avatar_url: null }]);
    });

    it('rend une liste vide pour une réponse vide ou inattendue', () => {
      expect(shapeContributors([])).toEqual([]);
      expect(shapeContributors(null)).toEqual([]);
    });
  });
});
