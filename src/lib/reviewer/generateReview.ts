import type { PullRequestSummary } from "@/lib/reviews/apiTypes";
import type { ReviewResult } from "@/lib/reviewer/reviewTypes";
import { generateRuleBasedReview } from "@/lib/reviewer/ruleBasedReviewer";

export function generateReview(
  pullRequest: PullRequestSummary
): ReviewResult {
  return generateRuleBasedReview(pullRequest);
}
