# syntax=docker/dockerfile:1
FROM node:26-bookworm-slim AS node-tools
WORKDIR /build

FROM node-tools AS web-build
# Node links against libatomic, absent from the Python base. Dereference
# Debian's versioned library here so the runtime gets the actual binary.
RUN cp -L /usr/lib/*-linux-gnu/libatomic.so.1 /build/libatomic.so.1
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts
COPY wasm/ wasm/
COPY web/petz/native-wasm-kernels.wasm web/petz/native-wasm-kernels-scalar.wasm web/petz/
COPY tools/petz/verify-native-wasm.cjs tools/petz/
RUN npm run verify:wasm
COPY web/ web/
COPY tools/shared/build_web_release.mjs tools/shared/http_brotli.mjs tools/shared/
ARG PETZ_BUILD_COMMIT
RUN npm run build:web -- --out /build/web-release
# The lobby runs outside the versioned engine and needs the Local Files readers as one browser module.
RUN ./node_modules/.bin/esbuild web/online/upload.js --bundle --format=esm --platform=browser \
    --target=es2022 --external:node:fs/promises --outfile=/build/online/upload.js
# Brotli comes from Node (Python has none): made and decoded back here, listed by the compression stage.
RUN node tools/shared/http_brotli.mjs --root /build/web-release --out /build/web-brotli

# The opt-in Babyz house uses the engine build's locked MIDI tools on the CI host.
FROM scratch AS record-tools
COPY --from=web-build /build/node_modules/spessasynth_core/ /spessasynth_core/
COPY --from=web-build /build/node_modules/stb-vorbis/ /stb-vorbis/
COPY --from=web-build /build/node_modules/fflate/ /fflate/

FROM python:3.15-slim-bookworm AS web-compression
WORKDIR /build
COPY tools/shared/prepare_http_compression.py tools/shared/prepare_http_compression.py
COPY --from=web-build /build/web-release/ web-release/
COPY --from=web-build /build/web-brotli/ web-brotli/
RUN python tools/shared/prepare_http_compression.py --kind engine --root /build/web-release --out /build/web-compression --brotli /build/web-brotli

FROM python:3.15-slim-bookworm AS runtime
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 PYTHONPATH=/app
WORKDIR /app
RUN groupadd --gid 10001 petz && useradd --uid 10001 --gid petz --no-create-home petz \
    && mkdir -p /data/reports /app/assets /var/log/petz && chown -R petz:petz /data /var/log/petz
COPY --from=node-tools /usr/local/bin/node /usr/local/bin/node
COPY --from=web-build /build/libatomic.so.1 /usr/lib/libatomic.so.1
COPY server/ server/
COPY web/ web/
COPY --from=web-build /build/online/upload.js web/online/upload.js
COPY tools/petz/online/render.mjs tools/petz/online/room.mjs tools/petz/online/
COPY tools/petz/pet_picture/attachments.mjs tools/petz/pet_picture/bundle.mjs tools/petz/pet_picture/canvas.mjs \
    tools/petz/pet_picture/gif.mjs tools/petz/pet_picture/render.mjs tools/petz/pet_picture/set.mjs tools/petz/pet_picture/
COPY deploy/server.py deploy/healthcheck.py deploy/compression.py deploy/web_releases.py deploy/
COPY LICENSE ./
COPY --from=web-build /build/web/petz/*.wasm web/petz/
COPY --from=web-build /build/web-release/ web-release/
COPY --from=web-compression /build/web-compression/ web-compression/
USER 10001:10001
# Check the renderer and generated files with the serving user's permissions.
RUN node --input-type=module -e "await import('/app/tools/petz/online/render.mjs')" && node --check tools/petz/online/room.mjs
RUN python -c "from pathlib import Path; from deploy.web_releases import WebReleases; from deploy.compression import CompressionIndex; WebReleases(Path('/app/web-release')); CompressionIndex(Path('/app/web-release'), Path('/app/web-compression'), 'engine')"
EXPOSE 8081
HEALTHCHECK --interval=30s --timeout=5s --start-period=120s --retries=3 \
    CMD ["python", "-m", "deploy.healthcheck"]
CMD ["python", "-m", "deploy.server", "--assets-dir", "/app/assets", "--web-release-dir", "/app/web-release", "--engine-compression-dir", "/app/web-compression", "--release-cache-dir", "/data/engine-releases", "--bind", "0.0.0.0", "--port", "8081"]

# The rehoming bot's pet picture renderer (tools/petz/pet_picture/service.mjs, docs petz/interface/pet-picture-renderer.md):
# Node and the browser modules it draws with, no game asset. It fetches the breeds from a running game server's bundle
# (BUNDLE_URL), reads the rehoming store (REHOMING_DIR) and writes only PICTURES_DIR and its cache folder, so its root
# can be read-only. game-container.yml checks that it holds no game file and publishes it as a package of its own,
# beside the game image. It starts from the Node image itself, not from the build stages: nothing of theirs, not even
# an empty /build, is in it. /pictures and /cache belong to the user, so that a named volume mounted at either starts
# writable by it.
FROM node:26-bookworm-slim AS pet-picture
ENV REHOMING_DIR=/rehoming PICTURES_DIR=/pictures
# Create /app with the other directories so WORKDIR needs no separate directory layer.
RUN groupadd --gid 10001 petz && useradd --uid 10001 --gid petz --no-create-home petz \
    && mkdir -p /app /pictures /cache && chown petz:petz /pictures /cache && chmod 0755 /pictures /cache
WORKDIR /app
COPY web/ web/
COPY tools/petz/pet_picture/ tools/petz/pet_picture/
USER 10001:10001
# Every module the service, its child and the command-line tool import loads, as the user that runs them.
RUN node --input-type=module -e "for (const name of ['service', 'child', 'sheet']) await import('/app/tools/petz/pet_picture/' + name + '.mjs');"
CMD ["node", "tools/petz/pet_picture/main.mjs", "serve"]

# The server (Python) cannot decode brotli: Node decodes every prepared brotli file of the supplied context and
# compares it with its raw file before the image may contain it.
FROM node-tools AS asset-brotli-check
WORKDIR /check
COPY tools/shared/http_brotli.mjs tools/shared/
RUN --mount=type=bind,from=runtime_assets,source=/assets,target=/check/assets \
    --mount=type=bind,from=runtime_assets,source=/http-compression,target=/check/http-compression \
    node tools/shared/http_brotli.mjs --root /check/assets/native-application --out /check/http-compression --verify \
    && node tools/shared/http_brotli.mjs --root /check/assets/help --out /check/http-compression/help --verify \
    && node tools/shared/http_brotli.mjs --root /check/assets/backyard-ants --out /check/http-compression/backyard-ants --verify \
    && if [ -d /check/http-compression/oddballz ]; then node tools/shared/http_brotli.mjs --root /check/assets/oddballz/bundle --out /check/http-compression/oddballz --verify; fi \
    && if [ -f /check/assets/babyz/index.html ]; then node tools/shared/http_brotli.mjs --root /check/assets/babyz --out /check/http-compression/babyz --verify; fi \
    && if [ -d /check/assets/babyz/bundle ]; then node tools/shared/http_brotli.mjs --root /check/assets/babyz/bundle --out /check/http-compression/babyz-bundle --verify; fi \
    && echo verified > /check/brotli-verified

# Prepared original resources enter only through an explicitly supplied context.
FROM runtime AS ready
COPY --link --from=runtime_assets /assets/ /app/assets/
COPY --link --from=runtime_assets /http-compression/ /app/asset-compression/
COPY --from=asset-brotli-check /check/brotli-verified /app/asset-compression-brotli-verified
RUN python -c "from pathlib import Path; from server.petz.runtime_assets import load_runtime_assets; from deploy.compression import CompressionIndex; load_runtime_assets(Path('/app/assets')); CompressionIndex(Path('/app/assets/native-application'), Path('/app/asset-compression'), 'bundle'); CompressionIndex(Path('/app/assets/help'), Path('/app/asset-compression/help'), 'help'); CompressionIndex(Path('/app/assets/backyard-ants'), Path('/app/asset-compression/backyard-ants'), 'ant-model'); odd=Path('/app/asset-compression/oddballz'); CompressionIndex(Path('/app/assets/oddballz/bundle'), odd, 'oddballz') if odd.exists() else None"
RUN python -c "from pathlib import Path; from deploy.compression import CompressionIndex; house=Path('/app/assets/babyz'); CompressionIndex(house, Path('/app/asset-compression/babyz'), 'babyz') if (house / 'index.html').is_file() else None; bundle=Path('/app/assets/babyz/bundle'); CompressionIndex(bundle, Path('/app/asset-compression/babyz-bundle'), 'babyz-bundle') if bundle.is_dir() else None"
CMD ["python", "-m", "deploy.server", "--assets-dir", "/app/assets", "--web-release-dir", "/app/web-release", "--engine-compression-dir", "/app/web-compression", "--release-cache-dir", "/data/engine-releases", "--asset-compression-dir", "/app/asset-compression", "--bind", "0.0.0.0", "--port", "8081"]

# The published game includes its validated runtime assets.
FROM ready AS default
