# Running the game and managing assets

[Documentation](README.md) | [Project](../README.md) | [Completion plan](completion-plan.md)

## Run on Windows

Requires Python 3.11 or newer (validated here with 3.11.9).
First, with the server stopped, import the supplied installation once:

```powershell
python -m petz.import_assets --game-dir 'D:\Others\Petz 5'
```

Then start from this project directory. No original installation path is needed:

```powershell
.\start.ps1
# Or, if PowerShell script execution is restricted:
python -m petz.server --port 8000
```

Open **http://127.0.0.1:8000** in Microsoft Edge. Keep the terminal running.
Ctrl+C stops the server. It listens on loopback only.

Copy the whole project, **including the complete `assets` folder**, to
another folder or machine with Python 3.11+. Launch it the same way. Generated
game assets are excluded from Git, so a clone alone needs an import or a separate
copy of that folder. `--assets-dir PATH` selects a relocated asset bundle.
Missing, modified or incomplete source assets fail startup explicitly; the
server never falls back to the original installation.

For explicit original-file research only, `--game-dir PATH` (or
`.\start.ps1 -GamePath PATH`) still selects the old read-only installation mode.

## What works

### Asset conversion policy

`.pet`, `.dog` and `.cat` must retain
original-game compatibility, including supported exports back to Petz 5. This
is the delivery requirement; the current partial readers and exporters do not
yet establish complete round-trip compatibility.

Any other asset may be converted to a modern format when it improves loading,
rendering, portability or maintainability. The existing audio and texture
conversions illustrate this policy. Internal engine
representations and platform code may also be modernized. Preserve the original
meaning and observable behavior: frame timing and order, dimensions, origins,
masks/palette semantics where used, script decisions, shared RNG progression
and persistent consequences. Compare conversions against original resources
and add regression checks for the behavior they support.

Keep source provenance and conversion versions with generated assets. Retain
the imported originals separately for verification, without requiring the
browser to consume obsolete container formats or reproduce Windows APIs.
Never overwrite the original installation or silently convert a user's
`.pet`, `.dog` or `.cat` file into an incompatible format.

### Runtime asset location requirement

All assets used by the finished game must live under the project's `assets`
folder. Original installation/installer folders are import and research inputs,
not dependencies of the final deployed server. Imported source data and
browser-ready derivatives must be kept separate, with provenance and conversion
validation. Do not overwrite the original installation.

The default runtime uses only the project bundle:

- `assets/source/Resource`: exact copies of the installation's resource files,
  preserving relative paths and all embedded data (including resources not yet
  implemented by the engine). Existing verified decoders read these copies.
- `assets/source/scp-commands.bin`: command descriptors extracted as data.
  Original file offsets are preserved using zero padding; executable code is
  not retained or run.
- `assets/source/texture-remap.bin`: two native 10-by-10 shade tables, 200 bytes
  of data, extracted only from the verified supplied executable revision.
- `assets/source/palette-resources.bin`: the original `BMP/PALETTE` and
  `OUT/PAL` resources, with fixed source identity and per-payload checksums.
  Only resource data is retained, not executable code.
- `assets/source/state-name-resources.bin`: verified original `STBL/1000`,
  `STBL/2000`, `STBL/3000` and `STBL/4000` data for pet, Mouse and global state
  machines, plus application `RT_STRING` resources, without executable code.
- `assets/source/shell-media-resources.bin`: the three original shell menu
  `RT_BITMAP` resources, with source identity and per-resource checksums.
- `assets/source/application-icon-resources.bin`: original application icon
  group 100 and its two image resources, with source and payload validation.
- `assets/source/application-ui-resources.bin`: original menu 120,
  accelerator table 125 and bitmap 507, with source and payload validation.
- `assets/source/application-splash-resources.bin`: original splash bitmaps
  501/502/503, dialog 174 and the three quote text files.
- `assets/native-splash-fonts.json`: nine converted splash font profiles,
  rendered in the browser without runtime Windows font services.
- `assets/source/manifest.json`: import version, per-file sizes, SHA-256 checksums,
  relative provenance and source-executable checksum for the descriptors.
- `assets/audio`: separate browser-ready PCM WAVs and their conversion manifest.
- `assets/textures`: original and normal-circle palette-remapped PNG swatches,
  with their conversion/provenance manifest.

Models, animations, scene images, scripts, palettes and sound-ID lookup all read
the copied containers. They do not require the original directories. Other
browser-ready conversions should be added alongside `audio` and `textures`, not overwrite
`source`. Preserving a resource does not mean its engine feature is implemented.

### Original cursor resources

Asset import also preserves the 98 original cursor groups, masks and hotspots as
verified resource data under `assets/source`. It does not retain executable
sections. Runtime cursor loading uses only this project-local data; missing or
modified cursor resources fail explicitly, without reading the installation.

To add cursors to an existing bundle without recopying other resources or
reconverting audio/textures, stop the server and run from the project directory:

```powershell
.\.venv\Scripts\python.exe -m petz.import_assets --game-dir 'D:\Others\Petz 5' --cursors-only
```

Restart normally afterward. `/api/ui/cursor` exposes the verified manifest and
`/api/ui/cursor/<frame>` serves each decoded PNG. The browser preloads these
images and uses the original hotspot coordinates for native cursor commands.
This resource delivery does not imply that the main game's native input/world
bootstrap is complete; see [game runtime](game-runtime.md#native-shell-and-actor-update-ownership).

### Original application icon

Full imports preserve application icon group 100 and its two images as verified
resource data. To add them to an existing bundle, stop the server and run:

```powershell
.\.venv\Scripts\python.exe -m petz.import_assets --game-dir 'D:\Others\Petz 5' --application-icon-only
```

`/api/native-application-icon-sources` serves only this fixed resource set.
The browser validates the source and payload hashes, creates the shared native
icon owner, and preserves the original image and transparency mask. Missing or
modified resources fail explicitly. This conversion does not recopy other
resources or reconvert audio and textures.

Full imports also preserve application menu 120, accelerator table 125 and
bitmap 507. To add this fixed UI resource set to an existing bundle:

```powershell
.\.venv\Scripts\python.exe -m petz.import_assets --game-dir 'D:\Others\Petz 5' --application-ui-only
```

`/api/native-application-ui-sources` serves the verified resource payloads.
The browser menu, accelerator and monochrome-bitmap owners read those original
bytes; native menu command execution remains part of application integration.

Full imports also preserve the splash graphics, dialog and quote files. To add
this fixed resource set to an existing bundle:

```powershell
.\.venv\Scripts\python.exe -m petz.import_assets --game-dir 'D:\Others\Petz 5' --application-splash-only
```

`/api/native-application-splash-sources` serves those verified payloads;
`/api/native-application-splash-fonts` reads the converted font packet. The
browser splash renders the original mode bitmap and quote/progress updates.

### Original application palette

Full imports include the original application palette resources. To upgrade
an existing version-2 bundle without recopying resources or reconverting audio
and textures, stop its server and run:

```powershell
.\.venv\Scripts\python.exe -m petz.import_assets --game-dir 'D:\Others\Petz 5' --palette-only
```

`/api/native-palette-sources` serves only these two verified resources, with no
query parameters or caller-selected paths. The browser validates their original
identities, lengths and hashes before exposing synchronous source access.
An older bundle without these resources produces an explicit upgrade error;
there is no fallback to the installation or an arbitrary breed palette.
Native palette/table routines still require explicit platform palette/DC and
memory services; resource availability does not complete the main-game bootstrap.

### Original startup state names

Full imports include all four original state-name tables. To add them to an existing
bundle without other resource or media conversions, stop its server and run:

```powershell
.\.venv\Scripts\python.exe -m petz.import_assets --game-dir 'D:\Others\Petz 5' --state-names-only
```

`/api/native-state-name-sources` serves the fixed, verified resources. It accepts
no query parameters or caller-selected paths. Browser acquisition verifies source
identity, lengths and hashes before supplying synchronous resource lookup and
owned resource leases to the native numeric-ID/XMemory loader. State-name loading
and index construction are recovered; the application's owning actor and memory
host remain integration work. Version 3 adds the Mouse tables; versions 1/2
remain readable. Requesting missing state-name data produces an explicit upgrade
error.

### Original shell menu bitmaps

Full imports include the three original menu bitmaps. To add them to an existing
bundle, stop its server and run:

```powershell
.\.venv\Scripts\python.exe -m petz.import_assets --game-dir 'D:\Others\Petz 5' --shell-media-only
```

This imports 702 bytes of bitmap resource data plus the provenance header,
preserving the rest of the bundle and its manifest entries. The fixed
`/api/native-shell-media-sources` endpoint serves these resources from the
imported bundle. Browser acquisition verifies the original executable identity
and each bitmap's length and hash. Missing or modified resources fail explicitly.

Import verifies/reuses identical files and repairs changed files. Individual
writes and manifest publication are atomic; rerun after an interrupted import.
Never import while a server is using that bundle. An `.importing` marker blocks
new server starts and concurrent full imports. After a forced process termination,
remove a stale marker only after confirming the importer is no longer running.
Extra destination resource files are reported, not silently deleted.
Startup verifies every source payload against the manifest.

The supplied installation produced **531 resource files plus two metadata
files**, **4,364 PCM WAVs**, and **285 texture PNGs** (about **526 MiB** of
payloads in total).
Every copied resource checksum matched its source. Project-only validation,
with filesystem reads outside the asset folder denied, covered all 32 breeds,
16 scenes, 938 animations / 29,497 frames, 34 SCP resources / 16,021 scripts,
and breed-specific sound lookup. Browser regression tests also pass using the
default project-local server. This verifies asset independence, not a complete
reimplementation of the game.

The current source manifest is version 2. Re-run the importer with the server
stopped to upgrade a version-1 bundle; matching resources/audio are reused.
Texture-table extraction rejects unverified executable revisions rather than
using guessed offsets. No Windows executable is needed after import.

### Converted native fonts

The native Adoption scene tests use converted glyphs and measurements from the
original Windows font requests. Convert the four original sizes and four
weight/italic combinations on Windows:

```powershell
.\.venv\Scripts\python.exe -m petz.native_font_resources --full --output assets/native-fonts.json
```

The converter records the fonts Windows actually selects, the ANSI code page,
glyph extents and the measured color-dependent smoothing table. It reads
installed fonts and writes data; it does not copy system font files. Omitting
`--full` converts only the two bold profiles currently reached by Adoption labels.
Additional native negative-size requests require an explicit `--negative-size`.

Keep `native-fonts.json` with the asset bundle. `/api/native-font-resources`
serves this fixed file without query parameters or runtime Windows calls;
`--assets-dir` selects its bundle directory along with the other assets. The
main application still needs native runtime integration. Complex text shaping,
tabs, mnemonic underlines and indexed text drawing remain explicit dependencies.
