import { ReviewForm } from "@/components/ReviewForm";

export default function HomePage() {
  return (
    <main className="min-h-screen bg-slate-50">
      <section className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-5 py-8 sm:px-6 lg:py-10">
        <header className="rounded-lg border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-3xl space-y-4">
              <p className="text-sm font-semibold uppercase text-slate-500">
                GitHub pull request analysis
              </p>
              <div className="space-y-3">
                <h1 className="text-3xl font-semibold tracking-normal text-ink sm:text-4xl">
                  AI PR Reviewer
                </h1>
                <p className="text-base leading-7 text-slate-600">
                  Paste a public GitHub pull request URL to fetch metadata,
                  inspect changed files, and generate a structured rule-based
                  review with risks, possible bugs, maintainability notes, and
                  suggested tests.
                </p>
              </div>
            </div>

            <dl className="grid grid-cols-3 gap-3 text-center">
              <div className="rounded-md border border-slate-200 bg-slate-50 px-3 py-3">
                <dt className="text-xs font-medium text-slate-500">Mode</dt>
                <dd className="mt-1 text-sm font-semibold text-slate-900">
                  Local
                </dd>
              </div>
              <div className="rounded-md border border-slate-200 bg-slate-50 px-3 py-3">
                <dt className="text-xs font-medium text-slate-500">Review</dt>
                <dd className="mt-1 text-sm font-semibold text-slate-900">
                  Rules
                </dd>
              </div>
              <div className="rounded-md border border-slate-200 bg-slate-50 px-3 py-3">
                <dt className="text-xs font-medium text-slate-500">Storage</dt>
                <dd className="mt-1 text-sm font-semibold text-slate-900">
                  Next
                </dd>
              </div>
            </dl>
          </div>
        </header>

        <ReviewForm />
      </section>
    </main>
  );
}
