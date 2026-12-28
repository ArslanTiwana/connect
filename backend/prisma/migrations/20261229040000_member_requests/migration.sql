-- CreateTable
CREATE TABLE "member_requests" (
    "id" UUID NOT NULL,
    "tenant" UUID NOT NULL,
    "sender" UUID NOT NULL,
    "kind" TEXT NOT NULL,
    "target" UUID,
    "topic" TEXT NOT NULL DEFAULT '',
    "details" TEXT NOT NULL DEFAULT '',
    "president" UUID,
    "anonymous" BOOLEAN NOT NULL DEFAULT false,
    "version" INTEGER NOT NULL DEFAULT 1,
    "created" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "member_requests_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "member_requests_tenant_sender_idx" ON "member_requests"("tenant", "sender");

-- CreateIndex
CREATE INDEX "member_requests_tenant_president_created_idx" ON "member_requests"("tenant", "president", "created");

-- AddForeignKey
ALTER TABLE "member_requests" ADD CONSTRAINT "member_requests_tenant_sender_fkey" FOREIGN KEY ("tenant", "sender") REFERENCES "member_accounts"("tenant", "personId") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "member_requests" ADD CONSTRAINT request_shape CHECK (
  "version" > 0 AND length("details") <= 2500 AND length("topic") <= 120 AND
  CASE
    WHEN "kind" IN ('Add','Correct','Event') THEN "target" IS NOT NULL AND "president" IS NULL AND NOT "anonymous" AND trim("topic") <> '' AND trim("details") <> ''
    WHEN "kind" = 'Complaint' THEN "target" IS NULL AND "topic" = '' AND trim("details") <> ''
    WHEN "kind" = 'Deactivate' THEN "target" IS NULL AND "president" IS NULL AND NOT "anonymous" AND "topic" = ''
    ELSE false
  END
);
CREATE UNIQUE INDEX "single_deactivation" ON "member_requests" ("tenant","sender") WHERE kind='Deactivate';
