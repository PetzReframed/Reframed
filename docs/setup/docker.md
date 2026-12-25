# Docker deployment

[Documentation](../README.md) | [Set-up and deployment](README.md)

Docker runs the game-file server. Connect your own Nginx or another reverse
proxy for public HTTPS access. Simulation, drawing, audio and player storage
run in each visitor's browser; the container does not run a game per visitor.

Production images contain a versioned browser bundle with the English catalog
compiled into JavaScript. Editing `web/content/ui-en.json` requires rebuilding
the image. Source serving still supports live catalog
[materialization](../formats/localization.md#catalog-and-covered-interface). Help, About,
Intro pages, the Welcome page's changelog (`web/content/changelog.json`) and
runtime configuration remain separately loaded.

## Start the published image

Requires Docker Engine or Docker Desktop with Linux containers and Docker
Compose 2.24 or newer. From the directory containing the Compose files and deployment `.env`:

```sh
docker compose pull app
docker compose up --no-build -d --wait app
docker compose logs --tail=100 app
```

Open <http://127.0.0.1:8000/petz/> for Petz 5 or <http://127.0.0.1:8000/games/> for the game chooser.
Compose publishes host loopback port 8000 to the
application's port 8081. `PETZ_HTTP_PORT` changes the host port. Copy
`.env.example` to `.env` for deployment settings; that file is not baked into
the image. Recreate the app after changing settings:

```sh
docker compose up -d --force-recreate --wait
```

The production image includes the approved prepared runtime assets and their
offline gzip and brotli files. Deployment needs no original installation or host assets
folder. The speech engine of Voice Commands is the one thing players use that is not in
the image: the server offers it from the data folder ([Voice files](#voice-files)). Compose retains writable data and log storage; it has no `/app/assets`
bind mount. No original executable or installer runs inside the container.

The currently deployed older image still needs its existing asset mount until
the new image is published and deployed. During that rollout, update Compose
and remove any old `/app/assets` mount: a bind mount would hide the assets baked
into the new image. These changes do not establish that publication or rollout
has already happened.

Image builds validate engine releases, gzip and brotli files and prepared runtime assets
as UID/GID 10001, the same user that serves the game. Published release
directories use mode 0755 and generated gzip/brotli files and manifests use 0644; private
temporary-file permissions must not carry into the final image.

Startup validates the manifest and content-addressed resources before listening.
Missing or corrupt resources fail startup. Optional Moonshine assets remain
optional; include their required notices if enabling that recognizer.

## Published image

After source gates pass, the reusable container workflow publishes the app to
`ghcr.io/petzreframed/reframed` after successful default-branch or release-tag checks.
`main` follows that branch; `sha-<full-source-commit>-assets-<descriptor-hash>`
binds the source revision to its approved runtime asset inventory. Release tags `vX.Y.Z` (optionally with a prerelease suffix) also
produce that version tag. No `latest` tag is published. The image is built for
`linux/amd64`. Pin the image digest from the workflow summary when deploying exact
image bytes. Rebuilding the same source can change base-image layers, so a
source tag alone is not a byte-reproducibility guarantee. The same run publishes the rehoming bot's
[pet picture renderer](#the-pet-picture-renderer) beside it, as `ghcr.io/petzreframed/reframed-pet-picture` with the
same tags.

The workflow publishes with the repository's `GITHUB_TOKEN`. Public packages allow anonymous pulls.
For private packages, log in on the deployment host with a classic personal access token that has
`read:packages` and any SSO authorization your organization requires.

```sh
printf '%s' "$GHCR_TOKEN" | docker login ghcr.io -u YOUR_GITHUB_USERNAME --password-stdin
```

Keep the token out of Compose files and images. See
[GitHub's container registry authentication guidance](https://docs.github.com/en/packages/working-with-a-github-packages-registry/working-with-the-container-registry).

Set `PETZ_IMAGE` in your `.env` to the published image you want:

```dotenv
PETZ_IMAGE=ghcr.io/petzreframed/reframed:main
```

Then pull and start without building locally:

```sh
docker compose pull app
docker compose up --no-build -d --wait app
```

Replace `:main` with `:sha-<full-source-commit>-assets-<descriptor-hash>`, a release tag, or
`@sha256:<digest>` from the workflow summary. Keep the same `PETZ_IMAGE` setting
for updates and restarts. Without that setting, Compose defaults to
`ghcr.io/petzreframed/reframed:main`. Compose is image-only and does not
build from source. Provide your deployment `.env` and writable data/log storage.

## Optional local image build

From a full checkout, build the runtime files from the named asset tree (`resources/petz/`) into
`build/resources/petz/`, then export them and prepare gzip and brotli before building. The export requires a fresh output directory:

```sh
python -m tools.petz.assets build
python -m tools.oddballz.assets bundle --include-food --out build/resources/oddballz/bundle
python -m server.petz.runtime_assets --assets-dir build/resources/petz --out local/runtime-context/assets --oddballz-bundle build/resources/oddballz/bundle
python -m tools.shared.prepare_http_compression --kind bundle --root local/runtime-context/assets/native-application --out local/runtime-context/http-compression
python -m tools.shared.prepare_http_compression --kind help --root local/runtime-context/assets/help --out local/runtime-context/http-compression/help
docker buildx build --load --build-context runtime_assets=local/runtime-context -t petz5reframed:local .
```

The production image workflow packages all thirteen Oddballz eggs (the retail seven and the six downloadable ones) in the same container. The browser verifies the resources with Web Crypto, which requires HTTPS on a public site. Localhost also supports this API. Set `PETZ_GAME_CHOOSER=true` to serve `/games/` and `/oddballz/`. Petz opens at `/petz/`. A local Petz-only build can omit the Oddballz preparation command and `--oddballz-bundle`. The bundle command has no option that chooses eggs: `python -m tools.oddballz.assets bundle --include-food` always writes all thirteen, and the image check requires them.

Brotli (quality 11) is made by `tools/shared/http_brotli.mjs` with Node's zlib, because Python has no brotli in its
standard library: `prepare_http_compression` runs it when Node is installed (`--brotli node` requires it,
`--brotli none` makes gzip only, `--brotli DIR` takes representations that script prepared earlier). The bundle
takes about 13 minutes on a four-thread run the first time. A file whose raw SHA-256 an earlier output already
lists is not compressed again: keep the `--out` directory between builds, or pass an earlier one as `--cache DIR`
to fill a fresh `--out`.

The bundle's byte files that hold pictures are JPEG XL forms already in `build/resources/petz`: the build writes each one
in place of the file and checks it by rebuilding it in Node ([JPEG XL pictures](../formats/jpeg-xl-pictures.md#shipped-pictures)).
The export copies them and the sidecars compress them like any bundle file, so the context holds no plain copy of
those files and needs no tree or Node beyond the sidecars' brotli. The export is a copy-and-hash of what `build.json`
records: the bundle, the help, `voice-vocabulary.json` and `notices/bunny-sounds-LICENSE.md` (when the bundle carries
the bunny recordings) must match their build record, and the game's own files are not needed.

The export also includes the independent Back Yard ant
[model packet](../../resources/shared/backyard-ants/model.json), about 100 KB,
at `assets/backyard-ants/model.json`. It is required by the production export
and server, including a Petz-only image without the Oddballz bundle. The
existing `--kind bundle` compression step automatically prepares its gzip and
brotli files under `http-compression/backyard-ants/`. The Dockerfile verifies
those representations alongside the other assets. The stable API address
`/api/petz/backyard-ants/model.json` uses bounded JSON loading and revalidates
with an ETag. See the [component evidence and deployment limits](../petz/testing/rooms-back-yard-and-asian-temple.md#back-yard-ants).

The default target requires that named context, containing `assets/` and
`http-compression/` (with its `help/` and `backyard-ants/` folders). Neither holds the [voice files](#voice-files) a browser keeps:
the export leaves them out and no stage of the image build reads them. The intermediate `runtime` target is
asset-free for source CI only and is not the production image.

Set `PETZ_IMAGE=petz5reframed:local` in the deployment `.env`, then run
`docker compose up --no-build --pull never -d --wait app`. Do not run
`compose pull` for this local tag. The same data and log mappings apply.
Deployment Compose contains no `build` section.

## The pet picture renderer

The rehoming bot's [pet picture renderer](../petz/interface/pet-picture-renderer.md) has an image of its own, the
Dockerfile's `pet-picture` target: Node (the `node:26-bookworm-slim` base of the build stages), the browser modules of
`web/` it draws with and `tools/petz/pet_picture/`, and no game file. It runs as UID 10001, the user that owns the game
server's data, so that it can read the rehoming store, and it writes only its pictures folder and its cache, so its
root can be read-only.

A trusted run of the container workflow publishes it as a separate package,
`ghcr.io/petzreframed/reframed-pet-picture`, with the game image's tags ([CI](ci.md#the-pet-picture-renderer-image)):
`:main`, a version tag, or `:sha-<full-source-commit>-assets-<descriptor-hash>`. Run the renderer with the same tag as
the game image, which is the one it was checked with; pulling it needs the same read access as the game image. It can
also be built from a checkout:

```sh
docker buildx build --load --target pet-picture -t petz5reframed-pet-picture:local .
```

It runs beside the game container, which serves it the breeds. This repository's `compose.yaml` puts the game server
(service `app`, port 8081) on the internal network `backend`, which Docker names `reframed_backend` (the project's
name first); the renderer joins that network and reaches the game at `http://app:8081/api/native-application/`, its
`BUNDLE_URL`, and nothing outside it. The game server's rehoming folder (`PETZ_REHOMING_DIR`, `<data>/rehoming` under
Compose) is mounted read only at `/rehoming`. Its pictures folder, mounted at `/pictures`, must be writable by UID
10001 (`install -d -o 10001 -g 10001 <pictures>`); the bot mounts the same folder read only. Its cache goes on a volume
of its own at `/cache`, which a named volume gives to UID 10001.

This repository's Compose file holds the game server alone: the renderer belongs to the bot's deployment, whose
`compose.yaml` has it as an optional service. Its essentials:

```yaml
services:
  pet-picture:
    image: ghcr.io/petzreframed/reframed-pet-picture:main
    user: '10001:10001'
    init: true
    read_only: true
    cap_drop: [ALL]
    security_opt: [no-new-privileges:true]
    pids_limit: 64
    mem_limit: 1536m
    environment:
      BUNDLE_URL: http://app:8081/api/native-application/
      REHOMING_DIR: /rehoming
      PICTURES_DIR: /pictures
      CACHE_DIR: /cache
    volumes:
      - <data>/rehoming:/rehoming:ro
      - <pictures>:/pictures
      - pet-picture-cache:/cache
    networks: [game]
networks:
  game:
    name: reframed_backend
    external: true
volumes:
  pet-picture-cache:
```

The memory limit leaves room for a pet's drawing process (`HEAP_MB`, 768 by default) beside the service. Its other
settings are in [the service's table](../petz/interface/pet-picture-renderer.md#the-service). A stop (SIGTERM) ends the
pet in hand and the service; that pet is drawn again after the next start. Neither the image's build, its check nor
its publication has run yet.

## Loading and refresh caching

The build bundles the application, game worker, voice worker and audio worklet
under `/releases/<content-sha256>/`. Their complete file inventory is checked
before the server listens. Those URLs and hash-named native resource packets
use immutable cache headers. The entry HTML revalidates so an updated image
selects its new release; runtime settings remain uncached. The bundle manifest
(96.7 KB, read on every visit) is answered with gzip when accepted (34.7 KB,
made in the server once per content), `Cache-Control: no-cache` and an ETag
of the body sent: the browser keeps it and asks again each visit, and an
unchanged manifest costs a 304 without a body. A new asset build is a new
validator. `/api/native-application/sizes.json` is served the same way: for
the request's `Accept-Encoding` it lists the bytes each bundle file takes on
the wire (`{"format": "petz-native-application-sizes-v1", "coding":
"br"|"gzip"|"identity", "files": {"<sha256>.bin": bytes, ...}}`), taken from
the verified sidecar index, so nothing new is stored in the image; it is 404
on a server without bundle sidecars. The development server keeps
`no-store` for everything and has no sizes. Chromium revalidates only a copy
it received in an HTTP/1.1 or later response; the application server answers
with an HTTP/1.0 status line, so these 304s (also the entry page's and the
help packet's) happen behind the reverse proxy, not when the server is asked
directly ([Bundle v2 delivery](../petz/testing/startup-and-loading.md#bundle-v2-delivery)).

**Oddballz in the same release.** `tools/shared/build_web_release.mjs` compiles the
second game too when the web root has `web/oddballz/`: its page entry `app.js` and the worker it starts by address
(`background-ticker-worker.js`) go through a second esbuild run with the same options, plugin and audit, and its
files land in the same flat release folder, each named `oddballz-…` (`oddballz-app.js`,
`oddballz-background-ticker-worker.js`, `oddballz-chunk-<hash>.js`, their source maps, and `oddballz-style.css`, a
copy of its sheet). The manifest gains the entries `oddballzApp` and `oddballzStyle`, and the build writes
`oddballz.html` beside `index.html`: `web/oddballz/index.html` with its sheet and script addresses rewritten to the
release. Two runs instead of one, because one run with code splitting would move the `web/shared` modules both games
use into common chunks and change Petz 5's files; this way every Petz 5 file of the release is the bytes it is
without Oddballz (pinned by `tests/shared/build-web-release.test.mjs`), at the cost of a second compiled copy of the
shared modules Oddballz uses. The release identifier does change, as it does with any change to `web/` or to the
build tool. The picture keeper's worker is not built twice: Oddballz's page starts the release's
`browser-picture-keep-worker.js`, the one Petz 5 uses. The one build-only rewrite for Oddballz is the ticker
worker's address in `app.js` (to its `oddballz-` name).

`deploy/web_releases.py` accepts the two Oddballz entries together or not at all and, when they are there, requires
`oddballz.html` to name both exactly once in the current release. `deploy/server.py` then answers `/oddballz/` with
that page (`no-cache` and an ETag, as before, now with its prepared gzip/brotli representation) and the `oddballz-…`
release files as it answers Petz 5's (`immutable`, sidecars from the `engine` index, up to three retained releases).
With `PETZ_GAME_CHOOSER=false` the page and every `oddballz-…` release file are 404. A release built without
Oddballz (a test's small web root) leaves the server answering `/oddballz/` from source as before. The Oddballz
source modules under `/oddballz/*.js` are still served (revalidated), as Petz 5's are under `/petz/`: the page no
longer loads them, the image check reads `/oddballz/storage.js` there. The status file, icons, changelog and bundle
routes are unchanged, and the development server serves source only. As for Petz 5, the compiled Oddballz carries
the English catalogue as it was at build time.

Verification limits: written on the development machine without running anything (no esbuild run, test, server,
browser, Docker build or hosted workflow). That esbuild accepts Oddballz's module graph, the number and size of its
files, whether the release stays under the server's 512-file limit, and any load-time gain are not measured.

The loader keeps verified native packets in a dedicated browser CacheStorage
cache (`petz-native-application-packets-v2`), because HTTP caches may decline
large files and evict them at any time. A file is written there only after its
size and SHA-256 were checked, with that SHA-256 as a mark; on later visits a
marked file of the right size is used without hashing it again. Opening the
game with `?runtime=main&verifyBundle` hashes every stored file again and
downloads any that fails. A byte file that holds pictures travels as its JPEG
XL form: the form is kept in this cache as it was sent, and the byte file is
rebuilt from it when the game needs it, in memory only; nothing rebuilt is
written to this cache or anywhere else, and a plain copy an earlier bundle left
here is removed ([JPEG XL pictures](../formats/jpeg-xl-pictures.md#shipped-pictures)). The loader removes obsolete entries from its own
cache, deletes the cache of the earlier bundle format
(`petz-native-application-packets-v1`) the first time it opens the new one, and
falls back to the network if storage is unavailable or full. A browser clearing
or evicting storage can require another download. Saves remain in their
separate player-storage libraries.

The device keeps one copy of the bundle, not two. While its own cache works the
loader asks for each file as `<file>?nostore`, which the server answers with
`Cache-Control: no-store` (same bytes, same content coding), so the browser's
HTTP cache does not keep a second, compressed copy beside the verified one.
Without a working CacheStorage cache (private windows of some browsers, no
room) files are requested by their plain names and served `immutable`, so the
HTTP cache can keep them. CacheStorage was kept, not the HTTP cache, because it
is the copy the loader has verified, it has no per-entry size limit, and a
browser's HTTP cache is bounded and shared with every other site (Chromium
caps it and evicts least recently used entries; one 160 MB bundle would both
exceed many phones' whole HTTP cache and push everything else out). On iOS
both kinds of storage can be evicted (Safari removes script-written storage of
a site not visited for seven days); neither choice prevents that. Verified in
Edge only: the profile sizes are in
[Bundle v2 delivery](../petz/testing/startup-and-loading.md#bundle-v2-delivery); no iPhone was measured.
The HTTP cache copies a browser made of the earlier bundle cannot be deleted by
the page; they leave by the browser's own eviction.

Transient failures (a timeout, a stalled body, status 408, 429 or 5xx) receive
at most three attempts, 250 ms and 750 ms apart. While the game starts, a
server that is away receives seven: a network error (no answer at all) or the
reverse proxy's 502, 503 or 504, as while the container is being replaced. The waits go on with 2, 5, 10 and 15 seconds, about 33
seconds in all, and from the third failure the loading line says "The game
server is not answering. Trying again (attempt N of 7)…". The longer schedule
ends when the bundle's first byte-file load is in; a room loaded later keeps
three attempts, because the asset store then shows its own waiting line and
asks again by itself. Status 408, 429 and the other 5xx, timeouts and stalls
keep three attempts at any time. Headers have a
60-second deadline; packet bodies have a ten-minute overall deadline, with
an additional 60-second inactivity limit when XHR progress is available.
Corrupt or invalid network payloads fail rather than being silently accepted.

The production image includes prepared gzip and brotli for engine files,
native resource packets and the help packet. All of it is prepared during the
image/asset build. The server verifies the files at startup and answers with
brotli when the browser accepts it, else gzip, else the plain file (`Vary:
Accept-Encoding`, an ETag per representation); it does not compress a response
on demand. The entry page of a deployment with `PETZ_PUBLIC_URL` is the
exception among engine files: it is not the prepared file, so like the manifest
it is answered with gzip made in the server once per content, else plain
([Public address for the link preview](deployment-settings.md#public-address-for-the-link-preview)). Browsers offer brotli on HTTPS (and on localhost), so a plain-HTTP
visit over a network gets gzip. The server cannot decode brotli (Python has no
decoder): the tool that makes each brotli file decodes it again and compares
it with the raw file, the image build repeats that for every file of the
supplied context in a separate Node stage. BuildKit mounts the raw and compressed files read-only for this comparison. The stage depends on the verification script and asset context, so a change limited to the game UI can reuse the result when the build cache is available. The server checks
at startup that each file is the recorded one (size and SHA-256). Bundle files
and the help packet are served from that startup check: a request reads the
chosen representation and its recorded hash without hashing anything, as long
as the file and its raw source still have the size and modification time they
had at startup; otherwise the plain file is served and hashed. The help packet
(`/api/native-help`) is `Cache-Control: no-cache` with an ETag, so opening
Help again costs one conditional request. The browser decodes required packets before
native gameplay starts. Simulation cadence, rendering and save formats are
unchanged. A local packet measurement reduced 420,218,400 bytes to 237,616,300
bytes (43.45%) with exact decompressed hashes; this is a transfer measurement,
not an image-size or gameplay-speed benchmark.

The [Babyz house](../babyz/assets.md#offer-the-house-in-the-game-chooser) included in the production
image is enabled by default (`BABYZ_ENABLED=true` with `PETZ_GAME_CHOOSER=true`). Set `BABYZ_ENABLED=false`
to hide `/babyz/` and keep the chooser card marked **Coming soon**.
The runtime export contains only the stock house and its referenced files. Its compressed
copies live under `/app/asset-compression/babyz`. The [stock house cache](../babyz/assets.md#offer-the-house-in-the-game-chooser)
under `/data/engine-releases/babyz` keeps shared resources once across the last three distinct page builds.
An old tab can finish loading the files from its own build after an update.

For a separate read-only mount, set `BABYZ_ENABLED=false` (or leave `BABYZ_ENABLED` unset).
Set `BABYZ_HOUSE_DIR` for a mounted stock house in the chooser or `BABYZ_NURSERY_DIR` for a private prepared page.
Both keep gzip and brotli files in `http-compression/`, readable by every user. The server checks them at
startup as above, sends the page and its text files the same way and its pictures and recordings plain
([Compression](../babyz/README.md#compression)). A directory without them is served plain; a damaged set stops the
start.

The image retains its current engine release and up to two other most recently
activated distinct validated releases in `/data/engine-releases`, including
rollback activations. This lets an already open page fetch its older lazy modules
after an update. Keep `/data` writable by UID/GID 10001.
Retention is bounded; tabs older than the retained releases may need a reload.
It does not modify reports or browser saves.

**Browser update notices.** `GET /api/version` returns a small uncached JSON object
(`Cache-Control: no-store`) containing one short digest per served game (`petz`, plus
`oddballz` when the game chooser is enabled and `babyz` when `/babyz/` is active).
[game_versions.py](../../server/shared/game_versions.py) computes each game's digest
from its own release files, static content and runtime asset inventory so updating one
game does not change another game's token. Open browser tabs poll `/api/version` about
every five minutes with random jitter and when returning to a visible tab or coming back
online ([browser-server-update.js](../../web/shared/browser-server-update.js)). When the
current game's token changes, the page shows a temporary non-blocking notice telling the
player to reload when ready, without interrupting gameplay or forcing a reload. Desktop
builds and local `file://` pages skip this check. Routine `200` answers to `/api/version`
are omitted from server request logs alongside `/api/health`. Keep `/api/version`
uncached in any reverse proxy or CDN.

### Voice files

The speech engine of Voice Commands is not in the image. The server offers its files from one folder of the
deployment, and each browser downloads them once and keeps them.

- **The files.** Vosk (the engine module and 14 model files) and the pronouncing dictionary: 16 files,
  75,837,030 bytes, with four licence files that are never served. They are tracked in Git under `resources/petz/voice/`
  (`vosk/` and `dictionary/`). `server/petz/voice_engine_files.py` lists each with its size and SHA-256;
  `python -m tools.petz.voice_engine_manifest` writes it from the tracked files, and it reaches the image with the
  server's code.
- **The folder.** `PETZ_VOICE_ENGINE_DIR`. Compose sets `/data/voice`, the `voice` folder of the host's data
  folder. Unset, a server run from a checkout uses the asset directory's own `voice/` folder (`resources/petz/voice`);
  the image has none. The folder holds `vosk/` and `dictionary/` as they are under `resources/petz/voice/`, and
  optionally `http-compression/`.
- **What the server answers.** `/voice/vosk/...` and `/voice/dictionary/...` only for a listed file that is in the
  folder, can be read, is not a symbolic link, has the listed size and has its licence files beside it; anything
  else is 404. `/api/voice-engine` says `available: false` for a folder that is missing or incomplete, and
  otherwise lists the rows a browser keeps (`store`: path, size, SHA-256). The server does not hash these files on
  a request; the browser checks them.
- **Compression.** An `http-compression/` folder inside the voice folder, made by the tool that makes the
  image's sidecars (`tools.shared.prepare_http_compression --kind voice`; it takes only files that are the listed
  bytes), is read once at startup and checked as those are (sizes, SHA-256, gzip decoded back). With it a file is
  sent as brotli when accepted, else gzip, else plain; without it, or with one that does not pass
  (`WARNING Voice engine files are served uncompressed: ...` in the log, and the start goes on), plain. Nothing
  is compressed on a request. A file whose bytes changed after the start is sent as it is, never as its old
  representation. Every answer is `Cache-Control: no-store` without an ETag: the browser's own store is the copy.
- **The browser.** Nothing under `/voice/` is requested until a player turns Voice Commands on. Then the
  recognizer worker fetches the listed files it does not hold, checks each against its size and SHA-256 and keeps
  it ([Voice Commands Engine](../petz/interface/file-storage.md#voice-commands-engine)); the engine is loaded from that store, so a
  later session downloads nothing.

To fill the folder of a Compose deployment (`<data>` is `PETZ_DATA_DIR`, `./data` by default):

```sh
# on a checkout: the files, their licences and the sidecars
mkdir -p upload/voice && cp -r resources/petz/voice/vosk resources/petz/voice/dictionary upload/voice/
python -m tools.shared.prepare_http_compression --kind voice --root resources/petz/voice --out upload/voice/http-compression --brotli node
python -m tools.petz.voice_engine_manifest --check upload/voice
# on the server, after copying upload/voice to <data>/voice
sudo chown -R 10001:10001 <data>/voice
docker compose restart app
curl -s http://127.0.0.1:8000/api/voice-engine
```

The files are offered as soon as they are all there; the restart is what reads the sidecars. A deployment that
keeps its own `compose.yaml` adds `PETZ_VOICE_ENGINE_DIR: /data/voice` to the app's `environment` (or
`PETZ_VOICE_ENGINE_DIR=/data/voice` to `.env`). Without the folder the Voice Commands panel says that the speech
engine is not installed on this server; nothing else changes.

The optional Moonshine engine (not in Git) is not kept in that store: `/voice/engine/...` and
`/voice/model/...` are served plain and `no-store` from the asset directory's `voice/` folder when the engine is
installed there, an export takes it only then, and its own loader keeps the three model files in Cache Storage.
The dictionary it uses comes from the store above when the voice folder has it.

Measured on the tracked files: one download of Vosk and the dictionary is 75,837,030 bytes plain, 43,410,409
with gzip and 38,468,752 with brotli. The sidecars are 80,625,711 bytes (gzip 42,783,684, brotli 37,842,027)
and lie in the data folder, not in the image. `am/final.mdl` and `ivector/final.ie` are 44.9 MB of them and save
1.95 MB of a brotli download: they are dense numbers that barely compress. Reading the sidecars at startup took
0.9 s on the development machine. Not measured in a published image, through a real proxy or through a CDN
([checks](../petz/testing/pet-interaction.md#voice-commands)).

## Production image build prerequisites

`game-build.yml` runs source checks before calling `game-container.yml` on
trusted main/default-branch builds and version tags. The container job exports
only the approved runtime packet inventory, Help, the voice vocabulary (the
original game's word resources) and notices; the Vosk engine and the dictionary
are never exported ([Voice files](#voice-files)). It excludes original executables, research caches
and player files, validates the image, and publishes to the
`ghcr.io/petzreframed/reframed` package. There is no separate prepared
package or `ready` deployment channel.

The production workflow runs on GitHub-hosted `ubuntu-24.04`, checks out the
tracked `resources/petz/` directory and exports its runtime files before building.
It uses the existing repository `GITHUB_TOKEN` with package write access. Normal
publication needs no self-hosted runner, separate asset-directory variable or
protected asset environment. Existing GHCR packages must grant this repository write access.

A pull request builds the same image and runs the same checks on it, with a read-only token and without any
registry login, push or package request; only a default-branch or version-tag run publishes, and it publishes the
image its own job checked. Pull requests whose changed paths cannot reach the image skip that job. The required check
is `pr-gate`. See [Image checks on pull requests](ci.md#image-checks-on-pull-requests-not-yet-run-on-github)
(no hosted run yet).

The optional independent [approved-assets smoke check](ci.md#approved-assets-deployment-check)
uses a protected environment, self-hosted Linux runner and external
`PETZ_APPROVED_ASSETS_DIR`. Those prerequisites apply only to that manual check.
Docker build, publication and deployment results remain unverified until the
corresponding Actions and deployment runs execute.

Runtime files are hash-validated at startup and never extracted during gameplay.
The Python server also accepts a full imported asset directory for direct local
use; production Compose uses the files included in its image.

## Your Nginx proxy

Terminate HTTPS and manage certificates in your existing Nginx deployment.
For Nginx running on the Docker host, proxy the site's root to
`http://127.0.0.1:8000`. Nginx in a separate container cannot reach the host's
loopback through its own `127.0.0.1`; connect it to an explicitly configured
private app network instead. Do not publish the backend on a public interface.

Preserve the backend's `Cross-Origin-Opener-Policy`,
`Cross-Origin-Embedder-Policy`, CSP, content types and cache headers. Do not
replace them with conflicting proxy headers or cache runtime configuration and
manual report submissions. Preserve the incoming Host including its port with
`$http_host`, so the backend's report Origin/Host validation remains correct on
nondefault ports. Configure request-body limits and timeouts for your
deployment. See [Nginx's proxy directives](https://nginx.org/en/docs/http/ngx_http_proxy_module.html).

Client address forwarding is optional. With `PETZ_TRUSTED_PROXY_HOST` unset,
the backend uses the connecting peer for crash-report rate limits. If enabled,
set it to the exact trusted proxy IP or resolvable hostname as seen by the app;
Docker networking may make this different from host loopback. The backend
accepts one `X-Petz-Client-IP` header only from that peer. Configure Nginx to
overwrite it with its client address, never pass through a caller-supplied value:

```nginx
location / {
    proxy_pass http://127.0.0.1:8000;
    proxy_set_header Host $http_host;
    proxy_set_header X-Petz-Client-IP $remote_addr;
}
```

**Behind a CDN.** When a CDN such as Cloudflare stands in front of the proxy, the proxy's `$remote_addr` is the
CDN's address, not the player's: forward the CDN's own client-address header instead (Cloudflare:
`proxy_set_header X-Petz-Client-IP $http_cf_connecting_ip;`), and only when the origin accepts requests from the CDN
alone, since a caller who reaches the origin directly could set that header. `PETZ_TRUSTED_PROXY_HOST` is still the
proxy as the app sees it (its container name on a shared Docker network), never the public host name.
Bundle files are named by their SHA-256. The loader asks for them as `<file>?nostore`, which the server answers
`Cache-Control: no-store` (the browser keeps one verified copy in Cache Storage, not a second one in its HTTP cache)
together with `CDN-Cache-Control: public, max-age=31536000, immutable`, so a CDN that honours that header keeps
them and a first visit does not fetch the whole bundle from the origin. A CDN that caches by file ending needs a
rule making `/api/native-application/*` eligible for its cache (Cloudflare caches `.bin` by default, not `.json`);
the manifest (`no-cache` with an ETag) is then revalidated, not kept. The [voice files](#voice-files) are
`no-store` with `Vary: Accept-Encoding` and carry no `CDN-Cache-Control`, so a CDN that follows the origin does not
keep them: every player's one download of them comes from this server.
Not measured through a real CDN.

**Link preview.** Behind a proxy or CDN the app is reached as plain HTTP under an internal name, so it cannot know
the address players use. Set `PETZ_PUBLIC_URL` in `.env` to that address (`https://petz.example.com`: scheme and
host, an optional port, no path) and recreate the container; Compose passes it through `env_file`. The entry page
then carries `og:url` and the preview picture as full addresses
([Public address for the link preview](deployment-settings.md#public-address-for-the-link-preview)). The proxy needs no change:
`/petz/` and `/icons/icon-512.png` are ordinary game routes, and a preview fetcher must be able to read both without a
login or a browser challenge. An invalid value stops the server at startup with the reason in the container log
(Compose's `restart: unless-stopped` then keeps restarting it until the value is corrected). The old
page can outlive the change in two places the server does not control. A CDN or caching proxy: the entry page is
`Cache-Control: no-cache` with an ETag, which a cache that follows the origin revalidates on every request, but a
rule that caches HTML whatever the origin says (Cloudflare's "Cache Everything" with an edge TTL) keeps the old page
until it expires or `/petz/` is purged. A preview service: each keeps the card it made for a link, for hours or days,
and shows a new one when its copy expires or is refreshed with the service's own tool. Not verified with a real
preview service or through a CDN.

This is a location fragment for an existing HTTPS server, not certificate or
access-control configuration. A private repository/package does not make the
website private. Apply your own authentication or VPN if access must be limited.
Use HTTPS for remote devices: ordinary remote HTTP cannot provide all worker,
clipboard and microphone capabilities.

## Runtime and data

The default image contains Python, engine code, both verified WASM variants,
the versioned browser bundle, approved prepared runtime assets, offline gzip
and brotli files and vendor notices. It excludes Node, npm, original installation binaries,
tests, `.env` and player files. The app runs non-root with a read-only root filesystem, dropped
capabilities and bounded resources. Console output uses Docker's rotating log driver; server file logs have their own rotation. Its health check uses the
container-local HTTP endpoint. The production route wrapper denies research,
private sample and test routes.

The production server permits 16 request workers and a socket backlog of 32.
When workers are busy, the accept thread waits up to 10 seconds for a slot;
it does not create extra waiting worker threads. Shutdown interrupts that wait.
Connections still exceeding the admission deadline are closed. Existing request
header/body deadlines and crash-report limits remain in force. Loopback tests
cover burst completion, admission expiry and shutdown; they do not establish
that a particular hosted 502 has been resolved.

The `reports` volume mounts at `/data`; enabled manual crash uploads go to
`/data/reports`. Reporting remains disabled by default, with existing byte,
attachment and rate limits. Reports are not served by HTTP; keep volume backups
private because reports may contain explicitly attached player data.
Compose also sets `PETZ_REHOMING_DIR=/data/rehoming` on the same private volume:
with `PETZ_REHOMING_ENABLED=true`, pets players offer to each other wait there
until adopted. The server then keeps a [private recovery copy](deployment-settings.md#recovering-an-adopted-pet)
for the number of hours set by `PETZ_REHOMING_ADOPTED_RETENTION_HOURS`.
They are not served by HTTP and contain pet names typed by players.

The separate `logs` volume mounts at `/var/log/petz`. The server writes
`server.log` there, rotating at 5 MiB with five backups by default. Successful `GET /api/health` probes are omitted from console and file logs; failed probes and other requests are logged as described below. Configure
`PETZ_LOG_MAX_BYTES` from 65,536 to 104,857,600 and `PETZ_LOG_BACKUP_COUNT`
from 1 to 20. Compose sets `PETZ_LOG_DIR=/var/log/petz`; when running Python
without Compose, an empty `PETZ_LOG_DIR` disables file logging while console
logging continues.

The console (`docker logs` and the Compose terminal) shows startup lines,
warnings, errors and request lines with status 400 or above except 404. Successful
requests and 404s, including scans for unrelated sites, go only to `server.log`. Set
`PETZ_LOG_CONSOLE_REQUESTS=true` in `.env` (default `false`; only `true` or
`false` is accepted) to print them on the console as well; Compose passes it
to the container through `env_file`. Running `python -m deploy.server` without
a `PETZ_LOG_DIR` therefore shows no successful or 404 request lines anywhere unless
this setting is `true`. The local development server `python -m server.shared.server`
has its own console logging and does not read these settings.

### Data and log folders

Compose keeps the server's data and logs in two host folders. `PETZ_DATA_DIR`
(default `./data`) is mounted at `/data`: reports under `reports/`, shared pets
under `rehoming/`, and the engine release cache under `engine-releases/`; the
server creates these sub-folders itself. `voice/` there holds the
[Voice Commands files](#voice-files), copied in by hand and only read by the server. `PETZ_LOGS_DIR` (default `./logs`) is
mounted at `/var/log/petz` and holds `server.log`. Relative paths are relative to
the folder that holds `compose.yaml`. Both folders must already exist and be
writable by container UID/GID 10001; Compose does not create them. On Linux,
from the folder that holds `compose.yaml`:

```sh
sudo install -d -o 10001 -g 10001 -m 0750 ./data ./logs
```

Use the default published image or set `PETZ_IMAGE` in `.env`, then run:

```sh
docker compose pull app
docker compose up --no-build -d --wait app
```

For the server layout `/opt/docker/reframed`, place `compose.yaml` and
`.env` there; `./data` and `./logs` are then `/opt/docker/reframed/data`
and `/opt/docker/reframed/logs`. To keep them elsewhere, set
`PETZ_DATA_DIR` and `PETZ_LOGS_DIR` in `.env` to absolute paths and prepare
those folders the same way. On Docker Desktop, grant Docker access to the host
folders and verify that the non-root app can write them; Linux ownership
commands do not replace Windows folder permissions.

The Compose project and its container are named `reframed`. A deployment that
ran under the former name `petz5reframed` keeps running beside a new start and
holds the host port, so stop it first (`docker compose -p petz5reframed down`,
which needs no compose file), then start this one. The data and log folders are
bind mounts, so nothing is copied unless the folders themselves moved (then move
them with their owner, UID/GID 10001). A proxy that reaches the app by its
container name on a shared Docker network forwards to `reframed:8081` instead
of `petz5reframed:8081`; one that forwards to the published host port is
unchanged.

#### A report gets HTTP 503

A crash or bug report answered with HTTP 503 could not be stored. In Compose the
reports directory is always `/data/reports`, whatever `PETZ_CRASH_REPORTS_DIR`
says in `.env`: `compose.yaml` sets it in `environment`, which wins over
`env_file`. It is the `reports` folder of the host's data folder (`PETZ_DATA_DIR`,
default `./data`), and the server, running as UID/GID 10001, must be able to
create and write it. The log names the directory and the reason
(`docker compose logs app`, or `server.log`):

```text
WARNING Crash report not stored in /data/reports: Permission denied
```

and a start with reporting enabled warns once when `/data/reports` does not exist
or may not be written (`WARNING Crash report folder /data/reports: ...`). On Linux,
from the folder that holds `compose.yaml`:

```sh
sudo install -d -o 10001 -g 10001 -m 0750 ./data ./data/reports
```

No restart is needed: the next report tries again. The other answers are not
storage faults: 404 means reporting is disabled (`PETZ_CRASH_REPORTS_ENABLED` was
not `true` when the container started), 429 means the rate limit, and an attempt
refused with 503 counts toward that limit, so a player who retries a failing send
gets 429 after the third attempt (see
[when a report is refused](deployment-settings.md#crash-report-collection)).

#### Moving from the named volumes of earlier versions

Earlier versions kept the same data in the named volumes `<project>_reports`
and `<project>_logs` (`petz5reframed_reports` and `petz5reframed_logs` with the
project name of those versions). The current `compose.yaml` no longer mounts them, so copy
their contents once, with the app stopped, and keep the volumes until the copy
is verified:

```sh
cd /opt/docker/reframed
docker compose -p petz5reframed down
docker volume ls --filter name=petz5reframed_
sudo install -d -o 10001 -g 10001 -m 0750 ./data ./logs
docker run --rm -v petz5reframed_reports:/from:ro -v "$PWD/data":/to alpine sh -c 'cp -a /from/. /to/'
docker run --rm -v petz5reframed_logs:/from:ro -v "$PWD/logs":/to alpine sh -c 'cp -a /from/. /to/'
sudo chown -R 10001:10001 ./data ./logs
docker compose up --no-build -d --wait app
```

After checking that reports, shared pets and `server.log` are in the new
folders, remove the old volumes with
`docker volume rm petz5reframed_reports petz5reframed_logs`. The engine release
cache needs no copy; the server rebuilds it.

Pets, photos, custom playscenes and settings remain in browser storage. Docker
volume backups do not back up those libraries. Players should use **File →
Back Up**. Changing scheme, hostname or port changes the browser storage
namespace; restore a backup at the new origin.

`docker compose down` and `docker compose down --volumes` leave the host
folders and their contents in place; delete those folders yourself only when
their contents are no longer needed. Neither deletes browser storage.

## Verification

```sh
python -m unittest deploy.test_server deploy.test_browser deploy.test_report_persistence -v
python -m deploy.smoke --url http://127.0.0.1:8000
```

Deployment tests cover route isolation, worker headers, trusted-proxy checks,
resource integrity, report bounds and browser-checker failure handling. Earlier
local backend and external-proxy checks verified real prepared resources and
WORKER/MAIN startup, 60 ordinary updates, Licence and zero-owner Close. They
used isolated Windows browser profiles, not Docker.

Versioned production loading passes local Edge and Firefox checks in both
MAIN and WORKER using the prepared runtime export and offline gzip files.
Each fresh profile completes cold startup, 200 ordinary updates, public Exit,
normal reload, another 200 updates and public Exit with zero native owners.
Warm reloads transfer no unchanged native packets or versioned engine files;
manifests still refresh. Source/resource hashes remain unchanged, and all owned
browser/server processes exit. No page errors or failed resource requests occur.

| Browser / runtime | Cold start | Warm reload | Warm packet / engine downloads |
| --- | ---: | ---: | ---: |
| Edge / WORKER | 24.34 s | 15.49 s | 0 / 0 |
| Firefox / WORKER | 32.17 s | 20.02 s | 0 / 0 |
| Edge / MAIN | 19.62 s | 11.88 s | 0 / 0 |
| Firefox / MAIN | 29.61 s | 18.44 s | 0 / 0 |

These are loopback observations, not public-network latency guarantees. The
Edge WORKER also completes two unpolled, worker-clock 30-second observations
after update 300: 600 updates each, or 19.999 and 19.991 updates/second, with
390 actors and normal speed throughout. The raw-module warm baseline records
20.000 updates/second with the same actor count. Neither code nor packet
requests occur during the observations. Shorter cold observations vary with
native actor activity and host load; this does not establish performance parity
for every room, pet population or device.

The compiler disables function-name preservation wrappers: a regression checks
identical nested-update/generator results and intended property writes without
adding per-update name registration. Twelve additional bitmap-rendering and
renderer-lifetime tests execute as bundled code with the shipped WASM kernels.
The configured source gates pass 209 Python tests (one Windows symlink-creation
permission skip) and 227 JavaScript tests. The release build and freshness check
also pass. These results are separate from Docker and hosted deployment.

Docker is not installed in the current development environment. Image builds,
GHCR publication, Linux volume permissions and the app-only container topology
must be verified by their Actions/deployment runs; they are not recorded as
executed locally. The private runtime workflow additionally checks approved
assets, report persistence and both browser runtimes. Your Nginx/TLS deployment
is a separate integration boundary; see [CI prerequisites](ci.md#approved-assets-deployment-check).
