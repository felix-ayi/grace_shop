# SMART BOUTIQUE — LA GRÂCE SHOP

Application web de gestion commerciale destinée à une seule boutique physique : **LA GRÂCE SHOP**, à Lomé (Togo).

- Interface en français
- Devise : XOF (FCFA)
- Fuseau horaire : `Africa/Lome`
- Plusieurs comptes : administratrice, responsable et employés
- Stock centralisé pour la boutique
- La gestion des fournisseurs est volontairement hors périmètre de cette version. Les entrées de stock sont enregistrées directement, sans fournisseur.

> **État du projet :** les principaux modules commerciaux et administratifs sont maintenant présents dans la branche de travail. La validation automatisée sur PostgreSQL 18 et les vérifications finales restent nécessaires avant toute utilisation réelle. Ne pas déployer en production avant le passage complet de la CI et les essais métier.

## Fonctionnalités disponibles dans le code

| Module | Fonctionnalités |
|---|---|
| Tableau de bord | Indicateurs réels, périodes, graphiques et vues filtrées selon les permissions |
| Catalogue | Produits, catégories, recherche, archivage, historique des prix |
| Stock | Entrées sans fournisseur, coût moyen pondéré, ajustements, pertes, produits endommagés et alertes |
| Inventaire | Comptage physique groupé, comparaison théorique/réel, écarts tracés et corrections atomiques |
| Caisse / ventes | Panier, validation transactionnelle, contrôle du stock, paiements espèces/TMoney/Flooz et paiements mixtes ; rattachement facultatif d’un client |
| Reçus | Numérotation séquentielle, reçu consultable, impression thermique et impression vers PDF depuis le navigateur |
| Retours | Demande de remboursement, approbation par responsable, moyen de remboursement enregistré et remise en stock |
| Dépenses | Catégories, libellé, date, montant et moyen de paiement |
| Caisse journalière | Ouverture/fermeture de session, fond initial, espèces théoriques et comptage |
| Clôture journalière | Consolidation des ventes, paiements, dépenses et remboursements ; écart et correction motivée verrouillée |
| Rapports | Périodes, chiffre d’affaires, remboursements, dépenses, moyens de paiement, meilleurs produits, export CSV compatible Excel et impression PDF |
| Clients & fidélité | Fiches clients, recherche par nom/téléphone, cumul des achats, points fidélité et annulation proportionnelle des points lors des remboursements |\n| Équipe | Création de comptes, rôles, activation/désactivation, réinitialisation des mots de passe et révocation des sessions |
| Paramètres | Coordonnées boutique, pied de reçu et plafonds de remises |
| Notifications | Centre personnel, lecture et alertes de stock |
| Audit | Historique des opérations sensibles |
| PWA | Installation possible, ressources publiques mises en cache et écran hors connexion |
| Exploitation | Sauvegarde et restauration PostgreSQL |

Les paiements TMoney et Flooz sont enregistrés comme moyens de paiement déclarés par le caissier ; aucune connexion directe à une API de paiement mobile n'est incluse. Le mode hors connexion ne permet pas d'enregistrer une vente : les données privées et les API ne sont pas mises en cache.

## Stack technique

- Next.js App Router, React et TypeScript strict
- Tailwind CSS
- PostgreSQL 18
- Prisma ORM 7 et adaptateur PostgreSQL
- Argon2id, Zod et `decimal.js`
- Lucide, Recharts et Vitest

## Prérequis

- Node.js 24.15.0
- npm
- Docker Desktop avec moteur Linux actif

## Installation locale — Windows PowerShell

Depuis la racine du dépôt :

1. Créer le fichier d'environnement et renseigner les valeurs locales :

   ```powershell
   Copy-Item .env.example .env
   node -p "require('node:crypto').randomBytes(32).toString('base64url')"
   ```

   Copier la valeur générée dans `AUTH_SECRET`. Remplacer aussi les mots de passe d'exemple de la base et définir `APP_URL=http://localhost:3000`.

2. Démarrer PostgreSQL :

   ```powershell
   docker compose up -d db
   ```

3. Installer, migrer et initialiser les paramètres :

   ```powershell
   npm ci
   npm run db:validate
   npm run db:generate
   npm run db:deploy
   npm run db:seed
   npm run admin:create
   npm run dev
   ```

4. Ouvrir <http://localhost:3000>.

L'assistant `admin:create` demande le nom, l'identifiant et un mot de passe d'au moins 12 caractères. Aucun compte de démonstration ni mot de passe par défaut n'est créé. Il refuse de créer un second premier administrateur si un compte existe déjà.

### Aperçu local sans Docker

PGlite peut servir à l'aperçu et au développement sans Docker :

```powershell
npm install
npm run db:local
```

Dans un deuxième terminal :

```powershell
$env:DATABASE_URL = "postgresql://postgres:postgres@127.0.0.1:55432/postgres"
npm run db:validate
npm run db:generate
npm run db:deploy
npm run db:seed
npm run admin:create
npm run dev
```

La base WASM est stockée dans `.local-db/`, ignorée par Git. Elle ne remplace pas PostgreSQL natif pour les essais de concurrence et de verrouillage.

## Rôles et sécurité

- **Administratrice :** accès complet, comptes, paramètres, audit et clôtures.
- **Responsable :** gestion opérationnelle, stock, ventes, dépenses, rapports opérationnels, remboursements et clôtures.
- **Employé :** ventes, consultation de ses opérations, demande de remboursement et fermeture de sa propre session de caisse.

Les permissions sont vérifiées côté serveur pour chaque page et route API. Le masquage d'un bouton n'est jamais la seule protection.

- Mots de passe hachés avec Argon2id.
- Sessions opaques ; seul le hash du jeton est stocké en base.
- Cookie HttpOnly, SameSite=Lax et Secure en HTTPS.
- Limitation des tentatives de connexion.
- Vérification de l'origine des requêtes mutantes.
- Contrôle de stock et vente exécutés dans des transactions sérialisables avec verrouillage des produits.
- Idempotence de la validation de vente.
- Journal d'audit des opérations sensibles.
- En-têtes CSP, HSTS en production, anti-framing et politiques de permissions.
- Les sessions privées, ventes et données API ne sont jamais mises en cache par le service worker.

## Données et règles métier

- Montants XOF : `Decimal(14,0)`.\n- Fidélité : 1 point par tranche complète de 1 000 FCFA dépensés ; les points sont crédités après encaissement et repris au prorata des remboursements validés. Le client est facultatif à la caisse. La conversion des points en remises ou cadeaux n’est pas encore activée.
- Quantités : `Decimal(14,3)`.
- Les lignes de vente conservent le nom, la référence, le prix et le coût au moment de la vente.
- Les paiements mixtes sont plusieurs lignes de paiement.
- Les mouvements de stock sont positifs en quantité ; leur direction est déterminée par le type et les soldes avant/après.
- Les remises sont contrôlées par permission et plafonds configurés.
- Les clôtures journalières sont verrouillées après validation ; une correction autorisée exige un motif et laisse une trace d'audit.
- Les réceptions de stock ne contiennent aucun fournisseur.

## Commandes utiles

| Commande | Utilité |
|---|---|
| `npm run dev` | Serveur de développement |
| `npm run build` | Build de production |
| `npm run start` | Serveur de production local |
| `npm run typecheck` | Vérification TypeScript |
| `npm run lint` | ESLint |
| `npm test` | Tests unitaires Vitest |
| `npm run smoke` | Smoke test HTTP, serveur déjà démarré |
| `npm run db:validate` | Validation Prisma |
| `npm run db:generate` | Génération du client Prisma |
| `npm run db:deploy` | Application des migrations |
| `npm run db:seed` | Paramètres et catégories initiales |
| `npm run admin:create` | Création du premier administrateur |
| `npm run db:studio` | Prisma Studio |
| `npm run db:backup` | Sauvegarde PostgreSQL dans `backups/` |
| `npm run db:restore -- backups/fichier.dump` | Restauration interactive après confirmation |

**Attention :** la restauration remplace les objets de la base de données cible. Vérifier le fichier et la base avant de confirmer. Les sauvegardes sont ignorées par Git.

## Vérifications attendues avant production

```powershell
npm run db:validate
npm run db:generate
npm run db:deploy
npm run db:seed
npm run typecheck
npm run lint
npm test
npm run build
npm audit --audit-level=high
```

Le workflow GitHub Actions exécute ces contrôles sur PostgreSQL 18, puis démarre le serveur de production pour les smoke tests HTTP. Les essais manuels doivent encore couvrir les parcours complets par rôle, les reçus sur imprimante thermique, les écrans 360/390/820/1280/1440 px et les scénarios de concurrence.

## Limites connues

- L'upload d'images de produits local/S3 n'est pas encore intégré ; le catalogue conserve une URL d'image.
- Les rapports sont exportés en CSV compatible Excel, pas encore en classeur XLSX natif.
- L'impression PDF repose sur la fonction d'impression du navigateur ; aucune génération PDF serveur n'est configurée.
- TMoney et Flooz sont des moyens de paiement saisis par le caissier, sans intégration de paiement externe.
- Le service hors connexion affiche une page de secours ; aucune vente hors ligne n'est enregistrée ou synchronisée.
- Les tests E2E Playwright, les tests de concurrence prolongés et les essais de restauration sur environnement isolé restent à compléter.
- Le déploiement public, le nom de domaine, HTTPS, la stratégie de sauvegarde externalisée et la supervision ne sont pas configurés.

Ne pas utiliser les données réelles de la boutique avant validation complète des migrations, tests, sauvegardes et procédures de restauration.
