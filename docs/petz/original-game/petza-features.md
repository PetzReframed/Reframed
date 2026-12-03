# PetzA feature review

[Documentation](../../README.md) | [Original game](README.md)

## Evidence and scope

This review uses static inspection of the supplied `PetzA2.2.5.exe`
and primary author documentation. The installer was not executed or installed;
no extracted code was executed. The 1,413,022-byte file has SHA-256
`a36de6eef02ebbc62d6efd0725ff0e773106813cc53a70ae9db9942e7c27a005`.
Its PE32 metadata identifies Sherlock Software and PetzA Setup; embedded strings
identify the Inno Setup 5.2 loader. FileVersion is blank. The installed trusted
7-Zip could not open this Inno archive, so its compressed payload was not
inspected. The filename is not independent proof of its internal version or
identity with an author release. Local metadata and strings are retained under
`local/petza-static-review/`; no executable or extracted asset is stored here.

The author's [feature page](https://www.sherlocksoftware.org/page.php?id=6),
[revision history](https://www.sherlocksoftware.org/page.php?id=30) and
[download page](https://www.sherlocksoftware.org/page.php?id=7) establish the
published feature/version claims below. The current [PetzA source repository](https://github.com/mnemoli/PetzA)
(the maintained fork, see [references](../../research/references.md#petza)) provides additional
implementation material, but current source is not proof of the exact supplied
installer payload.

## Features and browser equivalents

| Author-documented feature | Reframed overlap and candidate scope |
| --- | --- |
| More pets out simultaneously | Cheat Options selects 2 up to the deployment's cap (`PETZ_MAX_PETS_CAP`, 2–100, default 100) for the next page launch, overriding the deployment default. Existing native Case slots and paging supply admission. Both runtimes pass capacity 2→4→2 with three live pets at four and the saved roster retained, and 20 pets out under a cap of 40. |
| Family-tree trimming | Candidate protected-copy editing only, with backups and explicit ancestry-loss semantics. No automatic cleanup is proposed. |
| Instant mating, growth and editable age/condition | Substantial overlap: `browser-cheat-pets.js` already implements love/pregnancy controls, growth/age, needs and traits. Audit exact semantics before adding controls. |
| Petz 5 litter-size selection | The cheat service's Make pregnant action takes a litter size of 1–4 before conception (no window control sends it; see [the Tools menu](../interface/tools-menu.md#cheat-options)). Existing pregnancies cannot be resized; the original four-owner bound is preserved. Tools > Breed makes a chosen number of kids without a pregnancy. |
| Sex change and neuter/unneuter | Already represented by swap-sex and spay/unspay controls. |
| Game-speed control | Already present in the browser runtime; no duplicate control needed. |
| Named profiles | Candidate player-facing selection with isolated pets, room state, options and related files; a storage namespace parameter alone is not a complete profile feature. |
| GIF and PNG camera pictures | Implemented: General Options offers BMP (Original), GIF and PNG. Native capture, save/autosave numbering, durable files and backups retain their existing route; encoding follows the selected extension. Both runtimes pass the focused format workflow. |
| Smaller-screen support and Petz 5 weather persistence correction | Compare with browser viewport/settings behavior; desktop executable patches are not browser implementation requirements. |
| Palette swaps for pets (in the current source, Petz 4 only; not on the 2008 feature page) | Implemented for players' breed files: a breed whose adult LNZ names a palette is drawn with the player's palette bitmap of that name. See [Breed palettes](#breed-palettes). |
| Name tags above pets' heads ("Draw name tags on pets", off by default; not on the 2008 feature page) | Implemented in both games as an option that is off by default, with the port's own look. See [Name tags](#name-tags). |
| Babyz scenes/diaper controls and old Windows audio fixes | Outside the Petz 5 browser feature scope. Do not transplant DLL injection, executable replacement or legacy Windows patches. |

These feature categories come from the author's feature page; they are not
claims that the local installer payload was recovered. Reframed controls have the bounded browser acceptance described below; other
overlap entries are source observations rather than repeated acceptance checks.

The extra-slot implementation is `native-case-slots.js`, wired by
`browser-native-application.js`; config validation is in `ui-availability.js`.
Case arrows expose the slots. The browser preference supplies the selected
capacity when the next page creates its runtime; it never resizes a live Case.
See [runtime limits and existing acceptance](../engine/README.md) and
[deployment settings](../../setup/deployment-settings.md). The original startup restoration
rules, eight-ID playpen save bound, two preview slots and suppression of scene
hosts above two pets remain; max-4 coverage is not a ten-pet stress claim.
The litter selector in `browser-cheat-panel.js` passes an optional count into
native conception before unborn allocation. Natural remains the default, and
existing finish/stop/advance controls retain their original behavior.

## Version attribution

The author's revision history attributes profiles to 2.1.0, GIF output
to 2.2.0, and PNG output to 2.2.2. Version 2.2.3 corrected litter-size selection
to the native maximum of four. Version 2.2.4 guarded excessively young ages.
Version 2.2.5 removed the Petz 5 screen-resolution check. The Petz 5
weather-settings persistence fix is attributed to 2.0.1. These attributions describe
author releases, not independently authenticated contents of the supplied file.

## Implemented additions

Cheat Options exposes a browser preference for two simultaneous pets up to the
deployment's cap (`PETZ_MAX_PETS_CAP`, default and maximum 100).
Save pets, Close game and reload the page to apply a different capacity. Changing
this preference preserves current owners and does not autosave or remove pets.
`PETZ_MAX_PETS` supplies the starting limit (normally 50), and a preference above a lowered cap gives the
cap. Unavailable browser storage leaves that default active and cannot claim a
saved preference.

The cheat service's Make pregnant action takes no litter size (the natural
one) or an explicit count from one to four. The Cheat Options window has no
control for it; the browser checks send it. The count is
captured and validated before conception, and the original count draw is still
consumed. Existing pregnancies cannot be resized. Love and natural mating retain
their existing behavior. Native resource tests cover all four selected sizes and
save/readback, including exact default-path bytes and random-call parity.

Actual Edge main-thread and worker checks pass capacity 2→4→2, public admission
of three pets, selected four-offspring conception, native durable readback and
reloading without losing the pregnancy or roster. Each run completes four
zero-owner Close checks with unchanged sources. This is not ten-pet stress or
birth/delivery coverage. See [Cheat Options](../../interface/README.md) and
[the browser regression](../testing/cheats.md#cheat-options).
Named profiles remain a future candidate.

### Breed palettes

PetzA's source has a feature the author's 2008 feature page predates: palette
swaps. In [`petzaunit.pas`](https://github.com/mnemoli/PetzA/blob/a8ff750cf4af7b5021542a729599ee7d23ae1824/source/petzaunit.pas) the hooks are installed only for
Petz 4 (`(enablepalettes) and (cpetzver = pvpetz4)`), at Petz 4 addresses, so the
source says nothing about Petz 5. From the source at that revision:

- [`paletteswapunit.pas`](https://github.com/mnemoli/PetzA/blob/a8ff750cf4af7b5021542a729599ee7d23ae1824/source/paletteswapunit.pas) lists every `*.bmp` under
  `resource/palettes` (sub-folders included, at most 255 files), names each by its
  file name without the ending, and takes the 256 palette entries of the bitmap;
  the picture is not read. A file named `petz` is set apart.
- `myloadlnz` reads, from the LNZ loaded for a pet's ballz, the section
  `[Palette]` and its next line, and looks that name up exactly. A name that is
  not among the files leaves the pet with the game's palette. Without the section
  the "Default palette" setting applies, if set.
- Drawing keeps a palette number per pixel on a second 8-bit surface (filmstrips
  always 0) and resolves it when the frame is copied (`mycopy8bit`), so pets with
  different palettes are right beside each other. `mysnapshot` swaps the game's
  palette table for pet pictures. `mystreamoutlnz` writes the section into an
  adopted pet's LNZ.
- "Unlock palette" (`mycreatepalette`) loads the game's palette without the
  Windows colours, from `resource/palettes/petz.bmp` when that file exists.
- The settings form ([`frmsettingsunit.dfm`](https://github.com/mnemoli/PetzA/blob/a8ff750cf4af7b5021542a729599ee7d23ae1824/source/frmsettingsunit.dfm)) has
  "Enable palette swaps", "Unlock palette" and "Default palette".

A community breed distributed with a palette bitmap agrees with this: it is a
Petz 4 breed file whose only changed resource is its adult LNZ, which begins with
`[Palette]` and a name, and its instructions ask for "Enable palette swaps" and
the bitmap in `Resource/palettes`.

Reframed implements the visible contract for players' breed files: the section
and name in the breed's adult LNZ, the bitmap's colour table, an exact name
match, the game's palette when the file is missing, each pet drawn with its own
palette. It reads the name from the breed file rather than from each pet, has no
switch of its own and none of the global options. What it does and how it was
checked is in [file storage](../interface/file-storage.md#players-breed-files); both runtimes
pass the browser check, and the community breed was shown with and without its
palette in a scratch run. No Delphi code was copied; the fork's
[licence](https://github.com/mnemoli/PetzA/blob/a8ff750cf4af7b5021542a729599ee7d23ae1824/License.md) permits reuse.

### Name tags

The port has PetzA's "Draw name tags on pets" in both
games. What was known of it for this work: it is a check
box of PetzA's settings, off by default, and PetzA's changelog describes it as
name tags floating above Petz heads. Nothing else of it was read: not its
drawing code, its font, colours, placement or which pets it tags. No PetzA code
was copied or opened for this feature, and no network was used.

Reframed therefore implements the visible idea, with every detail its own:

- The look is the port's choice: the name in white bold letters with a dark
  outline, no box, a few pixels above the top of the head. Whether PetzA's
  tags look like this is not known.
- Petz 5: Options > General Options > Gameplay > **Draw name tags on petz**; Oddballz:
  Options > General Options > **Draw name tags on Oddballz**. Both off by default and kept per
  browser. One module draws both
  (`web/shared/browser-name-tags.js`); what each game gives it is in
  [game interface](../../interface/README.md) (General Options) and
  [Oddballz](../../oddballz/playpen-and-creature-drawing.md#draw-name-tags-on-oddballz).
- The tags are drawn over the game by the page, never into the game's picture,
  so the game's pixels, saves and seeded runs are the same with the option on
  or off.
- Each game's photo window has a **Name tags** box (unticked at first) that
  puts the tags into a photo. Whether PetzA's tags appear in its photos is not
  known.

Verification limit: node tests only; neither game's tags were
looked at in a browser when this was written, and nothing was compared with a
running PetzA.

### Camera picture format

The [settings source](https://github.com/mnemoli/PetzA/blob/a8ff750cf4af7b5021542a729599ee7d23ae1824/source/frmsettingsunit.dfm)
and [camera implementation](https://github.com/mnemoli/PetzA/blob/a8ff750cf4af7b5021542a729599ee7d23ae1824/source/petzaunit.pas)
of the current PetzA repository show two camera settings: a picture format of
Bitmap (Petz Default), GIF or PNG, and a "Transparent photos (gif/png)" check
box. They persist `CameraFormat` and `TransparentPhotos`, select the save
filter/default extension and change the autosave suffix. No zoom, angle or
quality control was found in that settings source. This is source evidence, not
authentication of the supplied installer payload; no executable was run.

Reframed offers those three formats as **Format** in the Case camera's Petz
Photo dialog ([game interface](../interface/petz-photo.md#petz-photo-the-case-camera)); General
Options has no format control. BMP remains byte
identical; PNG retains true RGB. GIF is exact for up to 256 unique colours and
uses deterministic palette quantization for wider-colour pictures. This is not
byte parity with PetzA's dithering/quantization implementation. Both formats are
single, opaque pictures. Public Space-camera checks pass in WORKER and MAIN,
including General Cancel/OK, manual saves, PNG autosave, exact durable bytes,
preference restoration and native cleanup. The shared postcard writer uses the
same format choice, but these new browser runs did not exercise Postcards.
See [camera format acceptance](../testing/petz-photo.md#camera-picture-formats).
