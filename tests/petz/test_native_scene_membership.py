"""Read-only original evidence for scene membership and reached ordinal traversal."""
from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

from server.petz.assets import PeFile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original evidence")
class NativeSceneMembershipEvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pe = PeFile(Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe")
        if sha256(cls.pe.data).hexdigest() != "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab":
            raise AssertionError("Scene evidence requires the verified original executable")

    def read(self, address, size):
        offset = self.pe.rva_offset(address - 0x400000, size)
        return self.pe.data[offset:offset + size]

    def words(self, address, count):
        return struct.unpack("<" + "I" * count, self.read(address, count * 4))

    def test_complete_membership_and_reached_collection_bodies(self):
        for start, end, digest in (
            (0x4C1FD0, 0x4C21B4, "6ec57d625a1fe94250c350abff95bb9197201ded579d69643fbc05b78e4611aa"),
            (0x4C21C0, 0x4C22C2, "615fe9c5062eb53d6122ebe846ebd6a0f770cb3c40b4566d76d1ec3c69e29df6"),
            (0x4CDA10, 0x4CDB03, "0d5138f89a957ec32a5c9f04755cbb08ea98481fb226667615bf4d9424d0e05a"),
            (0x41B990, 0x41BAF7, "be2f8d586f1991ca70b0a9f57665dd3b42fc4fd27d8e3d06e3f847a4ffe58b58"),
            (0x4C0C90, 0x4C11CC, "17e5d4361550116e63c54e1a2dd20d85026c9f2afd9fa6661722f74430f4d5e8"),
            (0x4C9350, 0x4C93A0, "012544cc77422ab9d58e7fc85fead5f4595ec9ec10c817c9f37b567e9f9269e8"),
        ):
            with self.subTest(start=hex(start)):
                self.assertEqual(sha256(self.read(start, end - start)).hexdigest(), digest)

    def test_current_area_admission_and_bootstrap_call_order(self):
        self.assertEqual(self.read(0x4cdec0, 52).hex(),
            '568b742408578bf98b8e643b000085c9740656e8e842ffff8b4424108b4f105056e8ea40ffff8bcfe823fbffff8bc65f5ec20800')
        self.assertEqual(self.read(0x4d23b9, 24).hex(),
            '56b910a86600e8dcb8ffff6aff56b910a86600e8efbaffff')

    def test_complete_constructor_growth_and_append_helpers(self):
        for start, end, digest in (
            (0x4C04D0, 0x4C05DA, "60fda590b449f832a829c5b8b140763f96dc8a53fb45814089fa683f0a6f3315"),
            (0x4EFA00, 0x4EFA56, "9ff2b825a8bbdc93eccca15c4832166a680fe9e3730a312a362feacb1429a75c"),
            (0x48FAE0, 0x48FB7F, "c44acf12fc1d299945d3a7cd7bfe13d1d2001a3fa4ae1524e30590575474a130"),
            (0x42E0B0, 0x42E0E7, "c12e675e11a3c53f5188939762f1554dfbf615dddfc100a96a14364ef868b2d0"),
            (0x4A7E70, 0x4A7EE3, "cf411743f71ba29e8d33888db27347c3b840a79f7a0390b88881edad59217fdf"),
            (0x4A7EF0, 0x4A7F63, "615e65b8048a5f45e4256b135a9a41638f405a92b1fbd4c3ef50578fd21bf332"),
        ):
            with self.subTest(start=hex(start)):
                self.assertEqual(sha256(self.read(start, end - start)).hexdigest(), digest)

    def test_actual_host_and_actor_virtual_targets(self):
        self.assertEqual(struct.unpack("<ii", self.read(0x5B6960, 8)), (-4, 0x218))
        self.assertEqual(self.words(0x5B6930 + 0x28, 2), (0x4AD580, 0x4AD580))
        self.assertEqual(self.read(0x4AD580, 3), bytes.fromhex("c20400"))
        for table in (0x5B5510, 0x5B7648, 0x5B7E28, 0x5B88C0, 0x5B92D8, 0x5BBE20):
            self.assertEqual(self.words(table + 0x1FC, 2), (0x4A7E70, 0x4A7EF0))
        self.assertEqual(self.words(0x5B5800, 4), (0x406470, 0x403300, 0x4929B0, 0x4098F0))
        self.assertEqual(self.words(0x5A79B8 + 12, 3), (0x4C9350, 0x40D1D0, 0x40D200))
        self.assertEqual(self.read(0x40D200, 5), bytes.fromhex("b001c20800"))

    def test_native_reference_temporary_cleanup_state_maps(self):
        self.assertEqual(self.words(0x5DDE60, 3), (0x19930520, 3, 0x5DDE80))
        self.assertEqual(self.words(0x5DDE80, 6), (
            0xFFFFFFFF, 0x599D50, 0xFFFFFFFF, 0x599D58, 0xFFFFFFFF, 0x599D60,
        ))
        self.assertEqual(self.words(0x5DDE98, 3), (0x19930520, 2, 0x5DDEB8))
        self.assertEqual(self.words(0x5DDEB8, 4), (0xFFFFFFFF, 0x599D80, 0xFFFFFFFF, 0x599D88))
        self.assertEqual(self.words(0x5DE770, 3), (0x19930520, 3, 0x5DE790))
        self.assertEqual(self.words(0x5DE790, 6), (0xFFFFFFFF, 0x59A610, 0, 0x59A618, 0, 0x59A620))
        self.assertEqual(self.words(0x5DDD20, 3), (0x19930520, 1, 0x5DDD40))
        self.assertEqual(self.words(0x5DDD40, 2), (0xFFFFFFFF, 0x599C40))

    def test_scene_vector_append_and_attachment_order_pins(self):
        pins = {
            0x4C1FF0: "39bd643b0000",  # no-op test precedes scene dereference
            0x4C2053: "8904b2",        # fixed slot publication
            0x4C20EF: "895604",        # dynamic count published before pointer reload
            0x4C20F4: "8b16",
            0x4C214C: "ff5228",        # scene callback precedes attachment assignment
            0x4C2183: "8b5704",        # scene vbtable at+4, never sprite+130
            0x4C2199: "ff90fc010000",
            0x4C223C: "c7048300000000",  # remove leaves hole/count unchanged
            0x4C2248: "ff522c",
            0x4C2277: "c7400c00000000",
            0x4C2287: "ff9000020000",
        }
        for address, text in pins.items():
            with self.subTest(address=hex(address)):
                expected = bytes.fromhex(text)
                self.assertEqual(self.read(address, len(expected)), expected)

    def test_ordinals_capture_global_after_allocation_and_recurse_with_flags_two(self):
        self.assertEqual(self.read(0x4CDA25, 3), bytes.fromhex("8b4110"))
        self.assertEqual(self.read(0x4CDA68, 5), bytes.fromhex("a120a86600"))
        self.assertEqual(self.read(0x4CDA72, 2), bytes.fromhex("6a02"))
        self.assertEqual(self.read(0x4CDACB, 6), bytes.fromhex("8981943b0000"))
        self.assertEqual(self.read(0x4C0D41, 3), bytes.fromhex("f6c302"))
        self.assertEqual(self.read(0x4C0DA3, 6), bytes.fromhex("8a8338340000"))
        for address, target in ((0x4CDA43, 0x463FF0), (0x4CDA80, 0x41B990),
                                (0x41B9BA, 0x463FF0), (0x41B9F2, 0x4C0C90),
                                (0x4C0DBE, 0x4C0C90), (0x4C20E3, 0x4EFA00)):
            self.assertEqual(self.read(address, 1), b"\xe8")
            relative, = struct.unpack("<i", self.read(address + 1, 4))
            self.assertEqual(address + 5 + relative, target)

    def test_explicit_scene_move_complete_body(self):
        self.assertEqual(sha256(self.read(0x4cdf00,0x35)).hexdigest(), 'c64c21a9191c924229eb31e6109d2f26a153c9ed3441b349cc73f49d0496c664')

    def test_adoption_and_door_membership_callbacks(self):
        import pefile
        pe=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Resource/Area/Adoption Center.env'))
        self.assertEqual(sha256(pe.__data__).hexdigest(),'45470f0ea8ee6fce089dea9f974d9d0c94667debed0165b18df5728168b7d1e6')
        imports={i.address:i.ordinal for lib in pe.DIRECTORY_ENTRY_IMPORT for i in lib.imports}
        exe=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
        exports={s.ordinal:s.address+0x400000 for s in exe.DIRECTORY_ENTRY_EXPORT.symbols}
        for slot,target in [(0x68,0x420c90),(0x1fc,0x4a7e70),(0x200,0x4a7ef0)]:
            for table in [0x5b9e98,0x5bad18]:self.assertEqual(self.words(table+slot,1)[0],target)
            address=struct.unpack('<I',pe.get_data(0x5e34+slot,4))[0]
            thunk=pe.get_data(address-0x10000000,6)
            self.assertEqual(thunk[:2],b'\xff\x25')
            self.assertEqual(exports[imports[struct.unpack('<I',thunk[2:])[0]]],target)


    def test_complete_alpo_child_change_body_and_slots(self):
        self.assertEqual(sha256(self.read(0x4a7e00,0x6a)).hexdigest(), 'a2e03b12a407758a8468b3fac2407187c3e65d2d54216b636b5f45c3344aa083')
        for table in [0x5b9e64,0x5bace4]:
            for slot in [0x28,0x2c]:self.assertEqual(self.words(table+slot,1)[0],0x4a7e00)
        for table in [0x5b9e98,0x5bad18]:self.assertEqual(self.words(table+0x4c,1)[0],0x4a7d00)


if __name__ == "__main__":
    unittest.main()
