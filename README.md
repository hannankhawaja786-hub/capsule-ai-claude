# capsule-ai-claude
Chrome extension to carry Claude sessions across accounts. Drag. Drop. Continue.
<div align="center">

# 💊 Capsule — The Local Memory Layer for Claude

**Capture any Claude conversation, render it beautifully, search your whole history, and carry context into a fresh chat — token‑aware, 100% on your machine.**

[![version](https://img.shields.io/badge/version-4.0.0-6366f1.svg)](#)
[![Manifest](https://img.shields.io/badge/Chrome-Manifest%20V3-1a73e8.svg)](#)
[![Zero deps](https://img.shields.io/badge/dependencies-0-success.svg)](#)
[![Local first](https://img.shields.io/badge/data-100%25%20local-10b981.svg)](#)
[![License: MIT](https://img.shields.io/badge/license-MIT-yellow.svg)](#license)

</div>

---

## ✨ What is Capsule?

Long Claude threads get slow, important work gets buried, and there's no built‑in way to keep a permanent, searchable copy of a conversation. **Capsule fixes that** — it's a Chrome extension that turns any Claude chat into a portable, organized, beautifully rendered artifact you actually own.

No server. No account. No API key. No telemetry. **Everything lives in your browser.**

> Save your work mid‑thread, export it as clean Markdown, search everything you've ever discussed, and restore full context into a new chat when a thread gets too long.

---

## 🎬 Highlights

| | |
|---|---|
| 📜 **Lossless capture** | Auto‑scrolls long, virtualized threads and grabs **every** message — code blocks (with language), tables, lists, and links preserved, not flattened. |
| 🎨 **Rendered transcripts** | Your saved chats render with real headings, lists, tables, and **code blocks with per‑block Copy** — not raw text. |
| 📚 **Searchable Library** | A full‑page dashboard with instant ranked search, live preview, and stats across every capsule. |
| 📊 **Conversation insights** | Per‑chat analytics: messages, human/Claude split, tokens, words, read time, code blocks, and languages detected. |
| 🧮 **Token‑aware restore** | Restore **Full**, **Recent‑only**, or **Compact** (older turns condensed) — with an optional token budget so it fits the new window. |
| 🗂️ **Organize** | Rename, pin to top, and copy any conversation as Markdown in one click. |
| ⬇️ **Import / export** | Portable `.capsule.json` (re‑importable) and clean `.md` exports. Drag a file in to import from another machine or a teammate. |
| 🛟 **Auto‑snapshot** | Hit the usage limit? A safety backup is saved to your Library automatically. |
| ⌨️ **Keyboard‑driven** | `Ctrl/⌘+K` or `/` to search, arrow keys to navigate, Enter to open. |
| 🔒 **100% local** | Stored in `chrome.storage.local`. Zero dependencies, fully auditable. |

---

## 🖼️ Screenshots

> _Add your own screenshots here — drop images in a `docs/` folder and update the paths._

| Library + Insights | Rendered transcript |
|---|---|
| ![Library](docs/library.png) | ![Transcript](docs/transcript.png) |

---

## 🚀 Installation

Capsule runs as an unpacked Chrome extension (works in Chrome, Edge, Brave, and other Chromium browsers).

1. **Download / clone** this repository.
   ```bash
   git clone https://github.com/<your-username>/capsule.git
   ```
2. Open your browser and go to `chrome://extensions`.
3. Turn on **Developer mode** (top‑right).
4. Click **Load unpacked** and select the `capsule-ai/` folder (the one containing `manifest.json`).
5. The 💊 **Capsule** icon appears in your toolbar. Done!

> Updated the code? Click the **↻ refresh** icon on the extension card, then refresh any open `claude.ai` tab.

---

## 🎯 Usage

### Save a conversation
1. Open **claude.ai** and chat normally.
2. Click the floating **💊 Capsule** button (top‑right of the page) — or the toolbar popup's **💾 Save Capsule**.
3. Capsule scrolls the whole thread, captures every message, and downloads a `.capsule.json`.

### Browse & search — the Library
- Click the toolbar icon → **📚 Open Library** (or right‑click the icon → **Options**).
- Instantly **search** across every saved conversation, **preview** rendered transcripts, and see **insights** for each one.

### Restore context into a fresh chat
1. In the Library pick a **Restore mode** (and optional token budget).
2. Click **🚀 Restore** — the transcript loads into a Claude tab's message box.
3. **Review it and press Enter yourself.** Capsule never auto‑sends on your behalf.

> You can also **drag a `.capsule.json` file** onto any Claude tab to restore it.

### Export & import
- **📄 .md** — clean Markdown transcript for notes, docs, or sharing.
- **{ } JSON** — portable capsule you can re‑import anytime.
- **⬇️ Import** — drag a `.capsule.json` onto the Library (or use the Import button) to load capsules from another machine or a teammate.

---

## 🧮 Restore modes

| Mode | What it sends |
|---|---|
| **Full** | The entire transcript. |
| **Recent only** | Just the most recent turns (optionally capped by a token budget). |
| **Compact** | Recent turns verbatim **+** a one‑line digest of older turns, so you keep the gist without blowing the context window. |

Set an optional **token budget** and Capsule trims to fit — every capsule stores an approximate token count so you always know the size.

---

## ⌨️ Keyboard shortcuts (Library)

| Key | Action |
|---|---|
| `Ctrl/⌘ + K` or `/` | Focus search |
| `↑` / `↓` | Move between capsules |
| `Enter` | Open the highlighted capsule |
| `Esc` | Clear search |

---

## 🔒 Privacy & security

- **All data stays on your device** in `chrome.storage.local`. Nothing is ever transmitted anywhere.
- **No accounts, no API keys, no analytics, no third‑party scripts.**
- **Zero dependencies** — the entire extension is plain HTML/CSS/JS you can read in an afternoon.
- Captured content is rendered safely (built as DOM nodes, never via raw `innerHTML`), so a saved conversation can't inject markup.
- Restore is **insert‑only** — Capsule places text in the input box and stops; you always confirm before anything is sent.

---

## 🛠️ Tech & architecture

- **Chrome Extension Manifest V3**
- **Vanilla JavaScript** — no framework, no build step, no bundler
- `MutationObserver` for live capture · `chrome.storage` for persistence · Drag & Drop API
- A small, dependency‑free **DOM → Markdown serializer** and a safe **Markdown → DOM renderer**

### Project structure
```
capsule-ai/
├── manifest.json          # Extension config (MV3)
├── background.js          # Service worker — storage, badge, import/update
├── content.js             # Runs on claude.ai — capture, restore, auto-snapshot
├── content.css            # Floating button, drop overlay, toasts
├── popup/
│   ├── popup.html         # Toolbar popup
│   ├── popup.css
│   └── popup.js           # Save / restore / export / open library
├── dashboard/
│   ├── dashboard.html     # Capsule Library (full page)
│   ├── dashboard.css
│   └── dashboard.js       # Search, preview, insights, restore, import
├── utils/
│   ├── storage.js         # chrome.storage wrapper
│   ├── markdown.js        # DOM→MD serializer, MD→DOM renderer, tokens, search
│   └── capsule.js         # Capsule format — build, inject, restore modes, export
└── icons/
```

---

## 🗺️ Roadmap

- [ ] Capture **Artifacts / canvas** content (full code + narration in one capsule)
- [ ] Tags & folders for organizing capsules
- [ ] Fuzzy search ranking
- [ ] "Snippets" view — pull every code block from a conversation into one panel
- [ ] One‑click re‑import of a capsule back into the Library

---

## 🤝 Contributing

Issues and pull requests are welcome. Since there's no build step, you can edit any file, reload the extension, and refresh a Claude tab to see changes immediately.

1. Fork the repo
2. Create a branch: `git checkout -b feature/my-improvement`
3. Make your changes and test by loading the unpacked extension
4. Open a pull request

---

## ⚠️ Responsible use

Capsule is a personal backup and context‑portability tool for **your own** conversations. Please use it within Anthropic's [Usage Policies](https://www.anthropic.com/legal/aup) and the Claude terms of service — it isn't intended for evading usage limits or sharing accounts.

---

## 📄 License

Released under the **MIT License**. See [`LICENSE`](LICENSE) for details.

---

<div align="center">

**Built because losing good work mid‑thread is the worst.**

⭐ If Capsule saves you time, consider starring the repo!

</div>

