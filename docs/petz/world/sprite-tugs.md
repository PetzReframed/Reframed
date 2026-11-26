# Sprite base: tug toys

[Documentation](../../README.md) | [World](README.md)

The traced engine base `Sprite_Tugs`: hold projection, the shared tugging update, two-point alignment, rotation toward the pet, the player's tug, and how a pet gathers, selects and acquires a toy to tug.

## Traced engine base: `Sprite_Tugs`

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

These are not bowl counters. The shared alignment/placement helpers
identify `+0x3c68/+0x3c6c` as the toy's mouth/hand model-ball selectors
(13/16 initially), and `+0x3c74` as the alignment target-distance cap.
Those selectors are distinct from the hold method's model ball 4 and the
pet's universal-ball IDs below. The fields' complete lifecycle and original
source-level names have not been reconstructed.

### Hold projection, attachment and update order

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

### Shared `ToySprite3D::RunUpdateTugging`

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

### Closest-pet selection and universal-ball mapping

`FindClosestPet` (`0x4ed080`, slot `0x2f4`) queries global `0x66a820`
with `PetzMatch` table `0x5a76e0` through helper `0x41b6b0`.
Query failure returns null. On success it starts with selected index zero
and best score `INT_MAX`, then evaluates virtual `GetToyDistFromPetMouth`
(`0x304`) in list order. Only a **strictly lower** score replaces the
selection: ties preserve the first candidate. It frees the candidate buffer.

There is **no local maximum-distance cutoff**, including no comparison
against the constructor's `+0x3c74 = 100`. This is not a claim that the query
scope accepts every pet; that query's internals remain separate. The distance
helper is traced below. The success path relies on the query supplying
a usable list.

`GetSnapToUBall` (`0x4edbc0`, slot `0x314`) reads adjective 2:
value 18 returns universal-ball numeric ID 19; every other value returns
ID 3. Tug Toy's value 35 therefore uses universal ID 3, subsequently
converted through the pet. This is not the toy's hold model ball 4.

### Shared two-point alignment and placement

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

#### Profile defaults and override rules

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

#### Equal-point gate and initial orientation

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

#### Two scale-fitting passes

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

#### Final projection, anchoring and state copy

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

#### Mouth/hand placement and distance queries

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

Native bytes remain authoritative where decompilation loses Point return
buffers, endpoint arguments or floating-point operands. The next trace
extends this to pet-facing rotation and user-tug entry/cleanup, not the
entire pet state machine or browser integration. No original binary was
executed or changed.

### Pet-facing rotation modes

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

### Held-to-pet angular calculation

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

### Verified user-tug pointer lifecycle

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
  `0x52e620/0x52e6c0`. These helpers target the shell-owned
  `MMouse.VxD` controller through `DeviceIoControl` commands 3 and 7,
  not the sound mixer. A null driver handle returns without device effects;
  the driver commands' broader timing semantics remain separate.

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

### User-tug update decisions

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

#### Distance samples and update ordering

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

#### Feedback draws happen before cursor-hold testing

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

#### Cursor loss: attachment before finish selection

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

#### Excessive-pull branch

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

#### Script gate and normal action transitions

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
again with an output pointer and ignores its result. The command is
identified as `targetSprite4`; its target-set/clear behavior is traced
below. The corresponding browser behavior is not implemented.

#### Action maps and plan completion boundary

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
streams, and species maps/fallback.

## Native toy gathering and selection

[toy-search.js](../../../web/petz/toy-search.js) implements the nonrecursive,
no-extra-exclusion `GetAllToys` branch used by `GenericFindToyMatch`, together
with the generic finder's decision order. It also supports the
[recursive, extra-exclusion branch used for favorites](#native-favorite-toy-acquisition).
This replaces another supplied
outcome in the read-only tug probe; it does not run the original game.

The following exact native bodies exclude trailing alignment bytes. Export
names/ordinals, body hashes, dispatch slots and decisive instructions are
pinned in [native regression tests](../../../tests/petz/test_sprite_inventory.py).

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
   this chance. The acquisition callback can use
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

## Native tug world context

[sprite-context.js](../../../web/petz/sprite-context.js) reconstructs holder discovery,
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
6. If the host casts to null, return false. Otherwise reread the cast;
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

## Native favorite-toy acquisition

[favorite-toy.js](../../../web/petz/favorite-toy.js) implements
`Personality::GetFavoriteSprite` and the availability check in
`PetSprite::GetFavoriteToy`. [toy-probe.js](../../../web/petz/toy-probe.js) connects these
to the existing generic finder and ordinary-container helper. The new
**Native favorite-toy finder probe** on `/scripts` is deliberately separate
from tug filtering: native `FindTugToy` always requests favorite=false.

| Method | VA / ordinal | Bytes | SHA-256 |
| --- | --- | --- | --- |
| `GetFavoriteSprite` | `0x52fe20` / 4361 | `0x2a8` | `87d5b05561cb5b218049c42500b537cc831b38860c3f2fd189b5003167e12898` |
| `GetFavoriteToy` | `0x5755c0` / 4362 | `0x10e` | `369cd0c6604beac2b60b24fa96e11f16f66c52fa8899fbea5e9ecbf5545e7322` |

These complete bodies, the already-pinned raw Host body at `0x4c0c90`,
extra-exclusion construction and decisive call/branch instructions are
covered in [native tests](../../../tests/petz/test_sprite_inventory.py).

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

## Concrete Tug Toy initialization and sound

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
[tooling notes](sprites.md#preferred-local-pyghidra-workflow). Source bytes remained
unchanged.

Eleven new byte-level tests pin constructor/dispatch, rotation aliases,
hold and attachment paths, shared tugging branches, profile differences,
rotation evaluation order, closest-pet ties, universal-ball selection,
concrete inheritance, initialization and foley. All 14 targeted checks,
including existing milk/parent-rotation checks, pass. The subsequent
two-point solver and placement trace above adds its own focused coverage;
the verified user-tug entry/cleanup slice extends this further, while full
attachment ownership and browser tugging behavior remain separate work.
