-- CreateEnum
CREATE TYPE "ProspectStatus" AS ENUM ('NEW', 'QUEUED', 'SENT', 'REPLIED', 'CONVERTED', 'BOUNCED', 'UNSUBSCRIBED');

-- CreateTable
CREATE TABLE "place_index" (
    "sourceKey" TEXT NOT NULL,
    "sources" TEXT[],
    "name" TEXT NOT NULL,
    "cnpj" TEXT,
    "cpf" TEXT,
    "category" TEXT NOT NULL,
    "email" TEXT,
    "phone" TEXT,
    "social" TEXT,
    "website" TEXT,
    "address" TEXT,
    "neighborhood" TEXT,
    "city" TEXT,
    "lat" DOUBLE PRECISION NOT NULL,
    "lng" DOUBLE PRECISION NOT NULL,
    "confidence" DOUBLE PRECISION,

    CONSTRAINT "place_index_pkey" PRIMARY KEY ("sourceKey")
);

-- CreateTable
CREATE TABLE "prospects" (
    "id" TEXT NOT NULL,
    "sourceKey" TEXT NOT NULL,
    "sources" TEXT[],
    "name" TEXT NOT NULL,
    "cnpj" TEXT,
    "cpf" TEXT,
    "category" TEXT NOT NULL,
    "email" TEXT,
    "phone" TEXT,
    "social" TEXT,
    "website" TEXT,
    "address" TEXT,
    "neighborhood" TEXT,
    "city" TEXT,
    "lat" DOUBLE PRECISION NOT NULL,
    "lng" DOUBLE PRECISION NOT NULL,
    "confidence" DOUBLE PRECISION,
    "searchLabel" TEXT NOT NULL,
    "status" "ProspectStatus" NOT NULL DEFAULT 'NEW',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "prospects_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "place_index_lat_lng_idx" ON "place_index"("lat", "lng");

-- CreateIndex
CREATE INDEX "place_index_email_idx" ON "place_index"("email");

-- CreateIndex
CREATE UNIQUE INDEX "prospects_sourceKey_key" ON "prospects"("sourceKey");

-- CreateIndex
CREATE UNIQUE INDEX "prospects_email_key" ON "prospects"("email");

-- CreateIndex
CREATE INDEX "prospects_status_createdAt_idx" ON "prospects"("status", "createdAt");

-- CreateIndex
CREATE INDEX "prospects_phone_idx" ON "prospects"("phone");
