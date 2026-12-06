import { render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import SystemStatus from "./SystemStatus";

function renderWithQuery(ui) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

afterEach(() => vi.restoreAllMocks());

describe("SystemStatus", () => {
  it("shows GitHub quota when the API is healthy", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({
          status: "ok",
          missing_config: [],
          github: { ok: true, rate_limit: { search: { remaining: 30, limit: 30 }, core: { remaining: 5000, limit: 5000 } } },
          supabase: { ok: true },
          llm_enabled: false,
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );
    renderWithQuery(<SystemStatus />);
    expect(await screen.findByText(/search 30\/30 per minute/)).toBeInTheDocument();
  });

  it("shows an error when the API is unreachable", async () => {
    vi.spyOn(globalThis, "fetch").mockRejectedValue(new TypeError("Failed to fetch"));
    renderWithQuery(<SystemStatus />);
    expect(await screen.findByText(/Could not reach the server/)).toBeInTheDocument();
  });
});
