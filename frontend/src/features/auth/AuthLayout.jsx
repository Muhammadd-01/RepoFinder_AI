import { Link } from "react-router-dom";

/** GitHub-style centered auth page: logo, light heading, form box, then a separate call-out box. */
export default function AuthLayout({ title, subtitle, children, footer }) {
  return (
    <div className="flex min-h-[calc(100dvh-4rem)] flex-col items-center px-4 py-10 sm:py-14">
      <div className="w-full max-w-[340px]">
        <Link to="/" className="mx-auto mb-5 block size-12" aria-label="RepoFinder home">
          <img src="/favicon.svg" alt="" className="size-12" />
        </Link>
        <div className="mb-4 space-y-1.5 text-center">
          <h1 className="text-2xl font-light tracking-tight">{title}</h1>
          {subtitle && <p className="text-sm text-muted">{subtitle}</p>}
        </div>
        <div className="rounded-3xl border border-border-muted bg-surface p-4 sm:p-5">{children}</div>
        {footer && (
          <p className="mt-4 rounded-full border border-border p-4 text-center text-sm">{footer}</p>
        )}
        <p className="mt-6 text-center text-xs text-muted">
          Searching never needs an account.{" "}
          <Link to="/search" className="link">
            Go to search
          </Link>
        </p>
      </div>
    </div>
  );
}
