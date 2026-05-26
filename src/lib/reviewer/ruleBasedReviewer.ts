import type { ChangedFileSummary, PullRequestSummary } from "@/lib/reviews/apiTypes";
import type {
  ReviewFinding,
  ReviewResult,
  RiskLevel,
  RiskyFile,
  SuggestedTest
} from "@/lib/reviewer/reviewTypes";

const LARGE_FILE_CHANGE_THRESHOLD = 200;
const LARGE_PR_CHANGE_THRESHOLD = 500;

const TEST_PATH_PATTERN = /(^|\/|\\)(__tests__|tests?|specs?)(\/|\\)|(\.|-)(test|spec)\.[cm]?[jt]sx?$/i;
const CONFIG_PATH_PATTERN =
  /(^|\/)(package(-lock)?\.json|pnpm-lock\.yaml|yarn\.lock|bun\.lockb?|next\.config\.[cm]?[jt]s|tsconfig\.json|tailwind\.config\.[cm]?[jt]s|postcss\.config\.[cm]?[jt]s|vite\.config\.[cm]?[jt]s|\.env|dockerfile|docker-compose\.ya?ml)$/i;
const CI_PATH_PATTERN = /(^|\/)\.github\/workflows\/|(^|\/)(\.circleci|\.gitlab-ci\.ya?ml)/i;
const DATA_OR_AUTH_PATH_PATTERN =
  /(^|\/)(auth|session|token|permission|role|billing|payment|checkout|database|db|prisma|migration|schema)(\/|\.|-|_)/i;

function totalChanges(file: ChangedFileSummary) {
  return file.additions + file.deletions;
}

function isTestFile(filename: string) {
  return TEST_PATH_PATTERN.test(filename);
}

function isSensitiveFile(filename: string) {
  return (
    CONFIG_PATH_PATTERN.test(filename.toLowerCase()) ||
    CI_PATH_PATTERN.test(filename.toLowerCase()) ||
    DATA_OR_AUTH_PATH_PATTERN.test(filename.toLowerCase())
  );
}

function hasSourceChanges(files: ChangedFileSummary[]) {
  return files.some(
    (file) =>
      !isTestFile(file.filename) &&
      /\.(ts|tsx|js|jsx|mjs|cjs|prisma|sql)$/i.test(file.filename)
  );
}

function hasTestChanges(files: ChangedFileSummary[]) {
  return files.some((file) => isTestFile(file.filename));
}

function getRiskLevel(file: ChangedFileSummary): RiskLevel {
  if (file.status === "removed" || isSensitiveFile(file.filename)) {
    return "high";
  }

  if (totalChanges(file) >= LARGE_FILE_CHANGE_THRESHOLD) {
    return "high";
  }

  if (totalChanges(file) >= 60) {
    return "medium";
  }

  return "low";
}

function buildRiskyFiles(files: ChangedFileSummary[]): RiskyFile[] {
  return files
    .map((file) => {
      const risk = getRiskLevel(file);
      const reasons: string[] = [];

      if (file.status === "removed") {
        reasons.push("Deleted files can remove behavior that callers still depend on.");
      }

      if (isSensitiveFile(file.filename)) {
        reasons.push("This touches configuration, CI, data, auth, or payment-sensitive code.");
      }

      if (totalChanges(file) >= LARGE_FILE_CHANGE_THRESHOLD) {
        reasons.push("The diff is large enough to make regressions easier to miss.");
      } else if (totalChanges(file) >= 60) {
        reasons.push("The file has a moderately sized diff that deserves focused review.");
      }

      if (isTestFile(file.filename)) {
        reasons.push("Test coverage changed here, which lowers product risk but still needs validation.");
      }

      if (reasons.length === 0) {
        return null;
      }

      return {
        path: file.filename,
        risk,
        reason: reasons.join(" ")
      };
    })
    .filter((file): file is RiskyFile => file !== null)
    .sort((left, right) => {
      const rank: Record<RiskLevel, number> = { high: 0, medium: 1, low: 2 };
      return rank[left.risk] - rank[right.risk];
    });
}

function patchIncludes(file: ChangedFileSummary, pattern: RegExp) {
  return pattern.test(file.patchPreview ?? "");
}

function buildPossibleBugs(files: ChangedFileSummary[]): ReviewFinding[] {
  const findings: ReviewFinding[] = [];

  for (const file of files) {
    if (file.status === "removed") {
      findings.push({
        title: "Deleted file may have remaining references",
        detail:
          "Search for imports, routes, scripts, or runtime references that still depend on this deleted file.",
        severity: "medium",
        filePath: file.filename
      });
    }

    if (patchIncludes(file, /^\+.*\b(todo|fixme|hack)\b/im)) {
      findings.push({
        title: "New TODO-style marker introduced",
        detail:
          "A newly added TODO, FIXME, or HACK can indicate unfinished behavior that should be resolved or tracked before merge.",
        severity: "low",
        filePath: file.filename
      });
    }

    if (patchIncludes(file, /^\+.*console\.(log|debug|error|warn)\(/im)) {
      findings.push({
        title: "New console statement introduced",
        detail:
          "Confirm this logging is intentional and will not leak noisy or sensitive information in production.",
        severity: "low",
        filePath: file.filename
      });
    }

    if (isSensitiveFile(file.filename) && !isTestFile(file.filename)) {
      findings.push({
        title: "Sensitive area changed",
        detail:
          "Changes in configuration, CI, database, auth, or payment paths can affect deployment, access, or data behavior.",
        severity: "high",
        filePath: file.filename
      });
    }
  }

  return findings;
}

function buildSuggestions(
  pullRequest: PullRequestSummary,
  files: ChangedFileSummary[]
): ReviewFinding[] {
  const suggestions: ReviewFinding[] = [];
  const totalChangeCount = pullRequest.additions + pullRequest.deletions;

  if (totalChangeCount >= LARGE_PR_CHANGE_THRESHOLD) {
    suggestions.push({
      title: "Consider splitting the change",
      detail:
        "This PR is large enough that separating mechanical, UI, and behavior changes could make review safer and faster.",
      severity: "medium"
    });
  }

  for (const file of files) {
    if (totalChanges(file) >= LARGE_FILE_CHANGE_THRESHOLD) {
      suggestions.push({
        title: "Break down large file changes",
        detail:
          "A large per-file diff is harder to review. Look for extracted helpers, smaller components, or clearer boundaries.",
        severity: "medium",
        filePath: file.filename
      });
    }
  }

  if (files.some((file) => file.patchPreview === null)) {
    suggestions.push({
      title: "Review files without text patches manually",
      detail:
        "At least one changed file has no text patch available, often because it is binary or too large for GitHub to include.",
      severity: "low"
    });
  }

  return suggestions;
}

function buildSuggestedTests(files: ChangedFileSummary[]): SuggestedTest[] {
  const suggestions: SuggestedTest[] = [];
  const sourceChanged = hasSourceChanges(files);
  const testsChanged = hasTestChanges(files);

  if (sourceChanged && !testsChanged) {
    suggestions.push({
      title: "Add or update tests for changed source files",
      detail:
        "Source behavior changed without nearby test changes. Add unit, integration, or route-level tests that cover the new behavior and likely regressions."
    });
  }

  for (const file of files) {
    if (isSensitiveFile(file.filename) && !isTestFile(file.filename)) {
      suggestions.push({
        title: "Cover sensitive-path behavior",
        detail:
          "Add focused tests for configuration, CI, database, auth, or payment behavior touched by this file.",
        filePath: file.filename
      });
    }
  }

  if (files.some((file) => file.status === "removed")) {
    suggestions.push({
      title: "Verify deleted-file fallout",
      detail:
        "Run tests or add coverage that proves removed files no longer have active imports, routes, or runtime references."
    });
  }

  return suggestions;
}

function buildSummary(pullRequest: PullRequestSummary, riskyFiles: RiskyFile[]) {
  const totalChanges = pullRequest.additions + pullRequest.deletions;
  const highRiskCount = riskyFiles.filter((file) => file.risk === "high").length;
  const testNote = hasTestChanges(pullRequest.files)
    ? "Test files changed, which helps reduce regression risk."
    : "No test file changes were detected.";

  return `${pullRequest.title} changes ${pullRequest.changedFiles} file(s) with ${pullRequest.additions} additions and ${pullRequest.deletions} deletions. ${totalChanges >= LARGE_PR_CHANGE_THRESHOLD ? "The overall diff is large and should get careful review." : "The overall diff size is manageable."} ${highRiskCount > 0 ? `${highRiskCount} high-risk file(s) need focused attention.` : "No high-risk files were detected by the rule-based reviewer."} ${testNote}`;
}

export function generateRuleBasedReview(
  pullRequest: PullRequestSummary
): ReviewResult {
  const riskyFiles = buildRiskyFiles(pullRequest.files);

  return {
    summary: buildSummary(pullRequest, riskyFiles),
    riskyFiles,
    possibleBugs: buildPossibleBugs(pullRequest.files),
    suggestions: buildSuggestions(pullRequest, pullRequest.files),
    suggestedTests: buildSuggestedTests(pullRequest.files)
  };
}
