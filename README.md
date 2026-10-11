# Petz Online: browser-native prototype

A local, browser-native starting point for exploring Petz 5 assets. Python reads
the installed files as data; JavaScript renders the scene and pet using Canvas 2D.
The original executable is **never run**, and the original files are never modified.
No Docker, Wine, Node.js, third-party Python packages, or external web services are required.

**This is not a complete Petz 5 port.** It is a playable asset/animation prototype
with new, deliberately simple interaction logic.

## Preservation goal

The target is a complete browser-native reimplementation of Petz 5, not remote
streaming of the Windows executable. Original assets remain separate from the
engine. Python currently decodes assets; gameplay and drawing execute in the
browser. Docker is a later deployment concern, not an engine dependency.

Progress must distinguish decoded file structure, approximate implementation,
and behavior verified against the original game. Passing a parser test does not
establish gameplay or visual parity. The original program should eventually be
used separately as a behavioral reference, without allowing this project to
modify the source installation or its saves.

The implementation sequence is:

1. **Rendering fidelity (in progress):** complete breed geometry, proportions,
   textures, markings, attachment transforms, and animation playback. Compare
   matching breeds/poses against original-game reference captures.
2. **Pet identity and persistence:** recover `.pet` structures using dedicated
   test saves; preserve unknown fields before attempting compatible writes.
3. **Behavior and interactions:** reconstruct animation selection, needs,
   personality, learning, object actions, and scene constraints. Replace the
   prototype simulation rather than treating it as original behavior.
4. **Life simulation:** validate growth, inheritance, breeding, litters and
   multi-pet interaction against controlled original-game observations.
5. **Complete game surfaces:** original toys, clothing, scenes, sound, UI,
   mini-games, and the remaining player workflows.
6. **Compatibility and deployment:** long-running/save-cycle regression tests,
   Edge validation, and only then home-server packaging and access controls.

These are work areas, not completed features or a promised completion schedule.

## Run on Windows

Requires Python 3.11 or newer (validated here with 3.11.9).
From this project directory:

```powershell
.\start.ps1 -GamePath 'D:\Others\Petz 5'
```

If PowerShell script execution is restricted, run Python directly:

```powershell
python -m petz.server --game-dir 'D:\Others\Petz 5' --port 8000
```

Open **http://127.0.0.1:8000** in Microsoft Edge. Keep the terminal running.
Ctrl+C stops the server. It listens on loopback only.

The installed `Resource` directory is used, not the installer disk. Keep the
original directory structure, including the species resource DLLs, `Catz`,
`Dogz`, and `Area`. Game assets are not bundled with this project.

## What works

- Discover installed cat/dog breeds and playscenes.
- Display an original scene background, decoded directly from its PE resources.
- Render 67 base balls plus the breed's added balls, preserving original IDs and
  keeping hidden utility balls available as attachment parents.
- Apply breed colors, size offsets and unconditional movement; render connecting
  lines using their endpoint width percentages, fill color and side colors.
  Added balls follow parent positions, including chained attachments.
- Play original animation frames. The inspector exposes their numeric indices;
  the original behavior-to-animation mapping has not been recreated.
- Walk to a clicked location, pet, feed, chase a new prototype ball, and carry
  a pet with right-drag. Canvas keyboard controls: arrows, P (pet), F (feed),
  B (throw ball).
- Adopt/name a prototype pet. This replaces the single prototype save slot after
  confirmation.
- Save the pet, scene, position, and needs in this browser's `localStorage`.
  Saves are local to the browser profile and origin (including port), not server
  saves and not original `.pet` files. Hidden tabs pause simulation; there is no
  offline neglect. Viewing angle and animation preview are not saved.
- Responsive desktop/mobile layout. Carrying currently requires a right mouse button.

## Behavior-script lab

Open **http://127.0.0.1:8000/scripts**, or follow the link in the playroom's
inspector. This separate read-only lab never accesses browser pet saves.

1. Choose a breed and either its species-wide or breed-specific SCP resource.
2. Select an action ID and script variant. Filter by action ID or start/end state.
3. Inspect decoded instructions, including nested `rand2` expressions, original
   pool-word offsets, resource byte offsets and uninterpreted action metadata.
4. For a frame-only script, use **Preview frame-only motion**. For example, the
   supplied cat species resource's action **10**, variant **0**, references eight
   frames, numbered **15258 through 15265**.

This is not a complete SCP virtual machine. The frame-only preview supports standalone
frame references and literal `sequence2` ranges in either direction, interpreted inclusively.
It rejects calls, control flow, random expressions and side effects instead of
skipping them. Its camera centers the pet so translated original poses remain
visible. It plays once at 15 preview frames per second, not verified original
timing or world movement; it does not execute action state changes or flags. Frame
references are resolved through the species BHD directory, including ranges
crossing animation boundaries. Additional breed animation frames are not yet
resolved and produce explicit errors. A preview is limited to 4096 frames.

The lab also requires the installed `Petz 5.exe`: it reads the embedded command
descriptors as data without executing the file. No command table is copied into
the project. If another executable revision has a different table layout, the
decoder fails explicitly rather than guessing.

### Browser control-flow runner

**Run bounded control-flow trace** executes a supported subset in JavaScript,
then requests geometry for the resulting frame IDs. It supports `playAction2`,
counted `startBlockLoop1` / `endBlock0` blocks, `startBlockChance1` / `startBlockElse0`,
`cueCode1`, global yaw `setFudgerDrift2`, and `rand2` with ordered literal bounds,
as well as plain frames and sequences. Calls resolve only within the
selected resource. Each trace shows action entry/return, selected variants,
the seed, work count, and frame count.

Try these original species actions with **variant 0, seed 1**:

| Resource | Action | Observed browser trace |
| --- | --- | --- |
| CAT | 454 | Calls action 227; 19 frames (6633 through 6651) |
| DOG | 305 | Calls actions 303 and 304; 18 frames |
| CAT | 583 | Random counted loops; action 146 runs three times; 99 frames |
| DOG | 1148 | Random counted loop; action 1050 runs four times; 20 frames |
| CAT | 1244 | 15 frames (2844 through 2858); yaw advances 2 units per frame, then drift stops |

These are control-flow traces, **not full original action execution**. Automatic
state transitions are opt-in, as described below. The runner does not perform
alignment or motion directives other than channel-0 yaw drift, apply remaining actor metadata, merge breed
overrides, or reproduce the original random state. A seeded LCG provides reproducible research choices,
not native random parity. Nested random bounds and reversed random bounds are
rejected: structural decoding does not establish their runtime semantics.
Unsupported commands, including those in a zero-count loop's script, fail
explicitly. Missing child actions do not fall back to another resource. No
partial result is played when execution or frame resolution fails.

Limits are 4096 output frames, 4096 expanded sequence frames per script, 20,000
preparation/execution work units, 256 action scripts, 32 call levels, and 16 active
nested blocks across calls. Native infinite loops stop at these bounds instead of freezing the
browser. An empty successful trace is reported without requesting geometry.

### Global yaw drift

The bounded runner now applies `setFudgerDrift2` for channel **0**, the
whole-sprite Y rotation channel. Native angles use **256 units per turn**.
Each emitted frame advances yaw by the current signed drift, with signed
32-bit addition followed by normalization to -128 through +128. Both signed
half-turn endpoints are preserved. Zero drift holds the heading; it does not
reset it. Drift persists through loops, calls, returns and automatic transitions.
Every isolated trace starts at yaw zero with drift zero, not at a recovered
actor/world heading.

Try a cat breed, **species:CAT**, action **1244**, variant **0**, seed **1**, with
automatic transitions disabled. The script selects drift 2 using the research
RNG. Its 15 frames have headings 2, 4, ..., 30 native units, then its final command
sets drift to zero. The final heading is **42.1875 degrees**. The frame scrubber
shows each recorded heading separately from the viewing-angle control; the
execution log also reports the final drift after completion commands.

Trace results include one `{yaw, step}` entry in `motionFrames` per output
frame and a separate `finalMotion: {yaw, drift}` snapshot. This preserves the
commanded turn direction during preview interpolation, even across angle wrap
or for steps larger than half a turn. Completion directives never rewrite
recorded frames; a trace without frames reports final drift without advancing
yaw. Frame-only previews have no script motion, and the main playroom's
prototype behavior is unchanged.

This is a bounded motion reconstruction, **not native visual or timing parity**.
Preview interpolation still runs at 15 frames per second and uses floating-point
trigonometry rather than the original fixed-point tables. Frame alignment,
glue-ball corrections, world movement and initial actor orientation remain
unimplemented. Other Fudger channels and Aim/Rate/Reset directives fail
explicitly when required; accelerated aiming is not approximated by a lerp.

### Conditional blocks and frame cues

Chance blocks evaluate `roll < threshold`, with the roll in 0 through 99.
The reproducible research RNG determines the roll; it does not match the
Windows game's random stream. Else blocks invert the previous block result at
the same runtime nesting depth. This also applies after counted loops and
across action calls, not only to a syntactically adjacent chance block.
Else without an initialized result fails explicitly. Callback, dialog, listen
and alignment blocks remain unsupported.

For example, **SCP/CAT, action 1250, variant 1**, with state transitions disabled:

| Seed | Branch | Called action | Frames |
| --- | --- | --- | --- |
| 1 | Chance entered | 76 | 11176 through 11184 |
| 1500 | Else entered | 80 | 11201 through 11209 |

`cueCode1` records a cue signal instead of skipping it. Supported IDs are 0
through 31. Bits accumulate until the next emitted frame and then reset;
repeated cues set the same bit without toggling it. Cues can cross action-call
boundaries. Signals after the last frame remain completion signals and are
not attached retroactively to that frame.

The runner returns:

- `frameCueMasks`: one unsigned 32-bit mask per emitted frame.
- `cues`: ordered records with `code`, zero-based `frameIndex`, `actionId`,
  `scriptIndex` and original `wordOffset`. A record at `frameIds.length`
  belongs to completion, after all motion.
- `completionCueMask`: the remaining flags at trace completion.

The execution log retains cue commands and branch decisions. Use **Inspect
trace frame** to pause and inspect the cues at an exact displayed frame.
For **CAT action 15, variant 0**, the twelve frames run from 2807 through 2818;
displayed frame **9** has cue **19**, and frame **12** has cue **20**.
These are frame positions in the emitted trace, not verified native timing.

Cue flags are **signals only**: they are not yet dispatched to sound, footsteps,
object interactions, or other world-effect consumers. The original footstep
handler reads some of these flags, but reproducing those consumers is separate
work. The lab never substitutes invented sounds or effects.

### Automatic state transitions (experimental)

Enable **Insert state transitions**, enter an **Initial state ID**, then run the
trace. This changes both the selected action and nested/repeated action calls:
eligible connecting actions are inserted before an action whose start state
requires them. The log records those insertions and declared state changes.
Leaving the checkbox off preserves the earlier control-flow-only behavior.

For a visible example, select **SCP/CAT, action 12, variant 0**, set the initial
state to **40**, and enable transitions. The runner inserts action **10** to get
from state 40 to 130, then executes action 12 to reach state **116**. The result
is **23 frames**: eight from the connecting action and fifteen from the selected
action, rather than just the selected action's fifteen frames.

Cue-bearing bridges now work too: from state **130**, **CAT action 10** inserts
action **525**, producing **17 frames**. Both cues 19 and 20 are present on
displayed frame 9, and the final state is 130.

Only actions marked eligible by metadata word 2 (zero-based) can connect states.
A differing start/end state alone is not sufficient. The first eligible action
in ascending action-ID order wins a duplicate edge; the log reports duplicates.
Search prefers one action, then two, up to five. For four- and five-action paths,
the native tie order prioritizes the first and last intermediate states before
the interior states; a generic breadth-first search can choose a different path.

The header's preserve-state value leaves the current state unchanged at action
boundaries and bypasses transition insertion. The initial/default-state value
also has special bypass behavior. These are numeric state semantics, not names
or meanings guessed for individual poses. Cat and dog preserve-state values
differ (0 and 1 respectively).

State-aware traces still omit automatic alignment, glue-ball adjustments,
motion directives other than channel-0 yaw drift and other actor effects. An unsupported connecting script,
missing route, or absent action stops the whole preview explicitly. Downloaded
state extensions and species/breed merging are not enabled. Transition search
has a 100,000-work-unit budget per request and accepts at most 4096 states and
20,000 action records; inserted actions also share the runner's existing limits.

#### Native evidence for the supported control flow

Read-only x86 disassembly of the supplied executable established the following.
Addresses below are virtual addresses in that executable, not portable offsets.
Its SHA-256 is
`908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab`.
No original implementation or extracted binary payload is bundled.

- `ScriptSprite::PushScript`, `0x481119` through `0x481162`, expands `sequence2`
  inclusively upwards or downwards before execution. Random sequence operands
  are resolved during preparation, so loops reuse the expanded sequence.
- `PopScript`'s `playAction2` handler reads an action ID and a repetition count;
  nonpositive counts enqueue nothing. The loop at `0x483511` calls
  `PushStoredAction` once per repetition. `PushStackList` is called once before
  this loop; `PushScript` appends the scripts to that child queue in preparation
  order. Calls resume the parent queue after the child queue drains.
- The counted-loop branch at `0x482b5b` reads the count. At `0x482d72`, zero
  skips the block; nonzero counts save the loop body position.
  `endBlock0`, `0x4838ab`, decrements and repeats while positive, except that
  `999` never decrements. Negative loop counts are not enabled in the runner.
- `Stack::ResolveRand`, `0x48d6c0`, uses an inclusive span for ordered literal
  bounds. It calls a shared random source; the runner deliberately does not
  claim to reproduce that source, its buffering, or its consumption by effects.
- The chance handler, `0x482b91` through `0x482bda`, compares a random value
  modulo 100 strictly against its operand. The else handler at `0x482c5c`
  tests the previous result at the current block depth for zero and stores
  its inverse. Block results are sprite-level state, not local variables in
  each called action.
- `cueCode1`, `0x4847f7` through `0x484838`, ORs a shifted bit into the cue mask.
  `IsCued`, `0x47e620`, tests that mask. `PopScript`, `0x482723`, clears it
  at the start of the next script-advance call. `CheckForFootstepCues`,
  `0x4861d0`, is a separate consumer, not part of cue flag assignment.
- `LoadScripts`, `0x47dc29` through `0x47dc44`, copies the four header words into
  state-count, default-state, preserve-state and extended-state-count fields.
  At `0x47e29b` through `0x47e3ac`, it adds differing-state actions to the
  transition table only when the 16-bit field at action-record offset `0x14`
  is nonzero; an occupied edge is retained rather than overwritten.
- `BuildTransition`, `0x47f810` through `0x48032f`, searches the table for one
  through five actions, scanning intermediate numeric states in the order
  described above. This is a bounded ordered search, not arbitrary pathfinding.
- `PushTransitionToNeutralPos`, `0x480330`, bypasses matching, preserve and
  default states before building a bridge. `PushStoredAction` plans transitions
  and advances the queued end state before another repetition is prepared.
- `actionStart1` at `0x482870` and `actionDone0` at `0x482989` update the live
  state from the action's declared start/end unless that value is the
  preserve-state sentinel. Nested calls plan from this live state.
- `PushStoredAction` also inserts alignment commands. Only its declared-state
  and transition-planning behavior is modeled here; alignment and other
  actor-level operations remain outside the trace runner.
- `UpdateRequestedFudgerList`, `0x4813a0`, selects 59 individual channels,
  each 184 bytes; zero selects the first channel, not all channels.
  `GetXYZRotation`, `0x47f600`, returns that channel's current value as Y.
  `UpdateFudgers`, `0x485960`, applies it to the ball-state yaw at `+0x31f8`.
- `setFudgerDrift2`, `0x483a2e`, selects channels and calls `SetDriftTarget`,
  `0x469cd0`, which stores the increment and sets update mode 3.
  `InternalUpdate`, `0x46a4f0` through `0x46a50e`, adds that increment to the
  input angle and normalizes circular modes. `NormalizeAngleFunc`, `0x490760`,
  uses a 256-unit period with signed half-turn endpoints.
- `PopScript` assigns the selected frame at `0x484a80`, then dispatches
  `UpdateFudgers` at `0x485167` before subsequent alignment/geometry work and
  returning at `0x48535d`. The isolated trace steps yaw before recording each
  output pose; the subsequent native alignment corrections are not reproduced.
- `InitMath`, `0x4906e9` and `0x4906f3`, assigns the named cosine and sine table
  pointers. `XBallz::sRotatePoint`, `0x456080` through `0x4560af`, uses these
  tables for `x' = x*cos + z*sin`, `z' = z*cos - x*sin`, establishing the yaw
  sign used in the browser. Native integer rounding is not emulated.

### Verified SCP structure in the supplied installation

- A 62-byte `PFM_[V2.001]` header is repeated exactly as a footer.
- At byte 62 are four 32-bit header words: state count, initial/default state,
  preserve state, and extended-state count. The latter two remain available
  as raw `headerWords` as well. Action count is at byte 78.
- The action table begins at byte 82, with 32-byte records. Each contains an ID,
  script count, start/end states, twelve metadata bytes, and a script-pool word
  offset. Metadata remains available raw; only the verified transition-eligibility
  word is currently exposed as a named boolean.
- A 32-bit pool length follows the action table. Script lengths include their
  own length word; action offsets must resolve to actual script boundaries.
- Opcode tokens begin at `0x40000000`. Command names, operand counts and raw
  type signatures come from 48-byte records discovered in the executable.
- Operands can contain prefix `rand2` expressions, including negative bounds.
  All 34 supplied resources have at most one expression level inside an operand.
  The decoder can preserve deeper synthetic expressions, but that is not evidence
  of support for random expressions nested inside other random expressions.
- The original descriptor for `setFudgeAimDefaults5` declares five operands but
  contains six type characters (`f#####`). The decoder preserves that discrepancy
  and uses the explicit count, not a guessed arity from the name or signature.

The supplied files yield 100 command descriptors and 34 unique SCP resources:
6,118 action records and 16,021 scripts. These counts describe the tested
installation, not a promise that every Petz release or modified breed has the
same structure. Species and breed script overrides are not merged yet.

## Fidelity boundaries

Breed rendering is approximate. Added ear/body geometry is now included, but
attachments use fixed XYZ offsets rather than recovered animated local axes.
Textures, fuzz, paintballs, full breed proportions/scaling, Project Ball,
random LNZ variations, exact outline rules, and original rendering order are
not implemented. Consequently some breeds still look substantially different
from the original game.

Nonzero add groups stay hidden because their activation behavior is unresolved.
Optional size-reference offsets use static base-ball sizes. Negative size
markers such as the Dogz tongue marker stay zero-sized; their dynamic sizing is
not reconstructed. Optional extra Linez fields are retained but not interpreted.
The in-browser inspector displays these limitations from the model response.

The scene is a background image, not the original interactive environment;
movement uses a rectangular prototype floor rather than decoded scene geometry.
Needs, feeding, chasing and movement are new prototype logic, not recovered AI.
There is no original genetics, breeding, growth, sound, mini-games, clothing,
toy behavior, multi-pet interaction, or `.pet` import/export.
The original breed and scene DLLs also contain executable code; extracting their
resources alone does not reproduce that code's behavior.

## Implementation

- `petz/assets.py`: bounds-checked x86 PE resource reader; partial LNZ,
  BHD/BDT and BMP/DIB decoding. No `LoadLibrary`, executable launching or extraction.
- `petz/server.py`: local development HTTP server with fixed static/API routes.
- `petz/scp.py`: independent SCP reader, executable descriptor discovery, nested
  expression decoder, and restricted frame-trace compiler.
- `web/`: browser UI, Canvas rendering, prototype simulation and local save.
- `web/renderer.js`: isolated model projection and tapered-line renderer, shared
  by the playroom and browser regression tests.
- `web/script-vm.js`: bounded, browser-native control-flow trace runner.
- `web/transitions.js`: transition eligibility, bounded ordered path search and
  special-state handling.
- `tests/`: generated binary fixtures and HTTP tests, plus opt-in local-asset tests.

Malformed or unsupported resources produce visible errors instead of substitute
assets. An invalid existing browser save is left untouched and saving is disabled
until its `petz-online.prototype.v1` localStorage entry is explicitly cleared.
PE data is cached in memory (up to six files); restart after changing original assets.

## Validation

No installation step is needed:

```powershell
python -m unittest discover -s tests -v
```

Include every installed breed and scene, all original species animation frames,
and all species/breed SCP resources:

```powershell
$env:PETZ_GAME_DIR = 'D:\Others\Petz 5'
python -m unittest discover -s tests -v
```

The integration tests require locally supplied game files. No copyrighted binary
fixtures or extracted resource payloads are stored in this project.

With the server running, open **http://127.0.0.1:8000/tests/renderer** to run the
dependency-free browser renderer tests. They use synthetic geometry and do not
read or write browser saves. Tests cover taper widths, zero-width/coincident
endpoints, interpolation, rotation, yaw wrap and turn direction, independent
camera/script angles, omissions, rasterized line colors, and
source-model immutability. This is not a visual-parity test against Petz 5.

Open **http://127.0.0.1:8000/tests/scripts** for synthetic script-runner tests.
Add **?installed=1** to also test the original action traces above, their
frame-geometry responses, automatic transitions, cue positions, both paths
of an original chance/else action, and CAT 1244's yaw timeline and changed
rendered pixels. These tests do not access browser pet saves. The API
accepts bounded JSON frame lists at `POST /api/frames/{breedId}`; it only reads
geometry and does not persist or execute a submitted script.

## Format research and deployment

The supplied installation has x86 PE32 containers under `.cat`, `.dog`, `.toy`,
`.clo`, `.env` and `.dll` extensions. Adult breeds include LNZ text; scenes include
BMP backgrounds; the species DLLs include BHD directories and **BDT** animation
payloads. The directory/frame layout documented in the community as BHD/BHT also
matches the sampled BDT resources in this installation.

Useful prior work:

- [Petz file-format research](https://github.com/thenickdude/petz-file-formats)
  and [animation format description](https://github.com/thenickdude/petz-file-formats/tree/master/animations).
  The implementation here independently uses Python's standard library.
- [PetzNET](https://github.com/faebots/PetzNET): a separate library documenting
  support for breed/LNZ data; not a dependency of this project.
- [LNZ field documentation](https://petz.miraheze.org/wiki/LNZ) and
  [LNZ Pro field guide](https://petz.filthyhippie.net/lnz-pro-101.html):
  corroboration for Add Ball and Linez layouts found in the installed resources.
- [OpenPetz](https://github.com/OpenPetz/OpenPetz), inspected at commit
  `6ea7ddf76ba7d4f323605fe09ce761280fa92658`: SCP research supplied initial format
  leads. The decoder here is independent, uses no OpenPetz dependencies or copied
  source/assets, and verifies those leads against locally supplied game data.

No game code or assets are uploaded or redistributed. “Abandonware” does not by
itself grant redistribution rights; keep your game files private and use assets
you are entitled to use.

Docker deployment is intentionally deferred. This loopback-only standard-library
server is **not production-ready** and should not be exposed directly. A home
deployment will need an appropriate production serving layer, authentication,
TLS, server-side save decisions, and a read-only mount of privately supplied
assets. Multiplayer and shared simulation would be separate features, not
something Docker supplies automatically.
