# Native sprite inventory

[Docs index](README.md) | [Engine bases](data/sprites/engine-bases.tsv) | [Class table](data/sprites/classes.tsv) | [Full inventory](data/sprites/inventory.json)

This is an evidence-backed inventory of the **supplied Petz 5 installation**,
not an implementation of every sprite. The original executable contains 100
distinct `Sprite_` RTTI class names, but it is not the whole inventory:
toy, clothing and scene modules contain additional native classes.

**Research priority: the main executable's bases, then their DLL overrides.**
The general inheritance hierarchy supplies most shared behavior. The engine-base
index separates local evidence from inherited dispatch rather than treating every
DLL class as an independent implementation.

The exporter reads PE containers as bytes. It never loads a DLL, runs original
code, reads private saves, exports art/audio payloads, or modifies the installation.
Generated paths are relative to that installation, not machine-specific paths.

## Verified coverage

| Item | Count | What this establishes |
|---|---:|---|
| Native PE modules scanned | 400 | 1 executable, 7 DLLs, 157 toys, 187 clothing modules, 16 scenes, 16 cat breeds and 16 dog breeds. |
| Distinct `Sprite_` class names | 553 | Exact RTTI names, not names inferred from resource filenames. |
| Type-descriptor occurrences | 912 | Repeated base-class metadata remains associated with each owning module. |
| Classes with primary vtable/hierarchy evidence somewhere in the installation | 553 | Every discovered class has at least one recovered primary table; not every occurrence has a local table. |
| Primary vtables | 566 | Module-qualified addresses; some classes occur with tables in multiple modules. |
| Main-executable `Sprite_` bases | 100 | Primary executable-pointer comparisons against their immediate engine parents. |
| Secondary engine-base vtables | 305 | Non-construction tables, including dispatch through nonzero-offset subobjects. |
| Declared engine virtual exports | 386 | 334 direct slot-address matches; all other 52 are destructor bodies reached through verified deletion wrappers. |
| Declared engine nonvirtual exports | 95 | Includes constructors; not a complete list of nonvirtual helpers. |
| Primary deleting-destructor wrappers | 100 | Complete 41-byte compiler pattern verified; 52 bodies have named exports and 48 do not. |
| Resource metadata records | 9,291 | Container, kind, name, language, offset, size and SHA-256; no payload copies. |
| Classes with resource-name leads | 397 | Exact uppercase class suffix or suffix plus `_AWAY`; these are **leads**, not loader proofs. |
| Supplied workbook sprite columns | 184 | Original coordinates and duplicate/unknown labels retained. |
| Exact native-name matches among workbook columns | 172 | 171 distinct classes; `Sprite_Stol_S1` occurs twice. |
| Native classes without an exact workbook column | 382 | Class metadata exists, but the worksheet does not supply a matching property column. |

The scope is `Petz 5.exe` and PE files recursively under `Resource`.
It does not cover uninstalled/downloaded modules, other revisions, all C++
classes without the `Sprite_` prefix, or sprite instances created at runtime.
The count is not a count of unique toys or usable inventory objects.

### What the generated files contain

- [engine-bases.tsv](data/sprites/engine-bases.tsv): one row per main-executable
  `Sprite_` class, primary parent, changed/added primary pointer count, exported
  virtual/nonvirtual counts, secondary table count and exported member labels.
  The `destructor_body` column identifies the body behind primary deletion
  dispatch. Compiler table-data exports are excluded from the member-label column.
- [classes.tsv](data/sprites/classes.tsv): one row per native class, module
  occurrences, primary vtable count, direct bases, resource-name lead count,
  matching workbook cells, and the exporter's behavioral-coverage boundary.
- [inventory.json](data/sprites/inventory.json): complete module/resource
  provenance; class occurrences; type-descriptor file offsets and preferred
  virtual addresses; primary locators, hierarchy descriptors, base subtrees,
  signed member/virtual-base displacements, attributes and vtables; plus the
  workbook-column index. Schema version **2** added `engineBases`: primary pointer
  changes, secondary table addresses/object offsets, export ordinals/decorated
  names, declaration kinds and exact primary/secondary slot matches. Version **3**
  adds a `deletingDestructor` record per engine class, separating the wrapper,
  body, virtual-base teardown and deallocator.

All addresses require their **module path and image base**. Many DLLs use the
same preferred base, `0x10000000`; their addresses are not interchangeable.
The first vtable function is recorded as `firstFunction`, **not** identified as
a constructor. In particular, the Auto-Rolling Ball's first slot is
`0x10001320`, while its traced constructor is `0x10001110`.

Class occurrences retain the original primary-only representation. The separate
engine-base index also recovers non-construction secondary locators.
Construction tables, complete method boundaries, calling semantics and all
virtual dispatch paths remain outside the automatic export.
An empty `primaryTables` list on an occurrence means unresolved local table
evidence, not that the class has no implementation.

## Main-executable bases first

The 100 bases have just six first-direct-parent families: `AlpoSprite`, `Clot`,
`Sprite_WeatherMaker`, `Sprite_WeatherParticle`, `ToySprite` and `ToySprite3D`.
Compare the zero-offset, nonvirtual primary-parent subobject first, then trace
the class's declared methods and secondary dispatch.

The exporter measures **contiguous executable-pointer prefixes**, not proven
complete ABI table lengths. A changed pointer is not automatically a source
override: deletion thunks, pure-virtual stubs and shared compiled bodies matter.
Added slots have a null `parentFunction`. Secondary tables are used to locate
exported methods, not to infer generic parent deltas across changing layouts.
The 182 exported vftable and 90 vbtable records are data, not 272 extra methods.
Literal `vtableMatches` remain literal: wrapper calls do not become direct
address matches. The separate deletion records explain the 52 destructor
exports without guessing through arbitrary adjustment thunks.

### Deletion dispatch is not the destructor body

All 100 primary slot-zero functions use the same complete 41-byte compiler
wrapper shape in this executable:

1. Preserve the original `this` pointer and call the class's destructor body.
2. Adjust `this` to the virtual base and call `XSmartObject::~XSmartObject`
   at `0x4058d0`.
3. Test bit 0 of the supplied flags byte. Only when set, call `PetzDelete`
   at `0x463fe0` on the original pointer.
4. Return the original pointer and pop the four-byte argument.

The wrapper always performs both teardown calls, even when memory release
is disabled. Calling the exported destructor body alone therefore is not
equivalent to the complete slot-zero operation.

The exporter recognizes the whole instruction shape, decodes signed relative
calls and the virtual-base displacement, and requires file-backed executable
call targets. It does not scan arbitrary function bytes for apparent calls.
Unknown shapes remain `null`, rather than inventing an association.
All 100 recovered virtual-base offsets also match secondary table object offsets.

This accounts for **all 386 declared virtual exports**: 334 direct matches and
52 destructor bodies with verified primary wrapper calls. It does not imply
that all unexported methods or the behavior of those bodies is understood.
The same pass locates 48 destructor bodies with no named exports.

### Traced engine base: `Sprite_Stol`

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

### Traced engine base: `Sprite_Ball`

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

### Traced engine base: `Sprite_Bask`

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

#### Drop eligibility and child placement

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

#### Host update, storage and removal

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

#### Drawing and concrete subclasses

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

### Traced engine base: `Sprite_Pres`

The present is a separate direct `ToySprite` subclass. Its primary table is
`0x5b2768`; its `Host` table is `0x5b2734`, at object offset `0x3430`.
The trace covers lid-driven state, eligibility, clicks, use, filling, geometry,
drawing and storage. The present's geometry and drawing rules are traced
separately, not substituted with the basket implementations.

#### Lid-driven state, not remaining capacity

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

#### Drop, movement and click routing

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

#### Update and use ordering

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

#### Present-specific rectangle rules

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

#### State-dependent drawing and away frame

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

#### Shelving and leaving the case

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

#### Engine fill and the Surprise DLL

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

### Traced engine base: `Sprite_Bowl`

`Sprite_Bowl : ToySprite` supplies the common eating/refill machinery for food
bowls, water bowls, leftovers and two plant classes. Its primary table is
`0x5ac7a8` with 191 executable pointers. Secondary `Host` table `0x5ac774`
dispatches `RunAlways` at `+0x4` and `RunUpdate` at `+0x8`; the subobject offset
is again `0x3430`.

#### Quantity, depletion stages and medication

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

#### Countdown and rushed refill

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

#### Animation, host entry and drawing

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

#### Concrete bowl variants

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

### Traced engine bases: `Sprite_Food` and `Sprite_Crum`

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

#### Food creates a crumb; it does not implement bowl consumption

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

#### Crumb click groups use an index, not a proven depletion counter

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

#### Cheese supplies the installed concrete pair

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

### Traced engine base: `Sprite_Milk`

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

#### Rotation and hold-point dispatch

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

#### Attachment selection and update order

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

#### Concrete Milk Bottle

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
now traced in the [Tug Toy section](#traced-engine-base-sprite_tugs).
The pet-facing rotation helpers and user-tug entry/cleanup are also traced
below. Remaining milk-specific foley details and the full feeding lifecycle
are separate work; no browser milk behavior is implemented here.

### Traced engine base: `Sprite_Bone`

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

#### Resting rotation and exact RNG consumption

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

#### Attachment and periodic dispatch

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

#### Bone and Fish Bone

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

### Traced engine bases: `Sprite_Brus` and `Sprite_Chew`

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

#### Brush use and contact feedback are separate paths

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

#### Chew use gates both animation and sound

Chew `SetUsed` (`0x495aa0`) ignores its actor argument. It reads the filmstrip
queue and, only when exhausted, queues **`UsedA`** and dispatches foley
**`(5, -1)`**. A pending queue suppresses both calls.

It does not append a `RestingA` group, invoke the parent `SetUsed`, change the
grabbing relationship, or update the frame itself. In particular, do not copy
the bowl/present rule that plays use foley even while frames are pending.

#### Concrete grooming and chew toys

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

### Traced bottle base: `Sprite_Spra` and mist activation

`Sprite_Spra : ToySprite` uses primary table `0x5b389c` with 188 executable
pointers. Its six changed/added positions are deletion, `SetShouldIBeDeleted`
(`+0x6c`), dropped clicks (`+0x19c`), `GetDontBringToScreenSaver` (`+0x2dc`),
`InitToyHostStuff` (`+0x2e8`) and an abstract factory (`+0x2ec`).
Its `Host` table is `0x5b3868`, at root offset `0x3430`.

The constructor (`0x4a3890`) explicitly enables `Baskable`, `Caseable`,
`Holeable` and `Presable`, selects grab cursor 5, and clears the stored mist
pointer at root `+0x3c68`. `GetDontBringToScreenSaver` returns true.

#### Host initialization creates and links the companion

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

#### Dropped clicks reactivate the stored mist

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

#### Deletion flags propagate, rather than immediately destroying the mist

`SetShouldIBeDeleted(flag)` (`0x499cc0`) calls the stored mist's virtual setter
first, if present, then calls `AlpoSprite::SetShouldIBeDeleted` on the bottle.
It returns the parent setter's result; the mist's return value is ignored.
Both true **and false** requests are forwarded. This method does not invoke
deleting-destructor wrappers, free the mist directly, or clear the stored pointer.
Its compiled body is also exported for `Sprite_Danc`; that address sharing
does not establish inheritance between the two classes.

#### Four paired bottle/mist modules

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
update remains separate. No browser spraying behavior is implemented by this
research.

### Traced engine base: `Sprite_Mist` update and effects

`Sprite_Mist : ToySprite` has 187 primary pointers at `0x5b3548`, differing
from its parent only at deletion. Most of its local behavior instead lives in
`Host::RunUpdate` (`0x4a31f0`), dispatched by secondary table `0x5b3514`
at root offset `0x3430`. The exported `Spray` helper is nonvirtual.

The constructor (`0x4a3050`) clears owner bottle `+0x3c68`, actor/context pointer
`+0x3c6c`, and position offsets `+0x3c70/+0x3c74`. It explicitly disables
`Clipable`, `Physical`, `Saveable` and `Grabable`. The last flag is byte
`+0x3667`, identified by the shared getter/setter while tracing the crab base.

#### Expiry, frame timing and candidate selection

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

#### Pets: hit and non-hit events, including Case occlusion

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

#### Mice: state gate, detachment and brain value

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

#### Toys: common property update, then bowl/seed-specific work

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
Water, Flea and Perfume mist variants inherit this update; Love Potion's local
update remains untraced. The downstream event handlers and browser effect
implementation are separate work.

### Traced seed base: planting, growth, consumption and harvesting

`Sprite_Seed : ToySprite` has primary table `0x5b2ae8` with 191 executable
pointers. Its Host table at `0x5b2ab4`, object offset `+0x3430`, supplies local
`RunAlways` at `0x4a1f90` but inherits ordinary `RunUpdate`. Addresses below
belong to the main executable unless explicitly qualified. This is native
behavior research, not an implemented browser gardening system.

#### Separate packet, live, stage and quantity state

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

#### Planting and same-visit growth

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

#### Timer draws, rush requests and eating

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

#### Animation matrices and click/use transitions

All three matrices use the unchecked index **6*V + S**:

| V | Used table `0x646a4c` | Growth table `0x646a94` | Planted table `0x646adc` |
|---|---|---|---|
| 0 | UsedAA, UsedAB, UsedAC, UsedAD, UsedAE, UsedAF | BloomAA, UsedAB, UsedAC, UsedAD, UsedAE, UsedAF | PlantedAA, PlantedAB, PlantedAC, PlantedAD, **PlantedDE, PlantedDF** |
| 1 | UsedBA, UsedBB, UsedBC, UsedBD, UsedBE, UsedBF | BloomBA, UsedBB, UsedBC, UsedBD, UsedBE, UsedBF | PlantedBA, PlantedBB, PlantedBC, PlantedBD, PlantedBE, PlantedBF |
| 2 | UsedCA, UsedCB, UsedCC, UsedCD, UsedCE, UsedCF | BloomCA, UsedCB, UsedCC, UsedCD, UsedCE, UsedCF | PlantedCA, PlantedCB, PlantedCC, PlantedCD, PlantedCE, PlantedCF |

The first planted row really contains `PlantedDE` and `PlantedDF`; these
must not be silently corrected to AE/AF.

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

#### Six concrete seed variants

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

### Traced mug base: `Sprite_HotC` and the drinkable interface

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

#### One serving, not a bowl quantity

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

#### Full/empty groups, clicking and use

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

#### Host-entry refill and narrower eating geometry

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

#### Three concrete mug variants and the mist exclusion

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

### Traced roaming base: `Sprite_Crab`

`Sprite_Crab : ToySprite` supplies the Hermit Crab's state machine in the
main executable. Its primary table is `0x5ae078` (187 executable pointers);
its Host table is `0x5ae044`, root offset `+0x3430`. Only primary offsets
`0`, `+0x274` (SetUsed) and `+0x2e0` (InitToyResources) differ from ToySprite.
The substantial update is instead on **Host `+8`**, at `0x497890`.
The following is native research, not implemented browser roaming.

#### State, resources and explicit transitions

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

#### Exposed-state threats and timer ordering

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

#### Hidden-state timing and delayed grabbing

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

#### Motion modes, animation bands and random-call ordering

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

#### Boundary steering, radians and horizon correction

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

#### Hermit Crab's small DLL delta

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

### Traced feather base: `Sprite_Fthr`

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

#### Recorded animation label and grabbability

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

#### Resting trigger versus explicit use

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

#### Three concrete colors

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

### Traced engine base: `Sprite_Cloc`

The executable's `Sprite_Cloc : ToySprite` supplies wall mounting, a separate
face rectangle and local-time clock hands. Its descendants include Bird Feeder
and two night lights, not just clocks; their override maps matter.

| Method | Address | Dispatch |
|---|---|---|
| Constructor, ordinal 713 | `0x495be0` | Nonvirtual |
| `InitToyExtraCode`, ordinal 5219 | `0x495e90` | Primary `+0x2e4` |
| `RunUpdate`, ordinal 5973 | `0x495f10` | Host `+0x8` |
| `RunClicksDropped`, ordinal 5930 | `0x495f40` | Primary `+0x19c` |
| `FixRects`, ordinal 4043 | `0x4961d0` | Primary `+0x1ac` |
| `RemInHostExtraCode`, ordinal 5831 | `0x4962d0` | Primary `+0x200` |
| `DrawFace`, ordinal 3509 | `0x496320` | Added primary `+0x2ec` |
| `Draw`, ordinal 3492 | `0x496660` | Primary `+0x74` |

The primary executable-pointer prefix at `0x5ad5ac` has **188 entries**, one
more than ToySprite. Changed/added slots are `0`, `+0x74`, `+0x19c`, `+0x1ac`,
`+0x200`, `+0x2e4` and `+0x2ec`. Host table `0x5ad578` belongs to root `+0x3430`.

#### Initialization and dirty marking

The constructor enables Baskable, Caseable, Holeable and Presable, selects
cursor value 5 and explicitly disables Physical (`+0x3669`). It zeros four
32-bit values at `+0x3c68/+0x3c6c/+0x3c70/+0x3c74`; together these are the
face rectangle `(left, top, right, bottom)`, not four timers.

Unlike many concrete toy initializers, this base's extra initializer does
not gate on its boolean or use the Host argument. It formats
`"%s %d's Physical"` from root string `+0x3696` and signed word `+0x3694`,
then calls `CDataFile::GetInstData` on global `0x6658d0` with
`(key, &Physical, 1, 3, false)`. The returned success boolean is not tested.
If Physical is false afterward, it appends `HangingA`, writes root `+0x3b6c`
to `-50000` and sets byte `+0x3b78` to 1. It does not reset the filmstrip.
The broader roles of those last two fields are not inferred from this write.

Every base update:

1. Calls `AlpoSprite::RunUpdate` with the Host receiver.
2. Adjusts back to the root and calls primary `+0x48`, `SetDirty(faceRect, true)`.
3. Calls primary `+0x1f8`, `UpdateFilmstripAndRect`.

This dirties the face on each update, not only at minute transitions.

#### Drop-to-mount eligibility and its failure path

`RunClicksDropped` queries sprites from global area `0x66a820`, then rejects
mounting if a candidate:

- Is neither this object nor the global CursorSprite;
- Reports `GetGrabable` at primary `+0x214`; and
- Strictly overlaps this object's draw rectangle.

Touching edges alone do not overlap. There is no pet-only filter here.
After the candidate loop, speed from root double `+0x3bd0` must not be
greater than **1.0**; exactly 1.0 passes this gate.

The containing Host at `+0x3b64` is cast to Area, and the code requests
`GetAdjRegion(3)` through primary `+0xb0`. Unlike the seed planting path,
this region comes from the containing Area, not the global query area.
The native call site assumes the cast succeeds; it does not provide a
missing-Area fallback.

Region acceptance has two distinct paths:

1. If region `+0x2c` has a predicate object, call its first virtual method
   with region `+0x30` and the object's draw rectangle. Its boolean decides
   acceptance directly; do not also apply the rectangle-list test.
2. Otherwise, first require the entire draw rectangle to fit within the
   region bounding rectangle at `+0x1c`. Helper `0x496690` uses inclusive
   boundary comparisons. Then sum the areas of intersections with the
   region's individual rectangles, accepting as soon as that sum is at
   least the object's area.

Intersection helper `0x47b6b0` produces an all-zero rectangle for
non-overlap. The loop accumulates products with native 32-bit integer
arithmetic; it does **not** compute a deduplicated geometric union.
Overlapping region rectangles can therefore contribute area more than once.
An empty rectangle list does not pass merely because the object has zero area.

On acceptance, the method calls `SetPhysical(false)`, writes `-50000` and
1 to `+0x3b6c/+0x3b78`, calls `PlayFoleySound(5, -1)`, then invokes
`ToySprite::RunClicksDropped("MountedA", "HangingA")`.

Any eligibility failure instead calls `SetPhysical(true)`, resets `+0x3b6c`
to zero, and forwards the caller's two animation labels to the parent.
That failure branch does **not** clear `+0x3b78`. Both branches release the
temporary candidate allocation after the parent call.

#### Face rectangle and removal labels

`FixRects(force)` returns immediately unless `GetMoved` is true or force
is true. Otherwise it clears Moved and computes:

```text
b = signed-16-bit min(displayedFrame, GetCommentIndex("HangingA"))
offset = currentDrawRect.topLeft - GetBounds(b).topLeft
faceRect = GetBounds(b + 14), translated by offset
```

The displayed frame is filmstrip word `+0x112`. There is no missing-comment
guard at this call site, no generic parent `FixRects` call, and no assumption
that the face rectangle equals the entire sprite's bounds.

`RemInHostExtraCode` queries Physical twice and ignores the caller's label
arguments. Physical objects pass `GrabbedA` / `RestingA` to the parent;
nonphysical ones pass `MountedA` / `HangingA`. This implementation is shared
with the exported `Sprite_Pict` method at the same address.

#### Drawing uses real local time, not a game timer

`Draw` calls `AlpoSprite::Draw`, then unconditionally dispatches virtual
`DrawFace` on the supplied draw port. The base face method calls the imported
MSVCRT `time(NULL)` and `localtime` on every draw. It uses minute and hour
fields, not seconds, and draws exactly two lines:

```text
u = trunc((right - left) / 8) + 1
center = (trunc((left + right) / 2), trunc((top + bottom) / 2))
minuteAngle = pi/2 - ((minute * pi) * 2) * (1/60)
hourAngle = pi/2 - (((minute * (1/60) + hour) * pi) * 2) * (1/12)
minuteEnd = center + (roundAway(3*u*cos(minuteAngle)), -roundAway(3*u*sin(minuteAngle)))
hourEnd = center + (roundAway(2*u*cos(hourAngle)), -roundAway(2*u*sin(hourAngle)))
```

Here `roundAway` means nearest integer with exact half ties away from zero,
not truncation or ties-to-even. The native implementation preserves the
displayed arithmetic order; the formulas express the geometry, not a promise
of bit-identical floating-point evaluation after arbitrary reassociation.
The minute hand is drawn first, the hour hand second, both via the three-argument
`XDrawPort::XDrawLine` at `0x467bf0`, with color index **244** (`0xf4`).
Radius depends on width only. The raw local hour is used without an explicit
modulo-12 operation, and there is no second hand or sub-minute interpolation.

The BSS constants must be traced through startup, not read as file bytes:

- Initializer `0x495b00`, registered at `0x639710`, copies pi from
  file-backed `0x5ad528` to `0x669920`.
- Initializer `0x495b20`, registered at `0x639714`, copies pi/2 from
  `0x5ad530` to `0x669910`.
- File-backed `0x5ad8b8` and `0x5ad8b0` contain `1/60` and `1/12`.

REA/Ghidra decompilation at verified file offset `0x96320` independently
agrees with the byte trace's local-time fields, width-derived radius,
minute-before-hour ordering, rounding branches and color. Its unresolved
x87 `extraout_ST*` temporaries and BSS globals still require the assembly
and startup evidence above; the pseudocode is not ready-to-copy renderer code.

#### Six concrete descendants, not six identical clocks

All six have 188 primary pointers and 12 Host pointers. Import-normalized
comparison gives these local primary slots (including the deleting wrapper):

| Class / installed toy | Local primary slots | Local Host slots |
|---|---|---|
| `Sprite_Cloc_B1` / Bird Feeder | `0, 40, 74, 198, 19c, 1ac, 2a8, 2e0, 2e4, 2ec` | None |
| `Sprite_Cloc_C1` / Cuckoo Clock | `0, 74, 19c, 2a8, 2e4` | `8` |
| `Sprite_Cloc_C2` / Cat Night Light | `0, 40, 74, 198, 19c, 1ac, 2a8, 2e0, 2e4, 2ec` | `8` |
| `Sprite_Cloc_M1` / Art Deco Clock | `0, 2a8, 2e4` | `8` |
| `Sprite_Cloc_O1` / School Clock | `0, 2a8, 2e4` | `8` |
| `Sprite_Cloc_P1` / Paw Night Light | `0, 40, 74, 198, 19c, 1ac, 2a8, 2e0, 2e4, 2ec` | `8` |

Offsets in this table are hexadecimal. Art Deco and School Clock inherit
the base mounting, rectangle and drawing methods, but have local updates at
module `0x100012d0`. Cuckoo's local update is `0x10001340`; both night lights'
are `0x100015d0`. These addresses are module-qualified, not shared executable
functions.

Bird Feeder's `DrawFace` at module `0x10001910`, and both night lights' at
`0x10001290`, are exactly `ret 4`: they suppress the base hands. Their other
drawing/interaction overrides and all concrete update bodies remain separate
research. Do not infer clock hands, chimes, lighting or feeding behavior from
inheritance or filenames alone.

### Traced engine base: `Sprite_Pill`

The executable's pillow base is another direct `ToySprite` descendant, not
a basket/container subclass. Its primary table `0x5b1d20` has 187 pointers;
only the deleting wrapper, drop test (`+0x1a4`) and removal callback
(`+0x200`) differ from ToySprite. Host table `0x5b1cec`, at root `+0x3430`,
supplies a local update at `+0x8`.

| Method | Address | Export ordinal |
|---|---|---:|
| Constructor | `0x4a0260` | 733 |
| `RunUpdate` | `0x4a03d0` | 5986 |
| `GetDropTest` | `0x4a0460` | 4338 |
| `RemInHostExtraCode` | `0x4a07b0` | 5836 |

The constructor's only additional toy-flag assignment enables Caseable at
root `+0x365d`. Root `+0x3c68` is the virtual XSmartObject base, not a pillow
timer, fill amount or container state.

#### Grabbed animation update

After `AlpoSprite::RunUpdate`, the method tests the filmstrip queue first.
Only when exhausted does it query `GetGrabbing`. A non-null result causes
`GrabbedA` to be appended if that pointer equals the global CursorSprite
or root DWORD `+0x3320` is nonzero. The getter is queried twice on this path.
As with the previously traced food and brush behavior, the source meaning
of `+0x3320` remains unresolved; do not rename it to an assumed pet/held flag.

There is no reset, random draw, direct foley call or resting-group push in
this update. Every path ends with `UpdateFilmstripAndRect`.

#### Drop testing is not a side-effect-free query

The drop test compares two modified **draw rectangles**, not a cursor point,
a candidate anchor point or the entire unmodified rectangles:

```text
pillowTop = pillow.top + trunc((pillow.bottom - pillow.top) / 4)
candidateTop = candidate.top + trunc((candidate.bottom - candidate.top) / 2)
```

All other edges remain unchanged. It requires strict overlap between those
lower portions:

```text
pillow.left < candidate.right
pillowTop < candidate.bottom
pillow.right > candidate.left
pillow.bottom > candidateTop
```

The integer divisions truncate toward zero, including signed inputs.
Touching boundaries fail. After overlap, the pillow's containing Host at
`+0x3b64` must be non-null and successfully cast to Area.

Failure returns native `EDrop` **0**. Success first calls this pillow's
virtual `SetUsed(NULL)` at primary `+0x274`, then returns **1**. It never
returns the basket's container-acceptance value 2, never checks candidate
Baskable/pet status, and never forwards the candidate as the use actor.
Despite the exported const-qualified signature, a successful query can
change animation and other state. Do not memoize it as a pure geometry test.

REA/Ghidra decompilation at verified file offset `0xa0460` corroborates
the two rectangle adjustments, strict comparisons, Area cast and virtual
`+0x274` call before returning 1. The slot's `SetUsed` identity is established
by the byte-backed vtable/export mapping, not a guessed decompiler name.

All six installed pillows inherit `AlpoSprite::SetUsed` at `0x4a88f0`.
That method has two paths:

- With a filmstrip and nonnegative `GetCommentIndex("UsedA")`, an exhausted
  queue receives `UsedA`, then `RestingA`. `PlayFoleySound(1, -1)` occurs
  regardless of whether that queue was exhausted.
- Otherwise it calls virtual `SetGrabbing(NULL, actor)`, then plays the same
  foley only if speed is at least **30.0**. For this drop-test caller, actor
  is also NULL. This is not the animation-present branch's unconditional
  sound behavior.

No queue reset occurs in the inherited use method. Whether a particular
resource provides `UsedA` is separate from the native dispatch evidence.

#### Shared removal, with two concrete bypasses

The base uses the already traced basket/lid/post removal body `0x4a07b0`.
While `GetGrabbing`'s root field is non-null and the Host being left is the
global Case's Host, it resets the filmstrip with false, appends `TakeOutA`
then `GrabbedA`, and clears root byte `+0x3666`. It always forwards the
original Host and label arguments to `ToySprite::RemInHostExtraCode`.
Sharing this body does not make pillows basket subclasses.

Red Round Pillow and Blue Tasselled Pillow override `+0x200` at module
`0x100013e0`. Their identical 24-byte wrappers forward directly to
**ToySprite**, through executable ordinal 5841. They bypass the above
reset/TakeOutA/GrabbedA sequence and byte-clear rather than wrapping it.

#### Six concrete initializers and resource loaders

All six inherit every one of the base's 12 Host pointers, including update.
Four share **184/187 primary pointers**; Red Round and Blue Tasselled share
**183/187** because of the additional removal override. Every variant has
local deletion, resource initialization (`+0x2e0`, module `0x10001110`) and
extra initialization (`+0x2e4`, module `0x100012d0`).

| Class suffix | Installed toy | Adjective 6 | Removal bypass |
|---|---|---:|---|
| `Pill_B1` | Blue Pillow | 5 | No |
| `Pill_H1` | Satin Pillow | 5 | No |
| `Pill_R1` | Red Pillow | 2 | No |
| `Pill_R2` | Red Round Pillow | 2 | Yes |
| `Pill_S1` | Blue Tasselled Pillow | **2** | Yes |
| `Pill_W1` | White Pillow | 0 | No |

Their extra initializers differ only at the adjective-6 immediate. A false
boolean returns without assignments or RNG draws. True sets adjectives
2=22, 6 as above, 7=10 and 8=100, then makes six draws in this order:

| Adjective | Native value |
|---|---|
| 9 | `35 + ((rand() >> 2) % 11)` |
| 10 | `30 + ((rand() >> 2) % 5)` |
| 19 | `75 + ((rand() >> 2) % 11)` |
| 23 | `90 + ((rand() >> 2) % 11)` |
| 24 | `15 + ((rand() >> 2) % 11)` |
| 26 | `15 + ((rand() >> 2) % 11)` |

The resource loader reads string ID **1002**, verified as the matching
`Pill_XX` stem in all six modules. It constructs and loads both:

- `\Art\Sprites\Toyz\<stem>\<stem>.spr` into root `+0x3c24`;
- `\Art\Sprites\Toyz\<stem>\<stem>_Away.spr` into root `+0x3c60`.

It allocates a Petz5Filmstrip for each, passes the object's library list,
and clears each displayed-frame word `+0x112` after loading. It then calls
the BannerAble interface's `GetBannerDataFromFile` with a literal path and
root banner collection `+0x3650`. This override does not call XSoundInit.

Five banner literals match their own stem folder and name. Blue Tasselled
Pillow instead requests exactly
`\Art\Sprites\Toyz\Pill_R2\BEvent_Pill_S1.txt`, while its sprite and away
paths use `Pill_S1`. Preserve that **R2-folder/S1-filename** combination;
do not silently repair it to match the module name. Resource selection
is established here, not the contents of the resulting animations/banners.

### Traced engine base: `Sprite_Stic`

`Sprite_Stic : ToySprite3D` uses primary table `0x5b3c18` with 206 pointers.
Compared with the 205-pointer parent, it changes deletion, attachment
selection (`+0x2b0`), grabbed Z (`+0x324`), resting X/Y (`+0x328/+0x32c`),
and adds a non-const hold-point method (`+0x334`). It is not a Bone subclass.
Host table `0x5b3be4` at root `+0x3430` retains direct
`ToySprite3D::RunUpdate` (`0x4ec570`), not milk's extra tugging wrapper.

| Method | Address | Export ordinal |
|---|---|---:|
| Constructor | `0x4a3c90` | 741 |
| `GetGrabbedZ` | `0x4a3d70` | 4423 |
| `GetRestingX` / `GetRestingY` | `0x4a3d80` | 4838 / 4842 |
| Non-const `GetHoldPoint` | `0x4a3df0` | 4455 |
| `GetFreeBallToAttachTo` | `0x4a3e60` | 4387 |
| Shared `GetRestingZ` | `0x494680` | 4847 |

The constructor enables Baskable, Caseable, Holeable and Presable, and writes
root DWORDs `+0x3c68 = 0` and `+0x3c6c = 6`. These are not the bone's 2/4
defaults. Its virtual XSmartObject base is at `+0x3ca8`.

#### Resting rotation: the true branch differs from bone

Grabbed X/Y use the shared zero-return body `0x494610`. Grabbed Z returns
**-96**, retained in native rotation units.

Resting X and Y share `0x4a3d80`, but each invocation samples independently:

- Boolean true: consume one draw and return `((rand() >> 2) % 17) - 8`.
  This is **not** bone's no-draw, zero-return shortcut.
- Boolean false: consume two draws. The first shifted draw's parity selects
  the branch; the second produces `jitter = ((rand() >> 2) % 17) - 8`.
  Odd parity returns jitter; even parity returns
  `NormalizeAngleFunc(128 + jitter)`.

The false branch follows the already verified bone algorithm, including its
positive half-turn endpoint: inputs 120 through 136 normalize to
120 through 128, then -127 through -120. Do not replace +128 with -128.

Resting Z is the parent's shared method `0x494680`: it ignores the boolean
and always consumes one draw for -8 through 8. Thus calling all three resting
getters with true consumes three draws, not the bone's one. The inherited
rotation-reset sequence calls Z, then Y, then X with false, consuming five
direct draws before `SetXYZRotation`. These counts concern the getters,
not every random operation elsewhere in an update.

#### Three hold-point interfaces and fixed attachment outputs

The primary table retains three distinct slots:

| Slot | Implementation |
|---|---|
| `+0x34` | `XSprite::GetHoldPoint() const`, `0x48d490` |
| `+0x3c` | `AlpoSprite::GetHoldPoint() const`, `0x4a8180` |
| `+0x334` | Added `Sprite_Stic::GetHoldPoint()`, `0x4a3df0` |

The added method initializes a local point to `(0, 0)`. If signed root
DWORD `+0x3310 > -1`, it calls the AlpoSprite const method directly.
Otherwise it calls `XBallz::GetBallOffset` using root `+0x3080`, BallState
at `+0x31b8`, virtual `GetDrawRect`, and **ball index 3**, then returns the
resulting point. The call's returned frame pointer is not checked.
There is no explicit ball-system null guard, and the signed branch includes
values below -1. Milk's analogous projection uses ball 0 instead.

Attachment selection writes both integer output pointers on every branch:

| Numeric `E3DToyAttach` | Second argument | First output | Second output |
|---|---|---:|---:|
| 1 | 6 | 0 | 64 |
| 1 | Anything except 6 | 6 | -64 |
| Anything except 1 | Any | 3 | 0 |

This is a fixed decision table, not a search for an unused ball. The enum
labels and physical interpretation of the second output remain unassigned.

#### Stick and Driftwood initialize LNZ before the boolean gate

Both `Sprite_Stic_X1` (Stick) and `Sprite_Stic_D1` (Driftwood) inherit
**203/206 primary pointers** and **all 12 Host pointers**. Only deletion,
foley (`+0x2a8`) and extra initialization (`+0x2e4`) are local.
Their initializer bodies at module `0x10001110` are byte-identical, while
the referenced strings at module `0x10003064` differ:

| Installed toy | LNZ key |
|---|---|
| Stick | `Stic` |
| Driftwood | `Stic_D1` |

Each calls virtual `InitToyLnzAndScp(key, 0x3cb4, NULL)` **before** testing
the boolean. False skips adjective setup, not LNZ/script initialization.
True performs these assignments in order:

1. Fixed adjectives 2=29, 6=9 and 7=12.
2. Adjectives 8 and 9, each `55 + ((rand() >> 2) % 11)`.
3. Fixed adjective 10=40.
4. Adjectives 11 and 19, each `90 + ((rand() >> 2) % 11)`.
5. Adjectives 20 and 26, each `75 + ((rand() >> 2) % 11)`.
6. Adjective 34, `55 + ((rand() >> 2) % 11)`.
7. Fixed adjective 22=30.

That is seven direct random draws on the true path. RNG consumption inside
the preceding LNZ helper is not included in that count.

#### Concrete foley preserves two sound banks and contact ordering

Both variants' `PlayFoleySound` bodies at module `0x10001260` are also
byte-identical. They branch on the numeric event argument:

- **0:** one direct shifted RNG draw selects index
  `4 + ((rand() >> 2) % 4)`, then invokes virtual
  `PlaySoundIndex(index, false, 100, 0, 0)`.
- **1 or 4:** first call virtual `PlaySurfaceContactSound`, unconditionally.
  Then ask the Area reached through `g_Oberon + 0x10` for
  `GetSurfaceAdjAt` at the point returned by primary **`+0x34`**.
  If the surface result is 3, or virtual `GetSpeed()` is **strictly greater
  than 10.0**, make one direct draw for `(rand() >> 2) % 4` and play that
  index with the same arguments. Exactly 10.0 does not pass the speed gate.
- **Other events:** forward both original event and flavor arguments to
  `AlpoSprite::PlayFoleySound`, through executable ordinal 5666.

Handled events do not use the flavor argument. Failing the 1/4 index gate
does not mean silence: the surface-contact call already occurred and may
have its own effects and RNG use. The surface-3 path skips the speed query.
The point used for surface lookup is not the added ball-3 hold-point method.
Numeric sound banks are established here; individual sound payloads and
native event/surface enum names are not inferred.

REA/Ghidra mapped file offset `0x1260` to the correct DLL address, but did
not discover a procedure covering this unexported foley method. The analysis
above instead uses complete method bytes, vtables, imports and focused tests;
this is another case where an empty decompiler result does not establish
absence of native behavior.
A later [persistent PyGhidra batch](#preferred-local-pyghidra-workflow) defined
the verified entry in the analysis database and decompiled it successfully.
The definition persisted, with identical pseudocode after reopening.

### Traced engine base: `Sprite_Hoop`

`Sprite_Hoop : ToySprite` has a 187-pointer primary table at `0x5b03b8`.
Only deletion, `RunClicksDropped` (`+0x19c`) and `GetHoldMagic` (`+0x204`)
change from the parent. Host table `0x5b0384`, at root `+0x3430`, supplies
its local update at `+0x8`.

| Method | Address | Export ordinal |
|---|---|---:|
| Constructor | `0x49c320` | 3442 |
| `GetHoldMagic` | `0x49c4c0` | 3415 |
| `RunUpdate` | `0x49c4e0` | 3416 |
| `RunClicksDropped` | `0x49c570` | 3443 |

The constructor explicitly enables Caseable, Baskable, Holeable, Presable
and Saveable, and sets cursor value 5. Root `+0x3c68` is the virtual
XSmartObject base, not a hoop-specific timer.

#### Hold magic is not an absolute screen position

`GetHoldMagic` writes and returns the fixed integer point **(192, 154)**.
It is distinct from both inherited hold-point slots:

- `+0x34`: `XSprite::GetHoldPoint() const`, `0x48d490`;
- `+0x3c`: `AlpoSprite::GetHoldPoint() const`, `0x4a8180`.

In the latter method's ordinary filmstrip path, `0x4a820e` reads
`GetBounds(displayedFrame)`, computes its center with signed integer division
truncating toward zero, dispatches `GetHoldMagic`, then returns:

```text
XSprite hold point + hold magic - current frame-bounds center
```

Other branches of the generic hold-point method can bypass that calculation.
Do not place the hoop at screen coordinate (192, 154), or replace all
hold-point interfaces with the constant.

#### Grabbability is tested after the parent updates the filmstrip

The hoop update first calls `ToySprite::RunUpdate` at `0x58bd00`. That
wrapper calls `AlpoSprite::RunUpdate`, then virtual `UpdateFilmstripAndRect`.
Only after it returns does the hoop copy the recorded filmstrip label at
root `+0x3c24`, filmstrip `+0x10`, compare it case-sensitively with
`DroppedA`, and write:

```text
Grabable = recordedLabel != "DroppedA"
```

The target byte is Host `+0x237`, or root `+0x3667`. The hoop adds no second
filmstrip update, queue-exhaustion gate, animation push or RNG draw here.
As established in the feather trace, the recorded label changes on entering
a frame block, not just when a group is queued.

This ordering differs from feather: feather assigns grabbability before its
final filmstrip update; hoop assigns it after the parent's filmstrip update.
Do not merge the two into one identically ordered label-gating implementation.

#### Pet drops replace only the first animation argument

`RunClicksDropped(firstLabel, secondLabel)` passes root pointer `+0x3c48`
to virtual `IsThisAPet` at primary `+0x26c`. The inherited implementation
`0x420b10` returns false for NULL; otherwise it calls the candidate's
virtual pet predicate at `+0x10`.

- Predicate true: call
  `ToySprite::RunClicksDropped("RestingA", secondLabel)`.
- Predicate false: forward both original labels to the same parent.

There is no reset, extra use call or direct grabbability write in this
override. In particular, it does not force both labels to `RestingA`, and
it does not replace the first label for a NULL old grabber. The update's
recorded-label test still governs when grabbing is enabled.

The tested pointer is the payload of the **old-grabbing smart pointer** at
root `+0x3c3c`, whose payload is at `+0xc`. Named
`SetGrabbingOldNull` (`0x4a99c0`, ordinal 396) unlinks that smart pointer
and clears this payload. Named `GetDropped` (`0x420740`) returns true only
when current `GetGrabbing` is NULL and the old payload is non-null;
`GetGrabbed` uses the opposite null/non-null combination.
The hoop tests the old payload, not the current grabber.

#### Gold and Silver share all behavior and initializer values

Both `Sprite_Hoop_G1` (Gold Hoop) and `Sprite_Hoop_S1` (Silver Hoop) inherit
**185/187 primary pointers** and **all 12 Host pointers**. Only their
deleting wrapper and extra initializer at module `0x100012a0` are local.
Drop handling, hold magic, update, foley and resource initialization are
inherited.

Their 137-byte extra initializer bodies are identical:

- Boolean false: return without assignments or RNG draws.
- Boolean true: set adjectives 2=40, **6=4 for both variants**, 7=8 and
  8=100, then draw adjective 9 as `40 + ((rand() >> 2) % 11)` and adjective
  10 as `28 + ((rand() >> 2) % 5)`, in that order.

The Gold/Silver filenames are not evidence for different adjective-6 values
or native behavior. Their visual resource differences and pet jump-through
actions are separate work, not implemented by this base trace.

### Traced engine base: `Sprite_Dirt`

`Sprite_Dirt : ToySprite3D` is executable-owned, with no installed direct DLL
descendants. Its 206-pointer primary table at `0x5aeec0` changes deletion
slot `+0x0` and `GetClassID` at `+0x188`, then adds `InitDirt` at `+0x334`.
The Host table at `0x5aee8c`, root offset `+0x3430`, overrides update.
The constructor at `0x499ef0` clears Clipable (`+0x3665`), Grabable
(`+0x3667`) and Saveable (`+0x366a`). `GetClassID` returns short 203.
The Clipable name is independently anchored by the exported getter at
`0x420620`, not inferred from the dirt's appearance.

#### Initialization and scene insertion

`InitDirt(short, Point const&, char const*)` at `0x499fc0` ignores its first
short argument. In order, it:

1. Constructs `LoadInfo(2000, "Dirt")`, then invokes inherited
   `InitAlpoSprite` at primary `+0x1f4` with that object and numeric EType 6.
2. Writes root `+0x3b6c = -40000` and byte `+0x3b78 = 1`.
3. Calls `SetDrawPoint` at `+0x38` with the supplied point. This virtual
   method returns a Point through a hidden output pointer; the output is
   discarded, not another input coordinate.
4. Calls `InitToyLnzAndScp` at `+0x318` with the caller's final string,
   offset `0x3cb4`, and literal `"Dirt"` at `0x645e7c`.
5. Assigns adjectives `2=13`, `6=9`, `7=15`, `8=60`, `9=60`, `10=100`.
6. Calls `Oberon::AddAlpo` at `0x4cdca0` on global `g_Oberon` at
   `0x66a810`, after all preceding initialization.

The point and final string come from incoming argument slots two and three.
Do not substitute `"Dirt"` for the caller-provided LNZ/SCP key, or interpret
the unused short as selecting one of these six adjective assignments.

#### Update and rotation controllers

`RunUpdate` at `0x49a0a0` receives the Host subobject. It clears root bytes
`+0x384`, `+0x214`, `+0x2cc`, in that order, adjusts back to the root,
then tail-jumps to `ScriptSprite::PopScript` at `0x4826c0`.

These are `Fudger +0x34` aiming-bypass bytes for roll, yaw and pitch,
respectively: the controllers begin at root `+0x350`, `+0x1e0`, `+0x298`.
Clearing them removes the aim bypass; it does not zero the rotations,
targets or velocities. The shared bypass behavior and channel mapping are
also covered by [native update-order tests](../tests/test_eye_update_order.py).
There is no local parent `ToySprite3D::RunUpdate` call or separate filmstrip
update. The shared `PopScript` pipeline remains responsible for its own
script, controller and geometry work.

#### Digging is gated; filling resets first

Both helpers take a Point by value and an integer yaw:

- `DoDirtDigsAnimation` at `0x49a0c0` first calls
  `GetNumFramesRemainingInCurAction` at primary `+0x98`. Any nonzero result
  returns before changing the draw point, yaw or queued action. On zero,
  it sets the draw point, calls `SetFudgerNow` on root `+0x1e0` with the
  caller's yaw, then calls `PushStoredAction(0, -1, false)` at `+0xac`.
- `DoDirtFillAnimation` at `0x49a110` has no frame-count gate. It first
  calls `ResetStack(2, 5)` at `+0x84`, then sets the supplied draw point
  and yaw, and calls `PushStoredAction(1, -1, false)`. The reset arguments
  are preserved numerically; their enum/policy meanings are not inferred.
- `SetFudgerNow` at `0x469b20` selects mode 0, sets byte `+4` to 1,
  and copies the supplied integer into target `+0x10` and output `+0x20`.
  In the fill helper, yaw is the caller's third stack word, **not** the
  constant 5 supplied to `ResetStack`.

The frame-count getter at `0x480490` scans the script stack, restoring its
saved cursor afterward. It can call `Stack::ResolveRand` at `0x48d6c0`
for token `0x4000002f`; it is not just a stored integer read. No direct
RNG call occurs in the local dirt helpers, but that does **not** establish
an RNG-free dig gate. Exact resolver consumption depends on the script.

Saved-project PyGhidra batches corroborated the dispatch and exposed these
shared helpers. Its unresolved indirect-call stack effects also produced
incorrect Point/yaw arguments, including a spurious constant fill yaw of 5.
The descriptions above use native argument loads, virtual targets and
callee signatures instead. Full stored-action contents and caller-selected
resource keys remain to be traced; this is not a complete browser dirt actor.

### Traced engine base: `Sprite_Toss`

The Green and Yellow Flying Disks share `Sprite_Toss : ToySprite`.
Its 188-pointer primary table at `0x5b4a30` changes deletion and
`RunClicksDropped` (`+0x19c`), and adds `SetFlyingLoop` (`+0x2ec`).
The Host table at `0x5b49fc`, root offset `+0x3430`, overrides update.

| Method | Address |
| --- | --- |
| Constructor | `0x4a5060` |
| `RunUpdate` | `0x4a5240` |
| `RunClicksDropped` | `0x4a5720` |
| `SetFlyingLoop` | `0x4a5890` |

The constructor enables Baskable, Caseable, Holeable and Presable, clears
the five integers and flag below, and initializes the loop-label buffer
to an empty string. These state labels describe observed use, not recovered
source member names:

| Root field | Observed use |
| --- | --- |
| `+0x3c68` | Signed vertical drift |
| `+0x3c6c` | Remaining off-screen turnarounds |
| `+0x3c70` | Pause counter |
| `+0x3c74` | Elapsed active-pass time, then final-pass countdown |
| `+0x3c78` | Active-frame counter for pass-start notifications |
| `+0x3c7c` | Final-pass flag |
| `+0x3c7d` | Queued flight-loop label |

#### Launch threshold and pass count

For finite speed below **30**, drop forwards both supplied labels to
`ToySprite::RunClicksDropped`, then explicitly enables Clipable and Physical
and returns. Equality enters flight. The native x87 branch also routes an
unordered comparison to flight; it is not an ordered `speed >= 30` test
with an added invalid-number guard.

Flight disables Clipable and Physical. Let `d` be the Euclidean distance
between the two integer points at shell-globals `+0x2f8` and `+0x300`.
The local code computes, using signed truncation:

```text
n = min(trunc(d - 30) / 25, 7) + 1
speed = 20 + 2*n
```

Here `/ 25` is signed integer division toward zero. Only the upper count
is capped; there is no explicit lower clamp. The code clears drift,
pause, pass time, active-frame count and the final flag, and stores `n`.
The physical-speed gate and shell-point distance are separate reads;
their names must not be collapsed into one invented launch-strength input.

It calls `SetFlyingLoop(true)`, resets the filmstrip with `false`, queues
the stored label, then broadcasts event **5**, passing this disk, the
old-grabber payload at root `+0x3c48`, and null. It does not invoke the
parent drop method on this branch.

`SetFlyingLoop` only copies a label into the buffer:

- `true`: `"UsedB"`, with no random draw.
- `false`: one `rand()` draw; `"UsedA"` when `(rand() >> 2) % 4 == 0`,
  otherwise `"UsedB"`.

It neither resets nor immediately changes the running filmstrip.

#### Active flight, pauses and landing

Every update first calls **AlpoSprite**, not ToySprite, with the Host
receiver. If Physical is true, it skips local flight logic. If Physical
is false but the pause counter is nonzero, it decrements that counter,
updates the filmstrip/rectangle, and returns. This skips local flight
movement, not the already-executed parent update.

An active flight update proceeds in this order:

1. Increment pass time normally, or decrement it on the final pass;
   clamp the result to at least zero.
2. Set speed to `20 + 2*n` and call `SmoothPolarOffset(speed, heading)`
   through primary `+0x2c8`.
3. Draw once for vertical jitter, `(rand() >> 2) % 3 - 1`. Add it to
   drift and clamp to **[-5, 5]**, or **[0, 5]** on the final pass.
   Add the resulting drift to the Y of the virtual draw/hold point, then
   call `SetDrawPoint`.
4. If the filmstrip queue is exhausted, append the stored loop label,
   except when both the final flag is set and pass time is zero. That
   combination queues `"DroppedA"` then `"RestingA"`, enables Clipable
   and Physical, restores speed **30**, and plays foley `(1, -1)`.
   Countdown expiry alone is not enough to land while animation remains.
5. Post-increment the active-frame counter. When its old value is zero,
   play foley `(6, -1)` and broadcast event **5** with the current cursor
   as actor, not the old grabber. This happens at the first active frame
   of each pass, including after a pause, rather than on every update.
6. Unless already on the final pass, test for off-screen turnaround.
   Finish with `UpdateFilmstripAndRect`.

#### Off-screen turnarounds and final-pass timing

The disk must strictly overlap the shell rectangle at `+0x2ac` to remain
in its current pass. Exact edge contact counts as outside, as does leaving
through the top or bottom.

On leaving, the code first calls `SetFlyingLoop(false)`. Let
`q = trunc(shellHeight / 4)`. It then draws once and chooses:

```text
newY = clamp(currentY + (rand() >> 2) % (2*q) - q, q, 3*q)
```

The bounds do **not** add the shell rectangle's top. The native code
assumes a usable rectangle; it has no guard for a zero modulo divisor.
Do not silently replace this with a differently offset or guarded formula
when reconstructing the normal native path.

For heading strictly between `-pi/2` and `pi/2`, the new X is
`shellRight + trunc(diskWidth/2) + 2` and heading becomes `pi`.
Otherwise, including both exact vertical headings, X is
`shellLeft - trunc(diskWidth/2) - 2` and heading becomes zero.
This is an off-screen **turnaround**, not opposite-edge toroidal wrapping.
The code retains normalization loops to `[-pi, pi]`.

The constants are initialized, not read as file-backed BSS:

| Initializer | Source double | Destination | Startup registration | Value |
| --- | --- | --- | --- | --- |
| `0x4a4f80` | `0x5b49b0` | `0x669e98` | `0x6399cc` | pi |
| `0x4a4fa0` | `0x5b49b8` | `0x669e88` | `0x6399d0` | pi/2 |
| `0x4a4fc0` | `0x5b49c0` | `0x669ea8` | `0x6399d4` | 2*pi |

After choosing the new point, it negates drift and decrements `n`.
If the new `n` is nonzero, pass time resets to zero. If it is exactly
zero, it sets the final flag and replaces pass time `t` with:

- **10** when `t <= 10`, without a duration draw.
- `(rand() >> 2) % trunc(t/2) + trunc(t/4)` when `t > 10`.
  This is not a minimum-of-ten clamp: for example, `t=11` yields 2..6.

Only on that final transition, it queries `GetHorizonAt(newPoint)` through
the global area at `0x66a820`, primary **`+0xbc`**, not the smooth-horizon
method. If `newY < horizon`, one further draw sets
`newY = horizon + 100 + (rand() >> 2) % 100`. Equality skips that draw.
There is no subsequent clamp back into the earlier Y band.

Every turnaround, final or otherwise, sets a **14-update pause**, clears
the active-frame counter and sets the chosen draw point. The next active
final-pass update uses speed 20 because `n` is then zero. Other helpers,
foley and parent updates can consume randomness; the counts above cover
only the identified local draws.

#### Concrete disks: defaults and sounds, not separate flight algorithms

`Sprite_Toss_G1` (Green Flying Disk) and `Sprite_Toss_Y1` (Yellow Flying
Disk) inherit 185/188 primary pointers and every Host pointer. Their only
primary differences from the base are deletion, foley (`+0x2a8`) and
extra initialization (`+0x2e4`).

Both initializers at DLL VA `0x10001110` do nothing when the first boolean
is false. On true, they set `2=34`, `6=3` for Green or `6=4` for Yellow,
and `7=8`, then make seven draws, in order:

| Adjective | Inclusive range |
| --- | --- |
| 8 | 40..50 |
| 9 | 75..85 |
| 10 | 18..22 |
| 19 | 55..65 |
| 25 | 90..100 |
| 26 | 35..45 |
| 34 | 90..100 |

The complete `0x110`-byte bodies differ only in the color immediate.
Their foley bodies at `0x10001220` are byte-identical across all `0xee`
bytes, including the later returns:

- Event **0**: index **3**, no local random draw.
- Event **6**: one draw, index **4 + (rand() >> 2) % 2**.
- Event **1**: first call `PlaySurfaceContactSound`, then query the current
  area's surface at the virtual draw/hold point. Only surface adjective
  **3** adds an indexed sound, using one draw for index **0..2**.
  Unlike stick foley, there is **no speed fallback** on other surfaces.
  A rejected index gate can still have played the surface-contact sound.
- Other events, including **4**, forward both event and flavor to the
  parent via executable ordinal **5666**.

The indexed calls use `(index, false, 100, 0, 0)`; handled branches ignore
flavor. Resource loading and filmstrip payload behavior are not inferred
from these methods.

The saved executable batch took 21.30 seconds without reanalysis. PyGhidra
also recovered the initially missing Green initializer after explicit
function definition. Native stack operations, signed divisions and complete
method bytes resolve the decompiler's ambiguous launch/count temporaries.
This establishes native behavior; it does not yet implement a browser disk.

### Traced engine base: `Sprite_WCan`

The Watering Can inherits its pouring behavior from `Sprite_WCan : ToySprite`.
The 187-pointer primary table at `0x5b5168` changes only deletion and
`AddInHostExtraCode` (`+0x1fc`). The Host table at `0x5b5134`, root
offset `+0x3430`, dispatches the local update.

| Method | Address |
| --- | --- |
| Constructor | `0x4a5d30` |
| `RunUpdate` | `0x4a5ed0` |
| `AddInHostExtraCode` | `0x4a64f0` |

The constructor explicitly enables Caseable, clears the pouring flag at
root `+0x3c68`, and initializes the cached **20-byte `DxSHandle`** at
`+0x3c6c`. Its zeroed members are not separate watering timers.

#### Held-object gate and contact geometry

The update calls `AlpoSprite::RunUpdate` first. It requires a non-null
`GetGrabbing()` result, and then either:

- that grabber is the global cursor; or
- root pointer `+0x3320` is non-null.

The role of `+0x3320` remains unresolved. Its non-null value does not bypass
the initial grabber requirement.

From the can's draw rectangle `R`, it computes a contact rectangle:

```text
left   = R.left
top    = R.top + trunc(R.height / 2)
right  = R.left + trunc(R.width / (pouring ? 2 : 4))
bottom = R.bottom
```

Division is signed truncation toward zero. Thus contact initially uses the
lower-left quarter-width, expanding to half-width on subsequent pouring
updates. There is no local right-side substitution or rectangle normalization.
The rectangle is computed once from the preexisting pouring flag.

The global-host query at `0x66a820` uses generic **Match**, not PetzMatch,
through helper `0x41b990`. In list order, skip the can itself and require
the character predicate at primary `+0xc` or toy predicate at `+0x20`.
Every candidate must strictly overlap the contact rectangle; edge touching
does not qualify.

#### Pour transitions are distinct from effect timing

On the first qualifying candidate while not pouring, append `"PourA"`,
set the flag, play foley `(7, -1)`, and exit the candidate loop. There is
no animation-idle prerequisite for this start. It applies **no target effect
on that update**, including to that first candidate. The common end-of-loop
queue check still runs.

On later pouring updates, each qualifying candidate first causes `"PourB"`
to be appended if the filmstrip queue is exhausted, then enters the effect
branches below. The effects themselves do **not** wait for queue exhaustion,
`PourB`, or a particular displayed frame. This differs from mist's exact
frame-2 gate. An occluded pet can keep the pour animation alive even when
its later hit-eligibility test rejects the effect.

After candidate processing, if the queue is exhausted and the pouring flag
is still set, append `"PourC"` and clear the flag. Stop the cached sound and
play foley `(6, -1)` only if `DxSHandle::IsValid()` returns true.
Losing contact is therefore not an immediate stop: an unfinished animation
can keep pouring and its loop sound active until that queue drains.

When the held-object gate fails, instead stop a valid cached sound and play
foley 6 if pouring had been active, then clear the flag unconditionally.
This path does not enqueue `"PourC"`. All normal paths finally call
`UpdateFilmstripAndRect` and release the temporary candidate list.

#### Target effects and differences from mist

After the common character/toy filter, branch on pet (`+0x10`), then mouse
(`+0x1c`), with remaining candidates taking the property branch. There is
no second toy-identity test on that final branch.

**Pets:** use the same Case-occlusion rule as mist: a pet not behind the
Case is eligible; otherwise compute the Case intersection, resetting a
non-overlap to a zero rectangle, and require either uncovered width or
uncovered height to be **at least 50**. This is not an area percentage.
The later contact check uses the full pet rectangle, not the intersection.

Only an eligible, overlapping pet receives:

```text
PushEvent(14, wateringCan, wateringCan.currentGrabber)
```

The actor is read from root `+0x3c38` (Host `+0x808`), matching
`GetGrabbing` at `0x420960`. It is not the old-grabber payload at `+0x3c48`,
and there is no cursor fallback. Unlike mist, this loop does **not** send
event 13 to misses or occluded pets.

**Mice:** after the repeated strict-overlap check, skip state-machine
state **1**. Otherwise set the second `XBrain` element to **100**, then
call `DetachSprites(-1, 666)`. This is the **reverse order** of mist's
detach-then-brain update. There is no mist-style source-property check or
assignment to mouse byte `+0x3da4`.

**Remaining candidates:** after another strict-overlap check:

1. Set adjective **14** to **1** only when its current value is zero.
   Retain other values.
2. If target adjective **2 = 5** and adjective **7 != 4**, call bowl
   `SetRush(3)` through primary `+0x2f0`.
3. Separately reread adjective 2; if it equals **31**, call seed
   `SetRush(3)` through `+0x2f8`.

There is no mist-kind/owner-property branch or adjective-17 increment here.
The called bowl/seed methods retain their own refill/growth gates; this does
not guarantee three growth steps. No direct RNG call occurs in the base's
local update, but its virtual callees, scripts and foley are not RNG-free.

#### Host entry and concrete sound ownership

`AddInHostExtraCode` stops the cached sound and plays foley 6 only when both
the pouring flag and sound-handle validity test pass. It then clears the
flag **before** forwarding the original Host argument to
`ToySprite::AddInHostExtraCode` at `0x4ebdb0`. It adds no local `"PourC"`
or filmstrip reset. This is a separate cleanup route from the update's
contact-loss and held-gate paths.

`Sprite_WCan_X1` in `Watering Can.toy` is the only installed direct
descendant. It inherits 184/187 primary pointers and every Host pointer.
Its local overrides are deletion, extra initialization (`+0x2e4`) and
foley (`+0x2a8`).

The initializer at DLL VA `0x10001110` skips all assignments and draws
when its first boolean is false. On true it sets:

- `2=37`, `6=10`, `7=13`, `8=100`;
- three random ranges, in order: `9=90..100`, `10=28..32`, `26=15..25`.

The foley switch at `0x100011c0` has these exact branches:

| Event | Action |
| --- | --- |
| 0 | One draw; play index `3 + (rand() >> 2) % 3`. |
| 1 or 4 | Call `PlaySurfaceContactSound`, then one draw for index `(rand() >> 2) % 3`. |
| 5 | Same index 0..2 draw, but **without** the surface-contact call. |
| 7 | Play index **6**, looping, then copy the returned handle's five dwords into root `+0x3c6c`. |
| 6 | Play index **7**, non-looping. The base's cleanup performs the preceding stop when appropriate. |
| Other, including 2 and 3 | Forward event and flavor to the parent through executable ordinal **5666**. |

All indexed calls use volume 100 and final arguments `(0, 0)`; only event 7
passes the loop flag `true`. Unlike flying-disk and stick foley, the indexed
sound for events 1/4 is not gated by a surface value or speed test. Handled
events ignore flavor.

Saved-project analysis recovered both missing DLL methods at verified vtable
entries. Native byte tests preserve the geometry, start/loop/stop ordering,
Case threshold, current-grabber argument and mouse-effect order despite
ambiguous decompiler stack temporaries. Resource payloads, downstream pet
reactions and the browser watering implementation remain separate work.

### Traced engine base: `Sprite_Tugs`

`Sprite_Tugs : ToySprite3D` uses primary table `0x5b4da8` with 206 pointers,
one more than its parent. Only deletion slot `0x000`, attachment slot `0x2b0`
and the added non-const hold-point slot `0x334` differ. Its rotation exports
are folded aliases: class-specific names do **not** imply changed pointers
relative to the parent. Host table `0x5b4d74` has root offset `0x3430`;
Banner and XSmartObject tables are `0x5b4d64` and `0x5b4d54`, at root offsets
`0x364c` and `0x3ca8`.

| Entry | Native VA | Behavior |
| --- | --- | --- |
| Constructor | `0x4a5a00` | Parent construction, storage flags and tug defaults |
| Host `RunUpdate` | `0x4a5b30` | Shared milk/tug parent-update-then-tugging wrapper |
| Grabbed X/Y/Z | `0x494610` | Zero, no local RNG |
| Resting X/Y | `0x4a5b50` | Zero for either boolean, no local RNG |
| Resting Z | `0x494680` | One draw: `(rand() >> 2) % 17 - 8`, for either boolean |
| Non-const `GetHoldPoint` | `0x4a5b60` | Signed gate, then inherited hold or model-ball-4 projection |
| `GetFreeBallToAttachTo` | `0x4a5bd0` | Fixed selector-dependent output pair |

The constructor enables `Baskable`, `Caseable`, `Holeable` and `Presable`
at `+0x365c/+0x365d/+0x365e/+0x3660`. It also enables byte `+0x2d38`,
an input to the shared swing behavior; its original field name remains
unresolved. Raw tug defaults are:

| Root-relative field | Initial value |
| --- | ---: |
| `+0x3c68` | 13 |
| `+0x3c6c` | 16 |
| `+0x3c70` | true |
| `+0x3c74` | 100 |
| `+0x3c78` | -64 |
| `+0x3c8c` | 64 |
| `+0x3c7c/+0x3c80/+0x3c84/+0x3c88/+0x3c90/+0x3c94/+0x3c98` | 0 |

These are not bowl counters. The shared alignment/placement helpers now
identify `+0x3c68/+0x3c6c` as the toy's mouth/hand model-ball selectors
(13/16 initially), and `+0x3c74` as the alignment target-distance cap.
Those selectors are distinct from the hold method's model ball 4 and the
pet's universal-ball IDs below. The fields' complete lifecycle and original
source-level names have not been reconstructed.

#### Hold projection, attachment and update order

The added hold-point interface is distinct from generic slot `0x034`
(`0x48d490`) and AlpoSprite's const slot `0x03c` (`0x4a8180`).
It compares signed `+0x3310` against -1:

- Greater than -1: call the const AlpoSprite hold method directly.
- Less than or equal to -1: start with a zero point, then call
  `XBallz::GetBallOffset` (`0x455140`) using the toy's XBallz at `+0x3080`,
  BallState at `+0x31b8`, virtual draw rectangle and **toy model ball 4**.
  There is no explicit local null guard.

The attachment method writes both outputs in every branch, with no search
or random draw:

| First selector (`E3DToyAttach`, numeric) | Second selector | Output 1 | Output 2 |
| --- | --- | ---: | ---: |
| 1 | 0 | 4 | 128 |
| 1 | Any nonzero value | 0 | 0 |
| Anything other than 1 | Any value | 3 | 64 |

The Host update is byte-identical to milk's: call
`ToySprite3D::RunUpdate` (`0x4ec570`) with the Host receiver, adjust back
by `0x3430`, then invoke root virtual `RunUpdateTugging` at slot `0x2ec`.
It is not a separate tug-specific physics implementation.

#### Shared `ToySprite3D::RunUpdateTugging`

The shared dispatcher at `0x4ec930` first checks virtual `GetGrabbing`.
If null, it returns immediately, **without** calling `ClipToPlaypen`.
Otherwise it compares the current grabber with the cursor and examines the
pet pointer at root `+0x3ca0`. The table describes how this method consumes
it; verified user-tug entry/cleanup and other clearing paths are documented
in [the lifecycle slice below](#verified-user-tug-pointer-lifecycle).

| Grabber | `+0x3ca0` | Local sequence before clipping |
| --- | --- | --- |
| Cursor | Nonnull, `+0x3c70` false | Set three aim targets; `AlignHeldToyToPet(pet)`; `PutToyInMouth(pet)` |
| Cursor | Nonnull, `+0x3c70` true | Set three aim targets; project pet ball; `AlignToPoints` with profile first byte true |
| Cursor | Null, closest-pet query returns a pet | Project pet ball; `AlignToPoints` with profile first byte false; `PutToyInHand()` |
| Cursor | Null, no closest pet | Relink the smart pointer at `+0x3358` (payload `+0x3364`) to the cursor; set only the `+0x1f58` aim target to zero |
| Not cursor | Nonnull | No local alignment or rotation reset |
| Not cursor | Null | Set adjective 10 to 40; reset rotation; zero three aim targets |

Every held branch calls virtual `ClipToPlaypen` at slot `0x208`.
The three initial aim-target assignments on the cursor/non-null-pet path
call `Fudger::SetAimTarget` (`0x469be0`) in this order:

```text
Fudger +0x1de8 <- field +0x3c84
Fudger +0x1ea0 <- field +0x3c90
Fudger +0x1f58 <- field +0x3c78
```

The closest-pet branch does not first set these targets and does not test
`+0x3c70`. Both projected alignment paths call virtual `GetSnapToUBall`
(`0x314`), convert that universal ID to the pet's model ball through the
pet's slot `0x0e8`, and project with the **pet's** XBallz/BallState/draw
rectangle. They then call `AlignToPoints` (`0x310`) with pet BallState,
the projected point, shell-global point `+0x2f8` and a temporary profile.

The profile's initialized bytes/words, relative to its temporary base, are:

| Offset | Value |
| --- | --- |
| `+0` | true for stored pet, false for closest candidate |
| `+1` | true |
| `+4/+8` | -1 |
| `+0xc/+0xd` | true / false |
| `+0x10/+0x14/+0x18` | -129 |
| `+0x1c` | -1 |

Padding is not initialized; do not model this as a zero-filled structure.
The [solver trace below](#shared-two-point-alignment-and-placement) identifies
these fields' effects without asserting their original source-level names.

On the non-cursor/null-pet path, native instructions establish the exact
evaluation and argument order that decompilation obscures:

```text
SetAdjective(10, 40)
z = GetRestingZ(true)
y = GetRestingY(true)
x = GetRestingX(true)
SetXYZRotation(x, y, z, false)
SetAimTarget(+0x1f58, 0)
SetAimTarget(+0x1de8, 0)
SetAimTarget(+0x1ea0, 0)
ClipToPlaypen()
```

For Tug Toy this is one Z random draw, not three. Its initial adjective-10
range of 28..32 is overwritten with 40 on this path. The cursor/no-pet
fallback zeroes **only** `+0x1f58`, whereas a non-cursor/non-null-pet path
does not locally reset any of these targets. The dispatcher has no direct
`rand` call; that does not make its callees or parent update RNG-free.

#### Closest-pet selection and universal-ball mapping

`FindClosestPet` (`0x4ed080`, slot `0x2f4`) queries global `0x66a820`
with `PetzMatch` table `0x5a76e0` through helper `0x41b6b0`.
Query failure returns null. On success it starts with selected index zero
and best score `INT_MAX`, then evaluates virtual `GetToyDistFromPetMouth`
(`0x304`) in list order. Only a **strictly lower** score replaces the
selection: ties preserve the first candidate. It frees the candidate buffer.

There is **no local maximum-distance cutoff**, including no comparison
against the constructor's `+0x3c74 = 100`. This is not a claim that the query
scope accepts every pet; that query's internals remain separate. The distance
helper is now traced below. The success path relies on the query supplying
a usable list.

`GetSnapToUBall` (`0x4edbc0`, slot `0x314`) reads adjective 2:
value 18 returns universal-ball numeric ID 19; every other value returns
ID 3. Tug Toy's value 35 therefore uses universal ID 3, subsequently
converted through the pet. This is not the toy's hold model ball 4.

#### Shared two-point alignment and placement

The following executable methods are shared by milk and tug toys; they are
not DLL overrides:

| Slot | Method | VA |
| --- | --- | --- |
| `0x2f8` | `PutToyInMouth(pet)` | `0x4ed1c0` |
| `0x2fc` | `PutToyInHand()` | `0x4ed290` |
| `0x304` | `GetToyDistFromPetMouth(pet)` | `0x4ed570` |
| `0x308` | `GetHandDistFromPetMouth(pet)` | `0x4ed620` |
| `0x30c` | `GetHandDistFromHandBall()` | `0x4ed6c0` |
| `0x310` | `AlignToPoints(ballState, A, B, profile)` | `0x4ed740` |

Despite the exported signature, the native `AlignToPoints` body does not
read its first `BallState const *` argument. It works on the **toy's**
BallState at root `+0x31b8`. A caller's pet BallState is not substituted for
the toy state by this method. Here A and B mean the two supplied 2D points,
not original parameter names.

##### Profile defaults and override rules

Without a profile, alignment retains the toy's two endpoint selectors and
three aim defaults, prohibits both stretching and shrinking, anchors the
first endpoint, and uses the toy's distance cap. A supplied profile has:

| Offset | Effect | Override rule / null-profile default |
| --- | --- | --- |
| `+0` | Allow positive Z-scale offset (stretching) | Boolean; default false |
| `+1` | Allow negative Z-scale offset (shrinking) | Boolean; default false |
| `+4` | First toy model-ball selector | Any nonnegative value overrides `+0x3c68`; every negative value retains it |
| `+8` | Second toy model-ball selector | Any nonnegative value overrides `+0x3c6c`; every negative value retains it |
| `+0xc` | First-endpoint anchor flag | Boolean; default true |
| `+0xd` | Second-endpoint anchor flag | Boolean; default false |
| `+0x10` | Aim target for Fudger `+0x1de8` | Exactly -129 retains root `+0x3c84`; all other values override |
| `+0x14` | Aim target for Fudger `+0x1ea0` | Exactly -129 retains root `+0x3c90`; all other values override |
| `+0x18` | Aim target for Fudger `+0x1f58` | Exactly -129 retains root `+0x3c78`; all other values override |
| `+0x1c` | Target-distance cap | Any nonnegative value overrides `+0x3c74`; every negative value retains it |

Zero is a valid endpoint override and a valid cap. These signed tests are
not interchangeable with the exact -129 sentinel. No local upper-bound
check validates the selected model-ball indices.

##### Equal-point gate and initial orientation

After reading defaults/profile, exact equality of both A/B coordinates
returns immediately. It skips all controller changes, geometry requests,
rectangle updates and state copying.

For distinct points the method:

1. Clears the aiming-bypass bytes of Fudgers `+0x1de8/+0x1ea0/+0x1f58`
   at their respective `+0x34` offsets, then sets those three aim targets
   in that order. Clearing a bypass is not setting an angle to zero.
2. Sets the toy BallState's Z-axis scale offset (`+0x10`, root `+0x31c8`)
   to zero, even if profile flags prohibit scale fitting.
3. Writes the BallState rotation field at `+0x48` (root `+0x3200`) as:

   ```text
   roundHalfAway(atan2(B.x - A.x, B.y - A.y) * 256 / (2*pi))
   ```

The `atan2` operands are deliberately **dx, dy**, not the usual dy, dx.
The native `fpatan` stack order and constant loads establish this.
There is no local angle normalization after rounding. The divisor at
`0x66ad58` is initialized from the stored `2*pi` at `0x5bc150` by startup
function `0x4eb730`, registered at `0x639e6c`; it is not the zero value
visible in the unloaded global data.

##### Two scale-fitting passes

The loop runs **exactly twice**, even when both scale permissions are
false. Each iteration calls `GetCartesianCoordinates` and projects the
selected first and second toy model balls with `XBallz::GetBallPoint`
(`0x455190`), using the current rectangle at root `+0x32bc..+0x32c8`.
The selected ball arguments are present in native code; the initial
decompilation incorrectly omitted them.

If neither scale permission is enabled, it skips only the fitting arithmetic.
Otherwise, for ordinary finite, representable coordinates:

```text
L = roundHalfAway(distance(projectedFirst, projectedSecond))
D = min(roundHalfAway(distance(A, B)), cap)
if L != 0:
    zOffset = truncTowardZero((baseScale + zOffset) * D / L) - baseScale
    if not allowStretch and zOffset > 0: zOffset = 0
    if not allowShrink and zOffset < 0: zOffset = 0
```

`baseScale` is BallState `+0x14` (root `+0x31cc`); `zOffset` is `+0x10`.
The existing coordinate-factor trace confirms that the latter is added
to the base for the Z axis. The second pass uses the first pass's offset;
there is no convergence loop and no division when rounded L is zero.
The cap is upper-only: there is no separate lower clamp on an inherited
negative cap and no generic clamp on the resulting scale.

Preserve the native arithmetic distinctions rather than replacing them
with a higher-precision distance utility: the fitting path squares and
sums **signed 32-bit integer** coordinate differences before floating-point
square root. Its scale multiplication is also 32-bit before signed division.
The three query helpers below instead square converted floating-point
differences. Overflow behavior is not made safer by this reconstruction.

##### Final projection, anchoring and state copy

After the two iterations, the method makes a final coordinate request and
projects both selected endpoints again. `GetBallPoint` itself also calls
`GetCartesianCoordinates`: there are three explicit coordinate requests
plus six through point projection, not evidence of nine full recomputations
when the coordinate cache can be reused.

Let P/Q be the final first/second projected toy points. The anchor flags
select the rectangle translation:

| First flag | Second flag | Translation |
| --- | --- | --- |
| false | false | Componentwise `truncTowardZero(((A-P) + (B-Q)) / 2)` |
| true | false | `A-P` |
| false | true | `B-Q` |
| true | true | No translation |

Midpoint division truncates toward zero, not floor and not half-away rounding.
Every distinct-point path, including both flags true, calls virtual
`SetDrawRect` (`0x02c`) and then copies toy BallState `+0x31b8` into
`+0x3084` via `BallState::operator=` (`0x4512b0`).
The equal-point early return skips both operations.

For the dispatcher profiles above, a stored pet permits both stretching
and shrinking; a closest-pet candidate permits only shrinking. Both use
the toy's endpoint selectors, aim defaults and cap and initially anchor
the first endpoint to the projected pet point. On the closest-pet path,
the subsequent `PutToyInHand` then moves the hand endpoint to the cursor.
Do not assume both targets remain exact after a capped or one-sided fit.

##### Mouth/hand placement and distance queries

`PutToyInMouth` projects the toy model ball selected by `+0x3c68`.
It separately obtains `GetSnapToUBall`, converts through the pet's
slot `0x0e8`, and projects that model ball using the pet's own
XBallz/BallState/draw rectangle. It translates the toy's current rectangle
by **pet point minus toy point**, preserving width/height, and calls
`SetDrawRect`. `PutToyInHand` instead projects toy selector `+0x3c6c`
and translates by **shell point `+0x2f8` minus toy point**.

These are positioning helpers: neither locally establishes ownership,
writes `+0x3ca0`, clips to the playpen, nor directly draws random numbers.
They do not replace the separate attachment lifecycle or the dispatcher's
clipping step. There are no local null-pet or model-index guards.

The three distance helpers measure the corresponding projected endpoints:

| Method | First endpoint | Second endpoint |
| --- | --- | --- |
| `GetToyDistFromPetMouth` | Toy `+0x3c68` model ball | Converted pet snap ball |
| `GetHandDistFromPetMouth` | Shell point `+0x2f8` | Converted pet snap ball |
| `GetHandDistFromHandBall` | Shell point `+0x2f8` | Toy `+0x3c6c` model ball |

They subtract signed integer coordinates, convert the differences to x87,
square/add/square-root in floating point, then call the CRT `_ftol` thunk
at `0x594300`. For nonnegative finite in-range distances this truncates
toward zero. It is **not** the fitting path's half-away rounded distance.
Consequently closest-pet selection compares truncated distances: different
real distances in the same integer interval tie and retain the first pet.
None of the three distance helpers locally applies the alignment cap.

Eleven additional tests pin these six shared methods, complete body bounds,
profile sentinels, early-return ordering, registered radians, two-pass fitting,
endpoint arguments, sign clamps, all four anchor modes, state-copy order,
placement deltas and the rounding/truncation distinction. All 24 targeted
alignment/tug/coordinate-factor/rounding checks pass.

The saved eight-method PyGhidra batch took 19.78 seconds without reanalysis.
Native bytes remain authoritative where decompilation loses Point return
buffers, endpoint arguments or floating-point operands. The next trace
extends this to pet-facing rotation and user-tug entry/cleanup, not the
entire pet state machine or browser integration. No original binary was
executed or changed.

#### Pet-facing rotation modes

`AlignToPet` (`0x4ecc30`, slot `0x2f0`) dispatches on root `+0x3ca4`.
Its exported arguments are `(pet, bool, bool, bool)`. Only the general
branch consumes the three booleans; modes 2 and 3 use their own rules.
The role names below describe observed effects, not recovered source names.

| Mode | Local alignment path |
| --- | --- |
| 2 | Project pet universal balls 21 and 20, then use midpoint two-point alignment without scale fitting |
| 3 | Aim from pet universal ball 20 toward its snap point, then put the toy in the pet's mouth |
| Any other value | Copy selected pet rotation fields, then apply mode-indexed toy aim defaults |

**Mode 2:** convert universal ID 21, then 20 through the pet's `0x0e8`
slot, projecting each with its own XBallz/BallState/draw rectangle. Pass
those points to `AlignToPoints` in that order. The final temporary profile
has **all four boolean flags false**: no stretch, no shrink, and neither
endpoint individually anchored. It retains the default model-ball selectors,
aim targets and cap via negative/sentinel values. Although the profile is
initially built with first-anchor true, native writes clear it before the
call. The result is the already-traced midpoint translation, not first-point
anchoring. Rotation, scale-offset reset and geometry requests inside
`AlignToPoints` still occur for distinct points.

**Mode 3:** first set Fudger `+0x1f58`'s aim to 12, then `+0x1ea0`'s
aim to 64. This path does not locally set `+0x1de8` to a new default.
Project pet universal ball 20 and then the toy-selected `GetSnapToUBall`
converted to the pet's model index. Use the angular calculation below with:

```text
x = petSnap.x - petBall20.x
y = petBall20.y - petSnap.y
```

After the optional angular updates, always invoke virtual `PutToyInMouth`,
including when the angular gate fails.

**General branch:** let `includeExtra` be the second boolean and
`preserveYaw` the third. Read the following pet root-relative fields:

```text
x = NormalizeAngle(pet[0x31fc] + (includeExtra ? pet[0x3210] : 0))
y = preserveYaw ? 666 :
    NormalizeAngle(pet[0x31f8] + (includeExtra ? pet[0x320c] : 0))
z = NormalizeAngle(pet[0x3200] + (includeExtra ? pet[0x3214] : 0))
SetXYZRotation(x, y, z, firstBoolean)
```

The source order is X, Y, Z; native argument pushes establish the four-argument
setter call despite misleading decompiler stack expressions. The normalizer
uses the native inclusive -128..128 range. **666 is not normalized into an
angle**: the setter skips any component outside that range, leaving that
component's controller unchanged. The first boolean selects immediate
`SetFudgerNow` versus `SetAimTarget`. On the latter path, only accepted
components have their aiming-bypass bytes cleared.

The setter maps X/Y/Z to Fudgers `+0x350/+0x1e0/+0x298`. Afterwards,
the general branch sets auxiliary aim targets in this order:

| Fudger | Root-relative source |
| --- | --- |
| `+0x1de8` | `+0x3c88 + 4*mode` |
| `+0x1ea0` | `+0x3c94 + 4*mode` |
| `+0x1f58` | `+0x3c7c + 4*mode` |

Modes 0 and 1 are explicitly written by cleanup. There is no local index
validation for other values reaching this general branch; do not silently
clamp the mode or reinterpret these fields as unrelated counters.

**Common tail:** all three mode paths mark the **pet** dirty twice:
first with the toy's virtual draw rectangle, then with the toy's region
at `+0x160`, both with boolean false. These are `SetDirty` slots `0x048`
and `0x044`, not calls that move the pet. Even a mode-2 equal-point solver
return still reaches this common tail.

#### Held-to-pet angular calculation

`AlignHeldToyToPet` (`0x4ed340`, slot `0x300`) projects the pet's converted
snap ball. Its vector differs from mode 3:

```text
x = petSnap.x - shellPoint.x
y = shellPoint.y - petSnap.y
```

Both paths then use the toy's **current** BallState angle at root
`+0x31f8`, not the pet's angle, to compute:

```text
q = truncTowardZero(cosTable[toy[0x31f8]] / 5)
r = truncTowardZero(sqrt(y*y + q*q))
if (r != 0 or x != 0) and (q != 0 or y != 0):
    a = roundHalfAway(atan2(r, x) * 256 / (2*pi))
    b = roundHalfAway(atan2(q, y) * 256 / (2*pi))
    SetAimTarget(toy + 0x298, a - 64)
    SetAimTarget(toy + 0x350, b)
```

The -64 is applied **after** rounding. The two angle conversions use x87
`fpatan` and inline signed half-away rounding. The intermediate square
sum is 32-bit integer arithmetic before square root; r is truncated with
`_ftol`, not rounded. If the gate fails, both of these existing aim targets
remain untouched.

The held helper always finishes with `PutToyInHand`, even when no angular
update occurred. It does not itself call `PutToyInMouth`, dirty the pet,
or clip to the playpen. The dispatcher's non-stretch stored-pet path calls
this helper and **then** `PutToyInMouth`, so hand placement occurs before
the subsequent mouth placement. The separate mode-3 path instead ends
directly with mouth placement.

The cosine lookup is a signed-angle table, not a byte array. `InitMath`
(`0x490590`) builds 257 entries for angles -128..128, rounding
`256*cos(angle*pi/128)` half away from zero. Storage begins at `0x669274`;
the centered pointer `0x669474` permits signed indexing. The stored pi at
`0x5ab4d8` is copied to `0x669688` by startup function `0x490e10`,
registered at `0x6395d8`. Both angular paths read this table directly,
without local wrapping or bounds checks. Signed division makes q range
from -51 to 51 for initialized valid entries. Native `InitMath` also seeds
the CRT RNG; it was inspected as bytes, not executed for this research.

#### Verified user-tug pointer lifecycle

The stored pet reference `+0x3ca0` and alignment mode `+0x3ca4` are separate
from the smart pointer at `+0x3358` used for the swing target:

- `ToySprite3D` construction initializes the pet reference to null and
  mode to **1**.
- On its first-boolean entry path,
  `StateUserTugToyTugging::Execute` (`0x57c950`) takes the toy from pet
  field `+0x4a9c`, writes the pet pointer into toy `+0x3ca0`, and writes
  mode **3**. It calls the pet's `SetControlSprite` with
  `(toy, -1, 0, petModelBallForUBall3, 13)`, then hides toy model ball
  **13**. This is a literal ball number, not a read of `+0x3c68`.
- Its second boolean invokes virtual `EndUserTugToyTugging` (`0x628`)
  and returns. Entry handling precedes this check, so both booleans true
  perform setup and then cleanup.
- `EndUserTugToyTugging` (`0x57d240`) conditionally calls
  `DetachSprites(-1, 666)` when pet byte `+0x4b88` is false. If the target
  at `+0x4a9c` is nonnull, it clears toy `+0x3ca0`, then selects mode **1**
  when pet field `+0x330c` equals that toy, otherwise mode **0**. It shows
  literal toy model ball 13 again. These tests occur after the conditional
  detachment, not on a saved pre-detachment relationship.
- Cleanup resets pet Fudgers `+0x578`, `+0x630`, `+0x6e8` in that order,
  including when the target pointer is null. It does not locally clear
  pet `+0x4a9c`. It also conditionally changes a shell-owned object's
  float setting from the stored `0.3f` to `1.0f` through helpers
  `0x52e620/0x52e6c0`; their broader timing semantics remain separate.

The native visibility helper writes `!show` into the selected ball's hide
byte, confirming false hides and true shows. The lifecycle's plain stores
to toy `+0x3ca0` are not smart-pointer unlink/relink operations.

Two other clearing paths are verified:

- `ToySprite3D::RunClicksDropped` unlinks/clears the swing smart pointer,
  then clears `+0x3ca0` before its speed-dependent rotation behavior.
  This clearing does not also assign `+0x3ca4`.
- `Area::RealExitArea` clears `+0x3ca0` on listed objects that pass the
  toy classification and have adjective 5 equal to 100. This is not an
  unconditional write to every sprite at that offset.

This entry/cleanup slice is extended by the update and `PlanTugOnSprite`
completion traces below. Other attachment and feeding states also use
these fields; next-goal selection, target-reference release and the full
ownership system remain separate work.

Twelve new byte-level tests cover the two rotation helpers, mode profiles,
boolean roles and 666 sentinel, signed trig arithmetic, pet dirty regions,
entry/cleanup control and visibility, and distinct pointer-clearing paths.
All 35 targeted pet-facing/tug/alignment/shared-rounding checks pass.
The seven-method supporting PyGhidra batch reused the saved executable
without reanalysis in 21.54 seconds. Browser behavior remains unchanged.

#### User-tug update decisions

The complete `StateUserTugToyTugging::Execute` body occupies `0x619` bytes
at `0x57c950`. It includes the action-selection block at `0x57cecc`
**after** an earlier return, ending with a jump back into the common
action path at `0x57cf64`. Stopping a trace or hash at the first return
would omit most of the state.

`PetSprite::UserTugSprite1` (`0x4f5870`) first assigns its argument to
the smart pointer at `+0x4b10` (payload `+0x4b1c`), preserving unlink/relink
semantics. It then calls `ResetStack(0, 5)` and requests numeric state
`0x3d` through `NewState`. The update described here follows the previously
documented entry handling; a true exit boolean still cleans up and returns
before any distance sampling.

The relevant working fields on the pet are:

| Field | Role in this update |
| --- | --- |
| `+0x4a9c` | Current toy pointer |
| `+0x4b1c` | Saved target reference used during reattachment |
| `+0x4b30` | Current numeric unified action, initially `0xcd` |
| `+0x4b6c` | Finish-pending latch, initially false |
| `+0x4b88` | Suppresses cleanup's detachment after reattachment; initially false |

These are observed roles, not recovered source-level member names.

##### Distance samples and update ordering

Every non-exit update, even with the finish latch set, samples:

1. T: the toy model ball selected by `+0x3c6c`, projected through the
   toy's XBallz, BallState and draw rectangle.
2. P: pet **universal ball 3**, converted through `MapFromUBall` and
   obtained with the pet's virtual `GetBallPoint`.
3. C: the cursor's virtual hold point at slot `0x034`.

This path does not use the toy's `GetSnapToUBall` or read the shell point
directly. Define:

```text
delta = roundHalfAway(distance(P, C)) - roundHalfAway(distance(P, T))
stretch = toy BallState Z-scale offset at root +0x31c8
```

Each distance is independently rounded before subtraction. It is not
`distance(C, T)`, and not a rounded difference of two real distances.
Coordinate differences, squares and sums use 32-bit integer arithmetic
before x87 square root. Both delta and stretch are saved before later
attachment/animation calls; the cursor-loss path restores those samples
before continuing its threshold tests.

##### Feedback draws happen before cursor-hold testing

When the finish latch is false, the method makes two direct `rand` calls
in this order, each converted to `(rand() >> 2) % 100`:

- Sample below **5**: only then query `GetLayeredFramesRemaining(2)`.
  If the result is exactly zero, call `PushDogLayeredAction(0x2d3, 1, 2)`.
  That helper itself checks adjective 1 equals 1 before pushing the
  raw dog action. Non-dog callers still spend the sample.
- Sample below **10**: call `MapAndPlayPetSound(0x26)`.

The cursor-held predicate is evaluated only after both draws. The first
sample is not skipped merely because a layered animation is already busy.
These are direct-call counts; action/sound callees may consume more RNG.
With the finish latch already true, feedback, cursor-loss handling and
break-threshold handling are all skipped, but sampling and the script gate
still run.

##### Cursor loss: attachment before finish selection

`IsSpriteBeingHeldByCursor1` (`0x4b5710`) returns true when the supplied
object's current grabber is the cursor **or the object itself is the
cursor**. Null returns false. It is not merely a non-null grabber test.

When that predicate is false for the current toy, the state first calls:

```text
AttachSprite(toy, petModelBallForUBall3, 1, -1, savedTarget, true, 0)
pet[0x4b88] = true
toy[0x3ca4] = 1
```

The first numeric 1 is the `E3DToyAttach` argument; the final 0 is the
`EStackMode` argument. The native stack setup establishes all seven
arguments despite the decompiler's misplaced temporaries.

It then selects whether to queue finish action `0xd5`:

| Current `+0x4b30` | Queue `0xd5`? | Extra direct RNG |
| --- | --- | --- |
| `0xce` | Always | None |
| `0xcd` | Percentage sample below 50 | One draw |
| Anything else | No | None |

If not selected, it requests plan-step status **3** and returns immediately.
If selected, it sets the finish latch, calls `ResetStack(2, 5)`,
`SupressNextAutoTransition()`, and `PushUAction(0xd5)`.
There is no direct cleanup call on that path.

Crucially, queueing `0xd5` does **not** return or re-test the finish latch.
The same update proceeds to the break test using its saved distance/scale
samples. That later branch reads the action field again; do not model
cursor loss and excessive pull as mutually exclusive update outcomes.

##### Excessive-pull branch

This branch triggers only when **delta > 50 or stretch > 30**. Equality
at 50/30 does not trigger it. Its finish-action selection is:

| Current `+0x4b30` | Queue `0xd1`? | Extra direct RNG |
| --- | --- | --- |
| `0xd3` | Always | None |
| `0xcb` | Percentage sample below 50 | One draw |
| Anything else | No | None |

If selected, set the finish latch, reset stack `(2, 5)`, suppress the next
auto-transition, push unified action `0xd1`, then **immediately** call
`EndUserTugToyTugging`. Execution still continues to the script gate.
This differs from the cursor-loss `0xd5` path, which does not directly
call cleanup.

If not selected, call `ResetLayeredAction(0)`, then
`PushLayeredUAction(0x209, 1, 0)`, request plan-step status 3 and return.
Do not confuse layered unified action **`0x209`** with finish action
**`0xd1`**; their decimal values and mapping paths differ.

##### Script gate and normal action transitions

All paths that reach this stage call `PetSprite::PopScript(&flags)`.
If its boolean result is true, return without examining flags. Otherwise,
return unless flags bit 0 is set. The existing helper trace establishes
why: same-tick suppression returns true without writing the output; on
other calls it advances the script and returns its completion flags.
This is not a side-effect-free "is animation finished" predicate.

When the gate permits progress and the finish latch is set, request
plan-step status 3 and return. Otherwise, choose the next unified action
from the saved samples:

| Condition, in order | Action-field update |
| --- | --- |
| delta < 0 and stretch == 0 | `0xcd` becomes `0xce`; every other action becomes `0xcd` |
| Otherwise, delta <= 20 and stretch <= 0 | `0xce` becomes `0xcd`; `0xd3` becomes `0xcb`; all others remain unchanged |
| Otherwise | `0xcb` becomes `0xd3`; every other action becomes `0xcb` |

Only the final row's `0xcb` to `0xd3` transition first sets the yaw
Fudger at `+0x1e0` to aim rate 100 and queues this native word stream:

```text
[0x40000061, signedCursorWordAt0x3694, pet[0x3e04], pet[0x3e08], 3, 0x40000063]
```

Then the common path pushes the selected UAction. Whenever the selected
field is `0xd3`, it additionally queues:

```text
[0x40000061, 0, 0, 0, 0, 0x40000063]
```

The cursor word is **sign-extended from 16 bits**, not zero-extended.
Preserve stream-before-action-before-zero-stream order rather than
collapsing them into one setter. The state finally calls `PopScript`
again with an output pointer and ignores its result. The command is now
identified as `targetSprite4`; its target-set/clear behavior is traced
below. The corresponding browser behavior is not implemented.

##### Action maps and plan completion boundary

These numbers are **unified** action IDs, not raw SCP group indices.
The executable's existing species tables map the IDs used here as follows:

| UAction | Cat group | Dog group |
| --- | ---: | ---: |
| `0xcb` | -1 | 399 |
| `0xcd` | -1 | 403 |
| `0xce` | -1 | 401 |
| `0xd1` | -1 | 495 |
| `0xd3` | -1 | 742 |
| `0xd5` | -1 | 537 |
| `0x209` | 859 | 358 |

For `PushUAction`, a -1 mapping takes its native diagnostic/fallback path,
then pushes fallback group 330 for adjective-1 value zero, otherwise 273.
It does not simply skip the request or treat -1 as a valid group.
This does not establish whether normal game plans route cats into this
state; it records what these helpers would do.

The three local exit sites call the GoalManager at pet `+0x3d50`,
slot `0x05c`, resolved to `SetPlanStepStatus` (`0x51bb30`).
It stores numeric status 3 and dispatches its update virtual. This state
does not directly select a named next state such as snagging. The
`PlanTugOnSprite` continuation is traced below; selection of the next goal,
target release and the remaining attachment mechanics are still separate.

Twelve tests cover the complete state including its post-return block,
entry scheduling, point identity and rounded-difference metric, RNG order,
cursor predicate, asymmetric finish/cleanup paths, strict thresholds,
same-tick/completion gates, action-transition boundaries, signed script
streams, and species maps/fallback. The five-method supporting PyGhidra
batch reused the saved project without reanalysis in 21.37 seconds.
Original binaries and browser runtime behavior are unchanged.

#### Tug script targeting and plan continuation

##### `targetSprite4` is a target-reference command

The original SCP descriptor table identifies opcode `0x40000061` as
**`targetSprite4`**, with four operands and type signature `o###`.
Opcode `0x40000063` is the zero-operand `endPos` marker.
The main `PopScript` dispatch maps the former through index 57 to
`0x4844b7`; this is not part of the separate block-command sub-switch.

The first operand is passed to virtual slot `0x118`,
`CharacterSprite::GetSpritePtrFromGenericType` (`0x4b6950`).
For signed values >= 100, that helper searches the registered sprite
array and returns the first object whose 16-bit `+0x3694` matches.
No match returns null. Smaller values use generic-token handling; negative
values return null rather than becoming large unsigned IDs.
Thus the tug stream's sign-extended cursor word is a **sprite identifier**,
not a yaw angle.

The handler has two materially different paths:

| First operand | Native effects |
| --- | --- |
| Nonzero | Resolve the sprite; update the smart target reference at root `+0x3368` (payload `+0x3374`); store focus width, height and divisor at `+0x305c`, `+0x3060`, `+0x3064` |
| Zero | Unlink and clear the target reference if non-null; consume operands 2/3/4 without assigning those parameter fields |

The nonzero path still stores the three parameters if lookup returns
null, or if the resolved pointer is unchanged. Changing the pointer
preserves the native link-list detach/relink operations; it is not just
a raw pointer write.

On the zero path, the three ignored operands still pass through the
literal/random-value reader. A `0x4000002f` marker invokes
`Stack::ResolveRand` even though the result is discarded. The actual
tug clear packet contains literal zeros, so it needs no such operand draws.

Consequently, the `0xcb` to `0xd3` sequence is:

1. Set the yaw Fudger's aim rate to 100.
2. Queue `targetSprite4(cursorId, pet[0x3e04], pet[0x3e08], 3)`.
3. Push unified action `0xd3`.
4. Queue `targetSprite4(0, 0, 0, 0)`.
5. Invoke the existing script advancement gate.

This brackets the queued action with target setup/clear; it is **not**
a pair of immediate rotation assignments. In particular, the clear
packet does not reset the three stored parameter fields to zero.
The following consumer trace establishes what those parameters do.

##### Live target steering and focus-hit reporting

The target consumer at `0x484ac9` is part of the tail of
`ScriptSprite::PopScript`, after script advancement and its exhaustion
check. A null target skips this block. Otherwise, it:

1. Gets the target's virtual hold point (`0x034`).
2. Calls the actor's `SetTargetLocation(point)` (`0x0c0`).
3. Calls `MakeFocusRectBall` (`0x0d0`) using the actor's **key-ball entry
   0**, stored focus width/height, and stored divisor.
4. Rereads the target reference and gets its virtual hold point again.
5. Tests that second point against the rectangle; a hit adds return
   mask **`0x02` (bit 1)** without replacing other result bits.

Do not collapse the two hold-point calls into a single cached sample.
The target-reference field `+0x3374` is also distinct from the later
eyes/head tracking reference at `+0x3384`.

The point test is half-open on both axes:

```text
left <= target.x < right
top  <= target.y < bottom
```

The native `PopScript` return preserves that mask. It is **not** the
script-completion mask `0x01` (bit 0); the two can coexist. The
user-tug state tests only mask `0x01` after its same-tick gate, so entering
the focus rectangle does not by itself finish that state.

##### Yaw steering uses a different key ball

`SetTargetLocation` (`0x480a70`) projects **key-ball entry 9**, using
the current BallState and a copy of the actor's virtual draw rectangle.
The key-ball table starts at model metadata `+0x874`; entry 9 is at
`+0x898`. These are LNZ `[Key Balls]` entries, **not universal-ball
indices**. In particular, steering and focus projection use different
entries; neither should be replaced with the tug toy's mouth selector.

Let K be that projected steering point and T the target hold point:

```text
dx = K.x - T.x
dy = K.y - T.y
yawAim = NormalizeAngle(roundHalfAway(atan2(dy, dx) * 256 / (2*pi)) + 64)
```

The +64 occurs **after** signed half-away rounding. If both differences
are zero, the helper leaves the existing aim untouched. Otherwise it
calls only `SetAimTarget` on the yaw Fudger at root `+0x1e0`; it does not
force the current angle or replace the previously selected aim rate.
The full-turn constant comes from `0x5aa770`, copied to `0x668ae8`
by the registered initializer at `0x47e640`.

##### Focus dimensions and orientation-dependent offset

`MakeFocusRectBall` (`0x47f6f0`) projects the supplied model ball using
the current BallState/draw rectangle, then delegates to `MakeFocusRect`
(`0x47f630`, virtual `0x0cc`). The three numeric command operands are:

- **w**: rectangle width, stored at root `+0x305c`.
- **h**: rectangle height, stored at root `+0x3060`.
- **d**: depth divisor, stored at root `+0x3064`.

`ResetParams` initializes d to **4**; the tug setup packet overrides it
with **3**. The rectangle helper performs a signed integer division by d
with no local zero-divisor guard.

It normalizes the **current** pitch (`+0x31fc`) and yaw (`+0x31f8`),
not the Fudgers' newly requested aims. The rectangle's center is offset
from the projected focus point P:

```text
R = trunc(sqrt(w*w + h*h))
D = truncDiv(R, d)
offsetX = truncDiv(sin256[yaw] * cos256[pitch] * D, 65536)
offsetY = truncDiv(sin256[pitch] * D, 256)
center = P - (offsetX, offsetY)
halfWidth = truncDiv(w, 2)
halfHeight = truncDiv(h, 2)
rect = (center.x - halfWidth, center.y - halfHeight,
        center.x + halfWidth, center.y + halfHeight)
```

Here `truncDiv` rounds toward zero, including negative values. The
hypotenuse squares/sum are evaluated in x87 floating point, **not** as
32-bit integer products. Its truncated result is used as a signed
32-bit integer; the displacement products and coordinate arithmetic
use native 32-bit intermediates. Do not move those products into floating
point or replace signed truncation with floor division.

The sine/cosine tables are the native 256-scaled, half-away-rounded
tables initialized by `InitMath`. Their centered pointers are
`0x669070` and `0x669474`, respectively.

Positive odd sizes lose the unmatched pixel: w=101, h=51 produces
100-by-50 bounds, not 101-by-51. A half-size of zero yields an empty
axis under the half-open hit test. There is no local size clamp or
extra inclusive-edge pixel.

Target steering and this hit test happen **before** the later
`UpdateFudgers` call at `0x485167`. The focus rectangle therefore does
not predict the rotation just requested by the yaw helper. Clearing
the target stops subsequent steering/hit checks but does not reset
the saved parameters or the last yaw aim.

Ten regressions cover both live samples, the two key-ball entries,
signed yaw rounding, focus projection, floating-point hypotenuse versus
integer displacement arithmetic, signed half-sizes, half-open hit
boundaries, return masks, update order, defaults and trig provenance.
Three cached PyGhidra batches completed without reanalysis in
18.99-20.34 seconds each; native instruction evidence is retained locally.
This documents shared behavior without adding browser runtime support.

##### Step completion is not the same as whole-plan success

The GoalManager's active GoalToken is at manager `+0x14`. Its PlanToken
starts at GoalToken `+0x40`, so the field written by
`SetPlanStepStatus(3)` at GoalToken `+0x74` is PlanToken **`+0x34`**.
Do not confuse it with the whole-goal status at GoalToken `+0x34`.

`SetPlanStepStatus` immediately calls `UpdateGoals` through slot `0x014`.
If goal processing is disabled (manager byte `+0x20` is zero), that method
returns without dispatching the plan; the status write still happened.
For an active goal with goal status 1, `UpdateGoals` passes the embedded
PlanToken to `UpdatePlan` (`0x51cbd0`).

`UpdatePlan` interprets the plan status before dispatching:

| PlanToken `+0x34` | Relevant transition |
| --- | --- |
| 3 | `MoveToPhase(token, 2)` |
| 4 | `MoveToPhase(token, 3)` |
| 5 | `AdvanceToNextStep(token)`, set status 1 and resume index `+0x4c` to -1 |

The position at PlanToken `+0x38` combines a step and one of four phases.
`MoveToPhase` replaces its signed remainder modulo 4 with the requested
phase. `AdvanceToNextStep` removes that remainder, adds 4, and zeros
the step counters at `+0x48` and `+0x40`. `MoveToPhase` does not reset
those counters. Preserve signed C++ remainder semantics rather than
substituting an unsigned mask for all inputs.

Dispatch goes through pet virtual `DispatchPlans`, then `MapPlan`
(identity in the base pet table), and the registered plan's virtual
`Execute`. The registry validates the numeric index and non-null entry.
Neither the manager nor this dispatcher hard-codes a next pet state.

##### `PlanTugOnSprite` continues to reward/success

The plan's primary table is `0x5bf080`; slot `0x004` resolves to the
exported `PlanTugOnSprite::Execute` at `0x56d060`. Its user-tug step
has this verified sequence, assuming callbacks retain the same plan ID:

| Position at PlanToken `+0x38` | Behavior |
| --- | --- |
| `0x08` | Save resume index 0 and call `UserTugSprite1(token[0x14])` |
| `0x09` | Ongoing phase; common logic can fail if that sprite enters a container |
| `0x0a` | Completion phase; common logic sets plan status 5 and synchronously calls `UpdatePlan` again |
| `0x0b` | Failure phase; common logic calls `PlanFailure` |
| `0x0c` | Obtain the active goal's target, call `HandleRewarded(target, emptySprite, true, false)`, then `PlanSuccess` |

After entry at `0x08`, the manager's post-dispatch rule moves a phase-0
position to phase 1. A later tug-state status-3 request therefore moves
`0x09` to `0x0a`; the nested status-5 update advances to `0x0c`.
This is a synchronous chain of calls, not necessarily one phase per
game tick. The plan checks its saved ID against token `+0x04` before
its common phase logic, guarding against callbacks that change the plan.

`PlanSuccess` writes **whole-goal** status 3 and calls `UpdateGoals`
again. This is distinct from the original **plan-step** status-3 write.
All three local completion sites in the user-tug state request the same
step status, despite their differing animations and cleanup timing.

This establishes the continuation when this plan owns the user-tug step,
not every possible caller's plan or the next goal's eventual pet state.
The gated reward path is traced below. Other approach/pet-to-pet branches,
next-goal selection and complete ownership cleanup remain out of scope.

Ten native regressions pin command descriptors/dispatch, nonzero and
zero target handling, signed ID lookup, manager processing gates, status
dispatch and phase arithmetic, registry routing, and the tug plan's
entry/completion/reward path. Four warm PyGhidra batches reused the saved
analysis without reanalysis (18.87-20.68 seconds each), with complete
instruction-range and dispatch-table evidence retained locally.
No browser runtime or original game file was changed.

##### Tug success does not guarantee a learning update

The plan calls `HandleRewarded(target, emptySprite, true, false)`
(`0x57a750`) before `PlanSuccess`. The reward callback first compares
both sprite arguments against the **empty-sprite singleton**, not null.
If both equal that singleton, it returns without drawing RNG.

Otherwise, with the third argument true, it calls `percentChance(95)`.
The helper at `0x420b90` consumes one `rand()` result and evaluates:

```text
sample = (rand() >> 2) % 100
return sample < 95
```

The callback **returns when that result is true**:

| Sample | Tug reward callback |
| --- | --- |
| 0-94 | Return without reinforcement |
| 95-99 | Continue into reinforcement |

This is five of the 100 result buckets, not a guarantee of a uniformly
distributed 5% chance. Callees can consume additional RNG; the single
draw described here is the outer gate only. Regardless of the early
return, the plan still proceeds to its separate `PlanSuccess` call.

On the continuing path, the callback makes two ordered calls:

1. `LearnByReinforcement(activeGoal, true, true, false)`.
2. Construct a fresh GoalToken, assign the supplied sprite arguments to
   its two smart references, then call
   `LearnByReinforcement(temporaryGoal, true, true, false)`.

The temporary token is **not a copy of the active goal**. Its goal ID
remains the constructor default -1; its payload fields `+0x14` and
`+0x24` receive the two supplied sprites. Assignment and destruction
preserve the smart-reference link operations.

The third callback argument also selects the cleanup/return branch
after learning. The false-argument reaction branch at `0x57a922` is
not executed by the tug plan's call. Do not add a reward animation
merely because this callback is named `HandleRewarded`.

##### Main-goal and control-sprite reinforcement are distinct

`LearnByReinforcement` (`0x57b300`) applies a registered-goal gate to
its main `Personality::ReinforceAssociation` call:

- Goal ID -1 bypasses the gate.
- Other IDs use byte `+0x16` of the registered goal object; zero skips
  the main association call.
- The native path assumes a valid registered object for these IDs;
  it does not safely turn a missing registration into a no-op.

Skipping that main call does **not** skip the subsequent control-sprite
check. Virtual `GetControlSprite` (`0x100`, `0x420d10`) reads root
`+0x32fc`. If that pointer is non-null and differs from the input token's
`+0x54` (its embedded plan's primary target), the method creates another
default GoalToken with the control sprite as primary target and reinforces
that association too.

This is not a current-area lookup, nor a comparison against the input
goal's primary target at `+0x14`. Each of the two outer calls performs
this check independently. Do not globally deduplicate reinforcement just
because some of their references happen to identify the same object.

For the `(true, true, false)` arguments used here, a separate banner-data
copy is excluded: it requires the first flag true, second flag false,
and final flag true. No banner display is implied by tug completion.

##### Association keys, strength and saturation

`Personality::ReinforceAssociation` (`0x530560`) copies its GoalToken,
then processes the primary and secondary sprite references separately.
An empty-sprite reference, or one with the same 16-bit sprite ID as the
owner, is normalized to null in that copy. **Null does not suppress the
matrix call**; it can select the generic sprite key.

Both calls use a signed 16-bit learning key from registered-goal offset
`+0x28`, or **20000 (`0x4e20`)** for goal ID -1. Thus the target-only
temporary token uses that generic learning key rather than inheriting the
active goal's key.

The second reinforcement flag is true for tug success. Both inlined
strength calculations therefore select **1**, bypassing their alternate
`DataValue::Update`/scaled-strength branches. The first flag is also true,
so the strength is not negated. This gives +1 **per executed matrix
update**, not necessarily one point per reward callback or per distinct
sprite.

`AssociationMatrix::ReinforceAssociation` (`0x5310f0`) keys a sprite by
its native SpriteIdentifier:

- Pet targets use their GUID plus virtual class ID.
- Non-pet targets use a zero GUID plus virtual class ID. Different
  instances returning the same class ID therefore share this key.
- Null uses a zero GUID and class ID -1.

Identifier equality checks both `UuidEqual` and the 16-bit class ID.
The matrix finds or creates the sprite/learning-key pair, then:

| Cell | Update |
| --- | --- |
| Existing | Add strength, clamp to `[-100, 100]`, write `time(NULL)` to its timestamp |
| New | Clamp the initial strength to `[-100, 100]`, append the value and timestamp |

For a +1 update, 99 becomes 100, and 100 stays 100. The timestamp is
still written at the limit. Multiple calls can reach the same cell;
the native code does not coalesce them into one callback-wide increment.

This establishes association learning, **not** a flat increment to a
pet-to-pet affinity record. How later attitude matching turns these
matrix values into behavior, and the reward callback's false-argument
reaction branch, remain separate traces.

Ten tests pin the singleton guard, reversed 95-bucket early return,
ordered active/temporary tokens, excluded reaction/banner branches,
goal eligibility and independent control context, null/self handling,
learning-key selection, +1 strengths, identifier rules, saturation and
timestamp writes. Cached decompilation was checked against native bytes
and retained with the instruction evidence. Original game files and
browser behavior are unchanged.

#### Concrete Tug Toy initialization and sound

The only installed direct descendant is `Sprite_Tugs_X1` in
`Resource\Toyz\Tug Toy.toy`. Primary table `0x100024dc` inherits 203 of
206 entries; only deletion (`0x10001400`), foley (`0x10001240`, slot
`0x2a8`) and initialization (`0x10001110`, slot `0x2e4`) are local.
Every Host entry is inherited.

Initialization always calls virtual
`InitToyLnzAndScp("Tugs", 0x3cb4, null)` **before** testing its first boolean.
False skips only the following adjective assignments, not LNZ setup:

| Adjective | True-path value | Direct draws |
| --- | --- | ---: |
| 2 / 6 / 7 | 35 / 2 / 9 | 0 |
| 8 | 55..65 | 1 |
| 9 | 55..65 | 1 |
| 10 | 28..32 | 1 |
| 11 | 90..100 | 1 |
| 19 | 75..85 | 1 |
| 20 | 90..100 | 1 |
| 26 | 55..65 | 1 |

The seven draws occur in that order, each using `rand() >> 2`, modulo 11
except adjective 10's modulo 5. Adjective 11 uses a register push, not an
immediate push. RNG inside the earlier LNZ call is not counted here.

Foley specializes **only event 1**: call virtual `PlaySurfaceContactSound`,
then `PlaySoundIndex(0, false, 100, 0, 0)`. There is no local random,
surface-type or speed gate. Every other event, including 4, forwards its
original event/flavor to the imported parent foley (executable ordinal 5666).
The complete 78-byte foley body includes both return paths.

Saved-project decompilation initially discarded all boolean-controlled
initialization as unreachable. Native bytes and the actual executable LNZ
callee's `ret 12` disproved that result. A saved call-site prototype override
restored the branch and all seven draws on reopening; see the
[tooling notes](#preferred-local-pyghidra-workflow). Source bytes remained
unchanged.

Eleven new byte-level tests pin constructor/dispatch, rotation aliases,
hold and attachment paths, shared tugging branches, profile differences,
rotation evaluation order, closest-pet ties, universal-ball selection,
concrete inheritance, initialization and foley. All 14 targeted checks,
including existing milk/parent-rotation checks, pass. The subsequent
two-point solver and placement trace above adds its own focused coverage;
the verified user-tug entry/cleanup slice extends this further, while full
attachment ownership and browser tugging behavior remain separate work.

## Resource links: distinguish evidence from names

A resource in the same file as a class is **co-located**, not necessarily
loaded by that class. A matching resource name is also insufficient to prove
a load path. Shared resources, fallback libraries, constructor arguments,
away icons, variant selection and runtime strings can change the relationship.

Do not derive inheritance by removing a name suffix. For example:

| Native class | Owning module | Verified direct base |
|---|---|---|
| `Sprite_Ball` | `Petz 5.exe` | `ToySprite` |
| `Sprite_Ball_A1` | `Resource\Toyz\Auto-Rolling Ball.toy` | `ToySprite3D`, **not** `Sprite_Ball` |
| `Sprite_Foot` | `Petz 5.exe` | `AlpoSprite` |

### Traced example: Auto-Rolling Ball

Module: `Resource\Toyz\Auto-Rolling Ball.toy`.
SHA-256:
`6a20731506cbcf6009b419d76918a159bf1fc8fe7f5ca40e1f4eb0cf1f116516`.
All `0x100...` addresses in this example belong to that module.

1. `GetSprite` at `0x100028f0` reads the selector at load-info `+0x308`.
   Its five-entry table at `0x10002990` sends selector zero to `0x1000290e`.
   This branch requests `0x3d1c` bytes and calls constructor `0x10001110`.
   Other selector branches do not construct the same object.
2. The constructor installs primary vtable `0x10004530` at `0x1000118f`.
   Its locator is `0x10004af8` and type descriptor is `0x10006570`;
   the RTTI hierarchy identifies `Sprite_Ball_A1` and direct base `ToySprite3D`.
3. Vtable slot `+0x2e4` points to initializer `0x10001360`. It invokes slot
   `+0x318` with `("Ball_A1", 0x3d1c, null)`. That slot uses thunk
   `0x1000349a`, IAT slot `0x1000407c`, and native executable export ordinal
   **5235**: `ToySprite3D::InitToyLnzAndScp`, at `0x4ec320`.
   This verifies the initialization key and call, not every downstream load,
   parser field, fallback or playback rule.
4. If the initializer's byte flag is nonzero, calls at
   `0x1000138d`, `0x1000139b` and `0x100013a9` set adjective/value pairs
   **(2, 1), (6, 3), (7, 9)**. Slot `+0x190` resolves through
   thunk `0x100036c8`, IAT slot `0x100041f0`, and native export ordinal
   **6040**, `AlpoSprite::SetAdjValue`, at `0x4206d0`.

Those three pairs match workbook column E:

| Workbook cells | Reference label | Adjective ID | Native value |
|---|---|---:|---:|
| B5 / C5 / E5 | Toyz | 2 | 1 |
| B9 / C9 / E9 | Color | 6 | 3 |
| B10 / C10 / E10 | Flavor | 7 | 9 |

The labels are the workbook's labels; the executable evidence here establishes
the IDs and writes. This is not verification of every adjective, every column,
or the entire enum-name table. Subsequent initialization includes random draws;
these three fixed values are not a complete recipe for the toy's state.
The runtime has not been wired to create or simulate this original toy.

`GetFilmstrip` supplies the class label `Sprite_Ball_A1` to
`XDownload::GetFilmstripFromDLL`. That label is different from the
`Ball_A1` LNZ/SCP initialization key; the catalog does not collapse them.

### Existing traced slice: foot effects

The [foot-resource implementation](../README.md#installed-foot-sprite-resources-and-rasterization)
already verifies `Sprite_Foot` initialization at `0x4e8220`,
`\Art\Sprites\Foot\Foot_%s.spr`, and sequence `FootA`.
Five `SPR/FOOT_*` resources in `Resource\Petz 5 Rez.dll` supply 22 decoded,
hash-checked frames. Contact requests and rectangle/hold-point operations
also have native evidence.

This does not establish live sprite allocation, scene registration, palette
initialization or frame timing in the browser. The inventory's automatic
name-lead list is empty for this class: concrete resources have variant suffixes.
That is a useful example of why zero name matches does not mean absent data.

## Workbook coverage and unresolved labels

The [original searchable worksheet](data/behavior-text/02-toyz-adjectives.tsv)
contains 7,298 cell records, including 37 labeled adjective rows such as Type,
Color, Flavor, Mass, Friction, Edible, Bounce and Groom. Values remain supplied
reference data unless independently checked against the native implementation.
The inventory links columns; it does not copy their values into runtime defaults.

Both `DZ1` and `EA1` say `Sprite_Stol_S1`. They are preserved independently,
not silently merged into one property set.

These 12 headers remain unmatched:

| Cell | Original label |
|---|---|
| AJ1 | `??? (sub_1A00)` |
| CG1 | `??? (sub_1F70)` |
| CH1 | `??? (sub_1F70)` |
| CO1 | `??? (sub_1340)` |
| CP1 | `??? (sub_1340)` |
| ED1 | `Sprite Xmas_T1` |
| FW1 | `??? (sub_26F0)` |
| FX1 | `??? (sub_14C0)` |
| FY1 | `??? (sub_1610)` |
| FZ1 | `??? (sub_17B0)` |
| GA1 | `??? (sub_12D0)` |
| GB1 | `??? (sub_19D0)` |

There is a native `Sprite_Xmas_T1` in `Xmas Tree.toy`, but the exporter does not
rewrite `ED1`, invent an alias, or treat a likely spelling correction as proof.
Short `sub_...` labels are not module-qualified addresses and cannot safely be
resolved by matching the numeric suffix alone.

## Reproduce and query

Run the standard-library-only
[exporter](../tools/export_sprite_inventory.py) from the project root:

```powershell
.\.venv\Scripts\python.exe -m tools.export_sprite_inventory --game-dir "D:\Others\Petz 5"
$env:PETZ_GAME_DIR = "D:\Others\Petz 5"
.\.venv\Scripts\python.exe -m unittest tests.test_sprite_inventory tests.test_export_workbooks -q
```

`--output` and `--workbook` accept alternative destinations/reference TSVs.
Output must be separate from the source installation. Unknown output files,
linked inputs, malformed native modules, invalid supported RTTI structures
and malformed reference cells fail explicitly. The executable revision is
checksum-pinned; each other module and resource records its actual checksum.
Generated files contain metadata only. Keep hand-written research outside
the generated directory.

Browse a class and its actual owning modules:

```powershell
$index = Get-Content .\docs\data\sprites\inventory.json -Raw | ConvertFrom-Json
$ball = $index.classes | Where-Object name -eq "Sprite_Ball_A1"
$ball | ConvertTo-Json -Depth 20
$index.modules | Where-Object path -eq 'Resource\Toyz\Auto-Rolling Ball.toy' |
    Select-Object -ExpandProperty resources

Import-Csv .\docs\data\sprites\classes.tsv -Delimiter "`t" |
    Where-Object class -like "Sprite_Ball*"
$index.engineBases | Where-Object name -eq "Sprite_Stol" |
    ConvertTo-Json -Depth 10
Import-Csv .\docs\data\sprites\engine-bases.tsv -Delimiter "`t"
```

To inspect a matched property's original cells, use the column coordinate:

```powershell
$cells = Import-Csv .\docs\data\behavior-text\02-toyz-adjectives.tsv -Delimiter "`t"
$cells | Where-Object cell -match '^(B|C|E)(5|9|10)$'
```

Validation covers synthetic relocated images, nonidentical RVAs/file offsets,
unresolved primary tables, malformed hierarchies/reference cells, duplicate
labels, source/output separation, resource ownership, deterministic output,
the complete supplied inventory and the Auto-Rolling Ball native landmarks.
Engine tests additionally cover secondary tables, named exports/forwarders,
virtual-only data, executable-prefix bounds, member classification, unresolved
parent comparisons, complete deletion-wrapper recognition, relocated/signed
calls, rejected wrapper mutations, stool inheritance and lifecycle landmarks,
ball initialization, animation decisions, queue semantics and variant overrides,
and basket drop rules, host callbacks, ordered geometry, storage/drawing paths
and concrete inheritance; present/lid state transitions, click/use ordering,
default fill, present geometry/drawing/storage, Surprise's content-before-lid
override, bowl consumption/refill timing, animation/drawing and variants, and
food/crumb creation, click groups and the concrete Cheese factory; milk rotation,
hold-point interfaces, attachment outputs, update order and bottle inheritance.
Bone coverage includes randomized resting rotations, signed half-turn endpoints,
attachment defaults, direct parent update and Bone/Fish Bone resource-key differences.
Brush/chew coverage includes use-action differences, queue-gated feedback,
pet-query overlap iteration and twelve concrete inheritance maps.
Spray coverage includes bottle/mist linking, sound-only speed gating, reused
effect activation, deletion-flag forwarding and all four paired factories.
Mist update coverage adds frame-two timing, return to `Crib`, Case occlusion,
pet hit/non-hit events, mouse state/brain gates and bowl/seed refill dispatch.
Seed coverage adds separate packet/live state, constructor random draws,
false-boolean initialization, region-based planting and same-visit growth,
rush/eating timer gates, exact animation matrices, use/click transitions and
six concrete inheritance maps with parent-initializer calls.
Mug coverage adds the secondary drinkable interface, single-serving transition,
full/empty animation names, unconditional use-foley dispatch, host-entry refill,
20-unit eating-offset clamp and three concrete initialization/inheritance maps.
Crab coverage adds resource-stem requests, open/hide and delayed-grabbing
transitions, pet/shell-point threat branches, old-countdown ordering, separate
motion/chance draws, speed bands, initialized radian constants, horizon
correction and Hermit Crab inheritance.
Feather coverage adds recorded-label provenance, grabbability-before-enqueue
ordering, separate resting/use random thresholds and three color inheritance
maps with initializer differences.
Clock coverage adds persisted Physical selection, grabable-overlap/speed
mounting gates, callback versus summed-region acceptance, translated face
bounds, removal labels, local-time hand drawing and all six descendant
primary/Host maps, including the three empty face overrides.
Pillow coverage adds queue/cursor-gated grabbed animation, lower-rectangle
drop geometry, the successful query's use side effect, inherited use fallbacks,
case-removal bypasses, six initializer maps and exact sprite/away/banner paths.
Stick coverage adds true-versus-false resting RNG counts, signed rotations,
ball-3 hold projection, fixed attachment outputs, pre-gate LNZ initialization
and both variants' surface/speed-gated foley index banks.
Hoop coverage adds hold-magic coordinate use, post-parent-update label gating,
old-grabber pet classification, single-label drop substitution and identical
Gold/Silver initialization.
Dirt coverage adds executable ownership, fixed initialization/scene ordering,
rotation-controller bypass clearing, asymmetric dig/fill dispatch, caller yaw
preservation and the frame gate's random-token resolver.
Flying-disk coverage adds launch thresholds, loop-selection RNG, paused and
active flight, queue-gated landing, off-screen turnarounds, final-pass timing,
initialized radians, inherited disk defaults and surface-dependent sound banks.
Watering-can coverage adds held-object/contact gates, pour transitions, target
effects, Case occlusion, current-grabber events, mouse-effect ordering and
validity-gated cached-loop cleanup on contact loss, release and host entry.
Tug coverage adds constructor/rotation aliases, ball-4 hold projection,
attachment selectors, the shared held/cursor/pet dispatcher, alignment-profile
differences, ordered rotation/aim resets, first-on-tie closest-pet selection,
universal-ball mapping and the concrete initializer/foley.
Shared alignment coverage adds profile defaults/sentinels, equal-point
early return, initialized full-turn radians, two-pass signed scale fitting,
endpoint projection, all four anchor modes, state-copy ordering, mouth/hand
placement and truncated query distances versus rounded fitting distances.
Pet-facing coverage adds mode-specific profiles, inherited rotation sums,
the 666 preserve-yaw sentinel, signed cosine-table provenance, degenerate
angle gates, pet dirty-region calls and user-tug pointer/control/visibility
entry and cleanup.
User-tug update coverage adds independently rounded distance differences,
feedback/branch RNG, cursor-loss reattachment, strict break thresholds,
finish-action cleanup asymmetry, script completion gates, action-selection
boundaries, signed queued streams and species action mappings.
Targeting/plan coverage identifies `targetSprite4`, preserves its
asymmetric clear semantics, and follows step completion through the
GoalManager and `PlanTugOnSprite` reward/success dispatch.
Target-consumer coverage adds live yaw steering, separate key-ball
anchors, orientation-dependent focus bounds and independent focus-hit
versus script-completion masks.
Reward coverage adds the gated probability check, separate learning
tokens/control context, association identifiers, +1 updates and
saturation with timestamp refresh.
Regeneration is byte-identical,
and all 400 original module hashes remain unchanged. No browser runtime or
save behavior is changed by this milestone.

### Preferred local PyGhidra workflow

Official PyGhidra 3.1.0, JPype1 1.5.2 and packaging 25.0 are installed in
the isolated `pyghidra-venv` under
`%LOCALAPPDATA%\Petz5ReframedTools\rea-toolchain`. Installation used the
wheels bundled with the existing Ghidra 12.1.4 distribution, offline.
No repository dependencies, global environment, MCP or agent configuration
were changed. The local `analyze-native.py` helper uses the current
`open_project`, `program_loader` and `program_context` APIs.

Use saved-project batches for follow-up research instead of repeating REA's
executable imports. On this configured machine:

```powershell
$reaRoot = "$env:LOCALAPPDATA\Petz5ReframedTools\rea-toolchain"
& "$reaRoot\pyghidra-venv\Scripts\python.exe" -I "$reaRoot\analyze-native.py" `
    "D:\Others\Petz 5\Petz 5.exe" 0x499fc0 0x49a0a0 0x49a0c0 0x49a110 `
    --output "$reaRoot\evidence\pyghidra-dirt.json"

# Only after independently verifying a missing function's entry address:
& "$reaRoot\pyghidra-venv\Scripts\python.exe" -I "$reaRoot\analyze-native.py" `
    "D:\Others\Petz 5\Resource\Toyz\Stick.toy" 0x10001260 --define `
    --output "$reaRoot\evidence\pyghidra-stick.json"
```

- Addresses are explicit **virtual addresses**, not file offsets.
- Projects under `cache\pyghidra` are keyed by source checksum and verified
  against the loaded program. Full analysis runs once; later batches reopen
  the saved program without repeating it. Do not concurrently open the same
  project for writing.
- `--define` disassembles and defines missing, independently verified entries
  in the analysis database only. Omit it for normal queries. The recovered
  Stick foley method at `0x10001260` survived reopening without this option.
- `-I` is required: otherwise the adjacent `ghidra` installation directory
  shadows Java-package imports. Java/Ghidra environment changes are limited
  to the child Python process.
- Complete pseudocode and direct call-site addresses go to the requested
  JSON; stdout reports checksum, reuse/analysis flags and elapsed time.
  Query that evidence selectively instead of dumping whole methods. For
  example, `PopScript` alone produced 2,024 pseudocode lines.
- Source checksums are checked before and after successful batches.
  Sources are not executed or modified; no binaries or saves are uploaded.

Measured helper times, including JVM startup:

| Batch | Imported/analyzed? | Seconds |
| --- | --- | ---: |
| Stick foley recovery after initial import | Existing import, full analysis and function creation | 36.15 |
| Same Stick foley, reopened | Neither; definition persisted, identical pseudocode | 19.47 |
| First executable batch, six methods | Import and full analysis | 340.03 |
| Reopened executable, same six plus two helpers | Neither; original six outputs identical | 28.24 |

This establishes warm-query reuse, not measured token billing or an overall
research-speed multiplier. Decompiler type/argument errors still require
native-byte checks, as the dirt fill example above demonstrates. PyGhidra's
`analyze` also cancels its supplied monitor during normal cleanup; that flag
alone is not proof of a timeout. This helper uses the default untimed monitor.

The Tug Toy initializer demonstrated a repairable indirect-call error:
Ghidra originally marked its boolean-controlled adjective setup unreachable.
The virtual LNZ call at `0x10001121` resolves to the executable method
`ToySprite3D::InitToyLnzAndScp` (`0x4ec320`). Its native return at
`0x4ec56b` pops 12 bytes, matching three stack inputs plus ECX `this`.
A `CallDepthChangeInfo.setStackDepthChange(..., 12)` annotation alone did
**not** repair the pseudocode. Copying the verified executable function's
`getSignature(False)` to that call site using
`HighFunctionDBUtil.writeOverride(function, callAddress, signature)`,
inside a PyGhidra transaction, and saving the project did.

Reopening through the normal helper took 18.48 seconds without reanalysis:
the boolean branch and all seven `rand()` calls reappeared, with no
unreachable-code warning. The function's inferred outer declaration still
uses `__fastcall`; this is not evidence that every type or argument is now
correct. Both annotations exist only in the saved analysis database, not
the DLL. The CLI does not expose prototype overrides; this was a targeted
local annotation using an independently verified callee, not a guessed
signature or an automatic repair for all indirect calls.

See the [official PyGhidra documentation](https://github.com/NationalSecurityAgency/ghidra/tree/master/Ghidra/Features/PyGhidra).

### Optional local REA/Ghidra workflow

An isolated Windows CLI trial uses REA 6.5.0, Ghidra 12.1.4, Temurin JDK
21.0.12.1+1 and Node 24.22.0. The portable runtimes and launcher are installed
under `%LOCALAPPDATA%\Petz5ReframedTools\rea-toolchain`, outside the repository.
The three runtime archives were checked against their official SHA-256 values.
These are optional analysis tools, not exporter or test dependencies.
No MCP registration, agent configuration, global PATH or Java setting was
changed. The launcher restores its caller's process environment, including
the distinction between absent and empty variables.

On this configured machine:

```powershell
$reaRoot = "$env:LOCALAPPDATA\Petz5ReframedTools\rea-toolchain"
& "$reaRoot\Invoke-Rea.ps1" doctor --provider ghidra --json

# Sprite_Crab::RunUpdate: VA 0x497890, independently mapped to file offset 0x97890.
& "$reaRoot\Invoke-Rea.ps1" decompile "D:\Others\Petz 5\Petz 5.exe" `
    --file-offset 0x97890 --provider ghidra --format json `
    --snapshot "$reaRoot\cache\petz5-ghidra.snapshot"

# A symbol observed in the DLL's procedure inventory.
& "$reaRoot\Invoke-Rea.ps1" function "D:\Others\Petz 5\Resource\Toyz\Hermit Crab.toy" `
    --procedure=GetSprite --provider ghidra --format json `
    --snapshot "$reaRoot\cache\hermit-crab-ghidra.snapshot"
```

The scoped Ghidra doctor passed, including the Windows process/path controls.
Unconfigured providers and MCP/skill registrations are intentionally outside
this trial. Native x86 PE analysis worked for both the executable and the
actual `.toy` DLL; neither source binary was executed or modified, and their
SHA-256 values were checked again after analysis.

Measured wall-clock CLI times on this machine:

| Request | Result | Seconds |
| --- | --- | ---: |
| Initial executable import | Startup timeout at the default 330-second allowance | 334.43 |
| Crab update with a 900-second startup allowance | Successful decompilation | 372.23 |
| Same crab request with the saved snapshot | Successful, identical pseudocode | 362.19 |
| Hermit Crab `GetSprite` decompilation | Successful | 59.44 |
| Hermit Crab `GetSprite` function dossier | Successful | 66.56 |

The launcher sets `REA_GHIDRA_STARTUP_TIMEOUT_MS=900000`. A saved snapshot
did **not** make the repeated executable request fast; it still took about
six minutes. Persistent MCP/provider reuse has not been configured or
benchmarked. The benefit established here is readable control flow alongside
assembly and references, not a measured end-to-end research speedup.

The crab pseudocode agrees with the byte-backed timer ordering, distinct
pet/shell hide continuations, motion/chance draws, speed bands, radian
normalization and horizon correction described above. The DLL dossier also
returned six incoming and 32 outgoing references, but seven unresolved calls
and no resolved callers/callees; an available facet is not a complete call graph.
Keep the following limitations explicit:

- Use verified file offsets or observed procedure names. A positional
  hexadecimal selector was interpreted as a file offset, not a virtual address.
  These particular offsets happen to match RVAs; that is not a general PE rule.
  In REA 6.5.0, `decompile` accepts `--file-offset`; `function` rejects that
  flag, so use its supported `--procedure` selector instead.
- Ghidra did not discover the unexported Hermit Crab initializer at VA
  `0x10001110`, even with the correctly mapped file offset `0x1110`.
  Existing vtable/byte evidence proves it exists. Windows P0 does not provide
  the annotation/function-creation workflow needed to repair that discovery.
- Inferred types are not authoritative: the crab update receives a Host
  subobject, double arguments may appear as pairs of integers, DLL ordinal
  imports remain unresolved, and the BSS radian constants still require their
  startup-initializer trace. Do not translate pseudocode blindly.

REA remains useful for one-off orientation; prefer the saved-project PyGhidra
batches above for follow-up work. Verify conclusions against original bytes,
imports, resources and focused regression tests.
Windows support remains experimental; see the upstream
[native investigation guide](https://github.com/morluto/rea/blob/main/docs/native-investigation.md)
and [Windows Ghidra P0 scope](https://github.com/morluto/rea/blob/main/docs/windows-ghidra-p0.md).

## What remains for 1:1 behavior

- Prioritize each main-executable base's changed/added slots and nonvirtual
  helpers; then recover only the concrete DLL deltas and initialization data.
- Trace actual resource selection for each class, rather than promote name leads.
- Recover factory selectors, initialization arguments and complete method roles.
- Verify adjective defaults, random initialization, updates and interactions.
- Decode remaining sprite/frame formats, palette ownership and timing.
- Recover scene insertion/removal, identity, persistence and cleanup lifecycles.
- Implement and test those behaviors in the browser with the original quirks.

The catalog provides concrete addresses, owners and references for that work;
it does not declare those stages complete.
