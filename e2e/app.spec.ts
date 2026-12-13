import { expect, test, type Page } from "@playwright/test";

const DEMO_EMAIL = "trainee@home.local";
const DEMO_PASSWORD = "Hypertrophy12!";

async function signIn(page: Page) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(DEMO_EMAIL);
  await page.getByLabel("Password").fill(DEMO_PASSWORD);
  await page.locator("form").getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("heading", { level: 1 })).toContainText(/good (morning|afternoon|evening)/i);
}

async function startFirstAvailableWorkout(page: Page) {
  await page.goto("/program");
  const start = page
    .getByRole("button", { name: "Start", exact: true })
    .and(page.locator(":enabled"));
  await expect(start.first()).toBeVisible();
  await start.first().click();
  await expect(page).toHaveURL(/\/tracker\/[a-z0-9]+/i);
}

test.describe("authentication and clearance", () => {
  test("sends anonymous visitors to sign in and shows only real dashboard data", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveURL(/\/login$/);

    await signIn(page);

    const main = page.getByRole("main");
    await expect(main.getByText("Medical clearance")).toBeVisible();
    await expect(
      main.getByText(/upper-body resistance loading is locked until your clinician's limits are recorded/i),
    ).toBeVisible();

    // Nothing is fabricated: a fresh account has no workout history.
    await expect(main.getByText(/no workouts logged yet/i)).toBeVisible();
    await expect(main.getByText("Program completion")).toBeVisible();
  });

  test("keeps a medically locked upper-body movement locked in the library", async ({ page }) => {
    await signIn(page);

    await page.goto("/exercises");
    await page.getByLabel("Search exercises").fill("row");
    const card = page.getByRole("heading", { name: "Single-Arm Dumbbell Row" });
    await expect(card).toBeVisible();
    await page.getByRole("link", { name: /single-arm dumbbell row/i }).first().click();

    await expect(page).toHaveURL(/\/exercises\/single-arm-dumbbell-row/);
    await expect(page.getByText(/medically locked/i).first()).toBeVisible();
    await expect(page.getByRole("link", { name: /open medical & safety/i })).toBeVisible();
  });
});

test.describe("logging", () => {
  test("logs a working set, finishes the session and persists it", async ({ page }) => {
    await signIn(page);
    await startFirstAvailableWorkout(page);

    const sessionUrl = page.url();
    await page.getByLabel(/^Set 1 weight in/).first().fill("6");
    await page.getByLabel("Set 1 reps").first().fill("10");
    await page.getByRole("button", { name: "Complete set 1" }).first().click();
    await expect(page.getByRole("button", { name: "Mark set 1 incomplete" }).first()).toBeVisible();

    await page.getByRole("button", { name: "Finish workout" }).click();
    await page.getByRole("button", { name: /finish & save/i }).click();
    await expect(page.getByText(/workout saved/i)).toBeVisible();

    // Reloading the finished session must still show the logged set.
    await page.goto(sessionUrl);
    await page.reload();
    await expect(page.getByText("Completed", { exact: true }).first()).toBeVisible();
    await expect(page.getByText(/this log is read-only/i)).toBeVisible();
    await expect(page.getByText(/^6 kg$/).first()).toBeVisible();

    await page.goto("/tracker");
    await expect(page.getByText(/legs & core|chest & triceps|back & biceps|shoulders & arms/i).first()).toBeVisible();
    await expect(page.getByText("No sessions yet")).toHaveCount(0);
  });

  test("records a food entry that survives a reload", async ({ page }) => {
    await signIn(page);
    await page.goto("/nutrition");

    await page.getByRole("button", { name: "Add food" }).first().click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Food").selectOption({ label: "Eggs, whole" });
    await dialog.getByLabel(/quantity \(g\)/i).fill("150");
    await dialog.getByRole("button", { name: "Log food" }).click();
    await expect(page.getByText("Eggs, whole").first()).toBeVisible();

    await page.reload();
    await expect(page.getByText("Eggs, whole").first()).toBeVisible();
  });
});

test.describe("onboarding", () => {
  test("creates a private account and completes the setup wizard", async ({ page }) => {
    const email = `e2e-${Date.now()}@home.local`;
    await page.goto("/login");
    await page.getByRole("tab", { name: "Create account" }).click();
    await page.getByLabel("Name").fill("E2E Trainee");
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Password").fill("E2ePassword123!");
    await page.locator("form").getByRole("button", { name: "Create account" }).click();

    await expect(page).toHaveURL(/\/onboarding$/);
    await expect(page.getByText(/setup, step 1 of 4/i)).toBeVisible();

    await page.getByRole("button", { name: /continue/i }).click();
    await expect(page.getByText(/setup, step 2 of 4/i)).toBeVisible();
    await page.getByRole("button", { name: /skip for now/i }).click();
    await expect(page.getByText(/setup, step 3 of 4/i)).toBeVisible();
    await page.getByRole("button", { name: /continue/i }).click();
    await expect(page.getByText(/setup, step 4 of 4/i)).toBeVisible();
    await page.getByRole("button", { name: /finish setup/i }).click();

    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole("heading", { level: 1 })).toContainText(/good (morning|afternoon|evening)/i);
    // A new account starts with a pending clearance and no invented history.
    await expect(page.getByText(/upper-body resistance loading is locked/i)).toBeVisible();
  });
});
