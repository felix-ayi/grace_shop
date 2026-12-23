# SMART BOUTIQUE — repères de développement

## Stack

- Next.js App Router, React, TypeScript strict, Tailwind CSS 4
- PostgreSQL via Docker Compose et Prisma 7
- Zod pour valider aux frontières client/serveur
- `decimal.js` pour l’arithmétique financière
- Lucide pour les icônes

## Conventions

- Toute interface destinée aux utilisateurs est en français.
- Une seule boutique ; monnaie XOF affichée sans décimales ; fuseau `Africa/Lome`.
- Composants d’interface minces ; règles métier centralisées dans
  `src/server/services` ; contrôles d’accès sur le serveur.
- Les accès SQL utilisent `src/server/db.ts` exclusivement côté serveur.
- L’authentification utilise Argon2id, des sessions opaques révocables en base,
  un cookie `HttpOnly`/`SameSite=Lax` et une vérification d’origine pour les
  mutations de connexion.
- Les permissions effectives proviennent de `RolePermission` en base ; les
  rôles initiaux et leurs droits sont définis dans
  `src/server/auth/permission-catalog.ts`. Refuser par défaut.
- Le premier compte se crée avec `npm run admin:create`; aucun compte ni secret
  par défaut. Exiger un mot de passe d’au moins 12 caractères.
- Éviter les nombres flottants pour les montants et figer prix/coût sur les
  lignes de vente.
- Les montants XOF sont `Decimal(14,0)` et les quantités `Decimal(14,3)`.
- Les règles d’intégrité SQL non exprimables dans le schéma (notamment les
  contraintes `CHECK`) sont conservées dans les migrations personnalisées.
- Ne jamais afficher des chiffres de démonstration comme des données réelles.
- Les valeurs commerciales par défaut viennent de la configuration demandée ;
  ne pas inventer d’adresse ou d’autres coordonnées.

## Design tokens

Définis dans `src/app/globals.css` : marine `--navy`, accent or `--gold`, fond
`--page`, surfaces `--surface` et `--surface-secondary`, bordure `--border`,
texte `--text` / `--text-muted`, et états `--ok`, `--warn`, `--danger`,
`--info`. Les couleurs doivent rester dans les variables ; garder un focus
visible, respecter `prefers-reduced-motion` et éviter tout débordement mobile.

## Sécurité

- Aucun secret, `.env`, mot de passe par défaut ou donnée réelle dans Git.
- Refuser l’accès par défaut ; chaque action et route vérifie les permissions
  côté serveur.
- Ne jamais supprimer une vente validée ; annuler/rembourser par écritures
  traçables.
- Protéger les opérations de stock et de caisse dans des transactions
  atomiques ; utiliser l’idempotence pour les mutations de vente.
- Les journaux n’incluent ni mot de passe ni contenu sensible.
- Aucune vente hors ligne avant synchronisation sécurisée.

## Commandes

- `npm run dev` — développement
- `npm run typecheck` — TypeScript
- `npm run lint` — ESLint
- `npm run build` — build production
- `docker compose up -d db` — PostgreSQL local
- `npm run db:generate`, `npm run db:migrate`, `npm run db:deploy`
- `npm run admin:create` — création interactive et unique du premier compte
- `npm test` — tests unitaires ciblés

Le schéma Prisma est dans `prisma/schema.prisma`; `prisma.config.ts` charge la
configuration depuis l’environnement. Le client généré est ignoré par Git et
doit être régénéré avec `npm run db:generate`. Les migrations contiennent des
contraintes SQL personnalisées à préserver. Relire ce fichier avant toute phase
fonctionnelle majeure et le mettre à jour avec les conventions réelles du
projet.
