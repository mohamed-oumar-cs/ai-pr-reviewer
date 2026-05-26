import { NextResponse } from "next/server";
import {
  GitHubApiError,
  GitHubNetworkError,
  fetchPullRequestDetails
} from "@/lib/github/githubService";
import {
  PullRequestUrlError,
  parsePullRequestUrl
} from "@/lib/github/parsePullRequestUrl";
import { generateReview } from "@/lib/reviewer/generateReview";
import type { CreateReviewResponse } from "@/lib/reviews/apiTypes";

type ReviewRequestBody = {
  prUrl?: unknown;
};

function badRequest(error: string) {
  return NextResponse.json<CreateReviewResponse>(
    {
      ok: false,
      error
    },
    { status: 400 }
  );
}

export async function POST(request: Request) {
  let body: ReviewRequestBody;

  try {
    body = (await request.json()) as ReviewRequestBody;
  } catch {
    return badRequest("Request body must be valid JSON.");
  }

  if (typeof body.prUrl !== "string" || body.prUrl.trim().length === 0) {
    return badRequest("Pull request URL is required.");
  }

  try {
    const parsedUrl = parsePullRequestUrl(body.prUrl);
    const pullRequest = await fetchPullRequestDetails(parsedUrl);
    const review = generateReview(pullRequest);

    return NextResponse.json<CreateReviewResponse>({
      ok: true,
      pullRequest,
      review
    });
  } catch (error) {
    if (error instanceof PullRequestUrlError) {
      return badRequest(error.message);
    }

    if (error instanceof GitHubApiError) {
      return NextResponse.json<CreateReviewResponse>(
        {
          ok: false,
          error: error.message
        },
        { status: error.status }
      );
    }

    if (error instanceof GitHubNetworkError) {
      return NextResponse.json<CreateReviewResponse>(
        {
          ok: false,
          error: error.message
        },
        { status: 502 }
      );
    }

    return NextResponse.json<CreateReviewResponse>(
      {
        ok: false,
        error: "Something went wrong while fetching pull request details."
      },
      { status: 500 }
    );
  }
}
