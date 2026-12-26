import { expect } from "@playwright/test";

/**
 * Page Object Model for the authenticated Notes Dashboard sidebar,
 * search/sort toolbar, preferences bar (EN/ID + Theme), and confirmation dialogs.
 */
export class DashboardPage {
  constructor(page) {
    this.page = page;

    this.newNoteButton = page.getByRole("button", { name: "New note" });
    this.sidebar = page.locator("aside");
    this.noteCards = this.sidebar.locator("li.ssc-note-item");

    // Search & sort controls in SidebarNoteList.jsx
    this.searchInput = page.getByPlaceholder("Search notes…");
    this.clearSearchButton = page.getByRole("button", { name: "Clear search" });
    this.latestSortButton = page.getByRole("button", { name: "Latest", exact: true });
    this.oldestSortButton = page.getByRole("button", { name: "Oldest", exact: true });

    // Locale controls in PreferencesBar.jsx
    this.enButton = page.getByRole("button", { name: "EN", exact: true });
    this.idButton = page.getByRole("button", { name: "ID", exact: true });

    // Native <dialog> rendered by ConfirmDialog.jsx
    this.openDialog = page.locator("dialog[open]");
  }

  async createNewNote() {
    const previousCount = await this.noteCards.count();
    await this.newNoteButton.click();
    await expect(this.noteCards).toHaveCount(previousCount + 1);
    await expect(this.page.getByPlaceholder("Note title…")).toHaveValue("");
  }

  async search(query) {
    await this.searchInput.fill(query);
  }

  async clearSearch() {
    await this.clearSearchButton.click();
  }

  async selectSort(order) {
    if (order === "oldest") {
      await this.oldestSortButton.click();
    } else {
      await this.latestSortButton.click();
    }
  }

  themeButton(label) {
    return this.page.getByRole("button", { name: label, exact: true });
  }

  async selectTheme(label) {
    await this.themeButton(label).click();
  }

  async switchLanguage(code) {
    if (code === "id") {
      await this.idButton.click();
    } else {
      await this.enButton.click();
    }
  }

  noteTrashButton(noteTitle) {
    return this.sidebar.getByRole("button", { name: `Delete ${noteTitle}` });
  }

  async openDeleteDialogForNote(noteTitle) {
    await this.noteTrashButton(noteTitle).click();
    await expect(this.openDialog).toBeVisible();
  }

  dialogConfirmButton() {
    return this.openDialog.locator('button[value="confirm"]');
  }

  dialogCancelButton() {
    return this.openDialog.locator('button[value="cancel"]');
  }
}
