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

### Ten pets in the Family Room

The populated-room check ran the source build in a fresh Edge profile, with the
game in a worker at 20 presentation FPS. Two runs used the same generated
household. The browser job had a 25% CPU cap and other machine load varied.
These numbers describe the bottlenecks under load. They cannot predict the
speed of a packaged build or establish a comparison with the original games.

| Pets | Updates | TPS | Median ms | p95 ms | Over 50 ms |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 2 | 123 | 19.74 | 29.3 | 49.8 | 6 |
| 10 | 123 | 8.92 | 107.2 | 147.3 | 123 |
| 2 | 182 | 18.06 | 44.6 | 78.2 | 69 |
| 10 | 182 | 8.13 | 106.4 | 212.7 | 182 |

In the second run, `updateBudget` measures synchronous frame publication inside
each update and subtracts its duration from that same update. At ten pets the
median was 52.2 ms in publication and 51.9 ms outside it. Publication alone
exceeded 50 ms on 110 updates and the remainder on 96. The two medians describe
different distributions. Time outside publication includes simulation, other
update work and any waits. Moving all drawing off the critical path would still
leave over half the measured updates late if that other work stayed the same.

A separate ten-pet worker profile contained 8,846 samples. Pet drawing appeared
on 40.3% of sampled stacks and pet updates on 38.8%. Record and memory access
accounted for 26.5% of samples at the leaf across both paths and elsewhere.
These costs overlap. Use the following experiments in order.

1. **Batch pet drawing.** The [Ballz kernel](../../../web/petz/native-ballz-draw-kernel.js)
   accounted for 23.8% of samples at the leaf. Test a contiguous batch of ball and
   line inputs per pet against the existing kernel. Measure preparation and raster
   time together. Keep texture and model data resident, refreshing them on change.
   Compare the first draw, a changed pose and a changed texture before timing
   repeated poses.
2. **Reduce pose work in the simulation.** Frame updates appeared under pet
   updates on 17.4% of stacks, compared with 6.4% for social awareness. Instrument
   [frame geometry](../../../web/petz/native-heap-frame-geometry.js) for pose
   cache hits, rebuilds and bounds reads. Test direct access to validated point
   buffers within a single constraint pass. Recheck after callbacks. Compare
   final points, collision bounds, footstep events and next-tick state.
3. **Try one drawing helper with the same batches.** Send changed inputs and
   return reusable buffers. The [whole-pet experiment](profiling.md#sending-whole-pets-to-a-drawing-worker)
   copied about 6 MB of inputs for ten pets and initially matched only five.
   Include capture, synchronization and ordered composition in the cost.
   Reject a fast replay if the first frame differs, overlapping sprites change
   or live room updates slow down.

A working budget for the next comparison is 20 ms in publication, 25 ms outside
and 5 ms spare. Check the combined update distribution and sustained TPS on a
quiet machine before drawing conclusions from the individual timings.

#### Live comparisons in both orders

The [pointer-array change](native-records.md) and the
[scene query change](update-cost-scenes-and-weather.md#collecting-pets-in-crowded-rooms)
were tested together. The latter requires at least twelve results. Neither
experimental renderer was active. The same generated household ran in
separate browser profiles with 40 settling updates.

| Build | Pets | TPS | Median / p95 ms | Over 50 ms | Presented / published | Native heap MB | Edge private MB |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Baseline | 2 | 19.56 | 40.4 / 68.5 | 26 / 110 | 109 / 110 | 60.4 | 1742 |
| Changed | 2 | 20.29 | 26.0 / 43.6 | 2 / 106 | 105 / 106 | 60.4 | 1759 |
| Baseline | 10 | 7.70 | 116.9 / 203.2 | 107 / 107 | 105 / 106 | 74.7 | 1937 |
| Changed | 10 | 9.45 | 96.7 / 159.3 | 108 / 108 | 106 / 107 | 74.1 | 1913 |

The second comparison ran the changed game first.

| Build | Pets | TPS | Median / p95 ms | Over 50 ms | Presented / published | Native heap MB | Edge private MB |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Changed | 2 | 19.88 | 29.0 / 55.3 | 6 / 106 | 105 / 106 | 60.2 | 1726 |
| Baseline | 2 | 19.92 | 33.6 / 60.4 | 11 / 107 | 107 / 107 | 60.3 | 1748 |
| Changed | 10 | 9.18 | 107.3 / 146.7 | 108 / 108 | 107 / 107 | 74.6 | 1967 |
| Baseline | 10 | 7.84 | 124.0 / 174.5 | 106 / 106 | 105 / 105 | 75.2 | 1995 |

The presenter recorded zero skips. Publication and display counters are
sampled with frames in flight. Machine load samples ranged from 29% to 78%.
Both orders favored the change at ten pets. Load and live pet actions varied,
so the size of the gain is uncertain. All 216 ten-pet updates in the changed
build ran late. Reaching 50 ms still requires saving about 47 to 57 ms on
a typical update, with more savings needed on the slowest updates.

## Bugs

For defects across all Petz 5 systems, see the [original-game bug index](../original-game/README.md#bugs-of-the-original-game).

### Port

| Bug | Summary |
| --- | --- |
| [Scene list growth bypassed a replacement pointer writer](bugs/port/scene-vector-writer.md) | Direct stores skipped the remaining callbacks after the first slot. |
| [Compressed packets were missing from the transfer memory budget](bugs/port/compressed-packet-memory-budget.md) | Admission counted reconstructed files without the compressed inputs held alongside them. |
| [The banner's text was drawn in full for every changed rectangle](bugs/port/banner-text-redrawn-for-every-changed-rectangle.md) | Each raindrop crossing a tip banner redrew the banner's whole text. |
| [A toy in the air slowed the weather rooms nearly to a stop](bugs/port/things-in-the-air-slowed-the-weather-rooms.md) | Scene order took its slow path while a toy was in the air. |
| [Part of the Case panel was drawn outside its sliding layer](bugs/port/case-panel-drawn-outside-its-sliding-layer.md) | Motion capture clipped without the native surface origin. |
| [An already locked texture could leave a pose without its pixels](bugs/port/locked-texture-first-pose.md) | A nested lock reused a pointer that the replica had not received. |
