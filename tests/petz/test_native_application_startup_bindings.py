"""Original evidence for Application-owned shared startup identities and globals."""
from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

from server.petz.assets import PeFile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original evidence")
class NativeApplicationStartupBindingsTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pe = PeFile(Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe")
        assert sha256(cls.pe.data).hexdigest() == "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab"

    def read(self, address, length):
        offset = self.pe.rva_offset(address - 0x400000, length)
        return self.pe.data[offset:offset + length]

    def test_banner_and_mouse_share_nonpet_and_noop_host_bodies_but_keep_actual_ids(self):
        for root, host, getter, identity in [(0x5b60a0, 0x5b606c, 0x4b3ec0, 101),
                                             (0x5b7124, 0x5b70f0, 0x4cae90, 300)]:
            with self.subTest(root=hex(root)):
                for slot, target in [(0x10, 0x4b2670), (0x188, getter), (0x88, 0x47ed40)]:
                    self.assertEqual(self.read(root + slot, 4), struct.pack("<I", target))
                self.assertEqual(self.read(getter, 5), b"\x66\xb8" + struct.pack("<H", identity) + b"\xc3")
                self.assertEqual(self.read(host + 0x1c, 4), struct.pack("<I", 0x519180))
        for slot in [0xc, 0x10, 0x1c]:
            self.assertEqual(self.read(0x5b60a0 + slot, 4), struct.pack("<I", 0x4b2670))
        self.assertEqual(self.read(0x5b60a0 + 0x68, 4), struct.pack("<I", 0x420c90))
        self.assertEqual(self.read(0x420c90, 7), bytes.fromhex("8a81c8010000c3"))
        for root in [0x5b60a0, 0x5b7124]:
            for slot, target in [(0x68, 0x420c90), (0x18c, 0x4206c0)]:
                self.assertEqual(self.read(root + slot, 4), struct.pack("<I", target))
        for slot, target in [(0x2c, 0x4a8040), (0x38, 0x4a80a0), (0x208, 0x4a83a0), (8, 0x4cfdb0), (12, 0x4cfdb0), (0x18, 0x4b2670), (0x5c, 0x4cc420), (0x60, 0x4b2670), (0x64, 0x4b2670), (0xe4, 0x485e20), (0xe8, 0x4a5b50), (0xec, 0x486190), (0xf0, 0x4861d0), (0xf8, 0x47f0c0), (0x28, 0x420c10), (0x34, 0x48d490), (0x54, 0x420c30), (0x58, 0x420c60), (0xd0, 0x47f6f0), (0xc0, 0x480a70), (0x124, 0x485960), (0xdc, 0x481a40), (0xc8, 0x480ba0), (0xc4, 0x480cb0), (0xac, 0x480860), (0x380, 0x4b61e0)]:
            self.assertEqual(self.read(0x5b7124 + slot, 4), struct.pack("<I", target))
        self.assertEqual(self.read(0x4b2670, 3), bytes.fromhex("32c0c3"))
        self.assertEqual(self.read(0x519180, 3), bytes.fromhex("c20800"))

    def test_alternate_clothing_case_pointer_is_loader_zero_initialized_and_nullable(self):
        data = self.pe.data
        header = struct.unpack_from("<I", data, 60)[0]
        count = struct.unpack_from("<H", data, header + 6)[0]
        first = header + 24 + struct.unpack_from("<H", data, header + 20)[0]
        rva = 0x66ab98 - 0x400000
        matches = []
        for i in range(count):
            offset = first + 40 * i
            virtual_size, start, raw_size = struct.unpack_from("<III", data, offset + 8)
            if start <= rva and rva + 4 <= start + virtual_size:
                matches.append((data[offset:offset + 8].rstrip(b"\0"), start, raw_size))
        self.assertEqual(len(matches), 1)
        name, start, raw_size = matches[0]
        self.assertEqual(name, b".data")
        self.assertGreaterEqual(rva, start + raw_size)
        # EdibleSprite::Removed loads the pointer, tests NULL, and only then adds Host+3430.
        self.assertEqual(self.read(0x4edc0c, 16), bytes.fromhex("a198ab660085c074070530340000eb02"))

    def test_mouse_target_bodies_and_global_vector_address(self):
        for address, size, checksum in [(0x52e0c0, 42, "3f2cc4e124083fb8e165a73001f3c9d2f7301771c9c75bb2252d0286d649dd2c"), (0x52e0f0, 266, "eed3b80eeabba3505871336c2c9f65663fd8b2d57d469ac0be20144d988621c3")]:
            self.assertEqual(sha256(self.read(address, size)).hexdigest(), checksum)
        self.assertEqual(self.read(0x4f2347, 5), bytes.fromhex("685ca86600"))
        self.assertEqual(self.read(0x4ad550, 7), bytes.fromhex("8d8180060000c3"))
        for host in [0x5b606c, 0x5b70f0, 0x5bbdec, 0x5b0df4, 0x5ac3b4]:
            self.assertEqual(self.read(host + 0x10, 4), struct.pack("<I", 0x4c18d0))

    def test_starter_toy_module_host_save_imports(self):
        import pefile
        exe = pefile.PE(str(Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe"))
        exports = {s.ordinal: s.address + 0x400000 for s in exe.DIRECTORY_ENTRY_EXPORT.symbols}
        for name, host, checksum in [("Milk Bottle.toy", 0x24a8, "82d67511974b7fc800da6090d969c97929a4fd4e904e17573ee047875b30c278"), ("Bone.toy", 0x2498, "559076922e909179faf98434b84f7654dc2540aff2dbbb007fe006ba614d4c53")]:
            path = Path(os.environ["PETZ_GAME_DIR"]) / "Resource/Toyz" / name
            self.assertEqual(sha256(path.read_bytes()).hexdigest(), checksum)
            pe = pefile.PE(str(path)); pointer = struct.unpack("<I", pe.get_data(host + 0x10, 4))[0]
            thunk = pe.get_data(pointer - pe.OPTIONAL_HEADER.ImageBase, 6)
            self.assertEqual(thunk[:2], bytes.fromhex("ff25"))
            address = struct.unpack("<I", thunk[2:])[0]
            imported = next(i for d in pe.DIRECTORY_ENTRY_IMPORT for i in d.imports if i.address == address)
            self.assertEqual(exports[imported.ordinal], 0x4c18d0)
        from server.petz.native_toy_inventory import INVENTORY
        for name, host in [("Yarn Ball.toy", 0x346c), ("Rubber Star Ball.toy", 0x2468)]:
            path = Path(os.environ["PETZ_GAME_DIR"]) / "Resource/Toyz" / name
            expected = next(m for m in INVENTORY if m["container"] == "Toyz/" + name)
            self.assertEqual(sha256(path.read_bytes()).hexdigest(), expected["sha256"])
            pe = pefile.PE(str(path)); pointer = struct.unpack("<I", pe.get_data(host + 0x10, 4))[0]
            thunk = pe.get_data(pointer - pe.OPTIONAL_HEADER.ImageBase, 6)
            self.assertEqual(thunk[:2], bytes.fromhex("ff25"))
            address = struct.unpack("<I", thunk[2:])[0]
            imported = next(i for d in pe.DIRECTORY_ENTRY_IMPORT for i in d.imports if i.address == address)
            self.assertEqual(exports[imported.ordinal], 0x4c18d0)


    def test_mouse_ground_constraint_full_body(self):
        self.assertEqual(sha256(self.read(0x4cc420, 149)).hexdigest(), "96407a631668a383eef8ef03a496fdbc0c017694f2e292852e42b4f4cfd3cef1")
        self.assertEqual(self.read(0x4cc432, 6), bytes.fromhex("ff90a4040000"))
        self.assertEqual(self.read(0x4cc4a7, 14), bytes.fromhex("b0015e83c410c332c05e83c410c3"))

    def test_original_family_room_mouse_enable_slots(self):
        import pefile
        path = Path(os.environ["PETZ_GAME_DIR"]) / "Resource/Area/Family Room.env"
        self.assertEqual(sha256(path.read_bytes()).hexdigest(), "aa780ca840e5b7834451639e9aad0c655eb1e113fc49b4de0933074569bd58cb")
        area = pefile.PE(str(path))
        self.assertEqual(area.get_data(0x73e0 + 0xe8, 4), struct.pack("<I", 0x100034e0))
        self.assertEqual(area.get_data(0x34e0, 3), bytes.fromhex("b001c3"))
        self.assertEqual(area.get_data(0x73e0 + 0xe4, 4), struct.pack("<I", 0x1000548c))
        self.assertEqual(area.get_data(0x548c, 6), bytes.fromhex("ff2568640010"))
        imported = next(i for d in area.DIRECTORY_ENTRY_IMPORT for i in d.imports if i.address == 0x10006468)
        exe = pefile.PE(str(Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe"))
        symbol = next(s for s in exe.DIRECTORY_ENTRY_EXPORT.symbols if s.ordinal == imported.ordinal)
        self.assertEqual(symbol.address + 0x400000, 0x4b2670)

    def test_original_area_window_message_dispatch(self):
        for address, size, checksum in [
            (0x4ad4d0, 5, "e123f60e9fc6e974d1381f2f15fb19e7960628cc8925d65e344c2f2bdc64f424"),
            (0x4b0b60, 70, "8acba8c5ab451527417490f78080b14b3d382669afc7b5ee2e73c3ca01ea85a9"),
            (0x4b29c0, 379, "07807fceaf669a73349527e1a0e72c12d2989306958aa2d90ff71f1dde447f12"),
            (0x4b23b0, 175, "14d27257807335bc4e6f22121b79fe1eb795d1f025ce2be6b56031384c72ac5b"),
        ]:
            self.assertEqual(sha256(self.read(address, size)).hexdigest(), checksum)
        for table, function in [(0x5b590c, 0x4ad4d0), (0x5b7c54, 0x4ad4d0), (0x5b5ec0, 0x4ad4d0), (0x5b5d84, 0x4b29c0), (0x5b7b10, 0x4b23b0), (0x5b5a7c, 0x4b0b60)]:
            self.assertEqual(self.read(table + 0x88, 4), struct.pack("<I", function))

    def test_paint_region_selector(self):
        self.assertEqual(self.read(0x405340, 0x28), bytes.fromhex("8a44240884c074108b44240483c11450e8eb5e0700c208008b54240483c14852e8db5e0700c20800"))

    def test_downloaded_area_show_window_inheritance(self):
        import pefile
        exe = pefile.PE(str(Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe"))
        exports = {s.ordinal: s.address + 0x400000 for s in exe.DIRECTORY_ENTRY_EXPORT.symbols}
        for name, root in [("Family Room.env", 0x73e0), ("Adoption Center.env", 0x5cc0), ("Editor.env", 0x202dc)]:
            pe = pefile.PE(str(Path(os.environ["PETZ_GAME_DIR"]) / "Resource/Area" / name))
            address = struct.unpack("<I", pe.get_data(root + 0x108, 4))[0]
            thunk = pe.get_data(address - pe.OPTIONAL_HEADER.ImageBase, 6)
            self.assertEqual(thunk[:2], bytes.fromhex("ff25"))
            imported = next(i for d in pe.DIRECTORY_ENTRY_IMPORT for i in d.imports if i.address == struct.unpack("<I", thunk[2:])[0])
            self.assertEqual(exports[imported.ordinal], 0x4b0c80)

    def test_download_area_sound_stop_gate(self):
        self.assertEqual(self.read(0x48c920, 13), bytes.fromhex("8b492885c97405e9644dfaffc3"))

    def test_mouse_deletion_notification(self):
        self.assertEqual(self.read(0x5b7124+0x460, 4), struct.pack("<I", 0x4cc240))
        self.assertEqual(sha256(self.read(0x4cc240, 0xa4)).hexdigest(), "61456cda7eed8b47df431affb26d7c39e2f58c6616f60fbffc246e2bc2e16807")

    def test_common_exit_actor_classification(self):
        for root in [0x5ba5c8,0x5b60a0,0x5b7124,0x5b64c8]:
            for slot, target in [(0x1b0,0x4098f0),(0x10,0x4b2670),(0x1c,0x4cfdb0 if root==0x5b7124 else 0x4b2670),(0x20,0x4b2670)]:
                self.assertEqual(self.read(root+slot,4),struct.pack("<I",target))
        self.assertEqual(self.read(0x4098f0,1),b"\xc3")
        self.assertEqual(self.read(0x4b2670,3),b"\x32\xc0\xc3")
        self.assertEqual(self.read(0x4cfdb0,3),b"\xb0\x01\xc3")

    def test_mouse_script_peer_selection_inheritance(self):
        for slot,target in [(0x118,0x4b6950),(0x420,0x4b8d30),(0x424,0x4b8f80),(0x10,0x4b2670),(0x138,0x4b2670),(0xa0,0x47ee80)]:
            self.assertEqual(self.read(0x5b7124+slot,4),struct.pack("<I",target))

    def test_world_traversal_depth_loader_zero_and_interaction_static_initializers(self):
        import pefile
        pe=pefile.PE(str(Path(os.environ["PETZ_GAME_DIR"])/"Petz 5.exe"))
        for address in [0x66a678,0x669f30]:
            rva=address-0x400000
            section=next(section for section in pe.sections if section.VirtualAddress<=rva<section.VirtualAddress+section.Misc_VirtualSize)
            self.assertGreaterEqual(rva,section.VirtualAddress+section.SizeOfRawData)
        # Real reference construction, atexit registration and guarded destruction.
        for address,code in [
            (0x4a6640,"b988a06600e8866500006860664a00e838dc0e0059c3"),
            (0x4a6660,"8a0d309f6600b00184c875120ac8880d309f6600b988a06600e972650000c3"),
            (0x4a6680,"b998a06600e84665000068a0664a00e8f8db0e0059c3"),
            (0x4a66a0,"8a0d309f6600b00284c875120ac8880d309f6600b998a06600e932650000c3"),
        ]:
            self.assertEqual(self.read(address,len(bytes.fromhex(code))),bytes.fromhex(code))
