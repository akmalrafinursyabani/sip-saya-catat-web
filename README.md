# Sip Saya Catat — Web Dashboard (React 19 + Vite 6 + Tailwind CSS v4)

[![Web CI](https://github.com/akmalrafinursyabani/sip-saya-catat-web/actions/workflows/ci.yml/badge.svg)](https://github.com/akmalrafinursyabani/sip-saya-catat-web/actions/workflows/ci.yml)

Cross-platform Web Dashboard for **Sip Saya Catat** built with **React 19**, **Vite 6**, **Tailwind CSS v4**, and **Playwright E2E** — sharing the exact same **Structured JSON Block** format, **Soft Green WCAG 2.1 AA** palette, and **EN / Bahasa Indonesia** localization as the Android app.

> **Part of the 4-repo Sip Saya Catat Case Study:** [Docs & QA Hub](https://github.com/akmalrafinursyabani/sip-saya-catat-docs) · [Android App](https://github.com/akmalrafinursyabani/sip-saya-catat-android) · [Node.js Backend API](https://github.com/akmalrafinursyabani/sip-saya-catat-api) · [QA Test Cases](https://github.com/akmalrafinursyabani/sip-saya-catat-docs/blob/main/qa/test-cases.md) · [Kanban Board](https://github.com/users/akmalrafinursyabani/projects/1)

---

## Key Features & Engineering Highlights

- **Unified Rich-Text Block Editor (`RichTextDocument.jsx` + `blockHelpers.js`):**
  - Mirrors Android's pure-Kotlin `DocumentEditor` — never stores raw HTML; every edit saves cleanly to the Zod-validated JSON Block/Span format (`h1–h3`, `body`, `bullet_list`, `numbered_list`, `alpha_list` + `bold`/`italic`/`underline` spans).
  - Supports **`Ctrl/Cmd + B / I / U`** (both highlighted ranges and toggled typing styles), **`- ` / `1. ` / `a. `** markdown-style auto-lists, **`Shift + ArrowUp/Down`** and mouse-drag selection across paragraphs, multi-line paste, and `600ms` debounced auto-save (`PUT /api/v1/notes/:id`).
- **Accessible `44px` Toolbar & Calm Safety Guards:**
  - Instant **System / Light / Dark** theme via `<meta name="color-scheme">` + CSS `light-dark()` tokens synced across browser tabs.
  - Native HTML `<dialog>` (`showModal()`, safe `Cancel` focus, `Esc` dismissal) with a **2-second animated danger fill countdown** on note deletion (available on both Sidebar cards and Editor).
  - Semantic landmarks (`<aside>`, `<main>`, `<search>`, skip link), pointer-aware hover states, `content-visibility: auto`, and `aria-live="polite"` toast notifications.
- **Responsive Desktop & Mobile Layout:**
  - **Desktop (`>= 768px`):** 2-column split view (Sidebar + Editor).
  - **Mobile (`< 768px`):** Full-screen Notes List → full-screen Editor with a `44px` **`← Notes`** back button and browser Back navigation (`history.pushState`/`popstate`).
- **Instant EN / Bahasa Indonesia Switching & Lean Bundle:**
  - Locale-aware dates (`December, 12 2026` / `12 Desember 2026`), friendly error messages, and a **`~89 kB` gzipped** production JS bundle.
- **Automated Playwright E2E Suite (Desktop + Mobile):**
  - Page Object Model (`AuthPage`, `DashboardPage`, `EditorPage`) covering **8 end-to-end journeys** (`TC-001`–`TC-018`), including bounding-box assertions for 5-paragraph paste (`BUG-004`), the 2-second delete guard (`BUG-005`), and Mobile `390×844` navigation — running in GitHub Actions CI with uploaded HTML reports.

---

## Project Structure

```text
src/
├── main.jsx & App.jsx         # Entry point, provider tree, skip link & live toast region
├── index.css                  # Tailwind v4, light-dark() Soft Green tokens, hover & dialog rules
├── api/                       # client.js (timeout + error mapper), auth.api.js, notes.api.js
├── context/                   # AuthContext, NotesContext, ThemeContext, LocaleContext
├── pages/                     # AuthPage.jsx, DashboardPage.jsx (responsive Master-Detail)
├── components/                # SidebarNoteList, NoteEditor, RichTextDocument, RichTextToolbar,
│                              # ConfirmDialog (2s danger fill), PreferencesBar, FriendlyBanner
├── utils/                     # blockHelpers.js (pure rich-text engine), formatDate, notePreview, errorCopy
└── i18n/                      # en.js, id.js
tests/                         # 28 Vitest unit tests (including Android <-> Web JSON round-trip test)
e2e/                           # 8 Playwright E2E tests (POM: AuthPage, DashboardPage, EditorPage — Desktop + Mobile)
playwright.config.js           # Dual webServer auto-boot (API :1411 + Vite :5173) + HTML report
```

---

## Local Setup & Testing

```powershell
# 1. Install dependencies (ensure sip-saya-catat-api is running on port 1411)
npm ci

# 2. Start dev server on http://localhost:5173
npm run dev

# Optional: test from a phone on the same Wi-Fi
# Create .env.local with: VITE_API_BASE_URL=http://<YOUR_PC_IPV4>:1411/api/v1
npm run dev -- --host
```

### Quality Gate (Mirrors `.github/workflows/ci.yml`)
```powershell
npm run lint     # ESLint (0 errors, 0 warnings)
npm test         # 4 suites / 28 Vitest unit tests
npm run build    # Production bundle in dist/
npm run test:e2e # 8 Playwright E2E tests (Desktop 1280×800 + Mobile 390×844) + HTML report
```
