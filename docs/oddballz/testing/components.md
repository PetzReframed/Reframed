# Oddballz: component checks

[Documentation](../../README.md) | [Testing](README.md)

Component tests of the Oddballz creature, its controllers, food, sound and saved state: what each group verifies,
which original routine it follows and what it leaves open. The behaviour is described in the
[Oddballz pages](../README.md); how the Oddballz tests are organised and run is in
[Oddballz: tests](tests.md).

Conventions of this page:

- A component test is `tests/oddballz/oddballz-<component>.test.mjs`, run with `node --test <file>`. Unless a section
  says otherwise it uses small synthetic inputs (a one-ball or two-ball body, a hand-written action library, a
  recording clock or sound device) with the real interpreter, controllers and owners, needs no assets and no
  browser, and is selected by the hosted source gate.
- A **stage test** is a case of `tests/oddballz/oddballz-world-native-startup.test.mjs`. It runs the real playpen
  on the committed `resources/oddballz` tree with fixed inputs and a fixed clock; `tests/oddballz/asset-suites.txt`
  lists the complete suites that run in the Oddballz browser job.
- Addresses such as `1068:7e83` are segment and offset in the original 16-bit program. The routines were read
  statically; the original program and its scripts were not run by any test here.
- Sine, cosine, tangent, arctangent, arcsine and power use the JavaScript `Math` functions around the stored native
  constants and x87-style arithmetic. Bit identity with the x87 transcendental results for arbitrary input is not
  established anywhere on this page.
- A component test establishes the component. It does not establish browser gameplay, device playback, or that
  the public playpen reaches the state; that is said once here and only repeated where a section has a narrower
  limit.

## Two eggs entering the funnel together

A stage test lifts Walret and Honker from their stock slots and drops them above the funnel with ordinary pointer input. It checks overlapping falls, Walret back in its slot while the funnel remains open for Honker, and both eggs home before it closes. Several creatures sharing a funnel is a Reframed feature. The bounded check uses a deterministic clock.

## Returning an egg over an occupied slot

In the stage-input check, the player lifts downloaded 102 from tray slot 12, holds the second mouse button, and releases the first over Skorch in slot 11. Both home markers reappear. Releasing the second button leaves both eggs in place. A fresh press on slot 11 selects Skorch and hatches it, while 102 retains its first-visit flag. The check uses the installed egg slot records and original state updates. Browser delivery of this exact button sequence remains unverified.

## Oddballz input, return and presentation components

**Stage tests with Fire and Snow.** On the seven-egg retail stage, Quadrapus passes the Fire grip and the free-hand
stroke cases. A fast throw toward Quadrapus leads from stock response 196 through walking, stalking and pouncing to
a paw grip on ball 66. A complementary case starts from a player-thrown Fire gripped on ball 66, waits for the
cooldown, then submits event 147 with its authored response 182: action 704 plays, fear reaches 100 and Fire is
thrown with positive speed exactly once. This verifies how the accepted response releases the toy. The strict
player-driven sequence of the original (launch 147, fear response 182, action 704, physical release) is not
covered: in that case Fire launched Snow eight ticks after capture, the Brain chose 185 for event 147 while the
priority-99 throw response still had 67 ticks of protection, and creature event 167 then selected response 290 and
interrupted the grip.

**Stroking.** The stock Quadrapus Fire stroke starts with the loose Fire as the real walking target; the touch
takes Quadrapus from walking local 25 through petting entry 47 to active petting 48, and the movement target is
cleared when the stage publishes that update. A separate interpreter case moves the toy while earlier walking
frames are still queued: contact continues on both frames and ends when the queued clear executes. The dangling
cases observe a right pickup clearing movement before the cursor changes and clearing gaze later in the same
entry. The stage test `stock Dynaroo accepts a coat stroke while still fluffed by a Snow shot` (tray hatch, shelf
pickup, Fire release, coat press) observes packet [22, 148, 214], visible coat fuzz, local history 61, 47, 48 and
one Snow hit still recorded after the stroke. `tests/oddballz/oddballz-petting-input.test.mjs`, `stroking a sprayed
creature clears the visible fuzz and settles two Snow contacts`: holding a toy blocks the stroke; with a free hand
the exit clears exactly 67 fuzz values, resets the two-hit counter and the response-214 cooldown, and reports
event 149 to the stage and the Brain.

**Pointer binding.** `tests/oddballz/oddballz-page-input.test.mjs` exercises the page's pointer binding with the real
input sampler and synthetic event targets: scaled mouse coordinates, ordinary double-tap pairing, cancellation,
lost capture, clean-up of a secondary contact, and blur.

**Authored first hatch.** `oddballz-authored-hatching.test.mjs` passed with Alder's LNZ, version 11 BHD/BDT,
SCP and indexed filmstrip opened through the bundle loader. A pointer drag and release left the egg at (80, 100).
The test observed `DroppedA`, an emergence pose while both owners were visible, and painted pixels in the
creature rectangle after the shell returned to the Shelf. The newborn was out and age 1. The original handler
at `10d8:0626` opens the shell, selects action 1020 for a first retail hatch, shows the creature on its third
update and consumes cue 0 to retire the shell. Frames 1 and 2 and the coat colours belong to Alder's authored
script and model. With the initial small model, the stronger packed-RGBA check found just two opaque gray
102 coat pixels in the first post-cue rectangle. With larger authored diameters and wider ear spacing, the same
native scale and projection produced 334 opaque coat pixels. Gray 102 occupied 182 pixels, gray 136 and 153
occupied 76 each, and gray 119 was absent. The component requires at least 16 such pixels across at least
two shades. Retail species frames and exact
colour comparisons require their separate stock checks.

The component advances the slider clock 30 ms per world update, matching the timer requested at `11b0:18a3`.
It waits for the hatch conditions within 1,500 updates. It sets no fixed emergence time or 20 ms update
requirement. The browser's Normal speed models the Windows timer tick (about 54.9 ms); elapsed hatch time at
that speed and on physical devices is outside this component check.

**Authored coat contact on recall.** The fixture hatches Alder, returns it through the funnel and recalls the same
tray egg. The first button press reaches the body point before cue zero, when that pose supplies no coat hit at
the point and the Cat is inactive. A fresh press after the emergence cue hits exposed coat during local 83,
enters petting and restores egg takeability. The paired replay verifies the active animation timer on a recall
without a coat press. Both checks run in the install-free fixture stage.

**Presentation.** `tests/oddballz/oddballz-frame-buffer.test.mjs` mounts the real page against a tiny synthetic
bundle, an empty hatchable map and a one-frame header, delivers four timer updates and a resize, and compares each
canvas size with an independently drawn frame converted byte by byte. It verifies exact copied pixels and one
`ImageData` per stage size (not one per publication), all 256 palette entries, destination offsets, untouched
sentinels, the default independent output and rejection of an invalid destination, and that the part of a new
picture that changed (`updateOddballzShownPicture`, see [Oddballz playpen cost](../playpen-cost.md))
is found as the comparison of every pixel's colour finds it: the same words and box over widths from 1 to 1,280, a
palette of distinct colours and one where many indices share a colour, and pictures that do not start on a four-byte
boundary. On a synthetic 375 by 300
frame the conversion loop alone took 536 to 807 microseconds with separate channel writes and 168 to 305 with the
packed palette (Node, 16 conversions per sample). That is an allocation and byte result; no browser timing,
garbage collection or frame rate was measured.

**Return to the egg.** `tests/oddballz/oddballz-enter-egg.test.mjs` uses the real script, state, filmstrip and
owned-content routines: action selection and its random draws, cue before step, the order and geometry of the
formation run, completion and leave clean-up, slot preservation, and exactly which carried contents are owned or
excluded by type. A pending uninterruptible action is finished before the egg script is aligned.

## Oddballz materials, catalog and interaction prerequisites

- **Added balls** (`oddballz-added-balls.test.mjs`): the material fix-ups and the rendering branch for added
  balls. `oddballz-dynaroo-model.test.mjs` checks both added balls of the real Dynaroo model at three directions
  with synthetic texture pixels and exact resource hashes; it has no cases without the assets and is therefore not
  in the source gate.
- **Exporter** (`tests/oddballz/test_oddballz_bundle.py`): runs in memory without assets or picture codecs and
  verifies the hatchables, the DI texture stems, deduplicated texture resources, the hashes of padded LNZ and
  unpadded script data, and Honker's handling.
- **First-hatch sound.** The stage tests use original action 1020 and its call of action 720, sound IDs 180 and
  181, and the selected egg's own table and WAV. Each of seven independently created stages starts the selected
  recording through the Wave device; a recording AudioContext verifies samples and start calls. The eight bundled
  WAVs are 306,149 uncompressed bytes. On a normal jar press with the stock initial seed, the Grub's first script
  layer selects its fear cue and passes the correct WAV to the device. Audible playback is not verified.
- **Honker and the seven eggs.** Stage tests cover Honker's original assets, a first-slot hatch, drawing, carry,
  funnel return and reselection. Both stock ages omit both whisker anchors; the live draw preserves the shared
  twitch counter and the random stream; separate visible-anchor cases check depth, clipping at the stage edge and
  tile-major advancement across two actors. The catalog resolves 54 authored egg and form combinations.
- **Hit, point and petting queries** (`oddballz-creature-interaction.test.mjs`): signed rectangle offsets, the
  retained reverse draw order, omissions, strict padded bounds and first-hit rejection.
- **Script interruption** (`oddballz-script-interruption.test.mjs`): safe boundaries, operand skipping without
  random draws, nested stack promotion, the mode-1 fallback and mode-2 controls. The interrupted-stack reader
  refuses empty or truncated input instead of walking stale words; a valid stack follows the native scan, compact
  and promote order, with no added delay or skipped draw.
- **Pickup geometry** (`oddballz-pickup-geometry.test.mjs`): the original float32 scale ratio is captured before
  posing, ball 36 uses its nominal scaled diameter (not a posed radius), and dangling alignment uses the diameter
  captured before the script step. Negative values, signed-word wrapping and unclamped stage coordinates are
  covered. A zero default scale is refused explicitly; what the original's invalid float conversion yields there
  is not established.

## Oddballz motion arithmetic and held-state preparation

- **XFudger** (`oddballz-fudger.test.mjs`): modes 0, 1, 2, 3, 4 and 6, immediate override, limits, reset and
  defaults, aim, suspend and resume, with signed word and long conversions, x87 arithmetic and double-store
  boundaries. Alignment accumulates fractional steps without a forced final snap. Mode 4 uses the old velocity
  before deceleration, adds drift after angular wrapping and keeps the original's extra zero-velocity update at
  the negative endpoint. Zero divisors whose original result is not established are refused explicitly. The first
  five controller defaults are pinned here; the whole bank is covered below.
- **Throw motion** (`oddballz-throw-motion.test.mjs`): the adapter stops tilt, then roll, at the script verb and
  prepares the release only after the body's frame update and the done-alignment tail. Its scan preserves the
  read position and the original use of random draws; pointer weighting keeps two separate truncations and the
  signed-word limits. The short-animation branch resets rotation and returns before touching the translation
  controllers (the original jump at `1068:7e83`).
- **Dangling, state 0x23** (`oddballz-dangling.test.mjs`): the real interpreter and controllers with synthetic
  poses and food state: all four drift choices, the sound-stop random draw even when silent, the short-circuit
  order of fear and slider tests, food and funnel decisions, signed wrapping of the choice counter, the captured
  ball diameter, the two-sample button release and leave clean-up.
- **After the drop, state 0x24** (`oddballz-post-dangling.test.mjs`): original drop selection, floor tests against
  the captured height, wall detection from the physical pointer, turn-back actions, exact order of random draws
  and real throw set-up. The fixture starts in a playing state, because the native `transitionTo` adds no frames
  from the library's start state. Brain states 7 and 17 are explicit boundaries.
- **Eyelids** (`oddballz-eyelids.test.mjs`): the original partial-disc raster of type -2, the indexed lid colour,
  selection by eye height and tilt, orientation derived from the nose and the shared sign continuity. The
  fixtures use hand-tabulated small spans, synthetic poses and exact expected pixels; they neither generate the
  large span tables nor load game assets, so eye appearance on real resources is not verified. Missing nose
  geometry is refused explicitly.

## Oddballz funnel, scale bounds and script controllers

- **Funnel, state 0x25** (`oddballz-funnel-return.test.mjs`): entry, signed-word movement, scale targets, recovery
  from an early closure, exact return to tray and slot, and leave. The group also verifies that both signed
  eyelid tilts reach the drawing adapter.
- **Scale bounds** (`oddballz-scale-bounds.test.mjs`): the LNZ parser reads the four original scale-bound sections
  independently. A missing or failed scan keeps the inherited value; a fresh model begins with four zero words,
  without inferred ranges. World loading shares the active model's bounds and replaces that reference on another
  load. The cases use a one-ball synthetic BDT and SCP.
- **Script verbs on a controller bank** (`oddballz-script-fudgers.test.mjs`): single and group selectors, selector
  82 as the original alias of bank 21, one random evaluation per operand, configure against rate and reset,
  immediate override, aim, suspend and resume, and the ball-count sentinel of alignment, whose operands are
  evaluated in source order. In the held state the queued disable-aim verb of clear mode 2 runs after the entry
  handler has enabled pan.

## Oddballz cached creature dimensions

`oddballz-creature-bounds.test.mjs`. Pose cache hits and misses write the caller's four original bounds words,
which are outside the cache key. The aligned-frame and end-of-update publication copies those words into the
Sprite's retained local-bounds snapshot; later pose queries or changes of screen placement do not replace the
snapshot. Global transitions must take dimensions from the published snapshot and not force a fresh pose. The
reference oracle on original resources was updated for these state writes; its replay on the resources is not
part of this test.

## Oddballz pose controllers and native pointer owner

- **Per-frame shape words** (`oddballz-pose-shape.test.mjs`, `oddballz-shape.test.mjs`): they change the copied
  pose before added balls are placed, in the original order body, leg, face, head, ear, foot, with signed
  arithmetic and animated radius overrides. Cached animation frames and persistent ball sizes are unchanged.
- **Added groups and body application** (`oddballz-added-groups.test.mjs`, `oddballz-creature-fudgers.test.mjs`):
  group mutation keeps the unsigned percentage conversion, the stored-double and x87 products, signed visibility,
  the two-word mask aliases and the original repair of draw order. The pose cache separately requires current
  group geometry, a port correction described in [added-ball groups and cached poses](../bugs/original/added-ball-groups-reuse-stale-poses.md).
  Controller application keeps the two updates of bank 30, the asymmetric eye mapping,
  model-relative scales, signed narrowing in AX and Y-before-X translation before publication.
- **Indicator poses** (`oddballz-indicator-pose.test.mjs`): controller-driven group changes must produce current
  marker geometry and bounds while preserving the body's stage anchor. The focused results and their limits are
  recorded in [the cache bug page](../bugs/original/added-ball-groups-reuse-stale-poses.md#verification-limits).
- **The 76-controller bank** (`oddballz-full-fudgers.test.mjs`, `oddballz-fudger-swing.test.mjs`): the factory
  preserves every recovered configured setting, including the original overwrite sequence of bank 9. For fields
  the original never initialises the port uses zero; that is a deterministic choice of the port, not evidence
  about the original allocator. Unconfigured translation and Morph controllers get no invented 1000-rate
  configuration. Swing arithmetic keeps target history, energy, the square roots at turning points, clipping and
  suspension.
- **Dimension capture** (`oddballz-lifecycle-capture.test.mjs`): physical pointer history is independent of the
  mutable virtual cursor. A changed global state and the hatch leave take dimensions from the published
  local-bounds snapshot without posing again.
- **Cursor** (`oddballz-cursor-sprite.test.mjs`): the hidden type-5 Cursor stores its sampled virtual point before
  pointer dispatch. Its owner survives a creature reload and is found by identity; a missing native host or the
  type-12 fallback is refused explicitly. Signed centre sums are recovered only for the verified rectangle set
  and move paths.
- **Storage isolation.** The isolation gate (`oddballz-shell.test.mjs`) checks the actual local imports and the two
  permitted shared modules without a frozen list of module names.

## Oddballz supplied-bank lifecycle and stored points

- **Library load** (`oddballz-fudger-alignment-lifecycle.test.mjs`): loading resets all 76 controllers after the
  stack and look reset, in the native callback order and keeping identities; an ordinary clear leaves them.
  Sentinel alignment counts the remaining frames, respects all three delimiters, restores the stack position even
  on failure and keeps standalone random draws without evaluating skipped operands.
- **Swing set-up.** It happens before layer execution, with both stored point words captured before either
  controller callback, and takes effect only when the queued enable verb executes after the first frame of the
  held action. A real layer sound observation pins the order set-up, layer, body.
- **Stored point.** The creature setter keeps signed-word centre arithmetic and an independent published
  rectangle. Final publication compares the bounds or the pose key; an intermediate aligned frame leaves the
  stored point untouched; a negative half unit narrows to integer zero as in the original. Construction, pickup,
  centring and funnel movement share the setter.
- **Funnel owner** (`oddballz-funnel-owner.test.mjs`): the funnel's Cat branch uses state 23 and the creature's
  real stored point. A missing stored point fails explicitly; neither the current mouse nor a forced pose stands
  in for it.

## Oddballz pickup check component

`oddballz-pickup-check.test.mjs`. The native pickup check takes, in source order, a fresh right-button press, the
global held flag, the posed square of ball 36, then the resolved shelf rectangle and the stored Cat point. Its
inclusive edges and the z-specific shelf refusal keep the native rule for updating the local and global held
flags. Success enters the real state-23 handler with the real controller and script components. The state-65
emotional request is refused explicitly instead of substituting a default response.

## Oddballz look tracking

`oddballz-look-tracking.test.mjs`. Look verbs and persistent target tracking update head rotation, head tilt and
the eye targets in native order; head cock is untouched. Projection uses the current neck pose from the published
rectangle, not an intermediate alignment rectangle or the creature's centre. Persistent target points are copied
before projection, tracking precedes the swing and layer callbacks, and an aligned look at the user corrects head
aim only outside the original six-unit facing boundary. Layered look and controller verbs keep the native operand
skipping; integer-zero eye arguments are normalised and the rectangle is snapshotted before the neck index is
read. The cases use fixed axis and 3-4-5 arithmetic oracles, signed limits, real controllers, callback
observations and controls without a bank. Aiming at a target sprite and unknown point owners are not covered.

## Oddballz base emotion expiration

`oddballz-emotion-expiry.test.mjs`. The timer prehandler of ten records uses signed WORD decrements and removes
the first matching ID. Compaction deliberately leaves the shifted entry unprocessed in that tick; inactive records
and the final historical timer word are kept; only positive cooldowns decrement after the record pass. Base
effects 0 to 86 use the original controller mapping, the shared percentage reset, the random draw for age
resistance, the scale clamp and the upper-bound exception of state 0x5c. These are timed shape effects, separate
from the Cat +0x414 animation requests below. Eye effects resolve tools 12, then 13, and remap before they mutate;
a suppressed or remapped effect still removes the queued ID. Missing owners and non-base effects fail explicitly,
and no unused native request words are invented.

## Oddballz timer owners and food selector correction

`oddballz-emotion-owners.test.mjs`. Each world owns the 179 shared percentage and default entries. Static
percentages start at zero and survive a creature reload; the native reset writes default 0 for IDs 0 to 86 and -1
for 87 to 178. The Cat owns ten timed pairs of ID and timer, separate from frame events. Start-up clears the IDs;
a reload clears only IDs and defaults in place after the script has loaded, keeping timer history, percentages
and cooldowns. The two cooldowns the original leaves uninitialised start at zero in the port (a deterministic
choice, not a claim about the original allocator). A malformed library and a live random observation cover the
reset boundary.

Foods 9 to 11 clear only the native word at field 8235, and only when it equals Cat type 8; the Sprite's real
holder is unchanged. The field is initialised by food set-up and is not an alias of the holder. The regression
(`oddballz-dangling.test.mjs`) runs all three foods with the values 8, 5, 0 and 7 and checks each holder. This
corrected an assumption of the port's held state, not a defect of the original.

## Oddballz ordinary emotion-animation requests

`oddballz-emotion-animation.test.mjs`. Cat +0x414 animation requests have their own action map, distinct from
timed shape and learning effects. Admission scans only layer 0 up to the first unread frame, restores its read
position, consumes standalone random words and skips random operands without drawing. A busy ordinary request
returns; the five native priority IDs replace only that layer. An accepted request queues the mapped action
before the Extra Sounds probability is drawn, which preserves the draws consumed by the queued action's
lookahead; the optional extra action uses the same layer queue. `[Extra Sounds]` has the native default of zero,
first-line signed-word parsing and inheritance, and no probability clamp. The cases cover all 46 supported
mappings, real layer execution, priority replacement, separation of the variant and probability draws and
restoration after a malformed stack. Special request 44 (its sound-record owner) and the busy branch of the
state-0x30 counter are refused explicitly.

## Oddballz state animation and pointer integration

- **States calling the animation helper** (`oddballz-state-emotions.test.mjs`): the held, drop and funnel states
  call the Cat +0x414 helper at its source positions. The tests run the interpreter and the full controller bank
  against small synthetic action libraries and check layer admission, the Extra Sounds draw before later state
  choices, and layer execution in the same update against deferred execution.
- **Pointer dispatcher** (`oddballz-pointer-dispatch.test.mjs`, `oddballz-pointer-hit-snapshot.test.mjs`): the
  native prehandler, the two active writes, the order of right pickup, the Limbo identity comparison and the
  separate left claim word. Raw hit testing admits balls 65 and 66, uses the captured caller rectangle and
  captures the point words before pose callbacks. The component rejects a receiver other than the current Cat.

## Oddballz food model prerequisites

`oddballz-food-lnz.test.mjs`. The LNZ reader supports the eight legacy GRUB and EYE material sections before Ballz
Info: signed-word conversion, clamping per field (which can produce zero without another global colour
conversion), the stop rules and halving of the size of a present section. Default Factors has 100 independent
native rows and literal-comma scanning; the fourth value keeps its previous stack local across truncated rows,
and an incomplete first numeric row is rejected rather than inventing that local. Sounds reads the first token and
keeps inherited values on a failed scan. The tests use authored text, not original resources.

## Oddballz Limbo owner and head limits

- **Limbo** (`oddballz-limbo-sprite.test.mjs`): the world owns one hidden, detached type-4 Limbo and resolves it
  by stage identity. It survives ordinary updates and creature reloads without another script random table. A
  fixture of the incomplete native sort shows that adding a hidden zero rectangle can change the relative order
  of visible sprites.
- **Head limits** (`oddballz-head-limits.test.mjs`): default rotation [-80, 80] and tilt [-75, 75], ownership per
  model, the first-line `%d%s%d` token behaviour, partial inherited writes and signed-word wrapping without
  sorting reversed bounds.

## Oddballz food resource export and loading

The exporter has an explicit food path for the GRUB and EYE inputs (`python -m tools.oddballz.assets bundle
--include-food`, which the image build uses); without it a bundle has no food records. Source module, type, name
and path, original size and hash, zero padding and animation parts in header order are kept. Program string table
2000 is rebuilt with the state-name encoder and verified before any output is written. The browser loader checks
those records, reuses verified input bytes and textures and creates independent LNZ models for both EYE types; it
creates no game owners, loads no creature MASTER and consumes no game random draws.

`tests/oddballz/test_oddballz_food_bundle.py` (exporter, in memory) and `oddballz-food-bundle.test.mjs` (loader, with
the real manifest, hash, header, LNZ and texture readers) cover tampering, non-zero padding, provenance and part
order, header and state counts, shared inputs and independent model ownership. A corruption case must produce a
domain Error.

## Oddballz Cat controller setup and hatching

- **Start-up and reload** (`oddballz-cat-controller-setup.test.mjs`): the start-up helper applies the model's head
  limits, the scale one-shots 18 then 17, and the original configuration order of roll, tilt and head. A reload
  applies only the loaded head limits after the existing reset and keeps controller identity and the start-up-only
  configuration. A script reset keeps a pending one-shot flag but replaces its target with the default.
- **Hatching** (`oddballz-hatch-fudgers.test.mjs`): exitEgg tick 1 applies -100 to banks 17 then 18 before the
  script is cleared. Tick 3 stores selectors 9 then 7, clamps their targets against the species' real bounds and
  configures scale recovery at 1500/1/90/0. The fixtures use a real body and observe its update and the published
  scales.

## Oddballz food sliders and idle leave

- **XSlider modes 0, 1 and 2** (`oddballz-food-slider.test.mjs`): the constructor writes its fields and leaves
  period, centre and ID unset until set-up. Mode 2 compares the deadline strictly and unsigned, moves one unit
  toward the centre without catching up on elapsed time, then reads the clock again to schedule a wrapped DWORD
  deadline; the previous value is published last and only after a change. WORD setter arithmetic and virtual
  setter dispatch have fixed fixtures.
- **Idle leave** (`oddballz-idle-leave.test.mjs`): leaving global state 5 calls the native controller reset after
  the last published bounds are captured and before the global state is replaced. Re-entry of the same state
  leaves without capturing again; other globals are unchanged.

## Oddballz base resets and hidden-body entry

`oddballz-base-effect-reset.test.mjs`, `oddballz-in-egg-fudgers.test.mjs`.

- Cat +57c calls all 87 base-effect selectors directly, which makes 106 ordered pairs of controller configure and
  target, then clears the ten timed IDs without changing their timer words. It does not use the gates of expiry
  (CatOut, age, tool remapping, random draws).
- Cat +5b4 writes selectors 9 then 7 at strength 100, applies each clamped -75 request, then overrides banks 17
  and 18 to -100. The shared scale clamp keeps signed WORD arithmetic, lower-first clipping and the upper-only
  exception of state 5c. Hatch tick 2 calls the helper.
- Native inEgg entry runs, in order, the base reset, the scale overrides, release of a carried object, metadata,
  the null-look reset and the real interpreter tail with an empty stack. That body update consumes the scale
  overrides, advances controller history and publishes pose and rectangle before the later hatch reload, which is
  why the world must own a body while the creature is still in its egg (next sections). The fixture keeps the
  real world release owner and a one-ball body; it observes the overrides consumed and published, ordinary
  updates without repeated entry resets, the body callback before the interpreter queues its continuation, and
  the failure prefix when the release owner is absent.

## Oddballz sound table and stop sequencing

- **Sound table reader** (`oddballz-sound-table.test.mjs`): follows the byte-oriented line cursor of `1098:0000`
  and the header, count-and-rewind and name passes of `1018:07b1`. CR skipping, C-string behaviour at an embedded
  NUL, termination at the first LF, root separators and byte-valued names are kept. Unwritten native slots and
  overflow of the buffer or of a 16-bit offset are rejected explicitly.
- **soundStop** (`oddballz-sound-stop.test.mjs`): the opcode calls owner +1c, which static relocation data of
  vtable 2036 resolves to `1018:1f02`; its final random draw happens even without a sound table. The interpreter
  consumes this draw before later script randomness (main, layer, repeated stop, and an empty-queue control). The
  fixed sequence oracle and the reference interpreter (`tests/oddballz/oddballz_script_reference.mjs`) follow the
  same evidence.

## Oddballz unloaded body and published release point

- **Unloaded creature** (`oddballz-unloaded-creature.test.mjs`): the factory shares the real frame provider, the
  four-pose cache, the Ballz body and the controller pipeline with the loaded factory. It needs the existing
  script sprite and applies the generic reset. Drawn words and rectangles begin at zero; working state keeps the
  native default scales and look mode. It loads no library, draws no random number, reads no frame and makes no
  initial pose or centring; the stored middle is absent until a real rectangle publication sets it. Real-body
  cases cover clear mode 2, the native entry helpers, the first interpretation of frame 0, consumed scale
  overrides, eyelid advancement and controller history. The loaded factory keeps its library-load draws and its
  order of centring and publication.
- **Release point** (`oddballz-post-dangling-point.test.mjs`): placement after dangling reads the last published
  Sprite point, as the original's +30/+34 queries do, not a changing working rectangle. A real-body fixture
  separates working bounds from the committed position and checks the publication.
- Static call operands: exitEgg passes zero to `10c0:1408`, which skips its optional interpretation of action 0
  and the rewrite of drawn state. Ballz +30 resolves to `1030:296c` and +0c to `1030:6772`.

## Oddballz sound request queue

`oddballz-sound-queue.test.mjs`. The queue holds the original thirty 272-byte requests, two signed channel IDs, two
DWORD millisecond deadlines and a signed epoch, and takes real synchronous playback, clock, epoch and overflow
operations from its caller. A full enqueue reports overflow and still attempts a drain; each drain attempts at most
one request, discards it after any normal playback status and keeps it when playback throws, and rereads the live
count after callbacks. EmptyQueue clears only the count. Expiry keeps the secondary-before-primary clock reads,
strict unsigned comparison and the order of epoch invalidation. Cases include byte copies and slot identity,
re-entrant count changes, clock order and wrap, thrown and thenable callbacks, and rejection of a later negative
insertion index without clamping the native count. See [Oddballz sound](../sound.md) for the sound owner around
it.

## Oddballz retained-body startup and model reload

The world installs its hidden body and the 76-controller bank before the real inEgg interpreter runs. The initial
frame is read lazily after the script sprite's 150 random-table draws and before the next probability draw. Each
egg reload keeps the same body and model identities, rebuilds the supported model fields independently,
invalidates the shaped animation, facing and pose caches, and keeps drawn words, rectangle and point history,
shade and depth arrays and the pose-cache cursor. The reload writes the working scale LONGs before the library
and controller resets, the emotion record resets and the loaded head limits. Separate worlds share no mutable
active model. Malformed SCP bytes are validated before a live owner is changed; the side effects of a malformed
file in the original are not reproduced.

The same-parent path `1058:4ac3` still draws once for the Sounds name. Its three move-list calls (`5319`) are
literal: later calls erase the earlier Move Up count (static disassembly shows the unconditional +9d5e reset and
the caller's three count assignments). This is kept as the original has it.

Tests: `oddballz-creature-model-reload.test.mjs` (reload and unloaded-body constructors; facing uses the native
literal truncations 127 and -63), `oddballz-model-reconstruction.test.mjs` (validity and reconstruction with the
adjacent LNZ readers), and the synthetic-world cases of `oddballz-world-native-startup.test.mjs` (start-up, hidden
updates, reload, independent owners, hatch entry through ticks 1 to 3, resize and head-limit order).

## Oddballz spatial prediction ownership

`oddballz-spatial-prediction.test.mjs`. `1068:3b24` and `1068:3b9d` snapshot only the explicitly mapped inline state
and pointer slots. The live random stream, the random-table contents, stack buffers, layer stack positions, the
geometry cache and diagnostics are external and keep the side effects of a prediction; the current stack's read
position is pushed and restored separately. Prediction runs real interpreter and body steps, projects the final
anchor, restores the inline state and then computes the two float32 correction rates. `805d` applies cumulative
corrections after glue alignment and before the Y and X translation, with signed-WORD old totals and native
truncation; it forces no final endpoint. Stage clamping is bypassed only during prediction. Cases: ownership,
stack-slot swaps, the shared guard, cumulative fractions, real future frames, live random and layer effects,
stage clamping and clean-up after a failure. Unknown negative anchors are refused explicitly.

## Oddballz wall release through real prediction

`oddballz-wall-throw.test.mjs`, on a real 50-ball body. State 24 keeps the original high-roll probability draw
before the wall decision. A wall release clears swing, resets the translation controllers, runs the extra
interpreter step, then reads the fresh pan and the published point. Its queued alignment targets ball 49 at the
appropriate edge before actions 530 and 308. Ordinary action and emotion selection still follows, including the
transition branch overwriting the earlier emotion flag. Required geometry is validated by the prediction itself.
The native `alignScripts` consumes the initial frame before the ordinary update ends, so the fixture supplies two
real future frames and verifies both anchors after two correction updates. Other cases keep the order of the
high-roll draw, ordinary low-energy selection, real emotion layers and the exact failure prefix of a missing
action.

## Oddballz food settings and base shape effects

- **Food settings, `1108:0d47`** (`oddballz-food-settings.test.mjs`): the order of all four configure calls, live
  factor rows, signed arithmetic, the random draw at zero spread, unclamped profile defaults, the fifth draw, late
  sound set-up and partial failures.
- **Base effect application, `1110:12e5`** (`oddballz-base-emotion-apply.test.mjs`): all 87 coefficients, the
  native selected banks, raw percentage stores and clamps (including the intermediate negative store that expiry
  must make), captured targets, immediate setters, identity of the bounds owner and failure prefixes. A static
  check compares seven effect selectors at three percentages with the retained data of the original program.
- **Hatch and funnel callers**: the raw negative stores and the capture of the funnel target after configuration,
  with the native arguments at `10e0:73bf`/`73de` and `10d8:0999`/`09b8`. The direct one-shot path and the initial
  funnel shrink are separate original operations.
- **Timed insertion, `1110:0164`** (`oddballz-timed-emotion-insertion.test.mjs`): real Cat records; removal of the
  first duplicate, the complete seven-WORD eviction packet, re-entrant dispatch, descending writes, signed
  quotient and remainder of the random value, and failures before and after partial mutation. The caller must
  supply a synchronous response callback at eviction.
- **Brain selector and pattern cases** (`oddballz-brain-selection.test.mjs`): response strength and secondary
  response ID are labelled as such; numeric packet expectations follow the original data.
- The required authored Brain-bank check passed with six generated SDB and RDB packets across three eggs.
  The loader opens at most four resources at once and overlays event, response and group rows while preserving the
  common defaults. The Brain selects response 101 from SDB and 96 from RDB for the same gentle-drop event.
  Each selection consumes two random draws. This check ends at the selected packet. The optional thirteen-egg
  comparison checks the installed table values, malformed-table fallback and source validation.
  [Brain bundle tests](../../../tests/oddballz/oddballz-brain-defaults-bundle.test.mjs)

## Oddballz oscillator and generic body prerequisites

- **XSlider modes 3 and 4** (`oddballz-slider-oscillators.test.mjs`): clock read before live fields, double-store
  boundaries, signed-WORD narrowing of period and phase, unsigned tick wrapping, strict pulse thresholds and
  unchanged handling of the previous value. Undefined divisions and unsupported conversions fail explicitly.
- **Generic body mode 1** (`oddballz-body-mode.test.mjs`): real interpreter steps on a tiny body keep the common
  controller order, swing preparation, Y-before-X translation and publication, and leave the Cat-only pending
  overrides untouched. Default mode 2 keeps its projection, including the double application of bank 30.
  Prediction rolls the inline body mode back.
- **`[Locomote Types]`** (`oddballz-model-slider-inputs.test.mjs`): each of the two native words is scanned
  separately as a signed WORD, a failed scan keeps the inherited value, the first section wins, and
  reconstruction keeps destination identity without aliasing either parent's pair. A live random callback checks
  that the copy precedes the Sounds draw.

## Oddballz secondary food state resource

The food bundle carries string table 4000 (seven behaviour names) independently of string table 2000 (thirteen
main names). The reader requires, for each table, the right program resource identity, the original hash, zero
padding, the exact closing double NUL and the count, then decodes Windows-1252. `oddballz-food-bundle.test.mjs`
covers missing, wrongly identified, changed, badly padded, miscounted, incomplete and trailing data;
`tests/oddballz/test_oddballz_food_bundle.py` keeps the exact encoded bytes and rejects changed JSON or missing or
misidentified records before writing. Manifest keys use the underscore convention.

## Oddballz native owner initialization

- **Mode-1 initialiser** (`oddballz-mode1-initialization.test.mjs`): the native memset at `1068:13e5` and the copy
  after it start both BallStates at zero; the generic reset then writes its look-mode word. The constructor owns
  two main stacks and two layers of 5,000 words, one random table of 150 draws and 76 controller owners; supplied
  compatible owners keep their identities. Set-up reads no animation, centres no pose, invents no stored point
  and installs no library. A later library load and the first interpreter step keep the order of resets and
  draws, pending one-shots, the common scale arithmetic and Y/X translation.
- **Point placement, Ballz +58** (`oddballz-body-rectangle-at-point.test.mjs`, real two-ball geometry): the chest
  anchor, fallback to ball 0 on a negative key, odd negative targets, signed overflow of edge and width, cache
  hits, and supplied drawn-state bounds, without changing working state, published owners, controllers or random
  draws. An invalid frame leaves the output untouched; the port's explicit invalid-anchor guard follows the
  native bounds copy.
- **The Cat's 15 sliders** (`oddballz-cat-sliders.test.mjs`): constructor ownership, twelve jitter draws, selected
  and unselected profile reads, same and changed dates, oscillator set-up, reload identity, signed wrap of day
  plus two, and distinct caller and helper guards for negative slots. The update loop keeps the native fixed
  count of 15 when a callback appends an entry. Static offsets distinguish fear bank 7 from the demo-only forced
  bank 6; the forced writes 6/9/1/4 and age bank 14 match.

## Oddballz saved egg tray

`tests/oddballz/oddballz-creature-storage.test.mjs` runs the real playpen and storage adapter with a modelled
IndexedDB and browser lifecycle events; the `oddballz` browser job runs the whole file.

- **Shelf position.** Two playpens open on the same browser storage. After a resize moves the active shelf from
  x=282 to x=162, both close; reopening restores x=162 both when the other playpen started fresh and when its
  narrow viewport had clamped the shelf to x=37. In the clamped case, moving the shelf and returning it to its
  original position still allows a first save.
- **Failed save during a cached-page hide.** When another playpen then moves the shelf, neither a terminal retry
  nor a return to the opening position overwrites that change; a fresh local move wins. Queuing a return to the
  opening position before the first local move commits also restores the right corner.
- **Trays** (a stage test with `tests/oddballz/oddballz-egg-tray-fixture.mjs`, stock Walret and Grinnz): the third tray is selected while Walret's
  playpen is open. A retail-only playpen shows tray one and closes without turning its arrows; reopening the
  larger roster restores tray three. In the overlapping-visit case, returning Grinnz through the funnel selects
  tray two; closing the older retail-only playpen and reopening with Grinnz restores tray two with its egg in the
  original slot.

Not verified: two real browser tabs, or a phone suspending and returning.

## Oddballz egg profile import

- `tests/oddballz/oddballz-egg-profile-page.test.mjs` drives File Manager's Egg Profiles folder with two Jester slots: the
  saved name and the unnamed species label; two slots with the same name, where confirming still writes to the
  selected one; names with angle brackets shown as literal text; Cancel writes nothing; reopening reflects a
  rename and requires a fresh selection; after an import the selected slot stays selected and shows its new name;
  a file containing February 29 in 2026 disables confirmation even when the previous file was valid.
- `tests/oddballz/oddballz-egg-profile-import.test.mjs`: an edit of April only cannot replace the age or name of a
  slot that another connection saved with a visit on March 31 (reopening verifies date, age and name together);
  the same partial import succeeds for an undated slot, and supplying April 30 succeeds for the original slot.
  The parser checks the native year offset at the leap-year boundaries 1900 and 2000. The import dialog shows a
  date conflict specific to the destination and retries the same file on another egg; a storage error keeps the
  general retry message.
- `tests/oddballz/oddballz-creature-storage.test.mjs`: with two connections, the live playpen adopts the committed
  date, keeps an unrelated unsaved age and preserves a later date edit from the other tab when checkpointing.
  Independent Walret coat edits from two connections survive reopening, including a texture added on one ball and
  removed on an added ball with ID 5; repainting that added ball restores its original texture with the new
  colour. A shared transformation with equal colour-row counts but different added-ball IDs uses the complete
  latest coat.

## Oddballz age, trait save and shared rectangle ownership

- **Age and trait save** (`oddballz-cat-age-maintenance.test.mjs`, `oddballz-cat-slider-save.test.mjs`): exact
  thresholds, signed LONG wrap, saturation, forced refresh, the order of live getters and the state kept after a
  setter or refresh failure; the fixed order of 15 trait writes, live selection changes, signed narrowing,
  diagnostics for a negative slot and partial failure. A missing selection is refused so that it cannot silently
  select slot 0. The native outer full-save guard is separate from the slider-write helper. These tests do not
  establish persistent storage, age-dependent model reconstruction in general or compatibility with old saves.
- **Shared Sprite rectangle** (`oddballz-sprite-rectangle-owner.test.mjs`): stable rectangle and middle owners,
  clear-before-copy aliasing, the native order of field writes and failures, optional clamp geometry, signed
  overflow of edge and midpoint, unchanged paths, and retirement at the end of the update after history capture
  (the history reset comes after the history stores; a failed capture keeps the optional rectangle).
- Native `0541`, `0739` and the update tail were checked by static decoding. Dirty-region invalidation and the
  impulse, jump and special-held branches of the update are not resolved by these tests.

## Oddballz paired age models and physical body binding

- **`[Little one]` and age reconstruction** (`oddballz-little-one-model.test.mjs`,
  `oddballz-age-model-reconstruction.test.mjs`): signed overflow, truncation, selection of numeric and categorical
  fields, source ownership, the order of the Sounds draw, move union rows, matching and empty Project lists and
  Quadrapus's one-against-six fallback. Disabled diagnostics and a synchronous diagnostic failure keep the native
  order. The final copy and reset paths for invalid parents and mismatched raw Project rows are refused
  explicitly. A static inventory confirms that all six admitted retail pairs of adult and young are valid; only
  Quadrapus has unequal Project counts.
- **Egg sources** (`tests/oddballz/test_oddballz_egg_sources.py`, `oddballz-egg-sources.test.mjs`): original module
  identity, provenance, hash and padding of the linked young model, independent MASTER parsing, texture coverage
  and compatibility with primary-only bundles, on tiny in-memory resources.
- **Physical body** (`oddballz-cat-physical-owner.test.mjs`): the same physical Sprite receives the body, keeps its
  rectangle owners and publishes through the original setter; prediction restores the clamp and off-stage state
  without discarding geometry-cache work. The assertions are bounded booleans, because formatting a whole-body
  identity failure exceeded the memory limit of the test job.
- **Sound stop on the owner** (`oddballz-sound-owner-stop.test.mjs`): `1018:1f02` stops a loaded table's backend
  before it consumes the live random draw and writes the shared epoch. An unloaded table still consumes the draw;
  queue contents, admission IDs and the owner epoch change only through their own operations. Failure cases keep
  completed effects and callback receivers. Device stop is a required synchronous backend operation. In set-up
  `07b1` the word at +24e is the table's name count; the queue epoch is at +223e.

## Oddballz physical and material owners

- **Physical update** (`oddballz-sprite-full-physics.test.mjs`): transition clamping, strict push thresholds, the
  order of friction, jump integration and bounce, the centre offsets of a held filmstrip, signed WORD arithmetic,
  failure prefixes and history before retirement. An independent slide fixture of 2,000 steps
  (`oddballz-hands.test.mjs`) agrees.
- **Cat defaults** (`oddballz-cat-physics-defaults.test.mjs`): Cat-specific defaults, inherited physics, binding
  and public start-up. Start-up keeps one Cat and body owner; direct and interpreter publication both use `0541`;
  prediction restores the real clamp and off-stage state; the pointer's held-follow flag aliases the same owner.
  The Cat's slide keeps zero spread and takes no bounce draw; the inherited pickup-only behaviour is disabled for
  the Cat.
- **Materials** (`oddballz-material-backups.test.mjs`, `oddballz-material-owners.test.mjs`): the original backup
  checkpoints, the 30-word ramp map, hidden added rows, ownership per ball with shared immutable pixels, captured
  sources and flags, exact indexed raster output, state after a partial failure, restoration of base and
  group-zero paint, and unchanged geometry, across reset and body reload. A failure of the adapter's resolver is
  distinct from the native typed texture exception.

Not covered: native event scoring, the complete Cat update, profile persistence, and the disk and cache behaviour
of materials.

## Oddballz mode-1 construction and sound admission

- **Construction** (`oddballz-mode1-owner-construction.test.mjs`): materials before sound, the 150-entry random
  table, retained sound ownership, controller set-up and failure prefixes. After a resolver failure the
  `materialsReady` flag stays true (it records that initialisation was attempted) and the failed slot is null. A
  real later admission call verifies that the constructor forwards the platform context.
- **Admission** (`oddballz-sound-admission.test.mjs`): the real sound owner with small recording OS and HMI
  services: ordered gates, reopening, voice expiry, limits, cache hit, load and least-recently-used eviction,
  correction after a selected-row failure, signed and unsigned stores, re-entrant clock and request writes, Wave
  slot replacement and duration arithmetic.
- **Response sound builder** (`oddballz-response-sound.test.mjs`): every base selector with its ordered choices,
  the default threshold, the fallback for a negative injected random value, replacement of the live owner and
  state after a partial failure.

No device playback follows from these fixtures. The owner is described in [Oddballz sound](../sound.md).

## Oddballz base response graph and food construction

- **Base response** (`oddballz-base-response.test.mjs`), with real controller, slider and sound owners: counter
  wrap and event order, the stored-request gates, mapped secondary equality, all 32 grouped expirations, the
  35-draw group path, live age after the draws, eviction and secondary recursion, normal and failed admission, the
  bounds of the seven-word packet and signed narrowing. Unsupported ordinary and special successors keep completed
  work and fail at the dependency reached; unknown packet words stay unknown. World cases verify start-up values,
  retained packet identity, the reset after the library's draws, and unchanged state after a lookup or validation
  failure.
- **Food owner** (`oddballz-food-owner.test.mjs`): native types 9 to 13, separate model and material backups with
  shared immutable pixels, the order of coefficient, table and profile draws, fresh scripts, the order of state
  names, drawn geometry relative to the chest, real nested entry, sound and paint reset, Shelf invalidation, the
  body update before alignment, failure prefixes, and isolation of each owner's model. The synthetic script
  without AUTO has 157 constructor draws; that is not the draw count of the original GRUB scripts.

Complete Cat event processing and the destinations of the global states are described, with what is and is not
verified, in [creature behaviour](../creature-behaviour.md#hatching-and-hands-milestone-6).

## Oddballz optional default sound resource

`tests/oddballz/test_oddballz_food_bundle.py`, `oddballz-food-bundle.test.mjs`. The food export keeps the source
identity of the common base TXT and ODDSND records, the original raw size and hash and zero padding; missing or
altered input is rejected before anything is written. The loader returns raw bytes when the record exists, keeps
explicit absence for older bundles and rejects an invalid presence. Null rows and oversized raw records fail in
the manifest validator before any resource is fetched; provenance, content and padding errors fail at their own
later checks. The added Promise slot leaves the model, food sound and texture indices unchanged.

## Oddballz named physical owners and target setup

- **Named owners** (`oddballz-named-physical-owner.test.mjs`): real physical and sound storage, rectangle identity
  and store order, default sound set-up only when absent, explicit results for a null Shelf, distinct global and
  stage Shelf owners, rereading the global pointer after a dirty publication, both put-away directions and
  interrupted stores.
- **Target action set-up** (`oddballz-target-action-setup.test.mjs`): real script clearing and playback, live
  sliders, independent action overrides, signed repeat arithmetic, snapshots of the stored point, repeated
  dimension reads, inclusive and wrapped bounds and partial failures. The clear writes the loop-depth word twice,
  and the expectations record both writes.
- **Food held by Limbo** (`oddballz-food-owner.test.mjs`): a real ShelfLimbo held by Limbo is constructed, then
  food is constructed and started while the type-1 lookup returns null. The shared native holder helper keeps
  distinct sound owners, holder identity, the first body update and the fixture's random sequence. The required
  type-3 lookup stays strict; no replacement Shelf is invented.
- **LightSwitch construction** (in the same physical-owner and food-owner group): the shared sound owner, the
  constructor's stores, the Shelf holder and dirty writes, the final store and the failures before it. Observations of
  a private prefix use a scoped source-module fixture, not a change to a global prototype or a test hook in the
  game. This establishes construction, not LightSwitch input, lighting, registration or playable Shelf tools; the
  original was read, not run, for it.
- The required authored LightSwitch swat check passed with a generated sound table and two distinct PCM clips.
  Cue 5 goes through the Cat's swat handler, turns out the lights, clears the darkness counter and resets the
  Cat's form timer. The Shelf sound adapter resolves slot 65 and delivers the generated off clip to the output.
  The check uses authored sound bytes and a test output callback.
  [Swat tests](../../../tests/oddballz/oddballz-playing.test.mjs)

## Oddballz global-state transition prefix

`oddballz-lifecycle-capture.test.mjs`. Real transitions verify the reset prefix, stable identity of the captured
size, width stored before height, failure after partial work, same-state re-entry, targets 17 and 18, and
exitEgg's capture before pickup restoration.

The original routine was read at `10c0:0000` to `0127` and `10b8:14d0` to `1513`. The six-WORD selector table at
`1513` to `151f` is data: selectors 0, 2, 3 and 5 map to the words 9737, 9739, 973b and 973d. Bytes after the
return are data and are not instruction evidence.

## Filmstrip setup and Raygun/Flavor ownership

`oddballz-filmstrip-owner-setup.test.mjs`, `oddballz-shelf-filmstrip-owners.test.mjs`. The Filmstrip and the Raygun
and Flavor construction cases put tiny FLH and FLM inputs through the real decoder, the shared sound set-up and the
Shelf holder logic: unknown initial frame and history, rejection of a queue before set-up, real clear, queue and
step, independent mutable queues over shared decoded pixels, exact constructor coefficients and options, and the
partial state after a sound, resource, count-publication or Shelf failure.

Source evidence is static: `1048:0000`, `03d5`, `05b3`, `097c`; `1158:128d`, `13e1`; `1150:6725`, `686f`. The raw
data-segment constants at 4576 to 458a give the float and double values without approximation.

These tests establish the owner of a decoded resource. They do not establish the original's Windows input and
output behaviour, toy input in the playpen or complete Shelf publication.

## Walret choosing a floor Lollipop

The stock stage replay starts at 102 ms with seed 6, takes Walret from its numbered tray slot, and puts the
Lollipop on the floor before the egg hatches. All seven retail eggs are registered before their sound resources
load, so the tray introduces Walret before pickup. The clock advances at each playpen update. A same-day stock
profile makes Gathering eligible through slider 5. The high-mood and floor-feeding visits include a Grub offered
through the real Jar input.

- In the required high-mood check, Walret notices the loose Lollipop through local state 14, chooses feeding,
  and walks to within one body width of the stationary toy. The calendar queues event 169 when mood exceeds 90.
  Walret's retail Brain selects response 213, which ends the walk and enters affection before the first lick.
- The required Gathering selection check leaves the Pop Box loose. Walret enters Gathering through the normal
  idle chooser. The live draw of 30126 selects the Pop Box from the ordered list of two eligible toys, with the
  Lollipop second. The check stops when the target is selected.
- In the required Make a Mess interruption check, event 169 first selects response 221. Walret walks to the
  loose Lollipop, takes it at mouth ball 7, and begins action 779. The next calendar event selects response 213
  before any fling cue. Leaving the activity releases the toy without a throw.
- In the required full feeding check, a lively, moderate-mood Walret chooses the loose Lollipop and licks it three
  times on the floor. The player picks it up, brings it toward the mouth, and the lick counter advances while
  the toy is still held. The Brain's event 95 records the toy's actual flavour.
- The two required first-lick checks use different pickup timing within the same floor lick. An immediate
  pickup emits event 90 and selects response 201, which restarts feeding and resets its lick counter. The
  player offers the held toy and observes a new hand-fed lick. A pickup nine updates later still takes place
  during the first lick and selects response 192 from the same retail row. Walret then enters global state 26
  and releases the mouth attachment.
- The required Gathering-to-Lollipop replay starts with only the Lollipop loose and the lights off. Walret's
  original fasting schedule keeps the Liqui-Food tube out of the idle decision. The real Egg Info button
  advances the sound draw just before the idle choice, and Walret enters Gathering. It walks to the loose
  Lollipop and starts the pickup. The player takes the toy before mouth attachment and observes a hand-fed
  lick and its flavour in event 95.
- The required directed Make a Mess test lets the same Gathering visit return the Lollipop to the floor.
  It then selects Make a Mess explicitly and checks the live mouth pickup, authored action 779, release
  cue and resulting floor impulse. A successful fling after an autonomous Make a Mess entry remains open.

These checks use native actor geometry and simulated pointer input. The [stock tests](../../../tests/oddballz/oddballz-world-native-startup.test.mjs)
run headlessly through the playpen update loop.
