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
| Rendering | Native anatomy, surfaces, fur, markings, controller and cache work; source XTexture construction and global weak image registry, image-data lifecycle, shared source/variant pixel locks and original palette remapping; XBitmap loading/destination dispatch, direct and differing-depth DIB conversion, indexed source codec/palette tables/cropping, tile/offset orchestration, indexed/nonindexed drawing and encoded sprite pixels; LnZ resource acquisition, directive parsing, pinned-host CRT ordering, outer-loader orchestration, Head Shot/movement/projection/whisker/scalar-override consumers and texture selection/population; imported texture/LnZ APIs with native library-clone ownership; application palette/table lifecycle and verified data-only palette import/API; individual rendering integration. | Reconstruct the startup wrappers above the outer LnZ loader, remaining geometry/section consumers and live platform/global/world providers; preserve explicit foreign-surface, locale/input and runtime-profile boundaries without hiding native buffer quirks. Use the complete native actor/render pipeline in the main game, preserving original poses, geometry, projection, ordering, shading, textures, eyes and attachments across all breeds and states. |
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

## Known validation issue

The optional installed-resource CAT 13 callback regression currently fails with
`[8811,false,0] != [null,true,0]`, including when run against the unchanged baseline
runtime. Keep it visible and resolve it as part of native execution validation;
passing the standard suite does not make this branch complete.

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
