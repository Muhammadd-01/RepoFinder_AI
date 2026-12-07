import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import ConfirmHost from "../components/ui/ConfirmHost";
import ErrorBoundary from "../components/ui/ErrorBoundary";
import { api, ApiError } from "./apiClient";
import { confirm } from "./confirm";
import { friendlyError, GENERIC_ERROR } from "./errors";
import { safeUrl } from "./safeUrl";

afterEach(() => vi.restoreAllMocks());

describe("what visitors see when something fails", () => {
  it("shows API messages but never code errors", () => {
    expect(friendlyError(new ApiError(404, "not_found", "Not found on GitHub."))).toBe("Not found on GitHub.");
    expect(friendlyError(new TypeError("Cannot read properties of undefined"))).toBe(GENERIC_ERROR);
  });

  it("replaces platform errors that our API didn't write", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ error: { code: "FUNCTION_INVOCATION_FAILED", message: "Traceback in index.py" } }), { status: 500 })
    );
    await expect(api("/x")).rejects.toThrow(/Something went wrong on our side/);
  });

  it("shows a friendly page when a page crashes", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const Broken = () => {
      throw new Error("secret stack");
    };
    render(<ErrorBoundary><Broken /></ErrorBoundary>);
    expect(screen.getByText("This page hit a bump")).toBeInTheDocument();
    expect(screen.queryByText(/secret stack/)).not.toBeInTheDocument();
  });
});

describe("confirm", () => {
  beforeAll(() => {
    // jsdom has no modal dialogs
    HTMLDialogElement.prototype.showModal = function () {
      this.open = true;
    };
  });

  it.each([["Delete", true], ["Cancel", false]])("%s resolves to %s", async (button, expected) => {
    render(<ConfirmHost />);
    const answer = confirm({ title: "Delete it?", confirmLabel: "Delete" });
    fireEvent.click(await screen.findByRole("button", { name: button }));
    expect(await answer).toBe(expected);
    await waitFor(() => expect(screen.queryByText("Delete it?")).not.toBeInTheDocument());
  });
});

describe("safeUrl", () => {
  it.each([
    ["https://react.dev", "https://react.dev/"],
    ["example.com/blog", "https://example.com/blog"],
    ["javascript:alert(1)", null],
    ["https://github.com@evil.example", null],
    ["", null],
    [null, null],
  ])("%s -> %s", (input, expected) => expect(safeUrl(input)).toBe(expected));
});
