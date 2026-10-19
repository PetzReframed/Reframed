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

### Runtime asset location requirement

All assets used by the finished game must live under the project's `assets`
folder. Original installation/installer folders are import and research inputs,
not dependencies of the final deployed server. Imported source data and
browser-ready derivatives must be kept separate, with provenance and conversion
validation. Do not overwrite the original installation.

The default runtime now uses only the project bundle:

- `assets/source/Resource`: exact copies of the installation's resource files,
  preserving relative paths and all embedded data (including resources not yet
  implemented by the engine). Existing verified decoders read these copies.
- `assets/source/scp-commands.bin`: command descriptors extracted as data.
  Original file offsets are preserved using zero padding; executable code is
  not retained or run.
- `assets/source/texture-remap.bin`: two native 10-by-10 shade tables, 200 bytes
  of data, extracted only from the verified supplied executable revision.
- `assets/source/manifest.json`: import version, per-file sizes, SHA-256 checksums,
  relative provenance and source-executable checksum for the descriptors.
- `assets/audio`: separate browser-ready PCM WAVs and their conversion manifest.
- `assets/textures`: original and normal-circle palette-remapped PNG swatches,
  with their conversion/provenance manifest.

Models, animations, scene images, scripts, palettes and sound-ID lookup all read
the copied containers. They do not require the original directories. Other
browser-ready conversions should be added alongside `audio` and `textures`, not overwrite
`source`. Preserving a resource does not mean its engine feature is implemented.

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

