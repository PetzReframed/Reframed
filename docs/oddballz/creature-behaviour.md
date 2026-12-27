# Oddballz: hatching, hands and behaviour

[Documentation](../README.md) | [Oddballz](README.md)

Hatching, the hand, and how creatures respond: the individual responses that were read from the original program, each creature's food preferences, transformation coats and natural play.

## Hatching and hands (milestone 6)

Touch pickup at the edge of a loose egg uses the point where the finger went down. Crossing the edge before the next update can still carry an egg the player touched, while a stroke starting beside it leaves it on the floor. The page and game use the same left-button pickup rectangle, including the egg’s temporary override (`1130:1108..118e`).

A touch starting just outside the Incubator and moving onto an egg before the first game update leaves the egg in its slot. The first sample applies the tray’s pickup test (`1150:2a7b`) at the press position. The next sample follows the finger inside without generating another press.

A returning Oddball can be stroked after the emergence cue, while the hatch animation still plays. The cue at `10d8:09e1` sets the Cat’s out flag and puts away the shell. The Cat-out test at `10d8:1108` admits local 83 to the pointer update as soon as that flag is set. A free hand on exposed coat can then enter petting through `10c0:2edb`. The hatch leave handler at `10d8:07be` records the current body dimensions and restores egg takeability. The authored replay hatches Alder, returns it through the funnel and recalls the same egg. The first press reaches its body position before the cue and leaves the hatch running. The second press hits exposed coat after the cue and starts petting, restoring egg takeability. [Authored hatch input checks](../../tests/oddballz/oddballz-authored-hatching.test.mjs)

A short tap with the second finger contributes one right-button press even if both contacts lift between 30 ms updates. Either finger can lift first. The first finger’s position when the two-finger gesture ends selects the target. When that finger already holds something with the left button, the release happens first. A stock playpen check shows the Atomic Ball’s shelf help and leaves it parked. Cancellation and a replacement primary press discard a pending tap.

Turning the phone can move a different toy under a stationary finger. When a second finger presses, the page uses the current canvas bounds to locate the first finger, even if the resize notification has yet to arrive. A one-finger hold also uses the current bounds when its timer expires. The creature can be lifted only if it is still within reach at that point. When a second-finger double tap opens Toy Options, the gesture targets the toy under the first finger at the second tap. Moving that finger before the playpen samples the double tap no longer redirects it to another toy. The following update resumes tracking the finger.

Holding an egg near the open funnel can request the busy sound once per native update. The mounted playpen sends those sound requests without retaining each one in its diagnostic history. A regression holds an egg there for 33 updates, checks the open, busy and closing requests, and verifies that the diagnostic list stays empty. Test worlds can still record those events.

On a touch screen, the first Incubator hit test uses the point where the finger went down, including the narrow gap between two egg slots. Later ticks follow the moving finger. In a half-scale playpen, a touch starting in the gap beside Walret and slipping 1.5 CSS pixels into its slot used to take the egg if both events happened before an update. The retail shelf regression checks that Walret stays home at both tick timings. Neighboring checks cover starting inside the slot, sliding out, cancellation and switching between touch and mouse. Physical phone testing remains open.

| Interaction | Verified in the local playpen |
| --- | --- |
| Drag an egg out and hatch it | Seven retail eggs and the six downloadable eggs hatch from their trays. |
| Pick up and release a creature | Walret can be grabbed at the edge of its pickup square, beyond the coat, and released on the floor. |
| Pet and tickle | All seven retail creatures display the original over-tickling hint and animated hand after repeated moving contact. On downloaded Grinnz, one continuous touch can move from the coat to a sensitive paw. The stock stage check observes ordinary petting (local 48), then the region-5 reaction (action 594, local 51) before the finger lifts. After release, Grinnz finishes the reaction across multiple visible poses and returns to idle. |
| Return to the Incubator | All seven retail creatures have stage coverage for pickup, return and reselection. For Quadrapus, Zott, Dynaroo and Modvark, separate tests carry the creature to the open funnel, reselect its original slot, check its saved age and compare the visible second hatch with the empty playpen. Withdrawing a held Quadrapus also closes the funnel, and a subsequent floor release keeps it in the room. With downloadable Norvil, Snowbo, 102 or Skorch out, the player can switch to tray two. Returning the creature selects its home tray again. Reselecting its original slot produces a visible second hatch at age one. |

These stock-data checks run through stage input. The prepared-game visual comparisons and physical-device touch checks have separate acceptance results. The hosted playpen check compares the public canvas’s first right-pickup hint for Walret against the shipped funnel text rendered with the same browser font and palette. It requires visible glyphs and a change from the previous tip. The local reference checks passed. The Honker browser check also uses the visible creature and real pointer input to return it through the funnel, accept its first name, hatch it again and return it a second time. When Honker finishes a returning hatch, its event 43 can select response 230. Retail uses action 1022 and the Starter edition uses 1042. In the retail stage regression Honker finishes its visible animation and resumes navigation. The retained hatch screenshots come from the browser or indexed replay. Comparison with the original Windows renderer needs a native playpen capture with an identifiable breed, pose, scale and orientation. The hosted sequences and comparison with the original Windows font remain open.

`input.js` keeps the original button/history sampling; `cursor.js` advances the
original hand runs. `egg.js`, `states.js` and `world.js` own the crate, egg,
funnel and creature state transitions. The page maps coordinates from the canvas
box to stage pixels. One touch is left-button input; a second contact supplies
right-button input while the first remains the position owner. Mouse double
clicks and successive tap pairs retain their original latch behavior. Saved Photos and the Pop Box tune selector release any playpen touch capture on opening. Mouse movement and releases inside those dialogs leave the hand in place. No dialog is modal ([No menu or dialog stops the playpen](page-and-dialogs.md#no-menu-or-dialog-stops-the-playpen)): beside any open dialog the playpen stays interactive.

**One finger held still lifts a creature** (port addition: a long hold on an Oddball
lifts it). The cause was the mapping above, not a lost event: the original lifts a creature with a fresh
right press (`10e0:5b93`), a left press on its coat only pets it (`10c0:25eb` claims the press), and one finger was
only ever the left button, so a hold could not lift; the page had no rule for it, while Petz 5's phone page has one
(`web/petz/browser-application-client-input.js`, `HOLD`, with `browser-touch-long-press.js`). Oddballz now follows
that rule with the same numbers: a first finger that stays within 10 CSS pixels of where it came down for 500 ms
(`ODDBALLZ_TOUCH_HOLD_MS`, `app.js`) becomes the right button when the game says the right button would lift there
(`oddballzTouchHoldLifts`, `pointer.js`): the creature took the left press at the last update, is not already carried,
takes input, is not frozen (a right press there thaws it and lifts nothing), and the finger is inside the pickup
square with the pickup's shelf test passing (`oddballzCreaturePickupReaches`, `states.js`, the place tests of
`10e0:5b93` moved out of `checkOddballzCreaturePickup` unchanged, so both ask the same question). The change of button
is what a second finger already did: the left button is let go, the right press is sampled one update later
(`releaseBeforeTouchRight`, `input.js`), and the finger keeps the right button until it lifts or is cancelled; the
creature is let go where the finger lifted. The creature is petted during the half second, as under a held left
button. Nothing changes for a mouse, an egg, a toy, the Pop Box or the Shelf (none is a creature's claim), for a stroke
(a finger that went past 10 pixels is never converted, even if it comes back), for a double tap (its second press is a
double click, not a press) or for two fingers. A press the game has not sampled yet is not converted. The binding
uses the window's `setTimeout`; a binding without a window (the component tests' fixtures) has no hold. The canvas
also carries `-webkit-user-select: none` and `-webkit-touch-callout: none`, a precaution for iOS Safari, whose long
press can otherwise start a selection or callout and cancel the touch; this is not proven on a device. The canvas
already had `touch-action: none` and refused `contextmenu` (Android's long press), and a `pointercancel` already
released the finger. Not covered before because every touch check lifted with two fingers or stroked; no check held
one finger still. Tests (not run when written): `tests/oddballz/oddballz-touch-hold-lift.test.mjs`
(the page's binding, the original sampling, the Cat's pointer dispatcher and the real pickup into local 35 on a
creature made by port code: still finger, jitter, `contextmenu`, cancel before and after the lift, stroke, tap, double
tap, second finger, outside the pickup square, frozen, unsampled press, mouse) and a single-finger hold, carry and
release of the hatched retail creature in the phone context of `check_browser_oddballz_playpen.py`
(`phone_long_hold_lift`). A physical phone has not confirmed it.

All six installed downloadable eggs (Grinnz, Norvil, Snowbo, 102, Skorch and
Jester) have separate stock first-hatch touch regressions. A single finger
takes the egg from its tray slot, drops it in the playpen and strokes an
exposed part of the moving hatchling. Each reaches active petting (global 6,
local 48) and releases the hand when the finger lifts. Grinnz also checks a
quick tap on the next-tray arrow followed by a tap on its tray-two slot. A touch that starts and ends between two 30 ms updates supplies a single press on the next update and releases on the following one. A newer gesture supersedes an unsampled tap. Dragging, cancellation, mouse takeover and opening a modal discard a pending tap. Hiding the tab clears both captured touches and pending taps, including when the browser sends no window blur. The first touch after returning starts a fresh gesture. A playpen suspended into the browser’s back/forward cache writes one continuing profile checkpoint whether the page-hide or visibility event arrives first. After resuming, the next suspension can save again. A stock-tray test selects Grinnz’s tray by pointer and opens a fresh playpen from the saved records. It verifies both tray selections across two suspensions. Physical browser eviction remains unverified. The same timing opens the Shelf Info book with every egg in the crate. The hosted workflow also checks a trusted single tap in Chromium and Playwright WebKit phone emulation against the same prepared game. Each phone check and the main Chromium hatching check reports its own outcome. Hosted and physical-device results remain pending.
Successive taps must land within 24 CSS pixels to count as a double tap;
motion beyond 10 CSS pixels during the first press identifies a drag. The
tests use synthetic pointer events on a half-size canvas and original models,
scripts and animation data. Physical-device input and rendered pixels remain
outside these checks.

Hatched-creature pickup (10e0:5b93) accepts a fresh right press inside a
scaled square around ball 36, including its edges. On stock Walret, a right
press at the upper-right corner succeeds where the coat hit test finds no
ball. One pixel farther right misses, and the middle button leaves Walret
loose. During the drag, ball 36 follows the mouse in X and stays half its
captured diameter below the hand (10e0:6712). Away from the funnel, release
waits for two consecutive right-up samples. The stock run records local 35
(dangling) followed immediately by 36 (post-dangling) in the state history;
the release script can finish in the same update.

The throw continuation at `1068:7d03` uses three physical pointer samples.
A stock Walret regression waits for the held pose, then moves the hand 200
pixels right and 80 pixels up on the first right-up sample. The final sample is stationary. The release
passes horizontal velocity 50 and vertical velocity −20 to the body and
checks that Walret keeps moving after the hand stops. [Stock stage regression](../../tests/oddballz/oddballz-world-native-startup.test.mjs)

Pickup and release both call 10c0:3b0e after clearing the interrupted script.
The new local publishes its pose first. For every local except four, each
nonzero tilt or roll then gets five frames to return upright. The four are
dangling (0x23), post-dangling (0x24), the funnel (0x25) and hanging (0x0b):
10c0:3b0e tests the requested state before it reads the angles, and these keep
their own swing and angle controls. So a pickup does not walk a carried roll
back to zero. 10c0:3b0e is also the only routine that changes the Cat's local
state, so every other local change takes the alignment (port: `setState` in
`states.js`; reading only, not yet confirmed by a run). The port's earlier stock traces
showed five alignment frames on entering dangling (roll
59 then 67; 41 then 49, then 40, 30, 20, 10 and 0); they were taken before the
port had the exclusion and do not describe the original. Local 96 draws its initial heading and acceleration from the shared random stream. The stock check derives the two distinct signed roll words from the physical angle and acceleration, then checks that the pickup starts no alignment. The separate fixed-draw component pins rotation, cue order and alignment at local entry. Neither stock trace records the original Windows game's seed at contact. Two right-up samples release Walret onto the floor.

When the natural Gravitron push event 84 selects response 220, retail Walret enters global 34, local 91. With the default field active after the player releases the toy, a press on exposed fur interrupts the continued push and enters petting. Moving the held toy beyond its range still takes the no-force exit to global 17. This does not resolve the separate swallowed Gravitron global-33 timeout.

After a compact hatchling swallows the Gravitron, its field at `10e0:7434` pulls loose toys toward its body. The target scan at `1138:0052` remembers their positions for later activities. Both skip missing toys when the stage lookup returns the left eye, so an eye alone cannot activate the field or send the creature after nonexistent food.

A second moving touch on Walret during its release action resumes the same
petting session (global 6, local 49 back to 48). The original release receiver
at 1160:13d1 calls 10c0:3b0e after clearing the interrupted script. That call
lets the new local publish its pose, then aligns nonzero tilt and roll to zero
over five frames. Stock Walret resumed upright in the public input check. A
separate directed check supplies nonzero angles during the resumed entry and
verifies the two five-frame alignments.

Cancelled touches and lost capture release only owned contacts. They preserve
the last valid position and clear pending touch-double-click state. Blur releases
active touches; a completed ordinary tap remains eligible for a double tap until
cancelled or focus is lost. Late capture events for an already released contact
cannot release a newer gesture. If the player releases a playpen mouse button in another window, the next mouse movement clears that button. A button still held when the player returns stays held. Leaving the page clears held buttons and pending double-clicks. A browser scroll or resize remaps a held touch to the current stage coordinates. To open Toy Options by touch, hold one finger on the toy and tap twice nearby with a second finger. The first finger determines which toy receives the right double-click. While that finger is over the modeless Help article, touching the clear playpen with a second finger preserves the existing grip. After Help closes, the next secondary touch acts at the newly uncovered position. After reading modeless Help, a fresh touch on the playpen gives keyboard focus back to the stage without closing the reader or scrolling the page. The page-input check verifies that Space then triggers the playpen camera. Component tests open the dialog on a loose Robo Pogo and at the center of the retail Shelf ball. The hosted Chromium phone check uses the ball's original frame bounds and records which touch contacts the browser delivered. Its result and a physical-device check are pending. A drag, third finger or cancelled contact breaks the tap pair. A resting third finger cannot take over the carry. Lifting or cancelling the second finger still releases the right button. A stock Zott stage test exercises this at the return funnel. On a two-finger carry, lifting the second finger releases the creature at the first finger’s position, even if the layout changed before the resize notification. Mouse button input also uses the current playpen bounds. If a creature has swatted the hand, resizing keeps its displaced hotspot at the same screen point until the mouse moves.

The mounted playpen reuses an indexed stage surface and an RGBA ImageData between resizes. Its 256 palette entries are expanded once at startup. After the initial full upload, the playpen compares palette colours with its previous RGBA image and sends the bounding rectangle of changed pixels to the canvas. Four unchanged simulation updates required no further canvas upload in a mounted-stage test. Changing one visible Shelf pixel and restoring it sent a one-pixel rectangle each time. A mounted test also compares the complete displayed image as the native-scale monochrome hand moves across a changing Shelf pixel and returns control to the physical mouse. The hatch replay reads the simulation update counter for its timestamps, including updates with identical pixels. Tests compare every palette entry and complete original-size and resized canvas frames against the bytewise converter.
Every draw copies the background before drawing sprites, including each fixed update during catch-up.
Independent calls to `playpen.draw()` still return separately owned indexed pictures. A focused test moves
the shelf, checks both pictures byte for byte and verifies that resizing replaces the presentation surface.
When a pass through the stage’s sprite list makes no swaps, the remaining passes would compare the same neighbours again. The game skips them. A settled list of 40 sprites now takes 39 depth comparisons instead of 780. A regression also checks the original draw order after sprites move, overlap and change depth. Browser frame-time measurements remain open.

The recovered enterEgg state (`10d8:01a8`) chooses the original action with one
random draw, disables egg pickup and waits for script cue zero. Formation
(`1158:1010`) appends IntoEggA, three WobblesA runs and GrabbedA without clearing
pending filmstrip work, centered on the creature. Completion releases the
creature's eligible held objects through the native type/owner filter, enters
hidden inEgg, clamps the egg and restores pickup. This is a state component;
there is no new browser trigger for returning a hatched creature. Emotional branches and the complete pickup/funnel state predecessors remain
explicit integration boundaries; the supplied-controller components below cover
the motion parts without enabling their public input chain. Script clear mode 0 (`1068:3c8d`) retains unread
work through the next safe boundary, promotes the active nested stack, and aligns
the next script. Mode 1 takes this route for an uninterruptible action rather than
stopping with an unsupported-branch error.

The standalone motion controller implements idle, target, drift, alignment,
deceleration, swing and suspension with original integer/floating-point boundaries.
Held-state and release-preparation components use real controller instances in
small fixtures. Ordinary drop selection and rotated eyelid rastering also have
component coverage. Funnel entry, movement, early-close recovery and exact egg
return now have component coverage, with native scale bounds parsed from LNZ.
Supplied-bank script verbs retain original selector and RNG order. Full-bank
construction, dynamic shape, added-group mutation and body application now have
component coverage, with explicit zero defaults for original-uninitialized fields.
Library reload resets the supplied 76-controller bank in source order; ordinary
script clearing preserves it. Sentinel alignment scans ahead while restoring the
read position and retaining the original RNG effects. Spatial prediction now
uses actual interpreter steps, explicit native inline snapshots and float32
correction accumulators. External RNG, stack buffers, layer positions and caches
retain their side effects; frame state and controller histories restore. Swing
resolves the hidden Cursor owner and snapshots both stored
point words before layer callbacks, then controller updates follow the layers.

A target controller whose input equals its target and whose velocity is zero can skip the braking and damping arithmetic when acceleration is finite and nonnegative and damping is finite. It still checks the braking divisor, normalizes angular values, clips at the limits and updates its direction history. In 128 seeded stock Walret updates, all 1,184 target calls outside the walking states met the input and velocity conditions. During walking, 3,425 of 3,589 calls met them (95.4%). [Controller census](../../tests/oddballz/census-controllers.mjs)

The controller benchmark compares return values, stored state and exceptions for 510 inputs against the previous implementation. Over batches of 8,192 controller updates, the median time ratios were 0.017 for settled targets, 0.991 for moving inputs and 1.038 for inputs one unit from the target. Those measurements cover the controller alone. Complete multi-creature tick time also includes the script interpreter, animation, creature interactions and stage update. [Paired benchmark](../../tests/oddballz/benchmark-settled-targets.mjs)

A separate Node replay uses an authored Alder playpen that runs without original game assets. After pointer hatching and warm-up, each stationary creature executed one script step per update for 64 updates. Both revisions followed the same per-tick trajectory at all three counts. The table gives the median time for a complete simulation update in each of two runs per revision. The runs alternated in baseline, candidate, candidate, baseline order. Drawing ran outside the update timing. [Authored playpen comparison](../../tests/oddballz/compare-authored-updates.mjs)

| Creatures | Baseline `6d108dd9` (ms) | Candidate (ms) |
| ---: | ---: | ---: |
| 10 | 0.587 / 0.640 | 0.193 / 0.219 |
| 20 | 1.179 / 1.342 | 0.364 / 0.405 |
| 50 | 3.438 / 3.515 | 1.276 / 1.299 |

Each stationary replay produced one distinct visible stage image over its 64 measured frames. At 50 creatures the two median stage draw times were 0.866 and 0.877 ms on the baseline and 0.844 and 0.856 ms on the candidate. Stage drawing ran separately from the simulation update and pixel verification. The stock Walret census above covers moving behavior, while browser input handling and canvas upload have separate costs.

The moving replay cycles three authored body poses and carries one creature for 32 pixels with the right mouse button. At 10 creatures, the two median update times went from 1.168 / 1.307 ms to 0.609 / 0.665 ms. At 20 they went from 1.738 / 1.963 ms to 0.818 / 0.749 ms. At 50 they went from 4.187 / 4.366 ms to 1.928 / 1.897 ms. The 50-creature replay recorded independent ear motion on 49 creatures and 39 distinct visible frames. Every measured frame and simulation trajectory matched the baseline. Median draw times at 50 were close, ranging from 0.856 to 0.898 ms on the baseline and 0.872 to 0.873 ms on the candidate.

To repeat the desktop-capacity workload, run `node tests/oddballz/compare-authored-updates.mjs 6d108dd9 --moving 100`. It needs Node, Git and tar, and builds the Alder fixture in memory. The driver sets both worlds' crate capacity to 100 because the baseline's constructor caps it at 80. All 100 creatures executed 64 script steps. The trajectories and all published stage images matched, including 49 distinct images. Median simulation update times were 9.51 / 9.20 ms on the baseline and 4.44 / 6.07 ms on the candidate. Median draw times were about 1.90 ms on the baseline and 1.82 / 2.02 ms on the candidate. This replay measures the simulation and indexed stage draw in Node. Interactive desktop presentation and compositor timing require a separate browser or webview measurement.

Each ScriptSprite copies 76 privately configured controller records. Across 100 creatures, the isolated constructor comparison reduced the number of distinct method functions from 136,801 to 1,369. Constructing all 7,600 records took 105.12 / 81.54 ms with separate configuration and 8.01 / 8.40 ms with copying. Retained JavaScript heap after forced collection fell from 12.47 / 12.47 MB to 4.66 / 4.69 MB (decimal MB). All initial controller fields matched. The moving replay followed the same trajectory for 64 ticks and produced 49 distinct stage images. Its median update time was flat, and its 95th percentile increased from 16.56 / 13.77 ms to 20.52 / 18.32 ms. The measured gain covers controller creation and retained memory. Run `node tests/oddballz/compare-authored-updates.mjs 6d108dd9 --controllers --moving 100` to isolate the constructor. [Paired comparison](../../tests/oddballz/compare-authored-updates.mjs)

The creature publishes its stored point through the native rectangle-setter
boundary. Intermediate script alignment does not publish it; final bounds or a
changed pose key do. Pickup positioning, world centering and funnel movement use
that same setter. The funnel reads the actual Cat state and published point,
without a legacy alias or a fresh pose query. Other swing target types still need
their native stored-point ownership.

The world also owns the hidden, detached type-4 Limbo identity and places it
between Cursor and funnel in the represented native creation list. Hidden
rectangles participate in the original incomplete sort, so their insertion can
change the visible relative order in an update. This logical owner does not
claim the unused inherited native sound/resource allocations.

Head and eye look tracking projects the current neck from the published rectangle
and precedes swing/layer callbacks. Its component tests retain signed arithmetic,
source ordering and the existing transcendental precision limit. The isolated
right-button pickup check enters the held state. The stage calls the Cat and
egg pointer handlers in reverse stage order after publishing the cursor's
position and ticking the hand (11a0:40dc, 4be8 and 4c28–4d70). The Cat
handler preserves the timer prehandler, active-state gates, Limbo exclusion,
body hit and separate left-button claim. Two original Walret fixtures follow
hatching, pickup and dragging through floor and funnel release. They install
the five original food objects before right pickup. Older playpen bundles
support the left-button claim and leave the right button unclaimed. Browser
food construction, device sound and additional navigation branches remain open. Base emotion expiry (IDs
0 through 86), tool-dependent remapping and the ten-record timer loop have
component coverage. These timed shape effects are separate from the Cat +0x414
emotion-to-animation requests in held/funnel states. The ordinary animation
request helper has mapping, layer-admission, RNG and Extra Sounds coverage and
is connected at the original held, drop and funnel call sites. Special request
44 and busy-state-0x30 remain explicit boundaries. The complete direct base-shape operation
1110:12e5 now supports IDs 0 through 86. It writes the signed request
before conditional percentage clamps, captures the x87-interpolated
target before controller calls, and retains ascending bank order. Scale
effects use actual model bounds with the local-state upper-clamp exception;
expiry passes the Cat bounds owner explicitly. Reset, egg-scale reset,
expiry, hatch recovery and funnel recovery reuse this operation. Rate -1
retains immediate one-shot setters. The 0164 timed-record operation removes
the first duplicate, dispatches a full-queue eviction through an explicit
synchronous response callback, shifts the live records and draws once for
the new timer. It preserves reentrant writes and completed failure prefixes.
The base-response graph now binds that callback to actual 0345 dispatch for
base eviction and secondary responses. It preserves the response counter,
event-19 threshold, tool remapping, stored-request gate, grouped expiry order,
age-slider resistance, timed insertion, shape application and 2640 sound
admission. Age comes from slider 14 after the source RNG draw, not the old
compatibility age field. Expiry uses the same dispatcher before removing its
original record. Unsupported nonbase remapping, ordinary and special responses
stop at their reached boundary after the known prefix; public event processing
still requires those graphs and their native state destinations.

The Cat owns the actual seven-slot stored request and signed response counter.
Construction leaves their uninitialized values unknown. The represented 1a22
startup/reload subset resets counter 946d and primary word 9273 before the
existing emotion-record reset; other packet words retain their history.
Native profile/model operations between 21e1 and 23f5 are not claimed as
implemented by those two stores. Reload preserves the packet owner and does
not reset it if resource lookup or library validation fails.
Timed records and shared percentage/default columns now have world-owned
initialization and reload coverage. Reload retains percentages, timer history
and cooldowns; the original-uninitialized cooldowns use explicit startup-zero
compatibility defaults. Food interaction selector 8235 is separate from Sprite
holder ownership; the held component clears only selector value 8.

The legacy GRUB/EYE material sections, Default Factors and Sounds path now have
parser coverage. Head rotation and tilt limits also retain their native defaults
and first-line word parsing. Legacy size rows halve all inherited size differences when the
section is present; Ballz Info takes precedence afterward. Factors retain literal
comma parsing and the previous fourth-field local; a first numeric row without
that local remains explicitly unsupported. An optional `bundle(include_food=True)`
export (CLI `--include-food`) and standalone `loadOddballzFood` reader carry
the GRUB/EYE inputs for native types 9 through 13. The five food objects are
registered in type order before the isolated Walret pickup check. Source identities, original hashes, zero padding, ordered
animation parts and both state-name resources are checked: STBL2000 has 13
names for the main machine, while STBL4000 has seven for the separate behavior
machine. Each JSON table is encoded back to its original resource bytes,
with its own provenance, padding and closing-NUL checks. EYE owners receive independent models, and
food models do not inherit creature MASTER. The exporter includes one common/default_sounds record from
common/base TXT/ODDSND for both Shelf toys and optional food owners.
Its exact source string is `1130:02f5`, `\ptzfiles\odd\oddsnd.txt`; the PUSH CS
at `034d` selects `1130`, not `1018`. The loader returns verified unpadded defaultSounds.
Food also accepts the older food/default_sounds key. Constructing Shelf
toys through the resource loader requires the common table and verifies its
source and padding before passing its bytes to the constructors.

The generic interpreter body also supports native mode 1: it updates only
the common angle/scale controllers before the shared geometry, alignment,
translation and publication tail. Cat mode 2 remains the default. Prediction
restores this inline mode with the other body state. This component does
not construct food state-machine owners. The complete mode-1 construction
component attaches to its actual physical owner, realizes materials before
creating a missing shared sound owner, and then initializes the random table
and controllers. Existing sound ownership is retained without reading a
replacement context. A separate mode-1 initializer now preserves zero drawn/working BallStates before the
generic reset, two 5,000-word main stacks, two layers, the 150-entry random
table and 76 controllers. It neither prewrites Cat scales nor poses or
centers a frame. Explicit library loading follows separately. The body
also implements Ballz +58 placement: pose the supplied state, copy its
bounds, query the chest ball (negative selector uses ball 0), normalize
extents, then translate with native signed-WORD stores. This query does
not publish a rectangle or run physics/controllers. Ballz +2f6 mode-flag
semantics remain unresolved. The mode-1 initializer can attach directly
to an existing physical Sprite, preserving its rectangle, middle and
clamp owners. Interpreter publication uses the real 1130:0541 setter;
prediction restores its clamp and offstage state with the body snapshot.
Public Cat startup now binds its body to that same inherited physical
owner. Both direct movement and interpreter publication dispatch 0541;
the held-follow flag +7e53 aliases the physical owner's actual storage.
The separate 1108:0d47 food settings operation owns four actual XSliders.
It configures all four before reading factor rows, keeps the five ordered
RNG draws and signed-WORD arithmetic, reads global profile keys 21 through
24 using the unclamped chosen defaults, and performs real sound-table
setup last. Failures retain completed slider and sound mutations. This
uses the global profile context, not a selected Cat profile.

The separate FoodSprite constructor now implements 0178/0719 using an owned
copy of the parsed model, actual physical/body/material and shared sound
owners, a fresh script library, four sliders and both state machines. Immutable
decoded texture pixels are borrowed; mutable model and material backups are
independent. The original coefficient draw, sound/settings setup, state-name
loads and drawn-state rectangle query retain their order. Construction keeps
both machines unentered. A separate start enters secondary state 1 and primary
state 1, clears/stops sound, changes holder with actual Shelf dirty-state writes,
hides the item, restores paint and performs the first body update before tilt/
roll alignment. There is no substitute periodic tick. The twenty-update target
path, complete primary 1-to-2 continuation, active Shelf/anchor behavior and
script requests remain required before public activation. Tests use tiny
authored inputs, not executed original scripts or a rebuilt food bundle.

Named physical setup (1130:030e) implements the original rectangle and flag
stores without changing the published middle. An existing sound owner is
retained; an absent owner is assigned before loading the verified default
sound table. ShelfLimbo (type 3) and GrubJar (type 15) use this setup and the
actual Limbo/Shelf put-away paths, without invented mode-1 bodies. Shared
holder dispatch preserves the null-Shelf guard, repeated lookups and dirty
word order. Global Shelf and the stage's type-1 lookup remain distinct; the
global pointer is reread after invalidation. Food construction/start use the
same helpers. LightSwitch (type 26, 1150:789c/7952) also uses this setup:
constructor words 7f73/7f75 are 1/0 before named sound setup, Shelf put-away
precedes the final af=1 store (1080:07f6). That last store does not alter shown
or takeable. Registration and later input/active-target handlers are pending.

Raygun (16, 1158:128d/13e1) and Flavor (32, 1150:6725/686f) now construct actual
physical, sound and Filmstrip owners. Raygun uses the original 0.75 friction,
1.0471975511965967 spread and 0.9 coefficient, loads RGun.flm with option 0,
then stores af=1 before Shelf put-away. Flavor initializes its four private
words, loads View.flm with option 1, and has no af store. Both publish the new
player before resource lookup. Shared Filmstrip setup consumes the already
validated decoded resource by its authored path; it does not emulate Windows
file handles, allocation failure or lazy FLM reads.

Molecule (type 19) loads Mole.flm with option 0. Its constructor at 1158:462a
sets friction to 1, spread to 2.0943951023931935 and the coefficient at
7f45 to -0.5. Its setup at 1158:477e clears 7f73 before named sound setup,
publishes the Filmstrip, sets af and puts the hidden owner on the Shelf.

The exporter includes RGUN, VIEW and MOLE from the base library and BALL from
the retail library. The Shelf loader checks each frame table and sheet pair,
then verifies and rebuilds the frame bytes. It accepts earlier three-film
bundles. Retail BigMetalBall (type 17) loads BALL and enters the Shelf.
The non-retail constructor sends it straight to Limbo after sound setup. With the retail Brain, the public stage can remove the ball from the Shelf, drop it and return it. Walret can look at the ball or play a sprayed reaction after a nearby drop. Stage coverage uses the stock decision table. Rolling and food-contact tests cover Grub crushing and the return of the Grub to storage. The ball has six original sound slots. Its Richter Scale setting defaults to 4 with a range of 1–8. Profile storage and preview/Cancel/OK have component coverage.

The two introductory Egg Info cards display original program bitmaps. The welcome card uses resource 2000 and the collection card uses resource 56. Dialog 602 centers each image at its original size and crops it to the inner rectangle. The browser loads the artwork on opening the card and discards a late load after navigation or close. Earlier bundles can supply 2000 from their startup artwork. The original species cards generate adult portraits from each creature’s `[Get Info]` settings. MASTER selects twenty frames starting at 2416. Jester overrides that with twenty-two starting at 403 and supplies its own scale, head and eyelid settings. An installed species page can now request the original poses on demand. The Walret and Jester tests compare projected ball positions, radii and bounds at the first, seventeenth and last frames. Jester uses its own animation bank. The portrait renderer uses its own drawing state and does not advance the live hatchling’s random sequence. On a 177 by 175 control its 8-bit surface has 180 bytes per row. Stock checks compare two complete frames per creature to independent clip selection and a centered draw. The original starts playback at frame 1, advances once per delivered 30 ms game timer, and wraps to frame 0. Collected species display their animation in Egg Info. Each of the seven retail and six optional eggs produced its authored number of frames with visible, changing pixels in the stock-data tests. A model with a zero frame count leaves the portrait area empty. The original retail library also advertises Jester before installation. That card loads the library’s own adult model and HAIR10 and BLUPURP textures when opened. Its twenty-frame loop begins at 2416. Installing Jester replaces the card source with the downloadable egg’s twenty-two-frame loop beginning at 403. Opening either card preserves the tray roster and name editing stays unavailable for the uncollected egg. The browser copies the opening light, random, whisker and eyelid state for the portrait and uses the Reframed control-face colour (#d4d0c8). Generation yields between frames on longer draws and cancels when the player turns the page or closes the book. The visible timer pauses in a hidden tab. Each card expands its palette once and paints its indexed frames into one reusable RGBA image, skipping each source row’s padding. A restored page keeps its current notes draft. The hosted Walret check verifies that the portrait sits above the edit fields and that its visible pixels change through the original loop. Hosted verification and independent comparison with original generated portrait files remain open. The original creates a decimal `<stem>.num` frame count and numbered Windows bitmaps in `ART/TEMP`. The installer and the local extracted tree contain no such captures. To compare an existing capture, point `ODDBALLZ_PORTRAIT_TEMP` at its directory and set `ODDBALLZ_PORTRAIT_SAMPLES` to a JSON array of recorded samples. Each sample supplies the species `code` (WA or JE), cache `stem`, zero-based `frame`, original control `width` before four-pixel alignment, Windows COLORREF `buttonFace`, and boolean `lightsOn`. Record the width, theme color and lighting independently at capture time. A recorded `height` also checks the vertical dimension independently. Omitting it compares the rendering at the height stored in the BMP. Neither stock model has whiskers, so neither requires the CRT state or whisker phase. Walret has partially closed lids and requires the prior `eyelidAngle` at the start of cache generation. Jester has open lids and ignores this value. Run `node --test --test-name-pattern="supplied retail ART/TEMP" tests/oddballz/oddballz-original-portrait.test.mjs`. The comparator checks every visible palette index and its RGB colour and ignores bitmap row padding and allocation tails. Its synthetic comparisons have passed.

Egg Info stores a complete adult portrait on the first successful generation. Native dialog `11b8:2ebb` looks up the frame count and numbered images under the original slot filename. Installed Jester uses `JESTER`, while its advertised library card uses `JE`. The browser uses the same distinction in an on-demand IndexedDB store. Reopening a complete set reuses its palette and frames even after the lighting changes. An incomplete set regenerates, and unavailable storage still permits viewing the card. The advertised Jester regression compares all 20 frames and all 768 palette bytes after reopening. A comparison against an independently captured original Windows portrait remains open.

The Help menu shortcut, Alt+H followed by H, asks the Help again after a failed read ([Help](page-and-dialogs.md#help)). Repeating the command while a read is pending shares that read. Closing the Help discards a late result, and a successful load leaves the focus where it is when the player has returned to the stage.

Egg Info's Help opens the original help's Get Oddballz Info topic beside the current card (a port choice; the original asks for the contents). Closing Help returns focus to its button and preserves the draft name and notes. In the original dialog 602, command 10 calls `11b0:00d4` and bypasses the save-and-close branch. Enter on the scrollable description activates OK. Enter in Notes inserts a new line.

(Of the Select Tunes dialog the port no longer has: The Select Tunes Help button opens the original manual at Contents. Closing the manual returns focus to that button and preserves the current song selections. Double-clicking a song in Select Tunes stops the previous sound and previews the chosen WAV through the active creature’s sound settings. With the program's sound word +432 clear the preview still stops the previous sound and stays silent (the word is always set in the port now: see Sound Options). A stock Walret test checks the actual Pop Box recording; separate tests cover imported songs.) Select Tunes has no window in the port: its ticks, its preview and Add Song are in the Pop Box's panel (see "The tunes: one place" under The Pop Box's panel). The preview routine is the same one; an unticked row of the panel plays it.

When Cleanup changes a hatched creature’s activity, the original global-state receiver at `10c0:0000` clears the Grub reaction flag and captures the dimensions of the last published pose before the outgoing activity’s leave handler runs. The same receiver handles window-event transitions. In a stock Walret cleanup test the current pose measured 90×106 pixels while the previous dimensions were 94×117. The pose stays with the creature’s next activity. Separate tests cover transitions back into the same state and the four field resets omitted on entry to states 17 and 18.

Cleanup Playpen returns eligible toys to their Shelf slots and ends the current activity of a hatched Oddballz. Original menu command 106 calls the Shelf routine at `1150:3cf7`. Reframed asks for confirmation first, in a dialog over the running playpen; Yes cleans up the scene as it is when the player answers. Cancel or Escape preserves the scene. If the player has picked up a toy while the question is open, confirming puts that toy away and releases the hand immediately. Lifting the mouse button afterward leaves it on the Shelf. Stock tests check the loose Transformer, a hatched Walret, the tray and Grub Jar, and verify that cleanup writes no player files. Compact playpens enable the same command when the bundle supplies movable toys. An authored replay cancels cleanup with the Seismo-Ball on the floor, then confirms after dropping the Flavorizer and checks that both return to the Shelf while the hatchling stays out. During a Sno-Blaster shot, confirming Cleanup puts the launcher back on the Shelf. Snow is a separate type-29 sprite and continues moving, records its impact and returns to Limbo. The same replay follows the projectile across the confirmation.

When the player picks a dropped Locopop back up, Skorch’s retail event 90 can choose response 200. A stock stage test selects that option, then holds the toy at a fixed point in the playpen. The player briefly moves it aside on the update after Locopop action 1 displays frame 30, when feeding event 98 could interrupt the approach. Skorch finishes its walking approach, enters local state 53 and plays greeting action 925 while the player still holds the toy. The same non-hand greeting branch handles Dynaroo and the Atomic Ball. A stage test picks the ball up, waits for Dynaroo to approach and brings it within reach of its snout. The retail pickup response 200 then reaches greeting action 925.

When Jester hatches and the player picks up the Seismo-Ball, its retail table can choose response 197. The held ball becomes the walking target in state 16. The stock test selects this authored alternative and follows the player’s pickup, movement and release. A separate animation-cue test checks capture in the paw.

A grown stock Lips can become frightened when the player double-clicks to whistle at the empty hand. A stage test uses the retail decision table and checks the change in fear and action.

A left pickup starts the original three-update grab timer (`1130:11fb`). The whistle checks the timer before its update decrements it (`10c0:2abe`, `10c0:2b96`). The install-free input check takes and releases a floor egg through mouse events, then delivers a double-click while one update remains. The click stays silent. A new double-click after expiry requests one whistle and queues event 15.

In a local stock replay driven by stage pointer input, grown Dynaroo selected response 196 when the player whistled. It stalked the stationary bare hand, pounced with action 340 and hung from the cursor. When the player moved the hand, mouth ball 22 followed with the original half-diameter vertical offset. The stalk routine treats object type 5 as held, and `10b0:1480` excludes it from the transfer to the paw. [Stock stage regression](../../tests/oddballz/oddballz-world-native-startup.test.mjs)

Pressing exposed coat during a bare-hand snag starts petting and releases the swing. The stock Dynaroo replay checks this press after moving the hand. [Original coat gate and regressions](bugs/port/bare-hand-snags-blocked-coat-strokes.md)

A frightened Lips that has folded back into its egg can be thrown with the right mouse button. In the stock playpen check, an 80-pixel release gives a speed of 76 after friction and posts throw event 41. Lips stays inside the moving egg, its tray slot remains occupied, and the player can catch it and return it to that slot.

If the player drags the Shelf sideways while Walret is falling into its funnel, the funnel closes. A stock playpen check releases Walret over the open funnel, moves the Shelf before Walret reaches the return threshold and observes recovery action 44. Walret remains in the playpen and can be picked up again. Its first-return name prompt remains available for a later successful return.

A fresh right press at the creature's current pickup point can also catch it while it is still falling into the open funnel. The original pickup handler accepts the falling local and enters dangling (`10e0:5d93–5e55`). Leaving the fall closes the funnel and clears its busy flag (`10e0:7109`). In the install-free stage check, Alder starts falling, the player catches it and carries it clear, and its tray slot remains out. A later release through the funnel returns the same egg and restores its visible tray shell.

An unopened shell loses its takeability as soon as it starts falling (`1158:09a7`). Both the common left handler (`1130:105f`) and the egg's right handler (`1158:0269`) read that flag. In an install-free stage with the optional funnel artwork omitted, both fresh presses reach the moving shell's sampled position. The hand stays empty, the shell continues down, and its visible tray slot is restored.

The first-return Name prompt includes the retail Help button from dialog 616. It opens the original help's contents topic beside the prompt. Closing Help or pressing Escape returns to the pending name. The playpen runs on under both (the prompt holds nothing of the game: see [No menu or dialog stops the playpen](page-and-dialogs.md#no-menu-or-dialog-stops-the-playpen)). A component test checks both dismissal paths and the eventual save.

The original INI importer reads `Brand New Egg` (string 1137). A saved value of zero suppresses the first tray greeting. A value of one plays it once. Reopening the imported profile preserves the greeting state and the creature’s age.

If a naming save fails, the first-return dialog keeps the draft. A keyboard retry resumes at the name field or OK button when the disabled control lost focus. Focus stays in place if the player has moved it elsewhere. All retries still write to the egg that opened the dialog.

The naming prompt and the original INI importer accept a 128-character name. Egg Info accepts 127 characters for a new edit. Opening Egg Info, turning the page or saving a note preserves all 128 characters of an existing name. A regression covers unchanged OK, a notes-only edit and an intentional rename.

The Egg Info notebook follows the egg’s location in the prepared stock layout. An advertised Jester reads and writes notes under `\ptzfiles\odd\JE\`, while an installed Jester uses `\eggz\JESTER\`. Editing the advertisement no longer replaces the installed egg’s original observation sheet. A note saved by an older Reframed build under the shared `egg/JE` key stays readable from both pages until each receives its own edit. Tests cover reopening both pages and clearing one note without changing the other.

When Egg Info saves an edited page, keyboard focus returns to the control that initiated the save. This also lets the player retry a failed page turn from the keyboard. Help → Get Oddballz Info opens the first egg currently outside the tray, or the All Oddballz page when the tray is full. It shares the Shelf’s book, opens over the running playpen, preserves any pending Shelf action and returns keyboard focus to the menu button on close. The command appears after the book resources and playpen are ready.

The Shelf camera dispatches command 7 on release inside the button. The empty Incubator uses message 7009. With an egg out, the retail camera plays sound 12, shows the camera tip, captures the egg or creature and sends event 9. A creature photo uses the Ballz renderer and the original cropped bounds, including an eligible overlapping toy in stage draw order. Every photo is kept as it is taken (as in Petz 5): the photographed frame goes to the album at once and the preview opens with it, with Petz 5's line saying that the photo is in the Picture Gallery once the write has finished. The preview has Reshoot, Help, Toyz and Gallery; it has no Save, Cancel or Auto Save Photos, and its close box or Escape closes it while the photo stays kept. When the album is full or the write fails, the camera notice says so, the preview stays open without that line, and Reshoot takes and keeps a new photo. The Starter edition keeps nothing: its preview shows each photo with the purchase requirement as its line. A fresh preview focuses Reshoot. Camera messages appear inside the playpen. The empty Incubator, unavailable manual help, capture and save errors, full album and starter-edition message use the localized Oddballz Photo dialog. Gameplay pauses while a notice is open. OK, Enter or Escape dismisses it and restores focus, to Reshoot after a failed album write. The prepared Chromium check for modal focus, Escape and the next Reshoot being kept was rewritten for this flow and awaits execution. The Chromium and WebKit phone checks also tap the empty-Incubator camera, verify that its notice fits the viewport, dismiss it by touch and open Egg Info. The routing test confirmed that both phone scopes receive the authored camera-button coordinates. Actual browser execution and a physical phone check are pending. On short touchscreens, swiping on the photograph scrolls the dialog to its buttons. The playpen canvas keeps its own drag handling. The hosted Dynaroo check inspects the two canvas touch policies. Physical phone behavior still needs verification. In the dressed dialog Enter on the Toyz box presses Reshoot, the default button. Every photo sends the photographed frame and its captured palette through the Petz photo encoder. The Oddballz gallery stores new photos as numbered JPEG XL files with thumbnails in its own database. The first free filename starts at `oddz0.jxl`. With the default capacity of 258 photos the last slot is `oddz257.jxl`. The answer for an older photo leaves the line of a newer one alone. The Auto Save Photos preference (toy option 40, shell +42c) is no longer read, shown or written, in the preview or in General Options; a value stored by an older version is read with the other options and ignored.

The original Windows camera and earlier browser builds wrote indexed BMPs. Opening the current gallery imports archived browser photos through the Petz JPEG XL encoder. An interrupted conversion can be retried, and opening the gallery in two tabs imports each archived photo once. New Egg Info or playpen sessions do not need to read the album to load creature profiles.

## Snow freeze and thaw

In the stock Walret playpen test (seed 1), the player hatches Walret, picks up Fire and releases it beside the creature. Snow hits Walret and records event 148. Its original WA.RDB selects response 94, entering global 43 and local 101, frozenStill. This is one possible stock reaction to Snow.

The creature saves its current paint before the first frozen frame. During the first fifteen updates it changes the base-ball colours, including the group-zero added balls on update fourteen. On its selected thaw update it restores the saved paint and queues action 1015. The stock test checks the colours on both sides of that update and records the transition through idle to feeding.

A fresh right press with an empty hand interrupts the freeze even outside Walret's rectangle. The stock pointer test checks emotion 95, the restored colours and the empty hand, then continues until the reaction finishes. A focused posed-ball test verifies that a held left press needs a hit. The Cat requests sound slot 295 on update five and again on timed thaw. During early recovery the Fire owner requests slot 295. Both original tables name ZZ_XTR1.WAV. The waveform and request checks exercise the software sound path; listening on a physical device is separate.

A separate stock COW regression finishes the hatch-age update before selecting the transformed model. That update rebuilds Walret from its egg parents. The test sets distinct body colours, selects the actual COW model, requests response 94 directly and issues a playpen right press. It checks the COW and WA paint rows separately, verifies the restored COW colour while the form is active, then returns to Walret and verifies its original colour.

## Hiding in the egg after a fright

With Fear 100 saved from a previous visit that day, stock Lips can choose to hide after the player hatches the egg. In the seed-4 stage check the periodic Cat queues event 170, LP.RDB selects response 100, and the return action forms a visible egg on the floor. Its slot remains out of the Incubator, and the player can pick up the egg again once the action finishes. The original (1110:0345, case 100) copies the response packet, interrupts the script in mode 1 and enters global 28. Local 82 plays the return action and its cue forms the egg; local 84 holds the hidden creature. Seed 3 instead selected response 99. Lips walks toward the funnel, retargets its live position and jumps using action 790. The stock stage reaches walking local 25 and jumping local 85 before Lips disappears and its slot is returned to the Incubator. If the Shelf moves before the jump, the Cat requests another approach. If the animation finishes without crossing the top of the Shelf, the Cat resumes idle. A recording Wave device received the original EC_OPEN1.WAV bytes at jump entry (Cat sound 43) and EC_CLOS1.WAV on leaving (38). The component checks cover both retry and missed-jump outcomes. Seeds 1 and 2 selected response 225. In the seed-1 stage check, the restored Lips hatched, entered global 37 (Scary) and stayed on the playpen floor. Its authored script played a Wave whose bytes matched the selected recording. On subsequent ordinary ticks, Scary repeated. While local 94 played its scare animation, fear event 170 selected response 99. Lips switched to global 28 and targeted the Shelf in local 24 to approach the funnel. The separate local 94 component fixture exercises an uninterrupted completion and its choice between repeating Scary and navigating. The original global chooses between running at the screen edges and playing a scare animation. The script can request the shared paw sounds or the two Lips roar recordings. All 26 Scary roar slot selections (244 and 245 across thirteen egg tables) passed the sound-loader and Wave-admission regression. It compares the bytes delivered for each available recording with its original resource checksum. Walret names WA_ROAR1 twice and its recording comes from WALRET.ODX. Snowbo names two recordings absent from its distribution and both selections produced silence. The regression also rejects a Walret row attributed to WALRET.ODD and accepts an older bundle without that optional row. A separate exporter regression passed for Walret, Grinnz, 102, Norvil and Snowbo, checking the emitted bytes, resource checksums, source paths and omitted recordings. Both checks run in the `oddballz` job of the [browser tests](../../.github/workflows/browser-tests.yml) with the original asset tree. A complete run through every Scary animation and comparison with the original game on a live device remain open.

## Switching eggs with a reward pending

An authored playpen replay follows a coat reward across two visits. Alder answers whistle event 15 with response 213. A stroke during its learning window invokes `10b8:1581` and uses the model’s learning rate of 5. The replay checks that the selected response rises from 10 to 15, returns Alder through the funnel, then opens a separate profile connection and a fresh playpen to check the saved weight and the next whistle. [Authored learning replay](../../tests/oddballz/oddballz-authored-hatching.test.mjs)

The bounded cross-visit replay passed, including the independent profile read and the first whistle in the reopened playpen.

Loading an egg clears the previous visit’s three active response IDs, as in the original creature loader at `10c0:1a22`. A stock-stage test hatches Honker, whistles, returns it through the funnel and hatches Modvark. A food reward before Modvark’s first whistle used to raise its response weight from 50 to 60. The weight now stays at 50 until Modvark answers its own whistle. The test directs the choice of a response present in both original tables and invokes the food reward directly. A separate stock test exercises Honker’s reward from a Liqui-Food drop.

## Recalling a named egg from the Incubator

(This check was removed with Install Egg.) The prepared Chromium check imported Jester through the Install Egg dialog and reloaded the page. It also picked up the hatched Jester, returns it through the funnel, sets a name with Enter, and checks that recalling it from slot five restores the name. A second funnel return must leave the naming dialog closed. The hosted result for this extended check is pending.

Honker on the retail tray and Grinnz on the downloadable tray both occupy slot one. Across four visits to fresh playpens, the stage test returns each creature through the funnel, uses the original Name Your Oddballz dialog to name it, and recalls it from its own tray. Each keeps its own name, age and paint. Recalling Grinnz and using the Dropper and Transformer also preserves the paint associated with its base and transformed forms. The test uses an IndexedDB model. The hosted check now names Grinnz using the same browser profile as Honker, reloads and recalls Grinnz, then compares Honker’s saved name, slot values, paint and learning data. The hosted checker passes Python compilation and its three download-installation unit checks. Execution of the reload scenario in a hosted browser remains open.

Stock Honker can wobble while the player holds its egg. Before its first hatch, the hidden Cat has no loaded script library. During a wobble, the Cat still takes the Extra Sounds random draw before the egg chooses how many WobblesA frames to queue. After Honker has hatched and the player returns it through the funnel, the Cat retains its script library. On the next pickup, an available layer 0 accepts action 745 for emotion 12. With an unread frame on that layer, local state 84 keeps the existing action and skips the Extra Sounds roll. The native order is Cat update 10d8:0386, emotion 10b8:0c83, layer admission 1068:6cc2, then egg wobble 1158:1191. The two stock pointer checks cover the first and recalled eggs. The occupied-layer check uses a loaded script fixture. This ordering affects later choices that share the game random stream.

A stock Walret stage test follows a thrown, unopened egg through a right-wall impact, past its previous position, and into the player’s right hand before it hatches. It checks the opaque pixels of the original egg frame at the new position and verifies that the vacated pixels clear before the catch.

The compact replay uses the other hand for the catch. It throws the floor egg with the right button, checks the reflected slide and the vacated wall pixels, then picks it up with the left button and returns it to its Incubator slot. This exercises the original wall reflection (`1130:253f`) and both pickup paths (`1130:0ed6`, `1158:024a`) with authored assets.

A saved Grinnz tray remains a valid empty spare when the next session uses only the retail roster. Pressing its former slot leaves the cabinet empty-handed. Walret on the first tray can still be picked up, and restoring the optional roster makes Grinnz selectable again. A four-visit stage regression shares the same saved profile across both rosters. It exercises tray selection after roster changes.

Stroking a creature that carries the Transformer in its mouth starts petting and releases the toy where it was carried. An occupied hand leaves the carry intact. A directed input regression exercises the coat hit, the carry exit and the toy’s position. The retail coat handler is at `10e0:0000` and the carry exit at `1198:0596`.

An unanswered first-return naming prompt is consumed even if the first save of the prompt flag fails, provided the player subsequently leaves through the normal page lifecycle and that write succeeds. A two-visit Walret test follows the failed write through retry, then hatches and returns the unnamed creature a second time. Abrupt loss of the page before a successful write remains outside that guarantee.

While holding Walret’s egg with the left mouse button, pressing and releasing the right over Honker’s occupied slot returns Walret to its own slot. Honker stays in the crate until a fresh press. A stock playpen regression follows both mouse buttons through the page input adapter and hatches Honker after the handoff.

Lips has a 37×50 held egg and a 44×52 first split shell. A stock-stage test compares all 2,288 palette indices of that split frame with the authenticated retail filmstrip, then follows the appearance of the newborn body and the cue that removes the shell. A capture from the original running game remains unavailable.

During Walret’s first hatch, its body becomes visible before it can be picked up. Holding the right button over the opening egg through that transition leaves Walret on the floor. A fresh right press on its body then picks it up. A stock stage test follows the original hatch with the same button held across the transition.

The final hatch check at 10d8:05eb looks up sprite type 14 and tests the physical flag before reading its held state. An egg that is physical and held stays closed even if its artwork is hidden. A stock Walret floor-egg test also checks both throws. With the same 300-pixel hand movement, its first horizontal step is 190 pixels after a left-button release and 285 after a right-button release.

Returning a named Walret to the funnel and taking the same egg from the Incubator shows its species introduction again when the egg starts to hatch. The stock pointer test first sees the funnel hint, then reselects slot seven and sees the first line of WA.STB on the returning age-one hatch. At 10d8:0626 the Cat invokes TextTips +1f4 (1140:2f2e) with the selected slot and row 0 in retail or row 1 in the Starter Kit. The receiver honors Show On-screen Tips. The Cat also restarts the species tutorial clock, so later authored lines are timed from the new hatch.

## Vocal poses during play

The Cat update at `10c0:2fa1` checks animation layer cue 18 after both state machines have run. The creature model’s Vocal Type selects action 841 once, 818 three times or 857 once. The stock Walret test hatches the egg, strokes an exposed part of its coat and sees action 841 advance into its authored frames 1104–1118. A component test covers all three vocal types and distinguishes layer cue 18 from the same cue on the main animation. In the adjacent stock playpen checks, Walret can still be tickled, picked up from the floor and returned through the funnel. With the game’s random seed set to 14 and the hand parked away from the landing site, it chooses exploration, reaches a site and returns to navigation. The simulation uses its ordinary chooser throughout. A frame-for-frame comparison with the running original remains open.

## Stroking a frightened creature

A one-finger stroke on exposed coat can interrupt Lips’s Scary animation. With the same stock fearful hatch, a playpen test leaves Lips alone to play the animation and its sound, and a second test touches the coat and observes the original moving petting hand.

## Stroking a curious creature

In the Eat Everything regression, the player aims the Transformer away from Walret and waits for its shot to finish. Swallowing it triggers response 236 and visible drift. Pressing Walret’s exposed coat during that response gives it a push. Releasing the hand leaves Walret moving. A separate test gently drops Walret on the floor, then strokes its coat with one finger while it walks. The game resets the 32 navigation controllers, restores the model’s head-tilt limit, and displays a frame from the original stroking-hand cursor. After a gentle pickup and release sequence, Walret can select Curious on its own and walk toward the hand for a poke. A separate directed choice of the original stare branch verifies walking, four authored actions and return to navigation. A right-button pickup during the stare clears the active eye and head targets.

## Stroking a creature inspecting a toy

The original inspection handlers at `1178:18d4` and `1178:1917` allow petting to interrupt the inspection. In a stock Walret regression with a directed inspection of the Transformer, a left-button stroke on exposed fur changes the activity from inspection to petting. The hand claims the mouse press without picking up Walret or the toy, and releases its claim on button-up. With no stroke, Walret completes inspection action 698 and resumes the previous activity. A second regression uses two actual Transformer releases with Lips and the shipped `LP.RDB`. The releases produce event 59 and responses 191 and 181. On the second release the test directs only the subsequent choice to inspect, then checks Lips’s gaze toward the toy, action 698, and the stroke interrupting it.

## Stroking a creature carrying an object

The five object-collection activities accept strokes on an exposed part of the coat when the player has a free hand. Each activity runs its own exit handler. One stage test selects Gathering for Walret, drops the Dropper with the pointer and waits for Walret to pick it up. Stroking Walret then releases the Dropper into the playpen. Without the stroke, Walret carries it to the gathering destination.

## Picking up a creature that is looking at the hand

Picking a creature up with the right button clears its previous head and eye tracking before the dangling animation starts. Original pickup entry `10e0:5e5d` requests the null look target at `1068:845d`. The stock playpen regression waits for Walret to turn its head and eyes toward the player's hand, picks it up and checks that it follows the hand's next movement.

## Dropping a loose egg beside the closed Incubator

The egg uses the Shelf’s current bounds to find the funnel, including when the crate is closed and the Shelf is narrower. Releasing Walret’s egg ten pixels to the right of the closed Shelf’s left edge drops it normally. At nine pixels, the original starts a funnel fall, cancels it while the shelf is closed and leaves the egg available. Its busy flag clears when an open funnel closes. The two stock playpen cases exercise adjacent release positions with pointer input. A separate check releases a loose egg at the crate’s bottom-right boundary while the egg itself is still outside. With either mouse button the crate uses the cursor’s release position and accepts the egg. Selecting it again still starts its first hatch.

## Carrying Walret in an older playpen

The earlier five-hatch bundle includes the creature’s carry and release scripts and the Incubator funnel, but omits the food actors. Right-dragging a hatched Walret now uses those scripts with the food group absent. Local tests release Walret on the floor, pick it up again, and return it through the funnel and reselect its original egg. The older layout also supports petting and tickling. A real tray pickup and hatch lead to eight consecutive stroking updates. A separate stock interaction promotes moving strokes to the original tickle cursor and checks that the creature keeps animating after release. These use the authored Walret scripts and stage hit geometry. A playpen with the full food library still checks that its three Grubs have been registered before pickup and presents the original hints.

The desktop browser check for a fresh playpen without the food library right-drags a visibly hatched Walret to the funnel and checks the first-return naming prompt. This export can include seven hatchable eggs and their Brain defaults. The full-canvas comparison draws its expected tray numeral from a separate canvas using the browser’s font. Local checks cover the carry scripts and numeral placement. The desktop interaction still needs a browser run.

## Returning Walret while it carries the Atomic Ball

When Walret is picked up with the Atomic Ball still in its mouth and released into the funnel, it lets go of the ball before the fall. The stock playpen check throws the ball, waits until Walret carries it during Fetch and checks both ends of the attachment during funnel entry. The ball stays in the playpen. The release follows the first creature call in the original funnel entry at `10e0:6ecd`.

## Stroking Snowbo and Norvil

In separate playpens both downloadable creatures respond to a stroke on region seven. The fixture observes action 216 after the finger lifts, then picks up each creature with two fingers and returns it through the funnel. Reopening their saves preserves Snowbo's name Flurry and Norvil's name Nori independently.

In the prepared phone playpen check, returning Zott to the funnel releases pointer capture and opens its naming dialog while the first finger remains down. The check enters the name, then reads Zott’s and Walret’s profile slots from IndexedDB to distinguish the two names and visit dates. The slot checks passed locally against fixtures; the prepared browser result is pending.

## Touching Skorch and lifting the finger

Touching an exposed ball in Skorch’s body region 6 can start its original action 312. A stock playpen test hatches Skorch, touches that region, and lifts the finger. It observes multiple visible poses from the authored frame range 5369–5391 after release, and then a return to idle.

## Whistling to 102 and returning it to the Incubator

A stock playpen test hatches 102, whistles and interrupts its response with a finger on its coat. When 102 moves out of contact with the finger still down, its script plays action 112. The test observes two visible poses from frames 7380–7405, lifts the finger, then picks up 102 with two fingers and returns it through the open funnel to its original tray.

Skorch’s six tail balls (43–48) map to touch region 7 when one is frontmost. A stock hatch and touch check with seed 1 reaches action 216 from the personality-dependent reaction, lifts the finger, observes multiple visible poses and waits for Skorch to return to idle. Body region 6 has a separate reaction.

## Whistling to Skorch

After a gentle floor drop, Walret can finish its first search action and respond to a whistle by chasing the empty hand. The stock playpen test observes event 15 selecting response 197. After the player moves the empty hand 120 pixels from Walret, Walret closes the distance during the same chase. The bare-hand mouth snag has separate component coverage.

A stock stage check directs Walret into play, follows its walk toward the cursor, and then offers the hand between its striking paws. When the authored swat connects, the input point moves about 50 pixels (`1170:0a41`, `1038:0f27`). The Cursor sprite keeps the old point for that update and publishes the displaced point on the next sample. The test verifies contact and the sampled movement after directed entry into play.

Walret’s whistle table can select chase response 197. The stock stage test directs that choice after the player whistles and checks that Walret approaches the empty hand. A second stock test puts Walret down, follows its search until a whistle prompts response 197, and interrupts the chase by stroking the exposed coat.

The chase’s catch action (505 or 610 for the hand) tests contact at cue 2. The original contact routine at `10b0:1e32` requires a rectangle intersection with positive width and height. The hidden cursor has a point-sized rectangle, initialized at `1080:0228` and moved with the hand. It can therefore trigger the approach but cannot attach at this catch cue. The separate stalking pounce at `10b0:1289` can snag the hand. [Authored pointer replay](../../tests/oddballz/oddballz-authored-hatching.test.mjs)

The bounded authored replay passed. The hatchling reached the catch cue with the hand in range, then the player interrupted the chase by stroking its coat.

After Skorch hatches, the player can whistle by double-clicking in the playpen. In the seed-1 playpen test, the first whistle produces response 213 and the next whistle after the 112-tick cooldown produces response 200. Response 200 increases slider 11 by 30 and reduces fear by 25, with both values limited to 0–100. Skorch interrupts its current action, faces the hand and walks closer. The test tracks the distance on screen as it approaches. A left press on exposed coat interrupts the walk and starts petting. This uses the original follow-state exit to restore gaze and body controls. The stock stage also receives a double tap through the scaled touch-input handler, follows the hand, accepts a one-finger coat stroke and releases both mouse-button latches when the player lifts the finger. Physical touchscreen verification is still open.

The first whistle also has a separate stock-stage check. With seed 1 and a fixed stage clock, the player offers the pointer at head height after response 213. Skorch aligns with the hand (local state 26) and licks it (local state 52, action 219). Moving the pointer six pixels ends the lick and returns Skorch to navigation (global state 7). The focused check passed once with no skips. It drives the playpen pointer and update loop directly. Browser delivery of this gesture remains a separate hands-on check.

## Showing Skorch the Fire toy

Lifting Fire from the shelf where Skorch can see it can trigger response 185. The seed-1 playpen test reproduced a crash at that point. Skorch now turns its attention to the held toy and plays action 706 from its own script. The test checks that Fire stays in the player’s hand and Skorch displays frames 9170 and 9171 from the first variant of action 706.

## Showing Grinnz the Fire toy

When the player lifts Fire, Grinnz can choose either reaction from event 140 in its original table. Response 186 sets mood to 30 and plays action 707. Response 300 plays action 1002 and leaves mood unchanged. The stock playpen tests return Fire to the shelf between lifts until Grinnz chooses the response and script variant being checked. Variant 0 of action 707 shows consecutive frames 526 and 527. Variant 1 of action 1002 shows consecutive frames 1877 and 1878. [Stock playpen tests](../../tests/oddballz/oddballz-world-native-startup.test.mjs)

## Stroking Modvark while it swats a toy

A Shelf-fold reaction can also interrupt a creature carrying the Transformer in its mouth. The native local-state 9 leave routine returns before inspecting the new target (`1198:06f8`). A directed test selects the fold response, checks that the carrying state lets go of the actual Transformer and verifies that the Shelf reaction plays. Entering or updating the original carry still requires a valid carry target.

A player can interrupt Modvark’s swat by stroking its coat with a free hand. A stage test uses Modvark’s original model and scripts with the game’s common behavior tables. It hatches Modvark, drops the Pop Box, waits for Modvark to strike the loose toy, and then strokes the coat. The gaze controllers reset as the petting hand appears. The same setup without a stroke lets Modvark continue swatting. Modvark’s individual retail response table did not produce this swat in the tested sequence.

## Folding the shelf in front of Modvark

Folding and reopening the shelf can both trigger Modvark’s response 285 and play action 987. A stock playpen test hatches Modvark and clicks the shelf tab. Folding shows frames 4245 and 4246 in the tested variation. After the creature’s repeat-response cooldown expires, reopening can show frames 819 and 820 in the other variation.

## Reaching a stalking point

Retail procedure `10b0:04bd` runs when an attacking creature reaches its stalking point. It looks at the target, may play action 224, then plays action 318. Below 600 pixels it requests interruption at the script’s next permitted boundary. At 600 pixels the animation continues. A finished script enters the next stalking state, local 2.

The stock Walret test hatches an egg with all seven original eggs available, picks up Robo Pogo, and places the walking state at its second waypoint contact. Ordinary playpen ticks then reach local 1, finish Walret’s original action 318 and enter local 2. Releasing the pointer drops Robo Pogo. The approach to the waypoint is directed in this test. With Lips absent from the roster, Walret can instead interrupt the prelude with its missing-partner response.

## Walking toward a target in any state

**In the code; its tests have not been run yet.** The port was first held back because it changed the Robo Pogo walk that an existing test pinned. The routine was then read again in the program file itself. The port was right and the pinned test wrong (the addresses are below), so the port is applied to `web/oddballz/locomotion.js` and the test corrected. Before it, the game stopped with "Walking requires the movement selector" for the pairs listed below, which a 20,000-update soak reaches for Honker, Dynaroo and Jester.

Local 25 (`10f0:05e6`) is the walk every activity shares. Each time the walking script ends, a table jump on the global state (`0f52`; zero once the walk has timed out) chooses the rectangle around the target, the yaw limit and the stage test for contact. A second table (`1f7b`) chooses what happens at the second confirmed contact. Both tables have a default branch, so the original walks in every global state and toward every target type. The port now has both defaults: the creature's own size with divisor 4, yaw within 96 and the creature inside the stage; at arrival, the hand moment of global 7. The earlier port stopped for pairs it had not listed. A stop remains only for a global state outside 1 to 43, which the state table does not contain.

The target type changes the choice in few places. Attacking the Grub Jar (type 15) uses the creature's own size with divisor 3. A frightened creature whose target is the Shelf (type 1) uses the fixed escape. While playing (global 15) the rectangle is one and a half times the creature's size with divisor 3 for every target; the target's movement is then tracked unless it is the hand (5), a Grub (9 to 11), a detached eye (12 left, 13 right), the Shelf (1), or a Robo Pogo charged above 41. Robo Pogo's virtual `+1f4` is the read of `+7f73` at `1158:c8c8` (relocation record for data slot `c876`, eight bytes before the `+1fc` slot of `1158:8d92`). In the tracking code (`10f0:100b` to `10e7`) the Robo Pogo charge is read from type 21 itself (the constant is pushed at `1064`), the Shelf is skipped at `1098`, and the tracked point is the working target's (register SI pushed at `10a3` and `10e7`). A creature playing with Robo Pogo, or fetching, walks with gait 5 at rate 500 while it is not outside the stage: the block at `10f0:35cf` to `364b` compares the target type with 21 (`35d2`) and the global state with 15 (`35f9`), or the global state with 30 (`361d`), then sets rate 500 (`3622`) and gait 5 (`3644`). It stands before the gait for a touched target (`364e`) and before every indoor roll, so this walk never draws the grooming, trip or gait rolls. The Robo Pogo test in `tests/oddballz/oddballz-playing.test.mjs` used to supply two draws for the grooming roll of action 542 in that walk; that expectation came from the earlier port, not from the program, and is corrected to the two draws the original makes (navigation emotion and contact). Arriving while playing enters swatting (local 54), except that a Slime Tube on the Shelf faced within 32 restarts the walk (local 24). That exception is in the program but cannot be reached in ordinary play: a target on the Shelf only counts as faced at a yaw of 64 or more. Affection (global 13) uses its arrival for every target, not only the hand. A blind creature (global 27) arrives at local 80 and never trips. Global 42 never plays action 555. Global 41 with a target that is not a Grub does nothing at arrival. The screen saver's global 21 never times out, uses twice the creature's size and arrives without contact once a runner has left the stage; its locals 63 and 64 remain out of scope.

The natural-play soak found the missing pairs: Honker and Dynaroo playing toward their detached right eye after blindness (global 15, target 13), and Jester playing with target type 8, the creature's own sprite type. How Jester's target came to be its own type was not traced. For that target the original's held-object test (`10c0:4cd4`) reads the creature's own `+5b` and its `+100`, which in the creature's table (`10c0:53d5`) is the inherited read of the held word `+7e43` (`10c0:5a5e`). The port's creature is the same physical sprite and has both fields, so the test reads them as for any toy.

`tests/oddballz/oddballz-walk-selector.test.mjs` compares the movement table for all 44 movement values and 38 target types against a second writing of the decompiled switch, and runs both soak situations, the untracked Shelf and charged Robo Pogo, the Robo Pogo gait, the blind arrival and a default arrival on a component creature. A timed-out walk in global 33 still stops: the original reads an unset stack word there. Not checked: stock-stage tests in which a creature walks to Robo Pogo while playing may draw fewer random numbers than before and need their expectations looked at when they are next run.

## Swatting any physical target

With the walk in place the same soak stopped one step later, in swatting (local 54, `1170:05c0`), with "Swat contact requires this toy's native hit response" for Honker, Norvil and Jester. The port allowed the hit only for the Shelf, the hand, the Grubz and types 15 to 26. The original's contact code (`1170:06cc` to `0f73`) has no test of the target's kind. It marks the target as hit (`+7e39`, or `+7e3b` on the Shelf) and calls the target's `+184` with the push. The toy-specific `+120` receiver is not called here. Reading the relocation records of every code segment shows 29 tables of the physical-sprite class, and all 29 keep `+184` at the shared push `1130:0b58`: the base table, the creature's own (`10c0:53d5`, slot `5559`), the one table of the Grubz and both eyes (`1108`, slot `2678`), nine in `1140`, six in `1150` and eleven in `1158`. (Nineteen of them keep `+120` at the debug stub `10c0:5af8`; the ten shelf toys replace it.)

The port now takes the same path for the detached eyes (types 12 and 13) and for the creature's own type 8, which the soak reached. One branch is particular to the eyes: an eye held by the open Shelf ends the swat in idling (global 5) before the Shelf is struck (`1170:0c3e` to `0c68`). Two tests in `tests/oddballz/oddballz-playing.test.mjs` cover these targets.

The remaining types (2, 3, 4, 6, 7, 14 and 27 upward) no longer stop either. The decompiled program settles which tables the sprites have. The type byte `+5a` is written in one place, the base setup `1080:0228`, and that routine is called from three setups only: the creature's (`10c0:0fcf`), the Food's (`1108:0719`) and the physical sprite's (`1130:030e`). The stage setup `11a0:1bbb` builds every sprite with one of 28 constructors: the creature's (`10c0:07fa`), the Food's (`1108:0178`), nine in segment `1140`, six in `1150` and eleven in `1158`. With the base class that is 29 classes, the same number in each segment as the 29 tables found in the relocation records. The match is by count per segment; the table address was not read out of each constructor. A target type for which the stage holds no sprite (33 to 36 in the port's stage) is not a special case: the stage search `1080:17dc` then returns the left eye, and the swat strikes that. `tests/oddballz/oddballz-gaps-specials-swat.test.mjs` swats each of these types loose, one toy type held by the open Shelf, and two types with no sprite.

Two stops remain in swatting, both for a model whose `[Swat Type]` is neither 0 nor 1. All 25 LNZ files in the tree have 0 (six files) or 1 (nineteen), so only an added egg could reach them. For such a model the original chooses no action (it plays action -1 and draws no emotion roll), but which ball strikes is not established: `1170:24d9` takes the ball from the creature's `+2c` with arguments that the decompiled text does not show. The port keeps both stops until that routine is read in the program file.

## Special responses and the emotional state for every reason

The special receiver `+588` (`1110:1af4`) ends in a switch (`1110:1e34`) that has a case for every response from 182 to 301. The port had stopped at six of them, none of which a shipped table uses: 199, 205, 218, 245, 246 and 301. Response 199 finishes the current script and enters the ignoring state (global 11) toward its source. Response 218 finishes the script and enters blindness (global 27). The other four join the common emotional tail (global 26). In the emotional state's local 79 (`1110:2b10`), 205 looks at its source, rolls the age for the script variant and plays action 931; 245, 246 and 301 play actions 1006, 910 and 1003 without a look or a roll. Response 183 also has a case there (action 1021), which the port lacked.

The emotional state itself (global 26, `1110:29c4`) enters local 79 whatever reason is stored; the port had entered it only for the reasons it listed and otherwise passed the time. Local 79's switch has a default: a reason without a case plays no action and looks nowhere, and the state then runs the script to its end as for any other reason. Last, a base response whose secondary response is a special one (181 to 301) hands the copied packet to `+588` (`1110:10e2`); the port stopped there. No shipped table row was found with such a secondary in the table survey, and the 179 default rows were not tallied.

`tests/oddballz/oddballz-gaps-specials-swat.test.mjs` covers the six responses through the event processor, the receiver with a packet that has no source, and the emotional state entered with reasons that have no case. One existing expectation in `tests/oddballz/oddballz-base-response.test.mjs` pinned the old stop for a special secondary and now expects the receiver.

## The New Egg dialog (615)

The dialog's own routines were not in the decompiled listing (a jump table hides them), so they were read from the program file with a disassembler and its relocation records.

- **When.** The timer handler (`11b0:36f1`) counts its updates. When the count is 2, it calls `11b8:0068` if two things hold (`11b0:38a6` to `38c5`): the "Num Times Run" value the program read at start is not zero (profile integer 138, default 0), and the egg manager counted at least one new egg. An egg is new while its "Brand New Egg" flag (integer 137, default 1) is set; the count that clears the flags was already ported (`cat-sound.js`). So nothing is announced on the very first run, when every egg is new, and an egg added later is announced once, at the second update of the next run.
- **What.** `11b8:0068` shows dialog 615 once for each new egg, from the last one registered to the first, as a modal dialog. On opening (`11b8:0152`) it writes the egg's breed name into the Static 10006. On painting (`11b8:01d2`) it loads the egg's filmstrip (`<folder><code>.FLM`) and copies one picture, unscaled, into the middle of the frame 10002, two pixels inside it, with the clear colour 253 shown as the button face. OK ends the dialog; Help opens the manual and ends it too; so does the close box.
- **The port.** `bindOddballzNewEggs` in `web/oddballz/app.js` does the same after the playpen's second update. The playpen runs on under the announcement, as the original's does under its modal dialog; the next egg's is shown when one is closed. The dialog is laid out from the original template like the others (`dialog-templates.js`, `classic-dialogs.js`); it has no menu row. The run count is kept with the program options (`toy/138` in the browser's storage).
- **Port's choices and limits.** The original adds one to "Num Times Run" when it exits (`11a0:0cce`); a page cannot count on its closing, so the port writes it at the second update. A browser that already played before this change has no run count yet, so the first egg it installs afterwards may pass unannounced once. That the picture is the filmstrip's first is taken from the argument 0 passed to the loader `1048:3c7c`, whose body was not read. Dialogs 617 (Retail Only Feature), 603 and 607 (serial number) are deliberately absent: the port is the retail game without unlocking.

`tests/oddballz/oddballz-gaps-new-egg.test.mjs` covers the trigger, the order, the first-run rule, the stored run count and the plan against the template; `tests/oddballz/oddballz-classic-dialogs.test.mjs` now lists 615 among the templates it compares with the extracted resources.

## Remaining stops read in the decompiled listing

Read in the decompiled listing after the gap analysis:

| Stop | Original | Result |
| --- | --- | --- |
| Food secondary state 3 for a detached eye (`food.js`) | `1100:0af9` runs for Grubz and eyes alike. Its first call, `+228`, is `1100:31ae`: nothing for a Grub; for an eye, secondary 5 when the Shelf egg is in, the debug flag is set or the creature is in its egg. An eye then takes its stored point while its counter `+825b` runs down. Only a Grub has the `+823d` limit | Ported. In the port an eye cannot reach this state (the one entry is refused for eyes), so this removes a wrong stop rather than changing play |
| Food primary state above 12 | `1108:12fe` has cases 0 to 12 and no default: it does nothing | Stop kept, as for a creature state outside the table; no port code asks for such a state |
| Food auxiliary update `1188:1293` | It refreshes the debug Sliders dialog. The pointer `+8121` is cleared by the constructor and no instruction stores another value | Never runs; the guard stays with a comment saying so |
| Reinforcement modes other than 1 and 2 (`cat-reinforcement.js`) | `10b8:1581` has cases 0 to 5. Modes 3, 4 and 5 were already ported. Mode 0 passes a sign word of 0 to `+41c`, whose use of it is in arguments the listing does not show; a mode above 5 uses a register nothing set. The visible callers pass 1, 2, 3 and 4 | Stop kept for 0 and above 5: unknown |
| `food-reaction-globals.js` unknown global | Called only for globals 10, 14, 27 and 41 | A guard, not missing behaviour |
| `snow-collision.js` unexpected contact type | Contact flags are set only for types 8 to 25 without 15 and 22, and each of those has its branch | A guard |
| `states.js` response or emotion outside the base graph | Every response from 0 to 178 has a branch, and timed rows only hold responses that pass the expiry test | Guards |

## Delayed reactions

While action 861 plays, the player can touch an exposed part of Walret’s coat and the touch can claim the creature. The original pointer update at `10c0:2676` marks global state 25 inactive for coat input. The delayed response still runs on cue zero in local 78 at `1110:2963`. Stock playpen checks verify this touch and the ordinary learned-event and pending-group routes to the cue, followed by hand navigation.

## Stalking a released Transformer

Attacking uses the same exposed-coat and free-hand checks across its local animation phases. When a stroke starts petting, the current phase runs its own exit handler. Grub targets also pass through the Cat update's live-Grub check before the stroke is considered. [Attacking coat contact](bugs/port/attack-phase-gates-blocked-coat-strokes.md)

Stroking Lips can also interrupt its throw after catching the Flavorizer. In the stock playpen, Lips moves the Dropper to ball 23 for the throw. A left press on exposed coat enters petting and releases the Dropper through the throw state’s exit routine at `10c8:1822`. The regression checks that the creature and toy both clear the attachment. A second stock test waits for the release cue before stroking Lips. The loose Dropper keeps moving, Lips enters petting, and the throw routine does not launch it a second time.

A free-hand stroke can interrupt the stalking prelude or the stalk itself. In the stock playpen, Lips starts stalking a gently released Transformer. Stroking its exposed coat then interrupts the stalk, restores its head tilt and leaves the Transformer loose. A separate check covers trying the same stroke while carrying a toy.

On a fresh seed-1 hatch, Lips can respond to a gently released Transformer by targeting the loose toy in global 1. The player takes the Transformer from the shelf and holds it five more ticks after the first eligible global before letting go. LP.RDB selects neutral response 181 for drop event 59, leaving the separate toy-reaction decision active. Releasing it immediately on the same seed instead led to global 15 (play). The shared receiver at 10e0:38fa..390f and 39ac targets the presented owner in either case. A focused check covers the threshold roll of 80 for toy types 16 through 21. While Lips is stalking the Transformer, the player can pick Lips up with the right mouse button, return it through the funnel and select the same slot. The Transformer stays on the floor. Lips hatches again at saved age one and plays a returning-creature animation.

## Eating a Grub

When the wrestling handler receives a detached eye, it applies the same entry slider value (100) and action choice (581 when group nine declines) as for the three Jar Grubs. The Cat’s `+58c` predicate accepts all five types, 9 through 13. Directed tests verify both eyes and the order of the random draws. An ordinary stock chase leading to this particular wrestling state with an eye remains unverified.

When the player holds a Jar Grub, the Starter Kit creature can choose to chase it. At contact it plays action 505 and the Grub stays in the player’s hand through the catch cue. The retail edition can take the Grub. The directed regressions cover the play-to-chase transition and catch animation against `1170:02f4`, `10c8:0043` and `10c8:02db`. A complete interaction in the original Starter Kit has not been recorded.

When a creature accepts a Grub, action 719 plays its bite and swallow in sequence. The prepared bundle resolves the sound slots in each egg’s own table, including the shared sounds used by Honker. All 13 original and downloadable eggs have coverage for these selections. A stock Dynaroo interaction also checks the two original sound files that reach the output after the player hands over a Grub. Older prepared bundles can still complete the meal without the extra sound files.

## Stroking Dynaroo after feeding

A player can stroke Dynaroo as soon as it swallows a Jar Grub, even while the chewing animation continues. The playpen test offers a Grub, waits until the three Grub actors are hidden and strokes the coat with a free hand. A second test lets the feeding animation finish uninterrupted.

The Cat checks whether all three Grubs are hidden before sampling hand motion or accepting coat contact while targeting a Grub. A different Grub presenting at the Jar can delay both inputs until it hides. Local 99 bypasses this check. A creature already in the favorite-Grub greeting also uses the target's physical presence to decide whether to play action 925. [Coat input while a Grub is present](bugs/port/presented-grub-missed-coat-gate.md) · [Favorite Grub greeting](bugs/port/presented-favorite-grub-missed-greeting.md)

The food poll can notice a favorite Grub as soon as it presents at the Jar. It considers both detached eyes first. With both eyes home, it considers the three Grubs and admits the visible favorite to the approach. [Favorite Grub at the Jar](bugs/port/presented-grub-missed-food-poll.md)

## Quadrapus’s paw grip on Fire

Quadrapus can attack a Fire that the player takes off the Shelf or picks up from the floor. When the snag succeeds on the held Fire, the creature hangs from it and requests the Fire contact sound. Releasing Fire transfers it to paw ball 66. Directed Cat updates cover the next holding tick, transfer to mouth ball 7, walking to a waypoint, selecting a subsequent destination and detaching Fire when carrying ends. In a separate stock visit, a returning age-97 Quadrapus chose response 183 and hid behind the Shelf while the player held Fire. The stock stage test also passed the recovery sequence. The player released Fire, waited for Quadrapus to leave fear, then dragged the Shelf clear. Quadrapus kept its behind-Shelf depth until the two physical rectangles separated. The next Cat update restored its depth from −20000 to 0. A component test covers the retail check at `10c0:28a9`, including one pixel of overlap, edges that only touch, and the exemption while fear is still active. An unforced visit covering the complete carry sequence remains unverified. The retail response table gives both pickup events a weight of 40 for attack response 196.

In a stock replay, Quadrapus pounces on Fire after the player releases it on the floor. Fire launches Snow from the paw grip, and the shot hits Quadrapus before it carries the toy away. Impact event 148 selects the original response 214. Quadrapus throws Fire clear of the paw, plays the spray reaction, and loses the extra coat fuzz as it enters fear. The replay follows the shipped Brain choices.

## Taking back Walret’s Lollipop or stroking its coat

Once Walret takes an offered Lollipop into its mouth, the next press depends on what the player touches. Clicking the Lollipop takes it back into the hand and resumes hand-feeding. Stroking exposed coat away from the toy interrupts self-feeding. Walret releases the Lollipop, restores its coat and the toy’s visible parts, and enters the petting state. The stock stage tests use shelf pickup and a feeding response from Walret’s retail Brain table to reach both cases. Two stock-stage tests also interrupt feeding before the first lick. Picking up the shelf Locopop selects response 201 from the retail Brain. After the player drops it nearby, Walret can be stroked during its approach (local 45). A distant floor drop lets the player stroke Walret during its walk (local 25). Both strokes enter petting, leave the toy loose at its normal depth with all seven feeding-related balls visible, and produce no first-lick event 95.

## Teasing Jester with a held Grub

Jester can start a trick when the player holds out a Grub from the jar. In the stock playpen test, shaking the Grub during that performance interrupts its script at the next allowed point. The Grub stays in the player’s hand. Moving it more than 300 pixels away during the trick also leaves it held. The stock stage test observes the unrewarded trick lose strength and Jester walk closer to the Grub. Hiding that playpen saves the new trick strength. A separate profile connection reads it back while the player still holds the Grub.

## Photographing Quadrapus while it hangs from a Slime Tube

The Space shortcut can take a picture while the player holds the mouse button. If a photograph triggers Quadrapus’s authored response 290 while it is hanging from the tube, the creature changes target before the hanging animation exits. The exit releases the swing controls and the tube stays in the player’s hand. A stock stage test uses the original tube artwork for the photo, checks the JPEG XL save and follows the change of state. A separate release test follows the tube from the player’s hand to ball 66, then through detachment and the next approach to the food. A floor whistle can interrupt the release animation after the tube reaches ball 66. The original leave branch keeps the attachment. A stock test follows the interruption through a funnel return and checks that returning Quadrapus releases the tube. A free-hand stroke also starts petting during this release animation and leaves the tube attached. [Released Slime Tube coat contact](bugs/port/released-slime-tube-blocked-coat-strokes.md)

## Offering Slime Food to Walret

Honker’s authored response 197 sends it after the Slime Tube when the player offers it. The stock-stage test directs that one response choice and follows the walking controller with the real toy as its target. Fire, the Flavorizer and the Lollipop use the same chase route when their creature tables select it.

With the retail WA.RDB and seed 2, a newly hatched Walret chose response 194 when the player offered the Slime tube. The stage test picks up the tube and puts it down near the animal using the playpen pointer. Response 194 clears the current action with mode zero and requests feeding (global 3) on the event source, type 24 (1110:1e34, case c2, to 213f). The Brain also has other choices here. Seed 1 first chose curiosity (209).

The original post-response check for shelf pickup (45) and a distant gentle drop (48) preserves a local-25 approach already aimed at the tube. Otherwise it checks predicate 12 for feeding, then predicate 9 and a separate roll for play. A declined offer goes through normal toy inspection (10e0:32ed..3444). These branches have focused tests. The seed-2 input test covers the feeding decision; the earlier hungry-Walret stage test separately verifies walking and taking the five-unit bite.

## Food preferences

Every creature has a favourite, a poison and an allergic flavour, as the original manual says: "Each Oddballz has a
favorite color, an allergic color, and a poison color." A flavour is one of the Flavorizer's colours, and the
Liqui-Food, the Locopop and each of the Grubz carry one. The three flavours come from the egg's own files. They are the
same for every hatch of an egg, at every age and in every Transformer form.

**Where they come from.**

- The favourite and the poison flavour are `[Favorite Flavor]` and `[Poison Flavor]` of the egg's adult LNZ, read by
  `1058:1513` ([lnz.js](../../web/oddballz/lnz.js)). The age blend `1058:4ac3` copies the model's words 0x1166 to
  0x7893 from its first input, the adult model, so both words come from the adult file at every age
  ([model.js](../../web/oddballz/model.js)). The Little ones of Grinnz and Skorch name 1 and 3, and Snowbo's names 1
  and 5, but nothing reads them. `10c0:1a22` copies the two words into the creature (+9223 and +9225,
  [world.js](../../web/oddballz/world.js)) when the creature is built (`10c0:0fcf`) and whenever an egg is loaded
  (`10c0:1408`). The Transformer publishes a form's model through `10c0:380d` and does not call `1a22`. The flavour
  words of a form's own LNZ (Norvil's `FUTURE9` names 4 and 7, Skorch's `FUTURE11` 1 and 3) are therefore never read.
- The allergic flavour has no word of its own. Section 3 of the egg's RDB, read by `1120:0776`
  ([brain.js](../../web/oddballz/brain.js)), holds rows that pair a pattern of recorded events and details with a
  response and a strength. When the creature records an event, `1120:1e33` makes the response of the first row whose
  pattern matches the pending answer, and the next update takes that answer in place of the events queued for it
  (`10e0:2e37`). Every row
  of the thirteen tables is one pair of an event that carries a flavour: a swallowed Grub of type 9, 10 or 11
  (events 24, 29 and 34), the first bite of Liqui-Food (53), the first lick of a Locopop (95) and a Flavorizer stroke
  of a flavour that is neither favourite nor poison (158). Every table that has rows names exactly two flavours, the
  favourite and one other, the allergic flavour. Snowbo's and 102's tables have no rows, nor has the program's common
  Brain packet, so these two creatures have no allergic flavour. Reward and discipline change event rows only
  (`1120:1615`, `1120:19e5`). No routine of the port writes the group rows.
- No row names the poison flavour. A creature refuses poisonous food before it eats it (see below).

**The table.** The colour words describe each flavour's palette ramp (see "What a flavour is" below). The game itself
names no flavour. The last column is the answer to the first bite of Liqui-Food of the favourite and of the allergic
flavour, as a response at a strength.

| Creature | Egg | Favourite | Poison | Allergic | First bite: favourite, allergic |
| --- | --- | --- | --- | --- | --- |
| Honker | retail | 9 magenta | 3 black | 2 grey | 237 at 75, 75 at 50 |
| Quadrapus | retail | 3 black | 7 pink | 13 lavender | 238 at 75, 85 at 100 |
| Zott | retail | 1 white | 11 green | 12 blue | 15 at 75, 85 at 100 |
| Walret | retail | 5 yellow | 9 magenta | 3 black | 176 at 75, 86 at 75 |
| Dynaroo | retail | 5 yellow | 2 grey | 1 white | 289 at 75, 85 at 100 |
| Modvark | retail | 12 blue | 5 yellow | 7 pink | 237 at 75, 77 at 100 |
| Lips | retail | 4 dark brown | 7 pink | 11 green | 176 at 50, 44 at 100 |
| Norvil | download | 11 green | 8 red | 13 lavender | 239 at 50, 8 at 100 |
| Jester | download | 6 orange | 3 black | 10 khaki | 248 at 75, 79 at 100 |
| Snowbo | download | 1 white | 5 yellow | none | none |
| Skorch | download | 12 blue | 5 yellow | 2 grey | 239 at 50, 8 at 100 |
| 102 | download | 4 dark brown | 8 red | none | none |
| Grinnz | download | 9 magenta | 2 grey | 1 white | 239 at 50, 8 at 100 |

The other rows of each table answer the same two flavours in a swallowed Grub and the first lick of a Locopop, and the
allergic flavour in a Flavorizer stroke (a stroke of the favourite is event 159, answered from section 1). The
component test below checks every row. Responses below 179 are the base responses (`1110:0345`). Those below 87 are
timed shape and colour effects (`1110:12e5`). Each response from 27 to 61 shows one group of the model's added balls,
the response number less 26, until its timer runs out. Apart from 36 to 38, such a response is dropped on a roll
below the creature's age resistance (`1110:283a`: 100 up to age 5, 66 from 6, 33 from 12 and 0 from 18). Responses
173 to 178 change two shapes at once, and 176 enlarges both the balls and the model. Responses 182 to 301 are the
special responses (`1110:1af4`): 237 enters flying (global 39), 238 swimming (global 40), and 239 sets slider 11 to
90, lowers fear by 25 and plays action 1005 (`1110:2b10`). Lips's 44 shows its added-ball group 18, which `LP.lnz`
labels as its measles.

The game's own texts agree with the table. The manual's Flying topic suggests "feeding your Oddballz the food after
flavorizing it with their favorite flavor". The egg tips warn that "feeding Lips its allergic flavor can cause measles"
(`LP.stb`) and "not to short-circuit your Zott with its poison flavor" (`AN.stb`). The notes of every egg's Egg Info
page begin with "Favorite Color:", "Poison Color:" and "Allergic Color:" for the player to fill in (the egg's `.def`
text). With its unpainted Liqui-Food, flavour 11, the game offers Zott its poison flavour, Lips its allergic flavour
and Norvil its favourite.

**What a flavour is.** A flavour is the Flavorizer's selection plus one (`1150:353d`, `1158:a048`). Flavours 1 to 16
are its sixteen solid colours, the palette ramps of ten entries that begin at entry 10 + 10 × (flavour − 1) of
`PAL.OUT`. A ball's colour entry divided by ten is therefore its flavour, which is how the coat check `10e0:0fb9`
compares a coat with the poison flavour. Flavours from 17 are the installed pattern textures. Named from each ramp:
1 white, 2 grey, 3 black, 4 dark brown, 5 yellow, 6 orange, 7 pink, 8 red, 9 magenta, 10 khaki, 11 green, 12 blue,
13 lavender, 14 gold, 15 rust brown and 16 navy. The Liqui-Food starts with flavour 11 and returns to it whenever a
tube is emptied (the Shelf's word +8267 is set to 10 by `1150:0214` and `1158:a746`). The Locopop starts with 8
(the Shelf's +8269 is 7), the Grubz of types 9, 10 and 11 with 7, 11 and 5 (`1108:0719`), and the Flavorizer with 8
unless the profile keeps another choice (row 0x32). A Flavorizer stroke gives the Liqui-Food or the Locopop its flavour through the
Shelf's word, and a Grub through its own (`1158:a048`).

**How the original uses the favourite and the poison flavour.** The decompiled listing names the creature's +9223 and
+9225 in 20 places in 14 routines: the two stores of `10c0:1a22` and 18 reads. Each has its counterpart in the port:

| Routine | What it does with the flavour | Port |
| --- | --- | --- |
| `10c0:1a22` | Copies both words from the loaded egg's model | [world.js](../../web/oddballz/world.js) |
| `1150:353d` | Selecting the favourite or the poison swatch on the Shelf sends event 13 or 14 | [shelf-contents.js](../../web/oddballz/shelf-contents.js) |
| `1158:a048` | A Flavorizer stroke on the coat sends event 159 (favourite), 160 (poison, and the next coat check comes in 6) or 158 (any other) | [dropper.js](../../web/oddballz/dropper.js) |
| `10e0:0983` | While response 171 keeps a temporary coat, each blink paints it again and, unless the creature sucks a Locopop, sends 159, 160 or 158 | [states.js](../../web/oddballz/states.js) |
| `10e0:0fb9` | A coat ball in the poison ramp sends event 160, and the next check comes later each time | [cat-periodic-coat.js](../../web/oddballz/cat-periodic-coat.js) |
| `10b8:18a8` | The idle chooser passes over a poisonous tube one time in two (`10b8:1c48`) | [food-targets.js](../../web/oddballz/food-targets.js) |
| `10e0:1edc` | The food poll answers a Grub of the poison flavour by playing with it (global 15), without the choices it makes for other Grubz (`10e0:2669`) | [food-targets.js](../../web/oddballz/food-targets.js) |
| `10c8:1abe` | A caught Grub of the poison flavour is not eaten: the creature looks at it, plays action 457 and goes idle | [attacking.js](../../web/oddballz/attacking.js) |
| `1198:00be` | A Grub of the poison flavour earns no trick (action 935) | [tricks.js](../../web/oddballz/tricks.js) |
| `10d0:1234` | Eating from the tube: the poison flavour is refused (action 224, up to two of 401, then 1017). The favourite plays 928 on one entry in two, then 934 in place of 400 between bites | [food-reaction-globals.js](../../web/oddballz/food-reaction-globals.js) |
| `10d0:1be3` | A bite of the favourite flavour raises slider 11 by 5 | [food-reaction-globals.js](../../web/oddballz/food-reaction-globals.js) |
| `1190:0260` | A Locopop of the poison flavour is refused (action 935) | [lollipop-approach.js](../../web/oddballz/lollipop-approach.js) |
| `1190:073f`, `1190:1087` | Sucking a Locopop of the favourite flavour shows emotion 7 on a roll below 5 | [suckling.js](../../web/oddballz/suckling.js) |

No disagreement between the port and the original was found in these places.

**What was verified.**

- [`oddballz-food-preferences.test.mjs`](../../tests/oddballz/oddballz-food-preferences.test.mjs) reads the tree
  through the port's own readers and asserts the table: the two words of the thirteen adult LNZ files and of their
  Little ones, the model's two words at six ages from 0 to 100, every section 3 row of the thirteen RDB files and the
  Brain's answer to it, no answer to the poison flavour or to any flavour no row names, the answers to the first
  bite, and the sixteen ramps of `PAL.OUT`. It needs only the tree. Both of its tests pass locally.
- Three stage tests in [`oddballz-world-native-startup.test.mjs`](../../tests/oddballz/oddballz-world-native-startup.test.mjs)
  feed the unpainted Liqui-Food, flavour 11, through normal pointer input in the playpen with its Food owners. In
  "stock Zott refuses the offered Liqui-Food tube carrying its original poison flavor" Zott plays its refusal and the
  tube keeps all 100 units. In "stock Norvil eats Liqui-Food of its favorite flavor" Norvil takes a bite with action
  928 or 934 and never 400, and answers the bite with response 239: slider 11 at 90, fear 25 lower and action 1005. In
  "a grown stock Lips eats Liqui-Food of its allergic flavor" a Lips of age 97 takes a bite with action 400 and answers
  with response 44, and its measles group grows past half size. The Norvil and Lips tests keep the Grubz in their Jar,
  make the creature hungry and direct the feeding response 194 for the pickup and the drop, which rows 45 and 49 of
  both tables offer. The flavour, the meal and the answer are not directed. All three pass locally. All
  three are in the `oddballz` job's list ([asset-suites.txt](../../tests/oddballz/asset-suites.txt)),
  which has no result for the new tests yet.
- Other stage tests touch the same words through the Flavorizer: Lips's favourite swatch (4), the poison swatches of
  Zott (11) and Jester (3), Modvark's neutral stroke (its favourite 12 and poison 5 asserted), and the swatch of
  flavour 5 that Dynaroo favours and Modvark finds poisonous.

**Limits.**

- The values were read from the tracked tree, which the import keeps byte for byte. The tree is compared with the disk
  and the cabinets by `tests.oddballz.test_oddballz_tree` when `ODDBALLZ_DISK_DIR` and `ODDBALLZ_ESP_DIR` are set. No
  value was compared with the original game running.
- The list of routines comes from a search of the decompiled listing for the creature's two offsets. A read through
  another base or a computed offset would not be found.
- Only Liqui-Food meals were driven through the stage. The allergic answers to a Grub, a Locopop lick and a Flavorizer
  stroke are checked in the component test only, and only Lips's response 44 was followed to the body of a hatched
  creature. What the other responses below 87 change depends on each model and was not checked.
- A creature younger than 18 can resist responses 27 to 61, and up to age 5 it drops them on 100 rolls in 101, so a
  newly hatched Lips almost never shows its measles. The stage test uses a grown Lips for that reason.

## Playing with the Pop Box without installed songs

A playpen bundle can contain the original Jack and Head artwork without the optional song catalog. The box still leaves the shelf, drops and animates. The retail update at `1158:5ce6` advances Jack independently of song selection. The zero-song branch at `1158:72e6` starts its timer without requesting audio. A stock Walret test covers the silent case. A second test checks the selected stock WAV and the original Jingle duration when the catalog is present.

## Catching a moving egg

Loading a different egg clears the first three animation layers after the sound setup. The original Cat setup at `10c0:1a22` calls the layer reset at `1068:6c52` for indices 0, 1 and 2. It resets reverse head tracking before emptying the ten-slot event queue (`10e0:2a2b`). A reload test admits two outstanding events, switches eggs and verifies that the first new event occupies slot one. The authored reload test queues animations in all five layers and checks that the two higher layers keep their state and all five retain their owners. [Hatch tracking reset](bugs/port/egg-hatch-inherited-reversed-gaze.md)

The same setup clears the Brain and walking targets and seeds the movement waypoint at the stage centre. During emergence, the Cat takes its physical position from the egg on the floor. [Hatch movement targets](bugs/port/egg-hatch-retained-walking-target.md)

A stock Walret test throws the unopened egg with the left mouse button, lets it travel another update and catches it with the right button at its new position. It stays in hand through the original wobble. A gentle release clears the earlier throw velocity, and Walret hatches from the same Incubator slot. The check uses playpen input with the authored egg animation. Live browser input remains unverified for this sequence.

The source-only Chromium replay throws Birch against the wall using the mouse, checks the reflected shell pixels, and uses the right button to catch it at the new position. It then carries the shell and returns it to its slot. Birch's fixture has shell artwork only. A separate Alder replay checks the visible hatch after a gentle floor release. The hosted result is pending.

## Incubator feedback when an egg cannot come out

In the food-enabled retail playpen, clicking an empty Incubator cell plays the original refusal sound and requests tip 9114. Trying to take another egg when the Incubator is at capacity plays the same sound and requests tip 9047, which explains how to return the current creature through the funnel. The original Shelf handler at `1150:3349` plays sound 85 before requesting the text. A stock two-egg test takes Walret out, clicks Lips, compares the played bytes with `MUTATE18.WAV` and checks that only Walret is out. With the Incubator full, the touch handler keeps the originally pressed slot through the first game update. This also covers a short tap whose release crosses the slot boundary before that update. A stock test verifies the original instruction, one refusal sound and the next finger position. A successful pickup stays quiet on this refusal path. The older five-hatch package has the shelf geometry but omits these sound and text resources. Browser audio playback remains unverified for this interaction.

## Flavorizer colour across playpens

Selecting the displayed paint refreshes the Dropper and shelf swatches and sends the original creature event. This same-colour selection leaves the saved preference alone, so opening two playpens and reselecting the older colour in one preserves the newer choice made in the other. Reselecting after a failed save retries the choice. Checks cover independent storage connections and out-of-order save completions.

## Shelf tool instructions

A fresh left press with a free hand requests the original tool text for the slot under the pointer (`1150:4109`). In the retail playpen, the first nine slots describe a toy only while it is on the shelf. The Grub Jar, Switch, Dropper and Flavorizer viewer also explain an empty slot. The stock interaction test puts the Dropper on the floor, clicks its empty slot and checks the displayed sentence. It also checks the empty Seismo-Ball slot and turning off on-screen tips. The starter-edition component test covers all thirteen original text IDs and the Switch’s order command (18). The prepared browser playpen runs the retail edition. The shelf interactions still need a browser run.

## Keyboard control in Options and Select Tunes

Select Tunes has no window in the port: its ticks, its preview and Add Song are in the Pop Box's panel (see "The tunes: one place" under The Pop Box's panel). The paragraphs below describe the dialog as it was for Select Tunes; for Toy Options and General Options they still hold. (As it was: In Select Tunes, Home and End focus the first and last song. Moving focus leaves the selected tunes unchanged, so a player can reach either end of a long list before choosing a song. The keyboard check also covers previewing and saving the selection.)

In Toy Options (606) and Select Tunes (10065), Enter on a checkbox or slider runs the dialog’s default OK command. General Options (613) has no OK (every option applies as it is changed): Enter there closes the window and keeps everything. Select Tunes returns to its parent after saving the checked filenames. In its song list, Up and Down move focus without changing the checked filenames and stop at the first and last rows. The dialog test passed for both boundaries, preview and Enter to save. Modified-arrow range selection remains unverified. A focused Cancel button still discards the preview. Component tests cover the commands, persisted selections and focus ownership. Keyboard use in a real browser awaits verification.

## Picking up a playing Pop Box

While a creature holds the Pop Box, a left press leaves the box attached. The player can pick it up once the creature releases it. The retail pickup handler `1130:0ed6` checks type 20’s virtual method at offset `+4c` after the hit test. Jack’s table maps this method to `1080:0358`, which reads its attachment flag at `+5f`. One regression checks both clicks around the creature’s attachment and release handlers. A second enters Gathering once and lets stock Walret choose the loose box, carry it at mouth ball 7 and set it down. A press on the exposed box during the carry leaves it attached. The player can take it from the floor after release.

A stock Zott playpen test reaches the same interaction through ordinary play. Select the Single duration and the third installed tune, take the Pop Box off the Shelf and set it down. When the song ends, event 118 can select response 223 in Zott’s original table. Zott gathers the box, carries it in its mouth and sets it down. The player’s click during the carry leaves the box attached. A click after set-down picks it up. The 300-tick Single outlasts Zott’s higher-priority response to the music starting in the recorded test.

When a Jingle ends while the creature is carrying the box, its sound table selects the retail `POP1.WAV` (slot 96). A regression checks the playback bytes after the stop event and verifies that replacing that sound table changes the recording. The bundled file is loaded once and shared with the creature’s sound path. A stock shelf test starts the Jingle again by picking up and releasing the open box. It checks the dropped frame, receives one stop cue at update 101 and verifies that the tune stays silent after its duration while the spring remains out.

In a stock playpen test, the player hatches Walret, takes the Pop Box from the shelf and sets it down to play. Its song event 117 can select response 250 in WA.RDB. When the player picks up the playing box during that reaction, the box stops the sound and emits event 118. After the Brain processes that event, the Cat finishes its interrupted script and enters idle. The test checks the actual transition out of global 26. The focused event test covers the original predicate at 10e0:32af: only local 79 with current response 250 requests this transition. The Pop Box can also stop while the creature is doing something else.

An armed Pop Box in Jingle mode stays closed when the creature is exactly 70 pixels away. At 69 pixels, or when the player begins picking it up from farther away, the lid opens. The head becomes visible on its later launch frame. A directed spring test checks both triggers and the order of events 118 and 119.

Stock Zott startles when the Pop Box head springs out. In the playpen test, the player hatches Zott, selects Jingle duration and drops the box. The selected tune and spring-pop WAV both play. When the head appears, the box sends event 119. The retail Zott Brain selects response 182, sets mood to zero and energy to 100, then enters goal 26. In local state 79 Zott looks at the box, plays action 704 and sets fear to 100. Other breeds have different choices for the same event. The stock Lips playpen test uses Single duration. After the spring pops, its retail table selects response 291 and Lips plays action 993. A directed test also checks the alternative response 286 and action 988. Both Lips reactions preserve mood, fear and gaze.

## Fire and Robo Pogo reactions

After a player drops Fire, a hatched Quadrapus can be stroked on the exposed part of its coat while walking toward the toy. The original hand check at `10c0:2ddc` considers this contact during attack locals 24 and 25. A stock playpen test then lifts the creature, returns it through the funnel and hatches it from the same slot again, with Fire still loose in the room.

On Robo Pogo, a coat stroke after Walret lands ends the ride and restores the creature’s normal drawing depth and rotation. Pressing an exposed part of the toy picks it up independently. Two directed cases start from a saved walk and verify the stock landing cue and the separate coat and toy hits. A third stage test hatches Walret with the retail Brain, takes Robo Pogo from the Shelf, offers it ahead of the creature and releases it. Walret chooses to approach, mounts the loose toy, shows a frame from balance action 612 and dismounts when the player strokes its coat. The test uses a fixed seed and makes at most three offers.

Two stock Walret playpen tests use the ordinary pointer and unmodified retail Brain. In one, two aimed Fire releases hit Walret before the periodic Snow counter decays. In the other, the player drops the Seismo-Ball to charge Robo Pogo, then takes and returns Fire. The observed event/response pairs are 70/215 from the ball, 139/214 and 137/183 from Robo Pogo, and 140/191 and 141/198 from Fire. The Pogo contact enters the sprayed state. This sequence ends with Walret choosing to play with Fire.

On leaving the sprayed state with at least two recent Snow hits, the original 1180:0e40 emits event 149. WA.RDB offers responses 282, 237 and 94 for that event. A focused dispatcher test selects 282 and verifies global 26, local 79, action 984 and the original learning exclusion for source 22. Neither of the two stock pointer tests observed that combined event/response sequence.

## Transformation coats

**Which forms an egg can take.** The program names 51 forms (strings 9200 to 9250, `10f8:04cd`), but an egg holds
only its own few: between four and nine models, counting `PIG` and `CHICKEN` from the shared retail module (for
example Skorch: `PIG`, `CHICKEN`, `FUTURE10`, `FUTURE11`). The bundle writer copies, for each installed egg, the
forms found in that egg's modules or the shared ones, and every texture those models list (`1020:14fc` search
order); it stops only when a listed texture is missing, not when a form is. A form without a model stops the
playpen (`applySelectedCatTransformation`; the original raises too, `1058:168e`), so what matters is which forms
the data can ask for (`10f8:02f4..04cd`):

- the Transformer's ray (responses 154 and 155) takes one of the five Farminator Switches that the creature copied
  from its egg's adult model when it was loaded (`10c0:1a22`);
- responses 102 to 152 are one fixed form each. The Brain tables hold only 103 (`PIG`) and 122 (`CHICKEN`);
- response 153 is any of the 51. No Brain table of the thirteen eggs, nor the program's default table, holds it.

Read from the tracked tree and the built bundle's manifest (13 eggs), not from a run: every form
that can be asked of each of the thirteen eggs has its model, its parent and the textures the files name.
Eleven forms have another form of the same egg as their parent instead of `MASTER` (for example Walret's
`DOG2` is built on `DOG`); the others start from `MASTER`. A parsed texture list can hold rows no ball uses:
`DOG2` lists one texture and a blank line, the blank line keeps `DOG`'s second name, and the scan then runs on
into the comment lines and `[Ballz Info]` (the reader scans up to 50 lines until a name stays empty,
`1058:1513`). Only the rows a ball uses are opened (`realizeOddballzMaterials`); `DOG2`'s balls use row 0.
The audit read the files' own rows, not the rows a ball uses after inheritance; the bundle test checks those.
The Little one models of Skorch and the shared base copy of Jester's model list switches for forms their egg does
not hold, but the creature does not copy its switches from those.

**The coat.** The original saves a transformed creature's coat under the name of the form's model alone
(`FUTURE10.SAV`; the saving and loading routines are `1030:63d7` and `1030:6772`), so every egg that takes a form
of that name reads and overwrites one file. The coat's rows are one colour row for each paintable ball and one
row for each textured ball, which names the texture's file. Several eggs carry their own model of one form name:
`FUTURE10` and `FUTURE11` are in 102, Jester, Norvil, Skorch and Snowbo, `FUTURE12` in 102, Jester and Snowbo,
`FUTURE13` and `FUTURE14` in 102 and Jester. 102's forms list `\art\textures\dalmat4.bmp`, which no other egg
holds.

Found on a page with all thirteen eggs: the playpen stopped with "The Oddballz paint texture is
unavailable: `\art\textures\dalmat4.bmp`" during a transformation. The bundle was complete; the coat 102's form
had saved was read for another egg's form of the same name. Skorch's two ray forms are both among the shared
names, which is how Skorch met it.

The original opens a texture a coat names by its file name (`1030:6772`, then `10a0:15b1` and `1048:23b4`) and
raises its error when no module of the selected egg holds it. Where that error is caught, and what the player
then saw, was not read.

**Port deviations (recorded as fixes of this case):**

1. A form's coat is kept for its egg (`WA/COW`, not `COW`), so two eggs never read or overwrite each other's coat.
   Reason: with thirteen eggs in one crate the shared names stop the playpen or put one egg's colours on another.
   A coat an earlier page saved under the form's name alone is taken once, by an egg that has no coat of its own
   for that form, and only if it is that model's coat; it is then saved for that egg. The older coat is never
   deleted or written again (`savedCoat`, `world.js`; only `storage.js` touches the browser's storage).
2. A saved coat is read only if it is this model's: it has a colour row for each of the model's paintable balls,
   every textured ball it names is one the model has, and every texture it names is in the model's list or is a
   Shelf pattern (`oddballzPaintFits`, `ballz.js`). Otherwise the model keeps the coat of its LNZ.

Ways a transformation could stop the playpen, and how each is closed:

| Way | Closed by |
| --- | --- |
| The asked form has no model | Only forms the egg holds can be asked (above); the bundle test checks it for all thirteen |
| The model's parent is missing | A parent is `MASTER` or a form of the same egg; the bundle test parses every form with its parents |
| A texture a ball uses is missing | The writer stops on a missing texture a file names; the bundle test opens every texture the balls of every form use |
| A palette is missing, or a texture cannot be decoded | A form has no palette of its own: its textures are decoded against the one playpen palette at first use, and the bundle test decodes every texture the balls of every form use (128 by 64) |
| A coat names a texture the model lacks | Deviation 2 |
| A coat has other ball counts, or a textured ball the model lacks | Deviation 2 |
| A coat of another egg's form of the same name | Deviation 1, and deviation 2 for coats saved the older way |

Tests: `oddballz-transform-coat-all-eggs.test.mjs` (fit rules; with a built bundle of thirteen eggs: the textures
every form's balls use, every form that can be asked, coats across shared names) and, in `oddballz-world-native-startup.test.mjs`,
"Walret and Honker each keep their own COW coat across fresh worlds" and "a COW coat an earlier page saved under
the form name alone is taken once...". **Not run yet after these changes.**

Why the stage tests did not meet it: the natural-play harness and the soak each play one creature with saved data
of its own, so a coat never passes from one egg to another; and in natural play no creature was transformed at
all (global state 35 and local state 92 are in its list of states no creature reached).

## Natural play

`tests/oddballz/oddballz-natural-play.test.mjs` (with `oddballz-natural-play-fixture.mjs`) plays all thirteen
creatures through long ordinary sessions and checks invariants instead of pinned outcomes. The lines below
describe what the test does; what it found is under [Results](#natural-play-results) at the end of this section.

What a session is:

- One creature and one seed. The stage is the stock playpen of the other stage tests (original egg, stage
  contents, Transformer forms, shared Brain defaults, the egg's own `.rdb`), with three additions: the crate holds
  the seven disk eggs plus the creature's own egg when it is a downloaded one (so the OddLove partner test of
  `1118:217f` sees what a player's crate has); the sound owner's output runs, with every Wave the tree holds for
  the tables in use and a silent mixer on the mocked clock; and profiles go through the page's own storage code
  on an in-memory origin.
- Several openings of the playpen ("visits") on different days: the first, one day later, five days later. A
  visit ends as a closing page does (`checkpointActiveCreature`), and the next one reads what was stored. The long
  run adds a second opening on the same day.
- A scripted hand, one pointer step per update: waiting, stroking, short quick rubs, waving the empty hand,
  each shelf toy taken out, shaken, let go and later put back, a Grub dangled, the Slime Tube's bars opened and
  the Liqui-Food taken out, the Flavorizer's colour changed and dripped, the call (double click), lifting and
  putting down, the funnel and a new hatch, the Switch off and on, the camera. Three things it does out of turn:
  it takes the egg out when the creature is in the crate, it holds the hand over the Tube when a creature has
  swatted the closed bars for 300 updates, and it takes back a toy the creature has held for a while.
- Nothing is forced: no Brain answer, no state entry, no creature or toy field is written. The stage is not
  drawn (except the photo's own capture), so draws made by drawing are absent from the random stream.

What is checked after every update: no exception and no port stop; state numbers inside the tables; integer
rectangles, no NaN; sliders within 0 to 100; the creature's centre within 400 pixels of the stage and neither it
nor a loose toy wholly outside the stage for more than 300 updates; at most one object in the hand, never an
object in the hand and put away or attached at once, never an attachment mark without the creature holding that
object; the hand's claim never left set with nothing held; every sound request inside its owner's table; no local
state kept for more than 1,000 updates without a state change (sleep and frozen excepted) and no single activity
longer than 1,500 updates (rest, lazy, egg and frozen excepted; the closed-Tube swatting is followed separately
and must end within 400 updates of the bars being open). Saving is checked three ways: what a hatch loads equals
what the last save wrote (sliders on the same day, the Brain tables always, the age plus six on a new day); what
storage holds at the next opening equals the last save; and a hidden-page checkpoint every 500 updates writes
the live values and draws nothing from the stage's stream. The first seed of each creature is run twice and must
give the same run.

The bounds for state length are first values, not yet justified state by state from the original; the test
prints the table of longest stays for that purpose.

What it reports per creature: global and local states reached and never reached, events queued and authored
events never queued, responses chosen and authored responses never chosen, what the creature targeted and held,
the longest stays and activities, each closed-Tube swatting with how it ended, sound requests and files that
could not be served, and what the hand's actions led to.

Run: `node --test tests/oddballz/oddballz-natural-play.test.mjs` (three seeds of three visits of 2,000 updates per
creature); `ODDBALLZ_NATURAL_LONG=1` for six seeds of four visits of 8,000 updates. It needs the asset tree and
skips without it.

### Natural play: results

The last recorded run of all thirteen creatures (default settings, 18,000 updates observed per creature)
had no exception and no port stop, and the second run of each first seed equalled the first. It
failed two invariants, both since corrected in the test and not yet confirmed by a recorded run: a photo capture
that threw for Dynaroo and Lips, and a time limit on swatting the Slime Tube that counted a walk. A run with the
corrections below is not recorded here, and the long plan (`ODDBALLZ_NATURAL_LONG=1`) has no recorded run.

**Defects of the port that natural play found.**

- **The Locopop in the mouth.** The original's two sucking states (`1190:1087`, `1190:073f`) do not attach the toy
  themselves. They ask for it through the creature's `+d4` (`1068:4b28`, which stores the type and the ball), and
  the per-update attachment routine `1068:437d` makes the attachment through `10c0:38da` once the creature's
  rectangle and the toy's overlap; while they do not overlap, it releases whatever the creature holds. The port
  had written the held type directly, so the toy was never marked attached (1,222 violations in nine creatures)
  and the steps of `38da` and `3a7f` were skipped. `suckling.js` now asks, and `cat-attachment.js` carries the
  request (`requestOddballzCatAttachment`, the request block of `updateOddballzCatAttachment`). Test:
  `oddballz-suckling-attach-request.test.mjs`. The violation was gone in the run that followed.
- **A toy's sound that would not stop** (the Pop Box tune still playing after the box is back on the Shelf). A toy
  ends its sound through `+1c4` of the physical owner, `1130:1ffb`: first the sound player's stop (`1018:1f02`: every
  sounding sample of the device is silenced and one random number is drawn), then its queue is emptied (`1f44`).
  The Pop Box, the Atomic Ball and the Gravitron had been ported with the emptying alone. On an output that plays
  one sound at a time the next sound replaced the tune; on the mixing output nothing ended it, and the tune is
  admitted with 100 repeats (`1018:1580` holds the asked 1,000 to 100). `stopOddballzPhysicalSound`
  (`physical-owner.js`) now does both, at the seven places of `pop-box.js`, four of `atomic-ball.js` and two of
  `magnet.js` where the original calls `+1c4`; the per-update re-queueing of the tune keeps its plain emptying, as
  in `1158:5ce6`. The Seismo-Ball was already right (`1158:1e63` empties only). Each stop draws one random number,
  as the original does. Test: `oddballz-toy-sound-stop.test.mjs`; the natural-play test also checks that no
  repeated sample of a toy still sounds after the toy is back on the Shelf.
- **The creatures' voices in the built playpen.** An earlier bundle named 6 to 27 recordings per egg, while the
  eggs hold 50 to 164: of 17,130 sound requests the creatures made in the run, the tree holds the file for 16,227
  and that bundle named it for 4,851, lacking the everyday sounds (the curious sound, the giggles, "huh", the
  hiccup, footsteps). The bundle now carries each egg's voice, the rest of what its sound list names, as one item
  that the page reads when the egg is taken out (`tools/oddballz/assets/bundle.py`).

**Rules of the original that an invariant or a seeded test must respect.**

- The hand can take any toy but the Pop Box out of a creature's grip (`1130:0ed6` asks the toy only for type 20).
- The Slime Tube's open bars are read only at a strike (`1170:06cc`: the Shelf then does not block, and one strike
  in two knocks the Tube loose). The walk towards a shelved Tube (`10f0:05e6`) does not read them and ends by
  itself after 20 strides without contact. The invariant therefore counts only the updates of the swat itself
  (local states 54 and 55) with the bars open.
- A photo draws a toy that overlaps the creature, one it holds, or the Pop Box (`11b8:5607`). The fixture's toys and
  eggs have frame rectangles without pictures, because the stage is never drawn there; it lends flat pixels to the
  frames a capture reads, for the capture only, and gives the scene a colour look-up for the photo's own drawing.
- Because each toy sound stop draws a random number, stage tests that had followed one visit's draws are directed
  instead and say so in place: the answer under test is selected through the Brain's forced word (Honker's 173 for
  the swallowed Atomic Ball, Grinnz's 293 for the lifted Pop Box, Skorch's 297 for the lifted Gravitron); the Grub
  Jar's own draw is directed to a Grub that is not Lips's poison flavour; Zott's Energy, a square wave that
  returns to 100 at its next update, is held at 10 for the low-Energy swat; the closed Pop Box's expiry is
  directed to its lid-opening arm (the one-in-five reset arm springs the head when the creature comes near and
  ends the Gathering under test, as the original does); Modvark's play with its favourite Lollipop is entered as
  local state 14 enters it (`10e8:2abf`), while the walk, the swat and the knock through the Shelf stay its own.
- Walret's Grub trick can be rewarded twice: besides the reward for letting the Grub go in the trick
  (`10e0:259f`), `10b8:1581` rewards the last response again, for 280 updates, when a Grub is released beside the
  creature outside the trick (`1108:1b55`) or at a stroke. The browser check accepts a second reward only when the
  creature was then seen taking the Grub as prey or being stroked.

**What the run did not reach.**

- **Sleep.** Sleep follows the tired animation by a roll against Energy (`resting.js`). Six creatures began to
  rest and none slept: the wall clock of the fixture stood at 12:05 and the hand never paused for long. No gate of
  the port was found wrong; the long plan has a quiet visit with a running clock for this.
- **Eighteen events** the tables answer were produced by no creature: the "thrown" event of each toy (let go at a
  speed over 50), the long timers (the hand still, or the lights off, for 2,520 updates), the Shelf's Help, Egg
  Info and tab buttons, and the camera. The scripted hand now throws a toy one time in four and presses those
  buttons.
- **Reaching a shelved Tube.** Of 29 closed-Tube episodes of all creatures, 27 had no swat at all, and Walret made
  no contact with the shelved Tube in two walks of 20 strides. The walk's contact test was read against
  `10f0:05e6` for the shelved case (facing away by 64 or more, and the restart of case 0f) and agrees; whether the
  creatures reach a shelved Tube as often as in the original needs a traced run.
- **Sounds no file holds.** Every sound the creatures asked for and did not get is named only in a sound list; no
  module of the asset tree holds it, and the modules are rebuilt byte for byte from the tree, so the original has
  no such file either (the downloaded cabinets were not read again for this). `PIG1`, which Grinnz's list names, is
  in `ODDZREZX.DLL`.

Original behaviour a player may find surprising (legitimate, kept):

- The hand can take any toy out of the creature's grip except the Pop Box.
- Norvil sniffs silently: its sound list names three sniff recordings (asked 371 times in one run) that its egg
  does not contain. Snowbo's list names about a hundred recordings its egg lacks, so it has footsteps and wind
  but almost no voice; Grinnz, Skorch and 102 miss a few each. The disk's seven creatures each miss their
  "extra" recordings.
- When a Pop Box, an Atomic Ball or a Gravitron stops its sound (taken, dropped, put away, the song over), every
  other sound stops with it, the creature's voice too: the original stops all samples of the sound device.
- Each of the disk's seven creatures has one five-minute slot in every hour in which its Energy is set to zero
  (`[Sleeping Times]`: Modvark at :00, Zott at :05, Dynaroo at :10, Honker at :30, Lips and Walret at :45,
  Quadrapus at :55). None of the six downloaded eggs has such a slot in its own form; Norvil's list is in one of its other forms (`FUTURE9.lnz`).
- A creature three visits old is 13 on the age slider (1, 7, 13): six more on each new day.

In the stock Quadrapus replay, a pointer click switches off the light. The sustained-darkness timer raises event 164 once at update 2,520. The replay observes a response selected by QP.RDB; the original check is at 1150:799e.

The stock Flavorizer replay releases the toy after pointer moves of 58 and 59 pixels. After friction, the first produces drop event 154 and the second produces throw event 155. Quadrapus then selects a response from the priority-99 throw row in QP.RDB.

A free-hand coat stroke can interrupt the window reaction (global 20). A stock Quadrapus replay enters that reaction through its Brain and strokes an exposed coat ball through the normal pointer path. The original Cat update calls the free-hand contact check during this reaction.

A retail creature entering its egg saves its current coat before hiding. The state handler at 10d8:0386 checks the completed stage setup and calls Ballz +8 (1030:63d7). This save tests whether the paint rows are dirty (+df8), even if an earlier effect prepared a saved coat (+dfa). A routine page checkpoint during that effect still preserves the prepared coat. The authored Alder regression paints the same ball twice, returns Alder through the funnel and checks the newer colour on the next hatch. The three earlier first-visit and returning emergence checks passed.

## Bugs

- [A returning Honker's calendar response stopped the game](bugs/port/returning-honkers-calendar-response-stopped-the-game.md)
- [Some attacking phases blocked coat strokes](bugs/port/attack-phase-gates-blocked-coat-strokes.md)
- [A bare-hand snag blocked coat strokes](bugs/port/bare-hand-snags-blocked-coat-strokes.md)
- [The hand could return to rest before the hatch response](bugs/port/cat-input-update-order.md)
- [Compact hatchlings skipped the periodic fear reaction](bugs/port/compact-hatchling-periodic-fear.md)
- [A missing OddLove partner could interrupt a compact playpen](bugs/port/compact-missing-oddlove-tip.md)
- [Directed wall exploration stopped at idle](bugs/port/compact-playpen-missed-directed-wall-exploration.md)
- [The walk back to the Incubator lacked a destination](bugs/port/compact-playpen-missing-walking-point.md)
- [A hatchling could not finish its jump through the moved funnel](bugs/port/compact-playpen-moved-funnel-return.md)
- [Lining up with a dropped Locopop blocked coat strokes](bugs/port/dropped-locopop-alignment-blocked-coat-strokes.md)
- [Hatching could retain reversed head tracking](bugs/port/egg-hatch-inherited-reversed-gaze.md)
- [Hatching could retain the previous walking target](bugs/port/egg-hatch-retained-walking-target.md)
- [Recovering a detached eye blocked coat strokes](bugs/port/eye-recovery-blocked-coat-strokes.md)
- [A hatchling missed hand waves and shaking](bugs/port/hatchling-missed-hand-waves-and-shaking.md)
- [A hatchling could overlook a loose Grub](bugs/port/hatchling-overlooked-loose-grub.md)
- [Loose eggs retained a temporary pickup rectangle](bugs/port/loose-egg-retained-pickup-rectangle.md)
- [Active Oddballz missed their periodic overlays](bugs/port/periodic-cat-animation-layer-missing.md)
- [A favorite Grub could miss its greeting](bugs/port/presented-favorite-grub-missed-greeting.md)
- [A presented Jar Grub could fail to delay coat input](bugs/port/presented-grub-missed-coat-gate.md)
- [The Cat could miss its favorite Grub at the Jar](bugs/port/presented-grub-missed-food-poll.md)
- [A replacement touch could cancel a creature’s funnel release](bugs/port/quick-touch-regrab-cancelled-funnel-release.md)
- [Handling a released Slime Tube blocked coat strokes](bugs/port/released-slime-tube-blocked-coat-strokes.md)
- [Swallowed Gravitron play blocked coat strokes](bugs/port/swallowed-gravitron-blocked-coat-strokes.md)
- [A swallowed Gravitron did not pull loose toys](bugs/port/swallowed-gravitron-did-not-pull-toys.md)
- [Walking to the funnel blocked coat strokes](bugs/port/walking-to-funnel-blocked-coat-strokes.md)
- [Window reactions ignored coat strokes](bugs/port/window-reactions-ignored-coat-strokes.md)
