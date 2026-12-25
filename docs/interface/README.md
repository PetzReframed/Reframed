# Interface

[Documentation](../README.md)

Petz 5 and Oddballz share the game chooser, browser windows and tools for managing files, backups, pictures and music. [Petz 5 menus and windows](../petz/interface/README.md) covers controls specific to that game.

| Page | Contents |
| --- | --- |
| [Backup and restore](backup-and-restore.md) | Backup contents, how the game restores them, the choice of making files for an original game instead, and when it reminds players to save a backup. |
| [File > File Manager](local-files.md) | Files players import and files the game saves. |
| [The Music Box Jukebox](music-box-jukebox.md) | Playback controls, track selection and limits of the Music Box Jukebox. |
| [The page around the game and its windows](page-and-windows.md) | The browser page, shared window controls and how the port draws game dialogs. |
| [File > Picture Gallery](picture-gallery.md) | How both games display pictures saved in the current browser. |

## Bugs

### Port

| Bug | Summary |
| --- | --- |
| [Custom Petz 4 toys failed to load](bugs/port/custom-toy-imports.md) | File Manager rejected high toy IDs, changed animation lengths and dispensers with a second sprite. |
| [Petz 4 clothing could fail to import or lose its pattern](bugs/port/clothing-templates-and-textures.md) | Renamed garments and separate cat and dog sizes could fail import. Added BMPs inside the garment could be skipped. |
| [Blank lines in imported clothing could stop the closet](bugs/port/clothing-section-breaks.md) | An extra blank could hide the garment size or parts. A missing blank could change attachments. |
| [File Manager refused custom clothing with a different shape](bugs/port/custom-clothing-geometry.md) | A garment with its own ID could fail the checks for the original item's shape and closet frames. |
| [Delete was unavailable for multiple selected Petz](bugs/port/file-manager-pet-selection.md) | The toolbar, context menu and Delete key required a single file. |
| [Returned Petz was missing from File Manager](bugs/port/returned-pet-files.md) | Backups included returned copies that players could not remove. |
| [A pet could stay silent after choosing a voice](bugs/port/muted-pet-voice.md) | A missing sound list prevented playback from reaching the selected folder. |
| [File Manager rejected Resource sound lists](bugs/port/imported-sound-list-paths.md) | A valid voice could fail to import because of its sound root or slashes. |
| [Sound folder errors hid the failing file](bugs/port/sound-folder-errors.md) | A rejected action list could be reported as a damaged WAV. |
| [Base Game sound previews could be silent](bugs/port/sound-previews.md) | The browser received an object instead of WAV bytes. |
| [A pet with a WAV-only folder could be silent](bugs/port/missing-sound-list.md) | The pet needed a sound list before it could play any recordings. |
| [An assigned folder could miss pet sounds](bugs/port/assigned-pet-sound-lists.md) | A breed could use different filenames for the same actions. |
| [Room sounds could stop the game](bugs/port/custom-sounds-on-room-objects.md) | Custom pet sound lookup could read outside a room object's storage. |
| [Returning to My Files could stop the game](bugs/port/file-manager-return-to-root.md) | File Manager tried to measure a child folder after closing its group. |
| [A second click could miss a folder](bugs/port/file-manager-folder-navigation.md) | File Manager replaced the folder button between clicks. |
| [A Repeat mode change reached only one of two Music Boxes](bugs/port/repeat-mode-reached-only-one-music-box.md) | Only the box whose window was open followed a Repeat change. |
| [A browser too old for the game's scripts showed the loading line for ever](bugs/port/old-browser-showed-the-loading-line-for-ever.md) | Browsers that could not run the game scripts continued to show the loading message. |
| [Error reports hid the browser's version numbers](bugs/port/error-reports-hid-the-browser-version.md) | Error reports replaced version numbers in the browser’s user agent with `[path]`. |
| [Confirmation dialogs stopped the desktop game with an ACL error](bugs/port/desktop-confirmation-dialogs-stopped-the-game.md) | `tauri-plugin-dialog` replaced `window.alert` and `window.confirm` with blocked async IPC calls. |
| [The notice that a picture is in a frame never went away](bugs/port/frame-notice-never-went-away.md) | The notice after Put in a frame... stayed over the game. |
