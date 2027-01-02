# Interface

[Documentation](../../README.md) | [Petz 5](../README.md)

These pages describe the controls players use to manage pets, take pictures and change Petz 5 settings on desktop and touch screens. For windows shared across games, see the [shared interface](../../interface/README.md).

| Page | Contents |
| --- | --- |
| [AI Asset Editor](asset-editor.md) | Connect a local MCP client on desktop, preview drafts and try a pet in a private Test Pen. |
| [Breed Converter](breed-converter.md) | Move a pet save onto another breed template or package its look into a standalone adoptable breed archive locally in the browser. |
| [Browser storage design](browser-storage-design.md) | How local data, breed dependencies and backups fit together. |
| [Browser pet storage](file-storage.md) | Where the game keeps pets, pictures, sounds, playscenes and breed files in the browser, how saving works, and the files Back Up makes for the original Petz 5 and for Petz 4. |
| [The Help menu and Petz Profile](help-and-profile.md) | The Help menu's topics and windows, and the Petz Profile window and command. |
| [Menus and the pointer](menus.md) | The game's menus as the port shows them: the menu bar, popup menus and their keyboard, the native Go To and Options page menus, Select Skinz and the pointer. |
| [Mods catalog and resource packs](mods.md) | The Mods window, the browser installer, skin, music and room packs, and the catalog. |
| [Options windows](options-windows.md) | General Options, Screen Saver Options, Behavior Options, Mutation Options, Keybind Options, the keyboard and Options > Cleanup. |
| [The pet editor (Tools > Basic Petz Editor)](pet-editor.md) | The editor that opens one of the player's pets or a template pet over the whole window while the game is saved and paused: the chooser, the swap and the way back, where the pet's bytes come from, and the editor's tools and limits. |
| [Image Maker](petz-image.md) | Create animated GIFs, PNGs or JPEG XL pictures combining characters, Toyz, clothes and rooms from Petz, Oddballz and Babyz locally in the browser. |
| [Petz Photo, postcards and pictures](petz-photo.md) | The Case camera and the Petz Photo dialog, postcards, and how pet pictures are rendered and stored. |
| [Petz Player for websites](petz-player.md) | Create an interactive HTML player locally and share it without the pet file. |
| [The pet picture renderer](pet-picture-renderer.md) | The still and animations the rehoming bot posts of a waiting pet, drawn by the editor's preview outside the game: the pose, the choice of animations, the limits, the folder the bot reads, the service and what the pictures leave out. |
| [Rehoming and sharing between players](rehoming-and-sharing.md) | Rehoming a pet to another player, the suitcase of toys that travels with it, and sending a Vase of flowers to another room. |
| [The Scene menu](scene-menu.md) | The port's Scene menu with the settings of the room the game is in: Mouse Holes Closed, Disable Ants and Disable Cockroaches. |
| [The Tools menu and the Breed window](tools-menu.md) | The port's Tools menu and its Breed window, which makes kids of two pets at once through the game's own breeding routines. |
| [Touch input and phone layout](touch-and-phone.md) | How touch input is turned into the game's mouse input, and the layout used on a phone. |
| [File > Import From](import-from.md) | The original's import of pets from earlier Petz games and the port of ImportAnyPetz. |
| [Intro pages](intro-pages.md) | Petz 5's startup screens: the Welcome page, the gift page and How To Order, and how the port fills them. |

## Bugs

For defects across all Petz 5 systems, see the [original-game bug index](../original-game/README.md#bugs-of-the-original-game).

### Original

| Bug | Summary |
| --- | --- |
| [Closing Petz Photo leaks its camera icon bitmap](bugs/original/petz-photo-leaks-its-camera-icon.md) | Every Petz Photo dialog leaks its camera icon bitmap. |
| [Go To menus and More Scenes lists leak icon bitmaps](bugs/original/go-to-menus-leak-icon-bitmaps.md) | The Go To menus and the More Scenes list lose their scene icon bitmaps in four paths. |
| [Paired pet portraits skip the first image column and leave stale pixels](bugs/original/paired-portraits-skip-a-column-and-leave-stale-pixels.md) | Combining two portraits skips the first image column and leaves stale pixels. |
| [Every toy word made a pet fetch a shell (Petz 4 voice commands)](bugs/original/every-toy-word-fetches-a-shell.md) | Petz 4 answers every toy word with a search for a shell. |
| [One loud sound made Petz 4 pets react to "a sound" forever](bugs/original/one-loud-sound-is-heard-forever.md) | After one unrecognized sound, Petz 4 pets react to "a sound" on every update. |
| [Import From > Petz II crashes when a file cannot be opened](bugs/original/import-from-petz-ii-crashes-on-a-file-it-cannot-open.md) | The Petz II importer reads through a null file when a file cannot be opened. |
| [The next Postcards dialog uses a deleted picture](bugs/original/postcards-dialog-uses-a-deleted-picture.md) | The next Postcards dialog converts the deleted picture of the last one. |
| [A wide photo is drawn outside the postcard](bugs/original/wide-photo-drawn-outside-the-postcard.md) | A wide photo can be moved outside the postcard, and the original writes outside the bitmap. |
| [Weather Effects preference is restored at startup](bugs/original/weather-effects-resets-at-startup.md) | The saved Weather Effects option is never read back at start-up. |
| [Compressed Time resumes after switching late in the hour](bugs/original/compressed-time-stops-when-switched-late-in-the-hour.md) | A switch to Compressed Time late in the hour sets a deadline the minute never reaches. |
| [About Area leaks its icon bitmap on every paint](bugs/original/about-area-leaks-its-icon.md) | Every paint of About Area leaks its icon bitmap. |
| [A right-click menu leaves the right button "down"](bugs/original/right-click-menu-leaves-the-button-down.md) | The right button stays recorded as held after a right-click menu. |

### Port

| Bug | Summary |
| --- | --- |
| [A press over the game was dropped during a save](bugs/port/a-press-during-a-save-was-dropped.md) | A press over the game during a durable write was dropped. |
| [A click on a message box also reached the game](bugs/port/a-click-on-a-message-box-reached-the-game.md) | The message box did not end the game's capture, so the click reached the game too. |
| [RemoveMenu by command did not search submenus](bugs/port/remove-menu-did-not-search-submenus.md) | RemoveMenu by command did not search submenus. |
| [A minimized game stayed hidden until the page was reloaded](bugs/port/minimized-game-stayed-hidden.md) | A minimized window had no way back. |
| [Go To after deleting a playscene stopped the game](bugs/port/go-to-after-deleting-a-playscene-stopped-the-game.md) | The window place that the deleted room empties was not kept. |
| [Go To put the home scenes above their separator](bugs/port/go-to-put-the-home-scenes-above-their-separator.md) | The scene rows were inserted at fixed places instead of after the first separator. |
| [A shared pet could disappear while being adopted](bugs/port/shared-pet-lost-during-adoption.md) | A visit could end during adoption, and server acceptance deleted the offered file before the browser saved it. |
| [Entering the Adoption Center with the tips Banner stopped the game](bugs/port/entering-the-adoption-center-with-the-tips-banner-stopped-the-game.md) | The tips Banner's +208 had no answer. |
| [Turning off on-screen tips stopped the game](bugs/port/turning-off-on-screen-tips-stopped-the-game.md) | The Banner's move to the Crib asked the host for missing services. |
| [A Bunny cat or Pig dog stopped the game where its icon is shown](bugs/port/bunny-cat-or-pig-dog-icon-stopped-the-game.md) | LoadBitmapA served only the executable's bitmaps. |
| [Page menu clicks were lost while the game held the mouse capture](bugs/port/page-menu-clicks-lost-while-the-game-held-the-capture.md) | Clicks on the page's menus went to the window holding the capture. |
| [A scene change with the Petz Photo dialog open stopped the game](bugs/port/scene-change-with-the-photo-dialog-open-stopped-the-game.md) | IsWindow was asked for under a name no host provides. |
| [Resizing the Case with the Petz Photo dialog open stopped the game](bugs/port/resizing-the-case-with-the-photo-dialog-open-stopped-the-game.md) | The Case's message to the dialog used a name no host provides. |
| [The Case search button and field stayed over the Adoption Center](bugs/port/case-search-controls-stayed-over-the-adoption-center.md) | The search controls were not closed with the Case. |
| [The Case search button trailed the dragged Case](bugs/port/case-search-button-trailed-the-dragged-case.md) | The search button was not placed with the Case's frame. |
| [The port's Case buttons were drawn over toys and pets in front of the Case](bugs/port/case-buttons-drawn-over-toys-and-pets.md) | The magnifier and the gear were page elements over the whole game picture. |
| [Pet pictures and photos had a black background](bugs/port/pet-pictures-had-a-black-background.md) | XFillRect read a palette copy that stayed zero. |
| [Missing adoption dates showed January 1, 1970](bugs/port/missing-adoption-dates.md) | Undated editor pets now use their first save in the Petz folder. |
| [Report a Bug... showed no introduction](bugs/port/report-a-bug-showed-no-introduction.md) | The statement that adds it sat inside a comment. |
| [Portraits were drawn without the native full depth sort](bugs/port/portraits-drawn-without-the-full-depth-sort.md) | The renderer read +78e8 as zero during portrait capture. |
| [Growing up part of a litter stopped the game at the Growing Up message](bugs/port/growing-up-part-of-a-litter-stopped-the-game.md) | Grow up grew one dependent at a time, and a litter restored with its first kitten still young left the dialog's first portrait at index -1. |
| [The editor could not show a bunny](bugs/port/the-editor-could-not-show-a-bunny.md) | The preview required a master definition, which the Bunny's packet does not hold. |
| [The editor drew a white bunny's specks brown](bugs/port/the-editor-drew-a-white-bunnys-specks-brown.md) | The preview took a coat's pixel indices as they are, not through the texture's own colour table. |
| [Screen saver activation failed on Windows](bugs/port/screen-saver-activation-failed-on-windows.md) | The File command failed to open the saver. |
| [Name tag on the empty Case door](bugs/port/name-tag-on-the-empty-case-door.md) | A returned pet's name stayed on the Case. |
| [Bred and hexed pets failed to load or draw in Petz Player](bugs/port/player-bred-and-hexed-pets.md) | Paintball size limits and clipped extent caps prevented some bred and hexed pets from drawing in Petz Player. |
| [Thick outlines formed spikes on Petz Player labels](bugs/port/player-label-outline.md) | Thick label outlines could extend past sharp letter corners such as W and V. |
| [Toyz drifted across the pen after a throw](bugs/port/player-toy-motion.md) | The small Petz Player pen applied Playpen drag on a flat surface, letting thrown toys drift. |
| [A blank custom link blocked both exports without an error](bugs/port/player-custom-link.md) | Selecting Custom site with an empty address blocked exports without showing an error. |
| [Restore Original Colors left painted fur looking different](bugs/port/restore-painted-coats.md) | Restoring original colors on textured fur could leave the coat flat or the wrong shade. |
| [The browser menu opened over the Toy Case menu](bugs/port/toy-case-context-menu.md) | Right-clicking the Case handle could let the browser menu open over the Toy Case popup. |
| [File Manager changed size in the Editor folder](bugs/port/editor-folder-window-size.md) | Switching to the Editor folder removed upload controls and changed the File Manager window height. |
| [Finding saved breed drafts in File Manager](bugs/port/editor-breed-draft-folders.md) | The Breeds and species counts included game files but missed saved editor drafts. |
| [A replacement could be deleted instead of the archived file](bugs/port/recycle-bin-file-replacement.md) | Archiving an overwritten upload could delete the replacement instead of the archived file. |
| [Saved pet pictures could show the wrong body size or coat](bugs/port/saved-coat-preview.md) | A saved pet could look wider in the Basic Petz Editor and Rehome pictures than in the room. |
| [Switching drafts moved the file list](bugs/port/asset-editor-control-layout.md) | Opening a toy or pet draft added rows above the file list in the AI Asset Editor. |
| [A saved eyelid color masked a new coat during blinks](bugs/port/asset-editor-eyelids.md) | A saved eyelid color could mask a new coat during blinks in the AI Asset Editor. |
| [The Test Pen repeated an old image in the background](bugs/port/asset-editor-hidden-frames.md) | The game could keep updating while a hidden tab suspended animation frames, repeating stale images. |
| [Pets moved outside the live Test Pen](bugs/port/asset-editor-playpen-bounds.md) | The first live preview left room for a window frame and menus inside the Test Pen. |
| [Rotate View enlarged the pet when the window grew](bugs/port/asset-editor-preview-scale.md) | Growing the AI Asset Editor window enlarged the pet preview in Rotate View. |
| [The room shifted sideways after closing the AI Asset Editor](bugs/port/asset-editor-room-return.md) | Lighting changes during a Test Pen session could leave the room shifted sideways after closing the editor. |
| [Toys only showed a Case picture in the Test Pen](bugs/port/asset-editor-toy-trials.md) | The Test Pen showed a static Case picture for toys because live trials required a saved pet. |
| [MCP warning lost its title bar](bugs/port/asset-editor-warning-layout.md) | The MCP startup warning opened without a proper title bar and overflowed horizontally. |
| [Buttons shifted on hover in the AI Asset Editor](bugs/port/asset-editor-select-all-layout.md) | Shared hover rules overrode panel button styles, shifting Select All, the footer and other editor buttons on hover while the draft buttons sat above the folder tree. |
| [A moving toy left the Test Pen close-up](bugs/port/asset-editor-zoom-target.md) | A magnified Test Pen view without coordinates stayed on the center of the room as a toy moved. |
| [The Test Pen started at the saved age after selecting Child or Adult](bugs/port/editor-trial-age.md) | Selecting Child or Adult in Rotate View did not carry over when starting a Test Pen trial. |
| [Test Pen previews included installed files](bugs/port/editor-trial-private-files.md) | A stock toy or garment on a trial pet could read locally installed files instead of stock data. |
| [A seed could stay registered after a Test Pen trial](bugs/port/editor-trial-seed-cleanup.md) | Ending a trial could leave a seed registered after moving the toy into the Crib. |
| [Installed breeds appeared in the MCP catalog](bugs/port/mcp-installed-breeds.md) | The desktop editor exposed locally installed breeds through the stock MCP catalog. |
| [Pig and bunny exports for the original games](bugs/port/pig-bunny-exports.md) | A pig or bunny downloaded for Petz 5 could ask for a missing breed file. |
| [Popups clipped by the visible room](bugs/port/popups-clipped-by-visible-room.md) | Colour selectors and Go To menus fitted the full workspace instead of the visible window. |
| [A missing selected supply-case skin blocked startup](bugs/port/missing-selected-skin-blocks-startup.md) | A missing saved supply-case skin stopped startup instead of falling back to the default skin. |
| [Cropped rooms shook as page scrollbars changed](bugs/port/cropped-room-scrollbar-shake.md) | A cropped room could shift sideways repeatedly while page scrollbars appeared and disappeared. |
| [Cropping a room moved mounted items](bugs/port/cropped-room-mounted-items-moved.md) | Shrinking a room applied offscreen correction to wall decorations and ledge occupants. |
| [Expanding a room exposed the previous room](bugs/port/expanded-room-stale-pixels.md) | Enlarging a window after switching rooms could expose stale pixels from the previous room. |
| [Zoomed-out widescreen rooms lost strokes of their text](bugs/port/zoomed-out-wide-room-text-lost-strokes.md) | Scaling a widescreen room below its native pixels broke thin strokes in game text. |
| [Cropped rooms kept boundaries outside the visible window](bugs/port/cropped-rooms-kept-hidden-boundaries.md) | Cropped rooms kept logical room boundaries outside the visible browser or desktop window. |
| [Colour swatches shifted between rows](bugs/port/color-swatches-shifted-between-rows.md) | Two-digit colour labels shifted swatches out of alignment in Paint Can and Coal Bag choosers. |
| [The Moonshine engine fetch rejected its own notices file](bugs/port/moonshine-engine-fetch-rejected-its-notices.md) | The pinned SHA-256 of the Moonshine third-party notices disagreed with the tracked file. |
| [Options panels outside the visible game area](bugs/port/options-panels-outside-visible-area.md) | Behavior Options could extend beyond a short browser window, hiding its title bar or bottom buttons. |
| [Debug room outlines were offset from the displayed scene](bugs/port/debug-room-geometry-offset.md) | The room-geometry overlay drew region, shelf and interaction bounds 128 pixels up and left of the scene. |
| [Debug room labels overlapped](bugs/port/debug-room-labels-overlap.md) | The room-geometry overlay placed every label at its starting point, overlapping adjacent labels. |
| [Intro centered in a stale work area](bugs/port/intro-centered-in-stale-work-area.md) | The Welcome page could open near the upper-left of a large game window. |
| [Empty Nursery pet list blocked input](bugs/port/empty-pet-menu-blocked-input.md) | Opening an empty Nursery pet list from the Case picker left input blocked. |
| [Mixed-breed pets could lose their Rehome pictures](bugs/port/inherited-outline-stopped-rehome-pictures.md) | Inherited outline values could stop Rehome picture generation for mixed-breed pets. |
| [Pet Manager showed an adult stage for pets in the Case](bugs/port/pet-manager-case-controls.md) | Pet Manager offered an adult growth control for pets stored in the Case. |
| [Direct pet changes ignored Pet Manager restrictions](bugs/port/pet-manager-policy.md) | Hiding or disabling Pet Manager still allowed direct pet edits through individual action controls. |
| [Phone layout refresh blocked page startup](bugs/port/phone-layout-refresh-blocked-startup.md) | The first phone-layout refresh updated the file toolbar before backup state was initialized. |
| [Babyz characters showed a separate Palette drawer above Hex options in Image Maker](bugs/port/image-maker-babyz-duplicate-palette-drawer.md) | Enabling `supportsItemPalette` on Babyz characters showed a duplicate **Palette** drawer directly above **Hex options**. |
| [A rehomed pet could arrive with a different sex](bugs/port/rehomed-pet-sex-changed.md) | Rehome listings and Discord posts read the offered pet's sex differently from the adopted result. |
| [A waiting pet can stay on its saved portrait](bugs/port/rehoming-animation-retry.md) | The picture service skipped retrying folders whenever `set.json` already existed. |
| [Rehome briefly opened a short window](bugs/port/rehoming-opening.md) | The Adoption Center's house button briefly opened a short loading window before resizing. |
| [Saved toy locks misplaced the Case slider](bugs/port/saved-toy-lock-slider.md) | Opening the Carrying Case after a restart with saved toy locks misplaced the Case slider. |
| [The Vase offered Petz 5 rooms while playing in Petz 4 rooms](bugs/port/vase-destinations-room-set.md) | Send the Vase to Another Room listed Petz 5 rooms while the Petz 4 room set was active. |
| [Petz Toyz failed to load or draw in Image Maker](bugs/port/image-maker-petz-toyz-loading.md) | 2D Petz Toyz threw an undefined texture-list error during worker serialization and 3D digging mounds failed on blank opening frames. |
| [Linked two-pet animations in Image Maker played dialog turns simultaneously and misaligned attached bouts](bugs/port/image-maker-paired-animations.md) | Two-pet dialog presets played simultaneously instead of taking turns, and attached combat bouts used unaligned headings and box centers. |
| [Reframed JSON and ZIP breeds and items failed to reopen in the AI Asset Editor](bugs/port/editor-reframed-breed-loading.md) | Opening modern Reframed JSON/ZIP or resource-tree-compiled breed and item files in the AI Asset Editor failed or fell back to read-only preview. |
| [Export failed to download a ZIP and Install omitted required linked assets in the AI Asset Editor](bugs/port/asset-editor-export-and-install.md) | Desktop WebView navigation and download filters blocked blob ZIP exports, and Install added only the selected file without its required linked breeds, textures, palettes, garments or voices. |
| [Desktop Image Maker showed a duplicated web window title bar and frame beneath the native OS window](bugs/port/image-maker-desktop-duplicate-window-frame.md) | Packaged desktop Image Maker rendered the web page's blue XP window caption, outer border and toolbar buttons inside the native desktop window instead of using an edge-to-edge workspace and native OS menu bar. |
