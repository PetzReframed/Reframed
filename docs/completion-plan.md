# Game completion plan

[Documentation](README.md) | [Project](../README.md) | [Completion plan](completion-plan.md)

## Delivery contract

Deliver Petz 5 as a complete game reimplemented in new code, with the original
gameplay preserved one to one. Do not redefine completion as a working scene,
an animation viewer, a collection of native functions or an interaction sample.
The main game must own and execute the recovered systems together.

Original behavior includes its timing, randomness, personality, learned behavior,
failure paths, persistent consequences and quirks. Modern interface and runtime
options must be isolated from those rules. At normal speed and default gameplay
settings, they must not change decisions or results.

This is the current delivery plan. The [reconstruction notes](reconstruction-notes.md)
preserve earlier investigations, not a competing priority list.

## End-of-day checkpoint — 2026-10-22

Paused at the user's request. Working changes are preserved and uncommitted;
the temporary test server has been stopped.

Latest completed work includes all 32 concrete breed Genome overrides and
startup integration for identity, Genome/attitudes, personality and relationship
learning, biorhythms, Drama and Matchmaker. Original Alley resources exercise
these components together, including temporary-resource ownership checks.
Implementation details and boundaries are recorded below and in
[Game runtime](game-runtime.md) and [Testing](testing.md).

Final validation: 2,038 Node tests passed; 1,637 Python tests ran with 1,636
passed and one optional installer-cabinet test skipped; 3,413 installed-resource
browser checks passed; fresh-browser native startup passed. The final focused
Python evidence/import-route checks also passed (7 tests). `git diff --check`
passed. These checks establish component and startup coverage, not complete
gameplay parity.

Resume with the authoritative actor/world runtime in `web/app.js`, concrete
GetSprite/secondary-interface/RTTI dispatch, reached world-admission services
and complete actor teardown. The application still does not own the integrated
native gameplay runtime. All integrated-game systems below remain open; do not
mark the overall delivery goal complete on the strength of component tests.

## Remaining game systems

Every row below remains open at the integrated-game level. Existing components
are foundations to connect and finish, not reasons to omit any original system.

| System | Existing foundation | Work required for completion |
| --- | --- | --- |
| Actor lifecycle and world clock | Complete PetSprite-to-Sprite construction, PetzInfo/LnZ/Ballz construction and initialization, native BHD load/reload and frame maps, XLoad file/library selection and backends with resource lookup and XFree, per-ball/clothing texture copying with owning vectors and counted image references, native unique-ID search, Alpo/Host/ScriptSprite initialization with real stacks and shared XMemory selectors, four startup stages, full InitPetSprite orchestration, entrance-goal construction/insertion, manager ownership and state transitions; recovered shell/world scheduling, distinct input/history/RunUpdate phases, lifecycle and EmotionManager execution; native state/frame dispatch, tick gate, caches and ownership primitives. | Finish application file/resource-module providers, memory-subclass virtuals and source-image initialization/decoding, registry/platform-memory services and the startup orchestrator's resource/save, utility, identity and world consumers; supply original scheduling cadence and reached admission, scene, child-construction and AI services; own targets, interruption, destruction and pause/resume in one runtime. |
| SCP and animation scheduling | Primary/secondary command machinery, stored actions, transitions, shared RNG and bounded tracing. | Drive ongoing native execution from actor state, including every reached command, callback, peer, blend, alignment and completion path. Manual trace playback is not the game scheduler. |
| Autonomous behavior | Goal filters, plans, willingness backed by native emotion queries, EmotionManager/token ownership and dispatch, preferences, learning and relationship primitives. | Complete remaining emotion behavior bodies, goal arbitration and plan execution with live observations, shared randomness, rewards and persistent outcomes for every original behavior. |
| Player/pet interaction | Recovered contact picking, input eligibility, cursor/fur updates, gesture/history decisions and four petting states; movement/carry and action-entry primitives. | Bind the real input/world services and connect petting, calling, carrying, feeding and other inputs to persistent native state/action/effect lifecycles. Replace non-equivalent interaction rules. |
| Scenes and physical world | Scene resources, geometry, constraints, contacts, hold points and attachment primitives. | Reconstruct each scene's interactive environment, floor/ledge/obstacle behavior, collision/contact dispatch, movement and attachment ownership. Background images are not scene implementations. |
| Suitcase, toys and clothing | Original suitcase graphics, object inventory/evidence and many recovered object methods. | Implement actual inventory ownership, acquisition, placement, removal, clothing and every original toy/object lifecycle, including pet-to-object and object-to-object effects. |
| Rendering | Native anatomy, surfaces, fur, markings, controller and cache work; source XTexture construction and global weak image registry, image-data lifecycle, shared source/variant pixel locks and original palette remapping; XBitmap loading/destination dispatch, direct and differing-depth DIB conversion, indexed source codec/palette tables/cropping, tile/offset orchestration, indexed/nonindexed drawing and encoded sprite pixels; LnZ resource acquisition, directive parsing, pinned-host CRT ordering, outer-loader orchestration with all16 listed geometry consumers, owned paint vectors, clothing construction/resource rows/typed geometry/removal/cleanup and adjustments, native module-loading/path/error orchestration, fur-section parsing/copying/finalization/destruction and texture selection/population; imported texture/LnZ APIs with native library-clone ownership; application palette/table lifecycle and verified data-only palette import/API; individual rendering integration. | Complete main-runtime clothing image ownership and bound-pet attachment/detachment, body adjustment, sound startup and live platform/global/world providers; preserve explicit foreign-surface, locale/input and runtime-profile boundaries without hiding native buffer quirks. Use the complete native actor/render pipeline in the main game, preserving original poses, geometry, projection, ordering, shading, textures, eyes and attachments across all breeds and states. |
| Audio | Original sound lookup/conversion, channel routing, scripted cues and playback lifecycles. | Connect automatic pet, scene, toy and interface sound with original selection, timing, effects and ownership. Volume/mute controls must not alter native selection or RNG. |
| Pet identity and persistence | Pet/breed readers, protected copy editing, file library and recovery/backup. | Finish the persistent roster and native mutable state; retain identity, personality, learning, relationships, life state and resources through import, save, reload and export. Preserve unknown fields and originals. |
| Life simulation | Recovered saved values and individual trait/modifier/size kernels. | Complete original needs, aging, growth, health, sleep, genetics, breeding, pregnancy/litters and life-stage behavior, including their interaction with time and persistence. |
| Multiple pets, hosts and mini-games | Partial peer, world-reference and relationship machinery. | Implement the original multi-pet/visiting-host behavior, playsets and every mini-game, with original rules and persistence. Capacity extensions are separate explicit options after baseline parity. |
| Game interface and workflows | Original-style menus, suitcase artwork, contained settings, local-file UI and accessibility work. | Finish all relevant original commands and workflows against real systems, including adoption, travel, inventory, photos and game options. No fake working commands or substitute dashboard. |
| Packaging and operation | Project-local asset import, manifests, local server and browser preferences. | Finish portable operation, save/resource recovery, supported display changes and deployment without an original-installation dependency. Production hosting must not expose the development server. |

## Integration order

1. **Establish one authoritative native game runtime.** Connect actor construction,
   the actual shell/world tick, state-machine dispatch, goal/plan management, SCP
   execution and resource/target ownership. Eliminate disconnected parallel state.
2. **Replace the current interaction loop.** Bind the reconstructed
   `WhichBallBeingPet`, `HandlePetting`, cursor feedback and per-ball fuzz history
   to real projected geometry, cursor ownership and trait/reward services.
   Cleanup, cursor commands, original-image delivery and shell/actor scheduling
   are reconstructed; connect constructed live GoalManager tokens, goal/plan registry dispatch,
   original scheduling cadence and the remaining world/lifecycle services.
   The three pet update phases now run as distinct native defaults, including
   input picking, persistent rectangle history and delivery orchestration.
   PetSprite/AlpoSprite/ScriptSprite/Sprite/PetzInfo/LnZ bodies and manager allocation
   now compose with startup stages and native manager updates. Alpo/Host/ScriptSprite initialization,
   full startup sequencing, Ballz initialization, entrance-goal construction/insertion and original
   admission/goal-activation decisions are recovered.
   Script-owned queue construction, shared XMemory selector operations and
   native registry/reserved-ID search are recovered; real resource, registry
   and platform-memory services, startup identity/world consumers, child
   construction and remaining emotion/goal/plan behaviors remain open;
   the main application does not yet own an authoritative native actor.
   Connect the recovered petting states to player input and the
   persistent actor. Do the same for the other original player interactions.
   The petting thread is the next integration task, not a reduction in game scope.
3. **Complete the interactive world and autonomous behavior.** Run real scene
   geometry, inventory, toys, clothing, goal arbitration and peer interactions
   through that runtime. Cover all original branches rather than selecting only
   convenient actions or resources.
4. **Complete life simulation and save continuity.** Finish every changing pet
   system and its original persistence consequences, then verify long-running,
   multi-pet, save/reload, breeding and life-stage scenarios.
5. **Finish original workflows and parity.** Integrate all game surfaces,
   mini-games, rendering/audio paths and remaining resources. Validate original
   gameplay first; apply the explicitly requested quality-of-life changes without
   replacing or simplifying it.

Do not add another standalone viewer, demonstration scene or temporary game
asset to stand in for one of these tasks. Keep necessary fixtures and diagnostics
in development/test tooling; the delivered feature must run in the game.

## Completion criteria

A system is complete only when:

- Its original behavior and relevant native inputs/outputs are established.
- The real game creates its state and supplies every reached dependency.
- Inputs, autonomous decisions, animations, sounds and world effects execute
  through it without fabricated results or missing-consumer no-ops.
- Interruption, completion, ownership cleanup, scene changes and persistence
  work through the same authoritative state.
- Original-resource regression tests and end-to-end gameplay checks cover its
  normal, alternate and failure paths. Visual parity requires appropriate
  original-game reference comparisons, not merely changing pixels.
- Its remaining limitations are resolved, not hidden behind a new name, default
  animation, prototype statistic or increased test count.

Existing non-equivalent code is replacement work, not an approved gameplay
change. Do not rename save keys or discard existing user data just to remove
the word "prototype"; migrate and preserve data deliberately.

## Quality-of-life boundary

Preserve the original game presentation and interaction flow. Approved
modernization includes contained dialogs, responsive display/fullscreen and
UI scaling, accessibility, user-controlled backups, and optional runtime/debug
controls. Omit obsolete screensaver and operating-system startup integration.
Gameplay-affecting extensions, including expanded host/mini-game capacity, must
be explicit options rather than silent changes to the one-to-one baseline.

## Startup resource checkpoint

Startup now defaults to recovered breed/seed selection and adult/juvenile LnZ
loading (`57d920`, `4c7700`), descriptor-library preparation (`4c6e60`), and
separate aggregate cleanup (`4c7680`). Resource providers accept actual native
library aggregates while retaining opaque-source and module identity checks.
Added-ball scalar copying and texture fixup (`472880`, `46e5e0`) also have defaults.
The lower loader now supplies all16 listed geometry consumers, clothing
construction/resource-row orchestration and removal, clothing adjustments, and
fur parsing/copying/finalization with matching reset destruction. Original-data
tests retain native scratch padding, factor-copy quirks and allocation ownership.
State-name loading (`48fd10`) composes with numeric-ID resource loading (`442460`)
and verified project-local original STBL data. Component, executable-evidence and
fresh-browser tests cover these paths and their ownership/failure behavior.

The main application still does not own an authoritative native actor. Shared
memory, Shell/Oberon/Crib construction, utility sprites and original resource
decoding now have composed implementations. Next dependencies include live
application platform/module providers, original image delivery, script and
PetzInfo/save loading, audio device ownership and the remaining identity/world
consumers. Complete these with the
application's actual memory/module owner and imported resources; do not supply
successful placeholders or attach the prototype clock as native scheduling.

Clothing parsers `426fa0..427573` (flat) and `427ef0..4285c7` (added) now
reuse native section preprocessing, texture loading and line/paint scanners,
preserving reused scratch bytes, count-before-construction order and exact
vector shrinking. Original definitions use **CLZ** resources and pass through
native `rt` resource loading before preprocessing. Sweaters, Sphinx Pants,
Bowler Hat and Antlers provide installed fixtures for both species. Module
loading/path resolution (`479470`, `479330`) also has defaults. The clothing
provider now supplies allowlisted imported CLZ/BMP packets, verified export
metadata and module references, sharing common Rez identity with breed resources.
The deferred module queue preserves native append/flush/exit behavior; the main
runtime still must own the queue and invoke the actual lifecycle call sites.

Age-blended geometry now defaults to `57da00`, `473100` and `473500`: owned adult
copy, all numeric blend helpers, Fudgers and Ballz rebuild orchestration.
Contiguous numeric backing must alias the real LnZ storage. Tests cover deep
ownership, original padding, integer wrap and floating-point exponent behavior.
Reached Ballz/world providers remain open. Fresh
browser checks verify the187-entry clothing catalog and five original modules
in addition to the ten typed-geometry cases; they do not establish full startup
or original-image rendering.

BHD base-size loading (`452640`), cached-frame purge (`452690`) and the existing
base/added-ball initialization helpers now compose through geometry reload.
Added-ball and projection consumers use live record views over the parsers'
numeric arrays. Appearance restoration (`457870`) and saved overrides (`457710`)
default to actual color/texture changes and container/typed clothing attachment
and removal. Flat clothing retains native backups, paint ownership and line
restoration; added clothing uses the recovered insertion, transform and removal
helpers. Tests compose these paths with shared byte storage and ownership, and
original Argyle/Reindeer and Bowler/Antlers/Sphinx Hat ArabHost definitions cover
both species. These are startup
dependencies; actual platform/resource owners and a live main-game actor are
still required before clothing startup or gameplay is complete.

Saved-clothing reconstruction/validation now defaults to `4c7870`, including
descriptor lookup/construction (`4259c0`, `426b30`), original CLZ loading and exact
typed copy constructors. It replaces adult/juvenile containers, processes slots
1..17 and retains accumulated validity before geometry and error notification.
Original Argyle/Bowler fixtures cover module, section, texture and deferred
module-release ownership. Sound startup (`48ba90`) now owns mixer construction,
sound-list acquisition/counting and XMemory lifetime; native name lookup shares
the real line reader. Original Alley Cat tests resolve all623 entries through
raw mixer/XMemory owners. Mixer stop and deleting/nondeleting destruction now
default to recovered handle, buffer-pool and last-owner cleanup. Mixer
initialization (`42eeb0`) now owns event publication, device/capability setup and
primary-buffer format/play ordering. Reached platform and COM operations still
require the actual audio backend.

Earlier utility-sprite creation (`4d0a10`) now composes the real Utility/Alpo/
Script/Sprite constructors, shared unique-ID allocation, intrusive actor links
and the canonical world registry. Bootstrap tests create all three utilities
before Fudger/base setup. Native scene insertion/removal and depth-first ordinal
collection now compose with actual Host, Area, hidden Crib and Oberon
construction. Crib registration owns its native name and reference; it does not
load an interactive ENV or select itself as the current scene. Interactive Area
loading, full Area destruction and reached shared base-constructor exception
cleanup remain open.

The main application still imports no authoritative native actor/world owner.
Shared allocation and typed storage now compose the full PetSprite/PetzInfo/
three-LnZ constructor chain with a size-agnostic byte allocator. XMemory,
retained frames, clothing records/textures, actor/scene vectors and script-stack
initialization share those owners. Original STBL browser loading and all623
ACSND names exercise that heap. Original CAT BHD and both STBL tables now compose
through SetStateMachine, Ballz initialization, four frames, selectors and eleven
stacks without constructor substitutions. Original Alley Cat HAIR6 exercises
texture acquisition, decoding, palette variants and complete image cleanup.
Native stack selection/queue consumers accept actual pointers while legacy trace
IDs remain supported. Save/restore and deleting/nondeleting stack destruction
also own their real snapshot allocations and preserve callback ordering.

Oberon construction owns the canonical registry and scene references;
`66a820` aliases its current-scene reference at manager+10. Static storage is
explicitly borrowed, not a malloc allocation. Shell construction/destruction
and global initialization now own the shell, timer and options bytes; platform
operations remain explicit services. Borrowed automatic storage supports Area
scratch and registration-reference lifetime without counting frames as heap
allocations. Other transient reference-token consumers still need review.
Next work is application platform/resource ownership, the remaining startup
identity/life-simulation consumers, save-file loading, interactive Areas and
image/audio delivery.
These component compositions do not establish an authoritative actor in the
main application.

Script loading `47d910` now defaults to actual XLoad/XMemory, SCP overlay merging,
owned action/command tables, transition matrices and native SetAction/reset.
Original CAT composition continues from SetStateMachine through that loader on
the same heap. PetzInfo selection `57ea30` now owns the original intrusive swap
or unmatched initialization followed by appearance restoration. It selects
state; it is not a save-file reader. New-pet initialization `57e7d0` preserves
the breed-module virtual boundary, trick history, sparse fields and owned vectors.

Original Alley Cat `57d920` now completes after original STBL/CAT BHD startup,
loading adult/juvenile LnZ, textures, age blending, Ballz rebuild, actual mixer
initialization and all623 ACSND names. The test supplies explicit platform/audio
operations and verifies resource/handle cleanup back to its pre-breed baseline;
it does not establish a complete actor destructor or audible playback.

Verified startup-value providers cover all32 shipped breed modules and their
nine behavior families. SHA-verified module-owned vtable identities preserve
the concrete virtual46c boundary without treating abstract EXE tables as breeds.
Native trick selection and trait mapping now preserve decision tables, shared
RNG, live Personality/attitude ownership and timed modifier decay.

Concrete breed dispatch now binds verified inherited startup methods and the
actual local Genome overrides from all32 shipped modules. Overrides retain
their gene order, bit masks and conditional color draws; Bunny/Pig species
predicates come from their actual bodies. This does not yet reconstruct each
module's GetSprite factory, secondary interface tables or RTTI.

Startup now defaults to recovered TextInfo/CommentInfo/AncestryInfo construction
and owned ANSI strings, Genome construction and attitude factories, Personality
construction/relationship learning, biorhythm initialization, Drama entries and
Matchmaker encoding. These share the actual allocator and PetzInfo pointer cells.
Biorhythm tests retain recent saved values and conditional random draws; Drama
tests retain allocation, deep-copy, reentry and native-unwind behavior. Matchmaker
tests preserve signed seed arithmetic, age/trait gates and the original exclusion
of a matching last-mate GUID. Production time, UUID, stack scratch, file existence
and resource/palette services remain explicit platform inputs.

The original Alley Cat composition continues through actual new-pet/trick setup,
its concrete Genome override,41 sprite and22 behavior attitudes, Personality
construction and self-learning, biorhythms, three Drama entries and Matchmaker.
Temporary Genome LnZ storage returns to its prior heap/resource/stack baseline.
Relationship and Drama vectors remain live actor-owned state; the fixture does
not claim complete actor destruction or application-owned gameplay.

The next startup closure follows `4d1a50` execution order: finish concrete breed
construction/dispatch and actual application/platform ownership, compose the
remaining world registration/admission and run the resulting actor in the game.
Persistent save-file loading remains separate work. Component startup is not
main-game activation; the authoritative application owner remains required.

## CAT 13 callback validation

The installed-resource CAT 13 callback regression now checks the synthetic
caller's continuation before expecting completion. After the child returns,
the caller's frame 8810 supplies pending alignment and frame 8811 is emitted;
the next update completes the caller. The former `[8811,false,0] != [null,true,0]`
failure was an incorrect test expectation, not a runtime callback defect.
Both shell callback paths check return depth, alignment, caller cursor and final
completion. This verifies the native execution component, not live petting
integration. Run it through the installed-resource script suite documented in
[Testing](testing.md).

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

The integration order above supersedes the earlier rendering-first investigation
sequence. Rendering, persistence, life simulation and complete original game
surfaces remain mandatory; none is deferred out of the remake's scope.

### Requested expansion goals

**Presentation baseline:** the rebuild must match the original Petz 5 game
window, scene-first composition, top menus, original toolbox artwork and
interaction flow. Modern scaling, widescreen/display support and debug tools
extend that interface rather than replacing it with a website dashboard.
The current scene-first shell is an intermediate layout correction, not a
completed reconstruction of the original menus or suitcase/toy inventory.
The previous diagnostic dashboard remains available with `?view=workbench`;
it is not the target game presentation.

Settings should follow the original **General Options** visual reference:
compact system typography, light-gray surfaces, square/beveled borders, titled
group boxes and native-looking checkbox/radio rows. Modern display/UI-scale and
debug options belong within that visual language, with responsive sizing and
accessible focus retained. Reference controls for weather, day/night, host
characters, photos or desktop startup must not be presented as working until
their corresponding runtime features exist. The reference establishes style,
not evidence that those features have been implemented.
Preserve the original visual language and relevant game workflows, not every
legacy operating-system feature. Omit obsolete screensaver activation/settings
and Windows startup/desktop integration rather than recreating them or adding
disabled placeholders. Modern browser-appropriate settings replace those needs.

Original toolbox asset decoding is implemented in
[`petz/ui_assets.py`](../petz/ui_assets.py) and integrated into the scene-first view.
It reads `SPR/CASE/1033` from the local `Resource/Petz 5 Rez.dll`, with the
verified `BMP/PETZCORNER/1033` palette and explicit sprite skip-run transparency.
`SizeBA` supplies the 256x222 yellow suitcase/blue shelves; `DoorA` supplies
the 85x98 red door at offset (9,112) within that cropped suitcase. The magenta
`ToyzA` placeholder is not a usable toy inventory. Fifteen focused tests cover
resource evidence and all 94 CASE/CASEDOOR frames. Decoding these graphics does
not establish native inventory behavior or pet/scene interaction support.
The local development server exposes provenance/sequence metadata at
`/api/ui/toolbox` and decoded PNGs at
`/api/ui/toolbox/{sprite}/{sequence}/{frame}`. Sprite names are restricted to
`CASE` and `CASEDOOR`; frame indices are bounded and invalid/missing assets fail
explicitly. There are no arbitrary filesystem paths or bundled private artwork.
These routes require the original resource DLL in the selected local asset set.

The scene-first view now uses the **File / Options / Web / Help** menu headings,
compact rectangular dropdowns and classic **General Options** styling.
**File -> Import From** contains local-file access; **Options** contains settings
and the expandable controls tray. The menu headings and Import From structure
are reference-backed; reconstruction-specific commands are modern additions,
not a claim to have implemented every original command.

The original suitcase and door are composited at their verified relative
coordinates. They are currently **noninteractive artwork**, not a functional
native suitcase inventory. Working prototype interactions stay in a separate
controls tray, collapsed initially, rather than being assigned to fake toy
thumbnails. Image loading has explicit errors and retry; failures do not block
playroom initialization. The workbench does not request toolbox artwork.

Menu validation covers 320px at all four UI scales, keyboard navigation,
submenu containment, dismissal/cancellation, blocked click-through and original
action/audio suspension/resumption. Original-art checks cover dimensions,
offsets, alpha, failure/retry and workbench isolation; scene-window checks cover
320x740, 1024x820 and 1900x1002, including pet-panel focus, carry and library access.
Run these focused checks against a server with the new UI-asset routes:

```powershell
python -m tests.check_game_menus_browser --url http://127.0.0.1:8000
python -m tests.check_toolbox_art_browser --url http://127.0.0.1:8000
python -m tests.check_game_window_browser --url http://127.0.0.1:8000
```

- **Display settings:** window/fullscreen sizing, multiple-monitor/DPI changes,
  ultrawide layouts and independent UI-element scaling. A website can adapt to
  browser displays and supported screen-selection APIs; it cannot change the
  operating system's monitor resolution. The first contained settings release
  now provides UI scale, wide viewport-fit layout, current-display fullscreen
  and viewport/DPR reporting; monitor selection and wider native cameras remain open.
- **Expanded mini-game/playset occupancy:** remove fixed participant limits for
  player pets and the visiting animals called **hosts**. Stage this after the
  roster and room loops exist, and verify native rules rather than assuming the
  original restriction was purely a hardware limit.
- **Settings-gated in-game debugging:** expose useful state, geometry, action,
  resource, audio and simulation tools inside the game, including age-up/de-age
  once runtime aging and persistence are supported. Keep tools disabled by
  default, preserve original files, and clearly label state-changing operations.
  The first settings-gated, read-only live inspector is implemented below.
- **Website-owned versus browser-owned files:** follow the
  [custom-file storage plan](browser-storage-plan.md). Custom `.cat`,
  `.dog` and `.pet` files belong in browser storage with user-controlled backups,
  not persistent server storage. Only approved shipped assets/base-game pets
  belong in the hosted catalog.

### Contained game UI

All reconstructed game menus, popups and dialogs must stay inside the game
context. Render them as in-game overlays owned by the game container, not as
detached desktop windows, browser pop-up windows or new tabs. Keep their
position, backdrop and scrolling within that container, including after
resizing or entering fullscreen. Oversized content must scroll inside the
popup rather than extend beyond the game.

Preserve the original menu actions and behavior where applicable, but
**intentionally change their window placement** to keep the game self-contained.
Keyboard focus, dismissal and restoration belong to the same game context;
modal dialogs must not leave gameplay controls active underneath them.
This is a requirement for the reconstructed game UI, not a claim that the
prototype already implements all original menus and dialogs.

## Native gameplay integration checkpoints

These checkpoints track dependencies within the full completion plan; they are
not standalone deliverables or a definition of a finished remake:

1. **SCP playback in the ordinary game:** a default/adopted cat or dog can run
   supported original scripts without importing a save or opening the script
   lab. The verified manual motion slice below is implemented; this does not
   establish original interaction selection.
2. **One genuine native interaction:** connect a verified player/scene input
   through native action selection, target/state setup, script execution,
   motion/sound, interruption and completion. Do not substitute an arbitrary
   animation or a prototype stat increment for native petting/feeding behavior.
3. **A working suitcase and toy:** retain original art, but add real inventory
   ownership, placement, actor/toy targets and one supported interaction before
   filling the shelves with apparently usable objects.
4. **Autonomous pet behavior:** connect both supported native idle branches and
   live script/look scheduling, then goal arbitration and persistent actor
   state. Randomly cycling animations is not a replacement for original AI.
