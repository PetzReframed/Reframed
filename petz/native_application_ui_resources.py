"""Verified application UI resources, imported as data without executable code."""

from base64 import b64encode
from hashlib import sha256

from petz.assets import AssetError, AssetStore
from petz.cursor import ORIGINAL_SHA256

APPLICATION_UI_BUNDLE_FILE = "application-ui-resources.bin"
_HEADER_V1 = b"P5APPUI\x01" + bytes.fromhex(ORIGINAL_SHA256)
_HEADER_V2 = b"P5APPUI\x02" + bytes.fromhex(ORIGINAL_SHA256)
_HEADER_V3 = b"P5APPUI\x03" + bytes.fromhex(ORIGINAL_SHA256)
_HEADER = b"P5APPUI\x04" + bytes.fromhex(ORIGINAL_SHA256)
_SOURCES = (
    ("4", "120", 8340728, 742, "85bbf302e7f62a556a326714c2b929e1651af1117c7776993ebcd4c8e19cbcbc", "120"),
    ("9", "125", 8345000, 96, "07da89b739279fc47c43566c8e7c691895cb90938ac89b54966e3afc867d74aa", "125"),
    ("2", "507", 4481960, 1648, "011407000e016c3ecf94153672a30650307b0bc1823032aac53b03408b94753b", "507"),
    ("4", "122", 8341472, 238, "a4cd6750623b025b04372eb968ec32a30526d5fae38af933ccc0a14529e5bb32", "122"),
    # Adoption naming, pledge and care-alert dialogs (40fef0) and the pledge background.
    ("5", "163", 8277640, 570, "12d8c0f05f1c26bf54666299e5425b8c2abd9bce7cbf0b20d7ebcd8fc92503d2", "163"),
    ("5", "164", 8280904, 1256, "f58dbb0a82beeb72b9a28285b30ed100a6acefce1832347fa2971bb5235cb2b5", "164"),
    ("5", "177", 8278704, 2194, "fccd8c71ad88f85f09f6e1554264b169a38084ddcf4a2c88b4f7b80d2d823f28", "177"),
    ("2", "511", 5267184, 259606, "01419dcd9135567c8bdfc9acf60db3bc93e6ffd758eaf0729262decfb8de5d0e", "511"),
    # Slot messages: WarnErr dialog 176 (401b40/401a80, procedure 4014f0).
    ("5", "176", 8294152, 766, "c90027498664b03d370a52982167502e960c9850ca7fd530160c40564d5421d8", "176"),
)


def decode_application_ui_resources(data: bytes) -> tuple[bytes, ...]:
    sources = (_SOURCES[:3] if data.startswith(_HEADER_V1) else _SOURCES[:4] if data.startswith(_HEADER_V2)
               else _SOURCES[:8] if data.startswith(_HEADER_V3) else _SOURCES)
    if not data.startswith((_HEADER, _HEADER_V3, _HEADER_V2, _HEADER_V1)) or len(data) != len(_HEADER) + sum(source[3] for source in sources):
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
        "format": {3: "petz-native-application-ui-v1", 4: "petz-native-application-ui-v2", 8: "petz-native-application-ui-v3"}.get(len(payloads), "petz-native-application-ui-v4"),
        "source": "Petz 5.exe",
        "sourceSha256": ORIGINAL_SHA256,
        "resources": [
            {"kind": kind, "name": name, "language": "1033", "offset": offset, "size": size,
             "sha256": checksum, "path": resource_path, "encoded": b64encode(payload).decode("ascii")}
            for (kind, name, offset, size, checksum, resource_path), payload in zip(_SOURCES, payloads)
        ],
    }
