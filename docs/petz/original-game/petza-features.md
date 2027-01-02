# PetzA feature review

[Documentation](../../README.md) | [Original game](README.md)

This guide lists what PetzA adds to Petz 4 and where to find the equivalent controls in Petz Reframed. It identifies missing features and distinguishes the maintained fork from the original releases.

## What the PetzA fork adds to Petz 4

The [PetzA fork](https://github.com/mnemoli/PetzA/tree/a8ff750cf4af7b5021542a729599ee7d23ae1824) targets English Petz 4.2. This comparison covers the player commands, settings, file extensions and fixes in revision `a8ff750c`. It combines the [original feature list](https://www.sherlocksoftware.org/page.php?id=6), the [fork's feature notes](https://ratshack.neocities.org/text/petz/petzutils#petza), the [settings form](https://github.com/mnemoli/PetzA/blob/a8ff750cf4af7b5021542a729599ee7d23ae1824/source/frmsettingsunit.dfm#L79-L269) and the [code that enables each setting](https://github.com/mnemoli/PetzA/blob/a8ff750cf4af7b5021542a729599ee7d23ae1824/source/frmsettingsunit.pas#L99-L180).

**Available** means Reframed offers the same player action. **Partial** means a limit or a different workflow matters. **Missing** means no corresponding player control or file support was found. **Unverified** marks a source question. These are static comparisons with the Petz 5 port. No PetzA binary was run. These findings do not establish browser acceptance or the exact contents of an installer.

### Breed palettes

Open [Options > Hex Options](../../../web/content/help/hex-options.md) for shared palette and breeding controls. In File > File Manager > Petz, select a pet to override the palette settings or enable textured irises and transparency. The eyelid gene rule stays global. [Palette swaps and item outline/system color preservation start enabled](../../../web/petz/browser-hex-options.js). Add a palette bitmap in File > File Manager > Palettes and restart the game to load it. The name in the adult pet or breed definition must match the file name without the extension, including case.

The fork changes [iris drawing and eyelid genes](https://github.com/mnemoli/PetzA/blob/a8ff750cf4af7b5021542a729599ee7d23ae1824/source/petzaunit.pas#L1025-L1096), [drawing and paintball parsing](https://github.com/mnemoli/PetzA/blob/a8ff750cf4af7b5021542a729599ee7d23ae1824/source/petzaunit.pas#L1196-L1505), [LNZ loading and saving](https://github.com/mnemoli/PetzA/blob/a8ff750cf4af7b5021542a729599ee7d23ae1824/source/petzaunit.pas#L2209-L2382) and [palette handling](https://github.com/mnemoli/PetzA/blob/a8ff750cf4af7b5021542a729599ee7d23ae1824/source/petzaunit.pas#L3080-L3125). Its [palette loader](https://github.com/mnemoli/PetzA/blob/a8ff750cf4af7b5021542a729599ee7d23ae1824/source/paletteswapunit.pas) reads bitmap colour tables.

| Petz 4 addition | Reframed |
| --- | --- |
| Enable palette swaps and display several pet palettes together | **Available.** Enable Palette Swaps lets [breed palettes](../../../web/petz/native-pet-palettes.js) use 256 colours from a named bitmap alongside other pets. |
| Read each pet's own `[Palette]` and save an explicit choice when adopting, excluding the fallback | **Partial.** The [palette lookup](../../../web/petz/native-pet-palettes.js) reads the pet's adult LNZ and the [breed reader](../../../web/petz/custom-breed-file.js) supplies the breed choice. Adoption does not write a new `[Palette]` section to the pet file. |
| Use a default palette when the LNZ omits the section | **Available.** Choose Default Palette in Hex Options. The pet's choice takes precedence over the breed's. Only a pet with neither declaration gets the default. An unknown name falls back to the base pet colours. |
| Unlock palette entries normally reserved by Windows and optionally replace the base palette with `petz.bmp` | **Partial.** Unlock Palette uses `petz.bmp` for default pet colours even with swaps off. The browser has no Windows palette restrictions. This does not replace every room and interface colour. |
| Preserve different pets' colours in photos and portraits | **Unverified.** Reframed draws pets on true-colour surfaces. Capture, stored portraits and imported pictures are separate paths. |
| Apply an iris ball's own texture as the eye is drawn | **Available.** Textured Irises applies the selected texture during [iris drawing](../../../web/petz/native-ballz-iris.js). |
| Leave the pixel underneath visible for index 253 on balls, textures, paintballs, outlines and lines | **Available.** Enable Transparency makes index 253 transparent. The camera has a separate background option. |
| Change the interpretation of two genetic eyelid colours from 30 to 115 and 91 to 45, including existing carriers | **Available.** Use Alternate Eyelid Gene Colors leaves the saved genes intact. See the fork's [warning about genes](https://github.com/mnemoli/PetzA/blob/a8ff750cf4af7b5021542a729599ee7d23ae1824/source/frmsettingsunit.pas#L74-L85) and the port's [genome tables](../../../web/petz/native-genome-phenotypes.js). |
| Select a texture quadrant according to viewing direction using a second value in `[No Texture Rotate]` | **Partial.** The [Petz 5 reader](../../../web/petz/native-lnz-loading.js) understands a list of ball indices or `-1` for all. It lacks the fork's directional flag. The fork reads the extra data through its palette hooks. |
| Repair an undefined direction for a paintball at `0,0,0` | **Available.** The [paintball parser](../../../web/petz/native-lnz-lines-paint.js) preserves authored `0, 0, 0` directions and [paint offset preparation](../../../web/petz/native-ballz-paint.js) centers unprojected markings on the parent ball ([port fix](../engine/bugs/port/zero-direction-paintballs.md)). |
| Set custom toy properties such as colour and flavour from [numbered ADJECTIVES text resources](https://github.com/mnemoli/PetzA/blob/a8ff750cf4af7b5021542a729599ee7d23ae1824/source/petzaunit.pas#L1100-L1169), with fixed, ranged or random values | **Missing.** No equivalent resource reader was found. |

The fork scans subfolders of `Resource/Palettes` for up to 255 bitmaps. It tracks a palette number for each pixel and resolves the colour when copying the frame. Reframed changes the lookup table while drawing a pet on a true-colour surface. See [player breed files](../interface/file-storage.md#players-breed-files) for import limits and earlier checks of breed palettes. Those checks do not cover all appearance and breeding settings.

### Pets, breeding and care

The fork has [commands for individual pets](https://github.com/mnemoli/PetzA/blob/a8ff750cf4af7b5021542a729599ee7d23ae1824/source/petzaunit.pas#L3264-L3374), [commands for the whole group](https://github.com/mnemoli/PetzA/blob/a8ff750cf4af7b5021542a729599ee7d23ae1824/source/petzaunit.pas#L3775-L3821) and [growth and mating routines](https://github.com/mnemoli/PetzA/blob/a8ff750cf4af7b5021542a729599ee7d23ae1824/source/petzaunit.pas#L3181-L3263). Reframed separates the [Pet Manager and Cheat Options controls](../../../web/petz/browser-cheat-panel.js), [cheat actions](../../../web/petz/browser-cheat-pets.js) and [Breed tool](../interface/tools-menu.md).

| Petz 4 addition | Reframed |
| --- | --- |
| Remove the limit on pets out together | **Partial.** General Options can raise the [Case limit](../../../web/petz/native-case-slots.js) up to the deployment cap of at most 100 after reloading. |
| Send a particular pet to the door or send all at once | **Available.** Use the Case door for one pet and Options > Put All Petz Away for the group. |
| Stop pets coming to the door on their own | **Partial.** [Petz Door Locked](../interface/options-windows.md) affects door interactions. Exact equivalence to the fork's separate arrival switch is unverified. |
| Show names over pets | **Available.** [Name tags](../../../web/petz/browser-pet-name-tags.js) are optional. Photos have a separate choice. |
| Adjust game speed | **Available.** See the [speed control](../../../web/petz/browser-game-speed-control.js). |
| Adjust a pet's brain sliders | **Partial.** Pet Manager edits age, energy, fullness, fatness, sickness, catnip, fleas, breeding drive, neglect and personality traits. The precise slider set and ranges can differ. |
| Global brain sliders and keeping slider windows on top | **Missing.** The editor for needs works on a selected pet. |
| Change sex and neuter or reverse neutering | **Available** in Pet Manager. |
| Give a pet the nonbinary value 255 and show it on its profile | **Missing.** The port offers a binary swap. The fork supplies a [profile label](https://github.com/mnemoli/PetzA/blob/a8ff750cf4af7b5021542a729599ee7d23ae1824/source/petzaunit.pas#L1572-L1590). |
| Trim an existing pet's family tree to reduce file size | **Partial.** Breed trims a new child's ancestry only. No [existing-pet trimmer](https://github.com/mnemoli/PetzA/blob/a8ff750cf4af7b5021542a729599ee7d23ae1824/source/petzaunit.pas#L329-L380) was found. |
| Mate a chosen pair immediately | **Partial.** Breed creates offspring directly. The service can start a pregnancy, but there is no player button to force conception. |
| Batch breed a chosen number of adults and remember the batch size | **Partial.** [Breed](../../../web/petz/browser-breed-panel.js) remembers choices and makes 1–10 children. Choose age 100 and Out in the room for adults. It also supports other ages, put-away parents and saving children in the Case. |
| Make pregnancies due immediately by default | **Partial.** Finish Current Pregnancy works on one pregnancy. No persistent instant-birth rule was found. |
| Hide the heart during mating | **Missing.** No independent visual switch was found. |
| Grow all dependent babies to adulthood together | **Partial.** Pet Manager offers Grow Up for a selected pet. |
| Set all pets out to age 12 or 100 at once | **Missing.** Set Age is individual. Breed's age setting affects the new children. |
| Disable neglect for missed days | **Partial.** [Neglect protection](../../../web/petz/native-neglect-protection.js) can discount time put away or offline independently. Reset Neglect clears existing neglect for one pet. |
| Preview Adoption Center pets as adults | **Missing.** The fork [sets their age to 100 on arrival](https://github.com/mnemoli/PetzA/blob/a8ff750cf4af7b5021542a729599ee7d23ae1824/source/petzaunit.pas#L925-L941). |
| Bring the last Adoption Center selection back with Alt+D | **Unverified for Petz 4.** The [reload command](https://github.com/mnemoli/PetzA/blob/a8ff750cf4af7b5021542a729599ee7d23ae1824/source/petzaunit.pas#L979-L1004) depends on the game's adoption hooks. No matching Reframed shortcut was found. |

### Photos, profiles and rooms

The fork changes [camera output and file names](https://github.com/mnemoli/PetzA/blob/a8ff750cf4af7b5021542a729599ee7d23ae1824/source/petzaunit.pas#L1592-L1772), [Adoption Center photos, reactions and window size](https://github.com/mnemoli/PetzA/blob/a8ff750cf4af7b5021542a729599ee7d23ae1824/source/petzaunit.pas#L2688-L2824), [profile defaults](https://github.com/mnemoli/PetzA/blob/a8ff750cf4af7b5021542a729599ee7d23ae1824/source/petzaunit.pas#L2169-L2191) and the [Playscene Editor](https://github.com/mnemoli/PetzA/blob/a8ff750cf4af7b5021542a729599ee7d23ae1824/source/petzaunit.pas#L3638-L3755).

| Petz 4 addition | Reframed |
| --- | --- |
| Choose BMP, GIF or PNG for camera files | **Partial.** [Petz Photo](../interface/petz-photo.md) stores lossless JPEG XL. The Picture Gallery offers these formats on download. |
| Remove the background automatically for GIF and PNG photos | **Partial.** The [Transparent option](../../../web/shared/browser-photo-options.js) preserves alpha in JPEG XL and PNG. [Gallery downloads](../../interface/picture-gallery.md) flatten GIF and BMP onto white. |
| Include pet names, a timestamp and a sequence number in photo names | **Partial.** The [gallery](../../../web/shared/browser-picture-gallery.js) adds the pictured pets' names to titles and downloads. Stored names use `petz<n>.jxl` without a timestamp. |
| Stop pets reacting to the camera | **Missing.** [Camera events](../../../web/petz/native-pet-event-dispatch.js) still reach the pets. |
| Take photos in the Adoption Center | **Missing.** The [camera dialog](../../../web/petz/native-photo-dialog.js) explicitly refuses there. |
| Organize separate collections of pets in named player profiles | **Missing.** [Backup and restore](../../../web/petz/browser-player-backup.js) can move data, but there is no profile switcher. |
| Automatically write a default comment and adopter name for adopted and newborn pets | **Partial.** Adoption takes a name and [Petz Profile](../../../web/petz/native-petz-profile.js) edits an individual record. No shared template was found. |
| Set the clothes closet to one of three scrolling speeds | **Missing.** The [closet](../../../web/petz/native-clothes-closet.js) has no dedicated speed setting. |
| Support 1920 × 1080 custom playscenes, resize the window to match the scene and adjust horizons and background alignment | **Partial.** Widescreen playrooms apply to selected rooms. The [editor backdrop](../../../web/petz/native-editor-backdrop.js) still uses 1024 × 768. |
| Refresh the Pick A Pet menu when a portrait changes to avoid a large white menu | **Different platform.** The fork patches [Windows headshot and menu handling](https://github.com/mnemoli/PetzA/blob/a8ff750cf4af7b5021542a729599ee7d23ae1824/source/petzaunit.pas#L1170-L1195). Browser menus do not use that Windows cache. |
| Bypass the wrong-version warning for modified executables | **Different platform.** The fork's author describes the bypass. Browser play requires no installed game executable. |
| Restore dismissed PetzA warnings and open the plugin's help and About windows | **Different platform.** Reframed has its own Help and About windows. There are no plugin dialogs to reset. |

The [menu construction](https://github.com/mnemoli/PetzA/blob/a8ff750cf4af7b5021542a729599ee7d23ae1824/source/petzaunit.pas#L3769-L3821) reserves the litter-size command and Nursery shortcut for Petz 5. A batch count in Petz 4 controls repeated breeding. The weather and resolution fixes for Petz 5, Babyz navigation and diaper controls, and older games' sound fixes are outside this comparison. The [Pick A Pet filter hooks](https://github.com/mnemoli/PetzA/blob/a8ff750cf4af7b5021542a729599ee7d23ae1824/source/petzaunit.pas#L3003-L3011) are commented out. The fork author's separate backup, thumbnail and Pet Workshop utilities are independent downloads.

### Name tags

In Petz Reframed, choose Options > General Options > Gameplay > **Draw name tags on petz**. In Oddballz, choose Options > General Options > **Draw name tags on Oddballz**. Both start off and are saved per browser. The [shared drawing code](../../../web/shared/browser-name-tags.js) places bold white lettering with a dark outline above each head. The page draws the text over the game, leaving its pixels and saves unchanged. Each camera has a separate **Name tags** box. These details were not compared with a running PetzA.

## Version attribution

The original [revision history](https://www.sherlocksoftware.org/page.php?id=30) attributes profiles to 2.1.0, GIF output
to 2.2.0, and PNG output to 2.2.2. Version 2.2.3 corrected litter-size selection
to the native maximum of four. Version 2.2.4 guarded excessively young ages.
Version 2.2.5 removed the Petz 5 screen-resolution check. The Petz 5
weather-settings persistence fix is attributed to 2.0.1. These attributions describe
author releases, independently of the maintained fork.

### Installer evidence

Static inspection of `PetzA2.2.5.exe` identified the installer without running it. The 1,413,022-byte file has SHA-256
`a36de6eef02ebbc62d6efd0725ff0e773106813cc53a70ae9db9942e7c27a005`.
Its PE32 metadata identifies Sherlock Software and PetzA Setup. Embedded strings identify the Inno Setup 5.2 loader. FileVersion is blank. 7-Zip could not open this Inno archive. Its compressed payload remains unverified. The filename is not independent proof of its internal version or
identity with an author release. The [original download page](https://www.sherlocksoftware.org/page.php?id=7) describes the published release.

## Limits of earlier browser checks

The [Case limit](../../setup/deployment-settings.md) applies when the page next creates its runtime. Save pets, close the game and reload to change it. The original startup rules, eight-ID playpen save bound, two preview slots and suppression of scene hosts above two pets remain. Main-thread and worker checks exercised a change from two to four slots and back with the roster preserved, three pets out at four slots, and 20 pets out under a cap of 40. These checks do not establish performance with 100 pets.

The [Cheat Options checks](../testing/cheats.md#cheat-options) also exercised the internal pregnancy action with four offspring and verified saved pregnancy data after reopening. It accepts a natural count or a choice of one to four at conception. Existing pregnancies cannot be resized. See the [Breed tool](../interface/tools-menu.md#cheat-options) for the controls available to players.
