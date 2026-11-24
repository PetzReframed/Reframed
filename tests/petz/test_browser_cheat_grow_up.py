"""Read-only original evidence for the Grow up cheat (web/petz/browser-cheat-pets.js).

The age stages, the launch-day age step it stands in for, the size rebuild
that sees a new growth on the next update, and the restoration branch that
makes a dependent child of the Juvenile age independent, putting the family
away once the whole litter is of age.
"""
from hashlib import sha256
import os
from pathlib import Path
import re
import struct
import unittest
from server.petz.assets import PeFile

ROOT = Path(__file__).parents[2]


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original evidence")
class GrowUpEvidence(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pe = PeFile(Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe")
        assert sha256(cls.pe.data).hexdigest() == "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab"

    def read(self, a, n):
        o = self.pe.rva_offset(a - 0x400000, n)
        return self.pe.data[o:o + n]

    def call(self, a, target):
        self.assertEqual(self.read(a, 5), b"\xe8" + struct.pack("<i", target - a - 5))

    def test_age_stages_are_the_cheat_targets(self):
        # GetInfantAge 4db1d0, GetJuvenileAge 4db210, GetAdultAge 4db2b0: mov eax,imm; ret.
        stages = [0]
        for a in (0x4db1d0, 0x4db210, 0x4db2b0):
            code = self.read(a, 6)
            self.assertEqual((code[0], code[5]), (0xb8, 0xc3))
            stages.append(struct.unpack_from("<i", code, 1)[0])
        self.assertEqual(stages, [0, 6, 12, 30])
        source = (ROOT / "web/petz/browser-cheat-pets.js").read_text(encoding="utf-8")
        self.assertIn("BROWSER_CHEAT_GROWTH_STAGES=Object.freeze([%s])" % ",".join(map(str, stages)), source)
        self.assertRegex(source, re.escape("t.value<=12") )

    def test_launch_day_age_step_uses_the_growth_setter(self):
        # LoadAdoptedPets 4d93d0: with ShlGlobals +364 (a new day), growth +3 up to 12, else +6, at most 100, through trait 8 +10.
        self.assertEqual(self.read(0x4d9a5a, 10), bytes.fromhex("8a886403000084c9745f"))
        self.assertEqual(self.read(0x4d9a80, 0x1c), bytes.fromhex("ff520c83f80c7f0583c003eb0383c00683f8647e05b864000000"+"8b0d"))
        self.assertEqual(self.read(0x4d9aab, 11), bytes.fromhex("81c1600100008b11ff5210"))
        self.assertEqual(self.read(0x4d9abf, 4), bytes.fromhex("c6400401"))

    def test_next_update_rebuilds_the_size_for_a_new_growth(self):
        # HandleBiorhythms 51e410: growth != +3e44 -> +3e44 = growth; +8f0 (57da00).
        self.assertEqual(self.read(0x51e4ad, 11), bytes.fromhex("ff520c3b86443e0000742b"))
        self.assertEqual(self.read(0x51e4d7, 12), bytes.fromhex("8986443e0000ff92f0080000"))

    def test_restoration_makes_a_juvenile_dependent_independent(self):
        # 4d1270 restores the children (4d1590) once per mother sprite (+4bd0 starts 0 in 4d0e20);
        # 4d1590 compares each child's growth with GetJuvenileAge and skips the independence branch below it.
        self.assertEqual(self.read(0x4d1342, 7), bytes.fromhex("83bed04b000002"))
        self.assertEqual(self.read(0x4d0e3f, 6), bytes.fromhex("899ed04b0000"))
        self.assertEqual(self.read(0x4d1841, 5), bytes.fromhex("ff520c8bd8"))
        self.call(0x4d1846, 0x4db210)
        self.assertEqual(self.read(0x4d184b, 8), bytes.fromhex("3bd80f8ce2000000"))

    def test_a_grown_litter_leaves_the_nursery(self):
        # 4d1590's Juvenile-age branch (edi the mother, esi the child): the child's dependent flag +5bbb2
        # is cleared, and the mother gets Pet +6c(1), so she leaves, for every child of age.
        self.assertEqual(self.read(0x4d18e5, 7), bytes.fromhex("c680b2bb050000"))
        self.assertEqual(self.read(0x4d191a, 9), bytes.fromhex("8b176a018bcfff526c"))
        # Nursery.env restore (100023ff..1000241c): a restored pet with no first child (+5bc10) and no
        # dependent flag (+5bbb2) gets Pet +6c(1) instead of joining the room. A litter grown up as a
        # whole therefore leaves nobody in the Nursery (petz/original-game/quirks.md).
        nursery = PeFile(Path(os.environ["PETZ_GAME_DIR"]) / "Resource/Area/Nursery.env")
        self.assertEqual(sha256(nursery.data).hexdigest(), "20619f5e170eed6e904ce025948c3c3c7dc4dab5e6a7f4afceb98751e90f0bcd")
        o = nursery.rva_offset(0x23ff, 0x1d)
        self.assertEqual(nursery.data[o:o + 0x1d], bytes.fromhex("8b81644b0000399810bc050075113898b2bb050075098b116a01ff526c"))

    def test_the_instant_round_trip_uses_the_case_steps(self):
        # 4d1270 is the only caller of 4d1590 (4d137b), so only a new mother sprite restores children.
        self.call(0x4d137b, 0x4d1590)
        # Sprite_Case::PickPetz 4e3420 keeps the pressed slot (its argument) in +3dc0.
        self.assertEqual(self.read(0x4e3460, 7), bytes.fromhex("8b8424ec020000"))
        self.assertEqual(self.read(0x4e346e, 6), bytes.fromhex("8983c03d0000"))
        # 4ce4b0: WM_COMMAND (0x111) with a pet ID 3000..3999 reaches the Case's +2dc.
        self.assertEqual(self.read(0x4ce4db, 5), bytes.fromhex("3d11010000"))
        self.assertEqual(self.read(0x4ce4f0, 6), bytes.fromhex("81feb80b0000"))
        self.assertEqual(self.read(0x4ce4fc, 6), bytes.fromhex("81fe9f0f0000"))
        self.assertEqual(self.read(0x4ce563, 6), bytes.fromhex("ff92dc020000"))
        # PetSprite::RunUpdate 4d2d90: AlpoSprite::RunUpdate (4a7670), then the lifecycle step 4d1270.
        self.call(0x4d2db1, 0x4a7670)
        self.call(0x4d2dbe, 0x4d1270)
        source = (ROOT / "web/petz/browser-cheat-pets.js").read_text(encoding="utf-8")
        self.assertIn("box.execution.field3dc0=slot;", source)
        self.assertIn("dispatchTask(world.global66a810,shell.field540,0x111,motherId,0,out)", source)

    def test_launch_repairs_a_later_sibling_guid(self):
        # 4d9190: QueryPerformanceCounter, then with the file time not older (jge, equal for one
        # mother file) the copy being registered gets the new GUID (46cfa0) and +9bc.
        self.assertEqual(self.read(0x4d91ef, 6), bytes.fromhex("ff1550715a00"))
        self.assertEqual(self.read(0x4d9201, 9), bytes.fromhex("3b0cb20f8d07010000"))
        self.assertEqual(self.read(0x4d9311, 2), bytes.fromhex("8bcf"))
        self.call(0x4d9313, 0x46cfa0)
        self.assertEqual(self.read(0x4d934b, 6), bytes.fromhex("8991bc090000"))


if __name__ == "__main__":
    unittest.main()
