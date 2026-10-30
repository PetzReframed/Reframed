"""Pinned speech engine for the off-by-default voice commands.

Moonshine Voice for the Web (@moonshine-ai/moonshine-wasm 0.1.5, MIT code) and
the Moonshine Base English model (MIT weights per the pinned LICENSE),
checked 2026-10-30. Base replaced Tiny after a fixture comparison (owner
decision 2026-10-30; local/voice/voice-followup-report.md). The files are
large, so they are downloaded at image build by tools/fetch-voice-engine.py and
verified by SHA-256; they are never committed. The server serves only the files
listed here, from assets/voice/, and only when the download completed.
"""
from __future__ import annotations

import hashlib
import io
import tarfile
import urllib.request
from pathlib import Path

VOICE_ROOT = Path(__file__).resolve().parent.parent / "assets" / "voice"
PACKAGE = {
    "name": "@moonshine-ai/moonshine-wasm",
    "version": "0.1.5",
    "url": "https://registry.npmjs.org/@moonshine-ai/moonshine-wasm/-/moonshine-wasm-0.1.5.tgz",
    "sha256": "502f257a2b2a05ff28c815d5c74ffd0e9a341b0c214c6eabb11b428c7b895552",
    "integrity": "sha512-b90GVFkbuQQthW8wZFU/dvJpnnsISHSSxs/p6Xv/NMfaHotLhRp0e9Risy5/np6QSF3SFust3jGE3Uj2LdecmQ==",
    "gitHead": "234f60faa0eb388b01cdf7e60aca232af37aefda",
}
LICENSE = {
    "url": f"https://raw.githubusercontent.com/moonshine-ai/moonshine/{PACKAGE['gitHead']}/LICENSE",
    "sha256": "fa7d1174dd8af6a7cd280be20b80d10095ed4c19b5b20b61a7715c3ad790dc5f",
}
# Runtime modules of the transcriber path (transcriber.js and its imports) and
# the Emscripten module with its pthread worker script.
ENGINE_FILES = ("index.js", "agent-flow.js", "asset-downloader.js", "embedding-model.js", "enums.js", "errors.js",
                "events.js", "grapheme-to-phonemizer.js", "intent-recognizer.js", "mic-transcriber.js",
                "microphone-transcriber.js", "module.js", "stream.js", "stt-worker-host.js", "stt-worker-protocol.js",
                "stt-worker.js", "text-to-speech.js", "transcriber.js", "tts-worker-host.js", "tts-worker-protocol.js",
                "tts-worker.js", "types.js", "voice-clone.js", "moonshine.mjs", "moonshine.wasm")
MODEL_NAME = "base-en"
MODEL_BASE = "https://download.moonshine.ai/model/base-en/quantized/base-en/"
MODEL_FILES = {
    "encoder_model.ort": ("7c66495948d0d08ec1af454cd4b5514862ae6511e94712a60e6d83eaec8dc8cf", 31326816),
    "decoder_model_merged.ort": ("d9d7b333af34bc552580576ddcf248a1c6c839e0d3b43b09afb9376ed009899d", 109424400),
    "tokenizer.bin": ("6884b35fd6377d4c4d32336a0bc152f36b64d1e45b6503683cdc238250a8472d", 249974),
}
CONTENT_TYPES = {".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8",
                 ".wasm": "application/wasm", ".ort": "application/octet-stream", ".bin": "application/octet-stream"}


def voice_engine_file(root: Path, path: str) -> tuple[Path, str] | None:
    """Maps a served /voice/... path to an allow-listed file, or None."""
    parts = path.split("/")
    if len(parts) == 4 and parts[:3] == ["", "voice", "engine"] and parts[3] in ENGINE_FILES:
        target = root / "engine" / parts[3]
    elif len(parts) == 5 and parts[:4] == ["", "voice", "model", MODEL_NAME] and parts[4] in MODEL_FILES:
        target = root / "model" / MODEL_NAME / parts[4]
    else:
        return None
    if not (root / "engine" / "LICENSE").is_file():
        return None
    return (target, CONTENT_TYPES[target.suffix]) if target.is_file() else None


def voice_engine_available(root: Path = VOICE_ROOT) -> bool:
    return all((root / "engine" / name).is_file() for name in (*ENGINE_FILES, "LICENSE")) and all(
        (root / "model" / MODEL_NAME / name).is_file() for name in MODEL_FILES)


def _download(url: str) -> bytes:
    request = urllib.request.Request(url, headers={"User-Agent": "Petz5Reframed-fetch-voice-engine"})
    with urllib.request.urlopen(request, timeout=600) as response:  # noqa: S310 - pinned https URLs
        return response.read()


def _verified(data: bytes, digest: str, label: str) -> bytes:
    actual = hashlib.sha256(data).hexdigest()
    if actual != digest:
        raise ValueError(f"{label}: SHA-256 {actual} does not match the pinned {digest}")
    return data


def _write(path: Path, data: bytes) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    temporary = path.with_name(path.name + ".part")
    temporary.write_bytes(data)
    temporary.replace(path)


def fetch_voice_engine(root: Path = VOICE_ROOT, download=_download, log=print) -> None:
    """Downloads and verifies every pinned file; files already verified are kept."""
    package = _verified(download(PACKAGE["url"]), PACKAGE["sha256"], PACKAGE["url"])
    with tarfile.open(fileobj=io.BytesIO(package), mode="r:gz") as archive:
        for name in ENGINE_FILES:
            member = archive.getmember(f"package/dist/{name}")
            if not member.isfile():
                raise ValueError(f"{name} is not a regular file in the package")
            _write(root / "engine" / name, archive.extractfile(member).read())
    _write(root / "engine" / "LICENSE", _verified(download(LICENSE["url"]), LICENSE["sha256"], "LICENSE"))
    log(f"{PACKAGE['name']} {PACKAGE['version']} -> {root / 'engine'}")
    for name, (digest, size) in MODEL_FILES.items():
        target = root / "model" / MODEL_NAME / name
        if target.is_file() and target.stat().st_size == size and hashlib.sha256(target.read_bytes()).hexdigest() == digest:
            continue
        _write(target, _verified(download(MODEL_BASE + name), digest, name))
        log(f"model {name} ({size} bytes)")
