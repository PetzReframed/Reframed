"""Verified application UI resources, imported as data without executable code."""

from base64 import b64encode
from hashlib import sha256

from petz.assets import AssetError, AssetStore
from petz.cursor import ORIGINAL_SHA256

APPLICATION_UI_BUNDLE_FILE = "application-ui-resources.bin"
_HEADER_V1 = b"P5APPUI\x01" + bytes.fromhex(ORIGINAL_SHA256)
_HEADER_V2 = b"P5APPUI\x02" + bytes.fromhex(ORIGINAL_SHA256)
_HEADER_V3 = b"P5APPUI\x03" + bytes.fromhex(ORIGINAL_SHA256)
_HEADER_V4 = b"P5APPUI\x04" + bytes.fromhex(ORIGINAL_SHA256)
_HEADER_V5 = b"P5APPUI\x05" + bytes.fromhex(ORIGINAL_SHA256)
_HEADER_V6 = b"P5APPUI\x06" + bytes.fromhex(ORIGINAL_SHA256)
_HEADER_V7 = b"P5APPUI\x07" + bytes.fromhex(ORIGINAL_SHA256)
_HEADER_V8 = b"P5APPUI\x08" + bytes.fromhex(ORIGINAL_SHA256)
_HEADER_V9 = b"P5APPUI\x09" + bytes.fromhex(ORIGINAL_SHA256)
_HEADER = b"P5APPUI\x0a" + bytes.fromhex(ORIGINAL_SHA256)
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
    # Options > General Options: dialog 128 (DoGeneralDialog 40a890, procedure 40b0b0) and
    # bitmap 244, which 40a910 paints for the last (default) wallpaper row.
    ("5", "128", 8288320, 1938, "c65c8857bb88bfbd6024bd6b4b60f26cc1ae33844507dfd903989b5e79948038", "128"),
    ("2", "244", 8209656, 24106, "57c4450361ad3c4cb060e1384f866e45dba531f47e74c635247347fcd137c1cb", "244"),
    # Help > About...: dialog 129 (DoAboutDialog 40bef0, procedure 40bf70) and
    # Help > About Area...: dialog 190 (40c350, procedure 40c140).
    ("5", "129", 8272760, 376, "e4eac7c34cae8b9904ccaac9d253d63d3cc97dddbe08bfb2e3e108db196aa05d", "129"),
    ("5", "190", 8273136, 296, "4140ab05dc0a71d30f588fde23020c6aa433f993a605e9421d39250585266b81", "190"),
    # Runaway pet notification (ThisPetIsStillHere 415900, procedure 4157b0).
    ("5", "180", 8290264, 1172, "65cefac316b2ff19a50fa442b44a3e639187a7de1d175864c80ca87f251cfdb7", "180"),
    # Birth announcement and litter naming (DoBirthDialog 4129f0, procedure 411a30).
    ("5", "188", 8302408, 562, "b5f96b42252edd2d2a76042c1b3f75fcdbaf0480b40744223363672ac6058e0c", "188"),
    ("2", "510", 4493312, 773866, "d0545ae4f728ee391c062995ddb05808a6367540e28b685d85740bf2c6a50097", "510"),
    # Independent offspring announcement and duplicate-name variant (411770/4112f0).
    ("5", "186", 8302976, 466, "06936bff21f3a940ff48de5a09252c167c8d34cc1b1ca5014226bd87cf0d0557", "186"),
    ("5", "187", 8303448, 886, "9da946e5a504d0804b5cf34447583920a486fffafc2668cc5d6acf134cbb72a5", "187"),
    # v10: Original Editor dialogs252..272 and their shared menu206; dialog273 is absent.
    ("5", "252", 8304768, 1164, "5c80689b0371c5b5d2e211d1233552802d342295d9e3458b8abf401658d911ae", "252"),
    ("5", "253", 8306824, 710, "edd3d085f4d973ab8b0a49d609741dd96d31c81cdd328ff8989a84c58e4c110d", "253"),
    ("5", "254", 8305936, 886, "c04b78be235a69e1268be3e4d4877eeabfb6f9cd5295336d6e4b5fec60ad69f6", "254"),
    ("5", "255", 8307968, 1190, "fc5acf086bf27e53f664e11aa06d037224a5493cabb86ecc6a034d56248e89a1", "255"),
    ("5", "256", 8310384, 1588, "88af648834a41c2838cae9c8a70185d547d283f3d68494179ee9d35cb09048f8", "256"),
    ("5", "257", 8311976, 1000, "c73c6ac3f9a7da99717b12d50c93cbc9bc55f1aa7560b3e47efea308cc811b7b", "257"),
    ("5", "258", 8312976, 668, "f1c914870a34150afdaa1bc4b665834eb1bca3994b0d3b0ca4529416a5a94ab3", "258"),
    ("5", "259", 8313648, 1154, "11742546558540af5d27ea47c1769f99fdcf6d3029c5803a4658139e9688a5d6", "259"),
    ("5", "260", 8314808, 720, "fea279299db3bb75b629fa85d0d8a90f39f6edbbbb6aeb2574d4946e7d6fdbd4", "260"),
    ("5", "261", 8315528, 724, "8abea0c003adf94b8164be837356ee1cbac4208b1f59616156444c1bdfc964a6", "261"),
    ("5", "262", 8316256, 666, "c7a1828da5806ad75ffaa94fa60c285ff71011a50465b3f5e725c0c361d514b0", "262"),
    ("5", "263", 8316928, 998, "390ea8822482b51901d8a6731eebc75455594c4ebed97d2208bba9d409449b36", "263"),
    ("5", "264", 8317928, 1100, "15709ca3fcabb36e0e815be513b43869e6a1d359972c0134d5e79ba746f5f828", "264"),
    ("5", "265", 8319032, 1054, "f54f9a2ad83d19d82da661afd7862aae5655e80fef5b5abffcafba553e970e94", "265"),
    ("5", "266", 8327712, 856, "f2a8f144daf8810b67cca4c9d3b8a2c837a1367f1ee172dce36683f3a90e269a", "266"),
    ("5", "267", 8320088, 732, "eb62b8ad604613edb1e75758361911adf7f1ab3f9791af09883acf2fb14e191f", "267"),
    ("5", "268", 8320824, 1432, "15dff86edc1ae57a0ec2f16fa795cfe7fcd5ab530b379562e155dc7e029fa599", "268"),
    ("5", "269", 8322256, 1030, "e6aec0e3c69c863e37279b6c700d7c2a8ea8db1f88073794011e2562c7ee2f49", "269"),
    ("5", "270", 8323288, 708, "47d95855bd2b33895312a2f3ea8256d1e6948e55a7fb10897f87dc0ec36d8947", "270"),
    ("5", "271", 8324000, 448, "a7209dc293992188f1b6ea8bc77aa2d7d9cb48f5100aa80e8bdbc1eccb958a1f", "271"),
    ("5", "272", 8324448, 930, "c972028f8b9c7f2b1db81c32e0524767f8f0945ef33edd3609308c56dfd2108c", "272"),
    ("4", "206", 8342888, 916, "8feb58d928810cf8c46bb2774dc622fe07b3aa580767e20121cafa3465135733", "206"),
)


def decode_application_ui_resources(data: bytes) -> tuple[bytes, ...]:
    sources = (_SOURCES[:3] if data.startswith(_HEADER_V1) else _SOURCES[:4] if data.startswith(_HEADER_V2)
               else _SOURCES[:8] if data.startswith(_HEADER_V3) else _SOURCES[:9] if data.startswith(_HEADER_V4)
               else _SOURCES[:11] if data.startswith(_HEADER_V5) else _SOURCES[:13] if data.startswith(_HEADER_V6)
               else _SOURCES[:14] if data.startswith(_HEADER_V7) else _SOURCES[:16] if data.startswith(_HEADER_V8) else _SOURCES[:18] if data.startswith(_HEADER_V9) else _SOURCES)
    if not data.startswith((_HEADER, _HEADER_V9, _HEADER_V8, _HEADER_V7, _HEADER_V6, _HEADER_V5, _HEADER_V4, _HEADER_V3, _HEADER_V2, _HEADER_V1)) or len(data) != len(_HEADER) + sum(source[3] for source in sources):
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
        "format": {3: "petz-native-application-ui-v1", 4: "petz-native-application-ui-v2", 8: "petz-native-application-ui-v3", 9: "petz-native-application-ui-v4",
                   11: "petz-native-application-ui-v5", 13: "petz-native-application-ui-v6", 14: "petz-native-application-ui-v7", 16: "petz-native-application-ui-v8", 18: "petz-native-application-ui-v9"}.get(len(payloads), "petz-native-application-ui-v10"),
        "source": "Petz 5.exe",
        "sourceSha256": ORIGINAL_SHA256,
        "resources": [
            {"kind": kind, "name": name, "language": "1033", "offset": offset, "size": size,
             "sha256": checksum, "path": resource_path, "encoded": b64encode(payload).decode("ascii")}
            for (kind, name, offset, size, checksum, resource_path), payload in zip(_SOURCES, payloads)
        ],
    }
