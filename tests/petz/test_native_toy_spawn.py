"""Original-module evidence for runtime toy spawning (Fish Bone, Hair Ball, switchSprite+10)."""
import os
import struct
import unittest
from pathlib import Path

IMAGE = 0x10000000


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for local-asset integration tests")
class NativeToySpawnEvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        import pefile
        cls.root = Path(os.environ["PETZ_GAME_DIR"])
        cls.toys = {name: pefile.PE(str(cls.root / "Resource" / "Toyz" / f"{name}.toy")) for name in ("Bone", "Fish Bone", "Rubber Star Ball", "Hair Ball")}
        cls.exe = pefile.PE(str(cls.root / "Petz 5.exe"), fast_load=True)

    def slots(self, name, table):
        pe = self.toys[name]
        imports = {s.address: s.name or s.ordinal for d in pe.DIRECTORY_ENTRY_IMPORT for s in d.imports}
        result = []
        for index in range(0x100):
            pointer = struct.unpack("<I", pe.get_data(table + index * 4, 4))[0]
            if not IMAGE + 0x1000 <= pointer < IMAGE + 0x2000:
                break
            body = pe.get_data(pointer - IMAGE, 6)
            result.append(imports[struct.unpack("<I", body[2:])[0]] if body[:2] == b"\xff\x25" else ("local", pointer - IMAGE))
        return result

    def differing(self, first, second, table):
        a, b = self.slots(first, table), self.slots(second, table)
        self.assertEqual(len(a), len(b))
        return [index * 4 for index, (x, y) in enumerate(zip(a, b)) if x != y]

    def test_fish_bone_reuses_bone_tables_except_destructor_event_sound_and_static_name(self):
        self.assertEqual(self.differing("Bone", "Fish Bone", 0x24CC), [0, 0x2A8])
        self.assertEqual(self.slots("Fish Bone", 0x24CC)[0x2E4 // 4], self.slots("Bone", 0x24CC)[0x2E4 // 4])
        self.assertEqual(self.toys["Bone"].get_data(0x1110, 0x140), self.toys["Fish Bone"].get_data(0x1110, 0x140))
        self.assertEqual(self.toys["Fish Bone"].get_data(0x3064, 8), b"Bone_F1\0")

    def test_hair_ball_reuses_star_tables_with_its_own_properties_and_event_sound(self):
        self.assertEqual(self.differing("Rubber Star Ball", "Hair Ball", 0x249C), [0, 0x2A8])
        self.assertNotEqual(self.toys["Rubber Star Ball"].get_data(0x1110, 0x160), self.toys["Hair Ball"].get_data(0x1110, 0x160))

    def test_switch_sprite_descriptor_spawns_stick_or_bone_through_download_load(self):
        code = self.exe.get_data(0x56C6A0 - 0x400000, 0x100)
        for operand in (0x65129C, 0x64A71C, 0x648A40, 0x640B10, 0x63FAC4):
            self.assertIn(struct.pack("<I", operand), code)
        self.assertIn(b"\xe8" + struct.pack("<i", 0x463600 - 0x56C713), code)
        strings = {address: self.exe.get_data(address - 0x400000, 32).split(b"\0")[0] for address in (0x65129C, 0x64A71C, 0x64C930, 0x64C910)}
        self.assertEqual(strings, {0x65129C: b"Stick", 0x64A71C: b"Bone", 0x64C930: b"\\Resource\\Toyz\\Fish Bone.toy", 0x64C910: b"\\Resource\\Toyz\\Hair Ball.toy"})


if __name__ == "__main__":
    unittest.main()
