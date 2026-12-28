-- AlterTable
ALTER TABLE "biradaris" ADD COLUMN     "threshold" INTEGER NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "member_sessions" (
    "digest" TEXT NOT NULL,
    "personId" UUID NOT NULL,
    "expires" TIMESTAMP(3) NOT NULL,
    "portal" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "member_sessions_pkey" PRIMARY KEY ("digest")
);

-- CreateTable
CREATE TABLE "elections" (
    "id" UUID NOT NULL,
    "tenant" UUID NOT NULL,
    "reason" TEXT NOT NULL,
    "created" TIMESTAMP(3) NOT NULL DEFAULT timezone('UTC'::text, CURRENT_TIMESTAMP),
    "nominate" TIMESTAMP(3),
    "review" TIMESTAMP(3),
    "opens" TIMESTAMP(3),
    "closes" TIMESTAMP(3),
    "sealed" BOOLEAN NOT NULL DEFAULT false,
    "winner" UUID,
    "certified" TIMESTAMP(3),
    "until" TIMESTAMP(3),
    "decision" TEXT NOT NULL DEFAULT '',
    "cancelled" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "elections_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "nominations" (
    "electionId" UUID NOT NULL,
    "candidate" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "intro" TEXT NOT NULL,
    "manifesto" TEXT NOT NULL,
    "photo" TEXT,
    "status" TEXT NOT NULL DEFAULT 'Pending',
    "votes" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "nominations_pkey" PRIMARY KEY ("electionId","candidate")
);

-- CreateTable
CREATE TABLE "electors" (
    "electionId" UUID NOT NULL,
    "personId" UUID NOT NULL,
    "voted" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "electors_pkey" PRIMARY KEY ("electionId","personId")
);

-- CreateTable
CREATE TABLE "endorsements" (
    "electionId" UUID NOT NULL,
    "personId" UUID NOT NULL,

    CONSTRAINT "endorsements_pkey" PRIMARY KEY ("electionId","personId")
);

-- CreateTable
CREATE TABLE "presidential_concerns" (
    "id" UUID NOT NULL,
    "tenant" UUID NOT NULL,
    "recipient" UUID NOT NULL,
    "author" UUID NOT NULL,
    "anonymous" BOOLEAN NOT NULL,
    "message" TEXT NOT NULL,
    "created" TIMESTAMP(3) NOT NULL DEFAULT timezone('UTC'::text, CURRENT_TIMESTAMP),

    CONSTRAINT "presidential_concerns_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "member_sessions_personId_idx" ON "member_sessions"("personId");

-- CreateIndex
CREATE INDEX "member_sessions_expires_idx" ON "member_sessions"("expires");

-- CreateIndex
CREATE INDEX "elections_tenant_created_idx" ON "elections"("tenant", "created");

-- CreateIndex
CREATE INDEX "presidential_concerns_tenant_recipient_idx" ON "presidential_concerns"("tenant", "recipient");

-- AddForeignKey
ALTER TABLE "member_sessions" ADD CONSTRAINT "member_sessions_personId_fkey" FOREIGN KEY ("personId") REFERENCES "member_accounts"("personId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "elections" ADD CONSTRAINT "elections_tenant_fkey" FOREIGN KEY ("tenant") REFERENCES "biradaris"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "nominations" ADD CONSTRAINT "nominations_electionId_fkey" FOREIGN KEY ("electionId") REFERENCES "elections"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "electors" ADD CONSTRAINT "electors_electionId_fkey" FOREIGN KEY ("electionId") REFERENCES "elections"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "endorsements" ADD CONSTRAINT "endorsements_electionId_fkey" FOREIGN KEY ("electionId") REFERENCES "elections"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "presidential_concerns" ADD CONSTRAINT "presidential_concerns_tenant_fkey" FOREIGN KEY ("tenant") REFERENCES "biradaris"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


CREATE UNIQUE INDEX "one_current_election" ON "elections" ("tenant") WHERE "certified" IS NULL AND NOT "cancelled";
ALTER TABLE "nominations" ADD CONSTRAINT "nonnegative_votes" CHECK (votes >= 0);
ALTER TABLE "elections" ADD CONSTRAINT "ordered_windows" CHECK (
  ("nominate" IS NULL AND "review" IS NULL AND "opens" IS NULL AND "closes" IS NULL) OR
  (num_nonnulls("nominate","review","opens","closes")=4 AND "nominate" < "review" AND "review" <= "opens" AND "opens" < "closes")
);
-- Carry over unexpired login sessions from the previous version.
INSERT INTO "member_sessions" ("digest","personId","expires")
SELECT w.key,a."personId",w.expires FROM "login_windows" w
JOIN "member_accounts" a ON split_part(w.key,'/',2)=a."personId"::text
WHERE w.key LIKE 'member/%' AND w.expires > timezone('UTC',CURRENT_TIMESTAMP) AND a.active;
