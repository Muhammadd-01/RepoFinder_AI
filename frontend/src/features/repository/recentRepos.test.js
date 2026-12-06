import { beforeEach, describe, expect, it } from "vitest";
import { addRecentRepo, clearRecentRepos, MAX_RECENT } from "./recentRepos";

const repo = (n) => ({ full_name: `o/r${n}`, description: "d", language: "Go", stars: n, owner: { avatar_url: "a" } });

describe("recent repositories", () => {
  beforeEach(() => clearRecentRepos());

  it("puts the newest first and de-duplicates case-insensitively", () => {
    addRecentRepo(repo(1));
    addRecentRepo(repo(2));
    addRecentRepo({ ...repo(1), full_name: "O/R1" });
    const saved = JSON.parse(localStorage.getItem("repofinder.recentRepos"));
    expect(saved.map((r) => r.full_name)).toEqual(["O/R1", "o/r2"]);
  });

  it("keeps at most MAX_RECENT entries", () => {
    for (let i = 0; i < MAX_RECENT + 5; i += 1) addRecentRepo(repo(i));
    expect(JSON.parse(localStorage.getItem("repofinder.recentRepos"))).toHaveLength(MAX_RECENT);
  });
});
