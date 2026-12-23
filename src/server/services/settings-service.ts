import "server-only";
import { prisma } from "@/server/db";
import type { AuthenticatedUser } from "@/server/auth/session";
import { shopSettingsSchema } from "@/lib/settings-validation";

export async function getShopSettings() {
  const settings = await prisma.shopSettings.findUnique({ where: { id: "singleton" } });
  if (!settings) throw new Error("Les paramètres de la boutique ne sont pas initialisés.");
  return {
    name: settings.name, phone: settings.phone, address: settings.address ?? "",
    receiptFooter: settings.receiptFooter ?? "", currency: settings.currency,
    timeZone: settings.timeZone, allowEmployeeDiscounts: settings.allowEmployeeDiscounts,
    employeeDiscountLimitPercent: settings.employeeDiscountLimitPercent.toString(),
    managerDiscountLimitPercent: settings.managerDiscountLimitPercent.toString(),
  };
}
export async function updateShopSettings(actor: AuthenticatedUser, input: unknown) {
  const parsed = shopSettingsSchema.safeParse(input);
  if (!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? "Paramètres invalides.");
  return prisma.$transaction(async (tx) => {
    const before = await tx.shopSettings.findUnique({ where: { id: "singleton" } });
    if (!before) throw new Error("Les paramètres de la boutique ne sont pas initialisés.");
    const updated = await tx.shopSettings.update({
      where: { id: "singleton" },
      data: {
        name: parsed.data.name,
        phone: parsed.data.phone,
        address: parsed.data.address || null,
        receiptFooter: parsed.data.receiptFooter || null,
        allowEmployeeDiscounts: parsed.data.allowEmployeeDiscounts,
        employeeDiscountLimitPercent: parsed.data.employeeDiscountLimitPercent,
        managerDiscountLimitPercent: parsed.data.managerDiscountLimitPercent,
      },
    });
    await tx.auditLog.create({
      data: {
        actorId: actor.id, action: "SHOP_SETTINGS_UPDATED", entityType: "ShopSettings", entityId: "singleton",
        beforeState: { name: before.name, phone: before.phone, address: before.address, receiptFooter: before.receiptFooter, allowEmployeeDiscounts: before.allowEmployeeDiscounts, employeeDiscountLimitPercent: before.employeeDiscountLimitPercent.toString(), managerDiscountLimitPercent: before.managerDiscountLimitPercent.toString() },
        afterState: { name: updated.name, phone: updated.phone, address: updated.address, receiptFooter: updated.receiptFooter, allowEmployeeDiscounts: updated.allowEmployeeDiscounts, employeeDiscountLimitPercent: updated.employeeDiscountLimitPercent.toString(), managerDiscountLimitPercent: updated.managerDiscountLimitPercent.toString() },
      },
    });
    return { success: true };
  });
}
