# Sip Saya Catat — Web Dashboard (React 19 + Vite 6 + Tailwind CSS v4)

[![Web CI](https://github.com/akmalrafinursyabani/sip-saya-catat-web/actions/workflows/ci.yml/badge.svg)](https://github.com/akmalrafinursyabani/sip-saya-catat-web/actions/workflows/ci.yml)

Cross-platform Web Dashboard for **Sip Saya Catat** built with **React 19**, **Vite 6**, and **Tailwind CSS v4** — sharing the exact same **Structured JSON Block** contract, **Soft Green WCAG 2.1 AA** palette, and **EN / Bahasa Indonesia** localization as the Android app.

> **Part of the 4-repo Sip Saya Catat Case Study:** [SDD Docs & Architecture Hub](https://github.com/akmalrafinursyabani/sip-saya-catat-docs) · [Android App](https://github.com/akmalrafinursyabani/sip-saya-catat-android) · [Node.js Backend API](https://github.com/akmalrafinursyabani/sip-saya-catat-api) · [Agile Kanban Board](https://github.com/users/akmalrafinursyabani/projects/1)

---

## Key Features & Engineering Highlights

- **Unified Single-Surface Rich-Text Block Editor (`RichTextDocument.jsx` + `blockHelpers.js`):**
  - JS architectural twin of Android's pure-Kotlin `DocumentEditor` — never stores raw HTML; every edit serializes cleanly to the Zod-validated JSON Block/Span contract (`h1–h3`, `body`, `bullet_list`, `numbered_list`, `alpha_list` + deduplicated `bold`/`italic`/`underline` spans).
  - Supports **`Ctrl/Cmd + B / I / U`** (both highlighted ranges and collapsed-cursor active typing styles), **`- ` / `1. ` / `a. `** markdown-style auto-lists, native **`Shift + ArrowUp/Down`** and mouse drag selection across multiple paragraphs, multi-line plain-text paste, and `600ms` debounced auto-save (`PUT /api/v1/notes/:id`).
- **Accessible `44px` Formatting Toolbar & Modern Web Standards:**
  - FOUC-free adaptive **System / Light / Dark** theme via `<meta name="color-scheme">` + CSS `light-dark()` tokens and cross-tab `storage` sync.
  - Native HTML `<dialog>` (`showModal()`, safe `Cancel` auto-focus, `Esc` dismissal, scroll containment) with a **2-second GPU-accelerated left-to-right danger fill countdown** on note deletion (available on both Sidebar note cards and Editor).
  - Semantic landmarks (`<aside>`, `<main>`, `<search>`, skip link), pointer-fine hover feedback (`@media (hover: hover) and (pointer: fine)`), `content-visibility: auto` on note list items, and `aria-live="polite"` toast notifications.
- **Responsive Mobile Master-Detail Layout (`0` Router Bloat):**
  - **Desktop (`>= 768px`):** 2-column split view (Sidebar + Editor).
  - **Mobile (`< 768px`):** Full-screen Notes List → full-screen Editor with a `44px` **`← Notes`** back button and browser Back gesture integration (`history.pushState`/`popstate`).
- **Instant EN / Bahasa Indonesia Localization & Lean Bundle:**
  - Locale-aware dates (`December, 12 2026` / `12 Desember 2026`), jargon-free error callbacks, and a crisp **`~89 kB` gzipped** production JS bundle.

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
tests/                         # 27 Vitest unit tests (including Android <-> Web JSON round-trip test)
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
npm test         # 4 suites / 27 Vitest unit tests
npm run build    # Production bundle in dist/
```
