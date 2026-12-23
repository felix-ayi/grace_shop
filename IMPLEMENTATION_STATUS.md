# État d’implémentation — SMART BOUTIQUE

## Phase actuelle : catalogue produits

### Réalisé

- Écran catalogue `/app/products` en grille ou liste, avec recherche partielle,
  filtres catégorie/état/tri, états vides et chargement.
- Création et modification des produits, prix d’achat/vente, référence,
  code-barres, unité, seuil d’alerte, description, URL d’image et catégorie.
- Archivage logique des produits et gestion des catégories avec couleur,
  icône, ordre et état actif.
- Quantité initiale tracée par un `StockReceipt` et un mouvement `RECEIPT`.
- Historique `PriceHistory` lors d’un changement de prix, audit des créations,
  modifications, prix et catégories.
- Prix d’achat masqués aux employés ; modifications réservées aux rôles ayant
  `products:manage`.
- Routes API catalogues avec contrôle Origin, authentification, permissions,
  erreurs françaises et gestion des doublons.

### Fichiers principaux

- `src/app/app/products/page.tsx`
- `src/app/app/catalog-client.tsx`
- `src/app/api/catalog/products/route.ts`
- `src/app/api/catalog/products/[id]/route.ts`
- `src/app/api/catalog/categories/route.ts`
- `src/app/api/catalog/categories/[id]/route.ts`
- `src/server/services/catalog-service.ts`
- `src/lib/catalog-validation.ts`
- `src/lib/catalog-validation.test.ts`

### Vérifications

- `npm run typecheck` : réussi.
- `npm run lint` : réussi.
- `npm test` : 4 fichiers et 14 tests réussis.
- `npm run db:generate` et `npm run db:validate` : réussis.
- `npm run build` : réussi ; les routes du catalogue sont générées.
- Smoke HTTP : accueil, connexion, `/app`, `/app/products` et refus Origin
  vérifiés en production locale.
- `git diff --check` : réussi.
- Docker natif indisponible. Pour débloquer l’aperçu sans toucher au service
  PostgreSQL Windows existant, un PostgreSQL WASM PGlite persistant a été lancé
  sur `127.0.0.1:55432`; ses données restent dans `.local-db/` (ignoré par Git).
- Migration initiale et seed de configuration/catégories appliqués sur PGlite.
- Compte `admin-test` créé pour l’aperçu local ; connexion vérifiée et pages
  `/app` et `/app/products` ont répondu HTTP 200 avec sa session.
- Le CRUD complet du catalogue, les mouvements concurrents et le comportement
  PostgreSQL natif restent à valider ; PGlite ne remplace pas PostgreSQL de
  production.

### Risques restants

- Les URLs d’image sont acceptées après validation d’URL, mais l’upload local/S3
  n’est pas encore implémenté.
- Les tests de concurrence réelle restent bloqués en attente de Docker ou d’un
  PostgreSQL natif dédié ; ne pas utiliser le service préexistant.
- Le stock n’est pas encore modifiable depuis un module dédié ; le catalogue
  ne permet volontairement pas de changer directement la quantité après création.

## Phase précédente : tableau de bord

### Réalisé

- Écran de tableau de bord relié aux agrégations serveur : chiffre d’affaires
  net, transactions, articles vendus, dépenses, résultat estimé et valeur du
  stock lorsque l’utilisateur y est autorisé.
- Comparaison avec la période précédente et filtres aujourd’hui, hier, 7 jours,
  mois en cours, mois précédent ou dates personnalisées, sur le fuseau
  `Africa/Lome`.
- Graphiques de ventes, catégories, paiements, meilleurs produits et employés,
  ainsi que transactions récentes, alertes de stock et journal d’audit selon
  les permissions. Les valeurs sont exclusivement issues de la base.
- États sans activité, chargement, erreur de filtre et vues adaptées aux petits
  écrans ; montant XOF formaté sans décimales.
- Requêtes de tableau de bord filtrées côté serveur par les permissions
  effectives et, pour les employés, par leurs propres ventes.

### Fichiers principaux de cette phase

- `src/app/app/page.tsx`, `src/app/app/dashboard-period-filter.tsx`
- `src/app/app/dashboard-charts.tsx`, `src/app/globals.css`
- `src/server/services/dashboard-service.ts`
- `src/server/services/dashboard-period.ts`,
  `src/server/services/dashboard-period.test.ts`
- `src/lib/format.ts`
- `prisma/schema.prisma`,
  `prisma/migrations/20261223165000_initial_schema/migration.sql`
- `README.md`

### Vérifications et preuves

- `npm run db:generate` et `npm run db:validate` : réussis avec une URL
  PostgreSQL factice, sans connexion à une base.
- `npm run typecheck` : réussi.
- `npm run lint` : réussi.
- `npm test` : 3 fichiers et 10 tests réussis, dont les tests de périodes.
- `npm run build` : réussi ; `/app` est généré en rendu partiel dynamique.
- `npm audit --audit-level=high` : 0 vulnérabilité.
- `npm run smoke` : 4 contrôles HTTP réussis (accueil, connexion, redirection
  privée sans session, refus d’un POST sans origine autorisée).
- Contraste calculé sur 16 paires de jetons clair/sombre : tous au-dessus de
  4,5:1. Les couleurs hexadécimales restent dans les variables CSS.
- `git diff --check` : réussi. Le workspace conserve les changements non
  commités des phases précédentes et de celle-ci.
- Depuis l’ajout de PGlite pour l’aperçu, la migration initiale et le seed ont
  aussi été appliqués sur une instance WASM locale isolée ; connexion
  authentifiée et rendu à vide de `/app` ont été confirmés. Cela ne valide pas
  la concurrence ni les migrations sur le serveur PostgreSQL natif.

### Risques restants et limites

- Docker Desktop n’est pas disponible. La migration, le seed, les agrégations
  et les accès par rôle n’ont donc pas été exécutés contre PostgreSQL. Le
  serveur PostgreSQL préexistant sur la machine n’a pas été utilisé.
- Pas de compte de test ni de données commerciales : les captures responsive
  et l’inspection visuelle avec une session authentifiée restent à faire.
- Le tableau de bord ne remplace pas les modules produits, stock, caisse,
  dépenses, clôture, notifications et gestion des utilisateurs ; l’application
  n’est pas prête pour la production.
- La liste de transactions et les graphiques restent une première vue
  opérationnelle ; aucun lien vers un module non implémenté n’est affiché.

### Questions ouvertes

- Aucune décision produit bloquante pour cette étape. Recommandation :
  appliquer les migrations sur une base Docker locale dédiée dès que Docker
  est disponible, puis vérifier les mêmes agrégations avec des données de test.

## Phase précédente : authentification et permissions serveur

### Réalisé

- Connexion par identifiant et mot de passe avec Argon2id, réponses d’échec
  génériques et limitation à cinq tentatives sur 15 minutes.
- Sessions opaques de 256 bits ; seul le hash SHA-256 est stocké en base.
  Cookie HttpOnly, SameSite=Lax et Secure si `APP_URL` est en HTTPS.
- Vérification de l’en-tête Origin sur connexion/déconnexion ; fermeture de
  session révoquée côté serveur ; middleware optimiste complété par vérification
  en base sur chaque page protégée.
- Catalogue de permissions et rôles initiaux alignés sur la matrice demandée.
  Le DAL expose des garde-fous distincts pour pages et API.
- Assistant CLI interactif pour le premier compte, sans identifiant par défaut,
  mot de passe masqué et création transactionnelle protégée contre deux
  initialisations concurrentes.
- Écran de connexion et espace privé responsive, sans chiffres commerciaux
  fictifs.
- Paramètres de limitation des remises employé (désactivées par défaut) dans
  le schéma.
- Tests unitaires de validation des identifiants et de la matrice des rôles.

### Fichiers principaux

- `prisma/schema.prisma`, `prisma.config.ts`, `prisma/seed.ts`
- `prisma/migrations/20261223165000_initial_schema/migration.sql`
- `prisma/migrations/migration_lock.toml`
- `src/app/page.tsx`, `src/app/login/page.tsx`, `src/app/app/page.tsx`
- `src/app/api/auth/login/route.ts`, `src/app/api/auth/logout/route.ts`
- `src/server/auth/`, `src/server/db.ts`, `src/proxy.ts`
- `scripts/admin-create.ts`, `src/lib/auth-validation.ts`
- `package.json`, `package-lock.json`, `.gitignore`
- `.env.example`, `docker-compose.yml`, `README.md`, `CLAUDE.md`

### Vérifications et limites

- `npm run db:generate` et `npm run db:validate` : réussis après les ajouts
  `LoginThrottle` et limites de remises.
- `npm run typecheck` : réussi.
- `npm run lint` : réussi.
- `npm test` : 2 fichiers, 6 tests réussis.
- `npm run build` : réussi ; `/login` et `/app` utilisent des frontières
  `Suspense` adaptées au mode Cache Components de Next.js.
- `npm audit --audit-level=high` : 0 vulnérabilité après mise à jour de Vitest.
- `npm run smoke` sur le serveur de production local : 4 contrôles réussis
  (accueil, formulaire, protection de `/app`, refus d’un POST sans origine).
- `git diff --check` : réussi. Le dépôt contient des changements non commités
  de la fondation et de cette phase ; aucun commit n’a été créé.
- Migration non appliquée : le moteur Docker Desktop ne répond pas. Le service
  PostgreSQL 18 préexistant sur la machine n’a pas été utilisé, afin de ne pas
  toucher à une base étrangère au projet.
- Le seed n’a pas été exécuté ; la migration n’a pas été testée sur base vierge
  ni avec données existantes.
- Les flux d’authentification attendent une base disponible pour leur test
  d’intégration réel. La réinitialisation de mot de passe, l’interface de
  révocation de sessions par appareil, la gestion des employés et les services
  métier restent à faire.
- Le smoke test couvre l’accueil, le formulaire, le refus d’accès privé sans
  cookie et le rejet d’une requête de connexion sans origine.
- L’application n’est pas prête pour la production : modules commerciaux,
  protections/en-têtes production, sauvegarde/restauration et déploiement
  restent à faire.
- Capture responsive visuelle non effectuée dans cette phase ; l’aperçu
  intégré avait précédemment redirigé l’URL vers Dev Tunnels.

## Prochaine étape

Poursuivre avec les mouvements de stock : entrées sans fournisseur, sorties
liées aux ventes et retours, inventaires, seuils d’alerte et corrections
justifiées avec transactions atomiques. Dès que Docker sera disponible,
appliquer la migration sur une base vierge, exécuter le seed, créer un compte
de test et vérifier en intégration les parcours catalogue, stock et permissions.


## Module stock — première livraison sur la branche `feature/stock-operations`

### Réalisé dans cette branche

- Écran `/app/stock` : état des références, seuils, ruptures et historique récent.
- Entrées de stock sans fournisseur, avec motif, coût unitaire en FCFA et mouvement traçable.
- Mise à jour du coût d’achat moyen pondéré à chaque réception.
- Ajustements d’inventaire, pertes et produits endommagés, avec motif obligatoire et contrôle du stock négatif.
- Transactions sérialisables, verrouillage de la ligne produit et reprise limitée des conflits Prisma P2034.
- API protégée par les permissions `stock:read` et `stock:manage`.
- Coûts d’achat et coûts des mouvements masqués aux comptes sans permission `products:cost:read`.
- Tests unitaires de validation des entrées et ajustements.

### À vérifier avant de considérer le module validé

- Exécuter typecheck, lint, tests et build dans un environnement Node 24 avec les dépendances installées.
- Exécuter les tests d’intégration sur PostgreSQL natif, notamment les entrées simultanées et les ajustements concurrents.
- Compléter les inventaires physiques avec comptage par lots et clôture d’inventaire ; le présent écran ne couvre pas encore ce workflow.
- Ajouter la pagination et les filtres avancés de l’historique des mouvements.

> Cette livraison est une première tranche fonctionnelle du stock. Elle ne constitue pas une validation de production.
