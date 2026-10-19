# Implementation status

[Documentation](README.md) | [Project](../README.md) | [Completion plan](completion-plan.md)

## Current integration status

Playable now: prototype pet interactions, original-copy appearance rendering,
manually selected original scripted motion, and pause/1x/2x/3x controls.
The faithful game still needs autonomous native behavior, complete live
pose/rendering integration, broader object interactions and complete pet
persistence/life simulation. Native regression counts measure verified
components, not a percentage of game completion.

## Fidelity boundaries

These boundaries describe the **default playroom**. The coat inspector has
separate opt-in texture and anatomical experiments described above; these
are also used by the separate `/original` playroom, not the default playroom.

Playroom breed rendering is approximate. Added ear/body geometry is now included, but
attachments use fixed XYZ offsets rather than recovered animated local axes.
Textures, fuzz, paintballs, full breed proportions/scaling, Project Ball,
random LNZ variations, exact outline rules, and original rendering order are
not implemented. Consequently some breeds still look substantially different
from the original game.

Nonzero add groups stay hidden because their activation behavior is unresolved.
Optional size-reference offsets use static base-ball sizes. Negative size
markers such as the Dogz tongue marker stay zero-sized; their dynamic sizing is
not reconstructed. The optional Linez draw-after flag is interpreted.
The ninth-field outline mode requires the opt-in native surface preview;
other extra fields remain uninterpreted.
The in-browser inspector displays these limitations from the model response.

The scene is a background image, not the original interactive environment;
movement uses a rectangular prototype floor rather than decoded scene geometry.
Needs, feeding, chasing and movement are new prototype logic, not recovered AI.
There is no original genetics, breeding, growth, automatic playroom sound, mini-games, clothing,
toy behavior, multi-pet interaction, or `.pet` import/export.
The original breed and scene DLLs also contain executable code; extracting their
resources alone does not reproduce that code's behavior.

