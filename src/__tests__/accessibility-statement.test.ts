/**
 * @jest-environment node
 */
import { readFileSync } from 'fs';
import path from 'path';
import {
  ACCESSIBILITY_STATEMENT,
  conformityLabel,
  accessibilityContact,
} from '@/lib/accessibility-statement';
import { isPublicPage, isAuthPage } from '@/lib/public-routes';

/**
 * La déclaration d'accessibilité était elle-même en défaut : lisible seulement
 * une fois connecté, sans contact, et « partiellement conforme » sans qu'aucun
 * audit ait été mené.
 */
describe("Déclaration d'accessibilité — accès public", () => {
  it('se lit sans session', () => {
    expect(isPublicPage('/accessibilite')).toBe(true);
    expect(isPublicPage('/accessibilite/')).toBe(true);
  });

  it("n'ouvre rien d'autre", () => {
    for (const path of ['/', '/rex', '/rex/new', '/settings', '/about', '/admin/users']) {
      expect(isPublicPage(path)).toBe(false);
    }
    // Un préfixe commun n'est pas la page.
    expect(isPublicPage('/accessibilite-interne')).toBe(false);
    expect(isPublicPage('/accessibilite/../rex')).toBe(false);
  });

  it('garde la liste des pages de connexion', () => {
    for (const path of ['/login', '/register', '/forgot-password', '/reset-password']) {
      expect(isAuthPage(path)).toBe(true);
    }
    expect(isAuthPage('/accessibilite')).toBe(false);
    expect(isAuthPage('/rex')).toBe(false);
  });

  it("le garde d'accès s'appuie sur cette liste", () => {
    // Le middleware décidait lui-même, par une suite de `startsWith` : la page
    // aurait pu être déclarée publique ici sans l'être là-bas.
    const source = readFileSync(
      path.join(process.cwd(), 'src', 'lib', 'supabase', 'middleware.ts'),
      'utf8'
    );
    expect(source).toMatch(/isPublicPage\(/);
    expect(source).toMatch(/isAuthPage\(/);
  });
});

describe("Déclaration d'accessibilité — état déclaré", () => {
  it("ne se dit pas conforme, même en partie, tant qu'aucun audit n'a été mené", () => {
    // Règle du RGAA : sans audit, le service est réputé non conforme.
    if (ACCESSIBILITY_STATEMENT.audit === null) {
      expect(ACCESSIBILITY_STATEMENT.status).toBe('non-conforme');
    }
  });

  it('porte une date, et celle des contrôles sur lesquels elle repose', () => {
    expect(ACCESSIBILITY_STATEMENT.establishedOn).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(ACCESSIBILITY_STATEMENT.checkedOn).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(ACCESSIBILITY_STATEMENT.checkedOn <= ACCESSIBILITY_STATEMENT.establishedOn).toBe(true);
  });

  it('énumère des défauts connus et les pages contrôlées', () => {
    expect(ACCESSIBILITY_STATEMENT.knownIssues.length).toBeGreaterThan(3);
    expect(ACCESSIBILITY_STATEMENT.checkedPages.length).toBeGreaterThan(2);
  });

  it('donne la mention à afficher sur toutes les pages', () => {
    expect(conformityLabel('non-conforme')).toBe('Accessibilité : non conforme');
    expect(conformityLabel('partiellement-conforme')).toBe(
      'Accessibilité : partiellement conforme'
    );
    expect(conformityLabel('totalement-conforme')).toBe('Accessibilité : totalement conforme');
  });
});

describe("Déclaration d'accessibilité — contact", () => {
  it('retient une adresse bien formée', () => {
    expect(accessibilityContact(' accessibilite@exemple.fr ')).toBe('accessibilite@exemple.fr');
  });

  it("ne publie rien d'une valeur absente ou malformée", () => {
    expect(accessibilityContact(undefined)).toBeNull();
    expect(accessibilityContact('')).toBeNull();
    expect(accessibilityContact('pas une adresse')).toBeNull();
    // Rien qui puisse détourner le lien `mailto:`.
    expect(accessibilityContact('a@b.fr?cc=autre@exemple.fr')).toBeNull();
    expect(accessibilityContact('a@b.fr\nBcc: x@y.fr')).toBeNull();
  });
});
