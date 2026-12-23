CREATE TABLE "InventorySession" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "createdById" UUID NOT NULL,
    "reason" VARCHAR(500) NOT NULL,
    "countedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "InventorySession_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "InventoryItem" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "inventorySessionId" UUID NOT NULL,
    "productId" UUID NOT NULL,
    "systemQuantity" DECIMAL(14,3) NOT NULL,
    "countedQuantity" DECIMAL(14,3) NOT NULL,
    "variance" DECIMAL(14,3) NOT NULL,
    CONSTRAINT "InventoryItem_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "InventoryItem_countedQuantity_check" CHECK ("countedQuantity" >= 0),
    CONSTRAINT "InventoryItem_variance_check" CHECK ("variance" = "countedQuantity" - "systemQuantity")
);

CREATE UNIQUE INDEX "InventoryItem_inventorySessionId_productId_key" ON "InventoryItem"("inventorySessionId", "productId");
CREATE INDEX "InventorySession_countedAt_idx" ON "InventorySession"("countedAt" DESC);
CREATE INDEX "InventorySession_createdById_countedAt_idx" ON "InventorySession"("createdById", "countedAt" DESC);
CREATE INDEX "InventoryItem_productId_inventorySessionId_idx" ON "InventoryItem"("productId", "inventorySessionId");

ALTER TABLE "InventorySession" ADD CONSTRAINT "InventorySession_createdById_fkey"
FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "InventoryItem" ADD CONSTRAINT "InventoryItem_inventorySessionId_fkey"
FOREIGN KEY ("inventorySessionId") REFERENCES "InventorySession"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "InventoryItem" ADD CONSTRAINT "InventoryItem_productId_fkey"
FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
