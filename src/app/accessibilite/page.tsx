import type { Metadata } from 'next';
import Link from 'next/link';
import {
  ACCESSIBILITY_STATEMENT,
  accessibilityContact,
  conformityWording,
} from '@/lib/accessibility-statement';

/**
 * Déclaration d'accessibilité — page PUBLIQUE.
 *
 * Hors du groupe `(dashboard)`, et inscrite dans `public-routes.ts` : elle se
 * lit sans session. Elle était réservée aux comptes connectés, alors que c'est
 * la personne qui n'arrive pas à se connecter qui a besoin d'y trouver un
 * contact.
 *
 * Elle ne contient aucun fait : tout vient de `accessibility-statement.ts`.
 */
export const metadata: Metadata = {
  // Le gabarit de l'application ajoute « | RETEX360 » : l'écrire ici le doublait.
  title: 'Accessibilité',
  description: "Déclaration d'accessibilité de la plateforme RETEX360",
};

const formatDate = (iso: string) =>
  // Midi UTC : la date affichée ne dépend pas du fuseau du serveur.
  new Date(`${iso}T12:00:00Z`).toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });

export default function AccessibilitePage() {
  const statement = ACCESSIBILITY_STATEMENT;
  const contact = accessibilityContact(process.env.ACCESSIBILITY_CONTACT_EMAIL);

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-4 px-4 py-4">
          <p className="text-lg font-bold">RETEX360</p>
          <Link href="/" className="text-sm font-medium underline underline-offset-2">
            Accéder à la plateforme
          </Link>
        </div>
      </header>

      <main id="main-content" className="mx-auto max-w-3xl space-y-10 px-4 py-10">
        <div className="space-y-3">
          <h1 className="text-3xl font-bold">Déclaration d&apos;accessibilité</h1>
          <p className="text-muted-foreground">Établie le {formatDate(statement.establishedOn)}.</p>
          <p>
            Orionis Solutions, éditeur de RETEX360, s&apos;engage à rendre ce service accessible,
            conformément à l&apos;article 47 de la loi n° 2005-102 du 11 février 2005. Cette
            déclaration s&apos;applique à la plateforme RETEX360.
          </p>
        </div>

        <section aria-labelledby="etat" className="space-y-3">
          <h2 id="etat" className="text-xl font-semibold">
            État de conformité
          </h2>
          <p>
            RETEX360 est <strong>{conformityWording(statement.status)}</strong> avec le référentiel
            général d&apos;amélioration de l&apos;accessibilité (RGAA), version 4.1.
          </p>
          {statement.audit ? (
            <p>
              L&apos;audit mené le {formatDate(statement.audit.date)} par {statement.audit.auditor}{' '}
              relève que {statement.audit.rate} % des critères applicables sont respectés.
            </p>
          ) : (
            <p>
              Aucun audit de conformité n&apos;a encore été réalisé. En son absence, le service est
              réputé non conforme, quels que soient les contrôles décrits ci-dessous.
            </p>
          )}
        </section>

        <section aria-labelledby="controles" className="space-y-3">
          <h2 id="controles" className="text-xl font-semibold">
            Contrôles réalisés
          </h2>
          <p>
            Des contrôles ont été menés le {formatDate(statement.checkedOn)}. Ils sont en grande
            partie automatiques : ils ne couvrent qu&apos;une minorité des critères du RGAA et ne
            remplacent pas un audit.
          </p>
          <ul className="list-disc space-y-2 pl-6">
            {statement.checks.map((check) => (
              <li key={check}>{check}</li>
            ))}
          </ul>
          <p>Pages contrôlées : {statement.checkedPages.join(', ').toLowerCase()}.</p>
        </section>

        <section aria-labelledby="defauts" className="space-y-3">
          <h2 id="defauts" className="text-xl font-semibold">
            Contenus non accessibles
          </h2>
          <p>Les défauts suivants sont connus à ce jour. La liste n&apos;est pas exhaustive.</p>
          <ul className="list-disc space-y-2 pl-6">
            {statement.knownIssues.map((issue) => (
              <li key={issue}>{issue}</li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="mesures" className="space-y-3">
          <h2 id="mesures" className="text-xl font-semibold">
            Ce qui est en place
          </h2>
          <ul className="list-disc space-y-2 pl-6">
            {statement.measures.map((measure) => (
              <li key={measure}>{measure}</li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="technologies" className="space-y-3">
          <h2 id="technologies" className="text-xl font-semibold">
            Technologies utilisées
          </h2>
          <p>HTML5, CSS, JavaScript et WAI-ARIA.</p>
        </section>

        <section aria-labelledby="contact" className="space-y-3">
          <h2 id="contact" className="text-xl font-semibold">
            Retour d&apos;information et contact
          </h2>
          <p>
            Si vous n&apos;arrivez pas à accéder à un contenu ou à une fonction, vous pouvez le
            signaler pour être orienté vers une solution accessible ou obtenir le contenu sous une
            autre forme.
          </p>
          {contact ? (
            <p>
              Écrivez à{' '}
              <a href={`mailto:${contact}`} className="font-medium underline underline-offset-2">
                {contact}
              </a>
              .
            </p>
          ) : (
            <p>
              L&apos;adresse de contact dédiée n&apos;est pas encore publiée. Les agents d&apos;un
              SDIS utilisateur peuvent s&apos;adresser à l&apos;administrateur RETEX360 de leur
              service.
            </p>
          )}
        </section>

        <section aria-labelledby="recours" className="space-y-3">
          <h2 id="recours" className="text-xl font-semibold">
            Voies de recours
          </h2>
          <p>
            Si vous avez signalé un défaut d&apos;accessibilité qui vous empêche d&apos;accéder à un
            contenu ou à une fonction et que vous n&apos;avez pas obtenu de réponse satisfaisante,
            vous pouvez :
          </p>
          <ul className="list-disc space-y-2 pl-6">
            <li>
              écrire un message au{' '}
              <a
                href="https://formulaire.defenseurdesdroits.fr/"
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium underline underline-offset-2"
              >
                Défenseur des droits
                <span className="sr-only"> (nouvel onglet)</span>
              </a>{' '}
              ;
            </li>
            <li>
              contacter{' '}
              <a
                href="https://www.defenseurdesdroits.fr/saisir/delegues"
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium underline underline-offset-2"
              >
                le délégué du Défenseur des droits dans votre région
                <span className="sr-only"> (nouvel onglet)</span>
              </a>{' '}
              ;
            </li>
            <li>
              envoyer un courrier par la poste, sans timbre : Défenseur des droits, Libre réponse
              71120, 75342 Paris CEDEX 07.
            </li>
          </ul>
        </section>
      </main>
    </div>
  );
}
