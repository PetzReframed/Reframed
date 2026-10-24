# Game completion plan

[Documentation](README.md) | [Project](../README.md) | [Implementation status](implementation-status.md)

## Delivery contract

Petz5Reframed targets the complete Petz 5 game in a browser: personality and
learning, autonomous behavior, life simulation, breeding, player interactions,
movement, scenes, toys, clothing, hosts, mini-games, rendering, animation, audio
and persistent pet identity.

Gameplay runs in each player's browser, including simulation, AI, rendering,
animation, audio and input. Docker serves the application and assets without
requiring a simulation or rendering process per player. Asset conversion belongs
at import time, in a shared cache or in the browser; save processing and local
persistence remain client-owned. The [deployment architecture](architecture.md#browser-and-server-responsibilities)
defines this boundary and its validation requirements.

Compatibility includes timing, shared randomness, state transitions, failure
behavior and persistent consequences. Confirmed defects in the original game
may be corrected, with original evidence and regression coverage recorded in
[Original Petz 5 bug fixes](bug-fixes.md).

`.pet`, `.dog` and `.cat` files retain original-game compatibility, including
unknown fields and supported import/export round trips. Other assets may use
converted formats. Internal code and storage may be modernized while preserving
gameplay behavior and resource ownership. The [asset conversion policy](assets-and-running.md#asset-conversion-policy)
defines the boundary.

## Runtime integration

The main application in `web/app.js` uses the prototype playroom loop. Native
actor/world components run together in original-resource integration tests;
application ownership of that runtime remains incomplete.

| Area | Implemented and tested | Integration boundary |
| --- | --- | --- |
| Breed startup | All 32 original breed factories and verified module identities; original BHD, SCP, STBL, LnZ, texture, Genome and personality initialization. | Persistent saved-pet loading, complete actor teardown and application lifecycle ownership. |
| Shared world | Shell, world registry, scene references, cursor, actor update phases, pending deletion, sorting and dirty-region publication. | Browser timer/input ownership and sustained gameplay in the main application. |
| Application startup | Original hidden/main windows, menus, splash, graphics/math, utility actors and Oberon startup coordinators; Editor constructor/factory/initialization and Goto menu have component coverage. | Complete combined startup, remaining scene/editor workflows and main-page runtime ownership. |
| Pet simulation | An original Alley Cat completes 200 native simulation ticks in Edge with networking disabled after initialization, including entrance movement, layered playback, the Pause goal, autonomous selection, later locomotion, vocalization, Canvas and Web Audio. | Sustained autonomous behavior and all remaining action/plan dependencies. |
| Adoption Center | All three modes complete the original room transition and 20 top-level updates in Node and Edge. Tests include empty-roster admission checks, timer reset, 320 weather particles, original controls, labels, starter toys and ambient audio. Shared-heap component tests cover populated-roster selection and admission coordination; the native file scanner loads an original non-pregnant save into the roster. | Remaining saved-pet formats and actor initialization callbacks, sustained room behavior and adoption workflows. |
| Family Room and suitcase | All three modes construct and enter the original room offline in Edge, restore the pet, place the suitcase and complete 20 full world updates with native room rendering to Canvas and Web Audio. Pillow throwing and Brush carrying pass in all three modes in Node and offline Edge; mode 1 also completes the full pickup approach. Suitcase startup loads all default toy thumbnails and persists settings in browser storage. | Remaining pet-held interactions, inventory interaction, autonomous room behavior and sustained gameplay. |
| Behavior selection | Native goal request, candidate enumeration, willingness and weighted selection; candidate filters for all 107 original goal descriptors, with source-backed target ownership, priorities and scoring. | Remaining live-target dependencies, action execution and persistent outcomes. |
| Personality and relationships | Trait/DataValue comparison, raw affinity, relationship lookup, EmotionManager queries, readiness and bilateral target configuration. | Complete autonomous observation, learning, reward and emotion lifecycles. |
| Food search | Native hunger-dependent predicates, scene and held-object candidates, reference ownership and shared-RNG selection. | Complete feeding/eating interactions and their effects on the pet and object. |
| Rendering | Native surface/Canvas publication, palettes, Ballz, fur, outlines, eyes, sprites, weather, text and original resource conversion. | Main-runtime ownership and visual comparisons across breeds, poses, scenes and display configurations. |
| Audio | Original WAV transport, native selection/mixing, ACM conversion and Web Audio playback; Windows DirectSound comparisons validate pan/frequency behavior. | All pet, object, scene and interface sound lifecycles in the application. |
| Files and storage | Original-format readers, protected copy editing, browser library, backups and recovery; native scanning and roster loading of an original non-pregnant save, including reserialized checksums, its saved picture and shared reference ownership. | Application-owned roster loading, actor initialization and persistence of complete life, personality, learning and relationship state. |

The [runtime reference](game-runtime.md) documents function bodies, storage
contracts and unrecovered dependencies. The [testing guide](testing.md) describes
repeatable checks and their coverage. Component coverage does not establish
complete gameplay or visual parity.

## Remaining game systems

| System | Completion requirements |
| --- | --- |
| Actor lifecycle and world clock | One application-owned runtime for construction, resources, admission, input, scheduling, interruptions, scene changes, pause/resume and destruction. |
| SCP and animation scheduling | Continuous native execution with every reached command, callback, blend, alignment, peer and completion path. |
| Autonomous behavior | Complete goal arbitration, plans, emotions, preferences, learning, rewards and persistent results for every original behavior. |
| Player/pet interaction | Native contact picking, cursor/fur history, petting, calling, carrying, feeding and other inputs connected to persistent state and effects. |
| Scenes and physical world | Interactive environments, floor/ledge/obstacle rules, collision/contact dispatch, movement constraints and attachment ownership for every scene. |
| Suitcase, toys and clothing | Inventory acquisition, placement, removal, clothing attachment and every original object lifecycle, including pet/object and object/object effects. |
| Rendering | Original geometry, projection, pose, ordering, shading, textures, eyes, markings and attachments through the application's actor pipeline. |
| Audio | Original automatic selection, timing, effects, interruption and resource ownership for all sound sources. Volume and mute controls preserve selection and RNG. |
| Pet identity and persistence | Import, save, reload and export of identity, personality, learning, relationships, life state and resources; preservation of unknown fields and original files. |
| Life simulation | Needs, aging, growth, health, sleep, genetics, breeding, pregnancy, litters and life-stage behavior, including time and persistence. |
| Multiple pets, hosts and mini-games | Original peer/host behavior, playsets and every mini-game, with their rules and persistent effects. |
| Game interface and workflows | Adoption, travel, inventory, photos, game options and other original commands connected to the systems they control. |
| Packaging and operation | Portable assets and saves, recovery, supported display changes and deployment without an original-installation dependency; browser-owned gameplay with no per-frame server requests or per-player server simulation/rendering. |

## Integration order

1. **Application runtime:** connect native actor construction, shell/world
   scheduling, state machines, goals/plans, SCP execution and resource ownership
   to `web/app.js`.
2. **Player interactions:** connect projected geometry, contact picking, cursor
   feedback, petting states, carrying, calling and feeding to the same live actors.
3. **World and autonomous behavior:** complete scenes, inventory, objects,
   clothing, goal arbitration and peer interactions.
4. **Life simulation and persistence:** complete mutable pet state and validate
   long-running, multi-pet, save/reload, breeding and life-stage scenarios.
5. **Workflow and parity validation:** complete the original game interface,
   mini-games and remaining rendering/audio paths, then verify the integrated
   game against original behavior.

Fixtures and diagnostic tools support these stages. Completion requires the
corresponding behavior in the application.

### Current integration checkpoint

- **Family Room interaction:** the original-resource regression passes nine
  cases: stationary pickup/release, held dragging followed by release, and
  immediate throwing in each mode. The same three paths pass offline Edge.
  Held dragging includes two complete world updates; throwing checks the
  original cursor-derived speed of 50 and pet event 5. The sustained throw
  check adds a real mouse lift and 20 production world updates through flight,
  landing, rolling and stable zero speed in all three modes. Browser evidence
  is recorded in `local/native-family-physics-flight-browser.log`.
- **Territory marking:** Goal 55, Plan 51 and the two-row territory store are
  connected to central dispatch. Their combined regression passes 45 Node
  tests and ten original-source checks. The plan body is `55f680..55f97d`;
  lookup, write and clear are `4b7ce0..4b7e5f`, `4b7e60..4b7efa` and
  `4b5030..4b5046`. Tests preserve the 48-byte BSS store at `66a250`, live
  evaluation order and the original replacement comparison. Clear changes
  only the two WORD IDs.
- **Ledges and claw sharpening:** Goals 5/83, Plans 5/78, locomotion target
  selection and the reached ledge entry/action states are connected to central
  dispatch. State 48 and its fall-point helper have complete recovered bodies
  and focused regression tests. Mode 1 completes 600 updates in Node and 200
  in offline Edge through the reached ledge paths.
- **Sprite pickup plan:** Plan 64 is connected to central dispatch and its
  automatic storage provider. Source-backed locomotion entry `4f4990`, action
  entries, compatibility queries and Case dependencies have focused tests.
  State 18 includes native proximity, attachment and carried-pet relationships.
  ScriptSprite attachment maintains both actors' intrusive links and BallState
  references; release retains the native vector capacity. All three modes pass
  original-resource State 18 pickup, three held world updates, exact Brush
  movement, native release and a post-release update in Node and offline Edge.
  Mode 1 also passes the complete Plan 64 approach from phase 0 through
  states 3, 4 and 18 in Node and offline Edge.
- **Application startup:** full Shell startup passes with the bounded catalog
  described in the implementation status. Translation, command-line parsing,
  original icon acquisition, class registration and hidden-window creation
  compose in Edge through `405f20`, `402390`, `403590`, `4ce4b0` and the
  native sound-pause path. Main-window creation `405ff0` passes in Edge with
  the original File/Options/Web/Help menu and consistent client geometry.
  Interface construction creates the original brushes and bitmaps. The
  original splash dialog, all three mode bitmaps, quote/progress painting
  and cleanup pass in Edge. Graphics startup composes cursor, surface and
  renderer construction, display setup and the original math/RNG initialization.
  The `402570` application initializer retains complete outer ordering. All
  five Mouse/Cockroach actors initialize from original resources with actual
  state-name, UtilitySprite, sound and scene owners. Full application startup
  and the remaining world-controller dependencies remain under integration.
  World-controller creation retains its original late position after Shell,
  UI and graphics initialization.

The Family Room baseline covers all three modes with production toy physics.
The sustained throw check performs an actual mouse lift and release, then 20
world updates through airborne motion, rolling and stable zero speed. Canvas
and Web Audio remain active after networking is disabled. Longer autonomous
traces continue to identify remaining state and script dependencies.
Native clone/restore now composes both snapshot modes, eleven shared stacks,
history vectors, retained resources and alignment prediction. These bounded
checks do not establish sustained gameplay across every goal and interaction.
Longer original-resource runs complete 1,000 updates in mode 0, 600 in mode 1
and 1,000 in mode 2 in Node with production physics, rendering and decoded audio.
Offline Edge completes 1,000/200/1,000 updates in modes 0/1/2, publishing
2,303/501/2,878 dirty-region updates without gameplay requests. Browser results
are recorded in `local/native-family-mode0-case-sound1000-browser.log`,
`local/native-family-mode1-state48-200-browser.log` and
`local/native-family-mode2-picture-edge1000.log`.

## Completion criteria

A system is complete when:

- Original behavior and relevant inputs/outputs are established by evidence.
- The application creates its state and supplies every reached dependency.
- Player inputs, autonomous decisions, animation, sound and world effects execute
  through that state.
- Interruption, completion, resource cleanup, scene changes and persistence use
  the same ownership model.
- Original-resource regressions and end-to-end gameplay checks cover normal,
  alternate and failure paths.
- Visual behavior has appropriate original-game comparisons across its supported
  resources and configurations.
- Remaining limitations are resolved and existing user data is preserved or
  migrated explicitly.

## Quality-of-life boundary

Modernization covers contained dialogs, responsive display/fullscreen support,
UI scaling, accessibility, local file management, backups and optional runtime
or debugging controls. Default gameplay retains original rules, subject to
verified original-game bug fixes.

Screensaver activation and operating-system startup/desktop integration are
outside the browser application's scope. Gameplay-affecting extensions,
including expanded host or mini-game occupancy, require explicit options and
separate validation after baseline behavior is complete.

## Presentation and controls

The presentation follows the original scene-first game window, top menus,
suitcase artwork and interaction flow. Settings use the General Options visual
language: compact system typography, light-gray surfaces, square or beveled
borders, titled groups and checkbox/radio controls.

Weather, day/night, host, photo and other game controls are exposed as functional
commands only when their runtime behavior is connected.

The prototype interface includes File / Options / Web / Help menus, local-file
access under File / Import From, settings and a collapsible controls tray.
Original suitcase and door graphics are displayed at their source coordinates;
the artwork does not provide native inventory behavior. The diagnostic workbench
is available through `?view=workbench`.

`petz/ui_assets.py` decodes CASE/CASEDOOR resources with the original
PETZCORNER palette and skip-run transparency. The bounded `/api/ui/toolbox`
routes supply metadata and decoded frames. Native inventory integration remains
part of the suitcase workstream.

### Contained game UI

Menus, popups and dialogs belong to the game container. Positioning, backdrops,
scrolling, keyboard focus, dismissal and focus restoration remain inside that
container after resizing and fullscreen changes. Modal dialogs suspend gameplay
input beneath them. Oversized content scrolls within the dialog.

### Display and accessibility

Display support includes UI scaling, responsive layouts, fullscreen and
viewport/DPI reporting. Monitor selection and wider native camera behavior
remain incomplete. Browser display APIs do not change operating-system monitor
resolution.

### Optional extensions

- **Expanded occupancy:** extend pet/host limits after roster and room behavior
  is complete, with validation of original mini-game rules.
- **Debugging:** settings-gated inspection of state, geometry, actions, resources,
  audio and simulation. State-changing tools, including age changes, depend on
  complete runtime and persistence support and remain disabled by default.
- **Custom files:** browser-owned `.pet`, `.dog` and `.cat` files with explicit
  backup/restore; shipped assets belong in the hosted catalog. See the
  [storage plan](browser-storage-plan.md).

## Preservation and deployment

Gameplay and drawing execute in the browser; Python imports and serves original
resources. The original Windows game is a separate behavioral reference, not a
runtime dependency. Source installations and original saves remain intact.
Original assets are separate from the engine and are not redistributed.

Deployment must preserve asset portability, save recovery and runtime behavior.
The loopback development server is not a public production host. See
[Architecture](architecture.md), [Assets and running](assets-and-running.md),
[File storage](file-storage.md) and [Testing](testing.md) for operational details.
