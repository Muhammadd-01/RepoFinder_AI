import { describe, expect, it } from "vitest";
import { readSearch, writeSearch } from "./searchParams";

describe("search URL", () => {
  it("defaults to best matches with no category", () => {
    const s = readSearch(new URLSearchParams("q=habit+tracker"));
    expect(s.match).toBe("best");
    expect(s.category).toBe("");
  });

  it("round-trips match mode and category", () => {
    const params = writeSearch({ q: "bot", match: "all", category: "Bot", filters: { language: "Python" } });
    const s = readSearch(params);
    expect(s).toMatchObject({ q: "bot", match: "all", category: "Bot", filters: { language: "Python" } });
  });

  it("keeps the default out of the URL", () => {
    expect(writeSearch({ q: "x", match: "best" }).toString()).toBe("q=x");
  });
});
