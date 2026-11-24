"""Original-code evidence for the Sprite_Chew, Sprite_Toss and Beach Ball toy families."""
import os
import re
import struct
import unittest
from pathlib import Path

IMAGE = 0x10000000
EXE = 0x400000
# +2e4 bodies as [index, base, divisor]; divisor 0 is a constant SetAdjValue.
ROWS = {
    "Chewy Sneaker": (0x1110, 0x123C, [[2, 7, 0], [6, 3, 0], [7, 10, 0], [8, 35, 11], [9, 35, 11], [10, 50, 5], [11, 65, 11], [19, 90, 11], [23, 35, 11], [24, 35, 11], [26, 20, 11]]),
    "Leprechaun": (0x1110, 0x123C, [[2, 7, 0], [6, 3, 0], [7, 9, 0], [8, 35, 11], [9, 35, 11], [10, 60, 5], [11, 65, 11], [19, 90, 11], [23, 15, 11], [24, 35, 11], [26, 30, 11]]),
    "Wool Chew Doll": (0x1110, 0x123C, [[2, 7, 0], [6, 0, 0], [7, 10, 0], [8, 35, 11], [9, 35, 11], [10, 28, 5], [11, 65, 11], [19, 90, 11], [23, 15, 11], [24, 35, 11], [26, 15, 11]]),
    "Green Flying Disk": (0x1110, 0x1220, [[2, 34, 0], [6, 3, 0], [7, 8, 0], [8, 40, 11], [9, 75, 11], [10, 18, 5], [19, 55, 11], [25, 90, 11], [26, 35, 11], [34, 90, 11]]),
    "Yellow Flying Disk": (0x1110, 0x1220, [[2, 34, 0], [6, 4, 0], [7, 8, 0], [8, 40, 11], [9, 75, 11], [10, 18, 5], [19, 55, 11], [25, 90, 11], [26, 35, 11], [34, 90, 11]]),
    "Beach Ball": (0x12B0, 0x13E8, [[2, 1, 0], [6, 0, 0], [7, 8, 0], [8, 100, 0], [9, 15, 11], [10, 10, 0], [19, 45, 11], [23, 45, 11], [25, 90, 11], [26, 90, 11], [27, 90, 11], [35, 90, 11], [21, 30, 0]]),
    "Scarecrow Ragdoll": (0x12E0, 0x1410, [[2, 7, 0], [6, 3, 0], [7, 9, 0], [8, 35, 11], [9, 35, 11], [10, 60, 5], [11, 65, 11], [19, 90, 11], [23, 15, 11], [24, 35, 11], [26, 30, 11]]),
    "Unicorn": (0x12E0, 0x1410, [[2, 7, 0], [6, 3, 0], [7, 9, 0], [8, 35, 11], [9, 35, 11], [10, 60, 5], [11, 65, 11], [19, 90, 11], [23, 15, 11], [24, 35, 11], [26, 30, 11]]),
}
# Constant SetAdjValue (push value; push index; call [reg+190]) or a rand row
# (mov ecx,divisor; idiv; add edx,base; push edx; push index|ecx; call [ebx+190]).
ROW = re.compile(
    rb"\x6a(?P<v>[\x00-\x7f])\x6a(?P<i>[\x00-\x7f])(?:\x8b\xce)?\xff[\x90\x92\x93]\x90\x01\x00\x00"
    rb"|\xb9(?P<d>.)\x00\x00\x00\xf7\xf9(?:\x8b\xce)?\x83\xc2(?P<b>[\x00-\x7f])(?:\x8b\xce)?\x52(?:\x6a(?P<j>[\x00-\x7f])|\x51)(?:\x8b\xce)?\xff\x93\x90\x01\x00\x00",
    re.S,
)
# name: (root table RVA, allocation size, reference head offset, filmstrip prefix)
LAYOUTS = {
    "Chewy Sneaker": (0x249C, 0x3C74, 0x3C68, "Sprite_Chew_K1"),
    "Leprechaun": (0x249C, 0x3C74, 0x3C68, "Sprite_Chew_L1"),
    "Wool Chew Doll": (0x249C, 0x3C74, 0x3C68, "Sprite_Chew_W1"),
    "Green Flying Disk": (0x24AC, 0x3CCC, 0x3CC0, "Sprite_Toss_G1"),
    "Yellow Flying Disk": (0x24AC, 0x3CCC, 0x3CC0, "Sprite_Toss_Y1"),
    "Beach Ball": (0x34A0, 0x3C84, 0x3C78, "Sprite_Ball_B2"),
    "Scarecrow Ragdoll": (0x350C, 0x3C74, 0x3C68, "Sprite_Chew_R1"),
    "Unicorn": (0x350C, 0x3C74, 0x3C68, "Sprite_Chew_U1"),
}
# Ragdoll bodies as [start, end) RVAs with the EXE imports and module strings
# each one names, in address order.
RAGDOLL = {
    "Scarecrow Ragdoll": {
        0x198: (0x1410, 0x1494, [0x4A76F0, 0x435B00, "ScarecrowGrabbedStill", 0x4351A0, 0x647D28]),
        0x19C: (0x14A0, 0x1528, [0x4A7720, 0x435B00, "ScarecrowDropAnim", 0x4351A0, "ScarecrowRestingStill"]),
        0x200: (0x1570, 0x1676, [0x4A7EF0, 0x4BA5A0, 0x435B00, "ScarecrowGrabbedStill", 0x4351A0, 0x4BA5A0, 0x435B00, "ScarecrowRestingStill", 0x4351A0]),
        0x2CC: (0x1530, 0x1565, ["AwayA", 0x435010]),
    },
    "Unicorn": {
        0x198: (0x1410, 0x1494, [0x4A76F0, 0x435B00, "unicornGrabstill", 0x4351A0, 0x647D28]),
        0x19C: (0x14A0, 0x1570, [0x4A7720, 0x435B00, 0x490BC0, "unicornDropanim", 0x4351A0, "unicornReststill", "unicornDropBanim", 0x4351A0, "unicornRestBstill"]),
        0x200: (0x15C0, 0x16BF, [0x4A7EF0, 0x4BA5A0, 0x435B00, "unicornGrabstill", 0x4351A0, 0x435B00, "AwayA", 0x4351A0]),
        0x2CC: (0x1580, 0x15B5, ["AwayA", 0x435010]),
    },
}


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for local-asset integration tests")
class NativeToyClassFamilyEvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        import pefile
        root = Path(os.environ["PETZ_GAME_DIR"])
        cls.balls = ["Rubber Star Ball", "Hair Ball", "Tennis Ball", "Jingle Ball", "Soccer Ball", "Rubber Duo Ball", "Red And Yellow Circus Ball", "Striped Circus Ball", "Yarn Ball"]
        cls.toys = {name: pefile.PE(str(root / "Resource" / "Toyz" / f"{name}.toy")) for name in [*ROWS, *cls.balls, "Spider Snacks Box"]}
        cls.exe = pefile.PE(str(root / "Petz 5.exe"))
        cls.ordinals = {e.ordinal: e.address + EXE for e in cls.exe.DIRECTORY_ENTRY_EXPORT.symbols}

    def dword(self, address):
        return struct.unpack("<I", self.exe.get_data(address - EXE, 4))[0]

    def imports(self, pe):
        # IAT slot -> EXE export address (by ordinal) or the CRT function name.
        return {i.address: i.name.decode() if i.name else self.ordinals[i.ordinal] for e in pe.DIRECTORY_ENTRY_IMPORT for i in e.imports}

    def slot(self, pe, table, offset):
        # A module slot is its own body or a jmp [IAT] thunk to an EXE export.
        value = struct.unpack("<I", pe.get_data(table + offset, 4))[0]
        code = pe.get_data(value - IMAGE, 6)
        return self.imports(pe)[struct.unpack("<I", code[2:])[0]] if code[:2] == b"\xff\x25" else value

    def references(self, pe, start, end):
        # Relocated absolute operands in [start, end): imports or module strings.
        imports, out = self.imports(pe), []
        for block in pe.DIRECTORY_ENTRY_BASERELOC:
            for entry in block.entries:
                if entry.type and start <= entry.rva < end:
                    target = struct.unpack("<I", pe.get_data(entry.rva, 4))[0]
                    text = pe.get_data(target - IMAGE, 32).split(b"\0")[0]
                    out.append((entry.rva, imports[target] if target in imports else text.decode() if text and all(0x20 < c < 0x7F for c in text) else target))
        return [value for _, value in sorted(out)]

    def double(self, address):
        return struct.unpack("<d", self.exe.get_data(address - EXE, 8))[0]

    def test_property_rows_decode_from_module_bytes(self):
        for name, (start, end, expected) in ROWS.items():
            code = self.toys[name].get_data(start, end - start)
            rows = [[m["i"][0], m["v"][0], 0] if m["v"] is not None else [m["j"][0] if m["j"] is not None else m["d"][0], m["b"][0], m["d"][0]] for m in ROW.finditer(code)]
            self.assertEqual(rows, expected, name)
            self.assertEqual(code[:4], b"\x8a\x44\x24\x04", name)  # mov al,[esp+4]: false skips every row

    def test_getsprite_allocation_head_and_filmstrip(self):
        for name, (root, size, head, film) in LAYOUTS.items():
            pe = self.toys[name]
            exports = {e.name.decode(): e.address for e in pe.DIRECTORY_ENTRY_EXPORT.symbols}
            code = pe.get_data(exports["GetSprite"], 0x120)
            self.assertIn(b"\x68" + struct.pack("<I", size), code, name)
            self.assertIn(struct.pack("<I", head), code, name)
            self.assertIn(struct.pack("<I", IMAGE + root), code, name)
            self.assertIn(film.encode() + b"\0", pe.get_memory_mapped_image(), name)

    def test_exe_class_slots(self):
        # Sprite_Chew differs from ToySprite in +274 SetUsed; Sprite_Toss in +19c, +2ec and Host+8.
        toy, chew, toss = 0x5AB954, 0x5AD220, 0x5B4A30
        self.assertEqual([self.dword(chew + 0x274), self.dword(toy + 0x274)], [0x495AA0, 0x4A88F0])
        self.assertEqual([self.dword(toss + 0x19C), self.dword(toss + 0x2EC), self.dword(0x5B49FC + 8)], [0x4A5720, 0x4A5890, 0x4A5240])
        self.assertEqual([self.dword(0x5AD1EC + 8), self.dword(0x5AB920 + 8)], [0x58BD00, 0x58BD00])
        self.assertEqual([self.double(a) for a in (0x5B49B0, 0x5B49B8, 0x5B49C0, 0x5B49C8, 0x5B49D0, 0x5AA3A8)],
                         [3.141592653589793, 1.5707963267948966, 6.283185307179586, 30.0, 20.0, 10.0])
        # Toss constructor: an empty +3c7d group name copied from 658824.
        self.assertIn(b"\xbf" + struct.pack("<I", 0x658824), self.exe.get_data(0x4A5060 - EXE, 0x120))
        self.assertEqual(self.exe.get_data(0x658824 - EXE, 1), b"\0")
        # SetFlyingLoop: UsedB when looping, else rand%4 picks UsedA on zero.
        body = self.exe.get_data(0x4A5890 - EXE, 0x60)
        self.assertIn(b"\x25\x03\x00\x00\x80", body)
        self.assertEqual(self.exe.get_data(0x645114 - EXE, 6), b"UsedB\0")

    def test_disk_modules_differ_only_in_adjective6(self):
        green, yellow = self.toys["Green Flying Disk"], self.toys["Yellow Flying Disk"]
        a, b = green.get_data(0x1110, 0x200), yellow.get_data(0x1110, 0x200)
        self.assertEqual([i for i, (x, y) in enumerate(zip(a, b)) if x != y], [0x20])

    def test_beach_ball_sound_matches_soccer_and_sector_uses_max(self):
        def masked(pe, start, length):
            code = bytearray(pe.get_data(start, length))
            for block in pe.DIRECTORY_ENTRY_BASERELOC:
                for entry in block.entries:
                    if entry.type and start <= entry.rva < start + length:
                        code[entry.rva - start:entry.rva - start + 4] = b"\0\0\0\0"
            return bytes(code)
        beach, soccer = self.toys["Beach Ball"], self.toys["Soccer Ball"]
        self.assertEqual(masked(beach, 0x16D0, 0xA4), masked(soccer, 0x1280, 0xA4))
        # Static initializer copies pi; the sector clamp keeps the larger of value and 3.
        self.assertEqual(struct.unpack("<d", beach.get_data(0x3410, 8))[0], 3.141592653589793)
        self.assertEqual(beach.get_data(0x16A1, 13), b"\x83\xf8\x03\x8d\x44\x24\x04\x7f\x04\x8d\x44\x24\x08")
        names = []
        for pointer in struct.unpack("<12I", beach.get_data(0x4140, 48)):
            names.append(beach.get_data(pointer - IMAGE, 16).split(b"\0")[0].decode())
        self.assertEqual(names, ["Aggressive", "UsedA", "UsedB", "UsedE", "UsedF", "UsedC", "UsedD", "UsedG", "UsedH", "Sprite_Ball_B2", "XDownload", "XDownload"])


    def test_ragdoll_modules_override_their_sprite_chew_slots(self):
        for name, bodies in RAGDOLL.items():
            pe = self.toys[name]
            # GetSprite calls the Sprite_Chew constructor (ordinal 712).
            exports = {e.name.decode(): e.address for e in pe.DIRECTORY_ENTRY_EXPORT.symbols}
            self.assertIn(0x495910, self.references(pe, exports["GetSprite"], exports["GetSprite"] + 0x110), name)
            own = [slot for slot in range(0, 0x2EC, 4) if self.slot(pe, 0x350C, slot) != self.dword(0x5AD220 + slot)]
            self.assertEqual(own, [0, 0x40, 0x198, 0x19C, 0x200, 0x2A8, 0x2CC, 0x2E0, 0x2E4], name)
            self.assertEqual([self.slot(pe, 0x34D8, slot) for slot in range(0, 0x30, 4)], [self.dword(0x5AD1EC + slot) for slot in range(0, 0x30, 4)], name)
            self.assertEqual([self.slot(pe, 0x350C, slot) for slot in (0x274, 0x2C, 0x1A0, 0x208)], [0x495AA0, 0x4A8040, 0x4A7780, 0x4A83A0], name)
            for slot, (start, end, expected) in bodies.items():
                self.assertEqual(self.slot(pe, 0x350C, slot), IMAGE + start, (name, hex(slot)))
                self.assertEqual(self.references(pe, start, end), expected, (name, hex(slot)))
            # +2cc ends like ToySprite 4ebbe0: the comment index plus the offset goes to +2d0.
            self.assertEqual(pe.get_data(bodies[0x2CC][1] - 0x14, 0x14), self.exe.get_data(0x4EBC00 - EXE, 0x14), name)
            # +2e0 names its art and builds both filmstrips with module tables 100034a0/1000347c.
            art = "Chew_R1" if name == "Scarecrow Ragdoll" else "Chew_U1"
            self.assertEqual(self.references(pe, 0x1110, 0x12BC).count(art), 8, name)
            body = pe.get_data(0x1110, 0x1B0)
            self.assertEqual(body.count(b"\xc7\x07" + struct.pack("<I", IMAGE + 0x34A0)), 2, name)
            self.assertEqual(body.count(b"\xc7\x47\x08" + struct.pack("<I", IMAGE + 0x347C)), 2, name)
        self.assertEqual(self.exe.get_data(0x646538 - EXE, 6), b"AwayA\0")
        # Scarecrow +40 is Spider Snacks' body; the Unicorn's writes +140..+14c itself and only calls +4c.
        self.assertEqual(self.toys["Scarecrow Ragdoll"].get_data(0x1880, 0x96), self.toys["Spider Snacks Box"].get_data(0x1B80, 0x96))
        unicorn = self.toys["Unicorn"].get_data(0x18C0, 0x7E)
        for code in (b"\x89\x99\x40\x01\x00\x00", b"\x89\x81\x44\x01\x00\x00", b"\x89\xb9\x48\x01\x00\x00", b"\x89\xa9\x4c\x01\x00\x00", b"\xff\x50\x4c\x8b"):
            self.assertIn(code, unicorn)
        self.assertEqual(unicorn[-3:], b"\xc2\x0c\x00")
        self.assertEqual(unicorn.count(b"\xff\x50"), 1)
        # The Unicorn's ungrabbed removal pushes AwayA on +3c60.
        self.assertEqual(self.toys["Unicorn"].get_data(0x16AA, 7), b"\x8b\x8e\x60\x3c\x00\x00\x68")

    def test_ragdoll_foley_jump_tables(self):
        def table(pe, address, count):
            return [value - IMAGE for value in struct.unpack(f"<{count}I", pe.get_data(address, 4 * count))]
        surface = b"\xff\x90\xac\x02\x00\x00"
        # Scarecrow: 0 -> id0, 1/4 -> surface then id1, 2/5 -> id2, 3 -> PlayFoleySound.
        scare = self.toys["Scarecrow Ragdoll"]
        self.assertEqual(table(scare, 0x1718, 6), [0x16C0, 0x1696, 0x16E0, 0x1700, 0x1696, 0x16E0])
        self.assertIn(surface, scare.get_data(0x1696, 10))
        for start, sound in ((0x16C0, 0), (0x16A0, 1), (0x16E0, 2)):
            self.assertIn(b"\x6a" + bytes([sound]) + b"\x50", scare.get_data(start, 0x20))
        self.assertEqual(self.references(scare, 0x1700, 0x1712), [0x4A8CE0])
        # Unicorn: 0/2 -> rand%2+1, 1/4 -> surface then id0, 3 -> PlayFoleySound.
        uni = self.toys["Unicorn"]
        self.assertEqual(table(uni, 0x175C, 5), [0x1710, 0x16E6, 0x1710, 0x1747, 0x16E6])
        self.assertIn(surface, uni.get_data(0x16E6, 10))
        self.assertIn(b"\x6a\x00\x50", uni.get_data(0x16F0, 0x20))
        self.assertIn(b"\x25\x01\x00\x00\x80", uni.get_data(0x1710, 0x37))
        self.assertEqual(self.references(uni, 0x1710, 0x175C), ["rand", 0x4A8CE0])

    def test_plush_modules_recorded_layout(self):
        # Not ported: the plush toys stay at spawnUnknownNativeToy. These pin the facts petz/world/toys-in-the-port.md records.
        root = Path(os.environ["PETZ_GAME_DIR"]) / "Resource" / "Toyz"
        import pefile
        for name, size, table, classes in (("Catz Plush", 0x3CB4, 0x5568, ["GoalCatPlushToy", "PlanCatPlushToy", "StateCatPlushToyDropSprite"]),
                                           ("Dogz Plush", 0x3CAC, 0x4548, ["GoalDogPlushToy", "PlanDogPlushToy"]),
                                           ("Parrot Plush", 0x3CAC, 0x4548, ["GoalParrotPlushToy", "PlanParrotPlushToy"])):
            pe = pefile.PE(str(root / f"{name}.toy"))
            exports = {e.name.decode(): e.address for e in pe.DIRECTORY_ENTRY_EXPORT.symbols}
            self.assertIn(b"h" + struct.pack("<I", size), pe.get_data(exports["GetSprite"], 0x40), name)
            own = [slot for slot in range(0, 0x2EC, 4) if self.slot(pe, table, slot) != self.dword(0x5AD220 + slot)]
            self.assertEqual(own, [0, 0x1EC, 0x274, 0x2A8, 0x2E4], name)
            image = pe.get_memory_mapped_image()
            for cls in classes:
                self.assertIn(f".?AV{cls}@@".encode(), image, name)
        catz = pefile.PE(str(root / "Catz Plush.toy"))
        self.assertEqual(self.slot(catz, 0x5534, 8), IMAGE + 0x1700)
        body = self.references(catz, 0x1A70, 0x1C36)
        for item in (0x5A76E0, "timeGetTime", 0x47D2F0):
            self.assertIn(item, body)

    def test_standard_balls_publish_toy_sprite_release(self):
        # Every Sprite_Ball module's +19c is ToySprite::RunClicksDropped 4ebb50.
        for name in self.balls:
            table = 0x34A0 if name == "Yarn Ball" else 0x249C
            self.assertEqual(self.slot(self.toys[name], table, 0x19C), 0x4EBB50, name)


if __name__ == "__main__":
    unittest.main()
