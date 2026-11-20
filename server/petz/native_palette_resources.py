"""Verified application palette resources, imported as data without executable code."""

from base64 import b64encode
from hashlib import sha256

from server.petz.assets import AssetError, AssetStore
from server.petz.cursor import ORIGINAL_SHA256

PALETTE_BUNDLE_FILE = "palette-resources.bin"
_HEADER = b"P5PALETTE\x01" + bytes.fromhex(ORIGINAL_SHA256)
_SOURCES = (
    ("BMP", "PALETTE", 8233768, 1630, "067d5cf094baec943d741c2cf974be435bb8395f674be19e31b5611a60d8664e",
     "\\Art\\palette.bmp"),
    ("OUT", "PAL", 8235400, 4426, "92e99fe9d264441b0c9995a8845b2d4b4539cba875b0bd76cb978e6ed11d48ae",
     "\\Art\\pal.out"),
)


def decode_palette_resources(data: bytes) -> tuple[bytes, bytes]:
    if not data.startswith(_HEADER) or len(data) != len(_HEADER) + sum(source[3] for source in _SOURCES):
        raise AssetError("Invalid application palette bundle header, provenance or length")
    offset = len(_HEADER)
    resources = []
    for kind, name, _, size, checksum, _ in _SOURCES:
        payload = data[offset:offset + size]
        if sha256(payload).hexdigest() != checksum:
            raise AssetError(f"Application palette resource checksum mismatch: {kind}/{name}")
        resources.append(payload)
        offset += size
    return resources[0], resources[1]


def extract_palette_resources(assets: AssetStore) -> bytes:
    pe = assets.pe(assets.root / "Petz 5.exe")
    if sha256(pe.data).hexdigest() != ORIGINAL_SHA256:
        raise AssetError("Application palette extraction requires the verified original executable")
    resources = []
    for kind, name, offset, size, _, _ in _SOURCES:
        matches = [r for r in pe.resources if (r.kind, r.name, r.language) == (kind, name, "1033")]
        if len(matches) != 1 or (matches[0].offset, matches[0].size) != (offset, size):
            raise AssetError(f"Application palette resource identity mismatch: {kind}/{name}")
        resources.append(pe.data[offset:offset + size])
    bundle = _HEADER + b"".join(resources)
    decode_palette_resources(bundle)
    return bundle


def native_palette_sources(assets: AssetStore) -> dict:
    path = assets.root / PALETTE_BUNDLE_FILE
    if path.is_file():
        data = path.read_bytes()
    elif (assets.root / "Petz 5.exe").is_file():
        data = extract_palette_resources(assets)
    else:
        raise AssetError("Application palette resources are missing; run the asset importer with --palette-only")
    payloads = decode_palette_resources(data)
    return {
        "format": "petz-native-palette-v1",
        "source": "Petz 5.exe",
        "sourceSha256": ORIGINAL_SHA256,
        "resources": [
            {"kind": kind, "name": name, "language": "1033", "offset": offset, "size": size,
             "sha256": checksum, "path": resource_path, "encoded": b64encode(payload).decode("ascii")}
            for (kind, name, offset, size, checksum, resource_path), payload in zip(_SOURCES, payloads)
        ],
    }
