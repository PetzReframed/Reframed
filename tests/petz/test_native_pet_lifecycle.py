"""Read-only original-byte evidence for PetSprite lifecycle and its boundaries."""

from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

import capstone
import pefile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original lifecycle evidence")
class NativePetLifecycleEvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        path = Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe"
        data = path.read_bytes()
        if sha256(data).hexdigest() != "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab":
            raise AssertionError("Lifecycle evidence requires the verified original executable")
        cls.pe = pefile.PE(data=data)
        cls.disassembler = capstone.Cs(capstone.CS_ARCH_X86, capstone.CS_MODE_32)

    def read(self, address, size):
        return self.pe.get_data(address - 0x400000, size)

    def calls(self, address, size):
        return [(instruction.address, instruction.op_str)
                for instruction in self.disassembler.disasm(self.read(address, size), address)
                if instruction.mnemonic == "call"]

    def test_complete_original_bodies_and_explicit_large_external_consumers(self):
        for address, size, digest in (
            (0x4D1270, 285, "3c2288c0b140b00313a72f2a981c9ea6beba903e25cc0eecc16a9a0ba4035433"),
            (0x4D1390, 504, "18ec8e3087aae4485838ff36d993441743202599c70c85c60fb1534abf04cb71"),
            (0x57EB30, 57, "09da59af1462a676bc50ee118493fc27d55e91c9d75f449f4c87b03bf56449de"),
            (0x4CED30, 197, "a88ecb720d226b352179406f5ace3a3a479bd409fe960585c1c3b18afe839f5d"),
            (0x4CEB10, 257, "e0f874dc94bbecd9cb0e059d5eb5f190654ce0eeb4a99fcb2c592350f18b1123"),
            (0x47B130, 136, "a726328846ab46f728419d79a34e66f680d9343642a025c30b70d1410fcc0258"),
            (0x4D1590, 1202, "ac3893fcfbf4dc2d23212350978bfe32ce564994bba15639238c4f81c492117a"),
            (0x57EB70, 1558, "e82d9ff2d8e5a9b8097b161bc344c2acb7a1a39c0e0349ea6015f01629b78c76"),
        ):
            with self.subTest(address=hex(address)):
                self.assertEqual(sha256(self.read(address, size)).hexdigest(), digest)

    def test_actual_run_update_receiver_is_owning_pet_not_update_interface(self):
        self.assertEqual(self.read(0x4D2DB6, 13), bytes.fromhex("8db7d0cbffff8bcee8ade4ffff"))
        self.assertEqual(self.read(0x4D1270, 6), bytes.fromhex("53568bf133db"))
        for table in (0x5B7DF4, 0x5B888C, 0x5B92A4):
            self.assertEqual(struct.unpack("<I", self.read(table + 8, 4))[0], 0x4D2D90)

    def test_full_lifecycle_call_order_and_distinct_two_birth_consumers(self):
        self.assertEqual(self.calls(0x4D1270, 285), [
            (0x4D129E, "0x4d1390"), (0x4D12F0, "0x57eb30"),
            (0x4D1303, "0x4ced30"), (0x4D1310, "0x4783f0"),
            (0x4D1322, "0x4ceb10"), (0x4D1355, "0x4ced30"),
            (0x4D1362, "0x4783f0"), (0x4D1374, "0x4ceb10"),
            (0x4D137B, "0x4d1590"),
        ])
        self.assertEqual(self.read(0x4D1334, 23), bytes.fromhex(
            "8b8e644b0000399910bc0500744883bed04b000002743f"))
        self.assertEqual(self.read(0x63B2B0, 8), b"Nursery\0")

    def test_child_delivery_side_effect_and_virtual_dispatch_order(self):
        self.assertEqual(self.calls(0x4D1390, 504), [
            (0x4D13A0, "0x478410"), (0x4D13BD, "dword ptr [eax + 0x8fc]"),
            (0x4D13C5, "0x478410"), (0x4D1404, "0x57eb70"),
            (0x4D142A, "dword ptr [edx + 0x18]"), (0x4D1441, "dword ptr [edx + 0x18]"),
            (0x4D1460, "0x4783f0"), (0x4D146C, "0x4783f0"),
            (0x4D1483, "dword ptr [0x5a73a8]"), (0x4D14AA, "dword ptr [ebx + 0x38]"),
            (0x4D14DC, "dword ptr [edx + 0x8fc]"), (0x4D14E4, "0x478410"),
            (0x4D1534, "dword ptr [edx + 0x8fc]"), (0x4D1550, "0x406280"),
            (0x4D155D, "dword ptr [edx + 0x8fc]"), (0x4D156E, "0x4783f0"),
            (0x4D157A, "dword ptr [0x5a755c]"),
        ])
        self.assertEqual(self.read(0x4D1452, 14), bytes.fromhex("6689870049000066898e02490000"))
        self.assertEqual(self.read(0x4D14AD, 47), bytes.fromhex(
            "c68617490000018b86644b00006a018bcec680b2bb0500018b16"
            "c686a13e000000c6860c3e000000c6861849000001"))

    def test_final_notice_uses_esi_even_when_creation_was_null(self):
        self.assertEqual(self.read(0x4D1409, 6), bytes.fromhex("8bf085f60f84"))
        self.assertEqual(self.read(0x4D151B, 25), bytes.fromhex(
            "c787d04b000003000000a0d08765008b166a0184c08bce7429"))
        self.assertEqual(self.read(0x4D12A3, 64), bytes.fromhex(
            "8b86644b0000899890bb05008b8e644b0000899994bb05008b96644b0000"
            "899a98bb05008b86644b000088989cbb0500889ecd4b0000c786d04b0000ffffffff"))

    def test_time_random_and_singleton_are_original_not_scheduler_defaults(self):
        imports = {item.address: item.name for entry in self.pe.DIRECTORY_ENTRY_IMPORT
                   for item in entry.imports}
        self.assertEqual(imports[0x5A740C], b"time")
        self.assertEqual(imports[0x5A742C], b"difftime")
        self.assertEqual(imports[0x5A73A8], b"rand")
        self.assertEqual(struct.unpack("<d", self.read(0x5B9DB0, 8))[0], 1.1574074074074073e-5)
        self.assertEqual(self.read(0x478410, 6), bytes.fromhex("a1888a6600c3"))
        self.assertEqual(self.calls(0x57EB30, 57), [
            (0x57EB35, "dword ptr [0x5a740c]"), (0x57EB49, "dword ptr [0x5a742c]"),
            (0x57EB58, "0x594300"),
        ])

    def test_scene_request_mutates_plus14_reference_with_scene_plus4_adjustment(self):
        self.assertEqual(self.read(0x4CEBB4, 61), bytes.fromhex(
            "8b53208d4b143bc274338b51043bd174158b71088972088b51088b7104897204"
            "89490889490485c089410c74108b70048b118b76048d44060450ff5204"))
        self.assertIn((0x4CED70, "0x47b130"), self.calls(0x4CED30, 197))
        self.assertIn((0x4CEB54, "0x47b130"), self.calls(0x4CEB10, 257))


    def test_birth_arm_abandons_copied_pregnancy_owners_without_release(self):
        # 4d129c..4d12e5: delivery, then only stores. No destructor/free retires the
        # Genome (+5bb90), ancestry (+5bb94) or unborn LnZ slots (+5bba0..+5bbac).
        arm = [(i.mnemonic, i.op_str) for i in self.disassembler.disasm(self.read(0x4D129C, 0x4A), 0x4D129C)]
        self.assertEqual([op for name, op in arm if name == "call"], ["0x4d1390"])
        stores = [op for name, op in arm if name == "mov" and op.startswith(("dword ptr [e", "byte ptr [e")) and "0x5bb" in op]
        self.assertEqual(stores, ["dword ptr [eax + 0x5bb90], ebx", "dword ptr [ecx + 0x5bb94], ebx",
                                  "dword ptr [edx + 0x5bb98], ebx", "byte ptr [eax + 0x5bb9c], bl"])
        self.assertFalse(any("0x5bba" in op for _, op in arm))
        self.assertEqual(arm[-1], ("ret", ""))


if __name__ == "__main__":
    unittest.main()
