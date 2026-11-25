# Sprite bases: stools, balls, baskets, presents and food

[Documentation](../../README.md) | [World](README.md)

Traced engine bases `Sprite_Stol`, `Sprite_Ball`, `Sprite_Bask`, `Sprite_Pres`, `Sprite_Bowl`, `Sprite_Food`, `Sprite_Crum`, `Sprite_Milk` and `Sprite_Bone`, with the routine addresses for each behaviour.

## Traced engine base: `Sprite_Stol`

The executable's `Sprite_Stol : ToySprite` owns the stool lifecycle:

| Export | Address | Dispatch |
|---|---|---|
| Constructor, ordinal 3447 | `0x4a3fa0` | Nonvirtual |
| `AddInHostExtraCode`, ordinal 3446 | `0x4a4150` | Primary `+0x1fc` |
| `RemInHostExtraCode`, ordinal 3445 | `0x4a4270` | Primary `+0x200` |
| `RunUpdate`, ordinal 3444 | `0x4a45b0` | Secondary `Host` table `+0x8`, object offset `0x3430` |

Primary table `0x5b3fd8` has a 188-pointer prefix, versus its parent's 187.
Differences occur at `+0`, `+0x1fc`, `+0x200` and added slot `+0x2ec`.
The last points to `0x594306`, an import thunk to `MSVCRT.dll!_purecall`:
it is an abstract extension point, **not an untraced stool implementation**.
The `Host` table is `0x5b3fa4`; looking only at the primary table misses the update.

Deletion wrapper `0x4a4090` calls the unexported body `0x4a40c0`, then tears down
the virtual `XSmartObject` at root `+0x3c78`, and conditionally releases memory.
The body installs the `ToySprite` primary table `0x5ab954`, deletes a non-null
object at `+0x3c60` through that object's slot zero with argument 1, clears
the pointer, and calls `AlpoSprite::~AlpoSprite` at `0x4a6bf0`.
That field is distinct from the stool's two ledge pointers; this trace does not
replace the separate host-removal protocol below.

Verified engine operations:

- Insertion calls the parent and dynamically casts `Host` to `Area`. When that
  succeeds, it constructs two `Ledge` objects with boolean arguments `(false,
  false)` and `(false, true)`, stores them at root offsets `+0x3c68/+0x3c6c`,
  and registers both with `Area::AddLedge` (`0x4ae2e0`). Initial bounds are the
  one-by-one bottom-right rectangle of the shell rectangle.
- Removal calls the parent, performs the same cast, then removes and deletes
  the ledges and clears their pointers. Cleanup is gated on a non-null first
  ledge and successful cast; a failed gate does not clear the pointers.
- Update first calls `ToySprite::RunUpdate` (`0x58bd00`). For `RestingA`, it
  calls unexported helper `0x4a4420`, obtains the rectangle through primary
  `+0x28`, and passes it to the subclass's `+0x2ec`. The first ledge receives
  that result; the second receives it inset by another 15 on each horizontal
  side. Both updates use `Ledge::SetBounds` (`0x4c6cc0`).
- Outside `RestingA`, both ledges return to the shell's one-by-one bottom-right
  rectangle. On leaving the previously active state, update calls unexported
  helper `0x4a4310` and clears the active byte at root `+0x3c70`.
- The two unexported helpers enumerate objects through a shared engine routine.
  `0x4a4420` maintains links/flags associated with objects using either ledge;
  `0x4a4310` invokes primary slot `+0x2c0` with argument 1 on objects whose
  `+0x367c` field equals either ledge. Complete field semantics and downstream
  callbacks remain to be recovered; they are not replaced by a guessed simulation.

The concrete variants confirm the inherited-behavior model:

| Module | Class | Primary slots resolving to the engine base |
|---|---|---:|
| `Resource\Toyz\Short Stool.toy` | `Sprite_Stol_S1` | 185 / 188 |
| `Resource\Toyz\Tall Stool.toy` | `Sprite_Stol_T1` | 185 / 188 |

Both have primary table `0x10002490` in their respective modules. Resolving each
`FF 25` import thunk through its DLL and executable ordinal leaves only local
slots `+0`, `+0x2e4` and `+0x2ec`. Their secondary `Host::RunUpdate` dispatch
also resolves directly to the engine's `0x4a45b0`.
Both geometry implementations at module-local `0x10001330` transform
`(left, top, right, bottom)` into `(left + 5, top, right - 5, top + 12)`.
The class-specific initialization remains local, while most behavior is inherited.

These findings are checksum-pinned and regression-tested. They are research
evidence, not yet a live browser stool/ledge lifecycle.

## Traced engine base: `Sprite_Ball`

`Sprite_Ball : ToySprite` has 187 primary slots. Only its deletion wrapper differs
from `ToySprite`; the class-specific update is again in secondary `Host` dispatch.
Constructor ordinal 704 is `0x492c10`; update ordinal 5966 is `0x492e80`,
at `Host` table `0x5ab5cc`, slot `+0x8`, object offset `0x3430`.
This base primarily selects animation and foley events; its update calls
`AlpoSprite::RunUpdate` (`0x4a7670`), not `ToySprite::RunUpdate`.

After constructing `ToySprite`, the constructor sets the inherited `Baskable`,
`Caseable`, `Holeable` and `Presable` flags to true. Their getter bodies identify
root offsets `+0x365c`, `+0x365d`, `+0x365e` and `+0x3660`.
It sets `GetGrabCurs`'s field `+0x366c` to numeric cursor value **5**, and the
class's byte at `+0x3c68` to **1**. That last byte acts as a latch in the
pending-animation branch; no original source-level name is asserted.

The finite-value update flow, after the shared `AlpoSprite` update:

1. If primary `GetGrabbing()` (`+0x21c`) returns non-null, skip the ball-specific
   decisions and finish with `UpdateFilmstripAndRect`.
2. If speed is **strictly greater than 3** and `GetBounced()` (`+0x1d8`) is true,
   call `Petz5Filmstrip::Reset(false)`. The subsequent queue test observes that
   reset, rather than the previous queue state.
3. If no queued frames remain, only select a new group when speed is
   **strictly positive**, root `+0x3b64` is non-null and its `Host`-to-`Area`
   dynamic cast succeeds. Choose the group below, then dispatch
   `PlayFoleySound(5, -1)` through primary `+0x2a8`. The numeric sound/flavor
   values are verified; no guessed sound name or asset is substituted.
4. If frames remain and speed is zero with the latch already zero, reset
   the filmstrip with `false`. Otherwise clear the latch. A newly constructed
   ball therefore does not immediately discard a pending queue on its first
   zero-speed visit to this branch. The no-pending-frames branch does not
   clear the latch.
5. Every normal exit dispatches primary `UpdateFilmstripAndRect` (`+0x1f8`)
   exactly once, including the skipped/idle paths.

`GetSpeed` reads root `+0x3bd0`; `GetAngle` reads `+0x3bd8`.
`GetVelocity` computes `(speed * cos(angle), speed * sin(angle))`, establishing
radian heading. Initializer `0x492b30` copies the binary64 pi constant at
`0x5ab590` into `0x669760`; the direction tests multiply it by `+0.5/-0.5`.

| Finite heading | `0 < speed <= 5` | `speed > 5` |
|---|---|---|
| `angle > pi/2` | `UsedA` | `UsedB` |
| `0 < angle <= pi/2` | `UsedC` | `UsedD` |
| `-pi/2 < angle <= 0` | `UsedE` | `UsedF` |
| `angle <= -pi/2` | `UsedG` | `UsedH` |

Exactly **5** uses the slower group; exactly **3** does not trigger the bounce
reset. Zero heading belongs to `UsedE/F`, positive pi/2 to `UsedC/D`, and
negative pi/2 to `UsedG/H`. The original has four ordered, independent tests,
not angle rounding or a normalized quadrant lookup. This table is deliberately
limited to finite values; it is not a substitute for the x87 unordered cases.

The filmstrip queue interpretation is independently traced:
`filmstrip +0x114` points to state with append count `+0x90`, consumed cursor
`+0x98`, and frame array `+0x9c`. `PushGroup` appends frame indices and increases
the count; `Update` reads/increments the cursor (with a separate marker path).
`Reset(false)` at `0x435b00` clears both counters and stores false at filmstrip
`+0x118`; it does **not** assign the displayed-frame field at `+0x112`.
Treating this as an unconditional jump to frame zero would change behavior.

Ten installed classes directly derive from this base, but their update behavior
is not uniform:

| Variants | Primary slots inherited from `Sprite_Ball` | Update evidence |
|---|---:|---|
| Circus `C1/C2`, Rubber Duo `D1`, Hair `H1`, Jingle `J1`, Rubber Star `S1`, Soccer `S2`, Tennis `T1` | 184 / 187 | Secondary update imports `Sprite_Ball::RunUpdate` directly. Local primary slots are deletion, foley `+0x2a8`, and initialization `+0x2e4`. |
| Beach `B2` | 183 / 187 | Local update `0x100013f0` begins with `AlpoSprite::RunUpdate`; an additional local primary slot is `+0x19c`. |
| Yarn `Y1` | 183 / 187 | Local update `0x10001460` calls `Sprite_Ball::RunUpdate` at `0x10001487`, then continues its own work. Local primary slots are deletion, `+0x74`, removal `+0x200`, and initialization. |

Local addresses are qualified by `Beach Ball.toy` and `Yarn Ball.toy`,
respectively. Those two overrides need their own complete traces; the engine
decision table must not be applied indiscriminately to every ball-named toy.
In particular, Auto-Rolling Ball derives from `ToySprite3D`, not this class.

Constructor fields, update bytes, strict thresholds, group names, queue
operations and all ten subclasses' dispatch differences are regression-tested.
This is a native behavior specification, not yet browser toy playback.

## Traced engine base: `Sprite_Bask`

`Sprite_Bask` derives directly from `ToySprite`, not from a DLL basket variant.
Its primary table `0x5abcd0` has 189 executable pointers, versus its parent's
187. Fourteen positions differ or are added, including deletion and compiler
folded constant-return methods. The secondary `Host` table is `0x5abc9c`,
at root object offset `0x3430`.

| Engine method | Address | Dispatch |
|---|---|---|
| `GetDropTest` | `0x493450` | Primary `+0x1a4` |
| `FixRects` | `0x493730` | Primary `+0x1ac` |
| `PutStuffInShelf` | `0x493560` | Primary `+0x1cc` |
| `GetInBasketPoint` / `GetCenterLipPoint` | `0x4932c0` / `0x4932f0` | Primary `+0x248` / `+0x24c` |
| `InitToyHostStuff` | `0x4933e0` | Primary `+0x2e8` |
| `GetCleanUpOrder` / `SetRects` | `0x4932b0` / `0x4939c0` | Added primary `+0x2ec` / `+0x2f0` |
| `Draw` | `0x493ac0` | Primary `+0x74` |
| `RunUpdate` / `MoveAlpoInside` | `0x493400` / `0x493530` | Secondary `Host` `+0x8` / `+0x14` |
| `AddAlpoExtraCode` / `RemAlpoExtraCode` | `0x4936d0` / `0x493700` | Secondary `Host` `+0x28` / `+0x2c` |

The constructor sets `Caseable` true and initializes the four-DWORD basket
rectangle at root `+0x3c68` to zero. `InitToyHostStuff` calls
`Host::InitHost(3, false, 0)`. `GetCleanUpOrder` returns numeric value 2.
`GetMoreRoom`, `IsBasketLike` and `CanBeBasketLike` all return true through
shared body `0x4cfdb0`; address equality alone does not distinguish their
source-level slots from other folded true-return functions.

`Sprite_Pres` is another direct `ToySprite` subclass. It shares the initializer,
cleanup-order return and `CanBeBasketLike` body, but has different drop,
geometry and host-update methods. These shared addresses do **not** establish
inheritance from `Sprite_Bask` or equivalent container behavior.

### Drop eligibility and child placement

`GetDropTest(candidate)` first checks the candidate's point returned through
slot `+0x34`. If that is outside, it checks the shell-global point at `+0x2f8`
instead. Both use signed, **half-open** rectangle membership:
`left <= x < right` and `top <= y < bottom`. The shell point's role is recorded
by offset here, not promoted to a guessed source member name.

| Conditions | Native `EDrop` result |
|---|---:|
| Neither point is inside, or basket root `+0x3b64` is null/not an `Area` | 0 |
| A point is inside and containing-host cast succeeds, but candidate `GetBaskable()` or basket `GetMoreRoom()` is false | 1 |
| A point is inside, containing-host cast succeeds, and both virtual eligibility checks are true | 2 |

The native enum numbers are preserved; their original enumerator names are not
asserted. Eligibility still dispatches `GetMoreRoom` virtually even though this
base returns true. Right/bottom-edge equality is outside, not a successful drop.

`GetInBasketPoint` returns the basket's slot-`+0x34` point plus `(0, 50)`;
`GetCenterLipPoint` adds `(0, 35)`.
`MoveAlpoInside` first calls virtual `SetRects(child, true)` and **then**
`Host::MoveAlpoInside(child, previousHost)`, returning that result. The observed
ordering changes geometry before the host move is known to have succeeded.

`SetRects` copies the child's draw rectangle. When its boolean argument is true,
it applies these five translations in order, preserving width/height:

1. Shift right if child left is less than basket left + 20.
2. Shift left if child right is greater than basket right - 20.
3. Shift up if child top is greater than basket bottom - 20.
4. Shift down if child top is less than basket top.
5. Shift up if child bottom is greater than basket bottom + 10.

It then calls the child's `SetDrawRect`. Finally, in **both** boolean branches,
it replaces the copied rectangle's bottom with basket bottom and passes that
to `SetGrabRect`. This is neither clipping nor a generic clamp: an oversized
child can violate an earlier constraint after a later translation, and there
is no final normalization or second pass.

`FixRects` rebuilds the basket rectangle when moved or explicitly requested.
It starts with the draw rectangle. When the containing `Host` casts to an
`AlpoSprite`, bottom becomes top, giving zero height. Otherwise it adds **55**
to top and sets bottom another **40** below that. It also propagates movement
to enumerated children under its moved/backing-state gates, calls `SetRects`
for children passing `GetIsAlpo`, and propagates dirty rectangles/regions.
When the containing host casts to `Area`, root `+0x3bb0` is set from the draw
rectangle with bottom replaced by basket top; otherwise that rectangle is zeroed.
The unexported backing-point helper `0x439320` and every inherited dirty-region
side effect are not fully characterized by this slice.

### Host update, storage and removal

- Update calls `AlpoSprite::RunUpdate`. If `GetGrabbing`'s root field `+0x3c38`
  is non-null and the filmstrip queue is exhausted, it queues `GrabbedA`.
  Every normal path ends with one `UpdateFilmstripAndRect` dispatch.
- Addition adds the child's DWORD at `+0x138` to the basket's DWORD at the same
  root offset; removal subtracts it. Both then call shared `AlpoSprite` callback
  body `0x4a7e00`. This is not a count increment/decrement and is not asserted
  to be weight without further field evidence.
- `PutStuffInShelf` is gated by root byte `+0x3438`. It obtains a host list,
  checks each child's `GetCaseable`, and attempts a virtual move into the
  global `Sprite_Case`, supplying the basket as previous host. Non-caseable
  children and failed moves fall back to `Oberon::MoveAlpoToHere(child, -1)`.
  The gate's source-level field name remains unresolved.
- `RemInHostExtraCode` at `0x4a07b0` is also exported for `Sprite_PLid`,
  `Sprite_Pill` and `Sprite_Post`. When root `+0x3c38` is non-null and the host
  being left is the global case's `Host`, it calls `Reset(false)`, queues
  `TakeOutA` then `GrabbedA`, and clears root byte `+0x3666`. It always follows
  with `ToySprite::RemInHostExtraCode`. Shared machine code is recorded as
  shared behavior, not invented inheritance between these classes.

### Drawing and concrete subclasses

`Draw` calls `AlpoSprite::Draw`, enumerates host contents, then invokes each
child's `DrawStacked(drawPort, 0)`. It performs an additional filmstrip image
draw only when the current label's comment index is greater than the
`TakeOutA` comment index (a signed short comparison, not a string comparison).
That pass uses current frame plus the current group's `GetCommentCount`,
adjusts the rectangle through `MoveFrameRect`, then calls `DrawFilmstripImage`
with numeric final argument **253**. Palette meaning, malformed/missing group
behavior and the full shared drawing pipeline remain outside this trace.

| Concrete class / module | Primary slots inherited | Local primary slots |
|---|---:|---|
| `Sprite_Bask_X1` / `Wicker Basket.toy` | 186 / 189 | Deletion, foley `+0x2a8`, initialization `+0x2e4` |
| `Sprite_Bask_N1` / `Nest Bed.toy` | 184 / 189 | Deletion, `+0x40`, foley `+0x2a8`, `+0x2e0`, initialization `+0x2e4` |

Both modules reside under `Resource\Toyz`. After import-ordinal resolution,
both inherit the engine's four basket-specific `Host` methods, drop test,
rectangle methods and draw implementation. Their local initialization, sound
and Nest Bed-specific overrides still need separate traces.

Regression tests pin the native branch bytes, method bodies, helper calls,
half-open comparisons, ordered rectangle corrections and both DLL inheritance
maps. These are read-only native-evidence tests, not live browser basket tests.

## Traced engine base: `Sprite_Pres`

The present is a separate direct `ToySprite` subclass. Its primary table is
`0x5b2768`; its `Host` table is `0x5b2734`, at object offset `0x3430`.
The trace covers lid-driven state, eligibility, clicks, use, filling, geometry,
drawing and storage. The present's geometry and drawing rules are traced
separately, not substituted with the basket implementations.

### Lid-driven state, not remaining capacity

Root DWORD `+0x353c` is `Host +0x10c`. `Host::InitHost` writes its `EOpen`
argument there; the shared `InitToyHostStuff` initializes it to **3**.
The following operations establish the present's practical lid-closed/open
behavior, without asserting the original enum enumerator names:

| Operation | Native condition/effect |
|---|---|
| `GetMoreRoom`, `0x4a0bd0` | True only when state is **exactly 3**; it does not count contents. |
| `IsBasketLike`, `0x4a0be0` | True when state is **nonzero** and containing-host root `+0x3b64` casts to `Area`. |
| Add lid-like object, `0x4a1270` | When child `GetAdjValue(2) == 25`, write state **0**, queue `RestingA`, update filmstrip/rectangle. |
| Remove lid-like object, `0x4a1310` | For that same adjective test, write state **3**, queue `RestingB`, update filmstrip/rectangle, dispatch foley `(10, -1)`. |

Thus a hypothetical state 1 or 2 passes the nonzero basket-like test in an
`Area`, but fails capacity. These predicates must not be merged into one boolean.
The installed lid initializer independently writes adjective `(2, 25)`; the
present initializer writes `(2, 24)`. The engine uses the adjective value,
**not** an RTTI cast to the lid class, to recognize the state-changing object.

On a state change, when the window pointer supplied by helper `0x478410` is
non-null, the callbacks post `PostMessageA(window, 0x85d, 0x84a50000, 0)`.
The state write, animation enqueue and update still occur when already in the
target state; it is the notification that is conditional on a change.
Both callbacks then add/subtract the child's root `+0x138` integer from the
present's corresponding integer and call the shared `AlpoSprite` membership
callback. Ordinary contents take only this latter path.

### Drop, movement and click routing

`GetDropTest` (`0x4a0f70`) has the basket's signed half-open point checks,
shell-point fallback and containing-`Area` gate. A byte-for-byte comparison
after relocating its two direct calls leaves one semantic change: candidate
slot **`+0x154` (`GetPresable`)**, instead of basket slot `+0x140`
(`GetBaskable`). The subsequent `GetMoreRoom` dispatch resolves to the present's
exact-state-3 predicate.
Results remain numeric `EDrop` **0** for geometry/host rejection, **1** for
failed candidate/capacity eligibility, and **2** when all tests pass.

`MoveAlpoInside` (`0x4a1050`) first calls `SetRects(child, true)` and marks the
child's draw rectangle and region dirty on the present. If a previous-host
argument is non-null, it dispatches foley **9** for adjective `(2, 25)`, otherwise
**11**, with flavor `-1`. Only then does it call `Host::MoveAlpoInside` and
return its result. Geometry, dirty propagation and sound can precede a failed
move; this trace does not add rollback behavior.

`RunClicks` (`0x4a0db0`, `Host +0`) enumerates contents only in state 0.
It calls each child whose adjective `(2, 25)` matches through that child's
`Host` slot zero. Afterwards, including when there is no lid or state is
nonzero, it calls `AlpoSprite::RunClicks`. Lid forwarding is not a replacement
for the shared click handler.

The grabbed/dropped wrappers ignore the supplied animation-name arguments and
choose names from state before delegating to `ToySprite`:

| Wrapper | State 0 | Any nonzero state |
|---|---|---|
| `RunClicksGrabbed`, `0x4a0f20` | `GrabbedA` | `GrabbedB` |
| `RunClicksDropped`, `0x4a0f40` | `DroppedA`, then `RestingA` arguments | `DroppedB`, then `RestingB` arguments |

### Update and use ordering

`RunUpdate` (`0x4a0ea0`, `Host +0x8`) calls `AlpoSprite::RunUpdate`, then:

1. Require state 0.
2. Call virtual `percentChance(2)`; require success.
3. Require an exhausted filmstrip queue.
4. Require virtual `GetContainsPet()` to be true.
5. Queue `UsedA`.

Every normal path finishes with one `UpdateFilmstripAndRect` dispatch.
The probability call occurs **before** queue and pet checks: moving it after
those checks could alter shared RNG consumption.

`SetUsed` (`0x4a18f0`) is different. With a filmstrip present, it queues
`UsedA`/`RestingA` for state 0 or `UsedB`/`RestingB` for nonzero state, but only
when the queue is exhausted. It dispatches foley `(1, -1)` even if frames were
already pending. Without a filmstrip, a non-null actor argument instead invokes
`SetGrabbing(null, actor)`; a null actor does nothing. These paths must not be
collapsed into the periodic update behavior.

### Present-specific rectangle rules

The constructor makes the present `Caseable`, sets root DWORD `+0x3674` to 25,
and zeroes the four-DWORD rectangle at `+0x3c68`. That rectangle is rebuilt by
`FixRects` (`0x4a14b0`) when moved or explicitly forced. Starting from the
present's draw rectangle `(L, T, R, B)`, its resulting bounds are:

| Containing host / state | Present bounds at `+0x3c68` |
|---|---|
| Host casts to `AlpoSprite`, regardless of state | `(L, T, R, T + 10)` |
| Other/null host, state 0 | `(L, T - 10, R, T + 45)` |
| Other/null host, any nonzero state | `(L, T - 10, R, T + 30)` |

The nested-host case is a **10-unit-high band**, not the basket's zero-height
rectangle. The ordinary state-0 and nonzero bands are respectively 55 and 40
units high; their bottoms are computed from the **original** draw top before
top is decreased by 10.

Like the basket, `FixRects` propagates moved-point differences through the
enumerated children under moved/backing-state gates, uses virtual `SetRects`
for children passing `GetIsAlpo`, and propagates dirty rectangles/regions.
At the end it always copies the present's draw rectangle into root `+0x3bb0`,
then replaces that rectangle's **top** with the container-band bottom. Unlike
the basket, this final operation has no containing-`Area` requirement and does
not zero the rectangle when outside an `Area`.

`SetRects(child, adjust)` (`0x4a1730`) has three distinct paths:

1. **Nested in an `AlpoSprite`:** call `child.SetGrabRect` with the entire
   container band and return. It does not query/change the child's draw
   rectangle, test the child's lid adjective, or consult `adjust`.
2. **Not nested, `adjust` false:** keep the child's draw rectangle unchanged.
   Copy it, replace bottom with the container-band bottom, and set the child's
   grab rectangle.
3. **Not nested, `adjust` true:** copy the child's draw rectangle. If
   `GetAdjValue(2) == 25`, translate it so its top-left matches the present's
   **draw-rectangle** top-left, preserving its own width and height. Otherwise,
   perform the ordered corrections below. Set the child's draw rectangle,
   then set a grab rectangle using the same copy with bottom replaced by the
   container-band bottom.

Ordinary-child corrections translate the whole rectangle in this order:

| Step | Condition | Translation target |
|---:|---|---|
| 1 | Child left `<` band left + 10 | Left = band left + 10 |
| 2 | Child right `>` band right - 10 | Right = band right - 10 |
| 3 | Child top `>` band bottom - 20 | Top = band bottom - 20 |
| 4 | Child top `<` band top - 5 | Top = band top - 5 |
| 5 | Child bottom `>` present **draw** bottom - 10 | Bottom = draw bottom - 10 |

These are signed integer comparisons with equality left unchanged. Step 5
uses a different rectangle from steps 1-4. This is not clipping or resizing,
and there is no final normalization: later corrections for oversized children
can violate earlier limits. A shared generic basket clamp would lose the
nested-host shortcut, lid alignment, different margins and mixed rectangle
sources.

The anchor getters differ too: `GetInBasketPoint` adds `(0, 20)` to the
present's point; `GetCenterLipPoint` returns that point unchanged. The basket's
corresponding offsets are `(0, 50)` and `(0, 35)`.

### State-dependent drawing and away frame

`Draw` (`0x4a19d0`) always starts with `AlpoSprite::Draw`. In state 0 it skips
the remainder of this override's contents/foreground work. In any nonzero
state it enumerates contents and invokes each child's
`DrawStacked(drawPort, 0)`.

The subsequent foreground pass requires the current label's comment index to
be **strictly greater** than the `TakeOutB` index, using a signed-short
comparison. Equality skips the pass. This differs from the basket's
`TakeOutA` boundary. It computes the additional frame from current frame plus
the current group's `GetCommentCount`, calls `MoveFrameRect`, then calls
`DrawFilmstripImage` with numeric final argument **253**. These are concrete
calls and ordering, not a claim that all shared drawing or palette semantics
have been reconstructed.

`MoveAwayFrameTo` (`0x4a1980`) selects `AwayA` for state 0 and `AwayB` for
nonzero state. It looks that group up in the **away filmstrip** at root
`+0x3c60`, adds the requested frame offset, and delegates through primary
`+0x2d0` to `ToySprite::MoreAwayFrameTo` (`0x4ebc20`), forwarding the rectangle
and point references. It is not a change to the live filmstrip's current frame.
Missing-group and frame-range behavior still belongs to the shared filmstrip
helpers; this trace does not add fallback frames.

### Shelving and leaving the case

`PutStuffInShelf` (`0x4a10e0`) uses the basket's host-list and case/`Oberon`
move pattern, but first skips every child whose adjective `(2, 25)` matches.
Those lid-tagged children are neither moved to the case nor sent through the
fallback; they remain with the present. The root `+0x3438` byte still gates the
whole operation.

`RemInHostExtraCode` (`0x4a13c0`) retains the grabbing/previous-global-case gate
for resetting the filmstrip, but chooses sequences by state:

| State | After `Reset(false)` | Arguments passed to the parent removal method |
|---|---|---|
| 0 | Queue `TakeOutA`, then `GrabbedA` | `GrabbedA`, `RestingA` |
| Nonzero | Queue `TakeOutB`, then `GrabbedB` | `GrabbedB`, `RestingB` |

The gated path also clears root byte `+0x3666`. The call to
`ToySprite::RemInHostExtraCode` happens on **all** paths, using the selected
arguments rather than forwarding the caller's supplied animation names.

### Engine fill and the Surprise DLL

Primary added slot `+0x2f4` is `_purecall` in `Sprite_Pres`: the concrete class
must supply the object factory. `RealFillOnce` (`0x4a0d40`, `Host +0x1c`) does
nothing when its second, boolean argument is true. Otherwise it:

- Calls the factory and stops if it returns null.
- Calls the returned toy's `InitToy(true, null)`.
- Sets its point to the present's point plus `(0, -50)`.
- Calls the present's virtual `Host::MoveAlpoInside(toy, null)`.

The first `ERunMode` argument is not consulted by this engine body.
The semantics of the boolean at every caller are not established here.

`Resource\Toyz\Surprise.toy` contains both `Sprite_Pres_W1 : Sprite_Pres` and
`Sprite_PLid_W1 : Sprite_PLid`. Its checksum is
`f9a3097ae4f4747ca0bb1c30559f6a35ab7d679332f08921b3c918cf07d2b426`.
Its selector mapping is verified through `GetSprite`, not inferred from names:

| Selector | Concrete class | Primary table |
|---:|---|---|
| 0 | `Sprite_Pres_W1` | `0x10005038` |
| 1 | `Sprite_PLid_W1` | `0x10004ce0` |
| 2 | `Sprite_Bubl_B1 : ToySprite` | `0x10004980` |

The local factory at `0x10002910` requests selector **1** through
`XDownload::DLLNew(2, "\\Resource\\Toyz\\Surprise.toy", 1)`, then casts the
result from `XDownload` to `ToySprite`. That is the engine fill's lid.

The DLL also overrides `RealFillOnce` at `0x10002480`. When the boolean is false,
it first requests selector **2**, initializes it, positions it 50 units above
the present and attempts to move it inside. It then calls the engine fill with
the original arguments, even if its first factory/cast returned null.
The order is therefore **content attempt, then lid attempt**, not two
independent objects or one all-or-nothing operation.

`Sprite_Pres_W1` inherits **186/190** primary slots; local slots are deletion,
foley, initialization and the `+0x2f4` factory. Its only changed `Host` slot is
`RealFillOnce`. `Sprite_PLid_W1` inherits **184/188** primary slots and all
12 `Host` slots; its local slots are deletion, foley, `+0x2e0` and initialization.
The engine owns the present's state/drop/click/update transitions; the DLL adds
concrete creation and content filling.

Native-evidence tests pin these state predicates, callback ordering, shared
drop-test structure, nested/lid/ordinary geometry branches, ordered corrections,
draw/away-frame dispatch, storage rules, animation names, default fill and the
Surprise factory/inheritance maps. Shared helper internals, persistence,
every lid interaction and browser simulation remain separate work.

## Traced engine base: `Sprite_Bowl`

`Sprite_Bowl : ToySprite` supplies the common eating/refill machinery for food
bowls, water bowls, leftovers and two plant classes. Its primary table is
`0x5ac7a8` with 191 executable pointers. Secondary `Host` table `0x5ac774`
dispatches `RunAlways` at `+0x4` and `RunUpdate` at `+0x8`; the subobject offset
is again `0x3430`.

### Quantity, depletion stages and medication

These names describe observed roles, not recovered source member names:

| Root offset | Role | Base constructor value |
|---|---|---:|
| `+0x3c68` | Number of depletion stages, `N` | 0 |
| `+0x3c6c` | Quantity returned by `GetEatenSize`, `Q` | 100 |
| `+0x3c70` | Animation/depletion stage, `S` | 0 |
| `+0x3c74` | Refill-enabled byte | false |
| `+0x3c78` | Remaining rushed refill steps | 0 |
| `+0x3c7c` | Refill countdown | One normal-delay RNG draw |
| `+0x3c80` | Per-`Eat` decrement; returned by `GetFullyEatenSize` | 3 |
| `+0x3c84` | Medication byte | false |

The constructor also sets `Baskable`, `Caseable`, `Holeable` and `Presable`
true, and numeric grab cursor 5.

`IncrementSize(delta)` (`0x494920`) stores `min(Q + delta, 100)`, using native
signed integer arithmetic. It has **no lower clamp** and does not recompute
`S`. The quantity and animation stage therefore cannot be collapsed into one
derived runtime field.

`Eat()` (`0x494db0`) behaves as follows for valid installed stage counts:

- When `N != 0`, set `Q = max(Q - decrement, 0)`. If `Q == 0`, set `S = N`;
  otherwise set `S = N - trunc(Q / trunc(100 / N)) - 1`.
  Return true exactly when the resulting quantity is zero.
- When `N == 0`, leave quantity/stage unchanged and return false.
- **In both cases**, draw a new countdown using the current rush setting.
  If the animation queue is exhausted, queue `Used[S]`.

Both divisions are integer divisions; replacing them with a floating-point
percentage can move stage boundaries. Repeated eating while already empty still
draws a timer and returns true when `N != 0`. Medication get/set methods simply
read/write their byte; the traced `Eat` body does not clear it or branch on it.

### Countdown and rushed refill

The original `MSVCRT.dll!rand` result is shifted right by two **before** modulo:

| Mode | Delay formula | Range for the native nonnegative RNG |
|---|---|---|
| Normal | `1280 + ((rand() >> 2) % 160)` | 1280-1439 |
| Rush counter nonzero | `320 + ((rand() >> 2) % 80)` | 320-399 |

These are countdown units consumed by `RunAlways`, not established seconds.
The modulo mapping is preserved, not replaced with a uniform-range helper.

`RunAlways` (`0x494a50`) calls `AlpoSprite::RunAlways` first. If `GetGrabbing`
is non-null, it skips the bowl-specific countdown and refill work. Otherwise
it decrements the countdown with a zero floor, even when refill is disabled.
It refills only when all four gates pass: `N != 0`, `S != 0`, refill enabled,
and countdown zero.

A refill event decrements `S` with a zero floor and sets
`Q = trunc(100 * (N - S) / N)`. It draws the next timer using the **old** rush
counter, then decrements that counter with a zero floor. A final rushed step
therefore still schedules a rushed delay before clearing the counter.
If the containing host exists with `EOpen` value 3, it queues `Used[S]`
without a queue-exhaustion test. It then calls `SetDirty(true)`.

`SetRush(requested)` (`0x494ce0`) does nothing and returns 0 when refill is
disabled. Otherwise it optionally queues `Used[S]` when idle, sets the rush
counter to `min(S, requested)`, draws a delay for the resulting mode, and keeps
the smaller of that delay and the current countdown. It returns the stored
counter. There is no lower clamp on `requested`, and the RNG draw is not skipped
just because the current countdown is already shorter.

### Animation, host entry and drawing

Four tables each hold six group names, indexed directly by `S`:
`GrabbedA..F`, `DroppedA..F`, `RestingA..F`, and `UsedA..F`.

- Grabbed/dropped wrappers delegate to `ToySprite` with the indexed names.
  Host removal likewise selects indexed grabbed/resting names.
- `SetUsed` queues `Used[S]` then `Resting[S]` only when the queue is exhausted,
  but dispatches foley `(1, -1)` whether or not frames are pending.
- `RunUpdate` calls `AlpoSprite::RunUpdate`. With an exhausted queue and a
  non-null `GetGrabbing`, it queues `Grabbed[S]` if that pointer equals the
  global cursor sprite or root DWORD `+0x3320` is nonzero. It finishes with
  `UpdateFilmstripAndRect`. The `+0x3320` field's source meaning is unresolved.
- On host insertion, if the host casts to `AlpoSprite` and its adjective 0
  is 4 or 5, a bowl with refill disabled resets to `Q=100, S=0`.
  In that same host gate, bowl adjective 7 equal to 6 causes adjective 17 to
  be set to zero. The method then calls `ToySprite::AddInHostExtraCode`.
  These are numeric property checks, not inferred resource-name rules.

`Draw` (`0x494f60`) delegates to `AlpoSprite::Draw` for stack-draw values 0 or 1.
Value 2 instead attempts a `FrontA` image pass, requiring both a present
`FrontA` comment index (not -1) and current frame at or beyond the `RestingA`
index under signed-short comparison. It adjusts the rectangle with
`MoveFrameRect` and uses `DrawFilmstripImage` with final argument 253.
Other stack-draw values, including negatives, draw nothing in this override.

`GetEatOffset` (`0x4a2630`) returns
`(-trunc(clamp(input, -50, 50) / 4), -5)`. Division truncates toward zero,
including negative input; it is not a simple arithmetic right shift.

### Concrete bowl variants

| Variants | Inherited primary slots | Important differences |
|---|---:|---|
| Cat food `C1/C2`, dog food `D1/D2`, leftovers `T1`, water `W1/W2` | 188 / 191 | Local deletion, foley and initialization. Both periodic `Host` methods use the engine base. |
| Catnip `N1` | 185 / 191 | Also local host removal, eating offset and away-frame positioning. Engine periodic methods are retained. |
| Flowers `F1` | 187 / 191 | Local eating offset, away positioning and initialization; **both** periodic `Host` methods are local overrides. |

The five food/leftovers initializers set `N=5`. Catnip explicitly sets
`N=5`, refill enabled, and decrement **10**, rather than the base decrement 3.
The water initializer tails do not make the food initializer's stage-count
assignment. Do not apply the catnip refill defaults or the engine periodic
behavior indiscriminately to all bowl-derived classes; in particular, Flowers
requires its own update trace.

Tests pin consumption arithmetic, timer/RNG ordering, rush gates, animation
tables, host-entry checks, draw-layer branching, eating-offset rounding and all
nine DLL inheritance maps. Native valid-state preconditions are retained; these
tests do not claim general malformed-state safety or live browser feeding.

## Traced engine bases: `Sprite_Food` and `Sprite_Crum`

These are separate `ToySprite` descendants, not subclasses of `Sprite_Bowl`.
Their small engine-local interfaces illustrate why inherited behavior should
not be reimplemented independently for every concrete toy.

| Engine base | Primary table | Executable pointers | Changes from `ToySprite` |
|---|---|---:|---|
| `Sprite_Food` | `0x5af94c` | 189 | Deletion; added `GetNewCrum` at `+0x2ec`; added abstract factory at `+0x2f0`. |
| `Sprite_Crum` | `0x5af5f8` | 187 | Deletion; grabbed/dropped click wrappers at `+0x198/+0x19c`. |

Their `Host` tables are respectively `0x5af918` and `0x5af5c4`, at root offset
`0x3430`. Both dispatch `RunAlways` to `AlpoSprite::RunAlways` and `RunUpdate`
to the shared `ToySprite::RunUpdate` body, not the bowl periodic methods.

### Food creates a crumb; it does not implement bowl consumption

The food constructor (`0x49b1a0`) calls `ToySprite` construction and explicitly
sets `Baskable`, `Caseable`, `Holeable` and `Presable` true.

`GetNewCrum` (`0x49b330`, exported as returning `Sprite_Crum*`) performs this
ordered sequence:

1. Invoke the food's virtual factory at primary `+0x2f0`. The engine base
   points to an imported `_purecall` thunk, so a concrete factory is required.
2. If the factory returns null, return null immediately.
3. Invoke the result's `InitToy(true, null)` through `+0x2d8`.
4. Obtain the food's draw point through `+0x34`, **after** initialization.
5. Pass both coordinates unchanged to the result's `SetDrawPoint` at `+0x38`.
6. Return the factory result.

There is no direct quantity decrement, timer draw, position offset or food-state
write in this wrapper. Initialization and point setting remain virtual calls
with their own effects; this does not establish the complete placement or
feeding lifecycle.

### Crumb click groups use an index, not a proven depletion counter

The crumb constructor (`0x49afd0`) calls `ToySprite` construction and explicitly
sets `Holeable`, `SBoxable` and `TBoxable` true, and `Saveable` false.

The two engine click wrappers read root DWORD `+0x3c68`:

- `RunClicksGrabbed` (`0x49b160`) ignores its supplied group and delegates to
  `ToySprite::RunClicksGrabbed` with `Grabbed[index]`.
- `RunClicksDropped` (`0x49b180`) ignores both supplied groups and delegates to
  `ToySprite::RunClicksDropped` with `Dropped[index]`, then `Resting[index]`
  in argument order.

The respective six-entry tables at `0x645f0c`, `0x645f24`, and `0x645f3c`
contain suffixes A through F. These wrappers neither clamp nor change the
index. An equal field offset in another sprite does not establish an equal
meaning: this is not the bowl's stage-count field, nor evidence of a new crumb
`Eat`/refill override.

### Cheese supplies the installed concrete pair

The supplied inventory has one direct subclass of each base, both in
`Resource\Toyz\Cheese.toy`:

| Class | Inherited primary slots | Local primary differences |
|---|---:|---|
| `Sprite_Food_C1` | 186 / 189 | Deletion, `InitToyExtraCode`, abstract-factory implementation. |
| `Sprite_Crum_C1` | 184 / 187 | Deletion, `InitToyResources`, `InitToyExtraCode`. |

Both inherit all 12 corresponding engine `Host` pointers after import-thunk
resolution. The food retains the engine `GetNewCrum`; the crumb retains both
engine click wrappers.

The food's factory (`0x10001650`) calls
`XDownload::DLLNew(2, "\\Resource\\Toyz\\Cheese.toy", 1)`. The DLL's `GetSprite`
selector 1 branch calls the engine crumb constructor and installs the
`Sprite_Crum_C1` table. The callback then uses `__RTDynamicCast` from
`XDownload` to **`ToySprite`**, not a crumb-specific RTTI check. The factory
branch, rather than that cast alone, establishes which concrete class is made.

The crumb's `InitToyExtraCode` (`0x100011e0`) conditionally initializes adjective
values when its first boolean is true. Regardless of that boolean, it finishes
by drawing `MSVCRT.dll!rand` and storing `(rand() >> 2) % 2` in `+0x3c68`.
For the native nonnegative RNG this selects **A or B**, not all six groups.
Thus even the false-boolean initialization path consumes this draw and replaces
the index. Later writers/callers and the complete pet-feeding interaction remain
untraced; this initialization is not a depletion rule.

Tests pin both engine interfaces, constructor flags, the entire creation/click
wrappers, animation tables, concrete dispatch differences, factory selector and
cast identities, and random-index initialization. This is native research, not
new browser food or crumb gameplay.

## Traced engine base: `Sprite_Milk`

`Sprite_Milk : ToySprite3D` supplies bottle-specific rotation, holding and
attachment behavior. Its primary table `0x5b0e28` has 206 executable pointers.
Compared with `ToySprite3D`, it changes deletion, `GetFreeBallToAttachTo`
(`+0x2b0`), `GetGrabbedZ` (`+0x324`) and `GetRestingZ` (`+0x330`), and adds a
**non-const** `GetHoldPoint` at `+0x334`. Secondary `Host` table `0x5b0df4`
at root offset `0x3430` supplies the update override.

The constructor (`0x49d0d0`) calls `ToySprite3D` construction, explicitly sets
`Baskable`, `Caseable`, `Holeable` and `Presable` true, and sets grab cursor 5.
It also writes DWORD `+0x3c68 = 3`, DWORD `+0x3c6c = 1`, and byte
`+0x3c70 = true`. These are not assigned bowl-style quantity/stage meanings.

### Rotation and hold-point dispatch

`GetGrabbedZ` (`0x49d1c0`) returns 64. `GetRestingZ` (`0x49d1d0`) ignores its
boolean argument and invokes virtual `GetGrabbedZ`: it is not a second constant
return that can be substituted independently. The general 3D-toy update feeds
the resting X/Y/Z results to `ScriptSprite::SetXYZRotation`; **Z here is a
rotation component, not bottle height**. The value is retained in native units.

The non-const `GetHoldPoint` (`0x49d210`) has two paths:

- Root signed DWORD `+0x3310 > -1`: call
  `AlpoSprite::GetHoldPoint() const` directly and return that point.
- Root signed DWORD `+0x3310 <= -1`: call `XBallz::GetBallOffset` using the
  `XBallz*` at `+0x3080`, `BallState` at `+0x31b8`, the current virtual
  `GetDrawRect`, and **ball index 0**. Return the resulting two-coordinate point.

The second path is not limited to equality with -1. There is no explicit
null-pointer guard around the ball-system call in this method.
The inherited const `GetHoldPoint` slot at `+0x3c` still points to
`AlpoSprite::GetHoldPoint`; callers of that interface do not automatically
dispatch to the new milk method. The signed field's complete lifecycle remains
outside this trace.

### Attachment selection and update order

`GetFreeBallToAttachTo` (`0x49d270`) writes both integer output pointers on
every branch:

| Numeric `E3DToyAttach` argument | Second integer argument | First output | Second output |
|---|---|---:|---:|
| 1 | 2 | 1 | 64 |
| 1 | Anything except 2 | 2 | -64 |
| Anything except 1 | Any | 0 | 0 |

It does not scan the object for a free ball, delegate to the parent, or preserve
an output on the default branch. Enum labels and the second output's physical
interpretation are not inferred from the method name.

`RunUpdate` (`0x4a5b30`, `Host +0x8`) first calls `ToySprite3D::RunUpdate`,
then adjusts `this` from the `Host` subobject to the root and calls virtual
`RunUpdateTugging` at primary `+0x2ec`. The inherited target is `0x4ec930`.
There is no additional gate in the milk wrapper; any eligibility checks belong
to the called methods.

### Concrete Milk Bottle

`Sprite_Milk_X1` in `Resource\Toyz\Milk Bottle.toy` is the only installed direct
subclass. It inherits **203/206 primary pointers**; only deletion, foley and
`InitToyExtraCode` are local. All 12 engine `Host` pointers, including the milk
update, are inherited after import-thunk resolution.

Its initializer (`0x10001110`) calls virtual
`InitToyLnzAndScp("Milk", 0x3cb4, null)` **before** testing the first boolean.
The false path skips the subsequent fixed/random adjective setup, not LNZ
initialization. The setup contains seven direct `rand` calls, each shifted right
by two before modulo 11. This does not establish the RNG usage inside the LNZ
helper itself.

Tests pin constructor writes, rotation delegation and its consumer, both
hold-point paths and distinct virtual slots, every attachment branch, update
ordering, concrete inheritance, and the initializer's pre-gate LNZ call.
The shared tugging dispatcher and two-point alignment/placement helpers are
 traced in the [Tug Toy section](sprite-tugs.md#traced-engine-base-sprite_tugs).
The pet-facing rotation helpers and user-tug entry/cleanup are also traced
below. Remaining milk-specific foley details and the full feeding lifecycle
are separate work; no browser milk behavior is implemented here.

## Traced engine base: `Sprite_Bone`

`Sprite_Bone : ToySprite3D` uses primary table `0x5ac3e8` with 205 executable
pointers. Its four changed positions are deletion, attachment selection
(`+0x2b0`), resting X (`+0x328`) and resting Y (`+0x32c`).
X and Y share one compiled function. The exported bone `GetRestingZ` has the
**same address as the parent method** at `+0x330`; a declared export does not
necessarily introduce a changed pointer or distinct body.

The constructor (`0x494530`) calls `ToySprite3D` construction and explicitly
sets `Baskable`, `Caseable`, `Holeable` and `Presable` true. Its other explicit
state writes are DWORD `+0x3c68 = 2` and DWORD `+0x3c6c = 4`; these offsets
must not be interpreted using the unrelated bowl layout.

### Resting rotation and exact RNG consumption

Both `GetRestingX` and `GetRestingY` use `0x494620`:

- Boolean true: return 0 immediately, consuming **no RNG draws**.
- Boolean false: draw `r1 = rand()`, then independently draw `r2 = rand()`.
  Let `jitter = ((r2 >> 2) % 17) - 8`.
  If `(r1 >> 2) % 2` is nonzero, return `jitter`.
  Otherwise return `NormalizeAngleFunc(128 + jitter)`.

The second RNG draw occurs on either random branch. Separate X and Y calls
run this process independently; sharing a code address does not imply sharing
a sampled value. Preserve shift-before-modulo and draw order, rather than
substituting a generic uniform-angle distribution.

`NormalizeAngleFunc` (`0x490760`) preserves both -128 and **+128**. In the
half-turn branch, input 120 through 136 yields:

```text
120 121 122 123 124 125 126 127 128 -127 -126 -125 -124 -123 -122 -121 -120
```

In particular, this branch never returns -128. The existing browser angle
helper agrees with all 17 outcomes and both signed endpoints; this does not
constitute a browser implementation of the bone getters.

`GetRestingZ` (`0x494680`) ignores its boolean and always consumes one draw,
returning `((rand() >> 2) % 17) - 8`, or -8 through 8 for the native RNG.
This is also the parent `ToySprite3D::GetRestingZ` body. In the inherited
rotation-reset path, the calls are Z, then Y, then X, each with false, so these
three getter calls consume **five** draws in that order before
`SetXYZRotation`. The true-boolean X/Y shortcut must not be applied to Z.

### Attachment and periodic dispatch

`GetFreeBallToAttachTo` (`0x4946b0`) writes both outputs according to numeric
arguments:

| `E3DToyAttach` argument | Second integer argument | First output | Second output |
|---|---|---:|---:|
| 1 | 4 | 2 | 64 |
| 1 | Anything except 4 | 4 | -64 |
| Anything except 1 | Any | 3 | 0 |

The default first output is **3**, not milk's 0. This is a fixed decision
table, not a search for an unused attachment. Enum labels and the second
output's physical interpretation remain unassigned.

The engine `Host` table is `0x5ac3b4`, at root offset `0x3430`. Its update
entry calls `ToySprite3D::RunUpdate` directly (`0x4ec570`), not the milk
update-then-tugging wrapper. This does not prove that no other inherited path
can invoke tugging.

### Bone and Fish Bone

| Class / module | Inherited primary slots | Local differences | LNZ key |
|---|---:|---|---|
| `Sprite_Bone_X1` / `Bone.toy` | 202 / 205 | Deletion, foley, initialization. | `Bone` |
| `Sprite_Bone_F1` / `Fish Bone.toy` | 203 / 205 | Deletion and initialization; foley remains inherited. | `Bone_F1` |

Both modules are under `Resource\Toyz`; both inherit all 12 corresponding
engine `Host` pointers, plus the resting-rotation and attachment methods.
Their initializer bodies at module VA `0x10001110` are byte-identical, but the
string at module VA `0x10003064` differs. Each calls
`InitToyLnzAndScp(key, 0x3cb4, null)` before testing the first boolean for
subsequent adjective setup. Identical instruction bytes and preferred VAs
therefore do not imply identical resource selection.

Tests pin the constructor, shared method identities, all RNG branches and angle
normalization, attachment outputs, update dispatch, both inheritance maps and
the distinct initialization keys. Complete pet interaction and concrete foley
behavior remain separate work; no browser bone gameplay was added.

## Bugs

- [Deleting a Stool after moving it to Crib leaks its boundaries](bugs/original/stool-deleted-from-the-crib-leaks-its-boundaries.md) (original game): A Stool deleted after a move to the Crib leaks its two boundaries.
