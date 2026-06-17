# 💊 Capsule — Claude Conversation Memory

> Your Claude chats, captured and yours. Save any conversation to a local file, export it as clean Markdown, and restore the context into a fresh session when a thread gets long. 100% local — nothing leaves your browser.

---

## Why it exists

Long Claude threads get slow, context gets lost, and there's no easy way to keep a permanent, searchable copy of work you care about. Capsule fixes that:

- **Capture** a full conversation reliably — even very long threads where messages scroll out of view — with **lossless Markdown**: code blocks keep their language, lists, tables, and links survive intact.
- **Search** every conversation you've ever saved from one fast, local **Library**.
- **Archive** locally as `.capsule.json` (re-importable) or `.md` (readable, shareable, drop-into-docs).
- **Restore** context into a new chat, **token-aware** — pick Full, Recent-only, or Compact (older turns condensed) and set a token budget so it fits the new window.
- **Never lose work** — when you hit the usage limit, Capsule auto-saves a safety backup to your Library.

Everything runs in your browser. No server, no account, no API key, no cost, no telemetry.

---

## 🚀 Install (Developer mode, ~2 min)

1. Open Chrome → `chrome://extensions/`
2. Toggle **Developer mode** ON (top-right)
3. Click **Load unpacked**
4. Select this folder (`capsule-ai/`)
5. The 💊 **Capsule** icon appears in your toolbar

---

## 🎯 How to use

### Save a conversation
1. Open **claude.ai** and chat normally.
2. Click the floating **💊 Capsule** button (top-right of the page), or open the toolbar popup and hit **💾 Save Capsule**.
3. Capsule scrolls the whole thread to load every message, captures it, and downloads a `.capsule.json` file.

### Export as Markdown
- In the popup, every saved capsule has a **📄 .md** button — exports a clean Markdown transcript for your notes, docs, or sharing.

### Restore context into a fresh chat
1. Open a new Claude chat (or a new tab).
2. **Drag the `.capsule.json` file onto the page**, or click **🚀 Restore** on a saved capsule in the popup.
3. The transcript loads into the message box with a short instruction header.
4. **Review it and press Enter yourself.** Capsule never auto-sends on your behalf.

---

## 🔑 Features

| Feature | Description |
|---------|-------------|
| 📜 Full-thread capture | Auto-scrolls to load virtualized/off-screen messages, so long chats are captured completely |
| 🧬 Lossless Markdown | Code blocks (with language), lists, tables, headings, and links are preserved — not flattened |
| 📚 Searchable Library | Full-page dashboard with instant ranked search, preview, and stats across every saved capsule |
| 🎨 Rendered transcripts | Conversations render beautifully — real headings, lists, tables, and code blocks with per-block Copy |
| 📊 Conversation insights | Per-capsule analytics: messages, human/Claude split, tokens, words, read time, code blocks + languages |
| 🧮 Token-aware restore | Full / Recent / Compact modes + optional token budget so the transcript fits the new window |
| 🗂️ Organize | Rename, pin to top, and copy any conversation as Markdown in one click |
| ⬇ Import | Bring in `.capsule.json` files from another machine or a teammate (button or drag-drop) |
| ⌨️ Keyboard-driven | `Ctrl/⌘+K` or `/` to search, arrow keys to navigate, Enter to open |
| 💾 Local save / export | Portable `.capsule.json` and clean `.md` exports |
| 🚀 Context restore | Loads a saved transcript into a new chat's input box (insert-only — you press Enter) |
| 🛟 Auto-snapshot | Hits the usage limit? A safety backup is saved to your Library automatically |
| 🔒 100% local | Stored in `chrome.storage.local` — no server, no telemetry, zero dependencies |

---

## 💡 Tips

- **Back up before a thread gets huge.** Capsule will tell you when you're nearing the usage limit — a natural moment to save.
- **Markdown for keeps.** Export important sessions to `.md` and drop them in your repo or notes.
- **Restore is insert-only by design.** You always see the context before it's sent, so nothing fires without you.

---

## ⚙️ Technical notes

- Works on `claude.ai`.
- All data is stored in `chrome.storage.local`, private to your browser. Nothing is transmitted anywhere.
- Capture targets Claude's current DOM (`[data-testid="user-message"]` turns). If Claude ships a UI change, selector updates may be needed — capture is defensive and degrades gracefully.

---

## 🛠️ Built with

- Chrome Extension Manifest V3
- Vanilla JavaScript (no framework, no build step)
- `chrome.storage` API · `MutationObserver` · Drag & Drop API

---

## 📁 Structure

```
capsule-ai/
├── manifest.json          — Extension config (MV3)
├── background.js          — Service worker (storage + badge)
├── content.js             — Runs on claude.ai: capture + restore + auto-snapshot
├── content.css            — Floating button, drop overlay, toasts
├── popup/
│   ├── popup.html         — Popup UI
│   ├── popup.css          — Popup styles
│   └── popup.js           — Popup logic (save / restore / export / library)
├── dashboard/
│   ├── dashboard.html     — Capsule Library (full page)
│   ├── dashboard.css      — Library styles
│   └── dashboard.js       — Search, preview, restore, export, stats
├── utils/
│   ├── storage.js         — chrome.storage wrapper
│   ├── markdown.js        — DOM→Markdown serializer + token + search
│   └── capsule.js         — Capsule format: build, inject, restore modes, JSON + MD
└── icons/                 — Extension icons
```

---

## A note on responsible use

Capsule is a personal backup and context-portability tool for your own conversations. Use it within Anthropic's [Usage Policies](https://www.anthropic.com/legal/aup) and the Claude terms of service — it isn't intended for evading usage limits or sharing accounts.

---

*Built because losing good work mid-thread is the worst.*
