"""Verified application UI resources, imported as data without executable code."""

from base64 import b64encode
from hashlib import sha256

from petz.assets import AssetError, AssetStore
from petz.cursor import ORIGINAL_SHA256

APPLICATION_UI_BUNDLE_FILE = "application-ui-resources.bin"
_HEADER_V1 = b"P5APPUI\x01" + bytes.fromhex(ORIGINAL_SHA256)
_HEADER = b"P5APPUI\x02" + bytes.fromhex(ORIGINAL_SHA256)
_SOURCES = (
    ("4", "120", 8340728, 742, "85bbf302e7f62a556a326714c2b929e1651af1117c7776993ebcd4c8e19cbcbc", "120"),
    ("9", "125", 8345000, 96, "07da89b739279fc47c43566c8e7c691895cb90938ac89b54966e3afc867d74aa", "125"),
    ("2", "507", 4481960, 1648, "011407000e016c3ecf94153672a30650307b0bc1823032aac53b03408b94753b", "507"),
    ("4", "122", 8341472, 238, "a4cd6750623b025b04372eb968ec32a30526d5fae38af933ccc0a14529e5bb32", "122"),
)


def decode_application_ui_resources(data: bytes) -> tuple[bytes, ...]:
    sources = _SOURCES[:3] if data.startswith(_HEADER_V1) else _SOURCES
    if not data.startswith((_HEADER, _HEADER_V1)) or len(data) != len(_HEADER) + sum(source[3] for source in sources):
        raise AssetError("Invalid application UI bundle header, provenance or length")
    offset = len(_HEADER)
    resources = []
    for kind, name, _, size, checksum, _ in sources:
        payload = data[offset:offset + size]
        if sha256(payload).hexdigest() != checksum:
            raise AssetError(f"Application UI resource checksum mismatch: {kind}/{name}")
        resources.append(payload)
        offset += size
    return tuple(resources)


def extract_application_ui_resources(assets: AssetStore) -> bytes:
    pe = assets.pe(assets.root / "Petz 5.exe")
    if sha256(pe.data).hexdigest() != ORIGINAL_SHA256:
        raise AssetError("Application UI extraction requires the verified original executable")
    resources = []
    for kind, name, offset, size, _, _ in _SOURCES:
        matches = [r for r in pe.resources if (r.kind, r.name, r.language) == (kind, name, "1033")]
        if len(matches) != 1 or (matches[0].offset, matches[0].size) != (offset, size):
            raise AssetError(f"Application UI resource identity mismatch: {kind}/{name}")
        resources.append(pe.data[offset:offset + size])
    bundle = _HEADER + b"".join(resources)
    decode_application_ui_resources(bundle)
    return bundle


def native_application_ui_sources(assets: AssetStore) -> dict:
    path = assets.root / APPLICATION_UI_BUNDLE_FILE
    if path.is_file():
        data = path.read_bytes()
    elif (assets.root / "Petz 5.exe").is_file():
        data = extract_application_ui_resources(assets)
    else:
        raise AssetError("Application UI resources are missing; import the verified application UI resource bundle")
    payloads = decode_application_ui_resources(data)
    return {
        "format": "petz-native-application-ui-v1" if len(payloads) == 3 else "petz-native-application-ui-v2",
        "source": "Petz 5.exe",
        "sourceSha256": ORIGINAL_SHA256,
        "resources": [
            {"kind": kind, "name": name, "language": "1033", "offset": offset, "size": size,
             "sha256": checksum, "path": resource_path, "encoded": b64encode(payload).decode("ascii")}
            for (kind, name, offset, size, checksum, resource_path), payload in zip(_SOURCES, payloads)
        ],
    }
