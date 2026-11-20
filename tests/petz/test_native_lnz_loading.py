"""Read-only whole-body evidence for the outer loader, not its texture slice."""

from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

from capstone import Cs, CS_ARCH_X86, CS_MODE_32
import pefile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original evidence")
class NativeLnzLoadingEvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        data = (Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe").read_bytes()
        if sha256(data).hexdigest() != (
            "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab"
        ):
            raise AssertionError("LnZ loading requires the verified original executable")
        cls.pe = pefile.PE(data=data)
        cls.decoder = Cs(CS_ARCH_X86, CS_MODE_32)

    def read(self, address, size):
        return self.pe.get_data(address - 0x400000, size)

    def instructions(self, address, size):
        return list(self.decoder.disasm(self.read(address, size), address))

    def direct_callers(self, target):
        callers = []
        for section in self.pe.sections:
            if not section.Characteristics & 0x20000000:
                continue
            data = section.get_data()
            start = 0
            while True:
                offset = data.find(b"\xe8", start)
                if offset < 0 or offset + 5 > len(data):
                    break
                address = 0x400000 + section.VirtualAddress + offset
                displacement = struct.unpack_from("<i", data, offset + 1)[0]
                if address + 5 + displacement == target:
                    callers.append(address)
                start = offset + 1
        return callers

    def test_whole_outer_body_and_reached_small_bodies(self):
        for address, size, digest in (
            (0x470570, 0x1C7C, "5a30ce864e5a03294c6a9e0b3d9d5c34fa884b66ac855c1c7d831953951b7627"),
            (0x470390, 0x29, "b07474f5a9228d62f1d313f0ca8082df82699da93163dc4abba2e6b648aa933c"),
            (0x4703C0, 0x16C, "bddb45cc432b935b077c4ee7a2708af2abc968f78e2898689d2c8744329244b4"),
            (0x470530, 0x36, "9454b47db3e1845b6158413b659cedd36b3c8d05d89808a2c9a211f07c9b36a7"),
            (0x46ED60, 0x120, "57d0317b2e2d3e60c064bee84f817851499bf6920f26d40dcae0d606dd90edca"),
            (0x46EEC0, 0xB5, "1d3cb16f9c0724fa74b0da370437199c3fffb57f9be83c7cf981b3a40082141c"),
            (0x46EFD0, 0xA9, "cfe66d0efadfe45f3577a5b2d1c99ae6f2aec4e199772aaa7d56da20a5e5d9a2"),
            (0x46F130, 0x71, "6b99d51a148f42d6ff5f27af79778f545a167d4e03d663a0b607e4ad8d0903c8"),
            (0x433D80, 0x4C, "67683bf3d0a1ebe2aee15996fa4f10ef6eded68475fb3ae7fd19d4dccb3f4da2"),
            (0x433D10, 0x65, "8587e5ba1ff252cad3be70ec4df80318fbbcc464c7dc35bf309215a4b916fd13"),
            (0x490050, 0x37, "a06d385fa400da4dfef315bbfe2563872431d0b6e0b46605fd845beb840ae518"),
            (0x48AFF0, 0x108, "95fcf73767f28d9975ecbf95b4e90608ed73bb7e3272d4eab7c0144a20d2738d"),
            (0x472880, 0xC9, "44e5f20047f78e02c1d8d267098ecf901c41800daf9b0f6c38104dc7ad7c5c22"),
            (0x472970, 0x10B, "127f81813671c6c892fc8294e5dfcd8b7132a9b292458d48ca8d91ac519730ec"),
            (0x5968D8, 0x1C, "d096960d931faa3a93eac3207f8e77b8741853233d05322eba66b2b6644bfc01"),
        ):
            with self.subTest(address=hex(address)):
                self.assertEqual(sha256(self.read(address, size)).hexdigest(), digest)
        last = self.instructions(0x470570, 0x1C7C)[-1]
        self.assertEqual((last.address, last.mnemonic, last.op_str), (0x4721E9, "ret", "0x10"))

    def test_actual_callers_and_wrapper_argument_order(self):
        self.assertEqual(self.direct_callers(0x470570), [0x4703B0, 0x4704E6, 0x47055A])
        wrapper = self.instructions(0x470390, 0x29)
        self.assertEqual(
            [(i.address, i.op_str) for i in wrapper if i.mnemonic == "call"],
            [(0x470393, "0x46e930"), (0x4703B0, "0x470570")],
        )
        self.assertEqual(
            [(i.mnemonic, i.op_str) for i in wrapper[3:14]],
            [
                ("mov", "eax, dword ptr [esi + 0x8b0]"),
                ("mov", "ecx, dword ptr [esp + 0xc]"),
                ("mov", "edx, dword ptr [esp + 0x10]"),
                ("push", "eax"), ("mov", "eax, dword ptr [esp + 0xc]"),
                ("push", "ecx"), ("push", "edx"), ("push", "eax"),
                ("mov", "ecx, esi"), ("call", "0x470570"), ("pop", "esi"),
            ],
        )

    def test_pair_reader_and_small_consumers_complete_original_bodies(self):
        for address, size, digest in (
            (0x433DD0, 0x13A, "f4bc4c0a917ac3e5904a80f51288b182f106b55ad5910c5d15bc2d79dee2395d"),
            (0x470A25, 0x20, "97c9a12efb1e9ff2f88da489cbc85c0c7caea06828d43d9e6cd23d907e7bbc99"),
            (0x474BD0, 0x36, "99ea108de8640f1bcdad34a60eef64daaf30c2496220e64dfc83e9e84979d4b1"),
            (0x470EE7, 0x3B, "61bd97da4813e771df9db5f2b482504e4766a27eca5aa953ba1932bd7bc01e76"),
            (0x469940, 0x1D, "101b65e886830662f30b432d1466cd9ed1ab05aa3a6602730324e7ccbfb04c5c"),
        ):
            with self.subTest(address=hex(address)):
                self.assertEqual(sha256(self.read(address, size)).hexdigest(), digest)
        body = self.instructions(0x433DD0, 0x13A)
        self.assertEqual([i.op_str for i in body if i.mnemonic == "call"], [
            "dword ptr [0x5a7290]", "dword ptr [0x5a7294]", "edi",
            "dword ptr [0x5a72f0]", "dword ptr [0x5a72a0]", "dword ptr [0x5a7288]",
            "edi", "dword ptr [0x5a72b0]", "dword ptr [0x5a72cc]",
        ])
        at = {i.address: (i.mnemonic, i.op_str) for i in body}
        for address, expected in {
            0x433E2F: ("mov", "dword ptr [ecx + 0x190], eax"),
            0x433E66: ("mov", "edx, dword ptr [esp + 0x78]"),
            0x433E6A: ("mov", "edi, dword ptr [0x5a728c]"),
            0x433E94: ("test", "byte ptr [edx + eax + 8], 1"),
            0x433EAC: ("cmp", "al, 0x2c"),
            0x433EB9: ("mov", "ecx, dword ptr [esp + 0x7c]"),
            0x433EE1: ("mov", "al, 1"),
            0x433EF2: ("ret", "0xc"),
            0x433EFA: ("xor", "al, al"),
        }.items():
            self.assertEqual(at[address], expected)
        # The third argument is popped but never read. Pair success reports
        # row availability, not failbit or successful numeric extraction.
        self.assertNotIn("dword ptr [esp + 0x80]", [i.op_str for i in body])
        aliases = self.instructions(0x474BD0, 0x36)
        self.assertEqual([i.op_str for i in aliases if i.mnemonic == "cmp"],
                         ["dword ptr [eax], 0", "dword ptr [eax], 0xff",
                          "dword ptr [eax], 8", "dword ptr [eax], 9"])
        self.assertEqual([i.op_str for i in aliases if i.mnemonic == "mov" and i.op_str.startswith("dword")],
                         ["dword ptr [eax], 0xf4", "dword ptr [eax], 0xf5",
                          "dword ptr [eax], 0xf8", "dword ptr [eax], 7"])
        omissions = self.instructions(0x470EE7, 0x3B)
        self.assertIn(("push", "0x200"), [(i.mnemonic, i.op_str) for i in omissions])
        self.assertIn(("mov", "byte ptr [ebx + edx], 1"), [(i.mnemonic, i.op_str) for i in omissions])

    def test_head_shot_pose_aliases_and_descriptor_scratch_reuse(self):
        self.assertEqual(sha256(self.read(0x4708F8, 0xF5)).hexdigest(),
                         "ecd158453b96a5bfde8116a4b7a02d8ed8ad7bb9f0412a483363ffd21c829259")
        body = self.instructions(0x4708F8, 0xF5)
        self.assertEqual([i.op_str for i in body if i.mnemonic == "call"],
                         ["0x433d80"] * 7 + ["0x433dd0"] * 3)
        self.assertEqual([i.op_str for i in body if i.mnemonic == "mov"
                          and i.op_str.startswith("dword ptr [ebp")], [
            "dword ptr [ebp + 0x30f0], ecx", "dword ptr [ebp + 0x30dc], eax",
            "dword ptr [ebp + 0x311c], edx", "dword ptr [ebp + 0x3124], ecx",
            "dword ptr [ebp + 0x3120], eax", "dword ptr [ebp + 0x315c], eax",
            "dword ptr [ebp + 0x3160], ecx", "dword ptr [ebp + 0x3164], 1",
        ])
        self.assertEqual([i.op_str for i in body if i.mnemonic == "lea"], [
            "edx, [esp + 0x1c]", "ecx, [esp + 0x1c]",
            "eax, [esp + 0x1c]", "edx, [esp + 0x1c]",
            "ecx, [ebp + 0x3130]", "edx, [ebp + 0x3134]", "eax, [ebp + 0x3138]",
            "ecx, [ebp + 0x3150]", "edx, [ebp + 0x314c]",
            "eax, [ebp + 0x313c]", "ecx, [ebp + 0x3140]",
            "edx, [esp + 0x2c]", "eax, [esp + 0x2c]",
        ])
        at = {i.address: (i.mnemonic, i.op_str) for i in body}
        # The intervening push makes the second +2c LEA address caller+28.
        self.assertEqual(at[0x4709B8], ("push", "0"))
        self.assertEqual(at[0x4709C7], ("mov", "eax, dword ptr [esp + 0x28]"))
        self.assertEqual(at[0x4709CB], ("mov", "ecx, dword ptr [esp + 0x2c]"))
        self.assertEqual(at[0x4709D5], ("je", "0x4709ed"))
        descriptor = self.instructions(0x46F130, 0x71)
        at = {i.address: (i.mnemonic, i.op_str) for i in descriptor}
        self.assertEqual(at[0x46F143], ("lea", "eax, [ecx + 0x35b8]"))
        self.assertEqual(at[0x46F166], ("mov", "dword ptr [esp + 0xc], 0x640e28"))
        self.assertEqual(at[0x46F172], ("jae", "0x46f199"))
        self.assertEqual([(i.mnemonic, i.op_str) for i in descriptor[-3:]],
                         [("xor", "al, al"), ("add", "esp, 0x18"), ("ret", "8")])
        self.assertEqual(self.read(0x640E28, 20).split(b"\0")[0], b"[Head Tilt Limits]")
        prelude = self.instructions(0x470570, 0x388)
        at = {i.address: (i.mnemonic, i.op_str) for i in prelude}
        self.assertEqual(at[0x4707DC], ("lea", "edx, [esp + 0x28]"))
        self.assertEqual(at[0x4707E4], ("call", "0x46f130"))
        self.assertEqual(at[0x4707EB], ("je", "0x470833"))
        self.assertEqual(at[0x470831], ("jmp", "0x4707d8"))
        self.assertFalse(any("[esp + 0x1c]" in i.op_str for i in prelude))

    def test_thin_fat_clearing_integer_extraction_separators_and_destruction(self):
        for address, size, digest in (
            (0x470DDD, 0xFA, "7a744ac7fa79bf28107d84c6205c38d3d66221420c3c72d1695fdd6cd5c13b52"),
            (0x42AEA0, 0x3D, "dc0adc6401223ec2d19f46d312ef2cf67d1580c5406dee64f4c4c9c3fc0ddd26"),
            (0x481F90, 0x11, "4210be50542a465e077636554709b37a123ee63ab35e682091aa0b4270354d4c"),
        ):
            with self.subTest(address=hex(address)):
                self.assertEqual(sha256(self.read(address, size)).hexdigest(), digest)
        body = self.instructions(0x470DDD, 0xFA)
        self.assertEqual([i.op_str for i in body if i.mnemonic == "call"], [
            "0x481f90", "0x481f90", "0x433050",
            "dword ptr [0x5a7290]", "dword ptr [0x5a7294]",
            "esi", "0x42aea0", "esi", "0x42aea0", "esi",
            "dword ptr [0x5a72b0]", "dword ptr [0x5a72cc]", "0x433050",
        ])
        at = {i.address: (i.mnemonic, i.op_str) for i in body}
        for address, expected in {
            0x470DDD: ("lea", "ecx, [ebp + 0x11904]"),
            0x470DE3: ("push", "0x200"),
            0x470DEE: ("lea", "ecx, [ebp + 0x12104]"),
            0x470DF4: ("push", "0x200"),
            0x470E54: ("lea", "edx, [esp + 0x10]"),
            0x470E77: ("lea", "ecx, [ebp + eax*4 + 0x11904]"),
            0x470E96: ("lea", "eax, [ebp + edx*4 + 0x12104]"),
        }.items():
            self.assertEqual(at[address], expected)
        self.assertEqual(self.instructions(0x470A51, 6)[0].op_str, "esi, dword ptr [0x5a728c]")
        separator = self.instructions(0x42AEA0, 0x3D)
        self.assertEqual([i.op_str for i in separator if i.mnemonic == "call"],
                         ["dword ptr [0x5a7298]", "dword ptr [0x5a72a0]", "dword ptr [0x5a7288]"])
        row = self.instructions(0x433050, 0x2D)
        self.assertIn(("mov", "dword ptr [ecx + 0x14], esi"), [(i.mnemonic, i.op_str) for i in row])
        self.assertEqual((row[-1].address, row[-1].mnemonic), (0x43307C, "ret"))

    def test_real_startup_boundary_contains_unimplemented_aggregate_orchestration(self):
        for address, size, digest in (
            (0x57D920, 0xE0, "ee161467a0c241633843a813fdaf1d1808fd2b771a1b4af404ab69bdfe001fbd"),
            (0x4C7700, 0x169, "f9dcbee38654ea1893380399e48eeab9c0980e86c7eebca2eec0f100caf8e7ed"),
            (0x4C7680, 0x80, "28bd268cf2b2ab01ca8bf59b22967feb6cac561a428f1fdefcc05fba09ba9567"),
        ):
            self.assertEqual(sha256(self.read(address, size)).hexdigest(), digest)
        # PetStartup.setBaseVariables calls virtual8ec, represented by the
        # required whole-body loadPetLinezFileStuff(actor,path) world service.
        self.assertEqual(struct.unpack("<I", self.read(0x5B7E28 + 0x8EC, 4))[0], 0x57D920)
        self.assertEqual(self.direct_callers(0x4C7700), [0x57D98E])
        startup = self.instructions(0x57D920, 0xE0)
        self.assertEqual([(i.address, i.op_str) for i in startup if i.mnemonic == "call"], [
            (0x57D924, "0x4783f0"), (0x57D937, "dword ptr [eax + 0x930]"),
            (0x57D947, "dword ptr [edx + 0x8fc]"), (0x57D98E, "0x4c7700"),
            (0x57D9C2, "0x4c7870"), (0x57D9CD, "dword ptr [edx + 0x8f0]"),
            (0x57D9E1, "dword ptr [eax + 0x474]"), (0x57D9F6, "0x48ba90"),
        ])
        aggregate = self.instructions(0x4C7700, 0x169)
        direct_calls = [(i.address, i.op_str) for i in aggregate
                        if i.mnemonic == "call" and i.op_str.startswith("0x")]
        self.assertEqual(direct_calls, [
            (0x4C771D, "0x4c6e60"), (0x4C7757, "0x4c6e60"),
            (0x4C7823, "0x470390"), (0x4C782F, "0x46deb0"),
            (0x4C783C, "0x46dea0"), (0x4C784A, "0x470390"),
            (0x4C7851, "0x46dea0"),
        ])
        # The similarly named initPetLnzInfo callback is only4c7680 cleanup.
        cleanup = self.instructions(0x4C7680, 0x80)
        self.assertEqual([i.op_str for i in cleanup if i.mnemonic == "call"], [
            "dword ptr [eax]", "0x46ecc0", "0x46ecc0", "0x46ecc0", "0x4c7680",
        ])

    def test_binding_seed_and_resource_collection_branches(self):
        body = self.instructions(0x470570, 0x1C7C)
        at = {i.address: (i.mnemonic, i.op_str) for i in body}
        for address, expected in {
            0x47058C: ("mov", "ebx, dword ptr [esp + 0x124]"),
            0x4705B5: ("mov", "eax, dword ptr [edi + 0x174]"),
            0x4705CB: ("mov", "dword ptr [esi + 0xc], ebx"),
            0x4705D2: ("lea", "eax, [ebx + 0x168]"),
            0x4705DB: ("call", "dword ptr [edx + 4]"),
            0x4705DE: ("inc", "dword ptr [ebx + 0x174]"),
            0x4705F8: ("call", "dword ptr [eax + 8]"),
            0x47060A: ("mov", "esi, dword ptr [esp + 0x12c]"),
            0x470616: ("ja", "0x470639"),
            0x470618: ("call", "dword ptr [0x5a73a8]"),
            0x47064C: ("call", "dword ptr [0x5a724c]"),
            0x470656: ("mov", "ecx, dword ptr [esp + 0x128]"),
            0x470666: ("mov", "esi, dword ptr [esp + 0x140]"),
            0x470670: ("call", "0x433b80"),
            0x470677: ("jne", "0x4721d1"),
        }.items():
            with self.subTest(address=hex(address)):
                self.assertEqual(at[address], expected)
        self.assertNotIn(("call", "0x46e930"), at.values())
        # No library virtual +8 clone call: field8b8 is already supplied.
        self.assertEqual(at[0x47065E], ("mov", "eax, dword ptr [ebp + 0x8b8]"))

    def test_named_section_selection_order_and_descriptors(self):
        body = self.instructions(0x470570, 0x1C7C)
        names = []
        for index, instruction in enumerate(body):
            if instruction.mnemonic != "call" or instruction.op_str != "0x432fa0":
                continue
            literals = [
                prior for prior in body[max(0, index - 6):index]
                if prior.mnemonic == "push" and prior.op_str.startswith("0x6")
            ]
            if literals:
                address = int(literals[-1].op_str, 16)
                names.append(self.read(address, 80).split(b"\0")[0].decode("ascii"))
        self.assertEqual(names, [
            "[Texture List]", "[No Texture Rotate]", "[Head Shot]", "[256 Eyelid Color]",
            "[Add Ball]", "[Thin/Fat]", "[Omissions]", "[Move]", "[Project Ball]",
            "[Default Linez Thickness]", "[Linez]", "[Ballz Info]", "[Color Info Override]",
            "[Add Ball Override]", "[Whiskers]", "[Paint Ballz]", "[Adjust Clothing]",
        ])
        for address, name in {
            0x640D90: "[Num Ballz]", 0x640DD0: "[Sounds]", 0x640DB0: "[Little one]",
            0x640E18: "[Leg Extension]", 0x640DDC: "[Default Scales]",
            0x640E3C: "[Head Rotation Limits]", 0x640E28: "[Head Tilt Limits]",
            0x64402C: "[Key Balls]", 0x644024: "[Eyes]",
            0x64106C: "[Ball Size Override]", 0x64105C: "[Fuzz Override]",
            0x641040: "[Outline Color Override]",
        }.items():
            self.assertEqual(self.read(address, len(name) + 1), name.encode("ascii") + b"\0")
        self.assertEqual(self.read(0x490073, 5).hex(), "c64439ff00")

    def test_final_allocations_fixups_publication_and_native_unwind_not_a_catch(self):
        body = self.instructions(0x470570, 0x1C7C)
        tail_calls = [
            (i.address, i.op_str) for i in body if i.address >= 0x4720E2 and i.mnemonic == "call"
        ]
        self.assertEqual(tail_calls, [
            (0x4720E7, "0x463ff0"), (0x472110, "0x429820"), (0x47213B, "0x432fa0"),
            (0x472149, "0x463ff0"), (0x472167, "0x42aa50"), (0x472186, "0x46a7d0"),
            (0x472196, "0x472880"), (0x47219D, "0x472970"), (0x4721CC, "0x46bab0"),
        ])
        at = {i.address: (i.mnemonic, i.op_str) for i in body}
        self.assertEqual(at[0x4720E2], ("push", "0x218"))
        self.assertEqual(at[0x472144], ("push", "0x1b0"))
        self.assertEqual(at[0x4721C4], ("mov", "byte ptr [ebp + 4], 1"))
        self.assertEqual(at[0x4721CA], ("je", "0x4721d1"))
        metadata = struct.unpack("<7I", self.read(0x5DA240, 28))
        self.assertEqual(metadata, (0x19930520, 24, 0x5DA260, 0, 0, 0, 0))
        self.assertEqual(struct.unpack("<iI", self.read(0x5DA260 + 22 * 8, 8)), (-1, 0x5968D8))
        self.assertEqual(struct.unpack("<iI", self.read(0x5DA260 + 23 * 8, 8)), (-1, 0x5968E6))
        imports = {
            item.address: item.name
            for library in self.pe.DIRECTORY_ENTRY_IMPORT for item in library.imports
        }
        self.assertEqual(imports[0x5A73C8], b"atoi")
        self.assertEqual(imports[0x5A724C], b"?str@strstreambuf@@QAEPADXZ")
        self.assertEqual(imports[0x5A73A8], b"rand")


if __name__ == "__main__":
    unittest.main()
