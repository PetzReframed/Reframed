# Crowded-room update-cost experiments

[Documentation](../../README.md) | [Petz 5](../README.md) | [Performance](README.md)

Continuation of the ten-pet Family Room experiments from [Helper-thread pet drawing](helper-thread-drawing.md) and
[Profiling and rejected optimisations](profiling.md#crowded-room-plan). These notes record individual game-thread and
helper-thread trials covering footsteps, actor lookups, scene searches, goal weighting and span batches.

## Game-thread and helper tuning trials

### Footstep spikes and Case references

In a separate ten-pet trace, 43 of 160 updates took over 50 ms before
publication alone. Of those, 38 included both footstep playback and
footprint destruction. Those two paths took an average of 16.71 ms
combined on the slow updates. Five updates would still have exceeded
the budget after subtracting both intervals. The intervals include
other work such as event delivery. Dropping steps or spreading out
their notifications would change game behaviour.

The [movement record initializer](../../../web/petz/native-actor-storage.js)
checks once that all the field names have accessors. Those accessors
precede the fallback object on the prototype chain. After that check,
each record still needs its own override, pointer and lifetime checks.
Two paired Node runs initialized 59 movement records per sprite, with
6,000 sprites per path. Thread CPU time fell from 1,486 to 968 ms and
from 1,530 to 969 ms in reverse order. The initialized bytes matched.

A separate 98-update trace counted 63,148 Case references. Their
construction took 2.31 ms per update on average. The
[game](../../../web/petz/browser-native-application.js) reads the
[Case head](../../../web/petz/native-case-construction.js) at its known
offset directly, keeping the dynamic lookup for every other offset.
The linked references remain visible during callbacks. With 24,576
existing heap tokens, median time for 16,000 shelf queries fell from
46.14 to 41.46 ms and from 45.19 to 40.27 ms with the order reversed.
For individual links the corresponding times were 26.07 to 23.32 ms
and 27.93 to 24.33 ms.

Two ordinary runs used the same generated household, 40 settling
updates and 20 presentation FPS. Neither skipped presentations.

| Run | Pets | TPS | Median / p95 ms | Over 50 ms | FPS | Presented / published | Native heap / Edge private MB | Job peak MiB | CPU load % |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| A | 2 | 20.04 | 20.5 / 30.5 | 2 / 163 | 19.91 | 162 / 163 | 60.5 / 1749 | 2384 | 24 / 24 |
| A | 10 | 12.06 | 77.9 / 102.0 | 161 / 161 | 11.99 | 159 / 160 | 74.5 / 1878 | 2384 | 31 / 32 |
| B | 2 | 19.97 | 22.3 / 32.5 | 1 / 161 | 20.09 | 162 / 161 | 60.4 / 1766 | 2302 | 27 / 19 |
| B | 10 | 12.16 | 78.0 / 100.1 | 161 / 161 | 12.08 | 159 / 160 | 74.0 / 1903 | 2302 | 16 / 19 |

Median publication for ten pets took 40.4 and 39.8 ms. The rest of
the update took 36.3 and 38.0 ms at the median and 57.4 and 56.5 ms
at p95. The small changes in throughput are within previous variation.

### Timing individual slow updates

The [frame delivery report](../../../tests/petz/many_pets_frame_delivery.py)
includes the slowest completed update's zero-based index and that same
update's publication and remaining times. The two ordinary runs above
recorded maxima of 320.0 and 322.1 ms before this breakdown was available.
A separate trace recorded a maximum of 209.6 ms at index 69. That update
spent 69.1 ms on the game thread's CPU. A major collection finished just
before it, with 27.6 ms of elapsed time in the collection itself. The
trace cannot attribute all of the delay to collection.

The two-worker experiment matched all 538 eligible draws in another
600-draw comparison. Random calls ruled out 22, 11 were late and 29
failed other checks. A separate timed run used 1,447 of 1,600 results.
Median capture and dispatch took 2.30 ms, checking took 1.69 ms and
composition took 0.57 ms. Of 81 late results, 80 were for the first pet
drawn. The slowest update at index 154 took 394 ms, including 19.3 ms
of publication. Before the first pet was sent to a worker that update
had already taken about 340 ms.

With ten pets and 20 presentation FPS this experiment reached 17.64 TPS
and 17.53 FPS. Median and p95 update times were 50.0 and 73.1 ms. Of
162 updates, 81 exceeded 50 ms. The game presented 160 frames and
published 161 with none skipped. Native heap and Edge private memory
were 74.8 and 2,136 MB. Job peak was 2,427 MiB and machine CPU load
was 58% before and 53% after. Median publication took 12.9 ms. Outside
publication the median was 37.3 ms, with 20 updates over budget.

Starting jobs before social awareness instead of before Case depth
sorting matched all 561 eligible draws in a separate 600-draw check.
Three jobs had changed globals and used the ordinary draw. The timed
run still had 81 late results. It used 1,434 of 1,600 jobs and reached
16.77 TPS and 16.66 FPS. Median and p95 were 53.4 and 80.7 ms, with
115 of 165 over budget. The game presented 163 frames and published
164 with no skips. Native heap and Edge private memory were 74.2 and
2,244 MB. Job peak was 2,483 MiB and CPU load was 46% before and 56%
after. The earlier start gave no clear benefit. Both scheduling
trials remain outside normal game execution.

### Reusing animation field names and allocation alignment

[Script sprite construction](../../../web/petz/native-script-sprite-construction.js)
and [frame reset](../../../web/petz/native-frame-reference.js) reuse the
77 property names from the frame copy. The assignments still run in
order. This matters when an earlier setter changes the next one or
the retained list is invalid. Two alternating Node comparisons cleared
both frame records 18,000 times per path, including the live list slot.
Thread CPU time fell from 1,438 to 1,093 ms and from 1,344 to 1,016 ms
in reverse order. This measures just those loops.

A separate trial reused the fixed base's registered alignment on
pointer writes. The actor-link CPU results changed direction when
the order was reversed. A specialized getter for the first field of
a record also failed to improve both orders. Neither is in use.

The first browser measurement with both the reset and alignment
changes reached 8.44 TPS with ten pets. Serving the previous versions
of those three modules on the same branch reached 8.88 TPS. Both
were well below earlier runs on this machine, including time spent
outside publication alone (medians of 61.0 and 59.1 ms). These two
measurements do not establish a gain.

Two more runs kept only the reset change from this comparison.
Each used the same generated household, 40 settling updates, a
160-update measurement window and 20 presentation FPS. Neither
skipped presentations. Frame counters are sampled independently.

| Run | Pets | TPS | Median / p95 ms | Over 50 ms | FPS | Presented / published | Heap / Edge private MB | Job peak MiB | CPU before / after % |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| A | 2 | 19.87 | 26.4 / 41.8 | 4 / 160 | 20.00 | 160 / 160 | 60.4 / 1629 | 2314 | 36 / 61 |
| A | 10 | 10.50 | 89.3 / 125.7 | 163 / 163 | 10.43 | 161 / 162 | 74.2 / 1800 | 2314 | 41 / 44 |
| B | 2 | 20.00 | 24.0 / 41.2 | 3 / 165 | 20.00 | 164 / 164 | 60.3 / 1651 | 2151 | 59 / 55 |
| B | 10 | 10.15 | 94.4 / 118.3 | 161 / 161 | 10.09 | 159 / 160 | 74.8 / 1921 | 2151 | 58 / 36 |

Median publication for ten pets took 44.0 and 44.2 ms. The remaining
work alone exceeded 50 ms on 52 and 77 updates. The slowest update
in A spent 220.2 of 276.9 ms outside publication. In B, publication
took 389.7 of 487.0 ms. The reset loop consistently used less CPU
in isolation, but whole-room performance varied too much to attribute
the difference in TPS to that loop.

In a separate comparison with the reset change, 547 of 600 scheduled
draws qualified for a comparison. All 547 matched the ordinary pixels,
captured bytes, final scanline count, random calls and token activity.
Seven jobs arrived late, 20 needed random calls and 26 failed other
checks. The timed experiment used 1,423 of 1,600 worker results, with
93 late, 54 requiring random calls and 30 other fallbacks. Median
capture and dispatch took 2.34 ms, validation took 1.71 ms and
composition took 0.60 ms. Publication took 14.5 ms at the median.
The rest of the update took 40.5 ms at the median and 75.9 ms at p95,
exceeding 50 ms on 39 updates.

With ten pets the experiment reached 16.05 TPS and 15.85 FPS. Median
and p95 tick times were 55.6 and 91.1 ms, with 113 of 163 over budget.
The game presented 161 frames and published 162 with none skipped.
Native heap and Edge private memory were 74.5 and 2,234 MB. Job peak
was 2,473 MiB and CPU load was 79% before and 53% after. This is a
separate workload measurement under different machine load. It
does not establish sustained 20 TPS.

### Reading the actor registry and current scene

The [scene manager](../../../web/petz/native-oberon-construction.js)
reads the current scene through a 16-byte slice. For aligned fixed-size
storage, the [heap](../../../web/shared/native-runtime-memory.js) calculates
the field displacement once. Each lookup reads the current token and
resolves it again. A replaced reader, a rebound slice or storage that
has been released or detached still goes through the ordinary reader
with the original arguments. Resizable buffers always use that reader.

In alternating comparisons in Node, four million current-scene lookups
took 1,204 versus 436 ms of CPU time and 1,141 versus 454 ms with
reversed ordering. Scanning a hundred registry entries 40,000 times
took 764 versus 736 ms and 796 versus 673 ms. The registry test also
reads the count at each loop test. These figures isolate the lookups.

Two ordinary browser runs used the same generated household with
40 settling updates and a 160-update window at 20 presentation FPS.
Neither skipped presentations. The job peak covers both pet counts.

| Run | Pets | TPS | Median / p95 ms | Over 50 ms | FPS | Presented / published | Heap / Edge private MB | Job peak MiB | CPU before / after % |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| A | 2 | 19.87 | 22.6 / 31.6 | 1 / 163 | 20.00 | 163 / 163 | 60.3 / 1626 | 2426 | 23 / 28 |
| A | 10 | 11.48 | 83.8 / 105.4 | 162 / 162 | 11.34 | 160 / 161 | 74.6 / 1873 | 2426 | 30 / 14 |
| B | 2 | 20.00 | 22.9 / 34.3 | 3 / 164 | 20.00 | 164 / 164 | 60.4 / 1775 | 2154 | 44 / 35 |
| B | 10 | 12.56 | 71.6 / 117.9 | 164 / 164 | 12.48 | 162 / 163 | 74.4 / 1876 | 2154 | 43 / 26 |

Median publication took 41.2 and 39.9 ms with ten pets. The rest of
the update alone exceeded 50 ms on 37 and 19 updates. The two runs
vary too much to infer a whole-room speedup from the getter change.

The experimental workers matched ordinary drawing on 546 of 600
scheduled draws. The game drew the remaining 54 itself, including
20 that needed random calls, nine late results and 25 other refusals.
In a separate timed run 1,479 of the first 1,600 results were used.
Median capture and dispatch cost 2.32 ms, checking took 1.74 ms and
composition took 0.61 ms. Median publication took 13.0 ms. Outside
publication, 46 of 165 updates alone exceeded 50 ms.

That ten-pet run reached 15.96 TPS and 15.87 FPS with 163 presented
frames, 164 published and none skipped. Median and p95 updates took
57.7 and 80.9 ms, with 135 over 50 ms. Native heap and Edge private
memory were 74.7 and 2,223 MB, the job peaked at 2,446 MiB and CPU load
was 35% before and 41% after. Worker drawing remains experimental.

### Reading the model and frame pointers

Counting [Ballz storage](../../../web/petz/native-ballz-storage.js)
reads in a separate ten-pet run gave about 10,039 reads per update.
The model at +184 accounted for 1,968 of them, the pointer at +0c
for 907 and the Cartesian records at frame +544 for 575.

The fixed pointer reader also handles declared Ballz pointers and
the frame's Cartesian records. The outer lifetime check runs first.
Embedded records keep their own properties, including the reference
at +168. Alternating Node measurements of model reads took 420 versus
267 ms of CPU time, then 423 versus 264 ms in reversed order. Adding
state, bounds, frame slots, points and counts to the loop took 937
versus 766 ms and 890 versus 751 ms.

Two more ordinary runs used the same household and measurement
windows. No presentations were skipped. Actor counts at the end of
the ten-pet samples were 128 and 131. The game continued to choose
its own actions. The isolated gains do not establish a change in TPS.

| Run | Pets | TPS | Median / p95 ms | Over 50 ms | FPS | Presented / published | Heap / Edge private MB | Job peak MiB | CPU before / after % |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| A | 2 | 20.02 | 22.5 / 33.3 | 1 / 165 | 19.90 | 164 / 165 | 60.4 / 1612 | 2159 | 34 / 12 |
| A | 10 | 12.09 | 77.5 / 101.0 | 162 / 162 | 12.09 | 161 / 161 | 74.5 / 1874 | 2159 | 30 / 26 |
| B | 2 | 19.99 | 24.3 / 34.8 | 0 / 164 | 19.99 | 163 / 163 | 60.6 / 1651 | 2319 | 31 / 43 |
| B | 10 | 9.95 | 96.0 / 120.4 | 161 / 161 | 9.95 | 160 / 160 | 75.6 / 1983 | 2319 | 21 / 13 |

Median publication took 41.6 and 43.4 ms with ten pets. The remaining
work took 35.5 and 52.1 ms at the median, exceeding 50 ms on 19 and
89 updates respectively.

After including the [locked texture pointer](bugs/port/locked-texture-first-pose.md),
the worker comparison matched ordinary drawing on 546 of 600 draws.
The game drew the other 54. They included 21 requiring random calls,
ten late results, two changed inputs, one unsupported operation and
20 other refusals. No missing pixel token appeared in that run.

The timed experiment used 1,494 of the first 1,600 results. Median
capture and dispatch took 2.44 ms, checking took 1.94 ms and composition
took 0.64 ms. Publication took 13.1 ms at the median. The remaining
work took 45.1 ms at the median and 87.8 ms at p95. It exceeded 50 ms
on 57 updates even before publication. The game still handled texture
allocation, random calls and scanline growth itself.

At ten pets this reached 15.09 TPS and 14.91 FPS. Median and p95
updates took 59.1 and 106.9 ms, with 145 of 165 over budget. There were
163 frames presented, 164 published and none skipped. Native heap and
Edge private memory were 74.3 and 2,157 MB. The job peaked at 2,483 MiB.
Machine CPU load went from 45% to 67%. The helper remains experimental.

A repeat used 1,491 of 1,600 results. Median capture and dispatch took
2.27 ms, checking took 1.75 ms and composition took 0.60 ms. Publication
took 12.6 ms at the median. The remaining work took 41.8 ms at the
median and 66.4 ms at p95. The slowest update used 378.8 of its 394 ms
outside publication.

The repeat reached 16.60 TPS and 16.50 FPS with ten pets. Median and
p95 updates took 54.6 and 79.6 ms, with 112 of 162 over budget. There
were 160 frames presented, 161 published and none skipped. Native heap
and Edge private memory were 74.2 and 2,257 MB. The job peaked at
2,493 MiB and machine CPU load went from 38% to 76%.

Of the first 160 updates per run, 78 and 74 used all ten worker results.
Even in this subset, 67 and 55 exceeded 50 ms. Median total time was
56.4 and 54.1 ms, with publication medians of 10.9 and 10.1 ms.
More simulation time gives workers longer to finish, so the subset
cannot predict the gain from scheduling alone. It does show that late
draws are only part of the problem.

### References in temporary pet events

In a ten-pet CPU sample excluding publication and drawing, 4.1% of
sampled time included [event insertion](../../../web/petz/native-pet-event-insertion.js).
Footprint removal sends event 11 to each pet. All six temporary links
must remain real pointers while the game builds the event. Two remain
linked during dispatch, including when a callback sends another event.

[Stack link projections](../../../web/petz/native-actor-storage.js)
use the known layout of four pointers on a fresh event frame. Stored
events keep the general projection path. The
[regression](../../../tests/petz/native-pet-event-insertion.test.mjs)
checks the link counts, pointer aliases, writes through the underlying
storage and lifetimes during nested dispatch.

In two alternating Node comparisons, 9,600 measured events per path
used a heap with 24,000 existing tokens. Both arguments pointed at
the same target. Thread CPU time fell from 345 to 280 ms and from
327 to 283 ms in the opposite order. Median elapsed time per 1,200
events fell from 42.0 to 35.0 ms and from 41.9 to 37.3 ms.

Two isolated runs used the same generated household, 40 settling updates
and at least 160 measured updates at 20 presentation FPS. These used the
ordinary renderer. Run-to-run variation exceeds the expected saving
from the event change.

| Run | Pets | TPS | Median / p95 ms | Over 50 ms | FPS | Presented / published | Native heap / browser private MB | Machine CPU before / after |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| A | 2 | 20.00 | 24.6 / 40.7 | 1/163 | 20.00 | 163/163 | 60.6 / 1676 | 34% / 62% |
| A | 10 | 9.99 | 96.1 / 121.8 | 163/163 | 9.93 | 161/162 | 75.6 / 1953 | 23% / 16% |
| B | 2 | 20.01 | 22.3 / 35.3 | 2/162 | 20.01 | 162/162 | 60.3 / 1751 | 49% / 35% |
| B | 10 | 12.50 | 75.5 / 96.5 | 163/163 | 12.50 | 162/162 | 74.5 / 1906 | 44% / 33% |

No skipped frames were reported. Peak job memory was 2,186 and 2,138 MiB.
Median publication took 43.2 and 40.0 ms with ten pets. The rest of the
update took 51.0 and 34.9 ms at the median, exceeding 50 ms on its own
92 and 14 times.

### Compact scene searches and pen scratch storage

Scene searches appeared in 8.5% of a ten-pet CPU sample outside drawing
and publication. An ordinary append can change the scene or filter, for
example when its destination aliases a source slot. A flat
[query](../../../web/petz/native-scene-candidate-query.js) builds a
private result first. After the first ordinary append, the
[heap](../../../web/shared/native-runtime-memory.js) can copy a borrowed
actor's existing token into that result when the vectors are distinct,
their slot operations are unchanged and the actor has direct class and
availability fields. A call out of the walk invalidates those checks.
The filter mode is still read again. The
[search tests](../../../tests/petz/native-scene-candidate-query.test.mjs)
replace the list and its length, change predicate mode and replace
the result writer during a callback.

Two alternating comparisons each collected 8,800 ordered lists per path
with ten pets and twelve footprints. With no toys, thread CPU time fell
from 263 to 220 ms and from 281 to 234 ms in the opposite order. With
twenty toys, it fell from 330 to 311 ms and from 328 to 281 ms.
These are isolated searches. They do not measure a full update.

The [pose replica](../../../web/petz/browser-ballz-pose-replica.js) now
uses the game's ordinary allocator for the textured pen's 80-byte
automatic frame. The kernel can reuse a released private frame after
clearing it. Previously ten recorded draws requested 699 fresh frames.
Over 320 measured replays per path, thread CPU time fell from 1,687 to
1,626 ms and from 1,689 to 1,606 ms in the opposite order. The mask and
pixel arrays matched. A separate replay of two batches of ten draws
matched the native bitmap, captured storage changes and scanline counts.
None of those draws needed a random value.

The ordinary renderer at 20 presentation FPS, with the same generated
household and 40 settling ticks, gave the following results. The pose
worker does not draw the base frames in this configuration.

| Run | Pets | TPS | Median / p95 ms | Over 50 ms | FPS | Presented / published | Native heap / browser private MB | Machine CPU before / after |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| A | 2 | 20.01 | 20.7 / 29.1 | 0/162 | 20.01 | 161/161 | 60.3 / 1625 | 24% / 65% |
| A | 10 | 12.59 | 73.5 / 109.5 | 161/161 | 12.51 | 159/160 | 74.4 / 1897 | 27% / 24% |
| B | 2 | 19.97 | 22.0 / 32.6 | 0/163 | 20.09 | 163/162 | 60.5 / 1619 | 41% / 44% |
| B | 10 | 13.20 | 71.6 / 92.8 | 163/163 | 13.20 | 161/162 | 74.6 / 1877 | 31% / 26% |

Job peaks were 2,438 and 2,155 MiB. With ten pets, publication alone
took 40.8 and 40.1 ms at the median. The rest of the update took 32.8
and 31.4 ms, with 19 and 9 updates over budget even excluding publication.
These runs establish the remaining cost. They cannot isolate the effect
of the search change from variation in machine load.

### Resetting the animation state of a sprite

In a separate ten-pet CPU profile, footprint calls appeared on 10.6%
of the sampled stacks outside publication and drawing. These stacks
include other game work. The [reset](../../../web/petz/native-frame-reference.js)
used while constructing a footprint writes 77 words per BallState.
Its first 57 use the same eligibility check as a frame comparison. The
reference list uses the ordinary setter. The last 19 words get their
own range check after that setter, which can change a field or free the
allocation. The [reset tests](../../../tests/petz/native-frame-reference-heap.test.mjs)
cover both actor offsets, the limits of the cleared range, release during
the reset and the write prefix when a setter throws.

With ten actor records and 72,000 pairs of resets per path, the measured
thread CPU time for the two states together fell from 3,577 to 1,345 ms
and from 3,797 to 1,296 ms with the order reversed.

In a later comparison of the trailing range alone, each timed batch
reset both states 4,800 times across ten actors. The upper median of
six batches after two warmups fell from 70.61 to 35.34 ms and from
78.78 to 39.50 ms in reverse order for Alpo sprites. For pets the
times fell from 70.20 to 39.23 ms and from 67.68 to 40.52 ms.

The complete script sprite constructor gave identical actor bytes.
The upper median for 80 constructions fell from 55.63 to 51.99 ms
and from 55.49 to 51.17 ms in reverse order. A repeat with 60 sprites
per batch fell from 41.65 to 39.14 ms and from 41.12 to 38.34 ms.
Total thread CPU across the timed batches was mixed, from 518 to
533 and 533 to 500 ms for the first comparison, then 750 to 686
and 704 to 705 ms for the repeat. These timings do not measure
the full cost of a footstep or the room update.

The ordinary renderer gave these results at 20 presentation FPS with
the same generated household and 40 settling ticks.

| Run | Pets | TPS | Median / p95 ms | Over 50 ms | FPS | Presented / published | Native heap / Edge private MB | Job peak MiB | CPU before / after % |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| A | 2 | 19.87 | 25.5 / 35.0 | 3/164 | 19.87 | 163/163 | 60.8 / 1643 | 2343 | 16 / 35 |
| A | 10 | 9.88 | 96.5 / 124.0 | 161/161 | 9.82 | 159/160 | 75.1 / 1936 | 2343 | 47 / 38 |
| B | 2 | 20.01 | 25.6 / 46.1 | 6/165 | 20.01 | 165/165 | 60.4 / 1629 | 2354 | 41 / 61 |
| B | 10 | 11.96 | 78.4 / 107.2 | 162/162 | 11.88 | 160/161 | 74.4 / 1857 | 2354 | 46 / 54 |

No frames were reported skipped. Ten-pet publication took 43.1 and
43.3 ms at the median and the remaining work took 52.7 and 34.9 ms.
These samples were slower than the preceding pair. The resets alone
do not establish a gain in whole-game throughput.

A separate in-game comparison alternated the implementations every
two calls. Of the first 160 measured updates, 105 included resets.
The ordinary loop took 27.76 ms across 564 calls, compared with
9.50 ms across 564 calls through the checked prefix. At the observed
frequency the difference corresponds to about 0.23 ms per tick.
It cannot explain the much larger run-to-run variations.

A different experiment specialized seven property reads on the Ballz
model and pose. In 440,000 actual pose selections the result reversed
with test order, from 1,126 against 1,015 ms to 1,031 against 1,125 ms.
The ordinary getters remain in use.

### Late draws and the cost of a Case reference

The two-worker experiment kept a single copy of each of the first
eight pets in update order and two copies of the last two. Only a pet
with two copies could use the less busy worker. A comparison with
ordinary drawing checked 558 of 600 draws, including pixels, memory
changes, pointer tokens and random calls. The game used its ordinary
path for 21 draws requiring random numbers, 12 late results and nine
other ineligible draws. No eligible draw differed.

In a separate timing run, 1,447 of 1,600 jobs supplied the drawing.
Of the 97 late jobs, 93 were for the first pet drawn. That pet changed
as the scene sorted. It had just one copy on 136 of 160 ticks. Keeping
two copies based on update order alone leaves the main delay in place.

| Pets | TPS | Median / p95 ms | Over 50 ms | FPS | Presented / published | Native heap / Edge private MB | Job peak MiB | CPU load % |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 10 | 16.01 | 58.7 / 81.1 | 138 / 163 | 15.91 | 161 / 162 | 74.4 / 2171 | 2568 | 43 / 58 |

The median update spent 13.4 ms in publication and 44.8 ms outside
it. The respective p95 times were 18.4 and 65.1 ms. The median job
payload across ten pets was 312,246 bytes. Checking the captured inputs
took 1.62 ms per tick at the median, validation took 0.56 ms and
installing the results took 0.59 ms. The job reached the memory budget.
This configuration remains experimental.

In a separate trace, 49 of 160 updates exceeded 40 ms outside
publication. Even after subtracting footstep playback and footprint
destruction, those updates averaged 43.69 ms against 26.64 ms on the
other 111. Both groups evaluated about 120 Cartesian poses per update.
The slower group made 46 scene queries on average against 20 for the
faster group.

The [Case head](../../../web/petz/native-case-construction.js)
uses three fixed pointer slots on aligned, fixed heap storage. It shares
the [event link accessors](../../../web/petz/native-actor-storage.js)
and retains the 12-byte bound. A [nested reference test](../../../tests/petz/native-case-construction.test.mjs)
checks writes to the underlying ring, replacement hooks and access after
release. With 24,576 existing tokens, the median for 16,000 individual
references fell from 24.88 to 22.69 ms and from 23.75 to 20.95 ms in
reverse order. Shelf queries took 39.97 versus 32.85 ms and 38.69
versus 36.83 ms. These are isolated timings. The browser run above
predates the Case change.

Checking the footprint class first in the availability predicate helped
with 52 footprints among 80 actors. Thread CPU time fell from 267 to
218 ms and from 265 to 235 ms. With 12 footprints among 40 actors the
result reversed with test order, from 250 versus 297 ms to 267 versus
233 ms. The original predicate order remains in place.

### Drawing one group and reading live edges

In a single-worker experiment the game sent the first six pets in
update order to a helper and drew the other four locally. It used 449
of the first 480 jobs, with no late results. Median capture and dispatch
cost 1.40 ms per tick. The guard took 1.19 ms including 0.49 ms for
validation, and installing results took 0.39 ms. Publication took
25.1 ms at the median. The rest of the tick took 39.2 ms at the median
and 66.5 ms at p95. It exceeded 50 ms on 16 updates by itself.

| Pets | TPS | Median / p95 ms | Over 50 ms | FPS | Presented / published | Native heap / Edge private MB | Job peak MiB | CPU load % |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 10 | 13.64 | 66.6 / 89.4 | 80 / 82 | 13.31 | 80 / 81 | 73.5 / 1989 | 2302 | 33 / 62 |

Collecting the game worker's heap before warm-up reduced used heap
from 295 to 243 MiB. Backing storage stayed near 476 MiB. After the
timing run, used heap was 353 MiB and backing storage was 544 MiB.
These figures describe the game isolate, excluding the drawing helper.

[Frame bounds](../../../web/petz/native-frame-point-virtuals.js)
now share read accessors for Case position, depth sorting and social
awareness. [Live rectangle tests](../../../tests/petz/native-frame-point-virtuals.test.mjs)
exercise nested calls and the fallback for unknown tables. The record
is captured at dispatch and each edge is read on demand. The public
virtual still supplies the original rectangle.

In two alternating comparisons of 5,500 calls per sample, reversing
the starting order, median Case position time fell from 50.98 to
31.52 ms and from 46.18 to 31.82 ms. The depth sorting rectangle
went from 12.81 to 6.75 ms and 11.95 to 6.11 ms. Social awareness
rectangle reads went from 19.28 to 8.14 ms and 21.13 to 10.06 ms.
These isolated measurements came after the single-worker run.

### Assigning the first draw and moving animation frames

The last pet updated was the first drawn on 154 of 160 updates in the
earlier two-worker trace. Keeping a second drawing copy for just the
last pet updated allowed it to use the shorter queue. Of 600 draws in
a comparison, 546 matched the live surface, memory, token activity
and random calls. The game kept ordinary drawing for 25 late results,
20 requiring random numbers and nine other ineligible results.

In separate timing, 893 of 1,000 jobs supplied the draw. The first
pet accounted for 50 of the 61 late results. Median capture and
dispatch took 2.42 ms, checking 1.70 ms including 0.59 ms for validation,
and installation 0.56 ms. Publication took 13.5 ms at the median
and 19.4 ms at p95. The remaining work took 36.6 and 77.6 ms and
exceeded 50 ms on 18 updates. The slowest update took 255 ms, with
237 ms outside publication. This schedule remains experimental.

The [raw frame group](../../../web/petz/native-raw-frame-groups.js)
has a numeric table and three pointer fields. On fixed aligned storage
the latter can reuse the event link accessors. A [regression check](../../../tests/petz/native-raw-frame-groups.test.mjs)
covers the distinction, direct writes through the heap, replacement
hooks and release. Moving 14,000 groups to the front of a 32-entry
list took a median of 24.18 versus 20.27 ms and 23.49 versus 19.05 ms
with reversed starting order. With two successive touches per group
the figures were 22.76 versus 18.35 ms and 22.14 versus 18.46 ms.

The browser runs below used the same generated household and 40
settling updates. The helper ran for 100 requested updates. The two
ordinary runs requested 160 each, before and after changing the raw
frame links. CPU load differed and the small isolated saving cannot
explain the difference between those runs. No skips were counted.

| Drawing | Pets | TPS | Median / p95 ms | Over 50 ms | FPS | Presented / published | Native heap / Edge private MB | Job peak MiB | CPU load % |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Shorter queue | 10 | 17.19 | 51.0 / 90.0 | 57 / 101 | 17.02 | 100 / 100 | 74.5 / 2083 | 2327 | 58 / 59 |
| Ordinary before | 2 | 20.00 | 22.6 / 36.5 | 3 / 164 | 19.88 | 163 / 164 | 60.4 / 1610 | 2275 | 22 / 43 |
| Ordinary before | 10 | 10.61 | 88.4 / 117.3 | 163 / 163 | 10.54 | 161 / 162 | 75.8 / 1912 | 2275 | 14 / 38 |
| Ordinary after | 2 | 19.88 | 22.0 / 39.5 | 2 / 160 | 20.14 | 161 / 160 | 60.4 / 1739 | 2187 | 29 / 16 |
| Ordinary after | 10 | 12.93 | 73.4 / 99.9 | 163 / 163 | 12.85 | 162 / 162 | 74.5 / 1849 | 2187 | 21 / 18 |

### Breaking ties between drawing queues

With equal numbers of pending jobs, the helper experiment gave the
last pet to the worker that had received a job less recently. All
563 eligible comparisons out of 600 matched. The other 37 draws
included 20 that required randomness, 12 late jobs and five other
refusals. A longer timing run used 1,445 of 1,600 results. The first
pet accounted for 44 of 81 late results. Median dispatch, checking
and installation were 2.28, 1.68 and 0.60 ms. Publication took
14.1 ms at the median and 20.9 ms at p95. Other work took 41.7 and
78.5 ms, with 41 updates over 50 ms there alone.

The slowest update took 355.4 ms. Job dispatch for one pet started
32 ms into the update and the next started at 306 ms. The drawing
worker also took 243 ms of elapsed time to finish the earlier pet.
The delay spans both threads. The game's wall time between dispatches
cannot be read as the CPU cost of a pet's behaviour.

In a second run the harness sampled cumulative user and kernel CPU
time for the Windows job containing the browser and its test processes.
It averaged 2.64 logical processors during the measured interval.
The CPU cap was 25% of twelve logical processors. The slowest update
lasted 428 ms. The job counters did not advance for about 315 ms
of that interval. Two simultaneous helper jobs reported elapsed
times of 330 and 325 ms. The preceding 118 ms update coincided with
about a second of aggregate CPU time. This is consistent with a burst
followed by throttling. Job accounting alone does not identify which
process caused the burst or prove why the job stopped running.

| Sample | TPS | Median / p95 ms | Over 50 ms | FPS | Presented / published | Native heap / Edge private MB | Job peak MiB | CPU load % |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 160 requested updates | 15.70 | 55.7 / 95.3 | 124 / 161 | 15.70 | 159 / 160 | 74.8 / 2214 | 2439 | 35 / 53 |
| Job accounting | 15.41 | 57.8 / 93.7 | 119 / 131 | 15.17 | 129 / 130 | 74.3 / 2175 | 2417 | 49 / 59 |
| Four logical processors | 16.83 | 55.1 / 78.6 | 80 / 111 | 16.52 | 109 / 110 | 74.8 / 2185 | 2454 | 62 / 68 |

The last run restricted only the benchmark job to four logical
processors while keeping the same CPU cap. It averaged 2.47 logical
processors. No comparable gap appeared in the accounting samples.
During its slowest update, 238.7 ms, job CPU time continued to advance.
Work outside publication still exceeded 50 ms on 22 updates. The
sample lengths and machine loads differ. These runs do not establish
a benefit from processor restrictions or justify applying them in
the game. All three used the same ten pets, 40 settling updates and
20 presentation FPS, with no counted frame skips.

### Background collection and animation range checks

A trace of the two drawing workers and the application thread recorded
a 253 ms update. The application thread spent 101 ms on CPU. Seven
background marking tasks overlapped the update. Together they used
about 1.09 seconds of CPU over their full lifetimes, including time
before the update began. The final major collection on the game thread
took 18 ms of elapsed time. Two updates earlier, a 111 ms update used
109 ms of game-thread CPU. The stalls have different causes. Reducing
collection pauses alone cannot bring all of these updates below 50 ms.

A separate sample estimated 230 MB of JavaScript allocation over 53
updates. It includes objects collected during sampling and excludes
external backing stores. About 4.9 MB was attributed directly to
checking ranges of animation words. A BallState reset checks its first
57 words as both the source and the destination. The
[record layer](../../../web/petz/native-actor-storage.js) now scans a
range once when both the record and starting offset are identical.
For distinct ranges it still checks both. Both lifetime checks remain.
[Regression tests](../../../tests/petz/native-frame-reference-heap.test.mjs)
cover a shadowed field in the second range and in another record.

In alternating batches of 132,000 checks per path the repeated range
took 484 versus 313 ms of thread CPU, then 469 versus 297 ms with the
starting order reversed. Different offsets on one record took 514
versus 470 and 516 versus 468 ms. Distinct records took 485 versus
437 and 516 versus 452 ms. These timings isolate range checking.

A separate line drawing experiment reused lookups for endpoints. The
captured pixels and state agreed but 1,200 draws took 5,845 ms of
thread CPU against 5,796 ms for ordinary drawing. It was discarded.

After the range change the drawing experiment matched 539 of 600
draws. Another 21 were late, 18 needed random draws, eight had changed
inputs, one needed scanline capacity and 13 failed other eligibility
checks. The ordinary renderer handled these cases.

| Drawing | Pets | TPS | Median / p95 ms | Over 50 ms | FPS | Presented / published | Native heap / Edge private MB | Job peak MiB | CPU load % |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Traced helpers before | 10 | 17.70 | 48.5 / 91.7 | 35 / 92 | 17.31 | 90 / 91 | 73.6 / 2149 | 2442 | 44 / 46 |
| Ordinary after | 2 | 20.09 | 24.5 / 39.0 | 4 / 163 | 19.97 | 162 / 162 | 60.5 / 1642 | 2169 | 32 / 12 |
| Ordinary after | 10 | 10.38 | 92.8 / 114.2 | 161 / 161 | 10.38 | 160 / 160 | 74.5 / 1940 | 2169 | 32 / 79 |
| Helpers after | 10 | 15.08 | 59.4 / 90.6 | 137 / 161 | 14.99 | 159 / 160 | 75.2 / 2116 | 2461 | 34 / 61 |
| Ordinary repeat | 2 | 20.01 | 21.8 / 34.0 | 1 / 162 | 20.01 | 162 / 162 | 60.6 / 1760 | 2566 | 28 / 25 |
| Ordinary repeat | 10 | 12.19 | 75.9 / 108.6 | 161 / 161 | 12.12 | 159 / 160 | 74.1 / 1875 | 2566 | 30 / 17 |

The runs used the same generated household and 40 settling updates at
20 presentation FPS. The trace requested 90 updates and the other
measurements requested 160. None counted a skipped frame. Each ordinary
pair shares a job peak. The repeat reported a peak above the job's
2,560 MiB limit, so local browser measurements stopped. Different CPU
loads, trace overhead and the memory limit preclude attributing the
variation to the range change.

The timed helper run after the change used 1,446 of 1,600 results.
Median capture and dispatch took 2.28 ms, checking 1.72 ms including
0.64 ms of validation, and installation 0.57 ms. The median result
payload across ten pets was 330,844 bytes. Publication took 14.7 ms
at the median. Work outside it took 45.3 ms at the median and exceeded
50 ms on 53 updates. The experimental helpers remain outside the
normal game path.

In that timed run all ten drawing jobs were installed on 47 updates.
On 30 of those updates the last pet draw began after 50 ms had already
elapsed. The median first pet draw started at 49.46 ms and the median
last draw at 54.81 ms. The sample includes time on the game thread
before publication. It also selects for updates where helpers had
enough time to finish. Avoiding late results alone would still leave
over-budget updates.

Of 52 late jobs in the first 160 updates, 49 were the last dispatched.
The first draw needed 46 of those 49. On 38 of the late final jobs
both helpers recorded an earlier job finishing after the final
capture began. For 37 late final jobs the trace included completion
times for all nine earlier jobs. Among those 37, choosing the other
helper would have gained over 1 ms of potential drawing time on four
jobs, assuming earlier completion times stayed fixed. The median time
from the later of capture start and worker availability to the draw
was 4.12 ms. Taking the earlier available worker brings that estimate
to 4.29 ms. It includes capture and message delivery. A successfully
used final job took 4.74 ms at the median for the helper itself.

Across all 161 timed updates, including the last update beyond the
160 requested, mean time was 64.79 ms. Subtracting each update's
publication time and its own capture and dispatch time left a mean of
47.45 ms, median of 41.93 ms and p95 of 74.93 ms. Even that remainder
exceeded 50 ms on 48 updates. Keeping the observed mean publication
cost of 14.89 ms would leave 35.11 ms for everything else, including
capture. These are elapsed times on the game thread. They include
scheduling delays and do not predict a run without the helpers.

Grouping these same 161 updates by how often the game thread had to
draw a pet gives the following timings. Publication includes composition
and any fallback draws. The update column includes publication.

| Fallback draws per update | Updates | Publication median / p95 ms | Update median / p95 ms |
| ---: | ---: | ---: | ---: |
| 0 | 48 | 11.75 / 13.45 | 59.44 / 91.58 |
| 1 | 75 | 14.77 / 17.19 | 58.12 / 89.47 |
| 2 | 35 | 17.87 / 20.59 | 59.75 / 109.58 |
| 3 | 3 | 21.04 / 24.21 | 72.38 / 84.60 |

Of the 154 fallback draws, 54 needed random calls, 52 were late, 14 had
changed inputs and 34 failed other checks. The groups reflect how much
time helpers had to finish. They cannot predict the speedup from a different
schedule. Of the 48 updates with all ten results installed, 36 still
exceeded 50 ms. Of 1,456 installed draws, 1,455 recorded both a helper
duration and a completion timestamp. Their median helper time was
4.88 ms and the median gap from completion to the draw was 21.32 ms.
The gap includes simulation and earlier draws. It is not idle time.

A separate scene query trial replaced descriptor allocation with
checks for an own property and a getter. The ten-pet query with
twelve footprints took 266 versus 297 ms of thread CPU, then 250
versus 250 ms in reverse order. With twenty additional toys it took
343 versus 344 ms and 312 versus 328 ms. The trial was discarded.

### Relative points and the scene registry

In the allocation sample, rebuilding social awareness functions inside
[relative point queries](../../../web/petz/native-pet-relative-point.js)
accounted for about 2.2 MB. Queries now reuse the dispatcher for their
world. They still read the actor, target and Case links on every call.
[Nested lookups](../../../tests/petz/native-pet-relative-point.test.mjs)
exercise two worlds and a change of Case state.

With alternating implementations and reversed starting orders, the
median for 16,000 petting queries fell from 11.18 to 4.13 ms and
11.56 to 3.58 ms. For 16,000 target queries it fell from 18.56 to
7.44 ms and 19.32 to 7.63 ms. For 3,000 shelf queries it fell from
6.47 to 3.52 ms and 6.66 to 3.93 ms.

[Locomotion](../../../web/petz/native-pet-state-locomotion.js) and
[Case movement](../../../web/petz/native-pet-locomotion-case.js) share
that dispatcher for rectangle and overlap queries. The [movement test](../../../tests/petz/native-pet-state-locomotion.test.mjs)
keeps a live view of one record while another replaces it on the actor.
For ten constructed actors, median time in two alternating comparisons
of 10,000 calls fell from 37.27 to 22.19 ms and 42.05 to 25.50 ms for
a live rectangle, from 22.69 to 13.52 ms and 22.59 to 12.52 ms for a
relative rectangle and from 51.78 to 35.74 ms and 52.97 to 36.78 ms
for overlap. The fixture changes coordinates between calls.

The overlap check also uses the live rectangle directly. It still
captures the actor's record before resolving the target and [reads
its edges afterward](../../../tests/petz/native-pet-social-awareness.test.mjs).
With touching and overlapping edges, median time per 10,000 overlap
queries fell from 28.08 to 14.81 ms and 30.43 to 15.09 ms with the
starting order reversed. These calls directly enter social awareness
and exclude the movement dispatcher.

The [registry scan](../../../web/petz/native-world-scene-changes.js)
recognizes a toy module's root table directly for the deletion check.
It still reads the live byte and [reloads the table](../../../tests/petz/native-world-scene-changes.test.mjs)
before deciding how to remove a marked actor. Scanning 168 Family Room
tables 536 times took 34.93 versus 19.59 ms and 35.62 versus 19.35 ms.
That saves about 0.03 ms per scan of this fixture. Weather and Case
controls varied by less than 0.7 ms over 90,000 checks each.

These Node measurements and the [frame cache comparison](memory.md#cached-frame-tables)
follow the browser runs above. Their effect on the ten-pet update
rate has not been measured.

### Animated ball sizes

The [size update](../../../web/petz/native-dynamic-ball-sizes.js) reads ball
indices and signed changes from the frame's own trailer. A frame can point
into a much larger group. Constructing its row table once for the entire
remaining capacity was unnecessary for a change to one ball. Truncated
trailers still use the row checks so earlier writes survive a missing row.

A Node comparison used 180 frames, 67 base balls and 25 additions and
compared every radius in both run orders. With six changes per frame the
median time for 16 sweeps fell from 33.77 to 10.32 ms and from 15.16 to
8.17 ms. With 24 changes the same batches took 60.38 and 62.15 ms before,
15.48 and 14.97 ms after. With no changes the first comparison was slightly
slower (5.35 to 5.60 and 5.16 to 5.36 ms). Longer controls varied in both
directions. The zero-count path skips the trailer entirely. These are
component measurements, with no new game throughput result.

### Pet input and position history

A sample attributed about 4 MB of allocation across 53 updates to
constructing [input and history functions](../../../web/petz/native-pet-update-phases.js).
The [breed dispatcher](../../../web/petz/native-breed-construction.js) now
keeps one set per actor in each world. Both phases still traverse the
scene and reread the actor and services. The update task in slot eight
keeps its own construction and suspension behavior.

An isolated Node comparison repeatedly dispatched both phases for ten
constructed pets with the cursor outside their bounds. Over 100,000 pairs
after warmup the elapsed totals went from 652 to 570 ms and from 624 to
549 ms with reversed starting order. Every saved rectangle agreed.
That difference amounts to less than 0.01 ms per ten pairs on this
fixture. It does not measure garbage collection in a running game.
The [dispatcher test](../../../tests/petz/native-breed-construction.test.mjs)
changes the holder callback between input calls and dispatches a second
actor inside the first.

The four clears and four edge writes in one history insertion can
reuse a fixed allocation's span. Each write checks that the destination
is still live and direct. The [history tests](../../../tests/petz/native-pet-update-phases.test.mjs)
replace the destination and release it from inside an edge getter.
Over 80,000 pairs of input and history calls in the ten-pet fixture,
elapsed totals fell from 453 to 413 ms and from 483 to 426 ms with
the starting order reversed. All 32 history words agreed. That saves
about 0.005 to 0.007 ms per ten pets in this isolated comparison.

### Behavior candidate references

A [goal request](../../../web/petz/native-goal-manager-candidates.js)
can reuse a pointer that already refers to an earlier view of a link.
The forwarding accessors now refer to the four pointer fields by name.
This avoids converting the offset to hexadecimal and looking up the field
by a computed string on each access. Both views still see the same writes.
The [reference test](../../../tests/petz/native-goal-manager-candidates.test.mjs)
checks both links against their underlying pointer slots.

A bounded Node comparison filtered six descriptors, kept three requests,
checked their weights and released them. Over eight alternating batches
of 120 enumerations after warmup, total elapsed time fell from 541 to
466 ms and from 534 to 479 ms with the starting order reversed. This
includes the checks of reference rings and excludes gameplay outside
the enumeration fixture.

### Screening actors during scene searches

The [scene search](../../../web/petz/native-scene-candidate-query.js)
keeps the full class search in a separate function. Each query still
reads the current execution record and class table. A miss uses those
same values. A hit still tests the live availability byte, and the
basket query still runs before a cached class answer.

A Node comparison used a Case, two breed tables, twenty toys and a
variable number of pets and footprints. List searches allocated and
freed the result and checked pointer order on the first search in each
batch. Count searches had no result allocation. The table shows total
elapsed milliseconds for eight timed batches of 2,300 searches per
implementation after warmup. The second run reversed the starting order.

| Search | Pets | Footprints | Previous ms | Separate class search ms |
| --- | ---: | ---: | ---: | ---: |
| List | 2 | 12 | 384.9 / 386.9 | 385.0 / 373.9 |
| List | 10 | 12 | 623.4 / 609.5 | 591.3 / 594.7 |
| List | 10 | 52 | 815.6 / 855.3 | 779.2 / 808.4 |
| Count | 2 | 12 | 209.6 / 209.6 | 192.3 / 193.5 |
| Count | 10 | 12 | 268.8 / 256.1 | 245.4 / 237.6 |
| Count | 10 | 52 | 485.9 / 479.2 | 436.9 / 443.9 |

The two-pet list time was essentially unchanged in one order. These
measurements isolate the [query operations](../../../tests/petz/native-scene-candidate-query.test.mjs)
and cannot establish the gain per game update.

### Recognizing active footprints

The [ID search](../../../web/petz/native-alpo-id-allocation.js) and
[scene order snapshot](../../../web/petz/native-scene-membership.js)
compare the fixed FootSprite table before consulting the class
registries. Each step creates an actor, so further steps repeat the
check for the footprints already in the room. Editor subclasses still
use the registry. No actor's availability byte or registry position is
cached.

A paired comparison used a Case, twenty toy tables, ten pets and thirty
footprints. Each measured batch visited about 28,000 actors. The
median elapsed time over fourteen batches for scene ordering fell
from 21.53 to 18.86 ms and from 19.37 to 17.85 ms in the opposite
starting order. The ID search fell from 18.64 to 17.18 ms and from
19.85 to 18.90 ms. With two pets and eight footprints, ordering fell
from 16.84 to 15.37 ms and 16.34 to 15.27 ms. With no footprints
there was no consistent improvement. These timings isolate the
scans and do not measure a whole update.

### Frame leases and event recipients

The [raw frame host](../../../web/petz/native-raw-frame-groups.js)
calls its own acquire and release services directly. Modification still
uses the world proxy for anatomy callbacks. The group's memory locks
resolve the live world callbacks without going through the allocation
overrides. A batch of 6,000 acquire and release pairs over the same
cached frame took a median 71.32 ms versus 81.93 ms before the change.
Reversing the starting order gave 69.19 versus 86.51 ms. A nested lock
test changes both callbacks after initial loading and checks the
header and group handles in order.

[Actor destruction](../../../web/petz/native-alpo-destruction.js)
always collects notification recipients with a private, unlinked
predicate in mode zero. The [recipient scan](../../../web/petz/native-scene-candidate-query.js)
can ask for availability and class without constructing the general
predicate. The mouse and pet snapshots stay separate. Both the actor
table and the registry may change during a callback. The append still
clears its destination and reads the live registry entry again.

For the same Case, twenty toys, ten pets and thirty footprints as
the ordering comparison, a batch of pet notifications took a median
15.03 versus 24.60 ms, then 16.88 versus 22.57 ms in reverse order.
Collecting mice and pets took 23.49 versus 40.44 ms, then 26.86
versus 41.59 ms. Each pass visited about 28,000 actors per batch.
These are isolated timings. The number of steps and notifications
in a game update depends on the pets' movements.

Two isolated Edge runs used the same generated household, two pets
followed by ten in the Family Room, 20 FPS presentation, 165 settling
updates and at least 420 timed updates. Peak job memory was 2,115 and
2,146 MiB. CPU load samples bracket each measurement. No presentation
skips were recorded. A frame can be in flight at a sample boundary.

| Run | Pets | TPS | Median / p95 ms | Over 50 ms | FPS | Presented / published | Native heap / Edge private MB | CPU load % |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| A | 2 | 19.99 | 23.5 / 33.9 | 4 / 423 | 19.99 | 423 / 423 | 61 / 1414 | 64 / 44 |
| A | 10 | 13.42 | 68.7 / 98.4 | 416 / 422 | 13.42 | 420 / 421 | 75.8 / 1840 | 56 / 49 |
| B | 2 | 20.00 | 24.2 / 34.5 | 1 / 421 | 20.00 | 421 / 421 | 61.5 / 1373 | 34 / 75 |
| B | 10 | 13.78 | 67.5 / 105.7 | 398 / 424 | 13.75 | 422 / 423 | 75.8 / 1869 | 44 / 43 |

With ten pets the median time outside publication was 54.6 and 53.4 ms.
This includes preparing draws. Both runs missed the 50 ms budget even
before publication. Machine load and different movements limit comparisons
with previous runs.

### Fixed reference fields on actors

The [actor layout](../../../web/petz/native-actor-storage.js) already
declares which embedded records are four pointers. These records and
the [collision check](../../../web/petz/native-alpo-physics.js)'s Case
references can use the same accessors as event links. The accessors
read the live pointer every time. They avoid classifying a field again
and marking a known pointer again on each write. A rectangle or a record
with mixed fields still uses its own layout. The [storage checks](../../../tests/petz/native-actor-storage.test.mjs)
cover raw byte changes, replaced heap operations and release.

Two alternating comparisons used a heap with 24,576 existing tokens.
The median time for 1,600 physics frames with ten Case checks each
fell from 55.02 to 51.69 ms and from 58.56 to 54.49 ms in reverse order.
With just one check per frame, 3,000 frames took 22.54 versus 23.94 ms
and 26.98 versus 23.05 ms. For 25,000 pairs of actor link assignments
the medians fell from 58.31 to 54.33 ms and from 57.90 to 54.21 ms.

Two isolated runs repeated the Family Room measurement above with
the same generated household and 20 FPS presentation. No presenter
skips were recorded. Peak job memory was 2,189 and 2,280 MiB.

| Run | Pets | TPS | Median / p95 ms | Over 50 ms | FPS | Presented / published | Native heap / Edge private MB | CPU load % |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| A | 2 | 20.01 | 20.0 / 27.9 | 1 / 420 | 20.01 | 420 / 420 | 60.4 / 1373 | 19 / 32 |
| A | 10 | 18.56 | 46.9 / 66.6 | 151 / 424 | 18.47 | 422 / 423 | 75.3 / 1928 | 59 / 43 |
| B | 2 | 19.91 | 20.8 / 29.5 | 6 / 422 | 19.86 | 421 / 422 | 61.3 / 1379 | 38 / 47 |
| B | 10 | 14.29 | 63.4 / 95.0 | 366 / 424 | 14.26 | 422 / 423 | 75.9 / 2047 | 61 / 45 |

The ten-pet runs ended with 122 and 136 actors respectively.
Median publication took 13.2 and 15.4 ms, with another 33.7 and
47.4 ms outside publication. The variation between runs exceeds the
savings measured in the isolated link comparisons.

### Cursor and bed classification during searches

The [scene search](../../../web/petz/native-scene-candidate-query.js)
can classify the cursor and beds once by their frozen table identities.
Availability still comes from the live actor. The [classification
tests](../../../tests/petz/native-scene-candidate-query.test.mjs)
cover a replacement cursor table and changes to its address.

In a ten-pet Family Room trace, 4,799 flat pet searches in 187 updates
each reclassified the cursor and two beds. Two alternating comparisons
of 1,100 searches with ten pets and 30 footprints took 45.20 versus
42.63 ms and 48.02 versus 45.78 ms. With two pets and eight footprints
they took 25.92 versus 24.18 ms and 27.60 versus 25.40 ms. These are
small savings within a search.

Two runs at 20 presentation FPS used the same generated pets with
165 settling updates. The presenter recorded no skips. Counters at
the ends of the measurement window can differ by one frame.

| Run | Pets | TPS | Median / p95 ms | Over 50 ms | FPS | Presented / published | Native heap / Edge private MB | Job peak MiB | CPU before / after % |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| A | 2 | 19.88 | 35.3 / 51.8 | 24 / 422 | 19.83 | 421 / 422 | 60.8 / 1353 | 2166 | 34 / 41 |
| A | 10 | 16.01 | 55.8 / 85.9 | 314 / 422 | 15.97 | 421 / 421 | 75.5 / 1922 | 2166 | 82 / 67 |
| B | 2 | 19.83 | 26.2 / 55.0 | 30 / 423 | 19.83 | 423 / 423 | 60.7 / 1341 | 2228 | 68 / 47 |
| B | 10 | 15.58 | 56.7 / 88.3 | 351 / 423 | 15.54 | 421 / 422 | 75.8 / 1979 | 2228 | 53 / 40 |

Median time outside frame publication was 40.7 and 42.7 ms with ten
pets. Machine load varied too much to resolve the small search cost
in the end-to-end measurements.

### Choosing a weighted goal

[Goal selection](../../../web/petz/native-goal-manager-selection.js)
at 51c910 reads the signed weight at +34 in each complete 60-byte
request. With a fixed allocation and the original view binder, neither
scan needs to build a row and two links just to read the weight. The
selected row still gets all three records. [Selection checks](../../../tests/petz/native-goal-manager-selection.test.mjs)
cover a short last row, a custom binder, and changes to the allocation
or its contents during the single random draw.

In two runs with opposite starting orders, 12 alternating batches of
180 choices after four warm-up batches gave the following medians.
Both implementations produced the same draw and insertion sequence
and left no stack frames.

| Requests | Before / after ms | Reversed order, before / after ms |
| ---: | ---: | ---: |
| 2 | 11.66 / 10.76 | 22.30 / 19.26 |
| 8 | 17.02 / 10.26 | 22.19 / 16.42 |
| 25 | 33.13 / 11.85 | 32.16 / 11.85 |

Two browser runs used the same generated Family Room household,
165 settling updates and at least 420 timed updates at 20 presentation
FPS. Machine load varied and the browser timings cannot isolate the
weight scan. Neither run sustained 20 TPS with ten pets. The job peaks
were 2,143 and 2,149 MiB, with at least 7,739 and 7,598 MiB free on
the machine. There were no recorded presentation skips.

| Run | Pets | TPS | Median / p95 ms | Over 50 ms | FPS | Presented / published | Native heap / Edge private MB | CPU load % start / end |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| First | 2 | 19.81 | 23.0 / 46.6 | 17 / 420 | 19.77 | 419 / 420 | 61.6 / 1373 | 30 / 64 |
| First | 10 | 12.18 | 74.7 / 120.0 | 420 / 421 | 12.12 | 419 / 420 | 76.0 / 1894 | 66 / 61 |
| Second | 2 | 19.90 | 21.7 / 42.8 | 8 / 425 | 19.85 | 423 / 424 | 60.9 / 1371 | 57 / 36 |
| Second | 10 | 15.75 | 54.6 / 90.5 | 285 / 421 | 15.72 | 419 / 420 | 75.4 / 1890 | 49 / 41 |

### The published Case reference

Each shelf query creates and retires two temporary references. In a
room with a Case, the ring also contains the [static reference](../../../web/petz/native-case-startup.js)
at 66ab48. Its four fields remain pointers throughout its lifetime.
The four global accessors can use those fields directly and share the
same fixed pointer accessors as the other reference links. A
[regression check](../../../tests/petz/native-case-startup.test.mjs)
writes through the globals and through the underlying words.

With a constructed and published Case, each batch made 2,400 shelf
queries and checked both ring links at the head and the static reference.
Over 16 alternating batches after five warm-ups, the median fell from
7.75 to 7.08 ms, then from 7.84 to 7.11 ms with reversed starting
order. An empty ring with a plain global bypasses these accesses.

### Deadlines for the last draw

A timing probe recorded the end of each worker draw before publishing
its sequence and the time the game checked it. In the last 246 updates
of one ten-pet run, 89 final submissions with paired timestamps finished
late. Median queue delay for those misses was 4.73 ms. The worker spent
another 4.42 ms at the median rendering the pet. The median shortfall
was 1.89 ms. Only four of the 89 misses were within 0.1 ms. No update
waited for a result.

A separate CPU profile sampled one of the two helpers. Of 8,660
non-idle samples with intervals up to 2.5 ms, 6,110 included the
[Ballz kernel](../../../web/petz/native-ballz-draw-kernel.js) loop.
The [replica](../../../web/petz/browser-ballz-pose-replica.js)
also spent 962 samples clearing the captured rectangle and checking
the destination for escaped drawing. These are worker samples. They
overlap the game's update and cannot be added to its wall time.

### Published reference arrays in scene searches

[Reference rows](../../../web/petz/native-reference-link.js) have four
pointer fields. Publishing the vector can make the underlying byte
array the object that represents the first row. Repeated lookups of
that row can keep its four accessors when the getter, setter and
enumerability still match. The [query checks](../../../tests/petz/native-social-candidate-query.test.mjs)
replace and delete accessors and replace the heap pointer operations
on live rows.

Each timing is the median of 16 alternating batches of 160 searches
after six warm-ups. The second run reversed the starting order.
With ten nearby actors and retained capacity, batch time changed from
19.89 to 17.70 ms and 19.72 to 17.04 ms. Freeing and reallocating the
output between searches reduced the difference to 26.27 versus 25.27 ms
and 26.03 versus 24.90 ms. Thread CPU totals for the latter workload
moved in opposite directions. Each batch checked the target rings and
the stack frame count.

Two runs used the same generated Family Room household, 165 settling
updates and 20 presentation FPS. Both had a ten-pet median below
50 ms but missed the sustained rate. Neither recorded a skipped
presentation. Machine load varied, so these measurements cannot
attribute the change in room speed to reference access alone.

| Run | Pets | TPS | Median / p95 ms | Over 50 ms | FPS | Presented / published | Native heap / Edge private MB | Job peak MiB | CPU start / end % |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| A | 2 | 20.00 | 19.9 / 31.7 | 4 / 421 | 20.00 | 420 / 420 | 61.4 / 1392 | 2193 | 17 / 29 |
| A | 10 | 18.80 | 45.4 / 65.9 | 111 / 424 | 18.84 | 423 / 423 | 75.2 / 1812 | 2193 | 22 / 79 |
| B | 2 | 20.02 | 18.9 / 24.6 | 1 / 420 | 20.02 | 420 / 420 | 60.7 / 1364 | 2146 | 28 / 33 |
| B | 10 | 17.86 | 48.1 / 72.1 | 181 / 425 | 17.86 | 423 / 424 | 75.7 / 1916 | 2146 | 49 / 28 |

### Social awareness and slow updates

In a separate instrumented ten-pet run, the fastest and slowest
quarters of simulation updates averaged 29.41 and 52.16 ms outside
painting. Painting averaged 15.09 and 15.19 ms. The comparison omits
updates over 180 ms. It includes the cost of instrumentation. Goal
selection, footsteps and scene queries were more frequent on slow
updates. A separate allocation sample estimated 189 MB of JavaScript
allocation across 56 updates, including objects already collected.

A [social scan](../../../web/petz/native-pet-social-awareness.js) may
read the same candidate after several callbacks. When another projection
already published the row, the scan used to redefine all four pointer
accessors every time. The private vector views now keep each descriptor
and reinstall it only when necessary on a byte array or heap record.
Foreign wrappers keep the original property definitions. The
[regression check](../../../tests/petz/native-pet-social-awareness.test.mjs)
replaces a field, deletes another and installs a pointer hook while a
hover target is linked. After the scan only the pet's hover link remains.

For 80 scans with ten candidates, the median batch changed from 51.10
to 43.50 ms, then 47.68 to 34.70 ms in reverse order. For two candidates
the medians were 13.54 versus 12.21 and 13.45 versus 12.23 ms. Scans
without a candidate query took about 3.4 ms per batch either way.
The fixture used generated actors, a fresh vector per scan, six warmup
batches and 14 measured batches per implementation. Each batch checked
event counts, reference rings, heap allocations and the native stack.
The timings isolate candidate handling and do not cover a full update.

### Returning changed bytes from the drawing helper

The [drawing worker](../../../web/petz/browser-ballz-draw-worker.js)
compares each restored range with its shared input to locate the bytes
that must be applied to the game. It can skip 32 matching bytes at
either end. The first differing block still goes through word and byte
comparisons. The scanline prefix must always be returned in full.
[Boundary tests](../../../tests/petz/browser-ballz-draw-worker.test.mjs)
cover changes across blocks and at the first and last bytes.

In alternating batches of 470 synthetic packets, median elapsed time
fell from 49.36 to 21.91 ms for a mostly unchanged model and from
96.48 to 25.73 ms with a change near the start of the largest range.
In two separate ten-pet browser traces the median / p95 time spent
writing a worker result went from 0.140 / 0.245 to 0.075 / 0.125 ms
over 2,383 and 2,390 paired timestamps in the final 240 updates.
In a separate comparison, all 2,975 accepted draws matched ordinary
drawing, including the first for each pet and 102 with whisker jitter.
The other 126 submissions used the synchronous path.

The second timing trace measured the following costs. Each row has
its own distribution. The helpers operate concurrently with the game.

| Work | Unit | Median ms | p95 ms |
| --- | --- | ---: | ---: |
| Capture and prepare | Update | 1.67 | 2.06 |
| Send | Update | 0.57 | 0.74 |
| Check live inputs and result | Update | 3.36 | 4.40 |
| Composite | Update | 0.65 | 0.83 |
| All four stages together | Update | 6.29 | 7.66 |
| Handoff and queue | Job | 0.86 | 6.87 |
| Helper execution including result | Job | 4.76 | 6.81 |

Across the full timed interval the game reached 18.23 TPS and 18.17 FPS.
The median update took 50.1 ms and p95 was 73.3 ms. Of 282 updates,
144 exceeded 50 ms. The presenter showed 280 of 281 frames with zero
recorded skips. Native heap was 75.2 MB, Edge private memory 2,033 MB
and peak job memory 2,291 MiB. Machine CPU load was 48% before and
53% after. These timings include instrumentation.

Two standard runs with that scan used the same generated Family Room
household at 20 presentation FPS, after 165 settling updates. The
presenter reported zero skips. The publication and presentation
counters are sampled independently.

| Run | Pets | TPS | Median / p95 ms | Over 50 ms | FPS | Presented / published | Native heap / Edge private MB | Job peak MiB | Machine CPU start / end % |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| A | 2 | 19.98 | 22.4 / 32.6 | 3 / 423 | 20.03 | 423 / 422 | 61.3 / 1320 | 2224 | 38 / 37 |
| A | 10 | 16.37 | 54.0 / 84.5 | 262 / 423 | 16.33 | 421 / 422 | 75.6 / 1896 | 2224 | 47 / 46 |
| B | 2 | 20.02 | 19.7 / 29.3 | 2 / 420 | 19.98 | 419 / 420 | 60.8 / 1356 | 2124 | 36 / 26 |
| B | 10 | 18.18 | 47.4 / 71.0 | 161 / 421 | 18.18 | 419 / 420 | 75.6 / 1864 | 2124 | 49 / 41 |

In the second ten-pet run, median / p95 publication took 11.9 / 18.3 ms.
Work outside publication alone exceeded 50 ms on 35 updates.

### Building play and social filters

An [adjective predicate](../../../web/petz/native-adjective-predicate.js)
stores the property, comparison operator and threshold in three
independent vectors. The field names for each vector stay fixed across
growth. Using those names directly avoids repeated hexadecimal string
construction. Counts and pointers are still read at their original
positions, including after an allocation. The [predicate checks](../../../tests/petz/native-adjective-predicate.test.mjs)
include changing each input during its own allocation callback.

Each batch built, evaluated and destroyed 560 predicates in registered
stack storage. The table gives the eighth ordered time in milliseconds
from 14 alternating batches after four warm-ups. Run B reversed the
starting order. Each batch checked the comparison result and stack depth.

| Input | A before | A after | B before | B after |
| --- | ---: | ---: | ---: | ---: |
| Three terms | 47.76 | 38.36 | 44.45 | 35.63 |
| Five terms | 62.75 | 40.27 | 53.60 | 41.50 |
| Three terms from pointers | 42.40 | 33.75 | 44.44 | 33.14 |

These timings isolate filter construction, evaluation and retirement.
They cannot establish a change in room throughput.

One standard browser run after this change coincided with high machine
load. The two-pet control measured 19.18 TPS and FPS, with 41.1 / 71.7 ms
median / p95, 96 of 421 updates over 50 ms, 420 of 420 frames presented,
61.6 MB of native heap and 1,406 MB of Edge private memory. CPU load was
75% before and 67% after. With ten pets it measured 11.51 TPS and FPS,
72.6 / 138.1 ms, 421 of 422 over 50 ms, 420 of 421 frames presented,
75.5 MB of native heap and 1,818 MB of Edge private memory. CPU load was
91% before and 88% after. Both had zero recorded skips. The job peaked
at 2,119 MiB with 4,307 MiB free at the lowest point. Even the control
missed its target, so this run cannot isolate the change in filter cost.

A second run with the same household measured 19.63 TPS and FPS with
two pets, 41.7 / 58.6 ms, 53 of 420 updates over 50 ms, 420 of 420 frames
presented, 60.7 MB of native heap and 1,364 MB of Edge private memory.
CPU load was 68% before and 42% after. Ten pets ran at 13.09 TPS and
13.06 FPS, 70.4 / 109.6 ms, 405 of 421 over 50 ms, 419 of 420 presented,
75.5 MB of native heap and 1,878 MB of Edge private memory. CPU load was
65% before and 60% after. Both recorded zero skips. The job peaked at
2,211 MiB with 5,777 MiB free at the lowest point.

### Reading gravity during physics

The [option reader](../../../web/petz/browser-option-platform.js) converts
a string name to uppercase once per query. Physics reads gravity for moving
actors. Previously a missing setting repeated the conversion for every row.
The [live storage checks](../../../tests/petz/browser-option-platform-cache.test.mjs)
cover duplicate names, changes through an open key and the order of calls
for non-string names.

Two alternating comparisons in opposite orders used 14 batches of 3,500
native reads after four warm-ups. In a 52-row record the upper median for
a missing setting fell from 35.80 to 29.54 ms and from 43.26 to 30.66 ms.
For a match on row 42 it fell from 34.41 to 26.76 ms and from 35.48 to
26.58 ms. A match on the first of eight rows showed no consistent change.
The checks verified destination bytes, hit count, two storage reads per
lookup and no outstanding handles. These timings isolate the lookup and
do not establish a change in room throughput.

### Sorting presentation frames

The presentation replica stores its point array directly on a constructed
frame. The [depth sort](../../../web/petz/native-ballz-draw-order.js) can
also use its direct path for these frames when the point and order spans
are valid and disjoint. The [regression checks](../../../tests/petz/native-ballz-draw-order.test.mjs)
cover replacing the arrays and overriding the point field with a getter.

Two batches from a ten-pet capture each replayed ten poses at the latest
endpoint, with 320 timed draws per sorter after warmup. The second batch
reversed the order of the comparison. Elapsed time fell from 2,256 to
1,905 ms in the first batch and from 2,034 to 1,948 ms in the second.
Both paths matched the native image. The paired draws also produced
identical pixels, masks and non-bitmap replica memory. These timings
measure replica drawing alone. They do not measure live simulation TPS.

The same two capture batches also ruled out moving the animation
state reads out of the pen's local word reader. Thread CPU went from
1,343 to 1,391 ms and from 1,396 to 1,463 ms. Grouping reads from
the line model took 1,467 versus 1,328 ms and 1,329 versus 1,201 ms.
Both trials matched the checked pixels, masks and replica state.

Changing how the heap maps unsigned pointer numbers to signed lookup
keys reduced median time for a batch of 60,000 temporary link operations
from 65.47 to 63.13 ms and 64.43 to 62.67 ms. In complete draws with
a separate replica for each implementation, flipping the high bit took
1,641 versus 1,641 ms of thread CPU and 1,513 versus 1,502 ms. Neither
the key change nor the two drawing trials were retained.

Changing private scratch frames to DataView on first reuse took
1,673 versus 1,530 ms of thread CPU and 1,655 versus 1,547 ms in the
two draw replays. Reusing cached palette word views on rows as short
as eight pixels took 1,597 versus 1,515 ms and 1,424 versus 1,547 ms.
Both experiments matched the saved pixels, masks and checked memory.
Neither gave a consistent speedup.

Moving the texture branch out of the line routine took 1,609 versus
1,594 ms and 1,549 versus 1,530 ms of thread CPU across two more
320-draw replays. Narrowing the checks on scalar reads also cost more
in both orders. Both trials preserved pixels, masks and replica memory.
Comparing the Cartesian pose four words at a time changed elapsed time
for 120,000 rotating cache hits from 287 to 278 ms in one order and
289 to 296 ms in the other. None of these changes is enabled.

### Comparing the current and next animation frames

In a Node comparison ten script sprites each advanced 350 times per batch.
Each pair used the same inputs and compared the actor and target bytes after
the batch. The table gives the upper median of six timed batches per path,
after two warmups, in both starting orders. Each advance includes copying
the state and handling the retained list.

| Difference | Previous ms | Frame and counter first, ms |
| --- | --- | --- |
| Frame | 43.83 / 39.52 | 28.87 / 29.66 |
| Counter increment | 43.26 / 41.36 | 30.10 / 29.46 |
| Last word | 47.39 / 44.87 | 45.87 / 47.37 |
| None | 42.53 / 46.15 | 43.56 / 44.47 |

A new frame or a counter increment avoids the full comparison check.
Equal states and late differences still require it and showed mixed
results. These batches do not establish the mix in a running room.

The [record layer](../../../web/petz/native-actor-storage.js) uses a numeric
key for frequently checked ranges and checks the pointer set and DataView
once when both ranges belong to the same record. It still checks the
field names and pointer membership of both ranges. A
[regression test](../../../tests/petz/native-frame-reference-heap.test.mjs)
checks that a long range cannot reuse a short range's field names.

With the early comparison in both versions, ten script sprites each
advanced 750 times per batch. The upper median of eight timed batches
after two warmups fell from 65.0 to 59.8 ms for a counter increment
and from 64.7 to 60.8 ms in reverse order. For a changed frame the
times were 59.7 to 58.9 and 66.1 to 58.7 ms. Total thread CPU over the
four cases, including equal states and a last-word change, fell from
2,531 to 2,437 ms and 2,622 to 2,456 ms. The last-word case alone
was mixed. Each pair matched actor and target bytes. These are
animation measurements only.

### Shifting a pet's goals

A follow-up worker profile after a ten-pet timing run collected 9,821
samples. Weighting samples by elapsed time and excluding gaps over 2.5 ms
put 48.9% of the time in the scene update. The heap and actor storage
modules accounted for 16.5% of total time within that phase and 28.1%
across the whole profile. Copying scalar fields when shifting goals
accounted for 0.92% of total time, including callees.

The [goal copier](../../../web/petz/native-petting-cleanup.js) uses a
separate property access for each field so the engine sees a stable name.
It keeps each read, validation and write together. A setter on one
component can change the next value. The [assignment tests](../../../tests/petz/native-petting-cleanup.test.mjs)
check that order, including both reversed vector pairs, and the prefix
written before a bad value stops the copy.

A Node comparison constructed ten 320-byte goal records on each heap
and repeatedly copied a slot to its predecessor, changing the plan's
first scalar each time. Both implementations produced identical bytes
after each batch. Over 60,000 timed copies in alternating batches of
5,000 after four warmups, thread CPU went from 689 to 124 ms. Reversing
the starting order gave 640 and 157 ms. The small share of this operation
in the profile limits its effect on the whole game.

The same isolated household and 20 FPS setting gave these live results.
The earlier sample preceded CPU profiling. The later sample used the
longer four-window protocol. Neither used a drawing helper.

| Copy | Pets | TPS | Median / p95 ms | Over 50 ms | FPS | Presented / published | Native heap / Edge private MB | CPU load % |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Computed | 2 | 20.01 | 26.6 / 45.9 | 3 / 127 | 19.85 | 126 / 127 | 60.5 / 1792 | 62 / 12 |
| Computed | 10 | 9.46 | 100.3 / 136.5 | 126 / 126 | 9.38 | 124 / 125 | 75.1 / 2030 | 35 / 33 |
| Named | 2 | 19.63 | 30.1 / 51.5 | 7 / 105 | 19.45 | 104 / 105 | 60.3 / 1744 | 73 / 38 |
| Named | 10 | 8.44 | 109.5 / 151.8 | 422 / 422 | 8.42 | 420 / 421 | 75.9 / 1945 | 43 / 36 |

The longer run was slower. Median time in publication went from 45.6
to 49.5 ms and time outside publication from 54.9 to 59.1 ms with ten
pets. The runs differ in length and load and do not isolate the copy cost.

A separate diagnostic session alternated computed, named, named and
computed copies within the same game. With ten pets the computed path
averaged 26.49 microseconds over 9,999 calls and the named path averaged
11.95 over 10,000. The named path had a lower mean in 400 of 404 updates
with at least three calls to each path, and in all 11 such two-pet updates.
At 19,999 calls in 422 updates the difference projects to 0.69 ms per
update. This measures the goal copier alone. The diagnostic session ran
at 6.82 TPS with ten pets and 75% to 72% machine CPU load at the endpoints.

### Pointer stores through record projections

The [record writer](../../../web/petz/native-actor-storage.js) already
knows the allocation of a full heap projection. For the heap's own writer,
it can use that allocation directly after the pointer-set hook. The
[heap](../../../web/shared/native-runtime-memory.js) rechecks lifetime,
alignment and current length before creating a token. A replaced writer
still receives the original backing and offset. Both paths track temporary
references after the same DWORD store.

The [record benchmark](../../../tests/petz/benchmark-native-record-writes.mjs)
compares each revision's projections with its own heap. Each of ten timed
rounds links, reads and clears two fields 60,000 times. The order alternates.
With the previous implementation timed first or second in the first round,
total thread CPU time for actor pointers went from 439 to 327 ms and from
313 to 218 ms. For fresh temporary links it went from 815 to 763 ms and
from 1,125 to 1,063 ms. A repeat with the tracked benchmark measured
422 to 329 ms and 515 to 422 ms for actor pointers. Temporary links
were mixed at 1,014 to 1,017 ms and 1,141 to 1,047 ms. Timing ordinary
heap writes directly was also mixed.
The [record tests](../../../tests/petz/native-actor-storage.test.mjs)
cover shared temporary holds and a pointer-set hook that replaces the writer,
transfers the buffer or frees the allocation before the store.

The following isolated runs used the same generated household and limits
as the sizing comparison. The prototype shared the entire store between
projected and public writes. The revision timed above keeps the public
write inline and shares the bookkeeping for changed tokens. The revised
path missed the target even with two pets. The runs vary too widely to
attribute a change in game throughput to this optimization.

| Path | Pets | TPS | Median / p95 ms | Over 50 ms | FPS | Presented / published | Native heap / Edge private MB | CPU load % |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Previous | 2 | 20.04 | 27.1 / 42.5 | 1 / 105 | 20.23 | 106 / 105 | 60.2 / 1741 | 50 / 54 |
| Previous | 10 | 8.57 | 110.0 / 150.7 | 106 / 106 | 8.57 | 104 / 105 | 74.3 / 1909 | 35 / 21 |
| Prototype A | 2 | 20.01 | 24.4 / 41.5 | 3 / 110 | 19.83 | 108 / 109 | 60.3 / 1726 | 59 / 57 |
| Prototype A | 10 | 10.52 | 89.3 / 139.3 | 108 / 108 | 10.33 | 106 / 107 | 74.2 / 2023 | 58 / 70 |
| Prototype B | 2 | 20.02 | 28.5 / 42.9 | 3 / 105 | 20.02 | 105 / 105 | 60.2 / 1748 | 32 / 39 |
| Prototype B | 10 | 9.93 | 91.6 / 135.8 | 106 / 106 | 9.93 | 104 / 105 | 73.8 / 1943 | 68 / 63 |
| Revised | 2 | 18.36 | 39.0 / 68.0 | 28 / 109 | 18.19 | 108 / 109 | 60.2 / 1758 | 31 / 43 |
| Revised | 10 | 6.74 | 130.0 / 243.6 | 106 / 106 | 6.67 | 105 / 105 | 74.4 / 1951 | 58 / 73 |

Both prototype runs used identical code. No presenter skips were recorded.
Median publication cost at ten pets was 45.1 and 44.7 ms. The remaining
work alone took a median 41.0 and 45.9 ms. With the revised path those
medians were 62.0 and 67.1 ms.

A paired draw comparison replayed four generated Ballz fixtures, checking
pixels, random draws, texture data and heap state on the first draw and
after each batch. They matched. Across 768 timed draws per path, thread
CPU went from 2,109 to 1,905 ms in one order and from 2,032 to 2,110 ms
in the other. Faster record writes alone did not reliably speed up full
draws.

A separate line renderer experiment delayed the stores of intermediate
polygon corners until normalization for private raster frames. In complete
seeded draws, pixels and random draw counts matched. The prototype used
1,467 versus 1,502 ms of thread CPU in one order and 1,531 versus 1,672 ms
in the other. Wall time changed direction between orders. The game retains
the original corner stores.

### JavaScript and WebAssembly span batches

A local replay of the 37,966 spans above used three words per command for
the destination, length and either the palette index or texture offset and
shift. All commands in this capture used one palette and no selective shift.
Both implementations reproduced the entire reference byte buffer.

| 40 timed samples, four replays per sample | Median ms |
| --- | ---: |
| Current span functions | 2.95 |
| Packed JavaScript loop including packing | 2.77 |
| WebAssembly loop alone | 0.60 |
| WebAssembly with packing and texture input | 0.92 |
| WebAssembly also copying the 8.7 MB destination back | 2.08 |

This measures only the final writes. It omits building the scene, geometry,
interleaved draws, assembling textures from live objects and copying the
initial background into WebAssembly memory. Preserve the current span path.
A broader experiment would need to keep the destination in one memory and
include command generation, clipping and texture selection in its timing.

A second local experiment ran complete draws of four seeded Ballz fixtures.
It batched eligible circle and line spans up to each primitive boundary,
keeping the ordinary path for selective shifts, aliasing and keyed palettes.
Each WebAssembly batch copied the affected destination range in and back out.
The first draws matched the reference state and each timed round checked the
pixels and random draw count. In both fixture initialization orders, the
WebAssembly variant used more thread CPU time over 3,600 timed draws
(906 versus 891 ms and 970 versus 905 ms). The JavaScript variant changed
direction (796 versus 845 ms and 936 versus 923 ms). Neither variant is
enabled. The isolated loop improvement did not survive the cost of moving
the work across primitive boundaries.
