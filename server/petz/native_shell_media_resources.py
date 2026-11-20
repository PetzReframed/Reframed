"""Verified application shell_media resources, imported as data without executable code."""

from base64 import b64encode
from hashlib import sha256

from server.petz.assets import AssetError, AssetStore
from server.petz.cursor import ORIGINAL_SHA256

SHELL_MEDIA_BUNDLE_FILE = "shell-media-resources.bin"
_HEADER = b"P5SHELLMEDIA\x01" + bytes.fromhex(ORIGINAL_SHA256)
_SOURCES = (
    ("2", "504", 4481240, 234, "10f4fda40794eaf4e38e1ece70b9ba88c3eeba915215fe898eaf6450dcc886aa", "504"),
    ("2", "505", 4481480, 234, "01be5fad7502e42dd3fe0265bc027a9f647da6c74d428276df0e683ccf333872", "505"),
    ("2", "506", 4481720, 234, "9a09e6274683d53b3341f4248d17b5de847b5df063a720c976e054d464466ade", "506"),
)


def decode_shell_media_resources(data: bytes) -> tuple[bytes, ...]:
    if not data.startswith(_HEADER) or len(data) != len(_HEADER) + sum(source[3] for source in _SOURCES):
        raise AssetError("Invalid application shell_media bundle header, provenance or length")
    offset = len(_HEADER)
    resources = []
    for kind, name, _, size, checksum, _ in _SOURCES:
        payload = data[offset:offset + size]
        if sha256(payload).hexdigest() != checksum:
            raise AssetError(f"Application shell_media resource checksum mismatch: {kind}/{name}")
        resources.append(payload)
        offset += size
    return tuple(resources)


def extract_shell_media_resources(assets: AssetStore) -> bytes:
    pe = assets.pe(assets.root / "Petz 5.exe")
    if sha256(pe.data).hexdigest() != ORIGINAL_SHA256:
        raise AssetError("Application shell_media extraction requires the verified original executable")
    resources = []
    for kind, name, offset, size, _, _ in _SOURCES:
        matches = [r for r in pe.resources if (r.kind, r.name, r.language) == (kind, name, "1033")]
        if len(matches) != 1 or (matches[0].offset, matches[0].size) != (offset, size):
            raise AssetError(f"Application shell_media resource identity mismatch: {kind}/{name}")
        resources.append(pe.data[offset:offset + size])
    bundle = _HEADER + b"".join(resources)
    decode_shell_media_resources(bundle)
    return bundle


def native_shell_media_sources(assets: AssetStore) -> dict:
    path = assets.root / SHELL_MEDIA_BUNDLE_FILE
    if path.is_file():
        data = path.read_bytes()
    elif (assets.root / "Petz 5.exe").is_file():
        data = extract_shell_media_resources(assets)
    else:
        raise AssetError("Application shell_media resources are missing; run the asset importer with --shell-media-only")
    payloads = decode_shell_media_resources(data)
    return {
        "format": "petz-native-shell-media-v1",
        "source": "Petz 5.exe",
        "sourceSha256": ORIGINAL_SHA256,
        "resources": [
            {"kind": kind, "name": name, "language": "1033", "offset": offset, "size": size,
             "sha256": checksum, "path": resource_path, "encoded": b64encode(payload).decode("ascii")}
            for (kind, name, offset, size, checksum, resource_path), payload in zip(_SOURCES, payloads)
        ],
    }
