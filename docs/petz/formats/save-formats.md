# Pet and breed files

[Documentation](../../README.md) | [Formats](README.md)

For Reflet@Yabiko's external `.pet` format research and its review boundaries,
see the [source catalog](../../research/references.md#refletyabiko-pf-magics-pet-file-format-v3).

The delivery requirement is original-game compatibility for `.pet`, `.dog`
and `.cat`, including supported files exported back to Petz 5. Other asset
formats and internal code may be modernized under the
[asset conversion policy](../../setup/assets-and-running.md#asset-conversion-policy).
The partial implementations below do not yet satisfy the complete round trip.

## Original save inspector

Open **http://127.0.0.1:8000/pets**, or use the playroom inspector link.
Select a copy of an original `.pet` file. By default the browser reads **only
the first 816 bytes** using a sliced local File/Blob. Optional saved-state
inspection reads the first **3,335 bytes** instead. Individual LNZ/checksum
inspection explicitly reads the **whole file**, with a 16 MiB inspector resource
limit. None of these modes uploads the file, follows stored paths, accesses
browser pet saves, imports a pet, or writes anything.
The separate **Preview: send LNZ to this server** button is an explicit opt-in
transfer of the two decoded definitions for in-memory rendering, described below.
Clear removes the displayed information and file selection. New selections
invalidate pending reads, and failures clear stale results.

This is a **partial reader, not full save validation or `.pet` import/export**.
It supports the `0x0acb0003` LoadInfo format written by the supplied executable.
That version does not establish which Petz release originally created a file.
Older versions, short headers, invalid checksums, unsupported species codes
and unterminated text fields fail explicitly.

Verified little-endian header layout:

| Offset | Bytes | Interpretation |
| --- | ---: | --- |
| `0x000` | 2 | Signed native character ID; not an established unique pet identifier |
| `0x002` | 256 | NUL-terminated save name |
| `0x102` | 256 | NUL-terminated breed resource name |
| `0x202` | 260 | NUL-terminated definition path; displayed only |
| `0x306` | 10 | Undecoded padding/fields, retained in raw hex |
| `0x310` | 4 | Species: 0 cat, 1 dog |
| `0x314` | 4 | Undecoded flags/field |
| `0x318` | 4 | Format version |
| `0x31c` | 2 | Header checksum |
| `0x31e` | 2 | Payload checksum; verified only in whole-file LNZ/checksum mode |
| `0x320` | 16 | Undecoded extension, retained as hex |

The checksum is the sum of all 816 unsigned bytes modulo 65536, treating
the two header-checksum bytes as zero. It includes padding, the stored
payload checksum and the extension. It is not cryptographic authentication.
Names use Windows-1252 for display in this English-installation inspector;
the code page is not established for other locales. The game port reads and
writes names as Windows-1252 bytes too
([text code page](../pets/adoption.md#adoption-workflow)). All original header
bytes are also exposed as hex without normalizing or rewriting them.

Native evidence from the supplied executable (read as data, never launched):

- `LoadInfo` initialization at `0x4c8f70`; name/path buffers and field defaults.
- `LoadInfo::StreamOut`, `0x4c9190`, writes `0x320` bytes and, for versions
  `0x0acb0002/3`, another 16 bytes. `StreamIn`, `0x4c91d0`, mirrors that layout.
- `ConstructDNameFromBName`, `0x4c9140`, establishes the breed/path relationship
  and species-1 Dogz versus species-0 Catz paths.
- `SaveAnAdoptedPet`, `0x4d9d20`, uses the name at offset 2 for the filename.
- `SaveAPet`, `0x4d8aa0`, writes the current version, computes the payload
  checksum, then zeroes and computes the header checksum before writing.
- The load path at `0x4d81b3..0x4d8298` reads, zeroes and recomputes that
  checksum before proceeding to the separate payload decoder.

Browser checks confirmed the headers of fresh Scottie (57,610 bytes) and
Calico (58,667 bytes) saves, matching independent checksums 7369 and 7091; those
figures are the saved copies' that the checks used before they built their pets.
The samples are now the built male dog and second female cat, which
`sample_pets()` in `tests/petz/built_pets.py` writes to the ignored
`local/pet-samples/Dog.pet` and `Cat.pet` (the server's `PET_SAMPLES`).
Original installation files remain unchanged. Generated tests at
**http://127.0.0.1:8000/tests/pet-save** cover every truncated length and
single-byte header mutation, version/species boundaries, text bounds,
byte-view offsets, unread payload accounting and input immutability.
Genetics, personality and relationships remain unparsed. Individual LNZ text
is available in the optional whole-file mode below; its rendering semantics
are not fully validated. The separate canvas preview uses the reconstructed
rendering stages. No compatible-save writing is implemented.

### Copy-only LNZ patch foundation

[`patchPetLnz`](../../../web/petz/pet-save.js) is an internal, synchronous byte-copy primitive
for the experimental editor, **not a native-compatible export guarantee**. The inspector
UI is still read-only. It accepts the complete supported `.pet` bytes and an
array of `{ offset, before, after }` patches:

- `offset` is an absolute file-byte offset, not a decoded character position.
- `before` and `after` are equally sized, nonempty `Uint8Array` views.
  Expected bytes must match the original file; stale edits fail.
- Each patch must fit entirely inside the decoded adult or juvenile LNZ text.
  Terminators, sentinels, headers, brain values, unknown blocks and pictures
  cannot be patched through this API. Resizing, inserted NULs, overlapping
  patches and more than 4096 patches fail explicitly.
- A complete appearance/checksum inspection is required before editing. Bad
  inputs are not automatically repaired. After applying all patches to a new
  byte array, the payload checksum is updated first, then the header checksum,
  and the resulting appearance/checksum framing is checked again.
- Apart from the specified LNZ bytes and the two checksum words, every byte is
  retained exactly. There is no decode/re-encode serialization, whitespace
  normalization or reconstruction of unknown fields. All offsets and total
  file length remain unchanged. Empty and identity transactions return
  independent, byte-identical copies.

This provides guarded fixed-width hex edits, including raw Windows-1252 bytes.
It does **not** validate arbitrary LNZ commands, model constraints, genetics,
native gameplay compatibility, or unparsed sections. Structural acceptance
does not mean an edit is meaningful or safe for the original game. It does not
access files, browser storage or the network. The separate opt-in editor below
uses it for copy-only exports. `.dog` and `.cat` breed libraries are PE resource containers, not this
`.pet` serialization; the separate breed-resource foundation is described below.

The save harness passes **74 groups**, including eight fixed-width copy-patch groups
covering no-op round trips, atomic failures, stale/overlapping patches, exact
budget limits, byte-view offsets, 1020 boundary/byte-value combinations and
post-edit framing. With the server running on its usual port, run the independent Edge check, which
builds the samples itself:

```powershell
python -m tests.petz.check_pet_writeback_browser
```

It also checks the male-dog and female-cat samples in memory: exact no-op bytes, same-width numeric
whitespace edits in both definitions, independent Python checksum calculations,
unchanged behavior/association snapshots and byte-identical inverse edits.
Original-file hashes, browser saves and the no-upload boundary remain intact.
No modified pet files are written by the test, and no original game code runs.
The variable-length helper below extends this foundation. Structured editing
and native compatibility remain readiness work before enabling the advanced editor.

### Variable-length pet definition copies

[`replacePetLnz`](../../../web/petz/pet-save.js) replaces complete adult and/or juvenile
definitions in a new in-memory `.pet` copy. It accepts zero to two
`{ stage, before, after }` entries: `stage` is exactly `adult` or `juvenile`,
and both byte arrays contain the entire definition without its NUL terminator.
The expected original bytes must match exactly. Empty definitions, growth and
shrink are supported; duplicate stages, stale/partial expectations, non-byte
inputs and embedded NULs fail explicitly. Omitted stages remain unchanged.
Callers supply raw bytes, not strings that could silently change encoding.

The source must pass whole-file appearance/checksum inspection. Replacements
are ordered by their original positions, so both apply to the same source
snapshot even if supplied in reverse order. Only the definition byte spans are
replaced; their original terminators and four-byte sentinels, all intervening
bytes and the complete following payload/picture are copied verbatim. No
unknown binary fields are interpreted as pointers or heuristically rewritten.
The combined output size, including the picture, must fit the existing
**16 MiB** browser budget; exactly that limit is allowed. A large intermediate
file is not constructed when one definition grows and the other shrinks.

Both checksums are regenerated using the shifted payload boundary, and the
result must pass appearance inspection again before it is returned. A new
ambiguous picture marker, including one completed by an existing terminator,
rejects the transaction. Original byte arrays and caller entry order remain
unchanged even if validation fails. Empty and identity transactions return
independent, byte-identical copies. An inverse transaction uses the new
definition as `before` and the original bytes as `after`.

Evidence and limits:

- The [recorded native serialization](#individual-lnz-and-payload-checksum)
  writes NUL-terminated adult/juvenile strings and then sequential fixed and
  length-prefixed appearance records, rather than an LNZ length/offset table.
- The pinned external
  [`petz-common` decoder](https://github.com/thenickdude/petz-common/blob/c456eb5ea36fd62f250e45e47bad6139268fc830/petdecoder.pas)
  was re-inspected for `savetostream`: it writes the two definitions and
  preserves following block streams before recomputing the checksums. This
  corroborates the approach; it is not a native compatibility oracle and its
  implementation was not copied.
- Eight new generated groups cover replacement identity, both resize
  directions, empty/omitted definitions, all 255 nonzero byte values, byte
  views, stale/duplicate input, shifted known blocks, exact output limits and
  rejected framing. The existing fixed-width and read-only tests still pass.
- The same `check_pet_writeback_browser.py` command additionally checks three
  resize scenarios per male-dog/female-cat sample. Python independently builds
  the expected bytes, computes checksums and walks the shifted variable
  appearance records. Browser checks read the shifted associations and compare
  the complete remaining serialized payload/picture. Each inverse transaction
  reproduces the entire original file exactly. No changed files are written.

This is still an **internal research copy helper**, not enabled export.
Unchanged opaque bytes may contain semantics not yet understood; neither a
checksum nor successful reinspection certifies the original game's response
to arbitrary changed LNZ or proves every unknown field independent of length.
The original executables were not run. Broader semantic compatibility remains
a prerequisite for the advanced editor. The append-only breed replacement
foundation below addresses resource growth without moving existing sections.

### Copy-only breed resource foundation

[`inspectBreedFile` and `patchBreedLnz`](../../../web/petz/breed-file.js) provide browser-local
resource inspection and guarded **fixed-length LNZ byte edits** for the supported
`.dog`/`.cat` PE layout. They never load native code. This is an internal editor
foundation, used by the experimental editor below, not a general PE validator.

Inspection supports x86 PE32 DLL containers with 16 data directories and
non-executable, fully file-backed resource data. It exposes resource type, name,
language, code page, absolute file offset and byte length. Numeric resource IDs
remain numbers, distinct from identically spelled string names; UTF-16 names
are validated without stripping literal BOM characters. No species or adult/
juvenile role is inferred from a resource name or a filename extension.

The patch API uses the same `{ offset, before, after }` byte transactions as
the `.pet` helper, via the shared [patch guards](../../../web/petz/byte-patches.js). A patch
must fit entirely inside one exact `LNZ`-type resource. Source and output are
both inspected. No resources are resized or relocated, and directory records,
resource sizes, section offsets, executable sections, other resources and
opaque trailing file data remain byte-identical. Empty and inverse transactions
reproduce the original bytes exactly.
All 32 supplied breeds also carry COFF symbol/string tables in their trailing
data. Their 18-byte symbol records and length-prefixed string-table extents are
bounds-checked and protected from LNZ writes, not stripped or reconstructed;
the meaning of individual symbol records is not decoded by this editor helper.

Checksum policy is explicit:

- All **32 supplied breeds** have a zero PE checksum and no certificate table.
  Zero is retained as zero; it is **not** reported as a verified checksum.
- Nonzero checksums must validate before editing. They are recomputed over the
  complete output, including odd-length overlays, excluding the checksum field.
  The four-byte checksum field is the only permitted difference outside the patched LNZ
  bytes in this mode.
- Certificate-bearing files are rejected rather than invalidating or stripping
  signatures. Stale nonzero checksums are rejected, not silently repaired.

Ambiguous section/resource aliases, malformed resource trees, metadata/debug
payload overlaps, executable resource sections, malformed COFF symbol/string
tables, section-level COFF line/relocation tables, NUL-bearing LNZ and
unsupported layouts fail explicitly. There is a
64 MiB input limit, 96-section limit and 16384-entry resource-tree budget.
These restrictions are intentional: success is a checked copy operation on
this supported subset, not proof that every PE structure or LNZ command is
native-compatible. The separate append-only replacement helper below extends
the supported subset without compacting or rewriting existing resource data.

The **27-group** generated harness at **http://127.0.0.1:8000/tests/breed-file** covers malformed
headers/trees, every truncation inside declared section data, aliases, debug
overlaps, Unicode names, byte views, opaque overlays and both checksum modes.
With the server and private imported assets available, run on Windows:

```powershell
python -m tests.petz.check_breed_writeback_browser
```

The check runs the breed and existing `.pet` harnesses, then compares the full
resource inventory against the independent Python `PeFile` reader for all
**32 breeds / 71 LNZ resources**. Each breed is tested in zero and nonzero
checksum modes: no-op, fixed-width raw edits to every LNZ resource, exact
expected output and inverse edits. Whole-file SHA-256 comparisons cover all
unrelated bytes, including opaque overlays. Windows `MapFileAndCheckSumW`
independently verifies source and edited-output checksum calculations without
executing the game libraries. Disposable candidate copies are created only in
a scoped temporary directory and removed when the test exits; original asset
hashes remain unchanged. The test also rejects uploads/external requests and
browser-save changes. These raw-edit tests do not certify edited LNZ semantics.

### Append-only breed definition copies

[`replaceBreedLnz`](../../../web/petz/breed-file.js) accepts complete resource replacements:
`{ name, language, before, after }`. `name` and `language` must match the exact
typed identity returned by inspection (a number is not interchangeable with
its string representation). Only exact `LNZ`-type resources are eligible.
The byte arrays omit terminators; NUL-bearing replacements, duplicates, stale
or partial expected bytes and unknown identities fail explicitly. An empty
array or unchanged replacements return an independent byte-identical copy.

For a transaction with changes, the helper appends one `.petzlnz` section after
the **entire original file**, not merely the last section. It requires an unused
zero-filled 40-byte section-header slot, standard supported PE alignment and
capacity within the 96-section/64 MiB budgets. All 32 supplied breeds have five
sections, at least 3400 spare header bytes, and 4096-byte file/section alignment.
No existing headers are moved to make room.

- New resource payloads are four-byte aligned within a read-only initialized
  data section (`0x40000040`), never an executable section.
- The section's file extent is file-aligned; its virtual address begins at
  the previous `SizeOfImage`. `NumberOfSections`, `SizeOfInitializedData` and
  aligned `SizeOfImage` are updated.
- Each changed resource's existing data-entry RVA and byte length are updated.
  Code page, reserved fields, resource identity/tree records, the original
  resource directory RVA/size and all unselected resource records remain intact.
  Data-entry aliases with other metadata or any resource payload are rejected.
- All original payload bytes are retained at their old file offsets, even for
  replaced resources. COFF symbols/strings, debug pointers and payloads,
  executable bytes and opaque trailing data are therefore not relocated.
  Empty replacements get a backed RVA and a zero byte length.
- The existing checksum policy still applies: zero remains zero; valid
  nonzero checksums are recalculated. Output inspection must succeed.

The resource parser resolves payload RVAs through any backed,
non-executable section, rather than requiring every payload inside the
resource-directory extent. Resource-tree offsets remain bounded relative to
the resource-directory root. This follows the distinction between tree-relative
offsets and data RVAs in the
[Microsoft PE/COFF format](https://learn.microsoft.com/en-us/windows/win32/debug/pe-format).
Windows data-only resource access is checked independently below; this is
not a claim that all Petz-specific consumers accept the layout.

**This is append-only copy construction, not compaction or an undo system.**
Resource shrink does not shrink the file, and old definitions remain in it.
Replacing text again consumes another section slot unless no bytes change.
Applying the original definition as a later replacement restores its content,
not the original file layout. The [document-history core](#exact-document-history)
retains original bytes and reversible byte changes for exact undo. The editor
applies one transaction per **Apply draft**, never per keystroke, and uses fixed-width
patches when text length is unchanged. Resized edits still append a section each time.
Do not use this helper to erase private data from a file.

Eight additional generated groups cover exact output bytes, both checksum
modes, empty/omitted resources, typed identities, atomic rejection, metadata
aliases, byte views, all nonzero raw byte values, alignment/header capacity and
the exact 64 MiB output limit including padding. Fixed-length patching works
on appended resource payloads as well as the original section.

The same Windows/Edge integration command above exercises replacements
across all **32 breeds / 71 LNZ resources** in both checksum modes. Python
independently walks resource data entries, constructs the expected appended
section and header/pointer updates, and compares the complete output bytes.
Its separate `PeFile` reader verifies selected and unselected resources;
Windows independently verifies checksums. Growth/shrink and empty replacements
are included, original file hashes stay unchanged, and temporary candidate
files are cleaned up. No game code runs.

These research helpers underpin the opt-in local editor below. General
PE rebuilding, Petz-specific consumer/gameplay compatibility, arbitrary LNZ
semantics and history persistence across reloads remain unverified or
unimplemented. In-memory exact document undo/redo is implemented below.

### Windows resource access verification

The optional [breed-copy Edge check](../../../tests/petz/check_breed_writeback_browser.py)
also compares each resource against Windows' own `FindResourceExW`,
`SizeofResource`, `LoadResource` and `LockResource` APIs. It checks temporary
source copies, fixed-width edited copies and append-only resized copies, in
both zero and valid nonzero PE checksum modes. All temporary files use absolute
paths in the test's private scratch directory; original assets are never mapped
as executable libraries or changed on disk.

The test binds only Windows system APIs with explicit pointer-width signatures.
Game-file mapping uses `LoadLibraryExW` with the hard-coded flags
`LOAD_LIBRARY_AS_DATAFILE_EXCLUSIVE` (`0x40`) and
`LOAD_LIBRARY_AS_DATAFILE_EXCLUSIVE | LOAD_LIBRARY_AS_IMAGE_RESOURCE` (`0x60`).
According to [Microsoft's documentation](https://learn.microsoft.com/en-us/windows/win32/api/libloaderapi/nf-libloaderapi-loadlibraryexw#loading-a-dll-as-a-data-file-or-image-resource),
these map resource data without executing DLL initialization or loading static
imports. The helper checks the documented `LDR_IS_RESOURCE` handle bits and
rejects an executable-module handle. It never uses normal DLL loading,
`DONT_RESOLVE_DLL_REFERENCES`, game exports or `GetProcAddress`. Each mapping is
released in `finally`, including failed comparisons.

On the checked Windows host, the two flag choices produced **192 data-file
mappings and 192 image-resource mappings**. Windows resolved **2497 resources
across 32 breeds**, compared **29964 resource results**, and matched **852 LNZ
results** across the source/edit/resize and checksum/mapping combinations.
The test derives type/name identities from the original resource tree, keeping
string names distinct from numeric IDs, and requests the recorded language.
All nonempty resource bytes are copied from Windows' returned pointer and
compared exactly to the independent parser's file bytes. For **12 empty LNZ
results**, successful lookup plus a zero size with no Windows error is checked;
no payload pointer is dereferenced or claimed for an empty resource.

Missing resources, nonzero Windows errors, size mismatches and byte differences
fail explicitly. A deliberately incorrect expected LNZ byte proves the oracle
rejects mismatches and releases its mapping on failure. File hashes and
no-upload/browser-storage checks remain in place. Run the same command:

```powershell
python -m tests.petz.check_breed_writeback_browser
```

This establishes **Windows resource lookup/read compatibility for the tested
copies on this host**, beyond Python/JavaScript parser or checksum agreement.
The combined `0x60` flags allow Windows to choose the mapping type; the test
reports the observed handle kinds rather than assuming an image mapping.
It does **not** execute Petz 5, validate its library registration/loading path,
prove compatibility with another Windows version, or certify edited LNZ
commands, behavior, adoption or save operations. Those remain separate from
this verified resource-container milestone.

### Exact document history

[`PetDocument`](../../../web/petz/pet-document.js) is the internal byte-level document/history
core for the future editor. It accepts `pet` or `breed` as the container format
(`breed` covers both `.dog` and `.cat`, without inferring species). Opening and
committing validate the bytes with the existing appearance or PE reader.
This validation is still structural, not a certificate of native gameplay or
arbitrary hex-edit semantics.

The document owns private original and current bytes. `snapshot()` returns an
independent `{ revision, bytes }` copy; `originalBytes()` also returns a copy.
Mutating those copies, caller inputs or the returned metadata cannot change the
document. No file, browser storage, server, or network is accessed by this core.
The retained original lasts for the lifetime of the document object, **not**
across page reloads.

```javascript
const document = new PetDocument("breed", importedBytes);
const source = document.snapshot();
const editedBytes = replaceBreedLnz(source.bytes, replacements);
const result = document.commit(source.revision, editedBytes, "Replace LNZ");
document.undo(document.state.revision);
document.redo(document.state.revision);
```

Edits use complete validated output buffers, so the same core handles
fixed-width patches, `.pet` resizing and append-only breed replacements.
History retains a reversible byte span per edit after trimming identical
prefix/suffix bytes. Undo/redo splice the exact old/new bytes; they never rerun
a serializer or append another section. Undoing an appended breed edit
therefore restores the original file length, section table, resource pointers,
checksums and trailing data exactly. Redo restores the exact edited file.

Every mutation requires the current integer revision. Commit, undo, redo,
clear-history and reset invalidate older snapshots; stale calls fail before
state changes. A byte-identical commit changes neither revision nor history
and preserves redo. A new nonempty edit after undo discards the redo branch.
Bad bytes, unsupported formats, invalid labels/options and unavailable undo/
redo fail explicitly without changing current bytes or stacks. `dirty` is
computed from actual byte equality with the original, not revision numbers.

History policy: **discard oldest undo steps and
clearly report remaining history**, always retaining the original for reset.

- Defaults are **64 MiB of retained before/after history bytes** and **256
  steps**, shared by undo and redo. Internal constructor options may lower
  these budgets, including zero; invalid or larger budgets are rejected.
  Original/current buffers, caller snapshots, parser allocations and object/
  label overhead are not included in `historyBytes`; it is not a browser heap
  limit. Labels are bounded to 200 characters and entry metadata is bounded
  by the step limit.
- `state` exposes byte usage/budgets, undo/redo counts and next labels, revision,
  dirty status and cumulative involuntary `discardedUndoCount`.
- `commit` returns `{ state, changed, discardedUndoCount, discardedRedoCount }`,
  where discard counts describe that transaction. The experimental editor surfaces
  these counts, remaining undo/redo steps and both limits rather than implying unlimited undo.
- If a single edit exceeds the undo budget, it still applies, but the edit
  itself and earlier undo steps are discarded and counted. Undo cannot jump
  across that unrecorded edit. Later affordable edits can again be undone.
- `clearHistory(revision)` keeps current bytes but drops both stacks.
  `reset(revision)` restores the retained original and drops both stacks.
  Neither action is undoable, and both advance revision even if the file bytes
  were already unchanged. The cumulative eviction count remains available.

Ten generated pet groups and two breed groups check ownership, exact
growth/shrink undo/redo, stale/invalid failure atomicity, branch changes,
byte/step budget boundaries (including the default 256/257-step boundary), oldest eviction, oversized-edit barriers,
reset after eviction and a 400-operation full-snapshot reference comparison.
Repeated breed undo/redo restores and reuses the original header space rather
than exhausting section slots.

The existing checks also verify exact document undo/redo/reset on the male-dog and
female-cat sample resize scenarios and all 32 supplied breeds in both checksum modes:

```powershell
python tests\check_pet_writeback_browser.py
python -m tests.petz.check_breed_writeback_browser
```

These are in-memory tests on copies. The inspector remains read-only. The
separate editor uses document history for its editing controls and exports,
but adds no autosave, crash recovery, cross-reload history or safe interpretation
of undecoded fields.

### The pet editor

The game's Tools > Basic Petz Editor ([the pet editor](../interface/pet-editor.md)) edits a copy of a `.pet` file with the
modules of this page. `pet-save.js` inspects the file and rewrites its two LNZ definitions with both checksums:
`patchPetLnz` for a change of the same width, `replacePetLnz` for a definition that changes length. `pet-document.js`
keeps the exact undo history (at most 256 steps and 64 MiB of changed bytes; the original bytes stay for reset), and
`web/petz/editor/lnz-text.js` converts a definition's text exactly: a character Windows-1252 cannot hold, or NUL, is
refused rather than replaced. A resource the player did not edit keeps its bytes, an edited definition keeps its
line-ending style unless another is chosen, and the download writes the committed bytes under `<pet>.edited.pet`;
the game's own file is never written. Guided edits (`web/petz/editor/lnz-fields.js`) change one number of a
definition and keep every other byte, comments, unknown fields and random branches included. Breed files, which
`breed-file.js` can patch the same way, are not opened by the editor yet.

### Saved brain values and age

Enable **Also inspect saved LNZ seed and brain values** to read a bounded state prefix.
Header-only mode remains independent: a bad or truncated state prefix does
not prevent explicit header-only inspection. Switching modes or files, and
clearing the selection, invalidates pending reads. A state-read failure never
silently falls back to a successful-looking header report.

For the supported version, `PetzInfoPOD` serialization after the header is:

| File offset | Bytes | Contents |
| --- | ---: | --- |
| 816 | 17 | `p.f.magicpetzIII` followed by NUL |
| 833 | 62 | Packed scalar fields, currently uninterpreted |
| 895 (`0x37f`) | 4 | Stored LNZ variation seed, little-endian unsigned 32-bit |
| 899 | 2400 | Opaque fixed block |
| 3299 | 36 | Nine little-endian signed 32-bit brain values |

The inspector retains the entire 2,519-byte state prefix as raw hex, but
interprets only the marker, stored LNZ seed, and nine brain values. `XBrain` occupies 44 bytes in
memory but serializes **only its current four-byte value**. Object pointers,
periodicity and other runtime settings are not nine 44-byte on-disk records.

Channel order is energy, fullness, fatness, sickness, catnip effect, fleas,
breeding drive, neglect and age. The inspector supports values 0 through 100;
out-of-range signed values fail explicitly rather than being clamped.
The original stream reader itself reads signed integers without that guard.
These are saved snapshots, not live needs or a new simulation.

Age is an internal quantity, **not calendar days**. Deterministic bands use
newborn 0-5, infant 6-11, juvenile 12-29 and adult 30-100. The display follows
the native `GetIsReallyJuvenile` / `GetIsReallyAdult` boundaries, not the
separate probabilistic adult/juvenile behavior predicates. It does not
establish that a pet can currently breed or reproduce all growth behavior.

Native evidence:

- `PetzInfoPOD::StreamOut`, `0x4dc280..0x4dc394`, and `StreamIn`,
  `0x4dc3a0..0x4dc4bc`, establish the packed prefix and nine-record loop.
- `XBrain::StreamOut` / `StreamIn`, `0x45b910` / `0x45b930`, transfer four
  bytes from object offset +4; `GetVal`, `0x45b580`, returns that field.
- Age predicates `0x4db1a0..0x4db35b` use record index 8 (memory offset
  `8 * 44 = 0x160`) and thresholds 6, 12 and 30.

Saved snapshots of the supplied Scottie and Calico both contain age 12 and
fatness 50. Their energy/fullness values differ (99/49 versus 62/13 in the
tested snapshots). Files can change when the original game saves again;
testing uses read-only snapshots, not assumed permanent values.

**In prefix-only mode the payload checksum remains unverified.** A valid
header checksum does not protect these decoded values. The separate whole-file
option below checks the payload sum. Full structural validation, genetics,
ancestry and import into the playroom remain separate work.

#### Stored LNZ variation seed

`inspectPetState` in [pet-save.js](../../../web/petz/pet-save.js) exposes
`lnzVariationSeed` from file bytes **895 through 898**. Whole-file appearance,
behavior, and association inspection retain the same field through their
existing state-prefix reader. Header-only inspection neither reads nor returns
it. The inspector displays **Stored LNZ variation seed**, without using it to
regenerate definitions, alter previews, or send seeded API requests.

The mapping is backed by the supplied executable, not inferred from plausible
numbers in sample files:

- Getter `0x46dea0` reads the loaded LinezCache at owner `+0x8b0` and returns
  its seed at cache `+0x104` unchanged.
- At `0x57ea52..0x57ea63` and `0x57f00a..0x57f01b`, the game obtains pet info
  from the sprite's `+0x4b64`, calls that getter on the primary model at info
  `+0x1414`, and stores the returned value at info **`+0x4c`**.
- The enclosing writer at `0x4db450` passes the same info base to
  `PetzInfoPOD::StreamOut`, then writes the model at `+0x1414`. Its packed
  scalar writer and reader (`0x4dc29b..0x4dc34d` and
  `0x4dc3be..0x4dc470`) transfer the same 18 fields: two single bytes and
  sixteen four-byte values. The `+0x4c` seed is last, after 62 scalar bytes.
  Thus its file offset is `816 + 17 + 62 = 895`, immediately before the
  2,400-byte opaque block. Tests pin every scalar transfer and its width.

This is **recorded source-selection provenance, not a complete appearance
recipe**. Resolved embedded LNZ remains authoritative for saved-pet previews;
mixed ancestry, later appearance changes, external inheritance, and other
random consumers are not recoverable from this one field.

Zero is retained as zero, and high-bit values remain unsigned. In the native
loading wrapper at `0x47060a..0x470637`, a *requested* zero seed instead draws
exactly one unshifted CRT sample and uses `max(1, sample)`; any nonzero 32-bit
pattern bypasses that draw. The inspector does not execute that policy.
Likewise, the explicit parser/HTTP API evaluates a supplied seed literally,
including zero; it is not the entire native loading wrapper.

The separate `srand` field at object `+0x1ec70` in `0x488f50` belongs to the
RTTI-identified **XSex** class (vtable `0x5aa99c`, slot `+0x94`), not this
LinezCache/PetzInfo field. Its saved-format mapping remains unverified.

Generated tests cover zero, unsigned boundaries, neighboring-byte isolation,
byte-view offsets, checksum status, tampering, and unchanged embedded LNZ.
The immutable private male-dog/female-cat sample copies contain **4361 / 29423**, matching an
independent Python little-endian read. Browser checks cover prefix/whole-file
display, header-only opt-out, exact copy/undo operations, no seeded API requests,
no uploads, and unchanged original-file hashes. Prefix-only values remain
**payload-checksum unverified**; whole-file inspection checks the seed bytes
under the existing delimiter-framed checksum.

### Individual LNZ and payload checksum

Enable **Inspect individual LNZ and payload checksum** to read the entire
local file, including the saved brain values regardless of the prefix checkbox.
Header-only remains the default. The 16 MiB limit is an inspector memory budget,
not a claimed native file-format limit; oversized inputs fail before reading.
Errors never silently downgrade to prefix/header success.

The native payload checksum is the unsigned-byte sum modulo 65536 from
offset 816 **up to, but not including,** the 15-byte `PFMAGICPETZIII` + NUL
picture marker. Neither that marker nor the following picture data is covered.
The inspector requires exactly one such marker in the file after the header,
rejecting missing or ambiguous matches, including marker-like data in an opaque
field or picture. It does not select the first/last match or hunt for a matching
checksum. This is **delimiter-framed checksum verification**, not proof of the
remaining payload's structure, completeness, authenticity or picture validity.
A missing/truncated picture may still have a matching payload checksum.

Adult and juvenile LNZ are reached structurally, not by scanning for a second
lowercase marker:

| Starting offset | Serialization |
| --- | --- |
| 3335 | Four undecoded bytes following the brains |
| 3339 | Six packed saved-color fields, not yet interpreted |
| 3345 | Signed count 512, then 512 one-byte entries |
| 3861 | Signed count 15, then 15 four-byte entries |
| 3925 | Signed count 512, then 512 four-byte entries |
| 5977 | Four undecoded bytes |
| 5981 | 17-byte lowercase state marker |
| 5998 | Adult NUL-terminated LNZ, then sentinel `aa cc bb 03` |
| Variable | Juvenile NUL-terminated LNZ, then the same four-byte sentinel |
| Variable | Four bytes, 3,528 opaque bytes, then a signed appearance-record count |
| Variable | Each record: two-byte ID, signed byte length, string bytes without a terminator |
| Variable | Required 17-byte lowercase marker closing the appearance block |

The reader supports the exact saved-color counts written by this executable.
Negative/excessive record counts, invalid string lengths, missing terminators,
bad sentinels and reads crossing the checksum boundary fail explicitly. Empty
LNZ definitions stay empty; no stock-breed fallback is substituted. Both
definitions are displayed as literal Windows-1252 text with original line
endings; texture paths are never fetched. Additional appearance records and
color arrays are framed but not interpreted. Subsequent payload bytes remain
undecoded even though they participate in the checksum.

Native evidence:

- `PetSavedColorInfo::StreamOut`, `0x457b90..0x457c7e`, writes the three
  counts and arrays; `PetzInfoPOD::StreamOut`, `0x4dc377..0x4dc394`,
  places it after the brains. `PetzInfo::StreamOut`, `0x4db469..0x4db496`,
  adds the final scalar and frames `LnzInfo`.
- `0x46f4d0..0x46f578` writes each NUL-terminated LNZ plus the constant
  at `0x5aa498`. `LnzInfo::StreamOut`, `0x4c7580..0x4c7634`, writes the
  pair, fixed binary block and variable records. `0x491320..0x49135b`
  writes each record's length and string bytes.
- `SaveAPet`, `0x4d8bd3..0x4d8c06`, sums the serialized pet payload.
  `0x4d8d79..0x4d8dbc` writes the header and pet, then the uppercase marker,
  then the separately serialized picture.

Read-only samples: the male dog's adult/juvenile definitions contain 6,229/6,230 bytes,
with payload checksum 58606 and picture marker at 26607. The female cat's contain
6,812/6,819 bytes, with checksum 287 and marker at 28861. Both sampled files
have 30,988 trailing picture bytes; these figures are observations, not format
constants. Generated tests additionally cover checksum mutations and wrap,
every truncation before the complete picture marker, ambiguous framing,
both LNZ sentinels, empty definitions, variable records, byte-view offsets,
input immutability, exact resource-limit boundaries and older-mode isolation.

### Animated individual appearance preview

After successful whole-file inspection, **Preview: send LNZ to this server**
renders the individual's adult/juvenile definitions with the existing anatomy
and animated-coat pipeline. This is a separate canvas, not a replacement for the
current playroom pet and not original-save import. The inspector still makes
no requests while merely reading/selecting a save.

On explicit preview, the browser resolves the header's breed name and species
against the installed catalog, requiring a unique match. It sends only
`{adult, juvenile, animation}` to `POST /api/individual-preview/<breed-id>`.
The original-copy script player instead sends `{adult, juvenile, frameIds}`
to the same endpoint (exactly one selection form, at most 256 frame IDs).
The complete `.pet`, filename, header, picture and saved brain values are not
sent. The definitions themselves can contain pet-specific information.
All requests go to the same server serving this application, not a third-party
service. No pet definition/model or generated preview PNG is persisted or
added to the breed texture cache/manifest. Response caching is disabled.
Failed requests log a generic failure rather than the submitted LNZ content.

Installed resources provide the species animation, palette and matching bitmap
resources; they **do not replace the saved anatomy or coat assignments**.
The shared model/texture helpers retain existing stock-breed behavior. Complete
saved juvenile Ballz Info supplies its own size offsets, unlike stock juvenile
definitions that inherit those rows. Native age and fatness initially come from
the inspected save and are applied locally. Changing those two controls rebuilds
the preview without resending the definitions. Frame scrubbing, 15-fps play-once,
pause and a flat-color comparison are available.

**Preview native eyelids and iris materials** is off by default. Enabling it
adds the native eye pass with a local expression selector: normal, wide, closed,
sad, mean, pleased and tired. Each preset starts from zero closure/slant rather
than inheriting the preceding preview expression. These are explicit preview
choices, not recovered saved emotions, automatic blinking or live gaze tracking.
Toggling eyes or changing expression rebuilds locally without additional
requests, reusing the page's native fuzz lookups. Clearing or replacing the
inspection resets the eye controls; switching eyes off restores the ordinary
preview. The camera-driven playroom is unchanged.

**Preview native draw order (reset-once; requires native eyes)** is also off by
default and becomes available when native eyes are enabled. It prepares the
existing static-group order timeline after individual geometry/age/fatness,
starting from frame zero. Scrubbing, texture toggles and play-once replay that
same timeline rather than feeding display history into the sort. Eye materials,
connecting lines and parent paint follow the native ordered pass. Changes rebuild
locally using already loaded assets. Turning eyes off also turns order off;
clearing or replacing the inspection resets both controls.

This is not live group/reset scheduling.

**Preview native depth shading (contrast 0 probe)** is independently opt-in.
It works with or without native eyes/order and prepares materials after geometry
and any selected ordering pass. Contrast zero is an explicit probe, not a value
inferred from the save. Shading, age/fatness and expression changes remap coat
colors locally without resending definitions or requesting more textures.
Turning shading off restores the unshaded pixels exactly; clearing or replacing
the inspection resets it. Live contrast/state scheduling is not implemented.

The existing individual response retains its PNGs and includes one indexed
`source` on the first texture row for each used saved Texture List index.
Each source carries width/height (at most 256 each), base64 row-major byte
`indices`, and base64 `remaps`: 140 consecutive 256-byte mappings for target
colors 10 through 149. The server generates these with the existing verified
native remapper, including saved per-texture modes, rather than duplicating that
algorithm in JavaScript or trying to reverse RGB PNGs. The browser applies the
selected mapping through the model's breed palette. Sources and regenerated
images remain transient; the request body and no-store contract are unchanged.
Required material requests still obey the 64-source limit. Malformed sources,
dimension mismatches and missing required remaps fail explicitly.

The shared `individualRenderer` helper accepts an optional sixth argument
`{eyelids, gaze, eyeBallStates, depthOrder, shading, textureSources}` after its optional trace argument.
`depthOrder` defaults to `false` and must be boolean; enabling it requires an
eye pass (explicit settings or BallState playback) and no unapplied motion/glue.
`shading` also defaults to `false` and must be boolean. Pass the `textureSources`
map returned alongside `base` and `pixels` by the individual loader when enabling
it. Shading constructs its own pixel map without mutating the caller's sources.
These options
follow the shared native renderer's validation, including mutually exclusive
explicit eye settings and BallState playback, and the neutral-camera restriction.
Geometry transforms and eye sizing must already be reflected in the model;
eye playback does not apply them again.

The preview enables the reconstructed extension, head/ear/feet, rotated Move,
Project Ball, added-ball, native sizing and partial-age stages. Adult structural
inventory, styling, coats and whiskers remain in use while supported numerical
anatomy fields blend toward the juvenile definition. Native ball/line surfaces,
fuzz, outlines and parent-clipped paintballs are enabled by default. This is
still incomplete: live dynamic leg and actor/head adjustments, clothing and
genetics are not reproduced here. Canvas parameters are not a growth/needs
simulation. Neither age/fatness edits, eye presets nor playback change either
original or browser saves.

Isolated Edge checks exercise every eye preset, play/scrub, texture toggles,
age/fatness rebuilds, invalid-input recovery, exact opt-out pixels, control reset
and mobile layout. They verify that local changes send no additional definitions
and leave browser saves unchanged, alongside the existing playroom regressions.
Native order is compared against direct preparation/rendering across every
female-cat sample animation-1 frame in textured and flat modes, including nonsequential
replay and same-page rebuilds. The male-dog sample also exercises the combined eye/order UI.
The combined shaded pass matches direct native preparation across the same
17 frames and exercises 33 additional local remaps. Tests compare indexed
reconstruction to the original server PNGs, all 140 color mappings to the
Python remapper, and every byte index to browser RGB output. Female-cat/male-dog sample UI
checks include combined shading, malformed-source rejection and missing-remap
recovery without additional submissions.
These checks validate integration, not original-game screenshot parity.

Supported preview input is deliberately bounded: JSON bodies up to 1 MiB,
each nonempty Windows-1252 definition up to 262,144 characters without NUL,
at most 512 balls, complete matching species definitions, and no unresolved
variation blocks or external definition inheritance. Existing renderer frame
and texture bounds also apply. Empty definitions remain inspectable but cannot
be rendered by substituting a stock breed. Missing or ambiguous resources fail
explicitly; the checksum/text report remains usable for diagnosis.

Saved texture rows contain four fields. `Linez::ParseTexture` at
`0x46dfc0`, specifically `0x46e035..0x46e046`, initializes the two optional
fields to 256/256 before parsing them at `0x46e117..0x46e163`. Thus explicit
saved `256 256` is equivalent to omitted fields in the supported stock rows.
Only these native defaults are currently accepted. They are **not the source
bitmap dimensions**: the male dog's HAIR3 and the female cat's HAIR10 are 128x64, while CALI5
is 128x128. The preview reuses the existing tiling/remapping pipeline with
those real source sizes, rather than resizing them to match the saved fields.

Changing files/modes, clearing inspection or changing animation cancels pending
browser work and clears the previous canvas. Stale responses cannot restore a
different pet. Cancellation does not promise to interrupt work already running
on the server, but that work is transient and has no save/write side effects.

Verification includes isolated model/texture/HTTP regressions, preservation of
stock models, transient PNG output, malformed-request bounds and explicit
failure handling. Real male-dog and female-cat sample previews were exercised at all 101 ages
and fatness 0/50/100 (606 configurations). Every frame of their selected native
animation 1 was visibly rendered: 27 distinct male-dog frames and 17 distinct
female-cat frames. Browser checks cover play-once, local parameter changes without
new requests, invalid-age recovery, missing-coat failure/retry, clearing during
pending image decode, no storage access and a 390px layout.

### Saved behavior-trait snapshot

The separate **Inspect saved behavior-trait snapshot** option on `/pets`
reads all 22 saved behavior records and 41 raw sprite-attitude records,
alongside the existing whole-file LNZ,
brain and checksum inspection. It does not change default header-only mode,
the original-copy workflow, browser storage or gameplay.

Native `DataValue::StreamOut` writes 23 bytes per record: base, additional raw
allele fields/flags, modifier and period. It does **not** save the runtime
timestamp. The inspector preserves every saved field and displays the signed
base-plus-modifier sum without inventing a timestamp or running decay.
These are saved attitude values, not regenerated chromosomes or live needs.

This is explicitly delimiter-framed inspection of the supported 41-sprite/
22-behavior-record layout. Intervening state remains opaque. Missing or
ambiguous markers, unsupported counts and truncated records fail rather than
producing guessed/default traits. See the
[native layout, framing limits and evidence](../pets/behavior-traits.md#saved-behavior-snapshots).

All 44 behavior records from the supplied male-dog/female-cat snapshots matched their
source bytes. The 42 save-parser and nine original-copy unit groups passed;
Edge checks cover mode isolation, error recovery, clearing a pending read,
mobile layout, unchanged source files and no save-data uploads or storage writes.

### Saved association memory

The separate association inspection option on `/pets` decodes the original
save's sprite keys, goal keys, values, timestamps and raw affinity records.
Both supplied pets' matrices parse exactly to the family boundary:
178 bytes for the male dog and 1,163 bytes for the female cat.

The read-only lookup accepts a stored goal code and optional saved target.
It preserves the native untargeted signed average/latest timestamp and the
targeted first-shared-link result with timestamp zero. This is an association
bias, **not a complete personality attitude or final goal weight**. It does not
change live AI, rendering, original files or browser storage.

See [native layout, lookup rules and limitations](../pets/behavior-traits.md#saved-association-memory).
Validation passes 186 script groups, 46 save-parser groups and nine original-copy
groups. Edge independently compares both full matrices and 310 lookup cases,
and checks errors, mode isolation, cancellation and visible mobile layout.

The separate **Sprite preference / tug comparison probe** implements the
native sprite-axis readback: first matching GUID/class row, duplicate-preserving
signed average and timestamp maximum. It handles explicit null/empty/pet/object
targets, constructs the 41-entry object descriptor from 37 assumed adjectives,
and uses overlap-dependent weights before clamping baseline plus association.
The final tug comparison is `min(100, preference + 1)`, not a goal-selection
probability.

Object projections require explicit clock/stamp assumptions because saved
runtime stamps do not exist. Native modifier updates run in order on clones;
raw saved records, association values and browser storage remain unchanged.
This preference probe does not enable automatic tug behavior.
See [the native evidence, browser API and inspector workflow](../pets/learning-and-preferences.md#browser-implementation-and-read-only-preference-probe).
The synthetic check needs no installed pet saves:

```powershell
python -m tests.petz.check_sprite_preference_browser --url http://127.0.0.1:8000
```

The **Native tug-goal filter probe** on `/scripts` implements the complete
candidate filter with explicitly supplied world observations: common policy
and age gates, nearby-pet and cursor branches, direct chance draw, ordered
toy-search requests, adult/relationship checks, learned preference matching
and signed score composition. The default cursor snapshot returns 534;
the neutral nearby-pet example returns 85. Both write priority 98 only after
passing all gates. The trace preserves found targets and intermediate
descriptor updates even when later gates reject the candidate.

The optional `useNativeWillingness` mode also implements `AmIOKToDoStuff`,
`IFeelOKAbout` and `IFeelFinickyAbout`: ordered biorhythm reads, independent
chance checks, relationship/emotion thresholds, cursor fallthrough and
food/target-predicate precedence. Its explicit `randomSequence` is shared
with the filter's direct draw; exhausted input is an error. The trace reports
primitive reads, chance results and consumed raw samples. Default and older
snapshots keep using supplied willingness booleans.

The additional `useRelationshipMemory` mode replaces supplied relationship
fields with native familiarity, raw preference and active affinity lookup.
It preserves repeated shell checks and projects conditional event-22 requests
using Confidence and the shared random stream, without dispatching them.
Actor and partner memories stay separate; relationship reads and later tug
scoring share cloned descriptor updates. Explicit pet projections on `/pets`
also display the active saved affinity pair and missing-GUID defaults.

The additional `useNativeFoodAcceptance` mode implements the complete food
requirement: category preferences/restrictions, source-updating descriptor
assignment, local need thresholds, deterministic lowest-set-bit policies,
and placement checks against every returned rectangle. It consumes no direct
randomness and explicitly rejects the native zero-mask nontermination case.
Food, relationship reads and later scoring share cloned descriptor changes;
local copies remain separate.

The additional `useNativeFoodScene` mode derives placement candidates from
an ordered host snapshot using native deletion and adjective tests, then
resolves raw geometry through shelf availability, membership, minimization
and case/fallback rules. It preserves flat traversal, duplicate entries,
pointer re-reads, distinct null behavior and signed rectangle arithmetic.
The trace shows scene screening and spatial queries; supplied-placement
mode remains available.

The additional `useNativeToySearch` mode replaces supplied tug toy-finder
outcomes with native area/pet-host gathering, optional open-shelf expansion,
familiarity/rooted pruning, adjective matching and `(rand() >> 2) % count`
selection. It preserves duplicates, native order and the 35-then-29 retry,
sharing the willingness random stream. Empty initial lists skip the shelf
coin flip; even a single final candidate consumes a selection draw. This is
not nearest-toy selection. Native willingness is required; food modes are
independent and retain their existing defaults.

The independent `useNativeWorldContext` mode reconstructs cursor/pet-holder
discovery, ordinary and strong-container helpers, alignment-goal involvement,
the actor's ten-slot involvement scan and target-specific biorhythm age reads.
It preserves pet-holder exemptions, repeated host/cursor queries, differing
goal-slot sentinel rules and native error paths. All six native probe modes
can run together without adding world-context random draws.

The separate **Native favorite-toy finder probe** on `/scripts` acquires
favorites from saved-key order and the global sprite registry, ranks raw
personality attitudes, and checks the winning pointer against recursive toy
availability. It preserves first-instance resolution, stable ties, extra
favorite exclusions and the native 25-percent branch. An unavailable winner
does not promote the runner-up. The generic finder can instead fall back to
its ordinary collection and random choice. Tug searches still disable
favorites, exactly as their native caller does.

This is a read-only research projection, not automatic goal scheduling or
tug-plan playback. Host membership, raw geometry, cast identities, primitive
value readers and global sprite registry acquisition remain external;
the JSON UI labels its values as synthetic.
See [complete native gates, formulas, API and boundaries](../pets/learning-and-preferences.md#complete-tug-candidate-filter).
See also [native willingness decisions and shared RNG](../pets/learning-and-preferences.md#native-willingness-gates-and-shared-random-stream).
See [relationship memory, affinity and event-request projection](../pets/learning-and-preferences.md#relationship-memory-familiarity-affinity-and-event-requests).
See [food acceptance, assignment semantics and placement policy](../pets/learning-and-preferences.md#native-food-acceptance-and-placement-policy).
See [native scene matching and shelf coordinates](../pets/learning-and-preferences.md#native-food-scene-matching-and-shelf-coordinates).
See [native toy gathering, filtering and selection](../world/sprite-tugs.md#native-toy-gathering-and-selection).
See [native holder, container and goal-context gates](../world/sprite-tugs.md#native-tug-world-context).
See [favorite ranking and recursive availability](../world/sprite-tugs.md#native-favorite-toy-acquisition).

The separate **Native tug goal and plan execution probe** traces holder-based
goal handoff, signed phase/counter progression, synchronous jumps, user/pet tug
branches, exact retry thresholds and reward-before-success ordering. Its explicit
operations and supplied statuses do not execute animation, movement,
ownership cleanup or the broader `UpdateGoals` scheduler. Native context and affinity
readers are reused; callbacks, random consumption and projected state remain inspectable.
The default sequence reaches whole-goal status 5 without changing the filter defaults.
See [execution API, native evidence and boundaries](../pets/tug-plans.md#native-tug-goal-and-plan-execution).

Optional `useNativeRewardLearning` projects the reversed chance95 gate,
active/temporary/control-sprite reinforcement and sparse association updates into
cloned memory. It shares execution RNG, samples explicit epoch seconds per update,
preserves duplicate increments and saturation, and returns learned preference
readback. Raw instance IDs used for self-filtering remain distinct from matrix
class IDs. A regression verifies that this memory changes the existing favorite
finder's winner. The default execution mode still only requests reward.
See [native reward learning and preference feedback](../pets/learning-and-preferences.md#native-tug-reward-learning-and-preference-feedback).

Optional `useNativeAcquisitionPlans` completes the pickup (64) and swat (96)
handoffs, including docking, pouncing, held-target patience, consumption, ledges,
shelf geometry and exact random-duration/deadline rules. Two loadable templates
demonstrate reward and whole-goal restart without inventing movement or attachment.
Their rewards can use the same cloned-memory learning mode.
See [native acquisition plans and evidence](../pets/tug-plans.md#native-pickup-and-swat-acquisition-plans).

Optional `useNativeActionSetup` projects ten native reset/action-entry
primitives: locomotion, docking, pickup, ledge leaning, pounce and swat.
It preserves scalar write order and logical reference changes, with per-step
snapshots and two additional UI templates. Downstream stack/state execution,
movement, attachment and scheduler behavior remain explicit external requests.
See [native action setup and reference boundaries](../engine/native-script-playback.md#native-action-setup-and-logical-references).

Optional `useNativeActionRuntime` builds on action setup with native pet/base
state changes, selective pet/script stack resets, distance/speed readers,
locomotion-reached checks and toy-to-mouth geometry. It exposes state histories,
stack snapshots and remaining downstream requests without simulating playback.
Raw geometry determines the user-tug mouth threshold instead of the supplied
final-distance observation.
See [native runtime bodies and remaining boundaries](../engine/native-script-playback.md#native-state-stack-and-execution-readers).

Optional `useNativeStackMachinery` adds native RAND decoding, encoded-operand
skipping, stack compression/queue insertion and Fudger reset/alignment setup.
It requires the runtime option. Two further UI templates use the original command
descriptors and explicit synthetic backing storage; word/cursor/Fudger changes
are inspectable independently at each operation. RAND shares the locomotion and
reward stream. Queue playback and alignment stepping remain external.
See [native stack machinery and Fudger setup](../engine/native-script-playback.md#native-stack-machinery-and-fudger-setup).

Optional `useNativePlayback` adds explicit supported command-core steps,
full stack save/restore, eleven Fudger controls and raw Fudger stepping through
the native sprite-wide pass. The pickup/swat presets yield frames 8 and 9,
restore the saved queue, and advance alignment through 96, 72, 48, 24, 0.
This is not full `PopScript`: its prefix/suffix, rendering, geometry/reference
callbacks and unsupported command branches remain explicit boundaries.
See [playback primitives and Fudger ticks](../engine/native-script-playback.md#native-playback-primitives-and-fudger-ticks).

Optional `useNativeFrameLifecycle` builds on playback with native reference-state
copying, requested-controller selection, nested stack return, swing/light/hold
updates and supported primary frame sequencing. Two additional pickup/swat
presets run four frames and then light/hold updates, reporting return masks,
counters, queue changes and rectangle arithmetic. Transformed poses and selected
frame/target metadata remain supplied observations; secondary interpretation,
rendering and contact physics are not implemented by this probe.
See [native frame lifecycle](../engine/native-script-playback.md#native-frame-lifecycle).

Optional `useNativeLayeredPlayback` adds two mutable secondary queues in the
pickup/swat presets, primary controller commands, shared sound/loop decoding
and deferred alignment/throw requests. Controllers reach heading 44; secondary
frames advance independently and finish without changing the primary return
masks. Audio output, secondary resource restarts and positional prediction
remain explicit boundaries rather than simulated successes.
See [native layered command playback](../engine/native-script-playback.md#native-layered-command-playback).

Optional `useNativeActionScheduling` adds native primary blocks and callback
dispatch, secondary action installation/restarts and stack cursor helpers.
The pickup/swat scheduling presets run nested conditional/repeating blocks and
two independently restarting layers against explicit script-resource words.
All menus/dialogs remain subject to the contained-game-UI requirement above;
these research controls are not an implementation of the original game menus.
See [native action scheduling](../engine/native-script-playback.md#native-action-scheduling).

Optional `useNativePrimaryActions` adds stored primary script loading, native
automatic transitions, nested call/store/recall and action-entry state.
Pickup/swat presets combine two primary variants, a remembered child
variant, independently restarting layers and a queued transition to a new
neutral state. Native warnings are reported in the trace and UI status.
See [native primary actions and transitions](../engine/native-script-playback.md#native-primary-actions-and-transitions).

Optional `useNativeGazeDialog` requires primary actions and connects native
look commands to body/head/eye controllers, focus bounds and serializable
intrusive references. Pickup/swat presets also exercise real peer dialog
handoff and captured-frame blending, with shared RNG and same-frame user-gaze
correction. Cartesian poses, sprite selectors and allocated peer stacks remain
explicit observations; this is not yet live scene rendering or bit-for-bit
x87 floating-point emulation.
See [native gaze and dialog coordination](../engine/native-script-playback.md#native-gaze-and-dialog-coordination).

Optional `useNativeSpatialPlayback` requires gaze/dialog and adds native sprite
and suitable-peer selection, swing references, motion scaling, direct blend
yields and computed raw-frame offsets. Its pickup/swat presets use actual
linked-reference and raw-frame acquisition/release bookkeeping rather than
the earlier canned selector and offset results. Both presets fit the input
budget and finish with no outstanding temporary references, candidate arrays
or frame leases. Raw decoded frames and ordered scene candidates remain
explicit observations, not resource decompression or a complete scene engine.
See [native spatial playback](../engine/native-script-playback.md#native-spatial-playback).

Optional `useNativeSoundPlayback` requires layered playback and connects stack
sound requests to native gates, sound-name lookup, effect conversion, cache
matching, handle validation and explicit native diagnostics. Combined
pickup/swat presets exercise a warm hit, an observed cold load and a subsequent
cache hit. This inspection mode does not emit audio or emulate DirectSound
allocation. See [native sound playback](../engine/native-script-playback.md#native-sound-playback).

Optional `useNativeResourceLifecycle` requires primary actions and connects
action completion to native downloaded-script residency, action-table
restoration and frame-data destruction. Combined pickup/swat presets
release downloaded cached frames and memory, unlink their actual shared
frame-data node and repair frame references. Geometry and raw-frame lookup
observe the same live registry. Original resources remain resident; low-level
allocation and virtual memory/cache destruction remain explicit observations.
See [native action and resource lifecycle](../engine/raw-frames-and-pose-composition.md#native-action-and-resource-lifecycle).

Optional `useNativeRawFrameCache` requires resource lifecycle and connects raw
frame acquisition/release to the shared live registry. It projects warm cache
locks, cold group loading and header validation, cache-group maintenance and
ordered unlocks. Queue sequence flags, geometry heading loads and spatial
offsets use the same cache instead of independent raw-frame observations.
File data, raw-data modification and low-level memory operations remain
explicit backend observations.
See [native raw-frame cache lifecycle](../engine/raw-frames-and-pose-composition.md#native-raw-frame-cache-lifecycle).

Optional `useNativeRawFrameModification` requires the raw-frame cache. Packed
BDT data is decoded lazily after native header validation; Move/Project mutate
the cached points in place, and cat/dog alignment kernels compute headings
from those points. All six species anatomy stages have live native
implementations: body, legs, face, head, ears and feet. Dispatch retains native
stage ordering and live parameter reads. Combined cat-pickup/dog-swat anatomy
presets process eight 67-ball frames, retain the same frame IDs/completion
masks, sound handles and RNG, and fit the 65,536-character inspector budget.
Coordinate-by-coordinate checks cover 38 installed cat/dog frames against the
independent preview implementation. Cartesian pose generation, rendering
and physics remain separate work.
See [native raw-frame modification and packed data](../engine/raw-frames-and-pose-composition.md#native-raw-frame-modification-and-packed-data).
See [native raw-frame species anatomy](../engine/raw-frames-and-pose-composition.md#native-raw-frame-species-anatomy).

Optional `useNativeBaseBallSizes` adds packed BHD directory observations and
native `FirstTimeBallMods`. File size words remain unsigned in the decoded
metadata but are sign-extended into live 32-bit base sizes before native
head/feet percentage-plus-balance adjustments. Packed BDT frames also expose
ordered size-change records. The cat/dog size presets exercise initialization,
cold/warm acquisition and offsets within the inspector budget. This is not
the native BHD file loader; per-frame application is a separate opt-in below.
See [native base sizes and packed frame directories](../engine/raw-frames-and-pose-composition.md#native-base-sizes-and-packed-frame-directories).

Optional `useNativeFrameSizing` requires base-size ingestion and connects native
fatness offsets, the Cartesian initial scaling/rotation/radius pass, and dynamic
size changes, eye offsets, added-ball references and radius clamping. Fresh
output coordinates remain separate from cached raw data. Contained cat/dog
presets cover warm reuse, changed fatness and inactive added points; original
data checks compare every radius over 38 frames at five fatness levels.
Earlier Cartesian composition, live pose assembly, rendering and physics
remain separate work.
See [native live frame sizing](../engine/raw-frames-and-pose-composition.md#native-live-frame-sizing).

Optional `useNativeFramePose` requires frame sizing and supplies native
added-record composition, added projections, head rotation and automatic
tilt before initial sizing. Chained attachments inherit position, rotation
and the packed trailing byte; warm evaluations rebuild from unmodified raw
geometry. Native cat/dog dynamic leg extensions run before this composition.
The adapter explicitly initializes scratch storage.
See [native added and head pose composition](../engine/raw-frames-and-pose-composition.md#native-added-and-head-pose-composition).

Optional `useNativeCartesianPose` adds native difference/blend composition,
four-slot cache lookup/replacement, and signed-short/full-i32 bounds publication.
Contained cat/dog presets demonstrate a warm hit, four distinct states,
eviction and recomputation, with balanced raw-frame leases and unchanged raw
records. They use explicit 77-DWORD states and fixed fatness; retained-object
contents and native allocations are still host boundaries. This is an
integrated inspector pipeline, **not yet the autonomous playroom renderer**.
See [native Cartesian cache and composition](../engine/raw-frames-and-pose-composition.md#native-cartesian-cache-and-composition).

Optional `useNativeCartesianLifecycle` replaces those retained-copy observations
with native reference-vector growth/copy/destruction and intrusive reference
linking. Native geometry-buffer resizing and radius-prefix clearing preserve
packed records and allocation lifetimes. Contained cat/dog presets also
exercise explicit native cache invalidation, cold recomputation and warm reuse.
Resource-address resolution and heap storage use bounded browser adapters;
automatic mutation scheduling and live playroom rendering remain separate.
See [native Cartesian retained lifecycle](../engine/raw-frames-and-pose-composition.md#native-cartesian-retained-lifecycle).

Optional `useNativeBallzInitialization` adds real `BallFrameEx` construction,
added-ball initialization from definitions, forced initial fatness handling,
and clothing-change rebuild ordering. Its contained presets overwrite stale
added geometry and preserve native untouched buffer regions. Texture reloads
are still explicit observations, not the complete native clothing system.

The live renderer uses the verified native **body, legs, face, head, ears
and feet** kernels through a shared, owned XYZ-frame host. These are actual
rendering-path connections, not inspector-only presets. Head metadata carries
original body-area categories; older models without that metadata retain the
legacy head path, while malformed present metadata fails explicitly. Original
cat/dog geometry and draw commands remain equivalent in regression comparisons.

Optional `useNativeActorCache` connects `XBallz::SetupBallzCache` to the
contained Cartesian presets: four 512-record frame buffers and 954 bytes of
live, byte-backed raw scratch. Native XMemory construction, allocation and
locking run over bounded browser handles/storage. Visible geometry remains
equivalent to the earlier initialization presets.

A reusable original BHD/BDT resource host performs native cached frame
acquisition/release for unmodified cat/dog resources, with cross-group
composition verified directly into the allocated scratch bytes. Unsupported
owner aliases and toy mappings are rejected rather than invented. Connecting
the complete Cartesian actor state to rendering remains separate work.
See [native actor cache ownership](../engine/raw-frames-and-pose-composition.md#native-actor-cache-ownership-and-original-raw-resources).

Original individual loading requests a packed resource response and restores
raw geometry through the native BHD/BDT cache. This feeds the actual playroom,
action playback and pet preview, not only inspector presets. Renderers retain
their source-cache owner, and breed modifications still run exactly once.
The packed response omits duplicate decoded raw arrays; it needs no additional
resource requests. Legacy API requests retain their existing response format.
See [live individual resource rendering](../engine/raw-frames-and-pose-composition.md#live-individual-resource-rendering).

**Intentional audio improvement:** browser playback routes through separate
`music`, `ambience`, `petVoices` and `effects` volume/mute channels. Defaults
preserve the previous volume. Channel settings do not alter native sound
selection, FX, cache keys or timing. Routing is implemented; the channel
menu is deferred until the main game UI and must remain inside the game
container. See [sound channel routing](../engine/native-script-playback.md#sound-channel-routing-intentional-improvement).

Live sizing uses the verified fatness, initial-size and dynamic-size kernels.
Loaded individuals also use native added-ball pose composition with actual original
record trailer bytes retained outside model JSON; legacy callers without that
metadata keep their existing path, while malformed present metadata fails.

Source-owned individuals draw through the native four-slot cache,
using original resource frame IDs, verified BallState construction and actual
omission flags. This caches **immutable prepared geometry**, not full native actor
evaluation. Each draw consumes borrowed coordinates/radii synchronously without
changing the stored timeline. Traced playback also caches this unprojected
geometry: yaw, glue placement and the preview camera apply afterward. Conflicting
unprojected geometry under one resource frame ID still fails explicitly.
See [live state and prepared-geometry caching](../engine/raw-frames-and-pose-composition.md#live-state-and-prepared-geometry-caching).

Stock cat/dog Move and the two Project Ball passes use the verified mutable
kernels in live preparation. Head and coordinate transforms have independently
tested point-only bridges around the existing verified math, preserving inactive
placeholders and legacy non-stock behavior.

Renderers support explicit disposal. Preview rebuilds, action completion,
replacement and failed parallel scene loads release abandoned browser cache
storage while preserving a running action's previous animation. Cache disposal
executes verified frame, retained-reference and XMemory destruction over
bounded browser allocations, leaving shared raw resources intact. This is scoped
cache teardown, not the complete XBallz destructor or Windows heap emulation. Whole-animation
caches also support more than 256 frames; the explicit-selection cap is unchanged.
BallState copy construction is verified alongside construction and clearing.
See [live transforms and renderer lifetime](../engine/raw-frames-and-pose-composition.md#live-transforms-and-renderer-lifetime).
See [native owned-cache teardown](../engine/raw-frames-and-pose-composition.md#native-owned-cache-teardown)
for allocation ownership, exact cleanup and failure boundaries.

Raw actor-state initialization implements the verified `BallState::Clear`,
`ScriptSprite::InitBallStates` and `InvalidateBallState` paths without converting
retained objects into invented pointer tokens. Existing stack playback and fudger
updates already produce next-state fields. The opt-in live execution bridge
connects current/next fields to Cartesian acquisition in the research probe,
including packed bytes, registered retained ownership and bounds publication.
The cat/dog **Load live execution geometry** samples exercise five cache requests
with three cold computations, native invalidation and reference advance.
This does not yet replace the main playroom actor bootstrap or autonomous
scheduling. Native reference-capacity growth at `42e0b0` is implemented;
the bounded browser host retains its 1,024-record allocation budget.

Audio page-restoration checks explicitly simulate persisted BFCache events:
a non-persisted `pagehide` correctly disposes the renderer and cannot be followed
by continued use of that same unloaded page.

The preceding live-execution milestone passed **3320 script groups**, including **16 new
live-state groups**, **38 frame-reference groups** and **27 saved-pet rendering
groups**. Desktop/mobile lab presets verify exact live bounds and missing-word
rejection; original UI/audio and 320/375/1280px carry/timing checks pass.
The preceding raw-state milestone passed the original-PE lifecycle
export/hash/instruction test. The preceding native/static baseline passed **9 checks**,
with **10 original-copy loader groups**. The preceding complete asset/server
baseline passed **246 tests**. Full saved
cat/dog playroom and preview checks pass, along with desktop/mobile
pause/1x/2x/3x, physics, input and visibility regressions. Earlier milestones also
verified initialization, retained lifecycle, Cartesian composition, legacy sizing and the full filter,
finder, execution, resource-lifecycle, raw-cache and anatomy browser suites,
76 save-parser groups and all 53 HTTP tests. The local server accepts a 128-connection
listen backlog so cold ES-module loading does not overflow the former backlog of five:

```powershell
python -m tests.petz.check_tug_goal_browser --url http://127.0.0.1:8000
```

The additional, default-off **Also project native personality attitude** option
reconstructs `Personality::GetAttitudeTowardsGoal` after goal/target
resolution. In this specific native getter, the comparison descriptor is
constructed entirely with don't-care values, so similarity contributes 50.
The projection adds the stored association with signed 32-bit wrapping, then
clamps to 0..100. It preserves the association timestamp and matched indices.
It does not run trait decay or invent trait weights.

Another 310 independent Edge comparisons verify these attitude results;
synthetic changed-trait snapshots confirm the getter's trait-independent path.
This is not final goal-request weighting or live target selection. See the
[constructor trace, arithmetic boundaries and remaining scope](../pets/behavior-traits.md#projected-personality-goal-attitude).

Saved goal keys show verified executable class labels, with code/name
suggestions for 108 executable classes, Back Yard's additional class and the no-specific-goal key. Examples include
`20074: GoalPropUsed` and `20085: GoalSharpenClawsOnSprite`. Unknown keys remain
usable numerically; saved keys do not retain library identity.

The explicit token-resolution helper maps a supplied registration-order
code array and classified target into association inputs: null/EmptySprite is
untargeted, pets retain their GUID/class ID, and non-pets use a zero GUID/class ID.
It does not invent the live registry from catalog order or infer target type
from saved GUIDs. See [native token fields, virtual methods and limits](../pets/behavior-traits.md#goal-token-resolution-and-executable-class-labels).

The inspector also offers an opt-in **native default registry** lookup. Its
107-entry order is verified from the actual registration pass, including
four non-exported constructors identified through RTTI. GoalIdle is index 43;
the exported GoalDefendMe is not registered by that pass. Identity registration
preserves native library/class deduplication and append order.
This is a startup snapshot, not a recovered live registry after library loading.
See [startup evidence, APIs and verification](../pets/behavior-traits.md#native-default-registry-snapshot).

The additional **Back Yard registration event** scenario applies its verified
`GoalDistantDogBarking` (20113) registration immediately after defaults.
That event appends index 107; repeats retain it, while earlier registrations
can change the resulting index. This projects one registration call, not the
whole area initializer, scene unloading, goal execution or barking audio.
The [library research](../pets/behavior-traits.md#library-registration-back-yard)
documents the ordinal-import trace and all 13 supplied assets importing RegisterGoal.

The **Native distant-barking goal probe** at **http://127.0.0.1:8000/scripts**
reconstructs that goal's event filter and dispatch as a separate read-only
projection. The registered goal excludes newborns/infants, requires the exact
`DistantDog` event source and Confidence above 75, then performs a strict random
check and copied-trait match. Successful external script patching requests
Metascript plan 53 with parameters `[100000,0,0]`; it does not automatically
advance goal status. The UI's patch checkbox is explicitly synthetic: it does
not load downloaded actions, produce events, play sounds or run autonomous AI.
[Native evidence and remaining timing/loader work](../pets/behavior-traits.md#distant-dog-event-response)
include the corrected primary-area vtable, sequential trait reads, modifier-free
matching, target/priority writes and the real loader's strict 180-tick gate.
Validation passes **202 script groups**, **8262 independent copied-trait matches**
and the existing **3355 range comparisons**, with Edge probe/privacy/mobile and
idle playback checks.

The probe can optionally apply Back Yard's actual **patch gate** before the
simulated load: last-match slot selection, existing-download/removal/flag checks,
strict 180-tick delay, and a second clock sample stored even when loading fails.
Returned state can drive the next projection without losing failed-attempt timing.
The original direct-result mode remains available and no playback is enabled.

**Source blocker:** `_dog_backyard.scp` was not found among the supplied
installation's loose files or compiled resources. The imported Resource bundle
contains 399 libraries and 54 SCP resources; the full installation has 67 SCP
resources, none with that name. Unshield 1.6.2 subsequently integrity-tested and
extracted all 1720 valid InstallShield cabinet files: 418 resource-bearing PE files
contain 67 SCP resources, again without that script or any loose `.scp`.
The extracted Back Yard library and separate loose installer executable match
the installed source hashes. The
[loader trace, inventory limits and repeatable check](../pets/behavior-traits.md#back-yard-patch-gate-and-unavailable-script)
record this explicitly. Native action installation remains unimplemented;
another animation is not substituted for the missing script.

The advanced `.pet`/`.dog`/`.cat` browser editor is part of the
[project requirements and readiness roadmap](../../research/reconstruction-notes.md#reconstruction-history).
Safe, lossless write-back on copies is its prerequisite; the existing read-only
inspectors are not yet a comprehensive pet editor.

### Materialized offspring appearance serialization

Generated adult and kitten appearance uses the recovered `LnZ::Write`
(`46f580..470384`) when no saved text stream exists. It emits the texture list,
numeric and text descriptors, geometry, groups and eyes, omissions, lines,
ball appearance, whiskers, paint, clothing adjustments and fur sections.
Clothing is detached while base geometry is written and reattached afterward.
The temporary version value is restored through the original normal and
exception paths. Original output failures retain their completed prefix and
do not acquire an invented clothing rollback.

The owned output stream uses the original fresh-stream formatting defaults:
signed decimal integers, six significant digits for doubles, legacy
three-digit exponents and LF line endings. Exact binary-to-decimal conversion
retains the CRT's intermediate 17-digit rounding step. Windows CRT comparisons
cover 5,015 binary64 inputs, including halfway neighborhoods, subnormal values,
negative zero and nonfinite spellings. Formatting modes other than the fresh
stream's defaults are outside this writer's interface.

`46f4d0` appends a NUL and the original `AA CC BB 03` sentinel. Existing saved
text streams retain their bytes and bypass regeneration. Raw materialized LnZ
inputs are projected over their actual allocation and interior offset; the
writer does not copy geometry into a replacement owner. Readback tests retain
independent stream owners, and cleanup releases their buffers and automatic
storage. This serializer does not establish natural mate selection or birth.

### External reference work

[PetzA](https://github.com/mnemoli/PetzA) is used as a credited reference,
not installed or executed as part of the browser game. Its
[channel names](https://github.com/mnemoli/PetzA/blob/a8ff750cf4af7b5021542a729599ee7d23ae1824/source/petzaunit.pas)
corroborate the nine Petz brain labels above. Its
[class mappings](https://github.com/mnemoli/PetzA/blob/a8ff750cf4af7b5021542a729599ee7d23ae1824/source/petzclassesunit.pas)
also identify useful targets for future gender and ancestry research.
The repository's [license](https://github.com/mnemoli/PetzA/blob/a8ff750cf4af7b5021542a729599ee7d23ae1824/License.md)
grants permission to use, copy, modify and distribute its software.

Its `petz-common` submodule contains a
[pet-file decoder](https://github.com/thenickdude/petz-common/blob/c456eb5ea36fd62f250e45e47bad6139268fc830/petdecoder.pas)
that separates LoadInfo, miscellaneous state, adult/child LNZ, genome,
family tree and picture data. This is a useful roadmap, not proof that
all of those sections are implemented here. Native instruction evidence
and actual local save bytes remain the checks for this independent reader;
no Delphi implementation or sample saves have been copied into this project.

[LnzLive](https://github.com/tabbzi/LnzLive), inspected at revision
`b14b8771997df606d867bacc17941b48cd344268`, is a complementary **rendering
reference**: an LNZ editor using a custom Godot 3.2 engine, custom shaders,
palette swaps, paintballs and animation resources. Its
[example resources](https://github.com/tabbzi/LnzLive/tree/b14b8771997df606d867bacc17941b48cd344268/resources)
include `jester.lnz`, `scottie.lnz` and other LNZ definitions. These are
anatomical/rendering examples, not complete `.pet` saves; its README explicitly
lists direct `.pet` loading as a planned feature. Its
[developer guide](https://github.com/tabbzi/LnzLive/blob/b14b8771997df606d867bacc17941b48cd344268/docs/DEVELOPMENT.md)
describes the Godot pipeline. It is not a drop-in JavaScript runtime or an
original-game parity oracle. A project-wide implementation reuse license
has not yet been established; third-party dependency licenses do not establish
permission for the whole project. No LnzLive implementation/assets have been
copied into this project.


## Petz II validation before directory rescanning

`native-pet-v2-validation.js` implements the original
`CheckForValidV2Pet` (`4da2e0..4da5f2`). It reads a LoadInfo header, checks the
header checksum and version `0x4d3`, requires an exact `0x81c4`-byte payload
read and verifies its 16-bit byte-sum checksum. Trailing bytes are left unread,
as in the original. Invalid or unreadable input returns -1. A valid file returns
its species value when its breed exists in the live catalog, or 5 when no breed
matches. The validator does not modify the source file.

Before opening the file, the routine captures the clock callback and makes
207 timestamp calls for its legacy local data, even when the file is missing.
The complete native body, read-count gates, file ownership and error cleanup
have source and component coverage.

`native-legacy-breed-name.js` implements `4c28f0..4c326b`: 40 original ANSI
names across four languages map to the ten canonical breed names. Species zero
selects the cat half; every other DWORD selects the dog half. Comparisons use
the live CRT `stricmp` callback in native order, and a match copies the canonical
name in place through its terminating NUL. Subsequent catalog matching remains
case-sensitive, following the original validator.

`native-pet-v2-conversion.js` implements the complete 1,259-byte `4daa10`
payload converter. It preserves the native scalar store order and padding,
converts eight trick rows, assigns nine traits through their native clamping
method, and constructs the history, relationship and adopter owners. Two native
random draws determine the converted sex and scalar values. A 56-byte legacy
appearance block remains attached at PetzInfo `+5bc84` for breed fixup.
The original relationship loader (`594140`) is a no-op; conversion does not
invent relationships absent from that loader.

The `0x4d3` branch in `native-pet-save-deserialization.js` maps the breed name,
looks up the exact live catalog entry, copies its resource path and flags while
preserving the saved `0xc00` bits, then runs conversion. It creates ancestry
from the header GUID, pet name, canonical breed and current adopter. The common
elapsed-history and thumbnail paths follow. Pending appearance suppresses the
15-byte current-format marker read. A missing or invalid thumbnail is accepted
for this legacy version after its bitmap owner is cleaned up, matching the
original branch.

`native-pet-registry-refresh.js` implements `FixUpVersionIIPetz`
(`4daf00..4db136`). For each pending record it constructs the installed breed,
transfers the PetzInfo reference, initializes the breed, captures its portrait
and deletes the temporary actor. Concrete breed initialization, portrait capture
and breed-aware deletion use their existing native implementations. Abstract
Pet/Cat/Dog initialization slots retain the original pure-virtual failure.
Deletion can save the pet, so the refresh retains its 24-byte automatic frame
and captured flags while the durable write is pending. It publishes the updated
flags and version `0xacb0003` only after deletion returns, then rereads the live
registry vectors and count.

Application initialization retains its enclosing automatic frame through this
continuation. Native phase 2 and Shell `+2c` are set before the refresh, as in
the original; the browser's initialized state is published only after the
existing storage task driver finishes it. Synchronous callers receive an owned
continuation if a platform write is reached, with the same eventual cleanup.

Positive fixtures use synthetic Petz II records, with an original Petz 5 DIB
for the valid-thumbnail case. A separate original-resource fixture runs a
synthetic non-runaway Calico through actual breed initialization, portrait
capture, refresh deletion, native saving and fresh readback of the committed
59,341-byte current-format file. The pending appearance owner is freed, and
native Case admission follows an explicit response to the original sex dialog.
The ten fixture world updates occur before this converted pet is admitted.

No authentic Petz II save has yet passed the route. These checks establish
supported conversion execution and ownership, not original phenotype fidelity,
a public-browser legacy import or a sustained converted-pet session. The full
rescan has separate coverage below. Version `0xacb0002` uses the same normalized
StreamOut checksum route as the original current-format reader; synthetic
old-layout fixtures validate its shorter sections, pregnancy owner and
current-format save/readback. This is not an authentic version-2 save audit.

## Foreign adopted-pet rescanning

`native-adopted-pets-directory-update.js` implements the complete
`DirSpyTask::UpdateAdoptedPets` body (`41c510..41d482`). The automatic frame is
`0x5cda4` bytes, including an interior PetzInfo owner at `+0x111c`. Its scalar,
pointer and three LnZ views alias that backing; destruction releases owned
members without freeing the containing frame. Native exception cleanup follows
the original ten-state unwind table.

The rescan compares a file's session WORD or GUID against registered records.
An identity match with the same name stays unchanged. A copied identity under
a different filename receives a fresh GUID, session identity and counter value.
A different identity using an occupied name receives a suffix beginning at 2,
checked against both files and the registry. Dependent offspring follow their
separate original identity and breed paths. Invalid Petz II validation moves a
file to `Invalid Petz II Petz`; a missing installed breed uses
`Petz Missing Breedz`. An initial corrupt-file load instead reports the original
error and skips the entry.

The code has no removal loop for registry records whose files disappeared.
Its count comparison can invoke SaveAdoptedPets and recreate such files. The
rescan awaits conversion, saves, file moves and dialogs before releasing its
frame and posting notifications. Tagged Application message 2143 retains its
own continuation until the rescan finishes and only then acknowledges the live
directory watcher. Notification 2146 uses the original warning dialog.

Original-resource acceptance covers a copy of the saved test male cat (59,150-byte imported
save) and a synthetic Petz II Calico (45,045-byte imported save). Both pass
actual loading, saving, fresh native checksum validation and byte-identical
serialization of genome, both attitudes, relationships and ancestry. The
Calico also builds its breed and a nonblank 108×80 portrait. The fixture's ten
world updates precede import; the imported records are not admitted or updated.
These cases establish composition of the rescan with the native owners, not
sustained imported-pet behavior or authentic Petz II appearance.

## Portrait foreground coverage

Native headshots store the original 24-bit DIB. During a palette-only headshot draw, the browser port reserves a colour absent from the game and breed palettes on the private Ballz surface. It records which pixels the pet writes and restores untouched pixels before exporting the DIB. A pet pixel drawn in the original navy background colour therefore retains foreground coverage. The companion mask has one bit per pixel in top-down order, with the first pixel in bit zero. A 108 × 80 headshot uses 1,080 bytes. Paired headshots shift the mother's coverage and place the newborn's coverage using the same crop and alignment as their RGB images.

The native DIB and its display bitmap share the mask as runtime metadata. The saved DIB contains only its original bytes. Salon garments attach through `Clothing::AddTo` at `429330`. Flat clothing changes the pet’s ball properties and paint, and added clothing extends its model. Both use the existing Ballz palette draw.

A retained Gold or Silver Hoop or coloured Feather uses the Alpo filmstrip draw at `4ac7e0`. When its SPR decoder at `43a970` reaches indexed mode 1 or 4, opaque writes contribute to the same coverage mask as the pet and skipped runs leave it alone. Mode 1 treats index 253 in a literal run as ink. Mode 4 skips that index. Before a direct RGB or blended frame draws, the renderer restores the true backdrop and discards the mask. Other retained sprite classes, custom draw handlers and retained poses using a clipping-effect snapshot also fall back to native RGB. The one-bit mask describes opaque coverage only.

Inspection of the installed toy modules found SPR mode 1 in all 414 non-away frames. Gold and Silver Hoop contained 58 and 59 frames respectively. Purple, Red and Blue Feather contained 97, 103 and 97 frames respectively. The authored retained-hoop headshot regression passed through the native attachment, draw and DIB export paths. The indexed mode 1 and 4 cases preserved backdrop-coloured foreground ink and transparent holes. The mode 3 case blended against the original backdrop and omitted the mask. In all three cases the exported DIB matched the ordinary capture byte for byte.

An asset-free XBallz snapshot exports byte-identical offset crops with and without coverage capture. A separate check writes navy pet ink into an identically coloured backdrop and compares every final surface byte, including padding, against ordinary RGB drawing. The paired headshot check follows both masks through the paired crop, overlay, HBITMAP conversion and save callback. The native partner overlay still skips navy RGB. Its ink contributes to foreground coverage at that location while the DIB keeps the RGB originally chosen by the compositor. The original-resource paired replay stopped in the memory-limited JPEG XL fixture before pet construction, so that run supplied no evidence from a retail headshot.

## Runaway file handling

`native-runaway-pet-command.js` implements `ThisPetIsStillHere`
(`415900..415d9f`) and its dialog procedure (`4157b0..4158f9`). A Case command
first finds the matching session WORD and applies the original runaway
predicate. A missing record or a pet below the threshold permits ordinary
admission. A runaway presents original dialog 180 when the modal guard permits
it, then moves its adopted file into `RunAway Petz`.

An existing destination starts a suffix search at 2 using binary file probes.
Other failures use the original Windows-error detail and two-parameter error
dialog (`401430`); the roster remains intact. Successful movement removes the
matching descriptor and its intrusive reference. Last-row removal keeps the
existing vector allocation; middle removal allocates at the existing capacity,
transfers references and releases the old vector. The operation does not delete
the PetzInfo owner through those references. Allocation failure preserves the
already-reached file and descriptor changes, matching the original ordering.

The browser commits the file move in IndexedDB before exposing the filesystem
change. Quarantine retains the original separate delete-then-move operations,
so a successful destination deletion remains committed if the subsequent move
fails. Component tests cover suspended dialogs, collisions, native failures,
reference ownership and the actual 20-byte notice queue used by both error
overloads. Each notice remains live across a modal response and retains its
untouched bytes when queued; native failures unwind its automatic frame.

The production page passes the real Case command, original notification dialog,
archive move and reload in main-thread and worker runtimes. The 59,148-byte
initial fixture has only its saved runaway trait changed through the native
writer. Its bytes, content ID and timestamps survive the move; reload retains
the archive and an empty adopted registry. This verifies an already-runaway
save's handling, not natural runaway progression. See
[production-page validation](../testing/pet-interaction.md#runaway-command-on-the-production-page).
