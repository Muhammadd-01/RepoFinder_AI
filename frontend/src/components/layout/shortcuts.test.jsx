import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { useGlobalShortcuts } from "./useGlobalShortcuts";

function Harness() {
  useGlobalShortcuts();
  const { pathname } = useLocation();
  return (
    <>
      <p>at {pathname}</p>
      <input aria-label="notes" />
    </>
  );
}

const renderAt = (path = "/") =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes><Route path="*" element={<Harness />} /></Routes>
    </MemoryRouter>
  );

describe("global shortcuts", () => {
  it("g then e goes to Explore", () => {
    renderAt();
    fireEvent.keyDown(window, { key: "g" });
    fireEvent.keyDown(window, { key: "e" });
    expect(screen.getByText("at /explore")).toBeInTheDocument();
  });

  it("? opens the shortcut list and / opens search when there is no box", () => {
    renderAt();
    fireEvent.keyDown(window, { key: "?" });
    expect(screen.getByText("at /shortcuts")).toBeInTheDocument();
    fireEvent.keyDown(window, { key: "/" });
    expect(screen.getByText("at /search")).toBeInTheDocument();
  });

  it("does nothing while typing in a field", () => {
    renderAt();
    const input = screen.getByLabelText("notes");
    fireEvent.keyDown(input, { key: "?" });
    expect(screen.getByText("at /")).toBeInTheDocument();
  });
});
