"""Original evidence for HandlePetting's attachment cast in the Adoption Center.

HandlePetting (51eb60) casts the pet's Host at +3b64 with
dynamic_cast<AlpoSprite*> (__RTDynamicCast, Host -> AlpoSprite) and only uses
+8/+240 on a non-null result. A slot pet in the Adoption Center is hosted by
the module's Area_AdoptionCenter (vtable RVA 0x5cc0, the port's root table),
whose RTTI hierarchy has no AlpoSprite base, so the cast is null there."""
from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

from capstone import Cs, CS_ARCH_X86, CS_MODE_32
import pefile
from server.petz.assets import PeFile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original evidence")
class NativePettingAreaCastTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        root = Path(os.environ["PETZ_GAME_DIR"])
        cls.pe = PeFile(root / "Petz 5.exe")
        if sha256(cls.pe.data).hexdigest() != "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab":
            raise AssertionError("Petting evidence requires the verified original")
        cls.exe = pefile.PE(root / "Petz 5.exe")
        cls.adoption = pefile.PE(root / "Resource" / "Area" / "Adoption Center.env")

    def test_handle_petting_casts_its_host_to_alpo_sprite(self):
        offset = self.pe.rva_offset(0x51ED60 - 0x400000, 0x24)
        body = {row.address: (row.mnemonic, row.op_str) for row in
                Cs(CS_ARCH_X86, CS_MODE_32).disasm(self.pe.data[offset:offset + 0x24], 0x51ED60)}
        for address, expected in (
            (0x51ED60, ("mov", "eax, dword ptr [ebp + 0x3b64]")), (0x51ED68, ("je", "0x51ed85")),
            (0x51ED6C, ("push", "0x63bfb0")), (0x51ED71, ("push", "0x63bf30")),
            (0x51ED79, ("call", "0x59430c")), (0x51ED81, ("mov", "esi, eax")),
        ):
            self.assertEqual(body[address], expected)
        offset = self.pe.rva_offset(0x59430C - 0x400000, 6)
        self.assertEqual(self.pe.data[offset:offset + 6], bytes.fromhex("ff25bc735a00"))
        imports = {i.address: i.name for d in self.exe.DIRECTORY_ENTRY_IMPORT for i in d.imports}
        self.assertEqual(imports[0x5A73BC], b"__RTDynamicCast")
        name = lambda va: self.exe.get_data(va - 0x400000 + 8, 32).split(b"\0")[0]
        self.assertEqual((name(0x63BFB0), name(0x63BF30)), (b".?AVAlpoSprite@@", b".?AVHost@@"))

    def test_adoption_center_area_has_no_alpo_sprite_base(self):
        pe, base = self.adoption, self.adoption.OPTIONAL_HEADER.ImageBase
        dword = lambda va: struct.unpack("<I", pe.get_data(va - base, 4))[0]
        name = lambda descriptor: pe.get_data(descriptor - base + 8, 64).split(b"\0")[0]
        locator = dword(base + 0x5CC0 - 4)
        _, _, _, descriptor, hierarchy = struct.unpack("<5I", pe.get_data(locator - base, 20))
        self.assertEqual(name(descriptor), b".?AVArea_AdoptionCenter@@")
        _, _, count, array = struct.unpack("<4I", pe.get_data(hierarchy - base, 16))
        bases = [name(dword(dword(array + 4 * i))) for i in range(count)]
        self.assertEqual(bases, [b".?AVArea_AdoptionCenter@@", b".?AVDownloadArea@@", b".?AVArea@@", b".?AVHost@@",
                                 b".?AVXSmartObject@@", b".?AVXDLink@@", b".?AVXSound@@", b".?AVXDownload@@",
                                 b".?AVBannerAble@@"])
        self.assertNotIn(b".?AVAlpoSprite@@", bases)


if __name__ == "__main__":
    unittest.main()
