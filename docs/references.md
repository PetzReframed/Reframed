# Source catalog

[Docs index](README.md) | [Pictures and notes](visual-notes.md)

Latest reference additions: **2026-10-23**. Earlier reviews retain their own
dates and pinned revisions below; adding a source does not revalidate earlier
entries. No external program was installed or executed for these additions.

## User-shared repositories

### Deus Hex

- Repository: [dragonfly-petz/deus-hex](https://github.com/dragonfly-petz/deus-hex).
- Inspected revision: `ce32cd31f6056652d5728ec623ba226e06ef38a8`.
- **Contains:** an Electron/TypeScript application with a React frontend,
  Petz LNZ parsing/serialization and PE-resource editing infrastructure.
  The project separates Electron `main`, browser `renderer`, and shared
  `common` code.
- **Read:** the [LNZ parser](https://github.com/dragonfly-petz/deus-hex/blob/ce32cd31f6056652d5728ec623ba226e06ef38a8/src/common/petz/parser/main.ts)
  handles Ballz Info, Add Ball, Linez, Paint Ballz, Move, Project Ball and
  omissions, while retaining raw lines. Its
  [parser tests](https://github.com/dragonfly-petz/deus-hex/blob/ce32cd31f6056652d5728ec623ba226e06ef38a8/src/__tests__/lnz-parser.test.ts)
  exercise adult/kitten Orange Shorthair resources and exact serialization
  round trips. Tests were read, not run here.
- **Other inspected entry point:** [PE utilities](https://github.com/dragonfly-petz/deus-hex/blob/ce32cd31f6056652d5728ec623ba226e06ef38a8/src/main/app/pe-files/pe-files-util.ts)
  use `pe-library`; resource codecs live under
  [common/petz/codecs](https://github.com/dragonfly-petz/deus-hex/tree/ce32cd31f6056652d5728ec623ba226e06ef38a8/src/common/petz/codecs).
- **Useful for:** format edge cases, preserving unknown LNZ text, editing
  workflows, resource addressing, and future independent parser fixtures.
  It is not evidence of a complete simulation or an original rendering oracle.
- **Boundary:** Electron filesystem/Node code is not browser-runtime code.
  No Electron/React dependency or upstream source/assets were imported here.
- **Reuse:** root [MIT license](https://github.com/dragonfly-petz/deus-hex/blob/ce32cd31f6056652d5728ec623ba226e06ef38a8/LICENSE);
  preserve notices for any future reuse and check asset rights separately.
- [Author's usage page](https://petzhexing.weebly.com/deus-hex.html) is linked
  from upstream. Automated retrieval exposed only its title, so this catalog
  does not infer additional features from that page.

### PetzA

- User-shared fork: [mnemoli/PetzA](https://github.com/mnemoli/PetzA).
- Inspected revision: `a8ff750cf4af7b5021542a729599ee7d23ae1824`
  (same revision as the earlier project review).
- **Contains:** a Delphi native-game add-on. Its inherited README describes
  menus, brain sliders, game speed, family-tree trimming, profiles, breeding
  controls and photo features for several Petz/Babyz versions.
- **Previously used evidence:** [petzaunit.pas](https://github.com/mnemoli/PetzA/blob/a8ff750cf4af7b5021542a729599ee7d23ae1824/source/petzaunit.pas)
  corroborates brain-channel names;
  [petzclassesunit.pas](https://github.com/mnemoli/PetzA/blob/a8ff750cf4af7b5021542a729599ee7d23ae1824/source/petzclassesunit.pas)
  provides version-specific class/field research; `sliderbrainunit.pas`
  provides slider behavior and bounds.
- **Newly inspected:** [paletteswapunit.pas](https://github.com/mnemoli/PetzA/blob/a8ff750cf4af7b5021542a729599ee7d23ae1824/source/paletteswapunit.pas)
  reads palette entries from BMPs, enumerates `resource/palettes` recursively,
  uses byte palette IDs, rejects more than 255 discovered BMP files, and
  treats a palette named `petz` specially.
- **Important version distinction:** the fork's
  [author page](https://ratshack.neocities.org/text/petz/petzutils#petza)
  advertises palette swapping for **Petz 4**; its download is labeled
  **P3/P4 only**, with Babyz distributed separately. The older README's
  general Petz 5 support must not be read as Petz 5 support for every fork
  extension.
- **Useful for:** native data labels, save structure leads, and understanding
  modded palette workflows. Offsets and hooks cannot be moved between game
  revisions without verification.
- **Reuse:** [License.md](https://github.com/mnemoli/PetzA/blob/a8ff750cf4af7b5021542a729599ee7d23ae1824/License.md)
  grants broad software reuse permission; dependencies have their own terms.
  No Delphi implementation is copied into the browser engine.
- **Safety:** upstream warns about save corruption and installer replacement
  of game executables. Reading its source does not require installing it.

### LnzLive

- User link: [tabbzi/LnzLive](https://github.com/tabbzi/LnzLive).
- Earlier review: `b14b8771997df606d867bacc17941b48cd344268`.
- **Contains:** an LNZ editor/rendering reference with a custom Godot 3.2
  engine, GDScript, ball/line/paintball/polygon shaders, animation resources,
  palette work and Babyz support inherited through its fork history.
- [Developer guide](https://github.com/tabbzi/LnzLive/blob/b14b8771997df606d867bacc17941b48cd344268/docs/DEVELOPMENT.md);
  [example resources](https://github.com/tabbzi/LnzLive/tree/b14b8771997df606d867bacc17941b48cd344268/resources).
  `jester.lnz` and `scottie.lnz` are appearance examples, not complete `.pet`
  saves. Direct game-file loading was listed as planned at the reviewed revision.
- **Useful for:** comparing rendering stages and LNZ interpretation, not
  native AI or a ready-made browser runtime.
- **Reuse status:** project-wide permission was not established in the earlier
  review. No implementation/assets copied; dependency licenses alone do not
  establish the project's license.

### OpenPetz

- User link: [OpenPetz/OpenPetz](https://github.com/OpenPetz/OpenPetz).
- Earlier review: `6ea7ddf76ba7d4f323605fe09ce761280fa92658`.
- **Contains at that revision:** a partial Godot 4.3/C# project with rendering,
  texture/fuzz/paintball, motion-controller ("Fudger") and SCP-format research.
  The reviewed LNZ path used placeholder data; the demo looped a fixed
  animation; SCP parser/controller code was commented out and some motion
  methods were empty.
- **Already useful here:** initial SCP layout/opcode leads, subsequently checked
  against local game data for this project's independent decoder.
- **Boundary:** not a completed replacement engine or a drop-in web build.
- **Reuse status:** no license file was found in the earlier tree review;
  no source/assets copied. This is a revision-specific finding, not a claim
  that upstream can never change its licensing or implementation.

## Related format research retained from earlier work

These are supporting references, not all direct user submissions.

| Source | What it contains / why it matters | Evidence boundary |
|---|---|---|
| [thenickdude/petz-common](https://github.com/thenickdude/petz-common/tree/c456eb5ea36fd62f250e45e47bad6139268fc830) | PetzA submodule. `petdecoder.pas` separates LoadInfo, miscellaneous state, adult/child LNZ, genome, family tree and picture sections. | Earlier pinned review at `c456eb5ea36fd62f250e45e47bad6139268fc830`; a roadmap, not proof that every section is decoded here. No `.pet` samples were found in that tree. Check its own license before implementation reuse. |
| [thenickdude/petz-file-formats](https://github.com/thenickdude/petz-file-formats), especially [animations](https://github.com/thenickdude/petz-file-formats/tree/master/animations) | Community binary-format descriptions, including animation directories/frames. | Earlier reference; local sampled BDT payloads corroborated the described BHD/BHT layout. Our parser uses the Python standard library independently. |
| [faebots/PetzNET](https://github.com/faebots/PetzNET) | Library documenting breed/LNZ support. | Earlier catalog entry, not a runtime dependency; no new code-level review or blanket compatibility claim in this pass. |
| [LNZ wiki](https://petz.miraheze.org/wiki/LNZ) | Community field/section documentation. | Earlier corroboration for installed LNZ structures; version and breed overrides still matter. |
| [LNZ Pro field guide](https://petz.filthyhippie.net/lnz-pro-101.html) | Hexing/field guidance, including Add Ball and Linez. | Reference terminology is useful; actual rows and native behavior remain authoritative for this port. |

## User-shared community mechanics pages

Links supplied and initially checked **2026-10-16**:

| Source | Research use / inspection boundary |
|---|---|
| [Thor's Trick Reference](https://thorzpetz.neocities.org/downloadz/tricks/reference) | The introduction describes extracted cat/dog trick data grouped by toy and direction, with acrobatic annotations and credit to Reflet. Useful as a lead for trick/action mappings; individual table entries have not been checked against this executable. |
| [Yabiko breeding guide](https://reflettage.wixsite.com/yabiko/breeding-guide) | Community explanations of inherited body parts, scales and marking factors. Useful for genetics and appearance hypotheses, not an independently verified native formula. |
| [Yabiko behavior traits](https://reflettage.wixsite.com/yabiko/behavior-traits) | Describes 22 ordered behavior traits and breed-dependent initialization. Cross-reference with our pinned native trait table and saved-state tests before extending behavior. |
| [Yabiko toy adjectives](https://reflettage.wixsite.com/yabiko/toy-adjectives) | User-supplied lead for toy descriptors. Initial automated retrieval returned a Wix HTML shell rather than readable article content; detailed claims remain unreviewed. |
| [Yabiko scripts / SCP](https://reflettage.wixsite.com/yabiko/scripts-scp) | Community observations about script headers and transition-table indexing. Compare with the existing native script decoder, selector and transition evidence; the page also includes author hypotheses. |

These are secondary research leads, not version-pinned specifications. The
initial check read introductory excerpts, not every article or table.
No page text, downloadable data or implementation was imported. Reuse rights
must be checked separately; native behavior still requires local evidence and
regressions.

## Community personality and pet-file references

These five links were supplied and checked on **2026-10-23**. Direct public
HTTP retrieval exposed four sources after the web reader could not retrieve
them. The forum returned a JavaScript challenge rather than discussion posts.
The notes below record inspected scope, not a full audit of every claim.

### Petz Wiki: Petz

- Source: [Petz](https://petz.miraheze.org/wiki/Petz);
  inspected page identifies revision
  [2967](https://petz.miraheze.org/wiki/Petz?oldid=2967), last edited 2024-03-22.
- **Contains:** an overview of profiles, life stages, visual construction,
  personality, relationships and toy interactions, with further references.
  Its behavior section explicitly calls for newer research.
- **Useful for:** player-facing terminology and discovering research leads
  across [runtime](game-runtime.md), [rendering](rendering.md) and
  [save formats](save-formats.md). It mixes game versions and discusses PetzA
  modifications; those are not automatically baseline Petz 5 behavior.
- **Reuse:** the page states CC BY-SA 4.0 unless otherwise noted. This entry
  links and summarizes it; no article or images were imported.

### Polygondwanaland: personality values chart

- Source: [Personality values](https://gyiyg.petz.quest/personalityvalues).
- **Contains:** community observations linking traits to visible behavior,
  including attention seeking, fear, gait, food preferences and learning.
  The introduction describes the chart as incomplete and subject to correction;
  several entries are explicitly tentative.
- **Useful for:** choosing original-game observation scenarios and regression
  questions alongside [native behavior traits](behavior-traits.md). Observed
  correlations do not establish exact thresholds, formulas or RNG usage.
- **Known qualification:** its suggestions that Fertility and LoveLoyalty may
  be unused do not describe our recovered Petz 5 paths. The native
  [Matchmaker implementation](../web/native-pet-matchmaker.js) reads traits 18
  and 19 in breeding eligibility and recent-mate checks, covered by
  [regressions](../tests/native-pet-matchmaker.test.mjs).

### RKC Petz Forum: Personality Discussion

- Source: [Personality Discussion, thread 69589](https://petzforum.proboards.com/thread/69589/personality-discussion).
- **Inspection status:** direct retrieval returned HTTP 202 with a JavaScript
  requirement. No posts, authors, dates or findings were inspected. The link
  remains a research lead; claims from other pages must not be attributed to
  unseen forum participants. Review the actual posts before citing findings.

### Yabiko: Behavior Traits, archived 2021-10-18

- Source: [Archived Behavior Traits](https://web.archive.org/web/20211018035344/https://reflettage.wixsite.com/yabiko/behavior-traits).
- **Contains:** a readable snapshot of the 22-trait list, breed-specific
  initialization discussion and examples connecting edited trait extremes to
  observed behavior. The capture timestamp pins this historical version;
  the live page is already cataloged above.
- **Useful for:** tracing community terminology and designing comparative
  behavior observations. Compare ordering with the executable-backed
  [trait table](behavior-traits.md#name-table-order) and initialization with
  concrete breed overrides. Historical statements about universal values or
  effects remain claims to check, not substitutes for native evidence.

### Reflet@Yabiko: P.F. Magic's .pet File Format (v.3)

- Source: [Google document](https://docs.google.com/document/d/1PFZd2iRU0wacHCR0B2onnEHvk3iBlTJUM-exgpxHZrs/edit?tab=t.0);
  inspected through its public
  [plain-text export](https://docs.google.com/document/d/1PFZd2iRU0wacHCR0B2onnEHvk3iBlTJUM-exgpxHZrs/export?format=txt).
  Credits **Reflet@Yabiko**, with a stated update date of **2023-03-10**.
- **Contains:** ordered field/type descriptions covering LoadInfo, PetzInfo,
  LNZ, veterinary records, Genome, behavior descriptors, associations,
  ancestry, text/comments, child data and the thumbnail. It distinguishes
  some game versions and marks unresolved fields.
- **Useful for:** extending [save-format research](save-formats.md), preserving
  unknown bytes and constructing independently verified parsing fixtures.
  The author's completeness claim does not establish completeness of our
  reader. For example, the document lists `0xACB00003` for Petz 5, while our
  supplied-executable evidence and reader use `0x0acb0003`; retain the verified
  value rather than copying the reference literal.
- **Attribution:** the author permits use of the information with credit and/or
  a source link. This catalog supplies both; no full document was imported.

These sources are research inputs, not runtime dependencies or completed
features. Preserve source-specific uncertainty and game-version distinctions
when turning observations into tests or implementation changes.

## Developer interview and supplied screenshots

- [RKC developer interview thread](https://petzforum.proboards.com/thread/65792/official-interview-petz-dev).
- Four supplied screenshots are indexed and summarized in
  [the interview notes](visual-notes.md#developer-interview-screenshots).
- **Useful for:** drive balancing, environment/object descriptors, frustration
  and history, genetics and mutations, artist-authored animation, and a Petz 4
  scanline-fuzz lead.
- **Provenance limit:** the screenshots are user-supplied interview excerpts,
  not independently authenticated statements or a complete transcript.
  Automated retrieval of the thread returned a reader's response, not the
  complete interview. The interview summaries rely on the supplied images;
  the reader's questions are not treated as developer answers.

## Palette resources

- User link: [Phantasmagoria palette masterlist](https://phantasmagoriapetz.neocities.org/palettesite/palettes).
- **Contains:** a curated list of community indexed BMP palettes, previews,
  texture-chart resources and links to palette-making tools and the PetzA fork.
  The page displays 243 palettes and a last-update date of 2025-06-18.
  Follow-up inspection on 2026-10-12 verified **243 rows with 243 distinct,
  nonblank names** in its [live CSV catalog](https://phantasmagoriapetz.neocities.org/palettesite/palettes.csv).
  The page loads this catalog with JavaScript, so a text-only page fetch can
  miss the individual entries.
- **Additional palettes, not additional slots:** each catalog row links a
  separate `name.bmp`, creator credit, preview and `name_ref.png` texture chart.
  These are alternative complete color tables beyond the original palette;
  the count does not mean 243 colors or one larger combined palette.
  A CSV listing does not prove every download is available or that all
  palettes contain distinct RGB tables.
- **Sample files checked as data:** [208ers.bmp](https://phantasmagoriapetz.neocities.org/palettesite/208ers.bmp)
  (Andi at Cirrutopia) is 23 by 23 pixels, and
  [accent.bmp](https://phantasmagoriapetz.neocities.org/palettesite/accent.bmp)
  (Hash) is 960 by 1920. Both BMP headers specify 8-bit pixels and 256 palette
  entries. The image dimensions need not match: palette loading uses the color
  table rather than treating the picture as a coat texture. Only these two
  headers were sampled; no palette pack was installed or saved into the project.
- **Credits:** the page credits individual palette makers and Peri of
  Handbasket for the number-chart template. It is not a blanket asset license;
  no community palette pack was downloaded into the project.
- **Useful index guidance:** texturable colors 10..149; commonly used
  outline/iris index 244; eye-white examples 245/201; transparency-related
  index 253. See [palette notes](visual-notes.md#palette-chart) for qualifications.
- **Texture references:** the page supplies a
  [palette-making BMP template](https://phantasmagoriapetz.neocities.org/palettesite/textureref.bmp)
  and an [original-palette texture preview](https://phantasmagoriapetz.neocities.org/palettesite/petz_ref.png),
  plus a corresponding preview for each catalog entry.
  The [new user-supplied texture/color chart](visual-notes.md#texture-and-color-reference-chart)
  is documented separately; its exact identity with either website file has
  not been established.
- Follow-up: [author's palette-swap guide](https://ratshack.neocities.org/text/petz/paletteswapguide).
  It describes 256-color indexed BMP palettes, a `[Palette]` section in an
  individual pet's LNZ (not breed-file LNZ), a 255-palette limit, color
  remapping/unlocking, reserved indices and photo/clothing limitations.
- **Do not conflate:** 256 color slots per custom palette, 255 selectable
  palette files, and the BMP palette length of a stock breed portrait are
  different facts. Our imported portraits have 255 entries in 19 breeds
  (including Tabby/Great Dane) and 256 in the other 13.
- **Current port:** reads the selected breed's embedded portrait palette and
  reconstructs native coat remapping. It does not implement PetzA's external
  palette selection, `[Palette]` extension, unlocking or modified draw hooks.

## User-shared multi-sheet workbooks

The [workbook catalog](spreadsheets.md) documents full local XLSX snapshots
of both Google Sheets links, not just the initially selected tabs:

- Anatomy/appearance: six tabs covering cat/dog base and added balls plus
  paintballs; 12 embedded media files retained.
- Behavior: eight tabs covering plans, toy adjectives, 22 behavior-trait
  labels, emotions and separate Petz 2/3/4/5 state/goal/plan references.

All 22 trait labels match standalone native Petz 5 strings and the native
name-table order. The [behavior-value trace](behavior-traits.md) additionally
recovers one shared modifier-update operation. Goal/plan numeric IDs, version
compatibility, per-trait formulas and behavioral notes still need independent
verification. The exports are research references, not runtime inputs.
