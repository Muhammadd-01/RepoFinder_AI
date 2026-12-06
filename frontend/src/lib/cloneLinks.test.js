import { describe, expect, it } from "vitest";
import { buildCloneLinks, isValidFullName } from "./cloneLinks";

describe("buildCloneLinks", () => {
  it("builds every clone option for a normal repository", () => {
    const links = buildCloneLinks("facebook/react", "main");
    expect(links).toEqual({
      httpsUrl: "https://github.com/facebook/react.git",
      cloneCommand: "git clone https://github.com/facebook/react.git",
      githubDesktopUrl: "x-github-client://openRepo/https://github.com/facebook/react",
      vscodeUrl: "vscode://vscode.git/clone?url=https%3A%2F%2Fgithub.com%2Ffacebook%2Freact.git",
      zipUrl: "https://github.com/facebook/react/archive/refs/heads/main.zip",
    });
  });

  it("uses HEAD when the default branch is unknown", () => {
    expect(buildCloneLinks("a/b").zipUrl).toBe("https://github.com/a/b/archive/HEAD.zip");
  });

  it("encodes branch names but keeps slashes", () => {
    expect(buildCloneLinks("a/b", "release/v1 beta").zipUrl).toBe(
      "https://github.com/a/b/archive/refs/heads/release/v1%20beta.zip"
    );
  });

  it("accepts dots, dashes and underscores in repo names", () => {
    expect(buildCloneLinks("vercel/next.js")).not.toBeNull();
    expect(buildCloneLinks("my-org/my_repo-2")).not.toBeNull();
  });

  it.each([
    "", "react", "a/b/c", "a/..", "-bad/repo", "own er/repo",
    "owner/repo;rm -rf ~", "owner/repo && calc", "owner/$(whoami)", null, undefined,
  ])("rejects unsafe or malformed name %s", (name) => {
    expect(isValidFullName(name)).toBe(false);
    expect(buildCloneLinks(name)).toBeNull();
  });
});
