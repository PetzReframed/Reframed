"""Original evidence for Options > Cleanup (command 0x4e2e).

4046b0's arm (404a2d..404aec) takes Get_g_Case (4e0950) into a SpriteReference
local, calls Case +2ec CleanUpPlaypen(1) (4e2f70), retires the local, runs
Sprite_CClo::NukeClot (4e6c20) on g_CClo (66ab98), takes a second reference and
calls Case +2f0 DestroyAllToys (4e31a0). Every built toy class, in the EXE and
in its .toy module table, answers the slots these bodies reach with the shared
AlpoSprite bodies (Sprite_Spra +6c is 499cc0)."""
from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

from capstone import Cs, CS_ARCH_X86, CS_MODE_32
import pefile
from server.petz.assets import PeFile

SLOTS = (0x20, 0x24, 0x68, 0x6c, 0x144, 0x178, 0x18c, 0x1bc, 0x1c4)
TOY = dict(zip(SLOTS, (0x4CFDB0, 0x4B2670, 0x420C90, 0x4A85E0, 0x4205B0, 0x420680, 0x4206C0, 0x4A7BB0, 0x4206F0)))
SPRA = {**TOY, 0x6c: 0x499CC0}
# Root tables of every class the port builds that the toy passes can reach.
EXE_TOYS = {
    0x5AB954: TOY, 0x5BC1C8: TOY, 0x5AB600: TOY, 0x5AC3E8: TOY, 0x5AC7A8: TOY, 0x5ACB30: TOY, 0x5AD220: TOY,
    0x5AD5AC: TOY, 0x5AF5F8: TOY, 0x5AF94C: TOY, 0x5B0040: TOY, 0x5B0E28: TOY, 0x5B073C: TOY, 0x5B1998: TOY,
    0x5B1D20: TOY, 0x5B2098: TOY, 0x5B3548: TOY, 0x5B389C: SPRA, 0x5B3C18: TOY, 0x5B4350: TOY, 0x5B46A4: TOY,
    0x5B4A30: TOY, 0x5B4DA8: TOY, 0x5AEEC0: TOY,
}
# Built .toy modules: their own root table (and treat, crumb or mist table) RVAs.
STAR = (0x249C,)
MODULES = {
    "Auto-Rolling Ball": (0x4530,), "Bacon Treat Box": (0x3880, 0x352C), "Beach Ball": (0x34A0,),
    "Beef Treat Box": (0x3870, 0x351C), "Blue Dog Brush": (0x249C,), "Blue Dog Food Bowl": (0x24B4,),
    "Blue Pillow": (0x24FC,), "Bone Treat Box": (0x3870, 0x351C), "Bone": (0x24CC,), "Brown Water Bowl": (0x24B4,),
    "Candy Hearts": (0x3870, 0x351C), "Catz Plush": (0x5568,), "Cheese": (0x3860, 0x350C), "Chewy Sneaker": (0x249C,),
    "Chicken Treat Box": (0x3870, 0x351C), "Cotton Candy Treat Box": (0x3880, 0x352C), "Cuckoo Clock": (0x24A0,),
    "Dogz Plush": (0x4548,), "Driftwood": (0x24E4,), "Enchanted Box": (0x65A8,), "Fish Bone": (0x24CC,),
    "Fish Treat Box": (0x3870, 0x351C), "Flea Spray Bottle": (0x3870, 0x351C), "Gray Dog Food Bowl": (0x24B4,),
    "Green Cat Food Bowl": (0x24B4,), "Green Flying Disk": (0x24AC,), "Hair Ball": STAR,
    "Healthy Treat Box": (0x3870, 0x351C), "Hearts Mug": (0x24C0,), "Jingle Ball": STAR, "Leprechaun": (0x249C,),
    "Love Potion Bottle": (0x38B4, 0x3560), "Milk Bottle": (0x24DC,), "Music Box": (0x6598,),
    "Olive Treat Dish": (0x3888, 0x3534), "Parrot Plush": (0x4548,), "Perfume Spray Bottle": (0x3870, 0x351C),
    "Plate of Leftovers": (0x24B4,), "Popcorn Treat Box": (0x3880, 0x352C), "Red And Yellow Circus Ball": STAR,
    "Red Cat Food Bowl": (0x24B4,), "Rubber Duo Ball": STAR, "Rubber Star Ball": STAR, "Scarecrow Ragdoll": (0x350C,),
    "Soccer Ball": STAR, "Spider Snacks Box": (0x3880, 0x352C), "Stars Mug": (0x24C0,), "Stick": (0x24E4,),
    "Striped Circus Ball": STAR, "Striped Mug": (0x24C0,), "Tennis Ball": STAR, "Tug Toy": (0x24DC,), "Unicorn": (0x350C,),
    "Water Spray Bottle": (0x3870, 0x351C), "White Pillow": (0x24FC,), "White Water Bowl": (0x24B4,),
    "Wool Chew Doll": (0x249C,), "Wool Scratching Post": (0x249C,), "Yarn Ball": (0x34A0,), "Yellow Flying Disk": (0x24AC,),
    "Yellow Picture Frame": (0x249C,),
}
SPRAY_MODULES = {"Water Spray Bottle", "Flea Spray Bottle", "Perfume Spray Bottle", "Love Potion Bottle"}


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original evidence")
class NativeCaseCleanupTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.root = Path(os.environ["PETZ_GAME_DIR"])
        cls.pe = PeFile(cls.root / "Petz 5.exe")
        if sha256(cls.pe.data).hexdigest() != "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab":
            raise AssertionError("Cleanup evidence requires the verified original")
        cls.exe = pefile.PE(str(cls.root / "Petz 5.exe"))
        cls.exports = {s.ordinal: 0x400000 + s.address for s in cls.exe.DIRECTORY_ENTRY_EXPORT.symbols}
        cls.names = {s.name: 0x400000 + s.address for s in cls.exe.DIRECTORY_ENTRY_EXPORT.symbols if s.name}

    def read(self, start, end):
        offset = self.pe.rva_offset(start - 0x400000, end - start)
        return self.pe.data[offset:offset + end - start]

    def dword(self, address):
        return struct.unpack("<I", self.read(address, address + 4))[0]

    def check(self, start, end, expected):
        body = {row.address: (row.mnemonic, row.op_str)
                for row in Cs(CS_ARCH_X86, CS_MODE_32).disasm(self.read(start, end), start)}
        for address, instruction in expected:
            with self.subTest(address=hex(address)):
                self.assertEqual(body[address], instruction)

    def test_bodies_and_exports(self):
        for start, end, digest in (
            (0x404A2D, 0x404AEF, "0c0b43af3800c93e2d4ed5a25a3db28b3162324d03ba4d4edd7b8dc3935e7b40"),
            (0x4E2F70, 0x4E3194,
             "db7f2242d93240b1161ff7174aea66d56d6ba36f1200b1e0f2dd1f4f151fc21a"), (0x4E31A0, 0x4E32A3,
             "0720db273de8da4dfe117bb1aa4089f748a931a9a9f581f41c0316c489a32fa9"), (0x4E6C20, 0x4E6D2B,
             "494edc26f5b076bae71cc3c60a189a2728afe76709419e71ca37da2c6a535772"),
            (0x4A7BB0, 0x4A7C55,
             "774990ad5c63ed61aea33775be7592cf5f84a6f8ea9b2519c0d47e397f6f7f80"), (0x4A85E0, 0x4A8620,
             "1051a1356b8c00420416987065dfd0797fcd47188050f885f9f4debc8a643c8f"), (0x499CC0, 0x499CE5,
             "899c27cc1013f03272a03d717cc6fe4b80b2c06e34d236a73447be9ab9b46a38"),
        ):
            with self.subTest(start=hex(start)):
                self.assertEqual(sha256(self.read(start, end)).hexdigest(), digest)
        for name, address in ((b"?CleanUpPlaypen@Sprite_Case@@UAEX_N@Z", 0x4E2F70),
                              (b"?DestroyAllToys@Sprite_Case@@UAEXXZ", 0x4E31A0),
                              (b"?NukeClot@Sprite_CClo@@QAEXXZ", 0x4E6C20),
                              (b"?g_CClo@@3PAVSprite_CClo@@A", 0x66AB98)):
            self.assertEqual(self.names[name], address)
        # Small shared bodies: GetCaseable, GetSaveable, GetAdjValue, GetCleanUpOrder, IsToy, false, GetShouldIBeDeleted.
        for address, code in ((0x4205B0, "8a815d360000c3"), (0x420680, "8a816a360000c3"),
                              (0x4206C0, "8b4424048b8481c43a0000c20400"), (0x4206F0, "8b81983b0000c3"),
                              (0x4CFDB0, "b001c3"), (0x4B2670, "32c0c3"), (0x420C90, "8a81c8010000c3")):
            with self.subTest(body=hex(address)):
                self.assertEqual(self.read(address, address + len(code) // 2).hex(), code)

    def test_command_arm(self):
        # 0x4e2e indexes the 4049f2 jump table at its third entry.
        self.assertEqual(self.read(0x404E84 + 4, 0x404E85 + 4)[0], 2)
        self.assertEqual(self.dword(0x404E40 + 8), 0x404A2D)
        self.check(0x404A2D, 0x404AEF, (
            (0x404A32, ("call", "0x4e0950")), (0x404A3A, ("mov", "ecx, dword ptr [eax + 0xc]")), (0x404A3D, ("push", "1")),
            (0x404A49, ("call", "dword ptr [edx + 0x2ec]")), (0x404A61, ("mov", "dword ptr [esp + 8], 0x5a76ac")),
            (0x404A8D, ("mov", "ecx, dword ptr [0x66ab98]")), (0x404A93, ("call", "0x4e6c20")),
            (0x404A9D, ("call", "0x4e0950")), (0x404AB2, ("call", "dword ptr [edx + 0x2f0]")), (0x404ADC, ("mov", "al, 1")),
        ))

    def test_clean_up_playpen(self):
        self.check(0x4E2F70, 0x4E3194, (
            # Pets: PetzMatch, 41b990 flags 2; held by an AlpoSprite (Host->AlpoSprite cast) or holding (+330c), not leaving (+3e0c): +918.
            (0x4E2FB6, ("mov", "dword ptr [esp + 0x18], 0x5a76e0")), (0x4E2FCC, ("push", "2")), (0x4E2FDA, ("call", "0x41b990")),
            (0x4E3001, ("mov", "eax, dword ptr [eax + 0x3b64]")), (0x4E300C, ("push", "0x63bfb0")), (0x4E3011, ("push", "0x63bf30")),
            (0x4E302B, ("cmp", "dword ptr [eax + 0x330c], ebx")), (0x4E303A, ("cmp", "byte ptr [ecx + 0x3e0c], bl")),
            (0x4E3044, ("call", "dword ptr [edx + 0x918]")),
            # Toys: ToyzMatch, flags 0x18; four passes of +144, +1c4 == pass, !+1bc(Case) -> Case Host +14(toy, 0).
            (0x4E3058, ("mov", "dword ptr [esp + 0x1c], 0x5b696c")), (0x4E306E, ("push", "0x18")),
            (0x4E30A7, ("call", "dword ptr [edx + 0x144]")), (0x4E30BA, ("call", "dword ptr [edx + 0x1c4]")),
            (0x4E30C2, ("jne", "0x4e30f0")), (0x4E30C8, ("push", "ebp")), (0x4E30CE, ("call", "dword ptr [edx + 0x1bc]")),
            (0x4E30DC, ("mov", "eax, dword ptr [ebp + 0x3430]")), (0x4E30E8, ("push", "ebx")), (0x4E30ED, ("call", "dword ptr [eax + 0x14]")),
            # Every pass: adjective 2 == 16 -> +6c(1).
            (0x4E30F4, ("push", "2")), (0x4E30FB, ("call", "dword ptr [edx + 0x18c]")), (0x4E3101, ("cmp", "eax, 0x10")),
            (0x4E310A, ("push", "1")), (0x4E3111, ("call", "dword ptr [edx + 0x6c]")), (0x4E3118, ("cmp", "edi, 4")),
            # Argument set: !+178 -> +6c(1); then SetSize(+3c60).
            (0x4E3126, ("cmp", "al, bl")), (0x4E313E, ("call", "dword ptr [edx + 0x178]")), (0x4E3153, ("call", "dword ptr [edx + 0x6c]")),
            (0x4E3159, ("mov", "eax, dword ptr [ebp + 0x3c60]")), (0x4E3162, ("call", "0x4e2b90")), (0x4E317B, ("call", "0x463fe0")),
        ))

    def test_destroy_all_toys_and_nuke_clot(self):
        self.check(0x4E31A0, 0x4E32A3, (
            (0x4E31EB, ("mov", "dword ptr [esp + 0x14], 0x5b696c")), (0x4E31FB, ("push", "ebx")),
            (0x4E3202, ("lea", "ecx, [esi + 0x3430]")), (0x4E320D, ("call", "0x4c0c90")),
            (0x4E3212, ("mov", "dword ptr [esp + 0x14], 0x5a76d0")), (0x4E3266, ("push", "1")), (0x4E326D, ("call", "dword ptr [edx + 0x6c]")),
        ))
        self.check(0x4E6C20, 0x4E6D2B, (
            (0x4E6C65, ("mov", "dword ptr [esp + 0x18], 0x5bac88")), (0x4E6C7B, ("push", "8")), (0x4E6C89, ("call", "0x41b990")),
            (0x4E6CE1, ("add", "edi, 0x3430")), (0x4E6CEB, ("mov", "eax, dword ptr [edi]")), (0x4E6CF4, ("call", "dword ptr [eax + 0x14]")),
        ))
        # ToyzMatch::Test asks +20, ClotMatch::Test +24, PetzMatch::Test +10; all screen through 4c9350 (+68 first).
        for table, test, slot in ((0x5B696C, 0x4C1C50, 0x20), (0x5BAC88, 0x4E6DF0, 0x24), (0x5A76E0, 0x405940, 0x10)):
            self.assertEqual([self.dword(table + 12), self.dword(table + 20)], [0x4C9350, test])
            self.check(test, test + 12, ((test + 6, ("call", f"dword ptr [eax + {hex(slot)}]")),))
        self.check(0x4C9350, 0x4C9370, ((0x4C9360, ("call", "dword ptr [eax + 0x68]")), (0x4C9367, ("cmp", "dword ptr [edi + 0xc], 2"))))

    def test_get_is_inside_and_deletion_bodies(self):
        self.check(0x4A7BB0, 0x4A7C55, (
            (0x4A7BB4, ("mov", "eax, dword ptr [esi + 0x3b64]")), (0x4A7BC0, ("push", "0x643c98")), (0x4A7BDA, ("xor", "al, al")),
            (0x4A7BEC, ("push", "0x63bfb0")), (0x4A7C09, ("cmp", "eax, edi")), (0x4A7C0E, ("mov", "al, 1")),
            (0x4A7C3A, ("call", "dword ptr [edx + 0x1bc]")),
            # Neither an Area nor an AlpoSprite holder: the call goes through a null object.
            (0x4A7C45, ("xor", "eax, eax")), (0x4A7C4A, ("mov", "edx, dword ptr [eax]")),
        ))
        self.check(0x4A85E0, 0x4A8620, ((0x4A85EC, ("mov", "al, byte ptr [esi + 0x3b68]")), (0x4A8613, ("mov", "byte ptr [esi + 0x1c8], bl"))))
        self.check(0x499CC0, 0x499CE5, ((0x499CC8, ("mov", "ecx, dword ptr [esi + 0x3c68]")), (0x499CD5, ("call", "dword ptr [eax + 0x6c]")),
                                        (0x499CDB, ("call", "0x4a85e0"))))
        # Type descriptors: 643c98 Area, 63bf30 Host, 63bfb0 AlpoSprite.
        for address, name in ((0x643C98, b".?AVArea@@"), (0x63BF30, b".?AVHost@@"), (0x63BFB0, b".?AVAlpoSprite@@")):
            self.assertEqual(self.read(address + 8, address + 8 + len(name)), name)

    def test_case_pet_and_toy_tables(self):
        self.assertEqual([self.dword(0x5BA5C8 + 0x2EC), self.dword(0x5BA5C8 + 0x2F0)], [0x4E2F70, 0x4E31A0])
        self.assertEqual([self.dword(0x5BA594 + 0x14), self.dword(0x5BA968 + 0x14)], [0x4E2560, 0x4E6510])
        for pet in (0x5B7E28, 0x5B88C0, 0x5B92D8):
            self.assertEqual([self.dword(pet + s) for s in (0x10, 0x20, 0x68, 0x6c, 0x1bc, 0x918)],
                             [0x4CFDB0, 0x4B2670, 0x420C90, 0x4D3CD0, 0x4A7BB0, 0x57E600])
        # Room objects that the enumerations visit answer IsToy false (Lair, Case, Door, Mouse, Banner).
        for table in (0x5B0AC0, 0x5BA5C8, 0x5BAD18, 0x5B7124, 0x5B60A0, 0x5BBE20):
            self.assertEqual([self.dword(table + s) for s in (0x20, 0x24, 0x68, 0x1bc)], [0x4B2670, 0x4B2670, 0x420C90, 0x4A7BB0])
        for table, expected in EXE_TOYS.items():
            with self.subTest(table=hex(table)):
                self.assertEqual({s: self.dword(table + s) for s in SLOTS}, expected)
        # A held toy released over the Mouse asks its drop test and GetIsInside: Alpo 4a7890/4a7bb0.
        self.assertEqual([self.dword(0x5B7124 + 0x1A4), self.dword(0x5B7124 + 0x1BC)], [0x4A7890, 0x4A7BB0])
        # Only the two clothing classes answer IsClothing.
        for table in (0x5AD948, 0x5ADCAC):
            self.assertEqual([self.dword(table + 0x20), self.dword(table + 0x24)], [0x4CFDB0, 0x4CFDB0])

    def test_built_module_tables_import_the_shared_bodies(self):
        for name, roots in MODULES.items():
            path = self.root / "Resource" / "Toyz" / f"{name}.toy"
            pe = pefile.PE(str(path))
            base = pe.OPTIONAL_HEADER.ImageBase
            imports = {i.address: i.ordinal for d in pe.DIRECTORY_ENTRY_IMPORT for i in d.imports}

            def target(va):
                raw = pe.get_data(va - base, 6)
                self.assertEqual(raw[:2], b"\xff\x25", f"{name} slot is not an EXE import")
                return self.exports[imports[struct.unpack("<I", raw[2:])[0]]]
            for index, rva in enumerate(roots):
                expected = SPRA if name in SPRAY_MODULES and index == 0 else TOY
                with self.subTest(module=name, table=hex(rva)):
                    self.assertEqual({s: target(struct.unpack("<I", pe.get_data(rva + s, 4))[0]) for s in SLOTS}, expected)


if __name__ == "__main__":
    unittest.main()
