import { ChevronDown } from "lucide-react";
import { Link } from "react-router-dom";
import ContentLayout from "./ContentLayout";

const FAQ = [
  ["Do I need an account?", "No. Search, repository pages, Explore and Compare all work signed out. An account adds saving, cloning, collections, release follows, saved searches, synced history and a dashboard."],
  ["Can I search with a description instead of a name?", "Yes. Type what the project should do, like “app that tracks my daily habits”. Common words are skipped, and if few repositories match every word, the search widens step by step. The results page shows exactly which words were used."],
  ["Does it search every repository on GitHub?", "It searches every public repository GitHub's search covers. GitHub's API returns at most 1,000 results per search, so add words or filters to narrow very broad searches."],
  ["Where do the explanations come from?", "From GitHub metadata, the README and the repository's files. Each fact is labelled with its source. Nothing is invented: missing information is marked “Not stated in the README”."],
  ["Is the install guide safe to run?", "Commands are copied exactly from the README or derived from files like package.json. Always read a command before running it, especially scripts piped into a shell."],
  ["Can it clone a repository for me?", "A website can't run git on your computer, but once you sign in, the Clone menu opens the repo in GitHub Desktop or VS Code, copies the git clone command, or downloads a ZIP."],
  ["What does “Rising” on Explore mean?", "GitHub has no public trending feed. Rising lists the most-starred repositories created in the chosen period, and the exact query is shown on the page."],
  ["Why did I get “too many requests”?", "To stay within GitHub's limits, each visitor gets a fair number of searches per minute. Wait for the countdown and try again."],
  ["How do I delete my data?", "Clear your search history from the History page, and remove bookmarks and collections individually. Account deletion isn't self-service yet; contact the site operator to remove your account."],
];

export default function FaqPage() {
  return (
    <ContentLayout title="Frequently asked questions" lead="Short answers about search, explanations, accounts and limits.">
      <div className="divide-y divide-border rounded-md border border-border">
        {FAQ.map(([q, a]) => (
          <details key={q} className="group">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 font-medium hover:bg-surface [&::-webkit-details-marker]:hidden">
              {q}
              <ChevronDown aria-hidden className="size-4 shrink-0 text-muted transition-transform group-open:rotate-180" />
            </summary>
            <p className="px-5 pb-5 text-sm leading-relaxed text-muted">{a}</p>
          </details>
        ))}
      </div>
      <p className="mt-8 text-sm text-muted">
        Still stuck? Read <Link to="/about" className="link">how RepoFinder works</Link>.
      </p>
    </ContentLayout>
  );
}
