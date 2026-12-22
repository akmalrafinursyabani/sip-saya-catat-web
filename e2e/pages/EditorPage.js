import { expect } from "@playwright/test";

/**
 * COACH MODE — ROUND 1: EditorPage POM
 *
 * Inspect `src/components/NoteEditor.jsx`, `src/components/RichTextDocument.jsx`,
 * and `src/components/RichTextToolbar.jsx` to fill in the locators and methods below.
 */
export class EditorPage {
  constructor(page) {
    this.page = page;

    // TODO (1): Locate the note title input (Hint: `getByPlaceholder("Note title…")`)
    this.titleInput = page.getByPlaceholder("Note title…");

    // TODO (2): Locate the unified rich-text body surface
    // Hint: RichTextDocument.jsx renders `role="textbox"` with `aria-multiline="true"`
    this.bodyEditor = page.locator('[role="textbox"][aria-multiline="true"]');

    // TODO (3): Locate the Bold, Italic, and Underline toolbar buttons
    // Hint: Check `RichTextToolbar.jsx` -> `aria-label={t("toolbarBold")}` ("Bold (Ctrl+B)")
    this.boldButton = page.getByRole("button", { name: "Bold (Ctrl+B)" });
    this.italicButton = page.getByRole("button", { name: "Italic (Ctrl+I)" });
    this.underlineButton = page.getByRole("button", { name: "Underline (Ctrl+U)" });

    // TODO (4): Locate the mobile Back button (`aria-label="Back to notes list"`)
    this.mobileBackButton = page.getByRole("button", { name: "Back to notes list" });
  }

  async setTitle(title) {
    // TODO (5): Fill `this.titleInput` with `title`
    await this.titleInput.fill(title);
  }

  async waitUntilSaved() {
    // TODO (6): Expect the status pill text "Saved to your account" to be visible
    // (Use a slightly generous timeout like `{ timeout: 6000 }` since auto-save debounces 600ms!)
    await expect(this.page.getByText("Saved to your account")).toBeVisible({ timeout: 6000 });
  }

  async pressFormatShortcut(key) {
    // TODO (7): Press Control+b / Control+i / Control+u on the keyboard
    // Hint: `await this.page.keyboard.press(\`Control+${key}\`)`
    await this.page.keyboard.press(`Control+${key}`);
  }
}
