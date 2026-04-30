import { render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import LegalUpdatesFeed from "./LegalUpdatesFeed";

const fetchLegalUpdatesMock = vi.fn();

vi.mock("../api/public", () => ({
  fetchLegalUpdates: (...args: unknown[]) => fetchLegalUpdatesMock(...args),
}));

describe("LegalUpdatesFeed", () => {
  beforeEach(() => {
    fetchLegalUpdatesMock.mockReset();
  });

  it("renders normalized external items", async () => {
    fetchLegalUpdatesMock.mockResolvedValue({
      items: [
        {
          title: "Contract automation news",
          summary: "Summary from external source",
          source: "News API",
          url: "https://example.com/news",
          image_url: null,
          published_at: "2026-04-15T10:00:00Z",
        },
      ],
      source: "live",
      degraded: false,
      message: null,
      fetched_at: "2026-04-15T10:00:00Z",
    });

    render(<LegalUpdatesFeed />);

    await waitFor(() => expect(screen.getByText("Contract automation news")).toBeInTheDocument());
    expect(screen.getByText("Summary from external source")).toBeInTheDocument();
    expect(screen.getByText("онлайн")).toBeInTheDocument();
  });

  it("shows graceful degradation state when external api fails", async () => {
    fetchLegalUpdatesMock.mockRejectedValue(new Error("External API is offline"));

    render(<LegalUpdatesFeed />);

    await waitFor(() => expect(screen.getByText("Источник временно недоступен")).toBeInTheDocument());
    expect(screen.getByText("External API is offline")).toBeInTheDocument();
  });
});
