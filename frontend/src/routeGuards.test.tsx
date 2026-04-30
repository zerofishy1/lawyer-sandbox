import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it } from "vitest";

import { PERMISSIONS } from "./auth/permissions";
import RequireAuth from "./RequireAuth";
import RequirePermission from "./RequirePermission";
import { useAuthStore } from "./store/authStore";

describe("route guards", () => {
  it("redirects anonymous users to login", () => {
    useAuthStore.setState({ access: null, user: null });

    render(
      <MemoryRouter initialEntries={["/projects"]}>
        <Routes>
          <Route element={<RequireAuth />}>
            <Route path="/projects" element={<div>Protected area</div>} />
          </Route>
          <Route path="/login" element={<div>Login page</div>} />
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.getByText("Login page")).toBeInTheDocument();
  });

  it("redirects authenticated users without permission to forbidden", () => {
    useAuthStore.setState({
      access: "token",
      user: {
        id: 2,
        username: "kate",
        role: "manager",
        permissions: [PERMISSIONS.DOCUMENT_READ],
        created_at: new Date().toISOString(),
      },
    });

    render(
      <MemoryRouter initialEntries={["/settings"]}>
        <Routes>
          <Route element={<RequirePermission permission={PERMISSIONS.USER_ROLE_MANAGE} />}>
            <Route path="/settings" element={<div>Settings</div>} />
          </Route>
          <Route path="/forbidden" element={<div>Forbidden page</div>} />
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.getByText("Forbidden page")).toBeInTheDocument();
  });
});
