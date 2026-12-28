-- AlterTable
ALTER TABLE "biradaris" ADD COLUMN     "approvalLimit" BIGINT,
ADD COLUMN     "methods" JSONB NOT NULL DEFAULT '{}',
ADD COLUMN     "welfareVersion" INTEGER NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "funds" (
    "id" UUID NOT NULL,
    "tenant" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "balance" BIGINT NOT NULL DEFAULT 0,

    CONSTRAINT "funds_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "welfare_donations" (
    "id" UUID NOT NULL,
    "tenant" UUID NOT NULL,
    "fundId" UUID NOT NULL,
    "member" UUID,
    "external" TEXT NOT NULL DEFAULT '',
    "anonymous" BOOLEAN NOT NULL,
    "amount" BIGINT NOT NULL,
    "method" TEXT NOT NULL,
    "reference" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "created" TIMESTAMP(3) NOT NULL DEFAULT timezone('UTC'::text, CURRENT_TIMESTAMP),
    "verified" TIMESTAMP(3),

    CONSTRAINT "welfare_donations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "welfare_cases" (
    "id" UUID NOT NULL,
    "tenant" UUID NOT NULL,
    "fundId" UUID NOT NULL,
    "member" UUID NOT NULL,
    "direct" BOOLEAN NOT NULL,
    "amount" BIGINT NOT NULL,
    "reason" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "attachment" BYTEA,
    "filename" TEXT,
    "approvedBy" UUID,
    "decided" TIMESTAMP(3),
    "created" TIMESTAMP(3) NOT NULL DEFAULT timezone('UTC'::text, CURRENT_TIMESTAMP),

    CONSTRAINT "welfare_cases_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "welfare_payments" (
    "id" UUID NOT NULL,
    "tenant" UUID NOT NULL,
    "caseId" UUID NOT NULL,
    "amount" BIGINT NOT NULL,
    "method" TEXT NOT NULL,
    "reference" TEXT NOT NULL,
    "created" TIMESTAMP(3) NOT NULL DEFAULT timezone('UTC'::text, CURRENT_TIMESTAMP),

    CONSTRAINT "welfare_payments_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "funds_tenant_name_key" ON "funds"("tenant", "name");

-- CreateIndex
CREATE UNIQUE INDEX "funds_tenant_id_key" ON "funds"("tenant", "id");

-- CreateIndex
CREATE INDEX "welfare_donations_tenant_member_idx" ON "welfare_donations"("tenant", "member");

-- CreateIndex
CREATE INDEX "welfare_cases_tenant_member_idx" ON "welfare_cases"("tenant", "member");

-- CreateIndex
CREATE UNIQUE INDEX "welfare_cases_tenant_id_key" ON "welfare_cases"("tenant", "id");

-- CreateIndex
CREATE INDEX "welfare_payments_tenant_caseId_idx" ON "welfare_payments"("tenant", "caseId");

-- AddForeignKey
ALTER TABLE "funds" ADD CONSTRAINT "funds_tenant_fkey" FOREIGN KEY ("tenant") REFERENCES "biradaris"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "welfare_donations" ADD CONSTRAINT "welfare_donations_tenant_fundId_fkey" FOREIGN KEY ("tenant", "fundId") REFERENCES "funds"("tenant", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "welfare_cases" ADD CONSTRAINT "welfare_cases_tenant_fundId_fkey" FOREIGN KEY ("tenant", "fundId") REFERENCES "funds"("tenant", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "welfare_payments" ADD CONSTRAINT "welfare_payments_tenant_caseId_fkey" FOREIGN KEY ("tenant", "caseId") REFERENCES "welfare_cases"("tenant", "id") ON DELETE RESTRICT ON UPDATE CASCADE;


ALTER TABLE "funds" ADD CONSTRAINT "nonnegative_fund" CHECK (balance >= 0);
ALTER TABLE "biradaris" ADD CONSTRAINT "nonnegative_limit" CHECK ("approvalLimit" >= 0);
ALTER TABLE "welfare_donations" ADD CONSTRAINT "valid_donation" CHECK (
 amount > 0 AND status IN ('Pending','Verified','Rejected')
 AND (status = 'Verified') = (verified IS NOT NULL)
 AND (("member" IS NULL AND external <> '') OR ("member" IS NOT NULL AND external = ''))
);
ALTER TABLE "welfare_cases" ADD CONSTRAINT "valid_case" CHECK (
 amount > 0 AND status IN ('Pending','Approved','Rejected','Declined')
);
ALTER TABLE "welfare_payments" ADD CONSTRAINT "positive_payment" CHECK (amount > 0);
CREATE UNIQUE INDEX "fund_label" ON funds(tenant, lower(name));
CREATE UNIQUE INDEX "verified_transfer" ON welfare_donations(tenant, method, lower(reference))
 WHERE status = 'Verified' AND method <> 'Cash';
INSERT INTO "funds" (id, tenant, name)
SELECT gen_random_uuid(), b.id, f.label FROM biradaris b
 CROSS JOIN (VALUES ('Zakat'), ('Sadaqah'), ('General welfare')) AS f(label);
