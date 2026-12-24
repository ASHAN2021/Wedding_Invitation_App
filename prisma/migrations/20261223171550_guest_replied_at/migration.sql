-- AlterTable
ALTER TABLE "Guest" ADD COLUMN     "repliedAt" TIMESTAMP(3);

-- CreateIndex
CREATE INDEX "Guest_weddingId_repliedAt_idx" ON "Guest"("weddingId", "repliedAt");

-- Backfill from existing replies.
UPDATE "Guest" g SET "repliedAt" = r."submittedAt"
FROM "Rsvp" r
WHERE r."guestId" = g.id AND g."rsvpStatus" <> 'NO_REPLY';
