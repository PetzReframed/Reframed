# Implementation status

[Documentation](../README.md) | [Project](README.md)

What runs in the project's games and the limits of what was verified, kept apart from the compatibility target of
each game in the [project overview](project-overview.md). The recorded runs, the next steps and the application
section cover Petz 5 and Oddballz; the native runtime coverage, the research inspectors and the compatibility
evidence that follow are Petz 5's. Oddballz's milestones are tracked in
[Oddballz: state of the work and verification limits](../oddballz/milestones-and-limits.md#milestones).

## Recorded verification runs

- The Oddballz source job covers the complete funnel-owner, photo library, food bundle, Shelf drawing, text tip and Lollipop owner fixtures. Test-only edits to those six files bypass the retail browser workflow. Both migration inventory checks passed. Hosted runner timing remains unmeasured.
- The generated Alder replay follows a newborn through incubation, emergence, right-button pickup, carry and release. After release, the hand is free and the newborn remains visible with its original slot occupied. The Node replay passed. The Chromium check for this sequence awaits a hosted run.
- A 128 by 128 opaque navy portrait now allocates a single 512-byte queue to recover transparency. The previous traversal allocated 512 bytes and then 1,024 more. Checks cover queue growth on larger portraits, enclosed navy pixels, and preservation of the saved bitmap.
- Babyz Nursery picking during the landing animation cancels the pending landing timer. The authored playback test checks that the next scheduled callback advances the pickup pose and the cancelled landing cue stays silent. A separate extraction test covers action 20 and its cue records.
- The Oddballz funnel replay follows an interrupted creature until it resumes idling after another egg goes back into its slot. Only the recovering creature remains out. Three additional checks cover voluntary and suction returns, including the Shelf redraw. The complete suction-return suite runs once in the asset-free source job.
- The complete Oddballz page-input suite runs once in the asset-free source job. The required-case reporter checks egg pickup after canvas reflow and mouse takeover after a touch release. Both CI inventory checks passed locally. The updated GitHub workflow awaits a hosted run.
- The Oddballz egg input replay checks both touch and mouse while the canvas moves under a stationary hand. The egg stays held across the move and releases at the remapped point with zero throw speed. A separate quick tap followed by a hardware hover preserves the finger's four-pixel throw displacement. These checks run the real egg input routine against synthetic page events.
- Odd-width pet name tags now redraw when the centered text crosses a device pixel. Three focused checks covered fractional movement, unchanged positions and resizing.
- The Adoption Pledge skips a certificate pixel readback when every visible portrait pixel is opaque. Two checks verified opaque and transparent crops, including edits to a bitmap between paints. The original portrait remains a 24-bit bitmap.
- Rehome Bot passed 29 parser and tracker checks covering pet details, date fallbacks, restarts and older announcement records. Three picture checks covered transparent PNG output and scaling. Live Discord delivery remains unverified.
- Two compact Oddballz Sno-Blasters fired independently in the authored replay while their shots overlapped. This checks simultaneous projectiles in the stage simulation.

- An Oddballz mixed-tray replay checks the selected egg's recordings when a neighboring egg has none. With Egg Info open across a hatch, page turns read the new creature's age and the returned egg's saved age. Both focused checks passed.
- The installed Wood Cat Brush sprite check passed for both frame origins and opaque pixels at the edges and center. The Kitchen carry offset remains open pending a measurement of the painted brush relative to the mouth during movement.
- The Babyz Nursery picture-frame test accepts a 40-byte-header BMP and preserves the selected inset when V4 or V5 headers are rejected.

- The Oddballz pointer replay folds the Incubator, resizes the playpen to its visible edge, opens it and picks up an egg. A second replay checks that an installed egg without tray audio is announced once over two visits. Both passed with authored resources. Original-game visual and audio comparisons remain open.
- The Petz CPU presenter reused the pet upload across two intermediate phases in a mixed toy-and-pet frame. A 160 × 120 fixture checked the pixels in both phases and avoided a second 76,800-byte buffer. GPU parity checks also reused the CPU reference buffer and detected stale output. Frame-time measurements in a running game remain open.
- The Wild West HummingBird fixture loaded both authored flight strips and completed flights in 107 and 106 ticks before retirement. The cursor fixture rebuilt five resources with repeated image IDs and different languages. Both passed without an installation.

- **Hosted container build.** The GitHub container build was reported as passing for
  [game revision aab2ba23](https://github.com/PetzReframed/Reframed/commit/aab2ba23). The registry digest, the
  deployment to the live site and the duration of the browser set-up were not independently verified. In that build
  the Oddballz Walret check allows the first frame after release to show a creature already emerging and still checks
  the held egg, the release, the visible hatch, the next pickup and the saved visit, with both chooser settings. The
  mobile start-up check uses the game's device-width viewport, exercises a real tap, and fails when the game stays
  waiting for audio after the Start button has gone. Chromium, Firefox and WebKit run in one digest-pinned Playwright
  test image and report separately ([CI](../setup/ci.md)).
- **Oddballz browser check.** Passed on a development PC with Edge against the development server; not a
  GitHub run and not a device trial. The result, the page defects it led to and what it does not establish are in
  [Oddballz, browser check](../oddballz/testing/tests.md#browser-check-on-the-development-pc).

## Next steps

1. Triage open gameplay crashes first, each against the current code and its existing reproduction:
   [reported bugs](reported-bugs.md), [current priority queue](completion-plan.md#current-priority-queue).
2. Oddballz: one concrete follow-up is comparing the Dynaroo and Honker hatch poses with the original at matching
   frames (the Walret container check covers a different interaction):
   [milestones](../oddballz/milestones-and-limits.md#milestones),
   [verification limits](../oddballz/milestones-and-limits.md#verification-limits).
3. Petz performance: the worker pose-layout reuse and the scanline allocation improvements are in. Measure frame time
   on the same scene and poses before choosing another optimisation ([application status](#application),
   [rendering](../petz/engine/rendering.md), [testing](../testing/README.md)).

## Application

An Egg Tray checkpoint that failed before writing retries its original selection only while the stored tray still matches its last known selection. A regression reopens the playpen after a second tab chooses tray three and verifies that the older tab’s close preserves it. An explicit later tray change still saves.

Oddballz gallery preferences use the same browser storage namespace as the rest of the playpen. The funnel sound regression uses generated stereo PCM on asset-free builders and repeats with the original recordings when available. Whistle input tests advance both playpens on the same clock. Petz presenter checks cover paused input, per-window frame ownership, and GPU uploads across interpolation endpoints.

The Egg handler at `1158:0608` checks three release signals before permitting a new grab. Only the primary hand release enters the drop/throw handler. A slow primary release stops the egg; a fast primary release emits the throw event. A component regression checks that secondary signals suppress a simultaneous grab without generating either event. An ordinary stock visit producing those secondary signals has not been identified. When a carried Walret egg is released on the floor by touch and a hardware right click arrives over the tray before the next game update, the playpen now samples the release at the finger’s coordinates first. The stock stage regression reproduced the egg going back into the tray before the fix. A neutral touch still permits an immediate right click at the mouse position. Physical touchscreen testing remains pending. A separate stage check drops Walret’s egg, taps the next tray between updates and follows the hatch. The spare tray stays visible; the creature uses the saved age of seven and retains its original tray and slot.

Stock Walret Fetch tests use the seven-egg retail tray and return loose Grubs through the funnel before throwing the Atomic Ball. A same-day saved Seriousness setting exercises the hand-back branch and its release cue. Another visit interrupts the return walk with the ball still attached to Walret’s mouth. The affection interruption test sets the two countdowns near expiry and directs the authored response choice so it can verify the calendar event, hand approach and subsequent stroke on ordinary playpen updates.

The retail Egg constructor at `1158:0000` sets its magnetic response to `0.1` from `11d8:4566`. In the close-range regression a released egg moves two pixels where the previous generic coefficient moved it twenty. A stock playpen check takes Walret’s egg from the tray, drops it near an active Gravitron and follows the resulting movement on the next update.

The Oddballz Gravitron uses the original x87 order for distance attenuation and magnetic force. At `1158:3d05` it multiplies by the target’s magnetic coefficient, then stores the result as a 32-bit float at `1158:3d09`. The browser already follows this order. A stock Walret test drives pickup, release and hatching, then checks the original five-frame alignment after the first emergence script update when the pose has nonzero tilt and roll.

On touchscreens, when one press has already reached the playpen and a second tap lands elsewhere before the next update, the playpen now samples the lift at the first position before pressing the second. In a stock playpen check, dropping Walret’s egg and immediately tapping the tray arrow leaves the egg where it was dropped and opens the next tray. A captured finger dragging an egg across an open menu or the modeless Help reader keeps its last playpen coordinates. Moving back into the stage resumes the drag. Lifting over the control drops the egg without an unintended throw. When a hardware mouse takes over before the next update, a move or left press lets the drag release where the finger lifted. A physical right press immediately targets the mouse position. Mounted input tests also cover cancellation and teardown. Physical phone testing remains open.

In Oddballz, File → Import Egg Profile shows each named egg as “Name” the Breed and each unnamed egg by its species. Reopening the dialog reflects renames, and a successful import refreshes the selected label. The destination is always the chosen tray and slot, even when two names and species match. Cancelling leaves the profile untouched. If an imported date would be impossible when combined with the selected slot’s saved date, the import preserves that slot’s name, age and other values. The dialog explains the visit-date conflict and lets the player select another egg using the same file. A successful partial date import updates the active egg profile immediately with the date actually saved, even if another tab changed the omitted date fields.

The Oddballz playpen checks cover a Walret hatching from a moving egg. An 80-pixel throw retains horizontal speed 76 after the first update. Until the hatch cue releases the newborn, its displayed bounds stay centered on the moving shell. An installed Jester can also learn from a coat stroke while singing to the Pop Box. On the fixed-clock visit, its first response to the loose box is song 251. Touching exposed coat interrupts the song and raises that response from 50 to 75. After a funnel save and a hatch in a fresh playpen, the active Brain retains 75 and its other song response stays at 50. Holding the box prevents the stroke. These checks use stock resources and simulated pointer input. Physical touch and hosted-browser acceptance remain pending.

In Oddballz, lifting either finger during a two-finger egg carry now fixes the release position for the next game update. Moving the remaining finger changes the next pointer position without adding speed to the dropped egg. A fresh secondary tap between updates is delivered after that release.

A free hand can also interrupt a creature that has just caught a physical toy in its paw. Directed Transformer and Flavorizer checks verify the release and its impulse. Stock Lips has been observed catching the Flavorizer on ball 66 and entering wrestling within the same update.

A coat stroke can interrupt wrestling when the creature still holds its target and the player’s hand is free. A stock Lips visit verifies this with the Flavorizer, including its release and physical throw. Waiting three ordinary updates before the shelf pickup exercises the separate throw animation. Tests cover a stroke before and after that throw without launching the same toy twice. Component checks cover the fifteen supported food and toy identities, mismatched attachments and an occupied hand.

Quadrapus growth changes its nose projection as well as its overall size. A stock hatch and two funnel saves verify the positions of every point in the active animation frame across three visits. The adult file supplies one projection from head 24 to nose 37. The newborn file adds five tail projections, but the original’s unequal-list rule uses the adult list. The tested nose projections are 99% at age one and 97% at age seven. This checks the displayed frame coordinates, including after reopening the saved creature. Visual comparison on a physical device remains pending.

The Oddballz Egg Info book plays the adult portrait for each of the seven retail and six downloadable eggs. The retail advertisement for Jester has its own portrait before installation. All thirteen installed portraits and the separate Jester preview have stock-data rendering checks. Comparison with a portrait cache generated by the original program and the hosted browser animation check remain open.

Oddballz's status file still names its sixth milestone, hatching and hands, as the current work area (the page does
not display it; the number is kept for the storage version record); code and
component tests now reach into milestones 7 to 12, and none of milestones 6 to 12 is marked done (see the
milestone table in `oddballz.md`). Its separate
asset tree rebuilds the retail files and six downloadable eggs byte for byte.
Behind `PETZ_GAME_CHOOSER` (on by default), the page shows eggs in their crate;
mouse/touch input can carry, throw and return an egg. The exporter includes hatch resources for all thirteen creatures in every served bundle. File → Install Egg and the prepared egg packs were removed ([Oddballz](../oddballz/README.md), "Install Egg and the prepared egg packs: removed"): nothing is installed in the browser any more, and a database of packs an older build left is deleted at a start once every egg it names is shipped; profiles and photos were never in it. The hosted publisher starts Oddballz in Firefox as well as Chromium; no hosted run has been made, and the Firefox start may fail the first time ([ci.md](../setup/ci.md)). Dynaroo hatches from its original tray slot 8 through a normal pointer drag, plays its original hatch actions and keeps its two additional model balls. Checking its complete textured appearance in the prepared game remains open.
A Walret regression starts all five food sprites with the stage, hatches the egg, picks up the creature by right-click and returns it through the funnel. The browser saves the returned creature in Oddballz’s IndexedDB database. Stage tests reopen three worlds and verify age, learning and paint. A departing page also checkpoints the active hatched creature. The hosted browser check now exercises saving on two calendar dates; its first result is pending. Bundles prepared with
`--include-food` initialize the shelf tools, five food sprites and the hint object. The first-start playpen
test picks up, draws, drags and releases a grub through normal input using original geometry and flat test
textures. With all shelf owners active from startup, normal pointer input strokes Walret, releases it and triggers its authored responses to sustained or repeated contact. Tests verify the original over-tickling hint and tickle cursor frames. A two-finger pickup can return a transformed Walret to the funnel and then hatch Dynaroo from its own slot. The resting behavior now uses the original four states for tiredness, short rests, sleep and waking. Walret can fall asleep during prolonged petting, retain contact until the periodic countdown expires, and enter petting again on a fresh pointer press. The stage reads the four schedules from the creature model and applies the original time, light and slider rules. It registers the original Snow owner with its own model and two animations. Stage tests take Fire from the shelf, return it, take it again and release it. The released toy launches Snow, which flies across the playpen, plays its impact sound and returns to storage. Separate collision tests cover the creature and all five Food sprites. A full-art browser run and the remaining autonomous behaviors are pending. The food-enabled bundle includes the per-egg hint tables, Cat sound tables and original Grub Jar opening and closing sounds. Stage tests check the first tutorial hint and the opening sound across four jar updates. New bundles also contain the three original shelf funnel WAVs. The playpen loads them and enables audio
on a player gesture. The private image workflow packages the retail playpen with food, Shelf assets and the seven retail eggs. The game chooser defaults to on. Open `/games/` for a hosted playtest. The prepared local bundle that was inspected predates the `stageContents` manifest field checked by the image probe. Playtesting this revision still requires a current prepared bundle or a verified hosted image. See [current scope and limits](../oddballz/creature-behaviour.md#hatching-and-hands-milestone-6).

In a stock Walret stage, pointer input can take a Grub from the Jar, reward a performed trick, and let the creature eat it. A fresh profile reaches a learned trick weight of 70 across saved visits and plays the matching action on rehatch. In a separate stock Lips visit, the first Grub has its poison flavour. After the player puts that Grub down, offering a different Grub and rewarding the trick raises its learned weight from 30 to 60. Returning Lips through the funnel and reopening the playpen restores the same response and weight. Local storage tests use a simulated IndexedDB. A separate hosted Chromium test checks one reward through the public canvas and reads the committed weight from a separate database connection. Its first result is pending.

The Slime tube uses its retail pickup and drop recordings and follows the pointer off the shelf. Stage tests cover a gentle drop near Walret, the selected flavor pixels and four partial-fill animations. A nearby drop delivers event 49. The stock Brain has no built-in response to that event. A stage test hatches Walret and drops the tube by pointer. With the hunger slider set low, Walret chooses the food, walks to it, takes five units and records the flavor on ordinary game ticks. The test does not force a behavior state. The idle selector also considers nearby toys, exploration, rest and singing. The seven retail creatures share 51 distinct singing recordings across their nine voice slots per creature. The prepared bundle identifies the original WAV for each slot, and a test follows a sung Walret note from its original animation script to the playback device. Tests for the playpen also cover following the cursor, wall and Shelf exploration, and a moving toy carrying Walret from a saved walking position. With the retail Brain and ordinary post-hatch ticks, one Walret pursues the cursor and enters its swat, while another explores the Shelf and returns to navigation after its nested animation finishes. Stage input can pull the Seismo-Ball from the Shelf, drop it beside Walret and trigger a stock learned response. A separate walking-state fixture verifies mounting and riding. The rolling ball and Grub collision have component coverage. Gravitron stage tests cover pulling a loose Seismo-Ball, Walret reacting to the magnetic field, and the retail Brain selecting response 219 after Walret swallows a captured Gravitron. The swallowing check starts with the toy already captured. Toy Options applies Transformer, Seismo-Ball, Gravitron and Atomic Ball settings in the running playpen. A stock pointer test verifies that the thrown Atomic Ball changes drag with Valence and releases its original Quark on a wall bounce. Other tests check directional animation, held creature growth and the queued rolling sounds. The Pop Box plays the selected retail recording when released from the shelf. Tests check the bytes delivered to the Wave output, the spring head at the Jingle deadline, and the distinct ray and Snow interactions. Its song chooser persists custom PCM WAVs and the selection between sessions. The stock Jingle regression also hears the selected WAV repeat at tick 59 (1.77 seconds). Retail Robo Pogo can be picked up, dropped and directed with its original Follow settings. A stock stage test hatches Walret, releases the toy and observes all three behaviors. A stock Walret also mounts Robo Pogo from a saved walking observation, lands on its jump cue and plays the balancing action. Separate checks cover charge depletion, throwing and loading the seven WAV resources.

Lips can select the Transformer on the shelf and knock it loose. A stock playpen test follows the approach and contact. In the same playpen run, the loose Transformer fires and Lips pursues and catches it. Component tests cover the fixed wrestling sound, mouth attachment, release and swallowed-toy event. Modvark can strike the shelved Pop Box and continue swatting a loose one. In the dark, a naturally hatched Lips wakes to full energy and walks to the Grub Jar. The Jar uses the inherited physical impulse handler.

The player can drag the shelf by its top strip or throw it across the playpen. It also slides when an Oddball swats it. The egg and toy slots move with the shelf and an open funnel closes. Tests cover a gentle release, a fast throw and clamping at the stage edge. When two playpens share a profile, closing an untouched shelf preserves the position saved by the other playpen. This also covers a narrow window that clamped the shelf on opening. A sole playpen still saves its first shelf position. If a save fails, retrying the same position on departure preserves a newer position from another playpen. A fresh drag can still set a new position. The shelf tab minimizes or restores the original shelf and moves its stored toys and egg with it. Releasing the tab after dragging outside cancels the press. The crate tab closes just the egg compartment. Toys stay available, and the shelf remembers the crate state when reopened. Each button uses the original minimize and restore recordings. The crate arrows turn through the authored trays and one spare tray, play the rotation sound and display the tray number. Paging while holding or leaving an egg out preserves its original slot. Closing the playpen saves a tray change, including one made by a returning egg. If a smaller egg roster cannot display the saved tray, it opens on tray one. Leaving that fallback untouched preserves the saved tray for the larger roster and any newer tray selection made in another playpen. Right-double-clicking the toy area opens Toy Options when the hand is free. The Shelf camera displays the original Incubator message when all eggs are home. With an egg out, a bundle that includes the shutter recording can photograph the egg or its hatched creature. Reshoot updates the preview. Save and Auto Save both write numbered JPEG XL photos to the Oddballz album through the shared Petz codec and gallery. Earlier browser BMPs are imported when the gallery opens. The 22 camera and preview checks, both album storage and migration checks, and both stock Walret capture checks passed. The stock checks use the Shelf button and Space key, decode each JPEG XL and compare its pixels with the displayed preview using the Petz codec’s channel tolerances. The prepared-browser Dynaroo gallery flow and physical phone interaction await verification.

With a Lollipop lying on the floor, the player can interrupt a Walret’s feeding approach by pressing its coat before the first lick. A retail Brain test reaches the approach through pickup response 201, releases the toy on the floor and verifies that the coat stroke restores normal toy depth without attaching or tasting it.

The retail Lollipop can be taken from its shelf, drawn at the hand, dropped, picked up again and returned. A playpen test checks its pixels, shelf slot, pickup and return sounds and the four corresponding creature events. A stock Walret can choose feeding when the player takes the Lollipop from the shelf or brings it to the mouth. Its first lick records the actual flavour. With the seven retail eggs available, Walret also walks up to a Lollipop left on the floor and prepares to gather it. If the player offers it then, Walret licks it and records its flavour. In another stock visit, Walret looks at the loose Lollipop, chooses it and licks it on the floor. Taking the toy after the third lick and holding it at Walret’s mouth produces another lick from the hand. Taking it after the first lick in the same visit selects a different original Brain response. Walret stops feeding and releases the toy. All three replays use the original seven-egg tray and the Walret Brain. Modvark can knock its favourite Lollipop off the shelf and the player can catch it. A separate Walret test starts from the feeding decision and follows the whole handoff. It continues after release, accepts the toy on regrab and detaches on shelf return. The tongue and its line disappear during feeding and reappear when the original visibility flags permit them.

A frightened Lips can fold back into its egg on the playpen floor. A stock test follows the player picking that egg up with the right button, dropping it into the Incubator and recalling Lips from the same slot. Lips continues to lose Fear as the egg wobbles. A persistence test checks the value in a newly opened store after a background checkpoint and after leaving the playpen. Once Lips returns to the Incubator, recalling that slot does not save the old visit’s values over the new one. Separate tests cover closing the playpen during the fold and choosing the funnel jump instead.

In a stock Zott visit, a poison Flavorizer reaction ejects an Eye. The player can put the loose Eye down and fire the Transformer at it. On contact the stationary left Eye enters primary state 5 from state 3, retains secondary state 2 and gains speed 50. It moves on the following update. In a separate recovery visit, the right Eye returns home and Zott catches the still-loose left Eye at ball 66. The Flavorizer has already been put down when the periodic coat scan detects the paint again. It interrupts the catch before the left Eye reattaches. In this visit, the left Eye later walks home on its own timer and restores the eye socket. A separate test takes Fire from the shelf, launches Snow at a loose Eye and catches the displaced Eye while the impact is still visible. Returning the Eye to Zott restores the socket, and Snow leaves when its impact animation ends. These checks use stock resources and simulated player input.

Flavorizer tests cover shelf pickup, painting a hatched Walret, preserving shades and protecting eye and nose details. Twenty-four original texture files decoded successfully. Tests cover shared texture previews, the shelf arrows, and selecting a colour by releasing over a row of the original six-swatch palette. The stock Walret test restores the painted pet in a new playpen and compares the rendered ANT4 pattern at the same pose. Another test follows Walret’s disliked-flavour reaction until navigation resumes. The same three shelf clicks select flavour five for two newly hatched creatures. Dynaroo records a favourite and plays action 1018, while Modvark records poison and plays action 1017. Physical-device observation remains open.

The Oddballz world initializes its hidden body and all 76 controllers from the
common resources before hatching. Egg loading reconstructs the active model and
invalidates geometry while retaining body, drawing and controller history.
Synthetic world tests cover startup, hatching ticks, reload ownership and resize;
original-resource/browser acceptance remains pending. Spatial prediction also
has real-body component coverage. The full set of creature, food and tool interactions remains unfinished. Sound delivery includes shelf funnel cues, Grub Jar sounds and the original coat response samples. Browser sound output still needs a device check. The separate food-mode body initializer, native chest-anchored
placement and Cat's 15-slider initialization have focused coverage.
The world reuses those sliders when loading a selected egg and reads its
live fear value when deciding whether to hatch. Age maintenance and ordered trait writes also have component
coverage. Shared Sprite updates include pushes, jumps, held filmstrip
offsets and native rectangle lifetimes. Public startup binds the Cat and
its body to one physical owner, with actual rectangle publication and
Cat-specific defaults. Body construction/reload and drawing also retain
per-ball material owners; paint reset preserves geometry while restoring
the original material backups. The playpen loads the original Brain tables. It retains each selected egg’s changed tables in memory, resets transient decisions on egg selection and records events from the LightSwitch and Snow. Learned-file persistence and the complete creature event handler remain open. Sound components retain the
shared cache/channels, per-owner tables, queues and stop epoch, including
partial setup failures. Sound admission also preserves backend selection,
cache replacement, failure state and deadlines; response sound selection
uses the persistent Cat request. A browser Wave device can decode the game's uncompressed PCM and
owns one interruptible source. Stop dispatch selects HMI or Wave from the current driver state.
The playpen connects the shelf's open, busy and close cues to that device. Mount tests cover older
bundles, all three current resources and partial catalogs. Physical audio output still awaits a device check. Mode-1 construction orders materials, shared sound ownership,
random-table initialization and controllers on the same physical owner.
Food settings now initialize four actual sliders,
global profile values and the sound table in source order. Base shape
effects share the original percentage, scale-bound and controller operation
across reset, expiry, hatch and funnel recovery. Timed-response insertion
also retains eviction, reentrancy and mutation order. Base responses now share
actual timed expiry, age-slider resistance, shape changes and sound admission,
including base secondary requests and eviction. Food construction and separate
startup own the model, body, sliders, sound and both state machines; paint reset
and the first body update precede post-entry alignment. ShelfLimbo, GrubJar and LightSwitch have physical and sound owners. Player presses and Walret’s swat both change the stage lighting. Tests cover the original off/on sounds, dark background, surviving eyes, shelf and tutorial draw order, and restoring a transformed stock egg to its current-age model. The restoration test supplies the prior transformation and target.
Raygun and Flavor construction also own separate Filmstrip queues over borrowed
decoded art, with source-ordered setup and retained failure state. Their input
handlers and complete Shelf publication are still pending. Food shares their holder handling,
including the original nullable Shelf lookup. Target/action setup preserves
the Cat's stored point, signed bounds, live slider decisions and ordered
script operations; the existing post-dangling path uses this setup. Global-state
changes also preserve native reset order and captured-size ownership, including
partial writes on failure. Same-state reentry and the 17/18 reset exceptions
remain distinct. Navigation destinations, nonbase responses, periodic food
transitions and public activation remain separate.
Both main and layered Oddballz scripts now use their actor’s sound owner in the playpen. Each update drains its queue and restores request defaults. Direct playback uses the actor’s horizontal position for pan, while queued cues retain their scripted pan. Local stage tests hatch all seven retail creatures from their own tray slots. Each one reaches action 720 in its original script, resolves the selected egg-local WAV and starts the matching non-silent PCM on a recording Web Audio device. Honker’s two sound IDs name different recordings. The other six creatures each use one recording for both IDs. A Grub Jar press can also start the fear sound selected by the Grub’s own script layer. Picking up Walret’s egg plays its selected call followed by the stock pickup sound. Returning it directly to the tray plays the placement sound. A funnel return plays its own opening and closing sounds. The exporter resolves authored pickup and tray voices across all thirteen eggs. A fresh stock playpen plays Walret’s tray call. Reopening retains age and clears only the new-egg flags, with all changed slots merged in a single profile transaction. The hosted Chromium pickup check compares Dynaroo and Honker voice and pull buffers with the original mono WAVs. Their common playback slot interrupts the voice when the pull starts. Its result on a hosted browser is pending. The seven retail hatch regressions still play the expected recordings. Grinnz’s original table names a fifth laugh that the publisher omitted from its egg module. Slot 218 remains silent and the following slot plays its own recording. An opt-in bundle installs Grinnz in tray 2, slot 1. Its stage regression verifies a pointer hatch, the hatchling’s textured coat, egg-out audio and funnel return. The production browser check for this installation awaits its hosted run. Norvil, Snowbo, 102 and Skorch also hatch from their original slots on the first tray. Each passes a stage check for its egg-out voice, visible textured coat and funnel return while a second download is installed. The loader keeps 102’s and Skorch’s egg-local materials distinct. Jester hatches from tray 1, slot 5 using its 341-clip library. Its archive check decodes the three local animation files and checks the offsets of every inherited clip. A stage test returns it to the funnel and hatches Norvil with the common 340-clip library. Separate coverage checks that transforming Jester, restoring it and switching pets discards stale decoded frames. All thirteen creatures have local stage coverage for hatching. A hatched Walret can choose Curious during ordinary play, walk over to the hand, stare, and return to navigation. Two stock Walret runs that previously stopped on Brain responses 203 and 283 now continue. The first returns a Lollipop after twelve licks and queues no more. The second plays action 985. A separate test plays the Lollipop cue stored in all thirteen original sound tables. Each of the six downloadable creatures also returns to its own tray slot after a funnel save. Three paired tests share one IndexedDB store per pair. Fresh playpens recover each creature’s age, paint and full learned response table after its partner has also saved. The hosted playpen check compares the response tables delivered to the browser with each egg’s two original files before pickup. The comparison has been tested locally with Jester’s correct pair, a table from Grinnz and swapped manifest entries. The hosted run remains pending. A separate two-tray test checks the original Wave output when the shelf changes from Walret to Grinnz and back. The all-download production browser check remains pending. Broader voice coverage and listening on physical devices remain open. The prepared tree includes the original 5,276-byte common Brain table. A fresh creature applies its own authored event and response rows on top of those defaults. The retail game probes the selected egg’s RDB file and uses its SDB when the probe fails. A complete learned profile takes precedence on the next visit. A malformed selected table restores the common defaults. The local Walret playpen test observes a Grub reward from 10 to 15 and verifies the saved row after reopening. Local stage tests also hatch all thirteen creatures with their actual retail tables and verify their first playpen updates. Jester’s Pop Box test picks up and releases the box, plays its authored tune and observes the selected response: Jester looks toward the box and plays action 962. A separate fixture retains the common-table behavior of older bundles. Its bytes match the WAD and the bundle importer accepts the recorded digest. Focused stage checks cover Walret walking to and swatting the LightSwitch, rapid relighting that restores its stock form, and the already-fired Transformer beam contacting creatures and loose objects. A hit on a hatched Walret now selects the Cow form through the stock Brain under either ray preference. The timed preference returns Walret to its original form on the last tick. Both misfire responses eject a held toy and play their authored actions. Paint follows the original model basename and survives Cow → Dog → Walret during a session. Taking the Transformer from the shelf and releasing it now fires the beam on normal playpen ticks. An unmodified-seed Walret hatch, pickup, aim and release selects the authored Black Dog form. Tests for a missed shot check the visible beam, original pull, fire and hit sounds, and return to Limbo. The stock push reaction, saved-response diversion and learned toy inspection have separate focused checks. Honker can hatch from the first tray slot in newly prepared bundles. Local stage coverage includes visible body pixels, pickup, funnel return and reselection with original filmstrips and material bitmaps. Both stock ages omit the two anchors for all six whisker rows. Older bundles containing only the egg art retain their prior egg handling. The full-art hosted browser check and physical iPhone retest remain pending.
The public hatch path builds the saved and active models at the previous age
before reading the selected egg's age. The following tick refreshes its
geometry from the adult and young LNZ models while the hatch script continues.
All seven retail adult and young model pairs have focused reconstruction coverage. Honker uses the original PLUSH and HAIR10 textures at both ages. Stage input visits the egg
and creature in paint order from front to back. A left press on a hatched
Walret claims input until release. With the five original food objects
registered in the test stage, a right press picks Walret up. Two fixtures
follow dragging through a funnel release and an ordinary floor release. The funnel returns Walret to
its original tray slot, closes, and lets the player take the egg out again. The ordinary floor release
enters navigation and returns to idle. A separate stage regression verifies the hatch, pickup and funnel return with food active from the first tick and the original shared random sequence.
The Grub Jar pointer handler selects an available grub, aligns its grab point with the hand and releases it
back to exploration. Component tests also cover the six original slider adjustments on a drop near the
creature when no learned response is pending. In the food-enabled playpen, the jar uses its original shelf
bounds and the selected grub follows the hand. Dropping it through the funnel also has focused coverage. The retail Walret stage now covers a pointer-driven Grub reward, reopening the saved profile and performing the learned trick on the next hatch. Profile storage uses a simulated IndexedDB in this test. Browser acceptance and the remaining Brain event handlers are open. BigMetalBall has
verified retail and non-retail construction. Its public controls are pending. Slime Food also has retail and
non-retail constructor coverage. The shelf loader and exporter agree on its frame table, image and native
resource name. The Food owner tests cover the twenty-update target decision, jar presentation and retreat,
and walking toward Slime Food with the original heading and ball-contact calculations. The food-enabled playpen registers the shelf contents in stage order. Most toys still need their individual input handlers. An idle funnel now looks up only the shelf frame each
tick. The egg crate hit test reads the shelf frame and its two outer slots.

Component regressions cover [shutdown and failed-start resource ownership](../petz/testing/resource-lifetime.md#resource-continuations-after-shutdown),
[worker-host cleanup](../petz/testing/resource-lifetime.md#worker-host-startup-and-close-ownership), and
[borrowed room-item retirement](../petz/world/rooms.md#room-item-owner-retirement). These checks
use bounded fixtures, with their browser and persistence limits recorded alongside
the evidence. Fixed native menu, adoption/Rename, Petz Profile, Return and
Spay/Neuter labels use the English catalog. Both Petz II import dialogs also use catalog labels for their fixed controls, including all three gender choices. [Import scope](../formats/localization.md#import-confirmation-resource-labels).

Indexed texture materialization reduces temporary row views while retaining the
checked fallback for custom, overlapping and truncated buffers. Its
[61 component regressions](../petz/testing/presentation.md#indexed-texture-row-copy-allocation) preserve
pixels and error behavior; no steady-state frame-time improvement is established.

The main page starts the native Application runtime. The player's browser owns
simulation, input, rendering, audio and pet storage. On cross-origin isolated
pages the default runtime uses a worker; `?runtime=main` selects the main thread.

Firefox resource loading retains active codec workers and bounds verification with
picture progress and cancellation. Firefox 155 passed cold and warm startup of
the compiled release through the local production HTTP adapter; see
[worker-lifetime verification](../petz/testing/startup-and-loading.md#firefox-resource-loading-worker-lifetime).

The Editor's original scene-naming dialogs are available for unnamed and
invalid-name saves; both browser runtimes pass Cancel, invalid-name retry and
durable renamed-file readback. See [naming-dialog tests](../petz/testing/playscene-editor.md#editor-playscene-naming-dialogs).
South Seas entry coins have a resting frame, and host-gifted jewels advance
their animation and bounds. These correct two
[original-game visibility defects](../petz/world/bugs/original/entry-doubloons-and-gifted-jewels-are-invisible.md).
The existing Case/Closet ToySprite3D correction passed
[native-world and source checks](../petz/testing/toy-families.md#toysprite3d-removal-from-the-case-and-clothes-closet).

Focused corrections now cover [Tortoise directional redraw](../petz/testing/rooms-circus-and-wild-west.md#desert-tortoise-directional-redraw),
[retirement/checkpoint ownership](../petz/testing/rooms-circus-and-wild-west.md#desert-tortoise-retirement-and-checkpoints),
[Pig portrait eye-depth ties](../petz/testing/pigs-and-bunnies.md#pig-portrait-equal-depth-eye-ordering), and
[loose-toy contact with the pump base](../petz/testing/rooms-circus-and-wild-west.md#wild-west-pump-base-toy-contact).
The supplied Pig saves pass WORKER Retake/persistence checks, including the sow's
newborn composite; existing cached pictures still need recapture. Original
cold/warm portrait-pose variation remains outside that correction. Pump contact
passes WORKER ball and MAIN pillow checks, not every item individually. The
[active tugging GoalManager route](../petz/testing/goals-plans-and-states.md#active-user-tugging-goalmanager-route)
is repaired and unit-tested; live mouse-tug interruption remains unclaimed.

The prepared catalog includes all 32 original breeds and 43 resource packets,
including the constructed travel scenes, clothing and toy modules. The
published catalog contains all 157 original toy modules and all twelve legacy toys:
Menorah, Easter Basket, Easter Egg, Dogbed, Roach Motel, Feeder, Snow Globe, Skateboard, Exotic Seeds I, Exotic Seeds II, Sunflower Seeds and Vacuum. Tall Stool and the Easter pair pass
real Case acquisition, interaction, refresh and complete cleanup in both
browser runtimes. The Basket retains its identity after refresh; loose Eggs
are intentionally excluded by the original non-saveable flag, and the Basket
supplies a fresh Egg.
Dogbed passes both-runtime Case interaction, identity/position restoration after
refresh and zero-owner Close. Selected original cat/dog behavior tests cover its
registered goal/plan/state transition; autonomous selection remains unobserved.
Medicine Bottle passes real Case acquisition, bowl dosing, abrupt refresh with
the same bottle and bowl identities, re-dosing and zero-owner Close in both
runtimes. The original bowl medication flag is transient; natural pet
consumption and curing were not observed.
All five picture-frame colors are published. The four added colors pass
both-runtime Case acquisition, wall/floor placement, mixed Physical-state and
same-ID restoration after refresh, restored interaction and zero-owner Close.
Blue also passes right-click picture Cancel/import and decoded-pixel restoration;
photo import was not separately repeated for the other three colors.
Marble Vase passes both-runtime Case use, real Daisy growth and containment,
filled carry, same-identity nested refresh and zero-owner Close. Both runtimes
also verify returning a Vase filled with the potted Flowers to the Case:
the original parent and child retire, and reacquiring the Vase creates a fresh
empty owner. This return path is separate from grown-flower coverage. It accepts
every flower, including the potted Flowers and the wide
Exotic Seeds I flower the original refuses; all nine flower kinds pass
real-input placement and refresh in both runtimes. Its saved-Host admission
keeps restored flowers unrooted. Autonomous pet use remains unobserved.
Red Pillow, Red Round Pillow, Satin Pillow and both Scratching Posts pass
both-runtime Case/carry, exact identity/position/trait restoration and zero-owner
Close. Both posts have repaired scratching eligibility and owned approach
geometry. Both execute the original scratching animation and cue-9 sound-event
handling in selected tests. One goal per post followed by 2,400 ordinary
updates yields no successful terminal callback or natural re-entry. Original
periodic perception can supersede the selected goal; that alone is not a
defect. This continuation run does not reach its persistence stage. Separate
restoration checks pass. A subsequent controlled setup returns six competing
toys through native Case admission: Burlap then completes the actual script
and Plan 78 terminal at update 457, while Wool remains in approach through
2,400 updates. A subsequent consistent 1,024 × 768 fixture resolves Wool's
approach limit and reaches scratching; neither post completes in that bounded
run. Neither combined test reaches persistence. Separate isolated production
playback completes original CAT 316 in 704 frames with leaf 253, cue 9 and sound
calls; it does not prove Wool or Goal 83 completion. Wool completion, audible
output and need effects remain open.
Autonomous pillow use and scratching remain unobserved.
Healthy Treats supports original-intended trick training without changing its
food values. Main-thread and worker browser lessons observe an actual trick,
the 30-point reward and all 120 training rows preserved after public save/reload.
Native cat/dog lessons also cover the unrewarded penalty and intentional
hand feeding with exact native save/readback; see
[training checks](../petz/testing/pet-interaction.md#trick-training-with-real-input).
Bug Barn and Roach Motel pass distinct Case acquisition, same-ID/exact-position
refresh, restored pickup and zero-owner Close in both runtimes. Their original
21/15-update cockroach loops and separate artwork are preserved; natural insect
activity was not observed in those empty-roster checks.
Jack O'Lantern passes both-runtime Case pickup/drop, original resting animation,
same-ID/position refresh, restored pickup and zero-owner Close. Native reaction
tests cover all five goal outcomes and both emotions with real breed module
tables for cats and dogs (including Bunny and Pig), and both browser runtimes
observe natural reactions to an admitted male cat and female dog.
Flea Circus passes both-runtime real Case acquisition, natural animation,
same-ID and same-position refresh, restored pickup and zero-owner Close.
Fish Food and Goldfish Bowl pass real Case acquisition, Bowl carrying with its
naturally created Fish, feeding animation, abrupt refresh with the same three
identities, feeding again and zero-owner Close in both browser runtimes. These
empty-roster checks establish object interaction, not autonomous pet use.
Feeder passes both-runtime Case acquisition, original held/resting artwork,
same-ID/exact-position abrupt refresh, restored pickup and zero-owner Close.
Selected original cat/dog checks cover five twenty-unit bites and native refill
without altering RNG; autonomous feeding remains unobserved.
Snow Globe passes both-runtime Case acquisition and real shaking that produces
falling and melting snow, then same-ID, same-position refresh with no weather,
restored pickup and zero-owner Close. Its compatible ID 14003 avoids
Surprise's 10177.
Catnip Plant passes Case retrieval, carry/drop, exact identity/position refresh
restoration and zero-owner Close in both runtimes. Original cat/dog component
checks cover ten bites and all five regrowth stages with unchanged RNG and
timers; autonomous consumption remains unobserved.
Blue and Green Carpet pass roll/unroll input, pickup, abrupt refresh and
zero-owner Close in both browser runtimes. Natural Genie Lamp rubbing also
produces Blue Carpet floating in both runtimes.
Art Deco Clock, School Clock and Wicker Basket pass real interaction, abrupt
refresh and complete cleanup in both browser runtimes. Carnation, Rose and Violet
Seeds pass actual planting, watering, refresh restoration, maturity and cleanup
in both browser runtimes, plus published descriptor/startup checks.

Fantasy Castle passes unforced mode-2 inventory, two exits/re-entries, abrupt
refresh and zero-owner Close in both browser runtimes. Its three registered
props and unregistered Armor owner are distinguished; each visit creates one
temporary theme. Live checkpoints now omit only the directly Castle-owned
theme, matching original exit cleanup. Four additional Catz/Dogz inventory
checks pass both runtimes with their fixed Night Light/Unicorn branches,
retirement, refresh and zero-owner Close. Populated carried/exported workflows
and mode-specific mini-game play remain separate; see
[acceptance](../petz/testing/rooms-castle-and-haunted-mansion.md#fantasy-castle-inventory-and-refresh).

Arabia and South Seas pass unforced sampled saveable-theme refresh and zero-owner
Close in both runtimes. Their checkpoint exclusions follow each original
KillTemp owner/parent condition. Arabia also passes exact four-lid/two-ledge
inventory, exit retirement, re-entry replacement and refresh reconstruction in
empty-roster mode 2. South Seas also passes exact canonical Ship and owned-film
inventory before and after abrupt refresh, with the original loaded groups and
zero-owner Close. All-theme selection, gifts and populated carrying remain open ([checks](../petz/testing/rooms-beach-south-seas-and-arabia.md#arabia-and-south-seas-temporary-theme-refresh)).

Salon also passes exact inventory/shower/re-entry, abrupt refresh and confirmed
zero-owner Close in both runtimes. Only its exact temporary Sponge/Towel owners
are excluded from live checkpoints, matching original unconditional cleanup;
the persistent Wood Cat Brush retains ID, selector, 37 properties and rectangle.
Fresh Catz/Dogz entry and same-installation refresh also pass both runtimes:
Catz preserves its one brush exactly, Dogz has no persistent stock, and both
recreate Sponge/Towel once and finish zero-owner Close. Weather, pet contact,
installation upgrades and player-added contents remain separate ([inventory](../petz/world/room-contents.md#salon-exact-inventory)).

Beach passes unforced sampled-theme refresh and zero-owner Close in both runtimes,
with exact Green Flying Disk preservation. Exact four-prop/film inventory,
retirement, re-entry and refreshed inventory also pass, with no Lairs or ledges.
Separate worker evidence naturally exercises the optional crab and shell
checkpoint exclusions as well as the theme. The original three
cleanup rules remain intact. Four authentic Catz/Dogz cases also pass both
runtimes: no first-fill Disk in mode 0, exactly one preserved Disk in mode 1,
and the same fixture/film, refresh and zero-owner Close gates. Full wave cycles,
hand-carried export, populated interactions and live mode changes remain open
([checks](../petz/testing/rooms-beach-south-seas-and-arabia.md#beach-temporary-owner-refresh)).

A selected WORKER wave also passes Red Shell delivery, public Wicker Basket
containment, room exit/return, exact nested refresh and zero-owner Close. The
original selection and physics run after one controlled chance result; natural
frequency and hand-carried export remain unverified. MAIN separately passes
explicit Driftwood selection and exact fresh-projection checks
([selected delivery](../petz/testing/rooms-beach-south-seas-and-arabia.md#beach-selected-wave-delivery-and-basket-retention)).

Circus has a verified resource inventory and implementations of its Area
lifecycle, host creation/gifts/retirement, shelves, band and balloon machine.
Both layouts pass original-artwork composition and ownership checks. Shelf
first fill and save/load preserve the five original toys and their cells;
Short Stool, Confetti Ball and Circus Cannon pass isolated original-resource
cat/dog sessions. All three balloon colors pass the pump's inflation and
retirement checks. Shared scene dispatch and an optional resource provider are
connected. Both browser runtimes pass each layout's entry, re-entry, abrupt
refresh and zero-owner shutdown. Both also pass cannon, instrument and balloon interactions through player
input. Circus and its required toy modules are included in the published
bundle; the published-page checks are recorded separately from candidate runs. The [room inventory](../petz/world/room-contents.md#circus-source-inventory-and-integration-boundary)
records its exact spawn rules and remaining acceptance.

Wild West has published implementations for its room lifecycle, mapped contents,
pump assembly, door, Wanted Poster, entrance gopher, hummingbird, Bird Feeder
and six themed toys. Focused source and original-resource checks pass, including
the six toys in cat and dog sessions. Full room entry, re-entry, abrupt refresh
and zero-owner shutdown pass in both browser runtimes. Wild West, its seven
toys and the Prairie Dog packet are published. Populated sessions with an imported pet and a naturally arriving Alley Cat
host pass in both runtimes, as do actual pump and door controls. A bounded
natural-spawn check verifies Tortoise restoration; finds, Tumbleweed and natural
host gifts retain separate acceptance scopes. A main-thread run observes a
natural Chihuahua Rattlesnake Tail gift, its exact creation/attachment, continued
play for 203 updates and zero-owner Close. A worker run passes sixteen visits
and nine natural host arrivals with clean Close, but does not select the gift
branch. Random room finds are observed separately from host gifts. The original hummingbird has no
located launch caller. Prairie Dog rules, child actors and common prize behavior
are implemented. Original-resource component play reaches a terminal board state;
an isolated worker-page round also passes actual gopher entry, pet pickup/drop,
computer-win termination and retirement of all forty game-owned allocations.
The final worker run also passes actual Case dragging and strict full Close
with zero native/platform owners after correcting reached Ledge and room-prop
dispatch. The main-thread run also completes a player win, creates the exact
native-selected Striped Circus Ball prize, updates played/win statistics and
closes with zero owners. A worker winning round reaches the native-selected
Propeller Plane reward. The Plane is published after original-resource cat/dog
sessions and both-runtime Case acquisition, real throws, natural landing,
same-ID/position/trait restoration after refresh and zero-owner Close.
The three Xmas modules are also published after both-runtime Case, decoration,
wall-Light, abrupt-refresh and Close/relaunch acceptance. Prize selection is unfiltered; every name in the three original
prize-name tables (53, 54 and 57 names) resolves to a published module, with
[the filename correction](../petz/world/bugs/original/yellow-flying-disk-lost-to-a-misspelled-name.md) translating the original
"Yellow Flying Disc" entry to `Yellow Flying Disk.toy` at delivery. A fresh
worker Prairie Dog round reaches a native win and its prize. Played/win
statistics and the prize survive Save pets, Close and relaunch in both
runtimes. Three port defects reached by these runs are fixed: the mini-game
no-pet notice, world initialization after closing in Wild West, and the cat
Hair Ball count query in a populated room. The completed 20-visit worker natural
run sampled Tortoises and their refresh exclusion, but no find or Tumbleweed.
The separate [selected Tumbleweed checkpoint check](../petz/testing/rooms-circus-and-wild-west.md#selected-tumbleweed-checkpoint)
passes in both runtimes: a live unsaveable owner is absent from the exact
committed roster and is not restored when the fresh gate is skipped. This
controlled-gate proof does not establish natural spawning, sustained rolling
or offscreen retirement. The browser picture picker, durable picture storage (kept only as JPEG XL packages that
rebuild the BMP exactly: [player pictures](../formats/jpeg-xl-pictures.md#player-pictures)), cancellation, room return and
immediate-refresh restoration pass full-game checks in both runtimes. See the [Wild West inventory](../petz/world/room-contents.md#wild-west-resource-inventory-and-gameplay-boundary).

The current published bundle passes 20 offline application updates with all
32 breeds, 39 packets and 19 registered scenes, including Circus and Wild West. It retains
zero automatic frames, display leases, message faults and offline network
requests. The test establishes startup and bounded updates; broader room
acceptance is recorded separately in [testing](../testing/README.md).

The historical two-breed startup fixture passed twenty offline updates in both
runtimes with its then-checked catalog: 16 registered scenes, 381 actors,
46 mixers, balanced automatic frames and no display leases or message faults.
Its `1837185183` display hash is the historical fixture baseline, preceding
the production sprite-palette correction. Current production room/pixel checks
are recorded separately. The pre-Circus main-thread two-breed check passes twenty
offline updates with 36 packets, 17 scenes, 388 actors and 49 mixers, including
canonical Snow Scene registration. The published 32-breed bundle passes the
same bounded production-route startup check. Both retain zero automatic frames,
display leases and message faults; logs and distinct resource scopes are in
[testing](../petz/testing/performance.md#deterministic-display-hash). This validates startup and bounded updates; registration alone
does not establish that every scene's gameplay works. Production-page workflow
checks and their resource scopes are recorded in [testing](../testing/README.md).
The [room contents inventory](../petz/world/room-contents.md) separates source-mapped room
objects from exact application checks and remaining event/restoration gaps.

Legacy registry refresh can suspend startup while a native deletion saves the
converted pet. The browser waits for the existing persistence task driver before
publishing initialized state. Both runtimes pass a delayed synthetic-write
startup check followed by the actual directory rescan, original corruption
warning and twenty offline updates. Original-resource tests also rescan a copy of
the saved test male cat and convert a synthetic Petz II Calico, save the roster and validate
fresh native readback. Authentic Petz II appearance and public-browser legacy
import remain unverified. See [save formats](../petz/formats/save-formats.md#petz-ii-validation-before-directory-rescanning)
and the [startup checks](../petz/testing/adoption-and-pet-files.md#legacy-registry-refresh-and-startup-continuation).

Runaway handling passes on the production page in both runtimes: the real Case
command opens original dialog 180, its response resumes a durable move to
RunAway Petz, and reload preserves the exact archived file with an empty adopted
roster. The initial runaway trait is an explicit synthetic save fixture; natural
runaway development is a separate gate. Quarantine moves have component and
real IndexedDB coverage. See [browser storage](../petz/interface/file-storage.md#native-file-moves)
and [the production checks](../petz/testing/pet-interaction.md#runaway-command-on-the-production-page).

Snow Scene is available through Go To with its mapped room contents. Both
runtimes pass ground-driven Snowball creation/release and room reentry.
Catz-only and Dogz-only checks preserve exact Coal Bag/Sled identities,
properties and rectangles through refresh and reentry, with two Catz Lairs
and no Dogz Lairs. In combined mode, player-placed Coal and Carrot decorations
retain their metadata, artwork and geometry through two refreshes and native
Close/reopen. All these checks finish with zero tracked owners. Natural public
pet riding, sustained host behavior and every decoration variation remain
open; see the [Snow inventory](../petz/world/room-contents.md#snow-scene-mapped-contents-and-integration-boundary).

AsianTemple visibly animates Snow in the worker check and Rain in the
main-thread check through daylight/night/daylight changes. Weather Off and
the exact Bacon Treat Box survive refresh, followed by zero-owner Close.
These checks use a controlled OS clock and real menu input; natural weather
duration and precipitation at exact dusk/dawn remain outside their scope.
See [visible precipitation](../petz/testing/rooms-back-yard-and-asian-temple.md#asiantemple-visible-precipitation).

This remains a development build. Several original workflows, toy classes,
mini-games and sustained life-state scenarios remain incomplete. Rendering and
memory optimizations preserve the checked frame outputs, but the whole
simulation update still needs to fit within its original 50 ms cadence before
presentation-only in-between poses can provide the intended smooth frame rate.
Where the page sees four logical processors or more, a separate worker now
draws those poses, so the update only has to leave room for their capture
([pose drawing worker](../petz/engine/worker-runtime.md#pose-drawing-worker)). With an adopted
cat and dog on a quiet desktop machine, six alternating sessions a rule show
no slowdown of the updates with the worker; with four adopted pets out, three
alternating sessions a rule on a shared machine detect no difference; a
hardware GPU and a phone were not compared. Two of the worker's self-checks
have failed in browser sessions, both on a machine at 80 to 100% load (one of
87 and one of 131; none of about 1,500 on quieter runs), for a reason not yet
known: a published pose differed from the native pixels in a few dozen
pixels. A pet whose self-check failed is drawn on the game's thread for a
minute, and for as long as it is out after a second failure
([its limits](../petz/engine/worker-runtime.md#pose-drawing-worker)).

Early phase-2 shutdown with an empty pet roster now passes through both Close
game and the original File > Exit menu in offline Edge. Escape/No preserves the
session; Yes completes native cleanup and CRT callbacks with no active windows,
timers, workers, owned bitmaps or automatic frames. The bounded close audit also
finishes with zero native heap/global allocations, locks and retained bytes.
A populated offline File > Exit regression also passes after 1,001 elapsed world updates and 996 pet updates across two native owners, including a natural Door save and Case readmission. Escape/No preserves the session; Yes commits a 59,264-byte native PET, verified by the independent editor and a fresh complete native reload. Native heap/global bytes, locks, stack, audio/COM/mixers, watchers, windows, display and graphics owners, timers and queued messages all reach zero. The original file remains unchanged and gameplay makes no network requests. The runner also verifies positive pet updates and stops atomically with a live writable pet; that strengthened check passes its ten-world-update baseline. This remains bounded populated-session coverage, not proof of shutdown after arbitrary gameplay.
Room and nested container inventories checkpoint during play in one atomic
browser storage generation. Main-thread and worker checks preserve stock and
player-placed Family Room toys across repeated abrupt refresh and a fresh
browser context, with actual restored pickup/release. Suitcase rows remain
available. This does not automatically save pet files or every room-specific
property; [storage behavior and recovery limits](../petz/interface/file-storage.md#room-inventory-across-browser-refresh)
and [verification](../petz/testing/rooms-general.md#room-inventory-and-persistence-checks) distinguish
those paths.

Options persist locally. Cheat Options adds supported toys to the suitcase and
provides explicit controls for live adopted pets' needs, illness, growth and
existing pregnancy timing. Pet changes use the native save workflow. The toy cheat adds every toy module of the
port's toy catalogs that the original Case accepts; it leaves out the Hermit Crab, which the Case refuses, and
modules that are thumbnails or secondary actors only (`web/petz/browser-cheat-inventory.js`). Every travel room is
in Go To without a cheat. See [Cheat Options](../petz/interface/tools-menu.md#cheat-options).
 A public-page regression imports the original saved test male cat,
admits it through the native Case/coordinator, completes 2,005 elapsed world
updates and 1,993 pet updates across two native owners, then saves through
Save pets and reloads the exact committed file in a fresh page without reimport.
A natural Door departure also commits a validated save before Case readmission.
Fresh native owners and the independent editor validate the final 59,224-byte
result, its identity, learned attitudes, relationships, opaque fields and
checksum. Gameplay runs offline; the original file is unchanged. This is bounded single-pet coverage; natural
multi-pet relationship outcomes and wider life-state persistence remain open.
A separate deterministic public-page regression verifies Save pets after unused
registry capacity retains a freed actor token. Save selection reads only the live
actor prefix; the resulting file passes native/editor checks and fresh-page
reload. This protects the save workflow after actor turnover without treating
unused capacity as live roster entries.

Broader sustained-session persistence and recovery remain incomplete. Writable
original-save synchronization and longer gameplay have separate coverage below. The writable scenario with the saved test male cat also completes
500 offline browser updates, including footprints, social navigation and Door
closing audio, followed by native save,
fresh-owner reload, disposal, allocation-failure recovery and retry.

The Petz game page at `/petz/` runs the native Application. The separate
save, script and coat inspectors are served at `/pets`, `/scripts` and
`/textures`; the game page does not load them.

The peer behaviours are connected with source-backed implementations and original-resource component tests (the
routines are in [pets with each other](../petz/pets/peers.md)):

- solo gift delivery (Goal 29), nose-pushing and hanging-object plans; hanging State 34 also passes 40 pet updates
  after selected entry, followed by compatible save, reload and teardown;
- the complete peer-event dispatcher and the departure-association rewrite, which corrects a confirmed original
  association-index corruption bug;
- flirt chase and retreat (Goals 80 and 13, Plans 75 and 14); looking at a partner (Goal 52, Plan 48), which passes
  an original-resource pairing regression with 200 updates per pet, native synchronization and compatible save and
  reload; sleeping together (Goal 87, Plan 81, its geometry helpers and turning State 23), whose manager-owned
  scenario completes 200 updates per pet, reaches State 23 and then action 446, and passes save, reload and
  teardown; circling together (Goal 16, Plan 17);
- the secondary-animation restart, which uses the native layered-action installer for both restart branches
  (regressions cover queue contents, selector advancement, repeat counts, failures and override precedence);
- the periodic relationship update at Pet `+59c`, its relationship predicates and temporary-pair writers;
- the pre-stalk entry and State 30, with a selected-entry regression of 200 updates per pet;
- the pet contact callback during pouncing, which uses the verified native holder and use behaviour.

Natural two-pet sessions on the page select these behaviours by themselves (solo gift pickup, both sides of the
flirt, the looking pair, circling to phase 5, the pre-stalk entry, pouncing contact), and a 600-second observation
completes 3,791 updates per pet without a missing handler. In none of them does a numeric peer relationship value
change, so the observation's assertion fails before its save and reload part: a relationship that changes in
natural play and survives save and reload is not verified, and neither are completed paired sleep and the selected
initiations carried through in natural play. See
[natural two-pet observation](../petz/testing/pets-together.md#natural-two-pet-observation).

Nesting Goal62, sleep-on-sprite Plan80 and ordinary sleep Goal86 have complete
source-backed bodies and component regressions. Nesting requires a live mother
and dependent child. Original-resource birth, family-file restoration and
bounded dependent-child sessions pass; broader family behavior remains open.
Genome, recursive ancestry and LnZ copying have independent ownership and
failure-path coverage. The factory omits a confirmed original discarded ancestry
allocation. Ordinary sleep and circleTogether each pass 200 original-resource
updates per pet with compatible save/readback and teardown; the circle test also
creates its reciprocal native goal. These selected components do not establish completed nesting or all
autonomous social outcomes. Birth and family persistence have separate coverage below. The original saved male dog (Scottie) also completes 200 updates per pet
through sleepwalk actions451/450/452, with compatible save/readback and teardown.
The fixture does not reach the held-object drop plan. Saved-child restoration
has component ownership/failure coverage, and the original saved female and male cats' genomes
produce gametes and an independently owned combined genome using the native
random sequence. Pregnancy creation has a source-backed coordinator with actual genetics,
ancestry and asynchronous save/rollback composition. Its default now reaches
the recovered outer appearance routine, descriptor builder and inheritance
helpers. Adult and kitten appearance mixing, pregnancy save/readback, native
birth and fresh-world family restoration pass the original-resource regressions below. Original-resource cat-fight components pass selected
attack/response, cleanup and save/reload. A separate manager-owned Goal11 run
completes 200 updates per pet but is naturally interrupted before fighting.
Natural relationship-change persistence, completed autonomous fights and
complete gift exchanges remain unverified.

Petting with the hand cursor now runs end to end in the production shared world.
The saved test male cat, admitted through the writable Case, enters StatePetting
from real held-button strokes. It plays native region cues, purrs, raises fur
fuzz, animates the hand cursor and notifies the room's other pet. Petting
rewards raise its cursor association in the saved relationship table; native
save, framing and fresh reload preserve the change. Touching region 3, 4 or 5
balls, including the tail, gives the location reaction and native cleanup.
The saved test male dog passes the same stroke observation with its own cues.
Brushing works the same way: the player takes the Family Room brush with a real
click and strokes the cat with it; petting stays at mode 2, the hand feedback
is suppressed, the brush plays its use animation, and the reward strengthens
the saved brush and cursor associations. A released stroke decays through
StateMayEndPetting to the native cleanup. Spraying works too: the player takes
the Water Spray Bottle out of the Case with a real press and releases it beside
the cat; the bottle's mist pushes event 14, the cat runs the sprayed goal
(Plan 88, State 64), and the punishment weakens its saved associations with
the interrupted goal, the bottle and the cursor. The Flea Spray, Perfume Spray
and Love Potion bottles work the same way once put in the Case: the flea spray
clears fleas and raises sickness, and the perfume and the potion raise an
adult's breeding drive; the saved biorhythms keep the changes. The Love
Potion's romance step is ported but was not reached by an observation. A
browser check pets a slot pet in the Adoption Center on the production page.
Water Spray Bottle pickup, release and the sprayed reaction also pass through
real page mouse input in both worker and main-thread runtimes. Those page
checks observe Event 14, Goal 92, Plan 88 and State 64; association persistence
is established on the production page by the saved-effects check. See
[Petting through the shared world](../petz/pets/petting-and-cursor.md#petting-through-the-shared-world).

Carrying, calling and giving a treat by hand also run with real input in the
shared world. Carrying additionally passes on the production page in both main
and worker runtimes: actual right-button pickup, cursor-held movement, release,
resumed activity and a second drop into Door State 13. The browser check keeps
the original PET unchanged; it does not establish carrying-session save/reload
or complete departure. A right press on the saved test male cat's scruff picks him up
(State 9); he hangs from the cursor while carried, and on release StateDropped
(State 10) makes him fall and land before his goals resume. Dropped by the
Door, he enters State 13 and goes out through it. A left double-click on an
empty spot plays the call sound and sends Event 0x2f; the cat records the
interaction, takes goal 28 and walks to the cursor. A treat taken from a real
Beef Treat Box and held in front of him becomes the target of his eat goal;
when it is released he pounces on it, carries it and eats it, and his fullness
rises. Pets ignore calls and held treats while their current goal's descriptor
has `+17` set. They change no saved association. Calling and the held
treat record play (PetzInfo `+30`/`+44`, `GotPlayedWith` `520630`); carrying
does only when the cursor is wiggled (Event 4, `4baa00`). The production-page
saved-effects check confirms these after Save pets and reload. See
[Carrying, calling and hand-feeding](../petz/pets/carrying-calling-feeding.md#carrying-calling-and-hand-feeding-1).

Complete autonomous behavior, player interactions, persistent life simulation,
breeding, native inventory, multi-pet behavior and mini-games remain incomplete.
The [completion plan](completion-plan.md) lists the full requirements and
integration order.

Small-screen presentation includes viewport fitting, touch mouse equivalents
(a finger held still on a pet lifts it, and Lift / right-click gives the other
right-button actions; see [the long-press checks](../petz/testing/touch-input.md#touch-long-press-on-a-pet)),
and readable Options, Profile, naming, confirmation and file-picker controls,
plus a scrollable adoption certificate with fixed action buttons.
Actual MAIN and WORKER [Profile and Rename checks](../petz/testing/mobile-layout.md#mobile-adoption-naming-and-rename)
verify filtering, cancellation, focus through resizing and native cleanup.
These browser-emulation results do not establish complete mobile adoption,
all native dialogs, or physical iPhone Safari/Android Chrome support.

Tools > Editor... (port addition) opens one of the player's pets, or a template pet the game makes with its own
adoption code, in a pet editor that fills the browser window while the game is saved and paused; Back to the game
resumes it. The chooser, the pause, save and swap, the template pet and the editor's text, bytes, history and download
pass their unit tests, the template test in a saved-pet world and the headless Edge check in both runtimes on a
development PC. The visual editor's preview is drawn in the browser from the game's own resources, so it does not
depend on the development server. Its checks ([pet editor checks](../petz/interface/pet-editor.md#checks)) pass on a
development PC: the assembly's unit test, its parity with the server's assembly on the original resources, and the
visual editor's headless Edge check in both runtimes. The view turns, pitches and rolls the pet through the game's
actor rotations, with the eyes drawn in every view; its unit tests, the drags under a pitched view on the original
resources and the headless Edge check in both runtimes pass on a development PC. Put back into the game (an edited
template adopted, one of the player's pets replaced after a trial load) is written with its tests; those tests have
not run yet. See [the pet editor](../petz/interface/pet-editor.md).

The Petz renderer reads the horizontal displacement once per fuzzed scanline when the edges and displacement use separate unshared buffers. Four test rows require four signed reads instead of eight and produce identical edge coordinates. Overlapping and shared buffers keep the original read order. The CPU pose compositor also reuses the destination pixel index it computed for the visibility check when it paints that pixel. The motion suite checks masks, occlusion and output colours. The worker transfers an exclusively owned pose readback to the presenter, avoiding a second copy of four bytes per pixel. A 200 × 200 readback saves a 160,000-byte copy. Adapter-owned and shared buffers keep their prior ownership. Producer and worker checks cover failed sends and replay. On the CPU motion-capture path, an actor whose rectangle moves without changing a pixel now updates its motion anchor without allocating the rectangle’s one-byte-per-pixel mask. A changed pixel still creates the full mask and preserves occlusion depth. An in-game FPS measurement remains open.

At 40 or 60 FPS, the Petz motion capture can clear the depth map one narrow strip per affected row. A 512-pixel-wide fixture with two sprite clips needs 352 depth-word writes, previously 15,883. The JavaScript and scalar WebAssembly checks compare the entire depth map of the next moving sprite. A bitmap that changes width between paints uses a contiguous clear. The WebGL compositor also resizes only the canvas dimension that needs to grow. A two-publication check verifies the source rectangle copied to the visible screen after width-only and height-only growth. The WebGL motion shader also needs a table of depths for sprites that moved. A fixture with highest moving depth 3 uploads four bytes, down from 256, and sends no table on a second frame with the same depths. The next frame still uploads its new sprite pixels. Context restoration and changes between short and multirow tables invalidate reuse. An injected WebGL upload error sends the frame through the canvas fallback. The WebAssembly capture also uses the painted column bounds before reading the previous depth map. Two actors next to one another previously copied 288 depth words into scratch across 24 rows. The second actor now starts with zeroed scratch and no owner reads. A third overlapping actor checks occlusion against the full map. These checks measure graphics work, without a gameplay FPS measurement.

## Native runtime coverage

Legacy download assets are preserved in the project bundle with duplicate
identity checks and recorded numeric ID conflicts. Nine clothing definitions
and 1,834 legacy animation frames have decoder coverage. All 1,658 toy frames
also pass conversion, native named playback and resource cleanup. All 187
stock garments and the nine earlier-game garments are published and wearable
through the Salon's closet in both runtimes. Menorah, the Easter pair, Dogbed, Roach Motel and Feeder are published
after real Case acquisition, original animation, source-defined refresh behavior
and strict Close pass in both browser runtimes. All twelve toys are required completion
items, with five native numeric-ID collisions recorded in the
[toy checklist](../petz/world/toy-families.md#earlier-game-toys). Roach Motel is preserved as a distinct
variant because its original artwork and update interval differ from Bug Barn.
See [legacy asset loading](../setup/assets-and-running.md#additional-legacy-clothing-and-toys).

Original-resource tests exercise shared actor construction, breed-specific
startup, personality and relationships, scene references, native update phases,
script execution, rendering and audio.

- Complete initialized-Alley teardown passes with active and inactive shells.
  Private actor resources are freed, global allocations/locks and resource leases
  return to zero, and every surviving allocation is reachable from shared world
  owners. Roster admission of the original saved test male cat through the native timer and selection,
  native initialization failure cleanup,
  successful retry and disposal now pass while retaining saved identity and
  relationship owners. The separate public-page test now verifies bounded native
  admission, durable save and readmission after an actual page reload.
- The saved test male cat also completes 55 shared Family Room updates alongside Alley,
  with real rendering/audio phases, saved-owner retention and full actor disposal.
  The same fixture passes offline Edge with a real running AudioContext and no
  gameplay network requests.
  Two-pet social event and walking checks run; specialized peer reactions have
  component coverage, while complete downstream social behaviors remain open. Separately, writable Case menu admission passes ten live updates,
  native synchronization into a new compatible PET buffer, fresh-owner reload,
  disposal, failure cleanup and retry in Node and offline Edge. Existing editor
  inspectors independently validate its header, payload checksum, appearance,
  behavior and associations. The writable continuation now reaches 500 offline
  browser updates. Public-page save/reload also passes the 2,000-world-update target; broader
  main-page gameplay and complete life-state persistence remain under integration.
- All 32 original breed factories have source-backed construction and startup
  dispatch. The Alley Cat integration fixture loads original model, texture,
  script and sound resources.
- The pet/world browser regression completes 200 simulation ticks, including
  entrance movement, layered playback, Pause-goal execution, autonomous
  selection, later locomotion and vocalization. With networking disabled after
  initialization, it publishes 191 Canvas updates and plays three original
  sounds through Web Audio without gameplay requests to the server.
- All three Adoption Center modes complete room transition, foreground rendering
  and 20 top-level game updates. Tests cover the original starter toys, controls,
  text, 320 weather particles, ambient audio and admission timer reset with an
  empty adopted-pet roster. The pet remains outside the active Adoption Area.
  Exact mode-2 production-page inventory, persistent Adpt/Door ownership,
  temporary post retirement/re-entry, real Star pickup/drop, refresh and
  zero-owner Close also pass both runtimes. Live/committed/restored toy values
  match, with Bone's original fresh-orientation projection verified explicitly
  ([inventory checks](../petz/testing/adoption-and-pet-files.md#adoption-center-inventory-and-refresh)).
  Same-mode Catz and Dogz inventory/re-entry/refresh also pass both runtimes
  with exact two-toy stock, committed rows, OnceOnly markers and zero-owner
  Close. Both Dogz samples take the verified unequal-frame projection branch;
  equality-branch coverage and installation upgrades are not claimed.
  Sustained candidate interactions remain separate.
  The later timed butterfly admission is implemented. A controlled original-resource
  test covers selector-1 loading, actual scene admission, 20 native Host updates
  and explicit actor/film destruction; an unforced public spawn remains unverified.
- Adoption works end to end on the production page: Pick A Pet's original breed
  menu, the pet's arrival through the Door, strays walking in on their own, Adopt
  Now, the original naming dialog (with its typing filter and duplicate-name
  check) and pledge dialog, the durable Adopted Petz save and the move to the
  Family Room with the pet in the Case. Pets of the five clothed breeds now
  put on their sweater or bow in the shared heap and keep it in the save; the
  browser check adopts each of them and a steered stray. Limits: the pledge's
  fonts and text are a Canvas presentation. The Petz
  Care Alert (from the fourth adoption) and the occupied-slot "Name Tag In Use"
  message (dialog 176) run on the production page; the empty-slot message is
  covered by component tests only. See
  [Adoption workflow](../petz/pets/adoption.md#adoption-workflow).
- Scene travel works on the production page: Go To (the Adoption Center's
  button and the Case's) opens the original Go To menu with the current scene
  disabled, and Family Room, Back Yard, Kitchen, Arabia and Adoption Center
  travel both ways, as do the Case slot buttons with no adopted pets. The Kitchen's
  cabinets, sink, windows and first-visit bowls are built; Family Room pets
  travel with the player, and cabinet, tap and window controls work with real input. Complete native Host loading
  restores the seven cabinet stock actors and saved fixture state across
  same-session exit/re-entry in both runtimes; original nearest-cell placement
  and transient ID collision repair are preserved. Normal Close releases all
  tracked owners, and a fresh page restores the combined-mode stock in both
  runtimes. Native startup rewrites cabinet x positions; a changed Sink ID
  defaults its tap off while retaining the old option key. Separate Catz/Dogz
  installation profiles also pass abrupt single-species-to-Both-to-Both reloads
  in both runtimes: exact complementary stock, Lairs, OnceOnly markers, committed
  saved rows, native projection/cabinet placement and zero-owner final Close.
  No native gameplay state or RNG is assigned. Arbitrary nested
  contents remain unverified (see
  [saved Host contents](../petz/world/kitchen.md#restoring-saved-host-contents)). Arabia's
  vase lids, street sounds, first-visit help
  and its themed toys (Olive Treat Dish, Blue Tasselled Pillow, Genie Lamp,
  Snake Basket and Nest Bed, the EXE Sprite_Bask basket) are built, and scene
  host characters are ported: a dressed host (Jones or the Siamese host)
  arrives and is removed when you leave; the rare gem a host may carry (the
  six Sprite_Shel gem modules) is built too (see
  [Arabia](../petz/world/arabia.md#arabia-1) and
  [Scene host characters](../petz/world/hosts.md#scene-host-characters-1)). The vase
  mini-game, Scarab Crunch, is built: pressing the vases with one pet starts
  it, moving the cursor over each escaping scarab (or the pet walking into it)
  catches it, six catches win a prize and a miss loses, and the pet's Scarab
  Crunch wins and games played are saved with it (see
  [Scarab Crunch](../petz/world/mini-games.md#scarab-crunch-arabias-vases)). Its art
  packet is in the published bundle. The Back Yard is built: its blinds (the EXE
  Sprite_Prop), leaves, ambient sounds, the DistantDog stimulus and goal and
  the patch gate (see [The Back Yard](../petz/world/back-yard-and-asian-temple.md#the-back-yard)), and
  its garden: the first visit's Watering Can, the seed packs and Flowers with
  its butterflies (see [The garden toys in the port](../petz/world/toys-in-the-port.md#the-garden-toys-in-the-port)).
  Published main/worker mode-2 exact Back Yard inventory, re-entry, stock refresh
  and zero-owner Close checks pass; restored Stick bounds follow original fresh
  3D initialization ([evidence](../petz/testing/rooms-back-yard-and-asian-temple.md#back-yard-inventory-and-refresh)).
  A controlled WORKER Hole check also passes real digging, exact Hole-plus-stock
  save matching, abrupt refresh, selected re-digging and zero-owner Close after
  repairing the missing Pet Dirt-reference unlink route. Public Case/pet placement
  and explicit native target/goal selection are fixture setup; natural discovery
  remains unverified. MAIN stopped at its mouse-pickup setup before selection
  ([scope and evidence](../petz/testing/rooms-back-yard-and-asian-temple.md#controlled-hole-digging-refresh-and-dirt-reference-cleanup)).
  Fresh Catz/Dogz entry and same-installation refresh also pass both runtimes:
  Watering Can in both, Stick only Dogz, two Lairs only Catz, exact saved fields
  and zero-owner Close. Optional natural-event cycles and player-added contents remain separate.
  Its castle host (a plain
  pig or bunny that the original never shows) appears with the pigs and
  bunnies switch on. AsianTemple is built: its
  Sleeping Monkey, Snow and Rain weather sprites, the day-to-cloudy
  transition, the chimes and its first-visit Bacon Treat Box (see
  [AsianTemple](../petz/world/back-yard-and-asian-temple.md#asiantemple)). Its published main/worker exact
  inventory, re-entry, abrupt-refresh Box state and zero-owner Close checks pass
  ([evidence](../petz/testing/rooms-back-yard-and-asian-temple.md#asiantemple-inventory-and-refresh)); weather transitions
  remain unobserved. Its monkey mini-game, the
  obstacle course, is built: pressing the monkey with one pet shows four
  obstacle buttons (bridge, slalom poles, pause table, hoop); the pet must
  cross the bridge, weave between the poles, stay 15 seconds on the table and
  jump through a Gold Hoop, and four passes win a prize (see
  [the obstacle course](../petz/world/mini-games.md#the-obstacle-course-asiantemples-monkey)).
  Bounded guided WORKER and MAIN runs observe the pet's native jump through
  the held Hoop and the win, with the other three obstacles guided by public input.
  Saved and freshly reloaded statistics match; both native Close snapshots
  have zero tracked owners ([course checks](../petz/testing/mini-games-and-hosts.md#the-obstacle-course)).
  This does not establish an unassisted win or resolve the intermittent
  admission/travel disappearance report. The Fantasy
  Castle is built: its sleeping knight, the spell book
  and the themed Unicorn (see [Fantasy Castle](../petz/world/fantasy-castle-and-haunted-mansion.md#fantasy-castle));
  its other themed toy, the Cat Night Light, is built too (it never lights in
  the castle, which has no outlet region); its knight
  mini-game, Mr Knight, is built: pressing the knight with one pet starts a
  best-of-three rock-paper-scissors game played with the Rock, Paper and
  Scissors buttons; two round wins earn a prize, and the pet's Mr Knight wins
  and games played are saved with it (see
  [Mr Knight](../petz/world/mini-games.md#mr-knight-the-fantasy-castles-rock-paper-scissors-game)). The
  Beach is built: its clouds, plane and Ocean Wave (which washes toys up and
  carries some off), its sounds, the themed Beach Ball, Fish Bone or Stick and
  the four shells, the Hermit Crab (the EXE `Sprite_Crab`) and the Red Boomerang
  (see [The Beach](../petz/world/beach-and-south-seas.md#the-beach)); a thrown boomerang and a
  walking crab are covered by unit tests but not yet observed on screen. South
  Seas is built: its pirate ship, sounds, MaybeMakeHole (which never digs, as in
  the original), its dressed Bulldog and Tabby hosts with their goal and gift
  draws, and all eighteen themed toy factories, including all feathers,
  flying bugs, message bottles, Pirate Flag and Treasure Chest (see
  [South Seas](../petz/world/beach-and-south-seas.md#south-seas)). The Chest passes controlled-theme
  public latch opening/closing and retirement/re-entry in both runtimes.
  Separate original-resource cat/dog tests pass real mouse containment, loaded
  carrying, Case refusal, reopening and 100 updates, followed by explicit
  native retirement of the Chest and child. Natural pet use remains unverified.
  The Haunted Mansion is built: MrBonez,
  the eyes, the bat, the clock with its hands, pendulum and drawer, its sounds,
  the first-visit toys and the hourly toy (see
  [The Haunted Mansion](../petz/world/fantasy-castle-and-haunted-mansion.md#the-haunted-mansion)), with the
  Haunted Box and its ghosts (see
  [The Haunted Box](../petz/world/mini-games.md#the-haunted-box)); its hourly toy
  builds every listed module (all 57 file-backed names, checked over the
  original resources). Empty-roster Catz/Dogz installation upgrades to Both,
  followed by an unchanged-Both refresh, pass main and worker with exact
  stock, saved fields, original ID-collision handling and zero-owner Close
  ([upgrade checks](../petz/testing/rooms-castle-and-haunted-mansion.md#haunted-mansion-species-upgrades)); these are
  test-only resource installations, not a mode toggle or populated gameplay
  acceptance. Its Simon game, Mr
  Bonez, is built: pressing Mr Bonez with one pet shows a growing sequence of
  coloured tiles, the pet carried onto each colour in turn enters it, four
  correct rounds win a prize and a mistake loses, and the pet's Mr Bonez wins
  and games played are saved with it (see
  [Mr Bonez](../petz/world/mini-games.md#mr-bonez-the-haunted-mansions-simon-game)). The Salon is built: its windows, weather,
  day-to-cloudy transition, shower and the clothes closet with its scroll
  buttons (see [The Salon](../petz/world/salon-and-clothes-closet.md#the-salon)); the closet lists all
  189 offered garments; all its garments, the flat ones (sweaters, shirt and
  pants) and the 3D hats, beard, knife and bow (`Sprite_Clot_More`), can be
  taken, put on a pet, saved, taken off and thrown back, and a breed's own bow
  can be clicked off (see
  [The clothes closet](../petz/world/salon-and-clothes-closet.md#the-clothes-closet)); its Wood Cat
  Brush, Sponge and Towel are built. Both runtimes verify exactly 14 room-specific
  actors, twelve temporary replacements on re-entry, the persistent closet,
  one brush and the real shower on/off cycle in mode 2. Separate fresh Catz/Dogz
  entry/refresh checks pass with one/no persistent brush and zero-owner Close.
  Installation upgrades, weather transitions and player-added contents remain gaps.
  All travel scenes of the original are in the application bundle, with the Snow Scene, the Circus and the Wild
  West described in their own entries ([room contents](../petz/world/room-contents.md)). Leaving the Adoption Center removes
  its waiting pets; Family Room pets stay home during a visit and are back on
  return. The Desktop row is always disabled (Desktop mode is not available
  in the browser port). The Editor row opens the original initial page in both
  runtimes; its Advanced menu opens and dismisses, and 22 further ordinary
  updates pass. The Editor's later file, object, picture and sound workflows have their own checks
  ([Playscene Editor checks](../petz/testing/playscene-editor.md)). A saved playscene leaves the port as its original
  `.env` file in the player backup ([backing up and restoring](../interface/backup-and-restore.md#backing-up-and-restoring))
  and in [Files for Petz 4](../petz/interface/file-storage.md#files-for-petz-4); both have component tests
  (`tests/petz/browser-player-backup.test.mjs`, `tests/petz/browser-export-target.test.mjs`).
  The More Scenes overflow lists are implemented, and the two web rows (www.petz.com, Petz Publisher) run the
  original commands, which end in the original error box because a browser has no program to start
  (`native-shell-launch-commands.js`); area icons are not drawn in the popup rows. See
  [Scene travel (Go To)](../petz/world/scene-travel.md#scene-travel-go-to-1).
- The Options menu works on the production page in both runtimes.
  - **General Options** opens the original dialog 128. It stores the original
    options and applies them where the game reads them: sound, environment
    sounds, the front-window rule, mouse holes, on-screen tips, the door lock,
    weather and day/night.
  - **Not yet available in General Options:**
    - The Startup shortcut needs Windows, so it does nothing in a browser.
      Help opens the help viewer behind the dialog.
    - Startup in Desktop Mode is shown disabled, and a stored "on" starts in
      the normal scene. Desktop mode is not available in the browser port.
  - **Screen Saver Options** ends in its original error message, because a
    browser has no Windows display settings.
  - **Cleanup** puts toys back into the Case.

  See [Options: General Options](../petz/interface/options-windows.md#options-general-options),
  [Options: Screen Saver Options](../petz/interface/options-windows.md#options-screen-saver-options) and
  [Options: Cleanup](../petz/interface/options-windows.md#options-cleanup).
- **Petz Photo** works on the production page in both runtimes: the small
  Case’s camera button and the default Space shortcut take a photo and open
  the Petz Photo dialog. Background, Toyz and Transparent control what appears
  in the photo. The browser saves each capture as lossless JPEG XL and includes
  it in player backups. Numbering continues after a reload. Gallery opens the
  Picture Gallery, where the player chooses a download format. See
  [JPEG XL photos](../formats/jpeg-xl-pictures.md#jpeg-xl-photos) for storage and export details. The
  Postcards dialog (225) lays the photo over one of the four postcard pictures
  or a browsed .bmp, moves it and saves the postcard the same way. See
  [Petz Photo](../petz/interface/petz-photo.md#petz-photo-in-the-port) and
  [Postcards dialog 225](../petz/interface/petz-photo.md#postcards-dialog-225).
Rebuilding a stored PNG writes each compressed chunk directly into the downloadable file. Tests compare the complete file bytes for single and split chunks. When the gallery converts a transparent JPEG XL photo to PNG, it can write the decoded pixels directly into PNG rows. In a 37 × 17 fixture this removed three intermediate allocations totalling 4,474 bytes. The download retained the previous writer’s bytes, including the colours of transparent pixels. The gallery and picture picker also decode a PNG with one ordinary image-data chunk directly from the input. Tests cover split chunks, shared input, exact pixels, and rejection of invalid files. Device timing remains unmeasured.

- **File > Picture Gallery...** (port addition) shows the stored photos,
  postcards and frame pictures in a grid that is searched, filtered (kind,
  favorites, room) and sorted, with multi-selection, names, favorites, a
  details panel, a viewer with zoom and a slideshow; it downloads (one, several
  or all, as JPEG XL, PNG, BMP or GIF), deletes, takes the player's own BMP and
  PNG files, and puts a picture in a picture frame of the room, in both
  runtimes and at phone size; an alternate press on the Case's camera, the Petz
  Photo dialog's Gallery button and Select a Picture open it too. See [File > Picture Gallery](../interface/picture-gallery.md).
- The Help menu works on the production page in both runtimes. See
  [Help menu](../petz/interface/help-and-profile.md#help-menu).
  - **About** and **About Area** open the original dialogs. About Area reads
    each scene's original description. The Editor's text body has source and
    component coverage, including custom-scene author and description text.
    Public Editor entry passes for the initial page and Advanced menu;
    separate save/open/object/media checks cover selected later workflows
    ([Editor testing](../testing/README.md)). The Editor About dialog remains a separate
    acceptance claim. Fresh-owner inventory, real Go To exit/re-entry, refresh
    and active-Editor public Close now pass in both runtimes, including temporary
    retirement, retained Lair/Icons, seven empty vectors, one timer listener and
    zero measured owners after Close. The check corrected port exit and graphics
    dispatch omissions; it does not extend custom-file editing acceptance.
  - **How To Order** and **Startup Screens** run the original Intro pages.
    This deployment hides both.
  - **Help** opens a help window that stands in for WinHelp, with the
    installation's Petz5.hlp and Petz5.cnt converted at import time: the
    contents, the index, Find (full-text search over every topic, the port's
    page included, with its word list built on first use), the topics with
    their fonts and bullet pictures, jumps, the web links, Back, the browse
    buttons and Print (Options > Print Topic... and the Help Topics dialog's
    Print... for a topic or a book, through the browser's print). Help opens
    on the Help Topics dialog alone, on the tab used last, as WinHelp 4 opens
    a help file that has a contents file. That first view and the Find
    layout are taken from WinHelp documentation and have not been compared
    with WinHelp itself.
- Populated-roster component tests cover candidate filtering, preference,
  priority and random selection, already-loaded actor suppression, native
  loading coordination and reference transfer. Original-save tests construct
  native owners and fully deserialize the non-pregnant test male cat's file, including
  Genome, learned attitudes, relationships, identity and its saved picture.
  Reserializing those owners reproduces the saved payload and both checksums.
  The native file scanner loads that original save through a read-only file
  namespace into the shared roster, including filename/ancestry assignment,
  normalization, vector sizing and reference ownership. Dedicated original-resource
  tests now admit the test male cat through the live coordinator and run 55 shared Family
  Room updates. The public Application also imports and admits that male cat from its
  durable roster, saves it and admits the same committed file after page reload.
  Pregnancy/offspring deserialization and restored family sessions have the
  original-resource coverage below. Synthetic Petz II files also pass validation,
  payload conversion and whole-file loading. An original-resource Calico fixture
  additionally completes breed refresh, portrait generation, native saving,
  fresh readback of the 59,341-byte committed file and normal Case admission.
  Authentic legacy-save appearance and durable browser import remain unverified.
  Broader roster reconciliation
  and session recovery remain incomplete.
- Behavior components include native request/enumeration/selection coordinators,
  trait and relationship scoring, target readiness, food selection and candidate
  filters for all 107 original goal descriptors. Remaining target-class
  dependencies, action/plan execution and persistent effects are explicit
  integration boundaries. Goal execution is connected for all 107 descriptor
  tables, including 55 bodies recovered ahead of observation (three batches
  plus TrainTricks). The Pet trick choice/learning bodies (`+894`/`+898`/`+89c`/`+8a0`),
  State 38 and all six trick Plans (99–102, 104, 105) are dispatched, and the
  player's shaken-cursor gesture (`4baa96`) opens training sessions natively.
  EventTreat (`5035a0`) inserts TrainTricks when a treat is taken into the
  hand. Real-input sessions train the saved test male dog and the saved test
  male cat: trick, penalty, dropped and hand-fed rewards, and the learned table
  across save and reload. Not counted: whether every plan the batch goals can select has an executor. The port has
  85 plan modules (`web/petz/native-plan-*.js`, some with several plans), and [plans](../petz/pets/plans.md) describes the
  dispatched ones. Natural mating reached four goals whose executors were missing and were then connected: CatNap
  (`5be358`, `538cf0`), SnubSprite (`5be8f8`, `54ca50`), ChewOnSprite (`5be31c`, `53ab90`) and ChaseSprite
  (`5be330`, `53a420`).
- Family Room resources, Area construction and initialization coordination are
  source-backed. Both original Lair actors initialize in the shared world with
  real Filmstrip data and balanced resource leases. All five background actors
  load their original sprites, sounds and settings in the shared world. The
  six starter-toy module factories construct their native owners; the picture
  frame completes initialization with its original sprites, sounds, settings
  and rendered fallback picture. Feeding toys built so far: the seven food and
  water bowls, all eleven treat boxes with their treats, the Cheese with its
  crumbs, and the three mugs. A pet suckles from the Milk Bottle held in the
  player's hand (Plan 94, State 67), and a cat keeps drinking from a released
  bottle in State 68; both were observed through real mouse input.
  Chew toys built so far: the Chewy Sneaker, Leprechaun and Wool Chew Doll,
  the Scarecrow Ragdoll and Unicorn with their own module bodies, and the
  Catz, Dogz and Parrot Plush. The plush modules register their own goal,
  plan and (Catz) state with the behavior registries, and their goal loads
  the module's SCP actions into the pet through the toy's `+1ec`; see
  [the plush toys](../petz/world/toys-in-the-port.md#the-plush-toys). A live Family Room observation
  (plush placed through the Case) shows the scan and event 13, the goal, the
  script load, the walk towards the plush and the later unload for the test
  male cat and dog; the downloaded actions' playback (plan phase 12) has not
  been reached yet, and only a pet that already knows the plush answers it.
  An opt-in toy soak places each batch of built toys through the Case and
  runs the built test cat pair, or the dog pair, for 2,000 ordinary updates.
  In its runs with the saved test pairs, before it built its pets, it found and fixed boundaries where pet-side callers routed toy slots only
  for already checked kinds (chase, pickup, attachment, State 1, shift and
  held-toy drawing), the ball direction constant, the Case slider frame, the
  Auto-Rolling Ball's destructor and carried alignment, the eat filter's
  food check and a toy in a goal row; see
  [the toy soak](../petz/world/toys.md#toy-soak-pets-playing-with-the-built-toys). Pets
  investigated, pushed, batted and carried toys, a dog gave a bone as a gift
  and both dogs played fetch with the Auto-Rolling Ball; no pet tugged a toy
  in these windows. State 1's event 6 now also covers another pet as the
  target: it resets a newborn peer, or nudges any peer the pet is not a child
  to (goal 65), and then ends the action. Unit tests cover State 1's held-toy
  `+2a8`/`+274` routes and the carried Auto-Rolling Ball's AlignToPet. A
  real-input test drags the Case slider in 4-pixel steps across every scroll
  row. A pet in front of the Case can release the knob mid-drag, as in the
  original. A pet that lets go of a spray bottle sprays it, also as in the
  original (see [quirks](../petz/world/bugs/original/a-pet-that-lets-go-of-a-spray-bottle-sprays-it.md)).
  The cat food batch now runs 2,000 updates, and the cat ball and dog spray
  batches 4,000. These runs fixed the Host cast for a sprite being destroyed,
  State 18's `+274` on a picked-up ball, and the script transition command
  `2e`.
  Integrated room construction loads the
  suitcase catalog, starter toys and ledges in all three modes: six/four/eight
  room actors, including two/zero/two Lairs. The original room transition
  restores the pet, places the suitcase and initializes the background actors,
  producing fourteen/twelve/sixteen active scene children. All three modes
  complete construction, transition and 20 full world updates in Edge with
  networking disabled after resource loading. The restored pet advances on
  every update, its delay expires and
  the native renderer publishes the original room into a 640x480 Canvas.
  A separate original-resource interaction fixture completes pillow pickup and
  release in Node and offline Edge in all three modes, including the original
  Pillow drop-target callback. Held dragging and immediate throwing also pass
  all three modes: two world updates move the held pillow with the cursor,
  and release computes speed 50 and queues pet event 5. These checks exercise
  native input, reference ownership, Canvas and Web Audio, with balanced
  temporary storage and no gameplay requests. The sustained throw check also
  passes in Node and offline Edge in all three modes: a real mouse lift and
  release is followed by 20 production world updates, including airborne
  motion, landing, rolling and at least three final updates at zero speed.
  All room actors use the recovered physics coordinator, Area motion and
  surface-map sampling. Native ScriptSprite clone/restore supports alignment
  prediction with both snapshot modes, shared stacks and retained resources.
  Original Brush carrying passes in all three modes in Node and offline Edge:
  Plan 64 phase 4 enters State 18, the script attaches the toy at update 6,
  three held updates preserve attachment, movement follows the pet exactly,
  and native drop restores Area membership before a post-drop render.
  Mode 1 also completes the Plan 64 approach from phase 0 through states
  3, 4 and 18 in Node and offline Edge, with actual attachment and release.
  Longer Node runs complete 1,000/600/1,000 updates in modes 0/1/2. Offline Edge
  completes 1,000/200/1,000 updates, with 2,303/501/2,878 Canvas publications,
  native audio playback and no gameplay requests.
  Longer autonomous room behavior remains under integration testing;
  the all-mode browser baseline is 20 updates.
- Suitcase construction and skin loading use the original storage and resource
  ownership. Decoding the 47 generated skin frames reproduces the original BMP
  pixels exactly. Original startup initializes the suitcase and Door, loads
  the seven cat, six dog or eight combined default toy thumbnails, and persists
  its settings in browser storage. Large settings use the original auxiliary
  file path through a browser storage adapter. The original populated suitcase
  renders its skin, labels, catalog thumbnails and Door into owned destination
  pixels. Suitcase inventory placement works for built toys. The player can
  drag Tennis Ball, Jingle Ball, the Auto-Rolling Ball or a remembered bowl,
  treat box or other built toy out of the open Case into the room. Bone,
  Stick, Milk Bottle and Tug Toy can be picked up, carried, dropped and thrown
  through EdibleSprite's own pickup and release. The Auto-Rolling Ball rolls by
  itself, bounces off the playpen, kicks toys and gives pets goals 65 and 92.
  Dropping a held toy on the inventory returns it, and a new toy is
  remembered in the Case options. The Daisy and Tulip Seeds rows build seed
  boxes: a seed dropped on the Back Yard lawn roots, grows (faster when
  watered with the Watering Can) and blooms, and a watered cat is sprayed.
  The Music Box comes out of the Case, opens and plays its Songz WAVs when
  its lid and button are clicked, and in a live run the cat took its goal,
  loaded its downloaded actions and played one beside it (see
  [the Music Box in the port](../petz/world/toys-in-the-port.md#the-music-box-in-the-port)). The mouse
  wheel over the open Case inventory scrolls it (port addition). See
  [Suitcase toy inventory](../petz/interface/rehoming-and-sharing.md#suitcase-toy-inventory). Other
  application workflows remain incomplete.
- Full Shell startup `4795c0` passes in all three modes against a bounded
  original catalog: eight suitcase toys, Family Room, Adoption Center, Alley Cat
  and Dalmatian. The checks include the six general/sound modules, original
  menu bitmaps and labels, options, catalog parsing/sorting, an empty adopted-pet
  registry and teardown. Original application icons, shared cursor ownership,
  class registration and hidden-window creation compose with the native window
  procedure and message dispatcher in Edge. The visible main-window coordinator
  also passes in Edge with the original File/Options/Web/Help menu, title and
  consistent client geometry. Interface construction creates the original
  brushes, checker bitmap and resource bitmap. The splash coordinator also
  passes in Edge with the original dialog, mode-specific bitmap, quote/progress
  painting and balanced cleanup. Graphics startup composes the original cursor,
  display, surface, renderer and math/RNG setup. The application initializer has
  complete outer ordering. All five Mouse/Cockroach actors initialize from
  original model, script, state-name and sound resources with actual Utility
  sprites and scene registration. Oberon startup composes its utility actors,
  scene loading, Screensaver/Fullscreen scenes, catalog, Goto menu and saved
  scene selection. The Editor constructor, export factory and initialization
  have shared-memory component coverage, including original resource identity,
  icon caching, Lair ownership and native exception cleanup. Goto menu tests
  cover original menu 122, bitmap lookup, rebuilding and catalog limits.
  The combined offline browser startup now completes Case, Hart, Cursor,
  Banner, Family Room, Adoption and Editor initialization. Six scenes and
  21 actors exist before entry; Family Room entry then creates its background
  actors, moves the Case, restores the empty saved-object vectors and begins
  distribution. The latest combined run reaches 41 actors and 23 mixers,
  completing Mouse idle entry through original gaze, stored-action playback,
  candidate selection, frame constraints and UtilitySprite target movement.
  World initialization then saves each eligible Host and handles the absent
  MMouse device through the original failed-open path. The combined first-run
  Intro completes pages 2006 and 2007 through real dialog clicks in offline Edge.
  Main-window painting updates the actual dirty region, and the current Area
  restores its saved window state before Application returns phase 2 with
  zero native stack frames and no remaining Intro dialogs, controls or paints. Milk and Bone script resets
  use their own original LnZ and stack storage through shared-world routing.
  Original common Goto icon BMPs are separately hash-verified and loaded
  without changing PE resource identities. This bounded empty-save
  startup has six live directory watchers with no failed threads and makes no
  post-load network requests. It does not establish populated-save startup,
  gameplay or complete teardown.
  The Editor sound-list final-line overread is bounded as documented in the
  [original bug-fix record](../petz/original-game/README.md#bugs-of-the-original-game). Registration has component coverage. The full first-run Intro
  sequence passes separately in offline Edge with original artwork, nested
  dialog clicks, keyboard completion and balanced ownership. Async startup
  retains native state while awaiting dialog results. The combined initializer
  now completes; production game-loop and application teardown integration
  remain separate milestones.

These checks establish bounded runtime compositions. They do not establish
complete gameplay, application timer ownership, populated-save admission or
original-game visual parity. Test procedures and coverage are documented in
[Testing](../testing/README.md).

## Research inspector rendering

The `/pets`, `/scripts` and `/textures` inspectors use their own renderer
(`web/petz/renderer.js`), separate from the native runtime. The coat inspector
exposes additional opt-in anatomy and texture paths.

Inspector breed rendering is approximate. Added ear/body geometry uses fixed XYZ
attachments rather than recovered animated local axes. Full textures, fuzz,
paintballs, proportions, Project Ball behavior, random LnZ variation, outline
rules and original drawing order are not integrated into that renderer.
Some breeds therefore differ substantially from the original game.

Nonzero add groups remain hidden because their activation behavior is unresolved.
Optional size-reference offsets use static base-ball sizes. Negative size markers,
including the Dogz tongue marker, remain zero-sized. The optional Linez draw-after
flag is interpreted; the ninth-field outline mode requires the native surface
preview. Other extra fields remain uninterpreted. Model responses expose these
limitations to the inspector.

## Compatibility and evidence

The target remains original `.pet`, `.dog` and `.cat` compatibility and complete
Petz 5 gameplay. Resource decoding, component implementation and integrated-game
parity are distinct validation levels. Breed and scene DLL resources alone do
not reproduce the behavior of their original executable code.

### Bounded public two-pet persistence

The actual native page now passes a two-pet regression using two original saves: the test male cat (3004) and a saved female cat (3001). Both enter through the public import/Case flow, retain simultaneous writable Case ownership and complete 31 native updates each. Public Save pets commits both files; independent Editor checks and fresh native deserialization/retirement verify them. A second page startup, without reimport, re-admits both and verifies exact durable bytes. Automatic storage, display leases, timers and queues are balanced; no gameplay requests occur and both original files remain unchanged. This is bounded coexistence and persistence evidence, not proof of naturally completed social interactions or all multi-pet behavior.

### Offspring coordinator boundary

The recovered DoLnzMate coordinator is the default outer appearance path and
composes actual phenotype, kitten, Quick and LnZ ownership through both passes.
Focused integration passes 60 tests and 18 original-source/import checks.
Native exception cleanup includes real LnZ references and the distinct Quick
unwind destructor. Reset, trait mixing and geometry/texture/fur/paint children are connected.
Selected original-resource appearance composition passes; natural conception is verified in the
original-resource fixtures and, for one dog pair, on the page, and natural birth on the page is not (see
[appearance composition and diagnostic limits](#appearance-composition-and-diagnostic-limits)).

### Natural relationship diagnostic boundary

A diagnostic two-pet session on the page reaches tick 1,521 (2,956 completed pet updates) before an unfinished
action-state call, State 1's Pet `+47c` route. Its recorded notifications include 14 empty-target exits and two
rejected optional gates; neither notification with a target names the other pet, and no peer relationship value
changes. Four errors of the collector make the trace incomplete: the collector read pet-only fields of smaller
actors, which it now filters out, and it keeps bounded details of any later error. State 1's infant predicate and
licking tail have reviewed component coverage. A later diagnostic for the licking path last reports tick 2,616
before the browser probing stalls; the cause is unresolved, and it gives no final relationship trace and no save
and reload result (bounded probing and periodic trace checkpoints keep the partial evidence of such a failure). No
session so far has recorded a numeric relationship change (see
[natural two-pet observation](../petz/testing/pets-together.md#natural-two-pet-observation)); an uninstrumented natural
session in which a relationship changes and survives save and reload is still required.

### Appearance composition and diagnostic limits

What is connected and verified of offspring appearance, mating, pregnancy, birth and the family's later life. The
routines are described in [breeding and litters](../petz/pets/breeding-and-litters.md) and the checks in
[breeding and family checks](../petz/testing/breeding-and-family.md); what remains is listed in the
[completion plan](completion-plan.md#appearance-composition-and-diagnostic-limits). Three kinds of evidence are
kept apart below: a *selected* step is entered by the test (it verifies what the step does, not that pets choose
it), a *natural* one is reached by pets left to ordinary updates, and each is either an original-resource fixture
in Node or the public page in a browser.

**Appearance mixing.** Ball and line copying, geometry, whiskers, texture lookup, fur colour and width inheritance
and paint-group copying are connected through the recovered XSex dispatcher, with appearance ownership, offset
inheritance, tongue colour, clothing and the trait coordinator. Spot generation is verified. Selected
original-resource appearance composition for the test male cat passes through all default mixing children: adult
and kitten each contain 67+25 balls with valid textures, independent owners, unchanged source data and exact
temporary retirement.

**Port finishes on a mixed result.** Two port finishes run on a `MixTraits` result, each only for its own pair with
its switch on: the pig's coat pass and the bunny's
([Bunny coats](../petz/pets/pigs-and-bunnies.md#bunny-coats-port-addition)), which lays a kit's coat on by body
area from the ancestors the routine drew. The bunny's Node tests passed in local focused runs; its
browser check has no recorded run; see [testing](../petz/testing/pigs-and-bunnies.md#bunny-coats). Every other pair's
result is the original's.

**Mating, conception and pregnancy (selected).** Goal 56, Plan 52 and State 72 are connected to the mating
consumer. Composed tests retain the plan, state and mating frames across a pending save, then resume once; world
traversal defers later actors and frame publication until completion. Pregnancy payload serialization, readback
and teardown have component coverage, including independent owners and full-PetzInfo checksums. The pregnancy
coordinator's maturity gate (Pet `+48c`, `4cfe40` → `4db340`) needs age trait row 8 to be at least 30; the saved
test male cat is 27, so the original game would refuse him too, and the fixtures launch one day after the saved
session, where the native launch-day normalization ages him to 33 without any biological field being overridden.
Two authentic saved parents complete selected conception and a durable pregnancy save and readback: the test male
and female cats produce two offspring through the actual mating and mixed-appearance paths; the 93,724-byte save is
written and read from disk; independent parsing verifies all four adult and kitten appearance definitions, and
native deserialization retains separate owners. Parent save-on-retirement, pregnancy cleanup, full fixture teardown
and unchanged original files pass. The generated pregnancy also restores in a separate native world through actual
catalog loading and Case admission, retaining both unborn appearances and the conception timestamp, followed by
parent save-on-retirement and cleanup.

**Natural mating in the original-resource fixtures**
(`tests/petz/native-pet-natural-mating-original.test.mjs`; only platform time advances, and no goal, plan,
relationship or trait is assigned; see
[the accepted trajectories and limits](../petz/testing/breeding-and-family.md#natural-mating-observations-cat-and-dog-pairs)).
The results below were recorded with saved pairs, before the fix of the partner relationship requirement. The test now
builds its pairs, which must court first ([courtship](../petz/testing/breeding-and-family.md#built-pairs-and-the-courtship-mate-needs)),
and has not conceived in its new form yet.

- *Cats.* The pair selects Mate (Plan 52) by itself by update 944. In a 3,000-update phase histogram Mate mostly
  cycles through approach phases 9 and 13; State 72 calls the pregnancy coordinator only on entry, with `+4b90` set,
  so conception requires the pair to synchronize through phases 44 and 45. The cat-pair fixture reaches natural
  conception at update 13,496 with ordinary cursor input every 600 updates. Its two kittens pass birth, family save
  and readback, four calendar launches, age-12 independence and fresh 200-update sessions. With an idle cursor the
  pair does not conceive within 30,000 updates. (An earlier conception at update 10,699 with an idle cursor
  depended on a wrong Pet `+bc` mapping in BounceDock and is not a result.)
- *Dogs.* The dog-pair fixture reaches conception at update 3,846 with two puppies; with the start-up cat present
  it reaches update 4,549 with four, and continues through an exact pregnancy save, fresh Scottie-world readback,
  four-puppy birth, 200 ordinary family updates and a 285,361-byte family save. Exact native readback and a third
  world restore all five actors, repair sibling GUID collisions through original registry start-up and run 20
  updates each. Four subsequent calendar launches advance all four puppies to age 12 and native independence.
  Separate puppy writes pass complete fresh native readback, identity, Genome, Ancestry and owner cleanup checks,
  and each of the four puppy files passes a fresh Case admission, 200 ordinary world updates and native retirement
  with save readback, preserving identity, all nine trait values and relationships. These independent sessions
  continue from the retained native pregnancy checkpoint.
- *After conception.* State 72's cursor kiss sound uses the transported `KISSKISS1` WAV from `Petz 5 Rez.dll`.
  Hart's `+74` drawing and Host updates are implemented; the public cat-pair check observes conception, dismisses
  the Hart announcement and continues in both runtimes
  ([Hart validation](../petz/testing/breeding-and-family.md#hart-world-update)).

**Natural conception on the page.** A production worker-runtime observation reaches natural male and female dog
conception at 6,241 updates with four unborn offspring, public Save Petz and exact native pregnancy-identity
readback in a fresh runtime. Its ordinary 20 Hz clock and ten public cursor movements retain native goals and
biology, and all three Close checks retire every owner. The matching main-runtime page passes at 6,917 updates with
one unborn offspring, eleven cursor moves, public Save, fresh pregnancy readback and all three strict Closes; see
[natural conception in both runtimes](../petz/testing/breeding-and-family.md#natural-dog-conception-and-saved-pregnancy-in-worker).
Not established on the page: byte equality of the complete unborn Genome and LnZ, natural birth and independence,
and natural courtship of cats.

**The Nursery.** Nursery construction, regions, ledges, pet transfer, destruction and the Window and Mobile props
have source-backed component coverage, including input, update and drawing dispatch. Its Enchanted Box dependency
has verified resources, a native factory, film and sound initialization, Music Box descriptor registration,
geometry, file audio, input and drawing. Original-resource Nursery entry, twenty rendered world updates and return
to the Family Room pass with both temporary props retired, resource loads released and automatic frames balanced
(the standalone room fixture does not establish complete runtime heap retirement). Separate main and worker page
checks use an unchanged exported family save and its matching calendar for normal Nursery admission, exact
inventory, exit and re-entry, public save and refresh and zero-owner Close; they preserve the Box's committed
identity, rectangle and 37 descriptors, unchanged durable family data and live mother and child links, and add no
birth evidence. The complete 32-breed application bundle passes offline start-up and twenty updates with all 43
resource packets and the Nursery registered.

**Birth and the family file (original-resource fixtures).** Birth from the restored pregnancy passes through
ordinary world updates; only platform time advances, past the native two-day rule. The lifecycle requests the
Nursery and delivers two mixed offspring two updates later through the native child factory and the posted `0x863`
notice. Nursery transfer departs and saves the pets without children. Retiring a newborn retires and saves its
mother through the native `field4902` pairing. That family file (172,584 bytes) embeds the litter's PetzInfo;
newborns write no separate file. Teardown retires every module, load and automatic frame, and the copied pregnancy
owners are retired after delivery as a recorded
[leak correction](../petz/pets/bugs/original/birth-abandons-the-pregnancy-owners.md). The family file then
restores in a fresh world: the recursive saved-offspring reader (`4dbd3a..4dbe80`) reads the embedded litter,
offspring registration (`4d96ac`) adds both rows with distinct GUIDs, and the mother's Case admission does not admit
the children. Her first updates request the Nursery and restore both dependent newborns through `4d1590` within two
updates. Retirement saves her again.

**The family at home and independence (original-resource fixtures).** In the family-session observation
(`tests/petz/native-pet-family-session-original.test.mjs`) the mother and both newborn kittens run a full
4,000-update session through ordinary updates with no unrecovered boundary. The mother carries, nurses and then
greets (goal 33, Plan 30) for most of the window; the newborns wriggle (goal 63). Whether that long greeting phase
matches the original is not established. The session relies on these recovered routines: the Nursery props and the
Enchanted Box share the Family Room toys' Alpo slots for social adjectives, holder queries, frame centres, goal
target types and Case avoidance (`+298` velocity; `+274` is `SetUsed` for the props and a bare return for the Box);
the Box's own goal candidate filter (`2610..2a39`); Pet `+70` drawing through Ballz; pet-update target adjectives
for every sprite; ScriptSprite references (`5aa8d0`) in reference-head destruction, needed when a newborn is retired
while its mother carries it. The Enchanted Box's goal execute, plan and state bodies (`2a40`, `2c50`, `3520`,
`3a20`, `3b20`, `3d60`) are byte-identical copies of the Music Box's, and both modules' descriptors run the Music
Box port (see [the Music Box in the port](../petz/world/toys-in-the-port.md#the-music-box-in-the-port)).

Relaunching the family file on successive calendar days ages the children to 3, 6 and 9, all still dependent. The
fourth launch reaches 12, and the mother's first update makes both children independent through `4d1590`: her child
slots clear, `0x864` is posted, she departs with a save, and each child later writes its own `.pet` file. Both
independently written kittens pass fresh-world Case admission and 200 ordinary world updates each at age 12,
without a mother link. They produce separate native PET writes. Live save frames are 58,125 and 58,773 bytes; the
independent Editor checks the retirement writes' identity and checksum, and a fresh native reader consumes those
exact retirement bytes. Readback owners and automatic frames are retired. This fixture starts from the selected
conception, not from natural pairing.

**The family on the page.** The public page passes birth, naming, Nursery transition, Save pets and fresh-page
family reload in both browser runtimes. One 172,634-byte mother file retains the two dependent kittens; exact
durable bytes survive reload, and all three actors continue for at least 20 further world updates. This public
check starts from selected native cat mating. Both browser runtimes also pass four calendar launches through age-12
independence and the original Growing Up dialog. The Case admits both kittens, their separate files survive public
save and reload exactly, and one re-admitted kitten continues for at least 20 ordinary updates without a mother
link. The duplicate-name Growing Up dialog 187 also passes in both runtimes: unchanged family bytes imported under
a colliding filename reach the original validation, empty and duplicate names are rejected, a valid name is
trimmed, and separate mother and kitten files retain their identities through public save and reload; see
[public family storage](../petz/testing/breeding-and-family.md#public-browser-birth-and-family-storage).

**Not established.** Natural birth and independence on the page; natural courtship of cats on the page; byte
equality of the complete unborn Genome and LnZ of a naturally conceived saved pregnancy; genuine nesting; broader
sessions of independent pets.
