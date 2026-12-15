-- AlterTable
ALTER TABLE "friendships" ADD COLUMN     "friend_muted" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "notifications" ADD COLUMN     "actor_id" TEXT;

-- CreateIndex
CREATE INDEX "notifications_user_id_actor_id_created_at_idx" ON "notifications"("user_id", "actor_id", "created_at");

-- CreateIndex
CREATE INDEX "notifications_actor_id_idx" ON "notifications"("actor_id");

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
