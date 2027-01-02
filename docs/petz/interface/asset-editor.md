# AI Asset Editor

[Interface](README.md)

Open **Tools > AI Asset Editor** in a running desktop Petz game. The Test Pen opens with the editor on the right. The Test Pen hides the game menu. Closing the editor restores your previous menu setting. You can watch a client make a pet, try a different coat and see the pet move in a private Test Pen with [Playpen](../world/playpen.md) physics. You decide which files to keep. The editor has no built-in AI service.

## Before you connect

Use your own work or the built-in game assets. Get explicit permission from the creator before using anyone else's work with generative AI. A public download or a credit alone does not count. The editor works with Petz game data and does not train a model on your files. Results depend on the AI model you connect.

The [editor](../../../desktop/src/asset-editor.js) asks you to read and accept the terms before starting MCP. Cancel, Escape and the close button leave MCP off. **Don't show this again on this device** saves your choice in the local profile after a successful start. A change to the terms version brings the notice back. You can use the Test Pen without starting MCP.

## Connect a client

1. Choose **Build for** and select **Reframed**, **Petz 5** or **Petz 4**. Optionally choose **Options…** beside **Build for** to set **Your Name** and the default **Creation Date** (defaults to today) applied automatically to new pets created over MCP. Choose **Start MCP**, review the terms if prompted and confirm. The address shows a loopback URL with a temporary port and the path `/mcp`.
2. In a local client that supports MCP over Streamable HTTP, paste the **Copy URL** value. Set its bearer token with **Copy Token**. For a client that asks for HTTP headers, set `Authorization` to `Bearer`, one space and the token. **Copy Config** copies an example for clients that use an `mcpServers` object. Client settings differ.
3. Ask the client to list its tools and try a draft. To share an existing pet with the client, use **Open File**. Only open files you want to share. A client can send tool results and preview pictures to its model provider.
4. Choose **Stop MCP** to disconnect. Starting again creates a new address and token while keeping the active session’s drafts intact. Closing the editor ends any running trial and keeps your saved sessions for the next time you open the editor.

Choose **Help** in the editor or **Help Topics → Petz Reframed → AI Asset Editor** for the [in-game guide](../../../web/content/help/asset-editor.md). Closing Help leaves the editor and any live trial open.

Keep the token private. A client on another device cannot use the loopback address. The browser game and the Docker server have no editor listener.

### MCP Work Folder

Below the connection controls, **MCP Work Folder** configures a dedicated local directory for MCP file exchange and creates an `exports` subfolder inside it automatically. By default it uses `mcp` inside the game installation folder (`mcp/exports` for exports), falling back to `mcp` inside the local desktop application data directory only when the installation directory is read-only.

- **Browse…** opens the system folder picker to choose another work folder (saved in `mcp-settings.json` in the desktop configuration directory).
- **Open** opens the `exports` subfolder in the system file manager.
- **Reset** returns to the default `mcp` folder inside the game installation directory.

Only the editor interface can change or pick the work folder. Connected MCP clients can inspect the active paths through `editor_target` (`workFolder`, `exportFolder`, `defaultWorkFolder` and `isDefaultWorkFolder`), read and write relative paths strictly confined inside the work folder (`list_work_files`, `stage_work_file`, `write_work_file` and the `workFile` argument on import and texture tools), and write exports directly into `exports/`.

## Choose a game

The editor remembers the target. Stop MCP to switch targets, then reconnect. The client can call `editor_target` for the current formats and limits. The tool list changes with the selection. Existing drafts keep their original data. The Test Pen and **Install** always use Reframed.

After switching games, call `validate_asset` to check linked files too. For example, Petz 4 can read a pet wearing a stock sweater, but an edited Petz 5 sweater needs its own Petz 4 replacement. Choose **File only** to export the compatible pet by itself.

| Target | What you can export |
| --- | --- |
| Reframed | Pets, breed files, toys, clothes, palettes, textures, voices, Case skins, songs and custom scenes |
| Petz 5 | Petz 5 files with Pig and Bunny breeds under their Dogz (`.dog`) and Catz (`.cat`) extensions. A voice exports as a ZIP with its sound list and WAVs under Resource. |
| Petz 4 | Compatible pets, standalone toys and clothes, replacement breeds, Playpen wallpapers, songs, voices and bitmap files. The exporter checks breed, clothing and family compatibility and reports data that Petz 4 cannot store. |

**Open File** lists the formats available for the selected game. Open a toy (.toy, .toyz, .toy.json or .toy.zip), garment (.clo, .clo.json or .clo.zip) or breed (.cat, .dog, .pig, .bunny, .breed.json or .breed.zip) directly, as well as modern Reframed pets (.pet.json), palettes (.palette.json and .act), voices (.voice.json and .voice.zip) and playscenes (.playscene.json and .playscene.zip). The editor recognizes Pig.dog and Bunny.cat by their contents. Verified original Petz 4 files and matching Petz 5 or Reframed appearances open for editing. A custom toy with a recognized live-trial template can play in the Test Pen. Other custom, stock or cross-game toys, garments and breeds with readable filmstrips, sprites, bitmaps or definitions open for read-only preview and frame inspection (`inspect_toy_sprites`, `inspect_filmstrip` and `inspect_asset`). The editor never executes the supplied program.

To open a bitmap, select **Palettes**, **Skinz** or **Wallpapers** first if that folder applies. Other folders open bitmaps as textures, expanding short 8-bit color tables automatically. For Petz 5 or Reframed, **Open File** also accepts 800 × 600 PNG Case skins and custom scenes (.env). You can also open songs (.wav, stripping extra metadata chunks) and sound packs (.pzsound).

To send a Petz 4 template through MCP, choose a filename from `list_asset_templates`. Send the matching original through `upload_chunk`. Use `import_breed_template` for a `.cat` or `.dog` and `import_item_template` for a `.toy` or `.clo`. The editor checks the complete file against the [breed hashes](../../../web/petz/native-breed-code-evidence.js) or [item hashes](../../../desktop/src/editor-item-templates.js). Editing a Petz 4 toy or garment always creates a new standalone file with its own name, sprite key and unused ID rather than replacing the original item, while a Petz 4 breed replacement keeps the original name, identity and program. You can export drafts for Petz 4 and test supported toys in Reframed.

You can change numeric appearance fields, colors, indexed bitmaps and supported animation frames. For Playpen wallpaper, give `create_wallpaper` an opaque indexed texture 128 or 256 pixels square. Petz 4 uses a different custom room format. The editor writes custom rooms for Petz 5 and Reframed.

For either original game, unpack the ZIP into the game folder. Pet textures go under `Art/Textures`, where the pet looks for them. Reframed bundles use `Resource/Textures` so File Manager can distinguish loose textures from palettes. The pet must reference that voice. Custom palettes and transparent textures may need compatible patches or tools. Test a copy with the intended game before replacing any original files.

## Try a draft

> List the cat breeds. Make a female Calico and ask me what to name her. Show her in the test pen. Make a second draft with a different coat color and place both side by side. Try my choice in the live Playpen, then ask me before installing anything.

Select a pet to play with it. Choose **Rotate View** to see the current pose at game size. Use the zoom buttons or the mouse wheel to inspect details at up to 400%. Click the percentage to return to 100%. Drag the pet to turn or tilt it. Hold Shift while dragging or drag with the right button to spin it. **Reset View** restores the original orientation. Click to place a flat item. **Background** opens the Test Pen background picker. It defaults to **Transparent**, which displays a checkerboard in the Test Pen and produces transparent PNGs for MCP captures (`pen_place`, `pen_view`, `pen_play`, `pen_stage`, `pen_watch` and toy-only `pen_run`). Choosing a solid color applies that backdrop to still previews, the next live trial and MCP captures while leaving the Case settings alone. **Default** returns to Transparent. The client can ask for different poses, frames, a staged palette or a replacement texture. Breed portraits are the icons in the file. They do not show how a new litter will look. Clothing previews show a sprite or a color key. Use **Play Sound** to listen to a selected recording.

### Sessions, drafts and Recycle Bin

The collapsible **Sessions** panel above **Drafts** lists saved workbench sessions in order of last update, showing each session’s title, draft count, target game and timestamp. Every change to the active session is stored in IndexedDB (`petz-editor-sessions.v1`, outside mounted game folders and backups), so restarting MCP, closing the editor or restarting the desktop app reopens your last active session with its drafts and links intact. Use **New**, **Rename** and **Delete** to manage sessions, or click another session to switch to it. Opening a saved draft or installed item from **File Manager → Open in Editor** starts a fresh session for that copy while leaving your other sessions in the list.

Each session has its own **Drafts → Recycle Bin**. Select multiple drafts or discarded items with **Ctrl/Cmd+Click**, **Shift+Click**, **Ctrl+A** or **Select All**:

- In active folders, **Save Draft** saves all selected drafts and **Discard** (or the **Delete** key) moves selected drafts to the session’s Recycle Bin in dependency order.
- In **Recycle Bin**, choose **Restore** to return one or more discarded items (with their linked files) to the session, **Delete** (or the **Delete** key) to permanently remove selected items, or **Empty Bin** to clear the session’s Recycle Bin. Items also expire automatically after three days.
- In either view, **Move…** beside **Select All** moves the selected drafts or discarded items into another saved session or a new session. Moving a draft that uses linked files copies any needed linked files into the destination session so the moved draft keeps working, while refusing to remove a draft that unselected drafts in the current session still reference. Check **Switch to destination session** to open that session immediately after moving.
- Deleting a session permanently removes both the session and its Recycle Bin.

Over MCP, `editor_target` reports the currently active `session` alongside the game target, and session-scoped tools accept an optional `sessionId` parameter to target a specific session (switching to it if needed). Use `move_drafts` with `assetId` or `assetIds` (or `recycleId` or `recycleIds`) and `toSessionId` or `newSessionTitle` (plus optional `switchTo: true`) to move active drafts or Recycle Bin items between sessions. If the player switches or deletes the active session in the editor between untargeted MCP calls, the editor refuses the next call without `sessionId` and reports both session IDs until the client passes `sessionId` or re-syncs with `editor_target`, `list_sessions` or `switch_session`. UI session switches and MCP tool calls are serialized so in-flight work finishes in its own session before another session loads.

The [draft list](../../../desktop/src/editor-drafts.js) uses File Manager’s folders, file types and sizes. Choose a folder to filter open drafts or **All Drafts** to see them together. **Build for** determines the available folders. Changing targets keeps open drafts and their links. A number after each filename identifies the draft in the current session.

### Run a live trial

Choose **Open File** or select a pet or supported toy in **Drafts** to play with a temporary copy in the Test Pen. A toy can play on its own. **Case Picture** shows its still preview. From a still preview, choose **Run in Game**. Widen the window to give draft names more room. The sidebar grows up to 640 pixels wide and the Test Pen fills the remaining space. The Test Pen background (checkerboard for Transparent, or the chosen solid color) extends to the sidebar in both still previews and live trials. Cats skip hairballs during trials. This leaves their normal behavior settings unchanged. Your pets, toys and Case stay in their own room, even if you start from the regular Playpen. The Test Pen never appears in **Go To**.

Use the pause icon beside **Test Pen** to hold the live pose while inspecting it. Click play to resume. The five-minute trial limit keeps counting while paused. Ending the trial releases the pause. The speaker icon mutes game audio and recording previews across drafts until you turn sound back on or close the editor. Your saved volume settings stay the same.

For a toy on its own, choose a draft marked `liveTrial` in `list_drafts` and pass its `assetId` to `pen_run`. This returns the first game picture. Use `pen_watch` for later frames and `pen_place` for a still preview. To try a custom toy sent by a client, use `upload_chunk` and `import_asset` with `kind: "toy"`, its filename and the upload ID. This creates a read-only draft.

To play with a pet and a toy together, pass the pet’s `assetId` and the toy’s `toyId` to `pen_run`. For Reframed and Petz 5, a stock `toyTemplateId` from `list_asset_templates` also works. Drag a seed out of its packet and drop it anywhere in the Test Pen. The planting area resizes with the window. Seeds grow at the usual rate and plants disappear when the trial ends. It can supply up to 16 staged files through `supportIds` for a pet that uses a custom breed, texture, palette or clothing. Files must match the names the pet or breed references. Linked breeds, clothing, textures, palettes and voices follow the draft into the trial. Include a palette or voice in the trial to try it without changing the player’s settings. The client cannot browse a player's custom library.

Choose **End Trial** or press **Esc** to stop playing with the copy. The Test Pen stays open and your draft stays available. Trials end automatically after five minutes. Close the editor to return to your original room. Save, export or install drafts you want to keep first.

### Save and reopen a draft

Use `list_drafts` to see the open workbench. Omit `folder` for all drafts, pass `{"folder":"breeds"}` for every open breed, or use `catz`, `dogz`, `pigz` or `bunnyz` for one species. The result includes each draft's folder. A Petz 4 template keeps its `petz4` flag after switching targets. Filtering leaves the player's selection alone.

Saving a pet keeps its linked breed in the same copy under **Petz > Editor**. To also keep the breed on its own, find the pet's `breedAssetId` in `list_drafts` and pass that value as `assetId` to `save_draft`. The breed appears under **Breeds > species > Editor**. This works even for Petz 4's Pig.dog and Bunny.cat.

A connected client can call `save_draft` with the finished `assetId`. The reply gives the numbered `savedName`, folder ID and File Manager `location` after the write completes. The saved number can differ from the workbench draft number. Each call creates a separate copy. The client can save open drafts and move unlinked drafts to the Recycle Bin, but cannot list private saves or approve installation. A recognized custom toy saved for the Test Pen stays preview-only when reopened.

Click **Save Draft** to keep a local copy of the selected version, its target game and its linked files. Saving a new version keeps the previous one. Only the files used by that draft come along. Temporary Test Pen changes disappear when the trial ends.

Open **File > File Manager** in a running desktop game. Choose the category shown when you saved the draft, then open **Editor**. For example, **Toyz > Editor** lists saved toy drafts and installed toys. Open **Breeds** to choose **Catz**, **Dogz**, **Pigz** or **Bunnyz**. Each has its own **Editor** folder. Petz 4 Playpen wallpaper drafts are under **Wallpapers > Editor**. **Up** returns to the category.

Double-click a row or select it and choose **Open in Editor**. A saved draft opens in its matching editor folder. Choose **All Drafts** to see the linked files too. An installed item opens as a copy of that file in Reframed. The editor starts with MCP stopped. Starting it lets the client see the open drafts.

**Delete** moves a saved draft to **File Manager > Recycle Bin** for three days. Choose **Restore** there to return it to its Editor folder. To remove an installed game file, use its regular File Manager category. Any earlier appearance overrides still appear under **Restore Original** in the editor so you can undo them. The folder tracks installed files from the editor going forward.

The [draft store](../../../desktop/src/editor-library.js) uses the desktop profile’s IndexedDB. Drafts stay outside the game’s mounted folders and game backups. Use **Export** to keep a separate copy.

### Toy and clothing adjectives

Petz uses numbered properties called adjectives to describe an item to the game. They are separate from its pixels and palette. Use `inspect_item_adjectives` with an `assetId`, or with a stock `templateId` and `kind` of `toy` or `clothes`. The reply separates Reframed defaults, overrides and effective values. A range means the game picks a value when it creates each item. Unmapped defaults are unknown. Category (2) is read-only.

Pass an `adjectives` object when importing or editing an item. For an existing draft, `edit_item_adjectives` creates a new revision. On Reframed and Petz 5, editing from a built-in template always creates a new standalone item with its own name and ID (pass optional `itemName` and `itemId`, or let the editor assign unused ones automatically). For example, `{"assetId":"draft-1","adjectives":{"color":5,"material":9}}` describes blue rubber. This sets color (6) and material (7) while leaving weight (8) and other fields alone. Other editable scores use the numeric keys returned in `fields`. Use the returned ID for the trial and `save_draft`.

The Test Pen and installed standalone Reframed items apply these values when creating an item. Existing saved items keep their previous values. The [draft store](../../../desktop/src/editor-library.js) retains the overrides. Original game modules initialize adjectives in program code. Raw exports preserve that code and report `itemAdjectives` in `lost` when overrides are omitted.

### Export and install

**Export…** packages the selected draft (or all selected drafts) into a `.zip` download for the chosen game and writes a copy into the MCP work folder's `exports` subfolder when available. If a selected draft has required linked files, choose **Include files** to pack them together in the ZIP or **File only** to include only the selected drafts. **Install…** lists every selected draft and its required linked assets for confirmation before making any change. The client can request a review with `request_install` but cannot confirm it.

On Reframed and Petz 5, creating or editing toys, clothes and breeds always produces new standalone files with distinct non-stock names and unused IDs rather than replacing built-in game assets. **Install** pre-validates all required files before writing, reuses identical dependencies that are already stored in File Manager, and installs new files in dependency order (textures and palettes first, then breeds, clothes and toys with their saved item adjectives, voices, Case skins, songs and custom rooms, and finally pets) without overwriting built-in or conflicting files.

| File | What Install does |
| --- | --- |
| Pet (`.pet`) | Installs required linked breeds, textures, palettes, garments and voices first, imports a copy of the pet, assigns its linked custom voice and turns on **Enable Transparency**, **Textured Irises** or **Enable Palette Swaps** for that pet when required. Choose a distinct pet name. |
| Breed (`.cat`, `.dog`, `.pig`, `.bunny`) | Adds a new standalone breed to File Manager with its own name and unused ID. Existing breeds stay intact. |
| Case skin (`.bmp`), music (`.wav`), scene (`.env`) | Adds a new skin, song or custom room through the game’s file handlers without replacing built-in files. |
| Palette or texture (`.bmp`), sounds (`.pzsound`) | Adds the file to its File Manager category, or installs and links it automatically when required by an installed pet, breed or garment. |
| Toy (`.toy`), clothing (`.clo`) | Adds a new standalone toy or garment (with any saved item adjectives) to File Manager with its own name and unused ID, leaving built-in items untouched. Shelves update during play. |

To reopen a breed, toy or garment exported for Petz 5 or Reframed, extract its file and choose **Open File** in the editor (or pass it through `import_appearance`). Custom names and IDs are preserved. The editor checks all changes against the installed template. Supply loose textures separately through `import_asset` and link them again before a trial. File Manager handles the other files in a bundle.

Toy and clothing changes reuse the original behavior. The editor supports changes to recognized data fields and indexed sprite colors. It does not author new executable behavior. Use `pet_portrait` with `regenerate` to replace a saved portrait on a new draft.

## Tool reference

Use `tools/list` for the argument schemas. Use the returned `assetId` for a draft and `templateId` for a built-in file.

| Task | Tools |
| --- | --- |
| Check the target and transfer drafts | `editor_target`, `list_work_files`, `stage_work_file`, `write_work_file`, `upload_chunk`, `import_asset`, `import_appearance`, `discard_upload`, `export_asset`, `export_bundle` |
| Choose a Petz 4 original template | `import_breed_template`, `import_item_template` |
| Edit a filmstrip or make Petz 4 Playpen wallpaper | `inspect_filmstrip`, `edit_filmstrip`, `create_wallpaper` |
| Set proportions, personality, voice and palette | `pet_traits`, `pet_set_traits` |
| Inspect skeleton coordinates, poses, contact sheets and saved pictures | `pet_skeleton`, `pet_poses`, `pet_views`, `pet_portrait` |
| Play a clip and capture its current frame | `pen_play`, `pen_view`, `pen_end` |
| Measure or resize a pet at game scale | `pet_measure`, `pet_scale` |
| Check clothing slots, dress, undress or clear all clothing | `pet_outfit`, `pet_dress` |
| Generate a pet and edit its adult or juvenile appearance | `pet_breeds`, `pet_create`, `pet_inspect`, `pet_edit` |
| Choose a template and edit supported colors or numbered fields | `list_asset_templates`, `inspect_asset`, `edit_asset` |
| Read or replace named toy and clothing frames | `inspect_toy_sprites`, `edit_toy_sprites` |
| Inspect or make a palette | `inspect_palette`, `create_palette` |
| Extract, draw or edit a bitmap texture | `extract_bitmap`, `inspect_texture`, `create_texture`, `edit_texture` |
| Make a song or assemble and inspect a voice | `inspect_voice_template`, `create_music`, `create_sound_pack`, `inspect_sound_pack` |
| Edit a Case skin or build a custom room | `inspect_skin`, `create_skin`, `create_playscene`, `inspect_playscene` |
| Read or edit game traits for toys and garments | `inspect_item_adjectives`, `edit_item_adjectives` |
| Inspect, save, discard and restore drafts or check their bytes | `list_drafts`, `save_draft`, `validate_asset`, `request_install`, `discard_draft`, `list_recycle_bin`, `restore_draft`, `delete_recycled_draft` |
| List, create, switch, rename, delete and move items across workbench sessions | `list_sessions`, `create_session`, `switch_session`, `rename_session`, `delete_session`, `move_drafts` |
| Arrange previews and read the pen image | `pen_place`, `pen_view`, `pen_clear` |
| Start a game trial, inspect its frame, test sounds and stop it | `pen_run`, `pen_watch`, `pen_sound`, `pen_end` |

Each workbench holds up to 32 drafts totaling 32 MiB. Pass `replace: true` on `pet_edit`, `pet_set_traits`, `pet_scale`, `pet_dress`, `pet_portrait` (with `regenerate: true`) or `edit_texture`, or pass `replaceAssetId` on `create_texture`, `create_palette` or `create_sound_pack` to update an existing draft in place while keeping its `assetId` and dependent pet links intact. The preview holds 12 items. A voice accepts PCM WAV recordings in action order. Use up to 640 KiB inline or supply an upload, a work-folder `workFile` or a song draft for packs up to 16 MiB. The editor has no shell, general filesystem or network-fetch tools.

### Sharing files

When the desktop **MCP Work Folder** is available (reported as `workFolder` and `exportFolder` by `editor_target`), clients can exchange files directly inside that folder without base64 chunking. Call `list_work_files` (with optional `exportsOnly: true`) to inspect files in the work folder, pass a relative `workFile` path directly to `import_asset`, `import_appearance`, `import_breed_template`, `import_item_template`, `create_texture` or `edit_texture`, or call `stage_work_file` to load a work-folder file into an `uploadId` for any other authoring tool. Use `write_work_file` to save a draft (`assetId`), staged upload (`uploadId`) or base64 payload (`data`) to a relative path inside the work folder. Both `export_asset` and `export_bundle` automatically write a copy into `exportFolder` on the initial call (returning `exportedPath` and `exportFolder`); pass optional `fileName` to choose the filename in `exports/`, `saveToExportFolder: false` to skip writing to disk, or `includeData: false` to export directly to `exports/` without returning base64 chunks.

You can also transfer bytes in memory with `upload_chunk`: send base64 chunks of up to 384 KiB each, supply the total byte size on the first call, then use the returned `uploadId` and `nextOffset`. Pending uploads share 16 MiB. Release them with `discard_upload` or stop MCP. To read bytes back over MCP, call `export_asset` or `export_bundle` until `nextOffset` is null and verify the SHA-256 digest. `export_bundle` packs one or more drafts into a ZIP and includes required linked breeds, clothing, textures, palettes and voices unless `includeLinked` is set to `false`. In Reframed, **Install** installs those required linked drafts together with the pet or item automatically. To discard a linked file, first discard the drafts that still use it.

### Colors and textures

Start with `editor_target.hexOptions` for the selected game's support and setup instructions. Use `inspect_palette` to read the 256 game colors and `create_palette` to make a new palette from a complete table, selected changes or color ramps. Use its `assetId` as `paletteId` in **both** calls below when you want the pet and texture to use the same colors.

- `create_texture` matches RGB pixels to indices in that palette.
- `pet_set_traits` assigns the palette to the pet at both ages. This also links the palette for export.

For a small cutout texture, try the following arguments to `create_texture`.

```json
{"name":"Fin","colors":{"a":143},"rows":[".aa.","aaaa"],"transparent":"."}
```

Petz uses index 253 as a transparent color key. Each pixel is transparent or opaque. To use a PNG up to 256 × 256, pass its `uploadId` to `create_texture`. Choose `paletteId` to map RGB colors to a staged palette. For soft edges in PNG, RGBA or index and alpha pairs, set `alphaThreshold` from 1 to 255. Pixels below the threshold become transparent. Without a threshold the editor rejects partial opacity. Turn on transparency for the installed pet in File Manager. The Test Pen enables it temporarily for a linked keyed texture.

For each age, append the texture ID to `pet_edit.appearance.textures` with mode 0 and use its index in `changes` to texture a ball. For irises, get each iris ball number from `pet_inspect.eyes`. Try `pen_run` with `"hexOptions":{"texturedIrises":true}` and check the live view with `pen_watch`. You can also set `enableTransparency` and `enablePaletteSwaps` to true or false to compare the result. These switches last for one trial. For a permanent choice, select the pet in File Manager.

Check `validate_asset.hexOptions` for linked files and setup instructions. Use `export_bundle` to keep them together. The Test Pen always uses Reframed. For unpatched Petz 4 and 5, stick to opaque textures, ordinary iris colors and the game's own palette. See [PetzA features](../original-game/petza-features.md) for the specific Petz 4 patch with support for these effects.

To replace a built-in bitmap, use `inspect_asset` and `extract_bitmap`, edit the texture and supply its ID through `edit_asset.bitmaps`. Embedded replacements preserve the size and palette. Use `edit_asset.textures` to point an existing texture row to a loose file instead. Keep external names short and distinct from the game's own textures.

For Petz 5 and Reframed breeds (`cat`, `dog`, `pig` and `bunny`), check `inspect_asset.appearances` for the sections you can extend. Choose the resource in `edit_asset.appearance`. Its `append` list tells you which of `textures`, `addBalls`, `moves`, `projections` and `paint` you can add. If breed variations give different ball counts, use base body numbers for shared markings and projections.

### Assigning sounds

Use `inspect_voice_template` with a breed `templateId`, a breed draft `assetId` or a staged pet `petAssetId` to see how that breed orders its recordings (supported on Reframed, Petz 5 and Petz 4). Pass `grouped: true` to return every action row grouped by semantic category (`angry`, `scream`, `pain`, `surprise`, `happy`, `sad`, `curious`, `eat`, `sleep`, `movement`, `young`, `toy`, `other`) and unique filename in a single call, or filter by `category` or `search` and page with `start`. The numbers start at zero.

Give `create_sound_pack` the returned `actionCount` and use the first clip as the default sound. Give each later clip a `rows` array containing the actions that should play it, supplying `wavBase64`, `uploadId`, `musicId` or `workFile` from the MCP work folder. For a silent default, make a short rest with `create_music` using pitch −1. To supply a complete list in order, omit `actionCount` and `rows`. Pass `replaceAssetId` to update an existing sound pack in place while keeping pet links intact. Use `inspect_sound_pack` to check the finished list along with per-clip PCM WAV diagnostics (`sampleRate`, `channels`, `bitsPerSample`, `durationMs`, `peak`, `rms`, `silent`, `clipped` and bound `rows`). Use `pen_sound` to audition a staged sound or song draft, or omit `assetId` during an active `pen_run` pet trial to trigger a sound `row` or native vocal `event` live.

### Trying item palettes

For Reframed and Petz 5 drafts, `pen_run` accepts `itemPalettes`. Each entry names one worn garment or the selected toy by its exact `templateId`. Supply a palette draft ID or `"original"` for `paletteId` and optionally `addballzId`. Omitting `addballzId` makes the extra balls follow the rest of the item. A palette supplied only here leaves the pet’s colors alone. Trial choices disappear on exit.

For example, to try a different color on the extra balls of a hat, substitute the pet and palette IDs returned by the editor and use a pet already wearing the hat.

```json
{
  "assetId": "draft-3",
  "itemPalettes": [
    {"templateId": "Clothes/Mohawk.clo", "paletteId": "original", "addballzId": "draft-2"}
  ]
}
```

### Drawing a toy or clothing frame

Check `inspect_asset` first. For Petz 4, start with a verified toy or garment. Open preview-only drafts (including cross-game Petz 5 `SPR` items) can also be read by `assetId` with `inspect_toy_sprites`, `inspect_filmstrip` and `inspect_asset` to extract or convert artwork onto a verified template. Some clothing for room hosts has a clothing definition alone. When `filmstrips` is present, use `inspect_filmstrip` with the draft ID or an installed Reframed or Petz 5 template ID. Several seasonal items use this older animation format. Pass a resource and frame number to get its dimensions and palette indices. Use `edit_filmstrip` to remap colors, replace a single frame (with optional new `x`, `y`, `width` and `height` on Petz 4 templates), or pass `frames` to replace up to 512 frames across one or more filmstrips in one call. Unedited frames that share storage keep sharing pixels unless resized. Preview with `pen_place` using the resource and frame.

For `sprites`, use the named animation sequences below. Set `kind` to `clothes` for a garment. The default is `toy`. A sprite with an `_AWAY` name shows the item in storage. To change its appearance on a pet, edit its clothing definition with `edit_asset`. Use `pet_outfit` to identify the active resource and slot. Flat clothing can include Paint Ballz and Linez, while accessories such as antlers use Add Clothing and Linez. Check each section’s row numbers before changing individual colors.

Start with `inspect_toy_sprites` and a `templateId` or draft `assetId`. Pass a returned `resource` to list its animation sequences, then add `sequence` and a zero-based `frame` to read one picture. For a seed packet, look for separate resources for the box, the plant and their Case pictures. Growth runs from `PlantedAF` to `PlantedAA` for the carrot template. Check the corresponding `Used` frames for watering.

Send `edit_toy_sprites` the same template or draft ID and a `frames` array. Each entry supplies `resource`, `sequence`, `frame`, the top left corner `x` and `y`, `width`, `height` and `pixels`. Encode pixels in base64 from left to right and top to bottom.

- For `indexAlpha`, pair each game palette index with 0 for transparent or 255 for opaque. The returned `paletteBGRA` contains 256 four-byte entries in base64. Ignore the fourth byte of each color.
- For `rgba`, supply red, green, blue and alpha bytes. Check the `encoding` of each frame. Encoding 2 accepts alpha 0 or 255. Encoding 3 also accepts 85 and 170. A toy can use both encodings.

The [sprite reader](../../../desktop/src/editor-sprites.js) supports named sequences up to 512 × 512 per frame and 8,388,608 pixels per resource. An edit can include up to 512 frames and 900,000 base64 characters. Installed Petz 5 and Reframed `SPR` resources keep their original compressed capacity, while Petz 4 filmstrip edits rebuild the module's `.rsrc` section with resized `FLH` and `FLM` payloads. The sequence names, frame counts and behavior stay with the template. Across Reframed, Petz 5 and Petz 4, `edit_asset`, `edit_toy_sprites`, `edit_filmstrip` and `edit_item_adjectives` always create a new standalone item and accept optional non-stock `itemName` (up to 34 characters for clothes) and unused `itemId` arguments. If omitted, a distinct name and unused ID are assigned automatically and kept across follow-up edits to that draft.

Use `pen_place` with the returned `assetId`, `resource`, `sequence` and `frame` to check a picture. A frame number alone selects from the original flat list of indexed frames. Use `request_install` to send the finished draft for review.

### Building a pet

Read `pet_inspect` with the `anatomy` and `colors` sections for each stage, and inspect `links` (linked breed, palette, sound and clothing drafts), `noTextureRotate`, `ownerName` and `creationDate`. Call `pet_skeleton` to read raw and posed 3D coordinates, base BHD diameters, effective sizes, canonical ball names, key balls and visible 3D bounds for any frame before placing attachments or moves. The `appearance` argument to `pet_edit` can remap a coat, paint, outlines, lines and eyelids together, and lock or unlock `[No Texture Rotate]` with `noTextureRotate` and `textureRotate` (including `-1` for all balls). Set `irises.left` and `irises.right` separately. To make a fin, attach an Add Ball to a body group, give it an offset and connect it to the parent with a line. Use the returned ball numbers to adjust attachments, add markings, move a joint or hide an unused part. Pass `ownerName` or `creationDate` (`YYYY-MM-DD` or `"today"`) to `pet_create` or `pet_edit` to override the editor **Options…** defaults (`editor_target.petDefaults`).

Call `pet_traits` to check head, ears, feet, legs and body scales. Use `pet_set_traits` to change juvenile and adult proportions independently or set numeric personality traits. This preserves inherited genes and existing modifiers. Use `soundId` for a matching voice and `paletteId` for a palette at both ages.

### Naming and picturing a breed

For Reframed and Petz 5, editing a built-in breed (`cat`, `dog`, `pig` or `bunny`) always creates a new standalone breed rather than replacing the built-in file. Supply a non-stock `breedName` for the filename and an unused `breedId`, or omit them to let the editor assign a distinct name and unused ID automatically. Set `breedDisplayName` to change the in-game label in Pick a Pet and Petz Profile independently (1 to 63 printable ASCII characters, not matching a built-in breed). Petz 4 templates keep their original names.

Use `inspect_asset` to read those fields and the Adoption Center picture's resource name and dimensions. For example, to label an existing cat breed draft and use a staged pet for its picture, call `edit_asset` with the IDs from those drafts.

```json
{
  "kind": "cat",
  "assetId": "draft-1",
  "breedDisplayName": "Silver Longhair",
  "breedPicture": {"petAssetId": "draft-2", "stage": "adult"}
}
```

Omit `stage` to render the pet at its saved age, or use `juvenile` for the younger version. For your own image, pass just an `uploadId` for a PNG up to 256 by 256 pixels or a `textureId` for an indexed texture matching the picture dimensions. PNGs fit inside the original frame. Alpha below 128 becomes transparent. The editor matches colors to the original palette.

Use `pen_place` with the returned breed draft to check its picture. The picture is embedded, so you can discard the upload after editing. Existing pets and their portraits stay unchanged. Make new pets with the updated breed draft ID.

The `pet_breeds` list contains enabled built-in breeds. A custom replacement hides its stock entry while installed. To share a custom breed, open the file as a draft or supply it to the editor through your client. For Reframed and Petz 5, give `pet_create` a `breedAssetId` instead of a breed index to try a cat or dog breed draft. The editor uses the breed only while generating the pet and during live trials. Keep both drafts if you want to use the new breed again. Export the pet with its linked breed or install the breed first.

Inspect poses with `pet_poses` and compare angles, custom view specs (`views`) or up to six pets together on a single labeled contact sheet PNG (`assetIds` and `contactSheet: true`) with `pet_views`. Use `pet_outfit` to find the slots for a garment (including Petz 4 stock garments when Petz 4 is selected). With `pet_dress` choose a slot and a clothing draft or stock template, use `remove: true` with `slot`, or pass `clearAll: true` to remove every worn garment in one call. View clothes in live play with `pen_run`. A saved pet refers to its garments by name.

### Playing an animation

Call `pet_poses` with the pet draft ID. Pass each `nextOffset` as `offset` until it is absent. The numbers match the Basic Petz Editor clips for that skeleton. Skip entries with zero frames. Use the clip number as `animation` in `pen_play`. The optional `frame` is zero-based.

Playback loops at 15 frames per second. Set `speed` to 0.5, 1 or 2, or use 0 to hold a frame. Set `loop` to false for one pass. The first response includes a PNG and the playback position. Call `pen_view` for the current image and read the pet's `position.frame` and `position.playing`. One clip plays at a time. `pen_end` holds the current frame and `pen_clear` removes the preview. A live trial, changing drafts or stopping MCP also ends playback.

Choose **Child** or **Adult** beside Zoom to compare the two life stages. **Saved Age** restores the pet's current growth level. These buttons switch a live trial to Rotate View. **Run in Game** starts the next trial at the selected age. A still pose keeps its angle and frame, and a playing clip continues at the same speed. The draft and its saved age stay unchanged.

The MCP tool `pen_stage` takes the draft ID and a stage. Use `{"assetId":"draft-1","stage":"juvenile"}` for Child, `adult` for Adult or `saved` for Saved Age. The response includes the preview position and a 640 by 400 PNG. `pen_run` uses the preview age for that pet. Supply `stage` to override it for a single trial.

### Native poses

For a still, send a pet draft ID and the settings below to `pen_place`. Use `pen_play` with `speed` set to 0 to hold that frame in the clip's framing. Use 1 to play the clip from that frame. The same controls work in `pet_measure`, `pet_views`, `pet_portrait` with `regenerate`, and `pet_scale` with `height`.

```json
{
  "assetId": "draft-1",
  "animation": 143,
  "frame": 6,
  "globalFrame": 4730,
  "angleUnits": "1/256 turn",
  "pose": {
    "actorRotation": {"yaw": -58, "pitch": 0, "roll": -7, "tilt": 0},
    "headRotation": [50, 0, 0],
    "gaze": {"mode": 2},
    "eyelids": {"leftClosure": 45, "rightClosure": 45, "leftSlant": 40, "rightSlant": 40}
  },
  "depthOrder": true,
  "shading": true
}
```

This example uses a dog's skeleton. `globalFrame` is an optional check against the clip's `firstGlobalFrame` from `pet_poses` plus the zero-based `frame`. Frame 6 of clip 143 is global frame 4730 for dogs and 4842 for cats. Use `pen_view` to see the current frame during playback.

Each part of `pose` is optional. Body angles and the head's turn, tilt and cock use signed 256ths of a turn from −128 to 128. A new body rotation resets prior camera drags. Top-level angles and view offsets still use degrees. Gaze mode 0 follows the frame, mode 1 adds integer `x` and `y` offsets, and mode 2 centers the pupils. Each eyelid has its own closure from 0 to 100 and slant from −128 to 128. A pose applies throughout a clip. In the pen, send `"pose": {}` to clear it. Set `depthOrder` and `shading` to false to turn the two passes off.

### Measuring and resizing a pet

`pet_measure` returns a 1:1 PNG, width and height. It measures the visible pet at its saved age without the ground shadow. The square thumbnails in `pet_views` fit each pose to the image and cannot show a change in absolute size. Use the same animation, frame and rotation for each measurement. A running pet can change height as it moves.

`pet_scale` stages a separate copy. Supply either `percent` (25–300, with 200 doubling the body and ball factors) or `height` in game pixels. For example, call `pet_scale` with `{"assetId":"draft-1","height":330}` and use the returned draft ID in `pet_measure`. The result gives the requested `targetHeight` and measured `width` and `height`. Both stages change by default. Select `stage` of `adult` or `juvenile` to measure and edit just that stage.

The editor keeps both [native scale factors](../engine/rendering-size-and-anatomy.md#breed-default-scale-profile) between 25 and 512. Whole-number factors and the game's cap on ball radii can limit the result. Height fitting keeps the closest pose it measured. The original draft, breed and saved picture stay unchanged. Use `pet_portrait` to refresh the picture and `pen_run` to see the new draft in the room.

### Recoloring a pet

Inspect the adult and juvenile stages with `pet_inspect`. The `eyelids` entry reports the definition color, dye group, any saved color that takes precedence and the effective palette index. Recoloring the irises alone leaves the lids unchanged. For example, pass `"eyelids":{"adult":{"color":224},"juvenile":{"color":224}}` to `pet_edit` to give both stages navy lids. A change to one stage preserves the other stage's visible color. Use `colorGroup: -1` to detach the lids from a dye group.

Use `pen_place` with `eyeClosure` at 0, 50 and 100 to check a blink. The `yaw`, `pitch` and `roll` arguments turn, tilt and spin the pet in degrees. Preview orientation leaves the save unchanged. The preview and `pen_watch` both return 640 × 400 images. By default `pen_watch` fits the entire room inside the picture with a transparent background (matching the default Transparent Test Pen setting), or fills the backdrop and any margins with the chosen solid pen color. When Transparent is active, live captures render the trial subjects over two offscreen fills to recover per-pixel alpha without touching the visible screen, even when the tab is hidden.

Call `pen_watch` with `{"zoom":0}` to fit the visible subjects in the picture. Magnifications from 2 to 32 keep them centered as they move. For a fixed detail, use a center in the original 640 × 400 picture, for example `{"zoom":8,"x":320,"y":200}`. The editor crops the original game frame. The toy keeps its size in the room.

For an uninterrupted observation, pass `"lockInput":true` to `pen_run`. This blocks pointer input over the live Test Pen. The player can choose **Unlock Pen** and keep playing in the same trial. Pausing and resuming preserves a lock. Ending the trial or reaching its time limit releases it. Each new trial allows player input unless the client requests a lock again.

## Implementation and checks

The [desktop listener](../../../desktop/src/asset_editor.rs) serves one session at a time, and [mcp_work_folder.rs](../../../desktop/src/mcp_work_folder.rs) with [editor-work-folder.js](../../../desktop/src/editor-work-folder.js) confines MCP work-folder reads, writes and exports to the configured folder. The game page polls using a separate private key. Loss of the page expires the session after two minutes. Only the [desktop bundle](../../../desktop/src/asset-editor.js) registers the [authoring tools](../../../desktop/src/editor-workspace.js).

The [editor](../../../desktop/src/asset-editor.js) docks beside the main game window during a trial. The [capture tool](../../../desktop/src/editor-trial.js) reads the game canvas only when the client requests a picture of the active trial. The [scene helper](../../../web/petz/browser-asset-trial-scene.js) creates a temporary Area with Playpen physics and a private background. It switches the active room reference without running normal travel, so only the cursor moves. Ending a trial removes its actors, releases its temporary resources and restores the original view.

The [desktop tests](../../../desktop/tests/editor-workspace.test.mjs) and [install, export and work-folder tests](../../../desktop/tests/editor-install-export-work.test.mjs) cover staged files, session isolation, dependency-ordered installation, ZIP bundle exports and work-folder tools. The [template test](../../../tests/petz/desktop-asset-templates.test.mjs) checks edits against the converted game files. The [browser check](../../../tests/petz/check_browser_asset_editor.py) supplies desktop host responses and checks that the trial uses the original game worker, hides the Case and returns to the previous room without adding a saved pet. Rust tests exercise the actual loopback listener.

## Bugs

- [Finding saved breed drafts in File Manager](bugs/port/editor-breed-draft-folders.md)

- [Test Pen previews included installed files](bugs/port/editor-trial-private-files.md)

- [Changing a draft moved the editor controls and file list](bugs/port/asset-editor-control-layout.md)

- [A moving toy left the Test Pen close-up](bugs/port/asset-editor-zoom-target.md)
- [MCP warning lost its title bar](bugs/port/asset-editor-warning-layout.md)
- [Buttons shifted on hover in the AI Asset Editor](bugs/port/asset-editor-select-all-layout.md)
- [The Test Pen repeated an old image in the background](bugs/port/asset-editor-hidden-frames.md)
- [Toys only showed a Case picture in the Test Pen](bugs/port/asset-editor-toy-trials.md)
- [A seed could stay registered after a Test Pen trial](bugs/port/editor-trial-seed-cleanup.md)
- [Installed breeds appeared in the MCP catalog](bugs/port/mcp-installed-breeds.md)
- [File Manager changed size in the Editor folder](bugs/port/editor-folder-window-size.md)
- [Rotate View enlarged the pet when the window grew](bugs/port/asset-editor-preview-scale.md)
- [A saved eyelid color masked a new coat during blinks](bugs/port/asset-editor-eyelids.md)
- [The Test Pen started at the saved age after selecting Child or Adult](bugs/port/editor-trial-age.md)
- [Pets moved outside the live Test Pen](bugs/port/asset-editor-playpen-bounds.md)
- [The room shifted sideways after closing the AI Asset Editor](bugs/port/asset-editor-room-return.md)
- [Reframed JSON and ZIP breeds and items failed to reopen in the AI Asset Editor](bugs/port/editor-reframed-breed-loading.md)
- [Export failed to download a ZIP and Install omitted required linked assets in the AI Asset Editor](bugs/port/asset-editor-export-and-install.md)
