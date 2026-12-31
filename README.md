# Forgeboard

A Windows app that plans a game one system at a time. It works offline, and boards are saved only on your PC.

**Download:** get the newest `Forgeboard-Setup` file from Releases. The app updates itself when it opens.

## Making a new version
1. Change the code. The screens are in `ui/` (colors, frames and buttons in `ui/theme.css`), saving is in `store.js`, windows and updates are in `main.js`.
2. Run `npm test`.
3. Raise `version` in `package.json` and push to `main`.

GitHub then builds the app, and publishes it. Every installed copy picks it up the next time it opens. A copy that is already open checks GitHub every 3 seconds (`live.js`), downloads the new version and restarts into it.

## Rules to keep
- Every version must call `host.opened()` once its boards are on screen. `rescue.js` puts the previous version back if that does not happen.
- Saved boards must always open in newer versions. Never rename the keys in `store.js`.
- Files from other people go through `safe()` in `ui/app.js` before use.
- No boards, API keys or design docs belong in this repository.

## Stages
1. Done: app, saving, backups, game files, updates.
2. Done: reading design docs without AI. Rules are in `ui/reader.js`, system packs in `tools/packs.txt` (run `node tools/build-packs.js` after editing).
3. Done: Claude connection. The add-on is in `claude/`, the tool list in `claude/tools.js`, and what each tool does in `ui/claude.js`. New tools arrive with app updates, so the add-on only needs reinstalling if `claude/server/index.js` changes.
4. Done: ChatGPT connection, with no API key. `chatgpt.js` adds Forgeboard to the settings the ChatGPT app and Codex share (`~/.codex/config.toml`). It uses the same tools and the same `claude/server`, run by Forgeboard itself. `tools/check-codex.js` tests it with the real Codex program.
