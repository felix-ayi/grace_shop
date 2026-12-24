import { describe, expect, it } from "vitest";
import {
  DEFAULT_ROLE_PERMISSIONS,
  PERMISSION_CATALOG,
  hasPermission,
} from "./permission-catalog";

describe("permissions par défaut", () => {
  it("réserve la gestion des comptes, prix et journaux à l’administratrice", () => {
    const manager = DEFAULT_ROLE_PERMISSIONS.MANAGER;
    const employee = DEFAULT_ROLE_PERMISSIONS.EMPLOYEE;

    expect(hasPermission(manager, "products:cost:read")).toBe(true);
    expect(hasPermission(manager, "users:manage")).toBe(false);
    expect(hasPermission(employee, "products:price:update")).toBe(false);
    expect(hasPermission(employee, "audit:read")).toBe(false);
  });

  it("autorise la caisse à l’employé sans lui exposer les rapports complets", () => {
    const employee = DEFAULT_ROLE_PERMISSIONS.EMPLOYEE;

    expect(hasPermission(employee, "sales:create")).toBe(true);
    expect(hasPermission(employee, "customers:read")).toBe(true);
    expect(hasPermission(employee, "customers:manage")).toBe(false);
    expect(hasPermission(employee, "sales:refund:request")).toBe(true);
    expect(hasPermission(employee, "sales:refund:process")).toBe(false);
    expect(hasPermission(employee, "reports:read:own")).toBe(true);
    expect(hasPermission(employee, "reports:read:full")).toBe(false);
  });

  it("accorde à l’administratrice uniquement des permissions cataloguées", () => {
    const admin = DEFAULT_ROLE_PERMISSIONS.ADMINISTRATOR;
    const catalogKeys = PERMISSION_CATALOG.map(({ key }) => key);

    expect(admin).toHaveLength(catalogKeys.length);
    expect(admin.every((key) => catalogKeys.includes(key))).toBe(true);
  });
});
