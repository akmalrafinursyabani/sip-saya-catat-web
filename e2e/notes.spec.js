import { expect, test } from "@playwright/test";
import { makeUniqueEmail } from "./helpers/testData.js";
import { AuthPage } from "./pages/AuthPage.js";
import { DashboardPage } from "./pages/DashboardPage.js";
import { EditorPage } from "./pages/EditorPage.js";

async function signUpFreshUser(page, prefix) {
  const email = makeUniqueEmail(prefix);
  const auth = new AuthPage(page);
  await auth.goto();
  await auth.register(email, "SecurePass123");
  await expect(page.getByText(`Welcome, ${email}!`)).toBeVisible();
  return email;
}

/**
 * Selects an exact substring inside the unified rich-text editor so shortcut tests
 * don't depend on fragile pixel mouse-drag coordinates across OS font renderers.
 */
async function selectSubstringInEditor(editorLocator, substring) {
  await editorLocator.evaluate((root, target) => {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let node = walker.nextNode();
    while (node) {
      const idx = node.textContent.indexOf(target);
      if (idx !== -1) {
        const range = document.createRange();
        range.setStart(node, idx);
        range.setEnd(node, idx + target.length);
        const sel = window.getSelection();
        sel.removeAllRanges();
        sel.addRange(range);
        return;
      }
      node = walker.nextNode();
    }
    throw new Error(`Substring not found in editor: ${target}`);
  }, substring);
}

test.describe("Notes CRUD, Localization, Rich-Text & 2s Delete Guard (TC-005 to TC-016)", () => {
  test("TC-005 & TC-007: create note, persist across reload, and switch EN <-> ID instantly", async ({
    page,
  }) => {
    await signUpFreshUser(page, "crud");
    const dashboard = new DashboardPage(page);
    const editor = new EditorPage(page);

    await dashboard.createNewNote();
    await editor.setTitle("Sprint 3 Kickoff");
    await editor.bodyEditor.click();
    await page.keyboard.type("Verify Playwright E2E persistence.");
    await editor.waitUntilSaved();

    // Reload and confirm server persistence
    await page.reload();
    await expect(editor.titleInput).toHaveValue("Sprint 3 Kickoff");
    await expect(editor.bodyEditor).toContainText("Verify Playwright E2E persistence.");

    // TC-007: Switch EN -> ID -> EN without reload
    await dashboard.switchLanguage("id");
    await expect(page.getByRole("button", { name: "Catatan baru" })).toBeVisible();
    await expect(dashboard.sidebar).toContainText(/\d{1,2}\s+[A-Z][a-z]+\s+\d{4}/);

    await dashboard.switchLanguage("en");
    await expect(dashboard.newNoteButton).toBeVisible();
    await expect(dashboard.sidebar).toContainText(/[A-Z][a-z]+,\s+\d{1,2}\s+\d{4}/);
  });

  test("TC-009 & TC-010: highlight B/I/U formatting and collapsed Ctrl+B toggle regression (BUG-003)", async ({
    page,
  }) => {
    await signUpFreshUser(page, "richtext");
    const dashboard = new DashboardPage(page);
    const editor = new EditorPage(page);

    await dashboard.createNewNote();
    await editor.setTitle("Formatting Check");
    await editor.bodyEditor.click();
    await page.keyboard.type("My Note is Awesome, right?");

    // TC-009: Highlight specific words and apply Bold, Underline, Italic
    await selectSubstringInEditor(editor.bodyEditor, "Note");
    await editor.pressFormatShortcut("b");
    await selectSubstringInEditor(editor.bodyEditor, "Awesome");
    await editor.pressFormatShortcut("u");
    await selectSubstringInEditor(editor.bodyEditor, "right");
    await editor.pressFormatShortcut("i");

    await expect(editor.bodyEditor.locator("span.font-bold", { hasText: "Note" })).toBeVisible();
    await expect(editor.bodyEditor.locator("span.underline", { hasText: "Awesome" })).toBeVisible();
    await expect(editor.bodyEditor.locator("span.italic", { hasText: "right" })).toBeVisible();

    // TC-010 (BUG-003 regression): Collapsed cursor Ctrl+B stays active after key release
    await editor.bodyEditor.click();
    await page.keyboard.press("End");
    await page.keyboard.press("Enter");

    await editor.pressFormatShortcut("b");
    await expect(editor.boldButton).toHaveAttribute("aria-pressed", "true");
    await page.keyboard.type("Hello");

    await editor.pressFormatShortcut("b");
    await expect(editor.boldButton).toHaveAttribute("aria-pressed", "false");
    await page.keyboard.type(" world");

    const secondBlock = editor.bodyEditor.locator(".rich-doc-block").nth(1);
    await expect(secondBlock.locator("span.font-bold", { hasText: "Hello" })).toBeVisible();
    await expect(secondBlock).toContainText("Hello world");
    await expect(secondBlock.locator("span.font-bold", { hasText: "world" })).toHaveCount(0);
  });

  test("TC-011 & TC-012: markdown auto-lists and 5-paragraph paste with zero line overlap (BUG-004)", async ({
    page,
  }) => {
    await signUpFreshUser(page, "lists");
    const dashboard = new DashboardPage(page);
    const editor = new EditorPage(page);

    await dashboard.createNewNote();
    await editor.setTitle("Lists & Long Paste");
    await editor.bodyEditor.click();

    // TC-011: Markdown-style auto-lists ("- ", "1. ", "a. ")
    await page.keyboard.type("- Bullet item");
    await page.keyboard.press("Enter");
    await page.keyboard.press("Enter"); // Exit bullet list back to body
    await page.keyboard.type("1. Numbered step");
    await page.keyboard.press("Enter");
    await page.keyboard.press("Enter"); // Exit numbered list back to body
    await page.keyboard.type("a. Alpha choice");

    await expect(
      editor.bodyEditor.locator('[data-block-type="bullet_list"][data-list-prefix="•"]'),
    ).toContainText("Bullet item");
    await expect(
      editor.bodyEditor.locator('[data-block-type="numbered_list"][data-list-prefix="1."]'),
    ).toContainText("Numbered step");
    await expect(
      editor.bodyEditor.locator('[data-block-type="alpha_list"][data-list-prefix="a."]'),
    ).toContainText("Alpha choice");

    // TC-012 (BUG-004 regression): Paste 5 long paragraphs & verify bounding boxes never collide
    await dashboard.createNewNote();
    await editor.setTitle("Pasting Long Text");
    await editor.bodyEditor.click();

    const longParagraph =
      "Lorem ipsum dolor sit amet, consectetur adipiscing elit. Suspendisse vitae purus lacus. " +
      "Phasellus porta neque quis tincidunt ullamcorper. Praesent pretium libero nec interdum viverra. " +
      "Aenean vel mi sit amet ligula suscipit hendrerit quis a ligula.";
    const fiveParagraphs = Array.from({ length: 5 }, (_, i) => `Paragraph ${i + 1}: ${longParagraph}`).join(
      "\n",
    );

    await editor.bodyEditor.evaluate((el, text) => {
      const clipboardData = new window.DataTransfer();
      clipboardData.setData("text/plain", text);
      el.dispatchEvent(new window.ClipboardEvent("paste", { clipboardData, bubbles: true, cancelable: true }));
    }, fiveParagraphs);

    const blocks = editor.bodyEditor.locator(".rich-doc-block");
    await expect(blocks).toHaveCount(5);

    const boxes = [];
    for (let i = 0; i < 5; i += 1) {
      const box = await blocks.nth(i).boundingBox();
      expect(box).not.toBeNull();
      expect(box.height).toBeGreaterThan(40);
      boxes.push(box);
    }

    for (let i = 0; i < boxes.length - 1; i += 1) {
      expect(boxes[i].y + boxes[i].height).toBeLessThanOrEqual(boxes[i + 1].y + 1);
    }
  });

  test("TC-013, TC-014, TC-015 & TC-016: 2-second animated delete guard locks early, allows Cancel/Esc, and deletes once unlocked (BUG-005)", async ({
    page,
  }) => {
    await signUpFreshUser(page, "deleteguard");
    const dashboard = new DashboardPage(page);
    const editor = new EditorPage(page);

    await dashboard.createNewNote();
    await editor.setTitle("Guard Me Safely");
    await editor.waitUntilSaved();

    // Open delete confirmation from Sidebar Trash button
    await dashboard.openDeleteDialogForNote("Guard Me Safely");
    const confirmBtn = dashboard.dialogConfirmButton();

    // TC-013 (Negative) & TC-014 (Boundary < 2.0s): confirm button is disabled immediately
    await expect(confirmBtn).toBeDisabled();
    await expect(confirmBtn).toContainText(/Delete \([12]s\)/);

    // TC-016 (Escape path 1): Cancel dismisses safely and preserves the note
    await dashboard.dialogCancelButton().click();
    await expect(dashboard.openDialog).toBeHidden();
    await expect(dashboard.sidebar).toContainText("Guard Me Safely");

    // TC-016 (Escape path 2): Esc key dismisses safely and preserves the note
    await dashboard.openDeleteDialogForNote("Guard Me Safely");
    await expect(confirmBtn).toBeDisabled();
    await page.keyboard.press("Escape");
    await expect(dashboard.openDialog).toBeHidden();
    await expect(dashboard.sidebar).toContainText("Guard Me Safely");

    // TC-014 (Boundary >= 2.0s) & TC-015 (Positive): wait until unlocked, then delete
    await dashboard.openDeleteDialogForNote("Guard Me Safely");
    await expect(confirmBtn).toBeDisabled();
    await expect(confirmBtn).toBeEnabled({ timeout: 4000 });
    await expect(confirmBtn).toContainText("Delete");

    await confirmBtn.click();
    await expect(dashboard.openDialog).toBeHidden();
    await expect(page.getByText("Note deleted.")).toBeVisible();
    await expect(dashboard.sidebar).not.toContainText("Guard Me Safely");
  });

  test("TC-006: note title boundary clamps at 200 characters and persists across reload", async ({
    page,
  }) => {
    await signUpFreshUser(page, "titlelimit");
    const dashboard = new DashboardPage(page);
    const editor = new EditorPage(page);

    await dashboard.createNewNote();

    // Attempt to input 205 characters; React's handleTitleChange clamps with `.slice(0, 200)`
    const expected200 = "A".repeat(200);
    await editor.setTitle(`${expected200}BBBBB`);

    await expect(editor.titleInput).toHaveValue(expected200);
    await editor.waitUntilSaved();

    // Reload to confirm the 200-char title passed API Zod validation and persisted in SQLite
    await page.reload();
    await expect(editor.titleInput).toHaveValue(expected200);
  });

  test("Sidebar search filters live, shows empty state, clears cleanly, and Latest/Oldest sort flips order", async ({
    page,
  }) => {
    await signUpFreshUser(page, "searchsort");
    const dashboard = new DashboardPage(page);
    const editor = new EditorPage(page);

    // Create two notes sequentially so their `updatedAt` timestamps are strictly ordered
    await dashboard.createNewNote();
    await editor.setTitle("Alpha Planning");
    await editor.waitUntilSaved();

    await dashboard.createNewNote();
    await editor.setTitle("Zeta Retrospective");
    await editor.waitUntilSaved();

    // Default sort is "Latest": newest note ("Zeta") appears first
    await expect(dashboard.latestSortButton).toHaveAttribute("aria-pressed", "true");
    await expect(dashboard.noteCards).toHaveCount(2);
    await expect(dashboard.noteCards.nth(0)).toContainText("Zeta Retrospective");
    await expect(dashboard.noteCards.nth(1)).toContainText("Alpha Planning");

    // Flip to "Oldest": earliest note ("Alpha") moves to the top
    await dashboard.selectSort("oldest");
    await expect(dashboard.oldestSortButton).toHaveAttribute("aria-pressed", "true");
    await expect(dashboard.noteCards.nth(0)).toContainText("Alpha Planning");
    await expect(dashboard.noteCards.nth(1)).toContainText("Zeta Retrospective");

    // Search filters live via NotesContext `visibleNotes`
    await dashboard.search("Alpha");
    await expect(dashboard.noteCards).toHaveCount(1);
    await expect(dashboard.noteCards.nth(0)).toContainText("Alpha Planning");

    // Non-matching query displays the friendly empty search card
    await dashboard.search("no-such-note-xyz");
    await expect(dashboard.noteCards).toHaveCount(0);
    await expect(dashboard.sidebar).toContainText("No matching notes yet");

    // Clear search button restores all notes
    await dashboard.clearSearch();
    await expect(dashboard.searchInput).toHaveValue("");
    await expect(dashboard.noteCards).toHaveCount(2);
  });

  test("Appearance theme switcher updates color-scheme meta tag and persists across reload", async ({
    page,
  }) => {
    await signUpFreshUser(page, "theme");
    const dashboard = new DashboardPage(page);
    const colorSchemeMeta = page.locator('meta[name="color-scheme"]');

    // Switch to Dark -> updates <meta name="color-scheme"> and persists via localStorage
    await dashboard.selectTheme("Dark");
    await expect(dashboard.themeButton("Dark")).toHaveAttribute("aria-pressed", "true");
    await expect(colorSchemeMeta).toHaveAttribute("content", "dark");

    await page.reload();
    await expect(dashboard.themeButton("Dark")).toHaveAttribute("aria-pressed", "true");
    await expect(colorSchemeMeta).toHaveAttribute("content", "dark");

    // Switch to Light -> updates immediately
    await dashboard.selectTheme("Light");
    await expect(dashboard.themeButton("Light")).toHaveAttribute("aria-pressed", "true");
    await expect(colorSchemeMeta).toHaveAttribute("content", "light");

    // Switch back to System -> restores "light dark"
    await dashboard.selectTheme("System");
    await expect(dashboard.themeButton("System")).toHaveAttribute("aria-pressed", "true");
    await expect(colorSchemeMeta).toHaveAttribute("content", "light dark");
  });
});
