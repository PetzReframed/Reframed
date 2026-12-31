# Helper-thread pet drawing

[Documentation](../../README.md) | [Petz 5](../README.md) | [Performance](README.md)

Experiments that move pet rasterization or whole-pet drawing off the game thread in crowded rooms, starting from the
candidate noted in [Profiling and rejected optimisations](profiling.md#pets-drawn-on-helper-threads). Later game-thread
and helper tuning trials continue in [Crowded-room update-cost experiments](crowded-room-experiments.md).

## Pets drawn on helper threads

A pet's draw has to finish before the next sprite in scene order paints over it, so the game thread draws ten pets
one after another. With the [flat renderer](profiling.md#a-flat-renderer-for-pet-drawing) a pet's draw splits in two: collecting
its inputs and making the draw's stores on the game thread, and rasterizing from flat arrays, which reads no game
record. The second part could run on helper threads that share memory with the game thread, each pet into a private
picture with a mask of the pixels it wrote. The game thread would copy the finished pictures into the frame in scene
order, and wait for them before a sprite that is not deferred paints inside their bounds and before the frame is
shown. It needs draw modes that do not read the pixels under them, the random numbers of a growing fuzz table
(`global6634a0`) taken while collecting, and the presenter's capture around each draw moved to the copy. It was not
built.

### Splitting opaque spans across two threads

A ten-pet Family Room update in Edge issued 37,966 palette and texture spans
over 265,770 pixels on a single destination. Of these, 15,388 spans were only
one pixel long. A Node replay kept the original order within each eight-row
strip and assigned alternating strips to one worker. Both threads used the
[same span writers](../../../web/petz/native-palette-spans.js). The replay
checked the complete output against the serial version on a blank surface.
This checks those writes only. It omits interleaved game draws and uses
already captured texture bytes.

| Replay stage | Median ms | p95 ms |
| --- | ---: | ---: |
| Serial | 2.41 | 3.92 |
| Partition commands and copy inputs | 1.58 | 2.54 |
| Dispatch and draw both partitions | 1.96 | 2.91 |
| Copy helper strips back | 0.70 | 1.34 |
| Two threads end to end | 4.34 | 6.50 |

These are 70 timed replays after 20 warm-ups under a CPU limit. Each row
has its own distribution. The 19,006 and 18,960 commands balanced well,
but drawing saved less time than preparing the batch alone cost. The game
keeps these writes local.

### Sending whole pets to a drawing worker

A separate Edge experiment captured ten Family Room pets with the
[pose source](../../../web/petz/browser-ballz-pose-source.js). Each
[replica](../../../web/petz/browser-ballz-pose-replica.js) drew the current
pose with the recorded random draws. A separate worker replayed the batch
alone or sent alternate pets to one helper. The helper transferred its output
pixels and masks back. Both paths copied masked pixels in order into a scratch
surface. Each pet was checked against the actual draw with its own background.

| Ten pets, 12 timed replays after 8 warm-ups | Median ms | p90 ms |
| --- | ---: | ---: |
| One worker | 48.70 | 60.69 |
| Two workers, copy input buffers | 32.18 | 39.01 |
| Two workers, transfer input buffers and return them for reuse | 29.15 | 33.93 |

The input buffers held 6,036,412 bytes. Capture took another 4.79 ms and
the live draw took 40.00 ms for that batch. A separate run took 42.90 ms
with copied inputs and 40.39 ms for the live draw. These are limited-CPU
measurements while the game was running. They cannot predict a TPS gain.

Only five of ten initial replicas matched. After learning more references
and taking fresh snapshots all ten matched, including each timed replay.
Keep the synchronous draw. A replacement needs complete inputs before the
first draw, the original game-thread writes and random state, and a check of
the final frame with intervening sprites. Timing repeated draws of one batch
does not cover those costs.

### Updating a persistent drawing helper

A second experiment alternated two captured poses of the same ten pets. One
helper kept the previous five remote input buffers. The sender compared blocks
of 32 DWORDs, sent changed blocks with their offsets, and copied any final
one to three bytes separately. Different buffer lengths required a full copy.
The helper applied each patch before drawing. The masks and pixels were
composited in order and each result checked against its captured background.

| After learning the references, 12 timed replays | Median ms | p90 ms |
| --- | ---: | ---: |
| One worker | 82.18 | 96.20 |
| Two workers, copy full inputs | 58.37 | 102.34 |
| Two workers, changed blocks | 52.69 | 66.55 |

For the five remote pets, changed blocks took 54,736 bytes plus the short
tails and message metadata. Whole buffers took 3,016,054 bytes. Finding the
blocks took a median 1.85 ms, included above. Capture and initial learning
are separate. Five pets differed on the first capture. The next captures
matched after learning missing references. A live renderer would need to
preserve the original draw until each new or changed pet can be drawn
correctly, including the first frame after a room change. Replaying the two
poses does not exercise changing sprite order, gameplay writes or input.

### Capturing the first pose

Replaying the first capture with a fresh replica still produced four
differences among ten pets. Even a replay immediately after each live draw
differed for three pets in a separate run. The draw itself modifies paint
records, so resolving a pointer after drawing can return newer bytes.

The [pose source](../../../web/petz/browser-ballz-pose-source.js) now follows
the model's paint rows and texture array, retained resources from the pose
state, and the thick-line and polygon vectors before the first draw. The
[storage check](../../../tests/petz/browser-ballz-pose-source-ownership.test.mjs)
changes those inputs after capture and checks the earlier bytes.

In two isolated ten-pet comparisons, all ten initial replicas matched the
native pixels without asking for additional references. Capturing that first
batch took 55.9 and 54.5 ms respectively. These observations cover the
individual pet draws. They leave the synchronous 20 FPS renderer in place.
To time a persistent helper, acknowledge only packets actually delivered to
it and reject the entire measurement if any pet is missing from either pose.

### Ordered replay with capture costs

A ten-pet comparison kept every draw and acknowledged only received packets.
The first capture took 42.22 ms and needed no extra references. Every pet
matched the original pixels on both later captures and all timed replays.
The two later captures took 8.09 and 5.70 ms. Each estimate adds the cost
of the corresponding capture to its replay time. The 12 timed samples per
method include ordered mask composition and, for two workers, messaging and
the wait for results. With so few samples, p95 is the slowest observation.

| Replay method | Median replay ms | Median with capture ms | p95 with capture ms |
| --- | ---: | ---: | ---: |
| Single worker | 49.15 | 54.84 | 214.00 |
| Helper with full copies | 31.38 | 39.47 | 47.13 |
| Helper with changed blocks | 33.67 | 40.50 | 64.48 |

The five remote buffers shrank from 3,317,121 bytes to 53,448 bytes plus
tails and metadata, but finding changed blocks took a median 1.29 ms.
The full copy performed better in this run. Both helper estimates leave
about 10 ms for other work in a 50 ms update. Neither includes the work
needed to reproduce live drawing side effects or interleaved non-pet
sprites. Keep the synchronous game draw until a complete alternative can
demonstrate a gain during play.

### Drawing side effects on painted models

A probe compared the bytes in each captured range before and after the
live draw. In two ten-pet Family Room frames, all 20 replicas matched the
pixels but all 20 assigned different pointer tokens to the angle records
in the model's paint rows. The pen at offset 0x4c stores the address of
the row's two angles at offset 0x7c. A helper that only knows the array
has to assign its own token when it writes that address.

The pose source now follows the existing angle pointers within the named
row range on first capture. An offline replay reconstructed the original
angle references, ran the capture code and supplied its new names to the
replicas. All 20 draws then matched the captured byte ranges, final scanline
value, pixels and recorded random draw counts. Only one of the 20 draws
used randomness, consuming six values. The check covers the ranges copied
for replay. It leaves first-time pointer creation, allocations outside
those ranges, callbacks and live application of changes unverified.

A fresh browser capture with the updated source needed no extra lookups
for either of two ten-pet frames. All 20 draws matched the live pixels.
Replaying the captured messages with their supplied pointer names also
matched every recorded range and final scanline. These poses consumed no
random values. The capture probe compared bytes during the live draw,
so its timing includes diagnostic work and is excluded from the speed
comparison.

### Parallel replay with returned state

A separate Node experiment used the two recorded sets of poses. Each
thread held one replica per assigned pet. Timings include copying the
saved inputs into transferable buffers, sending them to persistent workers,
waiting for their output, and compositing masks in the original order.
For the state check each replica also copied every captured range back
into the input buffer before returning it. The comparisons against the
recorded pixels, byte ranges, final scanline and random counts ran outside
the timer. Both layouts used reduced JavaScript heaps and the same CPU cap.

| Drawing threads including caller | Pixels only median / p95 ms | With returned ranges median / p95 ms | Process RSS MiB |
| --- | ---: | ---: | ---: |
| Two, alternating pets | 37.93 / 65.44 | 39.75 / 58.03 | 318 |
| Three, groups of four, three and three | 33.82 / 111.05 | 34.46 / 47.06 | 393 |

Each column has 18 timed samples after 14 warmups. The p95 is the slowest
sample. The groups of three and four were chosen using earlier per-pet
timings, so these figures do not establish a scheduling rule. The replay
starts from saved bytes. Capturing live actors, checking for conflicting
changes, applying the results, and ordering other sprites are additional
costs. Even the lower median leaves less than 16 ms for all of that and
simulation in a 50 ms tick.

### What can be prepared before a live draw

A separate browser experiment traced ten pets' draws in two Family Room
frames. Each draw created one new pointer token for offset 64 in the
660-byte automatic frame. The remaining observed allocations and releases
during those draws involved automatic storage only. Replacing a draw must
still issue that token for its live pen at the correct place and release it
with its frame.

Within each frame every pair of pets shared one captured range with a
write. It was the 1,024-byte scanline table at `global663488`. The
[polygon rasterizer](../../../web/petz/native-ballz-draw-kernel.js) clears
the prefix it uses before filling the polygon. The prefix an entire draw
overwrites extends to the **maximum** row count reached, even if the last
polygon uses fewer rows. In a replay of 20 saved draws, filling the table
with alternating test patterns before each draw and restoring the untouched
tail after it preserved all pixels, copied bytes and final row counts.
One draw used 47 rows and ended with only 10. This check excludes table
growth and callbacks that change the table.

The normal [pose source](../../../web/petz/browser-ballz-pose-source.js)
finishes recording texture locks **after** drawing. Replaying packets
strictly as they were before that step needed eight lookups on the first
frame and two on the next in one browser run. A test that read all existing
movable texture blocks ahead of time removed every lookup in two more
ten-pet frames. It also copied 210 blocks of 65,536 bytes up front, including
unused variants. The running game keeps observing the actual locks.

Another probe kept the previous ten draw receivers and read their current
pose caches when the first pet began drawing. It matched the first 57
BallState words, then projected the four bounds and selected cache index
into private copies. All 220 predicted poses over 22 subsequent frames
matched the frame bytes, points, state, bounds and captured buffer ranges
at their turns, excluding the shared scanlines. This checks a possible
scheduling point for this household. A miss, item drawn by a pet, shared
model write or different destination can invalidate the prediction.

### Drawing five pets in parallel for comparison

A persistent helper learned texture locks from completed draws, then
received current poses for five pets at the start of each drawing pass.
The ordinary draws still ran. The experiment compared masked composition
on a copy of the original destination, final row count and captured
memory after each draw, excluding the untouched scanline tail.

In 107 passes, 507 of 535 attempts matched on all three checks. Of these,
499 were ready at the start of the ordinary draw. Sixteen attempts needed
a random value, five lacked a token, five missed the comparison deadline
and two still had a busy output buffer. An earlier trial had three
five-byte discrepancies in a single frame even though the pixels matched.
Their cause is unresolved. No helper output reached the running game.

Skipping a draw also shortens the time available for subsequent results.
Replaying the observed draw order against helper completion times gave
329 usable results. The model charged 2.09 ms median preparation time per
pass and included the measured mask composition cost for each usable
result. Total pet drawing time had a median of 36.26 ms in the original
sequence and 27.34 ms in the model. The median paired saving of 9.03 ms
excludes checking inputs and applying state. It is an estimate from an
instrumented run. Sustained TPS still needs a live implementation.

A follow-up compared the early inputs with those at each actual draw,
including the pose, bounds, pointers and captured ranges apart from the
shared scanlines. All 870 inputs matched. The 862 completed comparisons
matched the ordinary output. Five were late and three lacked tokens.

With two helpers the same check covered 1,472 attempts. All 1,314
completed comparisons matched. The other attempts needed random values
(57), lacked tokens (6) or were late (95). An extra draw receiver appeared
in 81 of 174 passes after setup. Restricting the timing model to the 93
passes with ten receivers left 509 usable results out of 744. The median
cost of preparing the eight candidates was 4.86 ms per pass. Comparing
inputs took a median 0.215 ms per candidate, copying returned bytes to
scratch space 0.075 ms and mask composition 0.030 ms. Including those
costs reduced the modeled median drawing time from 37.30 to 25.16 ms.
The median paired saving was 12.31 ms. Copying into scratch space does
not reproduce live pointer registration or lifetime effects. Neither
experiment explained the three earlier discrepancies.

A further browser check compared a 48-pixel margin on each side of the
pet and logged new pointer tokens and non-stack allocations. Of 712
attempts, 700 matched pixels and captured memory, eight finished late
and four lacked a token. No compared mask wrote outside the original
rectangle in this sample. Each ordinary draw issued one token for the
pen on the 660-byte stack. In 18 comparisons the replica also issued
other tokens. Matching output alone therefore does not establish that
the same changes can safely be applied to the live heap.

### Transferring the active appearance record

The [PetzInfo layout](../../../web/petz/native-petz-info-storage.js) at
offset 0x1414 contains the active drawing model followed by two growth
models. A pointer to the aggregate used to transfer all 370,532 bytes
on every capture. The [pose source](../../../web/petz/browser-ballz-pose-source.js)
now names the active 123,508-byte model within the same allocation. A
separate request for another model expands the transferred range. The
[ownership tests](../../../tests/petz/browser-ballz-pose-source-ownership.test.mjs)
check both the end of the active model and a later request for its neighbour.

Recapturing two sets of ten recorded draws reduced their combined buffer
size from 13,269,340 to 8,328,860 bytes. All 20 published draws matched
the captured pixels, writes, scanline counts and random draw counts.
For poses one third and two thirds between the two sets, 19 comparisons
gave identical masks and colours. Both layouts requested the same missing
texture handle on the remaining intermediate pose. That pose was not
compared. The replay used recorded model data and did not simulate growth.
The smaller transfer applies to pose capture. The synchronous 20 FPS
path does not send those packets.

### Timing helper output in a running room

An isolated test server used one helper for five of the ten pets in the
Family Room. It sent current poses at the first pet draw, then compared
each predicted input with the live input at that pet's turn. For an
eligible result the game thread issued the pen token, copied the returned
state and scanline prefix and composited the mask at that point in the
draw order. It drew the pet locally when the result was late, the helper
requested randomness, or the inputs or pointer operations were unsupported.
The experiment did not compare each installed output against another
native draw. It measures cost and cannot establish correctness.

The first 240 timed updates used eight 30-update windows in the order
ordinary, helper, helper, ordinary, helper, ordinary, ordinary, helper.
Publication includes preparation, messaging, checks, fallback draws and
composition. Absolute times varied substantially even within each group.

| Path | Tick median / p95 ms | Publication median / p95 ms | Rest of tick median / p95 ms |
| --- | ---: | ---: | ---: |
| Ordinary | 106.39 / 176.16 | 54.54 / 98.42 | 49.05 / 95.30 |
| Helper | 112.61 / 171.12 | 56.63 / 82.72 | 53.49 / 93.07 |

Including warmup and settling, 498 of 770 candidates were used.
Median preparation was 2.70 ms per pass. Checking an accepted input
took 0.57 ms and applying its output took 0.43 ms at the median.
The five pets were selected in the first pass. As their positions
changed, 193 of 219 late results were for pets in the first half of the
draw order. The experiment showed no reliable speedup.

| Isolated run at 20 FPS | TPS | Median / p95 ms | Over 50 ms | FPS | Presented / published | Native heap / Edge private MB | CPU load % |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Two pets, ordinary | 15.22 | 41.3 / 140.7 | 90 / 244 | 15.09 | 242 / 243 | 60.4 / 1689 | 78 / 72 |
| Ten pets, alternating | 8.11 | 109 / 167 | 241 / 241 | 8.11 | 239 / 240 | 74.9 / 2125 | 53 / 91 |

The two-pet control came from a separate job that stopped at the memory
reserve during setup of the ten-pet comparison with two helpers. It
provides no paired result for that comparison. The single-helper job
peaked at 2,377 MiB with at least 4,233 MiB free at each sample. Both jobs
had a 25% CPU cap and a 2,560 MiB job limit. The ordinary renderer remains
in use.

### Scheduling the last four draws

A second experiment selected the previous pass's last four receivers.
A helper can finish those while the game thread draws the earlier pets.
The compositor skipped runs of four transparent pixels and copied four
opaque BGR pixels as three words. Mixed groups and the end of each row
kept individual mask tests. On 20 recorded draws and 56 additional widths
the destination bytes matched, including unaligned starts and row padding.
For 13,000 replayed copies per version, thread CPU fell from 1,063 to
391 ms in one order and from 1,078 to 359 ms in reverse order.

During 120 timed helper updates, 384 of 480 scheduled results were applied.
One came too late. Median preparation cost 1.46 ms per pass. Checking and
applying the accepted results together cost a median 2.31 ms per pass.
The household had ten pets out, with eleven Ballz draw receivers observed
per pass. A receiver is not necessarily a pet.

| Path | Tick median / p95 ms | Publication median / p95 ms | Rest of tick median / p95 ms |
| --- | ---: | ---: | ---: |
| Ordinary | 86.97 / 122.49 | 44.65 / 51.57 | 41.53 / 71.15 |
| Last four | 78.18 / 112.82 | 39.30 / 48.24 | 38.23 / 67.90 |

The combined run delivered 11.29 TPS and 11.25 FPS. All 241 updates
took over 50 ms, with a median of 83.0 ms and p95 of 116.6 ms. It presented
239 of 240 published frames. Native heap was 75.3 MB and Edge private
memory was 2,210 MB. Machine CPU load was 47% before and 38% after.
The job reached 2,543 MiB of its 2,560 MiB limit. Free memory stayed
at or above 4,475 MiB at the sampling points. The reduction in publication
time includes both scheduling and composition changes. The rest of the
tick also varied, so the full median difference cannot be attributed to
drawing.

### Bounding helper memory

The next experiment scheduled only actors with a registered breed table.
It kept five reusable slots for the four most recent pets and a spare.
Each slot held one input and output buffer. A slot could change pets
after the helper acknowledged its last job. The helper reused one mask
and pixel workspace, clearing the mask between draws. The renderer still
checked the live pose and captured bytes at each pet's turn.

Of 480 scheduled results in the timed windows, 464 were used. Four were
late, eight failed the eligibility checks, three failed in the helper
and one needed its initial capture. Median preparation took 1.63 ms per
pass. The median combined cost of checking and applying results on the
game thread was 2.70 ms per pass.

| Path | Tick median / p95 ms | Publication median / p95 ms | Rest of tick median / p95 ms |
| --- | ---: | ---: | ---: |
| Ordinary | 76.10 / 98.65 | 41.94 / 46.07 | 33.93 / 54.40 |
| Last four pets | 67.42 / 100.12 | 34.30 / 45.16 | 32.38 / 63.85 |

Median publication in each of the four helper windows was below every
ordinary window. The p95 tick duration did not improve. Across the mixed
run, throughput was 12.88 TPS and 12.88 FPS with 241 of 242 frames
presented. All 243 updates took over 50 ms, with a median of 72.3 ms and
p95 of 98.6 ms. Native heap was 75 MB, Edge private memory was 2,129 MB
and machine CPU load was 55% before and 39% after. Peak job memory was
2,488 MiB, with a minimum of 4,597 MiB free at the sampling points.
The mixed rate does not measure sustained helper-only play.


A separate comparison drew locally as well and compared 360 eligible
helper results across 111 passes, including settling. All 360 matched the
entire destination bitmap, captured memory ranges, scanline state and
observed pointer events. They issued one pen token, made no other heap
allocations or frees and consumed no random values. Another 79 candidates
required local drawing. This check covers only the observed poses.

### Continuous drawing with one helper

Two isolated runs restored the same ten saved pets and used a ten-pet Case.
The control brought out two pets and drew them locally. The other run kept
the helper enabled for all timed updates. Both requested 20 FPS.

| Pets | TPS | Median / p95 ms | Over 50 ms | FPS | Presented / published | Native heap / Edge private MB | CPU load % |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 2 | 20.00 | 22.3 / 33.6 | 1 / 244 | 20.08 | 245 / 244 | 60.3 / 1784 | 41 / 44 |
| 10 | 12.03 | 77.3 / 107.5 | 243 / 243 | 12.03 | 242 / 242 | 75.3 / 2254 | 45 / 34 |

Neither run recorded a skipped presentation. A frame pending at the start
can be presented inside the window. The control peaked at 2,281 MiB with
4,775 MiB free at the lowest sample. The ten-pet job reached its 2,560 MiB
limit with at least 4,605 MiB free. CPU was capped at 25% for each job.

Across the first 240 ten-pet updates the helper supplied 860 of 960
requested draws. The renderer drew the rest locally, including 35 that
needed randomness, four late results and two changed inputs. Median
preparation took 1.59 ms per pass. Publication took 36.1 ms at the median
and 45.6 ms at p95. The rest of the update took 40.2 ms at the median and
61.5 ms at p95. Even without publication, 44 updates exceeded 50 ms.
The single-helper prototype remains experimental. These runs did not
measure input latency or show sustainable 20 TPS with ten pets.

### Starting each draw after the pet update

The [pet update](../../../web/petz/native-pet-update.js) and
[drawing](../../../web/petz/native-pet-drawing.js) run in separate
phases of an update. In an isolated run with ten pets out, the end of
each pet update projected the current pose from its cached frames and
copied the drawing inputs. The game drew every pet locally. A second
capture at the ordinary drawing call checked the prediction.

Across the first 80 timed updates all 800 predictions matched the live
frame, points, BallState, bounds and captured bytes, apart from the shared
scanline table. In 57 updates the order of the ten draws was exactly the
reverse of their update order. Scheduling by update completion naturally
gives the last draws more time. The order can change, so results need a
receiver check when drawing.

| Position in draw order | Median lead before first draw, ms | Median lead before own draw, ms |
| --- | ---: | ---: |
| First | 10.31 | 10.31 |
| Fourth | 20.88 | 33.59 |
| Seventh | 34.59 | 60.06 |
| Last | 46.23 | 86.69 |

The median input packet occupied 416,163 bytes. Preparing ten packets
took 3.15 ms at the median. This instrumented run reached 9.23 TPS and
9.01 FPS, with a median update of 107.7 ms and p95 of 133.6 ms. All 84
updates went over budget. The presenter showed 82 of 83 published
frames. Native heap was 72.9 MB, Edge private memory 1,988 MB and CPU
load 100% before and 46% after sampling. Peak job memory was 2,453 MiB
with at least 4,595 MiB free. These lead times include the overhead of
checking the predictions and depend on machine load.

### Keeping circle tables in the drawing worker

The [screen surface](../../../web/petz/native-screen-surface.js) builds
eight byte tables of circle offsets and eight tables of 16-bit offsets
that depend on the destination stride. The drawing packets above copied
these 201,240 bytes per pet on every observation. A prototype identified
the arrays through the eight pointers in the global vector and the eight
at surface offset `0x2c`. It sent their bytes once for each replica and
compared the saved bytes with the live tables before accepting a draw.
The helper also rejected changes to its private tables.

On 20 saved poses, the repeated packet data fell from 8,328,860 to
4,304,060 bytes in total. Initial table delivery still costs the original
amount. Changing the last byte of a table made the input check reject all
20 cases. Published pixels, captured writes, scanline counts and recorded
random draws matched. Of 20 intermediate poses, 19 matched and one needed
a missing texture token with both packet formats.

A separate replay sent each captured pose to a worker three times over
shared input and output buffers. All 60 matched the recorded rectangle
and expected memory writes, including the written prefix of the shared
scanline array. The replay left its unused tail out of the comparison. No draw needed randomness. Each of the 20 first draws
issued extra pointer tokens and therefore still required local rendering.
The other 40 met the pointer and scanline checks. This replay repeated
the same pose for each replica. It does not cover later changes to the
room, pose or drawing surface.

For one recorded pose, 4,000 repetitions per path gave these thread CPU
times. The restoration loop copies the entire mutable packet back. The
validation loop compares groups of eight words and copies the output
back to views. The loops exclude rasterization, messaging and composition.

| Work | Full / smaller packet, ms | Full / smaller, reverse order, ms |
| --- | ---: | ---: |
| Capture | 157 / 124 | 140 / 95 |
| Restore and copy back | 656 / 484 | 640 / 500 |
| Check and apply | 751 / 765 | 1,251 / 1,140 |

The smaller packet consistently cost less to capture and restore.
Checking and applying the result showed no consistent saving.

### Drawing worker imports

A Node worker replay counted module loads from the drawing entry point
until the worker signalled readiness. The smaller version kept the surface
handlers and made three services throw on use in the isolated worker only.
These were editor draw-port lookup, world frame actor drawing and loading
new texture sources. Removing surface handling itself prevented all 60
draws from completing.

| Imports | Loads | Startup ms | Process RSS increase MiB | Worker heap MiB |
| --- | ---: | ---: | ---: | ---: |
| Full | 1,257 | 2,185 | 118.6 | 66.4 |
| Smaller | 82 | 198 | 49.2 | 28.5 |

Each row is one run with a module loader hook. The process also hosts the
sender, so the RSS change includes its activity. Both versions matched
all 60 recorded draws under the same checks above. Both identified extra
pointer tokens on the 20 first draws. The first diagnostic traced those
tokens to static storage. This measures startup in Node. Browser memory
and sustained game speed need a separate comparison.

### Scheduling eight draws during pet updates

An isolated Edge experiment used the same generated household and restored
ten pets to the Case. All runs requested 20 presentation FPS, loaded rooms
on demand without background transfers and settled for 40 updates. The
helper ran only for the ten-pet measurements. It received a pose after each
of the first eight eligible pet updates, using the smaller import list
and circle tables above. The game thread checked the live inputs before
applying a result in draw order. It drew locally if the result was late,
the inputs had changed or a draw needed random values or other side effects.

| Pets | TPS | Median / p95 ms | Over 50 ms | FPS | Presented / published | Native heap / Edge private MB | CPU load % |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 2 | 20.07 | 28.1 / 48.5 | 6 / 162 | 19.95 | 161 / 162 | 60.5 / 1651 | 34 / 62 |
| 10 | 12.61 | 76.0 / 100.4 | 161 / 161 | 12.53 | 159 / 160 | 74.9 / 2275 | 53 / 37 |

No run recorded a skipped presentation. The control and first ten-pet job
peaked at 2,204 and 2,502 MiB. The local server rejected the optional
`sizes.json` request before timing. The [loader](../../../web/petz/native-application-loader.js)
continues without the download size estimate in that case.
The first ten-pet run used 1,191 of 1,280 scheduled results over its first 160
timed updates. Preparing the inputs took a median 3.78 ms per update,
checking them 3.14 ms and applying state and pixels 1.63 ms. Publication
took a median 24.6 ms. The rest took 51.2 ms and exceeded 50 ms on 92
updates. Quicker publication cannot by itself meet the target under these
conditions. Input latency was not measured.

A separate run compared the helper with the local draw, including the
entire destination bitmap, captured ranges, pointer events, random calls
and scanlines. All 457 eligible draws matched. Of 544 candidates, 87 ran
locally. Inspection showed the line renderer could replace its fuzz offsets
after the first pose. The [capture code](../../../web/petz/browser-ballz-pose-source.js)
now names the offsets at each observation of the vector. A
[regression](../../../tests/petz/browser-ballz-pose-source-ownership.test.mjs)
replaces and frees the old allocation, then changes the new bytes after
capture. The first timing above predates this change. A fresh comparison
matched 477 eligible draws out of 544 candidates after the change.
Four draws still reported a missing token. The timing repeat below
used 1,158 of 1,280 scheduled results in its first 160 updates.

| Pets | TPS | Median / p95 ms | Over 50 ms | FPS | Presented / published | Native heap / Edge private MB | CPU load % |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 10 | 11.50 | 80.7 / 122.3 | 163 / 163 | 11.43 | 161 / 162 | 74.9 / 2079 | 63 / 72 |

The repeat peaked at 2,441 MiB. Median preparation took 4.01 ms,
checking 3.41 ms and applying 1.80 ms. Publication took 26.6 ms and
other work 54.2 ms at the median. Again, 92 updates exceeded the
budget outside publication alone. The runs differ in load and draw mix.
They do not establish a throughput improvement from the vector change.
The helper remains experimental.

### Sharing the destination bitmap

A 1,920 by 1,080 destination with three bytes per pixel takes 5.93 MiB.
Ten independent copies of that destination take 59.3 MiB. The
[pose worker](../../../web/petz/browser-ballz-pose-worker.js) draws one
pose at a time and copies its output pixels before it starts the next
pose. Each worker can therefore share its first empty bitmap of the same
size between pets. It holds only a weak reference outside the replicas.
Without weak references each replica still has its own bitmap.

The [replica](../../../web/petz/browser-ballz-pose-replica.js) resolves
each pet's pointers to that bitmap independently. Its background colour,
row layout and cleanup row travel together. Storing the row on the pet
could leave pixels behind when two pets changed to the same background
colour in succession. The [regression](../../../tests/petz/browser-ballz-pose-replica-background.test.mjs)
checks that transition, distinct tokens, interior views and the blank
surface between draws.

The following experiments scheduled all ten pets, using a single bitmap
per worker. Two workers split the pets by replica number and the game
continued to apply results in the original draw order. The first two
runs used a prototype restricted to full bitmap pointers. The third
used the updated replica with support for interior pointers. Only the
bitmap change is active in the regular presentation worker. Scheduling
draws during simulation remains an experiment.

| Workers | TPS | Median / p95 ms | Over 50 ms | FPS | Presented / published | Native heap / Edge private MB | CPU load % |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 13.82 | 66.0 / 89.0 | 161 / 161 | 13.74 | 159 / 160 | 74.6 / 2085 | 36 / 45 |
| 2 | 14.82 | 63.2 / 83.7 | 155 / 163 | 14.73 | 161 / 162 | 75.1 / 2196 | 41 / 63 |
| 2 | 14.84 | 62.2 / 89.7 | 146 / 161 | 14.84 | 160 / 160 | 74.1 / 2201 | 36 / 59 |

The same 20 FPS household, 40 settling updates and on-demand assets were
used throughout. Draw counts and preparation, check and apply times cover the
first 160 timed updates with 1,600 scheduled draws per run. Publication
and outside time cover the complete sample. Times are medians in
milliseconds per update. Checking includes a second capture. Applying includes both
restoring modified state and compositing pixels. Workers ran concurrently
with the simulation, so their drawing time cannot be added to these figures.

| Workers | Applied | Late | Prepare | Check | Apply | Publication | Outside publication | Job peak MiB |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 1,201 | 331 | 4.15 | 2.93 | 1.58 | 22.1 | 44.6 | 2,330 |
| 2 | 1,441 | 93 | 4.45 | 3.48 | 1.89 | 17.0 | 44.9 | 2,435 |
| 2 | 1,424 | 104 | 4.33 | 3.40 | 1.86 | 16.8 | 44.1 | 2,440 |

Separate comparison runs matched all 549, 606 and 624 eligible draws
respectively out of 690 scheduled in each run. Other draws still required
the local renderer, including draws that requested random values or
accessed unknown pointers. In the last timed run 47 of 161 updates took
over 50 ms outside publication alone. Faster drawing can reduce the
remaining work but cannot recover those updates on its own. These runs
do not measure input latency.

A two-pet control used the same ten-pet household and the regular renderer.
It ran at 19.98 TPS with median and p95 of 21.3 and 33.3 ms, one update
over 50 ms out of 161 and all 161 published frames presented at 19.98 FPS.
Native heap was 60.2 MB, Edge private memory 1,628 MB, job peak 2,297 MiB
and machine CPU load 41% before and 59% after sampling.

A diagnostic repeat located the remaining unknown pointers across the
whole session. Nine of the eleven were at offset 0x18 of a 32-byte
texture memory record. Two were at offset 0x14c of the 388-byte texture
data. Both locations hold a block handle. The [capture code](../../../web/petz/browser-ballz-pose-source.js)
observes a texture block when the game locks it. A worker can request a
texture variant before that first lock, so the local path is still needed.
This run reached 14.04 TPS and 13.95 FPS with median and p95 of 65.6 and
93.4 ms. Of 163 updates, 161 took over 50 ms. It presented 161 of 162
published frames, used 74.8 MB of native heap and 2,142 MB of Edge private
memory, and peaked at 2,525 MiB for the job. CPU load was 47% before and
55% after sampling.

### Returning changed bytes from the drawing workers

The next two-worker experiment kept the full input and pixel checks.
For each allocation it sent the span from the first difference to the
last. The scanline buffer is shared across draws, so each job returned
the entire prefix it used, even when a byte matched its input. A separate
comparison reconstructed the complete state from those spans and the
snapshot, then compared it with a normal draw, including untouched bytes,
the room bitmap, random calls, pointer tokens and scanline state.
All 601 eligible draws matched. Cold, late and unsupported draws still
needed the regular path.

The same generated household ran at 20 presentation FPS with 40 settling
updates and at least 160 measured updates. These single runs include
capture, worker handoff, local fallback, composition and presentation.
The two-worker scheduling experiment is separate from the regular game.

| Path | TPS | Median / p95 ms | Over 50 ms | FPS | Presented / published | Native heap / Edge private MB | Job peak MiB | CPU load % |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Regular | 11.99 | 77.7 / 108.6 | 162 / 162 | 11.92 | 161 / 161 | 74.7 / 1947 | 2187 | 45 / 47 |
| Changed spans | 15.10 | 57.5 / 91.0 | 128 / 161 | 15.10 | 159 / 160 | 74.3 / 2232 | 2459 | 43 / 78 |

Across the first 160 updates, the game used 1,485 of 1,600 scheduled
draws. For results ready at the draw site, median state output fell
from 1,941,117 bytes of equivalent full allocations to 296,980 bytes
per update, including span headers and excluding pixel data. Preparation
took a median 4.51 ms, validation 3.51 ms and application 0.63 ms,
including 0.16 ms restoring bytes. Publication took 14.5 ms. Work
outside publication alone exceeded 50 ms in 51 updates, compared with
27 on the regular path. The two runs had different machine load.

After each timed sample, 28 pointer moves at distinct positions were
matched to the game window's mouse messages by coordinates. From the
page event to dispatch, median and p95 were 38.2 and 81.6 ms on the
regular path, 34.7 and 57.2 ms with changed spans. This small sample
covers dispatch only. It excludes the time until the result is visible.

### Empty paint arrays

A trial compared the live views directly with the prediction, in place of
taking a second snapshot. It matched 631 eligible draws but checking rose
from 3.51 to 7.08 ms per update. The timed run reached 14.24 TPS with
a 65.1 ms median and 88.4 ms p95. Caching a DataView per view still took
7.17 ms to check in a separate comparison. The experiment retained the
second snapshot.

Many model pointers name distinct empty paint arrays. The
[pose source](../../../web/petz/browser-ballz-pose-source.js) still
assigns each its own node and token. It leaves empty allocations out of
the copy list. The [source test](../../../tests/petz/browser-ballz-pose-source-ownership.test.mjs)
checks two such arrays and a nonempty neighbour across successive poses.

One recorded pose went from 659 to 165 copy ranges with the same 414,513
bytes of state. Two runs alternated the previous and compact lists in
opposite orders for 4,000 operations per path after warmup. Restoring the
worker state took 281 versus 125 ms and 268 versus 123 ms of thread CPU
time. Capture took 125 versus 125 ms and 124 versus 141 ms. The gain was
in restoration. These timings exclude drawing and message delivery.

With the compact list and changed spans, 546 eligible draws matched
the local renderer. The next two isolated runs used the same household,
40 settling updates, 20 presentation FPS and the two experimental workers.

| Pets | TPS | Median / p95 ms | Over 50 ms | FPS | Presented / published | Native heap / Edge private MB | Job peak MiB | CPU load % |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 10 | 15.60 | 59.3 / 81.8 | 146 / 163 | 15.60 | 161 / 162 | 74.7 / 2164 | 2391 | 22 / 43 |
| 10 | 14.99 | 62.5 / 90.4 | 141 / 162 | 14.99 | 161 / 161 | 74.4 / 2162 | 2392 | 44 / 76 |
| 2 | 19.96 | 25.2 / 39.7 | 3 / 165 | 20.09 | 165 / 164 | 60.3 / 1621 | 2119 | 67 / 42 |

In the first 160 updates of each ten-pet run, 1,420 and 1,457 of the
1,600 scheduled draws used a worker result. Preparation took 3.36 and
3.46 ms, checking 2.87 and 2.94 ms and application 0.61 and 0.63 ms
per update at the median. Median publication time was 15.7 and 14.7 ms.
Work outside publication exceeded 50 ms on 39 and 69 updates respectively.
The control took two pets from the same household and used regular
drawing. Publication and presentation counters can include different
frames at the boundaries of the sampling window. The empty range change is active in the pose source. The parallel
scheduling and changed spans remain experimental.

### Replaying changing poses on a shared scratch bitmap

A separate Node experiment alternated two captured frames with different
pet order and different points for every pet. One helper drew into a
single private destination shared by its replicas. On the sending side,
each recorded destination used only enough storage to composite the
reference area. The worker still drew at the full room size.

Across 40 batches, all 400 draws matched the recorded area, mutable ranges
and written scanline prefix. Eighteen draws in the first two batches
created additional pointer tokens and still needed local rendering in a
game. Deliberately changing one input byte per pet triggered the guard.
After 16 warmup batches, median time including capture, messaging, worker
drawing, validation, copying state and composition was 92.15 ms with
p95 of 131.89 ms. Process RSS at the end was 366 MiB. This replay waits
for all ten results and excludes game simulation. The browser experiment
used a separate destination per replica and never waited for a late draw.

### Live checks with the added-ball sizing change

Two fresh Edge worker runs used the same generated Family Room household,
20 presentation FPS and 40 settling updates. The normal synchronous draw
remained active. CPU load is sampled before and after each measurement.
The browser job used a 25% CPU limit.

| Run | Pets | TPS | Median / p95 ms | Over 50 ms | FPS | Presented / published | Native heap / Edge private MB | CPU load % |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 2 | 18.00 | 46.7 / 83.5 | 44 / 110 | 17.67 | 108 / 109 | 60.2 / 1760 | 94 / 58 |
| 1 | 10 | 7.81 | 117.0 / 214.6 | 106 / 106 | 7.74 | 104 / 105 | 74.2 / 1928 | 80 / 49 |
| 2 | 2 | 20.06 | 34.0 / 65.2 | 11 / 108 | 19.88 | 107 / 108 | 60.3 / 1759 | 63 / 45 |
| 2 | 10 | 10.25 | 91.6 / 141.4 | 106 / 106 | 10.25 | 104 / 105 | 73.8 / 1956 | 37 / 26 |

The presenter reported zero skips. At ten pets the median time in frame
publication was 56.5 and 44.6 ms. Outside publication, 74 and 41 updates
respectively exceeded 50 ms. The spread in both controls prevents attributing
a gameplay speedup to the [sizing loop](update-cost-pets-and-dispatch.md).
In a separate 9,646-sample worker profile, 51 samples included that loop
while 804 included footprint handling, including creation and destruction.
Any change to footprint costs must preserve deletion notifications, target
removal and links in the original order.

### Live checks with both scene list changes

The isolated Edge runs below used the same household, settling period,
20 FPS setting and synchronous drawing. Numbered runs used the revised
pointer stores, nine-entry social query threshold, ordinal snapshot copies
and pose capture. Control runs served those modules from `21cc4d7e`.
Rows follow the measurement order.

| Run | Pets | TPS | Median / p95 ms | Over 50 ms | FPS | Presented / published | Native heap / Edge private MB | CPU load % |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 2 | 20.01 | 27.6 / 48.0 | 5 / 106 | 19.82 | 105 / 106 | 60.1 / 1844 | 38 / 29 |
| 1 | 10 | 8.81 | 102.6 / 170.9 | 108 / 108 | 8.73 | 106 / 107 | 73.9 / 1918 | 85 / 46 |
| 2 | 2 | 19.87 | 31.9 / 53.5 | 7 / 105 | 19.68 | 104 / 105 | 60.5 / 1742 | 51 / 66 |
| 2 | 10 | 6.64 | 135.6 / 229.4 | 107 / 107 | 6.64 | 105 / 106 | 75.1 / 1970 | 64 / 32 |
| Control A | 2 | 19.80 | 33.9 / 51.5 | 6 / 107 | 19.80 | 106 / 106 | 60.0 / 1755 | 67 / 33 |
| Control A | 10 | 10.36 | 85.3 / 144.3 | 107 / 107 | 10.36 | 105 / 106 | 73.8 / 1947 | 47 / 37 |
| 3 | 2 | 20.06 | 28.9 / 49.6 | 5 / 109 | 19.88 | 108 / 109 | 60.4 / 1748 | 59 / 58 |
| 3 | 10 | 9.85 | 93.8 / 139.9 | 107 / 107 | 9.76 | 106 / 106 | 74.2 / 1962 | 69 / 50 |
| Control B | 2 | 19.40 | 35.8 / 67.3 | 18 / 105 | 19.40 | 105 / 105 | 60.4 / 1769 | 52 / 63 |
| Control B | 10 | 6.41 | 147.1 / 211.1 | 107 / 107 | 6.41 | 105 / 106 | 74.5 / 1898 | 55 / 24 |

There were no presenter skips. Ten-pet publication took a median of 50.0
and 59.9 ms. Work outside publication took 52.0 and 75.2 ms. Even removing
all publication work would leave the median tick above budget in these
first two runs. The next two samples had less work outside publication.
Control A took 44.6 ms in publication and 39.6 ms elsewhere. Run 3 took
46.0 and 47.3 ms respectively. Control B took 60.5 and 90.2 ms.
The [scene list comparisons](update-cost-scenes-and-weather.md#collecting-pets-in-crowded-rooms)
isolate specific CPU savings. The browser samples cannot separate the
effect on throughput from load variation.

For run 3 and control B, a local probe sampled Windows thread CPU counters
on the isolated browser's renderer processes just before resetting the
timers and just after reading the results. At ten pets the busiest thread
used 10.83 of 11.09 elapsed seconds and 16.28 of 16.75 seconds respectively.
The second busiest used 1.23 and 1.80 seconds. At two pets the busiest
thread used 3.70 of 5.47 and 4.41 of 5.44 seconds. These counters include
work between updates and identify threads by CPU time alone. The busiest
thread had little idle time at ten pets in both samples. Even the faster
sample used about 101 ms of its CPU time per update.

### Sustained Family Room timing

A longer isolated measurement kept the same household and 20 FPS setting.
It sampled the two-pet control first, admitted the other eight pets, let
the game settle for 40 updates and measured four consecutive windows of
105 updates. The last poll included four additional updates. A frame pending
at the start can be presented during the sample. The two-pet sample
includes one more presentation than publication. CPU load was sampled
before and after each measurement.

| Pets | TPS | Median / p95 ms | Over 50 ms | FPS | Presented / published | Native heap / Edge private MB | CPU load % |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 2 | 19.73 | 25.2 / 39.6 | 3 / 109 | 17.20 | 95 / 94 | 60.3 / 1868 | 62 / 45 |
| 10 | 10.66 | 83.1 / 149.7 | 424 / 424 | 10.66 | 422 / 423 | 75.5 / 2006 | 32 / 29 |

| Ten-pet window | Median / p95 ms | Median publication ms | Median outside publication ms |
| --- | ---: | ---: | ---: |
| 1 | 94.70 / 211.44 | 46.46 | 49.01 |
| 2 | 79.78 / 104.26 | 41.91 | 37.49 |
| 3 | 84.88 / 120.92 | 42.86 | 40.64 |
| 4 | 78.19 / 95.97 | 41.41 | 36.62 |

Both runs reported zero skipped frames. The busiest renderer thread used
38.39 CPU seconds in 39.77 seconds with ten pets. Even in the fastest
window, eliminating half the publication time alone would leave little
chance of staying within 50 ms. The game still draws synchronously.

### Sprite setup and the first pet drawn

A fresh profile of the regular renderer attributed 10.2% of sampled
time outside publication to the footstep path, including 6.2% in
footprints. Frame updates accounted for 37.4%, including footsteps.
The profile used elapsed time and excluded gaps over 2.5 ms. Shortening
the field-zero lookup gave no repeatable gain. The
[movement record initializer](update-cost-pets-and-dispatch.md#initializing-footprint-movement-records)
reduced the cost of creating a footprint.

After that change 539 eligible draws matched the ordinary renderer in a
separate comparison of 610 scheduled draws. The timing runs used the
same generated household with 40 settling updates at 20 presentation FPS.
The ten-pet tests included experimental scheduling on two workers. The
two-pet control used regular drawing. Results include load variation and
cannot isolate the effect of the initializer.

| Pets | TPS | Median / p95 ms | Over 50 ms | FPS | Presented / published | Native heap / Edge private MB | Job peak MiB | CPU load % |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 10 | 16.04 | 55.6 / 86.3 | 123 / 161 | 15.84 | 159 / 160 | 74.1 / 2166 | 2429 | 50 / 55 |
| 10 | 16.48 | 56.8 / 76.7 | 135 / 165 | 16.28 | 163 / 164 | 74.5 / 2160 | 2529 | 47 / 35 |
| 2 | 19.89 | 23.1 / 32.3 | 1 / 160 | 20.02 | 161 / 160 | 60.4 / 1632 | 2362 | 24 / 37 |

Median preparation, checking and application took 3.41, 3.00 and 0.61 ms
in the first ten-pet run and 3.30, 2.80 and 0.60 ms in the second.
Publication took 13.9 and 14.7 ms. Work outside publication took 41.2
and 41.7 ms and exceeded 50 ms in 44 and 35 updates respectively.
In the first 160 updates of each run, 1,468 and 1,419 of 1,600 draws
used the helper. The first pet in draw order accounted for 65 of 69
late results in one run and 96 of 109 in the other. Its median time
from the start of capture to drawing was only 6.44 and 6.95 ms.

The interval from starting the first draw to starting the second was
0.62 and 0.58 ms at the median with an accepted result, and 3.98 and
3.88 ms when late. This comparison groups different updates by outcome.
It does not predict the gain from changing the schedule.

Sending work after the base sprite update was premature. In 297 of
300 measured draws there was no matching pose in the cache. A separate
trace with the helpers disabled found a matching cache index for 458
of 510 pet updates just before case sorting, with 0.28 ms left until
the end of the update at the median. The remaining 52 first matched
just before shifting sprites. Moving the handoff to one of those points
leaves little extra time. A matching index by itself also cannot validate
drawing inputs.

### Optional storage during pose capture

The [pose source](../../../web/petz/browser-ballz-pose-source.js) copies
a 256-byte color table at `global663388` even when it has no heap record.
Looking up that record used to throw once per capture. The optional lookup
returns no owner for unregistered storage. A replaced lookup still runs.
The source continues copying the current bytes, including the last entry.

Two paired replays of 12,000 warmed captures per path reduced thread CPU
time from 345 to 279 ms and from 485 to 297 ms. The second replay reversed
the execution order.
Two shorter runs disagreed on the direction of the change. This measures
capture for pose interpolation and the drawing experiment. It does not
establish a change in game throughput.

Three separate drawing trials used 1,200 draws per path after warmup.
Each matched the ten reference poses for pixels, changed byte ranges and
final scanline counts. None reduced thread CPU time, so none was kept.

| Trial | Existing ms | Trial ms |
| --- | ---: | ---: |
| Cache the last model | 7,108 | 7,204 |
| Use DataView for private stack frames | 8,656 | 8,813 |
| Reuse rotation inputs across three axes | 8,046 | 8,219 |

### Floor and foot contact reads

The Family Room profile attributed 0.7% of work outside publication to
horizon calls through the footstep handler. The
[floor lookup](../../../web/petz/native-pet-restored-admission.js) now
reads a signed word directly from a fixed allocation's checked DataView.
It reads the current bytes at each call. Slices, invalid ranges and
replaced readers keep the four-byte request. Both
[foot placement](../../../web/petz/native-frame-constraints.js) and
[pet state dispatch](../../../web/petz/native-pet-state-virtuals.js)
use the existing model point mapping directly. It still asks for the
current species or calls the custom mapping on each request.

Each pair below alternated paths for 24 rounds after eight warmup rounds.
The second run reversed the order. The floor trial varied x across the
Family Room surface map and both edges. The other two trials alternated
species and cycled through the four foot keys. The two paths returned
equal sums in every round.

| Operation | Calls per path | Former / current thread CPU ms | Reversed order, former / current ms |
| --- | ---: | ---: | ---: |
| Floor height | 72,000 | 217 / 96 | 328 / 31 |
| Frame constraint point mapping | 576,000 | 548 / 77 | 578 / 109 |
| Pet state point mapping | 576,000 | 501 / 78 | 531 / 94 |

These are repeated lookups with a generated map. The timer has coarse
resolution and these figures do not measure the cost of a complete tick.

### Checking predicted poses and copying scene lists

The experimental scheduler searches the four frames with the same 57-word
key as the [pose cache](../../../web/petz/native-cartesian-pose-cache.js).
Reading the saved word array once per candidate instead of once per word
reduced thread CPU time for 96,000 searches from 1,077 to 110 ms and from
1,031 to 109 ms in reverse order. The searches included an invalid frame,
a difference in the last key word and a change after the key.

Separate tests compared the workers with the ordinary draw, including
pixels, changed bytes, scanline counts, pointer tokens and random state.
All 536 eligible draws before the search change and 540 after it matched.
Four early jobs in the second comparison lacked a pointer token. The
ordinary renderer handled these and the other ineligible draws.

Two more trials delayed stores to the private polygon frame. Both matched
the reference output. Over 1,200 draws per path, thread CPU time went from
6,688 to 6,671 ms in one trial and from 6,703 to 6,938 ms in the other.
Neither change was retained.

The following measurements used two experimental drawing workers for ten
pets and regular drawing for two, with the same household and 40 settling
updates at 20 presentation FPS. The counters for publication and presentation
are sampled independently. CPU load is for the whole machine at the start and end.

| Pets | TPS | Median / p95 ms | Over 50 ms | FPS | Presented / published | Native heap / Edge private MB | Job peak MiB | CPU load % |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 10 | 12.08 | 75.9 / 113.7 | 164 / 164 | 12.00 | 162 / 163 | 75.2 / 2174 | 2403 | 72 / 44 |
| 10 | 13.91 | 62.5 / 108.9 | 151 / 164 | 13.91 | 162 / 163 | 74.5 / 2198 | 2426 | 32 / 55 |
| 2 | 19.99 | 27.3 / 46.4 | 3 / 164 | 20.11 | 165 / 164 | 60.7 / 1649 | 2269 | 17 / 73 |

In the first 160 updates of each ten-pet run, 1,448 and 1,442 draws out
of 1,600 used worker output. Capture and dispatch took 2.57 and 2.60 ms
at the median, checks took 2.59 and 2.22 ms, and installation took 0.71
and 0.66 ms. The first pet accounted for 60 of 75 and 79 of 96 late
results. Publication took 16.8 and 15.3 ms at the median. Work outside
publication took 58.6 and 46.5 ms, exceeding 50 ms on 124 and 66 updates.
These results are slower than the earlier runs despite shorter preparation.
Workload variation prevents attributing the difference to the search.

The subsequent [scene list writes](../../../web/shared/native-runtime-memory.js)
use the allocation already checked for pointer reads. They retain the
normal pointer numbering and temporary reference counts. A write checks
the slot again for detachment, alignment, extent and lifetime. Resizable
storage still uses the general writer.

Clearing and writing 921,600 actor pointers took 234 and 219 ms of thread
CPU time through the general writer and 140 and 157 ms through the slots.
A paired [ID search](../../../web/petz/native-alpo-id-allocation.js) with
144 actors, one unavailable, took 593 and 515 ms for 8,000 searches with
the general writer and 500 and 391 ms with the slots. Both comparisons
reversed the order in the second run. These are isolated costs.

The ordinary renderer after the scene list change measured 9.77 TPS
and 9.71 FPS at ten pets. Median and p95 update time were 98.5 and
127.1 ms. All 161 updates exceeded 50 ms. Publication took 47.6 ms at
the median and other work took 49.0 ms. The page presented 159 frames
and published 160. Native heap and Edge private memory reached 74.7 and
1,839 MB with a 2,297 MiB job peak. Machine load was 39% and 40%.

Head targeting accounted for 4.03% of samples outside publication through
the frame point dispatcher. The [breed adapter](../../../web/petz/native-breed-dispatch.js)
now reuses that dispatcher for gaze rectangle requests while returning a
distinct live view each time. Two comparisons reading 128,000 rectangles
over ten actor records took 453 and 310 ms of thread CPU time with a new
dispatcher per call and 344 and 299 ms with a shared dispatcher.

A follow-up comparison with both changes matched all 508 eligible draws
out of 580 scheduled. Seven jobs could not resolve a pointer token. These
jobs used ordinary drawing, as did jobs that arrived late, used randomness
or failed the input and side effect checks.

The corresponding timed run reached 12.55 TPS and 12.47 FPS. Median
and p95 were 64.9 and 131.5 ms with 148 of 161 updates over 50 ms.
The page presented 159 of 160 published frames. Native heap was 74.9 MB,
Edge private memory 2,134 MB and job peak 2,390 MiB. Machine load was
78% and 76%. The median time outside publication was 50.1 ms, with 81
updates over budget there alone. Publication took 16.0 ms at the median.
Of the first 1,600 scheduled draws, 1,462 used worker output. The first
pet accounted for 73 of 81 late results. Median capture and dispatch,
checking and application took 2.54, 2.39 and 0.68 ms respectively.

### Checking live drawing inputs without a second copy

An earlier handoff at frame rectangle publication was too early for
some draws. In a comparison of 600 scheduled draws, the points changed
before drawing in ten cases. These needed ordinary drawing even when
the frame index matched.

A separate experiment kept the later handoff. It compared the live
native byte ranges directly with the shared input, reused worker views
while the layout and shared buffer stayed the same, and sent the layout
only when needed. In a separate comparison, 560 of 600 draws were
eligible. Their full destination pixels, checked memory writes, token
events and random calls matched. The remaining draws used the game
thread, including 21 requiring randomness and 12 late results.

The [Family Room benchmark](../../../tests/petz/check_browser_many_pets.py)
used the same ten saves, 40 settling updates and 20 presentation FPS.
The two-pet control used ordinary drawing. Counts are sampled at
different boundaries, so one more frame can be presented than published.

| Pets out | TPS | Median / p95 ms | Over 50 ms | FPS | Presented / published | Native heap / Edge private MB | Job peak MiB | CPU load % |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 10 | 15.49 | 58.5 / 100.3 | 145 / 163 | 15.30 | 161 / 162 | 74.3 / 2225 | 2454 | 64 / 66 |
| 2 | 19.97 | 24.9 / 37.8 | 2 / 163 | 20.09 | 164 / 163 | 60.6 / 1731 | 2214 | 43 / 29 |

In the first 160 timed updates, 1,472 of 1,600 pet draws used worker
output. The first pet accounted for 51 of the 60 late results. Median
times for preparation, checking and installing were 2.46, 2.48 and
0.64 ms. Direct range comparisons took 1.24 ms within the check,
up from 0.85 ms with the copied buffer. Publication took 14.2 ms at
the median and 23.6 ms at p95. Work outside publication took 45.0
and 76.8 ms and exceeded 50 ms in 48 updates. These phases overlap
worker execution. Adding the worker time to the tick would count it
twice. Neither experiment established a repeatable improvement.

### Case links and drawing worker queues

The Case shelf query constructs two observable temporary links. A
[record write benchmark](../../../tests/petz/benchmark-native-record-writes.mjs)
variation put 24,576 permanent references ahead of its linked records.
Keeping the newest token outside the hash table lowered the median time
for 60,000 temporary pairs from 70.46 to 66.32 ms and from 69.98 to
66.53 ms in the other order. In the
[Case workload](../../../tests/petz/benchmark-native-case-world-references.mjs)
with the same crowded heap, 16,000 shelf queries took 36.74 versus
36.42 ms and 34.09 versus 34.82 ms. The small isolated win did not
carry through consistently, so the heap retains its original lookup.

For the drawing trial, the last pet updated was usually the first drawn.
A worker recorded the time from dispatch to starting a job, then the
time for each part of producing a result. Assigning workers alternately
when each pet first entered the update list gave the following medians
over 2,000 completed jobs after warm-up. These measurements overlap
simulation work on the game thread.

| Job | Queue ms | Restore and setup ms | Draw ms | Pack pixels ms | Clear rows ms | Check tables ms | Return changes ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| All | 0.20 | 0.145 | 4.31 | 0.115 | 0.135 | 0.075 | 0.245 |
| Last scheduled | 2.76 | 0.145 | 4.60 | 0.110 | 0.130 | 0.080 | 0.260 |

The update order changes as pets move. A fixed assignment therefore
still queues consecutive pets on the same worker. The comparison with
ordinary drawing matched all 559 eligible draws of 600 scheduled.
Of 107 late draws in the first 160 timed updates, 94 were for the
first pet drawn.

A second trial kept both workers' copies current. It sent each job
to the worker with fewer unacknowledged jobs, alternating on ties.
The comparison matched all 534 eligible draws out of 600. Checks
covered the full destination bitmap, changed memory, pointer events,
scanline count and random calls. Late or ineligible jobs always used
the ordinary draw in its original position without waiting.

With load balancing, median queue time for the last pet fell to
1.02 ms and p95 queue time over all jobs fell from 5.61 to 2.82 ms.
Only 45 of 1,600 draws arrived late, 43 of them for the first pet.
Median game-thread capture and dispatch, checking and installation
took 2.28, 2.12 and 0.61 ms, compared with 2.30, 2.00 and 0.60 ms
for the fixed assignment. Median publication took 13.7 ms in both
runs. Outside publication the median went from 40.0 to 43.4 ms.

The [Family Room benchmark](../../../tests/petz/check_browser_many_pets.py)
used the same ten saves, 40 settling updates and 20 presentation FPS.
The repeat omitted the individual worker phase timers. The two-pet
control used ordinary drawing.

| Scheduling | Pets | TPS | Median / p95 ms | Over 50 ms | FPS | Presented / published | Native heap / Edge private MB | Job peak MiB | CPU load % |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Fixed | 10 | 16.97 | 53.3 / 72.9 | 110 / 162 | 16.97 | 160 / 161 | 74.2 / 2189 | 2422 | 30 / 67 |
| By queue | 10 | 16.20 | 56.3 / 75.4 | 132 / 162 | 16.10 | 160 / 161 | 74.4 / 2200 | 2426 | 31 / 62 |

A separate V8 trace marked the start of each of 164 timed updates.
Its longest update took 338.1 ms. Seven background marking threads
in the same process were active from about 123 ms before that update
until 260 to 262 ms into it. The preceding update took 113.4 ms.
Major collection on the game thread occupied 18.7 ms starting 259.7 ms
into the slow update. These are overlapping elapsed times. The job
had a 25% CPU cap on 12 logical processors. Contention is plausible
but the trace cannot establish how much time the OS withheld from
the game thread or explain an earlier run's pause.

The traced run reached 16.46 TPS with a 54.7 ms median and 82.7 ms p95.
Of 164 updates, 113 exceeded 50 ms. Work outside publication alone
exceeded 50 ms 34 times. Even eliminating the single longest pause
would leave a typical tick over budget.

### Live row views in the Family Room

The [surface adapter](../../../web/petz/browser-surface-platform.js)
now reuses live row views for repeating clipped rectangles. See the
[copy measurements](ballz-drawing.md#reusing-clipped-bitmap-rows)
for the separate timing and allocation checks. The two ordinary runs
used the same generated household with two pets out and then ten.
The experimental run used the same saves with ten out. Each timed
window followed 40 settling updates at 20 presentation FPS. The
allocation sample followed the experimental timing window.

| Drawing | Pets | TPS | Median / p95 ms | Over 50 ms | FPS | Presented / published | Native heap / Edge private MB | Job peak MiB | CPU load % |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Ordinary A | 2 | 19.97 | 21.2 / 33.2 | 1 / 162 | 19.97 | 162 / 162 | 60.3 / 1608 | 2442 | 22 / 23 |
| Ordinary A | 10 | 10.72 | 88.9 / 114.4 | 162 / 162 | 10.72 | 160 / 161 | 74.5 / 1962 | 2442 | 37 / 44 |
| Ordinary B | 2 | 19.83 | 21.7 / 33.7 | 1 / 162 | 19.96 | 162 / 162 | 60.4 / 1672 | 2305 | 28 / 48 |
| Ordinary B | 10 | 10.11 | 93 / 124.9 | 163 / 163 | 10.11 | 161 / 162 | 75.4 / 1855 | 2305 | 32 / 24 |
| By queue | 10 | 17.08 | 53.2 / 70.1 | 104 / 163 | 16.98 | 161 / 162 | 74.6 / 2224 | 2463 | 35 / 56 |

The presenter reported no skipped frames. With the experimental
scheduler 1,445 of the first 1,600 draws used worker output. Of
71 late results, 69 were for the first pet drawn. Median capture and
dispatch, validation including the live snapshot, and application
took 2.26, 2.22 and 0.58 ms. Median publication took 13.7 ms.
The rest of the update took 38.8 ms at the median and 56.4 ms at
p95. The running game retains ordinary drawing.

### Texture handles and checking worker output

The [pose source](../../../web/petz/browser-ballz-pose-source.js) now
uses the optional heap lookup when resolving pointer words. Movable
texture handles have no byte allocation of their own. A failed lookup
used to construct an exception for each new handle. The source still
waits for the game's lock to provide the block. The
[ownership tests](../../../tests/petz/browser-ballz-pose-source-ownership.test.mjs)
check that the token stays pending and that the first lock supplies
the exact pixels.

In a local replay with eight textures and ten variants per texture,
the old and new initial captures had identical metadata and bytes.
The median time for 150 fresh captures and settlements fell from 68.1 to
17.5 ms and from 66.3 to 17.9 ms in reverse order. This saving applies
when learning a pet. A warmed draw already knows these tokens.

In a separate browser experiment the game thread checked the entire
result before issuing the temporary pen token or writing any bytes.
The checks covered the job sequence, room, actor, model, surface,
rectangle, scanline span and ordered byte ranges. Two views of the
same state can be different objects. The experiment checked the
underlying buffer, offset and length against the original view in
addition to checking its current contents.

Of 600 scheduled draws, 555 were eligible. All 555 matched the
ordinary draw across the destination bitmap and captured memory
ranges, including untouched bytes. The comparisons also checked the
final scanline count, random calls and token activity. Nine results
were late, 19 needed random calls and 17 failed other eligibility
checks. A separate timed run used accepted results in draw order.
All other draws ran on the game thread without waiting.

Both runs used the same generated household, 40 settling updates and
20 presentation FPS. The ordinary run measured two and then ten pets.
The experimental run started with ten. Frame counters cover slightly
different intervals. Neither run reported a skipped presentation.

| Drawing | Pets | TPS | Median / p95 ms | Over 50 ms | FPS | Presented / published | Native heap / Edge private MB | Job peak MiB | CPU load % |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Ordinary | 2 | 19.98 | 24.6 / 35.1 | 2 / 164 | 20.10 | 164 / 163 | 60.5 / 1615 | 2394 | 41 / 25 |
| Ordinary | 10 | 10.11 | 95.7 / 118.2 | 161 / 161 | 10.05 | 159 / 160 | 75.1 / 1923 | 2394 | 45 / 24 |
| Checked workers | 10 | 16.29 | 55.6 / 87.8 | 114 / 163 | 16.09 | 161 / 162 | 74.9 / 2208 | 2531 | 43 / 58 |

The experiment used 1,453 results in 1,600 draws. Capture and
dispatch, validation and installation took 2.23, 2.16 and 0.58 ms
at the median. Publication took 13.8 ms. The rest of the update took
41.8 ms at the median and 72.3 ms at p95. The first pet accounted for
45 of 46 late draws. One job had an unresolved token. The experiment
stayed outside the game because the checks do not cover all inputs
and the process group peaked within 29 MiB of its 2,560 MiB limit.

### Packed texture words

A separate allocation profile placed the packed texture loop among
the larger sources of temporary data. The
[span renderer](../../../web/petz/native-palette-spans.js) now keeps
four packed indices and three packed BGR words in signed 32-bit
arithmetic. The first group has a separate validity flag because
all 32 bits can be set. The unsigned palette reads and the BGR
writes keep their order. The
[raster comparisons](../../../tests/petz/native-ballz-raster-differential.test.mjs)
cover zero and all-ones groups, including after a transparent prefix.

A paired Node replay ran five index patterns with changing lengths,
shifts, alignment and transparency. Each timed batch ran 12,000 spans
and compared the two output buffers. Median batch time fell for all
five patterns in both orders. Total thread CPU time across the five
patterns and ten timed batches each went from 1,487 to 1,250 ms
and from 1,343 to 1,251 ms with the order reversed. The second
comparison's flat pattern took more thread CPU time in isolation.
A separate Node allocation sample collected too few objects to
establish an allocation reduction.

Two ordinary Family Room runs after the change used the same generated
household, 40 settling updates and 20 presentation FPS. Neither skipped
presentations. Sampling the two frame counters at slightly different
times can put them one frame apart.

| Run | Pets | TPS | Median / p95 ms | Over 50 ms | FPS | Presented / published | Native heap / Edge private MB | Job peak MiB | CPU load % |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| A | 2 | 19.95 | 22.5 / 37.2 | 4 / 165 | 20.07 | 165 / 164 | 60.3 / 1631 | 2293 | 26 / 24 |
| A | 10 | 12.16 | 76.6 / 103.4 | 162 / 162 | 12.01 | 160 / 161 | 74.5 / 1888 | 2293 | 52 / 22 |
| B | 2 | 19.97 | 22.2 / 30.8 | 1 / 163 | 20.09 | 164 / 163 | 60.6 / 1611 | 2248 | 30 / 26 |
| B | 10 | 11.97 | 78.7 / 104.8 | 161 / 161 | 11.89 | 159 / 160 | 74.3 / 1854 | 2248 | 28 / 42 |

For ten pets the median publication took 40.1 and 40.6 ms. Outside
publication, the median was 35.6 and 38.0 ms and p95 was 60.6 and
61.8 ms. Most of the difference from the preceding ordinary run
came from outside publication. The isolated span result cannot
explain that difference.

### One drawing replica per pet

A repeat with five pets assigned to each drawing worker kept one copy
of each pet's model. In a comparison of 600 draws, 551 matched the
ordinary bitmap, writes, tokens and random calls. Another 29 arrived
late, 18 needed randomness and two failed other eligibility checks.
All 600 scheduled poses differed from their predecessors in frame,
points and state. Reusing the preceding image on unchanged poses
would have saved no draws in that sample.

In the timed run with 40 settling updates, ten pets reached 15.32 TPS
at 20 presentation FPS. Median and p95 update times were 58 and
93.6 ms. Of 165 updates, 128 exceeded 50 ms. The presenter delivered
163 frames at 15.14 FPS with 164 published and none skipped. The
native heap was 74.3 MB, Edge private memory was 2,191 MB and job
peak was 2,419 MiB. Machine CPU load was 53% before and 75% after.

Of the first 1,600 draws, the game used 1,407 results. The first
pet drawn accounted for 103 of 126 late results. Median preparation
and dispatch took 2.33 ms, checking took 2.08 ms and applying took
0.57 ms. Publication took 14.4 ms at the median. Outside publication
the median was 43.9 ms and p95 was 77.1 ms. These are overlapping
measurements. Fixed assignment remains experimental.

### Checking circle tables and game-thread time

In another experiment each worker could take any of the ten pets.
Both the game and the workers kept integer views of the circle tables.
Each comparison checked eight words at a time followed by every
remaining byte. Mutations of the first, interior and final bytes
were detected for both 8,385 and 16,770 byte tables. For 5,600 checks
of 16 tables, thread CPU time fell from 297 to 250 ms and from 312
to 251 ms with reversed order.

In the browser comparison 560 of 600 results matched the full bitmap,
captured writes, tokens and random calls. Of the rest, 19 required
random calls, nine arrived late and 12 failed other checks. In the
separate timed run the game used 1,486 of the first 1,600 results.
Median capture and dispatch took 2.28 ms, validation took 1.78 ms and
composition took 0.62 ms. Median publication fell to 12.7 ms, but
work outside publication still took 44.1 ms at the median and 69.4 ms
at p95. The first pet accounted for 20 of 26 late draws.

At 20 presentation FPS the ten-pet room reached 15.88 TPS. Median
and p95 updates took 57.2 and 86.0 ms, with 128 of 161 over 50 ms.
The presenter delivered 159 frames at 15.78 FPS with 160 published
and none skipped. The native heap was 75 MB and Edge private memory
was 2,261 MB. The process group peaked at 2,488 MiB and CPU load was
50% before and 39% after. This scheduling remains experimental.

A separate trace recorded elapsed and thread CPU timestamps at the
start of the update, before publication and after the update. For the
first 96 complete measured updates, the following figures refer to
the game thread alone. They exclude the CPU cost of other workers.

| Drawing | Median elapsed / CPU ms | p95 elapsed / CPU ms | Median elapsed less CPU ms | Over 50 ms elapsed / CPU |
| --- | ---: | ---: | ---: | ---: |
| Ordinary | 86.91 / 85.41 | 121.29 / 116.64 | 0.60 | 96 / 96 |
| Checked workers | 52.09 / 51.33 | 85.03 / 79.70 | 0.35 | 60 / 54 |

The worker trace reached 17.61 TPS with 96 presentations and no
skips. One 121 ms update spent 56 ms off the game thread's CPU.
Another took 101 ms with less than 1 ms off CPU. Before publication
the median CPU time was 35.49 ms for ordinary drawing and 35.89 ms
with workers. Removing scheduling delays alone would still leave
over half the measured ticks above budget.

### Animation channels at their targets

In a separate 100-update sample the ten pets ran Aim 16,738 times.
Of the first 1,800 inputs, 1,444 were already at their targets with
zero velocity. Only 498 calls in the full sample entered the braking
loop and none needed more than three iterations.

The [step](../../../web/petz/native-fudger-step.js) can skip that
calculation and its redundant stores when the
[heap record](../../../web/petz/native-actor-storage.js) has direct
scalar fields, private fixed storage, matching target, positive zero
velocity, nonnegative acceleration and finite nonnegative damping
with a clear sign bit. The previous output, angle normalization and
final clamps still apply. The [heap tests](../../../tests/petz/native-fudger-heap.test.mjs)
compare the complete record with the ordinary path through a forwarding
receiver, including negative zero, nonfinite values and angular limits.

All 1,800 inputs produced identical outputs and record bytes in a
paired Node replay. Across ten measured batches of 35 repetitions,
thread CPU time went from 781 to 625 ms and from 718 to 595 ms in
reverse order. At the sampled call rate the difference amounts to
roughly 0.03–0.04 ms per update. That estimate excludes the rest of
the game and cannot establish a change in TPS.

For a settled Aim channel the step now applies both output limits
before the final store. Once the field names exist on the shared record
prototype the check still tests every record for overrides and pointer
slots. A bound supplied by a getter can observe the earlier writes and
therefore uses the ordinary path. The heap tests cover a getter installed
after warm-up, pointer promotion, reversed limits and angle wrapping.

A second replay compared the final output and all 46 record words on
the same 1,800 inputs and 120 boundary cases. They matched. Ten batches
of 35 repetitions of the captured inputs took 608 and 517 ms of thread
CPU time before and after the change. Reversing the order gave 577 and
470 ms. At the sampled call rate this saves about 0.02–0.03 ms per update.

### Paired scene pointer checks

The [heap](../../../web/shared/native-runtime-memory.js) checks the
heap methods and DataView prototype once when copying a list of
borrowed actors. Both lists must still have their own valid backing
and belong to that heap. The [scene tests](../../../tests/petz/native-scene-candidate-query.test.mjs)
include a destination on a different heap and a slot descriptor with
a getter. The check refuses both before writing any of the tail.

A paired Node replay copied 52,000 lists per batch with slot zero
already initialized. Across eight timed batches in each order,
thread CPU time for ten entries fell from 484 to 437 ms and from
532 to 437 ms. For 24 entries it fell from 627 to 545 ms and from
672 to 562 ms. Those timings cover only the guarded copy.

The ordinary Family Room runs below include this check and the Aim
change. Both used the same generated household, 40 settling updates
and 20 presentation FPS. Neither reported skipped presentations.

| Run | Pets | TPS | Median / p95 ms | Over 50 ms | FPS | Presented / published | Native heap / Edge private MB | Job peak MiB | CPU load % |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| A | 2 | 19.94 | 21.3 / 34.3 | 4 / 163 | 19.94 | 163 / 162 | 60.3 / 1615 | 2291 | 42 / 22 |
| A | 10 | 12.05 | 78.4 / 105.6 | 164 / 164 | 11.91 | 163 / 162 | 73.8 / 1884 | 2291 | 37 / 79 |
| B | 2 | 19.98 | 23.3 / 35.7 | 2 / 161 | 20.11 | 162 / 161 | 60.4 / 1704 | 2358 | 52 / 30 |
| B | 10 | 11.74 | 81.6 / 102.2 | 164 / 164 | 10.95 | 154 / 153 | 74.4 / 1871 | 2358 | 27 / 41 |

The ten-pet median publication times were 40.4 and 41.0 ms. The rest
of the update took 37.0 and 40.7 ms at the median and 59.9 and
59.7 ms at p95. The isolated savings have no measurable effect on
whole-room throughput in this comparison.
