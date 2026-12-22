import { expect, test } from "@playwright/test";
import { makeUniqueEmail } from "./helpers/testData.js";
import { AuthPage } from "./pages/AuthPage.js";
import { DashboardPage } from "./pages/DashboardPage.js";
import { EditorPage } from "./pages/EditorPage.js";

test.describe("Mobile Responsive Master-Detail UX (TC-018)", () => {
  test("TC-018: mobile viewport (390x844) navigates List -> Editor -> Back cleanly", async ({
    page,
  }) => {
    const email = makeUniqueEmail("mobile");
    const auth = new AuthPage(page);
    const dashboard = new DashboardPage(page);
    const editor = new EditorPage(page);

    await auth.goto();
    await auth.register(email, "SecurePass123");

    // Lands on full-screen Notes List (sidebar visible, editor hidden)
    await expect(dashboard.sidebar).toBeVisible();
    await expect(editor.titleInput).toBeHidden();

    // Create a note -> switches cleanly to full-screen Editor (sidebar hidden)
    await dashboard.createNewNote();
    await expect(editor.titleInput).toBeVisible();
    await expect(dashboard.sidebar).toBeHidden();
    await expect(editor.mobileBackButton).toBeVisible();

    await editor.setTitle("Mobile Master Detail");
    await editor.waitUntilSaved();

    // Tap Back -> returns to full-screen Notes List showing the saved note
    await editor.mobileBackButton.click();
    await expect(dashboard.sidebar).toBeVisible();
    await expect(editor.titleInput).toBeHidden();
    await expect(dashboard.sidebar).toContainText("Mobile Master Detail");
  });
});
