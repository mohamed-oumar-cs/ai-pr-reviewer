import type { ReviewResult } from "@/lib/reviewer/reviewTypes";

export type ChangedFileSummary = {
  filename: string;
  status: string;
  additions: number;
  deletions: number;
  patchPreview: string | null;
};

export type PullRequestSummary = {
  owner: string;
  repo: string;
  pullNumber: number;
  title: string;
  author: string | null;
  state: string;
  changedFiles: number;
  additions: number;
  deletions: number;
  files: ChangedFileSummary[];
};

export type CreateReviewResponse =
  | {
      ok: true;
      pullRequest: PullRequestSummary;
      review: ReviewResult;
    }
  | {
      ok: false;
      error: string;
    };
