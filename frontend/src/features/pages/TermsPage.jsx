import ContentLayout from "./ContentLayout";

const SECTIONS = [
  ["Using RepoFinder", "RepoFinder helps you find and understand public GitHub repositories. Use it lawfully and don't try to overload, scrape or bypass its rate limits."],
  ["Information accuracy", "Repository data comes from GitHub and repository owners. Explanations restate that data and may be incomplete or out of date. Check a project yourself before depending on it."],
  ["Commands and code", "Install commands are copied from repositories. You are responsible for reviewing anything before you run it. RepoFinder does not vouch for any repository."],
  ["Licenses", "Each repository has its own license, chosen by its owner. RepoFinder shows the license GitHub detects; it is not legal advice."],
  ["Your account", "Keep your password safe. You're responsible for activity on your account. We may suspend accounts that abuse the service."],
  ["Availability", "The service is provided as-is, without guarantees of uptime or fitness for a particular purpose."],
  ["Not affiliated", "RepoFinder is an independent project and is not affiliated with or endorsed by GitHub."],
  ["Changes", "These terms may change. The date above shows the latest version."],
];

export default function TermsPage() {
  return (
    <ContentLayout title="Terms of use" lead="The ground rules for using RepoFinder." updated="December 7, 2026">
      <ol className="space-y-6">
        {SECTIONS.map(([t, d], i) => (
          <li key={t}>
            <h2 className="text-lg font-semibold">{i + 1}. {t}</h2>
            <p className="mt-1.5 leading-relaxed text-muted">{d}</p>
          </li>
        ))}
      </ol>
    </ContentLayout>
  );
}
