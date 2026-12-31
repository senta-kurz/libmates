-- Chat reports (SPECS.md §5.3): one row per reporter, so a reported message is hidden only for them.
-- CreateTable
CREATE TABLE "community_room_message_reports" (
    "message_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "community_room_message_reports_pkey" PRIMARY KEY ("message_id","user_id")
);

-- CreateIndex
CREATE INDEX "community_room_message_reports_user_id_idx" ON "community_room_message_reports"("user_id");

-- AddForeignKey
ALTER TABLE "community_room_message_reports" ADD CONSTRAINT "community_room_message_reports_message_id_fkey" FOREIGN KEY ("message_id") REFERENCES "community_room_messages"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "community_room_message_reports" ADD CONSTRAINT "community_room_message_reports_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

