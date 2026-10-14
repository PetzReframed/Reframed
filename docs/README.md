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
- Build a comprehensive, user-friendly advanced browser editor for `.pet`,
  `.dog` and `.cat` once their required format knowledge and safe write-back
  are ready. This is a separate deliverable, not dependent on finishing all AI.
  Keep private files local, preserve unknown bytes and export edited copies
  rather than overwriting originals.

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

**User-selected rendering priority:** complete original-game ball coats and
fur before further script/control-flow research. The
[native ball-surface pass](../README.md#native-ball-fills-fur-and-coat-sampling)
now supports fixed-width fuzzy scanline shifts, native circle coverage,
fuzz-adjusted texture windows and original-resolution coat pixels, with
explicit random lookup initialization and deterministic replay. It is wired
into the texture lab and verified across all 32 breeds.
[Original outline modes and highlights](../README.md#native-outline-modes-and-layered-highlights)
now include side-specific textured edges, thick fuzzy inset borders and the
fixed-palette layered nose material. No-sampling frames advance texture bases
without rebasing angles.
[Endpoint-owned Linez layering](../README.md#native-connecting-line-layering)
also replaces average-depth connectors, fixing the flat facial wedges seen
on Calico while preserving explicit draw-after attachment lines.
[Native flat/fuzzy line surfaces](../README.md#native-flat-and-fuzzy-connecting-surfaces)
now add integer widths/corners, inclusive scanline coverage, separate lazy fuzz
tables, supplied line-edge modes and inherited coat sampling. Experimental
[clipped paintball markings](../README.md#paintball-definitions-and-native-placement)
now include parent row clipping, outlines/fuzz, original-resolution coats and
persistent texture offsets. Eye-parent paintball integration,
separate eye-pass outlines and fuzz, native viewport clipping, dynamic palette
effects, exact depth and live playroom integration
remain open; do not label the full original renderer complete.

1. **Head/eye lifecycle:** rendering supports iris gaze modes, native iris
   aiming, lids, explicit easing and blink feedback. The
   [normal-update eyelid slice](../README.md#verified-normal-update-eyelid-slice)
   now verifies blink-before-state dispatch and the script wrapper's same-tick
   completion-bit gate, with deterministic feedback regressions.
   [Explicit screen-target helpers](../README.md#explicit-screen-target-conversion)
   also reconstruct neck-point translation, iris division and bounded head
   target conversion; pet-specific head aim defaults are separately verified.
   The [tracked-target refresh](../README.md#tracked-target-refresh-before-easing)
   samples hold points and pre-easing geometry, preserves eyes-only/no-target
   gates, and precedes swing, secondary scripts and Fudger updates. The alignment
   cache is rewritten later.
   [Prepared geometry input](../README.md#prepared-geometry-input-for-tracked-refresh)
   now derives the neck and padded frame origin from sized Cartesian poses,
   preserving omissions, zero-radius bounds and short storage. Recover the
   live pose/cache, sprite identity, intervening effects, other update paths and
   drawing cadence before enabling native look commands.
   [Explicit secondary-frame composition](../README.md#explicit-secondary-frame-composition)
   now handles caller-selected frame pairs, rotated offsets, size changes and
   jaw/tongue correction before preparation. Secondary-script execution and
   automatic frame-pair selection remain unresolved.
   [Stored frame selection](../README.md#stored-frame-ids-to-imported-poses)
   now maps primary and secondary resource IDs from explicit state packets
   into imported texture frames. Negative/equal slots skip in native order;
   an unimported active resource remains an explicit unresolved input rather
   than being guessed absent from the original game.
   [Plain secondary advancement](../README.md#plain-secondary-script-advancement)
   now consumes one prepared frame word per counted slot and clears exhausted
   one-shot streams on the following update.
   [Explicit secondary restarts](../README.md#explicit-secondary-action-restarts)
   now reselect resolved frame-only variants using a supplied 150-entry native
   selector snapshot, preserving signed remainder, delayed base-frame setup
   and unchanged rendered pairs during restart. General control tokens
   and live resource selection remain open.
   Caller-supplied streams feed the all-breed state/composition/cache trace.
   [Explicit selector initialization](../README.md#explicit-native-selector-initialization)
   now fills 150 entries from raw `rand()` samples shifted right by two.
   A separate cursor reset consumes one additional shifted sample modulo 150
   without refilling the table. It is now traced to script-load entry before
   file I/O, not each secondary restart, with three verified direct callers.
   [Shared operand consumption](../README.md#shared-selector-consumption-by-script-operands)
   evaluates one literal or `rand2` from an explicit word stream using the
   same table/cursor as secondary selection, preserving signed overflow,
   remainder and draws for fixed-result ranges. Native seeding, complete
   shared consumption order and live lifecycle dispatch remain open;
   integration fixtures supply their raw samples explicitly.
   [Native sequence preparation](../README.md#preparing-native-random-endpoint-frame-sequences)
   now evaluates literal/random endpoints in order and expands one inclusive
   sequence into at most 4096 plain frames. Emission/replay does not resample;
   the resulting selector feeds subsequent secondary reselection. Real cat/dog
   fixtures compare explicit fixed-range random endpoints against their
   imported literal sequences. Whole-script preparation remains open.
   [Selected-variant preparation](../README.md#selected-variant-sequence-preparation-on-restart)
   now accepts explicit frame/sequence restart inventories alongside prepared
   variants. Only the chosen program is evaluated, before the next slot's
   selection; playback retains its prepared frames and another restart
   resamples. The existing prepared-frame importer remains literal-only.
   [Imported secondary actions](../README.md#importing-frame-only-secondary-actions)
   now prepare every variant from an explicitly selected SCP source, reusing
   literal-frame/sequence decoding without filtering unsupported variants.
   Real cat361 and dog45 fixtures run through reselection, composition,
   rectangle feedback and exact rendering. Resource ownership and general
   commands remain outside this bounded importer.
   [Mixed frame programs](../README.md#preparing-mixed-frame-programs)
   now append literal frames, deferred random tokens and multiple sequences
   in source order, with 4096 encoded words across an action and 4096 prepared
   queue words per selected variant. Random frame triples count as three words;
   only sequence endpoints sample during preparation.
   [Frame-boundary sequences](../README.md#preparing-sequences-to-native-frame-boundaries)
   now expand `sequenceToEnd1`/`sequenceToStart1` against explicit imported
   BDT header flags, with inclusive traversal and selector-based random starts.
   Texture models expose unsigned `frameFlags` aligned with resource IDs.
   Missing frames fail rather than treating array edges as native boundaries;
   import, selected-only restart and the cumulative queue budget are wired.
   Real cat/dog flags drive synthetic forward/backward rendering scenarios.
   [Imported sequence actions](../README.md#importing-frame-and-sequence-secondary-actions)
   now retain mixed frame/sequence variants, runtime random triples and literal-bound `rand2` endpoints
   without evaluating them. A separate read-only API preserves variant order,
   rejects unsupported variants as a whole action and feeds the selected-only
   preparation path. Original cat/dog sequences and explicit random test
   copies run through rendering, including real multi-sequence cat168/dog8;
   general control commands remain open.
   [Runtime random frames](../README.md#runtime-random-frames-use-a-separate-raw-source)
   now resolve explicit queued `rand2` tokens through raw `rand()` samples,
   not the selector table. Deferred base lookup and playback draw separately,
   restoring only the queue cursor. Signed-span behavior, draw counts and
   fixed-range rendered traces are verified. Import/preparation now preserves
   top-level random tokens without drawing, including through action restarts;
   nested expressions and command-shaped runtime bounds remain unsupported.
   [Unglued rectangle feedback](../README.md#unglued-draw-rectangle-feedback)
   now translates/resizes explicit draw rectangles and feeds the next look
   sample, distinguishing fresh bounds from short-restored cached bounds.
   [Cache-backed state queries](../README.md#cache-backed-state-and-rectangle-queries)
   now compare explicit BallState bytes, select the four-slot round-robin
   bounds cache and temporarily rebase the previous state's transform packet.
   Hits preserve the replacement cursor; generation snapshots keys before
   transform outputs change. Live state generation/invalidation timing,
   full Cartesian buffers, glued movement and automatic actor placement
   remain unresolved.
   [Verified look-output fields](../README.md#verified-look-output-fields-in-ballstate)
   now connect existing head/eye/iris traces to those snapshots without
   replacing unknown state bytes. Decoded outputs drive preparation and
   rendering; eye-only and inactive-iris changes remain part of the cache key.
   These are current channel outputs, not target setters or a complete live
   BallState constructor.
   These helpers are not a live scheduler or x87 numerical-parity certification.
2. **Rendering fidelity:** use the anatomy charts to check species IDs and
   added-ball parents; retain the working ear surfaces. Research remaining
   eye-pass outlines/fuzz, eye-parent paintballs, dynamic palette effects and native viewport
   clipping independently. Native connecting surfaces now include centered,
   original-resolution inherited coats with explicit endpoint metadata, alongside
   their verified widths, fuzz, outlines and endpoint-owned layering.
   Paintball definitions, native candidate bounds, parent-clipped pixels and
   persistent texture offsets are tested across the supplied breeds and exposed
   through a separate opt-in. Ordinary ball stamps are not equivalent.
   Static colors are supported; dynamic color-group overrides and layered-highlight
   parents remain unsupported, as do eye/iris-parent markings with the eyelid pass.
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
   Explicit token resolution, 108 executable goal-class labels and the native
   107-entry default registry are verified. Back Yard's additional goal registration
   is available as an explicit event-order scenario. Its DistantDog event filter,
   copied Confidence match and goal dispatch are now explicit read-only lab probes;
   its patch gate also preserves native slot selection, strict timing and failed-load
   stamp writes. The requested `_dog_backyard.scp` was not found in installed resources,
   loose files or the verified 1720 valid InstallShield cabinet payloads
   (418 resource-bearing PE files, 67 SCP resources).
   Actual action installation, event production and playback are not enabled.
   The other library callbacks,
   full load order and live object identity remain separate from these snapshots.
   General similarity, genome layout, history updates and mutation rules remain
   to be recovered.
5. **Advanced pet editor readiness:** inventory verified editable fields across
   all three formats; prove byte-identical no-op round trips, localized edits,
   unknown-byte preservation and required checksum/resource-size/offset updates.
   The [copy-only `.pet` LNZ patch foundation](../README.md#copy-only-lnz-patch-foundation)
   now supports guarded fixed-width text-region byte patches with both checksums
   regenerated. Synthetic fixtures and private Chip/Jester copies prove exact
   no-op/inverse transactions and preservation outside the allowed byte ranges.
   The separate [breed-resource foundation](../README.md#copy-only-breed-resource-foundation)
   supports fixed-length `LNZ` resource edits in the verified PE32 subset.
   All 32 supplied `.dog`/`.cat` libraries (71 LNZ resources) have passed no-op,
   edit and inverse-byte comparisons against independent resource/checksum
   oracles. [Variable-length `.pet` definition copies](../README.md#variable-length-pet-definition-copies)
   also support growth/shrink with preserved subsequent bytes, revalidated
   framing and checksums, and exact inverse transactions on Chip/Jester.
   [Append-only breed definition copies](../README.md#append-only-breed-definition-copies)
   now allow different-sized resource payloads in a new non-executable section,
   preserving old sections, COFF/debug data and opaque bytes at their original
   offsets. This is not compaction: exact undo needs retained original bytes.
   [Windows resource access](../README.md#windows-resource-access-verification)
   now independently matches source, fixed-edit and resized resource bytes via
   non-executing data/image-resource mappings. This validates Windows resource
   reads on the tested host, not Petz gameplay. Petz-specific/opaque-field
   compatibility and structured field semantics remain open.
   The [exact document-history core](../README.md#exact-document-history)
   now retains the original bytes for in-memory reset and supports byte-exact
   undo/redo, including removal/restoration of appended PE sections. Per the
   user's choice, bounded history evicts oldest steps and exposes discard and
   remaining-history counts; it never discards the document's original bytes.
   The [experimental editor](../README.md#experimental-local-pet-editor)
   now lives in the independent [Petz5OnlineEditor repository](../../Petz5OnlineEditor/README.md),
   with its own server, Docker deployment and private asset bundle; `/editor` is no
   longer served by the game. It is visual-first following the user's feedback: rendered body-part selection,
   native palette and texture controls, size/proportion editing and preview-checked
   undo transactions. Multi-part/visible native-group selections support one-step
   color/texture batches and relative resizing without flattening individual sizes.
   Rendering requires explicit per-file consent to send the
   selected LNZ (never the whole file) to the editor's own server preview endpoint.
   Advanced exposes filtered resources, Windows-1252 source and synchronized read-only
   hex. Copy downloads preserve untouched bytes/newlines, reject unsupported text,
   display history eviction counts and confirm discard/reset operations.
   This is not native compatibility certification or the complete advanced editor.
   Cross-reload history, guided identity/genetics/traits, unresolved breed variations,
   custom embedded preview assets, fuzz and paintball rendering remain open.
   Test on copies, distinguish structural validity from native compatibility,
   and label unsupported semantics explicitly. Once ready, combine guided
   identity, appearance/LNZ and trait editing with synchronized hex/field/offset
   views, search, comparisons, validation, supported visual previews,
   undo/redo, backups and copy-only export. Confirm detailed UX choices before
   implementation; do not advertise comprehensive format support prematurely.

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
