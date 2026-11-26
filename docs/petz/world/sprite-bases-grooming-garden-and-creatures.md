# Sprite bases: grooming, bottles, seeds, mugs and creatures

[Documentation](../../README.md) | [World](README.md)

Traced engine bases `Sprite_Brus`, `Sprite_Chew`, `Sprite_Spra`, `Sprite_Mist`, the seed base, `Sprite_HotC`, `Sprite_Crab` and `Sprite_Fthr`, with the routine addresses for each behaviour.

## Traced engine bases: `Sprite_Brus` and `Sprite_Chew`

Both derive from `ToySprite`, have 187-pointer primary tables, and change only
deletion and `SetUsed` (`+0x274`) in that primary comparison. The brush also
has a secondary `Host::RunUpdate` override, so its two primary changes are not
its complete behavior.

| Base | Primary table | `Host` table, root `+0x3430` | Update target |
|---|---|---|---|
| `Sprite_Brus` | `0x5acb30` | `0x5acafc` | Brush `0x4952d0` |
| `Sprite_Chew` | `0x5ad220` | `0x5ad1ec` | Inherited `ToySprite::RunUpdate`, `0x58bd00` |

Their constructors (`0x495140` and `0x495910`) call `ToySprite` construction
and explicitly set `Baskable`, `Caseable`, `Holeable` and `Presable` true.
The chew constructor additionally writes grab cursor 5.

### Brush use and contact feedback are separate paths

Brush `SetUsed(actor)` (`0x4954a0`) only invokes virtual
`SetGrabbing(null, actor)` at primary `+0x220`. It does not directly queue
an animation or play foley, and does not test the animation queue.

Brush `RunUpdate` (`0x4952d0`) calls `AlpoSprite::RunUpdate`, not the general
`ToySprite` update. Its contact-feedback path requires:

1. An exhausted filmstrip queue: the native signed DWORD comparison accepts
   queue `+0x90 <= +0x98`, and skips the path for `>`.
2. A non-null `GetGrabbing`.
3. That pointer equal to the global cursor sprite, **or** root DWORD
   `+0x3320` nonzero. The latter field's source meaning remains unresolved.

It then obtains a candidate list from the host pointer in global `0x66a820`,
using helper `0x41b990`, a `PetzMatch` object and trailing zero arguments.
That helper calls `Host::GetHostList`; `PetzMatch::Test` dispatches the
candidate's primary `+0x10` predicate. This is a host query, not an assumed
walk through every saved pet; the global host's complete scope is not established
here.

For each returned candidate, it skips the current `GetGrabbing` pointer, then
reads both virtual draw rectangles. Contact requires all four signed comparisons:

```text
brush.left   < candidate.right
brush.top    < candidate.bottom
brush.right  > candidate.left
brush.bottom > candidate.top
```

Thus edge-only contact does not qualify. There is no additional rectangle
normalization in this loop.

Each qualifying list entry calls `PushGroup("UsedA")`, then virtual foley
`(5, -1)`. **The loop neither breaks after a match nor rechecks the queue.**
Multiple qualifying entries can produce multiple group/sound calls during one
update, even though the first call changes the queue. Every normal exit calls
`UpdateFilmstripAndRect` once, then releases its temporary list storage.
There is no direct pet trait/cleanliness write in this loop; the complete
grooming effect cannot be inferred from this feedback path alone.

### Chew use gates both animation and sound

Chew `SetUsed` (`0x495aa0`) ignores its actor argument. It reads the filmstrip
queue and, only when exhausted, queues **`UsedA`** and dispatches foley
**`(5, -1)`**. A pending queue suppresses both calls.

It does not append a `RestingA` group, invoke the parent `SetUsed`, change the
grabbing relationship, or update the frame itself. In particular, do not copy
the bowl/present rule that plays use foley even while frames are pending.

### Concrete grooming and chew toys

Inheritance follows RTTI rather than class-name prefixes: Sponge and Towel
both directly derive from `Sprite_Brus`.

| Brush-derived class / module | Inherited primary slots | Exceptions |
|---|---:|---|
| `Sprite_Brus_C1` / Wood Cat Brush; `Sprite_Brus_D1` / Blue Dog Brush | 184 / 187 | Local deletion, foley and initialization. |
| `Sprite_Spon_S1` / Sponge | 183 / 187 | Also local `SetHoldPoint`. |
| `Sprite_Towl_T1` / Towel | 183 / 187 | Also local `SetHoldPoint`; local `Host` update at module `0x10001110`. |

All four retain the engine brush `SetUsed`. The two brushes and Sponge inherit
all 12 engine `Host` pointers; Towel changes only the update pointer.

| Chew-derived class / module | Inherited primary slots | Exceptions |
|---|---:|---|
| `K1` / Chewy Sneaker; `L1` / Leprechaun; `W1` / Wool Chew Doll | 184 / 187 | Local deletion, foley and initialization. |
| `R1` / Scarecrow Ragdoll; `U1` / Unicorn | 178 / 187 | Also local hold-point, click, host-removal, away-frame and resource-initialization hooks. |
| `C1` / Catz Plush; `D1` / Dogz Plush; `P1` / Parrot Plush | 182 / 187 | Also local `SetUsed` and primary `+0x1ec`; local `Host` updates. |

All eight chew names have prefix `Sprite_Chew_`, and all twelve modules are
under `Resource\Toyz`. The first five chew variants retain the engine use method
and all 12 engine `Host` pointers. The three plush toys override use and update;
their local update addresses are respectively `0x10001700`, `0x100015f0`,
and `0x100015f0`, qualified by their separate modules. Their other 11 `Host`
pointers remain inherited.

Tests pin both use methods, the complete brush update, its queue/grabbing gates,
pet-query dispatch, strict overlap and continued iteration, plus all twelve
concrete primary/secondary inheritance maps. The Towel/plush local method bodies
and complete grooming/chewing gameplay remain separate work; local overrides
are not silently treated as inheriting the entire engine behavior.

## Traced bottle base: `Sprite_Spra` and mist activation

`Sprite_Spra : ToySprite` uses primary table `0x5b389c` with 188 executable
pointers. Its six changed/added positions are deletion, `SetShouldIBeDeleted`
(`+0x6c`), dropped clicks (`+0x19c`), `GetDontBringToScreenSaver` (`+0x2dc`),
`InitToyHostStuff` (`+0x2e8`) and an abstract factory (`+0x2ec`).
Its `Host` table is `0x5b3868`, at root offset `0x3430`.

The constructor (`0x4a3890`) explicitly enables `Baskable`, `Caseable`,
`Holeable` and `Presable`, selects grab cursor 5, and clears the stored mist
pointer at root `+0x3c68`. `GetDontBringToScreenSaver` returns true.

### Host initialization creates and links the companion

`InitToyHostStuff` (`0x4a3a30`) performs these steps in order:

1. Call `Host::InitHost(0, false, 0)` on the bottle's `Host` subobject.
2. Invoke virtual factory `+0x2ec` and store its result at bottle `+0x3c68`.
   The engine base points to `_purecall`; the concrete module supplies it.
3. If the result is null, return without trying to initialize it.
4. Otherwise call the result's `InitToy(true, null)`.
5. **After initialization**, write the bottle pointer to mist `+0x3c68`.

This is not a factory call on every click. The stored mist is reused by the
click path. Conversely, the initializer itself has no "already created" guard:
each invocation calls the factory and replaces the stored pointer.

### Dropped clicks reactivate the stored mist

`RunClicksDropped` (`0x4a3a80`) first forwards both supplied group names to
`ToySprite::RunClicksDropped`. Only then does it inspect the stored mist.
If that pointer is null, no spray-specific work follows.

With a mist present, it reads virtual `GetSpeed`. For finite values,
**speed >= 30** dispatches bottle foley `(1, -1)`; lower speed skips only that
sound. The threshold does **not** gate mist activation.

The remaining sequence snapshots bottle pointer field `+0x3c48` and the
virtual draw point, then operates on the existing mist:

1. `Oberon::MoveAlpoToHere(mist, -1)` on global object `0x66a810`.
2. Mist filmstrip `Reset(false)`, then `PushGroup("UsedA")`.
3. Get the `UsedA` bounds and pass them to the mist's virtual `SetDrawRect`.
4. Set the mist draw point to the bottle point plus mist DWORD offsets
   `(+0x3c70, +0x3c74)`.
5. Store the snapshotted bottle `+0x3c48` pointer in mist `+0x3c6c`.

There is no animation-queue-exhaustion gate in this activation sequence.
Do not replace it with the chew/bowl idle-only use rule or allocate a new
effect on each click.

`Sprite_Mist::Spray(point, AlpoSprite*)` (`0x4a3800`) is an exported
**nonvirtual** helper implementing the same move/reset/group/bounds/offset
sequence, then storing its pointer argument at mist `+0x3c6c`.
The bottle method contains the sequence inline rather than calling this helper.
This identifies the pointer argument's type, but not its complete gameplay role.

### Deletion flags propagate, rather than immediately destroying the mist

`SetShouldIBeDeleted(flag)` (`0x499cc0`) calls the stored mist's virtual setter
first, if present, then calls `AlpoSprite::SetShouldIBeDeleted` on the bottle.
It returns the parent setter's result; the mist's return value is ignored.
Both true **and false** requests are forwarded. This method does not invoke
deleting-destructor wrappers, free the mist directly, or clear the stored pointer.
Its compiled body is also exported for `Sprite_Danc`; that address sharing
does not establish inheritance between the two classes.

### Four paired bottle/mist modules

| Suffix | Module under `Resource\Toyz` | Bottle class | Mist class |
|---|---|---|---|
| `W1` | Water Spray Bottle.toy | `Sprite_Spra_W1` | `Sprite_Mist_W1` |
| `F1` | Flea Spray Bottle.toy | `Sprite_Spra_F1` | `Sprite_Mist_F1` |
| `P1` | Perfume Spray Bottle.toy | `Sprite_Spra_P1` | `Sprite_Mist_P1` |
| `L1` | Love Potion Bottle.toy | `Sprite_Spra_L1` | `Sprite_Mist_L1` |

All four bottles inherit **184/188 primary pointers**: only deletion, foley,
initialization and the abstract-factory implementation are local. All 12 engine
bottle `Host` pointers remain inherited.

Each factory calls `XDownload::DLLNew(2, itsOwnModulePath, 1)`, then dynamically
casts `XDownload` to `ToySprite`. Selector 1 is verified to call the engine
mist constructor and install the matching concrete mist table. The cast alone
is not a mist-specific type check.

All four mists inherit **184/187 primary pointers**, with local deletion,
resource initialization and extra initialization. Water, Flea and Perfume
also inherit all 12 mist `Host` pointers. Love Potion instead has a local
`Host::RunUpdate` at module `0x100012f0`.

Tests pin bottle defaults, null handling, factory/init/back-link order, sound
threshold, activation and positioning, true/false deletion-flag forwarding,
the nonvirtual helper, all four selector-one factory branches and the eight
inheritance maps. The shared mist update is covered below; Love Potion's local
update is described in toys.md. The port builds all four pairs; see
[Sprite_Spra and Sprite_Mist in the port](toys-in-the-port.md#sprite_spra-and-sprite_mist-in-the-port).

## Traced engine base: `Sprite_Mist` update and effects

`Sprite_Mist : ToySprite` has 187 primary pointers at `0x5b3548`, differing
from its parent only at deletion. Most of its local behavior instead lives in
`Host::RunUpdate` (`0x4a31f0`), dispatched by secondary table `0x5b3514`
at root offset `0x3430`. The exported `Spray` helper is nonvirtual.

The constructor (`0x4a3050`) clears owner bottle `+0x3c68`, actor/context pointer
`+0x3c6c`, and position offsets `+0x3c70/+0x3c74`. It explicitly disables
`Clipable`, `Physical`, `Saveable` and `Grabable`. The last flag is byte
`+0x3667`, identified by the shared getter/setter while tracing the crab base.

### Expiry, frame timing and candidate selection

The update calls `AlpoSprite::RunUpdate` first. When the filmstrip queue is
exhausted, it clears actor/context `+0x3c6c`, obtains the area named **`Crib`**,
and calls `Oberon::MoveAlpoToHost(mist, area, -1)`. It does not delete the mist.
There is **no early return** after this move.

Next it rereads the displayed frame word at filmstrip `+0x112`. Only the exact
value **2** enables the contact/effect loop. This is not a counter of clicks,
updates or activations. There is no per-activation hit latch in this method;
the frame test is performed on every invocation.

The contact rectangle copies the mist draw rectangle and subtracts **30 from
its right edge only**. It is not symmetrically inset, clamped or normalized.
The update queries global host pointer `0x66a820` through the same list helper
as the brush, but uses plain **`Match`**, whose predicate always returns true,
rather than `PetzMatch`. The host query's own scope still applies.

Candidates are processed in list order, with mutually exclusive pet, mouse
and toy branches. Their identity predicates are primary `+0x10`, `+0x1c` and
`+0x20`, respectively; other candidates receive no branch action. All contact
tests require strict rectangle overlap, so touching an edge does not qualify.
Every normal exit calls `UpdateFilmstripAndRect` once, **after** the effect
loop, and frees the temporary list storage.

### Pets: hit and non-hit events, including Case occlusion

For each pet, the update calls `GetIsBehind(globalCase, true)`. If false,
the pet is eligible for a hit. If true, it computes the intersection `I` of
the pet draw rectangle `P` and the Case draw rectangle. A non-overlapping
intersection is explicitly reset to `(0, 0, 0, 0)`.

The eligibility calculation is:

```text
uncoveredWidth  = (P.right - P.left) - (I.right - I.left)
uncoveredHeight = (P.bottom - P.top) - (I.bottom - I.top)
eligible = uncoveredWidth >= 50 OR uncoveredHeight >= 50
```

This is a pair of linear-size tests, **not** an uncovered-area percentage or
a 50-unit inset. Equality at 50 qualifies. The intersection with the Case is
used for this eligibility test; the later mist-overlap test still uses the
pet's full draw rectangle.

- Strict mist overlap **and** eligibility: `PushEvent(14, ownerBottle, actor)`.
- Otherwise: `PushEvent(13, ownerBottle, actor)`.

Both event paths use mist `+0x3c68` as the owner argument. The actor argument
is mist `+0x3c6c`, or the global cursor sprite if that pointer is null.
In particular, a pet outside the contact rectangle still gets event **13**;
this is not a loop that simply skips all non-hits. Event names and downstream
pet reactions are not inferred from these numeric event codes.

### Mice: state gate, detachment and brain value

An overlapping mouse is skipped if its state machine at root `+0x3d00`
returns current state **1**. Otherwise the update:

1. Calls `DetachSprites(-1, 666)`.
2. Sets the second `XBrain` element's value to **100**. The array pointer is
   at mouse `+0x3d4c`, elements are `0x2c` bytes, and the call is virtual
   `XBrain::SetVal`, not a direct state-machine transition.
3. If the owner bottle is non-null and its adjective 7 equals **26**, sets
   mouse byte `+0x3da4` to true.

The final byte is not cleared on other spray types. The meaning of mouse
state 1, detachment selector 666, brain index 1 and byte `+0x3da4` remains
explicitly unlabelled; their values and dispatch order are pinned.

### Toys: common property update, then bowl/seed-specific work

Only overlapping toys enter this branch. First, if adjective **14** is zero,
set it to **1**. Existing nonzero values are retained, regardless of spray
kind or the toy's later category.

The following two category checks are performed separately:

| Target adjective 2 | Additional target gate | Mist adjective 7 | Action |
|---|---|---|---|
| 5 | Target adjective 7 must not equal 4 | Not 23 | Call virtual `+0x2f0` with 3; the bowl interface identifies this as `SetRush(3)`. |
| 5 | Target adjective 7 equals 6 | 23 | Set target adjective 17 to signed `min(oldValue + 20, 100)`. |
| 31 | None | Not 23 | Call virtual `+0x2f8` with 3; the seed interface identifies this as `SetRush(3)`. |
| 31 | Target adjective 7 equals 6 | 23 | Set target adjective 17 to signed `min(oldValue + 20, 100)`. |

For mist adjective 7 equal to 23, other target subtypes do not get either
of those category-specific actions. The `+20` path has an upper cap only;
it is not a refill-rush call and does not add a lower clamp. `SetRush` retains
the called base's own eligibility/timer behavior rather than guaranteeing that
three refill steps will occur. Property names are left numeric rather than
guessed from the visible bottle label.

Tests pin the full update body, constructor defaults, expiry/frame ordering,
generic query predicate, Case intersection/50-unit boundaries, both pet event
paths, mouse gates and typed callees, and separate bowl/seed property branches.
Water, Flea and Perfume mist variants inherit this update. Love Potion's local
update (module `100012f0`) adds a romance step after a pet hit and drops the
bowl's adjective 7 gate; see
[Sprite_Spra and Sprite_Mist in the port](toys-in-the-port.md#sprite_spra-and-sprite_mist-in-the-port). The pet's handling of event 14 is described under
[Spraying](../pets/petting-and-cursor.md#petting-through-the-shared-world).

## Traced seed base: planting, growth, consumption and harvesting

`Sprite_Seed : ToySprite` has primary table `0x5b2ae8` with 191 executable
pointers. Its Host table at `0x5b2ab4`, object offset `+0x3430`, supplies local
`RunAlways` at `0x4a1f90` but inherits ordinary `RunUpdate`. Addresses below
belong to the main executable unless explicitly qualified. This is native
behavior research, not an implemented browser gardening system.

### Separate packet, live, stage and quantity state

Constructor `0x4a1cd0` initializes these root-relative fields. The descriptive
labels are not recovered source member names:

| Offset | Meaning | Initial value |
|---|---|---|
| `+0x3c68` | Packet/unplanted flag P | True |
| `+0x3c6c` | Appearance variant V | `(rand() >> 2) % 3`, 0 through 2 |
| `+0x3c70` | Live/rooted flag L | False |
| `+0x3c74` | Stage count N | 5 |
| `+0x3c78` | Depletion/growth stage S | 5 |
| `+0x3c7c` | Quantity Q | 1 |
| `+0x3c80` | Rush count R | 0 |
| `+0x3c84` | Countdown T | `160 + ((rand() >> 2) % 1280)`, 160 through 1439 |
| `+0x3c88` | Bite decrement D | 10 |

The constructor draws the appearance before the initial countdown. It explicitly
enables Holeable, SBoxable and TBoxable, disables Saveable, and sets grab cursor 4.
`GetLive` (`0x4a1e20`) and `GetRooted` (`0x4a2690`) both return L.
`GetEatenSize` (`0x49e3b0`) returns Q, whereas `GetFullyEatenSize` (`0x4a1e30`)
returns D. Do not merge those fields or interpret the getter names as a single
growth stage.

`SetLive` (`0x4a24c0`, primary `+0x2f0`) clears P and sets L. It disables
SBoxable/TBoxable, enables Baskable/Caseable/Holeable/Presable/Saveable,
disables Clipable, Physical and Grabable (byte `+0x3667`),
and sets grab cursor 5. It does **not** initialize S, Q or T.

`SetDead` (`0x4a2520`, primary `+0x2f4`) enables Clipable, disables Saveable
and clears L. It does **not** restore P, the constructor's other flags, or
its quantity/timer defaults. A harvested plant is not a fresh packet.

`InitToyExtraCode` (`0x4a1f00`) returns immediately for a **true** boolean.
For **false**, it calls virtual `SetLive`, sets S=1 and R=0, computes
`Q = trunc((100*N - 100) / N)` (80 with N=5), draws a normal countdown,
and queues the growth-table entry `[6*V + S]`. This body does not use the
Host argument. The boolean's wider lifecycle meaning is not inferred here.

### Planting and same-visit growth

`RunAlways` first calls `AlpoSprite::RunAlways`. Its packet phase requires
P=true, a nonnull containing Host at root `+0x3b64`, a successful dynamic
cast of that Host to Area, and null `GetGrabbing`. Only then does it decrement
T with a zero floor. A nonzero T skips the planting check.

At T=0 it gets the seed draw point and tests region **2** from the global
object pointer `0x66a820`, **not** from the successful cast result.
Area slot `+0xb0` is `GetAdjRegion` (`0x4ad510`, export 4110):

- A nonnull region `+0x2c` uses that object's virtual `+4`, passing region
  `+0x30` and the point.
- Otherwise the point must pass the region's overall signed half-open bounds,
  its item count must be positive, and one of its 16-byte rectangles must
  contain the point. Helper `0x4a2c70` checks
  `left <= x < right` and `top <= y < bottom`.
- A miss leaves T at zero: the next eligible visit retries without a new
  countdown draw.

A hit calls virtual `SetLive`, sets S=N, computes
`Q = trunc((N-S)*100/N)` (zero), clears R, draws a normal countdown and
queues the growth-table entry. There is no exhausted-animation-queue gate.
Execution then **falls through to the live phase in this same visit**.

The live phase runs whenever L is true, without the packet phase's grabbing
gate. It decrements T with a zero floor. If S is nonzero and T is zero:

1. Set `S = max(S-1, 0)`.
2. Recompute `Q = trunc((N-S)*100/N)`.
3. Draw the next countdown using the **old** R: nonzero selects rushed timing.
4. Set `R = max(R-1, 0)`.
5. Queue the growth-table entry, again without an exhausted-queue guard.

Every live visit calls `SetGrabable(S == 0)`. Thus a just-planted seed's
normal countdown is immediately decremented to **1279 through 1438**.
The native growth divisions assume a valid nonzero N; there is no extra
zero-divisor guard in these paths.

The common tail, when `GetGrabbing` is null, writes root `+0x3b6c` to
**-10000** for live plants or **0** otherwise. Its semantic/source name
remains unresolved. This function does not call `UpdateFilmstripAndRect`;
the ordinary Host update is inherited separately.

### Timer draws, rush requests and eating

Normal countdown draws are `1280 + ((rand() >> 2) % 160)`, or 1280--1439.
Rushed draws are `320 + ((rand() >> 2) % 80)`, or 320--399. Each such
selection consumes one native random draw; the constructor's wider initial
countdown is a separate formula.

`SetRush` (`0x4a23f0`, primary `+0x2f8`) queues `Used[V,S]` only when L is
true and the animation queue is exhausted. Regardless of those gates, it:

- Sets R to signed `min(S, requested)`, with no lower clamp.
- Always draws a countdown, selecting rushed timing whenever the new R is
  nonzero, including negative values.
- Sets T to `min(existingT, drawnDelay)` and returns R.

Unlike bowl `SetRush`, there is **no disabled/dead early return**. A request
can shorten a packet's planting countdown, but does not revive a dead plant.

`Eat` (`0x4a2540`) has no P/L eligibility check. For N nonzero it subtracts D
from Q with a zero floor. Empty Q sets S=N; otherwise it sets
`S = N - trunc(Q / trunc(100/N)) - 1`. It returns whether Q is zero.
For N=0 it leaves Q/S unchanged and returns false. Both paths reset T with
one normal/rushed draw selected by current R, then queue `Used[V,S]` if
the animation queue is exhausted. This reuses the bowl arithmetic, not the
bowl refill-enable policy.

`GetEatOffset` (`0x4a2630`) shares the bowl implementation:
`(-trunc(clamp(x, -50, 50)/4), -5)`.

### Animation matrices and click/use transitions

All three matrices use the unchecked index **6*V + S**:

| V | Used table `0x646a4c` | Growth table `0x646a94` | Planted table `0x646adc` |
|---|---|---|---|
| 0 | UsedAA, UsedAB, UsedAC, UsedAD, UsedAE, UsedAF | BloomAA, UsedAB, UsedAC, UsedAD, UsedAE, UsedAF | PlantedAA, PlantedAB, PlantedAC, PlantedAD, **PlantedDE, PlantedDF** |
| 1 | UsedBA, UsedBB, UsedBC, UsedBD, UsedBE, UsedBF | BloomBA, UsedBB, UsedBC, UsedBD, UsedBE, UsedBF | PlantedBA, PlantedBB, PlantedBC, PlantedBD, PlantedBE, PlantedBF |
| 2 | UsedCA, UsedCB, UsedCC, UsedCD, UsedCE, UsedCF | BloomCA, UsedCB, UsedCC, UsedCD, UsedCE, UsedCF | PlantedCA, PlantedCB, PlantedCC, PlantedCD, PlantedCE, PlantedCF |

The table above records the original `PlantedDE` and `PlantedDF` values.
Reframed explicitly corrects those entries to the existing `PlantedAE` and
`PlantedAF` groups. It also uses the mature `PlantedxA` stills for Carnation,
Violet and Carrot, whose original artwork lacks the requested Bloom groups.
The [original-game bug record](bugs/original/seed-plants-request-missing-animation-groups.md)
contains the source evidence, exact correction and regression scope.

- `RunClicksGrabbed` (`0x4a22c0`): packets call the parent with `GrabbedA`.
  Nonpackets call virtual `SetDead` first, then the parent with `GrabbedB`.
- `RunClicksDropped` (`0x4a2300`): packets draw a new normal countdown and
  call the parent with `DroppedA`/`RestingA`. Nonpackets use
  `DroppedB`/`RestingB` without a countdown draw. Supplied group labels
  do not control either wrapper.
- `SetUsed` (`0x4a2360`): live plants with an exhausted queue enqueue
  `Used[V,S]`, then `Planted[V,S]`, and **return without explicit foley**.
  All other cases call foley `(1, -1)`. The actor argument is unused.
- `RemInHostExtraCode` (`0x4a26a0`): resting labels are `RestingA` for
  packets, `Planted[V,S]` for live nonpackets, and `RestingB` otherwise.
  Grabbed labels are `GrabbedA` for packets and `GrabbedB` otherwise.
  It forwards the actual Host argument and chosen labels to the parent.

### Six concrete seed variants

Import-normalized primary comparisons retain added slots rather than assuming
that each child has the parent's 191-pointer prefix length:

| Class | Installed toy | Shared primary pointers | Local/added offsets |
|---|---|---|---|
| `Sprite_Seed_C1` | Carrot Seeds | 186/192 | `0`, `0x19c`, `0x200`, `0x2e0`, `0x2e4`, added `0x2fc` |
| `Sprite_Seed_C2` | Carnation Seeds | 188/191 | `0`, `0x2e0`, `0x2e4` |
| `Sprite_Seed_D1` | Daisy Seeds | 188/191 | `0`, `0x2e0`, `0x2e4` |
| `Sprite_Seed_R1` | Rose Seeds | 188/191 | `0`, `0x2e0`, `0x2e4` |
| `Sprite_Seed_T1` | Tulip Seeds | 188/191 | `0`, `0x2e0`, `0x2e4` |
| `Sprite_Seed_V1` | Violet Seeds | 188/191 | `0`, `0x2e0`, `0x2e4` |

All six inherit all 12 Host pointers, including the engine growth update,
and retain engine Eat/SetLive/SetDead/SetRush. Each concrete initializer
calls imported executable ordinal **5225**, the engine `InitToyExtraCode`:
Carrot at module VA `0x100019b4`, Carnation/Violet at `0x10001344`, and
Daisy/Rose/Tulip at `0x10001336`.

Carrot's added slot points to module VA `0x10001640`. Its body is a **state
setter, not a factory**: it clears SBoxable/TBoxable/Baskable/Caseable/Holeable/
Presable, Physical, P and L; enables Saveable, Clipable and Grabable
(byte `+0x3667`), and sets grab cursor 5. Its caller semantics and Carrot's local
drop/host-removal overrides remain separate work, not inherited-base behavior.

## Traced mug base: `Sprite_HotC` and the drinkable interface

The three installed mugs share `Sprite_HotC`, whose direct bases are
**ToySprite and SpriteDrinkable**. Its primary table is `0x5b073c` (187
executable pointers), Host table is `0x5b0708` at root `+0x3430`, and
two-entry drinkable table is `0x5b06ec` at root **`+0x3c68`**.
Addresses in this section belong to the main executable unless marked as
module addresses. This records native behavior, not browser mug gameplay.

| Method | Address | Dispatch |
|---|---|---|
| `RunClicksGrabbed` | `0x49c860` | Primary `+0x198` |
| `RunClicksDropped` | `0x49c880` | Primary `+0x19c` |
| `AddInHostExtraCode` | `0x49c9a0` | Primary `+0x1fc` |
| `RemInHostExtraCode` | `0x49ca00` | Primary `+0x200` |
| `GetEatOffset` | `0x49c940` | Primary `+0x258` |
| `SetUsed` | `0x49c8a0` | Primary `+0x274` |
| `DoDrink` | `0x49c900` | Drinkable `+0` |
| `IsMoreToDrink` | `0x49c930` | Drinkable `+4` |

The named `RunUpdate` export resolves to `0x58bd00`, exactly the same
implementation as `ToySprite::RunUpdate`. There is no mug-specific periodic
growth/refill implementation in this table. Drinking is not a primary-table
`Eat` override.

### One serving, not a bowl quantity

Constructor `0x49c6a0` initializes root DWORD **`+0x3c6c` to zero**.
This is the full/empty state: zero means a serving is available; drinking
writes one. It is not the seed variant index or bowl quantity despite those
other bases using similar offsets. Root `+0x3c68` is an interface vptr here.
The constructor explicitly enables Baskable, Caseable, Holeable and Presable,
and sets grab cursor 5.

`DoDrink` receives a **SpriteDrinkable subobject pointer**, not a root
ToySprite pointer. Its `[this+4]` is root `+0x3c6c`; its `[this-0x44]` is
the filmstrip pointer at root `+0x3c24`. When the state is zero it:

1. Queues the literal group `DrinkA`.
2. Writes state=1.

For any nonzero state it does nothing. There is no animation-queue-exhaustion
gate, random draw, explicit foley call or decrementing sip quantity in this
method. Its PetSprite reference argument is unused by the body; downstream
pet behavior is not recovered from that signature alone.
`IsMoreToDrink` returns exactly `state == 0`.

### Full/empty groups, clicking and use

Five adjacent two-entry tables contain these exact labels:

| Table | State 0 | State 1 |
|---|---|---|
| `0x646250` | GrabbedA | GrabbedE |
| `0x646258` | DroppedA | DroppedE |
| `0x646260` | RestingA | RestingE |
| `0x646268` | DrinkA | DrinkE |
| `0x646270` | AnimateA | AnimateE |

The click wrappers ignore their supplied labels and delegate to ToySprite
with the state-indexed grabbed or dropped/resting groups. Host removal
likewise passes the actual Host argument and indexed grabbed/resting groups
to the parent. Those wrappers do not refill the mug.

`SetUsed` queues **Animate**, then **Resting**, for the current state only
when the animation queue is exhausted. It calls virtual foley `(1, -1)`
whether or not frames were pending. This is unlike the seed's live-idle
early return and is a hook-invocation guarantee, **not** a guarantee of
audible playback: all three mugs override the foley method.
The actor argument is unused.

Table indexing has no clamp. The base writes states zero and one, but the
lookups do not normalize arbitrary nonzero values. The presence of `DrinkE`
in the adjacent table does not mean an empty mug plays it: `DoDrink` gates
on zero and pushes literal `DrinkA`, rather than indexing that table.

### Host-entry refill and narrower eating geometry

On host insertion, `AddInHostExtraCode` attempts a dynamic cast from
**Host to AlpoSprite**, then calls virtual `GetAdjValue(0)`:

- Value **4** resets the mug state to zero.
- Otherwise the method queries `GetAdjValue(0)` again; value **5** also
  resets the state to zero.
- A failed cast or another value leaves it unchanged.

All paths then call `ToySprite::AddInHostExtraCode` with the original Host
reference. The reset precedes that parent call and has no animation-queue
gate. These remain numeric host-category checks, not inferred container
names. Unlike the bowl implementation, this reset has no refill-enable,
medication-property or quantity-stage branch.

`GetEatOffset` returns
**`(-trunc(clamp(x, -20, 20)/4), -5)`**, with signed division rounded toward
zero. Its horizontal clamp is **20**, not the bowl/seed limit of 50.
For example, x=-19 produces `(4,-5)` and x=20 produces `(-5,-5)`.

### Three concrete mug variants and the mist exclusion

All three variants share **184/187 primary pointers**, all **12/12 Host
pointers**, and both **2/2 SpriteDrinkable pointers** with the engine base.
The only local primary offsets are the deleting wrapper at `0`, foley at
`+0x2a8`, and extra initialization at `+0x2e4`. Thus the serving transition,
host refill, click/use decisions and geometry above are inherited.

| Class | Installed toy | Initial adjective 6 |
|---|---|---|
| `Sprite_HotC_H1` | Hearts Mug | 10 |
| `Sprite_HotC_S1` | Stars Mug | 5 |
| `Sprite_HotC_S2` | Striped Mug | 3 |

Each extra initializer starts at module VA `0x10001110`. Their instruction
bodies differ only in the single immediate assigning adjective 6.
For a false boolean they return without those assignments or random draws.
For true they set adjective **2=5**, adjective **6** as above, adjective
**7=4**, then make seven ordered random draws:

| Adjective | Assigned value |
|---|---|
| 8 | `55 + ((rand() >> 2) % 11)` |
| 9 | `70 + ((rand() >> 2) % 11)` |
| 10 | `26 + ((rand() >> 2) % 5)` |
| 11 | `90 + ((rand() >> 2) % 11)` |
| 12 | `75 + ((rand() >> 2) % 11)` |
| 13 | `5 + ((rand() >> 2) % 11)` |
| 26 | `15 + ((rand() >> 2) % 11)` |

These bodies have no direct drink-state write. The numeric adjective names
are not guessed from the mugs' artwork.

The shared mist update's type-5 branch explicitly excludes subtype **4**,
matching these initializers. A mug must therefore not be treated as a bowl
receiving `SetRush(3)` simply because its adjective 2 is 5. The common
overlapping-toy adjective-14 update remains a separate earlier mist action.
Concrete foley playback, resource selection and pet-side drink effects remain
separate work.

## Traced roaming base: `Sprite_Crab`

`Sprite_Crab : ToySprite` supplies the Hermit Crab's state machine in the
main executable. Its primary table is `0x5ae078` (187 executable pointers);
its Host table is `0x5ae044`, root offset `+0x3430`. Only primary offsets
`0`, `+0x274` (SetUsed) and `+0x2e0` (InitToyResources) differ from ToySprite.
The substantial update is instead on **Host `+8`**, at `0x497890`.
The following is native research, not implemented browser roaming.

### State, resources and explicit transitions

Constructor `0x4974b0` initializes these root-relative fields. Labels here
describe behavior, not recovered source member names:

| Offset | Meaning | Default |
|---|---|---|
| `+0x3c68` | Countdown T | `300 + ((rand() >> 2) % 2000)`, 300--2299 |
| `+0x3c6c` | Exposed/open flag E | False |
| `+0x3c6d` | Waiting for transition animation W | False |
| `+0x3c6e` | Decelerating mode D | True |
| `+0x3c70` | Double-precision speed v | 0 |
| `+0x3c78` | Double-precision heading theta | 0 radians |

The writes at `+0x3c70/+0x3c74` and `+0x3c78/+0x3c7c` are the halves of
**two doubles**, not four independent counters. The constructor also sets
byte `+0x3664` to one; that flag's source name remains unassigned.

`InitToyResources` (`0x497730`) obtains a module handle through the library
list, with a global fallback, then calls `LoadStringA` for string **1002**
with a 256-character buffer. With the returned stem it formats:

- `\Art\Sprites\Toyz\<stem>\<stem>.spr`
- `\Art\Sprites\Toyz\<stem>\Sounds_<stem>.txt`
- `\Art\Sprites\Toyz\<stem>\BEvent_<stem>.txt`

It constructs a Petz5Filmstrip using the library list, loads the sprite
request, sets its displayed-frame word `+0x112` to zero, calls `XSoundInit`,
and calls `BannerAble::GetBannerDataFromFile`. These are native resource
requests, not assertions that matching loose files exist on disk.
Hermit Crab's English string-table entry 1002 is **`Crab_H1`**.

`Open` (`0x498100`, nonvirtual) clears speed, sets E/W/D true and draws
`T = 1000 + ((rand() >> 2) % 200)`, or **1000--1199**. A second draw
chooses heading: shifted parity odd gives 0, even gives pi. It appends
**CrabA** without resetting the queue, then calls `SetGrabable(false)`.

`Hide` (`0x4981a0`, nonvirtual) clears speed, clears E, sets W/D true and
draws the longer-range **300--2299** countdown. It makes the same separate
heading draw, calls `Reset(false)` on the filmstrip, then queues **HideA**.
It does **not** immediately enable grabbing. Neither explicit transition
requires an exhausted queue or checks its prior E value.

`SetUsed` (`0x4975b0`) inlines the Hide sequence when E is true, ignoring
the actor on that path. Otherwise it forwards the supplied actor to
`AlpoSprite::SetUsed`. It is not a symmetric click-to-open/click-to-close
toggle. The exposed branch has no explicit foley call.

The shared accessors identify **Grabable at root `+0x3667`**:
`GetGrabable` (`0x420940`, export 4414) reads that byte, and `SetGrabable`
(`0x420950`, export 6151) writes it. This also resolves the previously
unlabelled writes in the mist, seed and Carrot state-setting sections.

### Exposed-state threats and timer ordering

`RunUpdate` first calls `AlpoSprite::RunUpdate`. If E is true, it queries
global host `0x66a820` using **generic Match**, not PetzMatch. Each candidate
must then pass virtual `GetIsPetz` at primary `+0x10`.

The first pet with **strict draw-rectangle overlap** causes the inlined
Hide sequence. Touching edges do not count. This stops the candidate loop,
but does **not** immediately finish the update: execution enters the
exposed branch's countdown/wait handling with the new hidden state and
new countdown. It does not recheck E there.

If no pet overlaps, the code tests the shell-global point at
`CShlGlobals +0x2f8` against the crab rectangle, using signed half-open
membership (`left <= x < right`, `top <= y < bottom`). A hit also hides,
but this path jumps **directly to the final update tail** instead.
The point's source member name remains unassigned.

After that threat stage, the exposed timer branch tests T **before**
decrementing:

- T=0: perform Hide, then finish through the common tail.
- T nonzero: decrement with a zero floor. If W is true, clear it only
  when the filmstrip queue is exhausted; while W remains true, skip motion.
- If W is false or has just cleared, continue into motion.

Thus an ordinary T=1 visit may still move after decrementing to zero;
timeout hiding occurs on the next visit. The pet-overlap Hide path can
decrement its newly drawn countdown in the same visit, whereas the
shell-point Hide path does not.

### Hidden-state timing and delayed grabbing

When E is false:

1. If `GetGrabbing` is nonnull, redraw the **300--2299** countdown on
   **every** visit and go to the common tail. This is not merely a paused
   timer and consumes a new direct random draw each time.
2. Otherwise test T before decrementing. T=0 performs the Open sequence
   and goes to the tail, without immediately decrementing the new timer
   or entering movement.
3. For nonzero T, decrement with a zero floor. If W is true and the queue
   is exhausted, clear W and call `SetGrabable(true)`.

Opening therefore also happens one visit after an ordinary decrement
reaches zero. Grabbability after hiding waits for the transition queue
and is not enabled by Hide itself. There is no general held-object pause
guard around the exposed branch.

All completed paths call virtual `UpdateFilmstripAndRect` once at the
common tail, then release the temporary query-list allocation.

### Motion modes, animation bands and random-call ordering

After the exposed branch's wait gate, D selects these motion rules:

| Mode | Speed update | Heading update |
|---|---|---|
| D=true | `v = clamp(v - 0.2, 0, 4)` | `theta += 0.1 * (((rand() >> 2) % 5) - 2)` |
| D=false | `v = clamp(v + 0.1 * (((rand() >> 2) % 5) - 2), 0.5, 6)` | `theta += 0.1 * (((rand() >> 2) % 3) - 1)` |

In decelerating mode, an exhausted queue permits a `percentChance(5)`
call which, on success, queues **WalkA**. A **separate**, unconditional
`percentChance(5)` call then clears D on success. These are not one reused
random result. With queued frames, only the second chance call occurs.

In the other mode, an exhausted queue selects a group from speed:

| Speed | Group |
|---|---|
| `v < 1.5` | WalkA |
| `1.5 <= v < 3` | WalkB |
| `v >= 3` | WalkC |

It then calls `percentChance(2)` regardless of queue state, setting D on
success. Mode changes affect the next visit; they do not rerun the other
motion branch immediately.

The shared chance helper (`0x420b90`, primary `+0x2b8`) consumes one draw
and tests **`((rand() >> 2) % 100) < requested`**. The moving-mode branch
therefore has two direct jitter draws followed by its chance draw.
The decelerating branch has one direct jitter draw followed by one or two
chance draws. These counts describe this logic and that helper, not any
additional work inside downstream filmstrip calls.

### Boundary steering, radians and horizon correction

If the crab rectangle has **no strict overlap** with the shell rectangle
at `CShlGlobals +0x2ac`, the code points theta toward that rectangle's center
from the crab's draw point using `atan2(deltaY, deltaX)`. A zero delta
vector gives heading zero. Partial overlap does not trigger this steering;
it is not an edge bounce or an immediate position clamp.

Theta is normalized into **[-pi, pi]**, preserving both endpoints, then
passed with speed to virtual `SmoothPolarOffset(v, theta)` at primary
`+0x2c8`. These angles are **radians**, not the 256-unit rotation angles
used by the 3D toy bases.

The pi and two-pi globals at `0x669990` and `0x6699a0` are not backed by
raw PE file bytes. Registered startup initializers `0x4973d0` and
`0x497410` copy their values from `0x5ae008` and `0x5ae018`.
Tests pin both those constants and their initializer registrations rather
than treating unbacked memory as a zero-valued constant.

After motion, the code takes the current draw-rectangle center and calls
the global area's **GetHorizonAt**, primary `+0xbc`. This is not
GetSmoothHorizonAt (`+0xc4`); the DownloadArea overrides distinguish the
slots despite the plain Area implementations sharing an address.
If `horizon - rectangle.top` is positive, both top and bottom are shifted
down by that amount through `SetDrawRect`. Otherwise no correction occurs.

### Hermit Crab's small DLL delta

`Sprite_Crab_H1` is the sole installed direct subclass. It shares
**183/187 primary pointers** and **all 12 Host pointers** with the base,
including the full update above and the engine resource initializer.
Local primary offsets are:

- `0`: deleting wrapper.
- `+0x264`: a boolean override at module VA `0x10001350`, returning true;
  its source role is not assigned here.
- `+0x2a8`: foley override.
- `+0x2e4`: extra initializer at module VA `0x10001110`.

That extra initializer returns immediately for a false boolean. For true
it sets adjectives 2=10, 6=0 and 7=15, then draws adjectives 8 and 9 as
`15 + ((rand() >> 2) % 11)`, adjective 10 as
`28 + ((rand() >> 2) % 5)`, and adjective 26 as
`15 + ((rand() >> 2) % 11)`, in that order; finally it sets adjective 36=75.
Concrete foley playback and the remaining boolean override's role are
separate from the recovered engine roaming behavior.

## Traced feather base: `Sprite_Fthr`

`Sprite_Fthr : ToySprite` supplies the Blue, Purple and Red Feather behavior.
Its primary table at `0x5afcc8` has 187 executable pointers; only the
deleting wrapper and `SetUsed` at primary `+0x274` differ from ToySprite.
Its Host table at `0x5afc94`, root offset `+0x3430`, supplies the local
`RunUpdate` at `0x49b680`. This is native behavior research, not a browser
feather-motion implementation.

Constructor `0x49b4b0` explicitly enables Physical, Caseable, Baskable,
Holeable, Presable, Saveable and Grabable. It adds no crab-like speed,
heading or countdown fields: root `+0x3c68` is its virtual XSmartObject
base, not a new toy-state flag.

### Recorded animation label and grabbability

`RunUpdate` first calls `AlpoSprite::RunUpdate`, then copies the filmstrip's
recorded label at **filmstrip `+0x10`**. Its string comparisons are exact
and case-sensitive. Before attempting any new animation, it writes:

`Grabable = (recordedLabel != "Blown")`

The destination is Host `+0x237`, which is root **`+0x3667`**, the shared
grabbability flag. The group name is literally **Blown**, not BlownA.

The label is not the last requested/queued group name. The producer in
`Petz5Filmstrip::Update` (`0x435da0`) locates the frame's block, subtracts
that block's start to obtain the relative frame index, and takes the block
name when that index is zero. It copies a nonempty name to `+0x10`; an
empty temporary name skips the copy. `PushGroup` appends frame indices
but does not update this label.

Consequently, queued groups and the observed label must not be conflated.
The feather tests the recorded label before queuing anything new, and does
not recompute grabbability after its pushes. The frame-update path controls
when subsequent updates observe a different label.

### Resting trigger versus explicit use

Only when that recorded label is exactly **RestingA** does the local
update make a direct random draw:

`((rand() >> 2) % 1000) < 2`

Success queues **Blown**, then **RestingA**, in that order. Other labels
skip this draw entirely. There is no separate queue-exhaustion test.
All paths finish with virtual `UpdateFilmstripAndRect`.

`SetUsed` (`0x49b790`) instead calls virtual `percentChance(20)` every time.
The inherited helper consumes one draw and tests:

`((rand() >> 2) % 100) < 20`

On success it queues the same Blown/RestingA pair. It does not require
RestingA, inspect the queue, reset it, change grabbability directly, dispatch
explicit foley, or read its actor argument. Pending animations therefore
do not suppress the use attempt or replace these pushes with a reset.

Preserve the actual moduli and strict thresholds, rather than replacing
both paths with one generic percentage helper. The shifted finite native
random stream also means these modulo tests are not assertions of perfectly
uniform mathematical probabilities. The base requests animation groups;
their trajectory/frame contents remain separate resource work.

### Three concrete colors

All three variants share **185/187 primary pointers** and **all 12 Host
pointers** with Sprite_Fthr. Their only local primary entries are the
deleting wrapper and extra initializer at `+0x2e4`; even use, foley and
resource initialization are inherited.

| Class | Installed toy | Initial adjective 6 |
|---|---|---|
| `Sprite_Fthr_B1` | Blue Feather | 5 |
| `Sprite_Fthr_P1` | Purple Feather | 1 |
| `Sprite_Fthr_R1` | Red Feather | 2 |

Each extra initializer begins at module VA `0x10001110`; their bodies
differ only in the immediate assigning adjective 6. A false boolean
returns without assignments or random draws. For true, they set
adjective 2=75, adjective 6 as above and adjective 7=10, then draw:

1. Adjective 8: `10 + ((rand() >> 2) % 11)`.
2. Adjective 9: `30 + ((rand() >> 2) % 11)`.
3. Adjective 10: `90 + ((rand() >> 2) % 5)`.

No color-specific update or use override changes the engine behavior above.

## Bugs

- [Seed plants request animation groups missing from the original artwork](bugs/original/seed-plants-request-missing-animation-groups.md) (original game): Seed plants ask for animation groups their artwork lacks, so those transitions are skipped.
- [A pet that lets go of a spray bottle sprays it](bugs/original/a-pet-that-lets-go-of-a-spray-bottle-sprays-it.md) (original game): A bottle that a pet lets go of sprays, and the covered pets are punished.
