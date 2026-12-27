# Reframed Hex settings

Use **Options > Hex Options > Appearance** to change how pets look in the game. For one pet, open **File > File Manager > Petz**, click its name and edit **Appearance**. The Reframed mark identifies effects that stay with these settings.

## Drawing controls

| Edit | Range | What changes |
| --- | --- | --- |
| Eye Pairs, Heads, Tails | 1–4 of each | The total includes the original. Copies follow the same animation. |
| X and Y | −200 to 200% | Position copies relative to the source part's width and height. |
| Scale | 25–200% | Resize the copies. The original stays at its usual size. |
| Ballz Opacity | 0–100% | Set Base and Added separately. Zero hides a ball, 100 keeps it solid. |
| Ball # | 0–511 | Override the opacity of an individual ball by its model index. **Clear Ball** removes that choice. |

A blank per-pet field follows the shared setting. A choice for a particular ball takes priority over the group, even when the group has a per-pet setting. For example, set Base to 50% and one ball to 100% to keep it solid. [Enable Transparency](options-windows.md#hex-options) still skips [palette index 253](../../../web/petz/native-palette-spans.js).

These effects change the picture. The original skeleton, hit regions, clothing attachment points and breeding data stay intact. Copies follow the source's movements. A hidden ball can still receive a click. Retaking a saved portrait uses the classic model.

The [drawing layer](../../../web/petz/native-reframed-ballz.js) uses the projected pose, so X and Y are screen directions. Each successive copy moves one more step. The drawing keeps the original depth order and alpha-blends each ball over the pixels behind it. Overlapping translucent balls can look denser than a single ball. The [pose renderer](../../../web/petz/browser-ballz-pose-frames.js) skips optional in-between poses when an effect needs more than 262,144 pixels for one pet or 2,097,152 pixels across one capture batch. Regular game draws continue.

## Where the limits come from

The table describes the formats and implementations in this repository. An editor check alone does not establish what a retail game can load.

| Area | Checked boundary |
| --- | --- |
| Classic eyes | The [LnZ writer](../../../web/petz/native-lnz-materialized-sections.js) writes two rows under `[Eyes]`. The [preview](../../../web/petz/editor/preview-model.js) expects four distinct indices for the two eyes and their irises. |
| Head and tail | [Body groups](../../../web/petz/native-lnz-ball-groups.js) classify balls into 21 categories including zero. The [head scaling pivot](../../../web/petz/native-raw-face-head.js) is ball 24 for cats and 52 for dogs. The tail occupies category 13. More balls in a group follow the existing animation. |
| Live Ballz | The [runtime layout](../../../web/petz/native-ballz-storage.js) has 512 size and draw-order slots. [Add Ballz](../../../web/petz/native-added-ball-initialization.js) have 445 definition slots and 16 group weights. Drawing copies consumes no additional model slots. |
| Ball sizes and fuzz | The [native circle renderer](../../../web/petz/native-surface-circle.js) clamps fuzz to 0–7 and width plus fuzz to 128 pixels. The [Reframed drawing layer](../../../web/petz/native-reframed-ballz.js) scales copies after rasterization. |
| Geometry | The [movement tables](../../../web/petz/native-lnz-movement.js) hold 512 moves and 512 projections. The [line table](../../../web/petz/native-lnz-lines-paint.js) holds 512 records, but each ball's adjacency list uses byte-sized line references. Raising one count alone cannot extend these references. |
| Editor preview | The [model reader](../../../web/petz/editor/preview-model.js) accepts up to 256 base balls and 512 base plus added balls. It checks up to 512 paint rows, 16 whisker rows, 256 texture definitions and 64 distinct requested texture/color pairs. Added balls must reference an earlier ball. |
| Oddballz | Add Ballz are extra parts of a Petz model. The separate [Oddballz renderer](../../../web/oddballz/draw.js) keeps 350 entries each for drawing order, shade and depth. Its [General Options](../../oddballz/page-and-dialogs.md#general-options) control whole-creature opacity on the playpen. |

## Saving and transferring

[Hex settings](../../../web/petz/browser-hex-options.js) keep optional `reframed` fields in version 2 of `petz-port.hex-options`. Personal choices follow the [saved GUID](../../../web/petz/browser-hex-pets.js) through renames. [Defaults and ranges](../../../web/petz/reframed-hex.js) apply to missing fields. With no effects active, the game uses its usual drawing path.

- A [Reframed backup](../../../web/petz/browser-player-backup.js) carries the settings in `Settings/storage.json`. Restore settings along with the pets to recover both levels of choices.
- Choose **Reframed** in File Manager, **Copy** in Petz Profile or a download in Basic Petz Editor to save one `.pet` with its appearance. The file combines shared Reframed effects and personal overrides, including individual Ballz, textured irises, transparency and any personal palette selection. A field left blank in both places follows the recipient's defaults. Custom breed, palette and texture files still need to be installed separately.
- [Petz 4 and 5 exports](../../../web/petz/browser-export-target.js) remove the extension before converting the pet or its breed path. Keep the Reframed copy to recover the effects. Existing restrictions on breeds, garments and litters still apply.
- [Rehome](../../../web/petz/browser-rehoming-files.js) can collect palette and sound dependencies. The receiving player sees the pet with their own Hex settings.

### Single-file format

The [file reader and writer](../../../web/petz/pet-hex-file.js) place a versioned record after the original pixels and padding inside the first portrait's length. It contains up to 8,192 bytes of UTF-8 JSON followed by a CRC32, a two-byte length, a version byte and a signature. This leaves the saved traits, both classic checksums and the pictures of dependent newborns intact. No settings means no extra bytes. The reader ignores damaged or unknown records.

[Pet storage](../../../web/petz/browser-native-pet-persistence.js) mounts the original picture for the game. After the roster resolves duplicate identities, the imported choices become personal overrides for the admitted pet. The source file identifier and import number prevent a reload from undoing a later reset. [Round-trip tests](../../../tests/petz/browser-export-target.test.mjs) compare both classic downloads and backups with classic fixtures.

## Extension plan

1. **Display effects, implemented here.** Keep the [settings checks](../../../tests/petz/reframed-hex.test.mjs), [backup round trip](../../../tests/petz/browser-player-backup.test.mjs) and [classic export comparisons](../../../tests/petz/browser-export-target.test.mjs) as regression coverage.
2. **Independent movement.** Prototype separate gaze, blink and tail controls on top of the original skeleton. Check juvenile and adult cats and dogs while turning, wearing clothes and carrying toys. Specify how extra parts receive clicks before changing hit regions.
3. **Larger models.** Inventory every reader, writer, index width and draw buffer before increasing a limit. Exercise the last valid row and first excess row in the editor, game and worker. Keep a valid classic base model and compare both classic exports with that base after a save and reload.
4. **Oddballz.** Check playpen opacity against the room palette. Keep its display preference separate from egg profiles. Before offering individual parts there, check pupils, outlines, lights and overlapping creatures with each palette.
