# Browser dependencies

[Documentation](../README.md) | [Set-up and deployment](README.md)

The libraries and tools the browser game depends on, each pinned, with its licence and the command that refreshes it; then what the game needs from the browser itself and which browsers are supported.

`fflate.js` is the unmodified browser ES module from the MIT-licensed
[fflate 0.8.4](https://www.npmjs.com/package/fflate/v/0.8.4) package.
Its original license is retained in [fflate.LICENSE](../../web/vendor/fflate.LICENSE).
The package is pinned in [package.json](../../package.json), with its registry
integrity recorded in [package-lock.json](../../package-lock.json).

Refresh with:

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm run vendor:fflate
```

Node/npm are needed to refresh vendored dependencies, rebuild WebAssembly
kernels and build versioned production bundles, not to run the game or produce
a backup. Runtime ZIP processing happens in the browser; no
CDN script or server-side archive processing is used.

The vendoring script verifies the expected package version/license and copies
the official files without rewriting them. The archive adapter must still
validate the application's schema, paths, sizes and content hashes.

A PNG photo is kept in the browser as a JPEG XL package whose recipe rebuilds the
file by deflating its rows again with `zlibSync`
([JPEG XL pictures](../formats/jpeg-xl-pictures.md#what-packs)), so a refresh must deflate
exactly as the pinned version does: `tests/petz/browser-picture-jxl.test.mjs` pins the bytes of a
photo writer's PNG, and with another deflate new PNG photos could not be packed
and their saves would fail.

## JPEG XL codec

The picture module `web/shared/browser-picture-jxl.js` ([JPEG XL pictures](../formats/jpeg-xl-pictures.md)) uses libjxl through
jSquash: [@jsquash/jxl 1.3.0](https://www.npmjs.com/package/@jsquash/jxl/v/1.3.0) (Apache-2.0, Jamie Sinclair;
its codec code comes from Google's Squoosh, Apache-2.0), published from repository revision
[`1b19641`](https://github.com/jamsinclair/jSquash/tree/1b1964194611ece3ec984ab91c04726d1088f05e/packages/jxl).
Its WebAssembly is libjxl revision
[`9f544641`](https://github.com/libjxl/libjxl/tree/9f544641ec83f6abd9da598bdd08178ee8a003e0) (between libjxl
0.6.1 and 0.7.0; BSD-3-Clause with Google's patent grant), statically linked with three of its
submodules, brotli (MIT), skcms (BSD-3-Clause) and Highway (Apache-2.0), and built with Emscripten (the package
does not record which version).

- **Vendored**, unmodified copies in `web/vendor/`: `jxl_dec.js` and `jxl_dec.wasm` (the decoder), `jxl_enc.js`
  and `jxl_enc.wasm` (the encoder), `jxl.LICENSE` (the package's licence) and `jxl-third-party.LICENSE`: the
  package's source and registry integrity, the size and SHA-256 of each vendored file, the build's revisions, and
  the licences of libjxl (with its patent grant and authors), brotli, skcms and Highway, each with its source
  address and SHA-256. `.gitattributes` keeps `web/vendor/jxl*` byte for byte (`-text`), so a Windows checkout
  does not change them; `tests/petz/browser-picture-jxl.test.mjs` compares the files with the notice.
- **Not vendored**: the package's two multi-threaded encoders (`jxl_enc_mt` and `jxl_enc_mt_simd`: their memory
  is shared, so they need `SharedArrayBuffer` and a cross-origin isolated page, and they start one pthread worker
  per logical processor), its `decode.js`, `encode.js` and `utils.js` (which choose the multi-threaded encoder by
  themselves and import `wasm-feature-detect` by a bare name) and that dependency. The package has a single
  decoder, single-threaded.
- **Checked before use**: the tarball (2,003,636 bytes, SHA-256 `737c6e47…876b`) matched the registry's
  `dist.integrity` (sha512) and `dist.shasum`; its 30 entries were plain files under `package/`; the loaders were
  read through. They are Emscripten output with `DYNAMIC_EXECUTION=0` (no `eval` or `Function`, so the page's
  `script-src 'self' 'wasm-unsafe-eval'` admits them), fetch nothing when the caller instantiates the module (the
  picture module does), and in Node define a global `ImageData` stand-in when there is none (the package's
  `pre.js`).
- **Loading**: the picture module compiles each WebAssembly module on first use and makes a fresh instance for
  every call. Nothing is installed with npm and there is no build step. The server serves the four files and the
  two notices as STATIC routes (`application/wasm` for the modules; `tests/petz/test_browser_picture_jxl_routes.py`).
  The game uses the codec for its own pictures ([shipped pictures](../formats/jpeg-xl-pictures.md#shipped-pictures)), for the
  player's pictures and for a JPEG XL image of an Intro page
  ([player pictures](../formats/jpeg-xl-pictures.md#player-pictures),
  [pictures that are only shown](../formats/jpeg-xl-pictures.md#pictures-that-are-only-shown)); it is fetched only when one is read or packed, on
  the page or in the codec worker `web/shared/browser-picture-keep-worker.js`. The release build
  (`tools/shared/build_web_release.mjs`) copies the two WebAssembly files and the two notices beside its chunks, rewrites
  the picture module's two `./vendor/` paths to that flat folder and builds the worker as an entry of its own;
  the engine artifact requires those files (`tools/shared/build_game_artifact.py`). The loaders name their WebAssembly
  file beside themselves; the server's startup-module walk (`tests/petz/test_server.py`) follows that name and checks
  the route as WebAssembly instead of reading it as a script.
- **WebAssembly features**, read from the modules' bytes (every instruction of every function decoded by a
  scratch script, which finds SIMD in `native-wasm-kernels.wasm` and threads, SIMD and bulk memory in the
  package's `jxl_enc_mt_simd.wasm`): the decoder (493 functions) and the encoder (1,224) use the sign-extension
  operators and nothing else beyond WebAssembly 1.0, no SIMD, atomics, bulk memory or non-trapping conversions.
  Each defines its own memory, not shared: 16 MiB to start, at most 2 GiB.
- **Players see** the codec on the in-game Licence page (`web/content/licence.md`), with links to the licences at
  the pinned revisions; the complete notices are served beside the codec.

Refresh: there is no npm script. Download the registry tarball into a new empty folder, check it against the
registry's `dist.integrity`, unpack it into another new empty folder, read what changed, copy the four codec files
and the package's `LICENSE` (as `jxl.LICENSE`), and write `jxl-third-party.LICENSE` again from the package's codec
Makefile and libjxl's `third_party` submodules at the revision it names.

## Build tools (development only)

Node.js runs the asset build's picture step: `python -m tools.petz.assets build`, which the server runs at the first
start of a clone and after the tree changed, decodes the tree's JPEG XL pictures with the vendored decoder above
through `tools/petz/picture_jxl.mjs` ([JPEG XL pictures](../formats/jpeg-xl-pictures.md#the-asset-tree)), and the tree's FLAC sounds
with the project's own decoder through `tools/petz/sound_flac.mjs`. It uses no npm package.

[libjxl 0.12.0](https://github.com/libjxl/libjxl/releases/tag/v0.12.0) (BSD-3-Clause), its command-line tools
`cjxl` and `djxl`, encodes the asset tree's pictures and reads a picture a paint program saved (extract,
`python -m tools.petz.assets pictures`, `accept`). They are not in the repository, are not shipped and are not needed to
build or run the game: `PETZ_JXL_TOOLS` or `--jxl-tools DIR` names their folder on the machine that edits the tree.
Without them the asset tool stores no picture and says how to name the folder; the vendored encoder is never taken in
their place (only a test asks for it, `PETZ_JXL_ENCODER=vendored`).
The tree was encoded with the official Windows release `jxl-x64-windows-static.zip`, SHA-256
`3025d7e308390796d20492322e606bc92decaee7b6bc99d3f7547870ae5db7de` (`cjxl v0.12.0 4128790`).

[FLAC 1.5.0](https://xiph.org/flac/) (the `flac` program is GPL-2.0-or-later, the library BSD-3-Clause), the
reference encoder, is a development tool in the same position: not in the repository, not shipped, not run by a build,
and none of its code is in the project (the project's FLAC decoder and small encoder,
`web/shared/browser-sound-flac.js`, are written from RFC 9639). `PETZ_FLAC_TOOLS` or `--flac-tools DIR` names its folder.
It is needed, as `cjxl` is for pictures, to store a PCM sound in the asset tree: `extract`, `python -m
tools.petz.assets sounds` (the conversion), `accept` of a FLAC sound and adding a legacy download that holds PCM sounds
([asset layout](../formats/asset-layout.md#sounds)). Without it the asset tool stores no sound and says how to name the folder;
the project's own encoder is never taken in its place (only a test asks for it, `PETZ_FLAC_ENCODER=own`). Reading the
tree needs only Node.js: the build and `verify` decode the tree's `.flac` files with the project's decoder through
`tools/petz/sound_flac.mjs`. The streams hold the encoder's vendor string, so the tree's files are those of FLAC
1.5.0; another version writes other bytes for the same sound (still decoded to the same samples).
The [browser test workflow](../../.github/workflows/browser-tests.yml) installs Ubuntu's `flac` package for
recordings on the authored Babyz pages. These pages use no asset tree files ([the pages' sounds](../babyz/README.md#sounds-of-the-prepared-pages)).
`tools/petz/sound_flac_reference.mjs` also uses it: it checks the project's decoder against the
reference encoder's streams, the project's encoder with `flac -t`, and the tree's `.flac` files against the streams
this program writes
([Converted formats](../formats/converted-formats.md#the-reference-encoder)). Installed on the development PC from
the official Windows release (`flac-1.5.0-win`, its SHA-256 checked against xiph.org when it was installed; the value
is not recorded here).

[AssemblyScript](https://www.npmjs.com/package/assemblyscript/v/0.28.21)
0.28.21 (Apache-2.0) is a development dependency. The exact version and
registry integrity are in `package-lock.json`. `npm run build:wasm`
compiles `wasm/native-wasm-kernels.ts` into the two committed modules
`web/petz/native-wasm-kernels.wasm` (with SIMD, 1,159 bytes) and
`web/petz/native-wasm-kernels-scalar.wasm` (without SIMD, 583 bytes); a rebuild
gives the same bytes. These modules need no build step and no Node to serve or
play the game: the server serves the committed modules as `application/wasm`. See
[WebAssembly pixel kernels](../petz/performance/wasm-kernels.md#the-kernels).

After `npm ci` (above):

```sh
npm run build:wasm
npm run verify:wasm
```

`verify:wasm` compiles both variants into a private temporary directory and
compares their bytes and SHA-256 hashes with the committed modules. It checks
installed compiler dependencies against the lockfile and never overwrites the
shipped binaries. Temporary output cleanup is restricted to the directory
created by that invocation. Both variants reproduce exactly in that
verification. [Loader and build checks](../testing/environment.md#webassembly-build-and-fallbacks)
cover hosts that cannot load or compile WebAssembly.

[spessasynth_core](https://www.npmjs.com/package/spessasynth_core/v/4.4.16) 4.4.16 (Apache-2.0) is a development
dependency, pinned in `package.json` and installed by `npm ci`. `tools/babyz/render_songs.mjs` uses it to render the
[Babyz arrangements](../babyz/songs.md#reframed-arrangements) to FLAC for the Family Room's Record Player
([rendering the songs](../babyz/songs.md#rendering-the-songs)). The project's own encoder,
`web/shared/browser-sound-flac.js`, writes the FLAC. The package brings fflate and stb-vorbis (Apache-2.0), a
WebAssembly build of the stb_vorbis decoder, with it. The instruments come from the
[GeneralUser GS](https://github.com/mrbumpy409/GeneralUser-GS) v2.0.3 instrument set by S. Christian Collins, under the
GeneralUser GS License v2.0. `BABYZ_SOUNDFONT` or `--soundfont` names its `GeneralUser-GS.sf2`, which the tool accepts
only with the SHA-256 `9575028c7a1f589f5770fccc8cff2734566af40cd26ed836944e9a5152688cfe`. Neither the package nor the
instrument set is shipped or needed to serve or play the game: a prepared Family Room holds the rendered songs.

## Production JavaScript bundling

[esbuild 0.28.2](https://github.com/evanw/esbuild/tree/v0.28.2) and
[Acorn 8.19.1](https://www.npmjs.com/package/acorn/v/8.19.1) are locked MIT
build dependencies. esbuild compiles the page, game worker, voice worker and
audio worklet into one versioned module inventory; Acorn checks source and
emitted import expressions so unsupported dynamic project imports fail the
build. Both run during `npm run build:web`, outside the browser and gameplay.
Their registry hashes and platform-specific esbuild binaries are recorded in
`package-lock.json`.

The build leaves minification and tree shaking disabled and avoids generated
function-name registration wrappers in ordinary game updates. Source maps
retain the original modules for diagnostics.

The build preserves the fflate browser module verbatim because its internal
worker generator serializes functions. It emits source maps for the project
modules and retains original source paths. English catalog data is compiled;
Help/About/configuration files remain external. Docker compresses the final
emitted files in a separate offline Python stage. See
[loading and refresh caching](docker.md#loading-and-refresh-caching).

## Speech engine (voice commands, optional)

Two engines; the panel stores the choice.

The Petz and Babyz desktop apps install the selected engine on demand. Their packaged catalog names each file by size and SHA-256 and supplies either a bundled source or an HTTPS download. Verified files go into the application's local cache under their digests. An interrupted installation can reuse completed files, including the dictionary shared by both engines. Subsequent sessions can install from a complete cache offline. The local HTTP server verifies cached bytes before serving the recognizer's requested file.

**Vosk** (closed vocabulary, default when installed): `vosk-browser` 0.0.8
(Apache-2.0, Copyright 2020-2022 Ciaran O'Reilly; npm, Git commit
`adf0950`), a single-threaded WebAssembly build of
the Vosk API (Apache-2.0, Alpha Cephei) with Kaldi and OpenFst
(Apache-2.0), CLAPACK (BSD), zlib and libarchive (BSD-style), per its
`NOTICE`. Model `vosk-model-small-en-us-0.15`, Apache 2.0 according to
https://alphacephei.com/vosk/models (the archive itself has no licence
file, only "Copyright 2020 Alpha Cephei Inc").
- **Pinning:** tarball SHA-256 and npm integrity, `COPYING` and `NOTICE`
  at the commit, the SHA-256 of the extracted module and of the model zip.
  The module and the model are committed under `resources/petz/voice/vosk/`, with the
  engine's `COPYING` and `NOTICE` beside it. They are not in the published image:
  a deployment offers them from its voice folder, with these licence files beside
  them, and `server/petz/voice_engine_files.py` lists the size and SHA-256 of each file a
  browser keeps ([Voice files](docker.md#voice-files)).
  `resources/petz/voice/vosk/model/LICENSE.txt` records the model's Apache 2.0
  licence from alphacephei.com/vosk/models, because
  the archive has no licence file of its own.
- **What is used:** only the Emscripten module (`LoadVosk`) from the
  package's embedded worker. The package's own worker and its IndexedDB
  model cache are not used: the recognizer worker keeps the module and the
  model files, each checked against its SHA-256, in a Cache Storage cache of
  the game's ([Voice Commands Engine](../petz/interface/file-storage.md#voice-commands-engine)),
  runs the module from that checked text and writes the model into the
  engine's in-memory file system.
- **Limits:** the npm build is from 2022; the model's 152,217-word
  lexicon is fixed, so a new pet name is approximated with model words.

**Moonshine** (any speech): Moonshine Voice for the Web,
`@moonshine-ai/moonshine-wasm` 0.1.5 (MIT, Copyright Useful Sensors Inc. dba
Moonshine AI), with the Moonshine Base
English model (MIT per the repository LICENSE at commit `234f60f`). This grant
excludes third-party code; its retained notices are described below. The engine
reads the model name from `/api/voice-engine`.
- **Pinning:** `server/petz/voice_engine.py` records the tarball SHA-256 and npm
  integrity, the LICENSE at commit `234f60f` and the three model files.
  `python -m tools.petz.fetch_voice_engine` fetches them into
  `resources/petz/voice/engine/` and `resources/petz/voice/model/`, which stay git-ignored,
  and the LICENSE is kept beside the engine.
- **Third-party notices:** `resources/petz/voice/notices/moonshine-third-party.txt` is a
  tracked collection of the relevant upstream notices, source URLs and hashes.
  The fetcher verifies its pinned SHA-256 before downloading or writing assets,
  then copies it beside the engine as `THIRD_PARTY_NOTICES.txt`. Availability
  and serving require both notice files. Existing caches without the sidecar
  must be refreshed with `python -m tools.petz.fetch_voice_engine`. The source lists
  Eigen, kaldi-native-fbank, KissFFT, nlohmann JSON, ONNX Runtime, utf-8 and
  utf8proc; it does not claim that the precise subset linked into the packaged
  WASM has been independently established. The in-game Licence page links
  upstream notices instead of displaying their complete text.
- **What is used:** only the transcriber. The embedding-based intent
  recognizer (Gemma-licensed embedder) and the text to speech are not loaded
  by the game.
- **Test fixtures:** `tools/petz/generate_voice_fixtures.mjs` uses the package's text
  to speech with the Kokoro-82M voices (Apache-2.0) and its English G2P data
  (CMUdict-derived, BSD-style; the out-of-vocabulary model was trained in the
  Moonshine repository), from download.moonshine.ai/tts. The fixtures and their
  hashes are in `tests/petz/fixtures/voice/provenance.json`.

**Pronouncing dictionary** (both engines): the CMU Pronouncing Dictionary,
`cmudict.dict` from github.com/cmusphinx/cmudict at commit `7479086`.
Licence: BSD-2-Clause style, "Copyright (C) 1993-2015
Carnegie Mellon University. All rights reserved.", redistribution in
source or binary form allowed if the notice and disclaimer are kept
(the repository `LICENSE`). The npm package
`cmu-pronouncing-dictionary` 3.0.0 (ISC code, the same CMU data) was
considered and not used: the fetch reads the primary source directly.
- **Pinning:** `server/petz/voice_engine.py` records the commit and the SHA-256
  of `cmudict.dict` and `LICENSE`.
- **What is used:** `python -m tools.petz.fetch_voice_engine` (any engine
  choice) turns it into a compact table, `resources/petz/voice/dictionary/
  cmudict-sounds.txt.gz` (626,595 bytes; 1.43 MB unpacked, 121,735
  words: letters only, apostrophes dropped with apostrophe-free
  spellings first, first pronunciation, stress dropped except unstressed
  AH, sorted and front-coded), with the `LICENSE` beside it. The table and its
  `LICENSE` are committed. The server serves the table only with its licence present.
  The recognizer worker downloads it once, only when voice commands are
  enabled, keeps it with the engine's files, and unpacks it with the browser's `DecompressionStream`
  (about 0.1 s, about 25 MB of worker memory).
- **Letter-to-sound for other words:** the project's own rules in
  `web/shared/browser-voice-matcher.js`. The NRL letter-to-sound rules (1976,
  US Government work) were considered; no permissively licensed copy
  was taken in. Against the dictionary the project's rules give the same
  sounds for 21.6% of a 3,033-word sample and a mean sound similarity of
  0.887; a word made of two dictionary words ("noodlebug") uses their
  sounds instead (0.906 against 0.878 for the rules on 851 held-out
  words).

## Word lists of the name check (rehoming)

The name check of shared pets
([Deployment settings](deployment-settings.md#name-check-of-shared-pets)) uses no
package. The reader is the project's own (`server/petz/name_filter.py` on the server,
`web/petz/browser-rehoming-name-filter.js` in the browser), and so is the compilation of
its word lists, `server/petz/name_filter_words.py`. Of the 192 blocked words, 148 are entries
of the word maps of [cuss 2.2.0](https://www.npmjs.com/package/cuss/v/2.2.0) (MIT,
Copyright 2016 Titus Wormer; English 133, Spanish 5, French 4, Italian 3, Portuguese 1)
or of the English preset of
[obscenity 0.4.6](https://www.npmjs.com/package/obscenity/v/0.4.6) (MIT, Copyright 2025
Joseph Liu; its words are themselves taken from cuss); 44 (spellings such as "fvck",
phrases, four German words and one Polish word) and the 65 allowed words were added in
this project. The split into words blocked anywhere and words blocked only whole, with
an allowed list, follows the idea of that preset. Both MIT notices are kept in the
module's own text, with the versions and the SHA-256 of the two npm tarballs they were
read from (`66b19c60…b776f` and `7b002395…368b`); a unit test requires them there.
The in-game Licence page (`web/content/licence.md`) names both packages.
Nothing is downloaded, installed or built: the module is plain Python data, and the
browser receives the rules from the server.

- **Considered and not used** (registry data and package contents read;
  nothing was installed or run): obscenity itself (MIT, a good
  English preset with whitelisted terms, but JavaScript only, 62 files, and its
  matcher compiles its patterns to regular expressions); better-profanity 0.7.0 for
  Python (its last release; its README says MIT but its source archive has no
  licence file; it matches whole words and generated leetspeak spellings of them, and
  its whitelist only removes words from its list, so "Shitake" cannot be excused);
  leo-profanity 1.9.0 (MIT code, exact words between spaces, and its dictionary is the
  Shutterstock list, which the naughty-words package publishes under CC-BY-4.0, not
  MIT); bad-words 4.1.5 (MIT, built on badwords-list, a list taken from a Google
  project; not read further); profanity-check and alt-profanity-check (trained models
  that need scikit-learn). cuss's own ratings were not used to choose words: its
  "sure" class holds Sooty, Spunky, Tinker, Gypsy, Twinkie and Chunky, and its "maybe"
  class holds four of the strongest words.
- **Checked against:** 870 common pet names, breed words and innocent words that
  contain a blocked one (none blocked), 225 disguised blocked words (all blocked), the
  341 names and breeds the game itself offers (none blocked), and, as a one-time
  review, the 126,052 words and surnames of the CMU dictionary: 191 were blocked, all
  of them profanity or its compounds except "niggard" and its forms, after ten
  surnames and words that review found (Takeshita, Lifshitz, Peniston, Slutsky, Sporn,
  Shiite, Cushitic, ...) had been added to the allowed list.

## What the game needs from the browser

The page checks these before anything large is loaded
(`web/petz/browser-capabilities.js`; a plain script in old syntax, loaded before the
game's modules so that it runs where they cannot). **Required**: no runtime
starts without it, and the page says what is missing. **Worker**: only the
worker runtime needs it; the page starts the main-thread runtime instead.
**Optional**: a feature is off or a slower path runs. What a player sees is in
[The page around the game](../interface/page-and-windows.md#the-page-around-the-game); the checks are in
[Capability check, diagnostics page and start-up memory](../petz/testing/startup-and-loading.md#capability-check-diagnostics-page-and-start-up-memory).

| Capability | Need | Used for | Without it |
|---|---|---|---|
| Current script syntax: class static blocks and private fields, logical assignment, top-level await | Required | every module | the "Loading" line becomes a message with the diagnostics link |
| `AudioContext` | Required | created at Run, before loading | named in the error popup |
| IndexedDB | Required | pets, playscenes, photos, uploads | named |
| `localStorage` (site data allowed) | Required | settings, room contents, Case toys | named |
| `crypto.subtle` (HTTPS or localhost only) | Required | every downloaded game file is checked by SHA-256 | named |
| `fetch`, `XMLHttpRequest`, `AbortController` | Required | loader | named |
| `structuredClone`, `Object.hasOwn`, `Array.prototype.at` and `findLast` | Required | start-up resource readers, loader | named |
| Constructed style sheets (`document.adoptedStyleSheets`) | Required | the page's styles (its policy forbids `<style>`) | named in the bootstrap message |
| `<dialog>` with `showModal` | Required | error popup, pickers, confirmations | named; the popup then opens without the modal layer |
| Pointer events, 2D canvas, `createImageBitmap` | Required | input, drawing, presenting | named |
| WebAssembly | Required | the game's pictures: they travel as JPEG XL, which the vendored decoder reads ([shipped pictures](../formats/jpeg-xl-pictures.md#shipped-pictures)) | named |
| Cross-origin isolation (`Cross-Origin-Opener-Policy: same-origin`, `Cross-Origin-Embedder-Policy: require-corp`, secure context) | Worker | `SharedArrayBuffer` | main-thread runtime |
| `SharedArrayBuffer`, `Atomics.wait` | Worker | one 16 MB shared slot for the worker's synchronous calls to the page. Only the worker blocks on `Atomics.wait`; the page never does | main-thread runtime |
| Workers (module workers) | Worker | the game worker | main-thread runtime |
| `OffscreenCanvas` with a 2D context in a worker, `ImageBitmap` transfer | Worker | the worker's drawing | main-thread runtime |
| `Atomics.waitAsync` | Optional | the page waits for the worker's next call | the worker posts a message per call instead |
| WebAssembly SIMD | Optional | two pixel kernels | the scalar module (the JavaScript loops when a module does not load); same bytes |
| WebGL2 | Optional | [GPU drawing](../petz/engine/rendering.md#gpu-drawing-option), on by default where a GPU is detected | canvas presenter; a failed or lost context steps aside |
| Module workers, `MessageChannel`, `navigator.hardwareConcurrency` of 4 or more | Optional | the [pose drawing worker](../petz/engine/worker-runtime.md#pose-drawing-worker), in both runtimes | in-between poses are drawn on the game's thread when its updates leave time, as before |
| Cache storage | Optional | keeps the verified game files (about 400 MB) | downloaded at every start |
| `navigator.clipboard`, `<a download>` | Optional | Copy and Download on the error popup, file downloads | the report is selected for a manual copy |
| `DecompressionStream`, `AudioWorklet`, microphone | Optional | voice commands | voice commands unavailable |
| BroadcastChannel, Web Locks | Optional | Mods | Mods unavailable |
| Fullscreen API | Optional | touch bar | no Full screen button (an iPhone has none) |

Background room downloads keep their place in the ordinary download order through retries, pauses and changes of destination. In the retry and pause test, selecting the next file used to visit 36 entries. It now visits each of the eight entries once, including the room already loaded and the one already cached. Returning to a loaded room also clears the previous destination’s priority after the transfer already in progress.

The room-loading overlay reports each change in the displayed whole percentage. Receiving more bytes at the same percentage or completing verification at 100% avoids a duplicate worker message and file-list copy. A retry starts again at 0%. The room-gate test covers an unavailable file followed by a successful retry and room entry.

When a cached game file lacks the verification mark for its expected contents, the loader discards it before reading its bytes. It fetches and verifies a replacement. This also applies to JPEG XL picture resources. Entries with the expected mark still receive the normal size check.

There is no service worker and no shared worker. WebAssembly threads, bulk
memory and shared wasm memory are not used (checked in the two modules' bytes).
No regular expression uses lookbehind, named groups or the `v` flag.

The early script-error fallback belongs to the game entry (`#game-entry`) and
JavaScript modules beside it, including the versioned release directory. A failed
analytics/proxy script or an error from a browser extension does not replace the
loading status with the iOS compatibility warning. Real entry download and syntax
failures retain the warning and diagnostics link. Capability checks at Run remain
unchanged.

### Supported browsers

The floor is **Safari and iOS 16.4**: class static blocks
(`browser-classic-dialog-style.js`), constructed style sheets,
`OffscreenCanvas`, `Atomics.waitAsync` and wasm SIMD all arrived there;
`structuredClone` and `<dialog>` are 15.4 and cross-origin isolation 15.2.
For Chrome and Edge that is about version 98 and for Firefox about 105.
Every browser on an iPhone or iPad uses the system's WebKit, so the iOS
version decides, not the browser's name. The sources hold one newer
construct, the JSON module import with attributes in `browser-i18n.js`
(Safari 17.2), but it never reaches a browser: the server writes the catalog
into the module it serves (`server/shared/browser_i18n.py`) and the release build
compiles it in. These version numbers are from compatibility data as
remembered, not looked up again. **No iPhone or WebKit
run stands behind this section**: Playwright's Windows WebKit is not started
on the development machine (it would draw WebGL on the real graphics card and
has no Web Audio; see [Mobile WebKit check](../petz/testing/startup-and-loading.md#mobile-webkit-check)).

Things an iPhone does differently that matter to a player:

- **Memory.** A page's process is ended above a soft limit of about 1.5 GB
  (lower on phones with less memory) when the phone is short of memory, and
  the tab is loaded again without a message
  ([WebKit bug 277848](https://bugs.webkit.org/show_bug.cgi?id=277848),
  a WebKit engineer's comment there; Apple documents no figure, and
  the same report saw about 3 GB on an idle iPhone 15 Pro). See below.
- **Storage lifetime.** Safari deletes a site's stored data after seven days
  of browser use without a visit, unless the site is on the Home Screen.
  Private Browsing, and privacy browsers such as Firefox Klar/Focus, keep
  nothing after the session. The game asks the browser to keep its data and
  tells a player whose saves are at risk: see
  [Saved data on phones](#saved-data-on-phones).
- **Sound.** Audio starts only from a touch (the Run or Start game button);
  the ringer switch silences it.
- **Not verified on a phone:** the file pickers' filters for `.pet` and the
  other game extensions, downloads in browsers other than Safari, and the
  worker runtime's behaviour in WebKit.

### Saved data on phones

A player's pets, playscenes and photos live in the browser's storage for the
site. Two additions look after them (`web/petz/browser-saved-data.js`).

**The request to keep data.** In every browser that has
`navigator.storage.persist()`, the game asks the browser to keep the site's
data. A browser that already keeps it (`persisted()` is true) is not asked.
What browsers do with the request (MDN, "Storage quotas and eviction
criteria"): Chromium browsers and Safari approve or refuse
by themselves, from the player's history with the site, and show nothing;
Firefox asks the player in a small popup. WebKit grants it "based on
heuristics like whether the website is opened as a Home Screen Web App"
(WebKit blog, "Updates to Storage Policy", Safari 17). None of them requires a
touch or a click for the call. Because one browser does ask the player, the
request is made in the first touch or key the game receives after its first
update has run, never while the game loads: where a question appears, it
answers something the player did. In Chromium and Safari nothing appears and
nothing else changes. The answer is stored in the settings key
`petz-port.storage-persist` as `yes`, `no` or `unsupported`, with the time;
the diagnostics page shows it ("Asked to keep saved data: …; storage: …") and
an error report carries it as `storagePersisted`. File > File Manager shows it too and
can ask the browser again ([the storage summary](../interface/local-files.md#the-storage-summary)).

**Who is told.** Safari deletes the data a site's scripts stored when the
site has had no touch or click in seven days of browser use (MDN, same page;
only Safari does this), and a private window or a browser that keeps nothing
between sessions (Firefox Klar/Focus) loses it when it closes. The note is
for those players only:

- *An iPhone's or iPad's browser* is recognised when two things agree: the
  platform name (`navigator.platform` is `iPhone`, `iPod` or `iPad`, or
  `MacIntel` together with more than one touch point, which is how an iPad has
  named itself since iPadOS 13 and how it differs from a Mac), and a property
  only WebKit on those devices has (`navigator.standalone` is a boolean, or
  the style property `-webkit-touch-callout` is supported). A desktop browser
  imitating a phone has the name without the property and is not taken for
  one; a Mac's Safari has neither the name's touch points nor the note.
- *A Home Screen app* (`navigator.standalone` is true, or the display mode is
  `standalone`) is not told: its data is not subject to the seven-day rule.
- *Data the browser agreed to keep* (the request answered yes) is not told.
- *Storage that looks temporary*, meaning not kept and with room for under
  1 GiB by the browser's own estimate, gets the second text. A normal profile
  offers many times that (Safari up to 60% of the disk, other apps 15%), so a
  figure this small is taken as a private window or a browser that keeps
  nothing. That threshold is a judgment and was not tried on a phone; nothing
  beyond the estimate is guessed.

The page carries `apple-mobile-web-app-capable` (and `mobile-web-app-capable`),
so a Home Screen icon opens the game as an app on iOS versions that would
otherwise open a browser tab. A Home Screen app has its own storage, apart
from the browser's: saves made in the tab are carried over with File > Back Up
there and File > Restore in the app, which the note says. None of this was
tried on an iPhone or iPad.

### Progress for room resources

During a normal game start the asset store owns cancellation. The lower-level loader also groups the four concurrent startup packet reads, so direct callers get the same cleanup if one packet fails validation. Late responses cannot start another download or update the loading message. The original failure reaches the caller, which can retry with the same session. Deferred rooms read their descriptor and data together. If either file fails validation, or the descriptor names the wrong room, its paired download stops. A separate check covers cancelling while reading a verified file from the browser cache.

The loader reports file and byte totals for the resources requested by a room. It collects the watched entries when it accepts the request, so an iterator that supplies its names once reports the same totals as an array. Each notification reads the live downloaded and verified counts. A two-resource regression measured seven temporary filtered arrays before the change and zero afterward. A request containing an unknown filename is rejected before it can queue a file or promote a background prefetch to a room load. A later valid request can still use the same file. Peak browser memory for this change remains unmeasured.

Named room downloads initialize their progress totals from verified and in-flight files, then update the totals for each file as its byte count or verification status changes. The concurrent two-request regression includes a resident toy and a repeated room file. The resident toy’s completion status was read seven times and now needs one lookup. Once a resource is resident, the bundle drops its transfer promise and callbacks and keeps its cache receipt for later prefetch requests. Tests exercise both an accepted cache write and an unavailable cache. End-to-end room transition timings on phones remain unmeasured.

### Start-up memory

During startup, the breed LNZ inventory checks the bytes for valid ASCII, then scans each decoded definition one line at a time. The bounded startup-provider check counted one full-text carriage-return removal and one full line split before the change, and zero of either for the same CRLF packet afterward. The original definition bytes and digest stayed intact. Line feeds still delimit records. Carriage returns are discarded even when embedded in a name or when a file contains no line feeds.

The pet, photo, upload and playscene stores share the browser’s Windows-1252 filename conversion. ASCII paths use the original string. An extended name initializes one decoder and one table per realm. Previously, importing those four stores constructed 1,024 decoders. Tests compare the complete 256-byte mapping with the earlier implementation and check startup mounts, saved file reads and names that cannot be encoded exactly. Physical iPhone start-up memory remains unmeasured for this change.

The room loader walks the byte-file manifest once to separate files needed immediately from compressed room files to preload or defer. It counts deferred files and their native sizes in the same pass. In a two-room fixture, on-demand delivery removes the other room’s one 900-byte file from the opening progress total. Both delivery modes still finish at their reported total. Deferred resources belonging to one source module share a frozen description of its filename, size and checksum. The prepared Kitchen packet contains 58 such references to `Area/Kitchen.env`, which now require one descriptor. Device startup time for these changes is unmeasured.

While the main runtime waits for a new update during scene travel or reopening Local Files, the page reads the current tick directly. Polling the tick previously built a full diagnostics object and scanned actors for the Red Toy Car on each animation frame. Worker mode reads the last published tick without an extra message. The first-update notice waits for an observed tick to advance, including when no tick has arrived yet.

For verified network files of 256 KiB or more, a compatible packet cache takes a response that supplies at most 64 KiB per read. This avoids making an immediate second copy of a whole file while preparing the cache response. The loader keeps the ordinary buffered write for older cache implementations and custom transports. A timeout or abort prevents a late cache reader from accessing the source after it returns to the game. Cold and warm plain packets and JPEG XL forms, a rejected stream, and reads delayed beyond timeout and abort have component coverage. The hosted WebKit phone check also loads a synthetic 256 KiB + 1 byte packet twice on the existing test page. It checks cached bytes and fetch counts and reports which response form the browser accepted. That browser check awaits a hosted run. A physical iPhone’s peak memory and the browser cache’s internal buffering remain unmeasured.

When starting with saved pets, the built-in library reads each IndexedDB Blob, checks its size, digest and pet format, and passes its private byte buffer to the runtime filesystem. The save tracker keeps the expected content ID and original creation time. Borrowed records from an external storage adapter still get independent filesystem copies. Public file reads and backups retain independent bytes. Regression tests cover subsequent saves, immutable public reads, archive contents and refusal of a corrupt digest. The change removes redundant copies of saved pets. Peak memory for a full game start on an iPhone remains unmeasured.

Custom Editor playscenes also mount their verified IndexedDB records directly. Each scene’s header and SHA-256 are checked before any scene is mounted. A record that stores a view into a larger allocation is copied into a buffer of the scene’s exact size. Public reads remain independent. The Editor and Local Files delete a scene without copying its data. A caller that asks for the removed file receives independent bytes, so an existing read stream remains valid. Local Files captures the submitted scene before it queues the write, giving the durable save and mounted room the same contents. Tests cover a corrupt second scene, mixed buffer layouts and mutation during a pending save.

The resource loader drops a byte range’s lookup key after its last packet reference is attached or discarded. Partial room loads retain outstanding keys, and multiple packets referring to the same bytes still receive the same array. The prepared version-2 sound packet alone contains 1,243 encoded rows with 1,178 distinct lookup keys. This is an inventory of metadata, not a device memory measurement. The regression tracks the index from four entries down to zero across a discarded row, a shared row and a deferred load.

During owned startup, the sound providers take singly referenced audio buffers directly from the loaded application packets. The prepared version-2 manifest has 1,078 eligible sound rows containing 12,778,302 bytes. Shared rows still get independent copies. A bounded regression counts the bytes copied across two sound banks and checks that another resource sharing a row retains its original data. A borrowed startup payload remains reusable. The effect on peak iPhone memory is unmeasured.

In a version-1 split byte table the loader can expose a complete resource while the next part is downloading. A range crossing that boundary remains unavailable until its final part passes its checksum. A subsequent load request on the same open bundle resumes at the failed part. A progress callback that requests the same load joins the existing transfer, including on the first progress notification. A three-part check verifies one request per part and the complete last byte. A two-part test intercepts the second download, rejects damaged bytes and retries with the correct data. It checks that the first part was fetched once, aliases share the restored bytes and a discarded resource stays discarded.

Measured in headless Edge (renderer process, private bytes; one run each;
[method and limits](../petz/testing/startup-and-loading.md#capability-check-diagnostics-page-and-start-up-memory)).
The bundle's byte table is 385 MiB in eight parts; its packets name 607 MiB of
ranges in it, because the game's 483 files (288 MiB) and the resources inside
them are both wanted and the table stores the shared bytes once.

| Worker runtime | files loading | "Preparing game resources" | "Starting" | Adoption Center | Family Room |
|---|---|---|---|---|---|
| before the changes below | 1270 MB | 2076 MB | 1862 MB | 1068 MB | 1266 MB |
| with them | 1000 MB | 1175 MB | 1317 MB | 1009 to 1060 MB | 1324 MB |

The start used to hold, at the moment the progress line reached its last
file: the joined table, the arrays copied out of it, a decoded copy of every
file, the filesystem's own copy of every file, and each resource reader's
`structuredClone` of its packet, all beside the payload. Now:

- the loader reads the packets first, notes every range they name, and cuts
  each table part into those arrays as it arrives; the table is never joined
  (`web/petz/native-application-loader.js`);
- a file array that the payload names once is handed to the runtime
  filesystem, which keeps it as its snapshot without a copy; any other file
  is copied once, not twice (`takeNativeApplicationBytes`, a filesystem record
  marked `owned`);
- each packet is dropped from the payload as soon as its reader has taken its
  copy (`payloadOwned`, passed by the page's and the worker's own start; a
  caller that keeps its payload, as tests do, passes nothing and nothing is
  cleared).

For a version 2 byte file the loader indexes the first offset for each distinct resource it must extract. Repeated references to identical, builder-verified bytes reuse that entry. The local prepared Clothes packet contributed 147 distinct offset keys under the previous lookup and needs 110 resource entries. Once a file has been extracted its index can be released, even when other rooms are still waiting to load.

Every transported array still owns a buffer of exactly its size, and the
filesystem's snapshots are still private to it. The start now peaks no higher
than the running game does in a room (in two further runs the process's peak
was 1410 MB on the worker runtime and 1353 MB on the main thread, 1.30 and
1.29 times what it held 15 seconds after the game began; before, 1.94). The running game still needs 1.0 to 1.3 GB in
Chromium's accounting, which is under an iPhone's limit but not far under;
those measurements predate [room delivery](assets-and-running.md#load-on-demand-rooms). Current bundles describe room files separately. The game can download them in the background in `rooms` mode, and with `all` it can defer rebuilding a downloaded room’s picture data until entry. Peak memory for the current build on an iPhone remains unmeasured.
