# Performance

[Documentation](../../README.md) | [Petz 5](../README.md)

Petz 5 runs game logic at its original update rate. These measurements show what takes time during start-up, simulation and drawing, and how much memory the browser holds over a long session.

| Page | Contents |
| --- | --- |
| [Ballz drawing cost](ballz-drawing.md) | Drawing costs for balls, lines and textures, including pen rotation, literal runs and frame publication. Explains why a pig family gets no in-between poses. |
| [Memory](memory.md) | Start-up allocations, mounted files, shared filesystem snapshots and when the browser releases the start-up payload. Includes memory measurements from long sessions. |
| [Native record access](native-records.md) | The cost of reading and writing native records in JavaScript. Covers pointer tokens, DWORD runs, interior projections, registration and field-by-field access. |
| [Simulation rate and smooth presentation](presentation.md) | Timer pacing, game speed and why frames are published within each update. Covers interpolation of movement and poses, the drawing worker and motion capture. |
| [Profiling and rejected optimisations](profiling.md) | Room-by-room profiles before and after optimisation, reference timings on a quiet machine and reasons for rejecting or deferring individual changes. |
| [Release build](release-build.md) | Module changes and lockstep checks against the standard build. The release build is opt-in because benchmarks showed a gain in Node and none in Edge. |
| [Start-up time](startup.md) | Time from Start to the first update, including bundle decoding, room loading and native initialisation. |
| [Update cost: the Case and refresh checkpoints](update-cost-case.md) | The cost of drawing the Case and taking idle refresh checkpoints, measured alongside goal requests, garbage collection and start-up in pig and bunny sessions. |
| [Update cost: record reads, the memory layer, pose geometry and the tick](update-cost-records-and-memory.md) | Timings for record reads, heap access, actor construction, pose geometry, Ballz draw order and world checkpoints before the drawing kernels were introduced. |
| [Update cost: collection pauses, goal requests, the heap layer and worker sound](update-cost-longest-updates.md) | Sources of long updates include collection pauses, goal requests, snapshot copies, Fudger stores, raw frames, Ballz lines and worker sound starts. Includes worker timings under load. |
| [Update cost: poses, physics, scripts and sound](update-cost-pets-and-dispatch.md) | Time spent on the pose cache, Alpo physics, PopScript, idle Mouse updates, calls between ported routines, footsteps, footprints and sound. |
| [Update cost: scenes and weather](update-cost-scenes-and-weather.md) | Outdoor room timings compared with the Family Room. Covers weather particles, sprite passes, region updates and scene searches. |
| [WebAssembly pixel kernels](wasm-kernels.md) | How the browser loads WebAssembly for display conversion and motion comparison, which page policy it needs and when it falls back to JavaScript. Includes benchmark results. |

## Crowded-room plan

The original timer gives the game 50 ms to finish an update at normal speed.
Measure sustained progress at 20 ticks per second (TPS), the share of updates
over 50 ms, median and 95th percentile update time, visible frame gaps and
memory. Count ticks independently of presentation FPS. Keep input live, all
simulation steps and every update's picture. An isolated routine timing is
evidence about that routine only.

1. **Establish the baseline.** Use the [populated-room check](../../../tests/petz/check_browser_many_pets.py)
   with a fresh household in a separate profile. Compare the same household,
   runtime, viewport, room, pet count and presentation settings on both builds.
   Start with two and ten pets in the Family Room at 20 FPS. Profile separately
   from timing. Repeat in reverse order to expose machine load and warm-up effects.
   Then test rain, a restored room and 60 FPS. Increase the count only within the
   machine budget. For a comparison with installed Petz 4 and 5, match the room,
   species, number out, screen area and effects within each game's limits. Record
   observed tick intervals separately from the original timer setting. A comparison
   of two port builds cannot establish parity with either original.
2. **Reduce drawing cost.** Follow the [pet draw profile](profiling.md#where-a-busy-updates-time-goes)
   into lines, circles, textures and pose setup. Remove repeated reads and allocation
   inside a single draw first. For a [flat renderer](profiling.md#a-flat-renderer-for-pet-drawing),
   start with opaque independent spans. Compare pixels, clipping, dirty regions,
   draw flags, texture writes, callbacks and random state against the current path
   before expanding to other modes.
3. **Reduce behaviour cost.** Measure normal social queries and bursts of goal
   selection separately. Reuse data only while the underlying state cannot change.
   Verify candidate order, eligibility, callback order, random draws, selected
   actions and the following tick. Keep the original frequency of all decisions.
4. **Test an additional core.** Measure dispatch, copying, completion and composition
   together. Start with one helper and a bounded batch of immutable drawing data.
   Keep simulation mutations, random draws and ordered composition on the game
   thread. Reject work that depends on earlier pixels or reads live objects. Test
   overlaps, late results, worker failure and room changes against the synchronous
   path. Retain the synchronous path unless total update time improves without
   increasing input latency or causing stalls. See [helper threads](profiling.md#pets-drawn-on-helper-threads).

For each step, keep focused correctness tests and compare unprofiled room runs.
Report the slow cases and variation between runs. A change that only raises
display FPS or CPU use has not demonstrated improved simulation throughput.

## Bugs

For defects across all Petz 5 systems, see the [original-game bug index](../original-game/README.md#bugs-of-the-original-game).

### Port

| Bug | Summary |
| --- | --- |
| [Compressed packets were missing from the transfer memory budget](bugs/port/compressed-packet-memory-budget.md) | Admission counted reconstructed files without the compressed inputs held alongside them. |
| [The banner's text was drawn in full for every changed rectangle](bugs/port/banner-text-redrawn-for-every-changed-rectangle.md) | Each raindrop crossing a tip banner redrew the banner's whole text. |
| [A toy in the air slowed the weather rooms nearly to a stop](bugs/port/things-in-the-air-slowed-the-weather-rooms.md) | Scene order took its slow path while a toy was in the air. |
| [Part of the Case panel was drawn outside its sliding layer](bugs/port/case-panel-drawn-outside-its-sliding-layer.md) | Motion capture clipped without the native surface origin. |
