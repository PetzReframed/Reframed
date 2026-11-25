# Native sprite inventory

[Documentation](../../README.md) | [World](README.md)

An inventory of the sprite classes of the original Petz 5 installation, made by reading its files as bytes: what the generated tables contain, how to reproduce them and what the evidence does and does not show. The traced engine bases are on the pages listed in the folder index.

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

The scope is `Petz 5.exe` and PE files recursively under `Resource`.
It does not cover uninstalled/downloaded modules, other revisions, all C++
classes without the `Sprite_` prefix, or sprite instances created at runtime.
The count is not a count of unique toys or usable inventory objects.

### What the generated files contain

- [engine-bases.tsv](../../data/sprites/engine-bases.tsv): one row per main-executable
  `Sprite_` class, primary parent, changed/added primary pointer count, exported
  virtual/nonvirtual counts, secondary table count and exported member labels.
  The `destructor_body` column identifies the body behind primary deletion
  dispatch. Compiler table-data exports are excluded from the member-label column.
- [classes.tsv](../../data/sprites/classes.tsv): one row per native class, module
  occurrences, primary vtable count, direct bases, resource-name lead count,
  and the exporter's behavioral-coverage boundary.
- [inventory.json](../../data/sprites/inventory.json): complete module/resource
  provenance; class occurrences; type-descriptor file offsets and preferred
  virtual addresses; primary locators, hierarchy descriptors, base subtrees,
  signed member/virtual-base displacements, attributes and vtables.
  Schema version **2** added `engineBases`: primary pointer
  changes, secondary table addresses/object offsets, export ordinals/decorated
  names, declaration kinds and exact primary/secondary slot matches. Version **3**
  adds a `deletingDestructor` record per engine class, separating the wrapper,
  body, virtual-base teardown and deallocator. Version **4** removes imported
  worksheet metadata and cell coordinates; all native evidence is preserved.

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

The retained reference labels for these native writes are:

| Reference label | Adjective ID | Native value |
|---|---:|---:|
| Toyz | 2 | 1 |
| Color | 6 | 3 |
| Flavor | 7 | 9 |

The labels come from the supplied research notes; the executable evidence here
establishes the IDs and writes. This does not verify the entire enum-name table.
Subsequent initialization includes random draws;
these three fixed values are not a complete recipe for the toy's state.
The runtime has not been wired to create or simulate this original toy.

`GetFilmstrip` supplies the class label `Sprite_Ball_A1` to
`XDownload::GetFilmstripFromDLL`. That label is different from the
`Ball_A1` LNZ/SCP initialization key; the catalog does not collapse them.

### Existing traced slice: foot effects

The [foot-resource implementation](../engine/action-execution.md#installed-foot-sprite-resources-and-rasterization)
already verifies `Sprite_Foot` initialization at `0x4e8220`,
`\Art\Sprites\Foot\Foot_%s.spr`, and sequence `FootA`.
Five `SPR/FOOT_*` resources in `Resource\Petz 5 Rez.dll` supply 22 decoded,
hash-checked frames. Contact requests and rectangle/hold-point operations
also have native evidence.

This does not establish live sprite allocation, scene registration, palette
initialization or frame timing in the browser. The inventory's automatic
name-lead list is empty for this class: concrete resources have variant suffixes.
That is a useful example of why zero name matches does not mean absent data.

## Reference-label boundaries

The supplied research notes use labels such as Type, Color, Flavor, Mass,
Friction, Edible, Bounce and Groom. These are leads for native verification,
not runtime defaults. The native inventory is generated independently of those
notes and contains no imported worksheet values or cell coordinates.

A repeated `Sprite_Stol_S1` label did not establish two distinct native classes
or a merged property set. The spelling `Sprite Xmas_T1` was also only a reference
label: the independently recovered native class is `Sprite_Xmas_T1` in
`Xmas Tree.toy`. Unqualified `sub_...` labels cannot be resolved safely by
matching their numeric suffix alone; every address needs its owning module.

## Reproduce and query

Run the standard-library-only
[exporter](../../../tools/petz/export_sprite_inventory.py) from the project root:

```powershell
$env:PETZ_GAME_DIR = '<Petz 5 installation>'
.\python -m tools.petz.export_sprite_inventory --game-dir $env:PETZ_GAME_DIR
.\python -m unittest tests.petz.test_sprite_inventory -q
```

The exporter writes to `docs/data/sprites/`; `--output` selects another destination. The test does not read the
published files: it compares a fresh inventory with the SHA-256 of the published export, which the test keeps, so a
deliberate re-export also updates that value. No worksheet or workbook export is required.
Output must be separate from the source installation. Unknown output files,
linked inputs, malformed native modules and invalid supported RTTI structures
fail explicitly. The executable revision is checksum-pinned; each other module and resource records its actual checksum.
Generated files contain metadata only. Keep hand-written research outside
the generated directory.

Browse a class and its actual owning modules:

```powershell
$index = Get-Content docs\data\sprites\inventory.json -Raw | ConvertFrom-Json
$ball = $index.classes | Where-Object name -eq "Sprite_Ball_A1"
$ball | ConvertTo-Json -Depth 20
$index.modules | Where-Object path -eq 'Resource\Toyz\Auto-Rolling Ball.toy' |
    Select-Object -ExpandProperty resources

Import-Csv docs\data\sprites\classes.tsv -Delimiter "`t" |
    Where-Object class -like "Sprite_Ball*"
$index.engineBases | Where-Object name -eq "Sprite_Stol" |
    ConvertTo-Json -Depth 10
Import-Csv docs\data\sprites\engine-bases.tsv -Delimiter "`t"
```

Validation covers synthetic relocated images, nonidentical RVAs/file offsets,
unresolved primary tables, malformed hierarchies, source/output separation,
resource ownership, deterministic output without external reference files,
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
    "$env:PETZ_GAME_DIR\Petz 5.exe" 0x499fc0 0x49a0a0 0x49a0c0 0x49a110 `
    --output "$reaRoot\evidence\pyghidra-dirt.json"

# Only after independently verifying a missing function's entry address:
& "$reaRoot\pyghidra-venv\Scripts\python.exe" -I "$reaRoot\analyze-native.py" `
    "$env:PETZ_GAME_DIR\Resource\Toyz\Stick.toy" 0x10001260 --define `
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

Reopening the project through the normal helper, without reanalysis, shows
the boolean branch and all seven `rand()` calls again, with no
unreachable-code warning. The function's inferred outer declaration still
uses `__fastcall`; this is not evidence that every type or argument is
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
& "$reaRoot\Invoke-Rea.ps1" decompile "$env:PETZ_GAME_DIR\Petz 5.exe" `
    --file-offset 0x97890 --provider ghidra --format json `
    --snapshot "$reaRoot\cache\petz5-ghidra.snapshot"

# A symbol observed in the DLL's procedure inventory.
& "$reaRoot\Invoke-Rea.ps1" function "$env:PETZ_GAME_DIR\Resource\Toyz\Hermit Crab.toy" `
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

## Sled riding behavior

The original `Toyz/Sled.toy` has its own `GoalRideOnSled`,
`PlanRunAndSlide` and `StateJumpOnAndRideSled`. These are separate from the
similarly named behavior in `Snow Scene.env`. Their canonical descriptor
vtable RVAs are `5864`, `5850` and `5840` respectively. The complete source
bodies are filter `1d60` (2,253 bytes), goal `2630` (222), plan `2750` (547),
plan action `29a0` (117), and state `2a60` (1,750).

[`native-sled-behavior.js`](../../../web/petz/native-sled-behavior.js)
implements those bodies alongside the separate actor and descriptor-registration
modules. The filter requires a stationary Sled on a named `Snow` object,
queries the original adjective predicate, and scores the pet's relationship
and traits. The plan approaches the Sled and links its registered riding state.
The state preserves native cue checks, movement, sounds, retries, RNG capture
and the distinct speed-below-5 recovery threshold.

Sixteen focused behavior tests cover actual shared-memory predicate/reference
ownership, default scene traversal, allocation failures, callback replacements,
suspended plan/state calls and cloned descriptors through shared dispatch.
Five source tests pin all five complete bodies, the plan jump table and all
29 filter unwind states. This is component evidence; it does not establish
natural pet riding or complete public Snow Scene gameplay. See
[the runtime continuation boundary](toy-interactions.md#sled-goal-plan-and-riding-state).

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
