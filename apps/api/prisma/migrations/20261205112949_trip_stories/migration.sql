-- AlterTable
ALTER TABLE "Trip" ADD COLUMN     "storyByline" TEXT,
ADD COLUMN     "storyPublishedAt" TIMESTAMP(3),
ADD COLUMN     "storySlug" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "Trip_storySlug_key" ON "Trip"("storySlug");

