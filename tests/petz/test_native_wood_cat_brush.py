"""Byte evidence for the Wood Cat Brush (Toyz/Wood Cat Brush.toy, Sprite_Brus_C1), the Salon's
RealFillOnce brush (10004d40, modes 0 and 2).

Its code is the Blue Dog Brush's byte for byte except one immediate: InitToyExtraCode
(10001110) draws adjective 10 as (rand>>2)%5 + 28 where the Blue Dog Brush adds 29. So its
GetSprite stores the same module tables over the same EXE class (Sprite_Brus), and the port
routes it as the Blue Dog Brush with that one base changed."""
import os, unittest

GAME = os.environ.get('PETZ_GAME_DIR', '')
WEB = os.path.join(os.path.dirname(__file__), '..', '..', 'web', 'petz')
BASE = 0x10000000


def read(name):
    with open(os.path.join(WEB, name), encoding='utf-8') as f: return f.read()


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Set PETZ_GAME_DIR for original evidence')
class WoodCatBrushEvidence(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        import pefile
        from capstone import Cs, CS_ARCH_X86, CS_MODE_32
        cls.dog = pefile.PE(os.path.join(GAME, 'Resource', 'Toyz', 'Blue Dog Brush.toy'))
        cls.cat = pefile.PE(os.path.join(GAME, 'Resource', 'Toyz', 'Wood Cat Brush.toy'))
        cls.md = Cs(CS_ARCH_X86, CS_MODE_32)

    def test_wood_brush_sprite_ink_and_frame_origins(self):
        from server.petz.ui_assets import decode_ui_sprite

        resources = next(entry for entry in self.cat.DIRECTORY_ENTRY_RESOURCE.entries if str(entry.name) == 'SPR')
        resource = next(entry for entry in resources.directory.entries if str(entry.name) == 'BRUS_C1')
        data = resource.directory.entries[0].data.struct
        sprites = decode_ui_sprite(self.cat.get_data(data.OffsetToData, data.Size))
        for group, expected in [('GrabbedA', (86, 81, 52, 21, 696)), ('RestingA', (86, 117, 50, 21, 627))]:
            with self.subTest(group=group):
                frame, = sprites[group]
                width, height = frame['width'], frame['height']
                ink = {(i % width, i // width) for i, value in enumerate(frame['indices']) if value is not None}
                self.assertEqual((frame['left'], frame['top'], width, height, len(ink)), expected)
                xs, ys = zip(*ink)
                self.assertEqual((min(xs), min(ys), max(xs), max(ys)), (0, 0, width - 1, height - 1))
                self.assertIn((width // 2, height // 2), ink)

    def text(self, pe):
        t = pe.sections[0]
        return pe.get_data(t.VirtualAddress, t.Misc_VirtualSize)

    def test_code_differs_only_in_the_adjective_10_base(self):
        dog, cat = self.text(self.dog), self.text(self.cat)
        self.assertEqual(len(dog), len(cat))
        self.assertEqual([0x1000 + i for i in range(len(dog)) if dog[i] != cat[i]], [0x119c])
        op = lambda pe: next(f'{i.mnemonic} {i.op_str}' for i in self.md.disasm(pe.get_data(0x119a, 3), BASE + 0x119a))
        self.assertEqual((op(self.dog), op(self.cat)), ('add edx, 0x1d', 'add edx, 0x1c'))
        # The draw is (rand>>2)%5 and the adjective 10 (push 0xa) follows it.
        ops = [f'{i.mnemonic} {i.op_str}' for i in self.md.disasm(self.cat.get_data(0x1180, 0x30), BASE + 0x1180)]
        self.assertIn('mov ecx, 5', ops)
        self.assertIn('push 0xa', ops)

    def test_tables_and_name(self):
        exports = {e.name.decode(): e.address for e in self.cat.DIRECTORY_ENTRY_EXPORT.symbols}
        ops = [f'{i.mnemonic} {i.op_str}' for i in self.md.disasm(self.cat.get_data(exports['GetSprite'], 0x140), BASE + exports['GetSprite'])]
        for op in ['push 0x3c74', 'mov dword ptr [esi + 0x130], 0x10002790', 'mov dword ptr [esi + 0x3434], 0x10002788', 'mov dword ptr [esi], 0x1000249c',
                   'mov dword ptr [esi + 0x3430], 0x10002468', 'mov dword ptr [esi + 0x364c], 0x10002458', 'mov dword ptr [ecx + esi + 0x130], 0x10002448']:
            self.assertIn(op, ops)
        word = lambda va: self.cat.get_dword_at_rva(va - BASE)
        # GetFilmstrip's name table (10003030): selector 0 the class name; selectors 1..4 build the XDownload 243c.
        name = self.cat.get_data(word(0x10003030) - BASE, 32).split(b'\0')[0]
        self.assertEqual(name, b'Sprite_Brus_C1')
        self.assertIn('mov dword ptr [esi], 0x1000243c', ops)
        # The import thunks the shared tables name are the Blue Dog Brush's, so the EXE bodies are too.
        imports = lambda pe: [(i.address, i.ordinal, i.name) for m in pe.DIRECTORY_ENTRY_IMPORT for i in m.imports]
        self.assertEqual(imports(self.cat), imports(self.dog))

class WoodCatBrushPortRows(unittest.TestCase):
    def test_factory_selector_and_species_adjective(self):
        self.assertIn("[0x3c74,0x243c,'Sprite_Brus_C1']", read('native-family-room-toy-factory.js'))
        self.assertIn("[10,table.module.container==='Toyz/Wood Cat Brush.toy'?28:29,5]", read('native-family-room-toy-initialization.js'))


if __name__ == '__main__':
    unittest.main()
