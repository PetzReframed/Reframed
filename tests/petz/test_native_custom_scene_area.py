"""Read-only evidence for what a custom playscene's Area (Editor.env Area_Editor, table 202dc) answers to toys and pets:
the slots it inherits through import thunks, its own bodies, and its region interface (table 202a4).
web/petz/native-alpo-event-sound.js, native-area-permissions.js, native-sprite-hole.js, native-sprite-flowers.js and the
Area dispatchers of native-plan-dig.js, native-pet-state-action.js, native-pet-lnz-libraries.js,
native-pet-relationship-predicates.js and native-pet-lure-mouse.js."""
from hashlib import sha256
from pathlib import Path
import os
import struct
import unittest
import pefile
from capstone import Cs, CS_ARCH_X86, CS_MODE_32

GAME = Path(os.environ.get('PETZ_GAME_DIR', r'D:\Others\Petz 5'))
IB = 0x10000000
ROOT, REGION = 0x100202dc, 0x100202a4


@unittest.skipUnless((GAME / 'Petz 5.exe').exists(), 'Set PETZ_GAME_DIR for original evidence')
class CustomSceneAreaEvidence(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        path = GAME / 'Resource/Area/Editor.env'
        assert sha256(path.read_bytes()).hexdigest() == '7b0584743d79996b72d035d32c6709caa25522cc533efd23267b2387a0c7c7ba'
        raw = (GAME / 'Petz 5.exe').read_bytes()
        assert sha256(raw).hexdigest() == '908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab'
        cls.pe = pefile.PE(str(path))
        cls.exe = pefile.PE(data=raw)
        cls.md = Cs(CS_ARCH_X86, CS_MODE_32)
        cls.exports = {e.ordinal: e.address + 0x400000 for e in cls.exe.DIRECTORY_ENTRY_EXPORT.symbols}
        cls.imports = {i.address: i.ordinal for d in cls.pe.DIRECTORY_ENTRY_IMPORT for i in d.imports}

    def u32(self, va):
        return struct.unpack('<I', self.pe.get_data(va - IB, 4))[0]

    def code(self, va, size):
        return self.pe.get_data(va - IB, size)

    def ins(self, va, size):
        return [(i.mnemonic, i.op_str) for i in self.md.disasm(self.code(va, size), va)]

    def exe_ins(self, va, size):
        return [(i.mnemonic, i.op_str) for i in self.md.disasm(self.exe.get_data(va - 0x400000, size), va)]

    def thunk(self, table, slot):
        """The exe function a table slot's import thunk jumps to."""
        target = self.u32(table + slot)
        code = self.code(target, 6)
        self.assertEqual(code[:2], bytes.fromhex('ff25'), hex(slot))
        return self.exports[self.imports[struct.unpack('<I', code[2:])[0]]]

    def test_inherited_slots(self):
        # +b4 GetSurfaceAt, +b8 GetSurfaceAdjAt, +bc GetHorizonAt, +100 MakeHoleHere, +104 MakeDirtHere (DownloadArea);
        # +a8 GetAreaLibraryList (DownloadArea), +d0 GetLairList, +e0 GetLoveMood, +b0 GetAdjRegion (Area).
        for slot, target in [(0xb4, 0x4afc60), (0xb8, 0x4b04e0), (0xbc, 0x4afd20), (0x100, 0x4b0740), (0x104, 0x4b0810),
                             (0xa8, 0x4afe80), (0xd0, 0x4ad550), (0xe0, 0x4ad570), (0xb0, 0x4ad510), (0x58, 0x4b0bb0)]:
            self.assertEqual(self.thunk(ROOT, slot), target, hex(slot))
        self.assertEqual(self.exe_ins(0x4ad570, 7), [('mov', 'eax, dword ptr [ecx + 0x674]'), ('ret', '')])
        self.assertEqual(self.exe_ins(0x4afe80, 7), [('mov', 'eax, dword ptr [ecx + 0xaec]'), ('ret', '')])
        self.assertEqual(self.exe_ins(0x4ad550, 7), [('lea', 'eax, [ecx + 0x680]'), ('ret', '')])

    def test_surface_cells_are_never_written(self):
        # The module touches the Area's SurfaceMap (+c28) twice: the custom-scene initializer stores the new map and
        # the Horizon passes its columns to SetSurfaceMap with a null cell pointer. No code writes surface cells.
        text = next(s for s in self.pe.sections if s.Name.startswith(b'.text'))
        data, base, found = text.get_data(), IB + text.VirtualAddress, []
        at = data.find(struct.pack('<I', 0xc28))
        while at >= 0:
            for start in range(at - 6, at):
                one = next(self.md.disasm(data[start:start + 12], base + start), None)
                if one and '0xc28' in one.op_str and start + one.size >= at + 4:
                    found.append((one.address, one.mnemonic, one.op_str))
                    break
            at = data.find(struct.pack('<I', 0xc28), at + 1)
        self.assertEqual(found, [(0x10003aa3, 'mov', 'ecx, dword ptr [eax + 0xc28]'), (0x1000beb1, 'mov', 'dword ptr [ebx + 0xc28], esi')])
        # DownloadArea::DownloadArea 4afae0 leaves the table of surface kinds (+c2c) at its defaults: entry 0 is 0.
        defaults = self.exe_ins(0x4afbab, 0x27)
        self.assertEqual(defaults[:3], [('mov', 'esi, 0xc28'), ('mov', 'dword ptr [esi + 0xc2c], edi'), ('mov', 'dword ptr [esi + 0xc30], ebx')])
        self.assertIn(('mov', 'dword ptr [esi + 0xc38], edi'), defaults)
        # PlaySurfaceContactSound 4a9320 asks the Area's +b8 and plays for 0, 1 and 2 only.
        sound = self.exe_ins(0x4a9346, 0x17)
        self.assertEqual(sound, [('call', 'dword ptr [eax + 0x34]'), ('push', 'eax'), ('mov', 'ecx, edi'), ('call', 'dword ptr [ebx + 0xb8]'), ('pop', 'edi'), ('pop', 'ebx'),
                                 ('test', 'eax, eax'), ('je', '0x4a938e'), ('jle', '0x4a93b8'), ('cmp', 'eax, 2')])

    def test_own_bodies(self):
        for va, size in [(0x1000e480, 0x52),   # GetHoleTypeName (+128)
                         (0x1000e4e0, 0x34),   # region +4: point test
                         (0x1000e520, 0x18e),  # GetPropertyAt
                         (0x1000e6b0, 0x9a),   # region +0: rectangle test
                         (0x1000e750, 0x103),  # region +8: any
                         (0x1000e880, 0xa3),   # a row for a column
                         (0x1000e930, 0x265),  # the random rectangle
                         (0x1000ebc0, 0x1d), (0x1000ebe0, 0x1d)]:  # region +c and +10
            self.assertEqual(sha256(self.code(va, size)).hexdigest(), DIGESTS[va], hex(va))
        self.assertEqual(self.ins(0x1000b410, 3), [('xor', 'al, al'), ('ret', '')])  # +cc GetIsIndoor
        self.assertEqual(self.u32(ROOT + 0xcc), 0x1000b410)
        self.assertEqual(self.u32(ROOT + 0x128), 0x1000e480)
        self.assertEqual([self.u32(REGION + n) for n in (0, 4, 8, 0xc, 0x10)], [0x1000e6b0, 0x1000e4e0, 0x1000e750, 0x1000ebc0, 0x1000ebe0])

    def test_hole_name(self):
        # 1000e480: GetPropertyAt(0, point) indexes the five bytes "\0SDG\0" (24d30); a zero byte returns false,
        # another is formatted with "%c1" (24d2c).
        self.assertEqual(self.code(0x10024d30, 5), b'\0SDG\0')
        self.assertEqual(self.code(0x10024d2c, 4), b'%c1\0')
        body = self.ins(0x1000e480, 0x52)
        self.assertEqual(body[2:5], [('push', 'eax'), ('push', '0'), ('call', '0x1000e520')])
        self.assertIn(('mov', 'al, byte ptr [esp + eax]'), body)
        self.assertIn(('push', '0x10024d2c'), body)

    def test_region_interface(self):
        # +4 keeps the property at +6c and the point at +70/+74 of the interface (Area +cd8..+ce0).
        point = self.ins(0x1000e4e0, 0x34)
        self.assertIn(('lea', 'ecx, [esi - 0xc6c]'), point)
        self.assertEqual([o for m, o in point if m == 'mov' and o.startswith('dword ptr [esi + 0x')], ['dword ptr [esi + 0x6c], eax', 'dword ptr [esi + 0x70], ecx', 'dword ptr [esi + 0x74], edx'])
        self.assertEqual(point[-2:], [('setne', 'al'), ('ret', '8')])
        # +0 dispatches +4 three times: both corners, then the centre (cdq; sub; sar 1).
        rect = self.ins(0x1000e6b0, 0x9a)
        self.assertEqual([o for m, o in rect if m == 'call'], ['dword ptr [eax + 4]', 'dword ptr [edx + 4]', 'dword ptr [edx + 4]'])
        self.assertEqual(sum(1 for m, o in rect if m == 'cdq'), 2)
        # +c and +10 run 1000e930 and return the rectangle at +17c (Area +de8).
        for va in (0x1000ebc0, 0x1000ebe0):
            body = self.ins(va, 0x1d)
            self.assertIn(('call', '0x1000e930'), body)
            self.assertIn(('lea', 'eax, [esi + 0x17c]'), body)
        # 1000e930: arguments 0, 2, 3 and 8 only; up to 500 tries through +4; x is rand>>2 modulo the client's right edge.
        table = [self.u32(0x1000eb98 + i * 4) for i in range(9)]
        self.assertEqual([i for i, target in enumerate(table) if target != 0x1000ea72], [0, 2, 3, 8])
        body = self.ins(0x1000e930, 0x265)
        self.assertIn(('cmp', 'eax, 0x1f4'), body)
        self.assertIn(('idiv', 'dword ptr [edi + 8]'), body)
        self.assertIn(('call', 'dword ptr [edx + 4]'), body)
        self.assertEqual(sum(1 for m, o in body if (m, o) == ('call', '0x1000e880')), 2)
        # 1000e880: the horizon of the column (+bc), then below it down to the bottom edge, or above it.
        row = self.ins(0x1000e880, 0xa3)
        self.assertIn(('call', 'dword ptr [edx + 0xbc]'), row)
        self.assertIn(('cmp', 'esi, dword ptr [eax + 0x2b8]'), row)
        self.assertIn(('cmp', 'esi, dword ptr [eax + 0x2b0]'), row)
        self.assertEqual(sum(1 for m, o in row if m == 'idiv'), 2)

    def test_region_modifiers_are_installed_on_four_regions(self):
        # Area_Editor's constructor stores the interface (+c6c) at +2c of regions 2, 3, 8 and 0 (52 bytes each).
        body = self.ins(0x1000a90f, 0x65)
        self.assertEqual([o for m, o in body if m == 'add' and o.startswith('ecx, ')], ['ecx, 0x68', 'ecx, 0x9c', 'ecx, 0x1a0'])
        self.assertEqual(sum(1 for m, o in body if (m, o) == ('mov', 'dword ptr [ecx + 0x2c], eax')), 4)

    def test_save_over_a_stored_playscene_destroys_the_old_room(self):
        # 10010550: GetArea, RemArea, dynamic_cast to Area_Editor, the deleting destructor, then +98 (1000bdc0).
        self.assertIn(bytes.fromhex('ff154cd10110'), self.code(0x10010b60, 0x38))  # call Oberon::GetArea 4ced30
        self.assertEqual((self.exports[self.imports[0x1001d14c]], self.exports[self.imports[0x1001d150]]), (0x4ced30, 0x4cd710))
        replace = self.ins(0x10010b98, 0x47)
        self.assertEqual(replace[0], ('call', 'dword ptr [0x1001d150]'))  # Oberon::RemArea
        self.assertIn(('call', '0x10019d5a'), replace)  # __RTDynamicCast(Area -> Area_Editor)
        at = replace.index(('push', '1'))
        self.assertEqual(replace[at + 1:at + 5], [('mov', 'ecx, dword ptr [eax + 4]'), ('mov', 'edx, dword ptr [ecx + ebx + 4]'), ('lea', 'ecx, [ecx + ebx + 4]'), ('call', 'dword ptr [edx + 8]')])
        self.assertEqual(self.ins(0x10010bd9, 6), [('call', 'dword ptr [edx + 0x98]')])
        self.assertEqual(self.u32(ROOT + 0x98), 0x1000bdc0)
        # ~DownloadArea 4afee0 writes the window place and empties it; only DownloadArea::RealInitArea 4b0060 and
        # TransitionArea::RealInitArea 4b1410 fill an empty place again. The custom-scene initializer 1000be40 calls
        # Area::RealInitArea 4ad790, which does not.
        destructor = self.exe_ins(0x4aff81, 0x5f)
        self.assertEqual(destructor[3], ('jge', '0x4affe0'))
        self.assertIn(('call', '0x477ab0'), destructor)  # CDataFile::SetInstData("DownloadArea's AreaRect")
        self.assertEqual(destructor[-4:], [('mov', 'dword ptr [0x66a0c8], eax'), ('mov', 'dword ptr [0x66a0cc], eax'), ('mov', 'dword ptr [0x66a0d0], eax'), ('mov', 'dword ptr [0x66a0d4], eax')])
        initializer = [o for m, o in self.ins(0x1000be40, 0x1d0) if m == 'call' and o.startswith('dword ptr [0x')]
        reached = [self.exports.get(self.imports.get(int(o.split('[')[1].rstrip(']'), 16))) for o in initializer]
        self.assertIn(0x4ad790, reached)
        self.assertNotIn(0x4b0060, reached)
        # DownloadArea::MoveMyWindow 4b0bb0 (the Editor Area's +58) builds the placement from the place.
        move = self.exe_ins(0x4b0bb0, 0xc8)
        self.assertTrue(any('0x66a0c8' in o for m, o in move))

    def test_editor_reads_a_flying_sprites_embedded_pictures_and_keeps_them_nowhere(self):
        # Path StreamIn: PetzNew(0x20) at 100061d5, XMemory::StreamIn at 1000620c; the flag byte then skips the append
        # to +3cd8 (jne 10006262) and the loop goes on without a delete. Page 0's list opens the file with flag 1.
        loop = self.ins(0x100061d5, 0xa2)
        self.assertEqual(loop[:2], [('push', '0x20'), ('call', 'dword ptr [0x1001d1b0]')])
        self.assertEqual(self.exports[self.imports[0x1001d1b0]], 0x463f60)  # PetzNew
        self.assertEqual(self.exports[self.imports[0x1001d590]], 0x4428d0)  # XMemory::StreamIn
        at = loop.index(('call', 'dword ptr [0x1001d590]'))
        self.assertEqual(loop[at + 1:at + 4], [('mov', 'al, byte ptr [esp + 0x4c]'), ('test', 'al, al'), ('jne', '0x10006262')])
        self.assertEqual(self.ins(0x10006262, 0x15), [('mov', 'eax, dword ptr [esp + 0x48]'), ('mov', 'ecx, dword ptr [esp + 0x14]'), ('inc', 'eax'), ('cmp', 'eax, ecx'), ('mov', 'dword ptr [esp + 0x48], eax'), ('jl', '0x100061d5')])
        select = self.ins(0x1000fc80, 0x120)
        self.assertIn(('call', '0x100101a0'), select)
        self.assertEqual(select[select.index(('call', '0x100101a0')) - 2], ('push', '1'))


DIGESTS = {
    0x1000e480: 'f944ea6396bc0c0bc8e28726c86e8838ba75ab3bc7fb7ee3dd65b539d6a41acd',
    0x1000e4e0: '702879abf731c9b7f65986343ad96a337bd28eb4a1ac8f5840dbc41ce9020bd3',
    0x1000e520: '9b6a04d8f98fe1f0eb36804637ad2e07119c3b8849e4cd22103b890d7bc6bfba',
    0x1000e6b0: 'd703b5e70873f30d8f6de1c78f055d979ca9a68c2eacebe319d8888dd8a23d3a',
    0x1000e750: '9f79a18d553b2b9c5ac0f5b88fa0a228c7cce4e54fa6f2d7f1314d0cbf9a5597',
    0x1000e880: 'dc9a5c6566a0f7ee84cbcfc85c4ca6b613e8004465726cc147ddbbc5e26f25c2',
    0x1000e930: '8fcc1637cf8807ae18a660e171b90486cc8f3b7a3f46ea42dd8bb32d7bdaffb0',
    0x1000ebc0: 'dbb2db5ac363984dd41a0dfa7bcc0125877184f821cc3ed4aaff25a0c4a4959c',
    0x1000ebe0: 'a1274ff7df009936f3c469ef2b773518b60626f5a82cd6e866889d59de5ce5a9',
}

if __name__ == '__main__':
    unittest.main()
