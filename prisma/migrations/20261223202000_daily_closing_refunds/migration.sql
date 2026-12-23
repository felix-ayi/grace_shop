ALTER TABLE "DailyClosing" ADD COLUMN "refundTotal" DECIMAL(14,0) NOT NULL DEFAULT 0;
ALTER TABLE "DailyClosing" ADD CONSTRAINT "DailyClosing_refundTotal_check" CHECK ("refundTotal" >= 0);
