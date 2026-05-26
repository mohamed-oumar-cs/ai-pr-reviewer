import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/reviews/route";

function createJsonRequest(body: unknown) {
  return new Request("http://localhost:3000/api/reviews", {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify(body)
  });
}

function jsonResponse(
  body: unknown,
  init?: {
    status?: number;
    headers?: Record<string, string>;
  }
) {
  return new Response(JSON.stringify(body), {
    headers: {
      "Content-Type": "application/json",
      ...init?.headers
    },
    status: init?.status ?? 200
  });
}

describe("POST /api/reviews", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("returns a clear validation error when prUrl is missing", async () => {
    const response = await POST(createJsonRequest({}));
    const body = await response.json();

    expect(response.status).toBe(400);
    expect(body).toEqual({
      ok: false,
      error: "Pull request URL is required."
    });
    expect(fetch).not.toHaveBeenCalled();
  });

  it("returns a clear validation error when prUrl is invalid", async () => {
    const response = await POST(
      createJsonRequest({ prUrl: "https://example.com/acme/widgets/pull/12" })
    );
    const body = await response.json();

    expect(response.status).toBe(400);
    expect(body).toEqual({
      ok: false,
      error: "Use a public https://github.com pull request URL."
    });
    expect(fetch).not.toHaveBeenCalled();
  });

  it("returns pull request metadata and changed files for a valid GitHub PR URL", async () => {
    vi.mocked(fetch)
      .mockResolvedValueOnce(
        jsonResponse({
          title: "Improve review dashboard",
          user: {
            login: "octocat"
          },
          state: "open",
          changed_files: 2,
          additions: 42,
          deletions: 9
        })
      )
      .mockResolvedValueOnce(
        jsonResponse([
          {
            filename: "src/app/page.tsx",
            status: "modified",
            additions: 30,
            deletions: 5,
            patch: "@@ -1,3 +1,4 @@\n+const example = true;"
          },
          {
            filename: "public/logo.png",
            status: "added",
            additions: 12,
            deletions: 4
          }
        ])
      );

    const response = await POST(
      createJsonRequest({ prUrl: "https://github.com/acme/widgets/pull/12" })
    );
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body).toEqual({
      ok: true,
      pullRequest: {
        owner: "acme",
        repo: "widgets",
        pullNumber: 12,
        title: "Improve review dashboard",
        author: "octocat",
        state: "open",
        changedFiles: 2,
        additions: 42,
        deletions: 9,
        files: [
          {
            filename: "src/app/page.tsx",
            status: "modified",
            additions: 30,
            deletions: 5,
            patchPreview: "@@ -1,3 +1,4 @@\n+const example = true;"
          },
          {
            filename: "public/logo.png",
            status: "added",
            additions: 12,
            deletions: 4,
            patchPreview: null
          }
        ]
      },
      review: expect.objectContaining({
        summary: expect.stringContaining("Improve review dashboard"),
        riskyFiles: expect.any(Array),
        possibleBugs: expect.any(Array),
        suggestions: expect.any(Array),
        suggestedTests: expect.any(Array)
      })
    });
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(fetch).toHaveBeenNthCalledWith(
      1,
      "https://api.github.com/repos/acme/widgets/pulls/12",
      expect.objectContaining({
        headers: expect.objectContaining({
          Accept: "application/vnd.github+json"
        })
      })
    );
    expect(fetch).toHaveBeenNthCalledWith(
      2,
      "https://api.github.com/repos/acme/widgets/pulls/12/files?per_page=100&page=1",
      expect.any(Object)
    );
  });

  it("returns a not found error when GitHub returns 404", async () => {
    vi.mocked(fetch).mockResolvedValueOnce(jsonResponse({}, { status: 404 }));

    const response = await POST(
      createJsonRequest({ prUrl: "https://github.com/acme/widgets/pull/404" })
    );
    const body = await response.json();

    expect(response.status).toBe(404);
    expect(body).toEqual({
      ok: false,
      error: "Repository or pull request not found."
    });
  });

  it("returns a forbidden error for private repositories or denied access", async () => {
    vi.mocked(fetch).mockResolvedValueOnce(jsonResponse({}, { status: 403 }));

    const response = await POST(
      createJsonRequest({ prUrl: "https://github.com/acme/private/pull/12" })
    );
    const body = await response.json();

    expect(response.status).toBe(403);
    expect(body).toEqual({
      ok: false,
      error:
        "GitHub denied access to this repository. It may be private or require authentication."
    });
  });

  it("returns a rate limit error when GitHub rate limit is exhausted", async () => {
    vi.mocked(fetch).mockResolvedValueOnce(
      jsonResponse(
        {},
        {
          status: 403,
          headers: {
            "x-ratelimit-remaining": "0"
          }
        }
      )
    );

    const response = await POST(
      createJsonRequest({ prUrl: "https://github.com/acme/widgets/pull/12" })
    );
    const body = await response.json();

    expect(response.status).toBe(429);
    expect(body).toEqual({
      ok: false,
      error: "GitHub rate limit reached. Add a GITHUB_TOKEN or try again later."
    });
  });

  it("returns a network error when GitHub cannot be reached", async () => {
    vi.mocked(fetch).mockRejectedValueOnce(new TypeError("Failed to fetch"));

    const response = await POST(
      createJsonRequest({ prUrl: "https://github.com/acme/widgets/pull/12" })
    );
    const body = await response.json();

    expect(response.status).toBe(502);
    expect(body).toEqual({
      ok: false,
      error: "Unable to reach GitHub. Check your connection and try again."
    });
  });
});
