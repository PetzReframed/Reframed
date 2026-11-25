# Performance

[Documentation](../../README.md) | [Petz 5](../README.md)

Where the time and memory go and what was done about it. Game logic stays at the original update rate; these pages are about the cost of an update and about presentation.

| Page | Contents |
| --- | --- |
| [Ballz drawing cost](ballz-drawing.md) | What drawing a pet's balls, lines and textures costs and what was changed: storage spans, the drawing kernel, the bookkeeping around each primitive, pen rotations and literal runs, frame publication kernels and texture drawing glue; and why a pig family gets no in-between poses. |
| [Memory](memory.md) | What the game holds at start-up and how it is counted, the reductions (each mounted file held once, the start-up payload released, original resources sharing the filesystem's snapshots) with the collection checks behind them, and memory over long sessions. |
| [Native record access](native-records.md) | How the original program's records are read and written from JavaScript, what one access costs, and the exact changes to the generic heap and record layer: the pointer-slot test, the token lookup, DWORD-run eligibility, interior projections, registration and heap bytes read field by field; and how pointer tokens are numbered, which decides what an exact shortcut may skip. |
| [Simulation rate and smooth presentation](presentation.md) | Game logic runs at the original update rate; presentation is made smoother on top of it. The timer and its pacing, why frame publication stays inside the update, the frame presenter, translation and pose in-between frames, game speed, and the smaller savings in the presenters, the pose worker and the motion capture. |
| [Profiling and rejected optimisations](profiling.md) | Where the native Application spends an update, the two profiles of every room (before and after the first optimisation passes) with what the second one left, the reference measurements on a quiet machine, the optimisations that were tried and rejected with the reason for each, and the exact candidates that were designed and not built. |
| [Release build](release-build.md) | What the release build changes in the game's modules, the lockstep gate that proves the two copies equal, its measured effect (a gain in Node, none in Edge, so it is opt-in), and the call-site pass that was evaluated and not built. |
| [Start-up time](startup.md) | Where the time from Start to the first update goes and what was done about it: the phases of a start, the byte table and the decoding of the bundle, what a room needs before the game starts, the port's own overhead in native initialisation, and the smaller savings in the loaders. |
| [Update cost: the Case and refresh checkpoints](update-cost-case.md) | What drawing the Case and the idle refresh checkpoint cost in an update, what was changed in each with its measured effect, and the measurements that place both in the whole update: goal requests, pigs against bunnies, garbage collection and start-up. |
| [Update cost: record reads, the memory layer, pose geometry and the tick](update-cost-records-and-memory.md) | What an update cost before the drawing kernels and the exact changes to record field reads, the runtime memory layer, actor construction, pose geometry, the Ballz draw order and the per-tick world checkpoint, with the measured effect of each set of changes. |
| [Update cost: collection pauses, goal requests, the heap layer and worker sound](update-cost-longest-updates.md) | The causes of the longest updates and what was changed for each: garbage-collection pauses, goal requests, the memory and record layer, snapshot copies and Fudger stores, raw-frame rows, the Ballz line routines and sound starts in the worker runtime; and why the worker runtime is slower on a loaded machine. |
| [Update cost: poses, physics, scripts and sound](update-cost-pets-and-dispatch.md) | What the parts of a pet's update outside drawing cost and what was changed in each: the pose cache, Alpo physics, the pet frame update (PopScript), the idle Mouse's update, the glue between the recovered bodies, footsteps and footprints, sound playback, and the smaller savings in what a pet update builds. |
| [Update cost: scenes and weather](update-cost-scenes-and-weather.md) | Why the outdoor scenes update more slowly than the Family Room, what the weather particles cost, and the exact changes to the per-sprite passes, region add, the falling particles and the scene candidate walks, each with its measured effect and what is left. |
| [WebAssembly pixel kernels](wasm-kernels.md) | The pixel loops that run in WebAssembly (display conversion and motion compare): how the modules are built, loaded and replaced by JavaScript when they cannot run, the page policy they need, their measured effect, and what was evaluated and left in JavaScript. |

## Bugs

Defects of the original game and of this port in this area, one page each: `bugs/original/` and `bugs/port/`. The [index of original-game bugs](../original-game/README.md#bugs-of-the-original-game) lists the Petz 5 ones of every area.

### Port

| Bug | Summary |
| --- | --- |
| [A toy in the air slowed the weather rooms nearly to a stop](bugs/port/things-in-the-air-slowed-the-weather-rooms.md) | Scene order took its slow path while a toy was in the air. |
| [Part of the Case panel was drawn outside its sliding layer](bugs/port/case-panel-drawn-outside-its-sliding-layer.md) | Motion capture clipped without the native surface origin. |
