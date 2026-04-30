import { expect, test, type Page } from "@playwright/test";

const userPayload = {
  id: 1,
  username: "anna",
  role: "user",
  permissions: [
    "documents:create",
    "documents:read",
    "documents:update",
    "documents:delete",
    "documents:analyze",
    "documents:download",
  ],
  created_at: "2026-04-15T10:00:00Z",
};

async function installWindowOverrides(page: Page) {
  await page.addInitScript(() => {
    window.confirm = () => true;
    (window as any).__openedUrls = [];
    window.open = ((url?: string | URL | undefined) => {
      (window as any).__openedUrls.push(String(url ?? ""));
      return null;
    }) as typeof window.open;
  });
}

test.beforeEach(async ({ page }) => {
  await installWindowOverrides(page);
});

test("login and logout flow works in browser", async ({ page }) => {
  await page.route("**/auth/login", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        access: { access_token: "access-token", token_type: "bearer" },
        user: userPayload,
      }),
    });
  });
  await page.route("**/auth/logout", async (route) => {
    await route.fulfill({ status: 204, body: "" });
  });
  await page.route("**/auth/refresh", async (route) => {
    await route.fulfill({ status: 401, body: "" });
  });

  await page.goto("/login");
  await page.getByPlaceholder("username").fill("anna");
  await page.getByPlaceholder("password").fill("password123");
  await page.getByRole("button", { name: "Войти" }).click();

  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByText("Готово к работе")).toBeVisible();

  await page.getByRole("button", { name: "Пользователь" }).click();
  await page.getByRole("button", { name: "Выйти" }).click();

  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole("heading", { name: "Вход" })).toBeVisible();
});

test("protected route restores session through refresh endpoint", async ({ page }) => {
  await page.route("**/auth/refresh", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ access_token: "restored-token", token_type: "bearer" }),
    });
  });
  await page.route("**/auth/me", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(userPayload),
    });
  });

  await page.goto("/dashboard");

  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByText("Быстрые действия")).toBeVisible();
  await expect(page.getByText("anna")).toBeVisible();
});
