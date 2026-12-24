-- CreateTable
CREATE TABLE "prospect_sends" (
    "id" TEXT NOT NULL,
    "prospectId" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "test" BOOLEAN NOT NULL,
    "ok" BOOLEAN NOT NULL,
    "error" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "prospect_sends_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "prospect_suppressions" (
    "emailHash" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "prospect_suppressions_pkey" PRIMARY KEY ("emailHash")
);

-- CreateIndex
CREATE INDEX "prospect_sends_test_ok_createdAt_idx" ON "prospect_sends"("test", "ok", "createdAt");

-- CreateIndex
CREATE INDEX "prospect_sends_prospectId_idx" ON "prospect_sends"("prospectId");

-- AddForeignKey
ALTER TABLE "prospect_sends" ADD CONSTRAINT "prospect_sends_prospectId_fkey" FOREIGN KEY ("prospectId") REFERENCES "prospects"("id") ON DELETE CASCADE ON UPDATE CASCADE;
