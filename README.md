# Petz Online: browser-native prototype

A local, browser-native starting point for exploring Petz 5 assets. Python reads
project-local imported files as data; JavaScript renders the scene and pet using Canvas 2D.
The original executable is **never run**, and the original files are never modified.
No Docker, Wine, Node.js, third-party Python packages, or external web services are required.

**This is not a complete Petz 5 port.** It is a playable asset/animation prototype
with new, deliberately simple interaction logic.

## Preservation goal

The target is a complete browser-native reimplementation of Petz 5, not remote
streaming of the Windows executable. Original assets remain separate from the
engine. Python currently decodes assets; gameplay and drawing execute in the
browser. Docker is a later deployment concern, not an engine dependency.

Progress must distinguish decoded file structure, approximate implementation,
and behavior verified against the original game. Passing a parser test does not
establish gameplay or visual parity. The original program should eventually be
used separately as a behavioral reference, without allowing this project to
modify the source installation or its saves.

The implementation sequence is:

1. **Rendering fidelity (in progress):** complete breed geometry, proportions,
   textures, markings, attachment transforms, and animation playback. Compare
   matching breeds/poses against original-game reference captures.
2. **Pet identity and persistence:** recover `.pet` structures using dedicated
   test saves; preserve unknown fields before attempting compatible writes.
3. **Behavior and interactions:** reconstruct animation selection, needs,
   personality, learning, object actions, and scene constraints. Replace the
   prototype simulation rather than treating it as original behavior.
4. **Life simulation:** validate growth, inheritance, breeding, litters and
   multi-pet interaction against controlled original-game observations.
5. **Complete game surfaces:** original toys, clothing, scenes, sound, UI,
   mini-games, and the remaining player workflows.
6. **Compatibility and deployment:** long-running/save-cycle regression tests,
   Edge validation, and only then home-server packaging and access controls.

These are work areas, not completed features or a promised completion schedule.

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
files**, **4,364 PCM WAVs**, and **283 texture PNGs** (about **526 MiB** of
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

### Current prototype

- Discover installed cat/dog breeds and playscenes.
- Display an original scene background, decoded directly from its PE resources.
- Render 67 base balls plus the breed's added balls, preserving original IDs and
  keeping hidden utility balls available as attachment parents.
- Apply breed colors, size offsets and unconditional movement; render connecting
  lines using their endpoint width percentages, fill color and side colors.
  Added balls follow parent positions, including chained attachments.
- Play original animation frames. The inspector exposes their numeric indices;
  the original behavior-to-animation mapping has not been recreated.
- Walk to a clicked location, pet, feed, chase a new prototype ball, and carry
  a pet with right-drag. Canvas keyboard controls: arrows, P (pet), F (feed),
  B (throw ball).
- Adopt/name a prototype pet. This replaces the single prototype save slot after
  confirmation.
- Save the pet, scene, position, and needs in this browser's `localStorage`.
  Saves are local to the browser profile and origin (including port), not server
  saves and not original `.pet` files. Hidden tabs pause simulation; there is no
  offline neglect. Viewing angle and animation preview are not saved.
- Responsive desktop/mobile layout. Carrying currently requires a right mouse button.

## Coat texture inspector

Open **http://127.0.0.1:8000/textures**, or use the playroom inspector link.
Choose any of the 32 breeds to compare its original indexed textures with
swatches for the palette colors used by its current adult body balls.
This page never reads or writes browser pet saves. Images preserve their source
resolution and use nearest-neighbor display. The current pet renderer is
unchanged: swatch decoding is not yet native animated surface placement.

The full asset importer now writes **283 lossless RGB PNGs** (1,430,911 bytes)
from **30 distinct source bitmaps**, including their breed/color variants,
under `assets/textures`. Its manifest records original container/resource,
language, source checksum, output checksum, palette checksum, shade-table
checksum, original dimensions, texture-list mode and ball color.
Matching PNGs are retained; missing or damaged derivatives are regenerated
with a warning. Supported input is bounded uncompressed 8-bit BMP/DIB,
including bottom-up/top-down rows and scanline padding. PNG conversion uses
only Python's standard library.

One original declaration is unresolved: **Bunny texture 2, COTTONGREY**,
referenced by adult balls 81, 84, 87 and 89. No matching bitmap was found among
the copied resource containers. The importer records this in
`assets/source/manifest.json`, and the inspector displays an explicit unavailable
resource notice instead of substituting COTTON or another guessed texture.
A direct image request returns HTTP 422. Other malformed/ambiguous resources
fail explicitly rather than yielding partial successful previews.

### Recovered texture color rules

`[Texture List]` values are not simple transparency flags:

- `1`: recolor texture coat pixels into the ball's palette family.
- `0`: keep the texture's palette families, but still apply its ball-shade map.
- `10..149` (the supplied breeds use `65` and `105`): recolor one selected
  source palette family while preserving other marking families.
- Ball colors outside `10..149` disable native ball texture drawing.

For an ordinary palette index, family/shade are
`divmod(index - 10, 10)`. The two original shade tables are deliberately
preserved as data, not approximated with RGB tinting or linear interpolation.
The final normal-circle palette-offset operation uses unsigned byte wrapping;
partial recoloring applies that offset only to intermediate indices below 10.
Output uses the same adult-breed palette as the current geometry renderer.
This does not yet establish parity with dynamically modified game palettes.

Native evidence from the supplied executable:

- `Linez::ParseTexture` (`0x46dfc0`), especially `0x46e0c2..0x46e0fc`:
  remap enable and optional source-family selection.
- `XTexture::SetRemap` (`0x492360`): ball family/shade selection.
- `XTexture::CreateRemap` (`0x492600`): the two shade-map branches;
  table data at `0x644d28` and `0x644d8c`, each 100 bytes.
- `XTexture::GetTextureOffset` (`0x458b50`) and
  `XDrawPort::XFillNormalCircle` (`0x4657c0`, pixel loops at
  `0x4658e3`, `0x465939`, `0x46597b`): final palette offset and byte semantics.
- `XBallz::SetBallTextureInfo` (`0x458740`): rejects ball colors outside
  `10..149`; animated texture orientation is a separate calculation.

Tests cover shade-map vectors, hue preservation, byte wrapping, malformed
bitmaps, row order/padding, language-override ambiguity, PNG chunk CRCs and
decoded RGB bytes for every saved swatch. Browser checks cover hidden-tab image
loading, missing-resource notices, failed-image clearing/retry and mobile width.
### Single-ball texture placement

The same inspector now includes **Inspect placement** buttons for each loaded
swatch. Choose a swatch and adjust sampling diameter and the two accumulated
texture-angle channels. The left preview shows the sampled pixel window; the
right shows those same pixels clipped to a browser circle. Both are enlarged
with nearest-neighbor sampling. This is an interactive reconstruction of the
native texture-coordinate step, **not automatic textured pet animation**.
The browser circle boundary is deliberately not claimed as native rasterizer
coverage, and this preview applies no fuzz, outlines, shading or paintballs.

Recovered sampling rules for the supplied breeds' default 256-by-256 texture
tiles, with zero fuzz:

- Repeat the source bitmap at its original pixel size; do not stretch it to
  the ball's diameter.
- Center a diameter-`D` window at `trunc((256 - D) / 2)` on both axes.
- Add `trunc(angle * D / 128)` to each coordinate. Signed division truncates
  toward zero, including small negative movements.
- Wrap negative origins upward by the native repeat period, then wrap windows
  extending past pixel 256 downward. An exactly fitting window does not wrap.
- When a source dimension divides 256 with at least two repetitions, the
  native wrap period is `sourceSize * trunc(repetitions / 2)`. Otherwise its
  fallback period is 128. This reproduces the native rule rather than assuming
  every source has a power-of-two size.
- If either axis wraps, the native routine rewrites **both** angle channels as
  `trunc((wrappedOrigin - centeredOrigin) * 128 / D)`. This can requantize the
  other angle even when that other axis did not wrap.

The preview accepts diameters 1 through 128 and bounded signed integer angles;
unsupported sizes or malformed pixel data fail explicitly. Its sliders retain
the requested values, while the status shows the returned native angle state.
For example, diameter 63 and angles `(256, 3)` produce tile origin `(94, 97)`
and returned angles `(-4, 2)`. Selecting Tabby's STRIPE14 / ball color 65 was
checked in the browser against the corresponding original PNG texel.

Native evidence:

- `Linez::ParseTexture` defaults both tile dimensions to 256
  (`0x46e035..0x46e042`).
- `XTexture::XTiled::InitAndTile` (`0x4919a0`): bitmap repetition and wrap
  periods; horizontal/vertical period calculation at `0x491adf..0x491c26`.
- `XDrawPort::_initTextureDrawing` (`0x4643d0`): centered sampling origin,
  signed angle displacement, wrap order and final state rebasing
  (`0x46457f..0x4645a6`).
- `XBallz::SetBallTextureInfo` (`0x458740`) accumulates texture orientation
  changes before sampling. Its per-ball basis transformation also includes
  anatomical and actor transforms. The manual controls do not substitute
  camera yaw for that state.

Regression tests compare the bounded wrap arithmetic to an independent
loop-shaped transcription over 441 combinations, check exact RGBA source
sampling, negative truncation, both-channel rebasing, edge thresholds, source
immutability and invalid inputs. Existing renderer tests still verify unchanged
untextured output.

### Moving textured skeleton experiment

The coat inspector has a separate **Load textured skeleton** section.
Choose a breed and animation, then scrub original frames or **Play once**.
Playback uses 15 preview FPS and pauses in hidden tabs; it does not claim the
original game's scheduling. Toggle textures for a flat-color comparison.
The playroom renderer's default behavior and browser pet saves are unchanged.

`/api/texture-model/{breedId}?animation=N` returns aligned geometry and signed
rotation triples for all 67 base balls in one response, plus an `attachments`
object containing added-ball definitions and their connecting lines. By default,
added balls are excluded. Enable **Include raw added-ball attachments** and
reload to apply the recovered parent-relative rules described below.
The same response includes ordered `projections` records (`anchor`, `target`,
`percent`) for the optional **Apply Project Ball geometry** experiment.
It also includes untouched `rawFrames` and ordered `moves` records (`target`,
`reference`, `offset`) for **Rotate Move offsets**. That option replaces the
prototype's fixed shifts before projection or attachment processing.
The `head` metadata supplies percentage/balance, species pivot, head membership,
BHD sizes and breed size offsets for **Apply head enlargement**. This opt-in
stage runs before Move and Project Ball; it is independent of the other toggles.
The `extensions` metadata supplies signed `body` and `face` coordinate offsets
for **Apply body/face extensions**. These run before head enlargement, not on
top of already moved or projected geometry.
The `legs` metadata supplies independent `front` and `hind` offsets for
**Apply static leg extension**, inserted between the body and face stages.
The `ears` metadata supplies a percentage for **Apply ear extension**.
The `feet` metadata supplies percentage/balance, hand/foot membership, BHD
sizes and breed size offsets for **Apply feet enlargement**. Both are opt-in:
the order is body, legs, face, head, ears, feet, Move, base Project Ball,
attachments, then added-endpoint Project Ball. No option resets earlier
anatomical output back to the raw frames.
The `sizing` metadata supplies original BHD sizes, breed offsets,
`drawSmallBalls`, `thinFat` rows (`ball`, `thin`, `fat`) and per-frame
`changes` records (`ball`, `delta`) for
**Apply native frame sizing**. Its default **Neutral** profile changes radii
and texture sampling per frame without altering coordinates.
The optional **Breed defaults** profile also applies `scales.points` and
`scales.balls` from `[Default Scales]`, after the geometry stages. Neither
profile touches playroom saves.
Each eligible visible base ball gets its original recolored PNG and an
independent orientation trace using the recovered sampler's state feedback.
All required images load before drawing; missing images or malformed data clear
the preview and report an error. Changing breed/animation/geometry options invalidates pending
loads, and a retry starts from clean state.

The Canvas view uses scale 0.75 and rounded sampling diameters, bounded
to 128 pixels. The preview accepts at most 512 balls, 256 frames and 64 distinct textures;
all supplied base animations have at most 152 frames. Traces are precomputed,
but sampled RGBA surfaces are cached only for the current frame. Backward
scrubbing is deterministic. Textured circles omit the prototype's synthetic
gradient; lines remain flat colored.

This is an **incomplete rendering experiment**, not a fully textured pet:
actor/head tracking, dynamic limb adjustments, growth, added-group morphing,
paintballs, fuzz and native circle rasterization remain unimplemented.
With the relevant options off, breed radii and unconditional moves use the prototype geometry decoder;
Canvas circle coverage, sizing and depth ordering remain approximate.
It uses the existing project-local source bundle and texture PNGs, with no
new import or original-installation access required.

Known visual follow-ups: **Bunny's ears** and **Pig's nose** still need work.
These are user-reported, nonblocking fidelity issues; their causes have not
yet been isolated. They are tracked separately from Bunny's missing
`COTTONGREY` texture rather than assuming that one explains the other.

#### Native frame sizing at neutral scale

The BDT frame data continues after its 14-byte header and ten-byte base-ball
records. At `frameOffset + 14 + baseBallCount * 10`, a signed-short count is
followed by that many `(baseBall, sizeDelta)` signed-short pairs. The count,
indices and exact frame boundaries are validated; malformed or unexplained
trailing data fails explicitly. All supplied animations have this layout:

| Species | Animations | Frames | Frames with size changes | Size-change records |
| --- | ---: | ---: | ---: | ---: |
| Cat | 493 | 16,040 | 9,047 | 36,905 |
| Dog | 445 | 13,457 | 13,454 | 36,659 |

The default **Neutral** profile reconstructs size arithmetic at **ball scale 256/256**,
with **neutral fatness 50 by default** and **zero eye-expression size offsets**.
The native fatness control can change the Thin/Fat contribution described below.
Breed `[Default Scales]` is applied only in the **Breed defaults** profile below;
growth and actor-dependent scales are not applied in either profile.
The existing Canvas preview scale of 0.75 is applied afterward; it is not
folded into native integer quantization.

1. Start from BHD integer size, applying enabled head/feet BHD enlargement
   first, then add the breed size offset with signed-32-bit arithmetic.
   Non-neutral fatness adjusts that offset before this addition.
2. Calculate the initial radius as `signed16(imul(diameter, 256) >> 9)`.
   `[Draw Small Balls]` defaults to 1: before short storage, a positive
   diameter whose calculated radius is nonpositive is forced to radius 1.
   A zero section value disables that correction.
3. Each frame record **replaces** its ball's radius using original diameter
   plus that record's delta. Duplicate rows are sequential last-wins writes,
   not accumulated deltas. Every frame starts from the baseline again.
4. Group-0 added balls initially use their own size by the same half-size
   calculation, including their own Thin/Fat adjustment when active.
   Inactive groups have zero own size and remain hidden.
   An added size reference replaces its radius with
   `signed16((imul(ownSize, 256) >> 8) + referenceRadius)`.
   Thus referenced own size is a **full radius offset**, not half an offset;
   this replacement ignores the added ball's own Thin/Fat adjustment.
   References read the base radius after frame changes but **before clamping**.
5. Finally clamp every stored radius to **0 through 64**, as the native code
   does. This is recovered rendering behavior, not a fallback for invalid
   texture sizes; malformed metadata and unsupported sampling still fail.

For example, base radius 18 plus referenced own size 4 becomes radius 22;
without a reference, own size 4 becomes radius 2. An unclamped base radius
100 with own offset -50 produces added radius 50, while the base then clamps
to 64. Clamping the reference first would incorrectly produce 14.

The preview stores aligned `frameRadii`, requests coats for balls visible in
**any** frame, and uses the current radius for circles, connecting spans and
texture windows. Sampling diameters vary per frame without resetting texture
angles. Zero-radius frames skip sampling and preserve the previous visible
basis and angle state. Backward scrubbing reconstructs the same images from
precomputed traces; only current-frame sampled surfaces are cached.
The prototype ground shadow and Canvas coverage/depth rules remain approximate.

Read-only native evidence:

- `XBallz::DoDynamicBallSizeMods`, `0x457010..0x45718c`: trailer lookup,
  per-record radius replacement, eye offsets, added references and final clamp.
- Initial radii and the call into that routine:
  `0x456bc9..0x456c07`, `0x456c58..0x456c67`.
- `XBallz::InitAddedBallz`, `0x453fe0..0x4540d0`: group-0 own sizes
  copied from `Linez + 0x15134`; inactive-group own sizes zeroed.
  `SetFatness(50)` copies unmodified breed offsets at `0x456f30..0x456fe8`.
- `[Draw Small Balls]` descriptor `0x640cd0`, field `+0x323c`,
  default 1 at `0x46e9d8..0x46ea0d`.
- Add Ball optional reference field `+0x34`, default -1:
  `0x470b2e`, parsing/global-reference flag at `0x470c9a..0x470cb4`.
- The zero-radius draw guard at `0x45946d..0x45947f` skips
  `SetBallTextureInfo` at `0x459687`, so hidden-size frames do not advance
  that ball's stored texture basis or angles.

No new runtime imports are needed: the frame trailers were already present
in the project-local source resource bundle.

#### Breed default scale profile

Enable **Apply native frame sizing**, then select **Breed defaults** to apply
the adult breed definition's `[Default Scales]`. The API exposes these as
`scales: {points, balls}`. Missing or empty sections default to **100, 130**;
nonempty sections require two signed-32-bit integer lines (stock trailing
text annotations are supported). Poodle and Pig
use those defaults; Bunny uses 85/85 and Sheepdog 150/175.

These are **fixed-point factors divided by 256, not percentages**. The neutral
profile deliberately retains 256/256 factors for both coordinates and balls.
Breed defaults can therefore make a pet substantially smaller than the earlier
neutral preview. The Canvas zoom stays at 0.75 rather than compensating for this.

After anatomical adjustments, Move, base Project Ball, attachments and the
added-endpoint Project Ball pass, each active XYZ component becomes
`signed16(imul(component, points) >> 8)`. The signed shift rounds negative
products downward; signed-32-bit multiplication overflow and final short
wrapping are preserved. Inactive added groups bypass scaling and retain the
inspector's hidden sentinel coordinates. Project Ball involving inactive
groups remains explicitly unsupported.
Native code resets their X/Y to `0x5000` and leaves Z as scratch state;
the inspector consistently uses `0x5000` for all three hidden components.
Raw rotation bytes are unchanged.
For radii, replace 256 with `balls` in both multiplication stages documented
above. Scaling already-quantized or clamped radii would be incorrect.

Native evidence:

- `[Default Scales]` descriptor `0x640ddc` binds `Linez+0x118fc` (points)
  and `+0x11900` (balls). Defaults are written at `0x46eb20..0x46eb26`,
  independently confirmed at `0x486a05..0x486a0b`.
- Direct assignments at `0x4ec4e8..0x4ec50b` place those factors in
  `ScriptSprite+0x31cc/+0x31f4`, equivalent to current `BallState+0x14/+0x3c`.
  `UpdateFudgers` at `0x4859e4..0x485a73` uses those same defaults around
  actor channel adjustments. This profile excludes those adjustments.
- The actor draw wrapper `0x481bb0..0x481bc7` passes its current state directly
  to `DisplayBallzFrame`, which passes it to `GetCartesianCoordinates`.
  Factors at `0x456a8f..0x456aa9` combine the uniform point field with
  anisotropic offsets (zero here), without percentage conversion.
- Coordinate multiplication and arithmetic shifts are at
  `0x456b3a..0x456b7b`, followed by neutral actor rotations and short storage.
  Attachment construction at `0x456700..0x45684c` and added-endpoint
  projections at `0x456852..0x456990` both precede this stage.
  Inactive added points bypass this branch at `0x456b09..0x456b35`.
  The ball factor is consumed directly at `0x456bd8..0x456be6` and in the
  dynamic size/reference routine at `0x457010`.

This is a static breed-definition profile, not the size of a particular saved
pet. Growth, genetic interpolation, eye expressions and actor scale channels
remain excluded. A separate fatness control exercises Thin/Fat sizing without
simulating feeding or weight changes. Changing profile invalidates pending loads; turning
native sizing off disables the profile without changing its saved selection.
The playroom renderer and real pet saves remain unchanged.

#### Native age-dependent scales only

Choose **Age-dependent breed scales only** under native frame sizing to
inspect native age values from **0 through 100**. These are internal
biorhythm values, **not calendar days**. The default value 100 reproduces
the adult breed-scale profile. Switching profiles or editing age invalidates
pending loads; the age field is disabled outside this profile.

This deliberately changes **only coordinate and ball scale factors**.
Adult anatomy, coats, Move/Project Ball rules, attachments, BHD size overrides
and Thin/Fat tables remain in use. It is **not full kitten/puppy rendering**,
genetic growth, feeding or an aging clock. The original growth routine also
blends those other properties; several still need reconstruction.

`GET /api/age-scales/{breedId}` supplies adult/juvenile factor pairs and their
source resource names. The inspector requests it only for the age profile,
so missing or unsupported juvenile data does not break adult previews.
Unknown breeds return 404, unsupported metadata 422, and query parameters
400. Metadata uses the adult definition's **[Little one]** filename, not an
assumed KIT/PUP suffix: Pig points to **PGBABY**. Bunny supplies a virtual
Windows path; its basename is resolved only inside the same breed container,
without filesystem traversal. The juvenile definition must
reference that adult via `[Default Linez File]`. Nonempty `[Default Scales]`
rows use the existing signed-integer parser; absent/empty scalar overrides
retain adult factors. Poodle consequently uses 100/130 for both endpoints.
All 32 supplied breeds have supported scale metadata.

For native age `a`:

```text
juvenileWeight = a < 12 ? 100 : 100 - trunc((a - 12) * 100 / 88)
earlyOffset   = a < 12 ? -2 * (12 - a) : 0
factor = signed32(adult + trunc(imul(signed32(juvenile - adult),
                                    juvenileWeight) / 100) + earlyOffset)
```

Apply this independently to point and ball factors, then use the existing
`/256` coordinate conversion and native radius calculation. The age offset
is a number of fixed-point units, **not a percentage**. Keep native operation
order, signed products and truncation: Tabby's point factors 110/87 produce
**99 at age 56**, not 98 from the reversed interpolation expression.
Tabby uses 63/72 at age 0, 87/96 at 12, and 110/110 at 100.
Do not force juvenile factors to be smaller: Pig's unvaried template pair
is 100/130 adult versus 105/115 juvenile. Breed variation/genetic selection
remains outside these template previews.

Native evidence:

- `PetSprite::UpdateLinezFileStuff`, `0x57da00..0x57daae`, reads the age
  biorhythm, obtains juvenile threshold **12** from `0x4db210`, computes the
  integer blend weight and calls `Linez::Average` at `0x57da8f`.
  Its floating multiplier at `0x5a9600` is 100.
- `Linez::Average` starts from the adult definition; point/ball factors use
  the signed interpolation at `0x473649..0x473697`.
  The routine separately averages anatomical fields, textures, Thin/Fat,
  Move, added-ball, Project Ball and override tables. Those age-dependent
  changes are **not enabled by this scale-only profile**.
- Before age 12, both scale channels receive `-2 * (12 - age)` through
  `SetFudgerNow` at `0x57da94..0x57daa9`. Its pending value is consumed at
  `0x46a4aa..0x46a4bb`; `UpdateFudgers` adds it to the default ball/point
  fields at `0x4859e4..0x485a73`. The default channel limits allow negatives.
- `GetKittenLnzFileName` at `0x46deb0` uses the `[Little one]` field at
  `Linez+0x33a8`. Paired numeric fields are read at `0x470788..0x4707c9`;
  `GetAOneIntLine`, `0x433d80..0x433dc9`, does not overwrite a value when
  its row is empty or absent.
- Behavioral adulthood is a **different threshold**, 30 at `0x4db2b0`;
  it must not be substituted for the rendering curve's endpoint 100.

#### Native fatness and Thin/Fat sizing

With native frame sizing enabled, **Native fatness** accepts integer values
from **0 (thin)** through **50 (neutral)** to **100 (fat)**. This inspector-only
parameter works with either scale profile and does not change a saved pet.
Turning native sizing off disables this control and preserves its selected
value for later use; changing it clears the preview and invalidates pending loads.

The breed `[Thin/Fat]` section contains `(ball, thinOffset, fatOffset)` rows.
Both offset tables start at zero; omitted rows have no effect, and duplicate
indices are last-wins writes. The API preserves the rows in `sizing.thinFat`.
It validates signed-32-bit offsets, existing base/added indices and a preview
limit of 512 rows. The supplied breeds have **786 rows**; all 16 dogs include
added-ball entries, while Bunny has no entries. Species masters do not
override these tables.

For a fatness value `f`, the native adjustment is:

```text
f < 50: thinOffset - trunc(imul(thinOffset, f) / 50)
f = 50: 0, without evaluating either product
f > 50: fatOffset - trunc(imul(fatOffset, 100 - f) / 50)
```

Products, subtraction and addition to the breed offset use signed-32-bit
wrapping. Division truncates toward zero. Do not rewrite this as a single
rounded interpolation: with thin offset -15 and `f=25`, the native result is
**-8**, not -7. The adjusted breed offset is added to the already-enlarged BHD
size, before BDT deltas, scale multiplication, minimum-radius correction and
the final 0..64 clamp. Fatness does not change coordinates or rotation bytes.

Active unreferenced added balls include their own Thin/Fat adjustment in the
initial half-size calculation. **Referenced added balls ignore their own
adjustment in the replacement calculation**: their original own size is
scaled as a full radius offset and added to the reference's already-adjusted,
unclamped base radius. Inactive groups remain hidden, with zero initial
radius; a reference can still supply a stored radius without activating them.

Native evidence:

- `SetFatness`, `0x456f30..0x456fec`, copies base and added breed offsets
  from `Linez+0x1d270` to the working table at `XBallz+0x9218`.
  Thin and fat amplitudes are at `Linez+0x11904/+0x12104`.
  The `0x51eb851f` multiply with arithmetic shift 4 implements signed `/50`.
- Table initialization at `0x46eb3d/0x46eb5d` and parser resets at
  `0x470ddd..0x470dfa` call the zero-fill helper at `0x481f90`.
  Parser indexed writes begin at `0x470e77`.
- Dynamic base changes read adjusted offsets at `0x45705a..0x457073`.
  Added references at `0x457119..0x45712b` read original sizes from
  `XBallz+0x188`, not the fatness-adjusted offset table.
- `HandleBiorhythms`, `0x51e638..0x51e6ef`, maps a biorhythm value through
  per-pet lower/upper thresholds to this rendering parameter, with a neutral
  plateau at 50. Constants at `0x5bf278/0x5a9608` are -50/+50.
  The inspector controls the resulting parameter directly; it does not
  reconstruct that biorhythm, its genetics, feeding, growth or aging.

#### Ear extension and feet enlargement reconstruction

`[Ear Extension]` defaults to `100`. Cat points **9 and 11** project around
head point **24**; cat ear roots 8 and 10 remain untouched by this stage.
Dogs first project **5 and 29 around 52**, then **6 around the updated 5**
and **30 around the updated 29**. These are sequential point writes, not a
single uniform head-space scale. For example, dog head X=10, intermediate
X=30 and tip X=50 become intermediate X=34 and tip X=53 at 120%.
The stage changes positions only, preserving BHD sizes and rotation bytes.
The native caller skips it at 100%.

`[Feet Enlargement]` defaults to `100, 0`. Toe spacing uses **percentage
minus balance**. The first percentage alone gates the position call, just
as for head enlargement: Dachshund's `100, 5` leaves toe spacing unchanged
while increasing foot BHD sizes to 105%. The fixed coordinate pairs are:

| Species | Paw pivot | Toe targets |
| --- | --- | --- |
| Cat | 23 | 19, 20, 21 |
| Cat | 22 | 16, 17, 18 |
| Cat | 42 | 52, 53, 54 |
| Cat | 41 | 49, 50, 51 |
| Dog | 37 | 33, 34, 35 |
| Dog | 13 | 9, 10, 11 |
| Dog | 36 | 44, 45, 46 |
| Dog | 12 | 20, 21, 22 |

Both ear and foot projections use widened signed coordinate differences,
signed 32-bit multiplication, division by 100 truncated toward zero, then
signed-short storage after adding the pivot. Hidden pivots remain valid.
Custom body-area lists do **not** replace these fixed point pairs.

Foot **sizes** instead follow native body-area categories 4, 5, 6 and 7
(right/left hands and feet), using **percentage plus balance**. This is
18 base balls for cats and 16 for dogs by default, not just the twelve
toe position targets. The parser shares head's version-gated, category-ordered
overrides and whisker fixups; head and foot size memberships are disjoint.
Scaling applies to integer BHD size before the breed size offset. For
example, BHD 31 at 130% truncates to 40; breed offset 5 then produces preview
radius 22.5, rather than scaling the already-combined radius. Foot processing
preserves head sizes. With native frame sizing off, added-ball references
follow the static preview radii; radius conversion and added-size
interpretation remain approximate in that mode.

Read-only executable evidence:

- Exported `XBallzData::CatzExtendEars`: `0x45e070..0x45e1f6`;
  `DogzExtendEars`: `0x462d40..0x462fd7`.
- Exported `CatzEnlargeFeet`: `0x45e200..0x45e5d6`;
  `DogzEnlargeFeet`: `0x462fe0..0x463392`. Both mix inline projections
  with helper `0x45e6c0..0x45e754`, preserving the same arithmetic.
- Ear/feet caller guards and order: `0x45bac0..0x45baf5` for cats,
  `0x460750..0x460785` for dogs, immediately after head enlargement.
- Defaults: ear field `+0x118e0` at `0x46eaf6`; feet fields
  `+0x118f4/+0x118f8` at `0x46eb14..0x46eb1a`. Section descriptors
  are `[Ear Extension]` at `0x640c98` and `[Feet Enlargement]` at `0x640df0`.
- Foot size branch `0x450c36..0x450cb2` in `FirstTimeBallMods`, after the
  head branch, explicitly selects categories 4 through 7 and uses the sum
  of percentage and balance. Default categories use the same native tables
  documented in the head section below.

Scottish Fold's 55% ears and Poodle's 120% ears exercise active native rules.
Bunny has no unconditional ear/feet settings and receives neutral defaults;
these controls are not claimed to fix its separately tracked ear issue.

#### Head enlargement reconstruction

The two `[Head Enlargement]` values default to `100, 0`. Head-point spacing
uses **percentage minus balance**, around cat base ball 24 or dog base ball 52.
The native caller skips this position stage when the **first value is 100**,
regardless of balance: Dachshund's `100, 10` changes sizes but not head spacing.
Head coordinates use the same signed-32-bit product, truncation toward zero
and signed-16-bit position writes as Project Ball. Rotation bytes are unchanged.

Head base sizes use **percentage plus balance**. Crucially, this scales the
original BHD integer size, with integer truncation, **before** adding the breed's
Ballz Info size offset. Multiplying the existing combined radius is incorrect.
The preview then uses its existing diameter-to-radius conversion and updates
added-ball size references from those adjusted radii. The separate native
frame-sizing option replaces this approximate radius step with the recovered
neutral- or breed-scale quantization, animation size changes and added-size references.
Growth, feeding-driven weight changes and actor-dependent scales still remain outside the experiment;
these controls do not reconstruct every original rendered diameter.

The recovered default head membership contains 26 cat and 28 dog base balls,
including ears, jowls, tongue and whisker categories. LNZ version 2 body-area
sections override membership in native category order, then whisker fixups mark
their target balls. An omitted/hidden base ball still participates. Missing or
variation-filtered empty head sections retain the native neutral defaults.
Nonempty Ball Size Override sections are not yet supported by this payload and
fail explicitly (none of the supplied adult definitions use them).

With head enlargement on but native Move off, prototype fixed shifts are applied
after head spacing. With native Move on, rotated offsets are applied instead.
Neither path reapplies shifts to already shifted geometry. Projection then runs
its base pass, builds optional attachments, and runs its added-endpoint pass.
All options off retain the previous preview; the playroom and pet saves are untouched.
Oversized texture samples fail rather than being silently clamped.

Native evidence from the supplied executable:

- `Linez::SetDefaults`: `100` at `0x46eadd`, head fields at
  `0x46eb08..0x46eb0e`; LNZ version field descriptor at `0x46ed66..0x46eded`.
- Species body-area tables: 67 entries at `0x5aab44` (cat) and `0x5aad5c`
  (dog), stride 8; head flags at `0x5aaa9c + area * 8`.
  Default assignment at `0x48afb0`; version-gated overrides at `0x48b100`;
  defaults precede overrides at `0x471ce9..0x471cf8`.
  Whisker fixups at `0x46e820`.
- Cat/dog caller guards: `0x45baac..0x45babb`, `0x46073c..0x46074b`.
  Head coordinate routines: `0x45ded0`, `0x462ba0`; balance subtraction
  at `0x45def9` / `0x462bc9`.
- `FirstTimeBallMods` head-size branch: `0x450bcb..0x450c34`.
  BHD sizes are loaded before this call at `0x453f23..0x453f7d`.
  Ballz Info size offsets are parsed into `Linez + 0x1d270`
  at `0x4714fe..0x471508`, copied to the separate offset array at
  `0x456f65..0x456f87`, then added to the modified base size at
  `0x454915..0x454927`.

#### Body and face extension reconstruction

Enable **Apply body/face extensions** in the coat inspector and reload.
Both parameters are signed coordinate distances, **not percentages**; absent
or variation-filtered empty sections default to zero. The original adult
definitions supply body offsets from -25 to 29 and face offsets from -20 to 10.
The two stages affect positions only: base radii, colors, visibility and raw
rotation bytes remain unchanged. They are still isolated from the playroom.

Each frame supplies its own direction:

| Stage | Cat direction (from, to) | Dog direction (from, to) |
|---|---|---|
| Body | 6, 3 | 50, 49 |
| Face | 29, 37 | 53, 55 |

The recovered calculation is deliberately not a floating-point vector normalize:

1. Subtract `from - to` with **signed 16-bit wrapping** on each component.
2. Compute the vector length, then truncate it to an integer.
3. Multiply each component by the **negated** extension with signed 32-bit
   wrapping, divide by that integer length with truncation toward zero, and
   store each offset as a signed 16-bit word.
4. Add the offset to the routine's fixed species-specific base-ball list, again
   with signed-word wrapping. Coincident direction points leave a zero offset.

Body extension moves the rear, tail and selected hind-limb points together.
The belly (cat 2, dog 48) receives half of the **already wrapped** offset, with
signed truncation, rather than half of the original extension parameter.
Face extension moves selected nose/muzzle/jowl/tongue/whisker points.
Both native face routines call their point-offset helper twice for ball **65**
and not ball 66; the preview preserves this duplicate, including when hidden.
Custom body-area lists do not replace these hard-coded target lists.

Order in this experiment is body, optional static legs, face, optional head,
ear and feet adjustments, fixed or native Move, base Project Ball, optional
attachments, then added-endpoint Project Ball. Dynamic leg adjustments,
actor/head tracking and growth remain unimplemented.
Thus the enabled stages reproduce their recovered rules, not yet the complete
native anatomical pipeline.

Native evidence from the supplied executable:

- `[Body Extension]` / `[Face Extension]` descriptors at `0x640cbc` /
  `0x640ca8`, bound to `Linez + 0x118d8` / `+0x118dc` by
  `0x46edc4..0x46ee49`; both default to zero at `0x46eaea..0x46eaf0`.
- Cat routines: body `0x45d8c0..0x45dbef`, face `0x45dc00..0x45dec0`.
  Dog routines: body `0x4625f0..0x462916`, face `0x462920..0x462b98`.
- Length conversion calls `0x594300`, an import thunk through `0x5a73b0`
  to `MSVCRT.dll!_ftol`, after x87 square root. Component normalization uses
  `imul` and signed `idiv`, not rounded floating-point multiplication.
- Point-offset helper `0x45e7a0..0x45e7c8`; signed vector division helper
  `0x45e830..0x45e85d`. Body half-offset calls at `0x45dbad` / `0x4628d4`.
- Duplicate face ball-65 calls: `0x45de7e`, `0x45de8b` (cat) and
  `0x462b56`, `0x462b63` (dog).
- Species caller order and zero guards: `0x45ba47..0x45babb` (cat),
  `0x4606d7..0x46074b` (dog).

#### Static leg extension reconstruction

Enable **Apply static leg extension** independently of the other anatomical
options. `[Leg Extension]` contains front then hind signed coordinate offsets;
missing and variation-filtered empty sections default to `0, 0`.
This is the static breed transformation, **not** the later dynamic leg
adjustment system or a new inverse-kinematics/foot-planting solver.

The native routines rebuild these fixed chains in order (reference, three
successive joints):

| Species | Hind right | Hind left | Front right | Front left |
|---|---|---|---|---|
| Cat | 42, 1, 33, 26 | 41, 0, 32, 25 | 42, 64, 13, 39 | 41, 63, 12, 38 |
| Dog | 36, 24, 40, 43 | 12, 0, 16, 19 | 37, 47, 31, 42 | 13, 23, 7, 18 |

The cat front chains really do use the same reference balls 41/42 as the hind
chains; the experiment preserves those native choices. These lists do not
depend on body-area overrides or ball visibility.

For each chain, capture all three original signed-short difference vectors
before writing any joint. Truncate each Euclidean length to an integer. The
first segment gets `trunc(extension / 5)` extra length, and each remaining
segment gets the full extension:

```text
newVector = signed16(trunc(signed32(oldVector * signed32(length + extra)) / length))
newJoint  = signed16(previousRebuiltJoint + newVector)
```

Zero-length segments retain their zero vector. Negative resulting lengths are
not clamped. Scaling the whole vector is significant: adding a separately
rounded normalized offset produces different shortening results.
The caller skips only when **both** parameters are zero.

After the hind pair, the change between the old and new hip midpoints moves
the rear-body and tail balls. After the front pair, the shoulder-midpoint
change moves the fixed head/chest set, including the native duplicate ball-65
write. The belly (cat 2, dog 48) receives the midpoint of those two stored
displacements. Midpoints average signed coordinates with truncation toward
zero **before** subtraction; averaging individual joint displacements is not
equivalent. All coordinate differences and writes wrap as signed 16-bit words.
Radii, colors and raw rotation bytes are unchanged.

Native evidence from the supplied executable:

- Static routines: `XBallzData::CatzExtendLegLength` at `0x45cab0..0x45d8b6`
  and `XBallzData::DogzExtendLegLength` at `0x4617b0..0x4625ea`.
  Front/hind fields `Linez + 0x118e4` / `+0x118e8` are bound at
  `0x46efd3..0x46eff3` to `[Leg Extension]` (`0x640e18`) and default to
  zero at `0x46eafc..0x46eb02`.
  Caller guards/order are at `0x45ba63..0x45ba82` / `0x4606f3..0x460712`.
- Truncating division by five: `0x45cb00..0x45cb33` /
  `0x461800..0x461833`. Original vector differences, lengths and
  reconstruction appear in each routine before the torso translations.
- Cat front reference reads/writes: `0x45d31a..0x45d345`,
  `0x45d51a..0x45d522`, `0x45d54b..0x45d565`.
- Midpoint helper `0x45e860..0x45e8a6`; integer vector-length helper
  `0x45e8b0..0x45e8f4`; signed multiply/divide helper
  `0x45e900..0x45e93c`. Inline versions use the same arithmetic.
- Final belly offset: midpoint call and point write at
  `0x45d854..0x45d864` (cat) / `0x462585..0x462598` (dog).

#### Raw added-ball attachment reconstruction

For each original frame, group-0 added balls copy their immediate parent's
rotation bytes, rotate their local LNZ XYZ offset with those bytes, and add it
to the parent's position. Chained attachments therefore inherit the same
rotation rather than compounding rotations or rotating their parent's position
again. Omitted/hidden parents still drive visible attachments.

The shared point-rotation helper applies XZ, XY and YZ stages in byte order
7, 8, 6, with signed arithmetic right shifts after **each** stage. Applying a
pre-rounded basis matrix to the offset is not equivalent. For example,
offset `(17, -23, 41)` with rotation bytes `(1, 1, 1)` becomes
`(16, -24, 40)`. The final position addition wraps as a signed 16-bit word,
as in the native runtime point record. The experiment bounds local offsets
and parent coordinates to signed 16-bit integers; all supplied offsets fit.

Each textured added ball has its own sampling diameter and accumulated texture
state, even though its rotation bytes match its parent's. Inactive groups stay
hidden with sentinel coordinates; native stale rotation bytes are not simulated.
Forward/cyclic parent references and active children of inactive groups fail
explicitly. Group activation/morphing and actor/head/species modifications are
not inferred from the raw frame.

Native evidence from the supplied executable:

- `XBallz::InitAddedBallz` (`0x453fe0`): group-0 offsets copied from LNZ XYZ
  fields at `0x454030..0x454046`. Initial group-0 morph call is 100 percent
  (`0x4540b5..0x4540bc`); `MorphAddedBallz` reads a verified `0.01` multiplier
  at `0x5a89e8`. Nonzero groups initialize inactive.
- `GetCartesianCoordinates`: parent ten-byte point copy at
  `0x456778..0x4567a0`, preserving rotation bytes. Parent bytes 6/8/7 are
  passed to `sRotatePoint` in stack order at `0x4567de..0x4567f2`.
- `sRotatePoint` (`0x456070..0x456168`): the same staged fixed-point
  rotation used by the existing orientation preview. The attachment call's
  extra YZ angle is zero.
- Signed-word coordinate additions at `0x456806..0x456810`.
  Inactive group positions use `0x5000` at `0x45671e..0x45672b`.

Browser loading checks cover all 32 breeds: 31 load textured attachments.
Bunny fails explicitly because its added balls reference missing `COTTONGREY`;
base-only Bunny remains available. No replacement texture is guessed.
Tests cover chained parents, hidden parents, inactive groups, native rounding,
signed-word wrapping, independent coat traces, deterministic scrubbing and
unchanged base-only rendering.

#### Native Move offset reconstruction

Enable **Rotate Move offsets** and reload to rotate LNZ `[Move]` offsets
using the declared reference ball's raw animation angles. There are **905**
unconditional rows across the supplied adult breeds. Scottie has no such rows;
enabling this option reports zero and keeps its raw coordinates.

Supported row syntax is:

```text
target, x, y, z
target, x, y, z, reference
```

The four-field form uses **the target itself** as the reference, not ball zero
and not a fixed world-space orientation. The fifth field explicitly selects
another base ball. Hidden reference balls are valid. Reference **positions**
do not contribute to the move: only their rotation bytes are used.

For every original frame, the preview starts from untouched BDT coordinates,
rotates each offset through the shared native XZ/XY/YZ integer stages, and adds
the result to the target with signed 16-bit wrapping. Duplicate rows are
applied in order. The reference angles and the ball's appearance are unchanged.
Starting from `rawFrames` avoids applying both the old fixed shift and the new
rotated shift. Invalid targets/references, mismatched raw frames, more than 512
rows, or offsets outside the preview's signed 16-bit support fail explicitly.

Native evidence from the supplied executable:

- LNZ loader selects the `[Move]` string at `0x640edc` from `0x470f28`.
  Target and XYZ occupy a 20-byte `BallMove` record.
- Optional reference parsing is at `0x471032..0x47103a`. With no fifth field,
  `0x47103e..0x471040` copies the target ID into the reference field.
- `XBallzData::MoveBallz` (`0x450e70`) reads the reference at record offset
  `+0x10` (`0x450f26`), reads its packed rotation bytes, and invokes
  `sRotatePoint` at `0x450f45` with the extra YZ angle zero.
- XYZ word additions are at `0x450f5a`, `0x450f68`, and `0x450f71`.
- Both species' static modification routines call Move before Project Ball
  (`0x45bb10`/`0x45bb2b` for cats; `0x4607a0`/`0x4607bb` for dogs).

The Move/Project Ball combination is: raw frames -> rotated Move -> base
Project Ball -> raw added-ball attachments -> added-ball Project Ball.
Each optional stage can be disabled for comparison. The separately enabled
body/leg/face/head/ear/feet stages described above run before Move, in native
order. Dynamic head/actor adjustments remain unimplemented.
It does not claim full native pose parity.

Tests distinguish explicit versus self references, rotation versus reference
position, per-frame angle changes, hidden references, repeated rows, word
wrapping, replacement of prototype offsets, pipeline order, source immutability,
unchanged texture traces, and malformed raw-frame metadata.

#### Project Ball geometry reconstruction

Enable **Apply Project Ball geometry** and reload to apply the breed's original
position-adjustment rows. The supplied adult definitions contain **646 rows**
across 32 breeds. The row percentages are 10 through 150; percentages above 100
extend a point away from its anchor rather than clamping it. Duplicate rows
and their declared order are retained.

For each coordinate, the native rule is:

```text
delta = signed32((target - anchor) * percent)
target = signed16(anchor + trunc(delta / 100))
```

The signed 32-bit product and signed 16-bit result deliberately preserve native
integer wrapping. Division truncates toward zero, not floor or nearest rounding.
For example, anchor `(10, 20, 30)`, target `(7, 27, -1)`, and 50 percent produce
`(9, 23, 15)`. Positions are updated sequentially; later rows observe earlier
results. Radius, raw rotation bytes, texture state and visibility are unchanged.

The original engine applies these rows in **two separate passes**:

1. Apply rows whose two endpoints are base balls, in declaration order.
2. Build added balls from the resulting base pose and inherited raw rotations.
3. Apply rows with at least one added-ball endpoint, in declaration order.

Do not run every row in one pass or rebuild attachment children after the
second pass. For example, projecting an added parent later does not cause its
already-built children to follow it again. Added-to-base rows also belong to
the second pass. Hidden base balls remain valid anchors.

With attachments disabled, only step 1 applies; the status explicitly reports
how many added-ball rows were excluded. Malformed/out-of-range references,
more than 512 rows/balls, non-integer input coordinates, or applied rows
involving inactive attachment groups fail visibly rather than guessing.
The main playroom and both older preview modes remain unchanged when this
option is off.

Native evidence:

- `XBallzData::ProjectBallz` (`0x450cc0`): base-only endpoint guard at
  `0x450d63..0x450d7a`, signed multiply/divide and word writes at
  `0x450d9f..0x450ddd`. The three-integer rows advance with stride 12.
- `CatzModifyRawBallzData` calls `MoveBallz` then `ProjectBallz` at
  `0x45bb10` and `0x45bb2b`; the corresponding dog calls are at
  `0x4607a0` and `0x4607bb`. Earlier body/leg/face/head/ear/foot
  modifications are available as the opt-in static stages described above.
- `GetCartesianCoordinates` constructs added balls first
  (`0x456778..0x456810`), then processes rows with an added endpoint
  (`0x456885..0x456896`). The second-pass integer operations and XYZ writes
  are at `0x4568d0..0x456963`. It does not rewrite rotation bytes.

This recovers the projection rules and their attachment ordering, **not the
entire native pose**. Breed radii remain approximate. Move offsets remain
constant unless **Rotate Move offsets** is also enabled; that recovered stage
is described above. Head/body enlargement, face/limb extension and actor/head
tracking remain separate pending work.

Regression tests cover both passes, sequential/duplicate rows, negative
truncation, zero/identity/expansion/self projections, native overflow, hidden
anchors, post-projection child behavior, texture-state preservation, rejected
metadata and unchanged opt-out rendering.

### Raw animation-driven texture experiment

The placement inspector also supports **Load raw rotation trace**. Choose a
texture-eligible base ball and an original species animation index, then scrub
the frame slider. This connects original rotation bytes to the recovered sampler
without using camera yaw as a substitute. Only base balls using the selected
texture (and, for recolored swatches, the selected color) are offered. Colors
outside 10 through 149 are excluded from this experiment.

The ten-byte BDT point record contains XYZ signed shorts followed by three
signed rotation bytes at offsets 6, 7 and 8, and one retained, uninterpreted
byte at offset 9. The frame header is still **not** labeled as rotation data.
The raw-orientation API validates the original BDT header and frame bounds and
returns those bytes directly from the imported resource.

Recovered math/state behavior:

- The native sine/cosine tables use 256 units per turn, coefficients scaled by
  256, and signed half-away-from-zero rounding.
- `RotateBallPoint` passes bytes 7, 8, 6 through XZ, XY and YZ rotation stages,
  respectively. Each stage uses an arithmetic right shift by eight, not division
  that truncates negative products toward zero.
- The previous and current 256-scale bases are compared using the previous
  basis transpose times the current basis. This matrix operation instead uses
  signed division by 256 that truncates toward zero.
- The resulting Z row supplies `atan2(x, z)` and `atan2(y, z)` increments.
  Degenerate-axis guards and signed rounding follow the original routine.
  The native vertical guard also checks the current first basis vector's Y.
- A new native ball object initializes its previous basis to identity and its
  accumulated angles to zero. The experiment starts each trace at that state.
  After each frame, sampler wrapping/rebasing feeds into the next frame.

Evidence: original BDT-to-runtime ten-byte copy at `0x456697..0x4566c6`;
`RotateBallPoint` at `0x456420`, axis stages at `0x456070`;
`InitMath` at `0x490590`, initialized pi constant at `0x490e10`;
texture basis/angle initialization at `0x453a6f..0x453ae7`;
relative matrix at `0x4589d0`; angle increments at `0x45880a..0x458961`.
The texture angle divisor is confirmed as 2*pi by initializer `0x453e30`,
reading the double at `0x5a9490`.

**Scope:** these are raw base-species rotations with actor/head adjustments
held neutral, a fixed sampling diameter and one sample per original frame.
The single-ball inspector excludes added balls (use the skeleton experiment).
Species-specific pose modifications, active head
tracking, actor rotations, original render scheduling and native circle/fuzz
rasterization are not reproduced. The playroom renderer is unchanged.
This is not a claim of exact coat placement on a fully simulated pet.

Trace construction is bounded to 4096 frames and precomputed from the initial
state, so scrubbing backward or forward is deterministic. Changing swatch,
breed, ball, animation, diameter or manual angles invalidates the old trace.
Failed loads clear the sampled pose and disable the scrubber; retry is explicit.
All source data remains in the project asset bundle; no new import is required.

Validation covers rotation-byte extraction across all 938 base animations,
signed byte seams, fixed-point rounding, relative rather than absolute updates,
identity initialization and wrap-state carry. In the browser, Tabby animation 1,
ball 0 starts at requested texture angles `(-16, 59)`, reaches `(-17, 64)` at
frame 8, and returns to `(-16, 59)` at frame 17; the sampled stripe pixels change
at frame 8. These are verified experiment outputs, not original-game captures.

## Behavior-script lab

Open **http://127.0.0.1:8000/scripts**, or follow the link in the playroom's
inspector. This separate read-only lab never accesses browser pet saves.

The lab can also play original sound requests. Audio is off by default; enable
**Play original sounds (preview)** before running a trace. Converted files are
stored in `assets/audio`, with a provenance/checksum manifest and a bounded
in-memory hot cache. The original game files are never rewritten and generated
sound payloads are not committed to this repository.

1. Choose a breed and either its species-wide or breed-specific SCP resource.
2. Select an action ID and script variant. Filter by action ID or start/end state.
3. Inspect decoded instructions, including nested `rand2` expressions, original
   pool-word offsets, resource byte offsets and uninterpreted action metadata.
4. For a frame-only script, use **Preview frame-only motion**. For example, the
   supplied cat species resource's action **10**, variant **0**, references eight
   frames, numbered **15258 through 15265**.

This is not a complete SCP virtual machine. The frame-only preview supports standalone
frame references and literal `sequence2` ranges in either direction, interpreted inclusively.
It rejects calls, control flow, random expressions and side effects instead of
skipping them. Its camera centers the pet so translated original poses remain
visible. It plays once at 15 preview frames per second, not verified original
timing or world movement; it does not execute action state changes or flags. Frame
references are resolved through the species BHD directory, including ranges
crossing animation boundaries. Additional breed animation frames are not yet
resolved and produce explicit errors. A preview is limited to 4096 frames.

The importer reads the embedded command descriptors from `Petz 5.exe` as data.
The lab uses their project-local copy and does not need the executable.
If another executable revision has a different table layout, the decoder fails
explicitly rather than guessing.

### Browser control-flow runner

**Run bounded control-flow trace** executes a supported subset in JavaScript,
then requests geometry for the resulting frame IDs. It supports `playAction2`,
counted `startBlockLoop1` / `endBlock0` blocks, `startBlockChance1` / `startBlockElse0`,
`cueCode1`, global yaw drift/aiming/timed-alignment commands, and `rand2` with ordered literal bounds,
as well as plain frames and sequences. Calls resolve only within the
selected resource. Each trace shows action entry/return, selected variants,
the seed, work count, and frame count.

Try these original species actions with **variant 0, seed 1**:

| Resource | Action | Observed browser trace |
| --- | --- | --- |
| CAT | 454 | Calls action 227; 19 frames (6633 through 6651) |
| DOG | 305 | Calls actions 303 and 304; 18 frames |
| CAT | 583 | Random counted loops; action 146 runs three times; 99 frames |
| DOG | 1148 | Random counted loop; action 1050 runs four times; 20 frames |
| CAT | 1244 | 15 frames (2844 through 2858); yaw advances 2 units per frame, then drift stops |
| CAT | 1 | Enables yaw aiming; 21 frames (12576 through 12596), with four cue signals |

For an original script with a supplied turning target, try **DOG action 291,
variant 9, seed 1**, transitions off: 21 frames (8175 through 8195), ending at
yaw 58 native units after the child disables aiming.

These are control-flow traces, **not full original action execution**. Automatic
state transitions are opt-in, as described below. The runner does not perform
positional alignment or motion directives other than the supported channel-0 yaw modes,
apply remaining actor metadata, merge breed
overrides, or reproduce the original random state. A seeded LCG provides reproducible research choices,
not native random parity. Nested random bounds and reversed random bounds are
rejected: structural decoding does not establish their runtime semantics.
Unsupported commands, including those in a zero-count loop's script, fail
explicitly. Missing child actions do not fall back to another resource. No
partial result is played when execution or frame resolution fails.

Limits are 4096 output frames, 4096 expanded sequence frames per script, 20,000
preparation/execution work units (including motion updates, braking prediction and alignment lookahead),
256 action scripts, 32 call levels, and 16 active
nested blocks across calls. Native infinite loops stop at these bounds instead of freezing the
browser. An empty successful trace is reported without requesting geometry.

### Global yaw drift

The bounded runner now applies `setFudgerDrift2` for channel **0**, the
whole-sprite Y rotation channel. Native angles use **256 units per turn**.
Each emitted frame advances yaw by the current signed drift, with signed
32-bit addition followed by normalization to -128 through +128. Both signed
half-turn endpoints are preserved. Zero drift holds the heading; it does not
reset it. Drift persists through loops, calls, returns and automatic transitions.
Every isolated trace starts at yaw zero with drift zero, not at a recovered
actor/world heading.

Try a cat breed, **species:CAT**, action **1244**, variant **0**, seed **1**, with
automatic transitions disabled. The script selects drift 2 using the research
RNG. Its 15 frames have headings 2, 4, ..., 30 native units, then its final command
sets drift to zero. The final heading is **42.1875 degrees**. The frame scrubber
shows each recorded heading separately from the viewing-angle control; the
execution log also reports the final drift after completion commands.

Trace results include one `{yaw, step}` entry in `motionFrames` per output
frame and a separate `finalMotion` snapshot of heading and controller state. This preserves the
commanded turn direction during preview interpolation, even across angle wrap
or for steps larger than half a turn. Completion directives never rewrite
recorded frames; a trace without frames reports final drift without advancing
yaw. Frame-only previews have no script motion, and the main playroom's
prototype behavior is unchanged.

This is a bounded motion reconstruction, **not native visual or timing parity**.
Preview interpolation still runs at 15 frames per second and uses floating-point
trigonometry rather than the original fixed-point tables. Explicit glue joins
and their frame-heading correction are described below; world movement and
initial actor orientation remain unimplemented. Other Fudger channels fail
explicitly; channel-zero aiming is described below.

### Accelerated yaw aiming

The runner supports channel **0** for `setFudgerTarget2`, `setFudgerRate2`,
`setFudgeAimDefaults5`, `enableFudgeAim1`, `disableFudgeAim1` and `resetFudger1`.
Channel operands must be literal zero or `rand2(0, 0)`; other selections are
rejected during script preparation, including inside skipped branches.

The isolated controller uses the recovered **ScriptSprite initialization**
baseline: idle mode, zero heading/velocity/target, aiming **disabled**, maximum
rate 10 native units per update, acceleration 10/3, damping 0.9, and braking
parameter zero. This is not a reconstruction of a live pet's world/AI state:
actor-specific initialization and later external changes are not reproduced.

- Setting a target normalizes it and selects aim mode, but does not enable aiming.
  Enabling/disabling aiming does not switch modes and does not affect drift.
- Aim updates predict stopping distance by summing decelerating velocities,
  choose acceleration or braking, clamp speed, round the output heading
  (signed halves away from zero), and damp stored velocity.
  Angular direction uses the shortest difference, with half-turn ties positive.
  Native stopping/capture comparisons use the raw target, so wrap-boundary
  overshoot is retained instead of replacing the algorithm with a lerp.
- Rates are hundredths of native angle units per update. The acceleration
  divisor and damping/braking parameters come from the five-operand defaults
  command (channel plus four settings). Negative optional defaults retain their
  current values. Acceleration has a minimum of one.
- Reset restores saved rate/acceleration/damping and switches yaw to idle.
  It does **not** zero heading, velocity, or target, or change the enable flag.
  Disabling aim preserves velocity until it is enabled again.
- Each stopping-distance prediction has the native 10,000-iteration ceiling
  and also consumes the trace's shared work budget. Negative rates, a zero
  acceleration divisor, damping above 100%, and a braking parameter of
  `INT_MAX` are explicitly rejected rather than reproducing unstable arithmetic.

`motionFrames` retains `{yaw, step}`: drift records its commanded step; aiming
records its rounded, pre-normalization change. `finalMotion` contains physical `yaw`,
`channelYaw` (the most recent controller output, before any glue correction),
`drift` (the stored drift setting), `mode`, `target`, `aimEnabled`, `velocity`,
`rate`, `acceleration`, `damping`, `braking`, and a nested `alignment` snapshot.
The lab shows final controller
state separately from each displayed frame's step. Completion directives do not
rewrite the recorded frames.

**Try CAT action 1, variant 0, seed 1, transitions off.** It now runs instead of
rejecting its enable command. Its cues occur on displayed frames 3, 11, 13 and
21. Because this isolated action supplies no target, enabling aim must not
invent a turn. Tests additionally give that unchanged original action a target
from a clearly synthetic caller and verify the resulting accelerated rotation
changes the rendered pixels.

The implementation is based on read-only disassembly, not native execution or
matched original-game captures. JavaScript uses binary64 arithmetic, not an x87
extended-precision emulator; edge-case numerical parity is not claimed.
World-target selection, predictive positional alignment and all
anatomical channels remain unsupported. The verified no-setup alignment rules
below now allow DOG action 291 variant 9 to execute its child action 288.
The renderer, preview timing and main playroom retain their existing limits.

### Timed yaw alignment and setup/go/stop

`alignFudgeBallToPtSetup2(0, target)` prepares a yaw target without changing the
current mode. `alignBallToPtGo0` consumes the pending request and initializes
timed alignment **after the next emitted frame has advanced**, not before it.
Only canonical targets -128 through +128 are enabled; out-of-range raw targets
remain rejected because this native setter does not normalize them.

The native initializer scans the rest of the current prepared script until the
first stop marker or action boundary. This is **lexical lookahead**, not a dry
run of all future execution: expanded sequences contribute their frames, but
loops are not repeated, chance branches are not chosen and child calls are not
expanded. Random frame tokens consume a random draw during lookahead and again
when executed; random command operands are skipped without drawing.
The scanner shares the existing work budget.

With N following frames, the controller computes the shortest yaw difference
from the already-updated heading and divides it by N. Each following update
adds the difference between truncated old/new cumulative values. This is
truncation toward zero, not the aim mode's half-away rounding. It switches to
idle after N updates and does not resume the previous aim/drift mode.
Binary64 preview arithmetic is retained; no exact final-target snap is added to
hide possible accumulated numerical differences from native x87 arithmetic.

Important distinctions verified in the executable:

- **Go without a pending setup is a no-op.** The log says so explicitly.
  The lab starts with no external positional request; it never invents one.
- **Stop is a lookahead delimiter, not an immediate cancellation command.**
  A previously initialized alignment can continue past it if control flow
  skipped some of the lexically counted frames.
- A zero-frame window does not start the mode or consume the channel's pending
  setup. Commands after the last output frame are reported without inventing
  additional animation updates.
- Setup and active controller state survive calls/returns and transitions.
  The mode is independent of the aim enable flag. Positional setup
  `alignBallToPtSetup3`, `alignScripts0`, alignment blocks and
  non-yaw channels remain explicitly unsupported.

The `finalMotion.alignment` snapshot contains `target`, `pending`, `remaining`,
`increment` and `accumulated`. A separate `alignmentRequest: {armed, queued}`
records the request latch and whether initialization awaits a frame. The lab
log records the counted window and exact initialization boundary.

**Original DOG example:** action **291**, variant **9**, seed **1**, transitions
off, chooses target 119 and calls action 288 variant 1. Its first six frames
have yaw zero; seven enabled-aim frames produce 3, 9, 18, 28, 38, 48, 58; the
remaining eight frames hold 58 (**81.5625 degrees**). The child's go command has
no pending setup in this isolated trace. That is verified control flow, not a
skipped positional effect or a claim about the original actor's world state.

Tests also use a clearly synthetic caller to give unchanged CAT action **398**
a timed target of 128. It emits 17 frames, initializes after displayed frame 4,
turns over the next eight frames, and retains both its cue positions and repeated
frame 1293. Full original callers of this helper still require unimplemented
look-target and layered-action commands.

### Original sound requests and PCM conversion

`soundPlay1` through `soundPlay5` evaluate their operands, discard negative
candidates, and choose **one** remaining ID. A choice consumes a random draw
even with one candidate; an all-negative list does not. These use the existing
research RNG, not the original game's random sequence. `sounds` in the trace
contains `{id, frameIndex, actionId, scriptIndex, wordOffset}` records, ordered
by execution. Boundary zero precedes the first pose; boundary N follows N
emitted poses. Calls, loops, cues and completion requests preserve their order.
The trace is limited to 256 sound events.

Sound IDs are resolved using the adult breed's LNZ `[Sounds]` TXT resource,
not a guessed species-wide filename or another breed's voice. Known local
breed/species/common WAV banks are searched by resource name. Missing clips
and conflicting overrides fail explicitly. In particular, Bulldog sound 429
maps to absent `XTRA01`; DOG action 1 can record that request with audio off,
but audible playback correctly rejects it instead of substituting a sound.

The server converts PCM, mono IMA ADPCM and mono Microsoft ADPCM into standard
PCM WAV, retaining **the original sample rate, channel count and decoded
samples**. No MP3 re-encoding or downsampling is performed. PCM stereo and
8-/16-bit source widths are preserved. Windows, FFmpeg and extra Python
packages are not required for runtime conversion.

Validation against this installation covered **4,364 WAV resources/files**:
3,056 IMA ADPCM, 665 Microsoft ADPCM, 629 mono PCM and 14 stereo PCM, including
toy, scene, clothing and loose-file sounds. Every one converted successfully.
Mid-block samples from **1,046 original ADPCM clips** matched Windows ACM's
decoders byte-for-byte in an independent development check.

Some packed originals have defective RIFF/data lengths. The decoder recognizes
the IMA packing defect that omits block headers from the advertised data size,
uses the physically stored payload, and reports the repair. Some fact counts
exceed the available samples by exactly one; the output reports that discrepancy
and never invents a replacement sample. Larger inconsistencies, unsupported
formats and invalid block states remain explicit errors. Each conversion is
bounded to 1,000,000 frames; all sounds in the validated installation fit.

`GET /api/sounds/{breedId}?id=N` returns verified metadata, warnings and a PCM
URL. `GET /api/audio/{breedId}?id=N` returns `audio/wav`. Successful conversions
are saved under `assets/audio` and cached for up to 32 breed/index pairs in
server memory. Source/output SHA-256 hashes and a converter version determine
whether a persisted result can be reused after restart. Changed or damaged
generated files are regenerated with a warning. The lab preloads and
verifies all requested clips before playback, at their source sample rates,
with at most 32 distinct clips and 32 simultaneous voices. Muted traces record
requests only; they do not claim successful resource resolution.

**Try Bulldog, species:DOG, action 133, variant 0, transitions off, audio on.**
It emits frames **2980-2994** and requests the original `BD_SNIFF01` at displayed
frames **1 and 10**. That clip has **5,538 samples at 22,050 Hz**.
Stopping, scrubbing, changing selections/preferences or hiding the tab stops
audio. Natural completion lets sound tails finish; completion requests are
dispatched after the final pose's interval. Scrubbing never replays a sound.

Native evidence: `HandleSoundVerb` at `0x485550` filters candidates and selects
one at `0x4857b6..0x4857f2`; `GetSoundName` at `0x48c950` skips the list header
and reads a zero-based row. The isolated sound baseline is volume 100, pitch 0,
pan 0, non-looping (`XSound` constructor `0x48b9b0`). Sound queues, loop/stop
verbs, pitch/pan/volume directives, actor suppression state and cue-driven
foley remain unimplemented. This is opt-in lab playback at preview timing,
not full playroom audio or original-engine timing parity.

The full asset import above also imports every sound. For an audio-only
research refresh, stop the server and run:

```powershell
python -m petz.audio --game-dir 'D:\Others\Petz 5'
```

The output mirrors the source `Resource` hierarchy. PE sounds use filenames
such as `assets/audio/Dogz 5 Snd.dll/WAV-BD_SNIFF01-1033.wav`; loose WAV files
retain their relative names. `assets/audio/manifest.json` records source names,
hashes, decoded format and repair warnings. Re-running the import verifies and
reuses matching files. Files and the manifest are replaced atomically; an
interrupted import can be resumed. Do not run bulk import and the server
concurrently. Back up/copy the entire `assets` folder with your deployment;
generated source, audio and texture folders are excluded from Git.

### Explicit glue joins between poses

The lab supports `glueScripts0` and `glueScriptsBall1(index)`. The last request
before an emitted frame wins; it preserves one base ball's projected X/Y at
that next join, rather than pinning the ball for the rest of the action.
Requests survive calls/returns and actual loop execution. The default point
is the **chest**, not a paw: CAT ball **6**, DOG ball **50**. Negative or
out-of-range explicit indices select the resolved default. Added balls are
outside this selector's base-skeleton range; hidden base balls remain usable.

The model API now supplies `defaultGlueBall` and one `frameHeadings` value per
pose. Headings use the raw neck-to-butt X/Z vector, before breed moves and
attachments: CAT neck/butt **36/3**, DOG **54/49**. The signed 32-bit squared
length must be at least **500**; otherwise the API reports `null`. A valid
heading is `atan2(dz, dx) * 256 / (2*pi)`, rounded half away from zero.

At a glue boundary, the runner advances the yaw controller, then compares
**new raw heading minus old raw heading**, without normalizing that difference.
If both headings are valid and the difference is outside inclusive **-6..6**,
it adds the difference to physical yaw and normalizes the result. Timed
alignment initialized on that same frame still reads the controller's
pre-glue `channelYaw`; the next update consumes corrected physical yaw.
Interpolation uses the short glue correction, not an artificial full turn at
the signed heading wrap.

`runTrace(root, actions, resolveAction, seed, transition, resolveGlue)` accepts
an optional asynchronous metadata resolver. It receives the previous/current
frame IDs and must return matching `frameIds`, `frameHeadings`,
`baseBallCount` and `defaultGlueBall`; the existing bounded frame POST supplies
these fields. Missing or malformed metadata fails explicitly. The trace adds
`frameGlueBalls` (resolved base index or `null` for each emitted frame) and
`completionGlue` (unconsumed selector or `null`). Completion requests never
alter the last frame. A glue command before the first emitted pose fails
because the isolated lab has no preceding actor pose.

`prepareTraceModel` validates the geometry/timeline match. For traces with a
glue join, the renderer accumulates screen-plane translations, uses the first
frame as its fixed centering/ground reference, and holds the anchor throughout
interpolation at the join. Camera changes recompute the projected corrections.
No-glue traces and ordinary playroom models retain their old centering and
grounding behavior. This is an orthographic preview, not recovered world-space
movement, perspective-depth anchoring, or automatic paw planting.

**Try a dog breed, species:DOG, action 205, variant 0, seed 1, transitions off.**
Its ten frames are **3461-3465**, then **3476-3480**. The chest is glued at
displayed frame **6**; raw headings there are **61 -> 59**, so no yaw correction
is needed. Actions **98** and **204**, variant 0, also execute their original
glue/cue joins. Tests check the actual projected anchor at multiple camera
angles and interpolation samples, not merely the presence of a command log.

Read-only native evidence: `GetGlueBall` at `0x47e790` bounds selectors using
the `[Num Ballz]` field paired at `0x46ed63..0x46ede5`; default resolution at
`0x4709f5` uses the second `[Key Balls]` entry, then zero. CAT/DOG heading
calculation is at `0x45bbeb` / `0x46083b`. Static initializers `0x45e620` /
`0x4633e0` copy the verified binary64 full-circle constant
`6.283185307179586` into their runtime divisors. `CheckAlignment` returns the
raw difference; `0x4851cb..0x485216` gates yaw correction and calls
`MoveFrameRectBall` (`0x454c80`). The optional head adjustment is gated by
`lookAtUser0`, which remains unsupported. The separate depth-correction flag
starts zero in the BallState constructor and its non-default mode is not
implemented. This evidence is disassembly, not original-engine execution.

Automatic glue/alignment insertion from action metadata, predictive
`alignBallToPtSetup3` clone/advance/restore behavior, head/eye targeting, and
exact original rendering remain unsupported.

### Conditional blocks and frame cues

Chance blocks evaluate `roll < threshold`, with the roll in 0 through 99.
The reproducible research RNG determines the roll; it does not match the
Windows game's random stream. Else blocks invert the previous block result at
the same runtime nesting depth. This also applies after counted loops and
across action calls, not only to a syntactically adjacent chance block.
Else without an initialized result fails explicitly. Callback, dialog, listen
and alignment blocks remain unsupported.

For example, **SCP/CAT, action 1250, variant 1**, with state transitions disabled:

| Seed | Branch | Called action | Frames |
| --- | --- | --- | --- |
| 1 | Chance entered | 76 | 11176 through 11184 |
| 1500 | Else entered | 80 | 11201 through 11209 |

`cueCode1` records a cue signal instead of skipping it. Supported IDs are 0
through 31. Bits accumulate until the next emitted frame and then reset;
repeated cues set the same bit without toggling it. Cues can cross action-call
boundaries. Signals after the last frame remain completion signals and are
not attached retroactively to that frame.

The runner returns:

- `frameCueMasks`: one unsigned 32-bit mask per emitted frame.
- `cues`: ordered records with `code`, zero-based `frameIndex`, `actionId`,
  `scriptIndex` and original `wordOffset`. A record at `frameIds.length`
  belongs to completion, after all motion.
- `completionCueMask`: the remaining flags at trace completion.

The execution log retains cue commands and branch decisions. Use **Inspect
trace frame** to pause and inspect the cues at an exact displayed frame.
For **CAT action 15, variant 0**, the twelve frames run from 2807 through 2818;
displayed frame **9** has cue **19**, and frame **12** has cue **20**.
These are frame positions in the emitted trace, not verified native timing.

Cue flags are **signals only**: they are not yet dispatched to sound, footsteps,
object interactions, or other world-effect consumers. The original footstep
handler reads some of these flags, but reproducing those consumers is separate
work. The lab never substitutes invented sounds or effects.

### Automatic state transitions (experimental)

Enable **Insert state transitions**, enter an **Initial state ID**, then run the
trace. This changes both the selected action and nested/repeated action calls:
eligible connecting actions are inserted before an action whose start state
requires them. The log records those insertions and declared state changes.
Leaving the checkbox off preserves the earlier control-flow-only behavior.

For a visible example, select **SCP/CAT, action 12, variant 0**, set the initial
state to **40**, and enable transitions. The runner inserts action **10** to get
from state 40 to 130, then executes action 12 to reach state **116**. The result
is **23 frames**: eight from the connecting action and fifteen from the selected
action, rather than just the selected action's fifteen frames.

Cue-bearing bridges now work too: from state **130**, **CAT action 10** inserts
action **525**, producing **17 frames**. Both cues 19 and 20 are present on
displayed frame 9, and the final state is 130.

Only actions marked eligible by metadata word 2 (zero-based) can connect states.
A differing start/end state alone is not sufficient. The first eligible action
in ascending action-ID order wins a duplicate edge; the log reports duplicates.
Search prefers one action, then two, up to five. For four- and five-action paths,
the native tie order prioritizes the first and last intermediate states before
the interior states; a generic breadth-first search can choose a different path.

The header's preserve-state value leaves the current state unchanged at action
boundaries and bypasses transition insertion. The initial/default-state value
also has special bypass behavior. These are numeric state semantics, not names
or meanings guessed for individual poses. Cat and dog preserve-state values
differ (0 and 1 respectively).

State-aware traces still omit automatic alignment and automatic glue insertion,
motion directives other than the supported channel-0 yaw modes and other actor effects. An unsupported connecting script,
missing route, or absent action stops the whole preview explicitly. Downloaded
state extensions and species/breed merging are not enabled. Transition search
has a 100,000-work-unit budget per request and accepts at most 4096 states and
20,000 action records; inserted actions also share the runner's existing limits.

#### Native evidence for the supported control flow

Read-only x86 disassembly of the supplied executable established the following.
Addresses below are virtual addresses in that executable, not portable offsets.
Its SHA-256 is
`908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab`.
No original implementation or extracted binary payload is bundled.

- `ScriptSprite::PushScript`, `0x481119` through `0x481162`, expands `sequence2`
  inclusively upwards or downwards before execution. Random sequence operands
  are resolved during preparation, so loops reuse the expanded sequence.
- `PopScript`'s `playAction2` handler reads an action ID and a repetition count;
  nonpositive counts enqueue nothing. The loop at `0x483511` calls
  `PushStoredAction` once per repetition. `PushStackList` is called once before
  this loop; `PushScript` appends the scripts to that child queue in preparation
  order. Calls resume the parent queue after the child queue drains.
- The counted-loop branch at `0x482b5b` reads the count. At `0x482d72`, zero
  skips the block; nonzero counts save the loop body position.
  `endBlock0`, `0x4838ab`, decrements and repeats while positive, except that
  `999` never decrements. Negative loop counts are not enabled in the runner.
- `Stack::ResolveRand`, `0x48d6c0`, uses an inclusive span for ordered literal
  bounds. It calls a shared random source; the runner deliberately does not
  claim to reproduce that source, its buffering, or its consumption by effects.
- The chance handler, `0x482b91` through `0x482bda`, compares a random value
  modulo 100 strictly against its operand. The else handler at `0x482c5c`
  tests the previous result at the current block depth for zero and stores
  its inverse. Block results are sprite-level state, not local variables in
  each called action.
- `cueCode1`, `0x4847f7` through `0x484838`, ORs a shifted bit into the cue mask.
  `IsCued`, `0x47e620`, tests that mask. `PopScript`, `0x482723`, clears it
  at the start of the next script-advance call. `CheckForFootstepCues`,
  `0x4861d0`, is a separate consumer, not part of cue flag assignment.
- `LoadScripts`, `0x47dc29` through `0x47dc44`, copies the four header words into
  state-count, default-state, preserve-state and extended-state-count fields.
  At `0x47e29b` through `0x47e3ac`, it adds differing-state actions to the
  transition table only when the 16-bit field at action-record offset `0x14`
  is nonzero; an occupied edge is retained rather than overwritten.
- `BuildTransition`, `0x47f810` through `0x48032f`, searches the table for one
  through five actions, scanning intermediate numeric states in the order
  described above. This is a bounded ordered search, not arbitrary pathfinding.
- `PushTransitionToNeutralPos`, `0x480330`, bypasses matching, preserve and
  default states before building a bridge. `PushStoredAction` plans transitions
  and advances the queued end state before another repetition is prepared.
- `actionStart1` at `0x482870` and `actionDone0` at `0x482989` update the live
  state from the action's declared start/end unless that value is the
  preserve-state sentinel. Nested calls plan from this live state.
- `PushStoredAction` also inserts alignment commands. Only its declared-state
  and transition-planning behavior is modeled here; alignment and other
  actor-level operations remain outside the trace runner.
- `UpdateRequestedFudgerList`, `0x4813a0`, selects 59 individual channels,
  each 184 bytes; zero selects the first channel, not all channels.
  `GetXYZRotation`, `0x47f600`, returns that channel's current value as Y.
  `UpdateFudgers`, `0x485960`, applies it to the ball-state yaw at `+0x31f8`.
- `setFudgerDrift2`, `0x483a2e`, selects channels and calls `SetDriftTarget`,
  `0x469cd0`, which stores the increment and sets update mode 3.
  `InternalUpdate`, `0x46a4f0` through `0x46a50e`, adds that increment to the
  input angle and normalizes circular modes. `NormalizeAngleFunc`, `0x490760`,
  uses a 256-unit period with signed half-turn endpoints.
- `PopScript` assigns the selected frame at `0x484a80`, then dispatches
  `UpdateFudgers` at `0x485167` before subsequent alignment/geometry work and
  returning at `0x48535d`. The isolated trace steps yaw before recording each
  output pose; the subsequent native alignment corrections are not reproduced.
- `InitMath`, `0x4906e9` and `0x4906f3`, assigns the named cosine and sine table
  pointers. `XBallz::sRotatePoint`, `0x456080` through `0x4560af`, uses these
  tables for `x' = x*cos + z*sin`, `z' = z*cos - x*sin`, establishing the yaw
  sign used in the browser. Native fixed-point geometry rounding is not emulated.
- `InitScriptSprite`, `0x47ccf5` through `0x47cd29`, initializes yaw as circular
  mode 1, calls `SetDefaultAimRate(1000, 3, 90, 0)`, and sets its aim-disabled
  byte. The Fudger constructor at `0x469a40` initializes velocity to zero and
  the reset target to `INT_MAX` (no target).
- `SetAimTarget`, `0x469be0`, selects mode 2 without touching the enable flag
  or velocity. `SetAimRate`, `0x469c90`, scales by the double 0.01 and derives
  acceleration with a minimum of 1. `SetDefaultAimRate`, `0x469c10`, retains
  negative optional settings and saves rate/acceleration/damping for reset.
  The SCP defaults handler at `0x483e38` passes its four settings in that order.
- `DoFudgeModeAim`, `0x469e40` through `0x46a1b4`, contains disabled-aim bypass,
  shortest angular difference, bounded stopping-distance summation divided by
  `(braking + 1)`, raw-target capture/braking comparisons, speed clamp, signed
  half-away rounding and velocity damping. `MinDiffAngle`, `0x490730`, gives
  positive 128 for either half-turn tie. The conversion helper at `0x594300`
  dispatches to imported `_ftol`; constants 0.5 and 0 are at `0x5a9570/78`.
- `Reset`, `0x469b80`, restores the saved rate fields. With yaw's no-target
  sentinel, it sets mode zero without clearing velocity, target or enable state.
  The enable handler at `0x483d1f` clears only the aim-disabled byte.
- `alignFudgeBallToPtSetup2`, `0x484720`, sets the positional selector to -12
  (no ball-position correction), arms the request, and calls `SetupAlign`,
  `0x469cf0`, to retain a per-channel pending target. The go handler at
  `0x484701` only queues initialization when the request is armed. The stop
  opcode's dispatch entry goes straight back to the command loop at `0x48272f`.
- `InitializeAlignRequest`, `0x4817a0`, scans future prepared words and restores
  the script cursor. It counts frames through `0x481843` and calls each
  channel's `AlignOverStepsGo` at `0x48187a` only for a positive count.
  `Stack::Skip`, `0x48d680`, skips random operands without evaluating them.
  Initialization is called at `0x48533b`, after that frame's Fudger update.
- `AlignOverStepsGo`, `0x469d00`, consumes a pending channel target, resets
  cumulative motion, computes angular difference/count and selects mode 4.
  `InternalUpdate`, `0x46a516` through `0x46a577`, applies successive truncated
  cumulative differences and returns to idle when the count expires.
- Positional setup follows a different path: after the yaw setup, selector -12
  exits at `0x481888`; an actual ball selector uses `Clone` (`0x47c550`),
  speculative `PopScript` advances, `GetBallOffset` (`0x455140`) and
  `RestoreFromClone` (`0x47c5d0`) before computing screen-position correction.
  `ProcessAlignRequest`, `0x4816f0`, applies that correction to the sprite rect.
  This clone/predict/restore path is **not implemented**.
- `ResetParams`, `0x47edfc` through `0x47ee02`, clears the active/pending
  positional request flags. `GetGlueBall`, `0x47e790`, can fall back to a
  species-data default for invalid/special IDs; that default mapping and
  `MoveFrameRectBall` (`0x454c80`) remain separate, unresolved planting work.

### Verified SCP structure in the supplied installation

- A 62-byte `PFM_[V2.001]` header is repeated exactly as a footer.
- At byte 62 are four 32-bit header words: state count, initial/default state,
  preserve state, and extended-state count. The latter two remain available
  as raw `headerWords` as well. Action count is at byte 78.
- The action table begins at byte 82, with 32-byte records. Each contains an ID,
  script count, start/end states, twelve metadata bytes, and a script-pool word
  offset. Metadata remains available raw; only the verified transition-eligibility
  word is currently exposed as a named boolean.
- A 32-bit pool length follows the action table. Script lengths include their
  own length word; action offsets must resolve to actual script boundaries.
- Opcode tokens begin at `0x40000000`. Command names, operand counts and raw
  type signatures come from 48-byte records discovered in the executable.
- Operands can contain prefix `rand2` expressions, including negative bounds.
  All 34 supplied resources have at most one expression level inside an operand.
  The decoder can preserve deeper synthetic expressions, but that is not evidence
  of support for random expressions nested inside other random expressions.
- The original descriptor for `setFudgeAimDefaults5` declares five operands but
  contains six type characters (`f#####`). The decoder preserves that discrepancy
  and uses the explicit count, not a guessed arity from the name or signature.

The supplied files yield 100 command descriptors and 34 unique SCP resources:
6,118 action records and 16,021 scripts. These counts describe the tested
installation, not a promise that every Petz release or modified breed has the
same structure. Species and breed script overrides are not merged yet.

## Fidelity boundaries

These boundaries describe the **default playroom**. The coat inspector has
separate opt-in texture and anatomical experiments described above; these
have not yet been integrated into the playroom.

Playroom breed rendering is approximate. Added ear/body geometry is now included, but
attachments use fixed XYZ offsets rather than recovered animated local axes.
Textures, fuzz, paintballs, full breed proportions/scaling, Project Ball,
random LNZ variations, exact outline rules, and original rendering order are
not implemented. Consequently some breeds still look substantially different
from the original game.

Nonzero add groups stay hidden because their activation behavior is unresolved.
Optional size-reference offsets use static base-ball sizes. Negative size
markers such as the Dogz tongue marker stay zero-sized; their dynamic sizing is
not reconstructed. Optional extra Linez fields are retained but not interpreted.
The in-browser inspector displays these limitations from the model response.

The scene is a background image, not the original interactive environment;
movement uses a rectangular prototype floor rather than decoded scene geometry.
Needs, feeding, chasing and movement are new prototype logic, not recovered AI.
There is no original genetics, breeding, growth, automatic playroom sound, mini-games, clothing,
toy behavior, multi-pet interaction, or `.pet` import/export.
The original breed and scene DLLs also contain executable code; extracting their
resources alone does not reproduce that code's behavior.

## Implementation

- `petz/assets.py`: bounds-checked x86 PE resource reader; partial LNZ,
  BHD/BDT and BMP/DIB decoding. No `LoadLibrary`, executable launching or extraction.
- `petz/server.py`: local development HTTP server with fixed static/API routes.
- `petz/scp.py`: independent SCP reader, executable descriptor discovery, nested
  expression decoder, and restricted frame-trace compiler.
- `web/`: browser UI, Canvas rendering, prototype simulation and local save.
- `web/renderer.js`: isolated model projection and tapered-line renderer, shared
  by the playroom and browser regression tests.
- `web/script-vm.js`: bounded, browser-native control-flow trace runner.
- `web/transitions.js`: transition eligibility, bounded ordered path search and
  special-state handling.
- `tests/`: generated binary fixtures and HTTP tests, plus opt-in local-asset tests.

Malformed or unsupported resources produce visible errors instead of substitute
assets. An invalid existing browser save is left untouched and saving is disabled
until its `petz-online.prototype.v1` localStorage entry is explicitly cleared.
PE data is cached in memory (up to six files); restart after importing asset updates.

## Validation

No installation step is needed:

```powershell
python -m unittest discover -s tests -v
```

Include every installed breed and scene, all original species animation frames,
and all species/breed SCP resources:

```powershell
$env:PETZ_GAME_DIR = 'D:\Others\Petz 5'
python -m unittest discover -s tests -v
```

To validate the imported bundle, including all 938 animations and 34 script
resources, while explicitly denying filesystem reads outside its asset folder:

```powershell
$env:PETZ_ASSETS_DIR = Join-Path $PWD 'assets'
python -m unittest discover -s tests -p test_import_assets.py -v
```

The integration tests require locally supplied game files. No original binary
fixtures or extracted payloads are committed to Git.

With the server running, open **http://127.0.0.1:8000/tests/renderer** to run the
dependency-free browser renderer tests. They use synthetic geometry and do not
read or write browser saves. Tests cover taper widths, zero-width/coincident
endpoints, interpolation, rotation, yaw wrap and turn direction, independent
camera/script angles, omissions, rasterized line colors, projected glue joins,
fixed-reference anchor pixels, unchanged no-glue output, and
source-model immutability. This is not a visual-parity test against Petz 5.

Open **http://127.0.0.1:8000/tests/scripts** for synthetic script-runner tests.
Add **?installed=1** to also test imported original assets (the historical flag
name does not require an installation when using the project-local server): the
original action traces above, their
frame-geometry responses, automatic transitions, cue positions, both paths
of an original chance/else action, CAT 1244's yaw timeline, CAT 1's enable/cue
behavior, and changed rendered pixels for drift and synthetic-caller aiming.
Synthetic aiming tests cover acceleration/braking, damping, signed rounding,
wrapping, enable/mode separation, reset, rate/default handling and work budgets.
Timed-alignment tests cover delayed initialization, lexical frame counting,
lookahead random draws, fractional truncation, call boundaries, no-request
go/stop semantics, original DOG 291 turning and synthetic-caller CAT 398 alignment.
Glue tests cover exact heading thresholds, raw wrap differences, physical versus
controller yaw, hidden/default anchors, completion and call/loop boundaries,
metadata failures, and unchanged original DOG 205/98/204 joins.
These tests do not access browser pet saves. The API
accepts bounded JSON frame lists at `POST /api/frames/{breedId}`; it only reads
geometry and does not persist or execute a submitted script.

## Format research and deployment

The supplied installation has x86 PE32 containers under `.cat`, `.dog`, `.toy`,
`.clo`, `.env` and `.dll` extensions. Adult breeds include LNZ text; scenes include
BMP backgrounds; the species DLLs include BHD directories and **BDT** animation
payloads. The directory/frame layout documented in the community as BHD/BHT also
matches the sampled BDT resources in this installation.

Useful prior work:

- [Petz file-format research](https://github.com/thenickdude/petz-file-formats)
  and [animation format description](https://github.com/thenickdude/petz-file-formats/tree/master/animations).
  The implementation here independently uses Python's standard library.
- [PetzNET](https://github.com/faebots/PetzNET): a separate library documenting
  support for breed/LNZ data; not a dependency of this project.
- [LNZ field documentation](https://petz.miraheze.org/wiki/LNZ) and
  [LNZ Pro field guide](https://petz.filthyhippie.net/lnz-pro-101.html):
  corroboration for Add Ball and Linez layouts found in the installed resources.
- [OpenPetz](https://github.com/OpenPetz/OpenPetz), inspected at commit
  `6ea7ddf76ba7d4f323605fe09ce761280fa92658`: SCP research supplied initial format
  leads. The decoder here is independent, uses no OpenPetz dependencies or copied
  source/assets, and verifies those leads against locally supplied game data.

No game code or assets are uploaded or redistributed. “Abandonware” does not by
itself grant redistribution rights; keep your game files private and use assets
you are entitled to use.

Docker deployment is intentionally deferred. This loopback-only standard-library
server is **not production-ready** and should not be exposed directly. A home
deployment will need an appropriate production serving layer, authentication,
TLS, server-side save decisions, and a read-only mount of privately supplied
assets. Multiplayer and shared simulation would be separate features, not
something Docker supplies automatically.
