/**
 * Quelles pages se lisent sans session.
 *
 * Le garde d'accès (`supabase/middleware.ts`) tenait cette décision en ligne,
 * par une suite de `startsWith`. Elle est ici pour être testée seule, et pour
 * qu'une page déclarée publique le soit au seul endroit qui compte.
 *
 * Sans dépendance : importable par le middleware.
 */

/** Pages de connexion : ouvertes aux visiteurs, fermées aux comptes déjà connectés. */
const AUTH_PAGES = ['/login', '/register', '/forgot-password', '/reset-password'];

/**
 * Pages lisibles par tous, connectés ou non.
 *
 * La déclaration d'accessibilité doit l'être : c'est précisément la personne
 * qui n'arrive pas à se connecter qui a besoin d'y trouver un contact.
 */
const PUBLIC_PAGES = ['/accessibilite'];

export function isAuthPage(pathname: string): boolean {
  return AUTH_PAGES.some((page) => pathname.startsWith(page));
}

/** Correspondance exacte, à la barre finale près : un préfixe commun n'ouvre rien. */
export function isPublicPage(pathname: string): boolean {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  return PUBLIC_PAGES.includes(path);
}
