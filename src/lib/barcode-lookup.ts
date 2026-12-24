export type BarcodeLookupProduct = {
  barcode: string | null;
};

export function normalizeBarcode(value: string): string {
  return value.trim();
}

export function findProductByBarcode<T extends BarcodeLookupProduct>(
  products: readonly T[],
  value: string,
): T | null {
  const barcode = normalizeBarcode(value);
  if (!barcode) return null;
  return products.find((product) => product.barcode !== null && normalizeBarcode(product.barcode) === barcode) ?? null;
}
