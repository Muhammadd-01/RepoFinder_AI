import ContentLayout from "./ContentLayout";

const H = ({ children }) => <h2 className="mt-10 mb-3 text-xl font-semibold first:mt-0">{children}</h2>;
const P = ({ children }) => <p className="mb-3 leading-relaxed text-muted">{children}</p>;
const UL = ({ items }) => (
  <ul className="mb-3 list-disc space-y-1.5 pl-6 text-muted">{items.map((i) => <li key={i}>{i}</li>)}</ul>
);

export default function PrivacyPage() {
  return (
    <ContentLayout title="Privacy" lead="What RepoFinder stores, why, and for how long." updated="December 7, 2026">
      <H>Without an account</H>
      <UL items={[
        "Your searches are sent to GitHub's search API to get results. We don't link them to you.",
        "Your recent searches and comparison list are kept in your own browser (local storage) and never leave it.",
        "Your IP address is used to limit how many requests one visitor can make. Rate-limit records are deleted after about an hour.",
      ]} />
      <H>With an account</H>
      <P>Stored in our database (Supabase), readable only by your account through row-level security:</P>
      <UL items={[
        "Your email address and the optional name you give.",
        "Your settings, bookmarks with notes, collections, search history and recently viewed repositories.",
      ]} />
      <P>You can clear history and remove bookmarks and collections at any time from their pages.</P>
      <H>Shared cache</H>
      <P>Public repository data from GitHub (metadata, README, languages) is cached for a few hours to save GitHub quota. It contains no information about you.</P>
      <H>Third parties</H>
      <UL items={[
        "GitHub: receives search terms and repository names, from our server, not your browser.",
        "Supabase: hosts accounts and the database.",
        "Vercel: hosts the site and may keep standard request logs.",
        "If the site operator enables an optional AI model, public repository facts (never your account data) are sent to it to write summaries.",
      ]} />
      <H>Cookies</H>
      <P>We use no advertising or tracking cookies. Signing in stores a session token in your browser so you stay signed in.</P>
    </ContentLayout>
  );
}
