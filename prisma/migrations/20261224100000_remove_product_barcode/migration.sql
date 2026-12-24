-- Le champ code-barres est retiré du catalogue.
ALTER TABLE "Product" DROP COLUMN IF EXISTS "barcode";
