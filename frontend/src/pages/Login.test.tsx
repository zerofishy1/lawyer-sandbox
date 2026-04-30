import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { useAuthStore } from "../store/authStore";
import Login from "./Login";

const loginMock = vi.fn();

vi.mock("../api/auth", () => ({
  login: (...args: unknown[]) => loginMock(...args),
}));

describe("Login page", () => {
  beforeEach(() => {
    loginMock.mockReset();
  });

  it("submits credentials, stores session and redirects to requested page", async () => {
    loginMock.mockResolvedValue({
      access: { access_token: "token-123", token_type: "bearer" },
      user: {
        id: 1,
        username: "anna",
        role: "user",
        permissions: ["documents:read"],
        created_at: new Date().toISOString(),
      },
    });

    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={[{ pathname: "/login", state: { from: { pathname: "/projects" } } }]}>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/projects" element={<div>Projects page</div>} />
        </Routes>
      </MemoryRouter>,
    );

    await user.type(screen.getByPlaceholderText("username"), "anna");
    await user.type(screen.getByPlaceholderText("password"), "password123");
    await user.click(screen.getByRole("button", { name: "Войти" }));

    await waitFor(() => expect(screen.getByText("Projects page")).toBeInTheDocument());
    expect(loginMock).toHaveBeenCalledWith("anna", "password123");
    expect(useAuthStore.getState().access).toBe("token-123");
  });

  it("shows backend error when login fails", async () => {
    loginMock.mockRejectedValue(new Error("Invalid credentials"));

    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/login"]}>
        <Routes>
          <Route path="/login" element={<Login />} />
        </Routes>
      </MemoryRouter>,
    );

    await user.type(screen.getByPlaceholderText("username"), "anna");
    await user.type(screen.getByPlaceholderText("password"), "wrongpass");
    await user.click(screen.getByRole("button", { name: "Войти" }));

    await waitFor(() => expect(screen.getByText("Invalid credentials")).toBeInTheDocument());
  });
});
