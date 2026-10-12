# Multi-sheet research workbooks

[Docs index](README.md) | [Source catalog](references.md)

The user supplied these two Google Sheets workbooks on **2026-10-12**.
Both were exported as **whole XLSX workbooks**, not single-tab CSVs. Original
online documents were not edited. Attribution and game-version claims beyond
the tab names remain unconfirmed.

## Searchable text copies

Use these indexes instead of reopening the binary workbooks for routine research:

- [Anatomy text index: all 6 tabs](data/anatomy-text/README.md).
- [Behavior text index: all 8 tabs](data/behavior-text/README.md).
- [Anatomy cell comments](data/anatomy-text/comments.tsv).
- [Embedded-image placement index](data/anatomy-text/images.tsv). The anatomy
  index links to all 12 original image files.

Each tab has a UTF-8, fully quoted TSV file with columns `cell`, `type`, `value`,
and `formula`. One record represents one populated source cell, including
headers and annotations. Original A1 coordinates preserve sparse positions and
allow matching a toy name in row 1 with property values in that same column.
Numeric text is retained exactly (for example, `67.0` is not rewritten as `67`).
Formatting-only cells are omitted. Type codes are documented in each index.

This cell-oriented layout avoids a hundreds-of-columns-wide toy table and is
easy to search by name or coordinate. Use a TSV parser when consuming records:
quoted values can contain embedded tabs, newlines and quotes, so physical file
line numbers are not worksheet row numbers. For example, from the project root:

```powershell
$cells = Import-Csv .\docs\data\behavior-text\03-behavior-trait-strings.tsv -Delimiter "`t"
$cells | Where-Object { $_.value -match 'Liveliness|Playfulness' }
```

The conversion preserved **13,171 cell records** (2,767 anatomy; 10,404 behavior),
**10 cell comments**, **12 byte-identical embedded images**, and **15 image
placements**. Comments retain sheet, cell and author fields. Image placements
retain owning sheet, start-anchor cell where available, image name/description
and source part; they do not reproduce Excel cropping, scaling or full layout.
The original XLSX snapshots remain the source for visual formatting.

The comments identify pupil/iris colors in Catz Ballz at D29/D30 and E29/E30,
and in Dogz Ballz at D16/D40 and E16/E40. Dogz Ballz H19/H43 additionally annotate
nose outline values `-1` and `-3`. These are reference observations to compare
with native rendering, not new renderer rules.

### Reproduce and verify the conversion

The offline [exporter](../tools/export_workbooks.py) uses only the Python
standard library. It resolves package relationships rather than assuming
worksheet numbers match filenames, never evaluates formulas, and never fetches
external relationships. Current snapshots contain no formulas, merged cells,
hyperlinks or drawing text. Basic future formulas retain their text and cached
values; external relationships, merged cells, hyperlinks and shared/array
formulas fail explicitly rather than being silently flattened.

Run from the project root:

```powershell
python tools\export_workbooks.py docs\data\reference-11d4Pkf.xlsx docs\data\anatomy-text
python tools\export_workbooks.py docs\data\reference-1iAxztX.xlsx docs\data\behavior-text
python -m unittest tests.test_export_workbooks
```

Outputs are deterministic. Rerunning replaces generated files; unexpected
additional files cause an explicit error rather than automatic deletion or
leaving stale exports. Keep hand-written notes outside generated directories.
Both original snapshot hashes were rechecked after conversion, every exported
cell was compared with its source coordinate/type/value/formula, and every
extracted image was compared byte-for-byte with its embedded payload.

## Anatomy and appearance workbook

- [Online source, originally linked tab](https://docs.google.com/spreadsheets/d/11d4Pkf545G-Y14CBjTlN9twjrN58ojz-TzIgS1LDRpw/edit?gid=833002178#gid=833002178).
- [Complete local XLSX snapshot](data/reference-11d4Pkf.xlsx).
- Size: **1,041,054 bytes**. Contains **6 worksheets** and **12 embedded media
  files**. All exported worksheets are marked visible.
- SHA-256: `15498e306a5ea9a7011a4297413173661087f4e4c098db5934fe4b8a851551b7`.

| Tab | Nonempty rows | Contents and relevance |
|---|---:|---|
| Catz Addballz (PB) | 26 | Named utility, nose and ear added balls, parent IDs, XYZ offsets and appearance/group/texture columns. Useful for interpreting ear construction. |
| Catz Addballz (Mixed) | 26 | A second cat added-ball example with the same column structure. Keep distinct from the PB tab; do not assume all values are interchangeable. |
| Catz Ballz | 68 | Numbered base-ball anatomy, side labels and appearance parameters. Useful alongside the supplied cat diagram. |
| Dogz Addballz | 12 | Tongue, cheek, mouth-corner and ear attachment examples. Breed-specific, not a universal dog attachment table. |
| Dogz Ballz | 68 | Numbered dog base anatomy and appearance parameters. |
| Paintballz | 17 | Ball IDs, sizes, placement vectors, colors, outline/fuzz and other paintball columns; leads for the still-missing marking stage. |

Counts include populated header/annotation rows, exclude formatting-only rows,
and are not claimed to be numbers of independent records.

**Immediate value:** the selected cat tab labels ear rows 80..91 and their
parent balls 8..11, consistent with the attachment structure already recovered
for Tabby. The names make individual surface pieces easier to discuss; row
colors, fuzz and texture choices must still be checked against the actual breed.

**Important counterexample:** this workbook's Dogz Addballz tab assigns ball 77
to the tongue, parent 63. The supplied Great Dane chart and installed Great Dane
assign ball 77 to an ear, parent 6, and tongue attachment 88 to parent 63.
This is not grounds to overwrite either source: added-ball numbering depends
on the breed's actual Add Ball list. See the
[Great Dane cross-check](visual-notes.md#great-dane-anatomy).

## Behavior, properties and state-machine workbook

- [Online source, originally linked tab](https://docs.google.com/spreadsheets/d/1iAxztX3E9gn8TRoZ3bwG6EBdSIAuu84F8wT8GxZcle4/edit?gid=337215586#gid=337215586).
- [Complete local XLSX snapshot](data/reference-1iAxztX.xlsx).
- Size: **732,427 bytes**. Contains **8 worksheets**, no embedded media files;
  all exported worksheets are marked visible.
- SHA-256: `5d03d939275b3aaf074bde23ca4e3efeef0c23b6b11bb8f0a162b072e14d6df8`.

| Tab | Nonempty rows | Contents and relevance |
|---|---:|---|
| Plan stuff | 110 | Plan names, numerical labels and a CASES column. Navigation leads for native plan handlers, not their executable logic. |
| toyz adjectives | 39 | Property/trait rows against named toy-class columns; includes type, color, flavor, size, mass and other values. Directly relevant to the interview's object-property-driven decisions. |
| behavior trait strings | 23 | 22 named traits with proposed indices and some behavioral notes. Separate from the nine already decoded saved brain values. |
| emotions | 87 | Emotion names and columns for timers, causes and sources. Repeated names and mixed annotations must not be collapsed into a guessed enum. |
| state machine states (p2) | 109 | Petz 2-labeled state/goal/plan lists and monitor-reading notes. |
| state machine states (p3) | 110 | Petz 3-labeled lists and monitor notes. |
| state machine states (p4) | 112 | Petz 4-labeled lists and monitor notes. |
| state machine states (p5) | 111 | Petz 5-labeled lists and monitor notes; the first version-specific comparison target for this project. |

Counts use the same nonempty-row definition as the anatomy workbook.
Do not merge numeric identifiers across versions. State, goal and plan columns
are separate lists; sharing a spreadsheet row does not prove that the listed
goal invokes the plan on that row.

### Native cross-check already performed

All **22** populated labels from `behavior trait strings` were found as exact
NUL-delimited ASCII strings in the supplied Petz 5 executable, read as data:
Liveliness, Playfulness, Independence, Confidence, Naughtiness, Acrobaticness,
Patience, Kindness, Nurturing, Finickiness, Intelligence, Messiness, Quirkiness,
Insanity, Constitution, Metabolism, Dogginess, LoveDestiny, Fertility,
LoveLoyalty, Libido and OffspringSex.

They occur in the file-offset region `0x23aa7c..0x23ab88` (string starts).
These are **file offsets**, not virtual addresses, and apply only to the supplied
executable revision. A subsequent [native trace](behavior-traits.md) also found
the 22 names in the same order at pointer table `0x63a7b8`, confirming the
name-table ordering. This does **not** establish save offsets, trait bounds, inheritance formulas or claims
such as a particular value causing shivering/sickness. The example notes remain
community observations until the relevant native consumers are traced.

### Follow-up work

1. Name-table order and the GetTraitValue2 value-field read path are now verified.
   Continue tracing writers, serialized fields, other copy lifecycles and live
   callers before exposing editable saved values.
2. Compare toy adjective IDs and values against native class initializers,
   accounting for ranges, randomization and state changes.
3. Cross-check Petz 5 goal/plan IDs against registration tables and handlers.
   Use the other version tabs to detect differences, not to fill gaps silently.
4. Connect verified properties and traits to goal filters, weights and outcome
   feedback. Do not turn names alone into fabricated AI.

## Snapshot integrity and limitations

Both ZIP containers passed CRC checks; workbook relationship files were used
to resolve and inspect every exported worksheet. The local snapshots preserve
the sheets and embedded media present in the export. No formulas, macros or
external workbook links were executed.

An XLSX export is not a complete Google Sheets archive: sharing settings,
revision history, discussions, interactive features and Google-specific
behavior may not survive. The snapshots are dated reference inputs, not a live
sync or a promise that future online edits are included.

No source workbook author/license was established in this pass. Preserve
provenance and check permission before publishing third-party workbook
contents. These reference files are not runtime dependencies.
