# syntax=docker/dockerfile:1
FROM node:22-bookworm-slim AS kernels
WORKDIR /build
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts
COPY wasm/ wasm/
COPY tools/verify-native-wasm.cjs tools/verify-native-wasm.cjs
COPY web/native-wasm-kernels.wasm web/native-wasm-kernels-scalar.wasm web/
RUN npm run verify:wasm

FROM python:3.12-slim-bookworm AS runtime
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 PYTHONPATH=/app
WORKDIR /app
RUN groupadd --gid 10001 petz && useradd --uid 10001 --gid petz --no-create-home petz \
    && mkdir -p /data/reports /app/assets /var/log/petz && chown -R petz:petz /data /var/log/petz
COPY petz/ petz/
COPY web/ web/
COPY deploy/server.py deploy/healthcheck.py deploy/
COPY LICENSE ./
COPY --from=kernels /build/web/*.wasm web/
USER 10001:10001
EXPOSE 8081
HEALTHCHECK --interval=30s --timeout=5s --start-period=120s --retries=3 \
    CMD ["python", "-m", "deploy.healthcheck"]
CMD ["python", "-m", "deploy.server", "--assets-dir", "/app/assets", "--bind", "0.0.0.0", "--port", "8081"]
