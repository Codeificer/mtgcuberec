ALTER TABLE "BugReport"
ADD COLUMN "sourceSite" "ModerationSite" NOT NULL DEFAULT 'MTGCUBEREC';

ALTER TABLE "FeatureRequest"
ADD COLUMN "sourceSite" "ModerationSite" NOT NULL DEFAULT 'MTGCUBEREC';

CREATE INDEX "BugReport_sourceSite_status_idx"
ON "BugReport"("sourceSite", "status");

CREATE INDEX "FeatureRequest_sourceSite_status_idx"
ON "FeatureRequest"("sourceSite", "status");
