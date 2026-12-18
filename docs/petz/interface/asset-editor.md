# AI Asset Editor

[Interface](README.md)

Open **Tools > AI Asset Editor** in a running desktop Petz game. The Test Pen opens with the editor on the right. The Test Pen hides the game menu. Closing the editor restores your previous menu setting. You can watch a client make a pet, try a different coat and see the pet move in a private Test Pen with [Playpen](../world/playpen.md) physics. You decide which files to keep. The editor has no built-in AI service.

## Connect a client

1. Choose **Build for** and select **Reframed**, **Petz 5** or **Petz 4**. Then choose **Start MCP**. The address shows a loopback URL with a temporary port and the path `/mcp`.
2. In a local client that supports MCP over Streamable HTTP, paste the **Copy URL** value. Set its bearer token with **Copy Token**. For a client that asks for HTTP headers, set `Authorization` to `Bearer`, one space and the token. **Copy Config** copies an example for clients that use an `mcpServers` object. Client settings differ.
3. Ask the client to list its tools and try a draft. To share an existing pet with the client, use **Open Pet**. Only open files you want to share. A client can send tool results and preview pictures to its model provider.
4. Choose **Stop MCP** to disconnect. Starting again creates a new address and token. Closing the editor also ends the trial and discards the drafts.

Keep the token private. A client on another device cannot use the loopback address. The browser game and the Docker server have no editor listener.

## Choose a game

The editor remembers the target. Stop MCP to switch targets, then reconnect. The client can call `editor_target` for the current formats and limits. The tool list changes with the selection. Existing drafts keep their original data. The Test Pen and **Install** always use Reframed.

| Target | What you can export |
| --- | --- |
| Reframed | Pets, breed files, toys, clothes, palettes, textures, voices, Case skins, songs and custom scenes |
| Petz 5 | Petz 5 files with Pig and Bunny under their Dogz and Catz names. A voice exports as a ZIP with its sound list and WAVs under Resource. |
| Petz 4 | Compatible pets, original Petz 4 breed replacements, songs, voices and bitmap files. The exporter checks breed, clothing and family compatibility and reports data that Petz 4 cannot store. |

For Petz 4 breeds, send an original `.cat` or `.dog` file with `upload_chunk` and use `import_breed_template`. The editor checks the entire file against the [original breed hashes](../../../web/petz/native-breed-code-evidence.js). Edit numeric appearance fields, colors and existing indexed bitmaps. The breed keeps its original name, ID and program. These replacements are export only. The editor cannot convert a Petz 5 toy or garment program into a Petz 4 file.

For either original game, unpack a voice ZIP into the game folder. The pet must reference that voice. Custom palettes and transparent textures may need compatible patches or tools. Test a copy with the intended game before replacing any original files.

## Try a draft

> List the cat breeds. Make a female Calico and ask me what to name her. Show her in the test pen. Make a second draft with a different coat color and place both side by side. Try my choice in the live Playpen, then ask me before installing anything.

Select a pet to play with it. Choose **Rotate View** for a still preview. Drag the pet to turn or tilt it. Hold Shift while dragging or drag with the right button to spin it. **Reset View** restores the original orientation. Click to place a flat item. **Background** opens the Case color picker for the pen. This solid color also applies to the next live trial and leaves the Case settings alone. The client can ask for different poses, frames, a staged palette or a replacement texture. Breed portraits are the icons in the file. They do not show how a new litter will look. Clothing previews show a sprite or a color key. Use **Play Sound** to listen to a selected recording.

### Run a live trial

Choose **Open Pet** or pick a pet in **Drafts** to play with a temporary copy in the Test Pen. From a still preview, choose **Run in Game**. Resize the window to change the size of the pen. Cats skip hairballs during trials. This leaves their normal behavior settings unchanged. Your pets, toys and Case stay in their own room, even if you start from the regular Playpen. The Test Pen never appears in **Go To**.

The client can include one edited starter toy or seed packet marked `liveTrial` by `list_asset_templates`. Supply its draft as `toyId` to `pen_run`. Drag a seed out of its packet and drop it anywhere in the Test Pen. The planting area resizes with the window. Seeds grow at the usual rate and plants disappear when the trial ends. It can supply up to 16 staged files through `supportIds` for a pet that uses a custom breed, texture, palette or clothing. Files must match the names the pet or breed references. Clothing and textures linked in the editor travel with the draft. Include a palette or voice in the trial to try it without changing the player’s settings. The client cannot browse a player's custom library.

Choose **End Trial** or press **Esc** to stop playing with the copy. The Test Pen stays open and your draft stays available. Trials end automatically after five minutes. Close the editor to return to your original room. Export or install drafts you want to keep first.

### Keep a draft

**Export** downloads the selected file for the chosen game. **Install** shows a confirmation before making any change. The client can request a review but cannot confirm it.

| File | What Install does |
| --- | --- |
| Pet (`.pet`) | Adds a copy through the game’s pet importer. Choose a distinct name. |
| Breed (`.cat`, `.dog`) | Adds a File Manager breed. A replacement affects all pets that use the breed. An additional breed needs a new name and an unused ID. |
| Case skin (`.bmp`), music (`.wav`), scene (`.env`) | Adds a skin, song or custom room through the game’s file handlers. |
| Palette or texture (`.bmp`), sounds (`.pzsound`) | Adds the file to its File Manager category. Assign it there. |
| Pigz (`.pig`), Bunnyz (`.bunny`), toy (`.toy`), clothing (`.clo`) | Saves appearance changes against an existing template. Restart Petz to see them. Choose the appearance and **Restore Original**, then restart, to undo it. |

Toy and clothing changes reuse the original behavior. The editor supports changes to recognized data fields and indexed sprite colors. It does not author new executable behavior. Use `pet_portrait` with `regenerate` to replace a saved portrait on a new draft.

## Tool reference

Use `tools/list` for the argument schemas. Use the returned `assetId` for a draft and `templateId` for a built-in file.

| Task | Tools |
| --- | --- |
| Check the target and transfer drafts | `editor_target`, `upload_chunk`, `import_asset`, `discard_upload`, `export_asset`, `export_bundle` |
| Choose a Petz 4 original breed template | `import_breed_template` |
| Inspect poses, compare angles and update the saved picture | `pet_poses`, `pet_views`, `pet_portrait` |
| Check clothing slots, dress and undress a draft | `pet_outfit`, `pet_dress` |
| Generate a pet and edit its adult or juvenile appearance | `pet_breeds`, `pet_create`, `pet_inspect`, `pet_edit` |
| Choose a template and edit supported colors or numbered fields | `list_asset_templates`, `inspect_asset`, `edit_asset` |
| Read or replace named toy animation frames | `inspect_toy_sprites`, `edit_toy_sprites` |
| Inspect or make a palette | `inspect_palette`, `create_palette` |
| Extract, draw or edit a bitmap texture | `extract_bitmap`, `inspect_texture`, `create_texture`, `edit_texture` |
| Make a song or assemble a voice | `create_music`, `create_sound_pack`, `inspect_sound_pack` |
| Edit a Case skin or build a custom room | `inspect_skin`, `create_skin`, `create_playscene`, `inspect_playscene` |
| Inspect drafts, check their bytes and request player review | `list_drafts`, `validate_asset`, `request_install`, `discard_draft` |
| Arrange previews and read the pen image | `pen_place`, `pen_view`, `pen_clear` |
| Start a game trial, inspect its frame and stop it | `pen_run`, `pen_watch`, `pen_end` |

Each workbench holds up to 32 drafts totaling 32 MiB. The preview holds 12 items. A voice accepts PCM WAV recordings in action order. Use up to 640 KiB inline or supply an upload or a song draft for packs up to 16 MiB. The editor has no shell, general filesystem or network-fetch tools.

### Sharing files

Send base64 chunks of up to 384 KiB each. Supply the total byte size on the first call, then use the returned `uploadId` and `nextOffset`. Pending uploads share 16 MiB. Release them with `discard_upload` or stop MCP. To get a draft back, read `export_asset` until `nextOffset` is null and verify the SHA-256 digest. Use `export_bundle` for multiple files. It includes linked clothing and textures. Add other dependencies by ID. Install those separately in Reframed.

### Colors and textures

Read the 256 game colors with `inspect_palette`. Make a new palette with a complete table, selected changes or color ramps. For a small cutout texture, try the following arguments to `create_texture`.

```json
{"name":"Fin","colors":{"a":143},"rows":[".aa.","aaaa"],"transparent":"."}
```

Petz uses index 253 as a transparent color key. Each pixel is transparent or opaque. An RGBA input with partial opacity is rejected. Turn on transparency for the installed pet in File Manager. The Test Pen enables it temporarily for a linked keyed texture.

To replace a built-in bitmap, use `inspect_asset` and `extract_bitmap`, edit the texture and supply its ID through `edit_asset.bitmaps`. Embedded replacements preserve the size and palette. Use `edit_asset.textures` to point an existing texture row to a loose file instead. Keep external names short and distinct from the game's own textures.

### Drawing a toy

Start with `inspect_toy_sprites` and a toy `templateId` or draft `assetId`. Pass a returned `resource` to list its animation sequences, then add `sequence` and a zero-based `frame` to read one picture. For a seed packet, look for separate resources for the box, the plant and their Case pictures. Growth runs from `PlantedAF` to `PlantedAA` for the carrot template. Check the corresponding `Used` frames for watering.

Send `edit_toy_sprites` the same template or draft ID and a `frames` array. Each entry supplies `resource`, `sequence`, `frame`, the top left corner `x` and `y`, `width`, `height` and `pixels`. Encode pixels in base64 from left to right and top to bottom.

- For `indexAlpha`, pair each game palette index with 0 for transparent or 255 for opaque. The returned `paletteBGRA` contains 256 four-byte entries in base64. Ignore the fourth byte of each color.
- For `rgba`, supply red, green, blue and alpha bytes. Alpha can be 0, 85, 170 or 255.

The [sprite reader](../../../desktop/src/editor-sprites.js) supports named sequences of indexed or four-level opacity frames up to 256 × 256. An edit can include up to 512 frames and 900,000 base64 characters. Each resource must fit its original compressed size. The sequence names, frame counts, toy name and behavior stay with the template.

Use `pen_place` with the returned `assetId`, `resource`, `sequence` and `frame` to check a picture. A frame number alone selects from the original flat list of indexed frames. Use `request_install` to send the finished draft for review.

### Building a pet

Read `pet_inspect` with the `anatomy` and `colors` sections for each stage. The `appearance` argument to `pet_edit` can remap a coat, paint, outlines, lines and eyelids together. Set `irises.left` and `irises.right` separately. To make a fin, attach an Add Ball to a body group, give it an offset and connect it to the parent with a line. Use the returned ball numbers to adjust attachments, add markings, move a joint or hide an unused part.

Inspect poses with `pet_poses` and compare up to six angles with `pet_views`. Use `pet_outfit` to find the slots for a garment. With `pet_dress` choose a slot and a clothing draft or stock template. View clothes in live play with `pen_run`. A saved pet refers to its garments by name.

### Recoloring a pet

Inspect the adult and juvenile stages with `pet_inspect`. The `eyelids` entry reports the definition color, dye group, any saved color that takes precedence and the effective palette index. Recoloring the irises alone leaves the lids unchanged. For example, pass `"eyelids":{"adult":{"color":224},"juvenile":{"color":224}}` to `pet_edit` to give both stages navy lids. A change to one stage preserves the other stage's visible color. Use `colorGroup: -1` to detach the lids from a dye group.

Use `pen_place` with `eyeClosure` at 0, 50 and 100 to check a blink. The `yaw`, `pitch` and `roll` arguments turn, tilt and spin the pet in degrees. Preview orientation leaves the save unchanged. The preview and `pen_watch` both return 640 × 400 images. The latter fits the entire room inside the picture and fills any margins with the pen color.

## Implementation and checks

The [desktop listener](../../../desktop/src/asset_editor.rs) serves one session at a time. The game page polls using a separate private key. Loss of the page expires the session after two minutes. Only the [desktop bundle](../../../desktop/src/asset-editor.js) registers the [authoring tools](../../../desktop/src/editor-workspace.js).

The [editor](../../../desktop/src/asset-editor.js) docks beside the main game window during a trial. The [capture tool](../../../desktop/src/editor-trial.js) reads the game canvas only when the client requests a picture of the active trial. The [scene helper](../../../web/petz/browser-asset-trial-scene.js) creates a temporary Area with Playpen physics and a private background. It switches the active room reference without running normal travel, so only the cursor moves. Ending a trial removes its actors, releases its temporary resources and restores the original view.

The [desktop tests](../../../desktop/tests/editor-workspace.test.mjs) cover staged files and session isolation. The [template test](../../../tests/petz/desktop-asset-templates.test.mjs) checks edits against the converted game files. The [browser check](../../../tests/petz/check_browser_asset_editor.py) supplies desktop host responses and checks that the trial uses the original game worker, hides the Case and returns to the previous room without adding a saved pet. Rust tests exercise the actual loopback listener.

## Bugs

- [A saved eyelid color masked a new coat during blinks](bugs/port/asset-editor-eyelids.md)
- [Pets moved outside the live Test Pen](bugs/port/asset-editor-playpen-bounds.md)
