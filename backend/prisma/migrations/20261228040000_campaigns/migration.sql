-- CreateTable
CREATE TABLE "campaigns" (
    "id" UUID NOT NULL,
    "tenant" UUID NOT NULL,
    "organizer" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "purpose" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "recipient" TEXT NOT NULL,
    "instructions" TEXT NOT NULL,
    "target" BIGINT,
    "deadline" TEXT NOT NULL,
    "everyone" BOOLEAN NOT NULL,
    "individuals" UUID[] NOT NULL,
    "branches" UUID[] NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'Pending',
    "version" INTEGER NOT NULL DEFAULT 0,
    "reviewer" UUID,
    "unused" BIGINT NOT NULL DEFAULT 0,
    "closed" TIMESTAMP(3),
    "created" TIMESTAMP(3) NOT NULL DEFAULT timezone('UTC'::text, CURRENT_TIMESTAMP),

    CONSTRAINT "campaigns_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "campaign_gifts" (
    "id" UUID NOT NULL,
    "tenant" UUID NOT NULL,
    "campaignId" UUID NOT NULL,
    "member" UUID,
    "external" TEXT NOT NULL DEFAULT '',
    "manual" BOOLEAN NOT NULL,
    "amount" BIGINT NOT NULL,
    "anonymous" BOOLEAN NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'Pending',
    "decided" TIMESTAMP(3),
    "created" TIMESTAMP(3) NOT NULL DEFAULT timezone('UTC'::text, CURRENT_TIMESTAMP),

    CONSTRAINT "campaign_gifts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "campaign_comments" (
    "id" UUID NOT NULL,
    "tenant" UUID NOT NULL,
    "campaignId" UUID NOT NULL,
    "author" UUID NOT NULL,
    "body" TEXT NOT NULL,
    "created" TIMESTAMP(3) NOT NULL DEFAULT timezone('UTC'::text, CURRENT_TIMESTAMP),

    CONSTRAINT "campaign_comments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "campaign_refunds" (
    "id" UUID NOT NULL,
    "tenant" UUID NOT NULL,
    "campaignId" UUID NOT NULL,
    "giftId" UUID NOT NULL,
    "contributed" BIGINT NOT NULL,
    "amount" BIGINT NOT NULL,
    "paid" TIMESTAMP(3),
    "recordedBy" UUID,
    "reference" TEXT NOT NULL DEFAULT '',

    CONSTRAINT "campaign_refunds_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "campaigns_tenant_status_created_idx" ON "campaigns"("tenant", "status", "created");

-- CreateIndex
CREATE UNIQUE INDEX "campaigns_tenant_id_key" ON "campaigns"("tenant", "id");

-- CreateIndex
CREATE INDEX "campaign_gifts_tenant_campaignId_status_idx" ON "campaign_gifts"("tenant", "campaignId", "status");

-- CreateIndex
CREATE INDEX "campaign_gifts_tenant_member_idx" ON "campaign_gifts"("tenant", "member");

-- CreateIndex
CREATE INDEX "campaign_comments_tenant_campaignId_created_idx" ON "campaign_comments"("tenant", "campaignId", "created");

-- CreateIndex
CREATE UNIQUE INDEX "campaign_refunds_tenant_campaignId_giftId_key" ON "campaign_refunds"("tenant", "campaignId", "giftId");

-- AddForeignKey
ALTER TABLE "campaigns" ADD CONSTRAINT "campaigns_tenant_fkey" FOREIGN KEY ("tenant") REFERENCES "biradaris"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "campaign_gifts" ADD CONSTRAINT "campaign_gifts_tenant_campaignId_fkey" FOREIGN KEY ("tenant", "campaignId") REFERENCES "campaigns"("tenant", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "campaign_comments" ADD CONSTRAINT "campaign_comments_tenant_campaignId_fkey" FOREIGN KEY ("tenant", "campaignId") REFERENCES "campaigns"("tenant", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "campaign_refunds" ADD CONSTRAINT "campaign_refunds_tenant_campaignId_fkey" FOREIGN KEY ("tenant", "campaignId") REFERENCES "campaigns"("tenant", "id") ON DELETE RESTRICT ON UPDATE CASCADE;


ALTER TABLE "campaigns" ADD CONSTRAINT "campaign_sanity" CHECK (
  (target IS NULL OR target > 0) AND unused >= 0 AND
  status IN ('Pending','Open','Rejected','Closed','Cancelled') AND
  (status IN ('Closed','Cancelled')) = (closed IS NOT NULL) AND
  (everyone = (cardinality(individuals)+cardinality(branches)=0))
);
ALTER TABLE "campaign_gifts" ADD CONSTRAINT "pledge_sanity" CHECK (
  amount > 0 AND status IN ('Pending','Accepted','Declined') AND
  (status='Pending') = (decided IS NULL) AND
  ((member IS NOT NULL AND external='') OR (member IS NULL AND manual AND external<>''))
);
ALTER TABLE "campaign_gifts" ADD CONSTRAINT "gift_scope" UNIQUE (tenant,"campaignId",id);
ALTER TABLE "campaign_refunds" ADD CONSTRAINT "refund_source" FOREIGN KEY (tenant,"campaignId","giftId") REFERENCES campaign_gifts (tenant,"campaignId",id);
ALTER TABLE "campaign_refunds" ADD CONSTRAINT "refund_sanity" CHECK (
  amount > 0 AND amount <= contributed AND
  ((paid IS NULL AND "recordedBy" IS NULL AND reference='') OR
   (paid IS NOT NULL AND "recordedBy" IS NOT NULL AND reference<>''))
);
