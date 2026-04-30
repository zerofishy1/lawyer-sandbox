import { describe, expect, it, vi } from "vitest";

import { authFetch } from "./authFetch";
import { useAuthStore } from "../store/authStore";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("authFetch", () => {
  it("refreshes access token and retries request after 401", async () => {
    useAuthStore.setState({
      access: "expired-token",
      user: {
        id: 1,
        username: "anna",
        role: "user",
        permissions: ["documents:read"],
        created_at: new Date().toISOString(),
      },
    });

    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response(null, { status: 401 }))
      .mockResolvedValueOnce(jsonResponse({ access_token: "new-token", token_type: "bearer" }))
      .mockResolvedValueOnce(
        jsonResponse({
          id: 1,
          username: "anna",
          role: "user",
          permissions: ["documents:read"],
          created_at: new Date().toISOString(),
        }),
      )
      .mockResolvedValueOnce(jsonResponse({ items: [] }));

    vi.stubGlobal("fetch", fetchMock);

    const response = await authFetch("/api/v1/documents");

    expect(response.ok).toBe(true);
    expect(useAuthStore.getState().access).toBe("new-token");
    expect(fetchMock).toHaveBeenCalledTimes(4);
    expect(fetchMock.mock.calls[3]?.[1]).toMatchObject({
      headers: expect.objectContaining({ Authorization: "Bearer new-token" }),
    });
  });

  it("clears session when refresh fails", async () => {
    useAuthStore.setState({
      access: "expired-token",
      user: {
        id: 5,
        username: "max",
        role: "user",
        permissions: ["documents:read"],
        created_at: new Date().toISOString(),
      },
    });

    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response(null, { status: 401 }))
      .mockResolvedValueOnce(new Response(null, { status: 401 }));

    vi.stubGlobal("fetch", fetchMock);

    const response = await authFetch("/api/v1/documents");

    expect(response.status).toBe(401);
    expect(useAuthStore.getState().access).toBeNull();
    expect(useAuthStore.getState().user).toBeNull();
  });
});
