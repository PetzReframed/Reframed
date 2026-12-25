# Confirmation dialogs stopped the desktop game with an ACL error

[Documentation](../../../README.md) | [Interface](../../README.md) | [Bugs](../../README.md#bugs)

Triggering a browser `confirm` or `alert` dialog in the desktop app, such as leaving or resetting the Pet Editor with unsaved edits, resetting game data or confirming a backup restore, stopped the game with `Error: Command plugin:dialog|message not allowed by ACL`.

## Cause

The desktop host registered `tauri-plugin-dialog` in [desktop/src/main.rs](../../../../desktop/src/main.rs) so native Rust code for update prompts and screen saver errors could show system message boxes, while keeping the Tauri capability list closed (`"capabilities": []`) in [desktop/tauri.conf.json](../../../../desktop/tauri.conf.json).

`tauri-plugin-dialog` injects an initialization script into every desktop webview that replaces `window.alert` and `window.confirm` with asynchronous IPC calls to `plugin:dialog|message`. That caused two defects at once:

- Every call to `window.alert` or `window.confirm` rejected with `Command plugin:dialog|message not allowed by ACL`, and the page's unhandled rejection handler stopped a running game with a crash report.
- Even with ACL access, an `async` `window.confirm` returns a truthy `Promise` instead of a synchronous boolean, so callers that guard destructive actions with `if (!confirm(...))` would proceed immediately without waiting for the player's answer.

## Fix

- Removed `tauri-plugin-dialog` from [desktop/Cargo.toml](../../../../desktop/Cargo.toml) and [desktop/src/main.rs](../../../../desktop/src/main.rs) and moved Rust-side message dialogs onto `rfd` directly in [desktop/src/dialog.rs](../../../../desktop/src/dialog.rs) for [desktop/src/updates.rs](../../../../desktop/src/updates.rs) and [desktop/src/screensaver.rs](../../../../desktop/src/screensaver.rs).
- Windows (WebView2) and Linux (WebKitGTK) now keep their native synchronous `window.alert` and `window.confirm` dialogs without any Tauri IPC call.
- On macOS, where `wry`'s `WKUIDelegate` does not implement JavaScript alert or confirm panels, [desktop/src/dialog.rs](../../../../desktop/src/dialog.rs) serves a same-origin `POST /__desktop/dialog` endpoint and injects a synchronous `XMLHttpRequest` bridge that opens a native macOS sheet and returns a boolean synchronously.
- [desktop/src/smoke.js](../../../../desktop/src/smoke.js) checks at desktop startup that `window.alert` and `window.confirm` are synchronous functions and do not wrap `plugin:dialog`.

## Verification

- Rust unit tests in [desktop/src/dialog.rs](../../../../desktop/src/dialog.rs) (`desktop_dialog_`) verify dialog result mapping, NUL sanitization, same-origin authorization, request limits and synchronous script generation.
- Node unit tests in [tests/shared/desktop-smoke-startup.test.mjs](../../../../tests/shared/desktop-smoke-startup.test.mjs) verify that the desktop smoke script rejects `async` or `plugin:dialog` overrides on `window.alert` and `window.confirm`.
- Full packaged installer smoke checks across Windows, macOS and Linux run in the desktop release workflow.
