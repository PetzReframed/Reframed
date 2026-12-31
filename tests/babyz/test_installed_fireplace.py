"""Compare the prepared Family Room's fireplace with a supplied Babyz installation (babyz/rooms.md#the-fireplace)."""

from hashlib import sha256
import os
from pathlib import Path
import re
import struct
import unittest

import pefile

from server.petz.assets import AssetError, PeFile
from server.petz.textures import indexed_bitmap
from tests.babyz.test_installed_rooms import FINGERPRINTS as ROOM_FINGERPRINTS
from tools.babyz.assets.source import stock
from tools.babyz.fireplace import FIRE, GROUPS, SOUND_LIST, SOUNDS, SWITCH, SWITCH_FRAME, fireplace_view
from tools.babyz.kitchen_fridge import bounds, frame_image, frames_of
from tools.babyz.nursery_browser import filmstrip_group
from tools.babyz.nursery_preview import named_frame
from tools.babyz.room_inventory import sound_paths

GAME = Path(os.environ.get("BABYZ_GAME_DIR", ""))
EXE, FAMILY = "Babyz.exe", "Resource/Area/Family Room.env"
CODE = (
    # Area_FamilyRoom::InitTempAlpo builds the Key, a Sprite_Bi_State_Alpo, with on_switch_changed (0x10001770) as its
    # callback and the room as its context, no linked props, true for the click flag (seventh argument, byte 0x45a5)
    # and false for the saved state (twelfth argument, byte 0x45a6). It initializes the Key with its filmstrip and
    # none.txt, the list its foley would play from.
    (FAMILY, 0x10002912, "6a0168e8d8001068e8d80010558d542424558d44242452505568e8d8001068e8d8001068e8d800"
                         "1068e8d800106a0155555556687017001068e0d700108bcf896c2460896c245cff1538560010"),
    (FAMILY, 0x1000298f, "8b86c80700008b3f68b8d700106890d700105068e80300"
                         "00ff15285000108b8e540a000083c40450ff97c8030000"),
    # It builds the fireplace, Family Room Fireplace, and binds it to the fire's sound list after its Init, which
    # starts it in FireNormal (test_installed_room_scenes pins that call).
    (FAMILY, 0x100029d2, "68f4450000ffd383c404894424183bc5c684249c0100000574156a0168e4d40010"
                         "6878d700108bc8e821e7ffffeb0233c03bc5c684249c010000038986580a0000"),
    (FAMILY, 0x10002a43, "8b8e580a0000680cd70010ff1540560010"),
    # The fireplace's constructor clears the lit byte 0x45c8 and the crackle and hiss updates 0x45cc and 0x45d0.
    (FAMILY, 0x100011ed, "889ec8450000899ecc450000899ed0450000"),
    # on_switch_changed: state 0 puts the fire out through turn_fire_place_off, state 1 lights it. It sets the lit
    # byte, pushes FireOn, plays a click of the switch, slot 6 + (rand() >> 2) % 3, and the lighting, slot 0, keeps
    # the clock + 14 * rand2(15, 30) for the first crackle and the clock + 8 for the hiss.
    (FAMILY, 0x10001770, "8b44240483ec148b0083e8000f84d8000000480f85e0000000"),
    (FAMILY, 0x10001789, "8b4c241c538b1d5c540010568bb1580a00005768e4d400108bbeb4440000c686c8450000018bcfffd366"
                         "85c07c146a0068e4d400108bcfffd3508bcfff15585400108b3e6a006a006a646a00ff1574560010c1f8"
                         "0299b903000000f7f98bce83c206528d54242052ff97800300008b066a006a006a646a008d4c241c6a00"
                         "518bceff90800300006a1e6a0fff15545400108d14c50000000083c4082bd0a1505400105f8b088b817c"
                         "0600008d0c50898ecc4500008b15505400108b028b887c06000083c108898ed04500005e5b83c414"),
    (FAMILY, 0x1000185a, "8b54241c8b8a580a0000e8b7faffff83c414c3"),
    # turn_fire_place_off clears the lit byte, pushes FireOff, plays a click and the fading hiss, slot 5, stops the
    # hiss's handle and, at percentChance(50), plays a crackle, slot 2 + (rand() >> 2) % 3.
    (FAMILY, 0x10001320, "83ec14538b1d5c540010568bf15768ecd400108bbeb4440000c686c8450000008bcfffd36685c07c146a00"
                         "68ecd400108bcfffd3508bcfff15585400108b1d745600108b3e6a006a006a646a00ffd3c1f80299b90300"
                         "0000f7f98bce83c206528d54242052ff97800300008b066a006a006a646a008d4c241c6a05518bceff9080"
                         "0300008dbed44500008bcfff156454001084c07409578bceff15605400108b166a328bceff929403000084"
                         "c074288b3e6a006a006a646a00ffd3c1f80299b903000000f7f98bce83c202528d54242052ff9780030000"),
    # Sprite_Family_Room_Fireplace::RunUpdate, on the Host part at 0x3b50: while the fire is lit, a filmstrip queue
    # whose count is not above its read index gets FireA at an odd draw and FireB at an even one. A crackle plays
    # once its update is below the clock, which then moves on 14 * rand2(15, 30), and the hiss, slot 1 looping, once
    # its update is below the clock and is not -1, which it then becomes.
    (FAMILY, 0x10001408, "ff15685400108a83780a000084c00f84270100008b8364090000558b40188b88900000008b90980000003bca7f"
                         "47ff1574560010c1f802250100008079054883c8fe40bffcd400107505bff4d400108bb3640900008b2d5c5400"
                         "10578bceffd56685c07c106a00578bceffd5508bceff15585400108b15505400108b8b7c0a00005d8b023b887c"
                         "0600007d5e6a1e6a0fff15545400108d14c50000000083c4082bd0a1505400106a008db3b0c4ffff8b086a006a"
                         "646a008b817c0600008d0c50898b7c0a00008b3eff1574560010c1f80299b903000000f7f98bce83c202528d54"
                         "242052ff97800300008b0d505400108b83800a00008b113b827c0600007d3b83f8ff74366a008d8bb0c4ffff6a"
                         "006a64c783800a0000ffffffff8b016a018d54241c6a0152ff90800300008dbb840a0000b9050000008bf0f3a5"),
    # KillTempAlpo deletes the switch and, after the record cabinet, the fireplace as the player leaves the room.
    (FAMILY, 0x10002eec, "8b8e540a00003bcb740c8b116a01ff12899e540a0000578b3d905400108b0f3bcb"
                         "74088b016a01ff10891f8b8e580a00005f3bcb740c8b116a01ff12899e580a0000"),
    # Filmstrip::LoadFilmstrip gives the filmstrip's queue 0x100 entries, and Stack::InitStack allocates four bytes
    # an entry at 0x9c and keeps the capacity at 0x94.
    (EXE, 0x4aacb1, "68000100008b55d08b45ec8942188b4dece82c970400"),
    (EXE, 0x4f43fc, "8b4508c1e00250e89cc8faff83c4048945fc8b4df88b55fc89919c0000008b45f88b4d08898894000000"),
    # Filmstrip::PushGroup, forward: each frame of the group goes to the entry at the count, 0x90, which then grows.
    (EXE, 0x4ab348, "0fbf7508668b4508508b4dece876feffff03f08975f80fbf4d08894dfceb098b55fc83"
                    "c2018955fc8b45fc3b45f87d388b4dec8b51188955f08b45f08b88900000008b55f08b"
                    "829c0000008b55fc8914888b45f08b889000000083c1018b55f0898a90000000ebb7"),
    # Filmstrip::Update takes a frame only while the read index, 0x98, is below the count.
    (EXE, 0x4ab529, "8b958cfeffff8b42188985e4feffff8b8de4feffff8b95e4feffff8b81"
                    "9000000033c93b82980000000f9ec181e1ff00000085c90f850d030000"),
    # PetModule::DoDrawFrame counts the update at g_ShlGlobals + 0x67c, then runs Oberon::Run.
    (EXE, 0x6116c1, "8b1558487c008b827c06000083c0018b0d58487c0089817c060000"),
    (EXE, 0x6117a9, "b910747c00e8d41afeff"),
    # Sprite_Bi_State_Alpo::RunClicks needs a free hand (s_UserGrab and s_UserStop empty), the click flag and a new
    # press (shell bytes 0x5f6 set and 0x5f7 clear) inside the rectangle, left and top edges included. It turns
    # state 0 to 1 and 1 to 0, plays its foley, type 0 into state 1 and 1 into state 0, and on_state_changed calls the
    # callback with the state and the context.
    (EXE, 0x658eb9, "a174857c008945f0837df0000f854b0200008b0d84857c00894dec837dec000f85"
                    "380200008b55d033c08a82550a000085c00f84250200008b0d58487c0033d28a91"
                    "f605000085d20f840f020000a158487c0033c98a88f705000085c90f85fa010000"),
    (EXE, 0x658f1c, "33d2c1e203a158487c008d8c1014060000894de48b4dd081e9503b00008b55d08b82b0c4ffff"
                    "ff50388945e88b4de48b55e88b013b027c328b4de48b55e88b013b42087d258b4de48b55e88b"
                    "41043b42047c178b4de48b55e88b41043b420c7d09c745cc01000000eb07c745cc00000000"),
    (EXE, 0x658fa1, "83bac00900000075218b45d0c780c009000001000000c645fc018b4dd081e9503b0000e8b4"
                    "feffffeb1f8b4dd0c781c009000000000000c645fc008b4dd081e9503b0000e888feffff"),
    (EXE, 0x65905d, "6aff8b4dfc81e1ff000000f7d91bc941518b4dd081e9503b00008b55d08b82b0c4ffffff9084030000"),
    (EXE, 0x6590eb, "e82a000000"),
    (EXE, 0x65913e, "8b8500ffffff83b8944500000074288b8d00ffffff8b91984500"
                    "00528b8500ffffff0510450000508b8d00ffffffff9194450000"),
    # Sprite_Bi_State_Alpo::Init reads a saved state only when the saved-state byte is set.
    (EXE, 0x658de9, "8a91a645000085d2745e"),
    # A sound list that cannot load leaves XSoundInit's catch, which reports through CDxSound::dsprintf, an empty
    # routine, and clears the enable byte 0x18. XSoundPlay then plays nothing.
    (EXE, 0x4f2602, "8b8588f3ffffc6401800"),
    (EXE, 0x443330, "558bec5dc3"),
    (EXE, 0x4f2a4a, "8b853cf3ffff33c98a481885c90f84f1000000"),
    # AlpoSprite::percentChance(n) is (rand() >> 2) % 100 < n, and rand2(low, high) low + (rand() >> 2) % (high - low
    # + 1), or low when high is not above it.
    (EXE, 0x4113d0, "558bec51894dfcff152c846c00c1f80299b964000000f7f933c03b55080f9cc08be55dc20400"),
    (EXE, 0x4f9165, "558bec83ec08568b450c2b450885c07f088b4d08894df8eb1b8b750c2b750883c6"
                    "01ff152c846c00c1f80299f7fe0355088955f88b55f88955fc8b45fc5e8be55dc3"),
)
# The module's strings that the code above pushes.
LITERALS = {
    0x1000d4e4: "FireOn", 0x1000d4ec: "FireOff", 0x1000d4f4: "FireB", 0x1000d4fc: "FireA",
    0x1000d70c: r"\Art\Sprites\Area\Familyroom\Sounds_Area_Familyroom_Fire.txt",
    0x1000d74c: r"Familyroom\FamilyRoom_Fire.flm", 0x1000d76c: "FireNormal", 0x1000d778: "Family Room Fireplace",
    0x1000d790: r"Familyroom\FamilyRoom_Fireplace_Key.flm", 0x1000d7b8: r"\Art\Sprites\Area\Familyroom\none.txt",
    0x1000d7e0: "Key",
}
# The module's imports that the code above calls or reads.
IMPORTS = {
    0x10005638: "??0Sprite_Bi_State_Alpo@@QAE@PBDP6AXABW4e_bi_state_alpo_states@@PAX@Z2PAV0@4_N5PAD6665ABH7_N866@Z",
    0x10005640: "?XSoundInit@XSound@@QAE_NPBD@Z", 0x1000545c: "?GetCommentIndex@Filmstrip@@QBEFPBD@Z",
    0x10005458: "?PushGroup@Filmstrip@@QAEXF_N@Z", 0x10005674: "rand", 0x10005454: "?rand2@@YAHHH@Z",
    0x10005450: "?g_ShlGlobals@@3PAVCShlGlobals@@A", 0x10005468: "?RunUpdate@Sprite_Smart_Alpo_Prop@@UAEXXZ",
    0x10005464: "?IsValid@DxSHandle@@QBE_NXZ", 0x10005460: "?XSoundStop@XSound@@QBEXABVDxSHandle@@@Z",
}
# The fireplace's vtable slots: PlaySoundIndex(slot, loop, volume, ...) and percentChance. The Host vtable's RunUpdate
# is the module's own.
VTABLES = {
    (0x10005784, 0x380): "?PlaySoundIndex@AlpoSprite@@UBE?AVDxSHandle@@H_NHHH@Z",
    (0x10005784, 0x394): "?percentChance@AlpoSprite@@UBE_NH@Z", (0x1000574c, 0x8): 0x10001400,
}
# The routines of Babyz.exe that the code above and babyz/rooms.md#the-fireplace name, among them the destructors that
# delete the fire's sounds with it.
EXPORTS = {
    "?LoadFilmstrip@Filmstrip@@QAEXPBD@Z": 0x4aabbc, "?InitStack@Stack@@QAEXH@Z": 0x4f43f3,
    "?PushGroup@Filmstrip@@QAEXF_N@Z": 0x4ab297, "?Update@Filmstrip@@QAE_NAAU?$XTRect@HJ@@@Z": 0x4ab497,
    "?DoDrawFrame@PetModule@@QAEXXZ": 0x611639, "?Run@Oberon@@QAEXXZ": 0x5f3287,
    "?RunClicks@Sprite_Bi_State_Alpo@@UAEXXZ": 0x658e88, "?on_state_changed@Sprite_Bi_State_Alpo@@QAEXAB_N@Z": 0x65911a,
    "?XSoundInit@XSound@@QAE_NPBD@Z": 0x4f20e1, "?dsprintf@CDxSound@@SAXPBDZZ": 0x443330,
    "?XSoundPlay@XSound@@QAE?AVDxSHandle@@IABVXSoundFX@@PBX@Z": 0x4f29ff,
    "?percentChance@AlpoSprite@@UBE_NH@Z": 0x4113d0, "?rand2@@YAHHH@Z": 0x4f9165,
    "?Init@Sprite_Bi_State_Alpo@@UAEXFPBVXLibraryList@@PBD1@Z": 0x658ba9, "??1XSound@@UAE@XZ": 0x4f1fc4,
    "??1CDxSound@@UAE@XZ": 0x4548e5,
}


def text_at(pe: pefile.PE, address: int) -> str:
    data = pe.get_data(address - pe.OPTIONAL_HEADER.ImageBase, 260)
    return data[:data.index(b"\0")].decode("cp1252")


class FireplaceInputs(unittest.TestCase):
    def code(self, pe: pefile.PE, start: int, end: int) -> bytes:
        return pe.get_data(start - pe.OPTIONAL_HEADER.ImageBase, end - start)

    def check_module(self, name, pe):
        self.assertEqual(sha256((GAME / name).read_bytes()).hexdigest(), ROOM_FINGERPRINTS[name], name)
        for source, address, expected in CODE:
            if source == name:
                self.assertEqual(self.code(pe, address, address + len(expected) // 2).hex(), expected,
                                 f"{name} {address:#x}")


@unittest.skipUnless(os.environ.get("BABYZ_GAME_DIR"), "Set BABYZ_GAME_DIR to compare with a Babyz installation")
class InstalledFireplaceTests(FireplaceInputs):
    @classmethod
    def setUpClass(cls):
        cls.exe = pefile.PE(str(GAME / EXE))
        cls.family = pefile.PE(str(GAME / FAMILY))

    def test_original_code_behind_the_fireplace(self):
        self.check_module(EXE, self.exe)
        exports = {symbol.name.decode(): self.exe.OPTIONAL_HEADER.ImageBase + symbol.address
                   for symbol in self.exe.DIRECTORY_ENTRY_EXPORT.symbols if symbol.name}
        self.assertEqual({name: exports[name] for name in EXPORTS}, EXPORTS)

    def test_the_fire_plays_the_slots_of_its_list(self):
        import capstone
        decoder = capstone.Cs(capstone.CS_ARCH_X86, capstone.CS_MODE_32)

        def sound_calls(start, end):
            # Each PlaySoundIndex call, slot +0x380, after the address of its result and five arguments: the slot, a
            # number or base + (rand() >> 2) % count, the loop flag and the volume.
            calls, pushes, base, count = [], [], None, None
            for instruction in decoder.disasm(self.code(self.family, start, end), start):
                text = instruction.op_str
                if instruction.mnemonic == "push":
                    pushes.append(text)
                elif instruction.mnemonic == "add" and text.startswith("edx, "):
                    base = int(text[5:], 0)
                elif instruction.mnemonic == "mov" and re.fullmatch(r"ecx, \d+", text):
                    count = int(text[5:])
                elif instruction.mnemonic == "call" and text.endswith("+ 0x380]"):
                    _, slot, loop, volume, *_ = reversed(pushes[-6:])
                    calls.append((range(base, base + count) if slot == "edx" else int(slot, 0), loop, volume))
            return calls

        light, hiss, crackle, fade, switch = (SOUNDS[name] for name in ("light", "hiss", "crackle", "fade", "switch"))
        # on_switch_changed, turn_fire_place_off and RunUpdate.
        self.assertEqual(sound_calls(0x10001789, 0x10001859), [(switch, "0", "0x64"), (light[0], "0", "0x64")])
        self.assertEqual(sound_calls(0x10001320, 0x100013f7),
                         [(switch, "0", "0x64"), (fade[0], "0", "0x64"), (crackle, "0", "0x64")])
        self.assertEqual(sound_calls(0x10001408, 0x10001543), [(crackle, "0", "0x64"), (hiss[0], "1", "0x64")])

    def test_push_group_never_reads_the_queues_capacity(self):
        import capstone
        decoder = capstone.Cs(capstone.CS_ARCH_X86, capstone.CS_MODE_32)
        operands = [instruction.op_str for instruction in decoder.disasm(self.code(self.exe, 0x4ab297, 0x4ab3ce),
                                                                         0x4ab297)]
        # Both directions store a frame at the count and raise the count. Nothing reads the capacity at 0x94.
        self.assertIn("dword ptr [edx + eax*4], ecx", operands)
        self.assertIn("dword ptr [eax + ecx*4], edx", operands)
        self.assertEqual(operands.count("dword ptr [ecx + 0x90], eax") + operands.count("dword ptr [edx + 0x90], ecx"),
                         2)
        self.assertFalse([text for text in operands if "0x94" in text])
        initialized = [instruction.op_str for instruction in decoder.disasm(self.code(self.exe, 0x4f43f3, 0x4f442c),
                                                                            0x4f43f3)]
        self.assertIn("dword ptr [eax + 0x94], ecx", initialized)

    def test_the_switch_has_no_sound_list_in_the_stock_files(self):
        # Look for none.txt only among shipped resources. A save folder or mod can contain unrelated files.
        held = []
        for row in stock():
            path = GAME / row["install"]
            if path.name.lower() == "none.txt":
                held.append(path)
            elif path.suffix.lower() in (".env", ".toy", ".dll", ".exe"):
                try:
                    module = PeFile(path)
                except AssetError:
                    continue
                held += [(path, r.kind) for r in module.resources if str(r.name).upper() == "NONE"]
        self.assertEqual(held, [])


@unittest.skipUnless(os.environ.get("BABYZ_GAME_DIR"), "Set BABYZ_GAME_DIR to rebuilt Babyz files or an installation.")
class RebuiltFireplaceTests(FireplaceInputs):
    @classmethod
    def setUpClass(cls):
        cls.room = PeFile(GAME / FAMILY)

    @classmethod
    def tearDownClass(cls):
        del cls.room

    def test_family_room_fireplace_module(self):
        family = pefile.PE(data=self.room.data)
        self.check_module(FAMILY, family)
        self.assertEqual({address: text_at(family, address) for address in LITERALS}, LITERALS)
        imports = {item.address: item.name.decode() for entry in family.DIRECTORY_ENTRY_IMPORT
                   for item in entry.imports if item.name}
        self.assertEqual({address: imports[address] for address in IMPORTS}, IMPORTS)
        base = family.OPTIONAL_HEADER.ImageBase
        for (table, offset), expected in VTABLES.items():
            target, = struct.unpack("<I", self.code(family, table + offset, table + offset + 4))
            thunk = family.get_data(target - base, 6)
            # An import thunk is JMP [IAT entry].
            found = imports[struct.unpack_from("<I", thunk, 2)[0]] if thunk[:2] == b"\xff\x25" else target
            self.assertEqual(found, expected, f"{table:#x}+{offset:#x}")

    def test_the_fire_switch_and_sound_list(self):
        frames = frames_of(self.room, FIRE)
        starts = {name: named_frame(frames, FIRE, name) for name in GROUPS}
        self.assertEqual({name: (start, len(filmstrip_group(frames, start))) for name, start in starts.items()},
                         {"FireA": (0, 20), "FireB": (20, 12), "FireOn": (32, 8), "FireOff": (40, 7),
                          "FireNormal": (47, 1)})
        self.assertEqual({bounds(frame) for frame in frames}, {(542, 125, 732, 240)})
        # FireOff's last frame is the fire at rest.
        colors = indexed_bitmap(self.room.get("BMP", "FAMILYROOM"))[3]
        self.assertEqual(frame_image(frames[46], colors, ""), frame_image(frames[47], colors, ""))
        keys = frames_of(self.room, SWITCH)
        self.assertEqual([(frame["name"], bounds(frame)) for frame in keys], [(SWITCH_FRAME, (448, 92, 491, 129))])
        entry = next(r for r in self.room.resources if (r.kind, r.name) == ("TXT", SOUND_LIST))
        rows = [Path(row.strip().replace("\\", "/")).stem.upper() for row in sound_paths(self.room, entry)[1]]
        waves = {r.name for r in self.room.resources if r.kind == "WAV"}
        self.assertEqual({action: [rows[slot] for slot in slots] for action, slots in SOUNDS.items()}, {
            "light": ["ENV_FIREPLACETURNON01"], "hiss": ["ENV_FIREHISSLOOP"],
            "crackle": ["ENV_FIRECRACKLE1", "ENV_FIRECRACKLE2", "ENV_FIRECRACKLE3"], "fade": ["ENV_FIREHISSFADEOUT"],
            "switch": ["ENV_FIREPLACESWITCH02", "ENV_FIREPLACESWITCH04", "ENV_FIREPLACESWITCH05"]})
        self.assertTrue(set(rows) <= waves)

    def test_page_parts_from_the_installation(self):
        width, height, _, colors = indexed_bitmap(self.room.get("BMP", "FAMILYROOM"))
        language = next(r.language for r in self.room.resources if (r.kind, r.name) == ("BMP", "FAMILYROOM"))
        layer, scripts = fireplace_view(self.room, colors, width, height, language)
        self.assertTrue(layer.startswith(f'<svg class="fireplace" id="family-room-fire" viewBox="0 0 {width} '
                                         f'{height}" aria-hidden="true" data-fire-groups="FireA,0,20;FireB,20,12;'
                                         'FireOn,32,8;FireOff,40,7;FireNormal,47,1" data-switch="448,92,491,129">'))
        shown = re.findall(r'<image data-fire-frame="(\d+)" x', layer)
        self.assertEqual((len(re.findall(r"data-fire-frame=", layer)), shown), (48, ["47"]))
        self.assertIn('<image data-switch-frame="Key_State1" display="none" x="448" y="92" width="43" height="37"',
                      layer)
        sounds = re.search(r'id="fireplace-audio">(.*?)</script>', scripts)[1]
        self.assertEqual(sounds.count("data:audio/"), 9)


if __name__ == "__main__":
    unittest.main()
