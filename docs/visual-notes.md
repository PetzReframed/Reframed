# Visual references and research notes

[Docs index](README.md) | [Source catalog](references.md)

The images below preserve eight anatomy, palette, texture and interview references.
Notes summarize their content and mark independently verified facts separately.
No screenshot is used as executable data, a palette replacement or an exact
native animation frame.

## Great Dane anatomy

![Jabbie's Great Dane anatomy reference with numbered base balls, colored added balls and several views](images/great-dane-anatomy.png)

**Credit:** Jabbie, as printed on the image. **Version:** the image explicitly
describes a Petz 4 breed with adjusted Default Scales and Linez widths.
The original publication URL and redistribution terms are unverified.

The diagram distinguishes base balls, added balls and their connecting lines,
and shows front/side, looking-up and yawning views. Its altered proportions are
illustrative, not a screenshot baseline for Petz 5. Left/right refer to the pet,
not the viewer. Some omitted balls and utility balls are deliberately absent.

Useful landmarks:

| Role | Left / right or central IDs |
|---|---|
| Eye / iris | Left 8 / 14; right 32 / 38 |
| Ear base set | Left 4, 5, 6; right 28, 29, 30; the first two on each side are marked omitted |
| Head / neck / chest | 52 / 54 / 50 |
| Jaw / chin / nose / snout | 53 / 51 / 55 / 56 |
| Belly / butt | 48 / 49 |
| Tail / tongue | Tail 57..62; tongue 63, 64 |

**Verified local data:** imported Petz 5 DOGMASTER agrees on the eye/iris pairs
and listed central key-ball IDs other than the snout, which is not a key-ball
row. The installed Great Dane's added-ball parent relationships match all 18
entries shown in the lower legend:

| Added balls | Parents |
|---|---|
| Left ear 77, 79, 81 | 6 |
| Right ear 78, 80, 82 | 30 |
| Tail 83, 84, 85, 86, 87 | 57, 58, 59, 60, 61 respectively |
| Tongue 88 | 63 |
| Jowls 89, 90 | 56 |
| Cheeks/mouth 91, 92, 93, 94 | 51 |

This confirms topology for this installed breed, not unchanged Petz 4/Petz 5
size, material or animation behavior. The 67 native base slots also include
utility/omitted entries not fully represented by the visible anatomy legend.
Do not compact their indices.

## Cat anatomy

![Cat anatomy diagram labeling the eyes, ears, head, limbs, tail and body ball IDs](images/cat-anatomy.png)

**Credit/version:** not identified in the image. Its authorship is unverified;
the credit on the Great Dane chart does not establish authorship of this chart.

Selected labels from the chart:

| Role | IDs |
|---|---|
| Left/right eye | 14 / 15 |
| Left/right iris | 27 / 28 |
| Left ear pair / right ear pair | 8, 9 / 10, 11 |
| Head / neck / chest | 24 / 36 / 6 |
| Belly / butt / nose / snout | 2 / 3 / 37 / 40 |
| Chin / jaw | 7 / 29 |
| Tail | 43..48 |
| Left/right wrist | 63 / 64 |

**Verified local data:** CATMASTER agrees on the eye/iris pairs, head, neck,
chest, belly, butt and nose. However, its *jaw and chin key-ball selectors*
are **-1**, despite visible anatomical labels 29 and 7 in the chart. A named
anatomical ball is not necessarily assigned to the engine's key-ball selector.
Never replace a native sentinel using a diagram label.

**Ear regression connection:** Tabby's ear surfaces use added balls 80..91,
rooted on 8..11, with 16 connecting lines. Hiding added-ball attachments leaves
disconnected rounded ear tips; it does not prove the eye solver moved an ear.
The inspector includes attachments by default and the browser regression
checks both ear surfaces. This cat-specific topology must not be replaced
with the Great Dane's different added-ball IDs.

## Palette chart

![Sixteen-by-sixteen color swatch chart](images/palette-chart.png)

**Credit/version:** not established from the supplied image. It is a visual
swatch chart, not an indexed BMP with recoverable authoritative index metadata.
Do not assign it to a palette author or sample it to replace native colors.

The [masterlist and author guide](references.md#palette-resources) make this
reference useful for understanding color ramps and specialized indices:

| Community guidance | How to use it here |
|---|---|
| 10..149 are texturable fur/paint colors | Agrees with the independently recovered normal-circle texture-remapping domain in `petz/textures.py`. Preserve indices through remapping. |
| 244 is used for outlines/irises | A useful default, not every pet's iris color. LNZ and native alias resolution determine the actual color. |
| 245 / 201 are typical dog/cat eye whites | The installed Great Dane and Tabby eye output agrees: white `#ffffff` and cream `#f4f6d8`, respectively. |
| 2, 6, 203 and 171..178 can be bred eye colors | Community lead; not a verified genome-selection algorithm. |
| 1 is a tongue color; 4 is "wizard blue" | Usage examples, not universal material or body-part assignments. |
| 253 is associated with transparency | The imported palette has magenta `#ff00ff` at 253. RGB alone does not establish transparency in every native draw path. The fork changes graphics behavior. |
| 10, 20, 27, 244 form a "draw as nose" gradient | A lead for a distinct drawing mode, not a substitute for reconstructing it. |

**Verified local data:** 19 imported breed portrait palettes have 255 entries
(including Tabby and Great Dane); the other 13 have 256. The initial two-breed
sample did not establish a universal length; the all-breed check caught that
distinction. Preserve the actual table length rather than synthesizing entries.
The selected fixture values
include 201=`#f4f6d8`, 244=`#000000`, 245=`#ffffff` and 253=`#ff00ff`.
Raw LNZ color aliases can differ from the resolved palette index; for example,
the eye renderer maps raw 0 to 245 and raw 255 to 244. Do not read raw 255
directly from a 255-entry array or append an invented color.

The installed-asset tests check the reported palette entries across the
imported breeds. They do not claim the entire screenshot is byte-for-byte
identical to those palettes or that custom palettes are supported.

## Texture and color reference chart

![Supplied texture matrix showing patterned circles across columns labeled 15 through 145](images/texture-color-reference.png)

**Collection record:** image retained on 2026-10-12; original publication unverified.
**Credit/version:** not established from the image. The palette site has
[related templates and previews](references.md#palette-resources), but this
attachment has not been proven byte-identical to one of those files.

This is a **texture/color matrix**, not another plain palette swatch or a list
of hundreds of palettes:

- Column headings run **15, 25, 35, ... 145**, sampling the same position in
  each of the fourteen ten-color ramps within the texturable range 10..149.
- Rows show texture/pattern examples; reading across a row shows how a pattern
  appears across different ball-color ramps. The leftmost column includes
  small labels/reference samples.
- The examples include solid fills, spots, stripes, mottling and checks.
  Not every colored detail necessarily follows the selected ball color:
  source indices and texture-remap mode matter.

**Use for reconstruction:** compare like-for-like texture resources, remap
modes and ball colors against the independent normal-circle remapping in
[`petz/textures.py`](../petz/textures.py). It can help reveal lost pattern
detail or an incorrect color ramp. It does not establish animation placement,
fuzz, materials, outlines, or full game rendering parity.

**Limits:** row labels are too small in this supplied rendering to transcribe
every texture name reliably. Preserve the original image rather than guessing
names. Pixel sampling from this PNG is not a substitute for the source indexed
BMP and its palette. A future exact comparison needs the matching texture,
palette, remap mode, scale and capture conditions.

## Developer-interview screenshots

Source context: [RKC thread](https://petzforum.proboards.com/thread/65792/official-interview-petz-dev).
These retained excerpts are associated with the linked thread. The inspected
page did not expose the whole interview. Speaker identity, exact game revision and omissions outside
the crops have not been independently authenticated.

### Drives and genetics

![Supplied interview excerpt discussing balanced drives and inherited or birth-assigned traits](images/interview-drives-genetics.png)

**Summary:** drives need balancing so one behavior does not dominate. Genetics
can influence choices; some preferences are assigned at birth, while traits
such as how quickly hunger develops can be inherited and mutate.

**Implication:** preserve individual differences and distinguish inherited
traits, birth-time assignment and changing runtime needs. Do not replace them
with a single random animation selector. **Open:** trait fields, distributions,
dominance/mutation rules and the equations connecting them to choices.

### Object properties and decision history

![Supplied interview excerpt about shared object classes, descriptive properties and frustration](images/interview-object-properties.png)

**Summary:** the account describes related object classes and decisions based
on the surrounding environment. Apparent edibility and actual nutrition can
differ: an attractive but unfulfilling object can increase frustration and
change later choices. The system is described as a state machine with history
effects, not one fixed "find food and eat" animation.

**Implication:** separate target discovery, perceived properties, action
execution, actual outcome and feedback. **Open:** native eligibility filters,
descriptor values, feedback storage and update timing. The recovered weighted
goal-choice primitive does not yet supply these missing parts.

### Tools and toy libraries

![Supplied interview excerpt recalling old development dependencies and possible toy library loading](images/interview-toy-libraries.png)

**Summary:** the account mentions difficult legacy build dependencies, toys as
C++ subclasses and a tentative recollection of COM-based external loading.

**Boundary:** this is explicitly uncertain recollection, not an ABI or loader
specification. The presence of PE resources is separately verified here, but
does not prove that loading model. Do not run unknown toy DLLs or assume that a
native plug-in can execute in the browser. Recover safe data/behavior contracts
before designing any replacement extension interface.

### Skeleton animation and fuzz

![Supplied interview excerpt about artist-created skeletons, ambient changes and horizontally shifted circle scanlines](images/interview-animation-fuzz.png)

**Summary:** artist-authored skeletons and ambient adjustments are described
instead of an IK system; persistent offsets can alter an animated tail. The
excerpt specifically describes Catz/Dogz 4 fuzz as small horizontal shifts of
circle scanlines for performance.

**Implication:** investigate scanline and offset behavior before introducing
generic noise, meshes or IK as substitutes. **Version boundary:** the fuzz
statement names Petz 4, not proof of the exact Petz 5 random sequence, amplitude,
clipping, material handling or frame schedule. The zero-fuzz eye raster and
animation/attachment reconstruction are not a complete fuzz implementation.

## Reproducible checks

See the [docs index](reconstruction-notes.md#reconstruction-history) for the two focused
installed-asset commands. Existing
[`check_eyelids_browser.py`](../tests/check_eyelids_browser.py) covers actual
Tabby ear surfaces and all-breed eye rendering in isolated Edge contexts.
External images and websites are not test dependencies.
