/**
 * Déclaration d'accessibilité : ce qu'elle affirme, en un seul endroit.
 *
 * La page précédente se disait « partiellement conforme » sans qu'aucun audit
 * ait été mené, et affirmait des points que le code contredisait. Les faits sont
 * ici, datés ; la page (`app/accessibilite`) ne fait que les mettre en forme, et
 * la mention affichée sur toutes les pages en découle.
 *
 * À TENIR À JOUR : toute correction ou tout audit change ce fichier, pas la page.
 */

export type ConformityStatus = 'non-conforme' | 'partiellement-conforme' | 'totalement-conforme';

interface Audit {
  /** Date de l'audit, AAAA-MM-JJ. */
  date: string;
  /** Qui l'a mené. */
  auditor: string;
  /** Part des critères RGAA applicables respectés, en pourcentage. */
  rate: number;
}

interface AccessibilityStatement {
  status: ConformityStatus;
  /** Audit de conformité RGAA. `null` : aucun n'a été mené. */
  audit: Audit | null;
  /** Date d'établissement de la déclaration, AAAA-MM-JJ. */
  establishedOn: string;
  /** Date des contrôles sur lesquels elle repose, AAAA-MM-JJ. */
  checkedOn: string;
  checkedPages: string[];
  checks: string[];
  knownIssues: string[];
  measures: string[];
}

export const ACCESSIBILITY_STATEMENT: AccessibilityStatement = {
  // Sans audit, un service est réputé non conforme : c'est la règle du RGAA, et
  // `accessibility-statement.test.ts` empêche d'écrire autre chose ici tant que
  // `audit` est vide.
  status: 'non-conforme',
  audit: null,
  establishedOn: '2026-11-29',
  checkedOn: '2026-11-28',
  checkedPages: ['Connexion', 'Liste des REX', "Fiche d'un REX", "Formulaire de saisie d'un REX"],
  checks: [
    'Analyse automatique par axe-core (règles WCAG 2.1, niveaux A et AA), dans Chrome, sur les pages ci-dessous, en thème sombre et en thème clair.',
    'Calcul des rapports de contraste des badges, des liens, des messages d’erreur et de l’indicateur de focus, dans les deux thèmes.',
    'Mesure de l’indicateur de focus au clavier sur la page de connexion.',
    'Contrôle statique du code à chaque modification (règles d’accessibilité du linter).',
  ],
  knownIssues: [
    'Contrastes : en thème clair, une partie du texte secondaire de petite taille n’atteint pas le rapport de 4,5:1 ; en thème sombre, les liens légaux du menu non plus.',
    'Graphiques du tableau de bord : pas d’alternative textuelle complète aux données représentées.',
    'Structure : certaines pages portent plusieurs titres de niveau 1, et les titres des encadrés ne sont pas balisés comme des titres.',
    'Titres de page : certaines pages n’ont pas de titre qui leur soit propre.',
    'Sur mobile, certains boutons ont une zone d’appui inférieure à 24 pixels.',
    'Le réglage « réduire les animations » du système n’est pas pris en compte.',
    'Les documents PDF exportés ne sont pas balisés : leur structure n’est pas restituée par un lecteur d’écran.',
    'Les pièces jointes déposées par les utilisateurs (photos, schémas) n’ont pas d’autre alternative textuelle que leur nom de fichier.',
    'Le bandeau de cookies recouvre une partie du contenu tant qu’il n’est pas fermé.',
    'Le parcours complet au clavier et la restitution par un lecteur d’écran n’ont pas été vérifiés par une personne.',
  ],
  measures: [
    'Lien d’évitement vers le contenu principal, et langue de la page déclarée.',
    'Boutons réduits à une icône : tous portent un nom.',
    'Formulaire de saisie d’un REX : champs reliés à leur libellé, erreurs indiquées sous chaque champ et résumées.',
    'Gravité d’un REX écrite en toutes lettres, et non portée par la seule couleur.',
    'Indicateur de focus visible au clavier, dans les deux thèmes.',
    'Ajout d’une pièce jointe, retrait d’un tag et repli d’une section possibles au clavier.',
  ],
};

const STATUS_WORDING: Record<ConformityStatus, string> = {
  'non-conforme': 'non conforme',
  'partiellement-conforme': 'partiellement conforme',
  'totalement-conforme': 'totalement conforme',
};

/** L'état de conformité, en toutes lettres. */
export function conformityWording(status: ConformityStatus): string {
  return STATUS_WORDING[status];
}

/**
 * La mention que le RGAA demande d'afficher sur les pages du service, et qui
 * mène à la déclaration.
 */
export function conformityLabel(status: ConformityStatus): string {
  return `Accessibilité : ${STATUS_WORDING[status]}`;
}

/**
 * Adresse de contact à publier, ou `null`.
 *
 * Elle vient de la configuration (`ACCESSIBILITY_CONTACT_EMAIL`) et finit dans
 * un lien `mailto:` : seule une adresse simple est retenue, sans rien qui
 * puisse ajouter un destinataire ou un en-tête.
 */
export function accessibilityContact(value: string | undefined | null): string | null {
  const email = value?.trim() ?? '';
  return /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(email) ? email : null;
}
