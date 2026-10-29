import os
import struct
import unittest
from hashlib import sha256
from pathlib import Path

import pefile


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'requires original binaries')
class PictureFrameEvidence(unittest.TestCase):
    def test_original_constructor_properties_geometry_picture_and_unwind_bodies(self):
        root = Path(os.environ['PETZ_GAME_DIR'])
        source = root / 'Petz 5.exe'
        self.assertEqual(sha256(source.read_bytes()).hexdigest(), '908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab')
        pe = pefile.PE(str(source))
        for address, size, digest in [
            (0x49f370, 261, '8f5151bd9b4ad83715d825c31ffd033275a82c692353d8f07927857b359eb368'),
            (0x49f6f0, 193, '461ac658f6459631a4de735a6bebf56aa9f8cbbaca57061f0b79e725c39f0e62'),
            (0x49fa70, 218, 'd58d37a9d36f69061510a556865bbbf455644cd7d6b7cf9bc6b33c349a3b967b'),
            (0x49fb50, 352, '681f78a60d712ddb3d302ac715deacf7841ab0b5532a9777b800cf15c6b6b3db'),
            (0x492df0, 140, 'f668128bcd38a8f240cde94bc7fd05827badf0fd7aa1a675033493d7b4820f8d'),
            (0x5983b0, 61, '2843ef749d9cd67571300bd50ce6ffa68edc02922f2f206558e5b99e562e156c'),
            (0x597710, 18, 'a3f00c6bc106ae44759b2664f3978eeb221317be89f740ae1e838afdbe4751a0'),
            (0x478100, 30, 'c4504bfe16a075af2c3003ca7635418a519962440ecede8dcc476b9f821e73fc'),
            (0x4206d0, 18, 'd9fa8b44c2be3eae769772ffaf83f5fe7b40aaa7f1631dd168866bf09cab9927'),
            (0x4098f0, 1, 'ae3f4619b0413d70d3004b9131c3752153074e45725be13b9a148978895e359e'),
            (0x49f480, 7, '6f8523965462adf197cd00d4a6d8a07895e4172b94038e1fd4ed37919733a816'),
            (0x5dc278, 88, 'fbed97e87d23605c6239d58f55b3b5e2e4257cef4fc8390e3886bb2394b916c8'),
        ]:
            with self.subTest(address=hex(address)):
                self.assertEqual(sha256(pe.get_data(address - 0x400000, size)).hexdigest(), digest)
        for address, expected in [(0x5b1918, b"%s %d's Physical"), (0x5b192c, b"%s %d's PictFile"),
                                  (0x6458a4, b'HangingA'), (0x64655c, b'\\Art\\AutoBuild\\Picture.bmp')]:
            self.assertEqual(pe.get_data(address - 0x400000, len(expected) + 1), expected + b'\0')
        # SetPicture catches ErrorType only; its handler transfers the global error.
        self.assertEqual(struct.unpack('<IIII', pe.get_data(0x5dc2c0 - 0x400000, 16)), (0, 0x63abc0, 0, 0x49fc34))
        self.assertIn(b'.?AW4ErrorType@@\0', pe.get_data(0x63abc0 - 0x400000, 32))

    def test_yellow_module_identity_virtual_bases_and_actual_slot_imports(self):
        root = Path(os.environ['PETZ_GAME_DIR'])
        source = root / 'Resource/Toyz/Yellow Picture Frame.toy'
        self.assertEqual(sha256(source.read_bytes()).hexdigest(), '04e6fedf42ef597a4b1f9d95237f5afddab5c520370be30693cb40c8d468d3fb')
        pe = pefile.PE(str(source))
        exe = pefile.PE(str(root / 'Petz 5.exe'))
        for address, size, digest in [(0x1110, 186, '10729e73c3d372e27b1e71ee96a931cfc3c7e5a81131db0aee8806b8fe3f5657'),
                                      (0x1260, 261, 'eba7d60897e2a17731e1a61aa9f271e2822d0282291005bf4ef16b7f92642713')]:
            self.assertEqual(sha256(pe.get_data(address, size)).hexdigest(), digest)
        self.assertEqual(struct.unpack('<ii', pe.get_data(0x27a0, 8)), (-0x130, 0x3ef0))
        self.assertEqual(struct.unpack('<ii', pe.get_data(0x2798, 8)), (-4, 0xbec))
        imports = {symbol.address: symbol.ordinal for dll in pe.DIRECTORY_ENTRY_IMPORT for symbol in dll.imports}
        exports = {symbol.ordinal: symbol.address + 0x400000 for symbol in exe.DIRECTORY_ENTRY_EXPORT.symbols}
        for slot, target in {0x28: 0x420c10, 0x4c: 0x4a7d00, 0x190: 0x4206d0, 0x1ac: 0x49fa70,
                             0x238: 0x420aa0, 0x23c: 0x420ab0, 0x2e0: 0x4eb900, 0x2e4: 0x10001110,
                             0x2e8: 0x4098f0, 0x2ec: 0x49fb50, 0x2f0: 0x49f480, 0x2f4: 0x49fcb0, 0x2f8: 0x49fee0}.items():
            with self.subTest(slot=hex(slot)):
                address, = struct.unpack('<I', pe.get_data(0x249c + slot, 4))
                if slot == 0x2e4:
                    self.assertEqual(address, target)
                else:
                    thunk = pe.get_data(address - 0x10000000, 6)
                    self.assertEqual(thunk[:2], b'\xff\x25')
                    imported, = struct.unpack('<I', thunk[2:])
                    self.assertEqual(exports[imports[imported]], target)

    def test_complete_deletion_body_eh_and_original_impossible_filename_sentinel(self):
        from capstone import Cs, CS_ARCH_X86, CS_MODE_32
        root = Path(os.environ['PETZ_GAME_DIR'])
        pe = pefile.PE(str(root / 'Petz 5.exe'))
        for address, size, digest in [
            (0x49f4c0, 0x221, 'c7d0dea65b01f34784bcdbfe59e0779a8651c0b62b993ee534b4c03f2050849e'),
            (0x5983f0, 0x38, 'b3f72affc1ced7b6a1c74806c2f16d0637bb77d3a61bfeb71e11bdab48282579'),
            (0x478120, 0x28, '4edfbfb3ad302cdffa8da0a5f09e1231ff3dafc906a70baf79ff3327b07c9aae'),
        ]:
            self.assertEqual(sha256(pe.get_data(address - 0x400000, size)).hexdigest(), digest)
        self.assertEqual(struct.unpack('<8I', pe.get_data(0x1dc228, 32)),
                         (0xffffffff, 0x5983f0, 0, 0x5983fb, 1, 0x59840c, 0xffffffff, 0x59841d))
        dis = Cs(CS_ARCH_X86, CS_MODE_32)
        code = {i.address: (i.mnemonic, i.op_str) for i in dis.disasm(pe.get_data(0x9f4c0, 0x221), 0x49f4c0)}
        self.assertEqual(code[0x49f5f1], ('movsx', 'ecx, byte ptr [esi + 0x3c78]'))
        self.assertEqual(code[0x49f5fe], ('cmp', 'ecx, 0x2f30'))
        for address, target in [(0x49f5ec, 0x477ab0), (0x49f611, 0x478120), (0x49f62c, 0x477fd0), (0x49f63b, 0x477fd0), (0x49f64e, 0x434a70), (0x49f661, 0x434a70), (0x49f6c6, 0x4a6bf0)]:
            self.assertEqual(code[address], ('call', hex(target)))
        module = pefile.PE(str(root / 'Resource/Toyz/Yellow Picture Frame.toy'))
        self.assertEqual(struct.unpack('<I', module.get_data(0x249c, 4))[0], 0x100013a0)
        imports = {x.address: x.ordinal for lib in module.DIRECTORY_ENTRY_IMPORT for x in lib.imports}
        exports = {x.ordinal: x.address + 0x400000 for x in pe.DIRECTORY_ENTRY_EXPORT.symbols}
        wrapper = list(dis.disasm(module.get_data(0x13a0, 43), 0x100013a0))
        self.assertEqual([i.mnemonic for i in wrapper], ['push','mov','call','lea','call','test','je','push','call','add','mov','pop','ret'])
        self.assertEqual(wrapper[2].op_str, '0x100013d0')
        self.assertEqual(wrapper[3].op_str, 'ecx, [esi + 0x4020]')
        for address, target in [(0x10002384, 0x4058d0), (0x1000237c, 0x463fe0), (0x10002388, 0x49f4c0)]:
            self.assertEqual(exports[imports[address]], target)
        self.assertEqual(module.get_data(0x13d0, 6), bytes.fromhex('ff2588230010'))


if __name__ == '__main__':
    unittest.main()
