import { beforeEach, describe, expect, it } from "vitest";
import { getTheme, setTheme } from "./theme";

describe("theme", () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.className = "";
  });

  it("defaults to following the system", () => {
    expect(getTheme()).toBe("system");
  });

  it("stores the choice and paints the page", () => {
    setTheme("light");
    expect(getTheme()).toBe("light");
    expect(document.documentElement.classList.contains("light")).toBe(true);
    setTheme("dark");
    expect(document.documentElement.classList.contains("dark")).toBe(true);
    expect(document.documentElement.classList.contains("light")).toBe(false);
  });

  it("ignores garbage in storage", () => {
    localStorage.setItem("repofinder.theme", "neon");
    expect(getTheme()).toBe("system");
  });
});
