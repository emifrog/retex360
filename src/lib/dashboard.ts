/**
 * Tableau de bord : mise en forme de ce que la base calcule.
 *
 * Les agrégats viennent des fonctions SQL de la migration 028
 * (`dashboard_stats`, `dashboard_charts`, `dashboard_top_contributors`). Ils
 * étaient auparavant calculés ici, en JavaScript, à partir de lectures que
 * l'API de la base plafonne à 1 000 lignes : au-delà, les chiffres devenaient
 * faux sans erreur.
 *
 * Ce module ne fait plus que la présentation — libellés, couleurs, noms — et
 * refuse ce qui n'a pas la forme attendue : l'écran dit alors que les chiffres
 * sont indisponibles, au lieu d'en afficher de faux ou des zéros.
 *
 * Sans dépendance : importable par les routes comme par les composants.
 */

export interface DashboardStats {
  totalRex: number;
  sdisCount: number;
  /** SDIS ayant au moins un REX visible — le vrai « participants ». */
  activeSdis: number;
  pendingValidation: number;
  validatedThisMonth: number;
  validatedLastYear: number;
  activeContributors: number;
  commentsThisWeek: number;
  favoritesThisWeek: number;
}

export interface ChartsData {
  timeline: { month: string; rex: number; validated: number }[];
  byType: { name: string; value: number; color: string }[];
  bySeverity: { name: string; value: number; color: string }[];
}

export interface Contributor {
  rank: number;
  name: string;
  sdis: string;
  count: number;
  avatar_url: string | null;
}

const STAT_KEYS: (keyof DashboardStats)[] = [
  'totalRex',
  'sdisCount',
  'activeSdis',
  'pendingValidation',
  'validatedThisMonth',
  'validatedLastYear',
  'activeContributors',
  'commentsThisWeek',
  'favoritesThisWeek',
];

const MONTH_LABELS = [
  'Jan',
  'Fév',
  'Mar',
  'Avr',
  'Mai',
  'Juin',
  'Juil',
  'Août',
  'Sep',
  'Oct',
  'Nov',
  'Déc',
];

const NEUTRAL_COLOR = '#6b7280';

const TYPE_COLORS: Record<string, string> = {
  // Palette FROIDE, délibérément : les rouges, oranges et jaunes sont réservés à
  // la gravité, affichée dans le graphique voisin. Un même orange signifiait
  // « Majeur » d'un côté et « Incendie industriel » de l'autre.
  'Incendie urbain': '#3b82f6',
  'Incendie industriel': '#6366f1',
  FDF: '#a855f7',
  SAV: '#06b6d4',
  NRBC: '#d946ef',
  AVP: '#0ea5e9',
  'Sauvetage déblaiement': '#14b8a6',
  'Secours en montagne': '#8b5cf6',
  'Secours nautique': '#0d9488',
  Autre: '#64748b',
};

const SEVERITY_COLORS: Record<string, string> = {
  critique: '#ef4444',
  majeur: '#f97316',
  significatif: '#eab308',
};

const isCount = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value);

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

/** Chiffres clés rendus par `dashboard_stats()`, ou `null` s'il en manque un. */
export function shapeStats(raw: unknown): DashboardStats | null {
  if (!isRecord(raw)) return null;
  const stats = {} as DashboardStats;
  for (const key of STAT_KEYS) {
    const value = raw[key];
    if (!isCount(value)) return null;
    stats[key] = value;
  }
  return stats;
}

/** « 2026-11 » → « Nov ». Le mois tel quel s'il n'a pas cette forme. */
function monthLabel(month: string): string {
  const index = Number(month.slice(5, 7)) - 1;
  return MONTH_LABELS[index] ?? month;
}

function namedCounts(list: unknown): { name: string; value: number }[] | null {
  if (!Array.isArray(list)) return null;
  const out: { name: string; value: number }[] = [];
  for (const item of list) {
    if (!isRecord(item) || typeof item.name !== 'string' || !isCount(item.value)) return null;
    out.push({ name: item.name, value: item.value });
  }
  return out;
}

/** Données des graphiques rendues par `dashboard_charts()`, ou `null` si la forme est inattendue. */
export function shapeCharts(raw: unknown): ChartsData | null {
  if (!isRecord(raw) || !Array.isArray(raw.timeline)) return null;

  const timeline: ChartsData['timeline'] = [];
  for (const item of raw.timeline) {
    if (
      !isRecord(item) ||
      typeof item.month !== 'string' ||
      !isCount(item.rex) ||
      !isCount(item.validated)
    ) {
      return null;
    }
    timeline.push({ month: monthLabel(item.month), rex: item.rex, validated: item.validated });
  }

  const types = namedCounts(raw.byType);
  const severities = namedCounts(raw.bySeverity);
  if (!types || !severities) return null;

  return {
    timeline,
    byType: types.map((t) => ({ ...t, color: TYPE_COLORS[t.name] ?? NEUTRAL_COLOR })),
    bySeverity: severities.map((s) => ({
      name: s.name.charAt(0).toUpperCase() + s.name.slice(1),
      value: s.value,
      color: SEVERITY_COLORS[s.name] ?? NEUTRAL_COLOR,
    })),
  };
}

/**
 * Classement rendu par `dashboard_top_contributors()`, déjà trié par la base.
 * Le nom est absent quand le profil n'est pas lisible par l'appelant.
 */
export function shapeContributors(rows: unknown): Contributor[] {
  if (!Array.isArray(rows)) return [];
  return rows.filter(isRecord).map((row, index) => {
    const fullName = typeof row.full_name === 'string' ? row.full_name : null;
    const grade = typeof row.grade === 'string' && row.grade ? row.grade : null;
    return {
      rank: index + 1,
      name: fullName ? (grade ? `${grade} ${fullName}` : fullName) : 'Inconnu',
      sdis: typeof row.sdis_code === 'string' ? `SDIS ${row.sdis_code}` : 'Non renseigné',
      // `bigint` arrive en chaîne selon le pilote.
      count: Number(row.rex_count) || 0,
      avatar_url: typeof row.avatar_url === 'string' ? row.avatar_url : null,
    };
  });
}
