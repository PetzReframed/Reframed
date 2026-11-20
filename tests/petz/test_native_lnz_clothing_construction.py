"""Original clothing constructor, typed ownership, vector and unwind evidence."""

from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

from capstone import Cs, CS_ARCH_X86, CS_MODE_32
import pefile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original evidence")
class NativeLnzClothingConstructionEvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        data = (Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe").read_bytes()
        if sha256(data).hexdigest() != "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab":
            raise AssertionError("Clothing construction requires the verified original executable")
        cls.pe = pefile.PE(data=data)
        cls.decoder = Cs(CS_ARCH_X86, CS_MODE_32)

    @classmethod
    def tearDownClass(cls):
        cls.pe.close()

    def read(self, address, size):
        return self.pe.get_data(address - 0x400000, size)

    def body(self, first, last):
        return list(self.decoder.disasm(self.read(first, last - first), first))

    def at(self, first, last):
        return {i.address: (i.mnemonic, i.op_str) for i in self.body(first, last)}

    def test_complete_constructor_copy_removal_and_owned_lifecycle_bodies(self):
        for first, last, digest in (
            (0x429820, 0x429C00, "0793663e7dc5d024332b13ed88526098e917940cddd4eada6e87929365fb79ab"),
            (0x429330, 0x4295A3, "41027d0c554cd9ad583fe2239487acedfb3f3da57fed1115fbd8bf879998594f"),
            (0x429060, 0x429330, "175cdd443367d28a11b1ba46c64a316ff36062ada2caa2ba56c7a7f630cfdc99"),
            (0x42C020, 0x42C200, "bf8569568810da82ee1b59c20f43afb22fee22972ab46741ee21968ec6434431"),
            (0x42C320, 0x42C510, "852721bfe47e78619e11b3b4a57ea973e1b2213dd37d28fb1d0850e1c1b706ae"),
            (0x42D820, 0x42D9A0, "eb49f793d006d5f4378f6ba176b319c5641d77b8146b3ed4bf9a2d2908d7c440"),
            (0x42DC10, 0x42DDB0, "1cb4395a992e029b1fe60f705277d4e0aa632e750148ac5ba8bb1ee507f8e90f"),
            (0x42E330, 0x42E4F0, "fa7f11fe83e3ccfa7779cefd6e1471a7e016306bf2751639fb4bf1cd1102b8c9"),
            (0x42E680, 0x42E860, "6cf7fe965c72e69cb7fe40db9e1cc9187df01ad23dca959c57ee33c71a2a324e"),
            (0x426610, 0x426760, "e6b73b563d5020f966dbc0a19f2ab02e91ced1aee7a04319ce60bb6693c849ad"),
            (0x4267C0, 0x4268B0, "dbd2ee76ca4a954f566a2e83850ad945260233159f0335bbc65c17cab1845929"),
            (0x42BE80, 0x42C020, "9f0fef0ba45bb5c3966785018f781e73b1711447afeeea4d9c54673c7e8160ff"),
            (0x42D110, 0x42D1A0, "a7e3ea0c7d64d83efea5701df2b84de6623fc5ae457d49ccd7259d24187545ca"),
            (0x427580, 0x4275A0, "b44f0cb803b16acd75388c1eb1d38744bf167cd599e9e5e4316b9da3102aa895"),
            (0x42B0B0, 0x42B1D0, "50b0dc3303d6e7a405ca3660bbcaf1208fa70e33e62f56ba9d25d7d42962c3a9"),
            (0x4297A0, 0x429820, "0bc0e583438d23199ed215064f3a11720c4ed3bfa066d8ef574d558724223d48"),
        ):
            with self.subTest(first=hex(first)):
                self.assertEqual(sha256(self.read(first, last - first)).hexdigest(), digest)

    def test_root_allocations_selection_and_null_binding_calls(self):
        body = self.body(0x429820, 0x429C00)
        at = self.at(0x429820, 0x429C00)
        calls = [(i.address, i.op_str) for i in body if i.mnemonic == "call"]
        self.assertEqual(calls[:4], [(0x429850, "0x463ff0"), (0x429868, "0x463ff0"),
                                   (0x429886, "0x519180"), (0x429893, "0x469940")])
        self.assertEqual(at[0x429843], ("push", "ebp"))
        self.assertEqual(at[0x429857], ("push", "ebp"))
        self.assertEqual(at[0x429840], ("xor", "ebp, ebp"))
        self.assertEqual(at[0x429873], ("lea", "edi, [esi + 0x18]"))
        self.assertEqual(at[0x42988B], ("push", "0x200"))
        self.assertEqual(at[0x42989F], ("push", "0x63c248"))
        self.assertEqual(at[0x429A62], ("push", "0x63c238"))
        self.assertEqual(self.pe.get_string_at_rva(0x63C248 - 0x400000), b"[Flat Clothing]")
        self.assertEqual(self.pe.get_string_at_rva(0x63C238 - 0x400000), b"[Add Clothing]")
        for address in (0x429979, 0x429B39):
            self.assertEqual(at[address], ("push", "ebp"))
        self.assertEqual(at[0x42998A], ("jle", "0x429995"))
        self.assertEqual(at[0x429B4A], ("jle", "0x429b55"))
        self.assertEqual(at[0x42995D], ("push", "ecx"))
        self.assertEqual(at[0x429959], ("lea", "ecx, [esp + 0x10]"))
        self.assertEqual(at[0x429B19], ("lea", "edx, [esp + 0x10]"))
        self.assertEqual(at[0x429B1D], ("push", "edx"))
        self.assertEqual(at[0x429BFD], ("ret", "8"))

    def test_typed_copy_constructors_exact_capacity_publication_and_complete_bodies(self):
        for first, last, digest in (
            (0x4269D0, 0x426B2F, "a45826adbbd68379559aa70fd9f61eb5a9ef1c7bf04f20ae7a03082d6af29474"),
            (0x42637E, 0x426401, "dbdfc809bdd8f58c6f7779be00ef1b00be3e6788b8a7e1f2dd405f8ba94997ef"),
            (0x426439, 0x4264D7, "e0f4db6edebe321cb13708dbc33e9d0a1d4c8b48b6e3066fd854d88b66c985c5"),
            (0x42B5A0, 0x42B7B6, "b1dae1faa3231ad3091b8167b1aa6426c0552480d65c5f1973f3b9e04778396d"),
            (0x42B840, 0x42B8B1, "c650fb3e482bb556923b13fbe9cf2dcba947fd63d3272e16c748daef8e6ea6df"),
            (0x42B8F0, 0x42B96E, "452d4004676f069ead48306a2351d6338716fb72959f83bae5882fc03767d27d"),
            (0x42B970, 0x42B9CB, "7923198e0054510775089894925ebbd5437069fc5515fcfd09433df3f42bbeea"),
            (0x42BA10, 0x42BA84, "86aa53b7ed592c83870ee96c9511930bd6278c5c9bfbcb6e30fd36b698235b8c"),
            (0x595077, 0x5950E3, "d2a71e59c4cb94401a0725c8360a745737224f082f79a10bdd4e56d5965728df"),
        ):
            with self.subTest(first=hex(first)):
                self.assertEqual(sha256(self.read(first, last-first)).hexdigest(), digest)
        at = self.at(0x4269D0, 0x426B2F)
        self.assertEqual(at[0x426A00], ("mov", "ecx, 0x31"))
        self.assertEqual(at[0x426A0D], ("mov", "dword ptr [ebx + 0xc8], eax"))
        self.assertEqual(at[0x426A19], ("mov", "dword ptr [ebx + 0xcc], ecx"))
        self.assertEqual(at[0x426A29], ("mov", "edx, dword ptr [ebp + 0xd4]"))
        self.assertEqual(at[0x426A35], ("mov", "eax, dword ptr [ebp + 0xd4]"))
        self.assertEqual(at[0x426A45], ("call", "0x463ff0"))
        self.assertEqual(at[0x426A4A], ("mov", "edx, dword ptr [ebx + 0xd4]"))
        self.assertEqual(at[0x426A56], ("mov", "dword ptr [ebx + 0xd0], edi"))
        self.assertEqual(at[0x426A7D], ("mov", "eax, dword ptr [ebx + 0xd4]"))
        self.assertEqual(at[0x426A83], ("mov", "ebp, dword ptr [ebp + 0xd0]"))
        self.assertEqual(at[0x426A89], ("mov", "ecx, dword ptr [ebx + 0xd0]"))
        self.assertEqual(at[0x426AE8], ("call", "0x4920f0"))
        self.assertEqual(at[0x426B18], ("mov", "dword ptr [ebx], 0x5a89cc"))

    def test_typed_copy_member_order_scalars_and_unwind_states(self):
        flat = self.at(0x42637E, 0x426401)
        self.assertEqual([(address, instruction[1]) for address, instruction in flat.items()
                          if instruction[0] == "call"],
                         [(0x426384, "0x4269d0"), (0x4263A6, "0x42b5a0"),
                          (0x4263BC, "0x42b5a0"), (0x4263D2, "0x42b840"),
                          (0x4263E8, "0x42b8f0"), (0x4263FA, "0x48fae0")])
        self.assertEqual(flat[0x4263A0], ("mov", "dword ptr [esi + 0xdc], edx"))
        self.assertEqual(flat[0x4263F0], ("mov", "dword ptr [esi], 0x5a89ac"))
        added = self.at(0x426439, 0x4264D7)
        self.assertEqual(added[0x426455], ("mov", "ecx, 6"))
        self.assertEqual(added[0x426470], ("call", "0x42b970"))
        self.assertEqual(added[0x426486], ("call", "0x42ba10"))
        self.assertEqual(added[0x426497], ("mov", "dword ptr [ebx + 0x10c], edx"))
        self.assertEqual(added[0x4264AE], ("mov", "dword ptr [ebx + 0x110], eax"))
        self.assertEqual(added[0x4264B4], ("call", "0x42b8f0"))
        self.assertEqual(added[0x4264BF], ("mov", "dword ptr [ebx + 0x120], edx"))
        self.assertEqual(added[0x4264CB], ("mov", "dword ptr [ebx + 0x124], eax"))
        self.assertEqual(added[0x4264D1], ("mov", "dword ptr [ebx], 0x5a898c"))
        self.assertEqual([struct.unpack("<iI", self.read(0x5D8478 + i*8, 8)) for i in range(17, 26)],
                         [(4, 0x595077), (17, 0x595082), (18, 0x59508A),
                          (19, 0x595098), (20, 0x5950A6), (4, 0x5950B4),
                          (22, 0x5950BF), (23, 0x5950C7), (24, 0x5950D5)])

    def test_container_copy_exact_allocations_mask_reset_binding_virtuals_and_two_state_unwind(self):
        for first, last, digest in (
            (0x4296B0, 0x429799, "e9064583dfa636d59d6673635fb943c54de9a178ba2b4a20f8ef1672ca49dde0"),
            (0x42BA90, 0x42BCCC, "f240276606edb792e4b49dc2d02a9dedadb38f32062522db4f6cfb900538216e"),
            (0x426980, 0x426995, "7d9e7955b70e5e788520e23edfa4e9d5ee22307fd4b1d4c45dbbf426d4fe7005"),
            (0x4269A0, 0x4269CC, "678d9c49086505eb674e5e607603495c0872cba6e58a2b2eeb9770ab2c779771"),
        ):
            self.assertEqual(sha256(self.read(first, last-first)).hexdigest(), digest)
        at = self.at(0x4296B0, 0x429799)
        self.assertEqual(at[0x4296D8], ("mov", "eax, dword ptr [edi + 4]"))
        self.assertEqual(at[0x4296DE], ("mov", "eax, dword ptr [edi + 4]"))
        self.assertEqual(at[0x4296EF], ("call", "0x463ff0"))
        self.assertEqual(at[0x429700], ("call", "0x42d820"))
        self.assertEqual(at[0x429711], ("call", "0x42da00"))
        self.assertEqual(at[0x429723], ("call", "0x42ba90"))
        self.assertEqual(at[0x42972B], ("push", "0x200"))
        self.assertEqual(at[0x429736], ("call", "0x469940"))
        for address in (0x42974C, 0x429771):
            self.assertEqual(at[address], ("call", "dword ptr [edx + 4]"))
        self.assertEqual(at[0x42974F], ("mov", "eax, dword ptr [esi + 4]"))
        self.assertEqual(at[0x429774], ("mov", "eax, dword ptr [esi + 0x10]"))
        self.assertEqual(struct.unpack("<7I", self.read(0x5D8780, 28)),
                         (0x19930520, 2, 0x5D87A0, 0, 0, 0, 0))
        self.assertEqual(struct.unpack("<iIiI", self.read(0x5D87A0, 16)), (-1, 0x595340, 0, 0x595348))
        for first,last,pointer,count in [(0x42DB89,0x42DBF5,0x42DBD0,0x42DBD2),
                                        (0x42BC2A,0x42BC8D,0x42BC5E,0x42BC60)]:
            at = self.at(first,last)
            self.assertEqual(at[pointer], ("mov", "eax, dword ptr [edi]"))
            self.assertEqual(at[count], ("mov", "dword ptr [edi + 4], esi"))

    def test_complete_parser_vector_append_shrink_and_initializer_bodies(self):
        for first, last, digest in (
            (0x42CE00, 0x42CF70, "472261263f3db7df26859a5885ae37bb01e8962b3a9266813bc7f1b20778182b"),
            (0x42CCB0, 0x42CDFF, "788aa11242c3742c0010ff9f6da9d47ee2127e66fd4e3d0f31b3f3ec3a50a51e"),
            (0x42D210, 0x42D284, "769fb9ea1b65ad536154f7236d5f533a44da2f37c92a87d105b56f57c1f73a83"),
            (0x42C6F0, 0x42C825, "ac5cdb61a2d8b6add5abac907bdb617e2f0d7b4031c2de4805104f6a3250e466"),
            (0x42D290, 0x42D35D, "72a3435aa5b170fbadd96592b686dc9353b5125fd294ee86a91905b8ba7e78ba"),
            (0x42D4B0, 0x42D581, "c16479a1fb497f578ab32ad85e23fb0bd871903e44e43f43cd3b10ef1d1dbd44"),
            (0x42D590, 0x42D63A, "1f66dc4d20db1db2f1aad52b13144db88f3008833a0145a8c6cde0e5b37364ae"),
            (0x42D740, 0x42D813, "5645af48a172139c9b9b3cec3fc329cd46de9a79be7e301b1e8200334c52e4a1"),
            (0x42CA90, 0x42CB0D, "57250bfce68b7be293ad573ca015fbd2b306ea5458e903fdbb6aedf0f977af9c"),
            (0x42D110, 0x42D19B, "9641763754125e69a205b82eb824d81c76edd3ae6549923f68d32171fd28e0a2"),
            (0x42B1D0, 0x42B215, "3028aebe206ab1867116bb9ac32dfac97260affcfe3b1b49a1ec524e6776af06"),
            (0x427389, 0x4273C8, "d185918520cc7d0b42585df8c7d5d65176b031dfaeec80c321d205902aee2a4b"),
        ):
            with self.subTest(first=hex(first)):
                self.assertEqual(sha256(self.read(first, last - first)).hexdigest(), digest)

    def test_append_pointer_capture_count_publication_and_growth_live_reads(self):
        at = self.at(0x42CE00, 0x42CF70)
        self.assertEqual(at[0x42CE46], ("mov", "dword ptr [ebx + 8], eax"))
        self.assertEqual(at[0x42CE55], ("call", "0x463ff0"))
        self.assertEqual(at[0x42CE5A], ("mov", "ecx, dword ptr [ebx + 4]"))
        self.assertEqual(at[0x42CE60], ("mov", "dword ptr [ebx], eax"))
        self.assertEqual(at[0x42CE66], ("call", "0x42d110"))
        self.assertEqual(at[0x42CE6B], ("mov", "eax, dword ptr [ebx + 4]"))
        self.assertEqual(at[0x42CED6], ("mov", "eax, dword ptr [edi + 4]"))
        self.assertEqual(at[0x42CF1E], ("mov", "eax, dword ptr [ebx + 4]"))
        self.assertEqual(at[0x42CF4B], ("mov", "ecx, dword ptr [ebx]"))
        self.assertEqual(at[0x42CF52], ("mov", "dword ptr [ebx + 4], esi"))
        self.assertEqual(at[0x42CF62], ("call", "0x42d110"))
        at = self.at(0x42D4B0, 0x42D581)
        self.assertEqual(at[0x42D566], ("mov", "dword ptr [ebx + 4], eax"))
        self.assertEqual(at[0x42D56C], ("mov", "eax, dword ptr [ebx]"))
        at = self.at(0x42D590, 0x42D63A)
        self.assertEqual(at[0x42D621], ("mov", "dword ptr [esi + 4], edx"))
        self.assertEqual(at[0x42D626], ("mov", "edx, dword ptr [esi]"))
        at = self.at(0x42D740, 0x42D813)
        self.assertEqual(at[0x42D7EC], ("mov", "edx, dword ptr [ebx]"))
        self.assertEqual(at[0x42D7F3], ("mov", "dword ptr [ebx + 4], esi"))
        at = self.at(0x427389, 0x4273C8)
        self.assertEqual(at[0x427395], ("call", "0x42c830"))
        self.assertEqual(at[0x42739D], ("mov", "edx, dword ptr [edi]"))
        self.assertEqual(at[0x4273A4], ("mov", "dword ptr [edi + 4], ebp"))
        self.assertEqual(at[0x4273B7], ("call", "0x42ca90"))

    def test_polymorphic_tables_and_real_separate_resource_parser_entries(self):
        self.assertEqual(struct.unpack("<7I", self.read(0x5A89AC, 28)),
                         (0x4265F0, 0x426980, 0x4265E0, 0x426FA0, 0x4275A0, 0x427BE0, 0x427E40))
        self.assertEqual(struct.unpack("<7I", self.read(0x5A898C, 28)),
                         (0x4267A0, 0x4269A0, 0x426790, 0x427EF0, 0x4286B0, 0x428AE0, 0x428B20))
        self.assertEqual(struct.unpack("<7I", self.read(0x5A89CC, 28)),
                         (0x4265C0, 0x426980, 0x594306, 0x594306, 0x594306, 0x594306, 0x594306))
        self.assertEqual(self.at(0x4265E0, 0x4265E6)[0x4265E0], ("mov", "eax, 0x63c248"))
        self.assertEqual(self.at(0x426790, 0x426796)[0x426790], ("mov", "eax, 0x63c238"))
        # Pin the actual unreplaced parser bodies: no arbitrary successful callback
        # may stand in for these selected-section consumers.
        for first, last, digest in (
            (0x426FA0, 0x427580, "8bf5f1cfe3e7a9d67e8784769dcf56710bf76cf6744101de1991e41c1ec16b61"),
            (0x427EF0, 0x4286B0, "4fd16d35c838ef34991bd323e8cfc801f40434a19eec01b97377d265e07847cf"),
        ):
            self.assertEqual(sha256(self.read(first, last - first)).hexdigest(), digest)
        at = self.at(0x425A30, 0x425E56)
        self.assertEqual(at[0x425DAE], ("call", "dword ptr [edx + 8]"))
        self.assertEqual(at[0x425DC9], ("push", "esi"))
        self.assertEqual(at[0x425DCA], ("push", "ecx"))
        self.assertEqual(at[0x425DCD], ("call", "dword ptr [eax + 0xc]"))

    def test_remove_precedes_rtti_and_append_count_precedes_constructor(self):
        at = self.at(0x429330, 0x4295A3)
        self.assertEqual(at[0x42934D], ("call", "0x429060"))
        self.assertEqual(at[0x429361], ("call", "0x59430c"))
        self.assertEqual(at[0x429377], ("call", "0x59430c"))
        self.assertEqual(at[0x4293A1], ("mov", "dword ptr [esi + 4], edi"))
        self.assertEqual(at[0x4293AE], ("lea", "edi, [ecx + edx - 0x110]"))
        self.assertEqual(at[0x4293B8], ("call", "0x42d820"))
        self.assertEqual(at[0x4293C0], ("call", "0x42c020"))
        self.assertEqual(at[0x429488], ("mov", "dword ptr [esi + 4], eax"))
        self.assertEqual(at[0x429491], ("lea", "edi, [ecx + eax*8 - 0x128]"))
        self.assertEqual(at[0x42949B], ("call", "0x42dc10"))
        self.assertEqual(at[0x4294A7], ("call", "0x42c320"))
        self.assertEqual(at[0x4293C7], ("je", "0x429599"))
        self.assertEqual(at[0x4294AE], ("je", "0x429599"))

    def test_removal_calls_deleting_destructor_zero_then_memmove_not_copy_constructor(self):
        at = self.at(0x429060, 0x429330)
        self.assertEqual(at[0x429091], ("add", "edi, 0x110"))
        self.assertEqual(at[0x4291DE], ("add", "edi, 0x128"))
        self.assertEqual(at[0x42916A], ("push", "0"))
        self.assertEqual(at[0x42916E], ("call", "dword ptr [eax]"))
        self.assertEqual(at[0x4292D7], ("push", "0"))
        self.assertEqual(at[0x4292DB], ("call", "dword ptr [edx]"))
        self.assertEqual(at[0x42918B], ("mov", "dword ptr [esi + 4], ecx"))
        self.assertEqual(at[0x4292F0], ("mov", "dword ptr [esi + 0x10], edx"))
        self.assertEqual(at[0x4291B0], ("call", "dword ptr [0x5a7388]"))
        self.assertEqual(at[0x42931B], ("call", "dword ptr [0x5a7388]"))
        imports = {item.address: (library.dll, item.name)
                   for library in self.pe.DIRECTORY_ENTRY_IMPORT for item in library.imports}
        self.assertEqual(imports[0x5A7388], (b"MSVCRT.dll", b"memmove"))
        self.assertEqual(at[0x4290C0], ("je", "0x42915a"))
        self.assertEqual(at[0x429210], ("je", "0x4292cc"))

    def test_capacity_publication_allocation_copy_and_release_order(self):
        for first, last, publication, allocate, construction, destruction, release in (
            (0x42E330, 0x42E4F0, 0x42E386, 0x42E389, 0x42E39A, 0x42E4C6, 0x42E4D8),
            (0x42E680, 0x42E860, 0x42E6CE, 0x42E6D8, 0x42E6E9, 0x42E839, 0x42E84B),
        ):
            at = self.at(first, last)
            self.assertEqual(at[publication], ("mov", "dword ptr [esi + 8], eax"))
            self.assertEqual(at[allocate], ("call", "0x463ff0"))
            self.assertEqual(at[construction][0], "call")
            self.assertIn(at[destruction][1], ("dword ptr [eax]", "dword ptr [edx]"))
            self.assertEqual(at[release], ("call", "0x463fe0"))
            self.assertLess(publication, allocate)
            self.assertLess(allocate, construction)
            self.assertLess(construction, destruction)
            self.assertLess(destruction, release)

    def test_copy_fields_nested_owned_arrays_and_paint_padding(self):
        flat = self.at(0x42C020, 0x42C200)
        added = self.at(0x42C320, 0x42C510)
        self.assertEqual(flat[0x42C038], ("mov", "ecx, 0x31"))
        self.assertEqual(added[0x42C338], ("mov", "ecx, 0x31"))
        self.assertEqual(flat[0x42C08D], ("call", "0x42b4f0"))
        self.assertEqual(added[0x42C38D], ("call", "0x42b4f0"))
        self.assertEqual(flat[0x42C0DF], ("call", "0x42be80"))
        self.assertEqual(flat[0x42C125], ("call", "0x42be80"))
        self.assertEqual(added[0x42C3A9], ("mov", "ecx, 6"))
        self.assertEqual(added[0x42C469], ("call", "0x42cc70"))
        self.assertEqual(added[0x42C4DD], ("call", "0x42cc00"))
        paint = self.at(0x42BE80, 0x42C020)
        self.assertEqual(paint[0x42BFA6], ("mov", "cl, byte ptr [eax - 8]"))
        self.assertEqual(paint[0x42BFA9], ("mov", "byte ptr [edx - 8], cl"))
        self.assertEqual(paint[0x42BF70], ("add", "eax, 0x4c"))
        # The byte at44 is copied,45..47 are omitted; final copiedDWORD is88,
        # so8c..8f retains initialized destination bytes instead of source padding.
        self.assertEqual(paint[0x42BFEB], ("mov", "eax, dword ptr [eax + 0x3c]"))
        self.assertEqual(paint[0x42BFEE], ("mov", "dword ptr [edx + 0x3c], eax"))
        self.assertEqual(0x4C + 0x3C + 4, 0x8C)

    def test_nineteen_constructor_unwind_states_have_no_catch_and_exact_member_chain(self):
        self.assertEqual(sha256(self.read(0x5D87B0, 0xB8)).hexdigest(),
                         "a3cef4e135aea41f86095377ec326338ba30659c85b3f4da5f110cade8630447")
        self.assertEqual(struct.unpack("<7I", self.read(0x5D87B0, 28)),
                         (0x19930520, 19, 0x5D87D0, 0, 0, 0, 0))
        entries = [struct.unpack("<iI", self.read(0x5D87D0 + index * 8, 8)) for index in range(19)]
        self.assertEqual(entries, [
            (-1, 0x595360), (0, 0x59536B), (1, 0x595379), (2, 0x595384),
            (3, 0x59538C), (4, 0x595394), (1, 0x59539C), (1, 0x5953A7),
            (7, 0x5953B2), (8, 0x5953BA), (9, 0x5953C2), (1, 0x5953CA),
            (1, 0x5953D2), (12, 0x5953DD), (13, 0x5953E5), (1, 0x5953ED),
            (1, 0x5953F8), (16, 0x595403), (17, 0x59540B),
        ])
        self.assertEqual(sha256(self.read(0x595360, 0xB3)).hexdigest(),
                         "a8da94fcb69891f4cb79129f4b4cb2c656bf501ba070e36944abbc154d1fd64e")
        at = self.at(0x595360, 0x595413)
        self.assertEqual(at[0x595366], ("jmp", "0x4297a0"))
        self.assertEqual(at[0x595371], ("add", "ecx, 0xc"))
        self.assertEqual(at[0x595374], ("jmp", "0x4297e0"))
        self.assertEqual(at[0x5953A2], ("jmp", "0x426610"))
        self.assertEqual(at[0x5953F3], ("jmp", "0x4267c0"))

    def test_deleting_container_destructor_owns_original_receiver_and_unwinds_flat_after_added(self):
        for first, size, digest in (
            (0x474E50, 0x1E, "5f48a4de1ad4172f36ea90120b05c90878db559353e6bf9516de9f1531d48b7a"),
            (0x474E90, 0xB0, "55697f3b77fc78557a740c28aa904d80177c260c32d9970d05a0c33056e1c7e9"),
            (0x5DA3C8, 0x28, "d3ec691557186fcbef10e0ea66c659c89eb56bc05cf51022442c309d4cc4f6ac"),
            (0x5969B0, 0x12, "0b6e829c78ce9b89560a1554a81f5cd1333c7382658f22b4b1fad48a4124e973"),
            (0x5D8578, 0x40, "7abcd58571b5b5f5036efb71ea5a9d7113e4d8ff6699e5e3859a0b62173df56f"),
            (0x5D85B8, 0x38, "f6250f9258a6554a8f0a1d3c737ad994580d2cc455c99b80a918e5559e7258b5"),
        ):
            self.assertEqual(sha256(self.read(first, size)).hexdigest(), digest)
        wrapper = self.at(0x474E50, 0x474E6E)
        self.assertEqual(wrapper[0x474E51], ("mov", "esi, ecx"))
        self.assertEqual(wrapper[0x474E53], ("call", "0x474e90"))
        self.assertEqual(wrapper[0x474E58], ("test", "byte ptr [esp + 8], 1"))
        self.assertEqual(wrapper[0x474E5F], ("push", "esi"))
        self.assertEqual(wrapper[0x474E60], ("call", "0x463fe0"))
        at = self.at(0x474E90, 0x474F40)
        self.assertEqual(at[0x474EAF], ("mov", "eax, dword ptr [edi + 0x10]"))
        self.assertEqual(at[0x474EB2], ("mov", "esi, dword ptr [edi + 0xc]"))
        self.assertEqual(at[0x474EC9], ("call", "dword ptr [eax]"))
        self.assertEqual(at[0x474ECB], ("add", "esi, 0x128"))
        self.assertEqual(at[0x474EE4], ("mov", "dword ptr [edi + 0xc], 0"))
        self.assertEqual(at[0x474EEB], ("mov", "eax, dword ptr [edi + 4]"))
        self.assertEqual(at[0x474F08], ("call", "dword ptr [edx]"))
        self.assertEqual(at[0x474F0A], ("add", "esi, 0x110"))
        self.assertEqual(at[0x474F22], ("mov", "dword ptr [edi], 0"))
        self.assertEqual(struct.unpack("<7I", self.read(0x5DA3C8, 28)),
                         (0x19930520, 1, 0x5DA3E8, 0, 0, 0, 0))
        self.assertEqual(struct.unpack("<iI", self.read(0x5DA3E8, 8)), (-1, 0x5969B0))
        self.assertEqual(self.at(0x5969B0, 0x5969C2)[0x5969B3], ("jmp", "0x4297a0"))


if __name__ == "__main__":
    unittest.main()
