"""Read-only evidence; never load/execute the game or the runtime as libraries.

Petz's unversioned MSVCRT import does not identify a unique historical body.
No private MSVCRT.dll was found in the supplied installation/media. The runtime
profile implemented here is explicitly the inspected host x86 system DLL:
C:\\Windows\\SysWOW64\\msvcrt.dll, 7.0.26100.9711 (not an asserted 2002 CRT).
Set PETZ_GAME_DIR and PETZ_CRT_PATH to validate both pinned inputs. Other runtime
versions deliberately fail, rather than silently validating a different qsort.
The JS behavior matrix covers fixed-slot payload moves, duplicate identity,
cutoff 8/9, midpoint selection, callback order/mutation/reentrancy and failures.
Byte-level pointer tearing, padding, errno/SEH and invalid-address behavior are
outside the five-field JS record model.
"""

from hashlib import sha256
import os
from pathlib import Path
import unittest

from capstone import Cs, CS_ARCH_X86, CS_MODE_32
import pefile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for executable evidence")
class NativeLnzOrderingImportEvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        data = (Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe").read_bytes()
        if sha256(data).hexdigest() != (
            "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab"
        ):
            raise AssertionError("Requires the pinned, original Petz 5 executable")
        cls.pe = pefile.PE(data=data)

    def test_wrappers_are_pinned_and_import_unversioned_msvcrt(self):
        for address, count, digest in (
            (0x432ED0, 37, "795701422e34976a46c28a3233d7255701ffac3f763e4aa84d76ce42b8920e7f"),
            (0x432F00, 157, "3185bbaedd93f8b10ebda9f7a6a31bb2dc213d11b4be478ae7654c96dc3f352d"),
        ):
            with self.subTest(address=hex(address)):
                self.assertEqual(sha256(self.pe.get_data(address - 0x400000, count)).hexdigest(), digest)
        imports = {
            item.address: (library.dll, item.name)
            for library in self.pe.DIRECTORY_ENTRY_IMPORT
            for item in library.imports
        }
        self.assertEqual(imports[0x5A7380], (b"MSVCRT.dll", b"qsort"))
        self.assertEqual(imports[0x5A73C4], (b"MSVCRT.dll", b"bsearch"))
        for address, count, imported, comparator in (
            (0x432ED0, 37, "dword ptr [0x5a7380]", "0x432e50"),
            (0x432F00, 157, "dword ptr [0x5a73c4]", "0x432e90"),
        ):
            instructions = list(Cs(CS_ARCH_X86, CS_MODE_32).disasm(
                self.pe.get_data(address - 0x400000, count), address
            ))
            self.assertIn(("call", imported), [(i.mnemonic, i.op_str) for i in instructions])
            pushes = [i.op_str for i in instructions if i.mnemonic == "push"]
            self.assertIn("0x14", pushes)
            self.assertIn(comparator, pushes)


@unittest.skipUnless(os.environ.get("PETZ_CRT_PATH"), "Set PETZ_CRT_PATH for pinned runtime evidence")
class NativeLnzOrderingRuntimeEvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        data = Path(os.environ["PETZ_CRT_PATH"]).read_bytes()
        if sha256(data).hexdigest() != (
            "ee42755429a48f9101d014bfb0e6b9a8c639d28eebe954db928476d38271fc63"
        ):
            raise AssertionError("Ordering requires the explicitly pinned host x86 runtime profile")
        cls.pe = pefile.PE(data=data)

    def read(self, rva, count):
        return self.pe.get_data(rva, count)

    def instructions(self, rva, count):
        return [(i.mnemonic, i.op_str) for i in Cs(CS_ARCH_X86, CS_MODE_32).disasm(
            self.read(rva, count), self.pe.OPTIONAL_HEADER.ImageBase + rva
        )]

    def test_runtime_identity_exports_and_complete_function_bodies(self):
        self.assertEqual(self.pe.FILE_HEADER.Machine, 0x14C)
        self.assertEqual(self.pe.OPTIONAL_HEADER.ImageBase, 0x10000000)
        info = self.pe.VS_FIXEDFILEINFO[0]
        self.assertEqual((info.FileVersionMS, info.FileVersionLS), (0x70000, (26100 << 16) | 9711))
        exports = {symbol.name: symbol for symbol in self.pe.DIRECTORY_ENTRY_EXPORT.symbols}
        for name, rva, count, digest in (
            (b"qsort", 0x5DA40, 0x430, "d5cf3d2717f56930285211ce520c4c3e5cd27a8cb0943fd87dc9b2b9d12ad9a4"),
            (b"bsearch", 0x5D4A0, 0xBD, "c9f595452fc810c90a1228e9c8683d6dd2386854f2f81cc7f2e6f449f932f9ff"),
        ):
            with self.subTest(name=name):
                self.assertEqual(exports[name].address, rva)
                self.assertIsNone(exports[name].forwarder)
                self.assertEqual(sha256(self.read(rva, count)).hexdigest(), digest)

    def test_shortsort_cutoff_first_maximum_and_byte_write_order(self):
        self.assertEqual(self.read(0x5DADD, 9).hex(), "83f8080f878f000000")
        self.assertEqual(self.instructions(0x5DADD, 9), [
            ("cmp", "eax, 8"), ("ja", "0x1005db75"),
        ])
        # compare(p,max): positive replaces max; equality retains the old max.
        self.assertIn(("cmovle", "ecx, edi"), self.instructions(0x5DB1D, 9))
        self.assertEqual(self.read(0x5DB32, 41).hex(),
            "89b504ffffff8bd33bfb741d2bfb8a028d52018a4c17ff"
            "884417ff884aff83ee0175eb8bb508ffffff")
        self.assertEqual(self.instructions(0x5DB40, 16), [
            ("mov", "al, byte ptr [edx]"),
            ("lea", "edx, [edx + 1]"),
            ("mov", "cl, byte ptr [edi + edx - 1]"),
            ("mov", "byte ptr [edi + edx - 1], al"),
            ("mov", "byte ptr [edx - 1], cl"),
        ])

    def test_median_order_pivot_relocation_equal_skip_and_partition_stack(self):
        self.assertEqual(self.read(0x5DB75, 32).hex(),
            "d1e80fafc603f88985e8feffff57ffb5fcfeffff89bd04ffffffff95f8feffff")
        # Comparisons: (lo,mid), (lo,hi), (mid,hi), then forward/backward scans.
        self.assertIn(("push", "edi"), self.instructions(0x5DB82, 19))
        self.assertEqual(self.instructions(0x5DBEA, 8), [
            ("push", "ebx"), ("push", "eax"), ("call", "dword ptr [ebp - 0x108]"),
        ])
        self.assertEqual(self.instructions(0x5DC2B, 8), [
            ("push", "ebx"), ("push", "edi"), ("call", "dword ptr [ebp - 0x108]"),
        ])
        self.assertEqual(self.instructions(0x5DD57, 14), [
            ("cmp", "edi, ebx"), ("mov", "eax, esi"), ("cmovne", "eax, edi"),
            ("mov", "edi, eax"), ("jmp", "0x1005dc80"),
        ])
        self.assertEqual(sha256(self.read(0x5DD65, 104)).hexdigest(),
            "6a2e970568ed9269a7f89f371fd9ed8dba5ddc046f1c8ff448eebe5bb8f31bdb")
        # Signed partition-size comparison; equality saves left and executes right.
        self.assertEqual(sha256(self.read(0x5DDE3, 63)).hexdigest(),
            "acaa532eb0a1cc79e7f2015bf044b14e04758b731c7b9dd373412f5fe7b793d3")

    def test_search_uses_lower_even_midpoint_and_returns_immediate_equality(self):
        self.assertEqual(self.instructions(0x5D4FD, 18), [
            ("mov", "eax, ebx"), ("shr", "eax, 1"), ("mov", "dword ptr [ebp - 8], eax"),
            ("je", "0x1005d545"), ("test", "bl, 1"), ("lea", "ebx, [eax - 1]"),
            ("cmovne", "ebx, eax"),
        ])
        self.assertEqual(self.instructions(0x5D527, 4), [
            ("test", "edx, edx"), ("je", "0x1005d4df"),
        ])
        self.assertEqual(self.instructions(0x5D545, 8), [
            ("test", "ebx, ebx"), ("je", "0x1005d4dd"),
            ("push", "esi"), ("push", "dword ptr [ebp + 8]"),
        ])


if __name__ == "__main__":
    unittest.main()
