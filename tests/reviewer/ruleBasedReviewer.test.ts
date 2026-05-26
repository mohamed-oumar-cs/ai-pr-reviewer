import { describe, expect, it } from "vitest";
import type { PullRequestSummary } from "@/lib/reviews/apiTypes";
import { generateRuleBasedReview } from "@/lib/reviewer/ruleBasedReviewer";

function createPullRequest(
  overrides: Partial<PullRequestSummary> = {}
): PullRequestSummary {
  return {
    owner: "acme",
    repo: "widgets",
    pullNumber: 12,
    title: "Improve widget renderer",
    author: "octocat",
    state: "open",
    changedFiles: 1,
    additions: 20,
    deletions: 5,
    files: [
      {
        filename: "src/widgets/renderer.ts",
        status: "modified",
        additions: 20,
        deletions: 5,
        patchPreview: "@@ -1,2 +1,3 @@\n+export function renderWidget() {}"
      }
    ],
    ...overrides
  };
}

describe("generateRuleBasedReview", () => {
  it("returns structured review sections", () => {
    const review = generateRuleBasedReview(createPullRequest());

    expect(review.summary).toContain("Improve widget renderer");
    expect(review.riskyFiles).toEqual([]);
    expect(review.possibleBugs).toEqual([]);
    expect(review.suggestions).toEqual([]);
    expect(review.suggestedTests).toEqual([
      expect.objectContaining({
        title: "Add or update tests for changed source files"
      })
    ]);
  });

  it("flags large diffs as risky and suggests maintainability improvements", () => {
    const review = generateRuleBasedReview(
      createPullRequest({
        additions: 350,
        deletions: 220,
        files: [
          {
            filename: "src/features/reporting.ts",
            status: "modified",
            additions: 350,
            deletions: 220,
            patchPreview: "@@ -1,2 +1,3 @@\n+export const report = true;"
          }
        ]
      })
    );

    expect(review.riskyFiles).toContainEqual(
      expect.objectContaining({
        path: "src/features/reporting.ts",
        risk: "high"
      })
    );
    expect(review.suggestions).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ title: "Consider splitting the change" }),
        expect.objectContaining({ title: "Break down large file changes" })
      ])
    );
  });

  it("flags deleted and sensitive files", () => {
    const review = generateRuleBasedReview(
      createPullRequest({
        changedFiles: 2,
        additions: 5,
        deletions: 40,
        files: [
          {
            filename: "src/auth/session.ts",
            status: "modified",
            additions: 5,
            deletions: 10,
            patchPreview: "@@ -1,2 +1,2 @@\n+export const session = true;"
          },
          {
            filename: "src/legacy-widget.ts",
            status: "removed",
            additions: 0,
            deletions: 30,
            patchPreview: "@@ -1,2 +0,0 @@\n-export const legacy = true;"
          }
        ]
      })
    );

    expect(review.riskyFiles).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          path: "src/auth/session.ts",
          risk: "high"
        }),
        expect.objectContaining({
          path: "src/legacy-widget.ts",
          risk: "high"
        })
      ])
    );
    expect(review.possibleBugs).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ title: "Sensitive area changed" }),
        expect.objectContaining({
          title: "Deleted file may have remaining references"
        })
      ])
    );
  });

  it("does not suggest missing tests when test files changed", () => {
    const review = generateRuleBasedReview(
      createPullRequest({
        changedFiles: 2,
        files: [
          {
            filename: "src/widgets/renderer.ts",
            status: "modified",
            additions: 20,
            deletions: 5,
            patchPreview: "@@ -1,2 +1,3 @@\n+export function renderWidget() {}"
          },
          {
            filename: "src/widgets/renderer.test.ts",
            status: "modified",
            additions: 10,
            deletions: 1,
            patchPreview: "@@ -1,2 +1,3 @@\n+expect(renderWidget()).toBeDefined();"
          }
        ]
      })
    );

    expect(review.suggestedTests).not.toContainEqual(
      expect.objectContaining({
        title: "Add or update tests for changed source files"
      })
    );
  });

  it("flags new console statements in patches", () => {
    const review = generateRuleBasedReview(
      createPullRequest({
        files: [
          {
            filename: "src/widgets/renderer.ts",
            status: "modified",
            additions: 3,
            deletions: 0,
            patchPreview: "@@ -1,2 +1,3 @@\n+console.log('debug renderer');"
          }
        ]
      })
    );

    expect(review.possibleBugs).toContainEqual(
      expect.objectContaining({
        title: "New console statement introduced"
      })
    );
  });
});
