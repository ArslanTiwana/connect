-- CreateTable
CREATE TABLE "family_events" (
    "id" UUID NOT NULL,
    "tenant" UUID NOT NULL,
    "organizer" UUID NOT NULL,
    "official" BOOLEAN NOT NULL,
    "title" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "functions" JSONB NOT NULL,
    "everyone" BOOLEAN NOT NULL,
    "individuals" UUID[] NOT NULL,
    "branches" UUID[] NOT NULL,
    "hasImage" BOOLEAN NOT NULL DEFAULT false,
    "image" BYTEA,
    "version" INTEGER NOT NULL DEFAULT 1,
    "cancelled" BOOLEAN NOT NULL DEFAULT false,
    "created" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "family_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "event_guests" (
    "tenant" UUID NOT NULL,
    "eventId" UUID NOT NULL,
    "member" UUID NOT NULL,
    "response" TEXT,
    "reminder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "event_guests_pkey" PRIMARY KEY ("tenant","eventId","member")
);

-- CreateTable
CREATE TABLE "event_notices" (
    "id" UUID NOT NULL,
    "tenant" UUID NOT NULL,
    "eventId" UUID NOT NULL,
    "member" UUID NOT NULL,
    "kind" TEXT NOT NULL,
    "urgent" BOOLEAN NOT NULL,
    "due" TIMESTAMPTZ(3) NOT NULL,
    "until" TIMESTAMPTZ(3) NOT NULL,
    "read" BOOLEAN NOT NULL DEFAULT false,
    "pushed" BOOLEAN NOT NULL DEFAULT false,
    "attempts" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "event_notices_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "event_preferences" (
    "tenant" UUID NOT NULL,
    "member" UUID NOT NULL,
    "regular" BOOLEAN NOT NULL DEFAULT true,
    "urgent" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "event_preferences_pkey" PRIMARY KEY ("tenant","member")
);

-- CreateTable
CREATE TABLE "event_devices" (
    "id" TEXT NOT NULL,
    "tenant" UUID NOT NULL,
    "member" UUID NOT NULL,
    "session" TEXT NOT NULL,
    "subscription" JSONB NOT NULL,

    CONSTRAINT "event_devices_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "web_push_keys" (
    "id" TEXT NOT NULL,
    "publicKey" TEXT NOT NULL,
    "privateKey" TEXT NOT NULL,

    CONSTRAINT "web_push_keys_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "family_events_tenant_id_key" ON "family_events"("tenant", "id");

-- CreateIndex
CREATE INDEX "event_guests_tenant_member_idx" ON "event_guests"("tenant", "member");

-- CreateIndex
CREATE INDEX "event_notices_tenant_member_due_idx" ON "event_notices"("tenant", "member", "due");

-- CreateIndex
CREATE INDEX "event_notices_eventId_pushed_due_idx" ON "event_notices"("eventId", "pushed", "due");

-- CreateIndex
CREATE INDEX "event_devices_tenant_member_idx" ON "event_devices"("tenant", "member");

-- AddForeignKey
ALTER TABLE "family_events" ADD CONSTRAINT "family_events_tenant_fkey" FOREIGN KEY ("tenant") REFERENCES "biradaris"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_guests" ADD CONSTRAINT "event_guests_tenant_eventId_fkey" FOREIGN KEY ("tenant", "eventId") REFERENCES "family_events"("tenant", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_guests" ADD CONSTRAINT "event_guests_tenant_member_fkey" FOREIGN KEY ("tenant", "member") REFERENCES "member_accounts"("tenant", "personId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_notices" ADD CONSTRAINT "event_notices_tenant_eventId_member_fkey" FOREIGN KEY ("tenant", "eventId", "member") REFERENCES "event_guests"("tenant", "eventId", "member") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_preferences" ADD CONSTRAINT "event_preferences_tenant_member_fkey" FOREIGN KEY ("tenant", "member") REFERENCES "member_accounts"("tenant", "personId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_devices" ADD CONSTRAINT "event_devices_tenant_member_fkey" FOREIGN KEY ("tenant", "member") REFERENCES "member_accounts"("tenant", "personId") ON DELETE CASCADE ON UPDATE CASCADE;


ALTER TABLE "family_events" ADD CONSTRAINT "event_content" CHECK (
  jsonb_typeof(functions)='array' AND jsonb_array_length(functions) BETWEEN 1 AND 20
  AND category IN ('Gathering','Wedding','Janazah','Other')
  AND everyone = (cardinality(individuals)+cardinality(branches)=0)
  AND "hasImage" = (image IS NOT NULL)
);
ALTER TABLE "event_guests" ADD CONSTRAINT "event_response" CHECK (
  reminder IN (0,60,1440) AND (response IS NULL OR response IN ('Attending','Maybe','Unable to attend'))
);
ALTER TABLE "event_notices" ADD CONSTRAINT "notice_window" CHECK (due < until);
