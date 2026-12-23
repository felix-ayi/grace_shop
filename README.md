# SMART BOUTIQUE — LA GRÂCE SHOP

Application de gestion commerciale en cours de construction pour LA GRÂCE SHOP,
à Lomé (Togo). Interface en français, devise XOF et fuseau horaire
`Africa/Lome`.

> **État actuel : fondation, authentification, tableau de bord, catalogue et première tranche du module stock.**
> Une base PostgreSQL WASM locale PGlite permet de tester l’interface et la
> migration initiale. La migration et la connexion de base y ont été vérifiées,
> mais le CRUD du catalogue et les tests sur un serveur PostgreSQL natif restent
> à valider. Le module stock dispose désormais d’une première interface et d’API,
> qui restent à valider sur PostgreSQL natif. Les ventes, rapports, clôtures et
> notifications restent à construire. Ne pas utiliser en production.

## Stack

- Next.js App Router, React, TypeScript strict et Tailwind CSS
- PostgreSQL local via Docker Compose
- Prisma ORM 7 avec adaptateur PostgreSQL
- Argon2id, Zod, `decimal.js`, Lucide, Recharts et Vitest

## Prérequis

- Node.js 24.15.0 (version vérifiée avec les dépendances de l’outil)
- npm
- Docker Desktop (pour PostgreSQL)

Les dépendances du workspace ont été installées avec Node 24 et npm 11.

## Démarrage local

### Sans Docker (aperçu et développement local)

Le projet inclut PGlite, une version WebAssembly de PostgreSQL, pour tester
l’application sans Docker ni connexion au service PostgreSQL Windows existant.
Cette base locale est conservée dans `.local-db/`, écoute uniquement sur
`127.0.0.1:55432` et n’est pas destinée à la production ni aux tests de
concurrence PostgreSQL complets.

1. Installer les dépendances, puis démarrer PGlite dans un premier terminal :

   ```powershell
   npm install
   npm run db:local
   ```

2. Dans un deuxième terminal, configurer `DATABASE_URL` à
   `postgresql://postgres:postgres@127.0.0.1:55432/postgres`, puis préparer
   la base :

   ```powershell
   $env:DATABASE_URL = "postgresql://postgres:postgres@127.0.0.1:55432/postgres"
   npm run db:generate
   npm run db:deploy
   npm run db:seed
   npm run admin:create
   npm run dev
   ```

La commande `admin:create` demande interactivement les identifiants ; aucun
compte de démonstration ni mot de passe n’est préinstallé. Les fichiers de la
base persistante restent ignorés par Git.

### Avec Docker Compose (PostgreSQL natif de développement)

1. Copier `.env.example` vers `.env`, remplacer le mot de passe local
   d’exemple et générer un secret d’authentification :

   ```powershell
   Copy-Item .env.example .env
   node -p "require('node:crypto').randomBytes(32).toString('base64url')"
   ```

   Copier la sortie dans `AUTH_SECRET`. En production, définir `APP_URL` en
   HTTPS et fournir un secret aléatoire distinct.
2. Démarrer PostgreSQL :

   ```powershell
   docker compose up -d db
   ```

3. Installer les dépendances, appliquer le schéma initial, puis démarrer :

   ```powershell
   npm install
   npm run db:generate
   npm run db:migrate
   npm run db:seed
   npm run admin:create
   npm run dev
   ```

   L’assistant `admin:create` demande le nom, l’identifiant et un mot de passe
   d’au moins 12 caractères sans afficher celui-ci. Il refuse de créer un
   compte si un utilisateur existe déjà. Ouvrir <http://localhost:3000>.

La base PostgreSQL écoute uniquement sur l’interface locale. Le schéma métier
initial est défini dans `prisma/schema.prisma`. Après démarrage de PostgreSQL,
générer le client puis appliquer les migrations avec `npm run db:generate` et
`npm run db:migrate`. `npm run db:seed` insère uniquement les paramètres de
boutique et les catégories initiales ; aucun compte ni produit fictif n’est
créé.

## Conventions de données

- Montants financiers : `Decimal(14,0)` pour XOF ; quantités : `Decimal(14,3)`.
- Les lignes de vente conservent les noms, références, prix et coûts au moment
  de la vente ; une modification ultérieure du produit ne réécrit pas l’historique.
- Les paiements mixtes sont plusieurs lignes `Payment` (espèces, TMoney, Flooz).
- L’idempotence des ventes, les sessions stockées sous forme de hash, les
  permissions explicites et les mouvements de stock traçables sont prévus dans
  le schéma.
- La migration initiale ajoute des contraintes SQL `CHECK` aux montants,
  quantités et soldes. Elles sont personnalisées et doivent rester présentes
  dans l’historique des migrations.

## Scripts disponibles

- `npm run dev` : serveur de développement
- `npm run typecheck` : vérification TypeScript
- `npm run lint` : ESLint
- `npm test` : tests unitaires
- `npm run smoke` : smoke test HTTP (serveur déjà lancé)
- `npm run build` : build de production
- `npm run db:generate` : génération Prisma (après création du schéma)
- `npm run db:validate` : validation du schéma
- `npm run db:migrate` : migration locale (après création du schéma)
- `npm run db:deploy` : application des migrations déployées
- `npm run db:studio` : interface Prisma Studio (après création du schéma)
- `GET/POST /api/stock` : consultation, entrées et ajustements de stock (session et permissions requises)
- `/app/stock` : suivi des quantités et mouvements
- `npm run db:seed` : configuration minimale de boutique et catégories

## Authentification et permissions

- Les mots de passe sont hachés avec Argon2id ; aucun identifiant ou mot de
  passe par défaut n’est fourni.
- Les sessions utilisent un jeton aléatoire en cookie `HttpOnly`,
  `SameSite=Lax`, et seul son hash est conservé dans PostgreSQL. La déconnexion
  révoque la session côté serveur.
- La limitation est de cinq essais par compte sur une fenêtre de 15 minutes.
  Les comptes inconnus partagent un seau distinct afin de limiter la création
  de clés de limitation arbitraires. Les messages d’échec ne révèlent pas si
  l’identifiant existe.
- Les contrôles de permission lisent les droits associés au rôle en base ;
  les pages et routes ne doivent jamais se fier au seul masquage d’un bouton.
- Les remises employé sont désactivées par défaut et restent limitées par les
  paramètres de la boutique ; les plafonds employé/responsable sont initialisés
  à 0 % jusqu’à leur configuration.
- `.env` est ignoré par Git ; `.env.example` ne contient que des valeurs de
  remplacement.
- La base doit être migrée et testée avant tout usage. La réinitialisation de
  mot de passe, la gestion des appareils/sessions et les autres modules
  commerciaux ne sont pas encore disponibles.

## Tableau de bord

- Les indicateurs et graphiques sont alimentés par les agrégations PostgreSQL
  et ne contiennent pas de valeurs de démonstration.
- Les périodes proposées sont aujourd’hui, hier, 7 jours, mois en cours, mois
  précédent et une plage personnalisée. Les bornes suivent `Africa/Lome`.
- Les indicateurs financiers, dépenses, équipe, alertes de stock et journal
  d’audit sont filtrés selon les permissions effectives en base.
- Le tableau de bord n’a pas encore été exécuté avec une base migrée ; son
  intégration aux données réelles doit être validée avant toute utilisation.

## Catalogue produits

- Recherche partielle insensible aux accents, filtre par catégorie, état,
  tri et bascule grille/liste.
- Prix d’achat, marge et coût visibles uniquement avec la permission
  `products:cost:read`.
- Création, modification, archivage et catégories libres protégés par
  `products:manage`, avec historique des prix et journal d’audit.
- Les quantités initiales créent un mouvement de réception traçable.
  La quantité du stock n’est modifiée depuis le catalogue que par les modules
  de stock futurs.

## Vérification

```powershell
npm run typecheck
npm run lint
npm test
npm run build
npm audit --audit-level=high
```

Les tests de base de données et de concurrence nécessitent le PostgreSQL local.
- Le port PostgreSQL est lié à `127.0.0.1`; ne pas exposer directement la base
  sur Internet.

## Déploiement

Le déploiement n’est pas encore préparé. Il faudra définir les secrets de
production, appliquer les migrations sur une base dédiée, configurer les
en-têtes de sécurité et cookies HTTPS, puis tester sauvegarde et restauration
avant l’ouverture aux utilisateurs.
