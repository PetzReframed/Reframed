"""Read-only original EXE evidence for the distinct pet +3430 update phases."""

from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

import capstone
import pefile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original phase evidence")
class NativePetUpdatePhasesEvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        data = (Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe").read_bytes()
        if sha256(data).hexdigest() != "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab":
            raise AssertionError("Phase evidence requires the verified original executable")
        cls.pe = pefile.PE(data=data, fast_load=True)
        cls.decoder = capstone.Cs(capstone.CS_ARCH_X86, capstone.CS_MODE_32)

    @classmethod
    def tearDownClass(cls):
        cls.pe.close()

    def read(self, address, size):
        return self.pe.get_data(address - self.pe.OPTIONAL_HEADER.ImageBase, size)

    def instruction(self, address, mnemonic, operands):
        decoded = next(self.decoder.disasm(self.read(address, 16), address))
        self.assertEqual((decoded.mnemonic, decoded.op_str), (mnemonic, operands))

    def test_complete_outer_bodies_and_small_consumers(self):
        for address, size, digest in (
            (0x4D2860, 1321, "8cb4e8a59bc25655a04b478d10057623c75874f14eac7334008c851707028cfc"),
            (0x4A7500, 361, "d510d9b9340fb6b926282c594213e6af3be57748349b9d286694ab79f6ffdd7b"),
            (0x457E30, 410, "494ed3a9813ad5b873d7f30823632e37531f8fd08a0703a2f1a727060665c3bd"),
            (0x455190, 73, "43e9e9b5593d5067ffb44cbc1c5a09aeaed2a1d137899c8776e98246d88c2114"),
            (0x47BAC0, 137, "9984d37fe648fe9b7a725b929540407998229459f435136843a73b0f20956d23"),
            (0x42E0B0, 55, "c12e675e11a3c53f5188939762f1554dfbf615dddfc100a96a14364ef868b2d0"),
            (0x5813B0, 41, "d12d63c430abd58c9e4aa46db6b66411f98b85c3fc0af2139fb744c0d01d9d44"),
            (0x420B90, 31, "11283bf46193a66e2586befb6d8e2cb6619007f64abe88160e4837a97864b0fb"),
            (0x4B5910, 201, "d2f69edd666cedf0144906daf2c92dcdcdb760e3382a17e4ca63df92deafac8a"),
            (0x4E0950, 107, "3b6ad8920bde6dc5616cb5434507ff883f09082819930b281101980b83347835"),
            (0x48D490, 56, "5657505f02eaeab2d8653466acc035281552b18f6ac965928ee66a7ddcd52db4"),
            (0x420C10, 7, "c8a4788bfca38d1628a6eb7f4fe5ed37089cee8eeb300fa5e6c5627a5beba34f"),
            (0x420960, 7, "ccc9b9e13959f102fbdb05334998bec6492b80c7b4d386a395350a6303c6ab3b"),
            (0x46D910, 35, "9fc848752fc68343f4f89270c9ed93c1147073014b61441e646819bd540f0654"),
        ):
            with self.subTest(address=hex(address)):
                self.assertEqual(sha256(self.read(address, size)).hexdigest(), digest)

    def test_alpo_run_update_attachment_is_host_to_area_rtti(self):
        self.assertEqual(sha256(self.read(0x4a7670, 0x7a)).hexdigest(),
                         'd8467457b1ad18df258dc551ae068ac71c4d981c47a0f166277daaebe3ed1376')
        self.assertEqual(self.read(0x63bf38, 11), b'.?AVHost@@\0')
        self.assertEqual(self.read(0x643ca0, 11), b'.?AVArea@@\0')
        self.instruction(0x4a76c5, 'push', '0x643c98')
        self.instruction(0x4a76ca, 'push', '0x63bf30')

    def test_interface_tables_distinct_targets_and_owner_adjustment(self):
        for table in (0x5B7DF4, 0x5B888C, 0x5B92A4):
            self.assertEqual(struct.unpack("<3I", self.read(table, 12)),
                             (0x4D2860, 0x4A7500, 0x4D2D90))
        self.instruction(0x4D287F, "mov", "edi, ecx")
        self.instruction(0x4D2890, "lea", "esi, [edi - 0x3430]")
        self.instruction(0x4D28BF, "mov", "ecx, edi")
        self.instruction(0x4D28C8, "call", "0x4c0b50")
        self.instruction(0x4A7506, "mov", "edi, ecx")
        self.instruction(0x4A7508, "call", "0x4c0bc0")
        self.instruction(0x4A7541, "lea", "ecx, [edi - 0x3430]")
        for table in (0x5B7E28, 0x5B88C0, 0x5B92D8):
            for slot, target in ((0x28, 0x420C10), (0x34, 0x48D490),
                                 (0x21C, 0x420960), (0x350, 0x4B5910),
                                 (0x96C, 0x5813B0), (0x2B8, 0x420B90)):
                self.assertEqual(struct.unpack("<I", self.read(table + slot, 4))[0], target)

    def test_pending_gate_is_reference_target_not_an_independent_scalar(self):
        self.instruction(0x4CF832, "lea", "edi, [esi + 0x3e04]")
        self.instruction(0x4CF85D, "lea", "ecx, [edi + 0xd4]")
        self.instruction(0x4CF869, "call", "0x4b9310")
        self.assertEqual(sha256(self.read(0x4B9310, 22)).hexdigest(),
                         "aa675603dd2dd189189930e4eb3be1211a0ac814be971a08aa07481b53e9fe0f")
        self.instruction(0x4B9312, "mov", "dword ptr [eax + 8], eax")
        self.instruction(0x4B9315, "mov", "dword ptr [eax + 4], eax")
        self.instruction(0x4B9318, "mov", "dword ptr [eax + 0xc], 0")
        self.instruction(0x4B931F, "mov", "dword ptr [eax], 0x5b6400")
        self.instruction(0x4D08C8, "lea", "edi, [esi + 0xd4]")
        self.instruction(0x4D08DC, "mov", "eax, dword ptr [edi + 0xc]")
        self.instruction(0x4D08EA, "call", "0x4032e0")
        self.instruction(0x4D08EF, "mov", "dword ptr [edi + 0xc], ebx")
        self.assertEqual(0x3E04 + 0xD4, 0x3ED8)
        self.assertEqual(0x3ED8 + 0xC, 0x3430 + 0xAB4)
        self.assertEqual(self.read(0x4D2B0E, 14),
                         bytes.fromhex("8b87b40a000085c00f8542020000"))
        self.assertEqual(self.read(0x4D2D54, 24),
                         bytes.fromhex("8b87b40a000085c0741283bfd40800000974096a098bcee8"))

    def test_history_offsets_and_nonclamping_count_write_order(self):
        for address, mnemonic, operands in (
            (0x4A7512, "mov", "byte ptr [edi + 0x236], bl"),
            (0x4A7518, "mov", "byte ptr [edi + 0x260], bl"),
            (0x4A751E, "mov", "byte ptr [edi + 0x76c], 0"),
            (0x4A7525, "mov", "eax, dword ptr [edi + 0x774]"),
            (0x4A752B, "cmp", "eax, 8"),
            (0x4A753A, "lea", "esi, [edi + 0x770]"),
            (0x4A7540, "dec", "edx"),
            (0x4A7547, "mov", "dword ptr [esi + 4], edx"),
            (0x4A754C, "call", "dword ptr [eax + 0x28]"),
            (0x4A7557, "inc", "eax"),
            (0x4A7558, "cmp", "eax, ecx"),
            (0x4A758C, "mov", "dword ptr [esi + 4], ecx"),
            (0x4A7598, "add", "ecx, 0xfffffff"),
            (0x4A759E, "shl", "ecx, 4"),
            (0x47BACC, "mov", "dword ptr [esi + 8], eax"),
            (0x47BAD7, "call", "0x463ff0"),
            (0x47BAEB, "mov", "dword ptr [esi], edi"),
            (0x47BAF0, "rep stosd", "dword ptr es:[edi], eax"),
            (0x47BB38, "call", "0x463fe0"),
        ):
            self.instruction(address, mnemonic, operands)
        self.assertEqual([0x3430 + value for value in (0x236, 0x260, 0x76C, 0x770, 0x774, 0x778)],
                         [0x3666, 0x3690, 0x3B9C, 0x3BA0, 0x3BA4, 0x3BA8])

    def test_input_live_reads_shared_references_and_common_tail(self):
        for address, mnemonic, operands in (
            (0x4D288A, "mov", "ecx, dword ptr [eax + 0x2f8]"),
            (0x4D289C, "mov", "edx, dword ptr [eax + 0x2fc]"),
            (0x4D28DF, "mov", "eax, dword ptr [0x66a094]"),
            (0x4D28EC, "mov", "eax, dword ptr [0x66a0a4]"),
            (0x4D295B, "call", "0x4ced30"),
            (0x4D298E, "call", "dword ptr [edx + 0x28]"),
            (0x4D29DF, "call", "0x457e30"),
            (0x4D29F1, "call", "0x457d00"),
            (0x4D2A2B, "call", "0x481e80"),
            (0x4D2B0E, "mov", "eax, dword ptr [edi + 0xab4]"),
            (0x4D2B16, "jne", "0x4d2d5e"),
            (0x4D2C6E, "idiv", "dword ptr [ecx + 0x12d10]"),
            (0x4D2CA5, "call", "0x455190"),
            (0x4D2D2B, "call", "dword ptr [edx + 0x96c]"),
            (0x4D2D41, "call", "dword ptr [edi + 0x220]"),
            (0x4D2D4B, "call", "0x4d32f0"),
            (0x4D2D54, "mov", "eax, dword ptr [edi + 0xab4]"),
            (0x4D2D5E, "cmp", "dword ptr [edi + 0x8d4], 9"),
            (0x4D2D6B, "call", "0x4d32f0"),
        ):
            self.instruction(address, mnemonic, operands)
        self.assertEqual(self.read(0x6459F8, 6), b"Salon\0")
        self.assertEqual([0x3430 + value for value in (0x9DC, 0xAB4, 0x8D4, 0x73C, 0x1734, -0x264, -0x3B0)],
                         [0x3E0C, 0x3EE4, 0x3D04, 0x3B6C, 0x4B64, 0x31CC, 0x3080])

    def test_expanded_picker_and_random_consumers(self):
        self.instruction(0x457F01, "test", "ebx, ebx")
        self.instruction(0x457F30, "mov", "dword ptr [esp + 0x14], edx")
        self.instruction(0x457F42, "cmp", "ebx, 0x13")
        self.instruction(0x457F47, "cmp", "ebx, 0x14")
        self.instruction(0x457F52, "mov", "ebx, dword ptr [ebx + 0x3218]")
        self.instruction(0x457F67, "mov", "ebp, esi")
        self.instruction(0x457F69, "add", "ecx, ebx")
        self.instruction(0x457F90, "jl", "0x457fc0")
        self.instruction(0x5813B6, "cmp", "eax, 0xc")
        self.instruction(0x5813BD, "push", "0xa")
        self.instruction(0x5813C6, "cmp", "eax, 0x41")
        self.instruction(0x5813CD, "push", "0x14")
        self.instruction(0x420B90, "call", "dword ptr [0x5a73a8]")
        self.instruction(0x420B96, "sar", "eax, 2")
        self.instruction(0x420B9A, "mov", "ecx, 0x64")
        self.instruction(0x420B9F, "idiv", "ecx")

    def test_large_salon_consumers_are_distinct_required_boundaries(self):
        for address, mnemonic, operands in (
            (0x4D2A54, "call", "0x42a650"),
            (0x4D2A63, "push", "0xf3"),
            (0x4D2A6A, "call", "dword ptr [edx + 0x474]"),
            (0x4D2A8C, "call", "0x463600"),
            (0x4D2A95, "call", "0x59430c"),
            (0x4D2AB0, "call", "dword ptr [ebx + 0x790]"),
            (0x4D2ABF, "call", "dword ptr [eax + 0x2d8]"),
            (0x4D2AD2, "call", "dword ptr [ebx + 0x220]"),
            (0x4D2AE1, "call", "dword ptr [edx + 0x2a8]"),
            (0x4D2AEF, "call", "0x4cdec0"),
        ):
            self.instruction(address, mnemonic, operands)


if __name__ == "__main__":
    unittest.main()
