import { describe, expect, it } from "vitest";
import {
  categorySchema,
  productCreateSchema,
  productUpdateSchema,
} from "./catalog-validation";

describe("validation du catalogue", () => {
  it("valide la création minimale d’un produit", () => {
    const result = productCreateSchema.safeParse({
      name: "Eau 1,5 L",
      reference: "EAU-1500",
      barcode: "",
      description: "",
      imageUrl: "",
      purchasePrice: "500",
      salePrice: "750",
      quantity: "12",
      alertThreshold: "2",
      unit: "BOTTLE",
      categoryId: "11111111-1111-4111-8111-111111111111",
      isActive: true,
    });

    expect(result.success).toBe(true);
  });

  it("refuse un prix négatif", () => {
    const result = productCreateSchema.safeParse({
      name: "Produit",
      reference: "REF-1",
      purchasePrice: "-100",
      salePrice: "100",
      quantity: "1",
      alertThreshold: "0",
      unit: "PIECE",
      categoryId: "11111111-1111-4111-8111-111111111111",
    });

    expect(result.success).toBe(false);
  });

  it("n’autorise pas la modification de la quantité en catalogue", () => {
    const result = productUpdateSchema.safeParse({
      name: "Produit modifié",
      quantity: "100",
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect("quantity" in result.data).toBe(false);
    }
  });

  it("valide une couleur de catégorie", () => {
    expect(
      categorySchema.safeParse({
        name: "Boissons",
        colorHex: "#C9A227",
        sortOrder: 1,
        isActive: true,
      }).success,
    ).toBe(true);
  });
});
