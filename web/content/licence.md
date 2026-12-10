---
title: Licence
---

## Reframed

Reframed’s own code and documentation, the code of Petz Reframed and Oddballz Reframed and the pages of the repository's `docs` folder, are licensed under the [MIT License](https://opensource.org/license/mit), Copyright (c) 2026 PetzReframed contributors. This does not relicense original game content, third-party components or user files.

## Original game and imported content

Petz 5’s original Readme credits ©2002 Ubi Soft Entertainment, developed by Studio Mythos, with all rights reserved. Original Petz 4 and Petz 5 artwork, sprites, music, sounds, scripts and text remain the property of their respective rights holders. About retains the original game credits.

Import manifests record provenance and checksums, not permission to redistribute. Converted Windows font glyphs and user-imported pets, scenes, clothes and pictures have separate rights; they are not covered by this project’s MIT licence.

## Browser components

- **fflate 0.8.3** — browser ZIP processing. MIT, Copyright 2026 Arjun Barrett. [Full notice](https://github.com/101arrowz/fflate/blob/v0.8.3/LICENSE).
- **jSquash JPEG XL 1.3.0** — JPEG XL picture encoder and decoder (WebAssembly). Apache 2.0, Copyright 2023 jamsinclair, with code from Google’s Squoosh. [Licence](https://github.com/jamsinclair/jSquash/blob/1b1964194611ece3ec984ab91c04726d1088f05e/LICENSE). Built from libjxl, BSD-3-Clause, Copyright the JPEG XL Project Authors: [licence](https://github.com/libjxl/libjxl/blob/9f544641ec83f6abd9da598bdd08178ee8a003e0/LICENSE) and [patent grant](https://github.com/libjxl/libjxl/blob/9f544641ec83f6abd9da598bdd08178ee8a003e0/PATENTS), with brotli (MIT), skcms (BSD-3-Clause) and Highway (Apache 2.0). The complete notices ship with the codec (jxl-third-party.LICENSE).
- **Vosk-browser 0.0.8** — optional speech recognition. Apache 2.0; Ciaran O’Reilly, Denis Treskunov and Alpha Cephei. [Licence](https://github.com/ccoreilly/vosk-browser/blob/adf09505c686e1be31dd3bcf1e1ab7604c27b4b9/COPYING) and [complete bundled notices](https://github.com/ccoreilly/vosk-browser/blob/adf09505c686e1be31dd3bcf1e1ab7604c27b4b9/NOTICE), including Kaldi, OpenFst, CLAPACK, zlib, libarchive, Emscripten and musl.
- **Vosk small English model 0.15** — Copyright 2020 Alpha Cephei. Apache 2.0 according to the [official model list](https://alphacephei.com/vosk/models). The archive has a copyright README rather than its own licence file; the project retains that provenance note.
- **CMU Pronouncing Dictionary** — pronunciation data, Copyright 1993–2015 Carnegie Mellon University. [BSD-style licence](https://github.com/cmusphinx/cmudict/blob/master/LICENSE). The game uses a converted compact table and retains the original notice.
- **Moonshine Voice for the Web 0.1.5 and Base English model** — optional speech recognition, Copyright 2025 Useful Sensors, Inc. (Moonshine AI). [Licence at the pinned revision](https://github.com/moonshine-ai/moonshine/blob/234f60faa0eb388b01cdf7e60aca232af37aefda/LICENSE). Moonshine code and English models are MIT; its third-party code has separate terms.
- **Word lists of the name check for shared pets** — compiled for this project; most of their entries are also entries of [cuss 2.2.0](https://www.npmjs.com/package/cuss/v/2.2.0) (MIT, Copyright 2016 Titus Wormer) and of the English preset of [obscenity 0.4.6](https://www.npmjs.com/package/obscenity/v/0.4.6) (MIT, Copyright 2025 Joseph Liu). No code of either is used; both notices are kept with the lists.

Moonshine’s [third-party source directory](https://github.com/moonshine-ai/moonshine/tree/234f60faa0eb388b01cdf7e60aca232af37aefda/core/third-party) contains Eigen (MPL2 subset), kaldi-native-fbank (Apache 2.0), KissFFT (BSD-3-Clause), nlohmann JSON and ONNX Runtime (MIT), utf-8 (Boost), and utf8proc (MIT/Unicode). See also [ONNX Runtime 1.23.2’s complete notices](https://github.com/microsoft/onnxruntime/blob/v1.23.2/ThirdPartyNotices.txt) and [Emscripten’s notices](https://github.com/emscripten-core/emscripten/blob/4.0.8/LICENSE). These upstream notices cover a source-distribution superset; the exact subset linked into the packaged WASM has not been independently established.

## Desktop components

- **gtk-rs glib 0.18.5** — Rust bindings for GLib used by the Linux desktop app. MIT, copyright held by the gtk-rs contributors. [Full licence](https://docs.rs/crate/glib/0.18.5/source/LICENSE) and [copyright notice](https://docs.rs/crate/glib/0.18.5/source/COPYRIGHT).

## Added Bunny sounds

The 25 added Bunny clips use six recordings dedicated under [CC0 1.0 Universal](https://creativecommons.org/publicdomain/zero/1.0/legalcode):

- **kessir** — [Rabbit oinks and squeaks](https://freesound.org/people/kessir/sounds/372075/) and [Rabbit Thump on Soil](https://freesound.org/people/kessir/sounds/386007/).
- **lucyve** — [bunny left ear](https://freesound.org/people/lucyve/sounds/205574/) and [bunny sneeze](https://freesound.org/people/lucyve/sounds/205576/).
- **BeeProductive** — [Rabbit drinking.wav](https://freesound.org/people/BeeProductive/sounds/376187/) and [rabbit eating.wav](https://freesound.org/people/BeeProductive/sounds/380890/).

Downloaded, edited into excerpts and converted to mono 22,050 Hz WAV. Five sources used public MP3 previews. The [recording and conversion record](https://github.com/PetzReframed/Reframed/blob/main/resources/petz/sounds/bunnyz/LICENSE.md) retains authors, source hashes and exact excerpt windows. These are added recordings, not original Petz audio.

## Development and server tools

- **esbuild 0.28.2** — production JavaScript bundler. MIT, Copyright (c) 2020 Evan Wallace. [Licence](https://github.com/evanw/esbuild/blob/v0.28.2/LICENSE.md).
- **Acorn 8.19.0** — build-time JavaScript import auditing. MIT, Copyright (C) 2012–2022 contributors. [Project and licence](https://github.com/acornjs/acorn).
- **spessasynth_core 4.4.16** — renders the Babyz songs to audio when a Family Room page is prepared. Apache 2.0. [Licence](https://github.com/spessasus/spessasynth_core/blob/v4.4.16/LICENSE). It brings stb-vorbis (Apache 2.0, [project](https://github.com/spessasus/stb-vorbis)), a WebAssembly build of Sean Barrett's stb_vorbis decoder.
- **GeneralUser GS v2.0.3** — the instrument set the Babyz songs are rendered with. © 1997–2025 S. Christian Collins, under the GeneralUser GS License v2.0 ([website](http://www.schristiancollins.com), [repository and licence](https://github.com/mrbumpy409/GeneralUser-GS/blob/97049183643d5fc5a9322a69c5b09efb667c6c3a/documentation/LICENSE.txt)). The set is not in the repository and is not shipped.
- **Python 3.15** — Docker backend interpreter and standard library. [PSF licence and incorporated-software notices](https://docs.python.org/3.15/license.html).

AssemblyScript, Binaryen and long are Apache-2.0 build tools; Node/npm, Playwright and optional pefile conversion tooling are not browser runtime dependencies. The pixel-processing WASM kernels are built from project source. The server uses Python’s standard library and project modules; the interpreter is supplied by the deployment environment, including the Python base image in Docker. See the [dependency inventory](https://github.com/PetzReframed/Reframed/blob/main/docs/setup/browser-dependencies.md) for versions and build details. Research references and generated test speech are not automatically bundled game components.
