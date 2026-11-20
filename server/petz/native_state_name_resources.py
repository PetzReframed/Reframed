"""Verified application state-name resources, imported as data without executable code."""

from base64 import b64encode
from hashlib import sha256

from server.petz.assets import AssetError, AssetStore
from server.petz.cursor import ORIGINAL_SHA256
from server.petz.native_application_string_inventory import APPLICATION_STRING_SOURCES

STATE_NAME_BUNDLE_FILE = "state-name-resources.bin"
_HEADER = b"P5STATENAMES\x01" + bytes.fromhex(ORIGINAL_SHA256)
_HEADER_V2 = b"P5STATENAMES\x02" + bytes.fromhex(ORIGINAL_SHA256)
_HEADER_V3 = b"P5STATENAMES\x03" + bytes.fromhex(ORIGINAL_SHA256)
_SOURCES = (
    ("STBL", "1000", 2487392, 2249, "e223d20f75f8a62943ae24d4e8bbb40e3e2ad394dedf3f263fbe131eb0ed6511"),
    ("STBL", "3000", 2490096, 1125, "482f76d4ad375bfe7759eb227f867af4523aed17c50d62e326ae0a28fda3ad91"),
)
MOUSE_STATE_NAME_SOURCES = (
    ("STBL", "2000", 2489648, 448, "4573a4164a240b085d50016b09cb34f9e1d7e3f3f7a305ce6fe27017f9b6c081"),
    ("STBL", "4000", 2491224, 195, "bc0193539ec32fd31b81f7c392cd3c3234eac101bbaab531b73855f5c6a06e78"),
)


def _decode_application_resources(data: bytes):
    sources = _SOURCES + APPLICATION_STRING_SOURCES if data.startswith((_HEADER_V2, _HEADER_V3)) else _SOURCES
    if data.startswith(_HEADER_V3):
        sources += MOUSE_STATE_NAME_SOURCES
    if not data.startswith((_HEADER, _HEADER_V2, _HEADER_V3)) or len(data) != len(_HEADER) + sum(source[3] for source in sources):
        raise AssetError("Invalid application state-name bundle header, provenance or length")
    offset = len(_HEADER)
    resources = []
    for kind, name, _, size, checksum in sources:
        payload = data[offset:offset + size]
        if sha256(payload).hexdigest() != checksum:
            raise AssetError(f"Application state-name resource checksum mismatch: {kind}/{name}")
        resources.append(payload)
        offset += size
    return sources, resources


def decode_state_name_resources(data: bytes) -> tuple[bytes, bytes]:
    _, resources = _decode_application_resources(data)
    return resources[0], resources[1]


def extract_state_name_resources(assets: AssetStore) -> bytes:
    pe = assets.pe(assets.root / "Petz 5.exe")
    if sha256(pe.data).hexdigest() != ORIGINAL_SHA256:
        raise AssetError("Application state-name extraction requires the verified original executable")
    resources = []
    for kind, name, offset, size, _ in _SOURCES + APPLICATION_STRING_SOURCES + MOUSE_STATE_NAME_SOURCES:
        matches = [r for r in pe.resources if (r.kind, r.name, r.language) == (kind, name, "1033")]
        if len(matches) != 1 or (matches[0].offset, matches[0].size) != (offset, size):
            raise AssetError(f"Application state-name resource identity mismatch: {kind}/{name}")
        resources.append(pe.data[offset:offset + size])
    bundle = _HEADER_V3 + b"".join(resources)
    decode_state_name_resources(bundle)
    return bundle


def native_state_name_sources(assets: AssetStore) -> dict:
    path = assets.root / STATE_NAME_BUNDLE_FILE
    if path.is_file():
        data = path.read_bytes()
    elif (assets.root / "Petz 5.exe").is_file():
        data = extract_state_name_resources(assets)
    else:
        raise AssetError("Application state-name resources are missing; run the asset importer with --state-names-only")
    sources, payloads = _decode_application_resources(data)
    return {
        "format": "petz-native-state-names-v3" if data.startswith(_HEADER_V3) else "petz-native-state-names-v2" if data.startswith(_HEADER_V2) else "petz-native-state-names-v1",
        "source": "Petz 5.exe",
        "sourceSha256": ORIGINAL_SHA256,
        "resources": [
            {"kind": kind, "name": name, "language": "1033", "offset": offset, "size": size,
             "sha256": checksum, "encoded": b64encode(payload).decode("ascii")}
            for (kind, name, offset, size, checksum), payload in zip(sources, payloads)
        ],
    }
