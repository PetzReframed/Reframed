# Native behavior-trait values

[Docs index](README.md) | [Behavior workbook](spreadsheets.md#behavior-properties-and-state-machine-workbook)

This milestone follows the workbook's trait names into native Petz 5 data and
implements a shared **temporary-modifier update** and the explicit
**GetTraitValue2 value-field read path**, not a personality engine.
Native range mapping now consumes that same source/local read projection.
The save inspector also decodes stored association memory and exposes its
normalized native lookup and personality-attitude projection separately from
live goal selection.
All executable inspection was read-only. Addresses refer to the supplied
Petz 5 executable, image base `0x400000`.
Executable SHA-256:
`908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab`.

## Name-table order

The 22 workbook labels occur in the same order in the pointer array at virtual
address **`0x63a7b8`**, file offset **`0x23a7b8`**. Its 22 pointers occupy
88 bytes through `0x63a80c`. This is stronger evidence than finding the strings
individually; it corroborates the workbook's name-table ordering.

| Index | Name | Index | Name |
|---:|---|---:|---|
| 0 | Liveliness | 11 | Messiness |
| 1 | Playfulness | 12 | Quirkiness |
| 2 | Independence | 13 | Insanity |
| 3 | Confidence | 14 | Constitution |
| 4 | Naughtiness | 15 | Metabolism |
| 5 | Acrobaticness | 16 | Dogginess |
| 6 | Patience | 17 | LoveDestiny |
| 7 | Kindness | 18 | Fertility |
| 8 | Nurturing | 19 | LoveLoyalty |
| 9 | Finickiness | 20 | Libido |
| 10 | Intelligence | 21 | OffspringSex |

[`BEHAVIOR_TRAIT_NAMES`](../web/goal-selection.js) preserves this order in a
frozen array. These are not the nine saved brain channels already decoded by
the pet inspector. Names/order do not verify the workbook's behavioral notes,
genetic inheritance rules or the effects of extreme values.

## Storage and read path

- `GoalDescriptor` construction at `0x532a90..0x532b98` allocates 22
  `DataValue` entries, each 32 bytes (`0x20`).
- `Personality::GetBehavioralAttitude`, `0x530350..0x5303dd`, follows the
  pointer chain through offsets `+0x14`, `+0x4b64`, then `+0x5bb84`. A
  non-null descriptor supplies its array at `+4`; the requested index is
  multiplied by 32. These are runtime object offsets, **not save-file offsets**.
- If that descriptor is null, the native function constructs `DataValue(50,0)`.
  This is a verified native fallback, not permission for our save parser to
  replace missing/corrupt fields with invented personality values.
- `CharacterSprite::GetTraitValue2`, `0x4b8ca0..0x4b8d1d`, obtains the
  other supplied character's personality via virtual slot `+0x2ec`, copies a
  behavioral attitude, updates the local value, and adds its base and modifier.
- `DataValue::operator=`, `0x4be340..0x4be38f`, calls `Update` on the **source**
  before copying base, modifier, period and other fields. It does **not** copy
  the stamp at `+0x1c`. The copy constructor at `0x4be180` is different: it
  resets modifier/period and copies the stamp.

Consequently, one `Update` call is not equivalent to a trait read. The
projected read implementation below preserves the source update, destination
initialization, subsequent local update and separate clock calls.

## Recovered modifier update

`DataValue::Update` is at `0x4be1f0..0x4be286`.
The implemented projection of its state is:

| Probe field | Native offset | Meaning used here |
|---|---|---|
| `base` | `+0x04` | Signed word used in the resulting base-plus-modifier value |
| `modifier` | `+0x14` | Signed temporary adjustment |
| `period` | `+0x18` | Field multiplied by 60 to obtain the decay divisor |
| `stamp` | `+0x1c` | Unsigned timestamp compared with the derived current tick |
| `flag12` | `+0x12` | Raw byte; any nonzero value bypasses this update |

The full semantic meaning of `flag12` and other inherited `DataValue` fields
is not established here. This projection is not a serialized 32-byte structure.
Constructors use period 60; the explicit-value constructor starts with modifier
and stamp zero.

The native operation:

1. If `flag12 != 0` or the modifier is zero, return **without reading a clock**.
2. Read unsigned `timeGetTime` milliseconds and compute
   `tick = floor(milliseconds / 17)`. The import is at `0x5a7624`; the native
   multiply-high/shift uses constant `0xf0f0f0f1`. This is not a 60-Hz frame
   counter or elapsed time since loading a pet.
3. If the stored unsigned stamp is greater than or equal to the tick, return.
4. Compute `duration = period * 60` and
   `steps = floor((tick - stamp) / duration)` using unsigned division.
5. Move the signed modifier toward zero by `steps`, stopping at zero.
6. Store **`stamp = tick + duration`**, including when `steps == 0`.
   Addition wraps to unsigned 32 bits.

For explicit `{base:50, modifier:12, period:60, stamp:0, flag12:0}`:

| Milliseconds | Tick | Modifier after update | New stamp | Base + modifier |
|---:|---:|---:|---:|---:|
| 16 | 0 | 12 | 0 | 62 |
| 17 | 1 | 12 | 3601 | 62 |
| 61199 | 3599 | 12 | 7199 | 62 |
| 61200 | 3600 | 11 | 7200 | 61 |

Each row starts from the same explicit input; these are not consecutive calls.
For a sequence, the first 17-ms call advances the stamp to 3601. A call at
tick 3601 then does nothing, and tick 3602 performs another **zero-step**
update and moves the stamp to 7202. Do not replace this with accumulated
fractional decay, smooth interpolation or an assumed once-per-frame update.

### Numeric boundaries

[`stepBehaviorValue`](../web/goal-selection.js) takes explicit state and a clock
callback. It returns `{state, value, tick, steps, updated}` without mutating
the input. `tick` is null when the native gate avoids the clock. Errors and
clock-callback failures propagate; there is no wall-clock or random fallback.

The research API requires signed 32-bit base/modifier, an unsigned 32-bit
stamp/clock sample, a byte flag, and a positive period of 1..71582788 so
`period * 60` fits unsigned 32 bits. Zero, negative and overflowing divisors
are rejected explicitly rather than reproducing faults or unsupported wrapping.

The implementation preserves:

- Native unsigned stamp comparison, including a clock wrapping back to zero.
  No invented rollover recovery.
- Signed 32-bit base-plus-modifier addition, with no guessed clamp to 0..100.
- The `INT_MIN` modifier edge: native `NEG` remains negative, so the following
  signed comparison takes the zeroing branch even with zero decay steps.
- The zero-step timestamp advance and timestamp-addition wrap.

## Projected GetTraitValue2 read

The default constructor at `0x4be090..0x4be0c2` initializes the local value
with base -1, modifier 0, period 60, stamp 0 and flag12 0. The getter calls this
constructor at `0x4b8cbd`; it does **not** use the copy constructor.

The confirmed value-field sequence is:

1. Initialize that fresh local, including its zero stamp.
2. Resolve the supplied other character's behavioral attitude. With a
   descriptor, this is the selected entry in its 22-value array. An explicitly
   absent descriptor instead creates the native temporary `DataValue(50,0)`.
3. Assignment calls `Update` on that source. Copy its base, modifier, period
   and flag12 into the local, but leave the local stamp at zero.
4. Call `Update` on the local at `0x4b8ceb`, using another clock sample if its
   gates permit. Return the signed-32-bit sum of local base and modifier.
   This second decay does not change the source.

[`readBehaviorTrait`](../web/goal-selection.js) takes an explicit source
projection and the same clock callback as the update primitive. It returns
`{value, usedDefault, source, local}`; `source` and `local` each contain a full
`stepBehaviorValue` result. The helper does not mutate its input. `source.state`
is the state that native assignment would leave in the source; `local.state`
is a separate, disposable read result, not a state to write back into a pet.

Only explicit `null` selects the verified absent-descriptor path. Undefined,
malformed and out-of-range inputs still fail. When `usedDefault` is true,
`source` represents the native temporary default, not a recovered saved trait.
The other-character lookup, native object ownership and saved-data acquisition
are still outside this API.

For base 50, modifier 12, period 60, stamp 0 and flag12 0:

| Clock samples, in consumption order | Source modifier / stamp | Local modifier / stamp | Returned value |
|---|---|---|---:|
| 61200, 61200 | 11 / 7200 | 10 / 7200 | 60 |
| 17, 61200 | 12 / 3601 | 11 / 7200 | 61 |
| 61200, 122400 | 11 / 7200 | 9 / 10800 | 59 |
| 61200, 0 | 11 / 7200 | 11 / 0 | 61 |

Each row starts from the same source state. The first row differs from a
single update's value 61 because the local starts at stamp zero. Even a source
held by a future stamp can supply a modifier that then decays in the local.

Clock consumption is not always two calls:

- A zero modifier or nonzero flag12 bypasses both reads: zero samples.
- If the source update clears the modifier, the local needs no clock: one sample.
- If the modifier survives, both stages read a sample, even when a stamp
  comparison subsequently prevents an update: two samples.
- An absent descriptor's zero-modifier temporary consumes no clock samples.

Samples need not increase; unsigned clock rollover retains the native behavior.
There is no internal `Date.now()`, sample reuse or guessed elapsed-time step.
If the second callback fails, the error propagates without partially changing
the caller's state. Other `DataValue` methods, including the different copy
constructor, are not reconstructed merely by implementing this accessor.

## Native range mapping

Two exported names identify the independently reconstructed mapping:

- `CharacterSprite::Map0To100ToRange`, `0x4b8c10..0x4b8c51`, maps an explicit
  signed integer to two ordered signed-integer endpoints.
- `CharacterSprite::MapTraitToRange`, `0x4b8b40..0x4b8c01`, first performs the
  same default-local/source-assignment/local-update sequence described above,
  but gets its **own** character's personality, not another supplied character.
  It maps the final local base-plus-modifier value, not the source value.

The state-based [`mapTraitToRange`](../web/goal-selection.js) returns
`{value, trait}`. `value` is the mapped integer and `trait` is the full
`readBehaviorTrait` result, including source/local states and clock details.
It still requires the caller to supply the correct source projection; it does
not implement native character lookup or load a saved personality.
[`map0To100ToRange`](../web/goal-selection.js) is the standalone numeric helper.

### Precision and conversion evidence

The program's PE entry point is `0x59449a`. Its startup path calls `0x59461c`
at `0x59451d`; that routine calls `_controlfp(0x10000, 0x30000)` through the
thunk at `0x594632`, import `0x5a7334`.
[Microsoft's control-word documentation](https://learn.microsoft.com/en-us/cpp/c-runtime-library/reference/control87-controlfp-control87-2?view=msvc-170)
identifies these as `_PC_53` and `_MCW_PC`: **53-bit precision**, not x87's
possible 64-bit significand mode. The reconstruction follows this startup
precision and normal round-to-nearest arithmetic. External changes to the FPU
environment are not modeled.

The multiplier is the stored binary64 value **0.01** at `0x5a89e8`, with
little-endian bytes `7b14ae47e17a843f`. Reversal subtracts from binary64 **1.0**
at `0x5a9540`. The final conversion calls the `_ftol` import at `0x5a73b0`
through `0x594300`: truncate toward zero, use the low 32-bit result in EAX,
then add the lower endpoint as an integer.

The helper preserves the instruction order:

1. Compare the signed endpoints. If the last is not greater than the first,
   swap them and enable reversal.
2. Subtract lower from upper with **signed-32-bit wrapping**.
3. Multiply the input by the stored binary64 0.01.
4. If reversed, compute `1.0 - ratio` as a separate floating-point operation.
5. Multiply that ratio by the signed wrapped span.
6. Truncate the product and retain its low 32 bits **before** adding the lower
   endpoint. Wrap the integer addition to signed 32 bits.

Do not replace this with integer-percent arithmetic, rounded interpolation,
or `first + (last - first) * ratio`. These can change results. There is **no**
input clamp to 0..100 or output clamp to the endpoints:

| Input | First | Last | Native-order output |
|---:|---:|---:|---:|
| 58 | 0 | 100 | 57 |
| 35 | 100 | 0 | 64 |
| 50 | 1000 | 0 | 500 |
| -25 | 10 | 30 | 5 |
| 125 | 10 | 30 | 35 |
| 2147483647 | 1 | 2147483647 | 966367641 |
| 50 | -2147483648 | 2147483647 | -2147483648 |

The last two rows exercise integer wrapping, not useful gameplay ranges.
All signed-32-bit input/endpoint combinations keep the floating product within
the signed-64-bit conversion range. Retaining EAX before endpoint addition
avoids losing low bits by adding to a huge JavaScript floating-point product.

For the original base-50/modifier-12 example with two 61200-ms samples, mapping
to endpoints 2 and 7 returns **5 from local trait value 60**. It still consumes
the two reads, even when endpoints are equal and the numeric result is
constant. Explicitly absent descriptors use trait value 50 before mapping;
they do not simply return 50 in every output range.

The nearby inverse-named `MapValueTo0To100Range` at `0x4b8c60` is not implemented
here. No per-trait output endpoints, live goal thresholds or trait-specific
effects have been invented from these general helpers.

## Browser probe and verification

Open `/scripts` and expand **Native behavior-trait value probe**.
The default operation remains **One modifier update**. The opt-in **Trait read**
and **Trait read and native range mapping** operations expose both stages,
their ticks/steps, and the actual number of clock samples consumed. Mapping
additionally shows the ordered endpoints, mapped value and underlying trait
value. A separate explicit absent-descriptor checkbox selects
the native default and disables inapplicable fields. Switching back restores
the existing update operation; it does not silently retain default mode.

All 22 names label the same calculations. Inputs are not
replaced by outputs; repeating a probe uses the same supplied state. It neither
reads saved traits nor runs an action, selects a goal, consumes randomness or
writes storage. The existing idle probe and script runner remain separate.

Tests in [`script-vm.test.js`](../tests/script-vm.test.js) cover name order,
clock gates, 17-ms and decay boundaries, both modifier signs, saturation,
immutability, native integer edges, invalid input and clock errors. The
multiply-high clock formula is compared against 100,001 sequential samples,
with the maximum unsigned sample checked separately. Read-path tests additionally
cover copy-versus-assignment timestamp semantics, distinct ordered samples,
zero/one/two clock calls, source/local independence, the explicit absent
descriptor, repeated reads, rollover and second-clock failures.

[`check_idle_browser.py`](../tests/check_idle_browser.py) covers all 22
selections in all three operations, displayed source/local and mapped results, unchanged inputs,
disabled-field handling, error recovery, no unwanted playback/writes/audio,
mobile layout and existing idle/script behavior.
The range regression compares **3,355 cases** against an independent Python
`Fraction` reference: arithmetic is exact between explicit 53-bit roundings,
with separate signed-integer conversions. Inputs cover -100..200, signed
extremes, forward/reversed/equal endpoints and span overflow. Fixed JavaScript
fixtures also protect the truncation boundaries and low-word addition order.
The installed script harness passed **164/164** groups. The Edge regression
passed all 3,355 numeric comparisons and all 22 labels in update/read/range
modes, while retaining the existing idle, storage, mobile and sniff-playback checks.

## Saved behavior snapshots

The `/pets` inspector now has a separate **Inspect saved behavior-trait
snapshot** option. It reads the whole local file, verifies the existing header
and delimiter-framed payload checksums, includes LNZ/brain inspection, and
displays all 22 saved behavior records. Default header-only inspection and the
older opt-in modes remain independent. This is not a new import or a running
personality simulation.

### Native serialization

`PetzInfo::StreamOut`, `0x4db450..0x4db7cf`, writes actual genomes earlier in
its miscellaneous-state section (`0x4db4f0` and conditionally `0x4db511`).
After the lowercase marker written at `0x4db589`, it writes:

1. The sprite descriptor from runtime pointer `+0x5bb80`, if present.
2. The goal/behavior descriptor from `+0x5bb84`, if present. This is the same
   field reached by the earlier `Personality::GetBehavioralAttitude` trace.
3. The `AssociationMatrix` from `+0x5bb7c`, if present; decoded by the separate
   [association inspection mode](#saved-association-memory).
4. The mixed-case `PfMaGiCpEtZIII` + NUL marker before subsequent family data.

The shared descriptor writer at `0x533850..0x53389b` writes a signed count and
dispatches each 32-byte runtime `DataValue` to its virtual stream writer.
`DataValue::StreamOut`, `0x4be430..0x4be48d`, calls `Update` before serializing
**23 bytes per record**, not a 32-byte memory dump:

| Serialized byte offset | Bytes | Runtime field | Inspector name |
|---:|---:|---|---|
| 0 | 4 | `+0x04` signed value | `base` |
| 4 | 4 | `+0x08` signed field | `field08` |
| 8 | 1 | `+0x12` raw flag | `flag12` |
| 9 | 4 | `+0x0c` signed field | `field0c` |
| 13 | 1 | `+0x10` raw flag | `flag10` |
| 14 | 1 | `+0x11` raw flag | `flag11` |
| 15 | 4 | `+0x14` signed modifier | `modifier` |
| 19 | 4 | `+0x18` signed period | `period` |

The reader at `0x4be490..0x4be4e8` reads those same fields. Neither operation
transfers the runtime stamp at `+0x1c`. The inspector therefore does **not**
invent a `stamp`, read a clock, decay the modifier or call the trait-read
helper. Its `storedValue` is only the signed-32-bit base-plus-modifier sum.
All raw signed words and flag bytes are retained, including values outside
the explicit runtime probe's supported period range. Original record bytes
and file offsets are available in the raw view.

These records are a saved phenotype/attitude snapshot, not raw chromosomes.
`Genome::CreateBehaviorAttitudes` at `0x4bcf30` obtains two behavior chromosomes;
the `GoalDescriptor` pair constructor at `0x532bc0` calls
`Chromosome::MapToPhenotype` at `0x4bd8f0`, which calls `Allele::Combine` at
`0x4bdd60`. That separate path contains random calls. It must not be rerun
merely to display existing saved values.

The external `petz-common` decoder names one marker-delimited node `Genome`.
That node label is not evidence that every byte in it is a chromosome: this
native trace identifies the stored descriptors in that region separately.

### Framing and limitations

[`inspectPetBehavior` / `readPetBehavior`](../web/pet-save.js) support the
observed **41 sprite records followed by 22 behavior records**. Their counts
and 23-byte records occupy 1,457 bytes. Other counts, including absent
descriptor variants, fail explicitly; they do not become default-50 traits.
Sprite records are skipped, not assigned unverified property names.

This mode is deliberately **delimiter-framed**, not a complete structural
decoder of the intervening state. Starting after the structurally read LNZ/
appearance block, it requires a unique mixed-case family boundary within the
checksum-covered payload, then a unique lowercase descriptor marker before
that boundary. Missing or duplicate markers, unsupported counts and records
crossing the boundary fail. Marker-like bytes inside opaque data cause
rejection rather than choosing a convenient match. A forged marker with a
matching additive checksum still does not prove authentic or intact data.

Opaque bytes before the descriptor marker and after the two record vectors
remain explicitly reported. Family data and the picture are not decoded.
An inspection failure clears the trait report and preview; it never silently
falls back to a successful-looking header report. Explicitly switching back
to an older mode still works independently.

No snapshot fields are applied to gameplay or browser storage. The separate
manual appearance preview continues to send only its existing LNZ inputs,
not the trait records or complete save.

### Verification

The actual Chip and Jester snapshots each contain 41 sprite and 22 behavior
records. Their opaque descriptor tails differ: 178 and 1,163 bytes in the
inspected copies. This is not treated as a fixed tail size.

- [`pet-save.test.js`](../tests/pet-save.test.js): **42/42** groups passed,
  including packed fields, signed overflow, arbitrary raw flags/periods,
  absent timestamps, view offsets, unsupported counts, missing/ambiguous
  markers, boundary truncation, size limits and unchanged old modes.
- Original-copy unit regressions: **9/9** passed.
- [`check_pet_traits_browser.py`](../tests/check_pet_traits_browser.py):
  all **44 real behavior records** independently unpacked and compared with
  displayed fields and raw bytes. Also covers error clearing, switching modes,
  clearing a delayed read, visible-report mobile width, unchanged input files,
  storage sentinels and no upload/write requests.

Run the real-file check with the supplied installation available:

```powershell
python tests\check_pet_traits_browser.py
```

## Saved association memory

The separate association option on `/pets` includes the behavior snapshot and
decodes its previously opaque descriptor tail. It shows all five sections as
raw JSON and allows a lookup using a stored signed-16-bit goal code and either
no target or a saved sprite identifier. Association mode takes precedence over
behavior, appearance, state and header modes; turning it off restores the
selected older mode. Defaults are unchanged.

### Native layout

The export `AssociationMatrix::StreamOut`, `0x533dd0..0x533fdc`, identifies
the object at `PetzInfo` field `+0x5bb7c`. The call is at `0x4db5b6`, immediately
after the two saved descriptor vectors and before the family marker.
`StreamIn` starts at `0x533fe0`. This corrects the earlier generic description
of this object as another behavior descriptor.

Five consecutive sections each begin with a signed 32-bit count. All numeric
fields are little-endian. GUIDs remain 16 raw bytes, displayed as hex rather
than reordering them into a guessed textual UUID convention.

| Section | Serialized row |
|---|---|
| Sprite keys | Counted vector of signed 32-bit link indices, 16-byte GUID, signed 16-bit identifier |
| Goal keys | Counted vector of signed 32-bit link indices, signed 16-bit goal code |
| Values | Signed 32-bit association value |
| Timestamps | Signed 32-bit stored timestamp |
| Affinities | 16-byte GUID, four signed 32-bit fields, one byte flag (33 bytes total) |

The shared integer-vector writer is `0x533a20..0x533a68`. Sprite and goal rows
have runtime strides `0x24` and `0x14`, respectively; those are not serialized
row sizes. Affinity fields retain raw runtime-offset names `field10`,
`field14`, `field18`, `field1c`, and `flag20`; their meaning is not established.
Association timestamps are not the omitted `DataValue` runtime stamp.

| Supplied snapshot | Matrix bytes | Sprite keys | Goal keys | Values | Timestamps | Affinities |
|---|---:|---:|---:|---:|---:|---:|
| Chip | 178 | 4 | 1 | 4 | 4 | 0 |
| Jester | 1,163 | 19 | 14 | 38 | 38 | 1 |

Both matrices consume the entire descriptor tail, ending exactly at the
mixed-case family marker. No fixed offsets or tail lengths are assumed.
[`inspectPetAssociations` / `readPetAssociations`](../web/pet-save.js) reuse the
existing checksum/framing checks, require exact consumption and equal value/
timestamp vector lengths, and reject invalid links and impossible counts.
A cumulative **65,536-item browser budget** covers outer rows and vector
elements; this is a resource policy, not a recovered native format limit.
Behavior-only inspection still leaves this tail opaque and can succeed when
association inspection rejects it. It never silently falls back on failure.

### Normalized native lookup

[`lookupGoalAssociation`](../web/goal-selection.js) reconstructs the arithmetic
and ordered lookup in
`AssociationMatrix::GetAssociation(GoalToken const&, XTimestamp&)`,
`0x5318a0..0x531b15`. Inputs are a validated matrix, a resolved signed-16-bit
goal code, and explicit `null` or `{id, guidHex}` target. Output is
`{value, timestamp, indices}`; inputs are not mutated.

The native GoalToken index -1 maps to code 20000. Other indices resolve through
a goal registry entry's field `+0x28`. These codes are **not SCP action IDs or
goal-array indices**. Live registry, object identity and special-context
resolution are not implemented by this normalized helper.

- Use the first matching goal key, preserving duplicates and stored order.
- **Untargeted:** signed-32-bit wrapped sum of all linked values divided by
  the number of links, truncated toward zero. Duplicate links count repeatedly.
  The returned timestamp is the maximum under signed comparison, starting at
  zero; negative stored timestamps do not replace it.
- **Targeted:** find the first sprite key matching both GUID and identifier.
  Scan its links in sprite order, returning the value of the first link also
  in the goal key. Do not average. The returned timestamp stays **zero**.
- Missing goal, target or shared link returns native zero with no indices.
  This is an absence result, not a fallback for malformed input.
- An existing empty goal key on the untargeted path reaches native divide by
  zero at `0x531aff..0x531b02`. The helper throws an explicit error instead.

For values `[25,-10,30]`, timestamps `[100,200,-5]`, goal links `[0,1,2]`
and matching sprite links `[2,0]`, untargeted lookup returns value 15,
timestamp 200; targeted lookup returns value 30, timestamp 0, index 2.

This raw association bias is **not the final personality attitude or goal
weight**. `Personality::GetAttitudeTowardsGoal`, `0x52fd00..0x52fe1c`, combines
`BehaviorDescriptor::Similarity` with this lookup and clamps the result to
0..100. The [getter-specific projection below](#projected-personality-goal-attitude)
now resolves its similarity contribution. General similarity, full caller/context
resolution, reinforcement and affinity semantics remain unfinished.
The inspector does not learn, advance clocks,
write storage, upload saves or change gameplay/appearance.

### Verification

- Installed script harness: **179/179** groups passed, including five
  association groups covering ordering, duplicates, wrapping, signed timestamps,
  targeted lookup, native absence, empty-key faults and input/budget validation.
- Save harness: **46/46** groups passed, including four new groups covering all
  serialized sections, signed fields, offsets, every truncated matrix prefix,
  trailing bytes, malformed counts/links and older-mode independence.
- Original-copy harness: **9/9** groups passed.
- [`check_pet_traits_browser.py`](../tests/check_pet_traits_browser.py)
  independently unpacks both complete matrices: 23 sprite keys, 15 goal keys,
  42 values, 42 timestamps and one affinity. It compares every stored goal
  against every saved target and the untargeted branch, plus a missing goal,
  with an independent Python reference (310 lookup comparisons).
  Edge checks cover displayed results, input errors/recovery, invalidation,
  malformed-matrix isolation, cancellation, visible 390px layout, unchanged
  originals and no uploads/storage writes.
- The existing trait/idle Edge regression still passes all 22 labels across
  update/read/range modes and all **3,355** independent numeric comparisons.

## Projected personality goal attitude

The association form now has a separate, default-off **Also project native
personality attitude** checkbox. The raw association result remains visible,
alongside the similarity contribution, signed sum and clamped attitude.
Changing inputs invalidates the result; file/mode changes and clearing a
pending read cannot restore stale results. No live decisions are changed.

### Why this getter's similarity is 50

This is a property of the supplied executable's particular getter, **not a
guessed neutral personality or a claim that traits never affect the game**.
The trace of `Personality::GetAttitudeTowardsGoal(GoalToken const&,
XTimestamp&)`, `0x52fd00..0x52fe1c`, proves the following:

1. Allocate `0x2c0` bytes for 22 runtime `DataValue` entries; start with vector
   size zero and capacity 22 (`0x52fd1f..0x52fd3c`).
2. Resize the local vector to 22 at `0x52fd53`, calling `0x5343c0`. Its growth
   path at `0x534471..0x53448c` calls the element initializer at `0x5346c0`.
   That initializer calls `DataValue::DataValue()` at `0x534716` for every row.
3. The default constructor, `0x4be090..0x4be0c2`, sets base **-1**,
   `field08=0`, `field0c=100`, `flag10=1`, `flag11=flag12=0`, modifier zero,
   period 60 and stamp zero. Setting the descriptor vtable at `0x52fd58`
   does not populate goal-specific values. No intervening call fills them.
4. Call `BehaviorDescriptor::Similarity`, `0x5323d0..0x532491`, on the
   personality's descriptor at `+0x5bb84`, with that local descriptor as its
   argument (`0x52fd60..0x52fd7e`).
5. Similarity only includes rows where the source's `field0c` is nonzero
   and neither source nor comparison row is `DontCare`. The exported
   `Allele::DontCare` at `0x4bdc20..0x4bdc37` tests base == -1 on both of
   its flag branches. Every comparison row is therefore skipped.
6. With no participating rows, the fallback at `0x532486` reads **50** from
   `0x5b684c` (bytes `32 00 00 00`). This is in read-only `.rdata`, section
   characteristics `0x40000040`.

In the supported 22-record source layout, this result is independent of the
saved trait bases, modifiers and periods. The similarity loop never reaches
`DataValue::Overlap` (`0x4be290`) or `Allele::GetAdjustedWeight` (`0x4bdfb0`)
in this getter. In particular, it does not call the modifier update through
Overlap. Those general methods are identified but not implemented here;
other callers with populated comparison descriptors need their full behavior.

### Composition and boundaries

[`projectGoalAttitude`](../web/goal-selection.js) takes the same validated
matrix, resolved goal code and explicit target/null as association lookup:

```js
{
  value,       // Clamped 0..100 attitude
  similarity,  // Verified 50 for this getter
  signedSum,   // Signed 32-bit wrapped similarity + association.value
  association  // Unmodified lookup result: value, timestamp, indices
}
```

After destroying the local descriptor, the getter calls association lookup
at `0x52fdde`, adds similarity at `0x52fde3`, then compares the **wrapped**
signed result against 100 and zero at `0x52fde7..0x52fe09`. Do not clamp the
association before addition or perform an unbounded addition followed by clamp.

| Association | Signed sum with 50 | Attitude |
|---:|---:|---:|
| -51 | -1 | 0 |
| -50 | 0 | 0 |
| -49 | 1 | 1 |
| 0 | 50 | 50 |
| 49 | 99 | 99 |
| 50 | 100 | 100 |
| 51 | 101 | 100 |
| 2147483597 | 2147483647 | 100 |
| 2147483598 | -2147483648 | 0 |
| 2147483647 | -2147483599 | 0 |

Missing valid association keys contribute zero, yielding attitude 50.
Malformed matrices/identifiers and untargeted empty-key divide faults still
throw; they are never replaced with that result. Timestamp and matched indices
are retained exactly from the association branch. No clock is sampled by this
projection, and no synthetic saved trait timestamp is needed.

This reconstructs the getter's numerical result for an already resolved
goal/target and supported personality layout. It does **not** resolve native
GoalToken registries, special-context objects, live target identities, invalid
native pointers or absent-descriptor faults. It does not compute eligibility,
request priority or the final goal-request weight, nor update learned memory.

### Verification

Four new script groups cover both branches, complete result shape,
non-mutation, duplicate/order preservation, clamp boundaries, signed overflow,
native absence and explicit faults. **173/173** installed script groups,
**46/46** save groups and **9/9** original-copy groups pass.

The real-pet Edge regression independently compares **310 attitude results**
in addition to the existing 310 association lookups. It verifies the checkbox
defaults off, both displayed branches and timestamps, error recovery, result
invalidation, and returning to raw-only output. Synthetic, checksum-resealed
in-memory copies change all 22 trait bases/modifiers and set unsupported
runtime periods to -7: the projection remains unchanged without running trait
decay. Originals remain byte-identical; visible 390px layout, storage/privacy
and cancellation checks pass. Existing idle/trait checks still pass, including
all 3,355 independent range comparisons.

## Goal-token resolution and executable class labels

The inspector now labels saved goal keys and offers code/name suggestions
from [`NATIVE_GOAL_LABELS`](../web/native-goals.js). The catalog contains
**104 verified executable goal classes**, plus the reserved code 20000
(`No specific goal`). It is an immutable lookup table, **not a goal registry**.
Unmapped valid codes still work numerically; gaps such as 20044, 20050, 20077
and 20078 are not filled by inference.

### Class codes versus registry indices

Each cataloged no-argument constructor pushes its class code and calls
`Goal::Goal(short, char const*, bool, unsigned long)`, `0x51ae60..0x51aeb1`.
That base constructor stores:

| Runtime field | Content |
|---|---|
| `+0x20` | Registry index, initially -1 |
| `+0x24` | Library identifier |
| `+0x28` | Signed 16-bit class code |

For example, exported `GoalActNeglected::GoalActNeglected()` at `0x536450`
pushes code 20001 at `0x536460` and calls the base at `0x536465`. All 104
cataloged constructors pass library identifier **`0x44454620`**. Labels come
from exported class names, not guessed action names or localized display text.

`SBehaviorRegistry::RegisterGoal`, `0x50be90`, checks **library identifier
and class code** for duplicates, appends a clone when absent, then stores
`count - 1` at the goal's `+0x20`. Default registration at `0x50c390` likewise
searches before appending. The live pointer array is at `0x66b0c0` and its
count at `0x66b0c4`. Therefore neither catalog order, class-code arithmetic
nor the order of saved association keys establishes live registry indices.

`AssociationMatrix::GetAssociation` reads the token's signed index at `+4`:

- Index **-1** resolves directly to class code **20000**.
- Otherwise it indexes the live registry and reads that object's word at
  `+0x28` (`0x531990..0x5319c0` targeted; `0x531a69..0x531a99` untargeted).
- Other negative or out-of-range indices lead to a null dereference at
  `+0x28`. Our explicit projection rejects them instead.

The saved `GoalKey` and this association lookup retain only the class code,
**not the library identifier**. Inspector labels thus identify the known
executable class using that code, not proof of a unique class across arbitrary
external libraries.

The supplied snapshots contain these keys:

| Code | Executable label | Snapshot |
|---:|---|---|
| 20000 | No specific goal | Chip and Jester |
| 20004 | GoalAffectionToCursor | Jester |
| 20006 | GoalBeOnLedge | Jester |
| 20013 | GoalCatNap | Jester |
| 20016 | GoalChewOnSprite | Jester |
| 20025 | GoalEat | Jester |
| 20030 | GoalFollowSprite | Jester |
| 20031 | GoalGiveGiftSolo | Jester |
| 20034 | GoalGravityGame | Jester |
| 20035 | GoalGreetPet | Jester |
| 20039 | GoalGroom | Jester |
| 20074 | GoalPropUsed | Jester |
| 20085 | GoalSharpenClawsOnSprite | Jester |
| 20106 | GoalWatchClouds | Jester |

These labels do not implement the goals' filters, plans, animations or feedback.
For example, the verified `GoalIdle` class code is **20045**, not SCP action 45
and not a guaranteed registry index 45.

### Target identity

The same association function reads the token's target pointer at
`+0x14` (`0x5318b4`). Its branches are:

1. Null target or pointer equality with `Get_EmptySprite()` takes the
   **untargeted** averaging path. Exported `Get_EmptySprite`, `0x4eace0`,
   returns the global pointer at `0x66acf8`; this is an actual sentinel object,
   not a zero GUID or an arbitrary scene object.
2. Otherwise call virtual slot `+0x26c`, passing the target itself. In the
   relevant vtable this is `AlpoSprite::IsThisAPet`, `0x420b10..0x420b22`,
   which checks the argument and calls its `+0x10` virtual slot.
   `PetSprite::GetIsPetz` at `0x4cfdb0` returns true.
3. A pet uses its 16 raw GUID bytes at target `+0x39b4`; a non-pet uses
   **16 zero bytes**. No non-pet GUID is read.
4. Both use virtual slot `+0x188` for their signed 16-bit class ID.
   `PetSprite::GetClassID` and `ToySprite::GetClassID` at `0x492cf0` jump to
   `AlpoSprite::GetClassID`, `0x4a6fe0`, reading the word at `+0x3692`.

The main `XSound` vtables used here are `0x5b7648` for CharacterSprite and
`0x5b7e28` for PetSprite. Other exported secondary-subobject vtables are not
interchangeable when resolving these virtual slots.

A non-pet remains **targeted** even though its GUID is zero. Class ID alone
does not identify a particular pet; both the pet GUID and class ID participate
in matching. Do not infer pet/non-pet/EmptySprite classification from a saved
GUID or class code.

### Explicit resolution API

[`resolveGoalAssociationToken`](../web/goal-selection.js) reconstructs these
rules from an explicit registry projection and classified target:

```js
const resolved = resolveGoalAssociationToken(
  [20085, 20045, 20074], // Illustrative registration order, NOT the game's registry.
  { goalIndex: 2, target: { kind: "object", id: 7 } }
);
// {goalCode: 20074, target: {id: 7, guidHex: "00000000000000000000000000000000"}}
const attitude = projectGoalAttitude(matrix, resolved.goalCode, resolved.target);
```

Accepted targets are explicit `null`, `{kind:"empty"}`,
`{kind:"object",id}`, or `{kind:"pet",id,guidHex}`. Pet GUID hex is
case-insensitive and returned lowercase without UUID byte reordering.
Registry entries are signed 16-bit codes in registration order, retaining
duplicates. The 65,536-entry cap is a browser resource policy, not a native
limit. Input objects/arrays are not mutated.

This validates the entire supplied registry and token before returning a
resolution. It does not emulate native invalid-pointer fault ordering or
short-circuits on malformed runtime objects. Missing classification, malformed
GUIDs, bad codes/indices and oversized registries fail explicitly.

The helper is a research API for future callers, not a live registry loader or
a serialized GoalToken decoder. The existing inspector intentionally continues
to use saved identifiers directly. Actual runtime registration order, browser
world-object classification/identity and scheduling still need reconstruction;
constructing a fake registry from the catalog or saved-key order would be wrong.

### Verification

- All **104** shipped class labels were independently compared with the
  executable's export names, constructor arguments and library identifier.
- **179/179** script groups pass, including six new groups for catalog gaps,
  non-arithmetic registry order, the -1 sentinel, EmptySprite, pet/non-pet
  identity, unused-field bypass, immutability and explicit validation failures.
- **46/46** save and **9/9** original-copy groups still pass.
- Edge verifies 105 code/name suggestions, labels for all saved keys in both
  pets, usable unmapped codes, raw-data preservation and the visible 390px
  layout. Existing 310 association, 310 attitude, cancellation/privacy and
  3,355 range comparisons pass.
- The static-route/header unittest passes with the new module route; the
  restarted local server serves the module successfully.

## Still missing

Complete structural save/genome decoding; native trait acquisition and inheritance;
per-trait effects and thresholds; other `DataValue` lifecycles and live caller
scheduling; toy-property filters; live personality attitudes and goal feedback.
The spreadsheet's quirks are useful questions to investigate, not formulas to
encode merely because the labels now match.
