import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { AuthContext } from "./authContext";
import ProtectedRoute from "./ProtectedRoute";
import { safeNextPath } from "./safeNextPath";
import { authErrorMessage } from "./authErrors";

function LoginProbe() {
  const location = useLocation();
  return <p>login page {location.search}</p>;
}

function renderGuarded(auth, path = "/dashboard?tab=saved") {
  return render(
    <AuthContext.Provider value={auth}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/login" element={<LoginProbe />} />
          <Route element={<ProtectedRoute />}>
            <Route path="/dashboard" element={<p>secret dashboard</p>} />
          </Route>
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>
  );
}

describe("ProtectedRoute", () => {
  it("sends guests to sign in and remembers where they were going", () => {
    renderGuarded({ user: null, loading: false });
    expect(screen.queryByText("secret dashboard")).not.toBeInTheDocument();
    expect(screen.getByText(/login page/)).toHaveTextContent("?next=%2Fdashboard%3Ftab%3Dsaved");
  });

  it("shows nothing private while the session is loading", () => {
    renderGuarded({ user: null, loading: true });
    expect(screen.queryByText("secret dashboard")).not.toBeInTheDocument();
    expect(screen.getByRole("status")).toBeInTheDocument();
  });

  it("renders the page for a signed-in user", () => {
    renderGuarded({ user: { id: "u1" }, loading: false });
    expect(screen.getByText("secret dashboard")).toBeInTheDocument();
  });
});

describe("safeNextPath", () => {
  it.each([
    ["/dashboard?tab=saved", "/dashboard?tab=saved"],
    ["/repo/facebook/react", "/repo/facebook/react"],
    ["https://evil.example", "/dashboard"],
    ["//evil.example", "/dashboard"],
    ["/\\evil.example", "/dashboard"],
    ["/\t/evil.example", "/dashboard"],
    ["/\n/evil.example", "/dashboard"],
    ["/x/..//evil.example", "/dashboard"],
    ["javascript:alert(1)", "/dashboard"],
    ["/login", "/dashboard"],
    ["/reset-password?x=1", "/dashboard"],
    [undefined, "/dashboard"],
  ])("%s -> %s", (input, expected) => {
    expect(safeNextPath(input)).toBe(expected);
  });
});

describe("authErrorMessage", () => {
  it("explains wrong credentials without saying which part was wrong", () => {
    expect(authErrorMessage({ code: "invalid_credentials" })).toMatch(/don't match/);
  });
  it("explains rate limits", () => {
    expect(authErrorMessage({ status: 429 })).toMatch(/Too many attempts/);
  });
  it("falls back to a generic message", () => {
    expect(authErrorMessage(new TypeError("x.y is undefined"))).toBe("Something went wrong. Try again.");
    expect(authErrorMessage({})).toBe("Something went wrong. Try again.");
  });
});
