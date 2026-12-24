CREATE TYPE "LoyaltyEntryType" AS ENUM ('EARN', 'REFUND_REVERSAL', 'MANUAL_ADJUSTMENT');
CREATE TABLE "Customer" ("id" UUID NOT NULL,"fullName" VARCHAR(160) NOT NULL,"phone" VARCHAR(32) NOT NULL,"email" VARCHAR(160),"notes" VARCHAR(500),"pointsBalance" INTEGER NOT NULL DEFAULT 0,"totalSpent" DECIMAL(14,0) NOT NULL DEFAULT 0,"createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,"updatedAt" TIMESTAMPTZ(3) NOT NULL,CONSTRAINT "Customer_pkey" PRIMARY KEY ("id"));
CREATE UNIQUE INDEX "Customer_phone_key" ON "Customer"("phone");
CREATE INDEX "Customer_fullName_idx" ON "Customer"("fullName");
CREATE INDEX "Customer_createdAt_idx" ON "Customer"("createdAt" DESC);
CREATE TABLE "LoyaltyEntry" ("id" UUID NOT NULL,"customerId" UUID NOT NULL,"saleId" UUID,"refundId" UUID,"type" "LoyaltyEntryType" NOT NULL,"points" INTEGER NOT NULL,"description" VARCHAR(240) NOT NULL,"createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,CONSTRAINT "LoyaltyEntry_pkey" PRIMARY KEY ("id"),CONSTRAINT "LoyaltyEntry_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE RESTRICT ON UPDATE CASCADE,CONSTRAINT "LoyaltyEntry_saleId_fkey" FOREIGN KEY ("saleId") REFERENCES "Sale"("id") ON DELETE RESTRICT ON UPDATE CASCADE);
CREATE UNIQUE INDEX "LoyaltyEntry_refundId_key" ON "LoyaltyEntry"("refundId");
CREATE UNIQUE INDEX "LoyaltyEntry_saleId_type_key" ON "LoyaltyEntry"("saleId","type");
CREATE INDEX "LoyaltyEntry_customerId_createdAt_idx" ON "LoyaltyEntry"("customerId","createdAt" DESC);
ALTER TABLE "Sale" ADD COLUMN "customerId" UUID, ADD COLUMN "pointsAwarded" INTEGER NOT NULL DEFAULT 0, ADD COLUMN "pointsReversed" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Sale" ADD CONSTRAINT "Sale_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
CREATE INDEX "Sale_customerId_createdAt_idx" ON "Sale"("customerId","createdAt" DESC);

INSERT INTO "Permission" ("id","key","description","createdAt") VALUES
  (gen_random_uuid(),'customers:read','Consulter les fiches clients et les points fidélité.',CURRENT_TIMESTAMP),
  (gen_random_uuid(),'customers:manage','Créer et modifier les fiches clients.',CURRENT_TIMESTAMP)
ON CONFLICT ("key") DO NOTHING;
INSERT INTO "RolePermission" ("roleId","permissionId")
SELECT r."id", p."id" FROM "Role" r CROSS JOIN "Permission" p
WHERE p."key"='customers:read' AND r."key" IN ('ADMINISTRATOR','MANAGER','EMPLOYEE')
ON CONFLICT ("roleId","permissionId") DO NOTHING;
INSERT INTO "RolePermission" ("roleId","permissionId")
SELECT r."id", p."id" FROM "Role" r CROSS JOIN "Permission" p
WHERE p."key"='customers:manage' AND r."key" IN ('ADMINISTRATOR','MANAGER')
ON CONFLICT ("roleId","permissionId") DO NOTHING;
