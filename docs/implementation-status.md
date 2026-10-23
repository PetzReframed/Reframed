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
- The pet/world browser regression completes 100 simulation ticks, including
  entrance movement, layered playback, Pause-goal execution, Canvas publication
  and original audio through Web Audio.
- All three Adoption Center modes complete room transition, foreground rendering
  and one top-level game update. Tests cover the original starter toys, controls,
  text, 320 weather particles and ambient audio.
- Behavior components include native request/enumeration/selection coordinators,
  trait and relationship scoring, target readiness, food selection and a subset
  of goal filters. Remaining descriptors and action/plan consumers are explicit
  integration boundaries.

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
