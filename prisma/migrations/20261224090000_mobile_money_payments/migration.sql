CREATE TYPE "MobilePaymentStatus" AS ENUM ('PENDING', 'PAID', 'FAILED', 'EXPIRED', 'REVIEW_REQUIRED');

CREATE TABLE "MobilePaymentIntent" (
  "id" UUID NOT NULL,
  "identifier" VARCHAR(80) NOT NULL,
  "txReference" VARCHAR(120),
  "cashierId" UUID NOT NULL,
  "method" "PaymentMethod" NOT NULL,
  "amount" DECIMAL(14,0) NOT NULL,
  "phoneNumber" VARCHAR(32) NOT NULL,
  "checkoutPayload" JSONB NOT NULL,
  "status" "MobilePaymentStatus" NOT NULL DEFAULT 'PENDING',
  "paymentReference" VARCHAR(120),
  "completedSaleId" UUID,
  "expiresAt" TIMESTAMPTZ(3) NOT NULL,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "MobilePaymentIntent_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "MobilePaymentIntent_cashierId_fkey" FOREIGN KEY ("cashierId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "MobilePaymentIntent_identifier_key" ON "MobilePaymentIntent"("identifier");
CREATE UNIQUE INDEX "MobilePaymentIntent_txReference_key" ON "MobilePaymentIntent"("txReference");
CREATE UNIQUE INDEX "MobilePaymentIntent_completedSaleId_key" ON "MobilePaymentIntent"("completedSaleId");
CREATE INDEX "MobilePaymentIntent_cashierId_status_createdAt_idx" ON "MobilePaymentIntent"("cashierId", "status", "createdAt" DESC);
CREATE INDEX "MobilePaymentIntent_status_expiresAt_idx" ON "MobilePaymentIntent"("status", "expiresAt");
