import { expect } from "@playwright/test";

/**
 * COACH MODE — ROUND 1: DashboardPage POM
 *
 * Inspect `src/components/SidebarNoteList.jsx`, `src/components/PreferencesBar.jsx`,
 * and `src/components/ConfirmDialog.jsx` to fill in the locators and methods below.
 *
 * Tips:
 * - Prefer `getByRole`, `getByLabel`, `getByPlaceholder`, or `locator("dialog[open]")`.
 * - Remember `{ exact: true }` when two labels share a substring!
 */
export class DashboardPage {
  constructor(page) {
    this.page = page;

    // TODO (1): Locate the "+ New note" button in SidebarNoteList.jsx
    this.newNoteButton = page.getByRole("button", { name: "New note" });

    // TODO (2): Locate the sidebar <aside> landmark (Hint: `page.locator("aside")`)
    this.sidebar = page.locator("aside");

    // TODO (3): Locate the EN and ID language buttons inside PreferencesBar.jsx
    // Hint: use `{ name: "EN", exact: true }` and `{ name: "ID", exact: true }`
    this.enButton = page.getByRole("button", {name: "EN", exact: true});
    this.idButton = page.getByRole("button", {name: "ID", exact: true});

    // TODO (4): Locate the currently open native <dialog> (Hint: `page.locator("dialog[open]")`)
    this.openDialog = page.locator("dialog[open]");
  }

  async createNewNote() {
    // TODO (5): Click `newNoteButton` and wait for the "New note created!" toast or editor title input
    await this.newNoteButton.click();
    await expect(this.page.getByPlaceholder("Note title…")).toBeVisible();
  }

  async switchLanguage(code) {
    // TODO (6): Click `this.idButton` when code === "id", otherwise `this.enButton`
    // await when code === id this.idButton.click() => I want to create the logic of ID button is clicked. If in Kotlin, it may look like this:
    code === "id" ? await this.idButton.click() : await this.enButton.click()
  }

  noteTrashButton(noteTitle) {
    // TODO (7): Return the Trash button for a specific note card.
    // Hint: Check `SidebarNoteList.jsx` -> `aria-label={t("deleteNoteAria", { title: noteTitle })}`
    // which renders `Delete <noteTitle>`!
    return this.sidebar.getByRole("button", { name: `Delete ${noteTitle}` });
  }

  async openDeleteDialogForNote(noteTitle) {
    // TODO (8): Click `this.noteTrashButton(noteTitle)` and expect `this.openDialog` to be visible
    await this.noteTrashButton(noteTitle).click();
    await expect(this.openDialog).toBeVisible();
  }

  dialogConfirmButton() {
    // TODO (9): Return the confirm button inside `this.openDialog`
    // Hint: `<button type="submit" value="confirm">` -> `this.openDialog.locator('button[value="confirm"]')`
    return this.openDialog.locator('button[value="confirm"]');
  }

  dialogCancelButton() {
    // TODO (10): Return the Cancel button inside `this.openDialog`
    return this.openDialog.locator('button[value="cancel"]');
  }
}
