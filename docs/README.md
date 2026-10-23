# Documentation

[Project README](../README.md) | [Completion plan](completion-plan.md)

Petz5Reframed remakes the original game in new code. These documents describe its
architecture, recovered systems, compatibility requirements and remaining work.
An implemented component is not a completed gameplay system until it is connected
to the game's real state, inputs, effects and persistence.

## Start here

| Document | Purpose |
| --- | --- |
| [Completion plan](completion-plan.md) | Full-game scope, remaining systems, integration order, permitted quality-of-life changes and completion criteria. |
| [Implementation status](implementation-status.md) | Current runtime limitations, distinct from the final compatibility target. |
| [Running the game and managing assets](assets-and-running.md) | Local setup, asset import, manifests, bundle validation and portability. |
| [Architecture and deployment](architecture.md) | Code responsibilities, original resource formats and deployment boundaries. |
| [Testing and fidelity validation](testing.md) | Unit, browser and original-resource tests; what each establishes. |

## Engine and game systems

| Document | Contents |
| --- | --- |
| [Native gameplay and actor runtime](game-runtime.md) | Actor/state ownership, goals, petting states, action queues, shared randomness, native frame updates and current integration boundaries. |
| [SCP execution and animation](script-runtime.md) | Script format, control flow, transitions, motion, sound requests, glue joins and cues. |
| [Rendering and anatomy](rendering.md) | Ball geometry, breed modifications, textures, fur, outlines, pose composition, caches and drawing. |
| [Native sprites and world objects](sprites.md) | Original scene/toy behavior, placement, contacts, attachment and resource lifecycles, with executable evidence. |
| [Behavior traits and learning](behavior-traits.md) | Trait tables, needs-related reads, modifiers, associations, relationships and saved behavior data. |
| [Pet and breed files](save-formats.md) | Save structures, individual appearance, preserved fields, checksums and copy-only editing. |
| [Game interface and runtime controls](game-ui.md) | Contained settings, pause/speed, display controls and in-game debugging. |
| [Browser file storage and recovery](file-storage.md) | Library ownership, ZIP backup/restore, storage protection and legacy recovery. |

## Plans and references

The [completion plan](completion-plan.md) is the main delivery plan.
The [browser storage plan](browser-storage-plan.md) details its storage,
migration and client-side parsing workstream.

- [Source catalog](references.md): external research, revisions, attribution and reuse boundaries.
- [Community personality and pet-file references](references.md#community-personality-and-pet-file-references): the five supplied wiki, personality, forum, archived behavior and file-format sources, with inspection notes.
- [Visual references](visual-notes.md): supplied anatomy, palette, texture and interview references.
- [Workbooks](spreadsheets.md): supplied spreadsheet copies, exports and source notes.
- [Reconstruction notes](reconstruction-notes.md): retained detailed evidence, historical priorities and implementation records.

Keep technical specifications in the relevant system document, current work in
the completion plan, and the project README limited to orientation and setup.
Preserve provenance and distinguish recovered behavior, runtime integration and
verified original-game parity. Never describe a test fixture or an unconsumed
native callback as a finished game feature.
