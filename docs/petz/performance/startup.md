# Start-up time

[Documentation](../../README.md) | [Performance](README.md)

Where the time from Start to the first update goes and what was done about it: the phases of a start, the transport
and decoding of the resource bundle, what a room needs before the game can start, the port's own overhead in native
initialisation, and the smaller savings in the loaders. Memory held at start-up is in [memory](memory.md); the
checks are in [start-up and loading checks](../testing/startup-and-loading.md).

All figures come from one development machine with 12 logical processors that ran other work during most
measurements; the load is given where it was recorded. Elapsed times include waits and are not comparable between
sections.

## Bugs

- [An interrupted cache write could stop startup](bugs/port/cache-stream-startup.md)

## Where start-up time goes

### The phases of a public start

A bounded timeline of the public page in both runtimes observes the real loader, the parallel
application import, resource preparation, native initialisation and the first completed update.

| Phase | Main | Worker |
| --- | --- | --- |
| Loader | 5.067 s | 2.960 s |
| of which byte-table transport, verification and join | 4.676 s | 2.487 s |
| Resource preparation | 2.538 s | 2.624 s |
| of which verified snapshot sharing | 0.541 s | 0.540 s |
| Native initialisation | 2.504 s | 2.686 s |
| First completed update | 98.690 ms | 99.105 ms |

The transport table dominates the main runtime's loader path, and snapshot sharing is not the dominant stage. The
first update is not a steady-state rate. Nested and parallel phases overlap and must not be summed; the elapsed
observations include asynchronous waits and the Intro interaction. Both lanes observe WebAssembly ready with SIMD,
unchanged sources, no errors and no tracked native owner after Pause and Close. The timeline makes no cold-cache,
CPU-attribution or speed-up statement; a populated start and a controlled cold-cache and parse profile have not
been made. See
[the timeline protocol and its limits](../testing/startup-and-loading.md#startup-phase-attribution).

### Start to the first tick, traced

Chrome traces of the served page (32-breed bundle, empty pet storage, headless Edge, the machine at 86
to 100% load) show where the time from Start to the first tick goes.

- **Worker module loading.** In the worker runtime the first 6.4 s go to loading about 1,400 JavaScript modules.
  The worker's static imports reach the whole game through `browser-worker-canvas.js` and
  `browser-ballz-pose-frames.js`, so its payload transport starts only after them. The development server answers
  each module on a new connection (HTTP/1.0, `Cache-Control: no-store`), and module requests waited a median of
  0.7 s for one of the browser's six connections.
- **Bundle transport.** Downloading and checking the bundle takes about 7.6 s more in the worker. On the main
  thread the module and bundle requests share the six connections and the bundle arrived about 21 s after Start.
  This is transport, not native work, and it varies most with machine load.
- **Native work before the first update.** Creating the resource providers, native initialisation and the Intro
  pages use 15.5 to 15.8 s of thread CPU time in either runtime. The splash progress repaints (1.1 to 1.5 s, mostly
  `stretchBlt` copying the 24-bit splash to the window) follow the original: each progress step repaints the whole
  splash.
- **First update.** The Adoption entry with 320 weather particles takes about 4.5 s. Most of it is the record layer
  (`native-runtime-memory.js`, `native-actor-storage.js`), GetUniqueID snapshots (about 1 s; each particle scans
  every actor, as in the original) and scene membership ordinals (about 1.2 s, the same quadratic pattern).

**The gap between `playing` and the first tick in the worker is a polling effect.** A measurement that polled the
page snapshot slowly showed about 15 s between `playing` and the first tick in worker mode, against under a second
on the main thread. With the snapshot polled every 20 ms, `playing` to the first tick is the first update plus up
to one more update (5 to 7 s), because the worker publishes its snapshot from a timer that cannot run during an
update. When most native initialisation ran after the first Intro page, a slower poll could place it after
`playing`.

## Startup resource loading

### Base64 decoding and the byte table

A profile of start-up with base64 payloads attributed about 70% of start-up CPU to decoding the application
payload. Each loader built its bytes with `Uint8Array.from(atob(text), c => c.charCodeAt(0))`, which calls a
function per byte, then re-encoded them with `btoa` to reject non-canonical text, and scanned the alphabet with
regular expressions. The 32-breed bundle references about 750 MB of base64 text, of which 276 MB is unique, because
breed packets share common and species resources. Each start-up therefore decoded about 560 MB. In headless Edge
this pattern decodes 24 MB in 3.1 s.

- **Shared decoder.** `decodeNativeBase64(text, size)` in `web/petz/native-base64.js` decodes in one loop into a
  preallocated array. It accepts exactly what `btoa` produces: the standard alphabet, a length that is a multiple
  of four, one or two `=` only as padding, and zero unused bits. On failure it returns the first failing check
  (`shape`, `size` or `noncanonical`). Each loader maps these to its own messages, in its own order. The texture,
  LnZ and start-up breed loaders, the fixed resource providers (including sounds), clothing, the Case skin and the
  composition's file and cursor decoding use it. The composition still falls back to `atob` for text that is not
  canonical. The palette, state-name, UI, splash, icon and shell-media loaders are small and do not use it. In Edge
  the decoder takes about 140 ms for 24 MB.
- **Byte transport.** `python -m server.petz.native_application_bundle` writes the canonical base64 `encoded` text
  of the packets whose loaders use the shared decoder (`BYTE_KEYS`) once, as raw bytes, into a content-addressed
  `<sha256>.bin` byte table. The manifest lists it as `bytes`, and packets refer to it as
  `{"$nativeBytes": [offset, size]}`. The server sends `.bin` files as `application/octet-stream`. The loader
  fetches the table with `arrayBuffer()`, checks its size and SHA-256 like any packet, and restores each reference
  as a `Uint8Array` with its own buffer; repeated references share one array. Loaders accept these bytes in place
  of the text: `nativeEncodedLength` gives the length of their canonical encoding, and the decoder returns a fresh
  copy. Every per-resource SHA-256 check runs unchanged on those copies. Text that is not canonical base64 stays
  text, so loaders still reject it. Manifests without `bytes` (bundles prepared before the byte table, and the JSON
  payloads of the test harnesses) load as before. With the byte table the 32-breed bundle was 214 MB (a 203 MB
  byte table and 4.6 MB of strings), instead of about 283 MB.
- **Breed module comparison.** The check that each breed-module resource equals its bytes in the module uses a loop
  instead of a per-byte `some` callback.

Start-up of the served page with the 32-breed bundle, measured back to back in headless Edge with the machine at 70
to 100% load. "Before" is a copy of the same tree without these changes, serving the bundle prepared for it.

| Runtime | Arm | Start to `initializing` | Start to first tick |
| --- | --- | --- | --- |
| `?runtime=main` | before | 107.1 s | 119.6 s |
| `?runtime=main` | after | 16.5 s | 29.6 s |
| `?runtime=worker` | before | 138.7 s | 159.6 s |
| `?runtime=worker` | after | 11.2 s | 33.4 s |

The first phase is resource transport and composition; the remainder is native initialisation, the Intro pages and
the first update. The `--virtual-time` start-up gate gives final display hash 1837185183 for both arms.

A main-thread CPU profile of the path with the byte table, from Start to the first tick, samples 34 s, 8 s of it
idle. Resource loading is about 3 s: texture validation 1.1 s, SHA-256 digests 0.9 s (WebCrypto copies each input),
byte copies 0.5 s, bundle transport 0.5 s, the `atob` decoding of font glyph masks in `browser-font-platform.js`
0.5 s and the splash resources' `atob`/`btoa` 0.25 s. Native initialisation is the largest cost:
`native-runtime-memory.js` has 5.4 s self time, `native-actor-storage.js` 3.6 s,
`native-script-sprite-construction.js` 2.6 s, scene membership 1.4 s and Alpo ID allocation 1.1 s.

### Verified subrange transport

The exporter reuses exact validated ENV, TOY and CLO resource ranges within full module files. Canonical base64,
file and resource SHA-256 and size, range bounds and byte equality gate the reuse; unverified or derived metadata
keeps ordinary compaction. Runtime restore still copies each distinct resource into its own buffer and preserves
repeated-resource identity sharing. Native initialisation order, the mutable alias contract and offline
availability do not change.

The published table is 403,019,158 bytes instead of 635,699,126; total referenced uncompressed bundle content
including its manifest is 419,712,778 instead of 652,367,809 bytes (232,655,031 bytes, 35.663% less). Exact
reconstruction of 43 packets and 6,866 resource identities passes separately from four-mode browser fingerprints
and the public page's start-up and zero-owner Close (see
[validation details](../testing/startup-and-loading.md#verified-subrange-bundle-transport)). This reduces transport
bytes; it does not remove runtime private copies or establish a frame-rate or start-up-speed gain. The phase
timeline above was taken before this transport and is not a matched timing comparison of it.

### Private immutable input snapshots

`native-pet-save-input.js` uses `isRuntimeFilesystemSnapshot` to omit its input copy only for authenticated private
filesystem snapshots. Foreign buffers and all exposed copies keep their isolation; existing call sites and stream
state semantics are unchanged. This avoids a transient allocation and copy, including the whole-file copy that the
Wild West inventory below found. Component and original-resource checks and functional parity in both runtimes
with WebAssembly on and off pass; the populated paint, Sponge, save, refresh and readmission check with a male dog
passes once in each runtime, with unchanged sources and strict zero-owner Close (see
[validation scope](../testing/startup-and-loading.md#private-filesystem-input-snapshots)). No frame-rate,
retained-heap or HTTP saving is claimed.

### What a room needs before the game starts: the Wild West inventory

A fresh main-runtime profile observes six ENV resource rows during start-up and thirteen additional
rows on first entry of the Wild West, with full zero-owner Close and unchanged sources. The exact names and the
bounded protocol are in
[the inventory](../testing/startup-and-loading.md#wild-west-startup-and-first-entry-resource-inventory). The fresh
run does not cover every weather or the dependencies of a returning profile.

This is not a safe boundary for loading a room on first entry:

- `native-oberon-area-loading.js` constructs every catalog area during start-up through Download Load and
  `native-download-area-loading.js`.
- `native-download-area-initialization.js` loads sound, banner and surface metadata and invokes area `+0xc`
  HostLoad during that initialisation.
- `native-host-saved-objects.js` synchronously restores each saved module path and selector, properties and
  attachment, recursively loads its nested Host, then attaches the actor.
- Download loading and resource lookup are synchronous; missing deferred bytes throw rather than suspend.

A returning profile can therefore instantiate arbitrary nested saved toys before travel.

`loadNativeApplicationScene` has no production caller. Its verified packet fetch, the registry's
identity-preserving deferred-row fill and the filesystem's `supplyFile` are building blocks only. The asynchronous
preparation before native initialisation can acquire dependencies without interrupting constructors, but is not
first-entry deferral. What deferral needs first is a conservative start-up resource closure that includes arbitrary
saved nested toys; fetching inside a synchronous constructor would not provide a safe continuation boundary.
Offline availability, identity and persistence are constraints for any such change.

The start-up classifier `native-runtime-area-file-filter.js` reads only four header bytes for the stock `MZ` module.
Before the private input snapshots above, `browser-runtime-filesystem.js` input construction passed the full file to
a copying stream: 16,222,940 bytes for the Wild West. That whole-file open was not evidence of full-file
consumption by the classifier.

## Native start-up initialisation

Start-up-only overhead of the port that was removed, found in the worker trace of
[start to the first tick](#start-to-the-first-tick-traced). Behaviour is unchanged:

| Cost in the worker trace | Change |
| --- | --- |
| Sound mixer construction and initialisation: 0.5 to 0.6 s in `pointerWords` | Each read of a mixer's 64-entry handle array built a new accessor array over a new byte view (192 reads per mixer, 49 mixers). The array is built once per mixer. Each read still checks that the allocation is live (`native-sound-mixer.js`). |
| Breed packets: 390 MB of resource references, 65 MB of them unique, each decoded and hashed again (0.9 s SHA-256, 0.4 s decoding) | A transported array that still equals its first verified decoded copy, with the same expected digest, is read through that copy, with no new decode or SHA-256 (`native-texture-resources.js`). Equality is checked byte by byte, so a changed array is decoded and hashed as before. Registered bytes are only ever read or sliced. |
| Fixed providers decoded their structured clone again | The clone's transported arrays are already private copies. The first use of each exact-size array is the decoded copy (`native-fixed-resources.js`). |
| LoadLibrary copies: about 0.4 s in per-byte bounds checks | In-bounds binary copies between separate buffers are one block copy. In-bounds text copies run the same byte loop without the per-byte checks (`native-memory-loading.js`). |
| Case skin and texture DIB conversion: about 0.6 s in per-byte views | 8- and 24-bit conversions run without per-byte views when every access is in bounds and the output does not overlap the input (`native-texture-dib.js`). |

Not changed: the original's construction order, allocation order and random draws. WebCrypto still checks every
packet and the first copy of every resource.

**Measured.** Three traced pairs per runtime, alternating order, comparing one tree with and without these
changes. Thread CPU time from Start to the start of the first update excludes waits for the network:

| Runtime | Before | After | Paired change |
| --- | --- | --- | --- |
| `?runtime=main` (page thread) | 15.5, 13.3, 12.3 s | 12.9, 11.4, 9.6 s | -2.6, -2.0, -2.7 s (median -17%) |
| worker (worker thread) | 15.8, 14.4, 14.1 s | 12.5, 12.4, 13.5 s | -3.3, -1.9, -0.6 s (median -13%) |

Self time across those traces fell from 0.50 to 0.62 s to 0.07 to 0.13 s in `pointerWords`, from 0.70 to 0.93 s to
0.13 to 0.18 s in SHA-256, from 0.61 to 0.90 s to 0.22 to 0.43 s in base64 decoding and copying, from 0.37 to
0.44 s to under 0.01 s in LoadLibrary copies and from 0.27 to 0.30 s to under 0.02 s in DIB conversion views.

Wall-clock pairs at 94 to 100% load (three per runtime, interleaved) were dominated by transport and load: Start to
first tick ranged from 29 to 204 s on the main thread and from 37 to 144 s in the worker for the same tree, so they
cannot resolve a 2 to 3 s change. The first update (3.5 to 9.7 s) and steady updates (median of updates 10 to 40:
paired ratios 0.99 in both runtimes) did not change; none of the changed code runs on the per-update path.

## Smaller savings in loading

Single savings in the loaders and in start-up copies. Each item states what the code does, the condition, and the
count its regression measures. Peak memory and start-up time on a physical phone have not been measured for any of
them.

- **Packet index without key arrays.** Start-up indexes verified resource packets without making an array of keys
  for each record or byte reference: a 32-row fixture counts no such array (64 before). Invalid byte markers still
  fail, inherited fields are ignored, and aliases keep byte identity. The string-table validator makes no entry
  array and no pair per string: none in a 64-string regression (64 temporary pairs before). One prepared table
  holds 2,529 strings.
- **Deferred room packets.** Room restoration walks each record and validates its byte markers without building key arrays.
  A 64-row fixture checks zero row and marker key arrays, shared byte identity, and the restored values.
- **JSON arrays by index.** The start-up and deferred-room loaders traverse JSON arrays by index. During reference
  collection, partial publication and final publication, a 128-row fixture generates no temporary index entry (384
  before). The prepared start-up file list has 562 rows. Resource digests and shared byte-array identity are
  checked after restoration.
- **UI resources in inventory order.** An exclusively owned application UI packet uses the original inventory order
  to locate EXE menus, accelerators and bitmaps: the three-row loader fixture measures six row visits (nine before)
  with the same resource bytes and retirement behaviour. All 80 kind and name pairs of the prepared v25 UI packet
  match their inventory positions, so its two passes take 160 row visits against 6,400 for repeated scans. Borrowed
  packets still look up each resource after the preceding digest, so caller edits stay visible, and reordered
  packets keep the lookup and the duplicate checks. No change in heap size or start-up time follows from these
  counts.
- **UI resource rows kept.** The prepared UI resource provider keeps a complete private byte row when the loader
  has proved that no other start-up packet refers to it. Menu and resource validation occur before the input is
  given up. A failure before the loader retires the payload leaves its rows available to retry; a failure during
  later publication requires a fresh payload. The loader check covers shared rows, failure and retry, and the
  separate bytes returned by public resource reads. The 80 stock resource rows total 3,487,774 bytes; the actual
  reduction depends on which rows are unique in a prepared bundle.
- **Stock breed resources.** File Manager needs the original packets when replacing a breed or restoring one.
  Once an owned start has registered its resources, the loader releases completed validation jobs and replaces
  each unchanged transported row with a reader over its verified copy. Reading the packet again makes fresh
  bytes. This keeps mutations of an old array or a returned array away from the shared resources. Text rows,
  unverified replacements and borrowed packets keep their original representation.
  A direct check rebuilt all 32 original packets and verified the digests of 19,595 rows. With the same ten-pet
  household in an isolated Family Room, the game worker's backing storage after collection fell from 477.7 to
  439.3 MiB while its used heap went from 251.1 to 252.3 MiB. The two-pet control went from 460.8 to 422.6 MiB
  of backing storage. Both measurements disabled the browser HTTP cache during start-up and used on-demand
  rooms. These are retained memory comparisons after admission, not estimates of tick speed.
- **Splash rows.** The splash loader takes ownership of unique, exact-length prepared rows at payload retirement.
  Shared rows still get independent copies, including any bytes exposed by native resource locks. The three
  original splash bitmaps total 1,449,486 bytes; a seven-row fixture containing an alias needs one defensive copy
  instead of seven. The UI and splash loaders record pending transfers in one flat array, avoiding a pair
  allocation per owned row. If a row changes between validation and retirement, it keeps its replacement bytes.
- **The default Case skin.** Start-up makes two copies fewer of the original 1,440,056-byte default Case skin: the
  provider reuses the isolated, exact-length buffer produced when it clones the input packet, and the virtual
  filesystem takes ownership of the fresh snapshot the provider returns. A regression checks that mutating the
  caller's original, a returned snapshot or a filesystem read cannot modify the other owners' bytes. Shared
  buffers and subviews still take the copying path. This removes 2,880,112 bytes of copying per initialisation.
- **A JPEG XL packet that is one whole picture.** A JPEG XL packet containing one picture that spans the entire
  output uses the codec worker's transferred buffer directly; in the inspected prepared bundle this avoids one
  1,440,056-byte copy for the start-up suitcase. The loader still checks the whole-file digest before making the
  bytes available. Tests cover borrowed buffers, repeated placements, cancellation and a bad decode.
- **Cache Storage without room.** When Cache Storage reports `QuotaExceededError`, the loader keeps reading
  verified cache entries and stops creating response bodies for further cache writes in that transport. In a
  fixture with one cached packet and a prefetched JPEG XL form, rejected writes fall from 26 to one. The form is
  downloaded once, rebuilt to the expected bytes, and cached on a later start-up after space became available.
- **A large saved roster.** Start-up limits simultaneous pet reads and verifications to two. Each saved path still
  gets independent bytes. A failed read waits for its active sibling before another tab can take the storage
  lock.
- **One document through start-up.** The hosted WebKit check records top-level document starts outside the page
  and requires one uninterrupted document through start-up, touch, Help and ten more ticks; a regression covers a
  second load of the same URL.
- **Worker start-up.** The page imports the canvas presenter separately from the worker's frame producer.
  Following static imports from the worker host now reaches 22 source modules, down from 1,230. This count
  describes the host's dependencies. Including the page bootstrap and game page brings the current combined
  static dependency count to 114 distinct modules. Download size and elapsed start-up time need a production browser measurement.
- **Byte-file index.** The v2 loader validates byte-file sizes and duplicate names in one pass, then reuses the same file-name index for prefetch and loading. A file gets a range map on its first packet reference. Loading the file releases that map and retains the descriptor for later lookups. For a deferred room with a reference to its entire verified file, the resource now owns the downloaded buffer directly. Overlapping subranges retain independent bytes. Browser timing and device memory have not been measured for these changes.
- **Resource checksums.** The loader compares each SHA-256 result directly with the 64 hexadecimal digits in the manifest. This removes a temporary array and joined string per verification during download, cache rechecking and picture reconstruction. Browser timing remains unmeasured.

- **Packet restoration and filesystem paths.** [Bundle restoration](../../../web/petz/native-application-loader.js) validates string markers and updates packet records in place without `Object.keys` arrays, shares one fatal UTF-8 decoder across packet reads, reuses whole-part v1 buffers directly, and hands off a unique byte buffer when one reference attaches before the remaining duplicate is discarded. The [runtime filesystem](../../../web/petz/browser-runtime-filesystem.js) checks bounded ANSI paths without spreading characters into temporary arrays, skips repeated parent normalization while mounting folders, accepts `owned: true` snapshots in `supplyFile` and `replacePetFile` while still copying `Uint8Array` subclasses, and scans `*` and `*.*` directories without compiling a regular expression. [Focused checks](../../../tests/petz/perf-memory-and-startup-lag.test.mjs) verify zero key-array calls, buffer isolation and reference path parity. Browser timing and device memory have not been measured for these changes.

- **Screen surface setup.** Each drawing surface converts eight circle tables into 67,080 signed row offsets for its pixel stride. The renderer resolves the table storage once per surface. In six paired Node measurements with the global tables already built, median expansion time fell from 143.68 ms to 0.96 ms. Both versions produced identical bytes at both tested strides and consumed the same random samples. Run `node tests/petz/benchmark-native-screen-surface.mjs <baseline-revision>` to compare the working initializer against a revision. The timing excludes the first build of the shared tables and does not measure gameplay FPS.

- **Large Local Files collections and catalog lookups.** [Local Files start-up](../../../web/petz/browser-local-files-runtime.js) batches verified byte reads across IndexedDB and desktop resources, borrows stock item template bytes without cloning unmodified resources, extracts [custom toy and garment appearance deltas](../../../web/petz/browser-item-file.js) in one pass instead of three, and keeps SHA-256-verified prepared deltas in a separate [prepared-item cache](../../../web/petz/browser-prepared-items-cache.js) keyed by file content ID and stored filename so later starts skip raw PE reads, section code hashing and Petz 4 filmstrip re-encoding. [Custom breed preparation](../../../web/petz/custom-breed-file.js) reuses the store's verified digest and inspection result, indexes the 32 stock breed packets once per start and hashes extracted breed resources through WebCrypto. [Desktop Local Files](../../../web/shared/desktop-local-files.js) reuses its directory listing while conditional `If-Match` reads match and runs batched reads with bounded concurrency. Native start-up indexes ASCII path and selector lookups in the [download registry](../../../web/petz/native-download-registry.js) and indexes the [filmstrip process cache](../../../web/petz/native-filmstrip-loading.js) by path and imported-item owner so loading hundreds of Case shelf filmstrips avoids quadratic scans. The loading bar reports `progress.localFiles` counts while player files prepare. [Focused checks](../../../tests/petz/local-files-startup-scale.test.mjs) verify cold-to-warm cache hits without raw PE reads, tamper fallback, stale-entry pruning, single desktop inventory listing with external-edit refresh, breed packet byte equality and indexed catalog and filmstrip lookup parity. Browser wall-clock timing across device classes has not been measured.
