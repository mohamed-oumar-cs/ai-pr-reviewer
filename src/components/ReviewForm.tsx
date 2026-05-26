"use client";

import type { FormEvent, ReactNode } from "react";
import { useState } from "react";
import type {
  CreateReviewResponse,
  PullRequestSummary
} from "@/lib/reviews/apiTypes";
import type {
  ReviewFinding,
  ReviewResult,
  RiskLevel,
  RiskyFile,
  SuggestedTest
} from "@/lib/reviewer/reviewTypes";

type FormStatus =
  | {
      type: "idle";
    }
  | {
      type: "success";
      message: string;
    }
  | {
      type: "error";
      message: string;
    };

type ReviewResponseState = {
  pullRequest: PullRequestSummary;
  review: ReviewResult;
};

const severityClassName: Record<RiskLevel, string> = {
  high: "border-red-200 bg-red-50 text-red-800",
  medium: "border-amber-200 bg-amber-50 text-amber-800",
  low: "border-slate-200 bg-slate-50 text-slate-700"
};

const severityDotClassName: Record<RiskLevel, string> = {
  high: "bg-red-500",
  medium: "bg-amber-500",
  low: "bg-slate-400"
};

export function ReviewForm() {
  const [prUrl, setPrUrl] = useState("");
  const [status, setStatus] = useState<FormStatus>({ type: "idle" });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [reviewState, setReviewState] = useState<ReviewResponseState | null>(
    null
  );

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSubmitting(true);
    setStatus({ type: "idle" });
    setReviewState(null);

    try {
      const response = await fetch("/api/reviews", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ prUrl })
      });
      const result = (await response.json()) as CreateReviewResponse;

      if (!response.ok || !result.ok) {
        setStatus({
          type: "error",
          message: result.ok ? "Unable to validate this URL." : result.error
        });
        return;
      }

      setStatus({
        type: "success",
        message: `Generated review for ${result.pullRequest.owner}/${result.pullRequest.repo} pull request #${result.pullRequest.pullNumber}.`
      });
      setReviewState({
        pullRequest: result.pullRequest,
        review: result.review
      });
    } catch {
      setStatus({
        type: "error",
        message: "Unable to reach the review service. Try again in a moment."
      });
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <form
        className="w-full rounded-lg border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
        onSubmit={handleSubmit}
      >
        <div className="mb-4 space-y-1">
          <label
            className="block text-sm font-semibold text-slate-900"
            htmlFor="pr-url"
          >
            Pull request URL
          </label>
          <p className="text-sm text-slate-500">
            Use a public GitHub PR URL. Optional GitHub tokens stay server-side.
          </p>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row">
          <input
            id="pr-url"
            name="pr-url"
            value={prUrl}
            onChange={(event) => setPrUrl(event.target.value)}
            placeholder="https://github.com/owner/repo/pull/123"
            className="min-h-11 flex-1 rounded-md border border-slate-300 bg-white px-3 text-sm outline-none transition placeholder:text-slate-400 focus:border-slate-900 focus:ring-2 focus:ring-slate-200"
          />
          <button
            type="submit"
            disabled={isSubmitting}
            className="min-h-11 rounded-md bg-slate-900 px-5 text-sm font-medium text-white transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:bg-slate-400"
          >
            {isSubmitting ? "Reviewing..." : "Generate Review"}
          </button>
        </div>
        {status.type !== "idle" ? (
          <div
            className={`mt-4 rounded-md border px-3 py-2 text-sm ${
              status.type === "success"
                ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                : "border-red-200 bg-red-50 text-red-800"
            }`}
            role={status.type === "error" ? "alert" : "status"}
          >
            {status.message}
          </div>
        ) : null}
      </form>

      {reviewState ? (
        <>
          <PullRequestDetails pullRequest={reviewState.pullRequest} />
          <ReviewDetails review={reviewState.review} />
        </>
      ) : null}
    </div>
  );
}

function PullRequestDetails({
  pullRequest
}: {
  pullRequest: PullRequestSummary;
}) {
  return (
    <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-2">
          <p className="text-sm font-semibold text-slate-500">
            {pullRequest.owner}/{pullRequest.repo} #{pullRequest.pullNumber}
          </p>
          <h2 className="text-xl font-semibold text-ink">
            {pullRequest.title}
          </h2>
          <p className="text-sm text-slate-600">
            {pullRequest.author ? `Opened by ${pullRequest.author}` : "Author unknown"} -{" "}
            {pullRequest.state}
          </p>
        </div>
        <dl className="grid grid-cols-3 gap-3 text-center sm:min-w-72">
          <StatCard label="Files" value={pullRequest.changedFiles} />
          <StatCard
            label="Added"
            value={`+${pullRequest.additions}`}
            tone="good"
          />
          <StatCard
            label="Deleted"
            value={`-${pullRequest.deletions}`}
            tone="bad"
          />
        </dl>
      </div>

      <div className="mt-5 space-y-4">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">
            Changed files
          </h3>
          <p className="mt-1 text-sm text-slate-500">
            Patch previews are truncated by the backend to keep responses fast
            and readable.
          </p>
        </div>
        <div className="space-y-3">
          {pullRequest.files.map((file) => (
            <article
              className="rounded-md border border-slate-200 bg-white p-4"
              key={file.filename}
            >
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="break-all font-mono text-sm text-slate-900">
                    {file.filename}
                  </p>
                  <p className="mt-1 text-xs font-medium uppercase text-slate-500">
                    {file.status}
                  </p>
                </div>
                <p className="text-sm font-medium">
                  <span className="text-emerald-700">+{file.additions}</span>{" "}
                  <span className="text-red-700">-{file.deletions}</span>
                </p>
              </div>
              {file.patchPreview ? (
                <pre className="mt-3 max-h-48 overflow-auto rounded-md bg-slate-950 p-3 text-xs leading-5 text-slate-100">
                  <code>{file.patchPreview}</code>
                </pre>
              ) : (
                <p className="mt-3 rounded-md bg-slate-50 px-3 py-2 text-sm text-slate-600">
                  No text patch available for this file.
                </p>
              )}
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

function ReviewDetails({ review }: { review: ReviewResult }) {
  return (
    <section className="space-y-4">
      <ReviewSection
        title="Summary"
        description="A compact overview of the PR size and the main risk signals found by the local reviewer."
      >
        <p className="text-sm leading-6 text-slate-700">{review.summary}</p>
      </ReviewSection>

      <ReviewSection
        title="Risky files"
        description="Files that deserve extra attention because of size, deletion, or sensitive paths."
      >
        <RiskyFilesList files={review.riskyFiles} />
      </ReviewSection>

      <ReviewSection
        title="Possible bugs"
        description="Concrete bug risks inferred from file status, patch content, and sensitive areas."
      >
        <FindingsList
          findings={review.possibleBugs}
          emptyText="No possible bugs were flagged by the rule-based reviewer."
        />
      </ReviewSection>

      <ReviewSection
        title="Maintainability suggestions"
        description="Review notes that can make the change easier to understand, split, or verify."
      >
        <FindingsList
          findings={review.suggestions}
          emptyText="No maintainability suggestions were generated."
        />
      </ReviewSection>

      <ReviewSection
        title="Suggested tests"
        description="Test ideas based on changed source files, deleted files, and sensitive areas."
      >
        <SuggestedTestsList tests={review.suggestedTests} />
      </ReviewSection>
    </section>
  );
}

function ReviewSection({
  title,
  description,
  children
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <div className="mb-4">
        <h3 className="text-base font-semibold text-slate-900">{title}</h3>
        <p className="mt-1 text-sm leading-6 text-slate-500">{description}</p>
      </div>
      {children}
    </div>
  );
}

function RiskyFilesList({ files }: { files: RiskyFile[] }) {
  if (files.length === 0) {
    return (
      <EmptyState message="No risky files were flagged by the rule-based reviewer." />
    );
  }

  return (
    <div className="space-y-3">
      {files.map((file) => (
        <article
          className="rounded-md border border-slate-200 bg-white p-4"
          key={file.path}
        >
          <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
            <p className="break-all font-mono text-sm text-slate-900">
              {file.path}
            </p>
            <SeverityBadge severity={file.risk} />
          </div>
          <p className="mt-2 text-sm leading-6 text-slate-700">{file.reason}</p>
        </article>
      ))}
    </div>
  );
}

function FindingsList({
  findings,
  emptyText
}: {
  findings: ReviewFinding[];
  emptyText: string;
}) {
  if (findings.length === 0) {
    return <EmptyState message={emptyText} />;
  }

  return (
    <div className="space-y-3">
      {findings.map((finding) => (
        <article
          className="rounded-md border border-slate-200 bg-white p-4"
          key={`${finding.title}-${finding.filePath ?? "global"}`}
        >
          <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <h4 className="text-sm font-semibold text-slate-900">
                {finding.title}
              </h4>
              {finding.filePath ? (
                <p className="mt-1 break-all font-mono text-xs text-slate-500">
                  {finding.filePath}
                </p>
              ) : null}
            </div>
            <SeverityBadge severity={finding.severity} />
          </div>
          <p className="mt-2 text-sm leading-6 text-slate-700">
            {finding.detail}
          </p>
        </article>
      ))}
    </div>
  );
}

function SuggestedTestsList({ tests }: { tests: SuggestedTest[] }) {
  if (tests.length === 0) {
    return (
      <EmptyState message="No extra test suggestions were generated." />
    );
  }

  return (
    <div className="space-y-3">
      {tests.map((test) => (
        <article
          className="rounded-md border border-slate-200 bg-white p-4"
          key={`${test.title}-${test.filePath ?? "global"}`}
        >
          <h4 className="text-sm font-semibold text-slate-900">{test.title}</h4>
          {test.filePath ? (
            <p className="mt-1 break-all font-mono text-xs text-slate-500">
              {test.filePath}
            </p>
          ) : null}
          <p className="mt-2 text-sm leading-6 text-slate-700">{test.detail}</p>
        </article>
      ))}
    </div>
  );
}

function SeverityBadge({ severity }: { severity: RiskLevel }) {
  return (
    <span
      className={`inline-flex w-fit rounded-md border px-2 py-1 text-xs font-medium uppercase ${severityClassName[severity]}`}
    >
      <span
        className={`mr-1.5 mt-1 h-1.5 w-1.5 rounded-full ${severityDotClassName[severity]}`}
      />
      {severity}
    </span>
  );
}

function StatCard({
  label,
  value,
  tone = "neutral"
}: {
  label: string;
  value: number | string;
  tone?: "neutral" | "good" | "bad";
}) {
  const valueClassName =
    tone === "good"
      ? "text-emerald-700"
      : tone === "bad"
        ? "text-red-700"
        : "text-slate-900";

  return (
    <div className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2">
      <dt className="text-xs text-slate-500">{label}</dt>
      <dd className={`text-lg font-semibold ${valueClassName}`}>{value}</dd>
    </div>
  );
}

function EmptyState({ message }: { message: string }) {
  return (
    <div className="rounded-md border border-dashed border-slate-300 bg-slate-50 px-4 py-3 text-sm leading-6 text-slate-600">
      {message}
    </div>
  );
}
