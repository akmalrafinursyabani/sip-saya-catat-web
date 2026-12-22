import { expect, test } from "@playwright/test";
import { makeUniqueEmail } from "./helpers/testData.js";
import { AuthPage } from "./pages/AuthPage.js";

test.describe("Authentication & Session Management (TC-001 to TC-004)", () => {
  test("TC-001 & TC-004: register valid user, see welcome greeting, cancel & confirm sign out", async ({
    page,
  }) => {
    const email = makeUniqueEmail("auth");
    const auth = new AuthPage(page);

    await auth.goto();
    await auth.register(email, "SecurePass123");

    // Lands on Dashboard with personalized greeting
    await expect(page.getByText(`Welcome, ${email}!`)).toBeVisible();

    // TC-004 Step 1-2: Sign out -> Cancel keeps user signed in
    await page.getByRole("button", { name: "Sign out" }).click();
    const dialog = page.locator("dialog[open]");
    await expect(dialog).toBeVisible();
    await dialog.getByRole("button", { name: "Cancel" }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByText(`Welcome, ${email}!`)).toBeVisible();

    // TC-004 Step 3: Sign out -> Confirm returns to Auth screen
    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(dialog).toBeVisible();
    await dialog.getByRole("button", { name: "Sign out" }).click();
    await expect(auth.emailInput).toBeVisible();
  });

  test("TC-002: login with wrong password shows concise danger banner without Retry button", async ({
    page,
  }) => {
    const email = makeUniqueEmail("wrongpass");
    const auth = new AuthPage(page);

    // Seed a real account first, then sign out
    await auth.goto();
    await auth.register(email, "CorrectPass123");
    await expect(page.getByText(`Welcome, ${email}!`)).toBeVisible();

    await page.getByRole("button", { name: "Sign out" }).click();
    await page.locator("dialog[open]").getByRole("button", { name: "Sign out" }).click();
    await expect(auth.emailInput).toBeVisible();

    // Attempt login with wrong password
    await auth.signIn(email, "WrongPass999");

    await expect(auth.alertBanner).toBeVisible();
    await expect(auth.alertBanner).toContainText("Incorrect email or password. Please try again.");
    await expect(auth.alertBanner.getByRole("button", { name: "Try again" })).toHaveCount(0);
  });

  test("TC-003: password boundary blocks 7-char password and accepts 8-char password", async ({
    page,
  }) => {
    const email = makeUniqueEmail("boundary");
    const auth = new AuthPage(page);

    await auth.goto();
    await auth.register(email, "1234567");

    // 7 chars -> inline validation error blocks submit
    await expect(page.getByText("Use at least 8 characters so your notes stay protected.")).toBeVisible();
    await expect(auth.emailInput).toHaveAttribute("name", "email");

    // 8 chars -> succeeds cleanly
    await auth.passwordInput.fill("12345678");
    await auth.submitButton.click();
    await expect(page.getByText(`Welcome, ${email}!`)).toBeVisible();
  });
});
