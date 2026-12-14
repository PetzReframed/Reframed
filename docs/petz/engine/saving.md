# Saving pets and the saved roster

[Documentation](../../README.md) | [Engine](README.md)

How saved pets are admitted as actors, how a live pet is synchronised and written, the save-failure dialog, saving at shutdown with the daily history, and what the persistence checks on the real page established.

## Original saved-roster actor admission

`native-world-admission-realization.js` connects virtual `+0x468` to the
verified breed `InitNormal` path with the adopted flag set. The original test male cat
regression scans its `.pet` through native registry loading, runs the actual
world admission timer and populated-roster selection, then downloads the actual
B+W Shorthair factory, and replaces the newly constructed actor's temporary info
with the roster's existing PetzInfo reference. Its genome, ancestry GUID,
relationship and attitude owners remain the saved objects. Original save bytes
remain unchanged. This is native integration coverage, not main-application
roster UI or a save/reload implementation.

The B+W scalar delete at DLL `0x10001510` is independently pinned: it calls
PetSprite destruction, destroys the reference head at `+0x4bd8`, then conditionally
frees the actor. Other breed-specific destructor tails are not inferred from it.
The regression disposes the admitted actor while retaining the registry's info
reference, injects a native allocation failure at GlobalPetStateMachine creation
through that same timer/selection coordinator,
and verifies exact heap-baseline restoration, native error transfer, zero stack
frames and no outstanding module acquisitions. Startup WORD consumption and
native timer rescheduling are checked. Saved-pet selection runs in playroom mode;
the original Adoption Center mode-zero exclusion remains intact. A subsequent
admission through the coordinator and full
disposal succeed with the same saved identity. Shared species/common resource
modules and deferred DLL unloading use their actual implementations.

Tests: `native-saved-pet-admission-original.test.mjs`, the world-admission
Node cases and the original-source admission tests. Coverage is one
nonpregnant original test male cat; pregnancy and arbitrary custom breed destructor tails
are not covered by these tests.

## Saved test male cat in shared Family Room frames

`native-saved-pet-world-original.test.mjs` extends roster admission into the
original Family Room with its real Case, toys, existing Alley and a second
B+W actor created from the test male cat's unchanged save. Both breed providers use the
canonical shared-world dispatcher. The saved actor remains in the active scene
through 55 complete world updates and colored frame publications; its genome,
trait storage, relationship owner and ancestry GUID remain the saved owners.
The native sound path uses original PCM and an explicit Node AudioContext test
backend, which verifies graph/buffer operations without claiming audible output.

The run reaches real two-pet behavior. The fetch-partner cursor choice calls
the existing native chance body. The actual Oberon Empty utility is constructed,
including its source-pinned false cat/dog predicates. Social awareness event19
passes the other pet as its third argument, matching pushes at `0x576f94`;
without that argument the event is not inserted. Peer reaction
`0x502a20` performs its target-information prelude and event19's verified return
arm. Its specialized reactions are covered in [Peer reactions and departure associations](../pets/peers.md#peer-reactions-and-departure-associations).
Walking-state peer checks use the established model-ball projection,
rectangle, pairing and event insertion implementations.

Full actor disposal after these updates frees each captured private owner and
removes the actor from scene and manager vectors while retaining roster info.
The populated-room test also verifies exact heap-baseline restoration after a
native initialization allocation failure, followed by successful admission and
disposal. Per-frame automatic storage returns to the enclosing fixture baseline,
and original resource/audio leases return to zero. Case invalidation during
teardown uses its existing canonical dirty body and verified Host-to-Area cast.
This coverage does not establish arbitrary-duration multi-pet behavior, all
specialized reactions, or writing the evolved pet back to disk.

The same `native-saved-pet-world-fixture.js` runs in offline Edge via
`python -m tests.petz.check_native_saved_pet_world_browser`. Original packet and module
preloading finishes before networking is disabled. The recorded 55-tick run
published 163 frames, retained 306,022 nonblack canvas pixels and played 30 sound
buffers through a running real AudioContext. The browser executes the same
saved-owner, private-owner disposal, native allocation failure, exact heap
restoration and retry assertions as Node. No gameplay request occurred and the
original test male cat file remained byte-identical. This remains a dedicated native
fixture, not the main application's save UI.

The shared browser filesystem supports the reached `_fstat` timestamps for
live saved-input descriptors. Mounted files supply explicit original signed
mtime/ctime values; replacing a mounted file preserves an already-open input's
metadata. Closing the stream invalidates its descriptor. Only observed offsets
28 and 32 are written; absent metadata is an explicit boundary, and other
caller bytes remain untouched. Four filesystem regressions cover these rules.

## Live-owner save synchronization and memory framing

`native-pet-save-synchronization.js` recovers `57f840`: the shell activity,
preview bit `0x200`, force-byte and persistent ID gates precede timestamp,
nine live trait queries/setters, Ballz appearance capture (`4577a0`) and roster
reference replacement. Forced synchronization still rejects preview actors.
The current saved test-male-cat timer fixture admits through the preview branch;
writable Case admission must precede a claimed live gameplay save/reload.

`native-pet-save-framing.js` implements the byte-framing portion of `4d8aa0`
using a new owned memory output. It copies the descriptor, selects version 3,
temporarily removes thumbnail pointers, computes payload and header checksums,
then serializes the native owner again before the original bitmap marker and
DIB payloads. The second serialization is intentional: learned-value decay is
part of the original writer. Thumbnail references are restored on completion
and native exceptions. The original disk-open, filename, retry/dialog wrapper
`4d9d20` is not claimed by this memory operation. Bitmap writer `45f830`
preserves binary-mode changes, flush/state checks and live handle reloads;
its exception prefix retains the reached lock, matching the native body.

Focused tests cover all gates, clamped trait updates, canonical roster links,
appearance padding, bitmap locks and native failures. Framing of the original test male cat
reloads into fresh native owners with valid checksums, equal Genome, learned
attitudes, relationships, ancestry/identity, original DIB bytes and the opaque
64-byte tail. Both restored owners fully dispose; the source save is unchanged.
This establishes native serialization compatibility, not yet post-gameplay
writable admission and persistence. Original bodies are pinned in
`tests/petz/test_native_live_save.py`.

## Case admission and interaction continuations

`native-case-pet-admission.js` implements Case `+2dc` (`4e37b0..4e3d15`).
The selected suitcase slot remains captured while the visible selection resets.
Duplicate IDs, species restrictions and the original sex prompt precede download
loading. Admission replaces the constructed pet's private PetzInfo with the
actual roster owner through intrusive references, then initializes the breed.
This path does not add the preview flag that suppresses saving. Native errors
6 and 70 delete the failed actor and return failure; other native errors
propagate after deletion. Startup actions run outside that cleanup region.
UI error formatting remains an explicit service. Ten focused tests exercise
ownership, prompts, ordering, gates and failure cleanup; executable evidence
pins the complete body and Case dispatch slot.

The sex prompt is DialogBoxParamA(Shell +518, 167, Shell +540, `4c5980`,
&record) at `4e397d`, a modal step: `admitTask` yields it with its 0x530-byte
automatic frame held and, on the answer, sets PetzInfo +5bbb0 (7 is female),
clears LoadInfo +314 & 0xc00 and copies the sex to AncestryInfo +31 before the
download load. The Oberon prefilter `4ce4b0` runs a Case row's admission as
this task, so the browser task driver opens the dialog as it does the runaway
dialog (`415900`). The synchronous `admit` (startup realization, which skips
0xc00 pets as the original does) fails explicitly at that intent. The
directory update (`41c510`) and the registry refresh (`4daf00`) do not open
the dialog; the refresh's mark is answered at the pet's first admission.
The dialog is reached as an intent of the admission generator, not called
synchronously with a raw address.

## Writable saved-pet gameplay save and reload

The dedicated original test male cat fixture selects the real Case popup slot,
delivers its menu command, and admits a writable actor through Case `+2dc`.
This is distinct from the existing 55-tick preview-admission regression. A
10-tick writable run passes in Node and offline Edge with actual world updates,
rendering, AudioContext playback, native live-owner synchronization, a new
59,148-byte PET buffer, and checksum-valid deserialization into fresh owners.
The original file remains byte-for-byte unchanged. The pet-file inspectors of
`web/petz/pet-save.js`, which do not use the native save code, also accept the new bytes, checking header and payload
checksums, appearance, behavior and associations. Fresh Genome, both learned
attitude owners, relationships, ancestry and identity match the serialized live
owners; appearance and the opaque 64-byte trailing block are preserved. Fresh
owners and the gameplay actor are fully disposed; injected admission failure
and subsequent retry also balance their resources. The deterministic fixture
clock writes timestamp 123. This is memory framing; public application durable storage and save UI are
separate integration work.

The writable entrance transfers the actor from the Area into the Door using
`4e79e0 -> 4c1c60 -> 4cdf00`, including the enabled-Door gate, removal from its
previous Host, and ordinal collection. The first reverse scene traversal
updates the pet under the Area and subsequently under the Door: ten world ticks
therefore produce eleven pet updates. Tests check that the Area no longer owns
the pet rather than retaining a duplicate membership. Canonical Case/Door
parent projection and false base type predicates also cover nested teardown.

Materialized modifier serialization `42a000` initializes eighteen native
196-byte descriptors, then copies both modifier row families in native order.
It preserves the descriptor library/vector tail; invalid rows retain the
completed prefix. Mixer shutdown compares retained raw association
addresses, matching `42ee73`, so a stopped slot referring to an already freed
mixer is never dereferenced merely to compare addresses. Focused tests cover
both changes and complete original bodies/instructions are pinned.

The ten-tick Edge evidence records fourteen publications, two AudioContext
plays, 306,487 visible pixels, full disposal and retry, and zero gameplay network
requests. The writable 55-tick continuation remains under integration through
StateEnterPetDoor and subsequent native behaviors; the separate preview path
already retains its 55-tick coverage.

Peer entrance event 0 in `native-pet-event-dispatch.js` uses the original
`502a8e..502cad` continuation after the single target-information query. It
constructs goal 36 at priority 98 for the entering pet, goal 10 at priority 99
for an associated dependent, or goal 33 at priority 98 for another pet.
Temporary argument references and embedded GoalToken/PlanToken owners retain
their original cleanup order. Regression checks cover all three targets,
a missing registry match, and native versus diagnostic failure ownership.
The other specialized peer reaction arms are implemented; their downstream
behaviors retain separate integration requirements.

`native-pet-save-coordinator.js` recovers the full filename/retry body
`4d9d20..4d9ef8`. It formats the original relative Adopted Petz filename,
snapshots registered pets, synchronizes the last matching WORD identity through
`+910(0)`, and initializes a missing `PetzInfo+9bc` seed from the low DWORD of
QueryPerformanceCounter. The source force-zero synchronization gate is retained.
Each write attempt freshly frames the live owners. A generator yields owned
bytes and the filename; the browser must preserve the borrowed world owners,
await its durable commit, and resume with the actual boolean result. Source
success is returned only after that result. Failure preserves the native global
prompt suppression and Retry response 4; retry reframes current owners. When no synchronous dialog platform is present, the generator yields the
original `401380` call arguments as a separate retry-dialog intent and waits for
an integer response. It never automatically accepts or cancels that dialog. Tests cover registry ordering, missing seed initialization, pending
commit, live reserialization, suppression and native/host exception prefixes;
the complete original body, filename and imported counter call are pinned.

The original-resource filesystem regression drives that coordinator after ten
live test male cat ticks. An actual missing-directory write fails with ENOENT; the
native retry request remains pending while the live actor is synchronized with
an advanced fixture clock. Retry produces different freshly framed bytes,
which are written to a newly created temporary test male cat's `.pet` file under `Adopted Petz` and
read back exactly. The existing editor validates that file, and the native
loader restores fresh owners from it. Those owners and coordinator allocations
are fully retired before the gameplay actor's existing failure/retry/disposal
checks. The original file is unchanged and the temporary directory is removed.
This exercises real filesystem failure and recovery without substituting a
successful write callback or claiming browser IndexedDB integration complete.

## Save failure dialog

The `401380` parameter wrapper and `401000` message body use the original
RT_STRING title, prefix, and formatted error detail. They retain suppression,
deferred-error fields, captured imports, error globals, and modal counters.
A yielded MessageBox continuation lets the browser await an explicit choice
without returning a fabricated synchronous result to the save coordinator.
The original Retry/Cancel error flags are displayed by an owned DOM modal;
Retry returns 4 and Cancel or Escape returns 2.

Six focused tests and two source checks cover formatting and native state.
The offline Edge regression uses verified original strings and tests Retry,
Cancel, Escape, Enter, modal focus, duplicate-dialog rejection, literal text
rendering, and stack/counter ownership. The save operation keeps native
simulation and input dispatch suspended while this modal is active.

## Shutdown pet saving and daily history

`native-pet-save-all.js` recovers `4da0f0..4da2be` as an explicit generator:
each original per-pet save suspends until its durable write or retry dialog
resolves. A canceled individual save retains the original behavior of continuing
to the next eligible pet. Null and excluded PetzInfo rows are skipped; the live
count is reloaded after actual saves. Descriptor and intrusive-reference vectors
shrink through the existing native registry owners after the loop.

`4da0f0` has two callers: Cleanup (`402b60`, Close game) and the Adopted Petz
directory update `41c510`, which runs it when the scan changes the roster
(`41c010` on a directory notification, and `4046b0` after a startup Petz II or
Petz 3 import). No timer and no Adopt path calls it; adoption saves its one pet
with `4d9d20` directly (`4de7a0`). It walks the registry's info vector
`66aa10`, not the live sprites. `LoadAdoptedPets` (`4d93d0`) gives every
`.pet` file in Adopted Petz a full PetzInfo row at startup, and PetSprite
destruction (`4d0220`) keeps the row when a pet is put away, because the
registry still holds a reference (it refreshes the LnZ info, `LnzInfo::Init`,
instead of deleting it). So a pet in the Case is saved from that row. Each
non-null, non-dependent row (`+5bbb2` 0) is saved through
`SaveAnAdoptedPet(row, info, false)`: the `false` skips the per-pet live
synchronization, because `UpdatePetsStuff` (`4d9f00`) has already
synchronized every live pet (`+910`), recorded the daily history and updated
the whole-day timestamps (`+34`, `+3c`) of every row. A failed write shows
retry dialog `401380` unless `6587d0` (inside WM_TIMER) is set; a declined
retry returns false and the loop goes on to the next row.

The page's **Save pets** (`browser-native-save-pets.js`) runs this same
generator through the durable storage, so a pet in the Case, the roster's
whole-day timestamps and the daily history are saved by it as they are by
Close game, and a declined retry does not end the loop.
`tests/petz/browser-native-save-pets-original.test.mjs` takes the built
test male cat out and leaves the built test female cat in the Case: Save pets
writes both files in registry order, byte for byte what `4da0f0` writes when
Close game runs it straight afterwards; the Case pet's file reads back into
fresh native owners equal to its registry PetzInfo; and a declined retry on
the first pet still saves the second. The same check fails against a selection
of only the pets that are out (one file). `tests/petz/check_browser_native_save_pets_case.py`
(main thread, and `--worker`) imports two cats built through the port's adoption (a male and a female,
`tests/petz/built_pets.py`); startup brings one out and the other stays in the Case. When startup brings
out the female cat (a Calico) and her first update out of the Case earns the
Happy Pet Certificate (dialog 235), as the saved Calico's did in the runs before the check built its pets, the
check presses its OK and reports the tick at which the certificate appeared (`certificateTicks`). After ten updates of
the pet that is out, Save pets reports two pets, both durable heads are new
commits, both files pass the Editor's checks, and the Case pet's stored file
read into fresh native owners matches its registry PetzInfo. A page reload
without reimport finds the same bytes and the same roster.

`native-pet-save-preparation.js` implements `4d9f00..4da0ec`: native Shell gates,
reverse live-pet synchronization, captured time function, whole-day timestamp
updates, and automatic predicate/vector cleanup. Its daily history child
`native-pet-history-snapshot.js` implements `4ee750..4ee8dd`, including nine live
trait reads, captured localtime results and the original day-of-year comparison.
The ten-sample FIFO corrects the original discarded-snapshot leak documented in
[its bug page](bugs/original/daily-history-leaks-evicted-snapshots.md).

Twelve focused runtime regressions and three original-executable checks cover these
bodies, including native failure cleanup, callback mutation, canceled saves,
actual reference relinking and bounded snapshot ownership. The shutdown coordinator delegates to this save generator. An original-resource
test with the test male cat performs ten live updates, then runs the default preparation,
history and save-all bodies, writes a temporary file and reloads it into fresh
native owners. The separate Editor validates compatibility and checksums. This
Family Room fixture explicitly supplies the active byte normally set by final
Application initialization; it does not establish full main-page shutdown.

## Exit through the pet door and public persistence regression

`native-pet-state-exit-door.js` implements State 15's complete
`5060a0..506b2f` Execute body. Every invocation queries actual Door candidates
and retains the native Case and peer references. Entry captures the Door center,
selects the age/trait-dependent action and copies the selected original banner;
updates preserve the Door wish/open/closed conditions, script event ordering,
shared CRT draws, and transition to State 16. Temporary references use the
specific original cleanup path: early transitions reset the table and detach,
ordinary returns splice neighbors only, and native exceptions run destructors.
Reference vectors dispatch each live canonical row's destructor before freeing
the captured allocation. Host errors retain the reached ownership prefix.

Sixteen focused tests cover the full Door-condition truth table, shell mode
switch, strict probability thresholds, real linked peers and populated reference
vectors, banner copies, captured RNG imports, and native versus host exceptions.
The original executable's full 2703-byte body, helper bodies, vtable slot and
seven-state exception metadata are pinned. The module is wired into state
dispatch, production automatic storage (72 bytes), and the established static
route test. These checks do not by themselves prove all gameplay dependencies.

The public browser persistence regression uses the page's pet import, original Intro
controls and actual Case pointer input. It accepts a completed native timer
admission or an enabled native menu command, requiring exactly one writable
test male cat with a real Case-slot reference and no runtime errors. A disabled
duplicate menu is cancelled without changing its availability rule. The test
reports vacant entries within the actual registry count without requiring a
vacancy; unused allocation capacity is not evidence of a live null slot. Its second-document
stage reloads in the same browser context without importing again and compares
the durable head and exact committed bytes.

The public-route offline Edge regression passes both documents. The first
completed 41 native timer updates with 45 actors and 25 mixers, then committed a
59,148-byte file of the test male cat through Save pets. Fresh native owners independently
read the committed data and preserve Genome, both learned attitude owners,
relationships, ancestry, identities and opaque fields; their temporary storage
is fully released. The independent editor accepts identity and appearance
checksum. The second page mounts the same SHA-256 head and exact bytes without
import, and admits the test male cat into a real Case slot again. Both observed admissions
used the native timer coordinator; the test does not force that timing. Native
stack frames/bytes, display leases and stopped timers are zero; the canvas has
10,773 colors. Both gameplay intervals make zero network requests, and the
original installed test male cat bytes remain unchanged. This
proves public import/save/reload, distinct from application-wide shutdown cleanup
and from the longer dedicated saved-pet gameplay regressions.

## Live-pet save wrapper

The complete `57f770..57f834` wrapper is available as `createNativeLivePetSave(world).save(actor)`. It preserves the Preview and Shell gates, passes `1` to the actual breed-index virtual, captures the two registry backing pointers, suspends the directory watcher, and delegates to the existing durable-save coordinator as a generator. After normal completion it reloads the current watcher and signals resume; native and host failures retain the original suspended prefix because the source provides no exception resume path. Six focused tests cover those gates, pointer/event captures, suspended writes and failures; the complete wrapper, breed-index body and platform imports are pinned to the original executable. Scene-change and world-timer callers compose this generator through the suspended-update task path described below; longer-session and populated-shutdown results remain separately bounded.

## Save selection and live registry capacity

Save pets does not select live actors; it walks the PetzInfo registry like
`4da0f0`. The individual-save membership check traverses only the registry's
live actor prefix. Unused pointer-array capacity can retain a token for a
retired actor after native departure and readmission; it is not part of the
live roster and must not be dereferenced during save selection.

`PETZ_APPLICATION_FAULT_TAIL=1 python -m tests.petz.check_browser_native_application_persistence`
enables a deterministic browser regression (in PowerShell, set the environment
variable separately before running the module). After real admission, the check
stores and frees an actual heap owner in an unused registry slot, preserving
the original token for restoration. It proves that dereferencing that slot
fails, then uses the public Save pets button and the normal native and Editor
validation plus a fresh-page reload. The passing case has 45 live actors and
capacity 64, writes a 59,148-byte PET and reloads the exact durable head without
reimport. The original file is unchanged; gameplay stays offline and stack
and display ownership balance.

## Long public persistence scenarios

The public persistence check run for longer targets, in offline Edge with one
writable test male cat. The observer delegates every update once and reports
completed pet calls, world ticks and owner instances separately, so a pet that
leaves through the Door and is readmitted is not counted as one uninterrupted
live owner.

| | 1,000 pet updates | 2,000 world updates |
| --- | --- | --- |
| Updates | 1,000 completed writable Host+8 updates, 1,004 world updates, application tick 1,038 | 2,005 world updates, 1,993 pet updates |
| Actor owners | one | two: a natural Door departure (State 15) at tick 704 commits a 59,148-byte save, and Case readmission follows at tick 714 |
| Final Save pets | 59,148 bytes, SHA-256 `18b926ada3a70588a1deb30e9b6cd163460016b45a15cc3df686c691eef566bf` | 59,224 bytes, SHA-256 `d2ab28172355507da475500e52d3a5137a52978bc8de623d235797fe455febb8` |

In both, fresh native owners read the committed bytes and preserve identity,
Genome, attitudes, relationships, ancestry and opaque fields; the independent
Editor accepts the checksum; a second page load in the same browser context
mounts and admits the exact head without reimport; gameplay makes no network
requests; the original file is unchanged; automatic stack frames and bytes and
display leases end at zero; and no runtime or message-loop fault is recorded.
Every Door departure save has the same native-owner and Editor validation.

Both independent save inspectors agree on the 76-byte growth of the file
committed by the longer scenario: the association matrix grows from 847 to 923
bytes, adding sprite IDs 10042 and 10044 under category 20000 (no specific
goal). Each added numeric value is zero. All 26 prior association values and
timestamps, all 22 behavior trait records and the existing affinity record are
unchanged. This proves persistence of additional association records, not a
numeric learned-attitude or peer-relationship change. Other same-length saved
fields also change; the matrix is not the only changed byte region.

Limits: the development-machine warm median of the longer scenario is 66.1 ms
and its 95th percentile 113.5 ms, so it says nothing for playable performance.
The scenarios do not establish a naturally changed peer relationship surviving
reload, every life-state outcome or recovery of an arbitrary session. The
locomotion branch at `525d62` that a session of this length reaches follows the
original state-8 transition and returns through the automatic-frame cleanup
boundary (locomotion tests and original-source checks cover it).

## Bugs

- [A pet that failed to load could stop startup](bugs/port/failed-breed-admission.md) (port)
- [Daily history evicts snapshots without freeing their storage](bugs/original/daily-history-leaks-evicted-snapshots.md) (original game): The daily history drops its oldest snapshot without freeing it.
- [A history sample in the future blocks that tag](bugs/original/future-history-sample-blocks-its-tag.md) (original game): A history sample moved past the clock blocks new samples of its tag.
