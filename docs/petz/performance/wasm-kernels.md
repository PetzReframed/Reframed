# WebAssembly pixel kernels

[Documentation](../../README.md) | [Performance](README.md)

WebAssembly can convert display rows, find moving pixels and verify a drawing worker's output.
Each operation has a JavaScript fallback. For the profiles behind display conversion and motion
detection, see [every room profiled](profiling.md#every-room-profiled-twice).

## Choosing loops

Every native allocation and automatic frame is its own ArrayBuffer, and pointer DWORDs are opaque tokens.
Moving bytes to WebAssembly costs time. A large display surface justified that cost in the first measurements.
A hand-emitted test module ran the
BGR-to-RGBA loop 2.5–3 times faster than JavaScript with identical output. In the first profile of every room the display
conversion was 1–6 ms per update and the worker's motion capture 2–10 ms; the sprite and palette pixel kernels were
1–4% of the busy time.

## The kernels

The kernels are written in AssemblyScript (`wasm/native-wasm-kernels.ts`). `npm run build:wasm` (AssemblyScript
0.28.21, a development-only dependency; see
[browser dependencies](../../setup/browser-dependencies.md#build-tools-development-only)) compiles two committed
modules:

- `web/petz/native-wasm-kernels.wasm`, with SIMD (5,200 bytes)
- `web/petz/native-wasm-kernels-scalar.wasm`, without SIMD (2,055 bytes)

Serving the game needs no build step. The build is reproducible: a rebuild gives the same bytes.
`server/shared/server.py` serves both modules as `application/wasm`. `web/petz/native-wasm-kernels.js` fetches each
module once and loads it with `WebAssembly.instantiateStreaming`. If streaming fails it compiles a copy of the
response; Node reads `file:` URLs directly. It tries the SIMD module first, then the scalar one. The shared
instance loads in the background and its `ready` flag is false until then. Callers run the JS loops until it is
ready, with identical bytes. A top-level `await` is not used: with it the game's module worker installed its
message handler too late and missed the page's first messages (worker start-up timed out).

Each module exports its kernels and its own non-shared scratch memory, starting at the module's `scratchBase()`:

- `sameByte` checks every byte of the drawing worker's private bitmap against the unused palette
  colour after the worker clears the captured rectangle. Each worker gets compiled code and creates
  its own memory. It grows that memory before registering the surface. No display conversion can
  detach the surface later.
- `equalBytes` compares the live and saved bytes of a texture or lookup table. An independent
  scratch instance on the game thread takes both copies. The SIMD path starts at 4,096 bytes and
  declines ranges that do not fit. Both drawing checks use JavaScript without SIMD.
- `bgrToRgba`: the display StretchBlt conversion from 24-bit BGR rows to opaque RGBA. It replaces the JS word loop
  on the direct path of `browser-surface-platform.js` `stretchBlt`. The source rows' byte range is copied to scratch
  in one `set`, the kernel converts each row, and the RGBA is copied into the `createImageData` buffer.
- `bgrRowsToRgba`: the same conversion for all rows of a blit in one call, with the source pitch as an argument
  (the rows of a DIB can run backwards, and the pitch can be wider than the clipped output). The display path uses
  it for a blit of more than one row when the adapter's `bgrToRgba` is the module's own (`nativeDisplayRows`); an
  adapter whose converter was replaced keeps the row-by-row calls. It was added after the measurements below, which
  are of the first and the third kernel.
- `motionMask`: the in-between-frame capture compare in `browser-frame-motion.js` `after`. The rectangle's current
  rows, the copy taken before the actor painted, and the owner rows go to scratch. The kernel marks each changed
  pixel (mask byte 1, owner word z, branch-free). The owner rows are copied back only when something changed.
  For a strided sprite clip that partly overlaps earlier paint, the stock adapter uploads prior depth words only
  across the potentially painted rows. It clears the untouched prefix and suffix of scratch in bulk. In the
  20 × 24 fixture, a two-row overlap reduces this upload from 24 row views and 480 words to two views and
  40 words. The test preloads stale scratch and compares the complete scalar and SIMD motion patches to
  JavaScript, including the static paint still visible under the moving clip. This count covers input depth
  transfers only.
  For larger clips, the first and last changed mask bytes bound the depth rows copied back from scratch.
  Rows outside that band retain their existing screen depth, including foreground from an earlier paint.
  The two-row-change fixture reduces a 20 × 24 strided download from 480 words to 40 and a 64 × 24 packed
  download from 1,536 words to 128. Both WASM adapters publish the same full motion patch as JavaScript.
  The capture checks the actual reserve function, scratch views and mask kernel used by the draw before
  narrowing the download. A delegated kernel may restore the stock function before returning while supplying
  different depth values outside the mask. The regression checks that those values still reach the published patch.
- `blendRawFramePoints`: the per-ball coordinate blend of `GenerateBlendFrame` (`455520`) in
  [native-raw-frame-composition.js](../../../web/petz/native-raw-frame-composition.js) over packed 10-byte raw-frame
  records when at least eight balls are blended on private byte views. The SIMD body processes four balls per step
  with `i32x4` wrapping arithmetic and truncating division by 100, preserving bytes `6..9` of each record.
- `diffRawFramePoints`: the per-ball coordinate difference and three-stage `RotateBallPoint` transform (`XZ` by byte
  7, `XY` by byte 8, `YZ` by byte 6) of `GenerateDiffFrame` (`455920`) over packed 10-byte raw-frame records, using
  the 257-entry cosine and sine table for angles `-128..128`. The SIMD body skips stationary four-ball groups in one
  vector test and rotates moving groups across four lanes. Verified against the JavaScript loops across seeded
  differential cases in [perf-phase4-arena-wasm.test.mjs](../../../tests/petz/perf-phase4-arena-wasm.test.mjs) and
  [native-pose-raw-paths.test.mjs](../../../tests/petz/native-pose-raw-paths.test.mjs).
- `shadeWeatherStormRect` and `shadeWeatherFogRect`: the outdoor thunderstorm and drifting-fog rectangle shaders in
  [native-rare-weather-drawing.js](../../../web/petz/native-rare-weather-drawing.js). The host precomputes per-row
  storm weights or 32-pixel fog grid opacities once per tick and runs four-pixel `i32x4` SIMD (or scalar) fixed-point
  blends across clipped or strided BGR spans, including pre-fixture background comparison for transparent scenery
  holes. Verified byte-for-byte against the JavaScript reference across top-down and bottom-up surfaces in
  [perf-phase5-weather-and-publication.test.mjs](../../../tests/petz/perf-phase5-weather-and-publication.test.mjs).

Both kernels have a SIMD body and a scalar tail. The SIMD body does four pixels per step: one 16-byte load, then
swizzles. A host without SIMD gets the scalar module. A host without WebAssembly gets `null` and the original JS
loops, which are unchanged; so does a host that cannot load the module or whose policy refuses to compile it.
Native heap storage never lives in the WebAssembly memory. Scratch grows in whole pages; views are re-made after a
grow.

## Exactness

Both kernels write the same bytes as the JS loops they replace:

- `tests/petz/native-wasm-kernels.test.mjs` runs the SIMD module, the scalar module and the JS loops on random
  inputs, every pixel count around the 4-pixel step, both row orders and clipped blits;
- a frozen copy of the modules without the kernels publishes identical frames and takes identical motion patches;
- the 60-update virtual-time gate (display hash), the cat pair at 300 updates and the scene bench are unchanged.

On the served page (headless Edge, saved test cat pair, Family Room, Kitchen and Back Yard), a probe counted the
shared kernels' calls and compared every call's output with the JS formula on the same input:

- worker runtime: 163,230 `bgrToRgba` row calls (51.7 M pixels) and 4,043 `motionMask` calls (74.5 M pixels, 3.3 M
  changed), 0 mismatches;
- main runtime: 180,399 `bgrToRgba` row calls (60.9 M pixels), 0 mismatches. The main runtime makes no motion
  capture.

## Content Security Policy

The page policy is `script-src 'self' 'wasm-unsafe-eval'` (`server/shared/server.py`), so the page and the game
worker can compile WebAssembly. Under that policy `eval` and `new Function` are still refused. The voice worker
scripts keep `script-src 'self' 'wasm-unsafe-eval' 'unsafe-eval'`. `tests/petz/test_server_voice.py` checks:

- the page, its modules and the game worker script carry `'wasm-unsafe-eval'` and no `'unsafe-eval'`;
- only the voice workers get `'unsafe-eval'`.

In the served-page probe above no Content-Security-Policy console messages appeared. A host or policy that refuses
compilation gets `null` and the JS loops.

## Measured effect

Headless Edge, with `'wasm-unsafe-eval'` added to the policy for the measurement (it was not yet in the served
policy). Times are ms per call, JS then WASM SIMD, over two runs. They include the copies and the `createImageData`
allocation.

| | page thread | worker |
|---|---|---|
| blit 640×480 | 1.65 → 0.76–1.02 | 1.31–1.40 → 0.93 |
| blit 200×150 | 0.15–0.18 → 0.10–0.11 | 0.17 → 0.05–0.07 |
| motion compare 200×150, 30% changed | 0.29 → 0.15 | 0.27–0.29 → 0.12–0.16 |

Node 20 and Node 26 show the same ratios. In one profiled worker session per tree (test cat pair, Fast weather on,
60 FPS presentation), `after` went from 1.9, 3.1 and 1.7 to 1.5, 1.6 and 1.0 ms per update (Family Room, Kitchen,
Back Yard). The display StretchBlt includes `putImageData` and is noisy: in the worker it went from 0.5, 3.2 and 1.2
to 0.5, 1.6 and 0.7 ms.

With WebAssembly hidden from the page (main runtime, the cat pair in the Family Room, Back Yard and Snow Scene, 60
updates per room, two interleaved rounds), the display blit went from 0.65 to 0.73 ms per
update and busy time from 42.6 to 44.6 ms, within noise. The kernels' larger gain is the worker's motion compare,
which that switch cannot reach.

## Not ported: the Ballz palette spans

The Ballz palette spans (`fillNativePaletteSpan`, `copyNativeTextureSpan`) and the row walks in
`native-ballz-draw-kernel.js` stay JavaScript. Their destination is the back surface in the native heap, so a
kernel would copy the palette and texture in and each span out. For spans up to 64 pixels (the Ballz rows), those
copies alone cost as much as the whole JS span or more. Measured with the kernel itself counted as free, Node 26: 4
pixels 45 ns JS against 242 ns of copies, 32 pixels 141 against 207, 64 pixels 331 against 301.

## Surfaces inside WebAssembly memory: evaluated, not done

A prototype put a 1020×718 surface, a palette and a texture in one fixed-size WebAssembly memory. The span kernels
and the blit then ran in place, with no copies. Its output matched the JS spans. Per span, JS against WASM in place
(headless Edge worker, two runs, ns):

| Span | JS | WASM in place |
|---|---|---|
| 1-pixel fill | 25 | 18 |
| 8-pixel texture | 49 | 31 |
| 16-pixel texture | 79–84 | 42–43 |
| 32-pixel texture | 142–260 | 67–92 |

A full-frame blit in place saves 0.1–0.4 ms over the shipped copy-in kernel.

A scene bench run counted the spans. In the Back Yard with the saved test male cat there were about 3,400 fills per
update (92% of them a single pixel) and 3,700 texture spans (mostly 8–32 pixels). The best case therefore saves
about 0.2–0.3 ms of a 50–150 ms update.

Getting it needs:

- the native allocation provider to place DIB sections in that memory;
- texture and palette storage moved there too (owned by the record-layer modules);
- an allocator inside it.

It also costs the JS fallbacks:

- when the palette shares the surface's buffer, `fillNativePaletteSpan` takes its per-byte DataView path, 200–450 ns
  per span;
- `directRows` refuses same-buffer blits.

A shared memory, which avoids detaching on grow, has a `SharedArrayBuffer` that fails `instanceof ArrayBuffer`.
`TextDecoder` and `ImageData` reject views of it in Edge.

It is not a clear win, so it is not implemented.
