# Petz Online research docs

[Project README](../README.md) | [Source catalog](references.md) | [Pictures and notes](visual-notes.md) | [Workbooks](spreadsheets.md)

This is the research notebook for rebuilding Petz 5 as a browser-native game.
It records what a reference contains, why it matters, and what we have actually
verified. A reference being useful does not mean its features work in this port.

## Start here

| Page | Contents |
|---|---|
| [Source catalog](references.md) | User-shared repositories, related format research, developer interview, palette resources, revision links and version/reuse caveats. |
| [Pictures and notes](visual-notes.md) | Eight supplied images: Great Dane anatomy, palette chart, cat anatomy, texture/color matrix, and four developer-interview screenshots. Summaries, factual cross-checks and open questions accompany each. |
| [Multi-sheet workbooks](spreadsheets.md) | Complete local copies of both supplied spreadsheets, plus searchable TSV exports of all 14 tabs, cell comments, original embedded images, checksums and native cross-checks. |
| [Native behavior-trait values](behavior-traits.md) | Confirmed 22-name table, saved traits and association memory, goal-class labels, token resolution, normalized lookup/personality attitude, modifier updates, source/local reads and ranges. |
| [Implementation record](../README.md#what-works) | Detailed recovered structures, native addresses, renderer stages, tests and limitations. This remains the technical source of truth rather than duplicating thousands of lines here. |

## User requirements and supplied inputs

- Rebuild the game itself for Microsoft Edge, not stream or embed the Windows
  executable. The goal includes the original behavior and its quirks, not just
  an animation viewer.
- Develop and run locally without Docker. Home-server packaging comes later.
- Keep imported assets under the project so deployment does not depend on the
  original installation paths.
- The installed game and installer disk were supplied as read-only research
  inputs. Do not launch native libraries or alter those inputs.
- Chip and Jester were supplied as individual-pet examples. The
  [save research and inspector](../README.md#original-save-inspector) and existing
  isolated original-copy workflow cover the recovered fields. Private saves,
  embedded portraits and original game resources are not included in these docs.
- The user highlighted AI variability, missing eyelids, and a regression in ear
  appearance. Preserve those as fidelity requirements, not optional decoration.
  The ear regression was caused by excluding added-ball attachments in the
  inspector; complete breed details are now on by default.

## How to interpret evidence

| Label | Meaning |
|---|---|
| **Supplied reference** | A diagram, screenshot, link or recollection provided by the user. Attribution and version may be incomplete. |
| **Inspected external source** | A named file/page was read, at a recorded revision where available. This establishes what that project says or implements, not Petz 5 parity. |
| **Verified local data** | A fact was checked against the supplied installation/imported bytes. State the breed, species and scope. |
| **Native reconstruction** | Original instructions/data support a specific independently implemented algorithm. Its inputs, call order and limits still matter. |
| **Open** | A lead, ambiguity or unimplemented stage. Never silently promote it into a runtime rule. |

Pixel colors in a screenshot are not an indexed palette file. A Petz 4 chart is
not automatically a Petz 5 specification. A parser fixture is not proof of
behavioral parity. Passing isolated renderer tests does not establish a complete
game or native scheduler.

## Current research priorities

1. **Head/eye lifecycle:** rendering supports iris gaze modes, native iris
   aiming, lids, explicit easing and blink feedback. Recover target conversion and real script/update
   scheduling before enabling native look commands.
2. **Rendering fidelity:** use the anatomy charts to check species IDs and
   added-ball parents; retain the working ear surfaces. Research remaining
   outlines, paintballs, material effects and fuzz independently.
3. **Palette semantics:** preserve numeric indices, distinguish raw LNZ aliases
   from resolved colors, and separate community palette-swap extensions from
   native Petz 5. Do not treat magenta RGB as a universal transparency rule.
4. **AI, genetics and history:** the interview and behavior workbook point
   toward object properties, competing drives, inherited traits and feedback.
   All 22 workbook behavior-trait names and their name-table order match native
   data. The shared modifier update, GetTraitValue2 value-field read path and range mapping
   are implemented as explicit probes; per-trait semantics and live caller
   scheduling remain unverified. The saved 22-record behavior snapshot is now
   readable in an explicit delimiter-framed inspector. Saved association matrices
   and normalized targeted/untargeted lookups are also decoded. The native
   personality-goal getter's default comparison contributes similarity 50;
   its wrapped addition/clamping is available as a separate projection.
   Explicit token resolution and 104 executable goal-class labels are verified;
   live registry population and object identity remain separate from this probe.
   General similarity, genome layout, history updates and mutation rules remain
   to be recovered.

The October 2026 reference pass adds repeatable local-asset checks in
[`InstalledAssetTests`](../tests/test_assets.py) for species eye/key-ball IDs,
Great Dane attachment parents, and selected palette entries. Run these against
your private imported bundle from the project root:

```powershell
$env:PETZ_GAME_DIR = (Resolve-Path .\assets\source).Path
python -m unittest tests.test_assets.InstalledAssetTests.test_reference_anatomy_and_great_dane_attachments tests.test_assets.InstalledAssetTests.test_reference_palette_entries
```

These tests do not contact the reference sites or modify assets.

## Provenance and maintenance

This catalog covers the eight available user-supplied images, both complete
spreadsheet exports, the links retained in the earlier project notes, and the
newly supplied repositories and palette resources.
Earlier source reviews are identified as such; they are not claimed to have
been repeated against today's upstream default branches.

Image copies use stable relative paths under `images/`, rather than editor
attachment paths. The original attachments remain unchanged. Notes are
summaries, not full interview transcripts. Preserve credits, and review
permission before redistributing third-party artwork or screenshots publicly.
Attribution is not a license; public repositories and "abandonware" status do
not grant blanket rights to code or game assets.

For each new contribution, record its source, author/version if known, a short
summary, the part of the engine it may inform, and a concrete verification
question. Link implementation evidence when that question is resolved.
