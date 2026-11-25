# Sprite bases: clocks, pillows and throwables

[Documentation](../../README.md) | [World](README.md)

Traced engine bases `Sprite_Cloc`, `Sprite_Pill`, `Sprite_Stic`, `Sprite_Hoop`, `Sprite_Dirt`, `Sprite_Toss` and `Sprite_WCan`, with the routine addresses for each behaviour.

## Traced engine base: `Sprite_Cloc`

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

### Initialization and dirty marking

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

### Drop-to-mount eligibility and its failure path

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

### Face rectangle and removal labels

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

### Drawing uses real local time, not a game timer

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

### Six concrete descendants, not six identical clocks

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

## Traced engine base: `Sprite_Pill`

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

### Grabbed animation update

After `AlpoSprite::RunUpdate`, the method tests the filmstrip queue first.
Only when exhausted does it query `GetGrabbing`. A non-null result causes
`GrabbedA` to be appended if that pointer equals the global CursorSprite
or root DWORD `+0x3320` is nonzero. The getter is queried twice on this path.
As with the previously traced food and brush behavior, the source meaning
of `+0x3320` remains unresolved; do not rename it to an assumed pet/held flag.

There is no reset, random draw, direct foley call or resting-group push in
this update. Every path ends with `UpdateFilmstripAndRect`.

### Drop testing is not a side-effect-free query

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

### Shared removal, with two concrete bypasses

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

### Six concrete initializers and resource loaders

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

## Traced engine base: `Sprite_Stic`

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

### Resting rotation: the true branch differs from bone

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

### Three hold-point interfaces and fixed attachment outputs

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

### Stick and Driftwood initialize LNZ before the boolean gate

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

### Concrete foley preserves two sound banks and contact ordering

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
A later [persistent PyGhidra batch](sprites.md#preferred-local-pyghidra-workflow) defined
the verified entry in the analysis database and decompiled it successfully.
The definition persisted, with identical pseudocode after reopening.

## Traced engine base: `Sprite_Hoop`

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

### Hold magic is not an absolute screen position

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

### Grabbability is tested after the parent updates the filmstrip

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

### Pet drops replace only the first animation argument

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

### Gold and Silver share all behavior and initializer values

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

## Traced engine base: `Sprite_Dirt`

`Sprite_Dirt : ToySprite3D` is executable-owned, with no installed direct DLL
descendants. Its 206-pointer primary table at `0x5aeec0` changes deletion
slot `+0x0` and `GetClassID` at `+0x188`, then adds `InitDirt` at `+0x334`.
The Host table at `0x5aee8c`, root offset `+0x3430`, overrides update.
The constructor at `0x499ef0` clears Clipable (`+0x3665`), Grabable
(`+0x3667`) and Saveable (`+0x366a`). `GetClassID` returns short 203.
The Clipable name is independently anchored by the exported getter at
`0x420620`, not inferred from the dirt's appearance.

### Initialization and scene insertion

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

### Update and rotation controllers

`RunUpdate` at `0x49a0a0` receives the Host subobject. It clears root bytes
`+0x384`, `+0x214`, `+0x2cc`, in that order, adjusts back to the root,
then tail-jumps to `ScriptSprite::PopScript` at `0x4826c0`.

These are `Fudger +0x34` aiming-bypass bytes for roll, yaw and pitch,
respectively: the controllers begin at root `+0x350`, `+0x1e0`, `+0x298`.
Clearing them removes the aim bypass; it does not zero the rotations,
targets or velocities. The shared bypass behavior and channel mapping are
also covered by [native update-order tests](../../../tests/petz/test_eye_update_order.py).
There is no local parent `ToySprite3D::RunUpdate` call or separate filmstrip
update. The shared `PopScript` pipeline remains responsible for its own
script, controller and geometry work.

### Digging is gated; filling resets first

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
resource keys remain to be traced. The port's Sprite_Dirt (construction, Init,
RunUpdate, GetDirtHere and both throws) is described in
[Sprite_Hole and MakeHoleHere](toy-interactions.md#sprite_hole-and-makeholehere).

## Traced engine base: `Sprite_Toss`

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

### Launch threshold and pass count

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

### Active flight, pauses and landing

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

### Off-screen turnarounds and final-pass timing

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

### Concrete disks: defaults and sounds, not separate flight algorithms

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

PyGhidra
recovered the initially missing Green initializer after explicit
function definition. Native stack operations, signed divisions and complete
method bytes resolve the decompiler's ambiguous launch/count temporaries.
This establishes native behavior; it does not yet implement a browser disk.

## Traced engine base: `Sprite_WCan`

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

### Held-object gate and contact geometry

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

### Pour transitions are distinct from effect timing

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

### Target effects and differences from mist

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

### Host entry and concrete sound ownership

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
