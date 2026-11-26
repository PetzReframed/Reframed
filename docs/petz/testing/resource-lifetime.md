# Resource lifetime checks

[Documentation](../../README.md) | [Testing](README.md)

What is verified about releasing or cancelling resources, windows and pending loads at shutdown and when a load
is superseded: the loader and the asset store, the worker host, the presenter and its windows, and the storage
connections. The mechanisms are described in [Shutdown and teardown](../engine/shutdown-and-teardown.md) and
[Memory](../performance/README.md).

These are component tests with tiny synthetic files and injected codec, crypto and transport boundaries. They
establish that a continuation is fenced and that references are released. They do not establish the timing of a
real network or browser abort, a measured memory reduction, garbage collection, or behaviour in a running game.

## Resource continuations after shutdown

`tests/petz/native-application-loader.test.mjs` covers the loader. Four
regressions reproduce the earlier loader: a fetch resolves its
headers after timeout or caller cancellation, then starts reading the body and
creates another deadline. The loader now rejects that abandoned request
before either action. Manifest and packet paths are covered; ordinary retry,
checksum and cache behavior retain their existing tests.

`tests/petz/native-asset-store.test.mjs` covers the store. Thirteen shutdown
regressions cover closing during cache discovery, background prefetch, successful
room loading and row hashing; reading a closed snapshot; and late cache marks or
transfer-size results. Ten of them fail on the corresponding unfenced path; the other
three preserve caller cancellation, completed-load cleanup and synchronous
status-callback disposal.
After closing, no later room is fetched by the queue, no late rows enter the
native registry, no ready status is emitted, and cache discovery does not restart.
The gate's freeze/thaw accounting remains balanced.

The loading factory owns a private transport controller. Confirmed store disposal
or failed factory construction aborts its active transfers, without aborting the
caller's controller. Caller cancellation retains its reason; its forwarding
listener is removed after failure, completed non-retained loading or disposal.
An injected shared bundle receives no implicit cancellation. Disposal is idempotent.

A startup scope keeps assets owned while parallel imports/storage and application
construction finish. MAIN and WORKER use the same scope. Failed handoff aborts
pending loading and disposes returned or late-arriving stores; success transfers
ownership to the application. Six cases cover pending loading, sibling failure,
constructor failure, immediate callback return and successful later room loading.
Five fail against the previous unscoped behavior; the success guard already passes.
Initialization and gameplay after successful handoff and partial native
constructor cleanup are separate boundaries. Current MAIN/WORKER callers do not
pass an external signal to that scope: an external caller cancelling after assets
resolve while its constructor remains pending does not cancel or unwind that
constructor. Cache operations already in flight also cannot be rolled back; the
checks prevent later dependent work and publication. Fresh MAIN storage handles have
[separate handoff cleanup checks](#main-startup-storage-handoff).

Original caller cancellation is terminal for a factory-owned store, including a
plain Error reason: active loads, retry backoff, late row hashes and background
prefetch stop without another retry or late installation. Eight cases first fail
before the fix; both Error and AbortError preserve reason identity, unlink the
caller's listener and balance gate thaw. The factory passes its injected clock to
the store for deterministic timer checks. Normal Close retains its default
AbortError; injected shared bundles retain their own lifetime.

These are mocked transport/crypto and real loader/store-logic tests. Native hashing
and shared injected operations retain their own cancellation semantics. They do
not establish real network/browser abort timing, a measured memory reduction,
or new MAIN/WORKER gameplay acceptance.

The loader and store tests run sequentially on Node 26 and on the CI's Node 24; see the
[final factory checkpoint](#metadata-and-full-load-factory-cancellation). Full
build and browser acceptance remain separate CI checks.

## Worker host startup and Close ownership

`tests/petz/browser-native-application-host-lifetime.test.mjs` exercises the production
host factory and bridge through source extraction with inert Worker, transport and
presenter boundaries. Seven cases pass, including four that first failed against
the previous host. Factory rejection terminates its owned worker and removes its
frame-rate subscription. Confirmed Close does the same; cancelled Close keeps both
active. Pending commands settle on release, late file/confirmation/pose callbacks
are fenced, and cleanup does not replace the original constructor failure.

Bridge disposal removes its own audio-state listener and terminates its pose
worker once. It does not close the caller-owned AudioContext. This establishes
component ownership, not actual browser scheduling, native cleanup or measured
memory savings. Presenter whole-owner cleanup has separate checks below. The test
is registered in the source CI Node gate.

The language/photo worker transport fixtures pass four cases after adapting their
mock construction seam to the handoff wrapper. Those tests isolate preference
transport; the asset-store file exercises real handoff behavior with mock files.

## Presenter resource disposal

The presenter releases its GPU-setting subscription, pending animation callback,
queued bitmaps, pose buffers, overlay records and lazy producer bindings on
disposal. It terminates only the pose worker it created. Borrowed canvases remain
untouched; late bitmap completions are closed and late pose/settings callbacks
cannot restart drawing. Disposal is idempotent. Existing producer unbind behavior
invalidates delayed render callbacks and stops its idle timer; the rendering
algorithm and frame-rate policy are unchanged.

`tests/petz/browser-frame-presenter.test.mjs` and
`tests/petz/browser-native-presenter-ownership.test.mjs` cover this. Three disposal
regressions fail with the previous no-cleanup behavior; four integration
cases fail before confirmed-Close and connector ownership are wired. A
native-close failure control already passes. MAIN disposes only a presenter it
created; an injected presenter remains caller-owned. The page bridge owns its
presenter and releases it on failed setup or confirmed Close. Cancelled native
Close retains the presenter and frame-rate listener. Partial native constructor
unwinding and failed native cleanup remain separate limitations.

The checks use fake canvases/workers and extracted production close/connector
bodies with inert native services. One snapshot test uses the real producer's
asynchronous bitmap path; GPU cleanup uses an unavailable-context fixture, not
shader execution. No native-game browser session or measured memory/FPS saving
is established. 

The main-frame production, worker-frame ordering and pose-worker
producer cases and the host, language and photo transport cases beside them pass too.
The ownership test is selected by the source CI gate.

## Deferred asset reference retirement

Deferring a mounted room file or replacing a resource with its verified head copy
also retires that removed reference from the loader's ownership counts. Previously
those references could never be consumed, so their counts kept decoded arrays
retained and prevented a surviving sole consumer from taking ownership. Only
replaced references are discarded, after the whole deferral plan validates.
Live resource keepers, verified head copies and genuinely shared byte arrays keep
their existing ownership. A failed plan leaves the full-load fallback untouched.

Five synthetic real-loader cases cover mounted-file and head identities, distinct
live aliases, repeated deferral, validation failure/fallback, and the production
loading factory. Four first fail against the previous accounting; the fallback
control already passes. Exact surviving bytes and sole-holder transfer eligibility
are checked without forced GC, native assets, a browser or a performance profile.
This is an ownership/accounting correction, not a measured RAM or FPS saving or
an explanation of the remaining iPhone report.

## Held image-form cancellation

The resource transport keeps verified future-room JPEG XL forms in memory when
persistent caching is unavailable or fails. These unconsumed forms now leave the
transport's held map when its signal aborts. Its abort listener exists only while
that map is nonempty and is removed after the last form is consumed. Cancellation
from a progress callback is checked before retaining or admitting the resulting
bytes. Shared picture keepers, integrity checks and cache policy remain unchanged.

Eight tiny loader cases cover missing/full caches, retained-form cancellation,
synchronous download/completion cancellation, late cache-write completion and
exact-byte reuse. Six fail before the correction and two controls already pass.
A temporary, delegating Map observer identifies only the fixture's form entries
and is restored in finally; it checks explicit map ownership rather than GC.
The 44-byte test form uses an injected picture keeper, with no codec worker,
encoder, native assets or browser. No reclaimed-RAM or FPS figure is established.

## MAIN startup storage handoff

MAIN owns the freshly opened playscene, photo and upload connections until the
application constructor returns successfully. Any failed handoff closes completed
handles and handles that resolve later. Matching page fields are cleared without
erasing a replacement owner. The cached pet connection and its promise remain
borrowed because pre-Run imports also use them. Success transfers the new handles
for normal application/Close use; initialization and runtime failures after that
point are not part of this cleanup. No native Close or partial native-object
unwind is attempted on constructor failure.

`tests/petz/browser-main-startup-storage-handoff.test.mjs` passes eight cases, seven
of which first fail before the fix. It executes the actual MAIN callback extracted
from the page with controlled import/open promises and inert storage owners.
Tests cover import, asset, sibling-open, paint, intro and constructor rejection,
early/late completion, replacement identity, preserved original failure when a
close throws, untouched cached pet ownership and successful transfer. Backup and
Gallery use separate connections; the test does not open IndexedDB or run a game.

The file is selected by the source CI Node gate. Browser database-upgrade
behavior and complete application constructor teardown remain separate checks.

## Cancelled resource admission after a promise handoff

A progress callback can queue cancellation after a transport has checked its
signal but before its resolved promise reaches the bundle. The bundle now checks
that same signal again before accepting a packet, including a refetch after a
prefetch and the older V1 assembly path. This prevents late results from becoming
resident. Already resident data keeps its existing read semantics; the public
bundle API, integrity checks and shared picture-keeper ownership are unchanged.

Eight focused cases cover plain bytes, reconstructed forms, prefetch and V1,
each with queued cancellation and a successful control. It uses tiny synthetic files and injected codec,
crypto and transport boundaries, not real network timing, image workers or a
browser. 

## MAIN window early-header retirement

Removing a MAIN presentation binding clears that visible window's pending pose
header as well as its queued frame and motion state. Other windows' pending
headers remain available. The existing producer generation check still closes a
bitmap that finishes after its binding was removed, preventing a delayed result
from recreating the retired state.

Two cases use the real presenter and producer with controlled bitmap completion.
A temporary, delegating Map observer verifies the exact header owner and is
restored in finally. The retained-header case fails without the fix; the
late-bitmap control passes either way.
This checks explicit window ownership, not garbage collection or measured memory
savings. Worker page retirement has a separate transport boundary.

## Worker window retirement and MAIN timing ownership

A worker presentation binding now posts a retirement event through the same FIFO
as its frames and pose headers, after invalidating its producer binding. The page
bridge keeps the visible canvas associated with each received publication and
uses that cached owner for retirement. The worker's handle releases travel in the
same FIFO, after every frame, pose header and retirement that named the handle,
so normal frame/header publication requires a live handle. Unknown or repeated
retirement is inert. Whole-bridge disposal
clears the publication map; a later valid publication may use the same live
handle after an earlier binding was retired.

The presenter releases only that visible window's queued bitmap, motion, arrival,
early-header and timing state. It leaves other windows available for drawing.
MAIN unbind also removes its backing-keyed interval entry, since direct MAIN
presentation records timing against the backing rather than the visible canvas.
This prevents the timing map from retaining an unbound backing.

`tests/petz/browser-worker-frame-retirement.test.mjs` has five cases using the actual
presenter, remote object table and producer, with an inert channel and controlled
bitmap promises. They cover remote release during drain, exact-window removal,
unrelated-window preservation, same-handle rebind, old bitmap closure and FIFO
serialization. Four first fail before the change; the strict unknown-publication
control already passes. The file is registered once in the source CI Node gate.
The MAIN backing-timing case also fails against an isolated pre-change presenter.

Direct canvas-wrapper dirty
snapshots, the separate bounded per-pet waiting queue, real browser scheduling,
GC and measured performance remain outside this component check.

A further case in the same file joins the worker bridge, with the actual worker
remote objects, to the page bridge. Node's garbage collector collects the worker's
proxy of a canvas dropped after one frame; the case checks that the frame is shown
and that the release follows it on the worker's message path and frees the canvas.
With the release sent through the shared slot, which the page serves at once, the
frame fails with "Released or unknown page object handle."
([A frame for a released canvas stopped the game](../engine/bugs/port/a-frame-for-a-released-canvas-stopped-the-game.md)).

## Metadata and full-load factory cancellation

The loading factory checks cancellation in the same continuation as every success
return. Metadata-only V1/V2 bundles and the full-load helper used by shadow and
fallback paths obey the same rule as deferred stores. The helper also checks
before attaching completed bytes. Cancellation preserves its original reason and
removes forwarding listeners; it does not retroactively invalidate previously
resident bundle data or change the public bundle API.

Eight tiny cases cover metadata V1/V2 and full-load shadow/no-head paths, each
with queued cancellation and a live control. Four first fail with a missing
rejection; the four controls already pass. The helper's checks also protect its
no-Family-Room and failed-deferral callers, which were source-reviewed rather
than separately executed by these four-path fixtures.

The loader and store tests pass together. Transport, codec and native
boundaries are controlled fixtures; this is not a gameplay/browser run.

## Loader cache-write synchronization

The held-form cancellation regression waits for the fixture's actual cache-write
entry signal, not a fixed number of event-loop turns. A deliberately delayed
real checksum reproduces the previous CI assertion. The test's bounded context
aborts the loader and releases the held write on timeout. The original ownership
assertion remains: cancellation must prevent a late write from restoring bytes.
The loader/store group passes on Node 26 and on CI's Node 24.22.3. Production
loader behavior is unchanged by this fixture correction.

## Confirmed-close capture ownership

A closed main application remains reachable for its final status. Its world no
longer retains the pose and motion capture hooks after successful native teardown,
surface unbinding, presenter cleanup and asset disposal. Those hooks otherwise
keep replica records, raw snapshots, bitmap handles and motion-owner maps rooted.
Cancellation and failed Close retain the hooks. A borrowed presenter or separately
held capture object is not disposed or mutated by this release.

The existing exact close-handler fixture uses real pose/motion capture owners and
4-by-4 bitmaps. The cases reproduce two retained-hook failures
and preserve one failed-close control, and include cancellation, borrowed presenter and queued
page-bridge frame cleanup. These prove app-root
reference release, not full heap collection or browser close acceptance.

The native layer-clear operation (`1068:6c52`) now removes the selected layer's
pending work and first frame without clearing its historical action/last frame
or neighboring layers. Held-state code can also use the existing script push and
transition operations directly. Three small tests reproduce the missing APIs, with interruption and
return-to-egg controls.
