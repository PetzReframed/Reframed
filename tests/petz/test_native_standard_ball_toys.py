"""Original-module evidence for the standard Sprite_Ball toys that construct as the Rubber Star layout."""
import hashlib
import os
import struct
import unittest
from pathlib import Path

IMAGE = 0x10000000
STAR_EVENT_SOUND = "3b66c104e6d1a965a52b518a43154a27f9d62fea4c2bf09c29b392ff6fde8af9"
FORWARD_EVENT_SOUND = "9a7e06c91b8b111810fc851254b8d301b7fd9c39086c0fba3c06ffe1a2aa5110"
# name: (+2e4 end, +2e4 sha256, +2a8 rva, +2a8 end, +2a8 sha256, root slots that differ from Rubber Star)
BALLS = {
    "Tennis Ball": (0x1276, "a4b5bbb5f1e6dd20c54d67aa96e751ab7b9c0c53b7d0581bd52534e621b0f32e", 0x1280, 0x12D3, STAR_EVENT_SOUND, [0, 0x2A8]),
    "Jingle Ball": (0x123D, "a6dd5cb9fdbc0b394a7b4f506286c327e31f834e80c6befb34e1cdd0dd007835", 0x1240, 0x12E5, "4d2036bad08110bf48eab2584eb98d97cf6239e923fcb8127beb9ff0ead98064", [0, 0x2A8]),
    "Soccer Ball": (0x1276, "fa15a9b2c26ea7d76782b4d349ab3f3b8d97570b9b2fe6c40f3227fbc98eff9d", 0x1280, 0x1324, "362c3f97e7f200184e0c464043e285e5d24b345189e7898fa896a58f79171db8", [0, 0x2A8]),
    "Rubber Duo Ball": (0x12CD, "0d84bb5cb573f0da9522fd5fda04a5c83e171bdd4f10e49a8fec8a774067727c", 0x12F0, 0x1343, STAR_EVENT_SOUND, []),
    "Red And Yellow Circus Ball": (0x1259, "0517407736d12db8c1d90d97182be489374eb6107b37302437a068e49467d08a", 0x1260, 0x1273, FORWARD_EVENT_SOUND, [0, 0x2A8]),
    "Striped Circus Ball": (0x1259, "9b512f6508cacf582788e4c943f3caaeba82903b25c72a0a01ec54c558ba85b3", 0x1260, 0x1273, FORWARD_EVENT_SOUND, [0, 0x2A8]),
}


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for local-asset integration tests")
class NativeStandardBallToyEvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        import pefile
        root = Path(os.environ["PETZ_GAME_DIR"]) / "Resource" / "Toyz"
        cls.toys = {name: pefile.PE(str(root / f"{name}.toy")) for name in [*BALLS, "Rubber Star Ball"]}

    def slots(self, name, table=0x249C):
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

    def test_balls_publish_rubber_star_tables_with_their_own_event_sound_and_properties(self):
        star = self.slots("Rubber Star Ball")
        for name, (end, digest, sound, sound_end, sound_digest, differing) in BALLS.items():
            pe, slots = self.toys[name], self.slots(name)
            self.assertEqual(len(slots), len(star), name)
            self.assertEqual([index * 4 for index, (a, b) in enumerate(zip(star, slots)) if a != b], differing, name)
            self.assertEqual(slots[0x2E4 // 4], ("local", 0x1110), name)
            self.assertEqual(slots[0x2A8 // 4], ("local", sound), name)
            self.assertEqual(hashlib.sha256(pe.get_data(0x1110, end - 0x1110)).hexdigest(), digest, name)
            self.assertEqual(hashlib.sha256(pe.get_data(sound, sound_end - sound)).hexdigest(), sound_digest, name)

    def test_soccer_event_sound_jump_table(self):
        jump = struct.unpack("<5I", self.toys["Soccer Ball"].get_data(0x1324, 20))
        self.assertEqual([entry - IMAGE for entry in jump], [0x12D9, 0x1297, 0x12D9, 0x130E, 0x1297])


if __name__ == "__main__":
    unittest.main()
