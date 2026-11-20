"""Complete original executable bodies and C++ unwind maps for fur ownership."""
from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

from capstone import Cs, CS_ARCH_X86, CS_MODE_32
import pefile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original evidence")
class NativeLnzFurLifecycleEvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        data = (Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe").read_bytes()
        if sha256(data).hexdigest() != "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab":
            raise AssertionError("Fur lifecycle requires the verified original executable")
        cls.pe = pefile.PE(data=data)
        cls.decoder = Cs(CS_ARCH_X86, CS_MODE_32)

    @classmethod
    def tearDownClass(cls):
        cls.pe.close()

    def data(self, start, end):
        return self.pe.get_data(start - 0x400000, end - start)

    def body(self, start, end):
        return list(self.decoder.disasm(self.data(start, end), start))

    def assert_instructions(self, start, end, expected):
        at = {i.address: (i.mnemonic, i.op_str) for i in self.body(start, end)}
        for address, instruction in expected.items():
            self.assertEqual(at[address], instruction, hex(address))

    def test_complete_load_copy_destructor_helpers_and_unwind_metadata(self):
        for start, end, digest in (
            (0x46A7D0, 0x46AB6B, "f87873b7c32b819b43d20fade2f9bc4612c044055410d007f7d4d2912199bb05"),
            (0x46AB70, 0x46AB80, "99c369c61b2c62733554f8d491b7a2aa675dae6864243d4b99361bad4147670d"),
            (0x46AB80, 0x46AC63, "a69d4ffe601fd15b0ef83856a8e62a3a780dae75b073691982e88d62d6c96a4e"),
            (0x474E70, 0x474E8E, "dd561e36bb3e6c93dd5493109389ecb790460c1227779d5d771eca85db844103"),
            (0x46B5E0, 0x46B676, "c29867e3f7ffcb2ec91aaa57a6049a44cf78ea4ab7f1ae50914b51842d428bc0"),
            (0x46C0F0, 0x46C151, "b2bc0df40580ac9d938ccb5bf6872768d9316853ee0bb808ce30289651a9ddee"),
            (0x46C160, 0x46C1BD, "41ee5de58d927743e6b06a865233450c38f354dec61a191487c669a02f8ca26a"),
            (0x46C280, 0x46C43D, "8f376160b238890392f785fc100f55723fc4c0cb4cfcabdb3dbc9ad10bc6c8bb"),
            (0x46C480, 0x46C4DA, "bd19ea2d6c886324716da1a48d6a99cf0678a359fd82853d113ad7ae8044fa5f"),
            (0x46C4E0, 0x46C63E, "93ad5c6d9e998f6ef9c7b197e9a1b5200b418563dbcffaa5fed76a62d4a8b0be"),
            (0x46CA50, 0x46CB3C, "1210a7b2a0d2fdbb397d264dcec3ea955db50ba6ffb8cd096804c27c7990855b"),
            (0x46CB40, 0x46CB66, "270460080e4888838a7972c4eaad6638d37de35ae04c7f40bda6ad82844351a8"),
            (0x46CB70, 0x46CBAB, "b795451145c39c1aa248ca695abd2b4ac15c06c667126020937088c1094018e1"),
            (0x46C440, 0x46C47A, "d04e7e80fbce76bd65ab5bac240e8e91470534bbb7fc99f1bf878f38721558e2"),
            (0x46C830, 0x46C876, "63a7784c45644e4f233736eb0ad14a518642f547e732f2801eb5698e5ad78272"),
            (0x42B9D0, 0x42BA04, "a38afca7ab30673a3f464382f4d962a827b49ef9f3988fa60c40743de79defc7"),
            (0x4CF360, 0x4CF38B, "66c1c42bc36bd47e678bb9db5e2af8db26c74ffd987e93d75c1b9affe311c320"),
            (0x48AAC0, 0x48AAEE, "04979ccde02e01538f56d49b1fdff43302082f0e13a906b0818772dd9353a8ae"),
            (0x48AD00, 0x48AD1E, "091ed9c8065fd0edceed3f65b440a4b468dfbc90429259642f4c276ffe9f07f2"),
            (0x482160, 0x48217A, "de71b7856041bdaab81596c11532506815fc3000ea762bcafe04344dcfc18b36"),
            (0x4CA750, 0x4CA805, "b518e5431b271ee604a7889b923330df3421d8884685a221bab77a446afa35e0"),
            (0x5961E0, 0x5962C7, "84352e04b838c222046cee1802ff0607800dd97dd642b24b2068435a25bbbbba"),
            (0x5962D0, 0x59630C, "ce9dc6da1169d483ee8dd8211b6a042c1ce99007918a114581b9a08481ac32e3"),
            (0x596410, 0x59643B, "85dad0f10b74137da6d57e8193e1e2c8e4e2183cd4d610a558d3976a8d3557f2"),
            (0x596440, 0x59647C, "590f82bb310c1cc89ccb3dc0d05478f3c8ee0f32dd983f9a3f663f76913534f6"),
            (0x5D9DB8, 0x5D9E70, "03ab3b72a7dab45637ca9d52c36bd36cc74cac8cef136a080aceea41ee3a1083"),
            (0x5D9E70, 0x5D9EB0, "5c70b2288e8dc89fc22b464acecaadebeb7bf2a05daab0c6e66f05c55d9e5a19"),
            (0x5D9F50, 0x5D9F88, "d4627b5544f0b867d21da2e15cb02a498438ad0704700906a4dafa8fe8ef5875"),
            (0x5D9F88, 0x5D9FC8, "da01f2f10ee822e32afd19b87d92c1faae5220d89ef6d728712dd64c5631ed59"),
        ):
            with self.subTest(start=hex(start)):
                self.assertEqual(sha256(self.data(start, end)).hexdigest(), digest)

    def test_old_owner_deleted_and_nulled_before_parse_then_copy_before_publication(self):
        self.assert_instructions(0x46A7D0, 0x46AB6B, {
            0x46A978: ("call", "0x463fe0"),
            0x46A980: ("mov", "dword ptr [ebp], ebx"),
            0x46A98F: ("call", "0x46ac70"),
            0x46A994: ("test", "al, al"),
            0x46A99C: ("push", "0xb0"),
            0x46A9A1: ("call", "0x463ff0"),
            0x46A9C3: ("mov", "dword ptr [ebp], edi"),
            0x46AA20: ("mov", "edx, dword ptr [esp + 0xa4]"),
            0x46AA2E: ("mov", "dword ptr [ebp + 0x8c], edx"),
            0x46AA34: ("mov", "eax, dword ptr [esp + 0xa4]"),
            0x46AA4A: ("mov", "dword ptr [ebp + 0x90], eax"),
            0x46AA6B: ("call", "0x46c480"),
            0x46AA79: ("mov", "byte ptr [ebp + 0xac], al"),
            0x46AA86: ("mov", "dword ptr [ecx], ebx"),
            0x46AAAA: ("call", "0x48ad00"),
        })

    def test_copy_members_reread_source_count_and_allocate_even_empty_vectors(self):
        for start, end, reads, allocator in (
            (0x46C0F0, 0x46C151, [0x46C0FE, 0x46C104], 0x46C112),
            (0x46C160, 0x46C1BD, [0x46C16F, 0x46C175], 0x46C17C),
            (0x46C280, 0x46C43D, [0x46C295, 0x46C29B], 0x46C2AE),
            (0x46C480, 0x46C4DA, [0x46C48F, 0x46C495], 0x46C4A3),
        ):
            body = self.body(start, end)
            at = {i.address: i for i in body}
            for address in reads:
                self.assertEqual(at[address].mnemonic, "mov")
                self.assertTrue(at[address].op_str.endswith("+ 4]"))
            self.assertEqual((at[allocator].mnemonic, at[allocator].op_str), ("call", "0x463ff0"))
            self.assertFalse(any(i.mnemonic.startswith("j") for i in body if i.address < allocator))

    def test_destructor_and_scalar_delete_order(self):
        body = self.body(0x46AB80, 0x46AC63)
        pointer_loads = [i.op_str for i in body if i.mnemonic == "mov" and i.op_str.startswith("eax, dword ptr [esi")]
        self.assertEqual(pointer_loads, ["eax, dword ptr [esi + 0xa0]", "eax, dword ptr [esi + 0x94]",
                                        "eax, dword ptr [esi + 0x84]", "eax, dword ptr [esi + 0x80]",
                                        "eax, dword ptr [esi + 0x74]", "eax, dword ptr [esi + 0x68]"])
        body = self.body(0x46B5E0, 0x46B676)
        self.assertEqual([i.op_str for i in body if i.mnemonic == "mov" and i.op_str.startswith("eax, dword ptr [esi")],
                         ["eax, dword ptr [esi + 0x28]", "eax, dword ptr [esi + 0x1c]",
                          "eax, dword ptr [esi + 0x10]", "eax, dword ptr [esi + 4]"])
        self.assert_instructions(0x474E70, 0x474E8E, {
            0x474E73: ("call", "0x46ab80"),
            0x474E78: ("test", "byte ptr [esp + 8], 1"),
            0x474E80: ("call", "0x463fe0"),
            0x474E88: ("mov", "eax, esi"),
        })

    def test_unwind_map_tracks_completed_members_not_unfinished_copy_allocations(self):
        entries = [struct.unpack("<iI", self.data(0x5D9DD8 + index * 8, 0x5D9DE0 + index * 8)) for index in range(19)]
        self.assertEqual(entries, [
            (-1, 0x5961E0), (0, 0x5961E8), (1, 0x5961F0), (2, 0x5961F8), (3, 0x596200),
            (-1, 0x596208), (5, 0x596213), (6, 0x596221), (7, 0x59622F), (8, 0x596240),
            (5, 0x596251), (10, 0x59625F), (11, 0x59626D), (12, 0x59627B), (13, 0x59628C),
            (-1, 0x59629D), (15, 0x5962A5), (16, 0x5962AD), (17, 0x5962B5),
        ])
        # A failure constructing the last vector unwinds94,80,74,68,root,temp.
        states = []
        state = 14
        while state >= 0:
            states.append(entries[state][1]); state = entries[state][0]
        self.assertEqual(states, [0x59628C, 0x59627B, 0x59626D, 0x59625F, 0x596251, 0x596208])
        # Marking initializer has only current-record partial-member cleanups.
        marking_map = [struct.unpack("<iI", self.data(0x5D9FA8 + index * 8, 0x5D9FB0 + index * 8)) for index in range(4)]
        self.assertEqual(marking_map, [(-1, 0x596440), (0, 0x596451), (1, 0x59645C), (2, 0x596467)])
        self.assertFalse(any("fs:" in i.op_str for i in self.body(0x46C280, 0x46C43D)))


if __name__ == "__main__":
    unittest.main()
