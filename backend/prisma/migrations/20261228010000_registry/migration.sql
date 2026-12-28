-- AlterTable
ALTER TABLE "biradaris" ADD COLUMN     "disabled" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "logo" TEXT,
ADD COLUMN     "policy" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "setupHash" TEXT,
ADD COLUMN     "setupUntil" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "administrators" (
    "id" UUID NOT NULL,
    "tenant" UUID NOT NULL,
    "username" TEXT NOT NULL,
    "password" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "owner" BOOLEAN NOT NULL DEFAULT false,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "rights" TEXT[],
    "otp" TEXT,
    "lastStep" BIGINT,

    CONSTRAINT "administrators_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "admin_sessions" (
    "digest" TEXT NOT NULL,
    "adminId" UUID NOT NULL,
    "expires" TIMESTAMP(3) NOT NULL,
    "pendingOtp" TEXT,

    CONSTRAINT "admin_sessions_pkey" PRIMARY KEY ("digest")
);

-- CreateTable
CREATE TABLE "login_windows" (
    "key" TEXT NOT NULL,
    "count" INTEGER NOT NULL DEFAULT 1,
    "expires" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "login_windows_pkey" PRIMARY KEY ("key")
);

-- CreateTable
CREATE TABLE "people" (
    "id" UUID NOT NULL,
    "tenant" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "gender" TEXT NOT NULL,
    "born" TEXT NOT NULL,
    "deceased" BOOLEAN NOT NULL,
    "died" TEXT NOT NULL,
    "bio" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "address" TEXT NOT NULL,
    "education" TEXT NOT NULL,
    "occupation" TEXT NOT NULL,
    "founder" BOOLEAN NOT NULL,
    "visible" BOOLEAN NOT NULL,
    "extra" TEXT[],
    "contact" JSONB NOT NULL,
    "archived" BOOLEAN NOT NULL DEFAULT false,
    "updated" TIMESTAMP(3) NOT NULL,
    "created" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "people_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "connections" (
    "id" UUID NOT NULL,
    "tenant" UUID NOT NULL,
    "source" UUID NOT NULL,
    "target" UUID NOT NULL,
    "kind" TEXT NOT NULL,
    "state" TEXT NOT NULL,
    "start" TEXT NOT NULL,
    "end" TEXT NOT NULL,

    CONSTRAINT "connections_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "member_accounts" (
    "tenant" UUID NOT NULL,
    "personId" UUID NOT NULL,
    "username" TEXT NOT NULL,
    "password" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "member_accounts_pkey" PRIMARY KEY ("personId")
);

-- CreateTable
CREATE TABLE "attachments" (
    "id" UUID NOT NULL,
    "tenant" UUID NOT NULL,
    "personId" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "photo" BOOLEAN NOT NULL,
    "data" BYTEA NOT NULL,
    "created" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "attachments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "admin_activity" (
    "id" UUID NOT NULL,
    "tenant" UUID NOT NULL,
    "actor" TEXT NOT NULL,
    "actorId" UUID NOT NULL,
    "event" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "fields" TEXT[],
    "at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "admin_activity_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "administrators_tenant_username_key" ON "administrators"("tenant", "username");

-- CreateIndex
CREATE UNIQUE INDEX "people_tenant_id_key" ON "people"("tenant", "id");

-- CreateIndex
CREATE INDEX "connections_tenant_source_idx" ON "connections"("tenant", "source");

-- CreateIndex
CREATE INDEX "connections_tenant_target_idx" ON "connections"("tenant", "target");

-- CreateIndex
CREATE UNIQUE INDEX "member_accounts_tenant_username_key" ON "member_accounts"("tenant", "username");

-- CreateIndex
CREATE UNIQUE INDEX "member_accounts_tenant_personId_key" ON "member_accounts"("tenant", "personId");

-- CreateIndex
CREATE INDEX "attachments_tenant_personId_idx" ON "attachments"("tenant", "personId");

-- CreateIndex
CREATE INDEX "admin_activity_tenant_at_idx" ON "admin_activity"("tenant", "at");

-- AddForeignKey
ALTER TABLE "administrators" ADD CONSTRAINT "administrators_tenant_fkey" FOREIGN KEY ("tenant") REFERENCES "biradaris"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "admin_sessions" ADD CONSTRAINT "admin_sessions_adminId_fkey" FOREIGN KEY ("adminId") REFERENCES "administrators"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "people" ADD CONSTRAINT "people_tenant_fkey" FOREIGN KEY ("tenant") REFERENCES "biradaris"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "connections" ADD CONSTRAINT "connections_tenant_source_fkey" FOREIGN KEY ("tenant", "source") REFERENCES "people"("tenant", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "connections" ADD CONSTRAINT "connections_tenant_target_fkey" FOREIGN KEY ("tenant", "target") REFERENCES "people"("tenant", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "member_accounts" ADD CONSTRAINT "member_accounts_tenant_personId_fkey" FOREIGN KEY ("tenant", "personId") REFERENCES "people"("tenant", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "attachments" ADD CONSTRAINT "attachments_tenant_personId_fkey" FOREIGN KEY ("tenant", "personId") REFERENCES "people"("tenant", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "admin_activity" ADD CONSTRAINT "admin_activity_tenant_fkey" FOREIGN KEY ("tenant") REFERENCES "biradaris"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


ALTER TABLE connections ADD CONSTRAINT distinct_people CHECK (source <> target);
INSERT INTO biradaris (id,slug,name,"updatedAt") VALUES (gen_random_uuid(),'tiwana','TiwanaConnect',now()) ON CONFLICT (slug) DO NOTHING;
