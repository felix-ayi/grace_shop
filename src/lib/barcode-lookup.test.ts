import { describe, expect, it } from "vitest";
import { findProductByBarcode, normalizeBarcode } from "./barcode-lookup";

const products = [
  { id: "1", name: "Eau 1,5 L", barcode: "0612345678901", quantityOnHand: "12" },
  { id: "2", name: "Biscuit", barcode: "ABC-128", quantityOnHand: "0" },
  { id: "3", name: "Produit sans code", barcode: null, quantityOnHand: "4" },
];

describe("recherche par code-barres", () => {
  it("supprime uniquement les espaces autour du code", () => {
    expect(normalizeBarcode("  0612345678901\n")).toBe("0612345678901");
  });

  it("retrouve exactement un code EAN et préserve les zéros initiaux", () => {
    expect(findProductByBarcode(products, "0612345678901")?.id).toBe("1");
  });

  it("accepte les codes alphanumériques", () => {
    expect(findProductByBarcode(products, "ABC-128")?.name).toBe("Biscuit");
  });

  it("retourne null pour un code inconnu ou vide", () => {
    expect(findProductByBarcode(products, "999999")).toBeNull();
    expect(findProductByBarcode(products, "   ")).toBeNull();
  });

  it("ignore les produits sans code-barres", () => {
    expect(findProductByBarcode(products, "")).toBeNull();
    expect(findProductByBarcode(products, "Produit sans code")).toBeNull();
  });

  it("retrouve aussi un produit en rupture pour afficher un message explicite côté caisse", () => {
    const product = findProductByBarcode(products, "ABC-128");
    expect(product?.quantityOnHand).toBe("0");
  });
});
