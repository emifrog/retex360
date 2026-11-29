# RETEX360 🚒

**Plateforme de Retours d'Expérience (REX) pour les Services Départementaux d'Incendie et de Secours (SDIS)**

RETEX360 est une application web moderne permettant aux pompiers de partager, consulter et analyser les retours d'expérience opérationnels entre différents SDIS.

---

## 🎯 Fonctionnalités

### 🔐 Authentification & Profils
- **Connexion** Supabase Auth ; **inscription sur invitation uniquement** (lien tokenisé émis par un admin SDIS / super_admin, SDIS + rôle pré-assignés, usage unique, expiration 7 j)
- **Profils utilisateurs** avec grade, SDIS d'appartenance, avatar
- **Rôles** : Utilisateur, Validateur, Admin, Super Admin
- **Thème clair/sombre** avec persistance
- **Vérification du mot de passe actuel** avant changement

### 📄 Gestion des REX
- **Création de REX** avec éditeur riche (Tiptap, lazy-loaded)
  - Titre, date d'intervention, type, gravité
  - Description, contexte opérationnel, moyens engagés
  - Difficultés rencontrées, enseignements
  - Tags personnalisés
  - Visibilité (SDIS, Inter-SDIS, Public)
- **Workflow à 3 niveaux** (Mémento DGSCGC septembre 2022)
  - **Signalement** : Remontée rapide d'un événement
  - **PEX** : Partage d'Expérience (synthèse factuelle, max 4 pages)
  - **RETEX** : Retour d'Expérience complet avec plan d'actions
  - Promotion progressive Signalement → PEX → RETEX
  - Indicateur de complétion des champs requis/recommandés
- **Champs DGSCGC enrichis**
  - Message d'ambiance, SITAC
  - Éléments favorables/défavorables
  - Focus thématiques (Annexe F)
  - Documentation opérationnelle
- **Chiffres clés de l'intervention**
  - SP engagés, durée, véhicules, bilan humain
  - SDIS impliqués, surface sinistrée, personnes évacuées
  - Affichage en infographie avec icônes
- **Timeline chronologique**
  - Événements horodatés (alerte, arrivée, actions, fin)
  - Types colorés : alerte, arrivée, action, message radio, fin
  - Affichage vertical avec ligne de connexion
  - Layout responsive (vertical sur mobile)
- **Prescriptions catégorisées**
  - Catégories : Opérations, Prévention, Formation, Technique
  - Statuts : À faire, En cours, Fait
  - Responsable et échéance optionnels
- **Édition de REX** (auteur tant que le REX est en brouillon, admin du SDIS ensuite — sans le dépublier)
- **Formulaire de saisie** : erreurs indiquées sous chaque champ et résumées, saisie conservée dans le navigateur au fil de la frappe et proposée au retour, alerte avant de quitter la page
- **Fiche d'un REX** : toutes les rubriques saisies, la visibilité de partage, le lieu et l'heure
- **Suppression de REX** avec confirmation (un REX validé ne peut l'être que par un admin de son SDIS)
- **Export PDF** des REX
  - Export standard ou anonymisé (noms → grades, côté serveur)
  - Mise en page professionnelle DGSCGC
  - Photos jointes intégrées (max 10, grille 2 colonnes), converties en JPEG à l'export — elles sont stockées en WebP, que le moteur PDF n'accepte pas
  - Chiffres clés en infographie
  - Timeline chronologique colorée
  - Prescriptions groupées par catégorie
  - Header avec logo SDIS et type de production
  - Cache ETag + rate-limit dédié + monitoring durée/taille
  - Gardes anti-OOM (200 items max, 100k chars/champ, 5MB total)
- **Pièces jointes** avec upload drag & drop
  - Images (JPG, PNG, GIF, WebP) et PDF
  - **Optimisation automatique** : compression Sharp + conversion WebP + thumbnails
  - Prévisualisation avec thumbnails dans les grilles
  - 5 Mo par fichier dans le formulaire (10 Mo acceptés par l'API, compression côté serveur), 10 fichiers max

### 📋 Liste & Recherche
- **Liste paginée** des REX avec vue grille/liste
- **Page de recherche avancée** `/search` avec :
  - Recherche plein texte **indexée** (migration 028) : titre, tags, lieu et toutes les rubriques de texte ; insensible aux accents, à partir du début des mots, tous les mots exigés
  - Filtres : type, SDIS, sévérité, statut, période, tags
  - Résultats paginés avec tri
  - Cache sur SDIS (1h) et tags (10min)
- **Recherche rapide** dans le header, et dans la liste des REX (même moteur, saisie temporisée)
- **Recherche par le sens** (case à cocher sur `/search`) — embeddings `mistral-embed`, classement par pertinence, **et tous les filtres restent appliqués** (type, SDIS, gravité, dates, tags). Repli automatique et signalé sur la recherche par mots-clés si aucun REX n'est encore indexé
- **Statistiques** en haut de liste (total, validés, en attente, brouillons)

### ⭐ Favoris
- **Ajouter/Retirer** des favoris
- **Page dédiée** `/favorites` avec liste des REX favoris
- **Compteurs de favoris et de vues** sur chaque REX, tenus en base pour tous les lecteurs (migration 027)

### 💬 Commentaires
- **Fils de discussion** : un commentaire et toutes ses réponses, quelle que soit leur profondeur
- **Mentions @utilisateur** avec autocomplétion (noms accentués et composés compris)
- **Mise en surbrillance** des mentions
- **Édition/Suppression** de ses propres commentaires ; **modération** par l'admin du SDIS
- Texte enregistré tel que saisi et échappé à l'affichage (pas de HTML)
- **Badges de rôle** (Admin, Validateur)
- **Temps relatif** en français

### ✅ Workflow de Validation
- **Statuts** : Brouillon, En attente, Validé (« Archivé » existe dans le schéma, mais aucune action n'y mène)
- **Types de production** : Signalement, PEX, RETEX
- **Bouton de promotion** avec checklist des champs requis
- **Validation et rejet** par les validateurs et les admins du SDIS, depuis la file d'attente ou la fiche ; la visibilité demandée leur est rappelée avant d'approuver
- **Motif de rejet** montré à l'auteur sur sa fiche
- **Historique de validation** avec nom du validateur

### 📊 Dashboard
- **Quatre chiffres clés** : REX, SDIS contributeurs, en attente de validation, validés sur 12 mois
- **Agrégats calculés en base** (migration 028), sous l'identité de l'appelant : chacun ne compte que ce qu'il peut lire, et les chiffres restent exacts au-delà de 1 000 REX
- Un chargement en échec s'affiche comme tel, jamais comme des zéros ni des valeurs d'exemple
- **Graphiques interactifs** (Recharts, lazy-loaded)
  - Évolution des REX sur 12 mois (Area Chart)
  - Répartition par type (Pie Chart)
  - Répartition par gravité (Bar Chart)
  - Hauteurs responsives sur mobile
- **REX récents** (Suspense + streaming)
- **Top contributeurs**
- **Actions rapides**
- **Export CSV** streaming avec pagination par 500

### 🤖 Intelligence Artificielle
- **Mistral AI en direct** (`api.mistral.ai`) — fournisseur européen appelé sans passerelle intermédiaire : les contenus de REX, qui décrivent des interventions réelles, ne quittent pas l'UE. Modèle par défaut `mistral-small-2603` (Mistral Small 4), ajustable par `MISTRAL_MODEL`
- **Analyse de REX** avec 4 modes :
  - **Synthèse** : Résumé des points clés
  - **Suggestions** : Recommandations d'amélioration
  - **Patterns** : Tendances identifiées
  - **Tags** : Suggestions de tags
- **Indexation sémantique automatique** à la validation d'un REX (après réponse HTTP via `after()`, pour ne pas faire attendre le validateur). Réindexation en masse : `npm run embeddings:regenerate`

### 🔔 Notifications
- **Notifications en temps réel** (Supabase Realtime WebSocket)
- **Types** : Mention, Commentaire, Validation, Rejet, REX à valider (envoyée aux validateurs et aux admins du SDIS à chaque soumission)
- **Centre de notifications** avec popover responsive dans le header
- **Badge animé** pour les non-lues
- **Actions** : marquer lu, tout marquer lu, supprimer
- **Liens cliquables** vers les RETEX concernés
- **ScrollArea** avec hauteur adaptative (max-h-[60vh])

### 🎨 Interface
- **Typographie** : Inter (texte de corps) + JetBrains Mono (code/données)
- **Sidebar collapsible** avec tooltips + responsive mobile (w-[85vw] max-w-72)
- **Thème clair/sombre** avec toggle
- **Design responsive** mobile-first
  - Popovers, tables, timelines, charts adaptifs
  - Touch targets 36px sur la toolbar Tiptap
  - Grilles adaptatives (1 → 2 → 3 colonnes)
- **Affichage/masquage mot de passe** sur login/register
- **Page À propos** avec présentation du projet
- **Déclaration d'accessibilité** publique (`/accessibilite`, lisible sans compte) : état « non conforme » tant qu'aucun audit RGAA n'a été mené, défauts connus, contact
- **Page Paramètres** `/settings`
  - Modification du profil (nom, grade, SDIS)
  - Upload d'avatar
  - Changement de mot de passe (avec vérification actuel)
- **Open Graph / Twitter Cards** sur toutes les pages clés
- **Cookie consent** RGPD

### 👥 Administration
- **Gestion des utilisateurs** `/admin/users`
  - Liste avec recherche et filtres (responsive, colonnes masquées sur mobile)
  - Modification des rôles (user, validator, admin, super_admin)
  - Statistiques par rôle (useMemo optimisé)
- **Permissions** :
  - Admin : gère les utilisateurs de son SDIS
  - Super Admin : accès à tous les SDIS
- **Compte démo** disponible pour la hiérarchie

---

## 🛠️ Stack Technique

### Frontend
- **Next.js 16.4** (App Router, React 19, React Compiler)
- **TypeScript** (mode strict)
- **Tailwind CSS 4** + shadcn/ui
- **Tiptap** (éditeur riche, lazy-loaded via next/dynamic)
- **Recharts** (graphiques, lazy-loaded via next/dynamic)
- **Lucide React** (icônes)
- **React Hook Form** + Zod (formulaires)
- **Sonner** (notifications toast)
- **date-fns** (dates, locale fr)
- **next/image** + **Sharp** (optimisation images, WebP, thumbnails)
- **html-entities** (décodage HTML robuste pour PDF)
- **@next/bundle-analyzer** (analyse du bundle)

### Backend
- **Supabase** (PostgreSQL, Auth, Storage, Realtime)
- **API Routes** Next.js
- **API Mistral** (génération de texte et embeddings `mistral-embed`, lazy init, timeout 25 s)
- **Sentry** (monitoring erreurs + breadcrumbs)
- **Upstash Redis** (rate limiting global + par route)
- **@react-pdf/renderer** (génération PDF côté serveur)

### Qualité & CI/CD
- **Jest** : environ 510 tests unitaires au 29 novembre 2026 (validateurs, droits, limiteurs, assainissement, formulaire, commentaires, contrastes, feuille de styles compilée…). Ils portent sur `src/lib` et deux composants ; **aucun test de bout en bout** dans un navigateur à ce jour
- **Environ 150 tests RLS sur Postgres réel** (`npm run test:rls`) : le harnais applique les **vraies migrations** du dépôt à une base neuve (PGlite, PostgreSQL en WASM — ni Docker ni service container) et vérifie les policies rôle par rôle et SDIS par SDIS. Voir [Tests RLS](#-tests-rls).
- **Seuil de couverture en CI** sur `src/lib`, en cliquet (toute baisse échoue), avec 100 % exigé sur les modules gardant une autorisation ou un échappement
- **GitHub Actions** (lint + typecheck + tests + couverture + RLS + build + audit) sur chaque PR vers `main` et chaque push sur `main`
- **Contrôle de la feuille de styles compilée** après chaque `next build` (`scripts/check-built-css.cjs`) : la compilation échoue si elle ne reflète pas `globals.css`
- **Audit de sécurité hebdomadaire** (`audit.yml`, lundi 6 h UTC) — indépendant de l'activité du dépôt. Une vulnérabilité n'attend pas qu'on écrive du code : l'arbre de production est passé de 0 à 7 CVE en un mois sans le moindre commit, donc sans que la CI ne tourne une seule fois
- **Dependabot** hebdomadaire, mises à jour **groupées** (une PR pour l'ensemble des mineures et correctifs, les majeures séparées) : plusieurs dizaines de PR par semaine ne se relisent pas, elles se ferment en masse
- **Prettier** + eslint-config-prettier (formatage)
- **Logging structuré** avec correlation IDs + intégration Sentry ; en production, une ligne JSON par évènement, niveaux `info` et `warn` compris

### Base de données
- **PostgreSQL** avec extensions :
  - `pgvector` pour la recherche sémantique
  - `unaccent` pour la recherche plein texte (index GIN, migration 028)
- **Row Level Security (RLS)** cloisonnée par SDIS (validateurs/admins limités à leur SDIS, super_admin transverse)
- **Triggers** automatiques (fonctions `SECURITY DEFINER` avec `search_path` fixé)
- **28 migrations** ordonnées (idempotentes)
- **Index composites** optimisés (status+validated_at, favorites, comments, attachments)
- **Storage privé** : bucket `rex-attachments` non public + RLS storage (accès via URLs signées)

---

## 🔒 Sécurité

- **Authentification** Supabase Auth (JWT)
- **Row Level Security** sur toutes les tables, **cloisonnée par SDIS**
- **Validation Zod** sur toutes les API (REX, commentaires, mentions plafonnées)
- **Politique de mot de passe forte** (12 caractères min + majuscule/minuscule/chiffre) à la création, au changement et à la réinitialisation (le login reste permissif pour ne pas verrouiller les comptes existants)
- **Vérification anti-compromission** des mots de passe (HaveIBeenPwned en k-anonymity, côté serveur, fail-open) à la création/au changement/à la réinitialisation
- **Inscription sur invitation uniquement** : pas d'auto-inscription. Token aléatoire (32 octets) dont seul le **hash SHA-256** est stocké, usage unique, expiration ; SDIS + rôle pré-assignés par l'invitation ; restriction secondaire par domaine email (`allowed_domains`). Tables gérées exclusivement via le rôle service (RLS verrouillée). **Email d'invitation** envoyé automatiquement si SMTP configuré (sinon le lien reste copiable côté admin)
- **Notifications** : insertion restreinte par RLS à son propre `user_id` ; les notifications cross-user (commentaire, mention, validation, rejet) passent par le client admin après contrôle d'autorisation
- **Assainissement du HTML côté serveur, à l'écriture et à la lecture** : DOMPurify + jsdom (`sanitize-server.ts`), une seule configuration (sans `style`, `rel=noopener` forcé). Il n'y a plus d'assainissement dans le navigateur : la fiche reçoit du HTML déjà propre. Un test vérifie que toute rubrique injectée en HTML figure dans la liste assainie
- **Filtres PostgREST échappés** (`lib/supabase/filters.ts`) : l'argument de `.or()` est une *expression* parsée (`,` sépare les conditions, `.` colonne/opérateur/valeur), pas une valeur — les termes de recherche y sont insérés entre guillemets et échappés, et les listes `.in()` sont filtrées sur la forme UUID
- **Insights IA cloisonnés par SDIS** : le corpus analysé se limite aux REX validés visibles par le SDIS de l'appelant, et la clé de cache inclut le `sdis_id`
- **Suppressions ordonnées base → storage** : la ligne est supprimée d'abord et le nombre de lignes affectées est vérifié (la RLS reste l'autorité) ; le purge des objets ne suit qu'en cas de confirmation — PostgREST ne signalant pas par une erreur un `DELETE` bloqué par la RLS
- **Headers de sécurité** : CSP, HSTS, X-Frame-Options, X-XSS-Protection, Referrer-Policy, Permissions-Policy
- **Rate limiting** — deux couches aux rôles distincts :
  - **Quotas par UTILISATEUR** dans les routes, appliqués après authentification (`limitByUser`) : Upload : 10/min, API : 60/min, Recherche : 30/min, IA : 10/min, PDF : 10/min, **Exports : 5/min**
  - **Garde-fou anti-flood** dans le middleware, par IP et avant tout travail : 1000 req/min (ajustable via `GLOBAL_RATE_LIMIT_PER_MINUTE`)
  - Les routes réellement anonymes (connexion, inscription, mot de passe oublié, invitation) restent limitées **par IP** (`limitByIp`, 5/min) — c'est l'effet recherché contre le bourrage d'identifiants
  - Pourquoi par utilisateur : un SDIS est une collectivité dont les agents sortent derrière **une même IP publique**. Un quota par IP y devient un quota par SDIS — quelques dizaines d'agents en usage normal déclenchent des 429 qui ressemblent à une panne, tandis qu'aucun compte n'est réellement plafonné (changer de réseau remet le compteur à zéro)
  - Couverture vérifiée **handler par handler** (48/48), pas par fichier : un GET non protégé se cachait derrière un POST protégé dans le même fichier
  - **Fail-closed** sur auth & IA si Redis est injoignable ; **Upstash obligatoire en production** (échec au boot sinon)
- **Optimiseur d'images épinglé au projet Supabase courant** (hostname dérivé de `NEXT_PUBLIC_SUPABASE_URL`) : un motif `*.supabase.co` autoriserait *tous* les projets Supabase existants, transformant `/_next/image` en proxy d'images ouvert
- **Uploads validés par leurs octets d'en-tête** (`file-signature.ts`) et non par le Content-Type déclaré, falsifiable : liste blanche de signatures, contrôlée avant toute mise en décodeur, puis c'est le type **vérifié** qui sert en aval
- **Entrées des modèles bornées et délimitées** (`ai-context.ts`) : les champs REX n'ont pas de borne haute (`TEXT` en base, uniquement des `.min()` côté Zod), et le limiteur de débit plafonne la *fréquence* des appels, jamais leur *coût*. Chaque champ est donc tronqué avant envoi, le corpus d'embedding est borné à la fenêtre du modèle (au-delà, l'API refuse la requête), et le contenu utilisateur est encadré par `<donnees_rex>` **avec neutralisation des chevrons à l'intérieur** — sans quoi il suffirait d'écrire la balise fermante pour sortir du bloc et faire passer la suite pour une consigne. Tokens consommés journalisés à chaque appel
- **Accessibilité (RGAA 4.1 / WCAG 2.1 AA)** : les 34 règles `jsx-a11y` du preset *recommended* sont en **`error`** — une régression échoue la CI — et un test calcule le contraste des badges, des liens et de l'indicateur de focus dans les deux thèmes. **Aucun audit de conformité n'a été mené : le service se déclare non conforme** (voir `/accessibilite`, qui liste les défauts connus). Parcours clavier complet et lecteur d'écran restent à vérifier par une personne
- **Permissions** vérifiées côté serveur (helpers réutilisables `requireUser`/`requireRole`/`isSdisAdmin`)
- **Admin cloisonné par SDIS** : `isSdisAdmin` impose qu'un admin n'agisse que sur les ressources de son SDIS (`super_admin` transverse), en miroir exact des policies RLS — sinon la couche applicative laisse passer une action que la base refusera ensuite en silence
- **Pièces jointes privées** : bucket non public, servies par **URLs signées** courtes (accès lié à la visibilité du REX)
- **Pas de fuite d'erreurs internes** : messages génériques au client, détails loggués en interne
- **Anonymisation PDF** côté serveur (email non fetché, full_name masqué)
- **Variables d'environnement** pour les secrets
- **Sentry** initialisé via `instrumentation.ts` / `instrumentation-client.ts`, sampling réduit en production (traces: 0.2, profiles: 0.1)

---

## ⚡ Performance

- **Requêtes parallélisées** (Promise.all sur page REX detail, PDF, dashboard)
- **Code-splitting** : Recharts (~200KB) et Tiptap (~150KB) lazy-loaded
- **Suspense + streaming** sur les composants async (RecentRex)
- **Cache API** : Cache-Control + stale-while-revalidate sur stats/charts
- **Cache données** : unstable_cache sur SDIS (1h) et tags (10min)
- **Export CSV streaming** avec ReadableStream + pagination par 500
- **Images optimisées** : Sharp compression WebP (-84%), thumbnails (-98%)
- **PDF optimisé** : timeout 60s, gardes taille, ETag cache, monitoring
- **React Compiler** activé (memoization automatique partielle)
- **useMemo/useCallback** ciblés sur les composants lourds (UsersTable, RexForm, RexDetail)
- **Bundle analyzer** configuré (`npm run analyze`)

---

## 📁 Structure du Projet

```
src/
├── app/
│   ├── (auth)/           # Pages authentification
│   │   ├── login/
│   │   └── register/
│   ├── (dashboard)/      # Pages protégées
│   │   ├── rex/
│   │   │   ├── [id]/     # Détail, édition, PDF
│   │   │   └── new/
│   │   ├── favorites/
│   │   ├── search/
│   │   ├── about/
│   │   ├── settings/
│   │   └── admin/
│   │       ├── users/
│   │       └── validation/
│   ├── accessibilite/    # Déclaration d'accessibilité (publique)
│   └── api/              # API Routes
│       ├── rex/          # CRUD, PDF, attachments, promote
│       ├── comments/
│       ├── notifications/
│       ├── search/
│       ├── dashboard/    # Stats, charts, contributors, export
│       ├── ai/
│       └── profile/      # Profil, avatar, password, export, delete
├── __tests__/            # Tests Jest
├── components/
│   ├── ui/               # Composants shadcn/ui + OptimizedImage
│   ├── layout/           # Header, Sidebar, MobileSidebar, Footer
│   ├── rex/              # Composants REX + ImageUpload + Tiptap
│   ├── comments/         # Système de commentaires
│   ├── dashboard/        # Dashboard, graphiques, KPIs
│   ├── favorites/        # Liste des favoris
│   ├── notifications/    # Cloche de notifications
│   ├── admin/            # Gestion utilisateurs
│   └── search/           # Recherche avancée
├── lib/
│   ├── supabase/         # Clients Supabase (user + admin) + middleware sécurité + filters.ts
│   ├── actions/          # Server Actions
│   ├── validators/       # Schémas Zod
│   ├── hooks/            # Hooks React (useUser, useRexList, useDashboard...)
│   ├── pdf/              # Template PDF @react-pdf/renderer
│   ├── api-auth.ts       # Gardes d'autorisation réutilisables (requireUser/requireRole)
│   ├── sanitize-server.ts # Assainissement HTML côté serveur (écriture et lecture, jsdom)
│   ├── sanitize-config.ts # Liste d'autorisation DOMPurify
│   ├── rex-detail-sections.ts # Rubriques affichées par la fiche, alignées sur le formulaire
│   ├── rex-form-errors.ts # Erreurs du formulaire, champ par champ
│   ├── rex-draft-storage.ts # Saisie conservée dans le navigateur
│   ├── comments.ts       # Fils, mentions, modération
│   ├── dashboard.ts      # Mise en forme des agrégats calculés en base
│   ├── accessibility-statement.ts # Faits de la déclaration d'accessibilité
│   ├── public-routes.ts  # Pages lisibles sans session
│   ├── storage.ts        # URLs signées + suppression pièces jointes (bucket privé)
│   ├── image-optimizer.ts # Sharp compression + thumbnails
│   ├── logger.ts         # Logging structuré + correlation IDs
│   ├── rate-limit.ts     # Rate limiters Upstash Redis (fail-closed auth/IA)
│   ├── notifications.ts  # Notification des validateurs à la soumission
│   ├── llm.ts            # Mistral (texte et embeddings), lazy init
│   └── ai-context.ts     # Troncature + délimitation anti-injection
├── types/                # Types TypeScript
scripts/                  # Contrôle de la feuille de styles compilée (postbuild)
supabase/
└── migrations/           # 28 scripts SQL (idempotents)
```

---

## 🚀 Installation

### Prérequis
- Node.js 20+
- Compte Supabase
- Clé API Mistral (optionnel — sans elle, l'analyse IA et la recherche par le sens sont indisponibles ; la recherche par mots-clés fonctionne)
- Compte Upstash Redis (**obligatoire en production** pour le rate limiting ; optionnel en dev — fallback mémoire)

### 1. Cloner le projet
```bash
git clone https://github.com/votre-username/retex360.git
cd retex360
npm install
```

### 2. Configuration
Créer un fichier `.env.local` :
```env
# Supabase
NEXT_PUBLIC_SUPABASE_URL=https://xxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJxxx
SUPABASE_SERVICE_ROLE_KEY=eyJxxx

# Mistral AI (analyses de REX, tendances, et embeddings de la recherche par le sens)
MISTRAL_API_KEY=xxx
# MISTRAL_MODEL=mistral-small-2603   # défaut ; mistral-medium-2604 si besoin

# Sentry (monitoring)
NEXT_PUBLIC_SENTRY_DSN=https://xxx@xxx.ingest.sentry.io/xxx
SENTRY_ORG=votre-org
SENTRY_PROJECT=retex360
SENTRY_AUTH_TOKEN=sntrys_xxx

# Upstash Redis (rate limiting production)
UPSTASH_REDIS_REST_URL=https://xxx.upstash.io
UPSTASH_REDIS_REST_TOKEN=xxx

# App
NEXT_PUBLIC_APP_URL=http://localhost:3000

# Adresse publiée dans la déclaration d'accessibilité (/accessibilite)
ACCESSIBILITY_CONTACT_EMAIL=accessibilite@exemple.fr
```

### 3. Base de données
Exécuter les migrations dans Supabase SQL Editor :
```sql
-- Dans l'ordre :
-- 1.  supabase/migrations/001_initial_schema.sql
-- 2.  supabase/migrations/002_semantic_search.sql
-- 3.  supabase/migrations/003_notifications.sql
-- 4.  supabase/migrations/004_dgscgc_fields.sql
-- 5.  supabase/migrations/005_key_figures.sql
-- 6.  supabase/migrations/006_timeline_prescriptions.sql
-- 7.  supabase/migrations/007_rejection_reason.sql
-- 8.  supabase/migrations/008_all_sdis.sql
-- 9.  supabase/migrations/009_performance_indexes.sql
-- 10. supabase/migrations/010_temoignages_site.sql
-- 11. supabase/migrations/011_ressources_numerotation.sql
-- 12. supabase/migrations/012_private_attachments_bucket.sql   -- rend le bucket privé + RLS storage
-- 13. supabase/migrations/013_rls_sdis_partitioning.sql        -- cloisonnement RLS par SDIS + search_path
-- 14. supabase/migrations/014_demo_readonly.sql                -- (OPTIONNEL) compte démo en lecture seule
-- 15. supabase/migrations/015_notifications_insert_lockdown.sql -- INSERT notifications restreint (déployer le code AVANT)
-- 16. supabase/migrations/016_invitations.sql                   -- inscription sur invitation + domaines autorisés
-- 17. supabase/migrations/017_subscriptions_super_admin.sql     -- abonnements + panel super_admin
-- 18. supabase/migrations/018_subscription_enforcement.sql      -- lecture seule si abonnement inactif (RESTRICTIVE)
-- 19. supabase/migrations/019_tenant_isolation_hardening.sql    -- durcissement isolation multi-tenant
-- 20. supabase/migrations/020_attachments_rls_fix.sql           -- policies UPDATE/DELETE manquantes sur rex_attachments
-- 21. supabase/migrations/021_comments_admin_moderation.sql     -- modération admin des commentaires (DELETE cloisonné SDIS)
-- 22. supabase/migrations/022_embeddings_mistral_1024.sql       -- embeddings mistral-embed (1024 dimensions)
-- 23. supabase/migrations/023_plans_types_annexes_d_e.sql       -- rubriques des plans types PEX et RETEX
-- 24. supabase/migrations/024_rex_write_guards.sql              -- garde-fous d'écriture (REX validé figé, email des profils masqué)
-- 25. supabase/migrations/025_demo_write_access.sql             -- (OPTIONNEL) lève le verrou de lecture seule du compte démo
-- 26. supabase/migrations/026_remise_en_etat.sql                -- rejet, numérotation, profils, pièces jointes, suppression
-- 27. supabase/migrations/027_compteurs_notifications.sql       -- compteurs de vues et de favoris, suppression des notifications
-- 28. supabase/migrations/028_agregats_recherche.sql            -- agrégats du tableau de bord, recherche plein texte indexée
```

> ⚠️ **Migration 028 — ordre de déploiement** : appliquez-la **avant** de
> déployer le code qui s'en sert. Sans elle, le tableau de bord et la recherche
> par mots-clés répondent par une erreur (affichée comme telle). Elle installe
> l'extension `unaccent`.

> ⚠️ **Migration 025** : elle rend le compte démo capable d'écrire. Ne
> l'appliquez qu'après avoir changé son mot de passe.

> ⚠️ **Migration 020 — obligatoire** : `rex_attachments` n'avait aucune policy
> permissive `UPDATE`/`DELETE`, et sa `WITH CHECK` d'INSERT rejetait les dépôts
> pas encore rattachés à un REX (`rex_id IS NULL`). La RLS refusait donc en
> silence le dépôt, le rattachement et la suppression des pièces jointes.
> Si votre base fonctionne aujourd'hui, c'est que des policies ont été ajoutées
> à la main hors migration : la 020 les remplace par un jeu explicite et
> versionné. Vérifiez ensuite un cycle complet dépôt → création de REX →
> suppression de pièce jointe.

> ⚠️ **Migration 015 — ordre de déploiement** : déployez d'abord le code (les
> routes insèrent désormais les notifications cross-user via le client admin),
> **puis** appliquez la 015. L'appliquer avant le déploiement casserait
> temporairement les notifications (la RLS bloquerait l'ancien code).

> ⚠️ Les migrations 012 et 013 sont des durcissements de sécurité : exécutez-les
> sur les déploiements existants. La 012 bascule le bucket `rex-attachments` en
> privé — vérifiez ensuite que l'affichage des pièces jointes et l'export PDF
> fonctionnent (URLs signées).

### 4. Lancer le serveur
```bash
npm run dev
```

Ouvrir [http://localhost:3000](http://localhost:3000)

### 5. Scripts disponibles
```bash
npm run dev          # Serveur de développement
npm run build        # Build production, suivi du contrôle de la feuille de styles (postbuild)
npm run lint         # ESLint
npm test             # Jest — tests unitaires
npm run test:watch   # Tests en mode watch
npm run test:coverage # Tests + couverture (seuils appliqués)
npm run test:rls     # Tests RLS sur Postgres réel (PGlite)
npm run format       # Prettier (formatage)
npm run format:check # Vérification formatage
npm run analyze      # Bundle analyzer
```

---

## 🛡️ Tests RLS

`npm run test:rls` applique **les vraies migrations du dépôt** à une base Postgres
neuve, puis vérifie les policies en se faisant passer pour chaque rôle de chaque
SDIS. Ce ne sont pas des règles recopiées : ce sont celles qui partiront en
production.

Le moteur est **PGlite** — PostgreSQL compilé en WebAssembly. Ni Docker, ni
service container : la suite tourne à l'identique en local et en CI.

```
supabase/test/bootstrap.sql   Surface Supabase absente d'un Postgres nu :
                              rôles anon/authenticated/service_role, schéma auth
                              (uid, jwt, users), schéma storage, domaine vector
supabase/test/grants.sql      Modèle Supabase : DML complet à `authenticated`,
                              la RLS seule tranche
supabase/test/seed.sql        Deux SDIS, tous les rôles, REX couvrant chaque
                              couple statut × visibilité
src/__tests__/rls/            Les suites (rex, rex_attachments, comments, profiles)
                              + la vérification du script de réconciliation
```

**Ce que ces tests attrapent et que rien d'autre n'attrapait.** PostgREST ne
signale pas par une erreur une écriture que la RLS réduit à 0 ligne : il renvoie
un succès vide. Un contrôle applicatif plus large que la policy produit donc un
refus *silencieux* — c'est l'origine commune des correctifs des lots 1, 2 et 6
(pièce jointe détruite mais ligne conservée, « REX supprimé » sans suppression,
modération admin sans effet). Chaque suite rejoue ces scénarios.

**Deux limites, assumées.** PGlite est en PostgreSQL 18 quand Supabase est en
15/17 — les mécanismes utilisés (RLS, policies RESTRICTIVE, `security_invoker`,
triggers, SECURITY DEFINER) sont stables entre ces versions. Et les migrations
002 et 022 ne sont pas appliquées, pgvector n'étant pas disponible : elles ne
contiennent aucune policy, et le harnais **échoue** si cela venait à changer.

---

## 🔧 Maintenance

### Réconciliation des pièces jointes

[`supabase/maintenance/reconcile_attachments.sql`](supabase/maintenance/reconcile_attachments.sql)
— à lancer **une fois** dans le SQL Editor sur les bases antérieures à la
migration 020.

Avant cette migration, la suppression d'une pièce jointe purgeait le fichier du
storage puis échouait silencieusement en base (aucune policy DELETE). Les lignes
correspondantes ont survécu à leur fichier : elles se manifestent par des
vignettes cassées et des URL signées en 404, et rien ne les nettoiera tout seul.

Le script rapproche `rex_attachments` de `storage.objects` et rapporte quatre
choses : la synthèse, les lignes fantômes (avec le REX et l'auteur, pour prévenir
avant d'effacer), les objets orphelins, et les vignettes manquantes. Les sections
1 à 4 sont en lecture seule ; le nettoyage est en section 5, à décommenter, et
archive dans `rex_attachments_phantom_backup` avant de supprimer.

Sa logique est vérifiée par `reconcile.rls.test.ts` sur un Postgres réel : les
vignettes existent dans le storage sans ligne en base, donc un rapprochement
naïf les compterait toutes comme orphelines.

> Ce script suppose **Supabase Storage**. Si `SCALEWAY_S3_*` est configuré en
> production, les objets sont chez Scaleway et `storage.objects` ne les connaît
> pas : le rapprochement doit alors se faire via l'API S3.

---

## 📡 API Routes

| Méthode | Route | Description |
|---------|-------|-------------|
| `GET` | `/api/rex` | Liste des REX (paginée, filtrée) |
| `POST` | `/api/rex` | Créer un REX |
| `GET` | `/api/rex/[id]` | Détail d'un REX |
| `GET` | `/api/rex/[id]/pdf` | Export PDF d'un REX (?anonymize=true) |
| `POST` | `/api/rex/[id]/promote` | Promouvoir un REX (Signalement→PEX→RETEX) |
| `PUT` | `/api/rex/[id]` | Modifier un REX |
| `DELETE` | `/api/rex/[id]` | Supprimer un REX |
| `GET` | `/api/rex/stats` | Statistiques des REX |
| `POST` | `/api/rex/[id]/favorite` | Ajouter aux favoris |
| `DELETE` | `/api/rex/[id]/favorite` | Retirer des favoris |
| `POST` | `/api/rex/attachments` | Upload pièce jointe (optimisée Sharp + WebP) |
| `DELETE` | `/api/rex/attachments/[id]` | Supprimer pièce jointe (+ thumbnail) |
| `POST` | `/api/admin/rex/[id]/validate` | Valider un REX (admin) |
| `POST` | `/api/admin/rex/[id]/reject` | Rejeter un REX (admin) |
| `GET` | `/api/dashboard/stats` | Statistiques dashboard (KPI) |
| `GET` | `/api/dashboard/charts` | Données graphiques (timeline, types, sévérité) |
| `GET` | `/api/dashboard/contributors` | Top contributeurs |
| `GET` | `/api/dashboard/export` | Export CSV streaming |
| `GET` | `/api/rex/[id]/comments` | Commentaires d'un REX |
| `POST` | `/api/rex/[id]/comments` | Ajouter un commentaire |
| `PUT` | `/api/comments/[id]` | Modifier un commentaire |
| `DELETE` | `/api/comments/[id]` | Supprimer un commentaire |
| `GET` | `/api/notifications` | Notifications utilisateur |
| `POST` | `/api/notifications` | Marquer comme lu |
| `POST` | `/api/search` | Recherche sémantique |
| `POST` | `/api/ai/analyze` | Analyse IA d'un REX |
| `PUT` | `/api/admin/users/role` | Modifier le rôle d'un utilisateur |
| `PUT` | `/api/profile` | Modifier son profil |
| `PUT` | `/api/profile/password` | Changer son mot de passe |
| `POST` | `/api/profile/avatar` | Upload d'avatar |
| `GET` | `/api/profile/export` | Export données personnelles (RGPD) |
| `DELETE` | `/api/profile/delete` | Supprimer son compte (RGPD) |

---

## 🌐 Déploiement Vercel

### 1. Connecter le repo GitHub
1. Aller sur [vercel.com](https://vercel.com)
2. Cliquer sur "Add New Project"
3. Importer le repository GitHub `retex360`

### 2. Configurer les variables d'environnement
Dans les settings du projet Vercel, ajouter :

| Variable | Description |
|----------|-------------|
| `NEXT_PUBLIC_SUPABASE_URL` | URL de votre projet Supabase |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Clé anonyme Supabase |
| `SUPABASE_SERVICE_ROLE_KEY` | Clé service role Supabase |
| `MISTRAL_API_KEY` | Clé API Mistral — génération de texte (optionnel) |
| `MISTRAL_MODEL` | Modèle de génération (défaut `mistral-small-2603`) |
| `ACCESSIBILITY_CONTACT_EMAIL` | Adresse publiée dans la déclaration d'accessibilité |
| `NEXT_PUBLIC_SENTRY_DSN` | DSN Sentry pour le monitoring |
| `SENTRY_ORG` | Organisation Sentry |
| `SENTRY_PROJECT` | Projet Sentry |
| `SENTRY_AUTH_TOKEN` | Token d'authentification Sentry |
| `NEXT_PUBLIC_APP_URL` | URL de production (ex: https://retex360.vercel.app) |
| `UPSTASH_REDIS_REST_URL` | URL Upstash Redis (rate limiting) |
| `UPSTASH_REDIS_REST_TOKEN` | Token Upstash Redis |

### 3. Déployer
Vercel déploiera automatiquement à chaque push sur `main`.

> ⚠️ Vercel **n'attend pas la CI** : un push sur `main` part en production même
> si elle échoue. Passez par une pull request et ne fusionnez qu'une CI verte,
> tant que le déploiement n'est pas conditionné aux contrôles.

Le cache disque de Turbopack est désactivé pour les compilations
(`next.config.ts`) : restauré d'un déploiement à l'autre, il a fait servir une
feuille de styles compilée depuis une ancienne version de `globals.css`. Le
contrôle `postbuild` fait échouer la compilation si cela se reproduisait.

Après un déploiement, vérifiez la production dans un navigateur : la CI ne
couvre aucun parcours de bout en bout.

### Configuration Supabase pour la production
Dans Supabase Dashboard > Authentication > URL Configuration :
- **Site URL** : `https://votre-app.vercel.app`
- **Redirect URLs** : `https://votre-app.vercel.app/**`

---

## 🇪🇺 Souveraineté / hébergement UE

Base de données Supabase en **région UE (Irlande)**. Deux briques périphériques
peuvent être basculées vers des services souverains :

### Monitoring : Sentry → GlitchTip (API-compatible)
Aucun changement de code. Pointez le DSN sur votre instance GlitchTip :
```env
NEXT_PUBLIC_SENTRY_DSN=https://<clé>@glitchtip.votre-domaine.fr/<projet>
SENTRY_URL=https://glitchtip.votre-domaine.fr   # pour l'upload des source maps au build
```
GlitchTip ne gère ni session replay ni profiling (non utilisés ici).

### Pièces jointes : Supabase Storage → Scaleway Object Storage
Le stockage bascule automatiquement sur Scaleway dès que les 5 variables
`SCALEWAY_S3_*` sont définies (sinon il reste sur Supabase). Le modèle de sécurité
est inchangé : bucket **privé** + **URLs signées** générées côté serveur.

1. Créer un bucket **privé** sur Scaleway (ex. `retex360-attachments`, région `fr-par`).
2. Définir les variables (voir `.env.example`) :
   `SCALEWAY_S3_ENDPOINT`, `SCALEWAY_S3_REGION`, `SCALEWAY_S3_BUCKET`,
   `SCALEWAY_S3_ACCESS_KEY`, `SCALEWAY_S3_SECRET_KEY`.
3. **Migrer les objets existants** depuis Supabase Storage (clés conservées à
   l'identique) :
   ```bash
   rclone copy supabase:rex-attachments scaleway:retex360-attachments/rex-attachments
   ```
4. Déployer. Les nouvelles URLs sont signées sur Scaleway ; `next.config.ts`
   autorise automatiquement l'hôte Scaleway pour `next/image`.

> Le bucket **avatars** reste sur Supabase (donnée peu sensible) — bascule possible
> ultérieurement sur le même modèle.

---

## 🔐 Compte Démo

Un compte démo **prêt pour la présentation** est disponible : il est pré-rempli
avec un jeu de données qui couvre toutes les fonctionnalités phares.

| Champ | Valeur |
|-------|--------|
| **Email** | `demo@retex360.fr` |
| **Mot de passe** | Communiqué sur demande — jamais publié dans ce dépôt |
| **Rôle** | Utilisateur (lecture seule) |
| **SDIS** | 06 — Alpes-Maritimes |

### Contenu de démonstration
Le seed [`supabase/seed_demo_complet.sql`](supabase/seed_demo_complet.sql) crée,
sous le compte démo :
- **3 RETEX complets** (incendie industriel, sauvetage-déblaiement, NRBC/TMD) avec
  chiffres clés, timeline chronologique, prescriptions, focus thématiques,
  témoignages, ressources et champs DGSCGC — idéal pour démontrer l'export PDF ;
- **1 PEX** et **1 Signalement** pour illustrer le workflow à 3 niveaux ;
- **commentaires + mention `@`**, **favoris** et **notifications** non lues.

### Mise en place
1. **Authentication > Users > Add user** : `demo@retex360.fr`, avec un mot de passe fort propre à
   votre instance (Auto Confirm ✓). Ne le publiez nulle part : ce dépôt est public.
2. Exécuter les migrations (voir section Installation).
3. Exécuter [`supabase/seed_demo_complet.sql`](supabase/seed_demo_complet.sql).
4. *(Recommandé si les identifiants sont publics)* Exécuter la migration
   [`014_demo_readonly.sql`](supabase/migrations/014_demo_readonly.sql) pour rendre
   le compte **réellement en lecture seule** (impossible de créer/modifier des
   REX, commentaires ou pièces jointes — la consultation reste totale).

> ⚠️ **Sans la migration 014**, un compte `user` peut techniquement créer des
> brouillons et commenter ; il n'a en revanche jamais accès aux fonctions
> d'administration ni de validation. Appliquez la 014 pour un compte démo public
> infalsifiable.

---

## 📈 Roadmap

### Terminé
- [x] Recherche avancée avec filtres
- [x] Notifications temps réel
- [x] Gestion des utilisateurs
- [x] Page À propos + Accessibilité
- [x] Page Paramètres utilisateur
- [x] Upload d'images optimisées (Sharp + WebP + thumbnails)
- [x] Monitoring Sentry + logging structuré
- [x] Rate limiting Redis Upstash (global + par route)
- [x] Validation Zod + DOMPurify XSS
- [x] Headers de sécurité (CSP, HSTS, X-Frame-Options...)
- [x] Tests Jest (unitaires + RLS sur Postgres réel) + seuil de couverture + CI GitHub Actions
- [x] Workflow DGSCGC à 3 niveaux (Signalement, PEX, RETEX)
- [x] Champs enrichis selon mémento DGSCGC
- [x] Export PDF professionnel avec images, infographies, anonymisation serveur
- [x] Chiffres clés, timeline chronologique, prescriptions catégorisées
- [x] Intelligence Artificielle (analyse, synthèse, suggestions, tags)
- [x] Export CSV streaming
- [x] Performance : lazy-loading, Suspense, cache API, bundle analyzer
- [x] Responsive mobile complet (popovers, tables, charts, touch targets)
- [x] Open Graph / Twitter Cards + SEO
- [x] Prettier + formatage automatique
- [x] Typographie Inter + JetBrains Mono
- [x] RGPD (export données, suppression compte, cookie consent)
- [x] **Audit de sécurité + durcissement** (juin 2026) :
  - [x] Sanitization HTML serveur au stockage (REX + commentaires)
  - [x] RLS cloisonnée par SDIS + `search_path` sur fonctions `SECURITY DEFINER`
  - [x] Bucket pièces jointes privé + URLs signées
  - [x] Rate limiting fail-closed (auth/IA) + Upstash obligatoire en prod
  - [x] Sentry réellement initialisé (instrumentation Next 16)
  - [x] Correction du changement de rôle admin (bypass RLS via service role)
  - [x] Helper d'autorisation `requireRole` + fin des fuites d'erreurs internes

- [x] Inscription sur invitation et domaines email autorisés par SDIS
- [x] Abonnements (plans, expiration, lecture seule) et panel super_admin
- [x] **Remise en état et mise à niveau** (novembre 2026, après audit) :
  - [x] Rejet, modification d'un REX, pages Paramètres et Utilisateurs réparés
  - [x] Fiche complète, visibilité affichée, validateurs notifiés
  - [x] Formulaire : erreurs par champ, saisie conservée, alerte de sortie
  - [x] Compteurs, commentaires, pièces jointes multiples, photos dans le PDF
  - [x] Agrégats du tableau de bord en SQL, recherche plein texte indexée
  - [x] Déclaration d'accessibilité publique

### Prochaines étapes
- [ ] Tests de bout en bout dans un navigateur (invitation, brouillon, soumission, validation et rejet, mot de passe oublié)
- [ ] Déploiement conditionné à une CI verte, et sonde de disponibilité externe
- [ ] Audit de conformité RGAA par un tiers
- [ ] Retrait d'une pièce jointe sur un REX déjà enregistré
- [ ] Guide d'onboarding interactif + documentation PDF
- [ ] Sous-domaines par SDIS (sdis06.retex360.fr)
- [ ] Application mobile (React Native)
- [ ] Intégration cartographique
- [ ] Statistiques avancées par SDIS
- [ ] Mode hors-ligne (PWA)

---

## 📄 Licence

Projet privé - Tous droits réservés

---

## 👥 Contributeurs

Développé pour les SDIS de France 🇫🇷
