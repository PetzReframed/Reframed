# Random number streams

[Documentation](../../README.md) | [Engine](README.md)

The original program's random sources and where each is consumed: the C runtime stream, the separate raw source for random frames, selector initialisation, and the reseeding done by the LNZ parser. The port reproduces the streams so that a seed gives the original choices.

## Runtime random frames use a separate raw source

`Stack::ResolveRand` (`0x48d6c0`) does **not** consume the actor's 150-entry
selector table. Both branches call imported `rand()` directly and shift the
raw result right by two. `PushScript`'s dispatch leaves top-level `rand2`
outside its sequence-expansion cases; the secondary playback path resolves
it at `0x484dcf`. Random sequence endpoints, in contrast, consume the selector
table during preparation. These sources must not be merged.

`readNativeStackOperand(words, cursor, nextRandom)` exposes one explicit
runtime operand as `{value, cursor, sample}`. A literal advances by one word,
returns `sample: null` and does not inspect the provider. A `rand2` token reads
its two raw signed bounds, advances by three words and consumes exactly one
synchronous raw sample in 0..32767 using the existing validator. `sample`
is the shifted value. Native arithmetic differs from selector operands:

```text
span = signed32(high - low + 1)
sample = rawRand >> 2
if span < 0:
    value = signed32(high + signedRemainder(sample, span))
else:
    value = signed32(low + signedRemainder(sample, max(1, span)))
```

Bounds are not reordered. For example, bounds 10..5 and raw sample 28 yield
8, not the selector-based evaluator's 10. Fixed ranges still draw once.
Read-only evidence pins both raw calls, shifts, cursor advances and the
different lower/upper-bound additions.

The secondary stepper accepts an optional **fourth argument**, `nextRandom`,
for explicitly supplied runtime queues:

```js
const next = stepNativeSecondaryFrames(state, [{
  referenceId: 100, actionId: 42, repeats: 1, cursor: 0, flag: 0,
  words: [0x4000002f, 100, 102],
  pendingBaseFrame: true,
}], null, nextRawRandom);
```

One frame token is emitted per update, even though a random token occupies
three words. A cursor pointing inside its bounds is rejected. The provider is
required only when a random token is actually resolved, not when it merely
appears later in the queue. Runtime draws never read or advance
`restart.selector`; variant/sequence preparation and runtime draws remain
independent, in slot order.

With `pendingBaseFrame`, native lookahead resolves the first random token to
establish the reference (`0x484fa9`), then restores **only the queue cursor**.
Normal playback resolves that same token again, consuming a second raw draw.
The reference and first rendered target can therefore differ. Plain first
frames still establish an equal reference/target pair without sampling.
Subsequent playback never resamples the fixed reference.

Random results must resolve to nonnegative plain-frame IDs; negative or
command-valued results throw instead of entering unreconstructed dispatch.
Negative literal frames retain the old plain-path behavior, while pending
base setup still rejects negative literal frames anywhere in its queue.
Signed random bounds are not mistaken for literal frames.

Input snapshots remain unchanged on failure, including a provider exception
on the second lookahead/playback draw. **Already consumed raw samples cannot
be rolled back.** Errors propagate unchanged; no fallback sample, retry or
invented seed is used. Unlike selector snapshots, a caller-owned random
provider is an external side effect.

Tests cover an independent signed-arithmetic oracle, different first
reference/target draws, runtime/table interleaving, malformed tokens,
operand-interior cursors, invalid samples and failure isolation. Twelve
browser scenarios compare original streams, explicit random sequence
endpoints, and explicit fixed-range runtime frame queues, checking exact
raw draw counts, selector cursors, rendering and backward scrubbing.

Top-level random frames pass through the bounded importer and program
preparer as **unevaluated three-word tokens**. Preparation does not call the
raw provider or consume selector samples for them. Only playback and deferred
base lookup resolve them. Live scheduling, global RNG seeding and `runTrace`'s
separate research RNG remain unchanged.

## Explicit native selector initialization

`initializeNativeScriptSelector(cursor, nextRandom)` builds the shared script
selector table using exactly **150 raw samples**, in order. It reuses the
existing `randomSample` validator: each synchronous result must be an integer
in the MSVCRT `rand()` range 0..32767. Each stored value is `sample >> 2`,
giving 0..8191; it is not the raw sample or a remainder by the variant count.
The caller must supply a nonnegative signed-32-bit cursor, which table filling
preserves rather than choosing a lifecycle phase implicitly.

`resetNativeScriptSelectorCursor(selector, nextRandom)` is a separate
operation. It consumes **one additional raw sample**, sets the cursor to
`(sample >> 2) % 150`, and copies the existing table without refilling it:

```js
const filled = initializeNativeScriptSelector(0, nextRawRandom);
const selector = resetNativeScriptSelectorCursor(filled, nextRawRandom);
```

This example explicitly requests both operations; it does not establish that
every native table fill is immediately followed by a cursor reset. Read-only,
checksum-pinned evidence verifies the imported `rand` call and 150-dword loop
at `0x47cbfb..0x47cc21`, and the separate shifted draw/division/cursor store at
`0x47d94b..0x47d96d`. The latter is at the entry of the script-loading routine
`0x47d910`, before its file/memory input branch and file reads. It is not a
per-secondary-restart reset. Three verified direct callers are `0x4cb2c4`,
`0x4d1b52` and `0x4ec47d`. Two call the geometry/table initializer `0x47c9f0`
first; the first supplies the mouse SCP file path. This establishes concrete
load paths, not complete actor lifecycle scheduling or uninterrupted global
RNG consumption between table generation and cursor reset.

Both helpers reject malformed inputs and propagate random-provider failures.
A failure partway through filling returns no table, but already consumed
provider samples cannot be rolled back. Reset returns an independent snapshot.
Existing snapshot selection still accepts signed table values; fresh native
generation's narrower nonnegative range does not redefine that interface.
Selection, including wrapping after 150 entries, never calls the raw provider.
The table/cursor are shared script state, not an independent per-layer RNG.

Tests cover every legal raw sample's shift result, draw counts/order, cursor
reset boundaries, invalid inputs, provider failure, snapshot isolation and
ordered restarts across wrap. Real cat/dog actions and the all-32-breed trace
construct their selector tables from explicit raw-sample fixtures and
verify no further raw draws occur while stepping. These fixtures are not a
recovered original random stream. No PRNG seed is invented, the research RNG
in `runTrace` is unchanged, and native global consumption/scheduling remain
unresolved.

## Native CRT random stream

`NativeRandom` in [goal-selection.js](../../../web/petz/goal-selection.js) supplies the
MSVCRT `rand`/`srand` stream used by the native imports, rather than a uniformly
scaled research random number. Its full unsigned 32-bit state advances as:

```text
state = (state * 214013 + 2531011) modulo 2^32
rawSample = (state >>> 16) & 32767
```

The constructor requires an explicit unsigned seed. `next()` returns the raw
0..32767 value, **without** shifting it by two or reducing it by a consumer's
range. `state` exposes the complete checkpoint, not the latest 15-bit sample.
`reseed(seed)` implements assignment without consuming a draw; constructing
another stream from a checkpoint resumes the same sequence. Invalid seeds
fail before changing state. Use a single shared instance for consumers on the
same emulated CRT thread, not a fresh generator for each actor or subsystem.

`nativeTimerRandomSeed(milliseconds)` reproduces the native unsigned
`timeGetTime() / 17` seed conversion. It accepts a supplied uint32 timer sample
and returns `floor(milliseconds / 17)`. It does not read `Date.now`, assume a
browser clock has the same epoch, or invent a fixed seed:

```js
const random = new NativeRandom(nativeTimerRandomSeed(recordedMilliseconds));
const nextRawRandom = () => random.next();
```

That callback can be shared by the existing selector initialization/reset,
native stack operands, goal selection, ball fuzz, lazy line fuzz and whisker
twitch APIs. Each consumer retains its verified draw/shift/modulo rules.
Reading an already initialized script-selector table consumes no fresh raw
draws. No implicit startup draws or reseeds are added by this adapter.

The original game imports `rand` at `0x5a73a8` and `srand` at `0x5a73d4`.
Timer seeding is pinned at `0x490570..0x49058a` and at startup
`0x490592..0x4905aa`; startup calls that initializer at `0x4f1ee2`.
**Startup is not the only seeding event.** Additional field-based calls occur
at `0x433464`, `0x433b4e`, `0x433c22` and `0x488fcb`. The timer-reseed helper
is also called from `0x433c91`, `0x433cd5` and `0x48974b`. These call sites
are pinned. The `0x433...` sites are traced to the LNZ parser lifecycle
below; complete owner/lifecycle scheduling for all reseeds is not reconstructed.
One uninterrupted seed-to-session sequence would therefore be an incorrect
substitute for the original behavior.

The recurrence was checked against the installed x86 MSVCRT export disassembly
(`rand` at RVA `0x5e300`, `srand` at RVA `0x5e330`), version
`7.0.26100.9711`, SHA-256
`ee42755429a48f9101d014bfb0e6b9a8c639d28eebe954db928476d38271fc63`.
Independent seed vectors were obtained from the system CRT in an isolated
test process; the game executable and its libraries were not launched.
Tests cover five 12-sample vectors, 10,000 state transitions against exact
BigInt arithmetic, unsigned boundaries, reseed/restore isolation and timer
division boundaries. A controlled selector/fur/line/operand/whisker sequence
shares **58,851 raw draws** and matches independent CRT checkpoints, including
the next value after the mixed consumers. That test's order is explicit,
not a claim about the full game's initialization or render schedule.

The mathematical stream and timer-seeding rule are available. Actual
per-thread seed values, later reseed timing and complete cross-consumer draw
order still require original execution inputs. Existing playroom fur and
`runTrace`'s separately labeled research RNG remain unchanged; replacing one
generator in isolation would not establish 1:1 live behavior.

## Native LNZ parser reseed boundaries

The stored-seed calls in `0x433b80` / `0x433450` belong to the native
**LinezCache parser**, not the script selector. The LNZ loading path calls
`0x433b80` at `0x470670`, checks its result, then queries `[Texture List]`.
This establishes an asset-loading consumer of the same CRT stream.

The verified sequence is:

1. Store the supplied seed at parser `+0x104`, then call `srand` with
   **seed plus one**, wrapping as a 32-bit increment (`0x433c1a..0x433c22`).
2. Consume exactly **26 raw samples**, storing each `sample >> 2` in the
   table at `+0x108`. The loop fills indices **25 down to 0**, not forwards.
   The first sample therefore belongs to the last letter slot.
3. Each call into block parser `0x433450` reseeds with the **original stored
   seed**, not seed plus one. It clears the indexed random-cache length and
   its sequential cursor, but retains the separate 26-entry table.
4. Letter-indexed choices read that retained table and return
   `storedValue % choiceCount + 1` without another raw draw.
   Numeric-indexed choices extend the separate cache with shifted raw
   samples when necessary; sequential choices consume entries through their
   own cursor. This is not the 150-entry script selector.
5. Normal completion calls the timer-reseed helper at `0x433c91`.
   The registered typed-error handler at `0x433cd5` also timer-reseeds before
   reporting and rethrowing the native error. This does not imply that every
   possible exception or process failure takes that handler.

The final seed is a fresh unsigned `timeGetTime() / 17` value. The parser
does **not** restore the pre-parse CRT checkpoint. Thus loading LNZ cannot be
modeled as either uninterrupted consumption from one startup seed or an
isolated random generator that leaves the shared stream untouched.

Checksum-pinned tests verify the LNZ call site, reverse table fill, per-block
reseed/cache reset, cached-choice arithmetic, and the exception-handler
registration linking the error reseed to this routine. The explicit-seed
choice adapter below implements the deterministic single-block phase.
Existing importer callers still skip variations by default, and individual
previews still require resolved LNZ. The persisted primary-LNZ seed is
decoded by the [saved-state inspector](../formats/save-formats.md#stored-lnz-variation-seed); live timer
samples, resource/include loading and cross-consumer scheduling remain open. Existing
script-selector helpers and preview defaults are unchanged; no parser seed is
guessed from a pet name or browser clock.

## Explicit-seed LNZ variation selection

`lnz_sections(data, variation_seed=recorded_seed)` in
[assets.py](../../../server/petz/assets.py) accepts an explicit unsigned 32-bit integer seed
and returns the existing section dictionary with selected variation rows.
Omitting the keyword, or passing `None`, retains the existing skip-all-variations
behavior. Boolean, negative, fractional and out-of-range seeds fail explicitly.

```python
data = b"[Default Scales]\n#2\n150\n175\n#1\n200\n210\n##\n"
lnz_sections(data, variation_seed=0)  # {"default scales": ["150", "175"]}
lnz_sections(data, variation_seed=1)  # {"default scales": ["200", "210"]}
lnz_sections(data)                  # {"default scales": []}
```

At the first `#N` directive, the adapter chooses `value % N + 1`.
Subsequent numeric directives are **branch labels**, not new random choices
or nested groups. Rows are retained when the label matches the chosen value;
`##` clears that selection. Empty branches and an active branch at EOF are
supported. Ordinary headers and blank-line section closing do not independently
reset the branch selection. Directives outside a section are ignored, while
directives in duplicate sections still advance choice state even though their
payloads are suppressed.

Three choice forms follow the native parser:

- `#N.A` through `#N.Z`, case-insensitively, read the reverse-filled 26-entry
  table generated from `uint32(seed + 1)`. They do not advance the block stream.
- `#N.index` uses a zero-based cached sample from the stream seeded with the
  original seed. It fills every missing prefix entry, but does not advance
  the sequential cursor.
- Bare `#N` reads that same cache at the sequential cursor and increments the
  cursor. A one-choice group still consumes its cache entry. `##` does not
  clear the cache or cursor.

Both streams use the verified MSVCRT recurrence and store `raw >> 2`, not
uniform floating-point random values. Trailing label annotations such as
`#1rust` remain supported. Selectors on later branch labels are ignored, as
in the native control flow. The bounded adapter accepts positive signed-32-bit
decimal counts and ASCII letter/nonnegative decimal selectors, with at most
ten digits per numeric token and **65,536 cached values per input block**.
Malformed or over-budget directives raise `AssetError` with the source line;
they do not fall back to unseeded skipping.

Tests cover independent CRT values for every letter slot, case folding,
indexed/sequential reuse, fixed-choice consumption, 32-bit seed wrap, section
boundaries, duplicate payload suppression, input budgets and replay. Selected
rows feed existing native-scale parsing without a second format. All **71
supplied breed LNZ resources** pass explicit seeds zero, one and `0xffffffff`;
seed zero changes 35 resources versus skipping, and seeds zero/one differ on
33. Default callers remain unchanged.

This is a pure, single-input-block choice evaluation, **not automatic pet
generation**. It neither discovers a pet's original seed nor resolves external
LNZ inheritance, serializes a new saved pet, or applies live CRT/timer reseed
side effects. No server endpoint or preview control implicitly opts in.

## Explicit-seed model preparation

The Python `AssetStore` methods in [assets.py](../../../server/petz/assets.py) accept a
keyword-only `variation_seed`: `breed_definition`, `model`, `texture_model`,
`age_scales`, and `age_anatomy`. Omitting it (or passing `None`) preserves the
existing variation-skipping path. For example, with an existing store and
breed identifier:

```python
seed = 1  # Explicit research input, not a recovered pet seed.
model = store.texture_model(breed_id, 0, variation_seed=seed)
age = store.age_anatomy(breed_id, variation_seed=seed)
trace = store.model(breed_id, frame_ids=[0, 1, 0], variation_seed=seed)
assert model["source"]["variationSeed"] == seed
assert age["adult"] == model["scales"]
```

Selected rows reach supported geometry, ball/line/paintball materials, added
balls, moves, scales, and preparation metadata. The same seed reaches the
adult, juvenile, inherited-whisker, and species-master readers. Each block
starts its indexed stream at that seed and recreates the same reverse letter
table; no clock or process-global random state is involved. The texture-model
helpers share one parsed master dictionary rather than independently parsing
it for each metadata field. Seeded model/age output records
`source.variationSeed`; unseeded output retains its original shape.

This remains a **bounded preparation API**, not full native appearance
generation:

- Existing local juvenile and species-master inheritance rules still apply;
  arbitrary external includes and original per-pet seed discovery are not
  implemented.
- A selected adult `[Texture List]` must equal the unseeded list. A changed
  list raises `AssetError`, rather than letting a selected texture index
  silently resolve through the wrong unseeded resource catalog. All 32
  supplied adult lists meet this constraint for the three tested seeds.
  Existing texture lookup/remapping can therefore use the selected model's
  texture indices and colors; the unseeded texture catalog's used-ball and
  swatch inventory is not a seeded appearance inventory.
- Age metadata retains its scales-only/partial-anatomy scope, not a complete
  juvenile appearance.
- Browser controls still use unseeded requests. Explicit HTTP callers can opt
  in as described below; no preview control is added. Raw orientation remains
  seed-independent species BDT data. Resolved embedded saved-pet LNZ still
  rejects variation directives and is never implicitly rerandomized.

Regressions cover exact selected colors, moved coordinates, adult/juvenile
scales, inherited master glue values, repeated frame traces, malformed seeds,
texture-list rejection, and replay. All **32 breeds pass seeds zero, one, and
`0xffffffff`**; their prepared model payloads change in **22, 23, and 23 breeds**
respectively, excluding provenance and limitation text. Aggregate digests pin
all **128 unseeded outputs** across base models, texture models, age scales,
and age anatomy. The later native definition palette correction below changes
only the verified added-ball outline colors; reversing just those fields
recovers the original pre-seeding digest. Default calls remain unchanged after
interleaved seeded calls.

## Explicit-seed HTTP preparation

The following routes accept an optional `variationSeed` query parameter:

| Method | Route | Selected output |
| --- | --- | --- |
| GET | `/api/breeds/<breed-id>` | Base geometry for the requested animation |
| GET | `/api/texture-model/<breed-id>` | Geometry and native texture-preparation metadata; requires `animation` |
| GET | `/api/age-scales/<breed-id>` | Adult/juvenile scales |
| GET | `/api/age-anatomy/<breed-id>` | Existing partial adult/juvenile anatomy |
| GET | `/api/textures/<breed-id>` | Selected ball ownership and ball/paintball color swatches |
| POST | `/api/frames/<breed-id>` | Selected geometry for the JSON body's `frameIds` |

For example, use the same seed for related requests:

```text
GET /api/texture-model/<breed-id>?animation=1&variationSeed=1
GET /api/age-anatomy/<breed-id>?variationSeed=1
GET /api/textures/<breed-id>?variationSeed=1
POST /api/frames/<breed-id>?variationSeed=1
Content-Type: application/json

{"frameIds":[0,1,0]}
```

The seed must be one nonempty ASCII decimal integer from **0 through
4294967295**, with at most ten digits. Empty, duplicate, signed, fractional,
hexadecimal, non-ASCII, and out-of-range values return HTTP 400. Omitting the
parameter retains variation skipping; zero is an explicit seed, not omission.
Unsupported selected definitions return HTTP 422 without retrying unseeded.
The frame request body still accepts only `frameIds`, and the saved-individual
preview endpoint continues to reject query parameters.

Seeded model, age, and texture-inventory responses record
`source.variationSeed`. `TextureLibrary.describe(..., variation_seed=seed)`
builds and validates an uncached selected inventory, leaving the default
definition cache unchanged. Texture PNG URLs and conversion keys remain
seed-independent: the unchanged-`[Texture List]` guard above guarantees the
same resource and remap mode for a given index, and each swatch URL already
includes its selected color. A varying list remains unsupported rather than
aliasing another seed's texture. Derived PNGs use the existing conversion
cache; original resources and saves are not edited.

The seed selects **LNZ rows only**. It does not seed script decisions, circle
fuzz, whisker twitch, or a complete native actor lifecycle. Browser regressions
exercise all 32 breeds with three seeds through the HTTP model/age routes,
plus Calico inventory, global-frame traces, and material rendering with fixed
surface lookup inputs to isolate the selected appearance: **2,112 seeded
geometry frames and six Calico material frames** pass, including changed pixels
and exact replay. The 852 renderer tests, 549 related Python tests, and existing
saved-pet/playroom browser checks also pass; default metadata remains unchanged.

## Native LNZ section boundaries and comments

`lnz_sections` in [assets.py](../../../server/petz/assets.py) follows the verified native
section-control rules instead of merging unrelated rows:

- A blank or whitespace-only line closes the current section. Data after
  that boundary is not appended to the previous section; another header is
  needed to resume section data.
- Full-line `;` and `//` comments are ignored **without closing** the current
  section. Inline comments end the payload at the earliest `;` or `//`.
  Single slashes, including `[Thin/Fat]` and texture path components, remain.
- The first occurrence of a section wins; later headers with the same
  normalized name do not append or replace its payload. This includes a
  first section that is empty or becomes empty under variation skipping.

The importer's existing lower-case section keys, Windows-1252 validation and
unseeded variation skipping remain unchanged. Explicit seeded choice evaluation
is available above, but this is not a full LinezCache implementation. It applies
through the shared parser to breed, texture and individual-model imports without
adding a new preview option.

Native landmarks pin comment bypass and blank-line header reset at
`0x4334f0..0x433538`, the existing-section flag at `0x4335ed`, header/payload
suppression at `0x433649` and `0x43384f`, and earliest inline-comment selection
at `0x433aa4..0x433ab6`. Synthetic tests cover these parser edge cases.
These parser edge cases leave complete texture-model outputs for all **32
installed breeds** unchanged; saved-pet/playroom browser regressions and the
**285 imported texture PNG** checks cover the same imports.
