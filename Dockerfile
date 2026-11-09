# syntax=docker/dockerfile:1
FROM node:22-bookworm-slim AS web-build
WORKDIR /build
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts
COPY wasm/ wasm/
COPY web/ web/
COPY tools/verify-native-wasm.cjs tools/build_web_release.mjs tools/
RUN npm run verify:wasm
RUN npm run build:web -- --out /build/web-release

FROM python:3.12-slim-bookworm AS web-compression
WORKDIR /build
COPY tools/prepare_http_compression.py tools/prepare_http_compression.py
COPY --from=web-build /build/web-release/ web-release/
RUN python tools/prepare_http_compression.py --kind engine --root /build/web-release --out /build/web-compression

FROM python:3.12-slim-bookworm AS runtime
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 PYTHONPATH=/app
WORKDIR /app
RUN groupadd --gid 10001 petz && useradd --uid 10001 --gid petz --no-create-home petz \
    && mkdir -p /data/reports /app/assets /var/log/petz && chown -R petz:petz /data /var/log/petz
COPY petz/ petz/
COPY web/ web/
COPY deploy/server.py deploy/healthcheck.py deploy/compression.py deploy/web_releases.py deploy/
COPY LICENSE ./
COPY --from=web-build /build/web/*.wasm web/
COPY --from=web-build /build/web-release/ web-release/
COPY --from=web-compression /build/web-compression/ web-compression/
USER 10001:10001
# Verify generated files as the serving user, not the root build user.
RUN python -c "from pathlib import Path; from deploy.web_releases import WebReleases; from deploy.compression import CompressionIndex; WebReleases(Path('/app/web-release')); CompressionIndex(Path('/app/web-release'), Path('/app/web-compression'), 'engine')"
EXPOSE 8081
HEALTHCHECK --interval=30s --timeout=5s --start-period=120s --retries=3 \
    CMD ["python", "-m", "deploy.healthcheck"]
CMD ["python", "-m", "deploy.server", "--assets-dir", "/app/assets", "--web-release-dir", "/app/web-release", "--engine-compression-dir", "/app/web-compression", "--release-cache-dir", "/data/engine-releases", "--bind", "0.0.0.0", "--port", "8081"]

# Prepared original resources enter only through an explicitly supplied context.
FROM runtime AS ready
COPY --link --from=runtime_assets /assets/ /app/assets/
COPY --link --from=runtime_assets /http-compression/ /app/asset-compression/
RUN python -c "from pathlib import Path; from petz.runtime_assets import load_runtime_assets; from deploy.compression import CompressionIndex; load_runtime_assets(Path('/app/assets')); CompressionIndex(Path('/app/assets/native-application'), Path('/app/asset-compression'), 'bundle')"
CMD ["python", "-m", "deploy.server", "--assets-dir", "/app/assets", "--web-release-dir", "/app/web-release", "--engine-compression-dir", "/app/web-compression", "--release-cache-dir", "/data/engine-releases", "--asset-compression-dir", "/app/asset-compression", "--bind", "0.0.0.0", "--port", "8081"]

# The published game includes its validated runtime assets.
FROM ready AS default
