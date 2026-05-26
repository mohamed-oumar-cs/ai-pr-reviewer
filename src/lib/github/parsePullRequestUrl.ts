export type ParsedPullRequestUrl = {
  owner: string;
  repo: string;
  pullNumber: number;
  url: string;
};

export class PullRequestUrlError extends Error {
  constructor(message = "Enter a valid GitHub pull request URL.") {
    super(message);
    this.name = "PullRequestUrlError";
  }
}

export function parsePullRequestUrl(input: string): ParsedPullRequestUrl {
  const trimmedInput = input.trim();

  if (!trimmedInput) {
    throw new PullRequestUrlError("Pull request URL is required.");
  }

  let url: URL;

  try {
    url = new URL(trimmedInput);
  } catch {
    throw new PullRequestUrlError();
  }

  if (url.protocol !== "https:" || url.hostname !== "github.com") {
    throw new PullRequestUrlError("Use a public https://github.com pull request URL.");
  }

  const [owner, repo, resource, pullNumberValue, ...extraSegments] = url.pathname
    .split("/")
    .filter(Boolean);

  if (!owner || !repo || resource !== "pull" || !pullNumberValue || extraSegments.length > 0) {
    throw new PullRequestUrlError();
  }

  const pullNumber = Number(pullNumberValue);

  if (!Number.isInteger(pullNumber) || pullNumber <= 0) {
    throw new PullRequestUrlError("Pull request number must be a positive integer.");
  }

  return {
    owner,
    repo,
    pullNumber,
    url: `https://github.com/${owner}/${repo}/pull/${pullNumber}`
  };
}
