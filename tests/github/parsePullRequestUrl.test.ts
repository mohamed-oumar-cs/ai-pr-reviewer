import { describe, expect, it } from "vitest";
import {
  PullRequestUrlError,
  parsePullRequestUrl
} from "@/lib/github/parsePullRequestUrl";

describe("parsePullRequestUrl", () => {
  it("parses a valid GitHub pull request URL", () => {
    expect(parsePullRequestUrl("https://github.com/openai/codex/pull/42")).toEqual({
      owner: "openai",
      repo: "codex",
      pullNumber: 42,
      url: "https://github.com/openai/codex/pull/42"
    });
  });

  it("normalizes whitespace and query strings", () => {
    expect(
      parsePullRequestUrl("  https://github.com/acme/widgets/pull/7?tab=files  ")
    ).toEqual({
      owner: "acme",
      repo: "widgets",
      pullNumber: 7,
      url: "https://github.com/acme/widgets/pull/7"
    });
  });

  it("rejects non-GitHub URLs", () => {
    expect(() =>
      parsePullRequestUrl("https://example.com/acme/widgets/pull/7")
    ).toThrow(PullRequestUrlError);
  });

  it("rejects non-pull-request GitHub URLs", () => {
    expect(() =>
      parsePullRequestUrl("https://github.com/acme/widgets/issues/7")
    ).toThrow(PullRequestUrlError);
  });

  it("rejects invalid pull request numbers", () => {
    expect(() =>
      parsePullRequestUrl("https://github.com/acme/widgets/pull/not-a-number")
    ).toThrow("Pull request number must be a positive integer.");
  });
});
