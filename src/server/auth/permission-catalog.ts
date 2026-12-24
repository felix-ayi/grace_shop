export const SYSTEM_ROLES = [
  {
    key: "ADMINISTRATOR",
    label: "Administratrice",
    description: "Accès complet à la gestion de la boutique.",
  },
  {
    key: "MANAGER",
    label: "Responsable",
    description: "Gestion opérationnelle sans administration des comptes.",
  },
  {
    key: "EMPLOYEE",
    label: "Employé",
    description: "Ventes et consultation nécessaire à la caisse.",
  },
] as const;

export type SystemRoleKey = (typeof SYSTEM_ROLES)[number]["key"];

export const PERMISSION_CATALOG = [
  { key: "dashboard:read", description: "Consulter le tableau de bord autorisé." },
  { key: "dashboard:financial", description: "Consulter les indicateurs financiers." },
  { key: "products:read", description: "Consulter le catalogue et les prix de vente." },
  { key: "products:manage", description: "Créer, modifier et archiver les produits." },
  { key: "products:price:update", description: "Modifier les prix des produits." },
  { key: "products:cost:read", description: "Consulter coûts d’achat et marges." },
  { key: "stock:read", description: "Consulter disponibilité et état du stock." },
  { key: "stock:manage", description: "Enregistrer entrées et ajustements de stock." },
  { key: "sales:create", description: "Créer et encaisser une vente." },
  { key: "customers:read", description: "Consulter les fiches clients et les points fidélité." },
  { key: "customers:manage", description: "Créer et modifier les fiches clients." },
  { key: "sales:read:own", description: "Consulter ses propres opérations." },
  { key: "sales:read:all", description: "Consulter les opérations de la boutique." },
  { key: "sales:refund:request", description: "Demander un remboursement." },
  { key: "sales:refund:process", description: "Traiter un remboursement autorisé." },
  { key: "discount:apply", description: "Appliquer une remise dans les limites configurées." },
  { key: "expenses:read", description: "Consulter les dépenses." },
  { key: "expenses:create", description: "Enregistrer une dépense." },
  { key: "cash:close", description: "Clôturer et corriger une caisse autorisée." },
  { key: "cash:close:own", description: "Clôturer sa propre session de caisse." },
  { key: "reports:read:own", description: "Consulter ses rapports personnels." },
  { key: "reports:read:partial", description: "Consulter les rapports opérationnels." },
  { key: "reports:read:full", description: "Consulter les rapports complets." },
  { key: "notifications:read", description: "Consulter ses notifications." },
  { key: "users:manage", description: "Gérer les comptes et les rôles." },
  { key: "settings:manage", description: "Modifier les paramètres de la boutique." },
  { key: "audit:read", description: "Consulter le journal d’audit." },
] as const;

export type PermissionKey = (typeof PERMISSION_CATALOG)[number]["key"];

export const DEFAULT_ROLE_PERMISSIONS: Record<
  SystemRoleKey,
  readonly PermissionKey[]
> = {
  ADMINISTRATOR: PERMISSION_CATALOG.map(({ key }) => key),
  MANAGER: [
    "dashboard:read",
    "dashboard:financial",
    "products:read",
    "products:cost:read",
    "stock:read",
    "stock:manage",
    "sales:create",
    "customers:read",
    "customers:manage",
    "sales:read:all",
    "sales:refund:process",
    "discount:apply",
    "expenses:read",
    "expenses:create",
    "cash:close",
    "reports:read:partial",
    "notifications:read",
  ],
  EMPLOYEE: [
    "dashboard:read",
    "products:read",
    "stock:read",
    "sales:create",
    "customers:read",
    "sales:read:own",
    "sales:refund:request",
    "cash:close:own",
    "discount:apply",
    "reports:read:own",
    "notifications:read",
  ],
};

export function hasPermission(
  grantedPermissions: readonly string[],
  requiredPermission: PermissionKey,
): boolean {
  return grantedPermissions.includes(requiredPermission);
}
