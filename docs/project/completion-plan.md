# Game completion plan

[Documentation](../README.md) | [Project](README.md)

The work that remains before Petz 5 is complete and the criteria for calling one of its systems complete, from the
delivery contract and runtime integration to the priority queue, the quality-of-life boundary, deployment and the
Mods catalog. Oddballz's remaining work is tracked milestone by milestone in
[Oddballz: state of the work and verification limits](../oddballz/milestones-and-limits.md#milestones).

The [Babyz integration plan](babyz.md) tracks the proposed third game from its first Nursery scene through deployment.

## Current verification priority

Run the Petz and Oddballz regression tests on GitHub-hosted pull requests from a clean checkout. Use repository-authored fixtures for repeatable gameplay, file-format and rendering checks. Developers can supply their own installations for exact retail comparisons.

Prioritize Petz save compatibility and Oddballz egg interactions. For Petz, exercise save import, edits and reload through the normal readers and writers. For Oddballz, verify pickup, release and hatching through the normal playpen input path. Track remaining install-dependent tests and unexpected skips using the [fixture migration plan](../testing/fixture-migration.md). Continue to verify rendering improvements against pixel output and measured work per frame.

### Release and gameplay follow-up

- [ ] Verify the installed macOS Petz app starts and exits cleanly through File → Exit. Record a passing installer run before publishing the desktop release.
- [ ] Keep Oddballz announcements deferred while the game is incomplete. Verify a successful build still posts pending Petz changes exactly once.
- [ ] Verify a fresh rehome offer and an older pet without a saved mask through the companion bot. Check transparent pixels, pet details and adoption updates. Preserve the original pet file.
- [ ] Verify a signed desktop update between two releases on each supported OS, including offline startup and preservation of saves, profiles and settings.
- [ ] Remove desktop application size caps on individual local files and restore manifests. Verify large imports and interrupted restores using bounded memory. Document where resources are stored when the installation directory is read-only.
- [ ] Complete physical iPhone Safari and Android Chrome checks for startup, touch, file transfer, resume and audio. Keep outstanding device-specific reports open until verified on hardware.
- [ ] Measure busy rooms at 20, 40 and 60 presentation FPS and keep simulation timing, random draws and save compatibility intact. Complete the remaining conditional room spawns and autonomous toy interactions described below.
- [ ] Complete English text replacement for remaining dialogs and settings. Review hardcoded asset names, routes and settings against their authoritative data, preserving native format and dispatch constants.
- [ ] Finish hosted Mods catalog acceptance for breeds, room visits, toys and further supported asset types. Exercise installation, reload, upgrade and removal with a published test pack.
- [ ] Finish the [install-free fixture migration](../testing/fixture-migration.md) and verify the required cases on GitHub. Retain optional retail comparisons.
- [ ] Review outstanding detached worktrees against merged content, including uncommitted and untracked files. Preserve unique changes before removing redundant worktrees.

### GitHub check duration

On GitHub-hosted PR runs, the retail Oddballz interaction and profile step took 192–258 seconds before batching (median 223 seconds across three runs) and 130–202 seconds with batching (median 162 seconds across three runs). These are observed step durations across different commits and runners. The separate Chromium gameplay and touch check took 128–197 seconds in the three runs with batching. [Earlier playpen run](https://github.com/PetzReframed/Reframed/actions/runs/45911388370) · [Batched playpen run](https://github.com/PetzReframed/Reframed/actions/runs/46010826187)

A pull request changing only the root README or Markdown under `docs/` runs the changelog and wiki checks and reports the required merge gate. Changes to test scripts, workflows, game files or a mixture of code and documentation run the game checks. A main-branch push still produces the engine artifact.

The Oddballz retail browser check installs full Chromium for its explicit browser channel and WebKit for its phone scenarios. The authored playpen and private Petz runtime checks use Chromium's headless shell. The retail browser installation step took 30–37 seconds across the same three hosted PR runs.

The source job runs the Oddballz camera, postcard, menu, collision, trick and food component suites in the same two-worker Node run as the other components. Their skipped tests appear in the component skip artifact.

The production image job installs Playwright inside the browser runner. Its host Python environment handles asset export, HTTP checks and test fixtures with `pefile`.

The Discord announcement job checks out five Python files and the two dated changelog directories. The source gate compares player-facing files against the pull request's merge base, so advancing the target branch cannot generate a missing-note notice for unrelated changes.

Measure the time from a ready pull request to its last required check, and from a main push to a verified image. Compare equivalent changes on the same runner type and record cold and warm runs separately. Start with browser installation, repeated Node test launches and container preparation. Verify that documentation-only changes skip Docker, runtime changes exercise the image, and publication waits for the image checks. Use the hosted timings to prioritize further changes.

## Delivery contract

Reframed targets the complete Petz 5 game in a browser: personality and
learning, autonomous behavior, life simulation, breeding, player interactions,
movement, scenes, toys, clothing, hosts, mini-games, rendering, animation, audio
and persistent pet identity.

Toy completion covers all 157 original Petz 5 modules and the twelve distinct
imported Petz 4-and-earlier toys listed in [earlier-game toys](../petz/world/toy-families.md#earlier-game-toys).
Imported files must become available and playable, with both-runtime interaction,
state restoration and cleanup coverage. Native ID collisions must be resolved
without replacing stock toys or changing compatible pet/breed file formats.
Roach Motel is included as a distinct legacy variant: its artwork and update
interval differ from Bug Barn despite their shared internal class name.

Gameplay runs in each player's browser, including simulation, AI, rendering,
animation, audio and input. Docker serves the application and assets without
requiring a simulation or rendering process per player. Asset conversion belongs
at import time, in a shared cache or in the browser; save processing and local
persistence remain client-owned. The [deployment architecture](architecture.md#browser-and-server-responsibilities)
defines this boundary and its validation requirements.

Compatibility includes timing, shared randomness, state transitions, failure
behavior and persistent consequences. Confirmed defects in the original game
may be corrected, with original evidence and regression coverage recorded on a bug page of its own, listed in
[Bugs of the original game](../petz/original-game/README.md#bugs-of-the-original-game).

`.pet`, `.dog` and `.cat` files retain original-game compatibility, including
unknown fields and supported import/export round trips. Other assets may use
converted formats. Internal code and storage may be modernized while preserving
gameplay behavior and resource ownership. The [asset conversion policy](../setup/assets-and-running.md#asset-conversion-policy)
defines the boundary.

## Runtime integration

The game page entry `web/petz/app.js` loads the deployment settings and mounts the
native Application (`web/petz/native-application-page.js`) with its browser-owned
timer, input, rendering and audio. Production-route tests exercise startup and
20 offline updates with the complete 32-breed resource bundle.
A bounded public-page test also imports the saved test male cat, admits it through native Case
coordination, advances live updates, saves through Save pets, and reads the same
committed head in a second page without reimport. Native fresh-owner and independent
editor checks pass. Sustained gameplay, acceptable frame time, broader persistence
and session recovery, and complete Application teardown remain requirements.

| Area | Implemented and tested | Integration boundary |
| --- | --- | --- |
| Breed startup | All 32 original breed factories and verified module identities; original BHD, SCP, STBL, LnZ, texture, Genome and personality initialization; complete initialized-Alley teardown with shared-owner accounting. | Additional saved-pet formats and application lifecycle ownership; populated save/debug teardown services remain explicit. |
| Shared world | Shell, world registry, scene references, cursor, actor update phases, pending deletion, sorting and dirty-region publication. | Sustained gameplay, frame-time reduction and complete runtime teardown. |
| Application startup | Main-page native entry and production resource transport reach phase 2 and complete 20 offline updates with all 32 breeds available, original Intro controls, real Canvas publication and balanced native stack/display ownership. The current startup regression asserts 43 resource packets and 19 registered scenes; the published 32-breed bundle also passes 20 offline updates through production routes. Exact catalog scopes are recorded in testing. Native browser input covers capture, dragging, double-clicks, keyboard and focus. Early phase-2 empty-roster shutdown passes through Close game and original File > Exit. Populated File > Exit also passes after importing the original test male cat, native Case admission and 1,001 elapsed world updates (996 pet updates), including departure/readmission, cancellation, compatible durable PET save, native cleanup and CRT callbacks. | Playable frame time, sustained populated sessions and recovery, remaining workflows, shutdown after broader gameplay. Both bounded close audits retain zero heap/global allocations and platform owners. |
| Pet simulation | An original Alley Cat completes 200 native simulation ticks in Edge with networking disabled after initialization, including entrance movement, layered playback, the Pause goal, autonomous selection, later locomotion, vocalization, Canvas and Web Audio. | Sustained autonomous behavior and all remaining action/plan dependencies. |
| Adoption Center | All three modes complete the original room transition and 20 top-level updates in Node and Edge. Tests include empty-roster admission checks, timer reset, 320 weather particles, original controls, labels, starter toys and ambient audio. Shared-heap component tests cover populated-roster selection and admission coordination; the native file scanner loads an original non-pregnant save into the roster. The production page adopts a pet end to end: Pick A Pet, the original breed menu and naming/pledge dialogs, the durable Adopted Petz save and the Family Room (`check_browser_native_adoption_flow.py`). | Exact mode-2 inventory, real stock-ball movement, re-entry, source-compatible refresh and zero-owner Close pass both runtimes. Catz-only and Dogz-only entry, re-entry and same-mode refresh also pass both runtimes with exact stock, saved fields and zero-owner Close. Sustained room behavior, installation upgrades and Windows-measured pledge fonts remain. Go To and slot-message workflows are implemented; see the interface-workflow checks below. |
| Family Room and suitcase | All three modes construct and enter the original room offline in Edge, restore the pet, place the suitcase and complete 20 full world updates with native room rendering to Canvas and Web Audio. Pillow throwing and Brush carrying pass in all three modes in Node and offline Edge; mode 1 also completes the full pickup approach. Suitcase startup loads all default toy thumbnails and persists settings in browser storage. | Remaining pet-held interactions, inventory interaction, autonomous room behavior and sustained gameplay. |
| Behavior selection | Native goal request, candidate enumeration, willingness and weighted selection; candidate filters for all 107 original goal descriptors, with source-backed target ownership, priorities and scoring. | Remaining live-target dependencies, action execution and persistent outcomes. |
| Personality and relationships | Trait/DataValue comparison, raw affinity, relationship lookup, EmotionManager queries, readiness, bilateral target configuration, complete peer reactions and departure-association rewriting. | Complete autonomous observation, learning, reward and emotion lifecycles. |
| Food search | Native hunger-dependent predicates, scene and held-object candidates, reference ownership and shared-RNG selection. | Complete feeding/eating interactions and their effects on the pet and object. |
| Rendering | Native surface/Canvas publication, palettes, Ballz, fur, outlines, eyes, sprites, weather, text and original resource conversion. | Main-runtime ownership and visual comparisons across breeds, poses, scenes and display configurations. |
| Audio | Original WAV transport, native selection/mixing, ACM conversion and Web Audio playback; Windows DirectSound comparisons validate pan/frequency behavior. | All pet, object, scene and interface sound lifecycles in the application. |
| Files and storage | Original-format readers, protected copy editing, browser library, backups and recovery; native scanning and roster loading with checksums, saved picture and shared ownership. Public import/admission/Save pets and same-profile page reload pass for the saved test male cat, including exact durable-head bytes, fresh native owners and independent editor checks. | Sustained-session recovery, additional save formats and complete life, personality, learning and relationship outcomes across all workflows. |

The [runtime reference](../petz/engine/README.md) documents function bodies, storage
contracts and unrecovered dependencies. The [testing guide](../testing/README.md) describes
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
| Suitcase, toys and clothing | Inventory acquisition, placement, removal, clothing attachment and every original object lifecycle, including pet/object and object/object effects. All 157 stock modules and twelve [earlier-game extras](../petz/world/toy-families.md#earlier-game-toys) are published, with native-ID collisions resolved. Complete the remaining autonomous interaction, persistent-effect, restoration and cleanup checks for every family; publication and bounded player-input checks do not establish full playability. The [toy reference](../petz/world/toys.md) records implemented behavior and acceptance limits, including plush play, feeding, scratching and source-defined save exclusions such as loose Easter Eggs. |
| Rendering | Original geometry, projection, pose, ordering, shading, textures, eyes, markings and attachments through the application's actor pipeline. |
| Audio | Original automatic selection, timing, effects, interruption and resource ownership for all sound sources. Volume and mute controls preserve selection and RNG. |
| Pet identity and persistence | Import, save, reload and export of identity, personality, learning, relationships, life state and resources; preservation of unknown fields and original files. |
| Life simulation | Needs, aging, growth, health, sleep, genetics, breeding, pregnancy, litters and life-stage behavior, including time and persistence. |
| Multiple pets, hosts and mini-games | Original peer/host behavior, playsets and every mini-game, with their rules and persistent effects. |
| Game interface and workflows | Adoption, travel, inventory, photos, game options and other original commands connected to the systems they control. |
| Clock range | The original Year-2038 failure is [corrected](../petz/engine/bugs/original/the-clock-fails-after-2038.md): four-byte saved time fields wrap modulo 2^32 so ages, pregnancies and history continue across the boundary. Long-running sessions across the boundary remain unvalidated. The 49.7-day millisecond tick wrap only applies to a tab open that long and stays faithful. |
| Packaging and operation | Portable assets and saves, recovery, supported display changes and deployment without an original-installation dependency; browser-owned gameplay with no per-frame server requests or per-player server simulation/rendering. |

The foreign-directory Adopted Petz rescan (`41c510`) has complete native-body
and component coverage, including identity collisions, dependent offspring,
quarantine and save/notification ordering. Original-resource tests import a
copy of the saved test male cat and a synthetic Petz II Calico through actual loading, identity
repair, breed refresh, saving and fresh native readback. Both browser runtimes
process the actual rescan and corruption dialog after a delayed startup write,
then complete twenty offline updates. Authentic Petz II appearance,
public-browser legacy import and broader sustained directory reconciliation
remain validation gates. See [save formats](../petz/formats/save-formats.md#foreign-adopted-pet-rescanning).

## Current priority queue

All 157 stock toys and the twelve toys of earlier games are published. Publication does not close their remaining
autonomous interaction, persistence and room-specific acceptance requirements. Open bugs found by playing the port
are listed in [reported bugs to fix](reported-bugs.md); game-stopping ones come before new work.

1. **Finish in-flight work:**
   - the natural life cycle: natural birth and independence on the page, natural courtship of cats on the page, and
     broader sessions of independent pets. What passes is described once, in
     [implementation status](implementation-status.md#appearance-composition-and-diagnostic-limits): selected cat
     pregnancy through birth, naming, family saves, independence and the Growing Up dialogs on the page in both
     runtimes; natural cat and dog conception through independence in the original-resource fixtures; natural dog
     conception with a saved pregnancy on the page in both runtimes;
   - the toys ([toys](../petz/world/toys.md)), by what each still lacks:
     - the scratching posts: completion of the Wool post's scratch, audible output, need effects and autonomous
       use. Both posts move, restore and clean up in both runtimes, and the Burlap post's script and Plan 78
       complete in a controlled set-up
       ([post checks](../petz/testing/toy-families.md#scratching-post-selection-and-restoration));
     - the Cat Dancer: the reported detachment stays open; its trigger is not known;
     - the Scarab: source reachability does not establish spontaneous delivery;
     - the Pirate Skull: SpinA and the Coconut. RollA/RollB activation is a port policy
       ([Skull checks](../petz/testing/toy-families.md#pirate-skull-rolling-artwork));
     - the Xmas Tree's storage across a cabinet: the limits of the migration from earlier saves
       ([Tree persistence checks](../petz/testing/earlier-game-toys.md#tree-storage-across-cabinet-retirement)).

   Feeding (bowls, the eleven treat boxes, the Cheese, the mugs, the Milk Bottle) and taking toys and food out of
   the Case and putting them back have no open item here; they are described in
   [toys in the port](../petz/world/toys-in-the-port.md), and trick training with Healthy Treats in
   [training checks](../petz/testing/pet-interaction.md#trick-training-with-real-input).
2. **Consolidate integration coverage:** run the full suite against the final implementation and broaden
   independent-pet and sustained-session checks. The life-cycle checks that pass
   ([implementation status](implementation-status.md#appearance-composition-and-diagnostic-limits)) establish
   bounded paths, not complete natural reproduction in the browser or long-session recovery. The original
   cursor-idle cutoff, peer interruptions and docking behaviour stay as they are: conception is not forced, and an
   observation that was completed is not repeated as unfinished work. See
   [life-cycle evidence and limits](../petz/testing/breeding-and-family.md#natural-mating-observations-cat-and-dog-pairs)
   and the
   [corrected original pickup overrun](../petz/engine/bugs/original/pickup-retry-overruns-a-layered-script-buffer.md).
3. **Performance:** maintain the original 20 Hz simulation and provide smooth
   60 FPS presentation without reducing quality, changing random draws or
   weakening saved-state compatibility. Slow updates and lag spikes count as
   defects; median, 95th percentile and stalls must all improve on comparable
   workloads.

   Implemented, and not to be rebuilt as if unfinished: the worker runtime,
   native record accessors, typed-array drawing kernels, SIMD and scalar
   WebAssembly kernels with JavaScript fallbacks that give identical results,
   checkpoint reuse, start-up decoding, verified subrange bundle transport,
   room-on-demand delivery, fast weather (which always parks eligible idle particles), and pose production shared by both
   runtimes. Where each is described and measured:
   [presentation](../petz/performance/presentation.md#simulation-cadence-and-60-fps-presentation),
   [profiling and rejected optimisations](../petz/performance/profiling.md),
   [start-up](../petz/performance/startup.md#startup-resource-loading),
   [WebAssembly kernels](../petz/performance/wasm-kernels.md) with their
   [build check](../testing/environment.md#webassembly-build-and-fallbacks),
   [rooms on demand](../petz/testing/startup-and-loading.md#load-on-demand-rooms) and
   the [release build](../petz/performance/release-build.md#what-the-build-does),
   which stays opt-in because its gain in Node did not show in Edge.

   What the measurements establish
   ([performance checks](../petz/testing/performance.md)):
   - A populated Family Room holds about 20 world updates per second on both
     runtimes. With 60 FPS selected the worker shows about 58 to 63 new-content
     callbacks per second and the main runtime about 27; this is not sustained
     60 FPS, and callbacks do not mean that every pet is interpolated.
   - Rain in the South Seas holds about 20 updates per second with heavy
     budget and deadline rejection of in-between poses; one worker run failed
     the pose requirement and was not explained.
   - The populated Snow Globe case that fell back to a slow sort is corrected
     ([Snow Globe recovery](../petz/testing/earlier-game-toys.md#populated-snow-globe-sorting-and-recovery)).
   - Timing comparisons are limited by noise: identical code differs by 3 to
     6% between consecutive runs, and the A/A gate that failed remains failed
     ([noise investigation](../testing/environment.md#wasm-ready-timing-noise-investigation),
     [drift attribution](../petz/testing/performance.md#instrumented-timing-drift-attribution)).
     A harness that fingerprints every update spends about half its CPU on
     verification, so timing lanes use endpoint fingerprints
     ([observer cost](../petz/testing/performance.md#observer-cost-and-endpoint-timing)).

   Remaining work is to bring the whole update below 50 ms in every populated
   scene, with enough idle time for in-between poses (roughly 22 ms for 60 FPS
   or 33 ms for 40 FPS). Priorities by measured share: memory and actor
   access, Ballz drawing (the `line` to `surface` path in rain), region
   aggregation, PopScript and pose costs. Do not assume that factories or
   garbage collection dominate. Reject a gain in an isolated benchmark that
   disappears or regresses in a matched browser measurement, copies for
   WebAssembly included, and do not repeat the
   [rejected candidates](../petz/performance/profiling.md#rejected-optimisations).
   Before another drawing candidate, one bounded matched replay should
   separate line and surface geometry and clipping, raster and fill work and
   guarded fallback counts per update, after an uninstrumented A/A pass has
   shown the noise.

   Concrete follow-up work:
   - [ ] Reduce the measured pet-drawing cost, beginning with Pig Ballz line
     lists, circles, paint and pen preparation. Compare equivalent populated
     workloads and preserve original pixels, palette, occlusion and RNG.
     The indexed texture-materialisation copy creates fewer temporary views
     for eligible rows
     ([scope](../petz/engine/rendering.md#indexed-texture-row-copies)); cached
     texture locks can bypass it, and it establishes no steady-state Pig
     speedup. The horizontal-endpoint shortcut is rejected
     ([candidate review](../petz/testing/performance-drawing.md#horizontal-line-edge-candidate)).
   - [ ] Audit presentation pacing and frame queues. Keep simulation at 20 Hz,
     avoid presenting stale queued frames, and evaluate refresh-aligned output
     rates, including a 30 FPS fallback on 60 Hz displays. Preserve input
     responsiveness and verify that Case controls and attachments move
     together. A component proof with artificially delayed bitmap conversions
     showed correct clean-up of stale and unbound snapshots, and an observation
     of one sow at 20 and 60 FPS found every conversion sent and at most one
     pending: no real backlog, and no benefit of a staging copy, has been
     shown. Any coalescing must keep the pixels, motion, poses and Case
     overlays of one frame together. The reported Pig lag stays open
     ([pig performance](../petz/testing/performance-drawing.md)).
   - [ ] Extend WASM/SIMD only for measured hot paths where complete-frame
     results improve after accounting for data transfer and allocation costs.
   - [ ] Benchmark a small GPU rendering prototype against the current
     renderer, starting with WebGL2 and evaluating WebGPU where useful.
     Move actual expensive drawing or compositing work; uploading completed
     CPU-rendered frames alone does not remove the CPU drawing bottleneck.
     Retain a compatible fallback and test Android Chrome and iPhone Safari.
   - [ ] Evaluate improvements using frame-time distributions, p95/p99 stalls,
     input latency and sustained multi-pet/rain workloads, alongside exact
     appearance, gameplay and save compatibility. Do not increase simulation
     frequency or generate excess frames merely to discard them at a display cap.
   - [ ] Start-up: populated start-up, controlled cold-cache behaviour and
     parse and CPU attribution are open
     ([start-up phase attribution](../petz/testing/startup-and-loading.md#startup-phase-attribution)).
     For rooms on demand: acceptance on a physical phone, frame pacing during
     background downloads and ownership of an interrupted load.
4. **Player interactions.** Petting, brushing, spraying, treats, carrying and calling run with real input in the
   shared world, and their saved effects pass on the production page in both runtimes
   ([petting](../petz/pets/petting-and-cursor.md#petting-through-the-shared-world),
   [carrying, calling and hand-feeding](../petz/pets/carrying-calling-feeding.md#carrying-calling-and-hand-feeding-1),
   [trick training](../petz/pets/trick-training.md#trick-training-1),
   [saved effects](../petz/testing/pet-interaction.md#saved-effects-of-interactions-on-the-production-page)). Remaining:
   - carrying: the far-from-newborn drop and the infant's goal 68 are unobserved;
   - trick training: session 0 (a partner sprite), the phase-10 timeout trick and the advanced trick tables are
     unobserved;
   - longer petting sessions, and complete autonomous execution of Plan 92 (its phase body and tables are
     recovered and a selected State 30 entry passes).
5. **Game interface workflows.** Adoption, Go To with the More Scenes pickers, Select Skinz, the Options menu
   (General Options, Screen Saver Options, Cleanup), the Help menu and the playscene Editor (describing, saving,
   opening, overwriting, every object kind and every page set-up) work with real input in both runtimes
   ([adoption](../petz/pets/adoption.md#adoption-workflow), [scene travel](../petz/world/scene-travel.md#scene-travel-go-to-1),
   [options](../petz/interface/options-windows.md#options-general-options),
   [Help menu](../petz/interface/help-and-profile.md#help-menu),
   [Editor](../petz/world/playscene-editor.md#editor-describing-and-saving-a-playscene),
   [backup and restore](../interface/backup-and-restore.md#backing-up-and-restoring)). Remaining:
   - the live overflow path of Custom Scenes is unobserved; it has source and component coverage
     ([picker validation](../petz/testing/rooms-general.md#more-scenes-picker));
   - the help viewer: a side-by-side comparison with a real WinHelp 4 (the first view, the Find layout and the
     printed page), which needs a machine that has WinHelp;
   - the Editor's About body has source and component coverage only.

   The installed Petz app supports the Desktop scene. The browser hides its Go To entry by default.
6. **Toys.** All 157 original modules are constructed and bundled; what remains is behaviour observation, not
   construction, in the order of [toys](../petz/world/toys.md) and with the follow-up items above.
7. **Scenes, hosts and mini-games.** Every travel scene, its themed toys, its hosts and every mini-game factory is
   built and in the bundle, and Go To travels there with the pets. What each room creates, and what is verified of
   it, is in [room contents](../petz/world/room-contents.md); the static survey of the scene modules that preceded the
   building is its last section.

   The requirement for every room, existing or new: a source-backed inventory of every object it creates (toys,
   fixtures, interactive scenery, hosts, ambient actors and objects produced by later events), with each object's
   resource or class, expected count, placement or attachment, initial state and spawn conditions, and the original
   constructor or event handler as evidence; mode differences, first visits, return visits, timed and conditional
   spawns and restored contents included; objects drawn into the background kept apart from spawned actors. The
   inventory is verified against the application-owned room after entry and after each trigger: identities, counts
   and placement, visible rendering and interaction where they apply, in both runtimes; conditional objects appear
   only when expected and re-entry creates no duplicates. A missing or unverified object is a completion gap.

   Remaining, by room (each link holds what passes and its limits):
   - **Back Yard:** natural events other than the one blinds cycle and the one leaf animation that pass; the
     room-owned butterfly at default speed and in the main runtime, with full persistence acceptance (one worker
     observation at Game Speed 3x reached it;
     [result](../petz/testing/rooms-back-yard-and-asian-temple.md#back-yard-room-owned-butterfly-observation));
     installation downgrade cycles and player-added contents
     ([upgrade checks](../petz/testing/rooms-back-yard-and-asian-temple.md#back-yard-single-species-to-both-installation-upgrades)).
   - **AsianTemple:** the natural duration of precipitation and its exact dusk and dawn
     ([precipitation checks](../petz/testing/rooms-back-yard-and-asian-temple.md#asiantemple-visible-precipitation)); an
     unassisted win of the obstacle course, and the intermittent report of a pet disappearing at admission or
     travel, which stays open ([course checks](../petz/testing/mini-games-and-hosts.md#the-obstacle-course)).
   - **Fantasy Castle:** pet-carried export and mode-specific mini-game play
     ([checks](../petz/testing/rooms-castle-and-haunted-mansion.md#fantasy-castle-inventory-and-refresh)).
   - **Haunted Mansion:** populated mode-specific interactions and naturally timed hourly behaviour; the natural
     stock Paw Night Light in a Basket (the Case-acquired one passes)
     ([checks](../petz/testing/rooms-castle-and-haunted-mansion.md#haunted-mansion-moved-hourly-gift)).
   - **Nursery and Adoption Center:** family behaviour beyond the verified inventory, Window, Mobile and Enchanted
     Box workflows ([checks](../petz/testing/breeding-and-family.md#nursery-window-toggles-and-saved-open-state)); public
     workflows of the timed Adoption butterfly, which has original-resource checks only.
   - **Arabia:** natural gift frequency, delivery of the gifts other than the selected ScarabA, delivery in the
     main runtime and the completed phase-3 departure
     ([gift checks](../petz/testing/rooms-beach-south-seas-and-arabia.md#arabia-host-gift-attachment-and-retained-references));
     all theme selections
     ([theme checks](../petz/testing/rooms-beach-south-seas-and-arabia.md#arabia-and-south-seas-temporary-theme-refresh)).
   - **South Seas:** natural gift frequency, Goal 42 execution with the hand-over to the player, and populated
     carrying ([gift checks](../petz/testing/rooms-beach-south-seas-and-arabia.md#south-seas-host-gift-attachment-adapter));
     a pet-held themed toy through exit, drop and return, and all themed branches
     ([basket checks](../petz/testing/rooms-beach-south-seas-and-arabia.md#south-seas-basket-contained-theme-retention)).
   - **Beach:** full wave interactions, hand-carried export, installation upgrades and all selections
     ([checks](../petz/testing/rooms-beach-south-seas-and-arabia.md#beach-temporary-owner-refresh)); a natural wave
     delivery, which two fixed visits did not see (worker 12 crests in 5778 updates, main nine crests in 6002
     sampled updates, every chance decision false): an observation gap, not a demonstrated failure
     ([evidence](../petz/testing/rooms-beach-south-seas-and-arabia.md#beach-natural-wave-delivery-observation)).
   - **Salon:** containers other than the checked basket, garments, pet-held contents, downgrade cycles and other
     pet interactions ([mixed-basket check](../petz/testing/salon-and-clothing.md#salon-mixed-basket-checkpoint)); a full
     Snow cycle and the natural duration of weather
     ([weather check](../petz/testing/salon-and-clothing.md#salon-visible-precipitation)); audible output; a pet playing
     with a More garment on the floor, not reached in 5,800 page updates with eleven drops
     ([the clothes closet](../petz/world/salon-and-clothes-closet.md#the-clothes-closet)).
   - **Snow Scene:** natural selection of RunAndSlide and slide persistence
     ([checks](../petz/testing/rooms-snow-scene.md#selected-runandslide-completion)); natural use of the decorations by
     pets; sustained host behaviour, autonomous reactions and visual parity.
   - **Circus:** autonomous Stool use by pets and host gifts
     ([Circus checks](../petz/testing/rooms-circus-and-wild-west.md#published-circus-acceptance)).
   - **Wild West:** persistence of a mounted Bird Feeder beyond the departure check
     ([evidence and limits](../petz/testing/rooms-circus-and-wild-west.md#wild-west-toys-and-prairie-dog-outcomes)).
8. **Script and visual/audio parity:** the action scripts behind recovered
   behaviour, and known visual items.
9. **Small items:** none open. The three former ones are described where they belong: what inserts TrainTricks
   (EventTreat `5035a0`, [trick training](../petz/pets/trick-training.md#trick-training-1)) and the states without a
   caller ([undispatched states](../petz/pets/pet-states.md#undispatched-states)).
10. **Pigs and bunnies,** including `.pig` and `.bunny` files: nothing open here (see
    [Optional extensions](#optional-extensions)).
11. **When the full game is done:** delete the standalone research pages
    `/pets`, `/scripts` and `/textures`, the shared modules and checks only
    they use, and the server endpoints with no other user (`/api/ui/toolbox`,
    `/api/scenes/*`, `/api/breeds/*`). Keep them until then. Then also
    consider porting `PetModule::DoDrawFrame`'s frame-error catch handler
    (`4f3612`) with State 85 FailSafe, so a frame load error resets the pet
    as in the original instead of stopping the game. It is left out during
    development (see [undispatched states](../petz/pets/pet-states.md#undispatched-states)).

## Integration order

1. **Application runtime:** connect native actor construction, shell/world
   scheduling, state machines, goals/plans, SCP execution and resource ownership
   to the native Application on the game page.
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

### What the stages still lack

The checkpoints of each stage are described in the pages of their systems: petting, brushing and the spray bottles
in [petting](../petz/pets/petting-and-cursor.md#petting-through-the-shared-world), trick training in
[trick training](../petz/pets/trick-training.md#trick-training-1), territory marking in
[goals](../petz/pets/goals.md#territory-composition-and-naughty-behavior-selection), start-up in
[implementation status](implementation-status.md). What they leave open:

- **Player interactions:** the items of queue item 4.
- **Autonomous behaviour:** complete autonomous execution of Plan 92; the bounded original-resource runs (1,000
  updates in modes 0 and 2 and 600 in mode 1 in Node; 1,000, 200 and 1,000 in offline Edge) do not establish
  sustained gameplay across every goal and interaction, and longer autonomous traces continue to identify
  remaining state and script dependencies.
- **Application start-up:** the acceptance workflows cover their particular rosters, inputs and durations, not
  every saved world, installation mode or autonomous behaviour. Legacy public-browser import, authentic Petz II
  appearance and sustained directory reconciliation keep their stated validation gaps; arbitrary long-running
  gameplay and teardown after every possible interaction are outside these proofs.

## Genetics, localization and PetzA feature review

- [x] Correct inheritance of manually edited asymmetric iris colors in cats and
  dogs. Reframed preserves the selected parent's complete iris-outline pair in
  ordinary offspring adult/juvenile appearance, with no extra random draw or
  file-format extension. Both-species component/source tests and actual MAIN/
  WORKER selected conception, native readback and reload pass. See the
  [original-game correction and limits](../petz/pets/bugs/original/odd-eyes-lose-their-pair-in-inheritance.md);
  iris fill, painted/textured eyes and birth are outside this regression.
- [ ] Introduce internationalization with English as the first supported language.
  Store language catalogs in JSON. Separate player-facing text from code using
  stable message identifiers and interpolation, with English fallback.
  The General Options Language dropdown now lists English only, persists its
  preference, restores the opening selection on Cancel and resets with browser
  settings. Actual MAIN/WORKER selection and fresh-runtime readback pass.
  Apply original-resource text overrides at display time using resource IDs
  and dialog/control or menu context. Do not modify original asset files or
  use unrestricted string replacement. Cover browser UI and original resource
  text without translating command IDs, save keys, asset paths or pet names.
  Preserve editable Help/About content and verify worker/main behavior.
  The [English browser-shell slice](../formats/localization.md) is complete: stable
  catalog IDs, named interpolation/plurals and English fallback preserve current
  wording and command/policy identities. Focused tests and actual Edge MAIN/WORKER
  public Pause/Resume/Close pass with zero tracked owners and unchanged sources.
  Browser open-file picker and Help chrome now also use the catalog, with
  English fallback, unchanged native titles/filter patterns and authored Help
  content; 33 focused component/catalog/Help tests pass. The browser picture
  picker adds nine English keys and five focused byte/lifecycle/localization
  tests, with independent real Edge BMP/storage proof and separate mobile DOM
  geometry checks. Sound Options chrome now uses fourteen catalog keys with
  unchanged channel IDs and preview/Cancel/Close behavior; three new component
  cases and the existing catalog/audio/shell/availability suites pass. This
  does not add browser/device or translated-language acceptance. The separate
  General resource-label slice now covers the title/footer plus 21 static
  control mappings (16 visible, five retain existing hidden state) and six
  initialization-only Weather/Day-Night captions, using canonical identities without changing assets or native buffers. Actual
  MAIN/WORKER keyboard, readback, Cancel/OK, Reset, Help and strict Close checks
  pass; the six-caption extension also proves Day-Night mode Cancel, commit
  and restoration. Explicit WM_SETTEXT precedence is tested separately. See
  [native label evidence](../testing/localization.md#native-general-resource-labels). Other
  native labels, translated Alt mnemonics and text beyond that slice and backend Cheat/voice text remain open. Debug
  Options now uses twenty catalog keys plus the existing crash keys; 53 focused
  panel/catalog/debug-service tests pass, including three new translated cases.
  Cheat Options adds eighty catalog keys for panel-owned labels and status
  formatting; 77 focused panel/catalog/cheat-service tests pass. Action IDs,
  policy gates and numeric payloads remain unchanged; backend species, stage,
  trait and mini-game names and service messages remain literal.
  Voice Commands adds twenty-eight panel/status catalog keys; 41 integrated
  panel, feedback, matcher, fixture-engine, shell and catalog tests pass.
  Engine IDs/actions, vocabulary/aliases, backend/practice messages, in-game
  feedback and shared classic caption-close text remain unchanged. No actual
  microphone, device or non-English acceptance is added.
  The six remaining browser-added Options menu entries now use catalog keys
  for Sound, Debug, Cheat, Voice, Hosts and Mods. Their command and policy IDs
  remain unchanged; focused and isolated DOM checks pass. Six original MENU120
  labels now also use authenticated display-only catalog lookups, and adoption
  naming has four fixed labels, Rename five and the pledge two button captions.
  Petz Profile adds its title, ten visible button captions and two fixed labels
  ([Profile scope](../formats/localization.md#petz-profile-resource-labels)). Return
  confirmations add nine fixed labels while preserving their default NO choice
  ([Return scope](../formats/localization.md#return-confirmation-resource-labels)).
  The Spay/Neuter dialogs have nine catalog entries, including both pairs of confirmation buttons. The two Import dialogs have twelve,
  including their gender choices. The importer still formats pet names through
  the native text buffers
  ([Spay scope](../formats/localization.md#spayneuter-confirmation-resource-labels),
  [Import scope](../formats/localization.md#import-confirmation-resource-labels)).
  Native text/readback and dynamic user content remain unchanged; focused component
  tests pass. See
  [menu and naming coverage](../formats/localization.md#native-application-menu-and-adoption-naming-labels)
  for the exact scope and browser acceptance limits.
  The Photo resource-label slice covers dialog 135's title and four native
  buttons through exact module/procedure/control identities. Native buffers,
  commands and hidden controls remain unchanged; dynamic Photo status is
  outside this slice. See [Photo labels](../formats/localization.md#photo-resource-labels).
  Only English is shipped. Complete resource-text override coverage and
  additional translations remain pending; the overall localization item stays
  open. See [Language preference checks](../testing/localization.md#general-options-language-preference).
- [x] Implement the selected browser equivalents from the completed
  [PetzA static feature review](../petz/original-game/petza-features.md). Author feature/version evidence
  and current Reframed overlaps are recorded; the exact compressed installer
  payload remains unverified and no installer was executed. Selected additions
  are litter-size controls and an in-game control for existing extra-pet capacity.
  The 2–10 browser preference is implemented as a save/close/reload setting
  over the existing Case capacity, and the cheat service's Make pregnant takes
  a litter size of 1 to 4 before conception. Focused UI and original-resource backend checks pass;
  combined actual-browser acceptance passes in MAIN and WORKER: capacity
  2→4→2 preserves the adopted roster, three pets come out at capacity 4, and a
  selected four-offspring pregnancy survives native save/readback and reload.
  Each runtime completes four zero-owner native Closes with unchanged sources.
  Birth/delivery and every occupancy combination are not claimed. These two
  selected controls are implemented and accepted. Camera captures and postcards
  now always use JPEG XL in browser storage; General Options has no capture-format
  selector. The gallery retains JPEG XL, PNG, BMP and GIF export, and older
  pictures remain readable. See [current camera storage](../formats/jpeg-xl-pictures.md#jpeg-xl-photos)
  for coverage and limits; the earlier selectable-format checks are historical.
  Further PetzA features remain separately scoped. See [Cheat Options](../interface/README.md) and
  [testing](../petz/testing/cheats.md#cheat-options).

## Completion criteria

A system is complete when:

- Original behavior and relevant inputs/outputs are established by evidence.
- The application creates its state and supplies every reached dependency.
- Every room has a verified object inventory, including entry-time, restored
  and conditional spawns; required contents are present and usable in gameplay.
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
verified original-game bug fixes. Cheat Options provides explicit, one-shot
inventory and pet changes through the native data and save paths; it is inactive
unless a player invokes an action and has separate regression coverage.

**Stop pregnancy** and **Swap sex** use the existing native pregnancy-owner
retirement and save paths. Swapping a pregnant pet to male also ends the
pregnancy. Both refuse active delivery, dependent family care and queued or
active mating; sex changes preserve identity and historical ancestry while
clearing definite current courtship. Use Save pets to persist either change.
Focused controls, native ownership and original-resource save/readback checks
pass. Both browser runtimes also pass actual panel actions, explicit saving,
native readback, fresh-page restoration and zero-owner Close; see
[Cheat Options](../interface/README.md) and [testing](../testing/README.md).

- [x] Add a Music Box track selector on its change-music button. All 19 original
  Songz rows and the current-track check are visible; MAIN/WORKER verify native
  selection, cancellation and strict Close. Muted selection, stale targets and
  oversized-catalog cycling are covered by focused tests. See
  [track-selection checks](../petz/testing/music-box-and-mods.md#music-box-track-selection).
- [x] Add per-room weather and lighting controls in Cheat Options. MAIN and
  WORKER verify visible effects, room isolation and reload persistence; see
  [room-cheat checks](../petz/testing/cheats.md#room-weather-and-lighting-cheats).
- [x] Enable the Pirate Skull's original RollA/RollB artwork with anchored
  motion and pickup; a Skull that stops keeps the roll frame it stopped on
  and is restored standing from a save. Focused source-resource tests and
  MAIN and WORKER gameplay pass; SpinA and Coconut remain separate. See
  [Skull checks](../petz/testing/toy-families.md#pirate-skull-rolling-artwork).
- [x] Move player backup and restore into File and remove the development-status
  sentence. MAIN, WORKER and before-Run checks cover ZIP validation, transfers,
  cancellation and reload; see [File transfers](../testing/backup-and-restore.md#file-menu-player-transfers).
- [x] A dark-blue tip inside the game window directs players to **File > Back Up...** about once an hour. **General Options > Backups > Backup reminders** is on by default. A successful export restarts the interval. The tip waits for the tab to be visible and for other status messages to clear. Clock, dialog, and notice behavior have component tests. Physical-device placement remains unverified. **Replaced** by the [backup reminder window](../interface/backup-and-restore.md#the-backup-reminder) in both games: Download in the window, a choice of when to be reminded again (15 minutes to 6 hours, an hour by default, kept), "Don't show this again" (turns Backup reminders off), and Debug Options > Show backup reminder now. Its countdown is a kept time stamp and carries on while the game is closed; a reminder due at the start opens after a minute of play. The first version passed its Node groups and browser check; the kept countdown was written after that run and no run of it is recorded.
- [x] Periodic browser pet autosaving for active pets, with dependent offspring
  retained in their parent's file and Case-only files unchanged. The one-minute
  default, General controls and File > Save Petz are implemented. Bounded
  MAIN/WORKER checks verify a real 60-second interval after public enable,
  automatic commit, exact abrupt reload and strict Close. Canonical resting
  Basket/Lair/Chest ancestry has source-backed selection regressions. Separate
  MAIN/WORKER public Nest Bed entry proves controlled native save and exact
  reload, with State14 reconstruction rather than restored resting pose;
  natural nested timer cadence and other container arrangements are not claimed.
  Due requests coalesce at safe boundaries, preserve pause and coordinate with
  manual save and Close. Component checks cover failures and storage conflicts.
  See [autosave acceptance and limits](../petz/testing/adoption-and-pet-files.md#active-pet-autosave-and-abrupt-reload)
  and [browser pet autosaving](../petz/interface/file-storage.md#browser-pet-autosaving).
- [ ] Support full touch gameplay on iPhone Safari and Android Chrome: readable layouts in both orientations, accessible game menus, touch equivalents for left/right mouse actions, and verified coordinate mapping, file workflows and audio startup. Distinguish mobile browser emulation from physical-device validation.

Screensaver activation and operating-system startup/desktop integration are
outside the browser application's scope. Gameplay-affecting extensions,
including expanded host or mini-game occupancy, require explicit options and
separate validation. Their checks do not replace baseline gameplay acceptance.

## Presentation and controls

Room resource lookups use a shared table of types when resolving handles. Four lookups previously scanned eight temporary lists and now scan none. The component checks cover lookup before and after loading deferred data, exact WAV bytes, and ownership after release.

Horizontal polygon edges on private scanline storage now update the left and right bounds from the endpoints. Increasing the tested horizontal body line from 5 to 25 pixels formerly added 80 row-buffer reads. It adds zero in the new path. The test compares all destination bytes in both directions. Diagonal edges and shared storage retain individual pixel visits.

Both surface-line raster paths now share the scanline accessors owned by their renderer. Two draws previously registered six properties and now register zero during drawing. Regression coverage checks exact BGR output after scanline storage is replaced, horizontal, vertical and diagonal lines, and edge cases including failed growth and fuzz offsets.

The shell reuses a single three-byte colour when scaling a bitmap with the standard pixel writer. A 5-by-6 thumbnail formerly allocated 30 colour triples and now needs one. Tests check exact pixel and padding bytes, clipped and overlapping copies, and surfaces that intercept or replace writes. Live frame timing remains unmeasured.

An 8-bit bitmap can scroll its pixels in place without comparing a fixed palette to itself. Three overlapping copies on a 256-colour bitmap skipped 3,072 palette-byte comparisons and matched the original pixel output. Distinct palette views are still compared, including when the same descriptor supplies different views on successive reads. No live frame-time measurement has been made for this change.

The worker restores an unpadded pet bitmap by writing one background row and copying that row into successively larger bands. A 4-by-16 fixture restores the same 192 bytes in five typed-array operations, down from sixteen. Tests cover both bitmap orientations, a partial band following a draw error, padding and custom write hooks. The effect on frame time still needs measurement during play.

General Options reuses the room download byte totals until the set of resident or cached files grows or the server supplies transfer sizes. Four consecutive progress reads on a twelve-file fixture now read zero file sizes, down from 48. The queue status stays live, including when the player turns background downloads off.

The 24-bit adoption bitmap import and readback paths copy each BGR row in one operation when the source and destination have independent fixed buffers. Importing four rows and reading two back in a 17-pixel-wide fixture takes six copies instead of 102. Tests cover both row orientations, padding, partial reads and sequential writes for overlapping pixel buffers. The native adoption bitmap conversion also passes its ownership check. The effect on loading time in the Adoption Center remains unmeasured.

At the original 20 FPS the presenter reuses the queue of Case and other control placements after each frame. A component test paints four placements on each of three frames, in submission order. The test verifies all twelve style updates in order, each control’s final position and all three canvas draws. The presenter avoids three temporary arrays that copied those placements. Nested drawing and a throwing style setter also have coverage. Frame time on a device remains unmeasured.

At 40 and 60 FPS the GPU can display the native frame while it waits for the worker’s first interpolated pose. For two successive frames with two pets and no pose replies, the component test records two texture uploads (16 bytes) instead of ten (40 bytes), with the same six draws. Tests for late replies, overlapping pets and growing the texture atlas check that the required erase planes are available when a pose arrives. Gameplay FPS has not been measured for this change.

When smoothing a moving pet pose on the CPU, the renderer compares changed pixels directly in the bitmap before creating a view of the row to copy. In a three-row fixture, zero, one and three changed rows now create zero, one and three views. Both bitmap orientations produce the expected BGR image and mask with a translated origin and row padding. The tests also check restoration of the live surface after a drawing error. Frame-time impact has not been measured.

The native solid-background rectangle painter now fills the first clipped row and copies it to subsequent rows on fixed private indexed and 24-bit surfaces. On a 59 × 36 test rectangle, 8,260 of 8,496 individual byte assignments are replaced with row copies. The test checks every destination byte, including padding and untouched edges, on both surfaces. Frame-time impact during play remains unmeasured.

Drawing Petz and Oddballz name tags calculates font metrics once per paint. When the visible names are already ordered from bottom to top, stacking uses their placement array directly. Screen, photo and interpolated-frame checks cover tag order and placement. Live frame timing remains unmeasured.

The Salon wardrobe filter reuses its texture drawing service while sampling the changing room backdrop. Each input update still samples the current 24-bit backdrop. Twelve install-free checks cover garment filtering, controls, lighting and wheel input. The complete 196-module comparison runs separately with local assets. Gameplay timing remains unmeasured.

Dragging the Case reuses the search field coordinate buffer. Position-only changes share an empty style list across publications. Six install-free checks exercise Case search placement, lifecycle, controls and lighting in the required source suite. The saved Family Room comparison remains a separate local check.

When two distinct stationary Case controls carry over to the next frame, the presenter reuses their placement records and array. This removes one map and one array allocation per matching publication. The presenter regression covers settling a moving control without mutating its earlier frame. In-game frame timing remains unmeasured.

At the original 20 FPS, repeated display blits reuse the current source-to-screen mapping when the backing surface and both coordinate pairs stay the same. A worker-canvas regression checks that three matching blits publish three frames with one mapping allocation. It also covers movement, replacement and retirement of the surface. This establishes the allocation reduction. The effect on frame time still needs measurement.

Petz drawing now delays construction of temporary Ballz stack records until it needs them. With the standard heap, an empty drawing rectangle needs one record (the pen) instead of five. The drawing path still initializes the pen and evaluates the Cartesian frame. A customized heap can observe the original binding order, including changes to the binder during frame lookup. Seventeen focused drawing tests cover those paths and the fallback circle bounds. Live frame timing remains unmeasured.

The JavaScript motion-capture path records the first and last rows where an actor actually paints. In a 64-pixel-wide fixture, an 8 × 40 clip with one changed row needed eight depth entries cleared, down from 2,504. The next moving frame retained the expected occlusion, including a case with disjoint changed rows. Eleven static-layer checks passed across the JavaScript and shipped WebAssembly paths. The smaller clear applies to JavaScript. Live frame times remain unmeasured.

At 40 and 60 FPS the local pose renderer accumulates the canvas readback rectangle as it draws. On a fixed-size canvas this removes a second traversal of each accepted pet and its one or two intermediate poses. In the three-pet regression the extra visits to accepted pet records fell from two to zero, while the readback stayed at 3 × 2 pixels. An incomplete pose gives back its transfer buffers, and a resize during drawing recalculates the bounds. Four focused checks passed. Browser frame-time measurements remain open.

The game page shows the original game window drawn by the native Application:
its menu bar, popups, dialogs, Case and scenes come from the original code and
resources, not from a redesigned interface. Remaining interface work is
connecting the original commands and dialogs that are not recovered yet. Until
then, an unsupported command fails explicitly rather than silently doing
nothing. Published Go To destinations and scene travel have their own
[accepted checks](../petz/testing/rooms-general.md#scene-travel-go-to). Port additions stay few and
are labelled as such: the Run button, loading text and Close game around the
game area, File > Save Petz, File > Local Files..., File > Picture Gallery..., the General
Options browser settings panel, Sound Options, Debug Options, Cheat Options,
Voice Commands, and the help viewer
that stands in for WinHelp. See
[Game interface](../interface/README.md).

### Contained game UI

Menus, popups and dialogs belong to the game container, not to separate
browser windows, and stay inside it when the page resizes.

Errors the game recovers from open the crash window's calm form
([the page and its windows](../interface/page-and-windows.md)). Still to reach
it: the Help viewer's picture whose JPEG XL package does not rebuild it.

### Display and accessibility

[Extended Petz rooms for 1080p monitors](extended-rooms.md) covers offline AI artwork, playable room geometry, desktop defaults and per-room acceptance.

[Small-screen viewport fitting and dialog coordinate mapping](../petz/interface/touch-and-phone.md#small-screen-game-layout)
are implemented, together with readable mobile General Options, Petz Profile,
native naming/confirmation/file-picker dialogs, a scrollable adoption certificate,
and browser-owned Options panels.
The optional touch Arrow keys pad drives the original Red Toy Car without
changing its goals or physics. Native forward driving and right turning,
release/cancel, physical-key coexistence and modal/pause rejection pass both
runtimes in Chromium mobile emulation; see
[touch arrow checks](../petz/testing/touch-input.md#touch-arrow-keys-and-native-car-driving).
Profile selection, cancellation and resize preservation pass both runtimes;
see [Profile checks](../petz/testing/mobile-layout.md#mobile-petz-profile). The
[browser-emulation checks](../petz/testing/mobile-layout.md#mobile-game-layout-and-pet-interaction)
do not establish complete physical iPhone Safari or Android Chrome support.
Fullscreen, viewport/DPI reporting, monitor selection and wider native camera
behavior remain outside this implemented slice. Browser display APIs do not
change operating-system monitor resolution.

### Optional extensions

- **Expanded occupancy (done for pets):**
  `PETZ_MAX_PETS` (default 2, the original) and `PETZ_MAX_PETS_CAP` (the most a
  player may choose, 2 to 80 for memory, default 10) let more pets out of the Case: arrows beside
  the Case's two slot buttons page through more slots, and one empty Pick A Pet
  slot is always ready until the maximum is out (`native-case-slots.js`; the
  production deployment uses 10). Startup restore, pets wandering in (under two),
  scene hosts, the territory table and the Adoption Center previews keep their
  original two-pet rules. See
  [More pets out](../petz/pets/more-pets-out.md#more-pets-out-than-two-slots-port-addition-petz_max_pets).
  A pet that loses its slot when the slots are restored and is still out
  takes the first free slot. Host limits are
  unchanged.
- **Debugging:** settings-gated inspection of state, geometry, actions, resources,
  audio and simulation. State-changing tools, including age changes, depend on
  complete runtime and persistence support and remain disabled by default.
- **Custom files:** browser-owned `.pet`, `.dog` and `.cat` files with explicit
  backup/restore; shipped assets belong in the hosted catalog. See the
  [storage plan](browser-storage-plan.md).
- **Pet editor (Tools > Editor..., in part):** one of the player's pets or a template pet opens in a full-window
  editor while the game is saved and paused, with the definitions as text and bytes, history, a download of the edited
  copy and the visual editor, whose preview is drawn in the browser from the game's own resources and turns, pitches
  and rolls the pet through the native actor rotations, with the eyes in every view. Putting an edited pet back into
  the game (adopting a template, replacing a pet) is built and checked: the put-back test on the original resources
  and the editor's browser checks in both runtimes pass. Remaining: breed-file (`.cat`,
  `.dog`) editing, and the paint tools, variations, reference images and the pet file's other records as fields. See
  [the pet editor](../petz/interface/pet-editor.md).
- **Skip pre-game menus (done):** `PETZ_SKIP_PREGAME=true`, off by default,
  starts the game on page load. It answers the opening Intro pages through
  their own Next and Finish buttons, so the original sequence, loading,
  admission and timers run unchanged. See
  [deployment settings](../setup/deployment-settings.md#skipping-the-pre-game-pages).
- **Adoptable pigs and bunnies (done, on by default):** `PETZ_PIGS_BUNNIES`
  and General Options > **Adoptable pigs and bunnies (port, on reload)** make
  Pig and Bunny adoptable in Pick A Pet (strays stay cats and dogs), as
  `\Resource\Pigz\Pig.pig` and `\Resource\Bunnyz\Bunny.bunny`. They arrive able
  to breed, and a pig breeds only with a pig and a bunny only with a bunny: a
  deliberate deviation from both games. Off is the exact original. Petz 4's
  life-stage names, Case icon and Bunny's COTTONGREY are restored always. See
  [Adoptable pigs and bunnies](../petz/pets/pigs-and-bunnies.md#adoptable-pigs-and-bunnies-port-addition-deliberate-deviation).
  Pig's and Bunny's own goals, plans, state and Pet virtuals are ported, and
  both species were adopted, mated naturally, gave birth and grew up in the
  browser. Natural Pig Rooting phase 0 and same-generation movement, public save
  with committed content-hash verification, and zero-owner Close now pass in both
  runtimes. Phase-8 completion, native fresh readback and the reported Pig slowdown
  remain open; see [Rooting coverage](../petz/testing/pigs-and-bunnies.md#natural-pig-rooting-phase-0-and-movement).
  Young pigs and bunnies play
  their own species' adult sounds pitched up (switch on); both breeds have
  port-drawn icons in the cat and dog style (always on); the Back Yard's pig
  or bunny host appears with the switch on. Case slot species icons now use
  the pet's own CaseIcon film. All four shipped Bunny appearance profiles remain
  loadable through the stored LnZ seed; new adoptions exclude pink. Brown/pink
  tails match the body, including recognized ordinary materialized saved
  profiles, while custom appearance edits remain untouched. See the
  [appearance inventory](../petz/pets/pigs-and-bunnies.md#pig-and-bunny-appearance-variants) and
  [historical seven-profile adoption checks](../petz/testing/pigs-and-bunnies.md#pigbunny-adoption-appearance).
  COTTONWHITE already decodes its specks to pale grey through the original
  palette mapping; the original-resource regression passes, so no separate
  speck recolouring is needed. A pig litter takes its coat, size, tail and
  spots from its parents (port addition), and Bunny's ears and
  Pig's nose match the pictures Petz 4 saved. Bunny coats (port addition,
  built; its Node tests passed in local focused runs, its browser
  check has no recorded run yet, see [testing](../petz/testing/pigs-and-bunnies.md#bunny-coats)): a new bunny is one of thirteen plain colours (the three
  classic looks among them) or Dutch, Himalayan, Broken or Harlequin, about half
  and half, and a litter takes whole coats or mixes them by body area; see
  [Bunny coats](../petz/pets/pigs-and-bunnies.md#bunny-coats-port-addition). The pig and bunny as Fantasy
  Castle hosts stay with the host workstream.
- **Voice commands (implemented, off by default):** port Petz 4's voice
  recognition as an off-by-default option, including addressing pets by name.
  Petz 4's pipeline is recovered (the working report is not tracked), and its
  findings still need byte-pinned tests.
  - **Petz 5 removed the code but kept the data.** `Petz 5.exe` contains no voice
    code. `Petz 5 Rez.dll` still holds the `VOICEREC_GLOBAL` text resource,
    byte-identical to Petz 4's, and `Milk Bottle.toy` adds `VOICEREC_MILK_X1`
    in both games. The port reads these original resources; the community
    word list is not needed.
  - **Vocabulary rules** (`4b5d30`, `4b5e70`, tags at `4b6200`). There are 77
    fixed concept tags. Quoted words end at `""`, and a repeated tag adds
    another word group. An unknown tag stops parsing.
  - **Pet names are original.** Every adopted pet's name joins the recognizer
    vocabulary (`401d60`). A pet treats a heard name as its own or another
    pet's (`4b6750`). Saying a name gives that pet the voice focus
    (`638a1c`/`638a28`); until then all pets respond, and the focus never
    expires.
  - **Reactions.** Each frame, `PetModule::DoDrawFrame` (`4ed230`) sends one
    event to every pet: `0x35` for a recognized word, `0x34` for an
    unrecognized sound. `HandleVoiceRecognition` (`4ea650`) and
    `ReactToVoiceInterpretation` (`4ea790`) then react only when the current
    goal can be interrupted:
    - Tricks: goal `reactToSound` with fixed actions, or a random trick for
      up, down and hide.
    - come: approach or show affection toward the cursor.
    - Praise and reprimand: goal `reactToYesNo`; "no" also clears the goal queue.
    - Toy words: bring a toy to the cursor, but every toy word searches only
      for shells (the port searches for the named toy; see bug fixes).
    - There is no learning: no trait, association or trick memory is written.
    - Petz 5 has matching goals and plans, mostly one index lower.
  - **Engine.** The recommendation is Moonshine Voice WASM (MIT code and
    English weights) for transcription, followed by a project-owned matcher onto
    the original word ids. The fallback is the sherpa-onnx keyword spotter,
    pending confirmation of its weights licence. Record the choice in
    [browser dependencies](../setup/browser-dependencies.md). The server's
    Content-Security-Policy needs `'wasm-unsafe-eval'`, and a
    `Permissions-Policy` must allow the microphone. Audio never leaves the
    browser.
  - **Voice behavior and packaging:**
    - Toy words fetch the named toy; Petz 4's shell-only search is treated as an
      original bug and recorded in [bug-fixes.md](../petz/original-game/README.md#bugs-of-the-original-game).
    - The never-cleared "heard a sound" flag (`4ccce3`) is fixed as an original
      bug.
    - Model files are downloaded at image build by a pinned script with a
      SHA-256 check, not committed.
  - **Implemented:** Options > Voice Commands... (command 61203).
    - **In-game feedback (port addition):** each heard result sent
      to the game shows `Heard: “…” → <concepts>` (or `(no command)`) over the
      game area for about two seconds (`web/petz/browser-voice-feedback.js`).
      Checked in both runtimes by `tests/petz/check_browser_voice_feedback.py`,
      which replaces only the speech engine with scripted transcripts.
    - **Native layer:** the vocabulary comes from the player's resources, and
      word ids reach the game one per update. Petz 4's delivery gates, token
      list, noise event, voice focus and `ReactToVoiceInterpretation` run on
      Petz 5's native goals, with the two fixes.
    - **Engines:** Options > Voice Commands... offers two engines,
      stored with the option.
      - **Vosk (default when installed):** vosk-browser 0.0.8 (Apache-2.0)
        with vosk-model-small-en-us-0.15 (Apache 2.0, about 41 MB download,
        71 MB unpacked). It decodes each segment against a grammar of the
        original vocabulary, the adopted names, seven words said to pets
        ("boy", "kitty", "please" and so on) and `[unk]`, so speech can only
        come out as those words (`web/petz/browser-voice-vosk.js`). A name the model
        does not know is spelled with its nearest one or two model words
        ("noodle bug"), found by the matcher's sound rules. Words decoded with a
        confidence below 0.7 count as unknown speech.
      - **Moonshine:** Moonshine Voice WASM 0.1.5 and the Base English model,
        as before.
      - On the 16 speech fixtures Vosk matches all 16, including "Sit." spoken
        alone; Moonshine Base matches 15. On generated recordings (Windows SAPI
        and Kokoro voices, not a human voice) Vosk reaches 96% (SAPI) and 94%
        (Kokoro) of commands, against 87% and 76% for Moonshine Base. Vosk
        takes more chatter as commands (see testing.md). Both run in the
        recognizer worker; in the Edge check Vosk answered in 0.38-0.55 s
        after the end of speech detection.
    - **Matcher:** the transcript matcher now compares rough
      English sounds with vowels kept, and near sounds (vowels, voiced and
      voiceless pairs) cost less than other consonants. "seat", "set" and "sat"
      now reach "sit" and "stey" reaches "stay", while "stay", "hit", "it" and
      "is it" do not reach "sit". Very common words ("is", "he", "did") count
      only when spoken exactly, and two different words about equally near are
      both dropped.
    - **Dictionary sounds:** the matcher compares
      the sounds of words from the CMU Pronouncing Dictionary (see
      [browser-dependencies.md](../setup/browser-dependencies.md)) instead of only
      rough spelling rules. Vowel changes cost 0.25-0.4, voiced and voiceless
      pairs 0.4, most other consonant changes 1. A word the dictionary lacks
      takes the sounds of two dictionary words it is made of ("noodlebug"),
      else the project's letter-to-sound rules. A pet name scores the better
      of the dictionary and the rules comparison, so a name never matches
      worse than with the rules alone. Very common words still count only
      when spoken exactly, near-equal rival words are still dropped, and the
      voice aliases are applied first. The Vosk grammar spells names the
      model lacks with the nearest model words by the same sounds ("noodle
      bug"). Without the dictionary installed the matcher behaves as before,
      except that any vowel change now costs at most 0.4 (was 0.5).
      - On the generated corpus, without aliases the dictionary matcher
        matches as many commands as the previous matcher did with the
        default aliases, and chatter taken as commands is unchanged. On a
        name test of 37 names (20 not in the dictionary), Vosk went from 546
        to 554 of 666 clips and Moonshine Base from 503 to 527 (see
        [Voice commands](../petz/testing/pet-interaction.md#voice-commands)).
      - Tried and left out: letting one part of a two-word Vosk spelling
        stand for the name ("grizzle" of "grizzle bbi"): 19 more names, but
        room chatter named a pet 38 times instead of 9.
    - **Practice:** with the target "dad", Vosk
      heard "Dead", the matcher took it as the command "dead", and after 26
      tries "dad" was never accepted. Petz 4's practice update (`411770`,
      dialog 242) compares only the recognized word's text with the target
      word (`strcmp`); it never weighs other words. The port used to accept a
      try only when the command matcher's result held the target id. Now,
      while a target is set, the page sends it to the recognizer worker, and
      the worker checks the heard words against the target alone
      (`createBrowserVoiceMatcher(...).practice`): the nearest window of one
      word fewer to one word more than the target, by the same sound
      distance (dictionary sounds or the rules, the better of the two), is
      accepted at a score of 0.7 or more. "dead", "dad" and "dab" count as
      "dad"; "sit" or chatter do not. No other command can win while a
      target is set. With Vosk the check also uses words decoded below the
      0.7 confidence cut, since it only asks whether the target was said.
      The Vosk grammar is unchanged (it already holds every vocabulary word
      the model knows), so practice still tests recognition against the
      whole vocabulary, as Petz 4 did. Practice still never reaches the
      pets. Command mode is unchanged: "dead" heard is the command "dead"
      (an exact word wins; the near-equal rule only drops two sound-alikes
      when neither is exact).
    - **Voice aliases:** `web/content/voice-aliases.json`
      (`{"version": 1, "aliases": {"seat": "sit", "where is": "wheres"}}`)
      rewrites heard words before matching, longest first. It is reread each
      time voice commands are enabled; an invalid file is reported in the panel
      and ignored.
    - **Remaining: improve voice aliases.**
      Matching by dictionary sounds (above) now covers the general case, so
      most words no longer need a hand-written alias. Still open, scope not
      settled: editing aliases from Options > Voice Commands
      instead of the JSON file, and more default aliases gathered from real
      voice misses.
    - **Off state:** nothing is loaded, and the game is byte-identical.
    - **Speech interpretation:** unmatched speech is a general sound, and
      a command said in one breath with a name is kept by a labelled port
      extension.
    - **Remaining:** a trial with a real voice (all recordings so far are
      generated); the browser check stops at the game's voice hook, so pet
      reactions are covered by the saved-pet Node test. Duplicate names are
      still open. Vosk takes more room chatter as commands than Moonshine
      (on the tuning chatter, 12-18 of 120 generated sentences against none
      for Moonshine; on held-out chatter 23 against 30); a player
      may prefer Moonshine where the microphone hears a television.
  - **Voice command behavior:**
    - "doll" fetches chew toys and dolls, and "clothes" fetches garments.
    - Speech that matches no word reaches the pets as a general sound, as in
      Petz 4.
    - A command said in one breath with a name is kept, as a labelled port
      extension (the original drops it).
    - Use a more accurate speech model than Tiny.
    - Spoken praise stays a reaction only, as in the original: the voice code
      writes no trait, association or trick memory.

### Planned bug fixes

- **Pets knock food bowls around instead of eating (done):** a hungry pet
  kept hitting a food bowl, pushing it around, and never reached the food.
  There were two causes.
  - **A port divergence:** the dock was predicted in a walking pose. It is
    fixed and recorded below, not in [bug-fixes.md](../petz/original-game/README.md#bugs-of-the-original-game).
  - **An original-game defect:** Plan 24 sorts the pet behind the bowl
    before it docks and while it walks up again, so the bowl shoves itself
    away. The user confirmed that the original game shows it. It is fixed and
    recorded in
    [Plan 24 sorts the pet behind the bowl before it docks](../petz/pets/bugs/original/plan-24-sorts-the-pet-behind-the-bowl.md).
  - Pets now walk up, eat and drink without shoving the bowl.
  - **Prerequisite met:** the seven food and water bowls are now constructed
    (see [Sprite_Bowl in the port](../petz/world/toys-in-the-port.md#sprite_bowl-in-the-port)), and State
    37 and Plan 24 reach their recovered bowl methods.
  - **Reproduction.**
    `tests/petz/native-pet-bowl-eating-original.test.mjs` drops a real Red Cat Food
    Bowl into the Family Room through `Host::InitFillToyz` (`4c0a80`). It makes
    its cat hungry by setting only his fullness trait, then runs ordinary
    updates. The numbers below are the saved test male cat's; the test now
    adopts its own male B+W Shorthair
    ([what it asserts](../petz/pets/bugs/original/plan-24-sorts-the-pet-behind-the-bowl.md)). `PETZ_BOWL_X` and `PETZ_BOWL_Y` set the drop point. The
    default, 540,400, is clear of the Case.
    - **Drop point x 320 is a test artefact.** There the bowl overlaps the
      Case's rectangle (20,248–327,480), which passes the same filter (adjective
      0 is 4 and it is the current Case). The bowl then cycles every 20
      updates with no pet nearby: rest, obstructed state 3, toward the camera,
      offscreen recovery, fling. The earlier runs below used x 320, so their
      move counts include this cycle.
    - Before the fix he took goal 23 with Plan 24 but never entered State 37.
      Over 2,000 updates with the bowl dropped at y 400 he took no bites and
      the bowl moved 856 times.
    - He loops between approach (phase 1, state 4) and docking (phase 5,
      BounceDock state 19).
    - The test playpen is 640×480 with Want Banner Help on.
  - **Mechanism 1: the docked pet shoves the bowl (confirmed).** Nothing kicks
    the bowl: locomotion's `+298` contact push skips the pet's own locomotion
    target, and no `+298` call reached the bowl. The bowl's own physics,
    `Alpo::DoPhysics` (`4a9ac0`), moves it.
    - **The filter (`4aa19b..4aa28a`):** the bowl treats any overlapping sprite
      as an obstacle when that sprite:
      - sorts behind the bowl (`+1b4` mode 0, `4a7940`);
      - has a `+27c` speed below 1 (`420b50` reads `+3bd0`, which stays 0 for
        pets);
      - has a `+30` rectangle (`420c20` → `+28`, the full sprite rectangle)
        whose bottom is more than 10 below the bowl's.
    - **The push:** a pet docked for eating is drawn behind the bowl, but its
      feet are nearer the camera, so it passes all three tests. In the run the
      pet's bottom was 401 and the bowl's 373. Each dock therefore puts the bowl
      in the obstructed state 3, which moves it toward the camera.
    - **The fling:** once the bowl's top passes the visible bottom, offscreen
      recovery (`4ac38f..`) snaps it back and launches it at a random point. The
      visible bottom is the screen bottom minus 35 for the banner (`4aa393`).
      The floor clamp is the screen bottom minus 4 (`4aa008`).
    - **Original evidence:** the original code for each step above matches the
      port: the filter, the Pet `+28`/`+30`/`+27c`/`+1b4` slots (identical in
      `5b7e28` and `5b88c0`), the clamp, the banner subtraction and the recovery.
      The original game should therefore do the same, but no run of the
      original confirms it.
    - A filter that skipped the bowl's own Plan 24 pet stopped the shoving and
      the flinging in the run, but the cat still did not eat. That change is
      not shipped.
  - **Mechanism 2: no dock near the back floor line (confirmed).** A bowl that
    rests against the back floor line can never be docked.
    - **The dock target:** the bowl's `+34` point is its rectangle centre
      (`48d490`). When that centre is above the floor line, BounceDock's target
      point (`4fd460`) raises it to the floor + 1.
    - **The eat offset:** the bowl's eat offset (`4a2630`) is always −5 in y.
      That puts the dock 4 above the floor.
    - **The check:** Pet `+368` (`4b5ed0`) reports that point as off the floor,
      so BounceDock takes action 1 (`4fbc5c..4fbc70`) and always completes
      with 4.
    - **In the run:** the bowl rectangle was 293,341–355,373, the floor was 368
      and the dock point was 336,364.
    - In the original, the dock, offset and floor code all match the port.
  - **Mechanism 3: the chin check ends State 37 at once (confirmed).** With the
    bowl at 540,400 the bowl rests untouched until the cat docks; then
    mechanism 1 shoves it. When a scratch-only filter skipped the cat (not
    shipped), he entered State 37 at every dock (5 times in 700 updates) and
    left on the first update each time, with no bites.
    - **The exit:** the "chin diff %d" check (`4fe38b..4fe3d7`) ends the goal
      with 4 once the chin (universal ball 3) is at or below the bowl's bottom.
      At the first dock the chin was at y 402 with the bowl at 509,384–571,416.
      One update of the eat action `0x19c` later it was at 425.
    - **The dock:** Plan 24 phase 4 docks universal ball 10 (model ball 37 for
      this cat) at the bowl centre plus the eat offset, and orders the pet just
      behind the bowl (`+3b88` = bowl, `+3b8c` = 1). The ball landed at 548,394
      for a target of 545,395, so the dock prediction (`57e0f0`) is accurate.
    - **The common cause:** at the dock the cat stood about 30 pixels too far
      toward the camera for this bowl. His bottom was 448 against the bowl's
      416. That one fact tripped both mechanism 1 and mechanism 3.
  - **Root cause: the dock was predicted in a walking pose (fixed).**
    - **The dock pose:** Plan 24 docks with action `0x49`, which is cat action
      885 (state 32): `frame 2431, frame 2431`. Frame 2431 is the head-down
      eating pose that actions 371 and 372 (inside eat action `0x19c`, cat
      1235) also play.
    - **The prediction:** BounceDock's prediction (`57e0f0`) calls `+84(2,5)`,
      then `+bc`, queues the action with `+ac`, and pops two frames. Pet `+bc`
      is `SupressNextAutoTransition` (`480a60`, `mov byte [ecx+3015],1`) in all
      three EXE Pet tables and all 32 breed tables. `ResetAllLayeredActions`
      (`480620`) is `+b0`.
    - **The port's error:** it routed BounceDock's `+bc` to
      `ResetAllLayeredActions`. `+ac` then queued the automatic transition
      first (action 7, frames 12062–12069, then action 370, frames 2408–2413).
      The two pops returned walk frames 12063 and 12064 instead of 2431.
    - **The effect:** in walk frame 12064 the dock ball (model ball 37) is 32
      pixels above the foot ball (model ball 22). In frame 2431 it is 12 below
      the foot ball. The predicted foot point was therefore about 44 pixels
      too near the camera.
    - **The fix:** Pet `+bc` now sets `flag3015` in BounceDock. The same
      misroute in Plan 61 nudged (`561c42`) and the action state's peer reset
      (`527f13`) is fixed too. `native-plan-bounce-off-shelf.js` and
      `native-pet-state13.js` already routed `+bc` correctly.
    - **Scope:** only aligned docks (`+3cb0` ≠ −1) call `+bc`. Many plans set
      an align ball (Plan 24 eating and drinking, push with nose, investigate,
      go to sprite, mate and others), so all of their docks now match the
      original. The error was the offset of the align ball between a walk
      frame and the dock action's pose. That offset is large for the
      head-down eating pose and small for upright poses, which is likely why
      pickups looked right. Treats are eaten through Pet `+4d4`
      (`tests/petz/native-sprite-treat-box.test.mjs`), not through the Plan 24
      bowl dock; that path was not traced further.
    - **Result:** with the fix the predicted dock lands in frame 2431, the cat
      enters State 37, and eating cycles through frames 2414–2438 with the chin
      above the bowl's bottom (447–449 against 467). In 700 updates at the
      default drop point he entered State 37 twice and took 3 bites.
    - **Tests:** `tests/petz/test_native_pet_suppress_auto_transition_routes.py`
      pins the slots, bodies, breed bindings and the three call sites.
      `tests/petz/native-pet-suppress-auto-transition-routes.test.mjs` checks the
      routes. The bowl reproduction now asserts at least one State 37 entry and
      one bite in its default 700 updates.
  - **Missing native paths recovered on the way (shipped).** These faults stopped
    eating runs before the chin check could be reached. Each bowl module
    imports the same exe body as the brush for the slot concerned (checked by
    `tests/petz/test_native_bowl_shared_virtuals.py` for all seven bowls):
    - ShiftSprite (`47f4a0`) on a bowl carried at `+330c`: `+10c`, `+28`, `+3c`,
      `+40`, `+44` and `+48`;
    - the head-draw hook `+70` (`48d230`) to the bowl draw `+74` (`494f60`);
    - user tugging (`51e910`) on a held bowl: `+10` (`4b2670`) and `+224`
      (`4a88b0`).
  - **The re-approach shove (original defect, fixed):** after the dock fix,
    the bowl still moved 136 times in the same 700 updates.
    - **When it moves:** while the cat walks up to it (Plan 24 phase 1, state 4)
      and during the BounceDock walk, before he reaches the dock pose.
    - **Why:** he still has the sort-behind-target order (`+3b8c` = 1) from an
      earlier dock. While he walks in front of the bowl, mechanism 1's filter
      passes.
    - **The chain in the run:**
      1. The first dock (update 177) is refused: BounceDock takes action 1
         and completes with 4.
      2. Phase 4 has already set `+3b8c` = 1 before that dock.
      3. Phase 7 jumps back to phase 0, and the cat walks up again in front of
         the bowl with that order still set. Mechanism 1 shoves the bowl
         (update 217).
      4. The bowl is still moving when the next dock completes, so the dock
         target has moved more than `+3c70` (2, set by `+744`) and the dock
         fails again.
    - **The refusal matches the original code.** At the dock entry the dock
      point is on the floor (`+368` false). The Case-position test `+354(…, 1)`
      (`4b59e0`) is true for the cat but false for the bowl:
      - the cat's `+28` rectangle (324–454 wide) still overlaps the Case's
        horizontal span (right edge 327);
      - the bowl is clear of it.
      Different results mean different shelves, and BounceDock refuses
      (`4fbc5c..4fbc70`). The cat starts this observation beside the Case, so
      the first approach ends while his tail end still overlaps it.
    - **The kept order also matches the original.**
      - Only Pet `+2e0` (`5523f0`) clears `+3b7c` and `+3b8c` on the dock
        path. GoalManager `+54` (`51bb50`) and `+58` (`51bb80`) call it when the
        goal ends; the port does too.
      - Plan 24 phase 7 (`5590a2`) only sets `+6c` and calls GoalManager `+68`
        (`51cd50`), which has no `+2e0` call.
      - Phase 0 (`558dfc`) calls `+36c`, `+3a0`, `+740` (`4f5a70`) and `+6b8`
        (`4f4990`). None of them, nor `+744` (`4f5ba0`) or `+654` (`4f3cb0`),
        writes `+3b8c`.
      - The other writers (`4a87f7` in `SetHolder` `4a86e0`, `4f8f35`,
        `4fd6a5`, `50689c`, `507014`, `507978`, `508065` and others) belong to
        other states and plans and are not reached on this path.
      - `tests/petz/test_native_plan_eat_drink_from_bowl_redock_order.py` pins this
        original behaviour, and `tests/petz/native-plan-batch-h.test.mjs` checks the
        corrected phases 0, 4, 7 and 8.
    - **Conclusion:** no port reset was missing. The original shoves the bowl
      the same way, which the user confirmed.
    - **The fix:** Plan 24 now applies its bowl order in phase 8, once docked.
      Phase 4 clears the order instead, and phase 0 clears the plan's own
      order before walking up again. Both clears also set the re-sort byte
      `+3b78`, as `SetHolder` does, so the scene sort places the pet by
      depth again. The bowl's physics filter (mechanism 1)
      and the chin check (mechanism 3) are unchanged.
    - **Result:** in the 700-update food run the bowl moves only once before
      the first bite, and that move happens before the cat takes the eating
      goal. No bowl move during the eating goal is an obstruction shove, and
      the cat takes 9 bites (3 before). The test asserts that the bowl does
      not move during the walk up and is not shoved while the plan's order is
      set; shoves by the original's resting-toy rule remain possible.
  - **Drinking (live, opt-in):** with `PETZ_BOWL_DRINK=1`, the reproduction
    also places only a White Water Bowl and empties the fullness trait. The
    built cat takes goal 23 late: it is queued at update 1,767 and runs from
    2,490 ([a pet does not look for water](../petz/original-game/quirks.md#a-hungry-pet-does-not-look-for-water)).
    Over 3,000 updates he enters State 37 once with drink action `0x19d`
    (four times over 5,000); the water level stays at 100.
    - After the order fix, no shove happened while he held the plan's bowl
      order.
    - The bowl still moves 600 times. In the earlier run with the saved test
      male cat (2,000 updates, 522 moves) most moves came from him carrying
      it in his mouth (129 updates) under other goals and dropping it in the
      Case's area, where the Case pushes it.
    - The rest came from the scene sort keeping an overlapping pair in its
      old order while he walks through the bowl with no order set. That is
      general engine behaviour and not a Plan 24 order.
    - With `PETZ_MUG_DRINK=1` only a Hearts Mug is placed. The cat took goal
      23 at update 150 and, over 1,000 updates, entered State 37 six times,
      all with `0x19d`, through the mug's `SpriteDrinkable` subobject. The
      first sip emptied the mug; he kept returning to the empty mug (see
      [the quirk](../petz/original-game/quirks.md#one-sip-empties-a-mug)).
  - Each completed bite takes 3 of 100, so a full food bowl lasts 34 bites.
    Water bowls never empty; drinking ends only on the 10% roll after three sips.
  - **Constraint:** the fix must change only the failed approach-to-eat path.
    Every other bowl interaction must behave exactly as in the original, with
    regression tests for each:
    - a pet that is not hungry nudging or pushing a bowl;
    - carrying, dropping and throwing a bowl;
    - the player moving or refilling a bowl;
    - drinking from a water bowl;
    - two pets sharing or competing for a bowl;
    - toys or food landing in a bowl.

## Preservation and deployment

[Docker packaging](../setup/docker.md) supplies the app-only engine/WASM image,
game-only backend, read-only asset mount, persistent report volume and health
check. Your external Nginx owns HTTPS and certificates. [Build workflows](../setup/ci.md)
produce an asset-free engine artifact and publish the app image to GHCR after
successful default-branch/release checks, with a separate approved-assets
container smoke gate. Local backend and contract tests pass; hosted publication,
actual Linux container startup, the external proxy/TLS integration, deployed
browser gameplay and Mods runtime compatibility remain acceptance boundaries.
No hosted publish or Docker run is claimed by local validation.

- [ ] Measure GitHub Actions elapsed time and runner minutes for a docs-only PR, a gameplay PR and a main image build. Compare equivalent runs before and after the workflow changes, including browser installation and desktop packaging. Verify the required PR checks report on each change type and image publication still waits for acceptance.

Pull requests limited to the authored Oddballz hatching, Cat periodic actions, sprite rectangle ownership, Flavorizer wheel input or walk selection test files run their complete suites in the source job. The source job also runs the complete chooser suite, including the Petz and Oddballz route checks. Changes confined to that suite skip the playpen jobs. Changes to shared fixtures or game code still trigger the applicable playpen browser checks. The playpen workflow also runs when the test package initializer changes its browser launch or environment policy, or when checkout attributes change how original resource bytes reach the runner.

The wiki job validates documentation links on code-only PRs too, since deleting or moving a linked file can break a page. Its converter skips link and HTML-anchor scans for paragraphs without the respective opening character. A local comparison of the docs index, completion plan and wiki guide produced identical pages, link counts and diagnostics.

The November 2026 rehoming and desktop packaging changes provide baselines for image-producing runs. Wall time includes queueing. Summed job time includes parallel jobs and uses unweighted runner seconds.

| Run | Wall time | Summed job time | Source | Container |
| --- | ---: | ---: | ---: | ---: |
| [Rehoming PR 11](https://github.com/PetzReframed/Reframed/actions/runs/45911388558) | 22m 34s | 22m 24s | 7m 59s | 14m 21s |
| [PR 13](https://github.com/PetzReframed/Reframed/actions/runs/45915843981) | 25m 05s | 24m 56s | 9m 59s | 14m 53s |
| [Main at 72ce2735](https://github.com/PetzReframed/Reframed/actions/runs/45915886422) | 53m 31s | 63m 07s | 11m 26s | 16m 13s |

The container job builds the standalone runtime and starts its server command offline before pulling the browser runner or preparing original assets. A runtime packaging failure ends the job there. The final image adds the verified assets to the same runtime layers and goes through browser acceptance before publication. On a builder with cached layers, changes to ordinary web files reuse the WebAssembly verification step. Changes to the kernel sources, committed binaries, verifier or compiler dependencies rerun it.

The main run waited 12m 03s before its first job started. Inside the container job, asset export and offline compression took 8m 59s and Playwright runner preparation took 1m 08s. Of the six installer jobs, Windows Petz took longest at 11m 56s. The asset preparation steps now have separate names so later runs can isolate export time from compression time.

Desktop packaging uses fast Deflate for the two intermediate game payloads. A 1.5 MiB sample from the prepared Petz resources, Oddballz bundle and web modules compressed to 690,453 bytes at level 1 versus 653,157 at level 6. Compare the hosted prepare and download steps together to account for the slightly larger transfer.

Gameplay and drawing execute in the browser; Python imports and serves original
resources. The original Windows game is a separate behavioral reference, not a
runtime dependency. Source installations and original saves remain intact.
Original assets are separate from the engine and are not redistributed.

Deployment must preserve asset portability, save recovery and runtime behavior.
The loopback development server is not a public production host. See
[Architecture](architecture.md), [Assets and running](../setup/assets-and-running.md),
[Browser pet storage](../petz/interface/file-storage.md) and [Testing](../testing/README.md) for operational details.

### Native saved-pet integration boundary

The writable browser scenario with the saved test male cat completes 500 updates with original
footprints, social navigation, Case avoidance, Canvas output, and real Web Audio
while networking is disabled. Native save/reload and disposal/failure/retry
checks pass, with the original save unchanged. The test publishes 1,083 frames
and plays 357 audio buffers. Separately, the public main-page regression passes
original-file import, native writable admission, live updates, Save pets and a
second real page load without reimport. The 59,148-byte committed file preserves
its SHA-256 head, saved identity and native owner data; the independent editor
accepts its checksum and the original remains unchanged. The bounded baseline
retains its five-update setting; configurable 100-, 500- and 1,000-update targets
now pass. The 1,000-update run counts exactly 1,000 completed Pet Host+8 updates
across 1,004 world updates (application tick 1,038), zero native stack/display
leases, no faults or gameplay requests, and exact saved-byte readmission after
the second page load. Its durable SHA-256 head is
`18b926ada3a70588a1deb30e9b6cd163460016b45a15cc3df686c691eef566bf`.
Separate reached runs
also verify native Door auto-save and retirement followed by public Case menu
readmission without reimport; this passing run retained one live actor owner.
The runner reports actual pet-update counts separately from world ticks and
tracks legitimate owner changes. Broader persistent life-state outcomes and
session recovery remain open.

## Public two-pet checkpoint

Two pets on the public page are the smallest case in which pets act on each other. What is implemented and what the
bounded checks pass is described in the pages of the systems:

- the peer goals, plans and states (cursor affection, eye contact, the basket, swatting, grooming, gifts, peer
  reactions, wrestling, cat fights, flirting, looking at a partner, sleeping together, circling) in
  [peers](../petz/pets/peers.md) and [pet states](../petz/pets/pet-states.md), with their checks in
  [pets together](../petz/testing/pets-together.md);
- import, Case admission, play, Door departure, readmission, Save pets and reload without reimport, over 1,000 and
  2,000 world updates, in [long public persistence scenarios](../petz/engine/saving.md#long-public-persistence-scenarios);
- File > Exit with pets out after sustained play in
  [shutdown after sustained gameplay](../petz/testing/soaks-and-long-sessions.md#shutdown-after-sustained-gameplay);
- sleep, nesting, mating, pregnancy, birth and independence in
  [implementation status](implementation-status.md#appearance-composition-and-diagnostic-limits).

Component-selected events and phases do not replace an outcome reached by the pets themselves and proved through
the public storage boundary. Continued runs keep the native choices: nothing is forced.

### What two-pet play still lacks

- **A relationship that changes and survives save and reload.** No natural session has recorded a numeric peer
  change. The last 600-second observation of two cats ran without a missing handler and ended with the values
  unchanged, so its assertion failed before save and reload
  ([natural two-pet observation](../petz/testing/pets-together.md#natural-two-pet-observation)). The next check has to
  examine the completion and reinforcement gates of the paired plans.
- **A complete autonomous gift exchange.** The gift goal, its plans and the states they enter pass component and
  original-resource checks; an exchange that the pets carry through by themselves has not been observed.
- **Sustained wrestling.** The manager-owned regression of the ambush goal reaches the approach plan and the
  docking state, and a native target reaction then selects another goal before wrestling begins. A check has to
  establish sustained paired execution or a completed interaction.
- **A completed autonomous cat fight.** Selected entry passes attack, response, clean-up, save and reload; the
  manager-owned regression is interrupted by a native goal before the fight plan
  ([cat-fight execution checks](../petz/testing/pets-together.md#cat-fight-execution-checks)).
- **Completed paired sleep and genuine nesting.** The pets reach sleeping together by themselves on the page, and
  the owned sleep scenario passes in the original-resource fixture; a completed paired sleep is not established,
  and genuine nesting is a separate acceptance gate.
- **The Scottie sleepwalk's held-object drop branch** is outside original-resource coverage.
- **Playable performance with two pets,** and the broader life-state, workflow, inventory and mini-game
  requirements of the sections above.

### Relationship diagnosis and remaining appearance integration

The state of the relationship diagnostics is in
[implementation status](implementation-status.md#natural-relationship-diagnostic-boundary): no session has recorded
a numeric relationship change, and the two instrumented diagnostics ended before a result. Remaining: fresh
diagnostic evidence, then an uninstrumented natural session in which a relationship changes and survives save and
reload.

### Appearance composition and diagnostic limits

What is connected and verified of offspring appearance, mating, pregnancy, birth, the Nursery and the family's
later life is described once, in
[implementation status](implementation-status.md#appearance-composition-and-diagnostic-limits). What remains:

- **Natural birth and independence on the page.** The page's family checks start from a selected native pregnancy
  ([public family storage](../petz/testing/breeding-and-family.md#public-browser-birth-and-family-storage)). Natural
  conception on the page is verified for one adult male and female dog pair in both runtimes
  ([natural conception](../petz/testing/breeding-and-family.md#natural-dog-conception-and-saved-pregnancy-in-worker));
  the birth that follows it, and the puppies' independence, are verified only in the original-resource fixtures
  ([natural mating observations](../petz/testing/breeding-and-family.md#natural-mating-observations-cat-and-dog-pairs)).
- **Natural courtship of cats on the page.** In the fixtures a cat pair conceives only with cursor activity and a
  long window; no page session has shown it.
- **The saved pregnancy of a natural conception.** Byte equality of the complete unborn Genome and LnZ after save
  and reload is not checked; identity is.
- **Genuine nesting** and **broader sessions of independent pets** remain acceptance gates.
- **The family session.** Whether the mother's long greeting phase (goal 33, Plan 30) matches the original is not
  established.
- **The bunny coat finish** has no recorded browser run
  ([testing](../petz/testing/pigs-and-bunnies.md#bunny-coats)).
- **Memory and resources in long family and multi-pet sessions.** The bounded checks (a single pet after warm-up,
  the cat-pair observation of about 3,000 updates in each runtime, the collection of the start-up payload and of
  the shared ENV, TOY and CLO resource copies, the resource-lifetime checks) close their own cases and do not
  establish stable memory through sustained multi-pet play; longer application checks remain required. See
  [memory growth checks](../petz/testing/soaks-and-long-sessions.md#memory-growth-checks),
  [the cat-pair observation](../petz/testing/soaks-and-long-sessions.md#bounded-public-cat-pair-memory-observation),
  [start-up payload collection](../petz/testing/startup-and-loading.md#startup-payload-collection),
  [resource snapshot sharing](../petz/testing/startup-and-loading.md#original-env-resource-snapshot-sharing),
  [resource lifetime checks](../petz/testing/resource-lifetime.md) and [memory](../petz/performance/memory.md).

## Mods menu and GitHub catalog

- [ ] Add the [Mods catalog and resource-pack system](../petz/interface/mods.md): a separate GitHub
  submission/catalog repository, generated discovery index, versioned ZIP packs
  and validated JSON metadata for Breeds, Toyz, Playscenes, Skins, Music and
  registered additional content types.
- [ ] Implement the contained Mods menu, client-side installation, dependency and
  conflict resolution, immutable version/hash locks, staged activation and rollback.
- [ ] Integrate category-specific asset adapters with recovered behavior and
  original `.pet/.dog/.cat` compatibility. Arbitrary legacy executable modules
  are not supported merely by downloading their files.
- [ ] Preserve dependent pets and room saves during disable/update/removal; include
  the pack lockfile and portable-package options in Back Up/Restore.
- [ ] Complete reviewed publication, bounded untrusted-asset validation, deployment
  controls, offline behavior, both-runtime gameplay and phone acceptance gates.

The supplied [Mods repository](https://github.com/PetzReframed/Reframed-Mods)
has versioned schemas, bounded structural validation, deterministic review-package
building, an empty catalog, synthetic tests and trusted CI definitions. Exact
version dependencies and pinned engine-artifact identity checks are implemented;
broad range resolution and publication are not. The engine contract advertises no
supported asset types and its consumer explicitly reports unsupported
compatibility.

In the game, the Mods window, the browser installer (store, hash checks, bounded
decoding, resolver, staging, atomic enabled set with lockfile, use at the next
start, rollback) and the adapters for Case skins and Music Box tracks are
implemented behind `PETZ_MODS_ENABLED` and verified on both runtimes with synthetic
packs. Back Up carries an exact selection lockfile. Restore can re-enable installed versions and accept a matching `.petzmod` for a missing pack. Published builds embed their engine commit. Package hashing, ZIP decoding, manifest validation and content checks run in a short-lived worker where available. Cancellation or expiry discards the result and leaves the previous selection active. Editor playscene packs also mount read-only, and a separate setting enables local breed packs. The playscene checks cover Go To naming, startup, Editor Save, Local Files and backup Restore. The prepared-browser visit through Go To awaits a hosted result. Catalog publication, additional adapters, packaging permitted mod files inside a player backup, and phone and performance acceptance remain open. See
[what is implemented](../petz/interface/mods.md#implemented-in-the-game) and the
[current validation boundary](../petz/interface/mods.md#current-foundation-boundary).
