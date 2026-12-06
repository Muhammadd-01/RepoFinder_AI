// Builds the one-click clone options shown on repository cards and pages.
// A website cannot run git on the user's machine, so these hand the job to an
// installed app (GitHub Desktop, VS Code), the clipboard, or a ZIP download.

const OWNER_RE = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/;
const REPO_RE = /^[A-Za-z0-9._-]{1,100}$/;

/** Returns true only for well-formed "owner/repo" names (guards every URL below). */
export function isValidFullName(fullName) {
  if (typeof fullName !== "string") return false;
  const parts = fullName.split("/");
  if (parts.length !== 2) return false;
  const [owner, repo] = parts;
  return OWNER_RE.test(owner) && REPO_RE.test(repo) && repo !== "." && repo !== "..";
}

/**
 * @param {string} fullName      "owner/repo" from the GitHub API
 * @param {string} [defaultBranch] from the GitHub API; falls back to HEAD
 * @returns {{ httpsUrl: string, cloneCommand: string, githubDesktopUrl: string,
 *             vscodeUrl: string, zipUrl: string } | null}
 */
export function buildCloneLinks(fullName, defaultBranch) {
  if (!isValidFullName(fullName)) return null;
  const webUrl = `https://github.com/${fullName}`;
  const httpsUrl = `${webUrl}.git`;
  const ref = defaultBranch
    ? `refs/heads/${defaultBranch.split("/").map(encodeURIComponent).join("/")}`
    : "HEAD";
  return {
    httpsUrl,
    cloneCommand: `git clone ${httpsUrl}`,
    githubDesktopUrl: `x-github-client://openRepo/${webUrl}`,
    vscodeUrl: `vscode://vscode.git/clone?url=${encodeURIComponent(httpsUrl)}`,
    zipUrl: `${webUrl}/archive/${ref}.zip`,
  };
}
