import { describe, expect, it } from "vitest";
import { collectionToMarkdown, slugify } from "./collectionMarkdown";

describe("collectionToMarkdown", () => {
  it("groups by language when there is more than one", () => {
    const md = collectionToMarkdown({
      name: "My tools",
      description: "Handy things",
      items: [
        { repository_full_name: "a/x", repository_url: "https://github.com/a/x", primary_language: "Go", description: "fast\nthing" },
        { repository_full_name: "b/y", primary_language: null },
      ],
    });
    expect(md).toContain("# My tools\n\nHandy things");
    expect(md).toContain("## Go\n\n- [a/x](https://github.com/a/x) - fast thing");
    expect(md).toContain("## Other\n\n- [b/y](https://github.com/b/y)");
    expect(md.indexOf("## Go")).toBeLessThan(md.indexOf("## Other"));
  });

  it("makes safe file names", () => {
    expect(slugify("My Best Tools!! 2026")).toBe("my-best-tools-2026");
    expect(slugify("***")).toBe("collection");
  });
});
