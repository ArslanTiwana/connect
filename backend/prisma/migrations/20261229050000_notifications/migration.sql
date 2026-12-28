-- AlterTable
ALTER TABLE "member_accounts" ADD COLUMN     "notifyCampaigns" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "notifyCustom" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "notifyElections" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "notifyInbox" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "notifyPush" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "notifyRequests" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "notifyWelfare" BOOLEAN NOT NULL DEFAULT true;

-- AlterTable
ALTER TABLE "event_notices" ADD COLUMN     "inApp" BOOLEAN NOT NULL DEFAULT true;

-- AlterTable
ALTER TABLE "feed_notices" ADD COLUMN     "inApp" BOOLEAN NOT NULL DEFAULT true;

-- CreateTable
CREATE TABLE "notifications" (
    "id" UUID NOT NULL,
    "tenant" UUID NOT NULL,
    "member" UUID NOT NULL,
    "batch" UUID NOT NULL,
    "category" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "resource" UUID,
    "title" TEXT,
    "message" TEXT,
    "due" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "until" TIMESTAMPTZ(3) NOT NULL,
    "read" BOOLEAN NOT NULL DEFAULT false,
    "pushed" BOOLEAN NOT NULL DEFAULT false,
    "inApp" BOOLEAN NOT NULL DEFAULT true,
    "attempts" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "notifications_tenant_member_due_idx" ON "notifications"("tenant", "member", "due");

-- CreateIndex
CREATE INDEX "notifications_batch_pushed_due_idx" ON "notifications"("batch", "pushed", "due");

-- CreateIndex
CREATE INDEX "notifications_due_idx" ON "notifications"("due");

-- CreateIndex
CREATE UNIQUE INDEX "notifications_batch_member_key" ON "notifications"("batch", "member");

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_tenant_member_fkey" FOREIGN KEY ("tenant", "member") REFERENCES "member_accounts"("tenant", "personId") ON DELETE CASCADE ON UPDATE CASCADE;

