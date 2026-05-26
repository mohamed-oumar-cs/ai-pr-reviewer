# AI PR Reviewer

AI PR Reviewer is a portfolio-grade Next.js app that analyzes a public GitHub pull request and produces a structured, AI-style code review. It fetches real PR metadata and changed files from the GitHub REST API, then runs a deterministic rule-based review engine that highlights risk, possible bugs, maintainability concerns, and suggested tests.

The project is designed to work locally without paid API keys. OpenAI integration is planned, but the current reviewer is intentionally rule-based so the core product works for every developer who clones the repo.

## Features

- Parse and validate public GitHub pull request URLs.
- Fetch real PR metadata from GitHub.
- Fetch changed files, additions, deletions, statuses, and patch previews.
- Generate structured review output:
  - Summary
  - Risky files
  - Possible bugs
  - Maintainability suggestions
  - Suggested tests
- Clean dashboard UI for entering a PR URL and reading the review.
- Server-side GitHub API access with optional `GITHUB_TOKEN`.
- SQLite and Prisma foundation for upcoming review history.
- Vitest coverage for URL parsing, API behavior, and the rule-based reviewer.
- GitHub Actions CI workflow.

## Tech Stack

- Next.js App Router
- TypeScript
- Tailwind CSS
- Node.js API routes
- GitHub REST API
- Prisma
- SQLite
- Vitest
- ESLint
- GitHub Actions

## Architecture Overview

```text
User enters PR URL
        |
        v
Next.js dashboard form
        |
        v
POST /api/reviews
        |
        v
Validate URL with parsePullRequestUrl
        |
        v
Fetch PR metadata and changed files from GitHub
        |
        v
Generate structured review with rule-based reviewer
        |
        v
Return PR metadata, changed files, and review sections to the UI
```

Key modules:

- `src/lib/github/parsePullRequestUrl.ts` validates and normalizes GitHub PR URLs.
- `src/lib/github/githubService.ts` talks to GitHub from the server only.
- `src/lib/reviewer/ruleBasedReviewer.ts` generates deterministic review output.
- `src/app/api/reviews/route.ts` coordinates validation, GitHub fetches, and review generation.
- `src/components/ReviewForm.tsx` renders the dashboard, PR metadata, changed files, and review sections.

## Local Setup

```bash
npm install
cp .env.example .env
npm run prisma:migrate
npm run dev
```

On Windows PowerShell:

```powershell
Copy-Item .env.example .env
```

The app runs at:

```text
http://localhost:3000
```

## Environment Variables

Create `.env` from `.env.example`.

```env
DATABASE_URL="file:./dev.db"
GITHUB_TOKEN=""
OPENAI_API_KEY=""
```

`GITHUB_TOKEN` is optional, but useful for higher GitHub API rate limits. It is read only on the server and is never exposed to the browser.

`OPENAI_API_KEY` is reserved for future OpenAI integration. The current app does not call OpenAI.

## Useful Commands

```bash
npm run dev
npm run test
npm run typecheck
npm run lint
npm run build
npm run prisma:migrate
```

## Example PR URL

Use any public GitHub pull request URL. For example:

```text
https://github.com/vercel/next.js/pull/1
```

If you hit GitHub rate limits, add a personal GitHub token to `.env`:

```env
GITHUB_TOKEN="your_token_here"
```

Do not commit real API keys or tokens.

## Engineering Decisions

### Rule-based review before OpenAI

The app uses a deterministic rule-based reviewer first so the core product works without paid services, API keys, or model availability. This also gives the project a reliable baseline: large diffs, deleted files, sensitive paths, missing tests, and patch markers can be tested predictably before adding an optional OpenAI layer.

### GitHub API stays server-side

GitHub requests run inside the Next.js API route so optional tokens remain private. The browser sends only the PR URL to the app; it never receives or handles `GITHUB_TOKEN`.

### Tests use mocks instead of real GitHub calls

Tests mock GitHub responses because live network calls are slow, flaky, rate-limited, and dependent on third-party data that can change. Mocked responses keep the test suite fast, deterministic, and safe for CI.

## Known Limitations

- Only public GitHub pull requests are supported unless a token with access is configured locally.
- Patch previews are truncated to keep API responses readable.
- Binary files and some large files may not include text patches from GitHub.
- Review history is not saved yet, although Prisma and SQLite are already configured.
- The reviewer is rule-based only; it does not perform semantic code understanding yet.
- OpenAI integration is planned but not currently enabled.

## Future Improvements

- Save review history with SQLite and Prisma.
- Add a review detail page for saved results.
- Add optional OpenAI review generation with rule-based fallback.
- Add pagination or collapsible views for very large PRs.
- Add severity filters for findings.
- Add inline file-level review comments.
- Add screenshots and a short demo GIF.

## Screenshots

Add screenshots here after running the app locally:

```md
![Dashboard empty state](docs/screenshots/dashboard-empty.png)
![Generated review](docs/screenshots/generated-review.png)
![Changed files and patch preview](docs/screenshots/changed-files.png)
```

Suggested screenshots:

- Empty dashboard before submitting a PR URL.
- Successful generated review with summary and findings visible.
- Changed files section showing metadata and a patch preview.
- Error state for an invalid PR URL.

## CI

The GitHub Actions workflow in `.github/workflows/ci.yml` installs dependencies, generates the Prisma client, runs typecheck, and runs tests.
