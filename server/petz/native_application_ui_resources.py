"""Verified application UI resources, imported as data without executable code."""

from base64 import b64encode
from hashlib import sha256

from server.petz.assets import AssetError, AssetStore
from server.petz.cursor import ORIGINAL_SHA256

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
_HEADER_V10 = b"P5APPUI\x0a" + bytes.fromhex(ORIGINAL_SHA256)
_HEADER_V11 = b"P5APPUI\x0b" + bytes.fromhex(ORIGINAL_SHA256)
_HEADER_V12 = b"P5APPUI\x0c" + bytes.fromhex(ORIGINAL_SHA256)
_HEADER_V13 = b"P5APPUI\x0d" + bytes.fromhex(ORIGINAL_SHA256)
_HEADER_V14 = b"P5APPUI\x0e" + bytes.fromhex(ORIGINAL_SHA256)
_HEADER_V15 = b"P5APPUI\x0f" + bytes.fromhex(ORIGINAL_SHA256)
_HEADER_V16 = b"P5APPUI\x10" + bytes.fromhex(ORIGINAL_SHA256)
_HEADER_V17 = b"P5APPUI\x11" + bytes.fromhex(ORIGINAL_SHA256)
_HEADER_V18 = b"P5APPUI\x12" + bytes.fromhex(ORIGINAL_SHA256)
_HEADER_V19 = b"P5APPUI\x13" + bytes.fromhex(ORIGINAL_SHA256)
_HEADER_V20 = b"P5APPUI\x14" + bytes.fromhex(ORIGINAL_SHA256)
_HEADER_V21 = b"P5APPUI\x15" + bytes.fromhex(ORIGINAL_SHA256)
_HEADER_V22 = b"P5APPUI\x16" + bytes.fromhex(ORIGINAL_SHA256)
_HEADER_V23 = b"P5APPUI\x17" + bytes.fromhex(ORIGINAL_SHA256)
_HEADER_V24 = b"P5APPUI\x18" + bytes.fromhex(ORIGINAL_SHA256)
_HEADER = b"P5APPUI\x19" + bytes.fromhex(ORIGINAL_SHA256)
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
    # v11: the Editor's above-horizon area popup (Sprite_Surface_Above +304 10015150 loads menu 205).
    ("4", "205", 8342472, 190, "a152437d94e54d3eec098337a505d564aef53f7ddbbd339836dfc4b74cf8c807", "205"),
    # v12: Petz Profile 183 (415650/4140d0), its Petz II import confirmation 167 (4c5980), Rename 160 (40fc30),
    # Return 161/162 (40def0), Spay/Neuter 184/185 (40dbf0) and Help-not-available 172 (40a080/40cb30).
    ("5", "160", 8292088, 630, "0d56f1eb2c5e820d42beab8e41b6148c22a4b04f6560bc4f0342ee2c838dcb77", "160"),
    ("5", "161", 8292720, 316, "cebe977e883e3596c476b9aa4a6f9b72364479a63c536d5552cbbfbc6294f55c", "161"),
    ("5", "162", 8293040, 442, "7f73edb76602f7281d90511b3a0305e5df72d603ef58e73521ea65fb91519bfa", "162"),
    ("5", "167", 8298768, 1076, "bd3df07f66123a7a0599fced0712d094d099d766309cfa086944918f9507eb63", "167"),
    ("5", "172", 8287136, 236, "d199b9a1a701054564f9cf1d2c56bedda6b5109ef892f65d9694307890b6935e", "172"),
    ("5", "183", 8300024, 804, "e8a92b3c1bb098db37806bdb67e27d1dc4ac53a9fa8853df8cea4acdccb20eb6", "183"),
    ("5", "184", 8301552, 434, "b7f8998cf2760ec741caee9f752e3e118ae591fbc1141b7c471f52b4c01a8035", "184"),
    ("5", "185", 8301992, 416, "e8bda30d6e377f490552c964af829da2daccd9c88ee718503256f740799d3546", "185"),
    # v13: the Happy Pet Certificate (40a750, procedure 40a480): dialog 235 and its bitmap 237.
    ("5", "235", 8330216, 154, "3ca0e3a84c139effcca0cde8cb0c8652d0e688891d99bb31b74e173d627dfd6f", "235"),
    ("2", "237", 7435784, 773866, "c077503b4622c317395dd8061bf3f369346651dfa11b32530e0d6db7e91fc527", "237"),
    # v14: the other Editor outline popups (Sprite_Outline +3cb0, loaded by +304 10002340 and its
    # 10015150-shaped overrides): ledge 200 (10007a80), mousehole 202 (10004980), below-horizon area
    # 204 (100041f0), interaction 207 (10008190) and path 220 (10005820).
    ("4", "200", 8342664, 104, "09f356a49c5bd8985a2f1f465b321d9213a2e79926b77a4bd1038acfa4864c0b", "200"),
    ("4", "202", 8342768, 120, "8dad965fa12ae026687b18def77523e3f6650b6b1fb6ddb47712bd2a69a610b9", "202"),
    ("4", "204", 8341984, 486, "2f2eff1ab358f370be6a04cd844fcf522d481a79978101294010a2d99529da8c", "204"),
    ("4", "207", 8343808, 554, "2b8cd6247d8e500cb9d667282afc32a217f3487a8326c406500fde815b905a10", "207"),
    ("4", "220", 8344368, 626, "39950ff92751c2e32a24f8c0ac75529b44c6b1a1c218f25fad4d7bf39dd134da", "220"),
    # v15: the Petz Profile's Family Tree window (4137b0 WM_CREATE): bitmap 509, the picture of an ancestor
    # outside the roster (LoadBitmapWithPalette 43d350).
    ("2", "509", 4483608, 9702, "56e3bc4014a75d9dfaa5f698ba6803d0e5847ba29227c19d0bfff2b6d61801cc", "509"),
    # v16: File > Import From (4c4ed0): choice 168 (4c3590), Progress 169 (4c3770), Petz II confirmation 171
    # (4c5980), wait 178 (4c5d80), user name 189 (410f80) and Petz 3 confirmation 192 (4c5bb0).
    ("5", "168", 8294920, 1424, "2ce218ea7f3bbf9403ba9124af6dd580ca6da502dca01b7e04f027479e12d175", "168"),
    ("5", "169", 8296344, 224, "9668b3abdfec2e943f99a6aa01fe8791985610eb5ea0fa242e85d7cb58d07eaf", "169"),
    ("5", "171", 8296968, 1100, "b07c894f06752a97831c5b8675787122f53ed2c346c71fd5cea2ec9ceb8cfdfe", "171"),
    ("5", "178", 8299848, 172, "a36ef1ef258e2a5900cb7c1b89f757da9dfd7e50e4975812fbd9ac12130c3b41", "178"),
    ("5", "189", 8278216, 486, "8aa6a4ca96aab409f4e15775d505ac6ec8d53afec2590f1844d01728ea3fbd45", "189"),
    ("5", "192", 8298072, 696, "45b0344bed1d215371879b9765766fc71742282d8ed3101c77511607c1e5687b", "192"),
    # v17: Petz Photo (DoPhotoDialog 418900): dialog 135 (procedure 417d50), its camera bitmap 234
    # (43d350 at WM_INITDIALOG) and the Postcards dialog 225 (procedure 417010).
    ("5", "135", 8287576, 738, "1d269dab06f4c2dbd68be3adb106a046491e377aac928a7f63d2c773b0c64e85", "135"),
    ("2", "234", 7430360, 5418, "9f6df79c45d15000c8b32fe51885ea75dbe07178c126706fae6af4df9ed16adc", "234"),
    ("5", "225", 8329632, 578, "95a94ac5d5887cd56b39b8a49b7103d010be159437efa0c46263b83b54100afe", "225"),
    # v18: the Postcards dialog 225 (417010): its four 432 by 306 postcard pictures 230, 229, 227 and 228
    # (LoadBitmapA at WM_INITDIALOG, word table 63b478) and the corner bitmap 233 (43d350).
    ("2", "227", 5838440, 396618, "ce9dbe5f05cd1f3c122bff54fd2d31065755c6b1b28c30061b36a511ebe8e4f8", "227"),
    ("2", "228", 6235064, 396618, "7dd0b47f2a437025d2cfb388bd64ffa573b542038018f8d48d150714544e17c8", "228"),
    ("2", "229", 6631688, 396618, "920011be3674bf42813fc670334ccc4a5aa2031499ae963f0b5d914fdccb1de9", "229"),
    ("2", "230", 7028312, 396618, "a9e74c5b0561f966ab627e725087210cd37616187b4aab92d9eadb89f42747fe", "230"),
    ("2", "233", 7424936, 5418, "e356084e35e7398e6ee77c0baea24a72caa6ebe037bdb7b30d2abdcfe462c3c6", "233"),
    # v19: the Editor's Specify... colour dialog 221 (DialogBoxParamA 0xdd, GetRGBDialogProc 10007750) and its
    # Add / Remove Sounds dialog 208 (0xd0, AddRemoveDlgProc 10012300).
    ("5", "221", 8329096, 532, "468ff8d9f7d94dfb0f4f45b1f0af865c1e0242b31f3850c42bb7b410712c2f45", "221"),
    ("5", "208", 8325656, 212, "9a9c5e794574590d26f76814106788ecdd126a34d6021abbff980aeb41572ab0", "208"),
    # v20: the Editor's modeless slider dialog 224 (CreateDialogParamA 0xe0 from WM_MENUSELECT 100159c0, procedure 10017250).
    ("5", "224", 8328568, 236, "71d4b9e143e6658c67b71353afc83a9b7f3cfc863e6e4e6f50826e05c1ce16b3", "224"),
    # v21: the Editor Browse hook's child dialog 250 (0xfa, GetOpenFileNameA OFN_ENABLETEMPLATE from 10013cb0, hook 100170c0).
    ("5", "250", 8307536, 432, "10c92d1fb1acb1f005c46c18943b33b8906ed10778ff9fefd0750103308cd01b", "250"),
    # More Home/Travel/Custom Scenes: dialog 215 (410f00, procedure 410410).
    ("5", "215", 8328880, 212, "02c2c00d613fb5d53204dad88f5044ef9244d810eadb5e962f7dbc62961a84ec", "215"),
    # v23: the Dogz 1.0 / Catz 1.0 import's duplicate-name dialog 170 (DialogBoxParamA 0xaa from 4c5ea0, procedure 4c57d0).
    ("5", "170", 8296568, 396, "4ceafea688f58608a362ec4e61d905476d5ef7d3dabc73ebd3f86e1971d6901f", "170"),
    # v24: Web > Go To www.petz.com's Confirm Web Connection dialog 175 (DialogBoxParamA 0xaf from 40cd80, procedure 40cc50).
    ("5", "175", 8293488, 658, "528ebcdefd3ce541a1dbab99f253282939a379f5390ed3dd87abf4d6d9a7e6ae", "175"),
    # v25: Editor Save naming dialogs (100173b0 -> 10010430).
    ("5", "209", 8325872, 332, "2d01575823a359d8c8a99a27516f5625dd5cc4c7b2450dcf371c992a7f340acb", "209"),
    ("5", "302", 8326208, 424, "911e06564465a5780112c3d163f029b2339d16d8b6963d16ac746c6504dad69d", "302"),
)


def decode_application_ui_resources(data: bytes) -> tuple[bytes, ...]:
    sources = (_SOURCES[:3] if data.startswith(_HEADER_V1) else _SOURCES[:4] if data.startswith(_HEADER_V2)
               else _SOURCES[:8] if data.startswith(_HEADER_V3) else _SOURCES[:9] if data.startswith(_HEADER_V4)
               else _SOURCES[:11] if data.startswith(_HEADER_V5) else _SOURCES[:13] if data.startswith(_HEADER_V6)
               else _SOURCES[:14] if data.startswith(_HEADER_V7) else _SOURCES[:16] if data.startswith(_HEADER_V8) else _SOURCES[:18] if data.startswith(_HEADER_V9) else _SOURCES[:40] if data.startswith(_HEADER_V10) else _SOURCES[:41] if data.startswith(_HEADER_V11) else _SOURCES[:49] if data.startswith(_HEADER_V12) else _SOURCES[:51] if data.startswith(_HEADER_V13) else _SOURCES[:56] if data.startswith(_HEADER_V14) else _SOURCES[:57] if data.startswith(_HEADER_V15) else _SOURCES[:63] if data.startswith(_HEADER_V16) else _SOURCES[:66] if data.startswith(_HEADER_V17) else _SOURCES[:71] if data.startswith(_HEADER_V18) else _SOURCES[:73] if data.startswith(_HEADER_V19) else _SOURCES[:74] if data.startswith(_HEADER_V20) else _SOURCES[:75] if data.startswith(_HEADER_V21) else _SOURCES[:76] if data.startswith(_HEADER_V22) else _SOURCES[:77] if data.startswith(_HEADER_V23) else _SOURCES[:78] if data.startswith(_HEADER_V24) else _SOURCES)
    if not data.startswith((_HEADER, _HEADER_V24, _HEADER_V23, _HEADER_V22, _HEADER_V21, _HEADER_V20, _HEADER_V19, _HEADER_V18, _HEADER_V17, _HEADER_V16, _HEADER_V15, _HEADER_V14, _HEADER_V13, _HEADER_V12, _HEADER_V11, _HEADER_V10, _HEADER_V9, _HEADER_V8, _HEADER_V7, _HEADER_V6, _HEADER_V5, _HEADER_V4, _HEADER_V3, _HEADER_V2, _HEADER_V1)) or len(data) != len(_HEADER) + sum(source[3] for source in sources):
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
                   11: "petz-native-application-ui-v5", 13: "petz-native-application-ui-v6", 14: "petz-native-application-ui-v7", 16: "petz-native-application-ui-v8", 18: "petz-native-application-ui-v9", 40: "petz-native-application-ui-v10", 41: "petz-native-application-ui-v11", 49: "petz-native-application-ui-v12", 51: "petz-native-application-ui-v13", 56: "petz-native-application-ui-v14", 57: "petz-native-application-ui-v15", 63: "petz-native-application-ui-v16", 66: "petz-native-application-ui-v17", 71: "petz-native-application-ui-v18", 73: "petz-native-application-ui-v19", 74: "petz-native-application-ui-v20", 75: "petz-native-application-ui-v21", 76: "petz-native-application-ui-v22", 77: "petz-native-application-ui-v23", 78: "petz-native-application-ui-v24"}.get(len(payloads), "petz-native-application-ui-v25"),
        "source": "Petz 5.exe",
        "sourceSha256": ORIGINAL_SHA256,
        "resources": [
            {"kind": kind, "name": name, "language": "1033", "offset": offset, "size": size,
             "sha256": checksum, "path": resource_path, "encoded": b64encode(payload).decode("ascii")}
            for (kind, name, offset, size, checksum, resource_path), payload in zip(_SOURCES, payloads)
        ],
    }
