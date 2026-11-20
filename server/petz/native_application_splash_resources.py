"""Verified application splash resources, imported as data without executable code."""

from base64 import b64encode
from hashlib import sha256

from server.petz.assets import AssetError, AssetStore
from server.petz.cursor import ORIGINAL_SHA256

APPLICATION_SPLASH_BUNDLE_FILE = "application-splash-resources.bin"
_HEADER = b"P5APPSPLASH\x01" + bytes.fromhex(ORIGINAL_SHA256)
_SOURCES = (
    ('2', '501', 3031736, 483162, 'c3c10766d2ce97e5b626c3867ce1c578f922401437cdd24f8124c890888cb3d0', '501'),
    ('2', '502', 3514904, 483162, '53bcb674fa8d7c1499371ff0cb0f46cc50e0c4d25249ba8baca6c72bc2a0fa20', '502'),
    ('2', '503', 3998072, 483162, 'bbee3d8d924a281c9b850f60d4bea289877abd7cd13ba9e93162228248311311', '503'),
    ('5', '174', 8292016, 66, '8c1d6cf1a70bb6dd96d753baf9971fee99419abf22594ec59039ef29d46bec43', '174'),
    ('file', 'petzsplash.txt', 0, 2789, '1ed79664e5cff1606b4a206edb1b80d0748de77b2b70f973ed48dfca67a1262a', 'Resource/petzsplash.txt'),
    ('file', 'catzsplash.txt', 0, 2358, '7610ee33c17379205c813af71909357d4affc484cbe8758bc6c03d0c708ad04c', 'Resource/catzsplash.txt'),
    ('file', 'dogzsplash.txt', 0, 2384, 'e9df34ff5520c4deeb0c0e985d4fa91613c8307b4923777ecf33836d66fb8d5f', 'Resource/dogzsplash.txt'),
)


def decode_application_splash_resources(data: bytes) -> tuple[bytes, ...]:
    if not data.startswith(_HEADER) or len(data) != len(_HEADER) + sum(source[3] for source in _SOURCES):
        raise AssetError("Invalid application splash bundle header, provenance or length")
    offset = len(_HEADER)
    resources = []
    for kind, name, _, size, checksum, _ in _SOURCES:
        payload = data[offset:offset + size]
        if sha256(payload).hexdigest() != checksum:
            raise AssetError(f"Application splash resource checksum mismatch: {kind}/{name}")
        resources.append(payload)
        offset += size
    return tuple(resources)


def extract_application_splash_resources(assets: AssetStore) -> bytes:
    pe = assets.pe(assets.root / "Petz 5.exe")
    if sha256(pe.data).hexdigest() != ORIGINAL_SHA256:
        raise AssetError("Application splash extraction requires the verified original executable")
    resources = []
    for kind, name, offset, size, _, resource_path in _SOURCES:
        if kind == "file":
            resources.append((assets.root / resource_path).read_bytes())
            continue
        matches = [r for r in pe.resources if (r.kind, r.name, r.language) == (kind, name, "1033")]
        if len(matches) != 1 or (matches[0].offset, matches[0].size) != (offset, size):
            raise AssetError(f"Application splash resource identity mismatch: {kind}/{name}")
        resources.append(pe.data[offset:offset + size])
    bundle = _HEADER + b"".join(resources)
    decode_application_splash_resources(bundle)
    return bundle


def native_application_splash_sources(assets: AssetStore) -> dict:
    path = assets.root / APPLICATION_SPLASH_BUNDLE_FILE
    if path.is_file():
        data = path.read_bytes()
    elif (assets.root / "Petz 5.exe").is_file():
        data = extract_application_splash_resources(assets)
    else:
        raise AssetError("Application splash resources are missing; import the verified application splash resource bundle")
    payloads = decode_application_splash_resources(data)
    return {
        "format": "petz-native-application-splash-v1",
        "source": "Petz 5.exe",
        "sourceSha256": ORIGINAL_SHA256,
        "resources": [
            {"kind": kind, "name": name, "language": "" if kind == "file" else "1033", "offset": offset, "size": size,
             "sha256": checksum, "path": resource_path, "encoded": b64encode(payload).decode("ascii")}
            for (kind, name, offset, size, checksum, resource_path), payload in zip(_SOURCES, payloads)
        ],
    }
