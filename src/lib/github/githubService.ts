import type {
  ChangedFileSummary,
  PullRequestSummary
} from "@/lib/reviews/apiTypes";

type GitHubPullRequestResponse = {
  title?: unknown;
  user?: {
    login?: unknown;
  } | null;
  state?: unknown;
  changed_files?: unknown;
  additions?: unknown;
  deletions?: unknown;
};

type GitHubPullRequestFileResponse = {
  filename?: unknown;
  status?: unknown;
  additions?: unknown;
  deletions?: unknown;
  patch?: unknown;
};

type FetchPullRequestInput = {
  owner: string;
  repo: string;
  pullNumber: number;
};

const GITHUB_API_BASE_URL = "https://api.github.com";
const PATCH_PREVIEW_LIMIT = 1200;
const FILES_PER_PAGE = 100;
const MAX_FILE_PAGES = 3;

export class GitHubApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "GitHubApiError";
    this.status = status;
  }
}

export class GitHubNetworkError extends Error {
  constructor() {
    super("Unable to reach GitHub. Check your connection and try again.");
    this.name = "GitHubNetworkError";
  }
}

function createHeaders() {
  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "User-Agent": "ai-pr-reviewer",
    "X-GitHub-Api-Version": "2022-11-28"
  };

  if (process.env.GITHUB_TOKEN) {
    headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  }

  return headers;
}

async function githubFetch(path: string) {
  let response: Response;

  try {
    response = await fetch(`${GITHUB_API_BASE_URL}${path}`, {
      headers: createHeaders()
    });
  } catch {
    throw new GitHubNetworkError();
  }

  if (!response.ok) {
    throw createGitHubApiError(response);
  }

  return response;
}

function createGitHubApiError(response: Response) {
  const remaining = response.headers.get("x-ratelimit-remaining");

  if (response.status === 403 && remaining === "0") {
    return new GitHubApiError(
      "GitHub rate limit reached. Add a GITHUB_TOKEN or try again later.",
      429
    );
  }

  if (response.status === 429) {
    return new GitHubApiError(
      "GitHub rate limit reached. Add a GITHUB_TOKEN or try again later.",
      429
    );
  }

  if (response.status === 403) {
    return new GitHubApiError(
      "GitHub denied access to this repository. It may be private or require authentication.",
      403
    );
  }

  if (response.status === 404) {
    return new GitHubApiError("Repository or pull request not found.", 404);
  }

  return new GitHubApiError(
    "GitHub returned an unexpected error. Try again later.",
    response.status
  );
}

function asString(value: unknown, fallback = "") {
  return typeof value === "string" ? value : fallback;
}

function asNumber(value: unknown, fallback = 0) {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function normalizePatch(value: unknown) {
  if (typeof value !== "string" || value.length === 0) {
    return null;
  }

  if (value.length <= PATCH_PREVIEW_LIMIT) {
    return value;
  }

  return `${value.slice(0, PATCH_PREVIEW_LIMIT)}\n... patch preview truncated`;
}

function normalizeFile(file: GitHubPullRequestFileResponse): ChangedFileSummary {
  return {
    filename: asString(file.filename, "unknown"),
    status: asString(file.status, "unknown"),
    additions: asNumber(file.additions),
    deletions: asNumber(file.deletions),
    patchPreview: normalizePatch(file.patch)
  };
}

async function fetchChangedFiles(input: FetchPullRequestInput) {
  const files: ChangedFileSummary[] = [];

  for (let page = 1; page <= MAX_FILE_PAGES; page += 1) {
    const response = await githubFetch(
      `/repos/${input.owner}/${input.repo}/pulls/${input.pullNumber}/files?per_page=${FILES_PER_PAGE}&page=${page}`
    );
    const pageFiles = (await response.json()) as GitHubPullRequestFileResponse[];

    files.push(...pageFiles.map(normalizeFile));

    if (pageFiles.length < FILES_PER_PAGE) {
      break;
    }
  }

  return files;
}

export async function fetchPullRequestDetails(
  input: FetchPullRequestInput
): Promise<PullRequestSummary> {
  const pullRequestResponse = await githubFetch(
    `/repos/${input.owner}/${input.repo}/pulls/${input.pullNumber}`
  );
  const pullRequest =
    (await pullRequestResponse.json()) as GitHubPullRequestResponse;
  const files = await fetchChangedFiles(input);

  return {
    owner: input.owner,
    repo: input.repo,
    pullNumber: input.pullNumber,
    title: asString(pullRequest.title, "Untitled pull request"),
    author: asString(pullRequest.user?.login, "") || null,
    state: asString(pullRequest.state, "unknown"),
    changedFiles: asNumber(pullRequest.changed_files, files.length),
    additions: asNumber(pullRequest.additions),
    deletions: asNumber(pullRequest.deletions),
    files
  };
}
