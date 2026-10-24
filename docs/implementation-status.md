# Implementation status

[Documentation](README.md) | [Project](../README.md) | [Completion plan](completion-plan.md)

## Application

The main application uses a prototype playroom. It supports prototype pet
interactions, original-copy appearance rendering, manually selected original
scripted motion, and pause/1x/2x/3x controls. Native actor/world integration runs
in separate regression fixtures and is not the main application's simulation.

Complete autonomous behavior, player interactions, persistent life simulation,
breeding, native inventory, multi-pet behavior and mini-games remain incomplete.
The [completion plan](completion-plan.md) lists the full requirements and
integration order.

## Native runtime coverage

Original-resource tests exercise shared actor construction, breed-specific
startup, personality and relationships, scene references, native update phases,
script execution, rendering and audio.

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
- Populated-roster component tests cover candidate filtering, preference,
  priority and random selection, already-loaded actor suppression, native
  loading coordination and reference transfer. Original-save tests construct
  native owners and fully deserialize the non-pregnant Pouncer file, including
  Genome, learned attitudes, relationships, identity and its saved picture.
  Reserializing those owners reproduces the saved payload and both checksums.
  The native file scanner loads that original save through a read-only file
  namespace into the shared roster, including filename/ancestry assignment,
  normalization, vector sizing and reference ownership. Pregnancy/offspring
  deserialization, legacy formats and remaining actor initialization callbacks
  still separate this path from live populated-roster admission.
- Behavior components include native request/enumeration/selection coordinators,
  trait and relationship scoring, target readiness, food selection and candidate
  filters for all 107 original goal descriptors. Remaining target-class
  dependencies, action/plan execution and persistent effects are explicit
  integration boundaries.
- Family Room resources, Area construction and initialization coordination are
  source-backed. Both original Lair actors initialize in the shared world with
  real Filmstrip data and balanced resource leases. All five background actors
  load their original sprites, sounds and settings in the shared world. The
  six starter-toy module factories construct their native owners; the picture
  frame completes initialization with its original sprites, sounds, settings
  and rendered fallback picture. Integrated room construction loads the
  suitcase catalog, starter toys and ledges in all three modes: six/four/eight
  room actors, including two/zero/two Lairs. The original room transition
  restores the pet, places the suitcase and initializes the background actors,
  producing fourteen/twelve/sixteen active scene children. All three modes
  complete construction, transition and 20 full world updates in Edge with
  networking disabled after resource loading. The restored pet advances on
  every update, its delay expires and
  the native renderer publishes the original room into a 640x480 Canvas.
  A separate original-resource interaction fixture completes pillow pickup and
  release in Node and offline Edge modes 0/1. It exercises native input,
  cursor/toy references, pet events 2/3, Canvas and two original sounds through
  Web Audio, with balanced temporary storage and no gameplay requests. Mode 2
  reaches the unresolved Blue Pillow drop-target callback `4a0460`.
  Sustained room gameplay remains an integration dependency.
- Suitcase construction and skin loading use the original storage and resource
  ownership. Decoding the 47 generated skin frames reproduces the original BMP
  pixels exactly. Original startup initializes the suitcase and Door, loads
  the seven cat, six dog or eight combined default toy thumbnails, and persists
  its settings in browser storage. Large settings use the original auxiliary
  file path through a browser storage adapter. The original populated suitcase
  renders its skin, labels, catalog thumbnails and Door into owned destination
  pixels. Inventory interaction and application workflows remain incomplete.
- Full Shell startup `4795c0` passes in all three modes against a bounded
  original catalog: eight suitcase toys, Family Room, Adoption Center, Alley Cat
  and Dalmatian. The checks include the six general/sound modules, original
  menu bitmaps and labels, options, catalog parsing/sorting, an empty adopted-pet
  registry and teardown. Application initialization remains separate; recovered
  translation loading, command-line parsing and hidden-window coordination have
  component tests, while browser window creation dependencies remain explicit.

These checks establish bounded runtime compositions. They do not establish
complete gameplay, application timer ownership, populated-save admission or
original-game visual parity. Test procedures and coverage are documented in
[Testing](testing.md).

## Default playroom fidelity

The default playroom has separate rendering and interaction logic from the
native runtime. The coat inspector and `/original` playroom expose additional
opt-in anatomy and texture paths.

Default breed rendering is approximate. Added ear/body geometry uses fixed XYZ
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

The default scene is a background image with a rectangular prototype floor.
Needs, feeding, chasing and movement use prototype rules. Original genetics,
breeding, growth, automatic scene audio, clothing, toy behavior, multi-pet
interaction and complete `.pet` persistence are not integrated into that loop.

## Compatibility and evidence

The target remains original `.pet`, `.dog` and `.cat` compatibility and complete
Petz 5 gameplay. Resource decoding, component implementation and integrated-game
parity are distinct validation levels. Breed and scene DLL resources alone do
not reproduce the behavior of their original executable code.
