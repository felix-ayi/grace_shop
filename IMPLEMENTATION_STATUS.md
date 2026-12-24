# État d'implémentation — SMART BOUTIQUE

Branche de travail : `feature/stock-operations`

## Modules présents dans le code

- Catalogue : produits, catégories, recherche par nom/référence, archivage, historique des prix et permissions. Aucun champ ni parcours code-barres.
- Stock : entrées sans fournisseur, coût moyen pondéré, ajustements, pertes, endommagés, seuils d'alerte.
- Inventaire physique : comptage groupé, instantané du stock théorique, écart, mouvements et audit.
- Caisse / ventes : sessions, panier, paiement espèces uniquement, contrôle de stock, idempotence et reçu séquentiel.
- Reçus : page d'impression thermique et impression PDF par le navigateur.
- Retours : demande, approbation, remboursement en espèces, remise en stock et notification.
- Dépenses : catégories, montant, date et paiement en espèces.
- Sessions de caisse et clôture journalière : comptage, écart, correction motivée et verrouillage.
- Rapports : périodes, totaux, paiements, meilleurs produits, CSV compatible Excel et impression PDF.
- Administration : utilisateurs, rôles, activation/désactivation, réinitialisation des mots de passe et révocation des sessions.
- Paramètres : informations de boutique et limites de remise.
- Notifications, journal d'audit, PWA, en-têtes de sécurité et scripts de sauvegarde/restauration.
- Caisse hors connexion limitée : ventes mises en file locale (IndexedDB), isolées par compte, puis synchronisées au retour du réseau avec clé d’idempotence.

## Migrations ajoutées

- `20261223190000_refund_payment_method`
- `20261223193000_expense_payment_method`
- `20261223194000_employee_cash_close`
- `20261223200000_session_user_agent`
- `20261223201000_inventory_sessions`
- `20261223202000_daily_closing_refunds`

La migration initiale reste inchangée. Les migrations supplémentaires sont additives.

## Tests présents

- Validation des entrées et ajustements de stock.
- Validation des ventes et paiements mixtes.
- Validation des remboursements et du moyen de paiement.
- Validation des dépenses, clôtures, inventaires, comptes et paramètres.
- Tests de périodes du tableau de bord existant.
- Tests unitaires de la file hors connexion : isolation par utilisateur, ordre chronologique et classification des réponses à retenter ou à vérifier.
- Smoke tests HTTP avec contrôle des en-têtes de sécurité et des routes privées.

## Vérification technique

Le workflow GitHub Actions est configuré pour :
1. installer les dépendances sur Node 24 ;
2. valider et générer Prisma ;
3. appliquer toutes les migrations et exécuter le seed sur PostgreSQL 18 ;
4. exécuter TypeScript, ESLint et Vitest ;
5. produire le build ;
6. vérifier les vulnérabilités npm de niveau élevé ;
7. lancer le serveur de production et exécuter les smoke tests.

**État de validation :** les modules ont été ajoutés au dépôt, mais les résultats finaux de ce workflow et les essais métier sur base PostgreSQL ne sont pas encore confirmés. Ne pas considérer le projet comme prêt pour la production avant que tous les contrôles soient verts.

## Limites restantes

- Upload d'images local/S3 non intégré.
- Export CSV compatible Excel, pas XLSX natif.
- PDF via impression navigateur, pas de génération serveur.
- Les paiements TMoney/Flooz ne font pas partie de cette version ; les anciennes valeurs historiques restent conservées dans la base pour préserver les enregistrements existants.
- Le mode hors connexion ne couvre que la caisse déjà ouverte : le catalogue affiché reste utilisable dans l’onglet actif et les ventes sont mises en attente dans IndexedDB. Aucun reçu officiel ni mouvement de stock n’est créé avant validation serveur ; la date officielle est celle de cette validation.
- Les pages privées et réponses API ne sont pas mises en cache. Après fermeture/rechargement hors connexion, l’application affiche la page de secours ; il faut retrouver le réseau pour rouvrir la caisse et synchroniser.
- Les entrées/ajustements de stock, dépenses, remboursements, clôtures et rapports restent en ligne uniquement. Les ventes rejetées par le serveur (stock, caisse, droits ou session) sont bloquées pour vérification.
- Tests E2E Playwright, tests de concurrence prolongés, test de restauration isolé et captures responsive à compléter.
- Hébergement, domaine, HTTPS, supervision et sauvegardes externalisées non configurés.

## Décisions de périmètre

- Une seule boutique physique.
- Pas de code-barres, de paiements TMoney/Flooz ni de fidélisation client dans cette version. Les anciennes valeurs de paiement sont conservées uniquement pour la lecture des historiques.
- XOF et fuseau `Africa/Lome`.
- Pas de gestion des fournisseurs dans cette version ; les entrées de stock restent disponibles sans fournisseur.
