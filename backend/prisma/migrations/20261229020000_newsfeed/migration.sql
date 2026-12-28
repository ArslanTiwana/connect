-- AlterTable
ALTER TABLE "member_accounts" ADD COLUMN     "announcementAlerts" BOOLEAN NOT NULL DEFAULT true;

-- CreateTable
CREATE TABLE "feed_categories" (
    "id" UUID NOT NULL,
    "tenant" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "feed_categories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "feed_posts" (
    "id" UUID NOT NULL,
    "tenant" UUID NOT NULL,
    "author" UUID NOT NULL,
    "role" TEXT NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "created" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "published" TIMESTAMPTZ(3),
    "pinned" BOOLEAN NOT NULL DEFAULT false,
    "closed" BOOLEAN NOT NULL DEFAULT false,
    "review" TEXT NOT NULL DEFAULT 'Pending',
    "draft" JSONB,
    "live" JSONB,
    "everyone" BOOLEAN NOT NULL DEFAULT false,
    "audience" UUID[] NOT NULL,

    CONSTRAINT "feed_posts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "feed_images" (
    "id" UUID NOT NULL,
    "tenant" UUID NOT NULL,
    "postId" UUID NOT NULL,
    "data" BYTEA NOT NULL,

    CONSTRAINT "feed_images_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "feed_comments" (
    "id" UUID NOT NULL,
    "tenant" UUID NOT NULL,
    "postId" UUID NOT NULL,
    "member" UUID NOT NULL,
    "body" TEXT NOT NULL,
    "created" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "feed_comments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "feed_reactions" (
    "tenant" UUID NOT NULL,
    "postId" UUID NOT NULL,
    "member" UUID NOT NULL,
    "reaction" TEXT NOT NULL,

    CONSTRAINT "feed_reactions_pkey" PRIMARY KEY ("tenant","postId","member")
);

-- CreateTable
CREATE TABLE "feed_votes" (
    "tenant" UUID NOT NULL,
    "postId" UUID NOT NULL,
    "member" UUID NOT NULL,
    "choice" INTEGER NOT NULL,

    CONSTRAINT "feed_votes_pkey" PRIMARY KEY ("tenant","postId","member")
);

-- CreateTable
CREATE TABLE "feed_reports" (
    "id" UUID NOT NULL,
    "tenant" UUID NOT NULL,
    "postId" UUID NOT NULL,
    "member" UUID NOT NULL,
    "target" UUID NOT NULL,
    "created" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "feed_reports_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "feed_notices" (
    "tenant" UUID NOT NULL,
    "postId" UUID NOT NULL,
    "member" UUID NOT NULL,
    "read" BOOLEAN NOT NULL DEFAULT false,
    "pushed" BOOLEAN NOT NULL DEFAULT false,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "created" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "feed_notices_pkey" PRIMARY KEY ("tenant","postId","member")
);

-- CreateIndex
CREATE UNIQUE INDEX "feed_categories_tenant_name_key" ON "feed_categories"("tenant", "name");

-- CreateIndex
CREATE INDEX "feed_posts_tenant_published_idx" ON "feed_posts"("tenant", "published");

-- CreateIndex
CREATE UNIQUE INDEX "feed_posts_tenant_id_key" ON "feed_posts"("tenant", "id");

-- CreateIndex
CREATE INDEX "feed_images_tenant_postId_idx" ON "feed_images"("tenant", "postId");

-- CreateIndex
CREATE INDEX "feed_comments_tenant_postId_idx" ON "feed_comments"("tenant", "postId");

-- CreateIndex
CREATE UNIQUE INDEX "feed_reports_tenant_postId_member_target_key" ON "feed_reports"("tenant", "postId", "member", "target");

-- CreateIndex
CREATE INDEX "feed_notices_tenant_member_created_idx" ON "feed_notices"("tenant", "member", "created");

-- AddForeignKey
ALTER TABLE "feed_categories" ADD CONSTRAINT "feed_categories_tenant_fkey" FOREIGN KEY ("tenant") REFERENCES "biradaris"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "feed_posts" ADD CONSTRAINT "feed_posts_tenant_fkey" FOREIGN KEY ("tenant") REFERENCES "biradaris"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "feed_images" ADD CONSTRAINT "feed_images_tenant_postId_fkey" FOREIGN KEY ("tenant", "postId") REFERENCES "feed_posts"("tenant", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "feed_comments" ADD CONSTRAINT "feed_comments_tenant_member_fkey" FOREIGN KEY ("tenant", "member") REFERENCES "member_accounts"("tenant", "personId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "feed_comments" ADD CONSTRAINT "feed_comments_tenant_postId_fkey" FOREIGN KEY ("tenant", "postId") REFERENCES "feed_posts"("tenant", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "feed_reactions" ADD CONSTRAINT "feed_reactions_tenant_member_fkey" FOREIGN KEY ("tenant", "member") REFERENCES "member_accounts"("tenant", "personId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "feed_reactions" ADD CONSTRAINT "feed_reactions_tenant_postId_fkey" FOREIGN KEY ("tenant", "postId") REFERENCES "feed_posts"("tenant", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "feed_votes" ADD CONSTRAINT "feed_votes_tenant_member_fkey" FOREIGN KEY ("tenant", "member") REFERENCES "member_accounts"("tenant", "personId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "feed_votes" ADD CONSTRAINT "feed_votes_tenant_postId_fkey" FOREIGN KEY ("tenant", "postId") REFERENCES "feed_posts"("tenant", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "feed_reports" ADD CONSTRAINT "feed_reports_tenant_member_fkey" FOREIGN KEY ("tenant", "member") REFERENCES "member_accounts"("tenant", "personId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "feed_reports" ADD CONSTRAINT "feed_reports_tenant_postId_fkey" FOREIGN KEY ("tenant", "postId") REFERENCES "feed_posts"("tenant", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "feed_notices" ADD CONSTRAINT "feed_notices_tenant_member_fkey" FOREIGN KEY ("tenant", "member") REFERENCES "member_accounts"("tenant", "personId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "feed_notices" ADD CONSTRAINT "feed_notices_tenant_postId_fkey" FOREIGN KEY ("tenant", "postId") REFERENCES "feed_posts"("tenant", "id") ON DELETE CASCADE ON UPDATE CASCADE;


ALTER TABLE "feed_posts" ADD CONSTRAINT "feed_states" CHECK (
  role IN ('member','admin','president') AND review IN ('Pending','Rejected','Published')
  AND (live IS NOT NULL) = (published IS NOT NULL)
  AND (draft IS NOT NULL) = (review <> 'Published')
  AND (draft IS NOT NULL OR live IS NOT NULL)
  AND (role = 'member' OR review = 'Published')
  AND (NOT pinned OR role <> 'member')
);
ALTER TABLE "feed_reactions" ADD CONSTRAINT "feed_reaction_options" CHECK (reaction IN ('Like','MashaAllah','Mubarak Ho','Ameen'));
ALTER TABLE "feed_votes" ADD CONSTRAINT "feed_poll_options" CHECK (choice BETWEEN 0 AND 7);
CREATE UNIQUE INDEX "feed_category_name" ON "feed_categories" (tenant,lower(name));
INSERT INTO "feed_categories" ("id","tenant","name") SELECT gen_random_uuid(), b.id, c.name FROM "biradaris" b CROSS JOIN (VALUES ('Family news'), ('Education'), ('Celebrations')) c(name);
