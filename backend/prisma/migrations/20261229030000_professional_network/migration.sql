-- CreateTable
CREATE TABLE "work_categories" (
    "id" UUID NOT NULL,
    "tenant" UUID NOT NULL,
    "kind" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "work_categories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "professional_profiles" (
    "member" UUID NOT NULL,
    "tenant" UUID NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "visibility" TEXT NOT NULL DEFAULT 'Private',
    "broader" BOOLEAN NOT NULL DEFAULT false,
    "consentAt" TIMESTAMPTZ(3),
    "consentBy" UUID,
    "details" JSONB NOT NULL,

    CONSTRAINT "professional_profiles_pkey" PRIMARY KEY ("member")
);

-- CreateTable
CREATE TABLE "work_images" (
    "id" UUID NOT NULL,
    "tenant" UUID NOT NULL,
    "member" UUID NOT NULL,
    "data" BYTEA NOT NULL,

    CONSTRAINT "work_images_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "network_listings" (
    "id" UUID NOT NULL,
    "member" UUID NOT NULL,
    "tenant" UUID NOT NULL,
    "kind" TEXT NOT NULL,
    "state" TEXT NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "details" JSONB NOT NULL,
    "created" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "network_listings_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "work_categories_tenant_kind_name_key" ON "work_categories"("tenant", "kind", "name");

-- CreateIndex
CREATE INDEX "professional_profiles_tenant_visibility_idx" ON "professional_profiles"("tenant", "visibility");

-- CreateIndex
CREATE UNIQUE INDEX "professional_profiles_tenant_member_key" ON "professional_profiles"("tenant", "member");

-- CreateIndex
CREATE INDEX "work_images_tenant_member_idx" ON "work_images"("tenant", "member");

-- CreateIndex
CREATE INDEX "network_listings_tenant_state_created_idx" ON "network_listings"("tenant", "state", "created");

-- AddForeignKey
ALTER TABLE "work_categories" ADD CONSTRAINT "work_categories_tenant_fkey" FOREIGN KEY ("tenant") REFERENCES "biradaris"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "professional_profiles" ADD CONSTRAINT "professional_profiles_tenant_member_fkey" FOREIGN KEY ("tenant", "member") REFERENCES "people"("tenant", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "work_images" ADD CONSTRAINT "work_images_tenant_member_fkey" FOREIGN KEY ("tenant", "member") REFERENCES "professional_profiles"("tenant", "member") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "network_listings" ADD CONSTRAINT "network_listings_tenant_member_fkey" FOREIGN KEY ("tenant", "member") REFERENCES "member_accounts"("tenant", "personId") ON DELETE CASCADE ON UPDATE CASCADE;


CREATE UNIQUE INDEX work_category_case ON "work_categories" (tenant,kind,lower(name));
ALTER TABLE "work_categories" ADD CONSTRAINT work_kind CHECK(kind IN ('Profession','Business'));
ALTER TABLE "professional_profiles" ADD CONSTRAINT professional_visibility CHECK(
 visibility IN ('Private','Profile','Directory')
 AND ("consentAt" IS NULL) = ("consentBy" IS NULL)
 AND jsonb_typeof(details->'roles')='array'
 AND jsonb_typeof(details->'business') IN ('object','null')
);
ALTER TABLE "network_listings" ADD CONSTRAINT listing_rules CHECK(
 kind IN ('Job','Internship','Help') AND state IN ('Published','Pending','Rejected','Closed')
);
INSERT INTO "work_categories" ("id","tenant","kind","name")
SELECT gen_random_uuid(), b.id, k.kind, c.name FROM "biradaris" b
CROSS JOIN (VALUES ('Profession'), ('Business')) k(kind)
CROSS JOIN (VALUES ('Agriculture'), ('Education'), ('Health'), ('Technology'), ('Trade'), ('Other')) c(name);
