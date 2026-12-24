-- AlterTable
ALTER TABLE "MusicTrack" ADD COLUMN     "storageKey" TEXT;

-- AlterTable
ALTER TABLE "Wedding" ADD COLUMN     "musicFileKey" TEXT,
ADD COLUMN     "musicFileName" TEXT;
