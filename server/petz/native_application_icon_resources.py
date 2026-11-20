"""Verified application icon resources, imported as data without executable code."""

from base64 import b64encode
from hashlib import sha256

from server.petz.assets import AssetError, AssetStore
from server.petz.cursor import ORIGINAL_SHA256

APPLICATION_ICON_BUNDLE_FILE = "application-icon-resources.bin"
_HEADER = b"P5APPICON\x01" + bytes.fromhex(ORIGINAL_SHA256)
_SOURCES = (
    ("14", "100", 8332048, 34, "cb336c8ab8ceef6f652740716b9515f51fbc5364cdf676a8376bb6076084ed40", "100"),
    ("3", "99", 8331008, 296, "00100da08d0cc06974f5d1bebf2428bba194bed7f8af556525351f98c56f4cf7", "99"),
    ("3", "100", 8331304, 744, "c583ba49c626b888b4fd42049f290990d28baddd7f0090c125f66b6758994817", "100"),
)


def decode_application_icon_resources(data: bytes) -> tuple[bytes, ...]:
    if not data.startswith(_HEADER) or len(data) != len(_HEADER) + sum(source[3] for source in _SOURCES):
        raise AssetError("Invalid application icon bundle header, provenance or length")
    offset = len(_HEADER)
    resources = []
    for kind, name, _, size, checksum, _ in _SOURCES:
        payload = data[offset:offset + size]
        if sha256(payload).hexdigest() != checksum:
            raise AssetError(f"Application icon resource checksum mismatch: {kind}/{name}")
        resources.append(payload)
        offset += size
    return tuple(resources)


def extract_application_icon_resources(assets: AssetStore) -> bytes:
    pe = assets.pe(assets.root / "Petz 5.exe")
    if sha256(pe.data).hexdigest() != ORIGINAL_SHA256:
        raise AssetError("Application icon extraction requires the verified original executable")
    resources = []
    for kind, name, offset, size, _, _ in _SOURCES:
        matches = [r for r in pe.resources if (r.kind, r.name, r.language) == (kind, name, "1033")]
        if len(matches) != 1 or (matches[0].offset, matches[0].size) != (offset, size):
            raise AssetError(f"Application icon resource identity mismatch: {kind}/{name}")
        resources.append(pe.data[offset:offset + size])
    bundle = _HEADER + b"".join(resources)
    decode_application_icon_resources(bundle)
    return bundle


def native_application_icon_sources(assets: AssetStore) -> dict:
    path = assets.root / APPLICATION_ICON_BUNDLE_FILE
    if path.is_file():
        data = path.read_bytes()
    elif (assets.root / "Petz 5.exe").is_file():
        data = extract_application_icon_resources(assets)
    else:
        raise AssetError("Application icon resources are missing; import the verified application icon resource bundle")
    payloads = decode_application_icon_resources(data)
    return {
        "format": "petz-native-application-icon-v1",
        "source": "Petz 5.exe",
        "sourceSha256": ORIGINAL_SHA256,
        "resources": [
            {"kind": kind, "name": name, "language": "1033", "offset": offset, "size": size,
             "sha256": checksum, "path": resource_path, "encoded": b64encode(payload).decode("ascii")}
            for (kind, name, offset, size, checksum, resource_path), payload in zip(_SOURCES, payloads)
        ],
    }
