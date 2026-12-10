"""Pinned speech engines for the off-by-default voice commands.

Two engines, chosen in Options > Voice Commands: Vosk (closed vocabulary,
the default when installed; see the second half of this file) and Moonshine
(transcription). Moonshine is Moonshine Voice for the Web
(@moonshine-ai/moonshine-wasm 0.1.5, MIT code) with the Moonshine Base English
model (MIT weights per the pinned LICENSE).
Base replaced Tiny after a fixture comparison. The files are
large, so they are downloaded at image build by tools/fetch-voice-engine.py and
verified by SHA-256; they are never committed. The server serves only the files
listed here, from resources/petz/voice/, and only when the download completed.

The Vosk files and the dictionary table are kept by the browser
(web/shared/browser-voice-engine-store.js): it downloads them once, checks each
against server/petz/voice_engine_files.py and loads the engine from its own copy.
The server offers them from one folder: PETZ_VOICE_ENGINE_DIR (Compose:
/data/voice, outside the image), else the checkout's resources/petz/voice.
"""
from __future__ import annotations

import base64
import gzip
import hashlib
import io
import os
import re
import tarfile
import urllib.request
import zipfile
from pathlib import Path

from server.shared.runtime_config import ENV_PATH, load_environment_values
from server.petz.voice_engine_files import VOICE_ENGINE_FILES

VOICE_ROOT = Path(__file__).resolve().parents[2] / "resources" / "petz" / "voice"
MOONSHINE_NOTICES = VOICE_ROOT / "notices" / "moonshine-third-party.txt"
MOONSHINE_NOTICES_SHA256 = "c112eb933a39db96f81768dd5bb27c83a459ee929f2051c28e6a5f79b36ba9bc"
MOONSHINE_LICENSE_FILES = ("LICENSE", "THIRD_PARTY_NOTICES.txt")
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
MOONSHINE_ROUTES = {f"/voice/{relative}": relative for relative in (
    *(f"engine/{name}" for name in ENGINE_FILES), *(f"model/{MODEL_NAME}/{name}" for name in MODEL_FILES))}


def voice_engine_file(root: Path, path: str) -> tuple[Path, str] | None:
    """Maps a served /voice/engine/ or /voice/model/ path to an allow-listed Moonshine file, or None."""
    relative = MOONSHINE_ROUTES.get(path)
    if relative is None:
        return None
    target = (root / relative).resolve()
    if not target.is_relative_to(root.resolve()):
        return None
    if not all((root / "engine" / name).is_file() for name in MOONSHINE_LICENSE_FILES):
        return None
    return (target, CONTENT_TYPES[Path(relative).suffix]) if target.is_file() else None


def voice_engine_available(root: Path = VOICE_ROOT) -> bool:
    return all((root / "engine" / name).is_file() for name in (*ENGINE_FILES, *MOONSHINE_LICENSE_FILES)) and all(
        (root / "model" / MODEL_NAME / name).is_file() for name in MODEL_FILES)


def _download(url: str) -> bytes:
    request = urllib.request.Request(url, headers={"User-Agent": "PetzReframed-fetch-voice-engine"})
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
    notices = _verified(MOONSHINE_NOTICES.read_bytes(), MOONSHINE_NOTICES_SHA256, "Moonshine third-party notices")
    package = _verified(download(PACKAGE["url"]), PACKAGE["sha256"], PACKAGE["url"])
    with tarfile.open(fileobj=io.BytesIO(package), mode="r:gz") as archive:
        for name in ENGINE_FILES:
            member = archive.getmember(f"package/dist/{name}")
            if not member.isfile():
                raise ValueError(f"{name} is not a regular file in the package")
            _write(root / "engine" / name, archive.extractfile(member).read())
    _write(root / "engine" / "LICENSE", _verified(download(LICENSE["url"]), LICENSE["sha256"], "LICENSE"))
    _write(root / "engine" / "THIRD_PARTY_NOTICES.txt", notices)
    log(f"{PACKAGE['name']} {PACKAGE['version']} -> {root / 'engine'}")
    for name, (digest, size) in MODEL_FILES.items():
        target = root / "model" / MODEL_NAME / name
        if target.is_file() and target.stat().st_size == size and hashlib.sha256(target.read_bytes()).hexdigest() == digest:
            continue
        _write(target, _verified(download(MODEL_BASE + name), digest, name))
        log(f"model {name} ({size} bytes)")


# Vosk: vosk-browser 0.0.8 (Apache-2.0; npm, gitHead below), a
# single-threaded WebAssembly build of the Vosk
# API with Kaldi, OpenFst, CLAPACK, zlib and libarchive (all permissive; see
# its NOTICE), and vosk-model-small-en-us-0.15 (Apache 2.0 per
# https://alphacephei.com/vosk/models). The package hides the Emscripten module
# in a base64 worker script that persists models in IndexedDB; the fetch keeps
# only the module (LoadVosk) as an ES module, verified by its own SHA-256, and
# the recognizer worker loads the model into memory itself.
VOSK_PACKAGE = {
    "name": "vosk-browser",
    "version": "0.0.8",
    "url": "https://registry.npmjs.org/vosk-browser/-/vosk-browser-0.0.8.tgz",
    "sha256": "fd16fc7e64c935d7a79cf07c8f67d84232b6485376a59144af8a234979a9a4b4",
    "integrity": "sha512-df9MuChirUGKxP/+4k8tBV6hJOic8IRdJXv64+ET0Ue5CddOzLZINiHOWCka765gBzHJWNtQKgaYakS0FXZIJA==",
    "gitHead": "adf09505c686e1be31dd3bcf1e1ab7604c27b4b9",
}
VOSK_LICENSE_FILES = {
    "COPYING": ("https://raw.githubusercontent.com/ccoreilly/vosk-browser/adf09505c686e1be31dd3bcf1e1ab7604c27b4b9/COPYING",
                "bb618af833c817ab01c1564bd3ec75ba4b4f9cf30910a4a2168e30a674ee8cc6"),
    "NOTICE": ("https://raw.githubusercontent.com/ccoreilly/vosk-browser/adf09505c686e1be31dd3bcf1e1ab7604c27b4b9/NOTICE",
               "31dac6be41950e1c649686f51a1fe1b47c9cdcd993def80bd104f85df2badd5c"),
}
VOSK_ENGINE = ("vosk-engine.mjs", "568ada4a2a7db0bf2ab8608c8657ec22871a604bcc25c1c15108f67aa2dc55ab")
VOSK_MODEL_NAME = "vosk-model-small-en-us-0.15"
VOSK_MODEL = {"url": "https://alphacephei.com/vosk/models/vosk-model-small-en-us-0.15.zip",
              "sha256": "30f26242c4eb449f948e42cb302dd7a686cb29a3423a8367f99ff41780942498"}
# Files of the model archive the recognizer reads, with their sizes.
VOSK_MODEL_FILES = {"am/final.mdl": 15962575, "graph/disambig_tid.int": 102, "graph/HCLr.fst": 22416994, "graph/Gr.fst": 24013795,
                    "graph/phones/word_boundary.int": 1761, "conf/model.conf": 290, "conf/mfcc.conf": 131, "ivector/splice.conf": 35,
                    "ivector/final.dubm": 168048, "ivector/global_cmvn.stats": 1080, "ivector/final.ie": 8288887,
                    "ivector/online_cmvn.conf": 95, "ivector/final.mat": 44975, "README": 199}


# The files a browser keeps for Voice Commands: the Vosk engine module, the model files and the dictionary
# table, each by its path under the voice folder, its size and its SHA-256 (server/petz/voice_engine_files.py, which
# tools/petz/voice_engine_manifest.py writes from the tracked resources/petz/voice). The server answers /voice/vosk/ and /voice/dictionary/ only for
# its rows; the browser keeps a downloaded file only when it is a row's bytes (the server does not hash them).
KEPT_ROUTES = ("/voice/vosk/", "/voice/dictionary/")
VOICE_ENGINE_DIR_KEYS = ("PETZ_VOICE_ENGINE_DIR",)


def load_voice_engine_dir(path=ENV_PATH, environ=None) -> Path | None:
    """PETZ_VOICE_ENGINE_DIR: the folder the kept voice files are served from; None when unset or empty."""
    value = load_environment_values(VOICE_ENGINE_DIR_KEYS, path, environ).get("PETZ_VOICE_ENGINE_DIR", "").strip()
    return Path(value) if value else None


def kept_file_names() -> list[str]:
    """The paths the list has to name, from the pins of this file."""
    model = f"vosk/model/{VOSK_MODEL_NAME}/"
    return [f"vosk/engine/{VOSK_ENGINE[0]}", *(model + name for name in VOSK_MODEL_FILES), f"dictionary/{DICTIONARY_TABLE}"]


def kept_licence_files() -> list[str]:
    """Licence files that lie beside the kept files and are never served."""
    return [*(f"vosk/engine/{name}" for name in VOSK_LICENSE_FILES), "vosk/model/LICENSE.txt", "dictionary/LICENSE"]


def kept_files() -> dict[str, tuple[int, str]]:
    """{path: (size, SHA-256)} of the list (server/petz/voice_engine_files.py)."""
    return {name: (size, digest) for name, size, digest in VOICE_ENGINE_FILES}


def kept_voice_file(root: Path | None, path: str) -> tuple[Path, str] | None:
    """Maps a served /voice/vosk/ or /voice/dictionary/ path to a kept file of root, or None: a listed file of the
    listed size that can be read and is no symlink, with its licence files beside it."""
    if root is None or not path.startswith(KEPT_ROUTES):
        return None
    item = next(((name, row) for name, row in kept_files().items() if path == '/voice/' + name), None)
    if item is None:
        return None
    name, row = item
    licences = ["dictionary/LICENSE"] if name.startswith("dictionary/") else [f"vosk/engine/{licence}" for licence in VOSK_LICENSE_FILES]
    target = root / name
    try:
        if target.is_symlink():
            return None
        target = target.resolve()
        if (not target.is_relative_to(root.resolve()) or not target.is_file()
                or target.stat().st_size != row[0] or not os.access(target, os.R_OK)
                or not all((root / licence).is_file() for licence in licences)):
            return None
    except (OSError, RuntimeError):
        return None
    kind = "text/javascript; charset=utf-8" if name.endswith(".mjs") else "application/gzip" if name.endswith(".gz") else "application/octet-stream"
    return target, kind


def kept_voice_rows(root: Path | None, prefix: str) -> list[dict]:
    """The list's rows under prefix that root offers, as the browser gets them."""
    return [{"path": name, "size": size, "sha256": digest} for name, (size, digest) in kept_files().items()
            if name.startswith(prefix) and kept_voice_file(root, "/voice/" + name) is not None]


def vosk_engine_available(root: Path | None = VOICE_ROOT) -> bool:
    return all(kept_voice_file(root, "/voice/" + name) is not None for name in kept_files() if name.startswith("vosk/"))


def vosk_engine_module(package: bytes) -> bytes:
    """The Emscripten module (LoadVosk) of vosk-browser's embedded worker, as an ES module."""
    with tarfile.open(fileobj=io.BytesIO(package), mode="r:gz") as archive:
        source = archive.extractfile("package/dist/vosk.js").read().decode("utf-8")
    worker = base64.b64decode(re.search(r"createBase64WorkerFactory\('([A-Za-z0-9+/=]+)'", source).group(1)).decode("utf-8")
    worker = worker[worker.index("\n", 10) + 1:]
    start, end = worker.index("var LoadVosk = (function() {"), worker.index("module.exports = LoadVosk;")
    code = worker[start:worker.rindex("\n", 0, end) + 1]
    return ("// Extracted by tools/petz/fetch_voice_engine.py from vosk-browser 0.0.8 dist/vosk.js\n"
            "// (Apache-2.0; see COPYING and NOTICE): the Emscripten module of its worker.\n"
            + code + "export default LoadVosk;\n").encode("utf-8")


def fetch_vosk_engine(root: Path = VOICE_ROOT, download=_download, log=print) -> None:
    """Downloads and verifies the pinned Vosk engine and model; nothing unverified is kept."""
    package = _verified(download(VOSK_PACKAGE["url"]), VOSK_PACKAGE["sha256"], VOSK_PACKAGE["url"])
    engine = _verified(vosk_engine_module(package), VOSK_ENGINE[1], VOSK_ENGINE[0])
    licenses = {name: _verified(download(url), digest, name) for name, (url, digest) in VOSK_LICENSE_FILES.items()}
    archive = _verified(download(VOSK_MODEL["url"]), VOSK_MODEL["sha256"], VOSK_MODEL["url"])
    with zipfile.ZipFile(io.BytesIO(archive)) as model:
        files = {name: model.read(f"{VOSK_MODEL_NAME}/{name}") for name in VOSK_MODEL_FILES}
    for name, size in VOSK_MODEL_FILES.items():
        if len(files[name]) != size:
            raise ValueError(f"{name}: {len(files[name])} bytes, expected {size}")
    for name, body in files.items():
        _write(root / "vosk" / "model" / VOSK_MODEL_NAME / name, body)
    _write(root / "vosk" / "engine" / VOSK_ENGINE[0], engine)
    for name, body in licenses.items():
        _write(root / "vosk" / "engine" / name, body)
    log(f"{VOSK_PACKAGE['name']} {VOSK_PACKAGE['version']} and {VOSK_MODEL_NAME} -> {root / 'vosk'}")


def voice_engines(root: Path = VOICE_ROOT, kept_root: Path | None = VOICE_ROOT) -> dict:
    """The /api/voice-engine answer: the Moonshine fields the page first used, and both engines. root holds the
    Moonshine files and kept_root the kept ones; store lists what the browser keeps for an engine (the dictionary
    table with either, when the folder has it)."""
    dictionary, vosk = kept_voice_rows(kept_root, "dictionary/"), vosk_engine_available(kept_root)
    moonshine = {"available": voice_engine_available(root), "engine": f"{PACKAGE['name']} {PACKAGE['version']}", "model": MODEL_NAME,
                 "store": dictionary}
    return {**moonshine, "engines": {
        "vosk": {"available": vosk, "engine": f"{VOSK_PACKAGE['name']} {VOSK_PACKAGE['version']}",
                 "model": VOSK_MODEL_NAME, "files": list(VOSK_MODEL_FILES),
                 "store": [*kept_voice_rows(kept_root, "vosk/"), *dictionary] if vosk else []},
        "moonshine": moonshine}}


# The CMU Pronouncing Dictionary: cmudict.dict and its
# LICENSE (BSD-2-Clause style, Copyright (C) 1993-2015 Carnegie Mellon
# University) from github.com/cmusphinx/cmudict at the commit below. The fetch
# turns it into the matcher's compact table (browser-voice-matcher.js,
# parseVoiceDictionary): words of letters only (apostrophes dropped), first
# pronunciation, sounds in the matcher's alphabet, stress dropped except that
# unstressed AH is "@", sorted and front-coded, gzip-compressed.
DICTIONARY_COMMIT = "74790861f652b15e4ac49015a90074ad62a27690"
DICTIONARY_FILES = {
    "cmudict.dict": "81917843c7f44ce2b094ac63873c2c7a4cf802040792c455ba3ca406891c3d22",
    "LICENSE": "bd4ce8e44170a5f9f481310ca85c51de3c4f851a65e679b40e603b143bd3542a",
}
DICTIONARY_TABLE = "cmudict-sounds.txt.gz"
DICTIONARY_SOUNDS = {
    "AA": "A", "AE": "a", "AH": "U", "AO": "O", "AW": "2", "AY": "1", "EH": "E", "ER": "3", "EY": "e", "IH": "I",
    "IY": "i", "OW": "o", "OY": "4", "UH": "5", "UW": "u", "B": "B", "CH": "C", "D": "D", "DH": "8", "F": "F",
    "G": "G", "HH": "H", "JH": "J", "K": "K", "L": "L", "M": "M", "N": "N", "NG": "q", "P": "P", "R": "R",
    "S": "S", "SH": "X", "T": "T", "TH": "0", "V": "V", "W": "W", "Y": "Y", "Z": "Z", "ZH": "7",
}


def voice_dictionary_table(source: bytes) -> bytes:
    """The compact, gzip-compressed sound table of cmudict.dict."""
    words: dict[str, str] = {}
    entries = [line.split("#", 1)[0].split() for line in source.decode("utf-8").splitlines()]
    # Words spelled without an apostrophe first: "is" is not "i's".
    for fields in sorted((f for f in entries if len(f) > 1), key=lambda f: "'" in f[0]):
        word = re.sub(r"\(\d+\)$", "", fields[0]).replace("'", "")
        if re.fullmatch("[a-z]+", word) and word not in words:
            words[word] = "".join("@" if p == "AH0" else DICTIONARY_SOUNDS[p.rstrip("012")] for p in fields[1:])
    lines, previous = [], ""
    for word in sorted(words):
        shared = 0
        while shared < min(9, len(word) - 1, len(previous)) and word[shared] == previous[shared]:
            shared += 1
        lines.append(f"{shared}{word[shared:]} {words[word]}")
        previous = word
    return gzip.compress(("\n".join(lines) + "\n").encode("ascii"), compresslevel=9, mtime=0)


def fetch_voice_dictionary(root: Path = VOICE_ROOT, download=_download, log=print) -> None:
    """Downloads and verifies the pinned dictionary and writes its compact table."""
    base = f"https://raw.githubusercontent.com/cmusphinx/cmudict/{DICTIONARY_COMMIT}/"
    files = {name: _verified(download(base + name), digest, name) for name, digest in DICTIONARY_FILES.items()}
    _write(root / "dictionary" / DICTIONARY_TABLE, voice_dictionary_table(files["cmudict.dict"]))
    _write(root / "dictionary" / "LICENSE", files["LICENSE"])
    log(f"cmudict {DICTIONARY_COMMIT[:12]} -> {root / 'dictionary'}")
