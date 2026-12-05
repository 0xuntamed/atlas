-- CreateTable
CREATE TABLE "LogResult" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "no" INTEGER NOT NULL,
    "countryCode" TEXT NOT NULL,
    "solved" BOOLEAN NOT NULL,
    "cluesUsed" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LogResult_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "LogResult_userId_idx" ON "LogResult"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "LogResult_userId_no_key" ON "LogResult"("userId", "no");

-- AddForeignKey
ALTER TABLE "LogResult" ADD CONSTRAINT "LogResult_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
