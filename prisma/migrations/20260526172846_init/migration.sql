-- CreateTable
CREATE TABLE "Review" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "prUrl" TEXT NOT NULL,
    "owner" TEXT NOT NULL,
    "repo" TEXT NOT NULL,
    "pullNumber" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "author" TEXT,
    "baseBranch" TEXT,
    "headBranch" TEXT,
    "state" TEXT,
    "summary" TEXT NOT NULL,
    "riskyFiles" JSONB NOT NULL,
    "possibleBugs" JSONB NOT NULL,
    "suggestions" JSONB NOT NULL,
    "suggestedTests" JSONB NOT NULL,
    "rawMetadata" JSONB,
    "rawFiles" JSONB,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateIndex
CREATE INDEX "Review_owner_repo_pullNumber_idx" ON "Review"("owner", "repo", "pullNumber");

-- CreateIndex
CREATE INDEX "Review_createdAt_idx" ON "Review"("createdAt");
