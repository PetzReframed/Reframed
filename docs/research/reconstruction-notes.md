# Reconstruction notes and references

[Documentation](../README.md) | [Research](README.md)

This page records detailed reconstruction evidence and component implementation contracts.
The current delivery order and completion criteria are in the [completion plan](../project/completion-plan.md).
Component evidence and test results below do not establish complete game integration.

## Research documentation

The [research docs](../README.md) collect the supplied references separately
from the implementation evidence below:

- [Repositories and websites](references.md): contents, pinned research
  revisions, relevance, version boundaries and reuse status.
- [Anatomy and visual research notes](visual-notes.md): useful anatomy, palette,
  texture and interview observations, with attributed summaries and explicit
  distinctions between community claims and native evidence.
- [Community research findings](spreadsheets.md): selected anatomy and behavior
  observations from the two Google Sheets sources, with native terminology
  cross-checks and source links.
- [Native behavior-trait values](../petz/pets/behavior-traits.md): verified name-table
  ordering, saved 23-byte behavior snapshots, native modifier decay,
  source/local trait-read timing, range mapping and read-only research probes.
- [Browser-owned custom-file storage plan](../project/browser-storage-plan.md):
  staged website deployment with local pet/breed storage, dependency resolution,
  backups and client parsing, without persistent custom files on the server.
- [Native sprite inventory](../petz/world/sprites.md): 553 `Sprite_` classes across the
  supplied native modules, a 100-class main-engine method index with secondary
  dispatch and deletion wrappers, stool lifecycle, ball animation, basket
  behavior, present/lid geometry, bowl consumption/refill, food/crumb creation,
  milk/bone rotation and attachment, brush/chew contact feedback and spray/mist
  activation and target effects, seed planting/growth and harvesting,
  mug drinking and host-entry refill, crab hiding and roaming, feather
  animation triggers and grabbability, clock wall mounting and local-time hands,
  pillow drop/use side effects and resource/removal exceptions,
  stick rotation, attachment and surface-dependent sound selection,
  hoop hold coordinates and pet-drop/grabbability ordering,
  dirt-pile initialization, rotation-controller updates and dig/fill dispatch,
  flying-disk launch, off-screen turnarounds, landing and sound selection,
  watering-can contact, target effects and loop-sound cleanup,
  tug hold/attachment, shared tugging dispatch and closest-pet selection,
  two-point scale fitting, endpoint anchoring and mouth/hand placement,
  pet-facing rotation modes and user-tug pointer/visibility entry and cleanup,
  user-tug distance/RNG decisions, finish paths, action transitions,
  target-reference commands, yaw steering/focus bounds and
  plan completion/reward dispatch, gated association learning and
  sprite-preference averaging/weighted matching and a tested read-only
  browser preference probe, complete tug candidate-filter evaluation
  and a synthetic filter inspector with native willingness/shared-RNG checks,
  relationship-memory readback, active affinity pairs and projected event requests,
  native food acceptance, deterministic food policies, scene matching and shelf-aware placement checks,
  resource-name leads and a traced Auto-Rolling Ball
  initialization slice.
  This inventories evidence; it does not implement every sprite's behavior.


## Research documentation index

[Project README](../project/project-overview.md) | [Source catalog](references.md) | [Anatomy and visual research notes](visual-notes.md) | [Community research findings](spreadsheets.md)

This is the research notebook for rebuilding Petz 5 as a browser-native game.
It records what a reference contains, why it matters, and what has been independently
verified. A reference being useful does not mean its features work in this port.

### Reference index

| Page | Contents |
|---|---|
| [Browser-owned custom-file storage plan](../project/browser-storage-plan.md) | Implemented IndexedDB pet storage for the game and a file library with ZIP backup/restore module; remaining in-game backup and storage controls, per-pet records, worker parsing and gameplay-state backups, with a final static-hosting contract without custom-data uploads. |
| [Source catalog](references.md) | External repositories, related format research, developer interview, palette resources, revision links and version/reuse caveats. |
| [Anatomy and visual research notes](visual-notes.md) | Selected anatomy, palette, texture and interview observations, native cross-checks and open questions; no imported image copies. |
| [Community research findings](spreadsheets.md) | Useful observations from anatomy and behavior references, with source links and native cross-checks; no spreadsheet or cell-export copies. |
| [Native behavior-trait values](../petz/pets/behavior-traits.md) | Confirmed 22-name table, 41 raw sprite-attitude records, saved traits and association memory, goal-class labels, token resolution, normalized lookup/personality attitude, modifier updates, source/local reads and ranges, and food-policy descriptor assignment. |
| [Native food acceptance](../petz/pets/learning-and-preferences.md#native-food-acceptance-and-placement-policy) | Category restrictions, source-updating descriptor copies, deterministic allele policies, native scene matching/shelf coordinates, exact placement bounds and read-only willingness integration. |
| [Native toy gathering and selection](../petz/world/sprite-tugs.md#native-toy-gathering-and-selection) | Area/pet-host collection, open-shelf expansion, familiarity/rooted pruning, stable adjective matching, shifted random choice and the shared-stream tug fallback. |
| [Native tug world context](../petz/world/sprite-tugs.md#native-tug-world-context) | Cursor/pet holder discovery, ordinary/strong containers, alignment and own-goal involvement, target-specific ages and combined six-mode probe validation. |
| [Native favorite-toy acquisition](../petz/world/sprite-tugs.md#native-favorite-toy-acquisition) | Saved-key/global-instance ranking, stable ties, source descriptor updates, recursive availability and extra exclusions, with a separate generic-finder browser probe. |
| [Native tug goal and plan execution](../petz/pets/tug-plans.md#native-tug-goal-and-plan-execution) | Holder-based plan handoff, signed counters/phases, synchronous jumps, all recovered user/pet tug branches, retry/failure thresholds and explicit movement/reward/scheduler request boundaries. |
| [Native pickup and swat acquisition plans](../petz/pets/tug-plans.md#native-pickup-and-swat-acquisition-plans) | Opt-in plans 64/96, docking/pounce/ledge paths, consumption, patience, swat geometry and duration, shared reward learning, and explicit earlier-stage restarts without simulated attachment. |
| [Native action setup and logical references](../petz/engine/native-script-playback.md#native-action-setup-and-logical-references) | Ten opt-in reset/action-entry primitives, exact scalar/callback ordering, logical reference bindings, per-step snapshots and explicit downstream stack/state boundaries. |
| [Native state, stack and execution readers](../petz/engine/native-script-playback.md#native-state-stack-and-execution-readers) | Pet/base state bodies, selective stack resets, raw distance/speed and mouth geometry, locomotion completion, historical snapshots and explicit remaining interpreter/physics boundaries. |
| [Native stack machinery and Fudger setup](../petz/engine/native-script-playback.md#native-stack-machinery-and-fudger-setup) | Shared-stream RAND decoding, encoded operand skipping, real word/cursor compression and insertion, raw-bit Fudger reset/alignment setup and independent historical snapshots. |
| [Native playback primitives and Fudger ticks](../petz/engine/native-script-playback.md#native-playback-primitives-and-fudger-ticks) | Bounded command-core frame yields, full stack snapshots including backing identity, eleven Fudger controls, raw stepping and the 39-controller sprite pass; explicit missing prefix/suffix and geometry boundaries. |
| [Native frame lifecycle](../petz/engine/native-script-playback.md#native-frame-lifecycle) | Reference copying, requested-controller selection, nested return, swing/light/hold updates and supported primary prefix/suffix sequencing with explicit pose observations; rectangle arithmetic and completion masks, not full rendering or physics. |
| [Native layered command playback](../petz/engine/native-script-playback.md#native-layered-command-playback) | Mutable secondary queues, primary controller commands, shared sound/loop helpers and deferred alignment/throw requests; original command metadata, shared RNG, post-publication ordering and explicit prediction/restart/audio boundaries. |
| [Native action scheduling](../petz/engine/native-script-playback.md#native-action-scheduling) | Nested primary blocks, native pet/base callback dispatch, mutable layered installation/restarts and stack push/remaining/backward scans; shared RNG, original source identities, real frame-suffix glue handoff and explicit resource/physics boundaries. |
| [Native primary actions and transitions](../petz/engine/native-script-playback.md#native-primary-actions-and-transitions) | Stored primary scripts, five-action transition construction, nested call/store/recall, peer index memory and action-entry state; native diagnostics, shared selectors/RNG and explicit resource/residency boundaries. |
| [Native gaze and dialog coordination](../petz/engine/native-script-playback.md#native-gaze-and-dialog-coordination) | Body/head/eye controllers, thirteen look/target commands, serializable native linked references, focus geometry, same-call gaze corrections and actual peer handoff with canonical captured-frame blending. |
| [Native spatial playback](../petz/engine/native-script-playback.md#native-spatial-playback) | Native cursor/case/instance/peer selectors, temporary linked references, swing targets, motion scaling, immediate blend yields and computed raw-frame offsets with root/nonroot release bookkeeping. |
| [Native sound playback](../petz/engine/native-script-playback.md#native-sound-playback) | Application gates, shared sound-name lookup, integer FX conversion, cache selection, lossless handles and native error diagnostics; cold backend results remain explicit. |
| [Native action and resource lifecycle](../petz/engine/raw-frames-and-pose-composition.md#native-action-and-resource-lifecycle) | Completion-driven downloaded-script residency, native vector restoration, shared frame-data resolution, cached-frame/memory destruction, real intrusive unlinking and frame-reference repair. |
| [Native raw-frame cache lifecycle](../petz/engine/raw-frames-and-pose-composition.md#native-raw-frame-cache-lifecycle) | Shared raw-frame acquisition/release, warm locks, cold file/header validation, cache-group maintenance and integration with queue flags, headings, offsets and downloaded-resource destruction. |
| [Native raw-frame modification and packed data](../petz/engine/raw-frames-and-pose-composition.md#native-raw-frame-modification-and-packed-data) | Mutable Move/Project kernels, cat/dog heading generation, native species-stage ordering, packed BDT decoding and original-asset parity checks. |
| [Native raw-frame species anatomy](../petz/engine/raw-frames-and-pose-composition.md#native-raw-frame-species-anatomy) | Twelve live cat/dog kernels for body, legs, face, head, ears and feet; shared packed-frame mutation, native area/balance reads, full-pipeline presets and all-frame coordinate checks. |
| [Native base sizes and packed frame directories](../petz/engine/raw-frames-and-pose-composition.md#native-base-sizes-and-packed-frame-directories) | Native first-time head/feet base-size adjustments, signed BHD size import, read-only original directories, shared cache binding and ordered BDT size-change records. |
| [Native live frame sizing](../petz/engine/raw-frames-and-pose-composition.md#native-live-frame-sizing) | Native fatness offsets, initial Cartesian scaling/rotations/radii, dynamic changes/eyes/added references/clamp, separate output buffers and original-frame comparisons across five fatness levels. |
| [Native added and head pose composition](../petz/engine/raw-frames-and-pose-composition.md#native-added-and-head-pose-composition) | Live added-record inheritance, chained offsets, added projections, head rotation and automatic tilt feeding sizing; original attachment comparisons. |
| [Native Cartesian cache and composition](../petz/engine/raw-frames-and-pose-composition.md#native-cartesian-cache-and-composition) | Native cat/dog dynamic legs, difference/blend raw composition, four-slot cache lifecycle and bounds publication in one contained inspector pipeline; original-data oracles, balanced leases and explicit retained-object/allocation boundaries. |
| [Native Cartesian retained lifecycle](../petz/engine/raw-frames-and-pose-composition.md#native-cartesian-retained-lifecycle) | Native reference-vector growth/copy/destruction, resource reference links, geometry-buffer allocation/zeroing and explicit cache invalidation replace retained-copy observations; bounded host storage and live scheduling boundaries. |
| [Native construction and first live rendering bridge](../petz/engine/raw-frames-and-pose-composition.md#native-construction-and-first-live-rendering-bridge) | BallFrameEx construction, real added-ball initialization, geometry rebuild orchestration and verified fatness scheduling; native ear extension runs in the live renderer with original-data draw equivalence. |
| [Live anatomy and actor cache allocation](../petz/engine/raw-frames-and-pose-composition.md#live-anatomy-and-actor-cache-allocation) | Native body/legs/face/head/ears/feet in real rendering, verified body-area metadata and explicit legacy compatibility; reconstructed SetupBallzCache frame/scratch allocation with host ownership still to connect. |
| [Native actor cache ownership and original raw resources](../petz/engine/raw-frames-and-pose-composition.md#native-actor-cache-ownership-and-original-raw-resources) | Real cache allocations, byte-backed scratch and native XMemory fields in contained presets; reusable original BHD/BDT host and cross-group composition with balanced source leases. |
| [Live individual resource rendering](../petz/engine/raw-frames-and-pose-composition.md#live-individual-resource-rendering) | Packed original-resource responses feed actual individual loading/rendering through native cache leases, without duplicate raw arrays or repeated breed modifications; retained cache owners and legacy API compatibility. |
| [Live state and prepared-geometry caching](../petz/engine/raw-frames-and-pose-composition.md#live-state-and-prepared-geometry-caching) | Verified BallState lifecycle, live sizing and original-trailer added pose; initial untraced individual draws use four native cache slots with original frame IDs, balanced cold leases and unchanged pixels. |
| [Live transforms and renderer lifetime](../petz/engine/raw-frames-and-pose-composition.md#live-transforms-and-renderer-lifetime) | Native live Move/Project, isolated head/coordinate math, verified BallState copy construction, long-animation cache compatibility and initial browser-storage disposal with action restoration and failed-load cleanup. |
| [Native owned-cache teardown](../petz/engine/raw-frames-and-pose-composition.md#native-owned-cache-teardown) | Verified retained, frame and XMemory destruction release actual renderer-owned cache allocations; zero-byte allocation tracking, shared-source preservation, exact final counters and unretryable partial-failure diagnostics. |
| [Traced unprojected geometry caching](../petz/engine/raw-frames-and-pose-composition.md#traced-unprojected-geometry-caching) | Actual action playback reuses immutable geometry before yaw/glue/camera projection, preserving collisions, pixels and native disposal; no fabricated dynamic BallState keys. |
| [Raw actor-state initialization](../petz/engine/raw-frames-and-pose-composition.md#raw-actor-state-initialization) | Verified Clear/Init/Invalidate preserve raw retained identities and native partial writes; the foundation for the subsequent live Cartesian bridge. |
| [Live execution-backed Cartesian state](../petz/engine/raw-frames-and-pose-composition.md#live-execution-backed-cartesian-state) | Opt-in probe current/next operations use live word/byte views, registered retained owners and bidirectional bounds; cat/dog lab samples, with explicit bootstrap and capacity-growth limits. |
| [Sound channel routing](../petz/engine/native-script-playback.md#sound-channel-routing-intentional-improvement) | Intentional improvement: independent music, ambience, pet-voice and toy/UI-effect gain/mute routes, ready for a future menu contained inside the game UI. |
| [Native tug reward learning](../petz/pets/learning-and-preferences.md#native-tug-reward-learning-and-preference-feedback) | Opt-in shared-RNG reward gate, ordered active/temporary/control reinforcement, instance-vs-class identity, sparse memory insertion/saturation/timestamps and learned preference feedback. |
| [Native sprite inventory](../petz/world/sprites.md) | All 553 discovered `Sprite_` classes; priority index for 100 main-engine bases, dispatch/deletion wrappers, container/feeding behavior, milk/bone rotation, brush/chew feedback, spray/mist target effects, seed planting/growth, mug drinking/refill, crab roaming, feather animation/grabbability, clock mounting/local-time hands, pillow drop/use behavior, stick rotation/attachment/foley, hoop hold/drop behavior, dirt-pile dig/fill dispatch, flying-disk turnarounds/landing, watering-can effects/sound cleanup, tug hold/attachment/shared dispatch/closest-pet selection, two-point fitting/anchoring/mouth-hand placement, pet-facing rotation/user-tug entry-cleanup, user-tug update thresholds/RNG/action transitions, target-reference commands, yaw steering/focus bounds, plan completion/reward dispatch, gated association learning, sprite-preference averaging/weighted matching, complete tug candidate filtering, native willingness/shared-RNG evaluation, relationship-memory/active-affinity readback and projected event requests with synthetic browser probes; 9,291 resource metadata records from the native modules. |
| [Implementation record](../setup/assets-and-running.md#what-works) | Detailed recovered structures, native addresses, renderer stages, tests and limitations. This remains the technical source of truth rather than duplicating thousands of lines here. |

## Project requirements and research inputs

- Rebuild the game itself for Microsoft Edge, not stream or embed the Windows
  executable. The goal includes the original behavior and its quirks, not just
  an animation viewer.
- Develop and run locally without Docker. Home-server packaging comes later.
- Keep all reconstructed game menu popups and dialogs inside the game context,
  rather than reproduce the original detached windows. Use contained in-game
  overlays with bounded positioning/scrolling and appropriate keyboard focus.
  This is an intentional UI adaptation; see [contained game UI](../project/completion-plan.md#contained-game-ui).
- Keep imported assets under the project so deployment does not depend on the
  original installation paths.
- The installed game and installer disk were supplied as read-only research
  inputs. Do not launch native libraries or alter those inputs.
- A saved male dog and a saved female cat were supplied as individual-pet examples. The
  [save research and inspector](../petz/formats/save-formats.md#original-save-inspector) and existing
  isolated original-copy workflow cover the recovered fields. Private saves,
  embedded portraits and original game resources are not included in these docs.
- AI variability, eyelid rendering and complete ear anatomy are fidelity
  requirements, not optional decoration.
  The ear regression was caused by excluding added-ball attachments in the
  inspector; complete breed details are on by default.
- Build a comprehensive, user-friendly advanced browser editor for `.pet`,
  `.dog` and `.cat` once their required format knowledge and safe write-back
  are ready. This is a separate deliverable, not dependent on finishing all AI.
  Keep private files local, preserve unknown bytes and export edited copies
  rather than overwriting originals.

## How to interpret evidence

| Label | Meaning |
|---|---|
| **External reference** | An attributed summary, source link or recollection. Attribution and version may be incomplete. |
| **Inspected external source** | A named file/page was read, at a recorded revision where available. This establishes what that project says or implements, not Petz 5 parity. |
| **Verified local data** | A fact was checked against the supplied installation/imported bytes. State the breed, species and scope. |
| **Native reconstruction** | Original instructions/data support a specific independently implemented algorithm. Its inputs, call order and limits still matter. |
| **Open** | A lead, ambiguity or unimplemented stage. Never silently promote it into a runtime rule. |

Pixel colors in a screenshot are not an indexed palette file. A Petz 4 chart is
not automatically a Petz 5 specification. A parser fixture is not proof of
behavioral parity. Passing isolated renderer tests does not establish a complete
game or native scheduler.

<a id="reconstruction-history"></a>

## Implementation evidence

The [native ball-surface pass](../petz/engine/rendering.md#native-ball-fills-fur-and-coat-sampling)
reconstructs original-game ball coats and fur. It supports fixed-width fuzzy scanline shifts, native circle coverage,
fuzz-adjusted texture windows and original-resolution coat pixels, with
explicit random lookup initialization and deterministic replay. It is wired
into the texture lab and verified across all 32 breeds.
[Original outline modes and highlights](../petz/engine/rendering-balls-lines-and-colour.md#native-outline-modes-and-layered-highlights)
include side-specific textured edges, thick fuzzy inset borders and the
fixed-palette layered nose material. No-sampling frames advance texture bases
without rebasing angles.
[Endpoint-owned Linez layering](../petz/engine/rendering-balls-lines-and-colour.md#native-connecting-line-layering)
also replaces average-depth connectors, fixing the flat facial wedges seen
on Calico while preserving explicit draw-after attachment lines.
[Native flat/fuzzy line surfaces](../petz/engine/rendering-balls-lines-and-colour.md#native-flat-and-fuzzy-connecting-surfaces)
add integer widths/corners, inclusive scanline coverage, separate lazy fuzz
tables, supplied line-edge modes and inherited coat sampling. Fuzz buffers
allocate in the same endpoint-owned sequence used for painting, including
prepared depth order and before/after dispatch, rather than definition order.
A regression reproduces the former 22-versus-27-draw mismatch and checks
independent CRT continuation values. Unvisited iris/tip connections no longer
allocate unused buffers; rejected-circle endpoints still dispatch eligible
lines. Live cross-consumer/multi-actor RNG scheduling remains open. Experimental
[clipped paintball markings](../petz/engine/rendering-balls-lines-and-colour.md#paintball-definitions-and-native-placement)
include parent row clipping, outlines/fuzz, original-resolution coats and
persistent texture offsets. The combined eye/native-surface pass preserves
[eye and iris materials](../petz/engine/eyelids.md#native-eye-and-iris-materials), including
parent-clipped thick iris rings and fuzz, followed by zero-fuzz lids.
Eye-parent markings are preserved beneath the iris and lid. Iris-parent
markings follow native dispatch: retained but skipped by the separate eye
pass, with no paint-coat requests or texture-history advancement. Standalone
inspection without that pass is unchanged. Full native viewport composition, dynamic palette
effects, exact depth and live eye/shading/order integration
remain open; do not label the full original renderer complete.
The low-level ball rasterizer supports opt-in
[native circle viewport admission](../petz/engine/rendering-balls-lines-and-colour.md#native-circle-viewport-admission):
the capped circle rectangle must fit wholly inside the supplied bounds, rather
than being cropped. Exact edges are accepted and fuzzy padding is unchanged.
Native landmarks also verify the separate parent-clipped bypass and the body's
skip of paint/eye/whisker dispatch after rejection. The prepared body renderer
accepts an opt-in ball viewport, retaining endpoint-owned connections and
parent coat updates while freezing paint offsets on rejected frames. Calico's
17 material frames exercise 624 circle rejections, exact wide-viewport pixels
and deterministic replay.
[Connecting-line viewport clamping](../petz/engine/rendering-balls-lines-and-colour.md#native-connecting-line-viewport-clamping)
independently clamps four vertices with asymmetric horizontal fuzz margins,
then rebuilds bounds and recenters coats. Off-port lines can become edge strips;
only point collapse is suppressed. The low-level `viewport` and prepared-body
`lineViewport` options require positive height and width greater than clamped
fuzz, with explicit failures outside that supported envelope. Calico exercises
363 clamped connectors across 17 frames (16 with changed line-only pixels),
exact wide-viewport output and separate/combined ball-line replay.
[Native whisker surfaces](../petz/engine/rendering-balls-lines-and-colour.md#native-whisker-surfaces-and-endpoint-admission)
add an independent prepared opt-in: opaque integer thin lines with inclusive
endpoints and directional ties. Their viewport rejects the whole whisker when
either endpoint is outside, rather than applying connecting-line clamps.
Root-owned order, tip colors, parent rejection and added-group activity remain
intact. Real checks cover 1,638 rasters across 16 breeds, 48 Calico endpoint
rejections and exact combined ball/line/whisker replay.
[Native whisker twitch](../petz/engine/rendering-balls-lines-and-colour.md#native-whisker-twitch-with-explicit-draw-inputs)
reproduces the counter-modulo-six gate, single random draw, asymmetric
-3..2 factors, signed half-rounding and tip-only updates before admission.
The counter is traced to the current BallState serial at `+4`, already
updated by primary dispatch after reference capture (except when pre-saved).
Rendering accepts those snapshots directly rather than maintaining a second
counter. Tests exercise repeated serials/frame IDs, signed wrapping, offset
views and immutable replay; 102 Calico surfaces match an independent
integer-rounding oracle. Live RNG seed/reseed scheduling, the update/presentation
loop, full viewport composition and draw-port ownership remain open. No
animation-frame clock or browser-random substitute is inferred; preview
controls retain their defaults.

The [native CRT random stream](../petz/engine/randomness.md#native-crt-random-stream)
reproduces MSVCRT's 32-bit recurrence and 15-bit output, explicit reseeding and
checkpoint restoration. Timer seeding uses the verified unsigned millisecond
sample divided by 17. A shared instance feeds existing native consumers without
changing their draw rules; a 58,851-draw mixed-consumer regression matches
independent system CRT checkpoints. Native landmarks also pin later field-based
and timer reseeds, so one startup seed cannot stand in for the whole lifecycle.
Live seed values, reseed timing and complete consumption order remain open.
The research tracer and default playroom random sources are unchanged.

[Native LNZ parser reseed boundaries](../petz/engine/randomness.md#native-lnz-parser-reseed-boundaries)
identify an asset-loading consumer separate from script selection:
seed-plus-one fills 26 letter slots in reverse order, while each block parse
reseeds with the original seed and resets a separate indexed cache. Normal
completion and the registered typed-error path timer-reseed the shared stream
rather than restoring its previous state. Executable-backed tests pin these
boundaries. The 150-entry script-selector API remains separate and unchanged.

[Explicit-seed LNZ choice evaluation](../petz/engine/randomness.md#explicit-seed-lnz-variation-selection)
resolves numeric branch groups through the verified reverse letter table
and shared indexed/sequential cache. It requires a supplied unsigned seed;
existing callers still skip variations. Independent CRT vectors cover all
26 letter slots, and all 71 supplied LNZ resources pass seeds zero, one and
`0xffffffff`. Invalid directives and cache-budget overflow fail with line
numbers. This is a pure single-block adapter, not seed discovery, external
inheritance resolution, live reseeding or automatic pet generation.

[Explicit-seed model preparation](../petz/engine/randomness.md#explicit-seed-model-preparation)
threads an opt-in Python `variation_seed` through supported geometry,
materials, adult/juvenile age metadata, and species-master inheritance.
Seeded output records its seed without inventing an original pet seed.
All 32 breeds pass seeds zero, one and `0xffffffff`; selected model payloads
change in 22, 23 and 23 breeds respectively. Exact-field and replay tests pass,
and aggregate digests pin all 128 unseeded model/age outputs, accounting only
for the later native outline-color correction described below.
Varying adult texture lists fail explicitly until resource lookup is
seed-aware. External inheritance and complete juvenile appearance remain
unsupported; HTTP/UI defaults and resolved saved-pet definitions are unchanged.

[Explicit-seed HTTP preparation](../petz/engine/randomness.md#explicit-seed-http-preparation)
accepts a strictly validated `variationSeed` on model, global-frame, age, and
texture-inventory requests. Related requests use the same explicit seed;
selected inventory preparation does not replace the unseeded definition cache.
Texture URLs keep their explicit index/color keys under the unchanged-list
guard. Browser controls remain unseeded, and saved-individual previews reject
seed queries. This selects LNZ rows, not script/fuzz/twitch random streams or
a complete native actor lifecycle. Browser checks pass 2,112 seeded geometry
frames and six Calico material frames with changed pixels and exact replay;
the existing default and saved-pet checks remain green.

[Stored LNZ seed inspection](../petz/formats/save-formats.md#stored-lnz-variation-seed) exposes
the unsigned value at file offset 895 as `lnzVariationSeed`. Native getter,
pet-info assignment, and packed writer/reader evidence establish the mapping.
The private male-dog/female-cat sample copies contain 4361/29423, independently checked.
Header-only inspection remains unchanged; prefix mode marks the payload
unverified, while whole-file mode checks it. The value is read-only provenance:
saved definitions and previews are not rerandomized. The native loader's
zero-seed draw policy and the separate XSex reseed field are explicitly
distinguished from this stored value.

[Native definition palette aliases](../petz/engine/rendering-balls-lines-and-colour.md#native-definition-palette-aliases)
initialize base/added ball fills and outlines plus explicit line colors
with `0 -> 244`, `255 -> 245`, `8 -> 248`, `9 -> 7`. Executable-backed
regressions distinguish these from later runtime circle aliases; endpoint
inheritance, absent outlines, saved resolved indices, and raw paintball fields
retain their contracts. The 840 raw-zero added outlines across 32 breeds
include **488 white-to-black RGB corrections across 19 breeds**; the remaining
palettes already have black at zero. Reversing only those fields recovers the
old 128-output digest exactly. Four real Calico surfaces verify precisely
28 corrected outline pixels with all other pixels and coverage unchanged.
Stored-seed male-dog/female-cat sample model outlines match the immutable saved
appearances. This does not reconstruct the rest of inheritance or saved
appearance from a seed.

[Native LNZ section boundaries](../petz/engine/randomness.md#native-lnz-section-boundaries-and-comments)
close sections on blank lines, retain the first repeated section and
strip both native comment forms without treating comment-only lines as
section boundaries. The shared importer no longer appends orphaned rows or
duplicate-section payloads. All 32 installed breeds retain identical complete
texture-model outputs, and saved-pet/playroom plus imported-texture regressions
pass. No random appearance is chosen or new preview control added.

The [native surface lookup owner](../petz/engine/surfaces.md#native-surface-lookup-ownership)
models the verified draw-port flag and one-time global circle-fuzz guard.
Unflagged preparation consumes no circle samples; the first flagged request
consumes 58,695, and subsequent ports reuse the tables even when the shared
stream is reseeded. Lazy line-table growth uses the current stream without
discarding old rows. Saved-individual previews share this owner without
changing their random source or defaults. Native stride-packed port memory
and the first flagged port's place in the full initialization order remain
outside this adapter.

The [main backing-port startup path](../petz/engine/surfaces.md#native-main-backing-port-initialization)
distinguishes the optional unflagged port from the always-requested,
flagged 24-bit backing port. The latter adds 128 pixels on every side and
shifts its drawing origin by the same amount. Native clipping therefore
extends beyond the visible window: a 640-by-480 source uses logical bounds
`[-128, -128, 768, 608]`. Regression coverage checks all four exact edges,
one-pixel parent rejection, captured whisker sample requirements and reverse
replay. These are evidence and tests for existing explicit viewport APIs,
not automatic screen placement or a complete startup RNG schedule.

The [explicit actor-rotation path](../petz/engine/rendering-size-and-anatomy.md#explicit-native-actor-rotations)
carries caller-supplied yaw, pitch, roll and resolved tilt through prepared
geometry, coat bases, both eyes, paintball projection, bounds, shading and draw
order. Its native XZ/XY/YZ/YZ order differs from head rotation. Group timelines
also preserve rotated inactive-slot depth and unvisited scratch tails.
Edge checks cover all 32 breeds' geometry and complete Calico material replay.
This is not a general XYZ preview camera or automatic playroom swing support;
live lifecycle wiring remains open.
[Automatic native tilt](../petz/engine/rendering-size-and-anatomy.md#native-automatic-tilt) resolves opt-in
`tilt: "auto"` requests from the -7 native baseline, yaw and the second key
ball's raw rotation. Forced values remain unchanged; the derived value reaches
geometry and all material bases without changing neutral defaults.
[Coordinate modifiers](../petz/engine/rendering-size-and-anatomy.md#native-coordinate-modifiers) add
per-axis fixed-point scale offsets and auxiliary rotations before primary actor
rotation and final short storage, in body and dynamic-group snapshots.
Radii and material orientation bases stay unchanged; transformed centers feed
bounds, shading and depth. BigInt arithmetic, Fudger-output integration and
all-breed Edge checks cover the opt-in path without enabling live scheduling.
The [BallState-to-geometry bridge](../petz/engine/rendering-size-and-anatomy.md#ballstate-to-geometry-bridge)
reads these transforms, head angles and both scale factors directly from
explicit state snapshots. It honors the native forced-tilt byte and returns
detached states with automatic tilt resolved. Tests exercise cache key timing
and compare 704 real-breed frames against explicit group preparation.
Pose/resource construction, external cache invalidation and live scheduling
remain caller-owned; this is not a complete actor serializer.
[State-derived eye sizes](../petz/engine/rendering-size-and-anatomy.md#native-eye-size-state-offsets) opt in
to the right/left low-word offsets from BallState before reference inheritance
and final radius clamping. Controller-to-eye-pixel and cache tests cover the
connection; all 704 real-breed state frames also compare asymmetric eye offsets.
Existing explicit offsets and default inspector behavior are preserved.
[BallState eye playback](../petz/engine/rendering-size-and-anatomy.md#ballstate-eye-playback) lets prepared
previews consume closure/slant and gaze snapshots directly, without manual
timeline extraction or reapplying geometry transforms. Synthetic controller
tests and 17 Calico material frames match explicit decoding and replay.
This remains opt-in; it does not schedule live eye updates.
The neutral-view [saved-appearance preview](../petz/formats/save-formats.md#animated-individual-appearance-preview)
exposes opt-in native eyelids/iris materials with seven explicit local
expression presets. Edge checks cover local rebuilds without resubmitting
definitions, exact opt-out pixels, save preservation, error recovery and reset.
These presets do not infer saved emotions or schedule blinking/gaze. The
camera-driven playroom retains its existing renderer defaults.
The same saved preview optionally replays the prepared reset-once native
draw order, requiring the eye pass. Female-cat sample frame-by-frame pixel comparisons and
female-cat/male-dog sample UI checks cover replay, local rebuilds, exact opt-out and control
reset without save changes or additional definition submissions. This is static
group preparation, not live ordering/reset scheduling.
Individual depth shading is an independent contrast-zero opt-in. The
existing response supplies bounded indexed tiles and per-color lookup tables
from the verified server remapper, allowing local coat-color changes without
additional submissions or save/cache writes. The female-cat sample's 17 frames match direct
native shaded rendering with 33 added remaps; female-cat/male-dog sample controls retain exact
opt-out and error recovery. Live contrast scheduling and the camera-driven
playroom remain unchanged.

The playable idle work includes the native
[CatMoment decision/timing state](../petz/pets/goals.md#catmoment-runtime-state):
viewport sampling, look/roll commands, script-result gates, action changes and
the final-action-before-stop sequence. It is not yet connected to the playroom.
CAT 13's callback block preserves both original paths with explicit shell
context, including the else call to CAT 1348 even though both paths draw the same
29 frames. Callback dispatch, counts, operand order and failure behavior are
tested against native landmarks. Live look and layered-action dependencies
remain; both idle branches must work before replacing
the placeholder animation loop. No new inspector option or guessed animation
playlist has been added.

The SCP look commands have explicit runtime state transitions: restored
distance defaults, head/iris aim targets, cleared tracking, exact shell-rectangle
random sampling and the same-call user-look glue retarget. Tests connect their
targets through easing and BallState outputs into head geometry without snapping
or resetting roll. This does not yet enable the opcodes in the bounded runner or
playroom; live script/update scheduling and geometry feedback remain required.

Native `playLayeredAction3` dispatch starts explicit secondary slots using
the same selector/preparation path as restarts. It preserves flags and displayed
frame pairs until the later secondary pass, including deferred base sampling.
All four actual CAT 1316 variants used by CAT 816's idle branch are tested with
both repetition outcomes through completion. CAT 816 variant 15's final
`setFudgerTarget2(59, 30)` is decoded as the both-eyelid-closure group,
not a single channel 59. Native grouped target dispatch preserves dynamics,
slants and unrelated channels; tests carry its targets through easing,
BallState outputs and native lid pixels without snapping. These command
primitives are not automatic idle playback: live primary scheduling and
playroom eye composition still need integration.

The incremental primary command phase connects look, Fudger-target and
layer-start handlers to a retained cursor and shared actor state. It stops at
one primary frame, defers future random draws/effects, and reports completion
on the last consumed frame. Original CAT 210/146 actions are tested end-to-end
through this phase. Counted, chance, callback and else blocks retain their
native state across frame yields, including signed counts, the 999 sentinel
and per-depth previous results. Native skip traversal discards standalone
random-frame draws but does not sample random command operands. Explicit
nine-level/20,000-instruction safety bounds prevent unsafe nesting and
frame-free hangs. It is not the full scheduler: post-primary updates and
shell-tick gating remain separate, and no unsupported idle branch is
silently omitted.

Native stored-action preparation selects the requested variant before
bridge variants, expands sequences in native order, and retains the injected
action-start, alignment and action-done commands. It advances queued state
without confusing it with live state and preserves the explicit transition
suppression/preserve gates. All three original CAT 1348 call-target variants
are tested. The incremental executor applies action-start/done state changes,
resets action counters, retains alignment requests and disables yaw aiming on
completion without snapping or resetting dynamics. Original CAT 1348 variants
also run through their complete primary queues using explicit bounded runtime
fixtures. Partner-interruption and repeated-completion recovery paths still
fail explicitly. Ordinary primary calls prepare all repetitions, execute
child queues and restore parent queued state/current action. Native lookahead
consumes raw randomness even for nonpositive repetition counts; block results
remain shared across calls. Both complete original CAT 13 callback branches
pass through the incremental executor, including the real CAT 1348 child
call and return. Native evidence places alignment consumption inside primary
frame dispatch: an intermediate frame is glued and saved before dispatch resumes,
without yielding it. The bounded command-only entry point still only retains that request;
pending-alignment frame results are not yet native emitted-frame parity.
The shared geometry cache supports Cartesian points, and glued rectangle
movement preserves the selected ball's screen anchor, native repeated-query
order and conditional signed depth adjustment. Normal state movement delegates
nonnegative glue selectors to this helper. The geometry-aware primary
dispatch entry point consumes those intermediate frames, captures reference
snapshots with explicit resource-reference containers, preserves destination
container identity and applies the native saved/change/serial gates. It retains
sticky user-look correction across commands and child returns, uses live reference
frames for completion checks and leaves rectangle commit to the later pipeline.
Both original CAT 13 branches also run through this entry point with bounded
geometry fixtures; a subsequent action consumes 8810 and first yields 8811.
Geometry-aware primary exit copies the requested state glue selector into
BallState `+0xa0`. A separate post-Fudger geometry stage caches body alignment
before local glue correction, preserves reference snapshots, and distinguishes
invalid local selectors from BallState-driven glue. Its cached angle feeds
next-call random look. Native Fudger advancement covers idle, suspended,
aim, drift, timed alignment, coasting and swing modes 6/7, including forced-target priority,
inclusive aim limits and the original 10,000-iteration braking-estimate cap.
The actor adapter preserves channel order, breed-relative scales, mode gates,
self-output channel 58 and group activity/geometry/order updates. Both CAT 13
branches pass through it before post-Fudger geometry, using explicit
idle-channel fixtures and fixed geometry rather than inferred initialization.
Tracked refresh, swing target setup and explicit secondary slots advance
through the shared primary-update pipeline described below.
Swing uses an explicit target hold point and resource divisor, grows its actor
length from the actual rectangle when requested, and configures pitch/roll
without advancing them until Fudger stepping. Mode 6/7 setters retain angular
momentum on same-mode updates, reset on mode changes, and both use the verified
gravity/damping routine. Prediction restores target references, actor parameters
and controller histories. Both CAT 13 branches have explicit swing and
child-owned prediction regressions. Live target acquisition and x87 numerical
edge parity are not inferred.
Post-geometry motion advances explicit positional requests with float32
storage and unspilled-sum movement, then steps zero-seeded Y/X translation
channels in native order. Both CAT 13 fixtures also traverse this stage with
an explicit inactive request. Old actor hold-point capture and the pet scene
constraint adapter preserve signed midpoint arithmetic, script/area gates,
ordered foot/ground sampling, the strict five-pixel override and partial room
overlap. Both CAT 13 fixtures traverse this stage with explicit bounded area
inputs. Ground eligibility, foot-policy predicates and point/height samples
remain caller-resolved; live scene integration is not inferred from fixtures.
Native primary execution handles cue operands and per-invocation mask reset,
retaining cues across child returns and consumed alignment frames. Contact
dispatch visits paired foot cues and cue 27 in native order, forwarding exact
point/species/kind/flag arguments to a required synchronous sink. Installed
CAT 15 emits contacts on frames 2815 and 2818; both CAT 13 fixtures also pass
through the no-cue path. The DownloadArea/TransitionArea consumer samples
explicit surface grids and requests native sound IDs followed by the gated
`Sprite_Foot` effect. The final contact flag suppresses sprites, not sound.
Surface coordinates clamp only for lookup; sprite requests retain the original
point. CAT 15 verifies two ordered sound/foot request pairs and two random draws.
This is request verification, not live sound/world effects: sound resolution,
sprite allocation/world insertion and unrestricted positional prediction
remain unfinished. The common rectangle/hold-point setters publish actual
geometry, invalidate local or parent-sprite state, select scene/game bounds and
apply ordered correction with native auxiliary-cache midpoint arithmetic.
Parent dirty-region propagation requires an explicit synchronous sink.
Both CAT 13 geometry fixtures publish after contacts, then rebuild completed
queues with an unexecuted `alignScripts0` tail without dropping parent/block
state. Channel-only setup/go defers pending Fudger initialization until this
post-publication stage: a cursor-preserving lexical scan counts remaining
frames, samples random frames but skips random operands, and stops at alignment
or action boundaries. Zero-frame scans leave targets pending; successful
processing clears the per-invocation flag. Positional setup reads key/X/Y
and cancels an earlier same-invocation deferral. Bounded clone/predict/restore
uses the shared primary-update orchestration, which both CAT 13 fixtures
also use. It restores actor fields and the current queue cursor without
rewinding random draws, shared group/cache changes or parent invalidations.
While a snapshot exists, prediction skips scene constraints/contacts but still publishes rectangles,
then derives float32 motion from the predicted actual midpoint or ball point.
Root- and child-started prediction also execute loop/callback/chance/else blocks,
pending alignment frames and nested setup/go. Nested initialization reuses one
snapshot and may consume it before the outer prediction ends, so later scene
effects can resume. Completion-rewritten words remain shared when the saved
cursor is restored; invalid cursor/block restoration fails explicitly rather
than reviving old words. Browser-specific depth and shared work budgets bound
recursive prediction, with exact-threshold tests. Ordinary child actions can
execute and return during prediction; restoration selects the snapshot's saved
allocated queue slot, retaining its latest words even after child return/reuse
within a single update. Only its cursor rewinds: parent cursors and saved return
metadata stay shared. Restored parents may therefore resume beyond the original
call, including at a completed parent's rebuilt queue. Incompatible restored
block counters and progressed parent cursors still fail explicitly.
The stored selector cursor rewinds with
actor state, while external random draws remain consumed. Both CAT 13 callback
branches have installed root- and child-owned prediction regressions, with
snapshots at depths one and two. Nested requests can consume a root snapshot
and later create a child-owned one. External snapshots remain unsupported.
The shared full-update orchestrator advances up to five explicit secondary
slots after primary dispatch and before Fudgers/geometry, including when primary
execution completes without yielding. Layered starts emit in the same update;
restarts retain their rendered pair until the following update, and completion
clears it. Starts/restarts share the latest actor selector. Both CAT 13 branches
are tested alongside installed CAT 1316 frames in a harness-supplied combined
schedule, not an invented installed behavior. Tracked-look refresh runs
between primary dispatch and secondary frames/Fudgers, using the current pose,
actual actor rectangle, earlier alignment cache and authoritative controller
limits/targets. Eyes-only refresh leaves head targets unchanged; absent targets
skip geometry/context reads. Script look commands clear tracking before refresh.
Prediction executes refresh and restores tracked references/targets/pose without
rewinding raw draws. Both CAT 13 branches exercise this with explicit target and
geometry snapshots, not autonomous world tracking. Live target acquisition
remains unfinished.
Positional prediction advances secondary slots and permits
layered starts. Restoration rewinds actor slot metadata, rendered pairs and the
selector, but retains shared words, cursors and pending-base-prefix progress,
including through replacement, completion and nested snapshot recreation.
Both CAT 13 child-owned prediction paths cross an installed CAT 1316 restart
and resume at the progressed secondary cursor. Exact prediction-budget tests
also cover secondary restarts. Channel-only alignment performs no speculative
updates.
A CAT 13 frame-window integration uses harness-supplied alignment and loop
commands, not an invented installed action.
The other deferred native hook initializes `throwMe0`,
not a second alignment request, and is also still unsupported.
All five installed `SPR/FOOT_*` resources decode through a bounded `FootA`
parser and `/api/foot-sprites/{code}`. Palette-explicit browser rasterization
preserves transparent runs and opaque palette zero. All 22 frames have
resource/pixel hash and raster regressions; CAT 15 preloads and rasterizes real
`G1` pixels at its request boundary. CAT 15 also applies the shared setters to
size and place the fixture foot sprites. Live palette initialization, world
registration and timing are not inferred from these fixtures.
Talking tokens, recall/store calls, native resource lifetime integration and
remaining post-primary updates are unfinished, so this is not automatic idle
support and the playroom loop remains unchanged.

1. **Head/eye lifecycle:** rendering supports iris gaze modes, native iris
   aiming, lids, explicit easing and blink feedback. The
   [normal-update eyelid slice](../petz/engine/eyelids.md#verified-normal-update-eyelid-slice)
   verifies blink-before-state dispatch and the script wrapper's same-tick
   completion-bit gate, with deterministic feedback regressions.
   [Explicit screen-target helpers](../petz/engine/look-targets.md#explicit-screen-target-conversion)
   also reconstruct neck-point translation, iris division and bounded head
   target conversion; pet-specific head aim defaults are separately verified.
   The [tracked-target refresh](../petz/engine/look-targets.md#tracked-target-refresh-before-easing)
   samples hold points and pre-easing geometry, preserves eyes-only/no-target
   gates, and precedes swing, secondary scripts and Fudger updates. The alignment
   cache is rewritten later.
   [Prepared geometry input](../petz/engine/look-targets.md#prepared-geometry-input-for-tracked-refresh)
   derives the neck and padded frame origin from sized Cartesian poses,
   preserving omissions, zero-radius bounds and short storage. Recover the
   live pose/cache, sprite identity, intervening effects, other update paths and
   drawing cadence before enabling native look commands.
   [Explicit secondary-frame composition](../petz/engine/look-targets.md#explicit-secondary-frame-composition)
   handles caller-selected frame pairs, rotated offsets, size changes and
   jaw/tongue correction before preparation. Secondary-script execution and
   automatic frame-pair selection remain unresolved.
   [Stored frame selection](../petz/engine/look-targets.md#stored-frame-ids-to-imported-poses)
   maps primary and secondary resource IDs from explicit state packets
   into imported texture frames. Negative/equal slots skip in native order;
   an unimported active resource remains an explicit unresolved input rather
   than being guessed absent from the original game.
   [Plain secondary advancement](../petz/engine/layered-actions.md#plain-secondary-script-advancement)
   consumes one prepared frame word per counted slot and clears exhausted
   one-shot streams on the following update.
   [Explicit secondary restarts](../petz/engine/layered-actions.md#explicit-secondary-action-restarts)
   reselect resolved frame-only variants using a supplied 150-entry native
   selector snapshot, preserving signed remainder, delayed base-frame setup
   and unchanged rendered pairs during restart. General control tokens
   and live resource selection remain open.
   Caller-supplied streams feed the all-breed state/composition/cache trace.
   [Explicit selector initialization](../petz/engine/randomness.md#explicit-native-selector-initialization)
   fills 150 entries from raw `rand()` samples shifted right by two.
   A separate cursor reset consumes one additional shifted sample modulo 150
   without refilling the table. It is traced to script-load entry before
   file I/O, not each secondary restart, with three verified direct callers.
   [Shared operand consumption](../petz/engine/layered-actions.md#shared-selector-consumption-by-script-operands)
   evaluates one literal or `rand2` from an explicit word stream using the
   same table/cursor as secondary selection, preserving signed overflow,
   remainder and draws for fixed-result ranges. The native CRT stream and
   timer-seeding arithmetic are implemented; live seed/reseed timing, complete
   shared consumption order and lifecycle dispatch remain open. Integration
   fixtures still provide explicit inputs rather than assume a session seed.
   [Native sequence preparation](../petz/engine/layered-actions.md#preparing-native-random-endpoint-frame-sequences)
   evaluates literal/random endpoints in order and expands one inclusive
   sequence into at most 4096 plain frames. Emission/replay does not resample;
   the resulting selector feeds subsequent secondary reselection. Real cat/dog
   fixtures compare explicit fixed-range random endpoints against their
   imported literal sequences. Whole-script preparation remains open.
   [Selected-variant preparation](../petz/engine/layered-actions.md#selected-variant-sequence-preparation-on-restart)
   accepts explicit frame/sequence restart inventories alongside prepared
   variants. Only the chosen program is evaluated, before the next slot's
   selection; playback retains its prepared frames and another restart
   resamples. The existing prepared-frame importer remains literal-only.
   [Imported secondary actions](../petz/engine/layered-actions.md#importing-frame-only-secondary-actions)
   prepare every variant from an explicitly selected SCP source, reusing
   literal-frame/sequence decoding without filtering unsupported variants.
   Real cat361 and dog45 fixtures run through reselection, composition,
   rectangle feedback and exact rendering. Resource ownership and general
   commands remain outside this bounded importer.
   [Mixed frame programs](../petz/engine/layered-actions.md#preparing-mixed-frame-programs)
   append literal frames, deferred random tokens and multiple sequences
   in source order, with 4096 encoded words across an action and 4096 prepared
   queue words per selected variant. Random frame triples count as three words;
   only sequence endpoints sample during preparation.
   [Frame-boundary sequences](../petz/engine/layered-actions.md#preparing-sequences-to-native-frame-boundaries)
   expand `sequenceToEnd1`/`sequenceToStart1` against explicit imported
   BDT header flags, with inclusive traversal and selector-based random starts.
   Texture models expose unsigned `frameFlags` aligned with resource IDs.
   Missing frames fail rather than treating array edges as native boundaries;
   import, selected-only restart and the cumulative queue budget are wired.
   Real cat/dog flags drive synthetic forward/backward rendering scenarios.
   [Imported sequence actions](../petz/engine/layered-actions.md#importing-frame-and-sequence-secondary-actions)
   retain mixed frame/sequence variants, runtime random triples and literal-bound `rand2` endpoints
   without evaluating them. A separate read-only API preserves variant order,
   rejects unsupported variants as a whole action and feeds the selected-only
   preparation path. Original cat/dog sequences and explicit random test
   copies run through rendering, including real multi-sequence cat168/dog8;
   general control commands remain open.
   [Runtime random frames](../petz/engine/randomness.md#runtime-random-frames-use-a-separate-raw-source)
   resolve explicit queued `rand2` tokens through raw `rand()` samples,
   not the selector table. Deferred base lookup and playback draw separately,
   restoring only the queue cursor. Signed-span behavior, draw counts and
   fixed-range rendered traces are verified. Import/preparation preserves
   top-level random tokens without drawing, including through action restarts;
   nested expressions and command-shaped runtime bounds remain unsupported.
   [Unglued rectangle feedback](../petz/engine/look-targets.md#unglued-draw-rectangle-feedback)
   translates/resizes explicit draw rectangles and feeds the next look
   sample, distinguishing fresh bounds from short-restored cached bounds.
   [Cache-backed state queries](../petz/engine/look-targets.md#cache-backed-state-and-rectangle-queries)
   compare explicit BallState bytes, select the four-slot round-robin
   bounds cache and temporarily rebase the previous state's transform packet.
   Hits preserve the replacement cursor; generation snapshots keys before
   transform outputs change. Live state generation/invalidation timing,
   full Cartesian buffers, glued movement and automatic actor placement
   remain unresolved.
   [Verified look-output fields](../petz/engine/look-targets.md#verified-look-output-fields-in-ballstate)
   connect existing head/eye/iris traces to those snapshots without
   replacing unknown state bytes. Decoded outputs drive preparation and
   rendering; eye-only and inactive-iris changes remain part of the cache key.
   These are current channel outputs, not target setters or a complete live
   BallState constructor.
   These helpers are not a live scheduler or x87 numerical-parity certification.
2. **Rendering fidelity:** use the anatomy charts to check species IDs and
   added-ball parents; retain the working ear surfaces. Research remaining
   dynamic palette effects, live whisker counter/RNG scheduling and full native draw-port
   ownership independently. Native connecting surfaces include centered,
   original-resolution inherited coats with explicit endpoint metadata, alongside
   their verified widths, fuzz, outlines, endpoint-owned layering and opt-in
   vertex clamping. Circle admission, line clipping and whole-whisker endpoint
   admission remain independent gates.
   Paintball definitions, native candidate bounds, parent-clipped pixels and
   persistent texture offsets are tested across the supplied breeds and exposed
   through a separate opt-in. Ordinary ball stamps are not equivalent.
   Static colors remain the default; live color-group/shade state and layered-highlight
   parents remain unsupported. The eyelid pass skips iris-parent markings,
   matching the native iris dispatch gate rather than rejecting the model.
   Eye-parent markings reuse the prepared parent surface before iris/lid composition.
3. **Palette semantics:** preserve numeric indices, distinguish raw LNZ aliases
   from resolved colors, and separate community palette-swap extensions from
   native Petz 5. Do not treat magenta RGB as a universal transparency rule.
   [Native color snapshot and paint-resolution probes](../petz/engine/rendering-balls-lines-and-colour.md#native-color-snapshots-and-paint-color-resolution)
   decode the 15-group/512-ball snapshot and verify paint reset, runtime
   overrides, signed shade-band clamping and distinct alias stages.
   All 483 imported markings retain their static RGB values with explicit absent
   overrides. An immutable snapshot adapter updates masked base/added fills,
   inherited lines, eye/iris/lid metadata and paint-group material/coat requests
   at zero shade. No-op snapshots preserve all 32 breed models and native pixels;
   an explicit Calico snapshot is rendered with exact replay. The inspector
   accepts an opt-in, browser-local 2,628-byte color-state file (not a pet
   save), including remap colors absent from the static swatch catalog.
   Clear/opt-out restores definition colors; breed/catalog changes discard the
   file. Malformed inputs, read/source failures and stale asynchronous
   completions are covered by browser regressions.
   [Stateful parent-shade probes](../petz/engine/rendering-balls-lines-and-colour.md#stateful-native-parent-shade-probes)
   implement the separate 512-slot shade/depth cache: signed reference
   midpoint, strict greater-than-ten depth threshold, added-group activity gating,
   signed rounding and `[-6, 6]` clamping. Inputs remain explicit; no guessed
   projected depths drive visible rendering. Paint resolution reuses the
   shared shade-band kernel, while native line evidence identifies averaging
   both endpoint shades rather than copying one endpoint's shaded RGB.
   A prepared-pose adapter derives the unpadded full-width Z span and
   imports the second/ninth key-ball references. All 32 breeds / 704 frames
   verify state replay at explicit zero contrast; Bunny's `-1` reference
   correctly disables updates rather than inheriting the ordinary cat key.
   Group activity is not ball size; zero-size active attachments remain
   eligible. A separate default-off **Prepared native depth shading (contrast 0
   probe)** applies those states to body/line/paint materials and per-frame
   coat remaps. Eye/iris/lid fills remain unshaded; ordinary masked body fills
   do not bypass shading. Either endpoint mask forces line inheritance, using
   the average of both endpoint shades rather than an already-shaded RGB.
   All 704 material frames pass, with at most 53/64 requested sources;
   actual Calico snapshot/coat rendering and UI replay, exact opt-out, source
   errors and cancellation are checked. Original remap dimensions are enforced.
   Live contrast/state capture, changing snapshots and exact native depth/RNG
   scheduling remain open; the ordinary inspector still defaults to static colors.
   [Stateful ball-order probes](../petz/engine/rendering-balls-lines-and-colour.md#stateful-native-ball-ordering-probes)
   recover persistent adjacent sorting, strict zero/four-unit thresholds,
   eye/head repairs and the fixed, non-complete mouth correction schedule.
   All 704 poses exercise both sort-only and complete face-corrected replay.
   A separate default-off **Prepared native draw order (reset-once probe)**
   uses exported head/mouth keys and native right/left eye-field order.
   It sorts all slots in the native active prefix before draw filtering, preserves connector and
   parent-paint/iris/lid composition, and requires native sizing/surfaces,
   breed details and the eye pass. Tests cover 416 face-corrected frames,
   actual Calico pixel changes, exact all-frame opt-out and combined
   snapshot/shading replay. Live reset triggers and custom draw callbacks
   remain open; the playroom and default inspector order are unchanged.
   Native ball fills/outlines/fur, connecting-line surfaces/coats and clipped
   paintball markings also
   run by default in the playable saved-pet renderer and individual appearance
   preview. Page-scoped fuzz tables survive animation/action rebuilds; inherited
   line and paint-only coats use the saved Texture List. Paint offsets consume
   actor yaw after raw/head transforms using the verified fixed-point kernel.
   Preview-camera changes rebuild paint history for exact replay, but the camera
   and actor texture orientation remain approximate. Female-cat/male-dog sample gameplay regressions and
   six frame/camera pixel comparisons verify the integration and saved-state
   preservation, not original-game visual parity. Native eyes, shading
   and persistent ordering still need integration into that playable path.
   Prefix eligibility follows the last active or head-flagged added ball,
   not visibility/radius: inactive interior slots remain sorted, while
   ineligible tails remain stored but unsorted. All 32 stock prefixes still
   span their complete models. Group-reset evidence identifies positive-activity
   mask changes and permutation-preserving prefix repair, not identity resets;
   the order transition implements exact first-eligible-tail swaps for
   explicit zero-threshold prefix changes. Shrink/grow replay retains all
   stored slots and rejects invalid non-reset prefixes. The prepared adapter
   uses this same transition, but live group events are still not inferred
   by the reset-once inspector.
   A separate observation/draw lifecycle caches activity-sign masks and
   latches resets across multiple group updates, even when an off/on sequence
   returns to the previous mask. Prefix repair happens at observation;
   depth sorting consumes the pending reset at draw time. The fixed-group
   inspector uses this lifecycle without changing its schedule. The probe
   validates 16 activity slots and declared group ranges. Its order-side
   single-group command honors the current `-1` lock and unchanged-value
   guard; setter force refreshes observations but does not itself force a
   zero-threshold draw. Activity words, masks and skipped-command results
   remain detached. A separate transactional added-group cache probe
   restores matching original offsets and own diameters, preserves referenced
   diameter caches, uses unsigned-word percentage scaling, and refreshes all
   added activity caches only for applied commands. Signed binary64 rounding
   is shared with shading; overflow rejects without committing partial state.
   Definition-seeded regressions cover 192 updates across 923 additions in all
   32 breeds, including exact 100% restoration. These caches are not final radii
   or native captures. An explicit added-pose consumer uses cached offsets
   and signed activity through the eligible prefix, preserves inactive rotation
   bytes and untouched tail records, and reconstructs active parent chains with
   signed-short wrapping. All 4,224 stock-breed activity/frame comparisons match
   the static attachment reference. A shared cached-radius consumer applies
   frame changes, eye-word offsets, cached reference inheritance and prefix-only
   clamping; 8,448 radius-frame comparisons include neutral/non-neutral fatness
   and all 15 stock reference-sized additions. Inactive references can retain
   positive radii, so draw visibility must still check activity separately.
   Explicit prepared activity reaches ball/line/paint/whisker draw gates,
   native bounds and shading, coat requests and persistent texture histories.
   Exported omission flags stay independent from group inactivity. Regression
   checks preserve 704 stock bounds frames and 51 Calico renders, plus eight
   inactive-group pixel comparisons. This adapter requires matching prepared
   geometry; automatic geometry and reset-once ordering reject activity
   timelines rather than infer live commands. A separate explicit command
   timeline composes cache updates, added poses, activity-gated head
   rotation, uniform point scales, radii and persistent order. It preserves
   intermediate off/on prefix swaps and native inactive Z carry. Both Project
   Ball passes share the existing integer kernel; the added pass can use
   inactive or trailing scratch endpoints without rebuilding children.
   Projection off/on checks cover 1,408 stock frames, all 646 projection rows,
   14,080 carried depths and 34 Calico renders. Per-frame scratch inputs remain
   explicit; live scheduling, actor transforms, native x87 edge equivalence
   and presentation-event capture remain separate.
   The default preview is unchanged.
4. **AI, genetics and history:** the interview and behavior workbook point
   toward object properties, competing drives, inherited traits and feedback.
   All 22 workbook behavior-trait names and their name-table order match native
   data. The shared modifier update, GetTraitValue2 value-field read path and range mapping
   are implemented as explicit probes; per-trait semantics and live caller
   scheduling remain unverified. The saved 22-record behavior snapshot is
   readable in an explicit delimiter-framed inspector. Saved association matrices
   and normalized targeted/untargeted lookups are also decoded. The native
   personality-goal getter's default comparison contributes similarity 50;
   its wrapped addition/clamping is available as a separate projection.
   Explicit token resolution, 108 executable goal-class labels and the native
   107-entry default registry are verified. Back Yard's additional goal registration
   is available as an explicit event-order scenario. Its DistantDog event filter,
   copied Confidence match and goal dispatch are explicit read-only lab probes;
   its patch gate also preserves native slot selection, strict timing and failed-load
   stamp writes. The reference name `_dog_backyard.scp` was not found in installed resources,
   loose files or the verified 1720 valid InstallShield cabinet payloads
   (418 resource-bearing PE files, 67 SCP resources).
   Actual action installation, event production and playback are not enabled.
   The other library callbacks,
   full load order and live object identity remain separate from these snapshots.
   General similarity, genome layout, history updates and mutation rules remain
   to be recovered.
5. **Advanced pet editor readiness:** inventory verified editable fields across
   all three formats; prove byte-identical no-op round trips, localized edits,
   unknown-byte preservation and required checksum/resource-size/offset updates.
   The [copy-only `.pet` LNZ patch foundation](../petz/formats/save-formats.md#copy-only-lnz-patch-foundation)
   supports guarded fixed-width text-region byte patches with both checksums
   regenerated. Synthetic fixtures and private male-dog/female-cat sample copies prove exact
   no-op/inverse transactions and preservation outside the allowed byte ranges.
   The separate [breed-resource foundation](../petz/formats/save-formats.md#copy-only-breed-resource-foundation)
   supports fixed-length `LNZ` resource edits in the verified PE32 subset.
   All 32 supplied `.dog`/`.cat` libraries (71 LNZ resources) have passed no-op,
   edit and inverse-byte comparisons against independent resource/checksum
   oracles. [Variable-length `.pet` definition copies](../petz/formats/save-formats.md#variable-length-pet-definition-copies)
   also support growth/shrink with preserved subsequent bytes, revalidated
   framing and checksums, and exact inverse transactions on the male-dog/female-cat samples.
   [Append-only breed definition copies](../petz/formats/save-formats.md#append-only-breed-definition-copies)
   allow different-sized resource payloads in a new non-executable section,
   preserving old sections, COFF/debug data and opaque bytes at their original
   offsets. This is not compaction: exact undo needs retained original bytes.
   [Windows resource access](../petz/formats/save-formats.md#windows-resource-access-verification)
   independently matches source, fixed-edit and resized resource bytes via
   non-executing data/image-resource mappings. This validates Windows resource
   reads on the tested host, not Petz gameplay. Petz-specific/opaque-field
   compatibility and structured field semantics remain open.
   The [exact document-history core](../petz/formats/save-formats.md#exact-document-history)
   retains the original bytes for in-memory reset and supports byte-exact
   undo/redo, including removal/restoration of appended PE sections. Per the
   user's choice, bounded history evicts oldest steps and exposes discard and
   remaining-history counts; it never discards the document's original bytes.
   The [pet editor](../petz/interface/pet-editor.md) is the game's Tools > Editor
   ([its file handling](../petz/formats/save-formats.md#the-pet-editor)). Its visual interface provides rendered body-part selection,
   native palette and texture controls, size/proportion editing and preview-checked
   undo transactions. Multi-part/visible native-group selections support one-step
   color/texture batches and relative resizing without flattening individual sizes.
   Rendering requires consent to send the
   selected LNZ (never the whole file) to the server's individual preview.
   Advanced exposes filtered resources, Windows-1252 source and synchronized read-only
   hex. Copy downloads preserve untouched bytes/newlines, reject unsupported text,
   display history eviction counts and confirm discard/reset operations.
   This is not native compatibility certification or the complete advanced editor.
   Cross-reload history, guided identity/genetics/traits, unresolved breed variations,
   custom embedded preview assets, fuzz and paintball rendering remain open.
   Test on copies, distinguish structural validity from native compatibility,
   and label unsupported semantics explicitly. Once ready, combine guided
   identity, appearance/LNZ and trait editing with synchronized hex/field/offset
   views, search, comparisons, validation, supported visual previews,
   undo/redo, backups and copy-only export. Confirm detailed UX choices before
   implementation; do not advertise comprehensive format support prematurely.

A reference pass adds repeatable local-asset checks in
[`InstalledAssetTests`](../../tests/petz/test_assets.py) for species eye/key-ball IDs,
Great Dane attachment parents, and selected palette entries. Run these against
your private imported bundle from the project root:

```powershell
$env:PETZ_GAME_DIR = (Resolve-Path .\assets\source).Path
python -m unittest tests.petz.test_assets.InstalledAssetTests.test_reference_anatomy_and_great_dane_attachments tests.petz.test_assets.InstalledAssetTests.test_reference_palette_entries
```

These tests do not contact the reference sites or modify assets.

## Provenance and maintenance

This catalog retains useful findings from anatomy, behavior, visual and
interview research, alongside source links and independently recovered native
evidence. Imported spreadsheets, their cell exports and outside image copies
are excluded.
Earlier source reviews are identified as such; they are not claimed to have
been repeated against the current upstream default branches.

Notes are authored summaries, not full interview transcripts or replicated
workbook tables. Preserve source credits, uncertainty and game-version boundaries.
Attribution is not a license; public repositories and "abandonware" status do
not grant blanket rights to code or game assets.

For each new contribution, record its source, author/version if known, a short
summary, the part of the engine it may inform, and a concrete verification
question. Link implementation evidence when that question is resolved.
