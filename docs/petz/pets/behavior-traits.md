# Native behavior-trait values

[Documentation](../../README.md) | [Pets](README.md)

Community observations and historical trait guides are cataloged in
[personality and pet-file references](../../research/references.md#community-personality-and-pet-file-references),
with review dates, access limitations and distinctions from native evidence.

This milestone follows community trait-name leads into native Petz 5 data and
implements a shared **temporary-modifier update** and the explicit
**GetTraitValue2 value-field read path**, not a personality engine.
Native range mapping consumes that same source/local read projection.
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

[`BEHAVIOR_TRAIT_NAMES`](../../../web/petz/goal-selection.js) preserves this order in a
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

[`stepBehaviorValue`](../../../web/petz/goal-selection.js) takes explicit state and a clock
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

[`readBehaviorTrait`](../../../web/petz/goal-selection.js) takes an explicit source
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

The state-based [`mapTraitToRange`](../../../web/petz/goal-selection.js) returns
`{value, trait}`. `value` is the mapped integer and `trait` is the full
`readBehaviorTrait` result, including source/local states and clock details.
It still requires the caller to supply the correct source projection; it does
not implement native character lookup or load a saved personality.
[`map0To100ToRange`](../../../web/petz/goal-selection.js) is the standalone numeric helper.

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

Tests in [`script-vm.test.js`](../../../tests/petz/script-vm.test.js) cover name order,
clock gates, 17-ms and decay boundaries, both modifier signs, saturation,
immutability, native integer edges, invalid input and clock errors. The
multiply-high clock formula is compared against 100,001 sequential samples,
with the maximum unsigned sample checked separately. Read-path tests additionally
cover copy-versus-assignment timestamp semantics, distinct ordered samples,
zero/one/two clock calls, source/local independence, the explicit absent
descriptor, repeated reads, rollover and second-clock failures.

[`check_idle_browser.py`](../../../tests/petz/check_idle_browser.py) covers all 22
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

The `/pets` inspector has a separate **Inspect saved behavior-trait
snapshot** option. It reads the whole local file, verifies the existing header
and delimiter-framed payload checksums, includes LNZ/brain inspection, and
displays all 22 saved behavior records and the 41 raw sprite-attitude records.
Default header-only inspection and the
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

[`inspectPetBehavior` / `readPetBehavior`](../../../web/petz/pet-save.js) support the
observed **41 sprite records followed by 22 behavior records**. Their counts
and 23-byte records occupy 1,457 bytes. Other counts, including absent
descriptor variants, fail explicitly; they do not become default-50 traits.
Sprite records use the same raw field layout and retain indices instead of
unverified adjective names. They are exposed as `behavior.spriteDescriptor`,
without a runtime stamp. The opt-in
[sprite preference probe](learning-and-preferences.md#browser-implementation-and-read-only-preference-probe)
uses explicitly supplied timing assumptions on cloned records; inspection
itself still performs no modifier updates.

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

The check reads two pets that have lived, built for the run: the male dog and the male cat
(`tests/petz/native-lived-in-pet-fixture.js`; a Python check asks for them as `{'role': ..., 'lived': True}`).
The two saved sample pets it read before (a male dog and a female cat) each contained 41 sprite and 22 behavior
records, and their opaque descriptor tails differed: 178 and 1,163 bytes. This is not treated as a fixed tail size.

- [`pet-save.test.js`](../../../tests/petz/pet-save.test.js): **42/42** groups passed,
  including packed fields, signed overflow, arbitrary raw flags/periods,
  absent timestamps, view offsets, unsupported counts, missing/ambiguous
  markers, boundary truncation, size limits and unchanged old modes.
- Original-copy unit regressions: **9/9** passed.
- [`check_pet_traits_browser.py`](../../../tests/petz/check_pet_traits_browser.py):
  all behavior records (44 with the saved samples) independently unpacked and compared with
  displayed fields and raw bytes. Also covers error clearing, switching modes,
  clearing a delayed read, visible-report mobile width, unchanged input files,
  storage sentinels and no upload/write requests.

Run the check with the server on its usual port; it builds its pets:

```powershell
python -m tests.petz.check_pet_traits_browser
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
`field14`, `field18`, `field1c`, and `flag20`. Native readback identifies
`field10`/`field14` as the base affinity type/modifier and `field18`/`field1c`
as the temporary pair. Any nonzero `flag20` selects temporary fields.
The first matching GUID wins; no match returns type 1/modifier 0.
See [the verified affinity and relationship pipeline](learning-and-preferences.md#relationship-memory-familiarity-affinity-and-event-requests).
Raw fields are preserved; temporary-affinity update/expiry is not simulated.
Association timestamps are not the omitted `DataValue` runtime stamp.

The [native food-acceptance projection](learning-and-preferences.md#native-food-acceptance-and-placement-policy)
uses sprite-attitude records **7**, **40**, then conditionally **39**.
Record 7 supplies categorical membership, record 40 the local need threshold,
and record 39 a lowest-set-bit policy (not a random choice).
`GetSpriteAttitude` uses source-updating `DataValue::operator=`; it preserves
the destination stamp and, for categorical sources, destination width.
Only source updates are published to the working descriptor. These are runtime
uses of existing raw records, not a saved-format change or pet-file rewrite.

| Supplied snapshot | Matrix bytes | Sprite keys | Goal keys | Values | Timestamps | Affinities |
|---|---:|---:|---:|---:|---:|---:|
| Male dog | 178 | 4 | 1 | 4 | 4 | 0 |
| Female cat | 1,163 | 19 | 14 | 38 | 38 | 1 |

Both matrices consume the entire descriptor tail, ending exactly at the
mixed-case family marker. No fixed offsets or tail lengths are assumed.
[`inspectPetAssociations` / `readPetAssociations`](../../../web/petz/pet-save.js) reuse the
existing checksum/framing checks, require exact consumption and equal value/
timestamp vector lengths, and reject invalid links and impossible counts.
A cumulative **65,536-item browser budget** covers outer rows and vector
elements; this is a resource policy, not a recovered native format limit.
Behavior-only inspection still leaves this tail opaque and can succeed when
association inspection rejects it. It never silently falls back on failure.

### Normalized native lookup

[`lookupGoalAssociation`](../../../web/petz/goal-selection.js) reconstructs the arithmetic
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
resolves its similarity contribution. Sprite similarity and active
affinity readback are also implemented in the linked sprite guide.
Full caller/context resolution and affinity update lifecycles remain separate work.
The inspector does not learn, advance clocks,
write storage, upload saves or change gameplay/appearance.

### Verification

- Installed script harness: **186/186** groups passed, including five
  association groups covering ordering, duplicates, wrapping, signed timestamps,
  targeted lookup, native absence, empty-key faults and input/budget validation.
- Save harness: **46/46** groups passed, including four groups covering all
  serialized sections, signed fields, offsets, every truncated matrix prefix,
  trailing bytes, malformed counts/links and older-mode independence.
- Original-copy harness: **9/9** groups passed.
- [`check_pet_traits_browser.py`](../../../tests/petz/check_pet_traits_browser.py)
  independently unpacks both complete matrices (with the saved samples it read before it
  built its pets: 23 sprite keys, 15 goal keys, 42 values, 42 timestamps and one affinity).
  It compares every stored goal against every saved target and the untargeted branch,
  plus a missing goal, with an independent Python reference (310 lookup comparisons with
  those samples).
  Edge checks cover displayed results, input errors/recovery, invalidation,
  malformed-matrix isolation, cancellation, visible 390px layout, unchanged
  originals and no uploads/storage writes.
- The existing trait/idle Edge regression still passes all 22 labels across
  update/read/range modes and all **3,355** independent numeric comparisons.

## Projected personality goal attitude

The association form has a separate, default-off **Also project native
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

[`projectGoalAttitude`](../../../web/petz/goal-selection.js) takes the same validated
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

Four script groups cover both branches, complete result shape,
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

The inspector labels saved goal keys and offers code/name suggestions
from [`NATIVE_GOAL_LABELS`](../../../web/petz/native-goals.js). The catalog contains
**108 verified executable goal classes**, the additional Back Yard library
class documented below, and the reserved code 20000
(`No specific goal`). It is an immutable lookup table, **not a goal registry**.
Unmapped valid codes still work numerically. The four former catalog gaps
(20044, 20050, 20077 and 20078) are identified through constructor calls
and RTTI in the [default registration trace below](#native-default-registry-snapshot),
not inferred from neighboring codes.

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
pushes code 20001 at `0x536460` and calls the base at `0x536465`. All 108
cataloged constructors pass library identifier **`0x44454620`**. Labels come
from exported class names or native RTTI, not guessed action names or localized display text.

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
| 20000 | No specific goal | Both |
| 20004 | GoalAffectionToCursor | Female cat |
| 20006 | GoalBeOnLedge | Female cat |
| 20013 | GoalCatNap | Female cat |
| 20016 | GoalChewOnSprite | Female cat |
| 20025 | GoalEat | Female cat |
| 20030 | GoalFollowSprite | Female cat |
| 20031 | GoalGiveGiftSolo | Female cat |
| 20034 | GoalGravityGame | Female cat |
| 20035 | GoalGreetPet | Female cat |
| 20039 | GoalGroom | Female cat |
| 20074 | GoalPropUsed | Female cat |
| 20085 | GoalSharpenClawsOnSprite | Female cat |
| 20106 | GoalWatchClouds | Female cat |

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

[`resolveGoalAssociationToken`](../../../web/petz/goal-selection.js) reconstructs these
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
to use saved target identifiers directly. The default startup goal order is
available as a separate opt-in snapshot below. Later registration changes,
browser world-object classification/identity and scheduling still need reconstruction;
constructing a fake registry from the catalog or saved-key order would be wrong.

### Verification

- The first **104** class labels were independently compared with the
  executable's export names, constructor arguments and library identifier;
  the remaining four are verified by the startup/RTTI trace below.
- **186/186** script groups pass, including six groups for catalog identities,
  non-arithmetic registry order, the -1 sentinel, EmptySprite, pet/non-pet
  identity, unused-field bypass, immutability and explicit validation failures.
- **46/46** save and **9/9** original-copy groups still pass.
- Edge verifies 110 code/name suggestions, labels for all saved keys in both
  pets, usable unmapped codes, raw-data preservation and the visible 390px
  layout. Existing 310 association, 310 attitude, cancellation/privacy and
  3,355 range comparisons pass.
- The static-route/header unittest passes with the module route; the
  restarted local server serves the module successfully.

## Native default registry snapshot

The association form offers **Resolve the goal index using a native
registry snapshot**, off by default. Its default scenario resolves indices against the verified
startup identity snapshot, then uses the existing saved target and association/
attitude operations. Direct code entry is disabled and ignored in this mode;
turning the option off restores it without changing the entered value.
This does not claim the snapshot is the live registry after library loading.

### Initialization and exact order

`SBehaviorRegistry::Initialize`, `0x50bc70..0x50bdec`, explicitly clears the
goal count at `0x50bceb`, then calls `RegisterDefaultGoals` at `0x50bdda`.
Plan and state registration follow at `0x50bddf` and `0x50bde4`; the snapshot
here represents the completed **default-goal pass**, not the whole startup.

`RegisterDefaultGoals`, `0x50c390..0x50dfd9`, visits **107 constructors**:
29 registrations use an inline search/clone/append path, and 78 call
`SBehaviorRegistry::RegisterGoal`. The inline equality helper at
`0x50e020..0x50e044` compares library ID and class ID, just like RegisterGoal.
No normal branch skips a constructor, and the only normal return is at
`0x50dfd9`. Starting from the cleared registry, all 107 identities are distinct
and are appended in that call order.

All entries have library ID `0x44454620`. The observed class-code sequence is
20001 through 20108 **excluding 20022**. The implementation stores the explicit
decoded sequence in [`NATIVE_DEFAULT_GOAL_CODES`](../../../web/petz/native-goals.js),
rather than sorting the label catalog or calculating indices from class codes.

| Default index | Class code | Class |
|---:|---:|---|
| 0 | 20001 | GoalActNeglected |
| 20 | 20021 | GoalDealWithEnemy |
| 21 | 20023 | GoalDefendToy |
| 42 | 20044 | GoalHostPassThrough |
| 43 | 20045 | GoalIdle |
| 48 | 20050 | GoalJumpThroughHoop |
| 72 | 20074 | GoalPropUsed |
| 75 | 20077 | GoalReactToSound |
| 76 | 20078 | GoalReactToYesNo |
| 83 | 20085 | GoalSharpenClawsOnSprite |
| 106 | 20108 | GoalWrestlePet |

The exported **GoalDefendMe (20022) is not registered by this pass**.
The no-specific-goal key 20000 is not an entry either; token index -1 resolves
to it separately. Initial allocation capacity 100 is not a registration limit:
the native append path grows the vector beyond it.

### Four non-exported constructors

Counting exported constructor names alone missed four default registrations.
Their direct call targets invoke the same base Goal constructor with explicit
class and library IDs. Their vtable RTTI supplies the class names:

| Code | Constructor | Vtable | RTTI type descriptor | Class |
|---:|---|---|---|---|
| 20044 | `0x540790` | `0x5be524` | `0x64da00` | GoalHostPassThrough |
| 20050 | `0x541b40` | `0x5be59c` | `0x64dac8` | GoalJumpThroughHoop |
| 20077 | `0x547c20` | `0x5be7b8` | `0x64de38` | GoalReactToSound |
| 20078 | `0x547de0` | `0x5be7cc` | `0x64de58` | GoalReactToYesNo |

The vtable's preceding word points to a complete-object locator; its
type-descriptor pointer is at `+0x0c`. The descriptor's name at `+8` has the
form `.?AVGoalHostPassThrough@@`. These identities also agree with the
constructor's native name strings (`hostPassThrough`, `jumpThroughHoop`,
`reactToSound`, `reactToYesNo`).

### Registry identity operations

[`createDefaultGoalRegistry`](../../../web/petz/goal-selection.js) returns a fresh array
of `{libraryId, classId}` records in the verified order.
[`registerGoalIdentity`](../../../web/petz/goal-selection.js) accepts an explicit registry
and identity, returning `{registry, index, added}`:

- Match both the unsigned 32-bit library ID and signed 16-bit class ID.
- Return the first existing match without replacement or reordering.
- Otherwise append a copied identity and return the old array length.
- Preserve same-code entries from different libraries as different identities.
- Do not mutate or share returned identity objects with the input.
- Reject malformed projections and enforce a 65,536-entry browser budget.
  A full registry still accepts an existing identity; only a new append fails.

The native new-entry index assignment is at `0x50bf1b..0x50bf23`; duplicate
registration returns the existing index via `0x50bf58`. The Goal copy
constructor preserves library/class fields at `0x51af2f..0x51af39`.
Library-list ownership is separate: `SetLibraryList` at `0x50dfe0` changes
the object at `+4`, not the identity at `+0x24/+0x28`.

These APIs project **identity and index behavior only**. They do not instantiate
native Goal objects, clone library lists, execute filters/plans, remove libraries,
or restore registration state from a save. A later registration of GoalDefendMe
would append it rather than inserting it into catalog order. Association lookup
still drops the library namespace when extracting the class-code key.

### Verification

An independent native disassembly/RTTI comparison checked **every one of the
107 returned identities and their order**, plus their class labels. It also
checked that normal branches do not skip constructor calls and that no early
return bypasses registrations.

Five script groups cover startup membership/index fixtures, replaying
registrations, duplicate and cross-library behavior, appending the omitted
class, first-match order, independent copies, malformed identities and the
exact budget boundary. **186/186** script groups, **46/46** save groups and
**9/9** original-copy groups pass.

The real-pet Edge regression checks the 108 index choices (107 entries plus -1),
both association branches through selected indices, ignored invalid direct
input, restoration of raw mode, invalid-index error clearing and visible
390px controls. Existing 310 association, 310 attitude, 3,355 range, cancellation,
source-integrity, storage/privacy and idle checks still pass.

## Library registration: Back Yard

The next verified registry event comes from the original
`Resource\Area\Back Yard.env`, not the executable's default pass. The inspector
can apply this **single registration event immediately after defaults**.
It does not execute the rest of the area initializer or infer the game's full
asset load order.

### Ordinal imports matter

A read-only import-table scan covered **399** supplied `.cat`, `.dog`, `.clo`,
`.toy`, `.env` and `.dll` files under the installed `Resource` directory.
392 import `Petz 5.exe`. These use ordinal imports; a name-only search for
`RegisterGoal` missed their calls. Resolve the ordinal against the matching
executable's export ordinal base/table, not another Petz version's ordinals.

For this executable, ordinal **`0x16aa`** is
`SBehaviorRegistry::RegisterGoal` at `0x50be90`. Thirteen assets import it:

| Resource-relative file | RegisterGoal IAT RVA |
|---|---|
| `Area\Back Yard.env` | `0x652c` |
| `Area\Family Room.env` | `0x6540` |
| `Area\Snow Scene.env` | `0x7518` |
| `Catz\Bunny.cat` | `0x4a30` |
| `Dogz\Pig.dog` | `0x8080` |
| `Toyz\Catz Plush.toy` | `0x5380` |
| `Toyz\Dogz Plush.toy` | `0x4380` |
| `Toyz\Enchanted Box.toy` | `0x63b0` |
| `Toyz\Haunted Box.toy` | `0x6410` |
| `Toyz\Music Box.toy` | `0x6374` |
| `Toyz\Parrot Plush.toy` | `0x4380` |
| `Toyz\Sled.toy` | `0x5390` |
| `Toyz\Snowballz.toy` | `0x4364` |

Seven assets import RegisterState and ten import RegisterPlan. None of these
399 import ReplaceGoal or GetGoalByClassID, including by ordinal. Import
inspection is not a proof that no indirect/dynamic caller can exist.
Only Back Yard's concrete goal-registration callback is reconstructed here;
the other twelve importing assets remain research targets.

### Native event evidence

Back Yard image base: **`0x10000000`**. Source SHA-256:
`0b1f5bb6861adaca9ed4e721a206ffd60b17682861d34bfc69c842b4bafbe459`.

- The primary vtable at `0x10006a20` has RTTI type `Area_BackYard` and
  complete-object-locator offset zero. Its slot `+0x30`,
  at `0x10006a50`, points to `0x100029e0`.
- The corresponding primary DownloadArea vtable is `0x5b5a7c`; slot `+0x30` is
  `DownloadArea::RealInitArea`, `0x4b0060`. The Back Yard override calls that
  base method through IAT `0x10006544` at `0x100029fe`.
- Near the end of the override, `0x10002ea7` pushes library ID `0x44454620`
  and `0x10002eaf` pushes class ID **20113** (`0x4e91`).
- The base Goal constructor call at `0x10002eb8` uses IAT `0x10006040`,
  ordinal `0x00a0`, resolving to the verified constructor at `0x51ae60`.
- The local goal's vtable is `0x1000665c`; RTTI identifies it as
  **`GoalDistantDogBarking`**.
- At `0x10002eda`, IAT `0x1000652c` calls RegisterGoal with the local goal and
  the area's library list, obtained from `+0xaec`. The local goal is destroyed
  afterwards; the registry retains its clone on a new registration.

This is an area-initialization callback, not evidence that barking happens
whenever the area loads. The [event-response projection below](#distant-dog-event-response)
covers its filter and goal dispatch, but not live scheduling or sound playback.
The earlier vtable attribution started at the adjacent secondary table
`0x10006a14` (subobject offset `0xae8`). Its apparent `+0x3c` crossed into the
primary table; the callback address was correct, but the slot attribution was not.

### Reconstructed scenario and lifetime limits

[`NATIVE_BACK_YARD_GOAL`](../../../web/petz/native-goals.js) preserves the verified
`{libraryId:0x44454620, classId:20113}` identity. Notice that its library ID is
the **same as the executable defaults**; it is not a hash or namespace derived
from the `.env` filename.

The inspector reuses `registerGoalIdentity` rather than a separate append rule:

- Defaults followed immediately by this event append the goal at **index 107**.
- Repeating the event returns index 107 without appending or replacing.
- A different earlier registration can shift its resulting index. The
  snapshot does not assume that native RealInitArea has no earlier side effects
  or that another asset was not initialized first.
- A same-code entry with a different library ID does not count as a duplicate.

In the native RegisterGoal duplicate path, the incoming library list is not
installed in the existing goal. New registrations clone/attach it. The browser
identity projection does not simulate library-list ownership or DLL lifetimes.

Changing the checkbox changes a **research scenario**, not native scene
unloading. A still-valid selected index is preserved; if index 107 disappears
when returning to defaults, selection becomes empty and submission reports an
explicit error rather than substituting index -1 or a default attitude.

The separately traced `ReplaceGoal`, `0x50c2a0..0x50c2e2`, replaces a slot with
a clone and returns the old object without shifting the vector. It does not
rewrite the clone's internal `+0x20` index, and invalid indices still perform
an out-of-bounds write. It is **not implemented** as a safe guessed replacement
or unload operation. `GetGoalByClassID`, `0x50c1f0`, returns the first non-null
class-code match regardless of library ID. `Finalize`, `0x50bdf0`, destroys
registered objects and clears the goal count; it is not a per-scene unregister.

### Verification

Two additional script groups test this real registration identity, repeated
events, earlier registrations, cross-library keys, resolved class codes and
association/attitude composition. **186/186** script, **46/46** save and
**9/9** original-copy groups pass.

Edge checks both pet files with the 109-choice snapshot (108 identities
plus -1), class labels/results, valid-selection preservation, unavailable-index
errors, recovery, disabled controls and visible 390px layout. Existing 310
association, 310 attitude and 3,355 range comparisons, source-file preservation,
cancellation, storage/privacy and idle regressions still pass.

## Distant dog event response

The same Back Yard source hash recorded above contains the four-entry
`GoalDistantDogBarking` vtable at `0x1000665c`: destructor, Execute
(`0x10001520`), Clone (`0x10001140`), and Filter (`0x100011f0`).
This goal responds to an event; registration alone does not trigger it.

### Filter and confidence

For the goal as registered by `RealInitArea`, the flags at `+0x19/+0x1a/+0x1b`
remain zero. The explicit write at `0x10002ec3` changes `+0x18`, not the
infant/newborn flags. Filter rejects, in order:

1. Pet signed-short field `+0x4900` is not -1.
2. `GetIsNewborn` or `GetIsInfant` is true. In the supported 0..100 age domain,
   these exclude ages 0..5 and 6..11 respectively, unlike the idle filter.
   Pet vtable slots `+0x47c/+0x480` resolve to `0x4cfdf0/0x4cfe00`;
   the underlying PetzInfo predicates are `0x4db1a0/0x4db1e0`.
3. Search context is not 0, or `GetAdjValue(1)` is not 1.
4. Shell flag `+0x2b` is nonzero, or signed shell field `+0x30` is zero.
5. `AmIOKToDoStuff` (pet slot `+0x7e8`, `0x520320`) is false.
6. A repeated newborn check is true, or event number is not 13.
7. The primary stimulus's name at `+0x3696` does not exactly equal
   `DistantDog`, case-sensitively (`0x100012f4..0x10001330`).

The projection takes stable explicit observations, a non-null shell snapshot,
and an already decoded stimulus name with no embedded NUL. It does not
dereference live pointers, implement `AmIOKToDoStuff`, allow custom goal flags,
or infer undocumented field meanings. With stable age, the repeated newborn
check cannot change the result.

After those gates, the native function **clears both targets to EmptySprite**
and writes priority **98** (`0x10001471`) before the later rejection paths:

- Read trait index **3, Confidence**, using `GetTraitValue2(self, 3)`.
  A value **<=75** returns zero (`0x1000147f`).
- Separately call `MapTraitToRange(3, 0, 100)`; do not reuse the first read.
  The existing source/local read and floating-point truncation rules apply.
- Consume exactly one `rand` sample and calculate `(sample >> 2) % 100`.
  A draw **>= the mapped value** returns zero (`0x10001496..0x100014a9`).
- Construct **DataValue(100,75)** and return
  `Personality::MatchAttitude(comparison, 3)` (`0x100014ab..0x100014cf`).

[`distantDogBarkingFilter`](../../../web/petz/goal-selection.js) returns filter value,
eligibility (nonzero filter), reason, priority, whether targets would be cleared,
the updated **source** confidence snapshot and the random draw. Failed early
gates leave outputs unchanged; late rejection still reports target clearing and
priority 98. Clock/random providers are only consumed on reached paths.
Returned source state never incorporates local-copy decay.

### Copied-trait matching is not a normal trait read

`Personality::MatchAttitude`, `0x530a80..0x530af8`, directly copy-constructs a
trait and calls `DataValue::Overlap`, `0x4be290..0x4be32f`.
The copy constructor at `0x4be180..0x4be1ce` copies base/flags and, in numeric
mode, field `+8`; it **resets modifier to zero and period to 60**, while copying
the stamp. It neither updates nor modifies the source. Thus this particular
match consumes no clock sample and ignores temporary modifiers, even if they
helped pass the preceding confidence threshold.

[`matchBehaviorTrait`](../../../web/petz/goal-selection.js) covers this copied-trait
overlap against a fresh integer DataValue comparator:

- Either base is -1: return 50.
- Copied trait flag `+0x12` nonzero: return 100 if the base bit masks intersect,
  otherwise 0.
- Otherwise calculate signed-32 `difference = sourceBase - desiredBase`,
  wrapped `numerator = abs(difference) * 100`, wrapped
  `divisor = sourceField08 + desiredField08 + 1`, then signed IDIV.
  Return `max(0, signed32(100 - quotient))`.

No 100 upper clamp is added. Zero divisors and INT_MIN/-1 division overflow
throw explicitly rather than emulating a native fault. For Confidence base80,
field08=0, the barking filter returns **74**, not 80 or the generic getter's
similarity 50. Field08=24 instead returns 80.

This is not general populated-descriptor Similarity, nor arbitrary
modifier-bearing `DataValue::Overlap`. It does not change the separately
verified default-comparison result of `projectGoalAttitude`.

### Goal dispatch and downloaded scripts

`Execute`, `0x10001520..0x100015ec`, reads GoalToken status at `+0x34`.
Nonzero statuses are untouched except **3 and 4 become 5**. At status zero:

- A positive pet signed field `+0x338c` sets status 5 without patching.
- Call the current area's primary vtable slot `+0x11c`,
  `PatchDownloadedScripts(pet, filename, false)`. Adjective1=1 chooses
  `\ptzfiles\dog\_dog_backyard\_dog_backyard.scp`; other values choose `none`.
- False patch result sets status 5; no plan or later side effects occur.
- Success copies the dword at `pet[+0x3d50]->virtual(+0xc) result +4` into pet
  field `+0x3ce0`, calls `DetachSprites(-1,666)` (pet slot `+0x3a0`, `0x4b6ee0`),
  writes token byte `+0x138=1`, plan index `+0x44=53`, and parameters
  `+0x68/+0x6c/+0x70 = [100000,0,0]`. **It does not advance status zero.**

[`distantDogBarkingPlan`](../../../web/petz/goal-selection.js) accepts an explicit external
patch callback and projects these requests without executing native code,
patching scripts, dereferencing controller pointers, or detaching anything.
Its `copyPetField3ce0` marker describes the copy above; unresolved fields retain
offset-based names. Callback exceptions and non-boolean results fail explicitly.

Plan53 is Metascript. Its Execute (`0x5604e0`) compares the first parameter
against **100000** at `0x56054d`; the high-ID path selects PlayDogAction4 or
PlayCatAction4, rather than PlayUAction4. This is a downloaded action ID,
**not a millisecond delay** and not an entry in the existing base-species mapping.

### Patch timing and remaining loader boundary

The primary Back Yard vtable is `0x10006a20`, not its neighboring secondary
table. Slot `+0x11c` resolves to its patch override at `0x100037a0`.
This function finds a pet slot, checks additional world/controller flags, then
requires `unsigned32(lastPatchTick + 180) < floor(timeGetTime()/17)` at
`0x100038bc..0x100038de`. It samples the clock again and updates the selected
stamp at area `+0xcd4 + slot*4` **before** calling
`ScriptSprite::LoadDownloadedScripts` (`0x47d2f0`), even if loading fails.
Equality is not enough. These are patch-attempt gates, not the frequency of
the distant-dog sound or event.

The [patch-gate projection below](#back-yard-patch-gate-and-unavailable-script)
covers slot selection and these timing/state writes from explicit inputs.
World matching, downloaded action installation, the stimulus producer and
autonomous playback remain unimplemented. The lab's checkbox supplies a clearly
labeled synthetic load/patch result, not evidence of available script data.

### Verification and lab scope

The **Native distant-barking goal probe** at `/scripts` exposes a documented
fixed event snapshot, explicit age/stimulus, modifier-free Confidence and width,
raw random sample, goal status, pet field and simulated patch result.
It is independent of the selected breed and never loads scripts or starts audio.
Both native calls remain separately available; the UI only shows the execution
projection when the filter is nonzero, without claiming to select a winning goal.

Nine script groups cover all gates, output-write order, all **32768**
random samples, sequential source decay, matcher branches and native arithmetic
faults, status handling and exact dispatch output. **195/195** installed script
groups pass. The extended Edge check independently compares **8262** copied-trait
matches using integer arithmetic and retains **3355** range comparisons, idle
mapping/playback, storage, error clearing and mobile-layout checks.
Native source hashes, primary-vtable offsets and key constants were independently
checked against the supplied executable and Back Yard bytes.

## Back Yard patch gate and unavailable script

### Exact patch ordering

[`patchBackYardScripts`](../../../web/petz/goal-selection.js) reconstructs
`Area_BackYard::PatchDownloadedScripts`, `0x100037a0..0x1000396c`, for an
explicit already-matched pet list and observed flags. The native function's
world-list builder is not reconstructed. Identities supplied to the projection
are opaque stable strings representing pointer identity, not inferred pet GUIDs.

Its state contains exactly eight unsigned `stamps`, `patchedPetId` and
`patchedSlot`, corresponding to area fields `+0xcd4..+0xcf0`, `+0xcac` and
`+0xcb4`. The function returns a copied state, selected slot, reason, clock
observations, whether loading was attempted and the loader's boolean result.
It never mutates inputs or runs a native library.

1. Search the provided match list for the **last** pointer-equivalent pet.
   Absent pets use slot 0. Matches at index 8 or later also use slot 0, rather
   than rejecting the request or creating more stamps
   (`0x10003854..0x1000387f`). The 4096-entry input limit is a browser budget,
   not a native list limit.
2. Reject positive downloaded-action count (`pet +0x338c`), a pending removal
   request (`GetHasRemoveDownloadActionReqest`, main pet slot `+0x134`,
   `0x420d20`, reads byte `+0x3389`), nonzero pet flag `+0x3e0c`, or zero
   controller flag `+0x20` at the object referenced by pet `+0x3d50`.
   These paths do not sample the clock or invoke the loader.
3. Read `timeGetTime`, divide its unsigned milliseconds by 17, and require
   `unsigned32(stamp + 180) < tick`. Equality rejects. With stamp zero,
   3060ms and 3076ms reject; **3077ms** is the first passing millisecond.
4. Read the clock **again** and store that tick in the selected slot
   (`0x100038e0..0x100038f6`) before the loader call. The second sample can
   differ or wrap; no monotonicity assumption is added.
5. Call the supplied loader with the original script name/flag. A normal
   boolean false reports `load-failed`, **retaining the new stamp and old
   patched owner/slot**. True also updates owner/slot (`0x10003916/0x1000391e`).

The loader callback is a dependency, not an implementation of native loading.
Unexpected exceptions or non-boolean returns fail explicitly; the immutable
projection does not promise native partial-write behavior for unsupported
exceptional exits. Ordinary false results preserve the native failed-attempt
stamp and can be passed back into the next call. The gate composes directly
with `distantDogBarkingPlan`: false sets goal status 5 without issuing a plan,
while true retains status zero and requests plan 53.

### What the actual script loader does

Read-only tracing of `ScriptSprite::LoadDownloadedScripts`,
`0x47d2f0..0x47d7f1`, established:

- It first calls `UnloadDownloadedScripts` (`0x47d800`), which clears
  `+0x3389/+0x338c` and restores/reinitializes action/transition storage.
  Pet `+0x338c` is therefore a **downloaded-action count**, not a generic busy
  flag; the goal and patch gate both use it.
- It loads through `XMemory::XLoadFromFile` (`0x441ce0`) with binary mode and
  throwing-error behavior. Source bytes use the existing SCP V2.001 framing,
  with 32-byte action records and a repeated footer.
- `XLoadFromFile` tries file-first or resource-first according to shell byte
  `+0x18`, then tries the other source. It does not synthesize a replacement.
- `XFindNamedResource`, `0x442300..0x442451`, derives resource type from the
  extension and name from the final backslash-delimited basename without its
  extension (`GetExtension` at `0x4902d0`, `GetFilenameWOExtension` at
  `0x490320`). It searches the explicit library list, then shell-managed
  resource handles. The complete live handle ordering is not reconstructed.
- Thus the requested
  `\ptzfiles\dog\_dog_backyard\_dog_backyard.scp` requires the named **SCP**
  resource **_dog_backyard**, or a readable file at its native file-search path.
- Existing base-action IDs are overridden; additional actions are assigned
  slots at **100000 + downloaded-action count** (`0x47d4ed..0x47d4f3`),
  not blindly exposed using their file IDs. Installed records receive a flag
  at record `+0x1a`. The count increments only for appended actions
  (`0x47d63c..0x47d643`).
- Loading errors clean up through `UnloadDownloadedScripts`.
  The return at `0x47d7d4..0x47d7ea` is **downloaded count >0**, not merely
  "the SCP parser accepted the file." A file containing only base overrides
  does not satisfy that return test.

Action-table installation, transition-table changes, optional downloaded
frames, native file fallback and library ownership are **not implemented**.
Exposing parsed raw rows as installed action100000 would be incorrect.

### Missing source data: verified scope and limits

The exact requested script could not be located in the supplied data:

| Scope checked read-only | Evidence |
|---|---|
| Imported project Resource bundle | 399 PE libraries, **54 SCP resources**, no `_dog_backyard` SCP and no loose `.scp` files. |
| Full installed game tree | 424 resource-bearing PE files, **67 SCP resources**, no matching script resource or loose script. `cjpeg.exe` has no resources and was explicitly excluded. |
| Installer's loose files | 12 resource-bearing PE files, no matching script resource or loose script. |
| InstallShield header | No loose `.scp` filename strings. The installed Back Yard MD5 bytes `6bb4ac2a8dd1c47264c41376be610fa3` occur once at byte67885; executable MD5 bytes `0a5ae8c8965c5f8dbb1f22b4ee6f252f` occur once at byte67450. |
| Verified InstallShield payloads | Unshield 1.6.2 integrity-tested and extracted **1720 valid files**, totaling **491951460 bytes**. All files were checked by signature: 420 start with `MZ`; 418 have readable PE resource directories containing **67 SCP resources**, none named `_dog_backyard`. There are no loose `.scp` files. |

The SCP counts have different scopes: the full installation has additional
resources outside the imported Resource tree. They are not interchangeable.
The Back Yard SHA-256 remains the one recorded above.

7-Zip could not open this InstallShield format. The later verification used
[Unshield 1.6.2](https://github.com/twogood/unshield/tree/1.6.2), commit
`51de441ba6893f11026d4671ccef9e8e2a4634fa`, built locally with its own MD5
implementation and zlib 1.3.2. Both the archive integrity test and extraction
returned zero, reported 1720 files and emitted no errors. No installer, original
executable or game library was executed; extraction wrote only isolated copies.

Unshield's CLI traverses file groups rather than every header record. A separate
check of its public `unshield_file_count`, `unshield_file_is_valid` and file-group
ranges found **1744 records, 1720 valid records, 37 groups and zero valid ungrouped
records**. The remaining 24 records are rejected by the library's validity check,
not failed extractions. Record609 names `Petz 5.exe`; it is not a valid cabinet
payload. The separate loose installer executable matches the installed SHA-256
`908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab`.
The extracted `Area_File_Group\Back Yard.env` also matches the installed hash.
Do not confuse the different `Main_Program_Files\Publisher.exe` with the game
executable or infer a payload match from header digest bytes alone.

The two excluded `MZ` files are explicit: `Main_Program_Files\cjpeg.exe` has an
empty PE resource directory, while `Main_Program_Files\MMouse.VxD` has an `LE`
signature rather than `PE`. Unexpected parse failures are not silently ignored.

| Supplied archive input | SHA-256 |
|---|---|
| `data1.hdr` | `b095e727ef1fcf96c4a50268a0e108270389658a48d05af4918635e54728909a` |
| `data1.cab` | `3aa9b19c3ff26d7cee98939ef45521300a2b08549d51a128ae5322d4ec471a3e` |
| `data2.cab` | `3bd03265829c35b657d076d7ffb7b862b5722457d8f8bb654c940de7d470c482` |

This rules out the exact loose filename and named SCP resource in the checked
valid cabinet payloads as well as the previously checked installed/loose data.
It does not establish the absence of the live event producer, explain why the
script is unavailable or rule out other releases/downloads. No missing scripts
were downloaded, invented or replaced with convenient base-species actions.

The repeatable imported-bundle check is
[`test_supplied_back_yard_download_script_is_not_in_resource_bundle`](../../../tests/petz/test_scp.py):

```powershell
$env:PETZ_GAME_DIR = (Resolve-Path .\assets\source).Path
python -m unittest tests.petz.test_scp.InstalledScpTests.test_supplied_back_yard_download_script_is_not_in_resource_bundle
```

The optional extracted-cabinet regression is
[`InstallerScpTests`](../../../tests/petz/test_scp.py). Keep the three archive inputs together;
use a fresh output directory outside the project and original inputs. With
Unshield available, run:

```powershell
unshield -D 1 t '<installer disk>\data1.cab'
# Proceed only after a zero exit status and no extraction/checksum errors.
unshield -D 1 -d '<extract folder>' x '<installer disk>\data1.cab'
$env:PETZ_INSTALLER_EXTRACT_DIR = '<extract folder>'
python -m unittest tests.petz.test_scp.InstallerScpTests
```

The test checks the full extracted-file count, byte count, Back Yard hash, both
explicit exclusions, resource counts and script absence. It also pins a
SHA-256 fingerprint of all 1720 files: sort relative path components
case-insensitively, then hash UTF-8 records
`relative-backslash-path\0decimal-byte-length\0file-sha256\n`.
The fingerprint is
`3ccecfab598119981df2a9ded2bf53c459fed22ce959098d9765dbc60cedccaa`.
Use default Unshield path conversion, without `-j`, `-L` or `-R`.
This is a fixture-specific check, not a claim that another installer revision
must have the same contents.

### Lab and verification

The existing distant-barking probe has a default-off **Apply the native Back
Yard patch gate** checkbox. Its enabled inputs describe a synthetic match-list
position, eight equally initialized stamps, two explicit clock samples and
the three flags. The success checkbox then supplies the **loader** result,
rather than bypassing the gate. With the gate off, the prior direct external
patch-result probe is preserved. The UI clearly warns that the requested
script was not found in the supplied installation; no success choice implies
that it exists or has played.

Seven script groups cover slot aliasing/last-match behavior, all world
gates, the exact 180-tick boundary, unsigned wrap, independent clock samples,
failed-attempt stamp retention, retry timing, goal composition, copy isolation
and explicit errors. **202/202** installed script groups pass. The extended
Edge check verifies the enabled/disabled child inputs, both modes, failure and
recovery, mobile layout and unchanged inputs; all prior 8262 match comparisons,
3355 range comparisons, idle mappings, privacy and sniff playback checks pass.
The imported-bundle absence test passes independently.

## Trick memory

PetzInfo `+50..+9b0` is the per-pet trick table: 8 sprite kinds × 5 gestures × 3
rows of {plan, action, alternate action, parameter, weight}. New pets start every
row at weight 10.

- **Choosing:** Pet `+894` picks a row in proportion to its weight. A row at
  weight 75 or more may use its alternate action.
- **Learning:** Pet `+89c` adds 30 on a reward, capped at 100, or subtracts 20 on
  a failure, with a floor of 0. A row that reaches 0 is replaced by a fresh
  startup selection at weight 10.

The table is saved verbatim with the rest of the PetzInfo base block. See the
runtime reference's trick-training section for addresses and tests.

- **Starting a lesson:** the player holds a treat and shakes the cursor. When no
  pet in the Area is being petted, the first pet decides the cue. A suitable
  toy right next to the treat gives the "with a toy" cue; otherwise the cue is
  the side of the pet the cursor is on (four sides). Each cue queues its own
  cursor animation, sound and banner text. Shaking without a treat only sends
  the held sprite (or the cursor) an attention event.
- **The tricks:** a cue's row names one of six trick plans, by their original
  names: perform left or right, perform a metascript, bounce on a sprite, fetch
  a sprite, slide on a wall, or balance a toy.
- **How lessons start:** only a pet running the `TrainTricks` goal answers a cue.
  See [Trick training](trick-training.md) for the routine that inserts that goal,
  the trick bodies, the perform plans and the reward/punishment rules.

## Still missing

Complete structural save/genome decoding; native trait acquisition and inheritance;
remaining per-trait effects and thresholds; other `DataValue` lifecycles and live caller
scheduling; toy-property filters; live personality attitudes and goal feedback.
The spreadsheet's quirks are useful questions to investigate, not formulas to
encode merely because the labels match.

### Social completion notification targets

The original social filter551850 assigns NullSprite to its primary reference
while retaining the partner in the secondary reference. Completion in
lookAtLover Plan48 (55eddb) and runawayFlirt Plan75 (566629) reads the current
goal's primary target at+14, then supplies NullSprite as its second notification
target. A goal with this empty primary therefore returns from Pet+8a8 before
randomness or reinforcement, even if its secondary partner is live. This is
source-backed behavior, not evidence that relationship persistence is broken.
Reciprocally constructed goals can carry different primary references; an
observed plan ID alone does not establish a reinforcing interaction.

Real-dispatch regressions preserve the empty-primary behavior for both
plans. No relationship gains are synthesized to satisfy the browser acceptance test.

## Bugs

- [The distant dog script is missing](bugs/original/distant-dog-script-is-missing.md) (original game): The distant-barking goal loads a script no shipped file contains.
