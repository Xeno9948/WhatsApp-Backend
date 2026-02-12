/*
  Warnings:

  - A unique constraint covering the columns `[api_key]` on the table `clients` will be added. If there are existing duplicate values, this will fail.

*/
-- AlterTable
ALTER TABLE "clients" ADD COLUMN     "api_key" VARCHAR(100);

-- AlterTable
ALTER TABLE "questionnaire_cache" ALTER COLUMN "expires_at" SET DEFAULT NOW() + INTERVAL '24 hours';

-- CreateIndex
CREATE UNIQUE INDEX "clients_api_key_key" ON "clients"("api_key");
