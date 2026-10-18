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
The gated reward path is traced below. Approach/pet-to-pet control flow is now
included in the [bounded execution projection](#native-tug-goal-and-plan-execution).
Next-goal selection, actual movement and complete ownership cleanup remain external.

Ten native regressions pin command descriptors/dispatch, nonzero and
zero target handling, signed ID lookup, manager processing gates, status
dispatch and phase arithmetic, registry routing, and the tug plan's
entry/completion/reward path. Four warm PyGhidra batches reused the saved
analysis without reanalysis (18.87-20.68 seconds each), with complete
instruction-range and dispatch-table evidence retained locally.
That research did not change browser runtime or original game files; the later
browser control-flow implementation is described next.

##### Native tug goal and plan execution

[`tug-execution.js`](../web/tug-execution.js) implements the recovered
`GoalTugOnSprite::Execute`, `GoalManager::UpdatePlan`, phase helpers,
`SetupGoToStep`, mapped registry dispatch, success/failure notification order,
and every switch/common branch of `PlanTugOnSprite::Execute`.
It mutates caller-owned **projection** tokens and actor fields; the separate
[`tug-execution-probe.js`](../web/tug-execution-probe.js) clones its entire input
before invoking these primitives. Existing candidate-filter modes are unchanged.

`createTugExecution(actor, world, nextRandom)` exposes `executeGoal`,
`executeTugPlan`, `executePickUpPlan`, `executeSwatPlan`, `updatePlan`, `setupGoToStep`, `moveToPhase`,
`advanceToNextStep`, `planSuccess`, `planFailure` and an ordered control trace.
Callbacks are synchronous and receive live references. This preserves plan-ID
replacement guards, active-goal reloads after cleanup, and callback-modified
positions. A 512-entry control budget explicitly rejects runaway callback cycles.
Missing reached readers, invalid numeric/boolean results and unsupported probe
plans report errors rather than silently succeeding.

`createTugPlanToken(primary, secondary)` constructs the represented subset of
native initialization: ID/position/resume and fields `28/2c/30` start at -1;
status, both tick/seconds counters and retry field `58` start at zero.
It does not implement intrusive smart-reference ownership or every token field.

Goal status 0 always sets byte `139`, reads the holder, then checks strong and
ordinary containers. A strong container ends with whole-goal status 5.
Otherwise the handoffs are:

| Situation | Goal stage | Embedded plan ID | Other writes |
| --- | --- | --- | --- |
| Ordinary container | 0 | `0x60` | Preserve goal field `28` |
| No holder | 1 | `0x40` | Goal field `28` = 1; plan fields `28/2c` = 1/0 |
| Actor holds target | 2 | `0x6a` | Goal field `28` = 1; byte `138` = 1 |
| Other holder | 2 | `0x6a` | Goal field `28` = 0; byte `138` = 1 |

Whole-goal status 3 restarts stages below 2, otherwise ends at 5. Status 4
rechecks the holder against a fresh cursor; a match restarts the active goal,
otherwise ends at 5. Restart writes status 0 to a freshly read active goal
and requests `UpdateGoals`; it does not invent a new selected goal.

Every plan update first increments both signed 32-bit tick counters, then
computes seconds using truncation toward zero of ticks / 20. Status 0 resets
position to zero; status 2 resumes at phase zero, or at its explicit resume
position with step counters cleared. Statuses 3/4/5 follow the table above.
Post-dispatch phase zero advances to phase one, even after a callback changes
the plan ID. Step changes use signed quotient comparison and call manager
slot `0x28`, now identified as **`PrintOutGoals`**, not a gameplay transition.
Invalid mapped indices or null entries appear explicitly as `notDispatched`.

The complete tug branch projection includes:

- User entry resets locomotion by request, writes fields `3d60/3d68/3d64`
  as -64/64/64, samples native chance 50 for byte `3d70`, then requests locomotion.
  Position 4 requests `WaitAndWatchSprite3(primary, 222, false)` and `EyesMean`.
  Position 5 fails after cursor release, restarts unless the reached result is
  **exactly byte 1**, and enters user tug only when mouth distance is **below 20**.
  Position 6 retries position 4, rather than advancing past it.
- A pet secondary on initial status 0 jumps synchronously to position 44.
  Active affinity type 0 requests `EyesMean`; size field `3e04` is doubled with
  wrapping into `3d5c`, byte `3d71` is cleared, and locomotion targets the pet.
- Position 48 chooses -64 when `field3e04 <= wrap(shell2b4 - rect.right)`,
  otherwise +64. The native stack output begins at `esp+18`; the comparison
  reads `esp+20`, i.e. **right**, not the decompiler's apparent left member.
  Signed subtraction and native absolute-value overflow are preserved.
  A difference **below 25** enters position 52; otherwise request rotation,
  check the saved plan ID, request looking, and write actor field `303c` = 4.
- Position 51 fails only above **10** step seconds, otherwise retries the turn.
  Position 52 requests secondary event **33** with `(empty, actor)`, then
  actor action **266** against that secondary. Position 53 fails only above
  **5** retries. Position 54 increments the signed retry counter and immediately
  repeats position 52: six completions can therefore queue six retries before
  the next ongoing update fails.
- Positions 12 and 56 read the active goal's primary, request
  `HandleRewarded(primary, empty, true, false)`, then run success notification.
  Cleanup is requested **before** re-reading the active goal and writing its
  whole-goal status 3 (or 4 on failure), followed by `UpdateGoals`.

The `/scripts` execution form accepts at most 256 explicit `goal`, `plan` or
`goto` operations. Optional `status` and `goalStatus` are injected observations,
not animation outcomes. `goto` supplies `position` and invokes the synchronous
native helper. The default user sequence produces positions
`-1, 1, 5, 9, 13, 13`, then whole-goal status 5.
For a pet sequence set both secondary references to `"partner"` and use
`goal`, `plan` with `goalStatus:1`, `plan` with `status:3`,
`plan` with `status:5`, then `goal`: positions are `-1,45,53,57,57`.
These externally supplied statuses are deliberately separate from real playback.

The probe's bounded registry has 107 slots and enables ID 106 by default.
Optional `useNativeAcquisitionPlans: true` also enables IDs 64 and 96, as
described below. Other in-range entries throw as unsupported, not as native null registrations.
This is a fixture, **not** the recovered global registry size. Context uses the
native holder/container readers, while affinity reuses saved active-affinity
lookup. Mouth distance, reached byte, rotation, shell width and draw rectangle
remain supplied observations. By default, effects appear in `requests`; no request plays
an action, moves a sprite, learns, changes ownership or runs the full scheduler.
In the default mode, merely requesting reward consumes **no reward RNG**.
The optional [native reward-learning mode](#native-tug-reward-learning-and-preference-feedback)
below now executes its fixed-strength learning path against cloned memory.
No game, save, browser storage or network write is performed.

Evidence pins `GoalTugOnSprite::Execute` at `0x5505d0` (ordinal 3667),
`SetupGoToStep` at `0x51cd50` (6324), complete tug code/switch tables at
`0x56d060`, the pet primitive table, and failure cleanup at `0x51bb80`.
Cached checksum-bound Ghidra output was corroborated with original x86,
including the rectangle correction. Validation adds 35 script groups and
five native regressions; that milestone passed 448 script groups,
76 save-parser groups and 149 native/server tests. User and pet execution,
input isolation, reset/error recovery, unique control IDs and unchanged
filter/favorite workflows pass at 390 and 1280 pixels.

##### Native pickup and swat acquisition plans

The execution driver now includes every recovered switch/common branch of
`PlanPickUpSprite::Execute` (plan 64) and `PlanSwatSprite::Execute` (plan 96).
These are the two earlier-stage plans selected by the tug goal for loose and
ordinarily contained targets. The separate execution probe enables them only
with `useNativeAcquisitionPlans: true`; existing default behavior is unchanged.
The **Load loose-toy pickup** and **Load contained-toy swat** buttons supply
complete synthetic templates through `createTugAcquisitionSample(kind)`.

Pickup projects the following control paths:

- Initial empty-target rejection; a ledge target requires dog adjective 1 and
  biorhythm 8 at least **12**, even if its ledge is disabled. The ledge pointer
  is reloaded after these readers. Attachment checks independently map balls
  **3** and **20** before choosing immediate success or floor pickup.
- Ordinary entry requests detach/reset, consumes chance **10**, and writes the
  sleep, locomotion, holder-cone and shelf-retry fields. Ongoing blend docking
  requires byte `3d88` **exactly 1** and target speed **exactly 0**. Completion
  chooses held-target waiting, pounce (speed **above 5**) or bounce docking.
- Pickup action **76**, and floor actions **90/91**, preserve the original
  target reference while optional consumption clears plan and matching active
  goal references. Active-goal and empty-singleton readers remain ordered.
  Floor pickup captures its consume flag before the dog-neutral predicate.
- Held-target action **610** retries until the holder disappears, distance
  exceeds wrapped `field3e04 * 2`, or incremented patience exceeds wrapped
  `MapTraitToRange(actor, 2, 8, 2) * 20`. Resets and failures are explicit requests.
- Ledge approach subtracts **25 from x**, queries floor height using that point,
  and requests proxy placement at `(x, floor + 5)`, with signed wrapping.
  Docking maps ball **6**; its retry fails only above **10 step seconds**.
  The plan forwards its saved ledge reference to leaning; the action-entry
  primitive below ignores that argument. Terminal positions **28/48** reward
  before success.

An apparent actor-holder success shortcut is deliberately **not repaired**:
the original x86 tests the same position for `< 16` and `>= 24`, an impossible
conjunction. Actor ownership therefore skips the common container rejection
but does not independently grant success. Unresolved virtual predicates remain
named `predicate398`, `predicate39c` and target `predicate0c`; these names do
not claim recovered semantics.

Swat always queries the ordinary cone before other work. Initial contained
targets sample inclusive **20..30 seconds**, then query the shelf cone.
Uncontained targets first consume chance **50**, then sample inclusive
**10..15** or **10..30**. Re-entry does not resample the duration. Its approach
uses half the actor size, except that a shelved target's `y - case.rect.top`
**below 100** selects full size. Position 4 requests swatting; an uncontained
target beyond the actor size retries approach and transfers the shelf flag.
Position 8 rewards. The ongoing total-time deadline is strict `>` and means
**success**, before mouse/container rejection. Both plans preserve the common
saved-ID guard, callback-modified positions and signed phase arithmetic.

The probe adds explicit `acquisition` observations, per-sprite `scene` inputs
and a named `ledges` map. Reached missing readers fail visibly. Ledge age uses
the shared native pet-biorhythm reader; geometry uses the shared spatial
readers, including shelf substitution. The sample's mapped balls, cone values,
patience result and floor height are supplied observations, not newly recovered
implementations of those primitives.

Pickup's default positions are `-1,1,9,13,29,29`; swat's are `-1,1,5,9,9`.
Both end at whole-goal status **0**, requesting an earlier-stage restart.
They do **not** attach the toy, move sprites, play an action or run the full
goal scheduler. The full synthetic ledge route also passes:
`-1,37,41,45,49,49`, with no locomotion random sample.
Enabling `useNativeRewardLearning` shares the same random stream and updates
only cloned associations, just as in the tug plan.

Evidence covers pickup at `0x562960` (ordinal 3736), its complete code and
switch tables through `0x5634b0`, and swat at `0x56be60` (3767), through
`0x56c183`. Cached Ghidra analysis is corroborated with original x86, including
the impossible shortcut at `0x562c35..0x562c46`, juvenile constant at
`0x4db210`, ledge geometry at `0x563253`, floor-action argument order at
`0x563107`, shelf rectangle top at `0x56bf9d`, and deadline at `0x56c054`.
The milestone adds **38 script groups and five native regressions**:
**512 script groups, 76 save-parser groups and 157 native/server tests** pass.
Both acquisition templates, reward mode, reached-input errors, reset,
desktop/mobile layout and unchanged filter/favorite workflows pass at
390 and 1280 pixels. Original executable and toy assets remain read-only.

##### Native action setup and logical references

`useNativeActionSetup: true` extends the execution probe past ten previously
external reset/action-entry requests. It updates cloned scalar fields and
logical references, while leaving downstream `ResetStack` and `NewState`
execution external. Two additional UI templates enable it for pickup and swat.
The default remains off, independently of acquisition and reward-learning modes.

The implementation is split into five independently tested groups:

| Module/factory | Methods | Native entries |
| --- | --- | --- |
| [`createNativeActionResets`](../web/native-action-resets.js) | `resetLocomoteVariables`, `resetDockingVariables`, `resetPickUpVariables` | `0x4f5a70`, `0x4f5ba0`, `0x4f5c40` |
| [`createNativeDockingActions`](../web/native-docking-actions.js) | `blendDockToSprite`, `bounceDockToSprite`, `leanOnLedge` | `0x4f3bc0`, `0x4f3cb0`, `0x4f48b0` |
| [`createNativePickupAction`](../web/native-pickup-action.js) | `pickUpSprite` | `0x4f4c10` |
| [`createNativePlayActions`](../web/native-play-actions.js) | `pounceOnSprite`, `swatSprite` | `0x4f50f0`, `0x4f55e0` |
| [`createNativeLocomotionAction`](../web/native-locomotion-action.js) | `locomoteToSprite` | `0x4f4990` |

Each factory receives `(actor, world)` and returns synchronous methods.
`actor.execution` holds native-width scalar projections: `fieldHEX` for signed
DWORDs and `flagHEX` for bytes. Unrelated fields are preserved. Reached missing
readers, invalid values and asynchronous callbacks fail explicitly.

Reset behavior is not a generic zero-fill:

- Locomotion captures size `3e04` before writing defaults, sets `3d5c` to that
  captured size, sets limits `3d60/3d64/3d68` to `-128/128/128`, writes the
  native flags, `3d78=10000`, `3d8c=-1`, and clears the `3dd8` reference.
  Plan-specific writes happen afterward, so the swat cone and pickup flags
  override the reset defaults in their original order.
- Docking writes `3c6c=1`, byte `3c74=0`, `3c80=-999`, `3c70=2`, the mapped
  ball fields and zero offsets, then clears the secondary `4b20` reference.
- Pickup writes `3cbc=0` and a mapped ball into `3cc0`.
- All six dynamic reset reads use `MapFromUBall`, virtual slot `0xe8`.
  The probe reuses `acquisition.mappedBalls`: reset selectors are `[0,3]`,
  `[22,17,3]`, and `[3]` respectively. Missing reached selectors are errors,
  not an implicit identity map.

Action entries then preserve the following native order:

| Entry | Reference assignments | Downstream requests and scalar writes |
| --- | --- | --- |
| Locomote | `3dc8=target` | `ResetStack(0,5)`, `NewState(3)` |
| Blend | `4b10=target` | `ResetStack(1,5)`, `NewState(0x12)` |
| Bounce | `4b10=target`, then `4b20=target` | `ResetStack(0,5)`, `3c7c=index`, `NewState(0x13)` |
| Pickup | `4b10=target`, then `4b20=secondary` | `4b30=action`, byte `4b88=consume`, `ResetStack(0,5)`, `NewState(0x18)` |
| Lean | `4b10=target` | `ResetStack(0,5)`, `NewState(0x1d)` |
| Pounce | `4b10=target` | `ResetStack(0,5)`, `NewState(0x20)` |
| Swat | After `ResetStack(0,5)`: `4b10=target` | `NewState(0x3e)` |

Lean does **not** read its ledge argument, even when null. Bounce uses its
actual second stack argument for the index, not Ghidra's apparent return
address. Swat reloads its actual target argument after the stack callback;
the decompiler's `unaff_ESI` was not a valid recovered argument.
These are instruction-backed corrections, not inferred gameplay rules.

Input `actionReferences` has explicit records keyed by hexadecimal smart-node
offset: `"3dc8"`, `"3dd8"`, `"4b10"`, `"4b20"`. Each record contains
`target` (a sprite key or null) and `linked` (boolean). These are **logical
observations**, not native pointers or a reconstruction of the intrusive graph.
Identical targets skip reassignment. Changed targets conditionally unlink,
store the new target, and attach only when nonnull. Reset clearing first checks
the current target and skips the entire operation when already null.

Library callbacks expose those steps separately:
`getSmartReferenceTarget`, `isSmartReferenceLinked`, `unlinkSmartReference`,
`setSmartReferenceTarget`, `attachSmartReference`, plus `readActionValue`,
`setAction` (native virtual `0x84`, `ResetStack`) and `newState`.
The probe owns only logical target/link state; reference virtual-base adjustment
and native neighbor-pointer maintenance remain outside this representation.
Other plan-level requests, including ledge-target assignment and proxy placement,
also remain external.

Output `actionSetup` contains ordered `evaluations` with scalar/reference
snapshots and final `references`. Enabled frames also retain their own actor
fields and reference snapshots. High-level projected requests are marked
`projected: true`; downstream stack/state requests are still external.
No snapshot aliases a later scalar or reference update.

The loose pickup template invokes six projected primitives and requests states
`3,19,24`; swat invokes three and requests `3,62`. The ledge route invokes five
and requests `3,19,29`. All retain earlier-stage whole-goal restart status 0.
Pounce, blend, consumption and floor actions 90/91 also have end-to-end coverage.
Reward mode still consumes the same shared sequence and updates only cloned
associations. No action setup supplies animation completion, updates attachment
physics, moves the proxy or runs the goal scheduler.

Five Astra implementation agents worked on disjoint modules/test files; shared
integration was performed afterward. A single checksum-bound PyGhidra batch
reused the saved project without reanalysis in **18.09 seconds**. Original x86
corroborates all ten bodies, including the stack-argument corrections.
The milestone adds **110 module test groups, ten integration groups and five
native regression groups**. Validation passes **632 script groups and
162 native/server tests**, including every new static route. Both action-setup
templates, combined reward mode, errors, reset, input isolation and read-only
desktop/mobile workflows are exercised at 390 and 1280 pixels.

##### Native state, stack and execution readers

`useNativeActionRuntime: true` requires `useNativeActionSetup: true`.
It projects the next native bodies behind action setup and replaces the
supplied final speed, distance, locomotion-reached and mouth-distance results.
The default remains off. **Load native pickup runtime** and **Load native swat
runtime** provide explicit synthetic fixtures, not guessed save initialization.

| Module | Implemented bodies | Native address / byte length |
| --- | --- | --- |
| [`native-pet-state.js`](../web/native-pet-state.js) | Pet `NewState`, `BaseNewState` | `0x4d32f0` / 201; `0x48fc20` / 212 |
| [`native-stack-reset.js`](../web/native-stack-reset.js) | Pet and Script `ResetStack` | `0x57f980` / 35; `0x47e820` / 1302 |
| [`native-sprite-kinematics.js`](../web/native-sprite-kinematics.js) | Distance and speed readers | `0x4b5050` / 223; `0x4b5390` / 243 |
| [`native-locomotion-reached.js`](../web/native-locomotion-reached.js) | `IsLocomotionTargetReached` | `0x5285b0` / 610 |
| [`native-toy-mouth-distance.js`](../web/native-toy-mouth-distance.js) | `GetToyDistFromPetMouth` | `0x4ed570` / 173 |

**State bodies.** `createNativePetState(actor, world)` provides `newState` and
`baseNewState`. The probe explicitly selects `baseNewState` for the embedded
machine's virtual `+0x14` callback. The supplied `actor.stateMachine` record
retains current/previous states, history, unsigned resource/timing fields and
byte flags. Native updates and callback ordering are preserved, including
reference node `0x3358`, resource unlock requests, alignment requests and the
state-specific exclusions. The apparent decompiler destructor at `0x4098f0`
is only `ret`; it does not create an affinity/destructor side effect.

`runtimeInputs.milliseconds` supplies an unsigned DWORD clock observation.
State-handler virtual `+4`, memory unlocking and alignment execution are
explicit requests; selecting BaseNewState does **not** implement every state
handler. Synchronous callback re-entry is supported with a 256-transition
control bound.

**Selective stack resets.** `createNativeStackReset(actor, world)` supplies
`resetStack(type, flags)` and the Script-only `resetScriptStack`. The Pet wrapper
requests its Fudger reset before entering the Script body. Unknown reset types
retain the native initial clears without inventing another reset policy.
Type zero scans/truncates selectively; types one/two preserve backing words and
inactive stacks. Signed flag handling, normal/special action selection, signed
WORD resource fields, recursive virtual dispatch and resource fallbacks remain
in the native order.

`actor.stackReset` is an explicit serializable model: `activeStack`, `stackSlots`,
named `stacks`, action tables, `resources` and `capturedValues`.
Each stack's `field98` is a **word index**, not a byte offset. Scans have a
4096-iteration bound and cycle detection; recursive reset calls have a
32-entry bound. Callback errors do not roll back earlier native-order writes
inside the cloned projection.

The fixture uses one stop word `0x40000001`. Three successive `ResetStack(0,5)`
calls each request Fudger reset, compression, then scheduling of:

```text
0x4000000b, 0, 0x40000032, -1, 0x40000003, 0x40000063
```

The stop read temporarily advances the cursor; native restoration returns it
to zero and records `savedPositions=[0]`. Compression, Fudger execution and
queued-word execution remain **external requests**. The repeatability of this
fixture assumes those external callbacks leave its stack records unchanged;
it is not proof of completed interpreter playback.

The library exposes operand/RAND callbacks for other scans. Without the separate
stack-machinery option below, the probe does
not invent these helpers: reaching `0x4000002f` fails explicitly with a
`resolveStackRand` requirement. Arbitrary operand skipping is likewise not
approximated by blindly adding an operand count.

**Native execution readers.**

- Distance queries target location, then actor location, through the shared
  spatial readers. Signed wrapping, square-root/rounding and conversion behavior
  are preserved.
- A null speed target returns zero. Cursor-held targets use current then previous
  cursor positions. Other targets read binary64 polar magnitude `field3bd0`
  through virtual `+0x27c`, **not** a hypotenuse of Cartesian velocity components.
  Signed truncation is preserved: `-4.9` becomes `-4`.
- Locomotion completion combines the recovered rectangle/location, shelf,
  horizon, rotation and reference gates. It re-reads live observations in order
  and returns a boolean, adapted to native byte 0/1 for the plan.
  `scene.aboveHorizon`, `scene.rotation` and `runtimeInputs.pointAngle` remain
  explicit primitive observations; the point-to-point angle helper is not
  newly implemented here.
- Mouth distance queries the toy model-ball index, toy rectangle/pose, universal
  snap selector, pet selector conversion, then pet rectangle/pose. It reuses
  `nativeBallScreenPoint` on signed-short Cartesian points and preserves native
  integer conversion. Pose observations have shape
  `{points:[[x,y,z],...], bounds:{left,top}}`, plus `scene.field3c68`,
  `scene.snapToUBall` and `scene.uballToBall`. These are final pose inputs,
  not a reconstruction of the entire pose engine.

Runtime fixtures additionally expose cursor history through
`runtimeInputs.cursorPosition` and `previousCursorPosition`.
`scene.speed`, `scene.distance`, `observations.locomotionTargetReached` and
`observations.mouthDistance` no longer determine these readers when enabled.
The user-tug fixture derives mouth distance **19** and completes even when the
supplied final-distance observation is 999. Moving the raw mouth point to
**20** keeps it waiting; distant target geometry can restart locomotion despite
a supplied successful reached result.

Output `actionRuntime` includes ordered `evaluations`, `readings`, final
`stateMachine` and `stackReset`. Enabled operation frames hold independent
state/stack snapshots. Pickup records state sequence `3,19,24`; swat records
`3,62`; both still end at earlier-stage goal restart 0. User tug still reaches
goal status 5. Reward-learning mode composes without extra RNG draws.

Five parallel agents implemented the independent groups; shared adapters,
native pins, UI and integration checks were completed separately. The shared
Ghidra batch reused its checksum-bound project without reanalysis in
**17.06 seconds**. Original x86 corroborates all nine bodies.
The milestone adds **112 module groups, ten integration groups and five native
regression groups**: **754 script groups and 167 native/server tests** pass.
Runtime-only mode still does not execute state handlers, stack compression/scheduling,
alignment, animation, movement, attachment physics or automatic goal selection.

##### Native stack machinery and Fudger setup

The additional, default-off `useNativeStackMachinery: true` option requires
`useNativeActionRuntime: true` (and therefore action setup). It replaces the
remaining stack-helper request stubs with actual cloned-memory changes:

| Helper | Native entry | Browser implementation |
|---|---|---|
| `Stack::ResolveRand` | `0x48d6c0` | [native-stack-rand.js](../web/native-stack-rand.js) |
| `Stack::Skip`, operand-count lookup | `0x48d680`, inline `0x47e952`/`0x47ec1f` | [native-stack-operands.js](../web/native-stack-operands.js) |
| `Stack::Compress` | `0x48d730` | [native-stack-compress.js](../web/native-stack-compress.js) |
| `PushScriptElements`, `PushScript`, `InsertElement` | `0x481340`, `0x481020`, `0x48d870` | [native-script-queue.js](../web/native-script-queue.js) |
| Fudger reset, setup, start | `0x469b80`, `0x469cf0`, `0x469d00` | [native-fudger-setup.js](../web/native-fudger-setup.js) |

`createTugStackSample(kind, stackCommands)` creates explicit synthetic pickup,
swat or `"tug"` fixtures. The two stack-mutation UI presets use the existing
`/api/scripts/<breed>` command descriptors; they remain disabled until that
metadata loads. `stackCommands` is the ordinal-indexed descriptor array, with
signed `argument_count` fields. No second hard-coded opcode-count table is used.
Existing runtime-only templates keep their original request-only behavior.

**Words, cursors and randomness.** RAND reads two literal bounds and advances
the word cursor in native order. It shares the same RNG as locomotion/reward.
Native signed arithmetic, inclusive bounds and degenerate ranges are preserved;
nested expression evaluation is not invented. Skip advances one word for a
scalar and three for an encoded RAND operand, without reading RAND payloads or
consuming randomness. The descriptor lookup uses the native wrapping
`opcode * 48` address calculation, not type-signature length.

Compression copies forward in the existing backing array and preserves stale
tail words and saved positions. Queueing writes into the existing selected
stack; these bodies do **not** allocate or select slots, and `PushScript` does
not call `InsertElement`. ResetStack's existing slot swap still happens before
queueing. Both queue and reset paths reuse the same compression implementation.
Actual capacity is `words.length`, not the `field94` watermark. The templates
explicitly provide 64 words, selector observations and `field2dc0`; these are
synthetic inputs, not recovered constructor defaults.

Repeated pickup/swat resets leave six live words:
`[0x40000001,0x4000000b,0,0x40000032,-1,0x40000003]`, cursor 0,
and saved positions `[0]`. The request's `endPos` terminator is not appended.
Queue dispatch lengths retain native do/while semantics and encoded sequence
handling. Reached frame-boundary expansion reads explicitly supplied
`runtimeInputs.rawFrames[frame].fieldc`; native resource acquisition/release
and queued-script playback are not simulated.

**Fudger records.** `actor.fudgers` holds `"0x1828"`, `"0x350"` and `"0x298"`
records. Raw doubles are unsigned low/high DWORD pairs, including increment
`field90/field94`; numeric JSON doubles must not replace these halves.
This retains infinity, negative-zero and x87-indefinite bits through JSON.
Pet stack reset updates the first record. Nonzero `field31fc`/`field3200`
enable state-exit setup/start at `0x350` then `0x298`, respectively. The fixture's
five-step alignment preserves `field20=120`, starts at step zero and records
increment bits `[0,0xc0380000]`: setup is real, but no alignment tick is run.

Output `stackMachinery` contains ordered `evaluations`, final `stackReset` and
`fudgers`. Operations and runtime evaluations include independent historical
snapshots; implemented requests are marked `projected`. Missing backing memory,
reached missing descriptors, malformed raw halves and exhausted RNG fail
explicitly without modifying input. Scan/recursion, insertion/expansion and
compression budgets remain bounded and reported, never silent truncation.

Five parallel agents delivered **90 module groups**; shared integration adds
**12 groups** and five native-evidence tests. **856 script groups, 76 save-parser
groups and 172 native/server tests pass**, including mobile/desktop presets,
Fudger/reward composition, error recovery, shared RNG, selected-slot ordering,
unchanged inactive stacks and no browser-storage or network writes.
The checksum-bound Ghidra batch reused its project in **16.55 seconds**.
State handlers, queued-script playback, alignment stepping, animation, movement,
attachment physics and automatic goal selection remain explicit boundaries.

##### Native playback primitives and Fudger ticks

`useNativePlayback: true` requires stack machinery and enables explicit
operations on the same cloned actor. `createTugPlaybackSample(kind, commands)`
provides pickup/swat presets; existing modes remain unchanged and return
`playback: null`. No operation automatically pumps a game loop.

| Component | Native entry | Implementation |
|---|---|---|
| Full stack SaveState / RestoreState | `0x48d780`, `0x48d7f0` | [native-stack-state.js](../web/native-stack-state.js) |
| Supported command phase | `0x48272f` through continuation `0x484a86` | [native-stack-playback.js](../web/native-stack-playback.js) |
| InternalUpdate and five Fudger mode bodies | `0x46a4a0`, `0x469e40`, `0x46a1c0`, `0x46a1f0`, `0x46a260`, `0x46a370` | [native-fudger-step.js](../web/native-fudger-step.js) |
| Eleven Fudger control primitives | `0x469b20` through `0x469da0`, plus `0x45b730` | [native-fudger-controls.js](../web/native-fudger-controls.js) |
| ScriptSprite UpdateFudgers | `0x485960` | [native-fudger-pass.js](../web/native-fudger-pass.js) |

Supported explicit operation shapes (JavaScript notation):

```js
{ op: "queueScript", words: [7, 8, 9, 0x40000063] }
{ op: "saveStack" }
{ op: "scriptStep", context: {} }
{ op: "restoreStack" }
{ op: "fudgerTick", offset: 0x350, input: 120 }
{ op: "fudgerControl", offset: 0x1e0, method: "setDriftTarget", args: [5] }
{ op: "fudgerPass" }
```

**The command core is not full PopScript.** It supports command ordinals
`00,01,03,06,0b,20,32,63`, signed frame words and shared-stream RAND.
It returns `{kind:"frame", frame, continuation:0x484a86}` or
`{kind:"empty", frame:null, continuation:0x484a86}`. An alignment frame is
consumed without being yielded; END is a no-op here, not termination.
The preset's reset queue plus frames 7,8,9 yields **8, 9, empty**, with cursors
**8,9,9**. It does not increment the caller's `field2f94`, publish `field3258`,
advance secondary layers, execute the suffix or signal plan/animation completion.
The full inspected PopScript body is 11,422 bytes; hashing that body does not
claim every branch is implemented. Unsupported opcodes, downloaded-action
residency and nested stack restoration fail explicitly.

`runtimeInputs.stackPlayback` supplies `alignment`, `glueBall`, `otherPet`
and ordinal-keyed `requestedFudgerLists`, each with 59 nulls or raw Fudger keys.
These are primitive observations, not reconstructed geometry or list selection.
The core applies the native `field34` writes after the observed list is supplied.
Rectangle movement, other-pet notification and reference saving remain visible
external requests. In particular, the preset's `field3084` stays **3** rather
than fabricating a reference-state copy. Optional `scriptStep.context` passes
through to these callbacks; it does not supply an implemented draw-rect pipeline.

**Full stack state is separate from a saved cursor.** SaveState copies the
18-DWORD header at `+58..+9c`, including the backing words identity, plus saved
word data. Restore reinstates that identity before its native-order copy and
nulls the consumed saved slots. `field4` is the full-state depth, independent
of cursor depth `field84`; ten full-state slots are supported. The preset
restores cursor 0/end 9 without rolling back actor heading or command effects.
Backing capacity, watermark and stale tails remain distinct.

**Actual Fudger progression.** Raw InternalUpdate supports native modes 0..7,
suspension, forced targets, clamps and unknown-mode fallthrough. All eleven
controls are exposed: immediate value, lower/upper limits, suspend/resume,
aim target/default rate/rate, drift, decay and swing. Arguments retain native
order; `decayToTarget` genuinely ignores its first target argument. Swing's
alternate flag uses the low byte, and damping accepts numeric or raw halves.
Native CRT 53-bit precision and conversion sites are pinned. The implementation
reuses compatible motion helpers; it is not a general x87 instruction or
transcendental emulator.

`fudgerTick` consumes an explicit external current value and returns the new
signed value. `fudgerPass` performs the whole recovered sprite pass and publishes
its scalar destinations. Its inventory contains **39 controllers**, distinct
from the 59-entry requested-pointer list. Ballz observations live at
`execution.field3080`, with breed scales at `fieldc.field184` and group activity
fields `field98c..field9c4`. Added-ball morphing remains external; it is never
replaced with invented geometry/activity writes.

The preset's first six passes advance both alignment channels through
**96,72,48,24,0,0**. Aim continues through **1,3,5,7,9,11**; a later drift
control changes heading from -126 to **-121,-116**. Save/restore, queue
consumption and these passes share one actor but retain independent historical
snapshots, including nested Ballz observations. Output `playback.evaluations`
records each explicit operation/result and snapshots; `playback.readings`
records actual per-controller calls without repeating an entire snapshot per
channel.

Playback presets use compact JSON (about 40,000 characters with the original
descriptor table). An observed mobile-Edge paste of the 61,176-character
indented version took 34 seconds versus 0.08 seconds for compact JSON, so only
these large input presets change formatting; results remain formatted. The
65,536-character and 256-operation budgets are unchanged and tested against the
actual serialized presets.

Five parallel implementations and shared integration add **125 script groups**
and **five native regression checks**. **981 script groups, 76 save-parser
groups and 177 native/server tests pass**. Desktop/mobile checks cover frame
yields, restoration, successive alignment/drift, reward/RAND ordering,
unsupported commands, mode prerequisites and error recovery. The shared Ghidra
batch reused its checksum-bound project without reanalysis in **29.96 seconds**.
Full native prefix/suffix execution, rendering, geometry/reference callbacks,
requested-list selection, added-ball morphing, attachment physics and automatic
scheduling remain outside this milestone.

##### Native frame lifecycle

Default-off `useNativeFrameLifecycle: true` requires `useNativePlayback`.
`createTugFrameSample(kind, commands)` and the pickup/swat frame presets add
explicit `frameStep`, `lightFrame`, `holdFrame`, `swing` and
`advanceReference` operations. The last takes a boolean `increment`.
There is still no automatic game loop. Old playback-only projections retain
their external callbacks and return `frameLifecycle: null`.

Five parallel implementation tracks share the checksum-bound Ghidra export
and compose through [tug-execution-probe.js](../web/tug-execution-probe.js):

| Projection | Native entry | Implementation |
| --- | --- | --- |
| BallState assignment / reference advancement | `0x4512b0` / `0x47e700` | [native-frame-reference.js](../web/native-frame-reference.js) |
| Requested Fudger selection / nested stack return | `0x4813a0` / `0x47f770` | [native-playback-context.js](../web/native-playback-context.js) |
| Swing / light / hold-point update | `0x4824f0` / `0x4825c0` / `0x47f1a0` | [native-light-frame-update.js](../web/native-light-frame-update.js) |
| Supported primary prefix/suffix | `0x4826c0`, around the existing command core | [native-frame-update.js](../web/native-frame-update.js) |
| Rectangle / ball movement, heading alignment and glue lookup | `0x454b50` / `0x454c80` / `0x4528d0` / `0x47e790` | [native-frame-geometry.js](../web/native-frame-geometry.js) |

Reference equality examines **57 DWORDs**; assignment performs **77 forward
DWORD stores**, preserves the destination reference-list identity and then
handles list/resource work. `flag2d48` records inequality; advancing sets
`flag2d49` and optionally increments the current counter **after** copying.
The empty, null-resource list fixture is acyclic and survives JSON roundtrips.
Nonempty/resource-changing paths require explicit management callbacks and
fail if an unsupported helper is reached; they are not silently approximated.

Requested selection now computes the native single/pair/all lists rather than
accepting the older 59-entry observation. Nested return decrements depth,
selects the parent stack and restores its action metadata without rewinding
its cursor. Swing uses the shared controllers and native signed target
arithmetic; null/zero `field3364` skips it. Light/hold updates do not advance
the primary counter or overwrite `flag2d49`.

Geometry uses the actual Ballz receiver. The model count and default glue ball
are reached through `actor+3080 -> +0c -> +184`, at model offsets `+08` and
`+322c`; the default is **not** actor execution `field322c`.
`runtimeInputs.frameLifecycle` supplies transformed Cartesian poses/cache
rectangles, frame-data headings, alignment/raw-offset observations, draw/hold
points and any reached target/swing observations. Flat frame-data records
become an internal ring lazily. Sentinel heading 9998 requires an explicit
raw-heading observation; output remains flat and JSON-safe. These bindings
implement geometry arithmetic, not model generation.

`frameStep` wraps the supported primary command core in recovered ordering,
including the actual `+124` sprite-wide Fudger pass. Its return mask combines
**1 = queue exhausted** and **2 = target inside half-open bounds**.
Rectangle publication precedes completion's real queue insertion of
`[ALIGN, END]`. Secondary execution, deferred alignment and unsupported
primary continuation flags fail explicitly if reached. Constraint/contact
and other physics callbacks remain external requests, not fabricated effects.
The secondary span is pinned as evidence, not claimed as implemented.

Both presets run four frame steps, then light and hold updates. Masks are
**0,1,1,1**; the primary counter reaches **4** and stays there through light/
hold. Current/reference counters finish **3/3**. The supplied pose fixture
produces rectangle **{left:133, top:118, right:173, bottom:178}**, preserves
hold point **{x:10,y:20}**, and leaves an ALIGN word at cursor 0/end 1.
These are synthetic regression results, not measurements of a live pet.
`playback.evaluations` retains independent actor/stack/controller snapshots;
`frameLifecycle` exposes helper evaluations and published geometry.

This milestone adds **111 script groups and five native evidence checks**:
**1092 script groups, 76 save-parser groups and 182 native/server tests pass**.
Desktop/mobile checks exercise both compact presets, actual masks/counters/
rectangles, reward/RAND composition, prerequisites, explicit unsupported-stage
errors, recovery, layout and read-only behavior. Compact presets remain under
65,536 characters and 256 operations. The expanded shared Ghidra batch reused
the cached project in **21.91 seconds**. Original game-file hashes are unchanged.
Full primary coverage, secondary interpretation, nonempty reference-resource
management, rendering, generated poses, contact physics and scheduling remain
outside this milestone.

##### Native layered command playback

Default-off `useNativeLayeredPlayback: true` requires frame lifecycle.
`createTugLayeredSample(kind, commands)` and the pickup/swat layered presets
compose four new native modules with the existing mutable queue, Fudger and
frame helpers. No prototype or older playback mode changes automatically.

| Projection | Native source | Implementation |
| --- | --- | --- |
| Secondary command phase | `0x484d0e..0x48513c` inside PopScript | [native-secondary-playback.js](../web/native-secondary-playback.js) |
| Primary controller commands | Verified PopScript branches and jump tables | [native-stack-controller-commands.js](../web/native-stack-controller-commands.js) |
| Sound-verb decoding / loop skipping | `0x485550` / `0x481d30` | [native-stack-effects.js](../web/native-stack-effects.js) |
| Throw / process alignment / initialize alignment | `0x481490` / `0x4816f0` / `0x4817a0` | [native-frame-requests.js](../web/native-frame-requests.js) |

**Secondary queues.** `stackReset.secondaryStacks` holds up to five existing
stack IDs, distinct from `activeStack`. Per-slot execution fields retain their
native scalar offsets: bases `2d68`, `2d7c`, `2d90`, `2da4`, `326c` and `3280`,
each advancing four bytes per slot. The phase handles frame yields, control
bits, enable/disable, reference lookahead, conditions, sound dispatch and
descriptor-based skipping. It preserves the native quirk where secondary
enable/disable operands come from the **primary** queue. Lookahead restores
the cursor but not RNG: a RAND frame can be sampled again at actual playback.
Exhaustion on entry clears the enabled byte; exhaustion after processing
commands does not make that additional store. Repeat-count updates, including
999 wrapping, are native; reached action-resource restart still requires an
unimplemented external callback in this probe.

`frameStep` runs this phase before the actual Fudger pass and copies the
packed layer-enable bytes into current frame state. Explicit `secondaryStep`
runs only the command phase, without pretending to run the rest of a frame.
Conditions use explicit `runtimeInputs.layeredPlayback.conditionResults`,
indexed by the reached `"first,second"` argument pair. They are observations,
not a new implementation of the native condition evaluator.

**Primary commands.** The opt-in core adds request/event/layer producers
`04,05,09,5d,62`. The controller module adds `07,0f,30,31,37..3b,5b,5c`,
reusing actual requested-list selection, Fudger setup and controller methods.
Operands are consumed live with shared-stream RAND, not predecoded.
Unsupported primary commands still fail after consuming the opcode.
The default command core remains limited to its earlier eight opcodes.

**Sound and blocks.** The shared helper decodes native FX selectors and
candidate selection. Embedded FX at actor `+8` is represented by absolute
execution fields `8,c,10,flag14`; it is not a second divergent copy.
Even a single nonnegative sound candidate draws from the shared RNG when
dispatch is enabled. `soundGlobal` projects the reached native global clear.
Play dispatch emits an external audio request with a captured FX snapshot:
this does **not** play audio or establish that the selected resource exists.
The native queue callee and opcode `43` no-op are not invented audio effects.
Loop skipping nests markers `55..59`, stops at `11`/`12` at depth zero and
uses original descriptor arities. `63` is not its stopping marker.

**Deferred requests.** Primary `04/05` and `62` set call-local initialization
flags. The wrapper captures them and invokes alignment then throw initialization
**after rectangle publication and completion queue insertion**, using the same
mutable rectangle. The methods are also exposed as explicit
`initializeAlignment`, `initializeThrow` and `processAlignment` operations.
Throw reads supplied `frameRequestGlobals` in native order, starts alignment
and initializes real decay channels; subsequent frame steps advance them.
Selector `-12` alignment starts pending controller alignments without position
prediction. Position prediction requires full native state capture,
advancement, restoration and release; these callbacks, and reached swing-link
management, remain absent from the probe and fail explicitly. A no-op callback
is not used as a substitute for prediction.

Alignment increments/accumulators at `2dd4..2de0` are numeric **binary32**
values, not raw DWORD bit patterns. The processing regression's increments
`float32(11/3), float32(-7/3)` move a rectangle by **11,-6** after three calls,
not 11,-7: the live intermediate sum and stored binary32 value have different
truncation behavior. Throw globals in the fixture produce decay values
**86,-83**; a real two-frame producer/decay sequence yields rectangle
`{left:196,top:117,right:236,bottom:177}`.

The layered presets initialize aim parameters through native commands, reach
heading **44**, and yield secondary frames **[6,7]**, then **[7,8]**, before
both layers finish. Primary masks remain **0,1,1,1**. First-frame primary/
secondary control masks are **32/8**, because a real conditional skip prevents
the second secondary bit. Layer-enable bytes publish as **257,257,0,0**.
The sound fixture requests ID 7 and consumes samples **[0,0]**; combined
locomotion, reward, command RAND and sound selection consume **[0,380,8,0]**.
These are explicit synthetic observations, not a claim of native scene parity.
Presets remain compact JSON below the 65,536-character input budget.

`layeredPlayback.evaluations` reports reached helper operations;
`soundRequests` reports external audio requests, and `soundGlobal` the projected
global. Existing per-operation histories include independent secondary stacks,
raw controller state, references and actor fields. All inputs remain cloned.
The four parallel tracks reused the shared Ghidra project in **28.61 seconds**.
Complete primary coverage, condition evaluation, secondary resource installation,
prediction snapshots, generated geometry, audio playback, contact physics and
automatic scheduling remain separate work.

This milestone adds **120 script groups and five native evidence checks**:
**1212/1212 script groups, 76 save-parser groups and 187 native/server tests
pass**. Desktop/mobile UI checks cover both presets, secondary frames and
enable bits, skipped controls, sound requests, four-way shared RNG/reward,
post-publication throw/decay, float alignment processing, prerequisites,
missing restart errors and recovery. Original executable/toy hashes remain
unchanged; fifteen JavaScript syntax checks, Python compilation and tracked
whitespace checks pass.

Some fresh headless Edge runs left the initial form uninitialized until the
30-second startup assertion failed. A separate cold-load measurement reached
readiness in 0.785 seconds without page/network errors. The complete UI suite
then passed with request-lifecycle instrumentation and no pending requests;
no assertions or application behavior were bypassed. This remains a startup
validation caveat, not a claimed fix to the previously observed loading stalls.

##### Native action scheduling

Default-off `useNativeActionScheduling: true` requires layered playback. Three
parallel implementation tracks and parent integration reused the cached Ghidra
project in **24.5 seconds**. Read-only original-x86 verification covers:

| Native body/span | Projection |
|---|---|
| `0x482b45..0x482dfc`, `0x4838ab..0x48391e` | Primary blocks `11/12/54..5a`: counted/callback/chance/else, dialog/listen state and cursor restoration. |
| `0x482e4b..0x483129`, `0x483276..0x48330f` | Layered producers `2a..2d` and primary reference command `3e`. |
| `0x480690`, `0x480650`, `0x480620` | Layered action installation, single reset and reset-all. |
| `0x47f7b0`, `0x481c20`, `0x481b90`, `0x480550` | Stack push, backward frame lookup and primary/secondary remaining getters. |
| `0x481bd0`, `0x57e250` | Base and pet script callback dispatch. |

Blocks retain native scalar arrays: depth `field2fc0`, repeats at
`0x2f98 + depth*4`, saved cursor at `0x2fc4 + depth*4`, and condition state
at `0x2fec + depth*4`. Repeat **999** remains infinite until another native
state change; the command core still enforces its 4096-instruction budget.
The native depth assertion and unsupported memory/diagnostic paths fail
explicitly rather than becoming successful no-ops. Repeating `endBlockAlign`
and glue commands `13/14` pass their call-local glue ball through the actual
frame suffix, selecting ball-relative geometry in that same update.

Conditional layered producers read every operand before dispatching the
callback. They select the **second operand on nonzero**, third on zero; the
decompiler's apparent callback-type-as-action expression was disproved by x86
stack offsets. Primary `3e` writes an active slot directly, including a `-1`
reference; it does not perform the secondary interpreter's reference lookahead.

Layer installation selects ordinary/special action records using `field33a4`,
and own/reference script sources `field33c4`/`field3390` using signed16
`action.field1a`. It selects a variant using signed remainder by `field4`,
walks length-prefixed words from `field1c`, and queues the native reference
prefix before the selected script. No allocation or Ballz lookup is invented.
The shared queue accepts an interior word offset without slicing: compression,
source/destination aliasing, callback mutation and pointer reload order remain
observable. Sequence-to-end/start uses the actual `execution.field3080` Ballz
receiver in this mode, not the older flattened resource observation.
Secondary exhaustion now invokes this same installer for real repeat restarts.

Stack push saves the previous frame/action fields, selects existing storage,
and clears the selected queue's logical end and cursor; callers must then
populate it. Backward lookup scans the **whole logical queue**, records
post-read word offsets, and restores the incoming cursor but not RNG state.
For `[7,8,9]`, incoming cursor 2 and count 1, it returns **3**, not 2.
The secondary remaining getter is a native **0/1** result, not a frame count.

Pet callback type 0 delegates to native percentage sampling, type 1 preserves
the adult-sound virtual return's low byte, and type 2 tests shell `field30==0`.
Base callback type 1 instead draws shifted RNG parity. Unknown types return
zero without touching irrelevant inputs. `runtimeInputs.actionScheduling`
supplies `sourceWords` keyed by source address, `canSoundAdult` as an explicit
virtual-return observation and `callbackGlobals`. Pet callback dispatch
replaces the older supplied `conditionResults` only in scheduling mode.

New explicit probe operations are `installLayer`, `resetLayer`, `resetLayers`,
`pushStack`, `popStack`, `stackRemaining`, `layerRemaining`,
`walkFramesBackwards`, `petScriptCallback` and `baseScriptCallback`.
`actionScheduling.evaluations` records reached blocks, callbacks and mutable
helper results alongside the existing independent playback snapshots.
Caller inputs and original assets remain unchanged.

Pickup/swat scheduling presets stay below **50,000 characters**, use the
original 100 command descriptors and run ten frame updates. Primary return
masks are **0,0,0,0,0,0,1,1,1,1**; block depths are
**3,3,2,3,3,2,0,0,0,0**. Layers yield
`[6,9],[7,9],[7,9],[6,-1],[7,-1],[7,-1],[6,-1],[7,-1],[-1,-1],[-1,-1]`;
five installations include three genuine restarts. Their final rectangle is
`{left:163,top:58,right:203,bottom:118}`. Combined locomotion, reward, command
RAND, sound, pet callback and chance blocks consume **[0,380,8,0,196,0,0]**.
The expanded RNG test deliberately uses two bounded queue insertions rather
than exceeding the native 31-word varargs copy limit (the first word plus 30 more).

This milestone adds **99 script groups and five native evidence checks**.
Validation totals are **1311 script groups, 76 save-parser groups and
192 native/server tests**. Coverage includes nested true/false/else yields,
infinite-loop bounds, source variants, repeat/reset behavior, native callback
bytes, stack push/pop, queue aliasing, glue handoff, shared RNG, independent
snapshots and explicit missing-source/prerequisite failures.
Desktop/mobile pickup and swat scheduling UI checks and the saved-preference UI
pass, including read-only storage checks. Twenty-five JavaScript syntax checks,
Python syntax/compilation, tracked whitespace and original executable/toy hashes
also pass. The earlier headless startup caveat persists: the normal full UI run
stalled before form initialization, while the complete rerun with request-lifecycle
instrumentation passed every assertion and ended with no pending requests.
No application behavior or test assertions were bypassed.

This remains a bounded research projection, not automatic whole-game action
scheduling. Primary action installation, dialog peer effects, missing stack
allocations, positional prediction, generated geometry, audio output and
contact physics remain external. Original resource-script acquisition and the
adult-sound predicate body are not implemented by these observation adapters.
The contained-popup requirement is unchanged; no detached game dialogs have
been introduced.

##### Native primary actions and transitions

Default-off `useNativePrimaryActions: true` requires action scheduling.
Three parallel implementation tracks cover stored loading, primary call
commands and transition construction; parent integration adds action entry,
shared adapters, presets, diagnostics and end-to-end tests. Four cached
Ghidra exports took **63.92 seconds** total, without reanalyzing the executable.

| Native body/span | Reconstructed behavior |
|---|---|
| `0x480860`, `0x480820`, `0x480a60` | Stored variant loading, signed dialog-element count and transition suppression. |
| `0x47f810`, `0x480330`, `0x480440`, matrix accessor `0x481f00` | Five-slot transition construction and neutral/action entry transition requests. |
| `0x48330f..0x483740` | Primary transition request `2e` and nested play/store/recall `27/28/29`. |
| `0x47e6a0`, `0x48d870` | Last-script-index storage and overlapping in-place word insertion. |
| `0x4827d4..0x482955` | Action-entry state, signed role dispatch and shared-RNG dialog parity. |

Stored loading selects the original mutable script array through the same
`runtimeInputs.actionScheduling.sourceWords` provider as secondary loading.
It retains the native source pointer/word offset across transition callbacks,
queues `actionStart(action)`, pushes the selected length-prefixed body and
appends alignment/action-done. Explicit and selector-chosen variants use
signed remainder; an absent own source returns **-1** without reaching action
metadata. The native flag argument is unused. Queue insertion remains bounded
by explicit physical storage; there is no invented allocation or source copy.

Primary calls use the real stack push/pop path. Recall reads
`stackReset.lastScriptIndices`; store writes the last returned variant and
mirrors it to the live peer when present. The native peer lookup occurs twice,
so the second receiver is not replaced with a cached first result.
Lookahead restores cursors but retains RAND effects. Delayed dialog insertion
uses post-read offsets and native overlapping movement, without changing the
backing array or silently expanding capacity.

Action entry writes current action `field3030`, clears the frame counter,
derives byte `flag3014` from signed16 metadata `field10 == -2`, and updates the
neutral state only outside its sentinel. Dialog role `field16` is signed16;
role two draws `(rand >> 2) & 1` only when the peer state is five.
Null commands `21..26` consume real operands, including RAND. Despite their
names, `15/16` map to the original default handler, not direct interruption
flag stores; this projection does not invent those stores.

Transition observations live in `stackReset.neutralGraph`:
`normalWords`, `normalToSpecialWords` and `specialWords`. Normal cells are
`normalWords[from * field33ec + to]`; zero fails the edge-presence test.
Candidate counts `field3016/field3022` and matrix dimensions
`field33ec/field33f0` are independent native observations. Downloaded states
start at **20000**, distinct from special actions at **100000**.
Construction preserves the five-output limit, native search/write order,
signed entries and physically bounded reads; it consumes no RNG.
Both the stored loader and transition helper share byte **`flag3015`**.
Suppression skips automatic transition insertion; a stored action whose exit
differs from the sentinel clears that same byte.

New explicit operations are `pushStoredAction`, `transitionToState`,
`transitionToAction`, `buildTransition` (with a supplied five-word output
array), `suppressAutoTransition` and `dialogElements`.
`primaryActions.evaluations` retains independent operation/state histories;
`lastScriptIndices` exposes cloned actor/peer tables. Supported native
diagnostics `recall-unset`, `dialog-no-frame` and `dialog-clamped` are recorded
in `primaryActions.diagnostics`, the request trace and the UI warning count.
Their verified native continuations run; missing memory/resources still
throw explicitly. Failed transition construction returns false, while an
unavailable requested neutral transition remains an explicit diagnostic error.

Both presets fit below **53,000 characters**, retain all 100 original command
descriptors and perform nine frame updates. Masks are
**0,0,1,1,1,1,0,1,1**, primary frame IDs **12,12,8,8,8,8,14,14,14**, and
primary depths **1,1,0,0,0,0,0,0,0**. The secondary slot yields
**11,12,12,9,10,-1,-1,-1,-1**. Store and recall both select child variant one;
only store selection advances the selector stream. A final real transition
loads action two and finishes at neutral state **1**, with selector cursor
**4** and rectangle `{left:165,top:-10,right:205,bottom:50}`.

The milestone adds **82 script groups, four native evidence checks and a
connection-burst regression**: **1393 script groups and 197 native/server
tests pass**. The full HTTP suite also passes **48 tests**. Tests cover original
byte pins, source/callback aliasing, signed metadata, nested return, reference
sources, native diagnostics, peer memory, suppression, transition graphs,
physical bounds, independent snapshots and immutable caller input.

Cold-start investigation isolated a server-side failure behind the earlier
headless initialization stalls: the listener remained alive while module
requests failed with `net::ERR_CONNECTION_REFUSED`. The runtime's default
listen backlog was **five**. Increasing it to **128** allowed three fresh,
uninstrumented Edge launches to initialize in **0.953, 0.516 and 1.046 seconds**.
`PetzHTTPServer` now persists that backlog in the normal CLI path. A real
32-pending-connection regression fails with a timeout when restored to five
and passes with the persistent setting; it does not merely assert a constant.
HTTP protocol, handlers, loopback binding and application assertions are unchanged.
The complete desktop/mobile UI suite now passes through the normal CLI server
and normal test command, **without request tracing or monkeypatches**. Coverage
includes both primary presets, masks/frame IDs, call depths, layered restarts,
transition completion, visible native warnings, missing sources, prerequisites
and recovery. Saved-preference UI and all **76 save-parser groups** pass.
Thirty-one JavaScript syntax checks, Python syntax/compilation, whitespace and
original executable/toy hashes also pass.

This is not a complete primary interpreter or automatic whole-game scheduler.
Script/graph observations and existing stack allocations remain supplied;
downloaded-action residency, unsupported command branches, dialog peer
effects, positional prediction, audio output, generated geometry and physics
remain explicit boundaries. No original game file is modified, and no
detached game dialog is introduced.

##### Native gaze and dialog coordination

The default-off `useNativeGazeDialog` mode requires `useNativePrimaryActions`
and its complete prerequisite chain. Three parallel implementation tracks
provide [target controllers](../web/native-gaze-targets.js),
[look commands and reference links](../web/native-gaze-commands.js), and
[dialog coordination](../web/native-dialog-coordination.js). The execution
probe connects these to the existing command core, geometry, Fudger pass and
frame suffix rather than recording successful-looking requests.

Native helper bodies are pinned against the unchanged original executable:

| Native body | Address | Bytes |
|---|---:|---:|
| SetTargetLocation | `480a70` | 294 |
| SetEyesTarget | `480ba0` | 272 |
| SetHeadTarget | `480cb0` | 768 |
| ResetHeadEyes / ResetEyes | `47e7d0` / `47e800` | 46 / 21 |
| GetBallOffset | `455140` | 80 |
| MakeFocusRect / MakeFocusRectBall | `47f630` / `47f6f0` | 188 / 113 |
| XDLink::Detach / AttachTo | `4032e0` / `403300` | 29 / 35 |
| StopWaitingForOtherPet | `47ee80` | 454 |

The primary gaze span `483f39..484660` implements `17..1f`, `3c`, `3d`,
`41` and `61`. The `0d/0e` dialog span is `482dfc..482e4b`.
Instruction pins cover live pointer reloads, callback order, binary32 spills,
signed division, constants, command dispatch and actual attachment stores.
The native head limits at actor `41c/420` remain the canonical
`fudgers["0x408"].field14/field18`; no duplicate execution fields are created.

Eyes retain integer X but spill Y to binary32; head targeting spills both.
Integer subtraction, low-EAX `_ftol` results and head magnitude scaling wrap
as signed DWORDs before subsequent clamps. Native division faults remain
explicit errors. Target controllers reuse the raw Fudger controls; the focus
rectangle reuses Cartesian pose projection and the existing native fixed
sine/cosine table arithmetic. JavaScript floating-point functions reproduce
the verified arithmetic order and tested cardinal/quadrant/boundary cases,
but general bit-for-bit x87 equivalence is **not claimed**. In particular,
the native runtime precision-control environment has not been independently
established for extreme square-root rounding boundaries; mathematical integer
square roots are not substituted on the unsupported assumption of 64-bit
mantissa precision.

`runtimeInputs.gazeDialog` supplies per-receiver `spriteSelectors`,
`referenceHeads` and the live random-point `globals` record. The latter
contains `field2ac/field2b4` (X min/max) and `field2b0/field2b8` (Y min/max).
Each random coordinate consumes the shared CRT stream and preserves the
native three-global-call read order. `referenceHeads` identifies the observed
target-owned list head, including the native virtual-base adjustment; it is
not an invented object allocator.

Reference identity is serializable:

```text
actor.scriptReferences.selfNodes["0x3378"] = head-node ID
actor.scriptReferences.selfNodes["0x3368"] = body-node ID
actor.scriptReferences.nodes[external ID] = {field4: previous ID, field8: next ID}
```

Head-node `field4/field8` alias execution `337c/3380`; body-node aliases are
`336c/3370`. They are not duplicated in `nodes`. Target fields `3384/3374`
store sprite keys or null. Actual detach and attach writes run against these
records. Head and body can share a target list, then unlink back to their own
self IDs without cyclic JSON objects. Missing list heads/selectors fail.

`lookAtUser` is call-local, not an actor-global mode. Both native alignment
correction points re-aim head Fudger `408` after a heading change greater than
six units in magnitude. The existing default-off frame path still rejects
unsupported call-local flags. Later look commands do not incorrectly clear
the same-call pending flag.

Dialog notifications now invoke the peer's native helper on its cloned
state, including action completion and ready-loop blocks. `0e` consumes its
discarded operand through the actual RAND reader; `0d` consumes none.
Missing dialog peers fault explicitly. StopWaiting changes states `2/3` to
`1` and `4` to `2`, scans the active queue with native operand handling,
captures up to 100 frames, restores the saved cursor, and only then caps the
blend count to five. Capturing 100 frames does not terminate the scan.
Allocated stack slots, ten saved cursor cells and native saved-action fields
remain caller-supplied. Queue insertion and previous-stack cursor restoration
are real mutations, not requested future effects.

Frame blending reads the existing `stackReset.capturedValues` array through
`getFrameUpdateBlendFrames`. It does not create a divergent second array at
execution `field2df8`; the older standalone frame adapter retains its original
default when the callback is absent. `gazeDialog.sprites` exposes final peer
state, queues, captures and reference records. Per-operation actor snapshots
and handoff snapshots remain independent of caller input.

The pickup/swat presets fit the actual 65,536-character input budget at
**55,042 / 55,022 characters**. They retain the preceding primary/layered
scenario, then run random/location/eyes/user/sprite look commands, shared
body/head references, target hit tests and bidirectional dialog handoff.
Across 17 frame updates, masks are
**0,0,1,1,1,1,0,1,1,0,0,2,2,0,1,1,1**. Final actor blend
`[frame,percent]` values are **[13,33], [14,66], [-1,0]**.
The peer captures **4,5,6,7,8,9**, caps its count to **5**, selects the
allocated `next` stack and restores the preceding cursor to **2**.
Shared random samples are **0,0,32767,10000,20000,1234**.

This milestone adds **90 script groups and four native evidence groups**:
**1483 script groups and 201 targeted native/server checks pass**.
The complete desktop/mobile UI and saved-preference suites pass, including
all **76 save-parser groups**, along with **40 JavaScript syntax checks**,
Python syntax, whitespace and unchanged original executable/toy hashes.
The full HTTP suite passes **48 tests** on rerun: one initial oversized-body
case hit Windows connection-abort error 10053; its focused rerun and the
subsequent full suite passed without handler changes.
Desktop/mobile UI coverage includes both presets, exact completion masks and
blend values, peer state, immutable compact input, reference errors, mode
prerequisites and recovery. Existing modes remain default-off and unchanged.
Generated Cartesian poses, blend offsets, scene rendering, positional
prediction, audio and contact physics remain explicit boundaries. These
research controls do not implement original game menus; future game dialogs
must still remain inside the game container.

##### Native spatial playback

The default-off `useNativeSpatialPlayback` mode requires `useNativeGazeDialog`
and its existing playback chain. Three independently implemented modules now
connect to the same canonical actor, stack, Fudgers and reference graph:

| Projection | Native evidence |
| --- | --- |
| [Spatial commands](../web/native-spatial-commands.js) | Primary `PopScript` dispatch at `0x4826c0`: `08`, `0a`, `0c`, `10`, `36`, `3f`, `40`, `42`, `5e`, `5f`, `60`; individual branch byte pins |
| [Raw-frame offsets](../web/native-raw-frame-offsets.js) | `0x4552b0`, 622 bytes; SHA-256 `73d6766a4c337f658681ca15c8e5f715b1e0bde5988664c73563d868008b3d75` |
| [Sprite and suitable-peer selectors](../web/native-sprite-selectors.js) | `0x4b6950`, 425 bytes; `0x4b8f80`, 612 bytes; both pinned against the original executable |

Selector `1` resolves the cursor; `2` retains and releases the case singleton;
`3` invokes suitable-peer selection. Values above `99` scan the captured
registry and compare the signed lower WORD against the instance ID. Unknown
selectors return native null. Suitable-peer selection uses the preferred
`field3cdc` pet when valid, otherwise the first non-busy ordered candidate.
The preferred pet need not pass the fallback busy predicate. Candidate
enumeration remains an explicit virtual-call observation, not a reconstructed
whole-scene search.

Temporary outputs, case references and candidate entries use real intrusive
attach/detach operations in the shared serializable reference graph. Candidate
references are destroyed in forward order and their array is freed once.
Primary action entry/end, ready-loop blocks, gaze and dialog now all use this
selector path when enabled; there is no fallback to the old chosen-peer map.
Swing owns the actor's `0x3358` reference, stores its target at `field3364`,
and drives Fudgers `0x298` / `0x350` from that target's observed hold point.
Clearing swing detaches its actual reference. The synthetic fixtures explicitly
initialize the newly reached Fudger target fields; runtime validation is not
relaxed for absent state.

`08` consumes three operands and yields immediately to the frame suffix.
It does not consume the following literal frame or a pending alignment flag.
The suffix still applies an active persistent motion-scale override from
`3f` / `40`. Command `36` obtains its glue ball, reloads the Ballz receiver,
computes the raw offset, and stores X/Y/Z without yielding or changing the
current frame. The dialog-blend suffix uses the same computed-offset helper.
Native discarded-operand/debug-no-op paths still consume their real operands,
including RAND.

Raw offsets acquire both decoded frame identities, compute alignment, read
the second point before the first, rotate its X/Z through the existing
256-step fixed-point trig path, narrow rotated coordinates to signed shorts,
then subtract before releasing either frame. Releases traverse the live ring
for the source and destination independently. Root dispatch depends on node
identity with the ring head, not with the Ballz receiver. Repeated acquisition
of the same frame retains two leases and releases both. Raw points are never
mutated. Missing frames produce an explicit XApex `0x24` error; unbalanced
release or absent required observations also fail explicitly.

`runtimeInputs.spatialPlayback` supplies `registry`, `caseSprite`, per-receiver
ordered `candidates`, byte-valued `petPredicates` / `busyPredicates`, and decoded
`rawFrames` with signed-short XYZ `points`. Existing frame-data ring,
reference-head and hold-point observations remain shared. The trace exposes
selector/command/offset evaluations plus reference and raw-frame lifetimes.
The probe also accepts:

```js
{ op: "spriteSelector", receiver: "actor", token: 3 }
{ op: "rawFrameOffset", from: 7, to: 8, ball: 0 }
{ op: "spatialResources" }
```

Pickup/swat presets measure **57,323 / 57,303 characters**, below the real
65,536-character UI limit. Their last six frame masks are **0,0,0,0,0,1**;
`[current,blend,percent]` values are **[9,12,25], [13,12,25], [14,11,35],
[8,9,60], [7,9,60], [8,9,60]**. Swing targets **[-30,-20]** use the toy's
hold point and length **16**, then detach. Direct selectors return
**cursor, case, partner, toy, partner, null**, including lower-WORD instance
matching. Dialog `12 -> 13` and command `9 -> 10` offsets are **[-3,-2,1]**;
the cross-node `7 -> 8` offset is **[-9,-2,11]**. Final resource state is:

```json
{"liveReferences":[],"liveCandidateArrays":0,"liveRawFrames":[]}
```

Integration caught a dropped-command fixture bug: native varargs copy accepts
**31 words**, not 32. The queue exports this limit and both gaze/spatial
presets share it, preserving the forward-head and final direct-blend commands.
Regression coverage checks the limit and reached commands, not just final
success. This milestone adds **100 script groups and three native evidence
groups**, bringing validation to **1583 script groups and 204 targeted
native/server checks**. Desktop/mobile coverage checks both presets, exact
outputs, compact input preservation, missing-frame errors, prerequisite
errors, recovery, no overflow and no storage or game-file writes.
The full desktop/mobile UI and saved-preference suites pass, including
**76 save-parser groups**. The full HTTP suite passes **48 tests**;
**129 JavaScript syntax checks**, Python compilation/Pylance syntax and
whitespace checks pass. Original executable and tug-toy hashes are unchanged.

This is spatial playback projection, not resource decompression, generated
animation poses, live scene rendering, contact physics, positional prediction
or general bit-for-bit x87 emulation. Earlier modes remain default-off and
retain their observation-based adapters. Future game menus and dialogs must
still remain inside the game container.

##### Native sound playback

The default-off `useNativeSoundPlayback` mode requires layered playback, not
spatial playback. Its combined pickup/swat presets also retain the completed
spatial, gaze/dialog and action sequences. Three native projections now
replace request-only sound handling in this mode:

| Projection | Original executable span and SHA-256 |
| --- | --- |
| [XSoundPlay](../web/native-sound-playback.js) | `0x48c040`, 856 bytes including catch; `d3c74036b911a64743b1a57baaa90dea319dc19f0170f6fc3799419835c71716` |
| [GetSoundName](../web/native-sound-names.js) | `0x48c950`, 492 bytes; `b355aa3a04695080de08548159d62c1cefb68750a3ceef2727224f5773116b9c` |
| [PlayCachedSound](../web/native-sound-cache.js) | `0x42f520`, 548 bytes including catch; `54a242d1b2613806f47cf7105411d4fded069e93449732d0736a17e93099e847` |
| [DxSHandle::IsValid](../web/native-sound-cache.js) | `0x42eb80`, 79 bytes; `912b299c2e079e49dd8b251d52e4a59dcb82ac25cf2facccc04e7f22817a0c8b` |

Sound gates preserve repeated shell/screen-saver global reads. Disabled
playback returns the native five-zero-DWORD handle without looking up a name,
reading FX or touching file/cache state. Enabled playback retains the original
FX pointer and converts volume `(volume-100)*100`, pitch `pitch*pitch*pitch/100`
and pan `pan*10` with signed DWORD wrapping and truncating division. Loop
conversion writes a numeric byte `0` or `1`. A cache miss rebuilds FX after
the file load, reads the byte size before locking, reloads the mixer after
locking and reloads memory for unlock.

Name lookup rewinds and locks the supplied sound-list memory, skips its header,
reads through the requested unsigned index and joins the path with the verified
backslash separator. The shared native name buffer remains a mutable identity
across calls. Byte-string, NUL and LF handling is preserved; names are not
trimmed or silently normalized. Fgets reads are explicit callback observations,
not a new implementation of all XMemory stream parsing.

Cache matching uses name, owner, converted volume/frequency/pan and a zero
busy field. Matching increments non-`-1` ages with native wrap, resets the
chosen age, plays the observed buffer and clears its post-play byte. A slot's
five-DWORD `handle` is its only handle backing: slot ID, generation, validity
word, owner and identity are not duplicated in divergent properties.
Validation compares native identity/generation fields and clears only the
supplied handle's low validity byte, retaining its upper bytes.

Native failures are not silently presented as playback success. Cache HRESULT
failures report a diagnostic, leave the native critical section and return a
zero handle before the caller attempts its fallback. XSoundPlay catches its
known native null-pointer/file errors and typed `NativeSoundNameError`
exceptions, reports them, then applies the original byte-only invalidation.
The name-error type is limited to the three actual native Exceptf branches;
the original ThrowInfo resolves to `.?AVExceptf@@`. Missing observations,
invalid projection data and arbitrary callback errors still propagate.
There is no blanket catch or synthetic finally/unlock: exceptional partial
state follows the recovered body rather than claiming all errors clean up.
The UI displays native diagnostic counts and their trace details separately
from unhandled inspection errors.

`runtimeInputs.soundPlayback` supplies shell globals, the shared `nameBuffer`,
the shared `{count,slots}` cache, buffer HRESULT observations, file-load
results and cold-backend slot replacements/handles. The actor's `field20`
holds explicit sound-list reads; `field24` holds observed file data and locks;
`field28` is the mixer identity. Actual file decoding, DirectSound allocation
and device playback remain external. Cold-slot replacement is explicitly
marked `externalBackend` in the trace, not claimed as reconstructed allocation.
The probe also supports `soundName`, `soundPlay`, `soundHandleValid` and
`soundResources` operations.

The **58,755 / 58,735-character** pickup/swat presets fit the 65,536-character
input limit. Stack `soundPlay1` produces handle **[0,87,1,0,107]**; an observed
cold load then a cache hit each produce **[1,88,1,0,108]**. The converted FX
is **{field0:-2500,field4:10000,field8:-150,flagc:1}**. The backend sequence is
**bufferPlay, fileLoad, coldPlay, bufferPlay**. Final list/file lock counts and
cache depth are zero. Queue/stop debug no-ops remain native no-ops; they do not
invent playback or cancellation.

##### Sound channel routing (intentional improvement)

The original game's lack of category controls is intentionally not preserved.
[The browser audio layer](../web/audio.js) now provides four independent buses:

| Stable channel key | Future menu category |
| --- | --- |
| `music` | Music |
| `ambience` | Ambient/environment sounds |
| `petVoices` | Pet voices |
| `effects` | Toy and UI sound effects |

`getSoundChannelMixer(audioContext)` shares one mixer per context.
`setChannel(key, {volume, muted})` accepts independent partial settings with
linear volume `0..1` and a boolean mute. `getChannel(key)` returns a copy.
Defaults are volume `1`, unmuted, preserving prior output level. Gain changes
use a 15 ms ramp. Mute retains the selected volume and does not stop, skip,
reschedule or replay voices. Settings survive replacement of a preview using
the same context, but do not leak to other contexts or write browser storage.

`SoundPreview(context, defaultChannel)` supports per-event `channel` overrides.
Routes are copied and validated before asynchronous asset preparation.
Unclassified generic previews default to `effects`; the current original-pet
action and breed-script callers explicitly use `petVoices`. Future music,
ambience, toy and UI producers must assign their categories explicitly rather
than guess them from a numeric sound ID.

Channel gain sits at the browser output stage. It does **not** change native
gates, RNG consumption, resource IDs, converted FX or cache matching. There
is no sound-channel menu yet, by request: routing is prepared now and the menu
will be added with the main game UI, entirely inside its container.

This combined milestone adds **99 script groups and three native byte-pin
groups**, bringing validation to **1682 script groups and 207 targeted
native/server checks**. Audio tests verify routing, independent mute/gain,
immutable event routes, unchanged scheduling and actual rendered PCM gain to
within `0.00001`, plus real original-pet PCM playback and error/cleanup paths.
The full desktop/mobile inspection UI and saved-preference suites pass,
including both combined sound presets, native diagnostics, observation errors,
recovery, unchanged input/storage and **76 save-parser groups**. The full HTTP
suite passes **48 tests**; **135 JavaScript syntax checks**, Python/Pylance
syntax and whitespace checks pass. Original executable/toy hashes remain
unchanged.

##### Native action and resource lifecycle

The default-off `useNativeResourceLifecycle` mode requires primary actions,
independently of sound and spatial playback. It closes the raw native
`actionDone` residency branch rather than replacing the older immutable
preview's observation-based behavior. With the mode disabled, reaching the
previously unsupported branch still fails explicitly.

The implementation separates four recovered contracts:

| Module | Native evidence | Responsibility |
| --- | --- | --- |
| [Frame-data resolution](../web/native-frame-data.js) | `_GetRealData`, `0x451ef0` | Signed, wrapped frame extents and circular-list traversal; optional misses return null, required misses set the native decimal parameter and error `0x24`. |
| [Script storage](../web/native-script-storage.js) | `0x4ca750`, `0x481fb0` and related vector helpers | Live pointer/count/capacity semantics, ordered allocation/free, word zeroing and forward eight-DWORD action-record copies, including packed signed shorts. |
| [Action residency](../web/native-action-residency.js) | Completion branch `0x482a29`; unload `0x47d800` | Eligibility checks, delayed unloading, original-table restoration, downloaded-node deletion and frame-reference repair. |
| [Frame-data destruction](../web/native-frame-data-destruction.js) | Wrapper `0x452bd0`; destructor `0x452bf0` | Cached-frame deletion and pointer clearing, memory/header cleanup, vtable changes, intrusive-list unlinking and conditional node free. |

Completion retains the existing prefix and final current-action clear. The
residency branch runs only when `flag3389 != 0` and `field32ec == 0`.
It selects the ordinary or special action record and reads its signed-short
`field1a`. A nonzero value, or a reference/current frame still belonging to the
downloaded node, prevents unloading. The first eligible completion marks
`flag3388`; a later eligible completion unloads only with `field2d64 == 0` and
the active stack cursor at or beyond its logical end.

Unloading resets downloaded word-vector lengths while retaining stale backing
cells, restores the original action table through the native storage helpers,
and clears the special-vector length. It destroys the captured Ballz
receiver's downloaded node and clears that receiver's `field17c`, then rereads
the current receiver for frame repair. An unresolved reference frame becomes
zero; an unresolved current frame becomes the repaired reference frame.
Callback failures preserve mutations already performed.

The [execution probe](../web/tug-execution-probe.js) uses a single serializable
registry with stable string node keys. Private geometry views read this live
registry, including its changing next links; neither geometry nor raw-offset
acquisition uses a stale copied frame list. Node tombstones remain available
for diagnostics, but access through the live resolver rejects deleted keys.
Storage, cached-frame, memory, allocation and lock observations enforce
ownership, and malformed lifetime counters fail instead of producing invalid
totals. Direct `resolveFrameData`, `unloadScripts` and `resourceLifetimes`
operations make the same behavior independently inspectable.

Both combined resource presets fit the **65,536-character** input budget:
pickup is **60,475 characters**, swat **60,455**. They preserve the sound
preset's 24 frame results, sound handles and RNG consumption. Their completion
trace, represented as `[action, flag3388, unloaded]`, is:

```text
[0,1,false], [1,0,false], [0,1,false],
[1,0,false], [0,1,false], [2,1,true]
```

The final completion restores six original action records into capacity eight,
allocating **256 bytes** and freeing the old four-record buffer exactly once.
The two spare capacity records remain untouched. Downloaded word-vector
lengths become zero while backing cells remain `[41,42]` and `[51,52]`.

Destruction locks the downloaded cache, deletes and zeroes two cached-frame
pointers, unlocks and deletes both memory objects, frees both downloaded
allocations, unlinks the node and frees it. The retained root/base nodes form
a two-node ring; the downloaded tombstone self-links, has zeroed owned
pointers and ends with the base-link vtable `0x5a76ac`. Frame 8 still resolves
to the base node; downloaded frame 16 no longer resolves.

Final lifetime observations report **one freed storage buffer, one deleted
node, no live downloaded memory or cached frames, and zero outstanding memory
locks**. Five original storage buffers and two original frame-data allocations
remain intentionally resident; these are not leaked downloaded resources.

**Remaining boundaries:** low-level allocation and cache/memory virtual
destructors are explicit callback observations, not reconstructed allocators
or frame decompression. The higher-level cleanup order, pointer clears,
record copies, list mutations and frame repair execute in the native
projections. Native SEH member/base unwinding is not emulated: ordinary
callback exceptions expose partial state without invented cleanup. This is
not a complete live scene engine, and the older immutable preview is unchanged.
The future sound-channel menu remains deferred and must stay inside the game
container.

This milestone adds **144 script groups and four native byte-pin groups**,
bringing validation to **1826 script groups and 211 targeted native/server
checks**. The full desktop/mobile inspection suite verifies both resource
presets, completion order, restored action records, linked-node cleanup, input
immutability/budget, invalid observations and recovery. Saved-preference tests
and **76 save-parser groups** pass, as do all **48 HTTP tests**, **143 JavaScript
syntax checks**, Python/Pylance syntax and whitespace checks. Original
executable/toy hashes remain unchanged.

##### Native raw-frame cache lifecycle

The default-off `useNativeRawFrameCache` mode requires resource lifecycle.
It replaces the remaining raw-frame acquisition/release observations in the
combined probe with two native projections:

| Module | Verified native code | Responsibility |
| --- | --- | --- |
| [Raw-frame acquisition](../web/native-raw-frame-cache.js) | `GetRawFramePtr`, `0x451f80..0x452572` | Live resource-ring lookup, warm group locks, cold allocation/load, header validation, typed native error handling and indexed frame-pointer resolution. |
| [Release and cache groups](../web/native-raw-frame-release.js) | `ReleaseRawFramePtr`, `0x452580`; maintenance in acquisition; group Attach/Detach/free at `0x4517b0`, `0x451790`, `0x4518e0` | Ordered header/group unlocks, actual embedded-link mutations, native cache-usage accounting and eviction selection. |

The same registry now serves queue sequence-to-end/start flags, geometry's
`9998` heading-load path, spatial raw-frame offsets and downloaded-frame
destruction. There is no separate raw-frame or heading fallback in the new
presets. Group data pointers remain live identities, not copied poses.
The older default-off modes retain their existing behavior.

Each node's `field138` selects a group from the locked header's `field496`
array; `fieldc66` supplies the frame's byte offset within that group's locked
data. Native memory `fieldc` is the sole lock-count backing in this mode.
Acquisition releases the header but retains the group lock. Release performs
a fresh live ring traversal and header lookup, unlocks the selected group,
then rereads and unlocks the header memory. Two frames in the same group
therefore hold two locks until their respective releases.

A warm group uses `XLock(true,false)`. A cold group loads the original
`field14 + field118 + groupIndex + ".bdt"` path with `"rb", 2, true`, then
locks and validates its data: signed declared size against memory size,
version **15**, and the native **78-byte** signature comparison. Native
raw-data modification remains a reached backend callback, supplying explicit
heading writes before subsequent geometry reads.

Cache maintenance moves the acquired group through its actual intrusive
links. Attachment and virtual free update the manager's byte usage in the
native code, not in supplied observations. Eviction walks the older groups,
skips locked groups, and stops at the current group or manager sentinel.
It does not manufacture an eviction to force a budget while all eligible
groups are protected. The underlying memory-free callback supplies only
the actual data/size result. An emptied group can remain linked and be
loaded again.

Native failures are distinguished from malformed observations:

| Failure | Result |
| --- | --- |
| Frame absent from the ring | Native error `0x24` with the decimal frame parameter. |
| Null post-load group lock | Native error `6`, outside the load catch. |
| Invalid size/signature or version | Native `9` or `10`; validation catch unlocks the group, rereads/deletes the cached group, clears the slot, unlocks the header and rethrows. |
| Typed load error `6` or `14` | Native load catch preserves the live error code in `lastBdtLoadErrorCode`, records the generation base and remaps to `7`. |
| Ordinary observation/callback error | Propagates unchanged, without invented native cleanup. |

Only `NativeRawFrameCacheError` enters the recovered native catches. The
loader must publish the native error globals before throwing; exception
payloads are not substituted for the live global reads.

Both combined presets retain **24 frame results**, sound handles and shared
RNG consumption from the resource-lifecycle presets. Pickup uses **62,897
characters**, swat **62,877**, within the **65,536-character** input limit.
They demonstrate a
downloaded-frame acquire/release before automatic destruction, one cold base
group allocation/load, repeated warm accesses and one stale-group eviction.
The manager starts at **640 bytes**, reaches **1152** on attachment, and
returns to its **1024-byte budget** through native subtraction before the
underlying free callback. Root/base frame buffers remain resident, the stale
buffer is empty, downloaded cache slots are zero, and final header/group
lock counts are all zero. The remaining original memory objects and four
original heading/index allocations are intentionally retained.

**Boundaries:** file contents, group construction, raw-data modification and
underlying memory allocation/free are explicit observations, not archive
decompression or a full native memory manager. Allocation callbacks own
constructor unwinding. Native diagnostic side effects are not reconstructed;
allocation errors `6/14` before filename initialization remain explicitly
unsupported after the verified prefix, rather than inventing uninitialized
native stack contents. Cartesian pose generation, rendering and physics
remain outside this inspection mode.

This milestone adds **98 script groups**: **45 acquisition/error-path tests**,
**41 release/group-accounting tests**, and **12 integration groups**. Validation
passes **1924 script groups**, **214 targeted native/server checks** including
three new byte-pin groups, all **48 HTTP tests**, and **76 save-parser groups**.
The full desktop/mobile UI verifies both presets, cache accounting, releases,
downloaded cleanup, input budgets/immutability, errors and recovery.
Saved-preference regressions, **147 JavaScript syntax checks**, Python/Pylance
syntax and whitespace checks pass. Original executable/toy hashes remain
unchanged.

##### Native raw-frame modification and packed data

The default-off `useNativeRawFrameModification` mode requires the raw-frame
cache. Its cold-load callback runs the actual implemented modification stages,
rather than applying supplied heading writes or copying the older immutable
preview's transformed geometry.

| Implementation | Native evidence | Scope |
| --- | --- | --- |
| [Stage dispatch](../web/native-raw-frame-modification.js) | `0x450b30`, `0x45ba30`, `0x4606c0` | Generic/cat/dog selection, ordered conditional anatomy stages, Move and Project, with fresh parameter-base reads after callbacks. |
| [Move and Project](../web/native-raw-ball-modifiers.js) | `0x450e70`, `0x450cc0` | In-place frame-point mutation, live rule tables, reference-ball rotation, signed integer projection and ordered group locks. |
| [Species alignment](../web/native-raw-frame-alignment.js) | Cat `0x45bb40`; dog `0x4607d0` | Frame headings derived from actual raw skeleton points, native rounding, wrapped squared-distance threshold and sentinel writes. |
| [Packed frame decoder](../web/raw-frame-data.js) | Fixed BDT/BallFrame layout, cross-checked with the existing Python reader and installed resources | Signed header words, unsigned flags, signed point coordinates/rotation bytes and uninterpreted final point bytes. |

The dispatcher reads definitions through `node.fieldc.field184`. Null
definitions and unknown native types return without touching unused stage
arguments. Generic type zero runs positive-count Move and Project tables.
Cat/dog dispatch always updates alignment first, then conditionally calls
body, legs, face, head, ears and feet stages, followed by Move and Project.
Zero is neutral for extensions, 100 for enlargement/ear percentages. The leg
call retains the first front-leg value but rereads the back-leg value after
the zero-front test, matching the native registers.

Both generic kernels retain the already-resident header pointer, use signed
16-bit cumulative group ends at `fieldae`, lock the selected group, and walk
`fieldc66` frame offsets. They reread the live group slot before unlocking.
Move rotates each signed 32-bit displacement with its reference point's raw
rotation bytes through the verified shared rotation primitive, then stores
signed-short coordinates in place. Project uses live anchor/target coordinates,
wrapped 32-bit multiplication, division by 100 with truncation toward zero,
and signed-short stores. Sequential rules and aliased point identities retain
their native effects; these are not whole-frame map/copy operations.

Cat alignment uses points **3 and 36**, dog alignment **49 and 54**. The
heading is rounded away from zero at half ties in a **256-unit turn**.
The squared X/Z distance uses signed 32-bit wrapping; values below **500**
produce **9999**, including the native overwrite after an angle was written.
Coincident points also produce 9999. Tests cover native integer overflow and
the exact threshold, while JavaScript `atan2` is not claimed to reproduce
every x87 extended-precision boundary.

Packed loads provide base64 `encoded` data, `ballCount` and `frameOffsets`
instead of a prepared header. The decoder reads the group header without
prematurely rejecting its version, signature or declared length: those checks
still run in the native cache with its typed errors and cleanup. Fixed frames
are decoded only when a modifier or pointer consumer reaches their offset.
The decoded mutable record is cached by byte offset, so later raw offsets and
sequence flags see the same modified frame rather than a fresh decode.

Each fixed frame retains all **14 header bytes** and **10 bytes per point**:
six signed-short header fields, unsigned flags, three signed-short coordinates,
three signed rotation bytes and one uninterpreted byte. Variable frame-size
trailers are not interpreted by this decoder. Frame requests are bounded to
1..256 balls and indexed offsets. Packed data is limited to **16 MiB decoded**,
not merely an approximate base64 length; tests distinguish exactly 16 MiB
from two excess decoded bytes.

The read-only `/api/raw-frames/{breed}?animation={index}` endpoint exposes the
original species BDT bytes as base64 together with BHD offsets, ball count,
SHA256 and container/resource provenance. Only catalog breed IDs and the
animation query are accepted. It reuses the existing Python animation
validation and retains the frame/16 MiB inspection bounds; it neither loads
the original DLL as executable code nor writes a game resource.

Original cat and dog animation-zero checks cover **38 frames and 2,546
points**. Browser-decoded points and rotations match the independent Python
texture-model response; native generated headings match its heading list.
The native dispatcher then applies nonzero Move and Project rules to the
decoded frames, with coordinate-by-coordinate results checked and all locks
balanced. Hashes of the source bytes remain unchanged after mutation.

Combined pickup/swat presets use **63,279 / 63,259 characters**, under the
65,536-character UI limit. Their eight-frame, two-ball packed fixture has a
**372-byte** BDT with zero-count size trailers. The first point changes from
`[34,11,32]` through Move `[44,11,27]` to Project `[66,16,40]`.
With the existing heading difference, the final cross-node raw offset is
`{x:-42,y:-7,z:11}`. The cache manager goes from **640** to **1012** bytes,
then evicts the stale 128-byte buffer and reaches its **884-byte** budget.
Warm reads do not apply the modifiers again. All **24 frame IDs/completion
masks**, sound handles and RNG consumption remain unchanged; raw-coordinate/
offset changes are deliberate and gated by the new mode.

The [species anatomy milestone](#native-raw-frame-species-anatomy) below
supplies the body, leg, face, head, ear and feet callbacks with live kernels.
Their older immutable rendering previews are not silently used as native
substitutes. Native BHD/archive loading, low-level memory/file
operations, Cartesian pose generation, full rendering and physics remain
separate work. No sound-channel menu is added; it stays deferred and must be
contained inside the future game UI.

This milestone adds **124 script groups**: **25 dispatcher**, **50 Move/Project**,
**23 alignment**, **16 packed-decoder** and **10 integration** groups.
Validation passes **2048 script groups**, **226 targeted native/asset/server
checks**, all **51 HTTP tests**, and **76 save-parser groups**. The full
desktop/mobile UI verifies the combined modifier presets, native stage order,
modified coordinates, cache accounting, balanced locks, input immutability/
budgets, errors and recovery. Saved-preference checks, **155 JavaScript syntax
checks**, Python/Pylance syntax and whitespace checks also pass. Original
executable/toy hashes remain unchanged.

##### Native raw-frame species anatomy

All twelve cat/dog raw-coordinate anatomy kernels now run through the
existing default-off `useNativeRawFrameModification` mode. No additional mode
or observed transformation output is required.

| Implementation | Cat entry points | Dog entry points |
| --- | --- | --- |
| [Body and legs](../web/native-raw-body-legs.js) | Body `0x45d8c0`; legs `0x45cab0` | Body `0x4625f0`; legs `0x4617b0` |
| [Face and head](../web/native-raw-face-head.js) | Face `0x45dc00`; head `0x45ded0` | Face `0x462920`; head `0x462ba0` |
| [Ears and feet](../web/native-raw-ears-feet.js) | Ears `0x45e070`; feet `0x45e200` | Ears `0x462d40`; feet `0x462fe0` |

The modules expose `createNativeRawBodyLegs`, `createNativeRawFaceHead` and
`createNativeRawEarsFeet`, each with the two corresponding methods. Methods
take `(nodeKey, group, species, amount)`; legs take separate front/back values.
They use the same synchronous, actor-first raw-frame world as Move/Project:
`getRawFrameNode`, `getRawModificationHeader`, `lockRawFrameMemory`,
`getRawFramePointer` and `unlockRawFrameMemory`. Group boundaries, offsets,
pointer identities and locks remain live; no immutable whole-frame copy is
used in production. Ordinary observation failures preserve reached stores
and held locks instead of inventing cleanup.

Additional head observations are `node.field150` and
`node.fieldc.field184.field74`: a per-ball array of signed body-area IDs,
not booleans or bitflags. The original 21-record table marks areas
**8, 11, 12, 14, 15, 16, 17, 18 and 20** as head areas. A reached area outside
0..20 is unsupported and fails explicitly. Head iteration rereads the base
ball count and live area mapping; the fixed pivot is **24 for cats**, **52
for dogs**. Effective head percentage subtracts captured `field118f0`;
effective feet percentage subtracts captured `field118f8`, both with signed
32-bit wrapping. These fields are required only when their kernels reach
them. Caller guards use the original percentage, not percentage minus balance.

Face extension preserves both native writes to ball **65**. Head, ears and
feet projections use widened signed-short differences, wrapped signed
32-bit products, division truncated toward zero and signed-short stores.
Dog ear tips see the already-modified roots. Feet retain the inline first
five projection pairs and seven helper calls, including native target/anchor
read order. Rotation bytes, frame flags and other decoded fields remain
unchanged. Raw coordinate modification does **not** modify BHD ball sizes.

Body extension uses the wrapped-short direction **cat 6 minus 3**, **dog 50
minus 49**, a truncated Euclidean length, wrapped multiplication by the
negative extension, and truncating division. Sequential point additions
preserve short storage; the belly receives half the displacement. Legs run
hind before front, capture three segment vectors per chain, extend the first
by `amount / 5` and the others by the full amount, then reconstruct them in
order. Endpoint-midpoint displacement translates the associated regions;
utility ball 65 moves twice and the belly receives an averaged displacement.
Zero-length vectors bypass division. Direct zero-amount kernel calls still
perform reached stores; the outer dispatcher supplies its own neutral guards.

Cold acquisition now records alignment, body, legs, face, head, ears, feet,
Move and Project, followed by the enclosing `modifyRawBallzData` completion.
Warm acquisition does not run these stages again. Queue flags, spatial
offsets and playback all read the same cached records.

`createTugRawAnatomySample` and the contained inspector buttons provide a cat
pickup and dog swat example; the factory also supports either species with
either plan. Each packs **eight 67-ball frames** into a **5,572-byte BDT**.
The synthetic head map uses area 8 on every third ball and area 0 otherwise;
it is an explicit test input, not a reconstructed breed's area assignment.
The larger payload still fits the actual **65,536-character** input limit:
pickup is **61,758 characters**, swat **61,738**. Only informational command
descriptor fields are omitted; all 100 `argument_count` values remain in
native ordinal order. The original two-ball modifier presets are unchanged.

| Result | Cat | Dog |
| --- | --- | --- |
| First point after all stages | `[-57,-70,-89]` | `[-54,-64,-91]` |
| All eight generated headings | `-5` | `-62` |
| Final frame 7-to-8 raw offset | `{x:117,y:79,z:96}` | `{x:110,y:73,z:-37}` |

Cache usage rises from **640** to **6,212** bytes on attach and reaches the
**6,084-byte** budget after evicting the old 128-byte group. All locks balance.
The **24 frame IDs/completion masks**, sound handles and RNG consumption
remain equal to the preceding combined presets.

Integration tests additionally decode all **21 cat and 17 dog frames**
(**2,546 points**) from installed animation zero. All anatomy stages are
non-neutral, head/feet balances are nonzero, and Move/Project run afterwards.
Every resulting coordinate matches the separately implemented
`prepareBodyModel` reference. This reference is used only by tests; production
does not call it. The tests preserve source-byte SHA256, rotations, flags and
other decoded fields and confirm balanced locks. This establishes agreement
on those original inputs, not universal x87/JavaScript floating-point identity.

The [base-size milestone](#native-base-sizes-and-packed-frame-directories)
below supplies first-time BHD size adjustment and packed directory observations.
**Remaining boundaries:** native BHD/archive loading, low-level allocators/file
operations, Cartesian pose generation, full rendering
and physics remain separate work. Pause/resume and 1x/2x/3x simulation controls
are tracked for future implementation. The sound-channel menu remains deferred;
both sets of controls must stay inside the game container.

This milestone adds **244 script groups**: **92 body/leg**, **65 face/head**,
**78 ear/feet** and **nine integration** groups. Validation passes
**2292 script groups**, **229 targeted native/asset/server checks** including
three new original-byte groups, all **51 HTTP tests**, and **76 save-parser
groups**. The full desktop/mobile UI verifies both anatomy presets, exact
coordinates/headings/offsets, ten-stage traces, cache accounting, balanced
locks, input budgets/immutability, errors and recovery. Saved-preference
checks, **161 JavaScript syntax checks**, Python/Pylance syntax and whitespace
checks pass. Original executable/toy hashes remain unchanged.

##### Native base sizes and packed frame directories

The default-off `useNativeBaseBallSizes` mode requires `useNativeRawFrameCache`.
It connects three independently tested components:

| Component | Contract |
| --- | --- |
| [Native base-size initializer](../web/native-base-ball-sizes.js) | `createNativeBaseBallSizes(actor, world).initialize(nodeKey)` projects `XBallzDataBase::FirstTimeBallMods`, `0x450bb0..0x450cb9` (265 bytes). |
| [Packed BHD directory decoder](../web/raw-frame-directory.js) | `decodeRawFrameDirectory(bytes)` returns version, ball count, unsigned size words, cumulative group ends, grouped/flat offsets, frame count and preserved prefix metadata. |
| [Packed frame-size decoder](../web/raw-frame-size-data.js) | `decodeRawFrameSizeChanges(bytes, offset, end, ballCount)` returns ordered `{ball, delta}` rows for one frame's exact byte interval. |

`FirstTimeBallMods` has a receiver-local `field184` null/zero gate but reads
effective parameters through `receiver.fieldc.field184`. These are deliberately
separate observations. It reads balance before percentage and uses the
**sum**, unlike the **difference** used by coordinate enlargement:
head `field118ec + field118f0`, feet `field118f4 + field118f8`. Sums/products
wrap as signed 32-bit integers; division by 100 truncates toward zero and
stores **signed 32-bit sizes**, not short coordinates. Head membership uses
the original body-area table; feet select areas **4, 5, 6 and 7**. Counts and
area mappings stay live. A sum of 100 skips its pass.

The kernel intentionally has no invented once-only guard: explicit repeated
calls compound sizes. The adapter schedules it after a fresh directory
import, which restores the source sizes first. Warm BDT acquisition does not
run it again. The native size import at `0x453f50` is **MOVSX**, not MOVZX:
the BHD decoder preserves `65535` as an unsigned file word, while the adapter
imports it as `-1`. Tests also cover `32768 -> -32768` and enlargement beyond
the signed-short range; source metadata stays unchanged.

The BHD decoder follows the existing Python directory format: version 15,
1..256 balls, size words at byte 38, 1..4096 groups, monotonic cumulative
unsigned-short ends (including empty groups), and unsigned 32-bit offsets
at the declared frame-table position. Sliced `Uint8Array` views are supported.
It does not invent meaning for unknown prefix/gap/trailing bytes or enforce
a guessed relationship between preserved `prefixWord12` and total frames.
It is a structural reader, **not the native BHD loader**.

`GET /api/raw-frame-directory/{breed}` serves read-only original BHD bytes,
SHA256, species, ball/group/frame counts and container/resource provenance.
Only catalog breed IDs are accepted; no query parameters are supported.
The endpoint and inspector bound BHD transport to **1 MiB**, including an
exact decoded-byte check where base64 character limits alone admit two extra
bytes. Unknown breeds return 404, query errors 400 and invalid assets 422.

`loadRawFrameDirectory` consumes
`runtimeInputs.baseBallSizes.directories[nodeKey].encoded`. Its explicit
adapter requires an unlocked header with no cached groups, an unchanged
registered frame range and matching live index/heading allocations. It
supports the current 14-byte fixed frame header, at most 500 cache groups
and signed-short cumulative frame ends. It populates `fieldae`, `fieldc66`
and empty `field496` slots, updates group indices without replacing their
tracked allocation, invalidates headings to 9999, imports signed base sizes
into the base prefix of `field188`, preserving existing added-ball diameters,
then invokes the native initializer. It does not perform
native allocation, file loading or resource decompression.

In this mode, reached packed BDT frames also decode the trailer after
`14 + ballCount * 10` bytes. A signed-short row count is followed by signed
ball/delta pairs. Targets must be base balls; negative deltas, row ordering
and duplicate targets are preserved. Counts and exact frame termination are
validated, and packed offsets must increase to establish unambiguous ends.
`frame.sizeChanges` is published with the cached frame only after successful
decoding. Applying these records to frame radii requires the separate
`useNativeFrameSizing` mode described below.

The focused cat/dog BHD-size presets use **63,927 / 63,932 characters**, below
65,536. A **3,206-byte BHD** describes eight 67-ball frames in a
**5,668-byte BDT**. All three trailer rows `0:-3, 1:7, 0:2` survive on every
frame. Source sizes start at `[40,41,42,43,44,45,46,47,48]`; native results
are `[48,47,42,51,50,45,55,54,48]`. Cache usage reaches **6,180 bytes** after
stale-group eviction, and all locks balance. These presets focus on import
and cold/warm reads rather than replaying a complete pickup/swat plan.
Separate integration tests prepend the same import to the complete anatomy
plans and preserve all 24 frame IDs/completion masks, sound handles, RNG,
downloaded cleanup and resource lifetimes.

Original-data checks cover **938 groups / 29,497 frame offsets** across the
cat/dog BHD files, **134 base sizes**, and **53 size-change records** across
animation zero's **38 frames**. Native sizes match calculations from independent
Python metadata, and decoded trailers match Python's parsed rows; original
SHA256 values are preserved.
This milestone's remaining per-frame application is covered by the next
section. Native loader orchestration, full Cartesian pose generation,
rendering and physics remain separate work.
Playroom [pause/resume and 1x/2x/3x controls](../README.md#game-pause-and-speed)
are now implemented separately. The contained sound-channel menu remains
deferred.

This milestone adds **81 script groups**: **31 native initializer**, **17 BHD
decoder**, **20 trailer decoder** and **13 integration** groups. Validation
passes **2373 script groups**, **235 targeted native/asset/server checks**,
all **53 HTTP tests**, and **76 save-parser groups**. Full desktop/mobile
checks and a fresh focused size-preset run verify the input budget, imported
sizes, ordered trailer records, balanced locks, errors and recovery.
**167 JavaScript syntax checks**, Python/Pylance syntax, whitespace checks
and protected executable/toy hashes also pass.

##### Native live frame sizing

The optional `useNativeFrameSizing` mode requires `useNativeBaseBallSizes`
and connects three live native projections:

| Projection | Native evidence | Module |
| --- | --- | --- |
| Fatness offsets | `XBallz::SetFatness`, `0x456f30` | `web/native-fatness-offsets.js` |
| Initial coordinates and radii | `GetCartesianCoordinates`, `[0x456a8f,0x456c58)` | `web/native-initial-frame-sizing.js` |
| Dynamic radii | `DoDynamicBallSizeMods`, `0x457010` | `web/native-dynamic-ball-sizes.js` |

The initial pass is an explicitly bounded section, **not the entire
Cartesian-coordinate routine**. Complete function/range hashes and selected
instruction pins bind these projections to the original executable.

`SetFatness` copies the breed's base offsets and applies thin/fat amplitudes
around neutral 50. It preserves signed 32-bit wrapping and truncating
division rather than inventing a 0..100 clamp. An unchanged requested value
returns early unless forced; neutral fatness does not read either amplitude
table. Counts, source captures, live parameter reads, aliases and reached
partial writes follow the native order.

The initial pass scales signed-short points on each axis, applies auxiliary
then primary rotations, and initializes signed-short radii from the working
diameter, fatness offset, radius scale and DrawSmallBalls flag. Inactive
added points receive X/Y `0x5000` and radius zero, but retain the **native
stale local Z**, not a fabricated zero. A directly invoked pass with leading
inactivity requires an explicit incoming `initialScratchZ` observation.
The packed-data presets always start with active base points.

Dynamic sizing applies these stages in native order:

1. Frame changes replace radii from diameter + fatness offset + delta.
   Repeated targets are last-wins, not accumulated.
2. The two eye offsets are added using their native signed-short values.
3. Added-ball size references read the current referenced radius **before
   clamp** and add their own diameter as a full radius offset. This stage
   ignores added activity flags and the added ball's own fatness offset.
4. Only the captured base-plus-active-added prefix is clamped to 0..64.

A negative change count or a count larger than the base-ball count skips
the **entire** dynamic routine, including eyes, references and clamp.
The strict packed decoder rejects malformed counts; direct native-kernel
tests cover these early exits and retained values.

The inspector operation is
`{op:"sizeRawFrame",frame:8,fatness:25,force:false}`. It uses the shared data,
resource and raw-cache registries, not an independent animation cache.
`runtimeInputs.frameSizing[nodeKey]` supplies the explicit ball state and
previously composed added points/rotations. The adapter applies fatness,
acquires the raw frame, copies its geometry into a separate per-node output
frame, runs initial and dynamic sizing, releases the raw lock, and snapshots
points, rotations, radii and offsets in `result.frameSizing.frames`.
Warm sizing never compounds coordinate transforms into cached raw data.
The native kernels retain lazy reads and partial mutations; observation
errors are reported explicitly instead of converted to successful output.

Contained cat-pickup/dog-swat buttons use **65,172 / 65,177 characters**,
below the unchanged 65,536-character input limit. Their two unchanged-fatness
evaluations agree exactly. Fatness 25 produces first radii `[25,24]` and
added-reference radii `[29,34]`; fatness 75 produces `[29,29]` and `[33,39]`.
The active addition transforms to `[12,17,45]`; the inactive one becomes
`[20480,20480,45]`, while its reference stage still assigns a radius.
BHD reloads retain the added-diameter tail `[4,10]`, all raw-cache locks
balance, and cached points/rotations match the base-size-only pipeline.

This milestone adds **105 script groups**: **32 fatness**, **31 initial
sizing**, **35 dynamic sizing** and **7 integration** groups. Original-data
integration compares every radius against the independent preview at
fatness **0,25,50,75,100** across **38 cat/dog frames**: **190 frame
evaluations / 12,730 ball radii**, with coordinate/rotation and source-data
preservation checks alongside them. Native kernel tests additionally cover
integer boundaries, aliases, lazy reads, exact store order and partial errors;
dynamic arithmetic includes 192 independent BigInt-oracle pipelines.

Validation passes **2478 script groups**, **238 targeted native/asset/server
checks**, all **53 HTTP tests**, **76 save-parser groups**, and the full
desktop/mobile execution and saved-preference browser suites. Both sizing
presets pass at 390px and 1280px, including their input budgets, repeated
output, inactive coordinates, reference radii, locks, errors and recovery.
All **173 JavaScript syntax checks**, Python/Pylance syntax, whitespace and
protected executable/toy hashes pass.

The remaining boundary includes the native file loader, earlier Cartesian
raw/added composition and pose preparation, later bounds/rendering, and
physics. The current added geometry and ball state are explicit observations,
not claims of a completed live pose or rendering pipeline. Playroom
[pause/resume and 1x/2x/3x controls](../README.md#game-pause-and-speed) are
implemented separately; the contained sound-channel menu remains deferred.

##### Native added and head pose composition

`useNativeFramePose` requires `useNativeFrameSizing`. The new
`web/native-frame-pose.js` projects the added/projection/head/tilt section
of `GetCartesianCoordinates`, **after species modifications and before
initial sizing**, `[0x4566d4,0x456a8f)`. It reuses the existing verified
rotation primitives instead of creating another trigonometry implementation.
Native tests pin this 955-byte region and the complete `DoHeadRotation`
`[0x456170,0x456291)` and `CalcAfterTilt` `[0x4562a0,0x456420)` helpers.

The live pipeline:

1. Active added balls copy their parent's complete 10-byte record, including
   signed rotation bytes and the uninterpreted trailing byte. Cached signed
   offsets rotate using the parent's raw orientation. Earlier added parents
   can feed later children. Inactive slots get XYZ `0x5000` in native Z/Y/X
   store order, retaining previous rotation and trailing bytes.
2. Projection rows run only when an endpoint is added; base-only rows
   belong to the earlier raw pass. Products wrap signed 32-bit, divide by
   100 with truncation and store signed shorts. Activity does not gate this
   projection pass.
3. Own body-area membership and live activity select head points.
   Head transforms use XY, YZ, then XZ around the live neck pivot; this differs
   from raw orientation order. Position changes do not rewrite rotation bytes.
4. Unless explicitly forced, tilt comes from the captured native base,
   actor yaw and the **original raw** reference rotation, not the composed
   output. A zero base skips reference lookup.
5. Existing initial scaling/rotations and dynamic sizing consume the result.

`field544` pointer rereads, captured destinations, live loop limits and
partial writes are retained. Tests specifically replace the output header
during offset, projection and head evaluation, mutate the pivot during angle
reads, and exercise negative/extreme projection percentages and signed
coordinate/offset boundaries.

The adapter uses `runtimeInputs.frameSizing[nodeKey].addedCapacity` rather
than supplied added positions/rotations. It initializes scratch storage,
copies base records from the shared raw cache on each evaluation and retains
added scratch slots between calls. This initialization is an **adapter
choice, not recovered native allocation behavior**. Definitions, cached
offsets/activity and BallState remain explicit inputs.

The contained cat/dog presets fit the existing **65,536-character** limit,
including repeated warm evaluation and a subsequent fatness change.
The two changed-fatness calls omit the unused force observation; the repeated
same-fatness call retains it. Their first output points are
`[-139,-56,-74]` / `[-139,-52,-83]`, and automatic tilt is 4.
Radii match the sizing-only presets, locks balance, and cached raw frames
remain identical. UI checks cover both new and legacy presets, errors,
recovery, input preservation, storage isolation and 390px/1280px layouts.

**30 additional script groups** bring the suite to **2516**, with
**239 targeted native/asset/server checks** passing. Original-data comparisons
use 21 cat frames with 27 added definitions and 17 dog frames with 17
definitions, at three explicit head profiles: **114 frame evaluations /
10,206 point comparisons**, plus rotation/trailing-byte and source-hash
checks. These use explicit fully active attachment snapshots and source
offsets; they do not claim native group-cache initialization or default
in-game visibility.

The following milestone integrates species extensions, raw composition,
cache ownership and bounds. Autonomous playroom behavior/rendering remains
a separate integration boundary.

##### Native Cartesian cache and composition

`useNativeCartesianPose: true` requires `useNativeFramePose: true`. The
`cartesianFrame` operation takes an explicit receiver node and named state.
Contained cat/dog presets run cold/warm base states, blend, difference,
combined difference/blend, a changed leg state, and an evicted base state.
The resulting slot sequence is **0, 0, 1, 2, 3, 0, 1**, with only the second
request a cache hit. Six geometry evaluations serve seven requests.

| Native surface | Address/range | Mutable projection |
| --- | --- | --- |
| Species dispatch | `0x450fd0..0x45102d` | `web/native-species-pose-mods.js` |
| Cat dynamic legs | `0x45bce0..0x45caad` | `web/native-cat-leg-extensions.js` |
| Dog dynamic legs | `0x460970..0x4617ac` | `web/native-dog-leg-extensions.js` |
| Raw blend / difference | `0x455520..0x455919` / `0x455920..0x456070` | `web/native-raw-frame-composition.js` |
| Cartesian cache entry / hit / release | `0x4564b0..0x4565b8`, `0x456733..0x456778`, `0x456e54..0x456f2e` | `web/native-cartesian-pose-cache.js` |
| Bounds accumulation / publication | `0x456c6c..0x456e54`, empty branch `0x456ec4..0x456ed5` | `web/native-frame-bounds.js` |

All ranges are exclusive-end and pinned against the original executable.
The integrated cold path acquires the base raw frame, processes the five
eligible difference pairs, optionally blends, copies base records, applies
species legs, added/head/tilt composition, initial/dynamic sizing, then
bounds and the outer raw release. Difference pairs must be nonnegative,
distinct and available. Each composition operation owns its additional
leases; the cache owns the final base release. Raw cached geometry/trailers
are not changed by Cartesian evaluation.

The cache compares **57 DWORDs**, copies **77 DWORDs**, restores the retained
destination pointer and sets validity **before** geometry. State/frame byte
backing preserves native aliases. Flag-byte padding still participates in
the key, while head-tilt code reads the actual byte. Copy-only depth/pointer
changes do not force a miss. An automatic-tilt change after the key copy
can correctly cause a second cold evaluation before a warm hit.

Native bounds start at minima `9999` and maxima `-9999`, honor activity and
omission flags, pad X/Y by five, and publish both full-i32 fields and a
signed-short prefix. Warm hits copy only the short rectangle; they do not
refresh caller depth/span. Kernel integration tests distinguish a cold
rectangle `[-65540,-65540,65539,65539]` from the warm
`[-4,-4,3,3]`, while preserving cached full-width bounds and caller depth.
Empty/all-omitted bounds retain the native inverted seeds, rather than
inventing a valid rectangle or throwing.

Original-data oracle coverage includes:

- Cat dynamic legs: **21 CAT0 frames x six profiles = 126 cases**.
- Dog dynamic legs: all **16 breeds x 17 DOG0 frames x six profiles =
  1,632 comparisons**, representing **102 unique frame/profile cases**
  because the breeds share DOG0 data.
- Raw composition: all **38 cyclic adjacent CAT0/DOG0 pairs**, five diff
  flags and three blend weights, for **304 cases**. BigInt oracles compare
  complete fields/trailers, source hashes and balanced leases.

The host initializes four frame buffers and a bounded raw scratch buffer.
Retained-object copy/link calls are explicitly recorded observations, not
a reconstruction of retained-object contents or allocation helpers.
Fatness is fixed per receiver for this focused cache experiment; legacy
`sizeRawFrame` operations cannot bypass its active cache. Named input states
must supply exactly 77 unsigned JSON DWORDs. Malformed storage, pointers,
state names and feature prerequisites report explicit errors.

The new presets omit the unused actor Fudger inventory, rather than raising
the **65,536-character input limit**. Desktop/mobile checks cover all new
and legacy sizing/pose presets, bounded layout, cache replacement, errors
and recovery, input preservation, and no storage/network writes.
The combined suite passes **2,672 script groups** (156 beyond the previous
milestone) and **245 targeted native/asset/server checks**.

The following opt-in milestone reconstructs retained ownership, buffer
resizing and explicit invalidation. These inspector results are not a claim
of a fully playable or native-faithful Petz 5.

##### Native Cartesian retained lifecycle

`useNativeCartesianLifecycle: true` requires Cartesian pose caching. The
new cat/dog presets use actual mutable retained vectors and resource
reference rings instead of recording successful copy/link observations.
The previous observer-only presets remain available and unchanged.

| Native operation | Exclusive-end range | Projection |
| --- | --- | --- |
| Retained-vector assignment | `0x45aee0..0x45afe5` | `web/native-retained-vector.js` |
| Vector reallocation / record construction | `0x45b240..0x45b312`, `0x45b1f0..0x45b23d` | Same module |
| Reference assignment / linking / unlinking | `0x481e80..0x481ecb`, `0x403300..0x403323`, `0x406470..0x40649f` | `web/native-reference-link.js` |
| Reference deleting destructor / body | `0x4929b0..0x4929ce`, `0x4acbf0..0x4acc13` | Same module |
| Radius-prefix zeroing | `0x45ada0..0x45adc0` | `web/native-cartesian-buffers.js` |
| Ten-byte geometry vector resize / zeroing | `0x45adf0..0x45aed2`, `0x45b0b0..0x45b0d2` | Same module |
| Explicit Cartesian invalidation | `0x4545b0..0x4545d7` | `web/native-cartesian-invalidation.js` |

Native evidence tests cover **19 ranges and 59 instruction pins**, including
bounded destructor/delete children and two inline invalidation callers.
The apparent `DispatchGoals` call in the geometry resize decompilation is
actually `RET 8`; no artificial gameplay callback is installed.

`cartesian-lifecycle-host.js` supplies bounded allocations and resolves
resource virtual-base addresses to live reference-list heads. Lists retain
their destination identities while native copying grows storage, constructs
new records, detaches surplus records and assigns live resources. Embedded
list links are updated separately, after the vector copy, exactly as the
Cartesian caller requires. Zero-length copying clears ownership but does
not pretend that retained capacity was freed.

Geometry allocations expose packed-byte aliases as ordinary point,
rotation and trailing-byte arrays. Base-record copying writes through those
aliases rather than replacing rows. Growth copies existing ten-byte records,
initializes the newly active prefix and frees the old allocation. Cold
Cartesian evaluation clears only the captured radius prefix and retains
the native maximum of base count and current geometry count when resizing.
Warm hits bypass these operations.

The presets perform **10 Cartesian requests / eight geometry evaluations**:

```text
slots: 0, 0, 1, 2, 3, 0, 1, 2, [invalidate], 3, 3
hits:  no yes no no no no no no                 no yes
```

Invalidation writes each slot's `field130=0` followed by `field10=-1`.
It preserves current/cursor, geometry and retained references; the next
miss therefore uses slot 3 rather than restarting at slot 0. Native inline
clearing follows geometry/texture rebuilding in `ReloadLinezFile` and
`ClothesAddBallzChanged`. **`SetFatness` itself does not invalidate**:
no speculative automatic fatness-triggered clear has been added.

Integration tests verify unchanged legacy geometry, input preservation,
balanced raw leases, reference-ring consistency, relinking, shrinking,
reallocation/free accounting and allocation-budget failures. The standard
presets finish with eight references to each of the two synthetic resources,
six live vector allocations and four geometry allocations. A further
grow/empty-copy test proves native relocation and detachment rather than
just comparing event counts.

**Validation:** 109 new helper groups (including a 105-case retained-vector
oracle) plus five integration groups bring the browser suite to
**2,786 passing groups**. **249 targeted native/asset/server tests** and
desktop/mobile lifecycle, invalidation, error/recovery and legacy UI checks
pass. Original executable, toy and pet-save hashes remain unchanged.

**Remaining boundaries at this milestone:** original resource-object/address discovery,
complete XBallz/raw-scratch construction, low-level heap/I/O operations,
automatic mutation/invalidation scheduling, and connecting this pipeline
to live actor playback/rendering and physics. Browser storage is a bounded
host implementation, not an emulated native heap.

##### Native construction and first live rendering bridge

`useNativeBallzInitialization: true` requires Cartesian lifecycle mode.
It replaces frame-construction and added-geometry assumptions with verified
native operations, while keeping the previous presets unchanged.

- `native-ball-frame-construction.js` projects `BallFrameEx` construction
  at `0x451510`. It clears the copied state, seeds `field10=-1` and
  `fieldb0=-2`, allocates the retained object and its zero-length reference
  vector, and constructs packed geometry storage. Bounds/padding and the
  512 signed-short radius slots remain **stale**, not zero-initialized by
  the constructor. The host's deliberately `0x7f`-filled frame allocations
  prove that subsequent cold sizing clears only the required radius prefix.
- `native-added-ball-initialization.js` projects
  `[0x453fe0,0x4540d1)` and the forced group-zero, 100-percent morph path
  in `[0x4545e0,0x454907)`. It derives offsets, sizes, activities,
  counts/group flags and permutation data from live definitions, then
  invokes the real `SetFatness(50,true)`. It does **not** allocate or resize
  frame vectors.
- `native-geometry-rebuild.js` implements `ReloadLinezFile`
  (`0x4544b0`) and `ClothesAddBallzChanged` (`0x454570`) orchestration,
  preserving native ring traversal, own/root lookups and error prefixes.
  The inspector wires the clothing-change path to the real added-ball
  initializer, an explicitly supplied texture-load observation, then
  native invalidation. Full file reload callbacks remain separate.

The new presets start with deliberately stale added offsets, activities,
diameters and fatness offsets. Native initialization replaces them with
the definition-derived values. Twelve Cartesian requests produce nine
geometry evaluations, including an explicit cache clear and a later
clothing rebuild:

```text
slots: 0, 0, 1, 2, 3, 0, 1, 2, 3, 3, 0, 0
hits:  no yes no no no no no no no yes no yes
```

Added activity becomes `[100,100]`, fatness becomes 50, and the two
independent added-ball radii are `[2,5]`. Four zero-length constructor
reference allocations are subsequently freed when the native copies grow
them. Untouched radius tails remain `32639` and padding remains `0x7f`.
Both the unit integration and desktop/mobile UI check the actual values,
input budget, balanced leases, explicit errors and recovery.

**Scheduling evidence:** direct-call inspection finds `SetFatness` in
`InitAddedBallz` and `PetSprite::HandleBiorhythms`. The verified biorhythm
block `[0x51e638,0x51e6f4)` skips unchanged nutrition (`field3e48`), stores
the changed value, requests trait-15 thresholds in ranges 70..80 and
10..30, and calls `SetFatness(...,false)`. Its coefficients are -50 and
+50. It contains no cache invalidation. This is caller evidence, not a
claim that the complete biorhythm scheduler or its floating-point
conversion has been reconstructed.

**First live rendering connection:** `native-live-pose.js` maps the
existing complete 67-ball XYZ frames into the verified native ear kernel.
The live call path is:

```text
individualRenderer -> prepareBodyModel -> rawEarModel
  -> prepareNativeLiveEarFrames -> prepareTraceModel -> drawModel
```

This bridge needs no invented BallState, raw rotation or trailer data.
It owns cloned frames and preserves neutral handling, projection ordering,
radii, rotations, texture requests and source assets. Tests cover all
21 cat and 17 dog animation-0 frames at breed-default, neutral, 120 and
-33 percent profiles, including trace and draw-command equivalence
(the dog's default and neutral profiles coincide).

**Validation:** 106 new helper/bridge groups plus five host integration
groups bring the combined suite to **2,897 passing groups**. **253 targeted
native/asset/server checks** pass; new native evidence covers 11 ranges
and 68 pins. Desktop/mobile initialization and legacy presets pass, as do
live pause, 1x/2x/3x timing, physics/catching, paused input, view controls,
visibility and resume-backlog checks. Protected originals remain unchanged.

**Boundaries of this first bridge:** the whole actor-owned resource factory, raw-scratch
allocation/discovery, texture/clothing loading, dynamic morph calls beyond
initialization, biorhythm scheduling and full Cartesian playback/rendering.
The XBallz constructor only nulls its four frame pointers and raw scratch;
those stores must not be mistaken for their allocation. The live ear
bridge is one real shared stage, not complete native actor simulation.

##### Live anatomy and actor cache allocation

The live `prepareBodyModel` path now uses verified native body extension,
leg extension and face extension, followed by native head, ear and feet
enlargement in the existing order. `native-live-frame-host.js` owns complete
67-ball signed-short XYZ frames and enforces group identity, pointer bounds and
balanced leases. Body/legs/face share one cloned host for their ordered pass.
No BallState, rotations or raw trailer bytes are invented for these XYZ-only
operations. Existing radius, BHD-size, attachment, projection and drawing work
remains in place.

Body and face skip at zero; legs skip only when both amounts are zero.
Head, ears and feet test the primary percentage against 100, not a
balance-adjusted value. The apparent arithmetic shift in the native head
routine includes sign correction: negative fractional results truncate toward
zero, matching the prior projection arithmetic.

The texture-model API adds `head.bodyAreas`, preserving all 67 original
category IDs, version-gated ordered overrides and the whisker category.
The head bridge validates these against membership and the fixed cat-24/dog-52
pivot. Only absent metadata selects the legacy head path. Present but malformed
metadata is rejected even at a neutral percentage. Original executable tables
and 32 breeds across three seeds verify the metadata; independent arithmetic
and draw-command oracles cover original cat/dog frames. Combined live-stage
tests additionally compare native and legacy head rendering and preserve
source data, rotations, radii, statistics and texture requests.

The actor allocation investigation found `XBallz::SetupBallzCache`
(`0x4542e0..0x4544ae`), called from `InitBallz` at `0x453f84`.
`native-ballz-frame-allocation.js` implements this bounded routine:

- Four separate 0x550-byte frame allocations, with each successful frame using
  its captured base-ball count plus 445 (512 records for stock 67-ball actors).
- The inlined constructor's state, retained-reference and geometry-buffer
  operations, including native publication order and untouched frame regions.
- A 0x20-byte XMemory allocation, its constructor, a fixed 954-byte scratch
  allocation and `XLock(false, true)`, with the returned identities published
  into the actor.

This is not a call to the standalone BallFrameEx constructor: its inline
differences and failure-prefix effects matter. Heap allocation and XMemory
internals remain explicit host callbacks. The routine does not establish raw
aliases or initialize scratch bytes. Ghidra evidence, executable checksums,
instruction pins and allocation/failure tests verify the implementation.

**Validation:** 114 additional groups bring the combined browser suite to
**3,011 passing groups**. **260 targeted native/asset/server checks** pass.
The allocator also passes all 16 Node groups, including its optional original
executable evidence check. Desktop/mobile initialization, retained lifecycle,
Cartesian composition, legacy sizing, pause, 1x/2x/3x timing, physics/catching,
input, view controls, containment and resume-backlog regressions pass. Python
syntax and whitespace checks pass, and protected game assets and saves remain
unchanged.

**Next integration boundary:** connect this allocator to actor-owned browser
storage and original raw-resource discovery, then connect the full Cartesian
cache/composition lifecycle to live playback. Texture/clothing loading,
dynamic morph scheduling and the complete biorhythm scheduler remain unfinished.
The sound-channel menu remains deferred until the main contained UI is ready.

##### Native actor cache ownership and original raw resources

`useNativeActorCache: true` requires native Ballz initialization. New contained
cat/dog presets execute `SetupBallzCache` before added-ball initialization,
then use those allocations for Cartesian caching, difference/blend composition,
sizing, bounds and clothing-change invalidation. Four distinct frame
allocations have 512 Cartesian records each; the visible fixture still exposes
only its 69-ball logical capacity. The existing 12-request/9-evaluation cache
sequence, geometry, radii and retained-resource behavior remain equivalent to
the prior initialization presets.

`native-raw-frame-storage.js` provides live aliases over the exact allocated
bytes: 14 header bytes, 10 bytes per ball, a signed size-change count and
four-byte size-change records. At 67 balls, the 954-byte scratch holds 67
physical trailer records. Physical capacity is independent of the current
signed count. Row replacement writes through stable aliases; spare bytes and
uninitialized values are not silently cleared. The nonzero-fill preset begins
with count `0x5a5a`; native composition copies its source and resets the count
before using trailer contents.

`native-raw-memory.js` implements the verified XMemory constructor
(`0x441980..0x4419d6`), allocation (`0x441b20..0x441bdd`) and locking
(`0x4426b0..0x4426f9`). These methods now run inside the cache host.
The reached fresh-allocation path calls `GlobalAlloc(0x2002, 954)` and
`GlobalLock(handle)`, publishing the real host scratch identity and native
lock count 1. The browser host explicitly has no shell initialization gauge;
the helper separately tests the native nonnull-globals path. OS handles and
storage remain host-owned, not a Windows heap emulator.

Compact `nativeFrameCache` snapshots distinguish frame/retained/XMemory/scratch
allocation sizes, geometry capacity, untouched final radii, raw count versus
physical trailer capacity, and native memory fields/handle identities.
The persistent scratch lock is intentional and separate from BDT resource
leases, which must balance.

`native-live-raw-resources.js` accepts an original BHD directory and a map of
original BDT groups, or loads selected groups through the existing API. It
reuses native lookup, cached acquisition and ordered release, preserving raw
headers, rotations, point bytes and size changes. Its scope is a strict,
unmodified cat/dog root. Missing groups, unsupported aliases and Tug Toy owner
mappings fail explicitly; the current species endpoints do not establish toy
ownership. No breed modifications, downloaded ownership graph or complete
actor bootstrap are synthesized.

Original-data tests cover cat/dog groups 0 and 1. Parent integration tests
acquire frames across those groups, run five blend profiles with controlled
zero alignment into the native allocation, and independently decode the
resulting bytes against BigInt arithmetic. Input frames remain unchanged and
all source leases balance. Byte-storage tests also cover 38 original frames
and 190 composition comparisons.

**Validation:** 92 additional browser groups bring the combined suite to
**3,103 passing groups**, with **261 targeted native/asset/server checks**.
The XMemory helper passes 22 Node groups including original executable
verification. All 51 pose/allocation/resource integration groups pass with
original data. Desktop/mobile allocation presets and legacy modes pass, as do
live pause/1x/2x/3x timing, physics/catching, input, viewing controls, visibility,
containment and resume-backlog checks. Python syntax and whitespace checks pass;
protected original assets and saves remain unchanged.

**Next goal:** connect owned original resources and Cartesian cache/state to
the actual live renderer while preserving breed modifications and animation
semantics. These new allocation presets are still inspector demonstrations.
Complete actor ownership/teardown, downloaded aliases, clothing/texture
loading, morph and biorhythm scheduling remain outside this milestone. Pause
and speed behavior stays unchanged, and the sound-channel menu remains deferred.

##### Live individual resource rendering

The shared individual loader now requests `rawResources: true` on
`POST /api/individual-preview/{breed}`. This optional boolean leaves absent/false
legacy requests unchanged. The packed response includes the original BHD
directory and each selected BDT group once, preserving first-selection order:

```text
{ model, textures, rawResources: { directory, groups } }
```

Only `rawFrames`, `frameRotations`, `frameFlags` and `sizing.changes` are omitted
from the packed model. The server generates textures from the complete model
before compacting its response; breed definitions and all other metadata remain
unchanged. This avoids sending the same raw data as both packed bytes and decoded
arrays. It is not a claim that a whole-group packet is always smaller for a sparse
cross-group frame selection.

The browser verifies original owners, checksums, group metadata and byte budgets
through a shared packet/network resource verifier. The individual adapter then
acquires selected frames through the native cache, copies their geometry,
rotations, flags and size changes in requested order, and balances source leases.
Repeated and reordered action frames are retained. The 256-frame request limit
applies only to explicit action-frame lists, not whole animations; a synthetic
257-frame animation regression protects that distinction. Cancellation and malformed
packets fail explicitly; the live loader does not silently revert to legacy data.

The actual call path is:

```text
loadIndividualModel / loadIndividualFrames
  -> packed individual response
  -> materializeNativeIndividualResources
  -> native raw cache acquire / release
  -> individualRenderer -> prepareBodyModel -> draw
```

The playroom, original action playback and pet preview share this loader.
`loaded.rawResources` exposes the owned cache; `individualRenderer` retains the
same owner as `renderer.rawResources`, without serializing handles into model
data or requiring caller signature changes. Native breed/anatomy preparation
still runs once after raw materialization. Manually supplied legacy models remain
valid renderer inputs; they do not acquire an invented resource owner.

**Validation:** 39 additional groups bring the combined browser suite to
**3,142 passing groups**. The complete asset/server suites pass **246 tests**,
and the separate original-copy loader suite passes **10 groups**, including
bitmap cleanup and strict resource/selection failures. Saved cat/dog animation
and reordered cross-group selections match legacy models, texture bytes,
geometry and complete flat/textured RGBA output across age/fatness profiles.
Tests verify one preview request, no secondary resource fetches, retained cache
ownership, balanced leases and abort/corrupt-packet rejection. Full original
playroom/import/action/rollback/preview checks and desktop/mobile pause, speed,
physics, input, privacy and containment regressions pass. Protected originals
and sample saves remain unchanged.

At that milestone, the source cache operated at load time. It did **not** connect the
four-slot Cartesian actor cache to every draw tick, infer missing BallState words,
or reconstruct autonomous actor scheduling. Verified per-frame state/bootstrap,
downloaded ownership and complete teardown remain the next integration boundary.

##### Live state and prepared-geometry caching

The next live bridge connects three more verified paths to actual individual
rendering:

- `nativeFrameSizeModel` now delegates fatness offsets, initial radii and dynamic
  size changes to the native sizing kernels. Existing head/feet BHD adjustments,
  validation and timeline APIs remain intact.
- Individual materialization copies actual packed record trailer bytes during
  its existing acquisitions. An out-of-model metadata object carries those bytes
  through the loader into added-ball preparation, without changing legacy API
  model JSON or making extra resource requests.
- Added group-0 balls now use native parent inheritance and chained offsets when
  that metadata is available. Base projections still precede attachment assembly;
  added projections, head rotation and scale retain their established ordering.
  Inactive trailers remain explicitly unknown, rather than fabricated zeroes.
  Missing metadata selects the documented legacy path; malformed present data errors.

BallState constructor **451190**, Clear **451110** and destructor **451280** now
have mutable implementations plus original executable range/hash/instruction
checks. Construction supplies the verified zero fields, retained token at `+e4`
and `+a0 = -2`. Its zero scales are **not an identity actor pose**. The identified
copy constructor **4513b0** is not implemented in this milestone.

Source-owned individuals without a motion trace now create the four-slot native
Cartesian cache once per immutable prepared model. Cache keys use actual resource
frame IDs and verified constructed state; conflicting duplicate IDs fail rather
than silently sharing different geometry. Bounds use actual boolean `omitted`
metadata produced from LNZ omissions, not a guessed all-zero mask.

This is explicitly **copying precomputed geometry into native cache storage**,
not executing the complete native actor geometry calculation. Draws acquire the
selected cached frame synchronously and consume its borrowed coordinates/radii
for balls, lines and eyes without storing those views in the model timeline.
Material, orientation, motion and camera metadata remain unchanged. Native bounds
are inspectable; this does not replace the renderer's existing camera/layout or
implement actor physics. Only cold evaluations acquire/release raw source frames;
warm draws do not fetch or relock source data.

The initial integration conservatively excluded traced poses. Later verification
of the unprojected cache boundary, described below, permits traced rendering
without confusing transformed display positions with cached coordinates.

Validation: **3,189 browser script groups**, including **25 original saved-pet
rendering groups**, and **4 targeted native/static Python tests** pass. Tests cover
cat/dog age/fatness variants, complete flat/textured RGBA parity, unchanged model
timelines, cold/warm draw counts, balanced source leases, original trailer-byte
ownership, malformed metadata, cache eviction and strict frame-ID collisions.
The separate original-copy loader passes **10 groups**. Full saved-pet
playroom/import/action/rollback/preview checks and contained cat/dog native presets
pass, as do desktop/mobile pause/1x/2x/3x, equal-time physics, input and visibility
regressions. Protected executable, toy and sample-save hashes remain unchanged.

##### Live transforms and renderer lifetime

Live rotated Move now uses the verified mutable modifier for stock 67-ball
cat/dog models. Base Project Ball runs before attachment assembly, and the
native added projection pass runs afterward. Rule partitioning, inactive-group
rejection, ordered signed-short stores and exclusion statistics remain unchanged.
Non-stock models retain legacy Move/base projection, and intentionally unwrapped
`rotate: false` Move remains a separate compatibility path.

Head rotation and scaled actor coordinates now have independently tested,
point-only bridges around the existing verified math. They preserve head
membership/order, raw rotation metadata, per-axis integer scaling, auxiliary then
primary rotations and inactive preview placeholders. These bridges do not invent
actor state or packed trailer fields, nor claim to execute the whole native
Cartesian geometry routine. Redundant private live wrappers were removed; shared
orientation/timeline helpers remain available.

BallState copy construction **4513b0..45150a** and retained capacity reservation
**45b0e0..45b1ea** are now verified against the original executable. The additive
`copyConstruct(destination, source)` API uses explicit allocation/reference
callbacks and preserves native operation order and partial-failure effects.
This completes the identified copy-constructor primitive, not full live actor
state production.

The prepared-geometry cache now accepts whole animations longer than 256 frames,
checking their complete directory-group selection. Explicit frame lists remain
capped at 256. Cold evaluation errors balance any acquired browser source lease
and prevent a partially written cache slot from being reused.

`BaseTexturePreview.dispose()` is idempotent and rejects later drawing. Actual
preview rebuild/clear/failure paths and playroom replacement/action completion
dispose abandoned renderers. Action playback retains its previous animation
until restoration. Parallel scene/model loading waits for both outcomes so a
successfully constructed but unpublished renderer is disposed if the scene fails.
Failed renderer construction also disposes its allocated cache. Persisted
back/forward-cache pages retain their renderers.

At that stage, disposal was explicitly **browser-storage-only**, preserved final
diagnostics and did not destroy shared raw-resource owners. Verified BallFrame
and retained destruction were still missing integration primitives.

Validation: **3,236 browser script groups** and **5 targeted native/static Python
tests** pass. New coverage includes original cat/dog Move/projection parity,
independent integer transform oracles, head-angle boundaries, source immutability,
copy-constructor ordering, 257-frame animations, cold-error lease cleanup and
disposal. Existing saved-pet rendering tests retain full flat/textured pixel
parity and now reject drawing disposed renderers.
The separate original-copy loader passes **10 groups**. Full saved-pet UI checks
also verify actual renderer disposal on animation replacement, preview rebuild
and failure, action completion without disposing the previous animation, and
unpublished-renderer cleanup after a failed parallel scene request. Original
cat/dog presets and desktop/mobile pause/1x/2x/3x, physics and input checks pass.
Protected executable, toy and sample-save hashes remain unchanged.

##### Native owned-cache teardown

Actual prepared-geometry renderer disposal now executes the verified ownership
chain instead of merely dropping JavaScript references:

- Retained destruction **45b450..45b4b1** reuses native intrusive-reference
  destruction, destroys live vector elements in native order and frees the
  allocation. It does not free its receiver or destroy referenced resources.
- BallFrame destruction follows the inline XBallz destructor loop
  **453c0b..453c85**: geometry release, retained destruction/free, frame wrapper
  release, then slot clearing. Cache invalidation alone does not free storage.
- The following scratch teardown **453c85..453cb8** unlocks memory, reloads the
  receiver, invokes deleting destruction and clears the native owner fields.
  XMemory destruction **441a60**, unlock **442700** and deleting wrapper
  **4419e0** retain their actual handle/free and flag semantics.

The lifecycle host now owns construction of the input BallState as well as the
four cached frames. This fixes the previous input-state constructor's unregistered
zero-byte vector allocation: all five actual vector allocations are tracked and
freed. Host callbacks operate on bounded browser allocation identities; they do
not execute the Windows executable or emulate the OS heap.

Successful disposal records `disposal: "native-owned-storage"` and leaves zero
live vectors, geometries, retained objects, frames, memory objects, scratch
buffers and handles. Exact releases are five vectors/retained objects, four
geometries/frame wrappers and one scratch/memory owner. Final diagnostic snapshots
remain independent copies; shared raw-resource owners and their leases are
untouched, including a lease held externally by another caller.

Disposal is idempotent after success only. A native callback failure preserves
completed writes/frees and observable partial diagnostics. The adapter rejects
further drawing and refuses disposal retries, rather than double-freeing or
pretending cleanup completed. Ordinary JavaScript exceptions are not native SEH
unwinding.

This closes the prepared cache's owned-storage lifecycle. It does not execute the
rest of XBallz destruction, destroy shared/downloaded resource ownership graphs,
or supply full dynamic BallState inputs.

Validation: **3,289 browser script groups** and **9 targeted native/static Python
checks** pass. Native range/hash/instruction checks cover the destructor bodies,
inline cache/scratch teardown and deleting wrappers. Original saved cat/dog
rendering retains exact pixel parity, while disposal assertions verify every
owned allocation class reaches zero without touching shared source leases.
A fault injected after geometry release verifies partial diagnostics and rejects
both further access and unsafe disposal retries.
The separate original-copy loader passes **10 groups**. Full playroom and preview
regressions now check zero live native allocation counts on actual UI disposal,
including replacement, action restoration and failed scene loads. Cat/dog cache
presets and desktop/mobile pause/1x/2x/3x, physics, input and containment checks
pass. Protected executable, toy and sample-save hashes remain unchanged.

##### Traced unprojected geometry caching

Actual individual action playback now uses the same owned four-slot geometry
cache as ordinary animation playback. Inspection of `prepareTraceModel` verified
that it attaches motion/glue metadata without transforming the coordinate arrays;
`projectModel` applies yaw, glue placement and the camera later. The former
blanket `trace === null` restriction was therefore unnecessarily broad.

Only immutable **unprojected** points, rotations, radii and activity participate in
this cache. Repeated original frame IDs may be drawn at different yaw/glue/camera
positions without inventing new frame numbers or BallState words. The existing
guard still rejects different cached geometry/activity under the same resource
ID. This is not full native actor geometry evaluation or a newly reconstructed
dynamic state producer.

Validation: **3,291 browser script groups**, including **27 saved-pet rendering
groups**, pass. Cat/dog cross-group traces exercise five distinct resource IDs,
repeats after eviction, changing yaw/glue and three camera angles. Forty-eight
draws per case produce exactly **six cold evaluations and 42 hits**, with six
balanced source leases and no additional resource requests. Complete flat and
textured RGBA output matches the uncached legacy renderer, while source geometry,
trace metadata and stored timeline identities remain unchanged. Native disposal
still leaves zero owned allocations.
Full saved-pet playroom/preview checks pass, including cached action completion
that disposes the traced renderer while retaining the previous animation.
The separate loader passes **10 groups**, and desktop/mobile pause/1x/2x/3x,
physics, input and containment checks pass. Protected originals remain unchanged.

##### Raw actor-state initialization

`native-frame-reference.js` now supplies `clearNativeBallStateRaw` and
`createNativeFrameReference(...).initBallStates()` / `.invalidateBallState()`
beside the existing native assignment and advance paths. These operate on live
`execution.field<hex>` memory, whose retained pointers are object identities,
not the uint32 registry tokens used by typed Cartesian states.

Read-only original-PE verification pins:

- `451110..451188`: Clear zeroes 77 DWORDs, restores the retained owner, destroys
  its active records without freeing capacity, detaches the embedded resource,
  then stores `a0=-2`. Zero scales are not identity defaults.
- `4823e0..482402`: initialization clears current `3084` before next `31b8`,
  then publishes byte `2d49=1`; it does not reset `2d48`.
- `47e5f0..47e5f7`: invalidation increments next-state revision `3234` with
  signed DWORD wrapping, without changing frame IDs or publishing flags.

The raw Clear reuses the verified reference-link assignment helper. Destruction
callbacks preserve the world receiver and must be synchronous. Failure retains
completed writes: first-state failure leaves the next state untouched; a
second-state failure preserves the first completed Clear but does not publish
initialization. Null retained pointers fault after zeroing/restoration, matching
native instruction order. No retained-owner allocation or token fabrication is
performed by this boundary.

Validation: **38 frame-reference groups**, including **13 new groups**, pass;
the registered browser suite passes **3,304 groups**. Tests cover all 77 words,
ordered stores, retained aliases, callback mutations, partial failure, signed
overflow and init/invalidate/advance composition. The original-PE lifecycle
test passes with exports, whole-function hashes and instruction pins.

Parallel evidence tracing also resolves the next integration target:
`PopScript` (`4826c0`) and `UpdateFudgers` (`485960`) are already reconstructed
and wired in the tug execution probe. Constructor `47bd59` installs vtable
`5aa794`, whose `+124` slot binds `UpdateFudgers`. The initial missing connection was
from live states at `3084`/`31b8` to Cartesian acquisition: that path used
observed `inputs.poses` and supplied typed-state arrays. The bridge must preserve
packed words, actual retained ownership and bidirectional bounds writes.
Initialization alone does not replace those observations or complete actor
bootstrap.

##### Live execution-backed Cartesian state

The opt-in `useNativeExecutionCartesianPose` path now connects actual probe
Cartesian operations to raw current/next execution memory. It requires native
Cartesian lifecycle ownership; existing named typed-state and observation modes
remain the default.

The adapter exposes fixed-length ordinary Arrays with indexed accessors for
77 DWORDs and 308 packed bytes. Reads and writes reach live execution fields
immediately, including changes made by callbacks during native evaluation.
These are not counterfeit TypedArrays or snapshots synchronized after a call.
The existing Uint32Array-backed API remains supported.

`cartesianPose[node].executionRetained` explicitly binds current/next states to
registered lifecycle owners. Binding rejects unknown tokens, foreign owners,
numeric raw pointers, conflicting existing objects and cache-slot collisions.
Runtime retained pointers remain objects; `{retainedToken:...}` appears only in
serialized reports. No default scales or missing state words are supplied.

Operations include `cartesianFrame` with `executionState:"current"` or `"next"`,
`initBallStates`, `invalidateBallState`, `advanceReference`, and
`moveExecutionFrameRect`. Native bounds stores update execution memory, and
subsequent operations observe those same values.

The cat/dog **Load live execution geometry** buttons run nine operations with
five Cartesian requests: slots `0,1,1,2,2`, hit flags
`false,false,true,false,true`, and three cold computations. Invalidation changes
the next-state revision; reference advance publishes it to current state, whose
following request hits the same cached geometry. Both revisions finish at one,
current/next bounds agree, and outstanding raw locks finish at zero.

Validation: **3,320 registered browser groups**, including **16 new live-state
regressions**, pass. Actual desktop/mobile lab checks verify both species'
exact rectangle/depth values, report-only pointer tokens, missing-word errors
and recovery, while retaining all earlier native/legacy presets. Static-route
and connection-burst checks also pass.

This is a bounded research integration, not full playroom bootstrap. Explicit
initial words, resource/geometry inputs, retained capacities and cache setup
are still required. Raw reference growth now follows verified `42e0b0` signed
`max(1, capacity << 1, count)` arithmetic, including native overflow. The
browser host retains its 1,024-record allocation budget and tracks allocations
through partial failures. Resource discovery, complete shared/downloaded ownership and autonomous
scheduling remain separate work.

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
An empty-sprite reference, or one with the same 16-bit **instance ID** at `+0x3694` as the
owner, is normalized to null in that copy. **Null does not suppress the
matrix call**; it can select the generic sprite key.
This is not the virtual class ID used for matrix keys: the pet/toy
`GetClassID` thunk at `0x492cf0` jumps to `0x4a6fe0`, which reads `+0x3692`.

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
pet-to-pet affinity record. The following section traces preference
readback; complete goal selection and the reward callback's
false-argument reaction branch remain separate traces.

Ten tests pin the singleton guard, reversed 95-bucket early return,
ordered active/temporary tokens, excluded reaction/banner branches,
goal eligibility and independent control context, null/self handling,
learning-key selection, +1 strengths, identifier rules, saturation and
timestamp writes. Cached decompilation was checked against native bytes
and retained with the instruction evidence. Original game files remain unchanged.
The following browser projection now implements the fixed-strength tug path.

##### Native tug reward learning and preference feedback

[`tug-reward.js`](../web/tug-reward.js) implements the positive,
fixed-strength, no-banner path used by `PlanTugOnSprite`:
`HandleRewarded(..., true, false)` and
`LearnByReinforcement(..., true, true, false)`. It does **not** implement the
false-argument reward reaction, scaled trait-strength branch, live ownership
links or save writes. Control bookkeeping calls to `0x4098f0` were verified
as a one-byte `ret`, not the affinity updates suggested by aliased decompiler names.

The module provides two APIs:

- `reinforceAssociation(matrix, identityOrNull, learningKey, strength, nextEpochSeconds)`
  returns a new `associations` snapshot and a cell `change`. It accepts a signed
  16-bit learning key and signed 32-bit strength. Null here is the **exact**
  zero-GUID/class--1 matrix key, unlike untargeted averaging in the existing
  goal-association reader.
- `createTugRewardLearning(actor, associations, world, nextRandom, nextEpochSeconds)`
  returns `handleTugReward(primary, secondary)`, ordered `evaluations`,
  current cloned `associations` and `preferences()`. World callbacks provide
  the empty singleton, active goal, actor control sprite, raw instance IDs and
  registered goal observations. No live game objects or saves are mutated.

The reward gate reads the empty singleton with native short-circuit order.
Only two empty-sprite pointers skip RNG; null pointers do not. A native
chance95 **success skips** learning, while buckets 95-99 continue. On that
continuing path:

1. Reinforce the active goal, gated by registered byte `field16` unless its ID
   is -1. Missing/out-of-range registered goals fail explicitly rather than
   silently disabling learning.
2. Independently inspect the actor's control sprite. Capture the input
   **embedded plan primary** before invoking that getter. A non-null, different
   control pointer gets a fresh target-only token and another reinforcement.
   This happens even when the main registered-goal gate is disabled.
3. Repeat that process with a fresh goal ID -1 token holding the reward callback's
   two targets. Its embedded plan primary is null; it does not inherit the
   active plan or learning key. Each outer call can therefore reinforce the
   same control pointer independently.

Personality reinforcement copies the token's ID and target pointers, then
processes primary and secondary in order. Non-null targets are normalized to
null when they equal the empty singleton or their raw `field3694` equals the
owner's. Matching class IDs alone does **not** mean self; different classes with
the same instance ID still normalize. No fallback from a missing instance ID
to the class ID is permitted. Each target re-reads its registered `learningKey`,
or uses 20000 for goal ID -1, and applies +1.

The sparse matrix update preserves native ordering and duplicate behavior:

- Select the first matching sprite key (GUID plus class, case-insensitive GUID
  text) and first matching learning key, appending either if absent.
- Find the first intersecting cell in **sprite-index order**, not goal-index order.
  Duplicate key rows and index entries are retained, not merged or sorted.
- Update an existing cell using signed 32-bit addition followed by clamping
  to `[-100,100]`. Otherwise append one clamped cell and link its index to both keys.
- Sample the supplied signed epoch clock once per executed update, including
  saturated or repeatedly visited cells. Values, timestamps, key indices and
  untouched affinity records are preserved in the returned schema.
- Enforce the existing aggregate 65,536-item matrix budget, including newly
  appended keys, indices, values and timestamps. Growth failure does not mutate
  the caller's source or consume a clock sample. Learning control calls also
  have a 512-entry recursion budget.

Enable `"useNativeRewardLearning": true` in the execution probe. Its new
`rewardLearning` output contains `evaluations`, `associations`, `preferences`
and `epochSamples`. The default remains false and returns null for that output.
The template's synthetic goal ID is -1; to inspect a registered gate, supply a
nonnegative `goal.id` and an indexed `registeredGoals` entry with byte `field16`
and signed-short `learningKey`. These are observations, not a reconstructed
live goal registry. `epochSeconds` is supplied explicitly; no wall clock is invented.

With the default user sequence:

| Random sequence | Result |
| --- | --- |
| `[0]`, learning disabled | One locomotion draw; reward remains an external request |
| `[0,376]`, learning enabled | Reward bucket 94; no matrix or epoch reads; goal still completes |
| `[0,380]`, learning enabled | Reward bucket 95; four +1 updates and four epoch samples |

The last case produces generic-key values `[2,1,1]` for toy, cursor and null:
toy was reinforced twice. An independent control sprite can raise the count
to eight updates. Same-cell increments are never deduplicated, and learning
does not write pet-to-pet affinity records. `preferences()` uses the existing
native sprite-association average, not the number of updates or a probability.
A regression feeds learned memory into the existing favorite-toy probe and
verifies that the winning toy changes; the saved schema is directly reusable.

Validation adds 26 script groups and three native regressions for distinct
instance/class readers, no-op bookkeeping and sparse intersection/append order.
Together with the existing native reward pins, the suites pass **474 script
groups, 76 save-parser groups and 152 native/server tests**. Enabled/disabled
learning, shared RNG, empty/skip gates, saturation, clock errors, independent
control reinforcement, unchanged affinity data and read-only UI behavior are
covered; browser workflows pass at 390 and 1280 pixels.

#### Learned sprite preference and tug matching

The sprite-target overload of `Personality::MatchAttitude` reads learned
associations and then compares the resulting preference with a caller's
desired `DataValue`. **Its return is a match score, not the raw preference
or a probability of choosing the goal.**

| Native method | Export ordinal | VA |
| --- | ---: | --- |
| `Personality::MatchAttitude(DataValue, spriteRef)` | 5505 | `0x530b00` |
| `AssociationMatrix::GetAssociation(spriteRef, timestamp)` | 4144 | `0x531760` |
| `SpriteDescriptor(spriteRef)` | 692 | `0x532840` |
| `BehaviorDescriptor::Similarity` | 6336 | `0x5323d0` |
| `Allele::GetAdjustedWeight` | 4112 | `0x4bdfb0` |
| `DataValue::Overlap` | 5613 | `0x4be290` |

This is **not** the integer-trait `MatchAttitude` overload at `0x530a80`.
That overload copies a behavior trait and compares it, rather than reading
this sprite association row. Likewise, the browser's existing
`lookupGoalAssociation`/`projectGoalAttitude` helpers operate on the
**goal axis**, not this sprite-axis lookup.

##### Baseline, learned adjustment and neutral targets

The matcher samples `time(NULL)` before checking the target:

| Target | Baseline/lookup path |
| --- | --- |
| Null or the empty-sprite singleton | Set preference to 50; skip descriptor construction and association lookup |
| Pet | Baseline 50, then read the sprite association row |
| Other sprite | Compare the owner's sprite-attitude descriptor with a new target descriptor, then read the sprite association row |

The object descriptor comes from owner root `+0x4b64`, data `+0x5bb80`;
the association matrix comes from that root's `+0x5bb7c`.
For nonempty targets, signed 32-bit addition combines baseline and learned
adjustment, then clamps the result to `[0, 100]`. All three paths finally
construct a numeric `DataValue(preference, 0)` and call `Overlap` with
the caller's desired value. Thus **neutral preference 50 does not imply
return score 50**.

Null-target learning writes described above do not change the neutral
branch into a lookup of the generic null sprite key.

##### Sprite-row averaging is not goal-column lookup

The getter builds a SpriteIdentifier using a pet GUID or a zero non-pet
GUID, plus virtual 16-bit class ID. It uses the **first** row matching
both `UuidEqual` and class ID. Non-pet instances with the same class ID
share this lookup, just as they share reinforcement keys.

For that row, the getter traverses every stored cell index, without
filtering on a goal/learning key:

- Sum referenced values with signed 32-bit arithmetic, then divide by the
  row's index count, truncating toward zero.
- Duplicate indices contribute repeatedly; this is not a set average.
- Reset the output timestamp to zero, then take the signed maximum of
  referenced timestamps.
- A missing row returns value zero and timestamp zero.
- A matched empty row reaches native signed division by zero; there is
  no local guard that converts it into the missing-row result.

The getter does not decay or mutate the stored values. It overwrites the
matcher's initial time sample, and this matcher does not use the returned
timestamp to scale preference. This does not establish the absence of
decay or maintenance elsewhere.

A +1 reinforcement is therefore **not a guaranteed +1 preference change**:
for example, row values `[0, 0]` becoming `[1, 0]` still average to zero.
Repeated writes, row membership, truncation and preference saturation all
matter before the goal's requested overlap is considered.

##### Object adjectives and overlap-dependent weights

The target descriptor allocates `0x520` bytes and resizes to 41 entries of
32 bytes. Its explicit adjective loop populates indices **0 through 36**:

- The first eight entries use categorical `DataValue(true)` construction.
  An adjective other than -1 is added as a state.
- Entries 8 through 36 use default construction for adjective -1, or
  numeric `DataValue(adjective, 0)` otherwise.
- `Allele::AddState` (`0x4bdc40`) first converts base -1 to zero, then ORs
  `1 << (state & 31)`. The x86 shift masks the count; state 35 therefore
  aliases bit 3 rather than creating a 36th bit.

The 37 explicitly populated adjectives should not be confused with the
41-entry allocation. The resize path (`0x534487` -> `0x5346c0`) invokes
default `DataValue` construction (`0x4be090`) for every entry before that
loop: base -1, width/modifier/stamp zero, weight 100, mode 1, numeric flag
zero and period 60. Entries 37 through 40 therefore remain don't-care.
This does not assign new adjective meanings to those four indices.

Similarity iterates the **left descriptor's count**, skipping entries
with left weight zero or either side marked don't-care (base -1).
For each eligible entry, let overlap be `O` and left weight be `W`:

```text
Q = truncDiv(i32(W * O), 100)
adjustedWeight = i32(W - Q) if mode byte +0x10 == 2 else Q
```

It accumulates adjusted weights and their products with overlap using
native 32-bit arithmetic. With a positive eligible count and positive
weight sum, it returns the truncated weighted mean; otherwise it returns
50. This is not a fixed-weight average, and there is no local output
clamp. The sprite matcher clamps only after adding the association value.

##### Tug asks for 100 with width 100

`GoalTugOnSprite::Filter` (`0x54fdb0`, ordinal 3984) has two verified calls
to the sprite matcher, at `0x550342` and `0x5504df`. Each constructs its
desired scalar as **`DataValue(100, 100)`**.

Numeric `Overlap` uses the sum of both `+0x08` fields **plus one** as
divisor. Its general signed arithmetic includes 32-bit wrapping and a
lower-only zero clamp; invalid widths are not silently made safe.
For the fresh tug values, however, preference `P` is already in `[0, 100]`
and the receiver's width/modifier are zero, so the exact result is:

```text
score = 100 - truncDiv(100 * abs(P - 100), 101)
      = min(100, P + 1)     for integer P in [0, 100]
```

Thus preference 0 matches at **1**, neutral 50 at **51**, and both 99 and
100 at **100**. These are the returns of the two matcher calls, not a
complete tug-filter score or a selection probability. Filter eligibility
and surrounding score composition are now recovered and implemented in
the [complete candidate-filter probe](#complete-tug-candidate-filter) below.
Next-goal selection and automatic browser scheduling remain separate work.

Ten native regression tests pin target branches, descriptor/matrix
sources, identifier lookup, signed row averaging and timestamp maximum,
clamp-before-overlap order, weighted similarity, categorical shifts,
numeric overlap and both tug call sites. Cached decompilation was checked
against native instructions and retained as persistent evidence. Original
binaries are read, not executed or modified.

##### Browser implementation and read-only preference probe

The calculation pipeline is now implemented in
[`web/goal-selection.js`](../web/goal-selection.js), without enabling a
new tug goal or changing playroom decisions:

- `lookupSpriteAssociation` uses the first GUID/class row, preserves
  duplicate indices, signed averaging and timestamp maxima, and rejects
  native empty-row division faults explicitly.
- `createSpriteDescriptor` builds all 41 default records, visits only 37
  adjectives, and repeats the adjective read when the first value is not
  -1. It preserves masked categorical shifts and leaves the tail don't-care.
- `overlapDataValues` updates cloned states in native order. `Overlap`
  first calls `Update`; in its numeric branch the desired virtual
  `GetValue` runs before the receiver's `GetValue`. Both resolve through
  slot `+4` of the DataValue table to `0x4bdf90`, which calls `Update`
  again. That is **three update opportunities**, not three guaranteed
  clock reads: categorical values and zero modifiers skip sampling.
  The desired getter's returned value is captured before the final update,
  including when receiver and desired refer to the same state.
- `descriptorSimilarity` skips zero weights and don't-care pairs before
  updating, preserves adjusted-weight arithmetic, and returns a trace plus
  cloned descriptor states. `matchSpriteAttitude` combines its result with
  the learned row and compares against a fresh desired numeric value.
  Numeric arithmetic is shared with the existing copied-trait matcher;
  that older overload still discards its modifier as before.

The save reader now exposes the 41 stored sprite-attitude records alongside
the 22 named behavior records. Both use the same native 23-byte serialization
layout; no runtime stamp or adjective name is invented in the parsed data.

On `/pets`, choose **Inspect saved association memory**, then use the
**Sprite preference / tug comparison probe**. Classification is explicit:
null, empty singleton, pet, or non-pet object. An object requires 37 assumed
adjectives and explicit clock/stamp assumptions because runtime stamps are
not serialized. Initial all--1 adjectives mean don't-care, not recovered toy
attributes. Zero clock/stamp holds saved modifiers unchanged; other values
simulate decay only in cloned records. The association timestamps are not
used as modifier-clock inputs.

The UI displays baseline, row adjustment, clamped preference and the tug
`(100, 100)` comparison separately. It exposes the trace, clears stale
results on input changes, and reports malformed inputs or native arithmetic
faults rather than substituting a successful-looking score. The matcher
does not reproduce the unused `time(NULL)` sample at native entry.

Validation adds 17 executable script groups, all 41 saved-record field
checks, three native construction/getter/serialization checks, and a
standalone synthetic Edge inspector test. All 101 clamped tug inputs are
checked, alongside signed wrap, duplicates, clock order, self-aliasing,
input isolation, missing versus empty rows and invalid descriptors.
The standalone check covers desktop/mobile layout, clear/error recovery,
unchanged browser storage and zero network writes under the existing CSP:

```powershell
python -m tests.check_sprite_preference_browser --url http://127.0.0.1:8000
```

This preference probe does not recover live targets, regenerate personality,
reinforce saved memory, or execute a tug plan. Original saves are not needed
by these generated tests and are not modified.

#### Complete tug candidate filter

The entire `GoalTugOnSprite::Filter` at `0x54fdb0` is now checked against
native instructions and implemented in [`web/tug-goal.js`](../web/tug-goal.js).
Its body is `0x81f` bytes, ending with `ret 0x24` at `0x5505cc`, with SHA-256
`a6f00fa6014497c07dfcaea199d70d6758bf805376f0bed3e94c07ad96fdb6f6`.
This implements candidate evaluation with explicit world observations,
not scene discovery, automatic scheduling or tug-plan execution.

The constructor at `0x54fd60` supplies class/learning key `0x4e89` (20105),
library ID `0x44454620`, and sets goal byte `+0x14` to one. The base goal
constructor at `0x51ae60` initializes bytes `+0x19`, `+0x1a` and `+0x1b` to
zero. The API exposes these bytes explicitly rather than assuming their
defaults can never change.

##### Common gates and branch ordering

The filter rejects, in order:

1. Pet signed short `+0x4900 != -1`, unless goal byte `+0x19` is nonzero.
2. A newborn, unless goal byte `+0x1a` is nonzero.
3. An infant, unless goal byte `+0x1b` is nonzero.
4. A nonzero search context.
5. Actor adjective 1 other than 1.
6. A zero shell field `+0x30`.
7. A false `AmIOKToDoStuff` result.
8. An original non-null primary whose first adjective-0 read is 4, or whose
   **second** adjective-0 read is 5.
9. An event other than 19 or 20.

Newborn and infant are separate age bands: 0..5 and 6..11, respectively.
The snapshot API supports a stable age in 0..100; allowing a newborn does
not additionally require infant permission. Unlike distant barking, this
filter does not inspect shell byte `+0x2b`.

##### Event 19: nearby pet

The secondary must be a pet and its virtual predicate at `+0x18` must
return true. The semantic name of that second predicate remains unresolved;
the API calls it `secondaryPredicate18`, not an assumed species test.

`ChanceOfInteractingWithNearbyPet` (`0x520600`) reads signed pet field
`+0x3e1c`: values below 600 give 90, 600..1199 give 70, and values at least
1200 give 40. The filter then consumes one direct raw MSVCRT random sample
and rejects when `(rand() >> 2) % 100 >= chance`. Negative field values
take the first band. This draw happens before `AlreadyInvolvedWith`.

After rejecting an existing involvement with `(secondary, 19, false)`,
the original primary must be null or `EmptySprite`. The filter assigns
`FindTugToy()` to primary. That assignment survives subsequent rejection.
The original-primary adjective exclusions are **not** rerun on the found toy.

`FindTugToy` (`0x574bc0`) first issues a `GenericFindToyMatch` request for
adjective 2, equality operation 0, value 35, flag false. Any non-null result,
including `EmptySprite`, ends the search. Only null causes a second request
with value 29. `findTugToy` preserves this query order. Its callback can now use
the [native toy finder](#native-toy-gathering-and-selection), which gathers
ordered host lists and randomly samples survivors rather than comparing distances.
Supplied finder outcomes remain the default inspection mode.

Next, the actor-to-secondary adult test runs, followed only if false by the
reverse test. `AmIAnAdultToYou` (`0x57f9b0`) checks own age at least 50 and
partner age at most 30. Each reader queries its own biorhythm channel 8 first,
then its partner's, so reader identity and short-circuiting are preserved.
The fixed relationship range's mode 0 rejects either adult-pair result.

For a non-adult pair, both directional relationship-info records are read
before the actor's `IFeelOKAbout` and `IFeelFinickyAbout` checks on secondary.
Both relationship fields `+0x08` must be in `[1, 2]`. This lower bound skips
the helper's additional `+0x0c` comparisons. Trait matching then visits
Playfulness (1) followed by Liveliness (0), each against `(100, 100)`.
The copied-trait matcher discards the modifier as documented above.

##### Event 20: cursor interaction

Primary must be neither null nor `EmptySprite`, must not be in the actor's
strong container, and must have adjective 2 equal to 35. Secondary must
be **the same pointer as the global cursor**, not just share its class ID.
This branch sets a 500 bonus, then matches Liveliness (0) followed by
Playfulness (1), each against `(100, 50)`. It takes no direct nearby-pet draw.

##### Shared target matching and return value

For primary, then secondary, `IFeelOKAbout` must be true and
`IFeelFinickyAbout` false. The secondary feeling checks from the earlier
relationship helper are not cached or reused. `EmptySprite` contributes
zero; every other target uses sprite `MatchAttitude(100, 100)`. A null
target is not the empty singleton and, if reached, yields neutral score 51.
The updated cloned descriptor from the first comparison feeds the second.
Those descriptor changes also survive a later secondary rejection in the
returned projection.

Only after all gates pass is priority written to **98**. With `P` and `S`
the primary/secondary match scores and `T` the signed-wrapped trait sum:

```text
event 19: trunc(P / 3) + trunc(S / 3) + trunc(T / 2)
event 20: trunc(P / 3) + trunc(S / 3) + trunc(T / 6) + 500
```

All truncation is toward zero, and final addition retains signed 32-bit
wrapping. The two thirds are truncated separately: target scores 2 and 2
contribute zero, not one. There is no final clamp. For individual match
scores in 0..100, maxima are 166 and 599; pathological signed trait inputs
can produce negative returns. A zero result can still have priority 98.
`passedGates` therefore describes this filter's control flow, not selection
probability or proof that a plan will execute.

Native helper identity was resolved through table `0x5b7e28`; the separately
exported CharacterSprite table at `0x5b7de4` gives shifted, incorrect slot
names for these calls. Checked helpers include the range check (`0x551e60`),
relationship match (`0x551d70`), chance bands, adult test, age predicates,
toy search and equality operation.

##### Browser API, synthetic probe and verification

`tugGoalFilter(input, personality, world, nextRandom, nextMilliseconds)`
returns the gate result, filter value, optional priority, retained targets,
direct draw/chance, ordered world calls, trait/target comparisons, cloned
sprite descriptor and final score components. Callback results are
validated when reached; missing observations and invalid inputs are errors,
not silently ineligible candidates. Input personality is not mutated.

World callbacks provide adjective reads, feeling predicates, involvement,
strong-container state, relationship fields, reader-specific ages and toy
query results. [Native world context](#native-tug-world-context) can now derive
holder/container checks, goal involvement and adult-pair ages from primitive
observations instead of supplying their final outcomes.
Feeling helpers can themselves consume randomness in the
original game; **one direct draw does not mean one total draw including
callees**. The three willingness gates now have an optional native
implementation, described [below](#native-willingness-gates-and-shared-random-stream).
Primitive value readers remain explicit world boundaries. Food acceptance
also has an optional [native projection](#native-food-acceptance-and-placement-policy).
Relationship-memory lookup now also has an optional
[native implementation](#relationship-memory-familiarity-affinity-and-event-requests).

On `/scripts`, expand **Native tug-goal filter probe**. The JSON sample
supplies synthetic sprites, constructor-default flags, constant world
observations and explicit random/clock values. Sprite dictionary references
preserve pointer identity. The default cursor example returns **534**;
switching event to 19, primary to null and secondary to `"partner"` returns
**85**. Inspect the trace for rejection order, searches, retained primary
and separately truncated score components. Editing input clears stale
results; malformed JSON, unknown references and the 65,536-character budget
produce visible errors. No live world, pet save or gameplay state is acquired.

Initial candidate-filter validation passed 246 script groups, 75 save-parser
groups, 102 targeted native checks and the static-route/header test. Coverage includes all
300 chance/band combinations, policy flags, both trait orders, repeated
queries, relationship bounds, cursor identity, signed arithmetic and
sequential descriptor updates. Both standalone synthetic Edge probes pass
at widths 390 and 1280 under the unchanged CSP, with no network writes or
browser-storage changes:

```powershell
python -m tests.check_tug_goal_browser --url http://127.0.0.1:8000
python -m tests.check_sprite_preference_browser --url http://127.0.0.1:8000
```

#### Native willingness gates and shared random stream

[`web/pet-willingness.js`](../web/pet-willingness.js) now implements the three
native decision helpers used by the tug filter. The complete bodies were
corroborated against original instructions, not just decompiler pseudocode:

| Helper | Address / ordinal | Body size | SHA-256 |
| --- | --- | --- | --- |
| `AmIOKToDoStuff` | `0x520320` / 2716 | `0xae` | `f27a7e6e8c2e11aacb538216f71d74692119107eaa5455928117cd7f91598d48` |
| `IFeelOKAbout` | `0x5203d0` / 5106 | `0xf4` | `16f217e75954ee16034384718f70e6e80278411ecca971ba8759941bbaf87298` |
| `IFeelFinickyAbout` | `0x5204d0` / 5105 | `0x130` | `8ca103a97438c66f7d83c31a9b9fb34c22c1aeff772c7c77b2f8f5ed30535412` |

The relevant dispatch table is `0x5b7e28`. Its `+0x72c` slot is exported
**`GetPetBiorhythm2`** (`0x4f5c70`, ordinal 4778), whereas `+0x414` is
**`GetTraitValue2`** (`0x4b8ca0`, ordinal 5003). These are different channels
and getters. Biorhythm 1 must not be replaced with personality Playfulness
just because both have numeric index 1. The earlier adult-pair reader at
`+0x72c` likewise reads biorhythm 8, not a behavior trait.

The supplied scalar observations represent **native getter return values**,
not necessarily unmodified saved bases. In particular, `GetTraitValue2`
copies the requested personality DataValue and updates it before returning
base plus modifier. Biorhythm, trait and emotion getter internals are not
silently replaced by saved descriptor indices in this probe.

##### General willingness: three reads, then three decisions

`AmIOKToDoStuff` first reads the actor's biorhythms **0, 1, 3**, in that order,
before any chance call. It then computes three independent booleans:

```text
firstOkay  = biorhythm0 > 20 OR percentChance(biorhythm0)
secondOkay = biorhythm1 > 20 OR percentChance(biorhythm1)
thirdOkay  = biorhythm3 < 50 OR percentChance(i32(100 - biorhythm3))
return firstOkay AND secondOkay AND thirdOkay
```

The ORs short-circuit individually, but **a failed first or second check
does not skip later checks or their random draws**. Only the final combination
short-circuits, after those decisions have already been computed.

`percentChance` (`0x420b90`, ordinal 6830) always takes a raw MSVCRT sample,
including thresholds at or outside 0..100, and tests:

```text
((raw >> 2) % 100) < signedThreshold
```

There is no threshold clamp and no inclusive comparison. The subtraction
used to form thresholds retains signed 32-bit wrapping. This is not a
perfectly uniform percentage: across all 32,768 possible raw samples,
remainders 0..91 each occur 328 times and 92..99 each occur 324 times.
`samplePercentChance` returns the threshold, raw sample, reduced draw and
boolean result so this distinction is inspectable.

##### Feeling okay: relationship field zero, then emotions

Null and `EmptySprite` immediately return true. Otherwise the actor calls
`GetSpriteRelationship(target, output, false)` through `+0x760` and reads
the output's **first signed word, field `+0x00`**. This is not the
relationship range's separate `+0x08` field.

For a value below 50, `percentChance(i32(100 - value))` returning true makes
the feeling false immediately. At least 50, or a failed chance call,
continues. Non-pet targets then return true. Pet targets query the actor's
EmotionManager at `+0x3d54`, virtual `+0x1c`, with channels **2, 4, 6, 8, 10**.
The first value **above 50** returns false; all values at most 50 return true.
Channels are read in order and are not cached between filter calls.

Native assembly at `0x5203f3` passes the start of the local relationship
buffer; `0x520405` reads that same address. The decompiler's apparent
uninitialized `EBX` value was not the correct source of the comparison.

`GetSpriteRelationship` (`0x5751e0`) is not necessarily a pure getter: its
unknown-object path can sample chance and push an event. Willingness-only
mode accepts its field-zero result as an observation. The optional
relationship-memory mode below reconstructs the lookup and shell decisions
and reports event requests, but does not dispatch them.

##### Feeling finicky: cursor, food, target predicates, then pet trait

The exact decision order is:

1. Null returns false. **There is no `EmptySprite` shortcut.**
2. Read the actor's behavior trait 9 (Finickiness). At most 50 returns false.
3. Read the actor's biorhythm 1, then obtain the global cursor pointer,
   even when the target is not that cursor.
4. For the exact cursor pointer, evaluate
   `(biorhythm1 > 90 OR percentChance(10)) AND percentChance(25)`.
   True returns true. Above 90 skips only the 10-percent call, not the
   25-percent call. **Failure continues into the remaining target checks.**
5. Target adjective 12 greater than zero returns the negation of
   `MeetFoodFinickinessRequirement(target)` (`0x4fea20`, slot `+0x4dc`).
6. If target virtual `+0x20` is true, read adjective 29, then only if it is
   nonpositive read adjective 31. Either positive value returns false;
   otherwise return `percentChance(50)`. No subsequent predicate is read.
7. Otherwise, target virtual `+0x1c` true returns `percentChance(90)`.
8. Otherwise, a pet target is cast to `PetSprite` and its trait 9 is read
   through the actor's trait getter. At most 50 returns true; above 50
   returns false. Other targets return false.

The semantic names of target slots `+0x20` and `+0x1c` are not inferred from
a shared false-return stub. They remain explicit `predicate20` and
`predicate1c` observations. The food requirement now has an optional
[native implementation](#native-food-acceptance-and-placement-policy), with
explicit scene-query and resolved spatial-reader observations.

##### Runtime API and opt-in synthetic UI

`createPetWillingness(actor, world, nextRandom)` exposes `amIOKToDoStuff`,
`feelOkay`, `feelFinicky` and a cumulative `calls` trace. Primitive callbacks
provide biorhythm/trait values, relationship field zero, emotion values,
cursor identity, adjectives, food acceptance and the two target predicates.
Queries are made at the native branch points; invalid reached values and
missing callbacks raise explicit errors. Unused branches are not pre-read.
Repeated feeling checks remain repeated queries and chance opportunities.

On `/scripts`, set **`useNativeWillingness` to true** in the tug snapshot.
Each sprite's `willingness` object supplies the new primitive observations.
`randomSequence` supplies raw samples to a **single ordered stream** shared
by these three helpers and the filter's direct nearby-pet draw. Only consumed
samples are validated; exhaustion is an error, even for a zero-percent check.
The original `random` field is used only in the default supplied-booleans mode.

The trace adds `willingnessCalls` and `randomSamples`; the visible summary
distinguishes native evaluation from supplied feeling booleans and reports
sample consumption separately from the direct draw. Old snapshots without
the mode flag retain the previous behavior. Native mode does not use
`observations.okayToDoStuff`, `feelOkay` or `feelFinicky`.

With the neutral template, native mode still returns 534 for the cursor
case without drawing, and 85 for the nearby-pet case with one direct draw.
For an ordered-stream example, set actor biorhythms 0/1/3 to 20/20/50 and
use `[0, 0, 0, 360]` with event 19: all three general checks pass, then the
fourth sample reduces to 90 and rejects at the nearby-pet gate. A later
repeated partner-feeling rejection still preserves the found primary and
completed primary descriptor updates.

The stream accounts for the implemented checks, not additional randomness
inside unresolved native readers. Food acceptance itself makes no direct
random calls. Enabling the
relationship-memory mode below also includes that getter's chance calls.
Runtime callers can share their own provider with those callbacks; the JSON
probe supplies constant observations and does not execute those subsystems.
No gameplay scheduling, original-file writes, saved-personality regeneration
or live-world acquisition is enabled.

Initial willingness validation passed **267 script groups**, including all 32,768 raw samples at
nine chance thresholds, **75 save-parser groups**, **109 targeted native
checks** and the static-route/header test. Seven new native tests pin
complete bodies, helper identities, field-zero provenance, independent
checks, cursor fallthrough and target precedence. The extended standalone
tug check covers native/legacy modes, shared draw order, exhaustion,
invalid observations, recovery and 390/1280-pixel layouts. Both browser
probes retain unchanged storage, zero network writes and the existing CSP.

#### Relationship memory: familiarity, affinity and event requests

The next stage is implemented in
[`web/sprite-relationships.js`](../web/sprite-relationships.js), with the
raw preference calculation shared through `projectSpriteAttitude` in
[`web/goal-selection.js`](../web/goal-selection.js). It reconstructs
`GetSpriteRelationship`, not just its previously supplied `+0x00` and
`+0x08` output fields.

The native bodies and identities are pinned independently:

| Method | Address / ordinal | Bytes | SHA-256 |
| --- | --- | --- | --- |
| `DoIKnowOfSprite` | `0x5300d0` / 3390 | `0x9b` | `48d8fbb546a7dbb3e198134428e9d3824b32eb09c12a22e0044c403892eeb2dc` |
| `GetAttitudeTowardsSprite` with timestamp | `0x52fba0` / 4149 | `0x12e` | `77772c07f7dbf85d2ae8a20693c2eef592a5d52d7beb518053c0b62c85a00c63` |
| `AssociationMatrix::GetAffinity` | `0x531440` / 4120 | `0x80` | `936cd184a771921c71af51e5e4935a766295f34c3cafa7e28287191e66f27478` |
| `One2OneDescriptor::GetRelations` | `0x533290` / 4834 | `0x1e` | `7015956e9fcd01156dab8fefffeb844c7009be61695c5a1e0ee0e1ecf12c3570` |
| `IsThisATrainableTreat` | `0x500980` / 5350 | `0x51` | `f8ff56fb876932b512b35c116a7a0c769d9bdbd5c435063f5b22db287bf9e7ce` |
| `GetSpriteRelationship` | `0x5751e0` / 4922 | `0x21e` | `64cc6017f9876a782e8e625d6f735294cff2c49a5a4e8af45c7fffb2e42f4003` |

##### Familiarity is not the association lookup key

`knowsSprite` scans the matrix's sprite-key rows, not its affinity rows:

- A null target is unknown.
- A pet matches by its **GUID alone**, ignoring the row's class ID.
- A non-pet matches by its **signed class ID alone**, ignoring the row's GUID.
- A matching row is enough; it need not have any linked values.

This differs from the learned preference getter's combined GUID/class lookup.
A pet may therefore be familiar but have no matching preference row.
Conversely, an affinity record without a sprite-key match does not make a
pet familiar. `EmptySprite` has no special familiarity shortcut in native
code; the browser requires its explicit class ID when rows must be searched,
rather than inventing that ID from the empty-singleton classification.

##### Raw sprite attitude and active affinity

`GetAttitudeTowardsSprite` uses neutral 50 for a pet, or constructs an object
descriptor and computes weighted similarity. Only afterward does it read
the sprite association, add with signed 32-bit wrapping and clamp to 0..100.
Null/empty targets return neutral 50. This is the **raw preference**, not
the subsequent `(100,100)` tug overlap: preference 49 must remain 49 in
relationship field zero, even though its tug comparison would be 50.

`projectSpriteAttitude` exposes this shared computation without adding the
extra score. Existing `matchSpriteAttitude` calls it, then performs its
original desired-value comparison. Descriptor updates, association averaging
and error behavior remain shared rather than duplicated. The unused
`time(NULL)` sample in the no-timestamp wrapper at `0x52fb70` is not simulated.

`lookupSpriteAffinity` searches affinity rows by GUID only, choosing the
**first** matching row. The previously raw saved fields now have verified
readback roles:

| Saved runtime-offset name | Readback role |
| --- | --- |
| `field10`, `field14` | Base affinity type and modifier |
| `field18`, `field1c` | Temporary affinity type and modifier |
| `flag20` | Any nonzero byte selects the temporary pair; zero selects base |

A missing GUID returns false and writes type **1**, modifier **0**.
The default affinity constructor at `0x533170` writes the same pair.
The lookup preserves signed fields without inventing enum labels or clamping
their values. Temporary-pair creation, expiration and reset behavior are
not implemented by this readback.

The saved-pet preference inspector now shows the selected affinity pair
when the user explicitly classifies the target as a pet. Its trace exposes
the matched row, temporary/base selection and native missing-GUID defaults.
Raw serialized field names and records remain unchanged.

##### Relationship output and shell overrides

`getSpriteRelationship(personality, target, suppressNovelty, world,
nextRandom, nextMilliseconds)` projects these meaningful output fields:

| Output | Meaning |
| --- | --- |
| `field00` | Raw sprite attitude |
| `known` | Familiarity byte written to native `+0x04` |
| `field08` | Affinity type |
| `field0c` | Affinity modifier |

It does not invent values for the native padding bytes. Familiarity is
computed first. If known and the shell override is inactive, the getter
computes raw attitude, then reads the active affinity for a pet. Non-pets
keep type 1/modifier 0. An unknown target, or an active shell byte `+0x2b`,
uses attitude 50/type 1/modifier 0. **An override does not clear `known`.**

Shell access is not cached: each check first calls `Get_ShlGlobals` to test
the pointer and, if non-null, calls it again before reading byte `+0x2b`.
The unknown path skips the initial known-target shell check. A later novelty
check can read the shell again; if an override changes between checks, even
a target whose `known` flag remains true can reach the event-request branch.
Disappearing pointers or invalid supplied bytes produce explicit errors.

##### Conditional event 22 requests

The default-value path stops if novelty suppression is true, the target is
a pet, or `IsThisATrainableTreat` is true. The treat helper reads:

1. Adjective 11, requiring **at least 90**.
2. Adjective 2, requiring a value **other than 5**.
3. Adjective 12, requiring **exactly 100**.

These reads short-circuit. A failed treat test may be followed by another
independent adjective-2 read; its earlier result is not cached.

After a further shell check, adjective 2 equal to 12 skips the request.
Otherwise native code maps behavior trait **3 (Confidence)** into the
ordered range **50 to 10**, calls `percentChance` with that result and, on
success, invokes `PushEvent(22, target, EmptySprite)`. Here this is called a
novelty request to describe its branch; no friendly native EventName label
is asserted.

The browser uses the existing `mapTraitToRange`, including source/local
modifier updates, and records the event request instead of dispatching it.
It does not add familiarity rows, reinforce memory or execute a goal.
A null target on the unsuppressed, non-overridden novelty path would be
dereferenced natively; the projection raises an explicit error instead.

##### Shared state through the complete tug evaluation

Enable both `useNativeWillingness` and **`useRelationshipMemory`** in the
synthetic `/scripts` snapshot. The actor uses `personality`; other readers
use `relationshipPersonalities` keyed by the sprite dictionary name.
The explicit `relationshipShell` is null or an object with byte `flag2b`.
Missing other-pet memories are errors, never substitutes for actor memory.

This mode supplies both directional relationship range fields and every
later willingness field-zero read from the native getter. Thus one nearby
evaluation can read actor-to-partner, partner-to-actor, actor-to-partner
again, actor-to-toy, and actor-to-partner again. Affinity is consulted only
on the known-pet branch. The three original constant relationship
observations are no longer the source of those fields.

The filter now also accepts a world factory. It receives a working
personality object with a private descriptor clone; shared association
arrays remain read-only. Relationship callbacks publish their returned
descriptor to that working state, and later tug comparisons update the
same state. This avoids two separate decay histories. The result retains
relationship-induced updates even when willingness rejects before the
first tug score is calculated. Factory-free callers retain their previous
behavior.

`randomSequence` is shared across general willingness, direct nearby chance,
relationship event checks and later feeling checks. The trace adds
`relationshipEvaluations`, `noveltyReads` and `noveltyEvents`, including the
updated Confidence source states. No event is sent to the game or browser
playroom.

With neutral empty memories and samples `[0,0]`, the cursor example returns
534, with two relationship evaluations and two projected event requests.
The nearby-pet example returns 85, with five relationship evaluations and
one request. Supplying a known partner's active affinity type 3 rejects the
range gate after retaining the found toy; switching its active pair to
type 2 allows that gate. None of these projections change the input JSON,
saved data or browser storage.

Validation passes **289 script groups**, **76 save-parser groups**,
**116 targeted native checks** and the static-route/header test. New coverage
includes familiarity/key differences, first affinity matches, nonzero-byte
selection, missing defaults, shell re-reads, suppression, strict treat
thresholds, event identity, raw-versus-overlap values, reverse memories,
shared descriptor decay and Confidence updates. Both standalone synthetic
browser checks cover 390/1280-pixel layouts, errors and recovery under the
unchanged CSP, with no network writes. Automatic scheduling, event
consumption and live scene discovery remain outside this milestone. The
next section implements food acceptance without inventing scene acquisition.

#### Native food acceptance and placement policy

[`web/food-acceptance.js`](../web/food-acceptance.js) implements the complete
control flow of `PetSprite::MeetFoodFinickinessRequirement`, export 5515,
`0x4fea20..0x4fef66`, PetSprite slot `+0x4dc`. The body is `0x547` bytes;
the four-entry switch table starts at `0x4fef68`, outside the instructions.
Its body SHA-256 is
`e9a772e9e95b265aa4336d53dc5fc737cc819d42a28ad570e0263aa6bc4485b0`.
Cached decompilation was checked against original x86 instructions, including
stack-local reuse and the placement loop. Cleanup/destructor calls are not
goal dispatch.

##### Descriptor assignment and categorical helpers

`Personality::GetSpriteAttitude` (`0x5303e0`, export 4909) selects a record
from the owner's sprite descriptor at `+0x5bb80`, stride `0x20`, and assigns
it through `DataValue::operator=` (`0x4be340`, export 1592).
**Assignment calls `Update` on the source before copying.** It copies base,
flags `+0x10/+0x11/+0x12`, weight `+0x0c`, modifier and period. Numeric
sources (`flag12 == 0`) also copy width `+0x08`; categorical sources retain
the destination width. The destination runtime stamp is not copied.

The shared `assignDataValue(destination, source, nextMilliseconds)` returns
the updated source and assigned local state without mutating either input.
`createDefaultDataValue()` supplies the native default local, including
stamp zero and width zero. Self-assignment retains the source's updated
stamp. Source updates must be published to the working descriptor; later
updates to a separate local must **not** be written back to that source.

`Allele::HasState` (`0x4bdc60`, export 5093) uses the base mask alone:
`-1` matches every state; otherwise test `mask & (1 << (state & 31))`.
Negative and large signed state indices retain x86's masked shift behavior.
`Allele::PickState` (`0x4bdc90`, export 5651) returns `-1` for mask `-1`,
otherwise the **lowest set bit index**, including 31 for the sign bit alone.
It does not draw randomness. Native mask zero never terminates; the browser
raises an explicit error instead of hanging or inventing a policy.

##### Complete decision order

1. Null target returns false without descriptor or primitive reads.
2. Read target adjective **7**, then assign descriptor record **7** into
   a default local. Test membership using its base mask.
3. Assign descriptor record **40** into another default local, even if a
   preferred/exempt category will subsequently accept.
4. Compute special category restrictions before acting on membership:
   - Category **1**, target adjective **2 == 5**, actor **Dogginess 16 == 0**,
     and (**Independence 2 < 50** OR **Finickiness 9 > 0**).
     Independence below 50 skips the Finickiness read.
   - Category **7** with **Intelligence 10 > 90** OR **Liveliness 0 > 80**.
     Intelligence above 90 skips Liveliness.
5. If not preferred and either restriction holds, reject. Categories
   **14**, **6**, or preferred membership otherwise accept. Preferred
   categories still performed the applicable earlier trait reads.
6. `Update` local record 40 once. Capture signed, wrapping
   `base + modifier` **before** reading actor biorhythm **1**. A biorhythm
   value at most that threshold accepts.
7. Otherwise assign descriptor record **39** over that same local. Source
   39 is updated during assignment; the local retains its existing stamp
   and, for a categorical source, its existing width. There is no further
   local `Update` before `PickState`.

| Selected state | Result |
| --- | --- |
| 1 | Reject |
| 2 | Target adjective 14 greater than zero |
| 3 | Placement query and containment below |
| 4 | Actor biorhythm 4 greater than zero |
| -1, 0, 5..31 | Accept |

The helper makes **no direct random calls**. Its primitive readers may have
native effects outside this projection. Biorhythm and behavior-trait values
remain different observation families, not interchangeable getter indices.

##### Placement policy and explicit world boundary

The query constructs an `AdjMatch` with constructor argument zero and mode **0** (all tests),
and these ordered tests:

```text
adjective 8  >= 75   (operation 1)
adjective 23 >= 75   (operation 1)
```

`ManyMatch::ScreenAlpo` (`0x4ca170`) confirms that mode zero requires all
tests. The food function calls `0x41b990` with the pointer at `0x66a820`,
its result list, the match and two trailing zeros. The browser exposes
`findFoodPlacementCandidates({tests, flag:false, mode:0, searchArguments:[0,0]})`
and consumes its complete ordered result array. The default adapter supplies
that result. The optional [native scene mode](#native-food-scene-matching-and-shelf-coordinates)
below now implements the food call's zero-flag host scan and adjective screening.

After the query, read actor `GetSpriteLocation1(target)` (`+0x318`,
`0x4b5130`) even for an empty list. For **every** candidate, in order, read
actor `GetSpriteDrawRect1(candidate)` (`+0x328`, `0x4b5490`). In signed
32-bit arithmetic add 20 to left and subtract 20 from right. Leave top and
bottom unchanged. Containment is:

```text
left <= x < right AND top <= y < bottom
```

Return whether any rectangle contains the point, but **do not stop after
a match**. Narrow/inverted rectangles are not normalized; signed overflow
is not clamped. The point and rectangle outputs are by-value observations,
not live references; later scene changes cannot rewrite the captured point
or the returned candidate list.

These named readers can substitute shell/case/global coordinates depending
on the actor's shelf predicates. Their resolved outputs remain callbacks in
the default mode; native scene mode below implements those predicates and
substitutions. Raw sprite position/bounds do not always equal the resolved outputs.

##### Runtime API, synthetic probe and validation

`meetFoodFinickinessRequirement(actor, target, personality, world, nextMilliseconds)`
returns `accepted`, `reason`, category/membership, selected policy, ordered
calls, source/local assignment traces, the local threshold update, placement
details and the updated cloned `spriteDescriptor`. Missing reached inputs,
invalid coordinates, malformed descriptors and nonterminating zero policies
are explicit errors. Null and unreached branches do not invent observations.

On `/scripts`, enable `useNativeWillingness` and `useNativeFoodAcceptance`.
The second flag replaces only the supplied food boolean; legacy snapshots
and default mode are unchanged. The willingness gate still checks actor
Finickiness above 50 and positive target adjective 12 before invoking food
acceptance. Cursor-specific checks still precede that call.

For a synthetic placement example, change the default snapshot as follows:

- Actor `willingness.finickiness = 51`.
- Toy adjectives 7/12 to **2/1**.
- Personality descriptor bases 7/40/39 to **0/0/8**, respectively.
- Set `randomSequence = [40]`. Food selection consumes no sample; the
  subsequent cursor 10-percent check consumes this sample and fails.
- Keep `foodPlacementCandidates = ["support"]`, toy `foodLocation = {x:50,y:50}`
  and support `foodDrawRect = {left:0,top:0,right:100,bottom:100}`.

The candidate is accepted; changing x to **80** rejects at primary
finickiness, before the cursor sample is consumed. Policy mask **2**
selects unconditional rejection; mask **0** reports native nontermination.
These food-marked tug inputs are deliberately synthetic, not a claim that
the installed Tug Toy is edible. The scene query outcomes are supplied,
not reconstructed from the support object's adjectives.

The trace adds `foodEvaluations` and a visible evaluation count. Food
callbacks, optional relationship-memory evaluation and later tug scoring
share one working descriptor. Source decay survives rejection or subsequent
scoring; food-local decay remains local. No original file, saved pet, browser storage, running gameplay or event queue
is modified by this research projection.

Initial food-only validation covered **319 script groups**, **76 save-parser groups**,
**122 targeted native checks** plus the static-route/header test, and both
standalone synthetic UI workflows at **390 and 1280 pixels**. Coverage
includes every mask bit, zero-mask failure, assignment/clock order, strict
trait thresholds, all policies, signed overflow, rectangle edges, continued
reads after a match, by-value geometry, shared descriptor state, legacy
behavior, errors and recovery. Original EXE and Tug Toy hashes are unchanged.

#### Native food scene matching and shelf coordinates

[`web/sprite-scene.js`](../web/sprite-scene.js) replaces the supplied placement
outcomes with a native-backed snapshot adapter. This includes all six
`AdjMatch::Test` operations, all three `ManyMatch` modes, the **zero-flag**
food host query, and complete control flow for the two named spatial readers
and their three shelf predicates. It does not introduce live scene discovery
or general recursive host traversal.

New body pins, excluding padding and switch data:

| Method | Address / ordinal | Bytes | SHA-256 |
| --- | --- | --- | --- |
| Food query wrapper | `0x41b990` / internal | `0x167` | `be2f8d586f1991ca70b0a9f57665dd3b42fc4fd27d8e3d06e3f847a4ffe58b58` |
| Raw-pointer `Host::GetHostList` | `0x4c0c90` / 4468 | `0x53c` | `17e5d4361550116e63c54e1a2dd20d85026c9f2afd9fa6661722f74430f4d5e8` |
| `AdjMatch::Test` | `0x4ca4b0` / 6459 | `0x12c` | `e993240df265d041ac18fb7aa47acdf910c8a91a929b14ff28bebdc561b84e7d` |
| `GetSpriteLocation1` | `0x4b5130` / 4918 | `0x12d` | `f9654caeb304aee31cf8ea365e9918b24733ff54057f7eda144b36dee12956d4` |
| `GetSpriteDrawRect1` | `0x4b5490` / 4912 | `0x147` | `2c5acac44c2ae52555c38f2aa586fb23c56a3d18d484ef8b5c6e599d51dc850e` |
| `IsSpriteInShelf1` | `0x4b57e0` / 5339 | `0xc6` | `88128b5346fa3ffacfc7ad06affc5066194e064e9090e7aa521c72daab6e05e9` |
| `IsShelfMinimized0` | `0x4b58b0` / 5330 | `0x5b` | `ed2ecca1cce726583d6737ff2da819de0c4c02dc5aa101e236719224412192c8` |
| `IsShelfHere0` | `0x4b5910` / 5329 | `0xc9` | `d2f69edd666cedf0144906daf2c92dcdcdb760e3382a17e4ca63df92deafac8a` |
| `GetShouldIBeDeleted` | `0x420c90` / 4883 | `7` | `6b6fc71d6eceabc3724ce85d4d99066dd8d0dec5a6bc744c7218c95ab71feca4` |

##### Match operations and flat host scan

`testAdjectiveValue(actual, operation, expected)` follows signed native comparisons:

| Operation | Test |
| --- | --- |
| 0 | Equal |
| 1 | Greater than or equal |
| 2 | Less than or equal |
| 3 | Not equal |
| 4 | Wrapped signed absolute difference strictly below 10 |
| 5 | Wrapped signed absolute difference strictly below 20 |
| Other signed operation | False, without an adjective read |

The two near tests wrap the subtraction and absolute-value arithmetic to
32 bits. In particular, an `INT_MIN` absolute difference remains negative,
so it passes the signed threshold comparison. This is not ordinary
unbounded mathematical distance.

`screenAdjectiveMatch(target, tests, mode, world)` first rejects null, then
queries `GetShouldIBeDeleted` (native byte `+0x1c8`). A deleted sprite does
not read adjectives. Mode **0** requires all tests; **1** requires any;
**2** requires none. Each short-circuits in test order. Empty tests accept
in modes 0/2 and reject in mode 1. Other signed modes reject after the
deletion check. The food request's legacy `flag:false` represents constructor
argument zero; it is not a separate inversion flag. `Match` stores its enum
at `+0x0c`, which is also the many-match mode.

`findFoodSceneCandidates(children, request, world)` implements the food
call's two zero trailing arguments. The wrapper calls the raw-pointer
`Host::GetHostList`, then transfers its results into the returned smart-pointer
list. In this branch, host entries at `+0x110` are scanned in index order,
using the count at `+0x114`. **There is no recursion, sorting or deduplication.**
Null entries are passed to the match and rejected; marked-for-deletion sprites
are excluded. After successful screening, native code reloads the original
host slot for the result rather than using the screen's returned pointer.
The browser preserves this order even if a runtime callback replaces a slot.

Other host flags select materially different behavior, including recursion
and result-list handling; they are not approximated here. Nonzero search
arguments fail explicitly. The browser also has a **65,536-entry inspection
budget**, including a guard against callbacks extending a scan indefinitely.
This is a browser safety limit, not an asserted native host capacity.

##### Shelf predicates and spatial-reader order

The relevant PetSprite dispatch slots resolve to inherited CharacterSprite methods:

| Slot | Method |
| --- | --- |
| `+0x318` | `GetSpriteLocation1(target)` |
| `+0x328` | `GetSpriteDrawRect1(target)` |
| `+0x348` | `IsSpriteInShelf1(target)` |
| `+0x34c` | `IsShelfMinimized0()` |
| `+0x350` | `IsShelfHere0()` |

`createSpriteSpatialReaders(actor, world)` implements these decisions:

- **Shelf here:** read the case pointer. Null returns false. Otherwise read
  it **again**, cast its host at `+0x3b64` to `Area`, and compare the resolved
  identity with the current area at `0x66a820`. A null cast and null current
  area compare equal; a disappearing second case pointer is a native
  dereference fault, exposed as a browser error.
- **Shelf minimized:** first evaluate shelf-here, then read the case again
  and test its signed `+0x3c60` field for **exactly zero**.
- **Sprite in shelf:** for a non-null target, first query target virtual
  `+0x1c`. If true, return whether its embedded object at `+0x3d00` returns
  **1** from virtual `+8`, without querying shelf availability. Otherwise
  require shelf-here, then compare the target host's resolved `AlpoSprite`
  cast with another case read. Null targets still check shelf-here before
  returning false. The `+0x1c` predicate's class meaning is not guessed.

The spatial readers have distinct null behavior: **null location reads the
actor's raw location; null draw rectangle reads the cursor's raw rectangle**.
For non-null targets, evaluate in-shelf, then only if true evaluate minimized.
If either fails, use the target's ordinary virtual `+0x34` location or
`+0x28` draw rectangle.

If both pass, call `Get_ShlGlobals` and inspect signed field `+0x274`.
Only when nonzero, call the shell getter **again** and inspect field `+0x30`.
Two nonzero fields select a freshly read case's location; otherwise select
the sprite pointer at **`0x66aacc`**. That fallback is distinct from the
cursor getter's global at **`0x66a338`**; no unsupported friendly name is
assigned to it.

Location returns a by-value copy of that selected point. Rectangle instead
returns `{left:x-10, top:y-10, right:x+10, bottom:y+10}`, retaining signed
32-bit wrapping. All availability, membership, minimization and shell checks
are repeated for subsequent rectangle queries, not cached across candidates.
Consequently a minimized-shelf rectangle, after the food helper's horizontal
20-pixel inset, is normally inverted and cannot contain the point. It must
not be expanded or normalized to make placement succeed.

##### Opt-in snapshot adapter and validation

Enable **`useNativeFoodScene`**, in addition to native willingness and food
acceptance. It replaces `foodPlacementCandidates`, `foodLocation` and
`foodDrawRect` only for this mode. Existing snapshots and supplied-output
mode retain their previous behavior.

The template's new inputs are:

- `foodScene.children`: ordered sprite keys for the current area's host list.
- `foodScene.area`: the current area identity; `case` and `fallback`: sprite
  keys or explicit null pointers.
- Per-sprite `scene`: byte `deleteFlag`, raw `point`/`drawRect`, resolved
  `hostArea` and `hostSprite` cast results, and signed `shelfState` where
  the special `+0x1c` path is used. That predicate reuses the existing
  `willingness.predicate1c`, rather than adding a conflicting observation.
- Case `scene.caseState`: observed native `+0x3c60`.
- `relationshipShell.field274` and `.field30`: the same supplied shell
  object used by relationship-memory mode, now with spatial fields.

Use the previous food-policy-3 example, then enable this flag. Support
adjectives 8/23 are both **75**, and the support is in the flat host list,
so placement passes even if the old supplied candidate array is empty.
Lowering either adjective to **74**, or setting `deleteFlag` to **255**,
removes it. Setting both toy and support `scene.hostSprite` to `"case"` and
case `scene.caseState` to **0** invokes the fallback point `(250,250)` and
rejects after the narrow rectangle is inset. With shell fields 274/30 both
nonzero, the selected point is instead the case's `(150,150)`.

The trace adds `foodSceneEvaluations` (screened entries, ordered tests and
matches) and `foodSpatialCalls`; the visible status reports native searches.
Native scene evaluation makes no random draws. It remains compatible with
relationship/food modifier updates and later tug scoring on the shared
working descriptor. Invalid reached fields, missing references and native
null dereference paths are explicit errors, not empty-result fallbacks.

The host list, raw location/rectangle getters, cast identities and special
embedded-object state remain **supplied observations**. This is not browser
playroom acquisition, a C++ heap/RTTI implementation, smart-pointer ownership
emulation, native event execution or automatic goal scheduling.

Validation passes **343 script groups**, **76 save-parser groups**, and
**129 targeted native/server tests**, including complete body hashes,
dispatch identities, operation tables, null asymmetry, strict/overflow
comparisons, flat traversal, slot reloads, shelf pointer re-reads, bounds,
inspection limits and combined memory/food/scene state. Both synthetic
browser workflows pass at **390 and 1280 pixels**, retaining legacy modes,
error recovery, unchanged storage, no network writes and the original CSP.

#### Native toy gathering and selection

[toy-search.js](../web/toy-search.js) implements the nonrecursive,
no-extra-exclusion `GetAllToys` branch used by `GenericFindToyMatch`, together
with the generic finder's decision order. It also supports the
[recursive, extra-exclusion branch used for favorites](#native-favorite-toy-acquisition).
This replaces another supplied
outcome in the read-only tug probe; it does not run the original game.

The following exact native bodies exclude trailing alignment bytes. Export
names/ordinals, body hashes, dispatch slots and decisive instructions are
pinned in [native regression tests](../tests/test_sprite_inventory.py).

| Method | VA / ordinal | Bytes | SHA-256 |
| --- | --- | --- | --- |
| `GenericFindToyMatch` | `0x571a50` / 4096 | `0x21f` | `61bf6906465f563cf394b7ca5541247a7ba46c8e17640e5bf68f716f6a7a7cf3` |
| `GetAllToys` | `0x4b6530` / 4128 | `0x40a` | `242395828f8ae01f528699512140db675325226ffa9c76bccc9c7efb57d2cabe` |
| `RemoveSpritesWeDontKnowAbout` | `0x581040` / 5852 | `0x1b6` | `7e1cb61c2cd1f94e8a659732eaf883dd58a2fed9d3ede3cc807820206ce22d2c` |
| `RemoveRootedSprites` | `0x581200` / 5850 | `0x1aa` | `3279f9fc730c26cf597d5ceb50e4063145059c86f3f44af334da2c0c32c6a34e` |
| Smart-pointer `Match::ScreenList` | `0x4c9520` / 6019 | `0x1dd` | `13a9de22bff007de0c86b67f7f2fb6b37308f2769779f78f971d060fe7ff0d58` |
| `PetzMatch::Test` | `0x405940` / 6472 | `0xc` | `39e4b35568e6fb8cdee33b85e69d03584d26655b528887ac347d1e2104675c05` |
| `Match::ScreenAlpo` | `0x4c9350` / 6017 | `0x50` | `012544cc77422ab9d58e7fc85fead5f4595ec9ec10c817c9f37b567e9f9269e8` |

**Collection.** An all-mode adjective match checks, in order:

1. Adjective 0 equals 6.
2. Adjective 2 differs from 16.
3. Adjective 2 differs from 28.

The two reads of adjective 2 remain separate. Null/deleted entries are
screened out first. With a null holder, scan the current area for toys, then
read the area again to discover nondeleted pets. Append the matching children
of each pet's embedded Host at `+0x3430`, in pet-list order. Pet classification
comes from virtual `+0x10`, represented by the snapshot's `kind: "pet"`.
There is no additional host-enabled-byte gate. With a non-null holder, scan
only that holder's embedded Host.

The selected branch does not recursively visit toys or arbitrary containers.
Area toys precede pet-held toys, regardless of their relative area positions;
duplicate pointers survive. The shared zero-flag host scanner reloads each
original slot after a successful screen. `GetAllToys` subsequently skips null
entries while publishing its collected list (`0x4b68b5`), rather than exposing
those nulls as toys. Native append=false clears the destination; append=true
keeps prior entries. The browser collector returns newly gathered entries,
and the generic finder performs that append explicitly.

**Finder decision order.**

1. If `preferFavorite` is true, query the favorite. A non-null favorite not
   in a container gets a 25-percent chance test. **Failure** returns that
   favorite immediately, before this function's collection, pruning or requested
   matching; success continues normally. A null/in-container favorite skips
   this chance. The acquisition callback can now use
   [native favorite lookup](#native-favorite-toy-acquisition), and the container
   callback can use the [native context helper](#native-tug-world-context).
   Tug searches always pass false.
2. Gather with `(recursive=false, holder=null, extraExclusions=false, append=false)`.
3. An empty result goes directly to shelf checks without a random draw.
   A nonempty result always consumes a 50-percent test; failure skips the shelf.
4. If the shelf is here and not minimized, reread the case pointer and gather
   with append=true. A newly null case pointer invokes null-holder collection
   again; it is not treated as a dereference error by this caller.
5. Stably remove unknown sprites using existing association familiarity:
   pet GUID matching, nonpet class-ID matching. Preference weight is not a
   filter or ranking. Then remove rooted sprites via virtual `+0x260`.
6. If any remain, apply the requested adjective match in stable order.
   The native false-flag `ScreenList` keeps original input pointers, not
   replacement values from a screener.
7. If any survive, consume one raw CRT sample and choose
   **`(raw >> 2) % count`**. Even one survivor consumes this draw. There is
   no percent remapping, distance sort or deduplication. With counts above
   8192, later entries cannot be reached by this single native raw draw.

Unknown-only, rooted-only and mismatching nonempty collections still consume
the earlier shelf coin flip. Only final selection is skipped. A null result
from the adjective-35 search triggers a fresh adjective-29 search, with fresh
collection and its own reached random draws.

**Probe integration.** Enable `useNativeToySearch` and `useNativeWillingness`.
Food and relationship modes are independent. For compatibility, `foodScene`
also supplies the toy search's area children and case reference. Each pet/case
supplies `scene.children`; every reached candidate supplies boolean
`scene.rooted`, the existing deletion byte, and explicit adjectives.

Starting from the synthetic template, use event 19, primary null, secondary
`"partner"`, `foodScene.children: ["toy", "partner"]`, and change the toy's
adjective 0 from 0 to 6. Add a neutral familiar association row:
`{id:100, guidHex:"00000000000000000000000000000000", indices:[0]}`,
with `values:[0]` and `timestamps:[0]`. Do not use empty links in a full scoring
fixture: the separate preference lookup would divide by zero natively.
`randomSequence:[0,200,0]` yields filter 85, priority 98: nearby chance,
failed shelf chance, final choice. Changing adjective 2 to 29 requires
`[0,200,200,0]` for the same result through the second finder.

The trace publishes `toySearchEvaluations`, `toyCollections` and
`toySpatialCalls`. Food and toy spatial traces are separate even when both
use the same host snapshot. Input JSON is unchanged; the found target remains
in the returned filter result even when a later gate rejects it.
Missing reached observations, invalid booleans, exhausted random streams and
oversized inputs are explicit errors. Browser inspection is limited to
65,536 aggregate examined entries per collection, including rejected entries,
and 65,536 combined candidate entries per finder; these are safety budgets,
not claims about native vector capacity.

Still external: live playroom/host/global-registry acquisition, raw getters,
other Host flag combinations,
general replacement/null-preserving match-list modes, native smart-pointer
ownership, event execution and automatic scheduling.

Validation passes **364 script groups**, **76 save-parser groups** and
**134 targeted native/server tests**. Coverage includes favorite thresholds,
shelf availability and late null cases, pet-host order, duplicates, null
publication, pruning order, one-item draws, counts above 8192, exact inspection
limits, 35-to-29 fallback and combined food/toy scenes. Both synthetic browser
workflows pass at **390 and 1280 pixels**, preserving legacy modes, storage,
no-write requests and strict CSP.

#### Native tug world context

[sprite-context.js](../web/sprite-context.js) reconstructs holder discovery,
both container predicates, alignment-goal involvement, own-goal involvement
and the target-specific pet biorhythm reader. The independent, default-off
`useNativeWorldContext` probe mode uses these methods for the remaining
strong-container, involvement and adult-pair age outcomes.

Exact bodies exclude padding and adjacent functions. In particular,
`GetSpriteHoldingThis` ends at `0x4acbcc`, before the unexported smart-pointer
constructor at `0x4acbd0`; hashing to the next exported method would include
that unrelated constructor.

| Method | VA / ordinal | Bytes | SHA-256 |
| --- | --- | --- | --- |
| `GetSpriteHoldingThis` | `0x4aca60` / 4915 | `0x16c` | `5b7757e8e8267164f5c2689971ad66b77c46095b3b42f8eb4d8a4a987e2a2e4f` |
| `GetSpriteHoldingSprite1` | `0x4b5f20` / 4914 | `0x17` | `ef9e0ce8f7bb994b7ab344a6902818001630430bef5f7c545751b8ac034103ed` |
| `IsSpriteInContainer1` | `0x4b5b60` / 5338 | `0x9f` | `8294c0eb7b665ba15a9f706c54b752aa5113b58d3c91049b944622eb1c34c434` |
| `IsSpriteInStrongContainer1` | `0x4b5c00` / 5341 | `0x235` | `0b6c817744fee5b5a058077efc91ada60b54cc45912cd2a3e1d6f269191258d7` |
| `AlreadyInvolvedWith` | `0x520140` / 2706 | `0x74` | `a8e000e7ab311895a11933baf608ce819961df55ab065b9eb9871db5a963d58f` |
| `IsPetInAnAlignmentGoal` | `0x57e440` / 5319 | `0x75` | `229e89a8ce0c7310ddaf66d061a782370bb449767ce7228ebfdd1ac2a47a6ede` |
| `GetPetBiorhythm2` | `0x4f5c70` / 4778 | `0x3c` | `6273f6cd5e4320d057e758c7bbeac9be006957eba914236c8c6452d5a105a161` |

PetSprite table `0x5b7e28` dispatches these wrappers at `+0x33c`, `+0x358`,
`+0x35c`, `+0x7e0`, `+0x7e4` and `+0x72c`, respectively (the global holder
function has no slot). Native byte tests pin these identities and branch
landmarks, not just function names.

**Holder discovery.** The public holder wrapper returns null immediately for
null. Otherwise compare the target with a fresh global cursor. If unequal,
read the target's `GetGrabbing` (`+0x21c`) and compare with another fresh cursor.
Either equality returns yet another cursor read. Otherwise flat-scan the
current area with the same nondeleted-pet matcher used by toy collection,
then find the first pet whose `GetControlSprite` (`+0x100`) equals the target
by pointer identity. Screening completes before control-pointer checks begin.
This is not recursive host containment and not a class-ID comparison.
The default getters read target `+0x3c38` and pet `+0x32fc`.

**Ordinary versus strong containers.** Both return false for null and for a
target whose discovered holder is a pet, before inspecting rooted state or
other target restrictions.

The ordinary predicate then checks whether the host casts to a sprite,
rereads that cast and returns true if the host is not a pet. Otherwise it
returns the target's rooted predicate. The strong predicate is different:

1. If target virtual `+0x1c` is true, return embedded `+0x3d00` state equals
   one immediately, regardless of later rooted/grabbability conditions.
2. Capture whether target adjective 2 equals 10 and byte `+0x3c6c` is zero.
   Read that byte only for type 10.
3. If `GetGrabable` (`+0x214`) is false and predicate `+0x264` is false,
   return true. Do not query `+0x264` for a grabbable target.
4. Compare the host-as-sprite result with a fresh case pointer. Only equality
   checks shelf availability followed by minimization. A minimized shelf
   returns true before rooted testing.
5. Query rooted; if false, test the captured type-10 condition.
6. If the host now casts to null, return false. Otherwise reread the cast;
   native code dereferences this new result. Return true for host field
   `+0x353c` equal to zero.
7. Finally return whether the **actor/reader's** adjective 2 equals 16,
   not the target's or host's adjective.

An ungrabbable free sprite can therefore satisfy the strong-container
predicate without satisfying the ordinary one. A pet-controlled rooted
sprite bypasses both. Repeated casts and cursor queries are not cached;
disappearing pointers that native code would dereference are explicit errors.
`predicate264`, `field3c6c` and `field353c` intentionally retain raw names:
shared false-return export aliases do not establish their full semantics.

**Goal involvement.** `AlreadyInvolvedWith(target,event,override)` returns
false without reading target/goals when event is in 24..37 inclusive or
override is true. Tug supplies event 19 and false.

First inspect the **other pet's** alignment goals, up to ten slots of stride
`0x140` in its goal manager (`+0x3d50`, request storage `+0x14`). A slot's
goal registry index is at `+4`, secondary pointer at `+0x24`, priority at
`+0x38`. The first index -1 ends this scan immediately. For a non-null
secondary, resolve the registered goal and require nonzero byte `+0x14`
and a pet secondary. Slot zero passes regardless of priority; later slots
require priority at least 98. The secondary need not be the actor: this
tests the other pet's participation in an alignment goal, not just this pair.
An invalid/null registry entry reached with a non-null secondary would be
dereferenced natively and raises an explicit browser error.

Only if that check fails, inspect the **actor's** ten slots. Here -1 does
**not** terminate scanning. Skip indices -1 and 65; for other indices require
priority at least 98, then compare primary (`+0x14`) followed by secondary
(`+0x24`) against the target. A primary match skips the secondary read.
Index 65 is a registry index, not a goal class ID, and this exclusion does
not apply to the other pet's alignment scan.

**Age reader.** `GetPetBiorhythm2(target,index)` tests the target's pet
predicate and returns 50 for nonpets. For pets it reads the target's
biorhythm entry (stride `0x2c`) through virtual value getter `+0xc`.
The reader object does not replace the target. Adult-pair checks continue
to use channel 8, own age at least 50 and partner age at most 30, preserving
their existing short-circuit order. Actual XBrain evolution remains a
primitive value-provider boundary; the probe supplies explicit values.

**Snapshot and validation.** Enable `useNativeWorldContext`; native
willingness is not required because these methods make no random draws.
It uses the existing `foodScene` area/case observations, `scene.grabbing`,
`scene.controlSprite`, `scene.hostSprite`, grabbability/rooted/raw fields,
each pet's `goalSlots`, `registeredGoals[index].field14`, and
`willingness.biorhythms[8]`. The template has ten inactive slots per pet,
an empty registry and age-channel values of 30. These are synthetic
observations, not recovered active gameplay state. Goal references are
resolved only when their native branch reads them; trace serialization
does not dereference skipped references.

The returned trace adds `worldContextCalls` and `worldContextSpatialCalls`.
The mode replaces only the supplied `strongContainer`, `alreadyInvolved`,
`actorAge` and `partnerAge` outcomes. The initial `age` gate, secondary
virtual `+0x18` predicate, raw scene/goal acquisition, RTTI cast results and
goal-registry flags remain supplied. No scheduler or native goal is executed.

Validation passes **389 script groups**, **76 save-parser groups** and
**140 targeted native/server tests**. Both browser workflows pass at
**390 and 1280 pixels**. A combined fixture runs all six native modes,
returns filter **85**, performs five relationship evaluations and one each
of toy search and food placement, and consumes exactly **`[0,200,0]`**.
Holder/container overrides, goal rejection before discovery, retained toys
after age rejection, invalid registries, trace clearing, legacy restoration,
unchanged JSON/storage and no network writes are covered.

#### Native favorite-toy acquisition

[favorite-toy.js](../web/favorite-toy.js) implements
`Personality::GetFavoriteSprite` and the availability check in
`PetSprite::GetFavoriteToy`. [toy-probe.js](../web/toy-probe.js) connects these
to the existing generic finder and ordinary-container helper. The new
**Native favorite-toy finder probe** on `/scripts` is deliberately separate
from tug filtering: native `FindTugToy` always requests favorite=false.

| Method | VA / ordinal | Bytes | SHA-256 |
| --- | --- | --- | --- |
| `GetFavoriteSprite` | `0x52fe20` / 4361 | `0x2a8` | `87d5b05561cb5b218049c42500b537cc831b38860c3f2fd189b5003167e12898` |
| `GetFavoriteToy` | `0x5755c0` / 4362 | `0x10e` | `369cd0c6604beac2b60b24fa96e11f16f66c52fa8899fbea5e9ecbf5545e7322` |

These complete bodies, the already-pinned raw Host body at `0x4c0c90`,
extra-exclusion construction and decisive call/branch instructions are
covered in [native tests](../tests/test_sprite_inventory.py).

**Ranking is driven by saved keys, not the scene candidate order.**

1. Visit the association matrix's sprite keys in stored order. Each key's
   signed class ID is at row `+0x20`, stride `0x24`.
2. For each key, scan the global sprite registry (`0x66a85c`, count
   `0x66a860`) from the beginning. Stop at the first matching signed class
   ID from virtual `+0x188`, then reload that slot. A later instance of the
   same class is not considered if the first fails subsequent tests.
   The key GUID is not part of this initial registry search.
3. Reject a null cast result, a pet (`IsThisAPet`, virtual `+0x26c`), a
   nonmatching adjective 0, or adjective 2 equal to 5 or 3. The latter are
   separate ordered reads. Toy acquisition requests adjective-0 type 6.
4. Sample native `time(0)`, query the empty singleton, and repeat the pet
   classification before constructing the sprite descriptor. Reuse the
   native raw attitude calculation: descriptor similarity plus association
   preference, signed addition and clamp to 0..100. The association lookup
   uses the resolved sprite's identity, not the loop row's value directly.
   Affinity is not used for this ranking.
5. Start the best score at zero and replace the winner only for a strictly
   larger score. Ties keep the first saved key; all scores zero yields null.

There is no random draw in this ranking. Descriptor modifier updates flow
from one evaluated row to the next, including rows that do not win. The
browser returns those updates on a cloned working descriptor and does not
modify the input personality. A don't-care descriptor comparison can skip
an update; simply attaching a modifier to an ignored record does not prove
that the record is read. The epoch-seconds sample is distinct from the
millisecond clock used for modifier decay.

**Availability does not rerank.** After acquiring the favorite, even if it
is null, `GetFavoriteToy` calls:

```text
GetAllToys(recursive=true, holder=null, output, extraExclusions=true, append=false)
```

The five stack arguments are verified at `0x57560a`; the decompiler's apparent
four-argument signature is incomplete. The method returns the favorite only
if that exact pointer occurs in the resulting list. A different instance
of the same class does not count, and an unavailable winner does not promote
the next-highest preference. Deletion is not a ranking gate, but the
availability collection screens deleted sprites.

**Recursive Host flag 2.** The traversal is ordered depth-first, parent
before children. An initially null slot is skipped without screening.
For a non-null entry, screen it and, if accepted, append the reloaded
original slot. Independently of that match result, reload the slot again
and check root byte `+0x3438`. Nonzero descends into the embedded Host at
`+0x3430`, using the same flag and match. Thus a rejected or deleted
container can still expose eligible children. A slot that becomes null
after screening reaches a native dereference and is an explicit error,
not a silently skipped subtree.

The browser uses an iterative stack to preserve that order without a
JavaScript call-stack limit. Duplicates are retained, not globally marked
visited. Cycles and oversized walks stop with a 65,536-entry aggregate
inspection-budget error rather than returning a partial success.

`GetAllToys` still performs its separate flat pet scan and flat pet-host
passes after the area traversal. Those pet-host calls use flags zero even
when the initial area scan was recursive. A toy can consequently appear
twice when recursion already visited its pet host. The optional extra
exclusions, appended after the original three tests, are adjective 2 != 33
and adjective 8 <= 99. Neither changes ordinary generic toy collection.

**Browser probe.** The template shares the existing sprite/personality/scene
schema; unrelated tug-filter fields are not used. `globalSprites` gives the
ordered global registry, `foodScene.children` the area, `scene.children`
each host's children and `scene.hostEnabled` the boolean observation of the
native host-enabled byte. Registry membership, host membership and host casts
remain independently supplied observations, not inferred from one another.

`preferFavorite` controls the actual generic finder's favorite branch:

- Default `randomSequence:[100]` gives draw 25, fails the 25-percent test
  and returns the acquired favorite, even if the requested adjective match
  would reject it.
- `[96,200,0]` gives draw 24, continues to ordinary collection, skips shelf
  expansion and selects the sole surviving candidate.
- An unavailable or ordinarily contained favorite skips the 25-percent draw.
  Normal collection/filtering then decides the result.
- `preferFavorite:false` never reads favorite registry or epoch-time inputs.

The result includes favorite ranking rows, availability collections, generic
screening, spatial/container queries, descriptor updates and every consumed
random sample. Invalid reached inputs, native empty-link division by zero,
missing registry pointers and random exhaustion remain explicit. Global
registry probing also has a 65,536 row/instance-inspection budget; neither
budget claims a native allocation limit.

Validation passes **413 script groups**, **76 save-parser groups** and
**144 targeted native/server tests**. The combined tug and separate favorite
UI workflows pass at **390 and 1280 pixels**, including stable ranking,
unavailable winners, rejected-host recursion, ordinary fallback, trace reset,
errors, unchanged inputs/storage and no network writes. Live registry/scene
acquisition, other Host flag combinations, native pointer ownership and
automatic gameplay remain outside this reconstruction.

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
Preference coverage adds neutral/pet/object branches, sprite-row averaging,
timestamp maxima, categorical descriptors, overlap-dependent weights,
clamp-before-overlap ordering and the tug filter's `(100, 100)` requests.
Default-tail construction, serialized sprite values and ordered modifier
updates are also pinned by native checks and executable browser tests.
Complete tug-filter coverage adds constructor policy flags, common gates,
both event paths, chance boundaries, search fallback, relationship checks,
native callback order, target retention and final priority/score arithmetic.
Willingness coverage adds independent biorhythm checks, relationship field
zero, ordered emotions, finickiness/cursor/food/predicate precedence and
a shared raw random stream across the helpers and filter.
Relationship-memory coverage adds GUID-versus-class familiarity, raw sprite
attitude, active affinity pairs, repeated shell checks, trainable-treat
boundaries, event-22 request projection and descriptor state shared with scoring.
Regeneration is byte-identical,
and all 400 original module hashes remain unchanged. The preference probe
does not change gameplay decisions or save contents.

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
