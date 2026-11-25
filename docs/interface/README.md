# Interface

[Documentation](../README.md)

The interface both games share: the page around the game and its windows, the game chooser, Local Files, backup and restore, the Picture Gallery and the Music Box Jukebox. Petz 5's own menus and windows are in [Petz 5's interface](../petz/interface/README.md). The former page `game-ui.md` was split by subject into this folder and Petz 5's, joined by the native-dialog sections of `game-runtime.md`.

| Page | Contents |
| --- | --- |
| [Backup and restore](backup-and-restore.md) | The player backup: what it contains, how restore applies it, and the reminder window. |
| [File > Local Files](local-files.md) | The Local Files window, which holds every file the player brings in or the game keeps. |
| [The Music Box Jukebox](music-box-jukebox.md) | The port's Jukebox panel for the Music Box: its controls, track selection and limits. |
| [The page around the game and its windows](page-and-windows.md) | The page that hosts the game, the port's own windows and how they share one look and behaviour, and how the game's dialogs are drawn. |
| [File > Picture Gallery](picture-gallery.md) | The pictures a player keeps in this browser, as both games show them. |

## Bugs

Defects of the original game and of this port in this area, one page each: `bugs/original/` and `bugs/port/`.

### Port

| Bug | Summary |
| --- | --- |
| [A Repeat mode change reached only one of two Music Boxes](bugs/port/repeat-mode-reached-only-one-music-box.md) | Only the box whose window was open followed a Repeat change. |
| [A browser too old for the game's scripts showed the loading line for ever](bugs/port/old-browser-showed-the-loading-line-for-ever.md) | No message replaced the loading line in a browser too old for the scripts. |
| [Error reports hid the browser's version numbers](bugs/port/error-reports-hid-the-browser-version.md) | The user agent's version numbers became [path]. |
