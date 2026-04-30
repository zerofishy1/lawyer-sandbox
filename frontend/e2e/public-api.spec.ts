import { expect, test } from "@playwright/test";

test("home page renders external updates when public api is available", async ({ page }) => {
  await page.route("**/api/v1/public/legal-updates", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        items: [
          {
            title: "Legal market signal",
            summary: "External API payload is rendered on the public landing page.",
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
      }),
    });
  });

  await page.goto("/");

  await expect(page.getByRole("heading", { name: "Legal market signal" })).toBeVisible();
  await expect(page.getByText("External API payload is rendered on the public landing page.")).toBeVisible();
});

test("home page gracefully degrades when public api fails", async ({ page }) => {
  await page.route("**/api/v1/public/legal-updates", async (route) => {
    await route.fulfill({
      status: 503,
      contentType: "application/json",
      body: JSON.stringify({ detail: "Service unavailable" }),
    });
  });

  await page.goto("/");

  await expect(page.getByText("Источник временно недоступен")).toBeVisible();
});
