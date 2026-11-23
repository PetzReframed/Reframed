"""Read-only original Editor.env Outline/Horizon ownership and geometry evidence."""
from hashlib import sha256
from pathlib import Path
import os
import struct
import unittest
import pefile
from capstone import Cs, CS_ARCH_X86, CS_MODE_32


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Set PETZ_GAME_DIR for original evidence')
class EditorOutlineEvidence(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        path = Path(os.environ['PETZ_GAME_DIR']) / 'Resource/Area/Editor.env'
        assert sha256(path.read_bytes()).hexdigest() == '7b0584743d79996b72d035d32c6709caa25522cc533efd23267b2387a0c7c7ba'
        cls.pe = pefile.PE(str(path))
        cls.md = Cs(CS_ARCH_X86, CS_MODE_32)

    def asm(self, rva, size):
        return {i.address: (i.mnemonic, i.op_str) for i in self.md.disasm(self.pe.get_data(rva, size), 0x10000000+rva)}

    def test_complete_bodies(self):
        for rva, size, digest in [
            (0x11f0,0x16c,'177965dec0b84302a7de6764425dbc2aa01caba6eccfe82eabe40bfd3890d3d5'),
            (0x16b0,0x2b,'b04750294c330a18327106458a971c0d49144a1344cdc233a19b8d1590798f93'),
            (0x16e0,0x129,'a110c0ed84c265530131f66c5fb6eb006a3a09aecc80b5034a2608296e4b535a'),
            (0x3670,0x1f2,'af25db333cc51f6824e3760cd1430a4262a7580f9e3cc6bda4197f2a2d201375'),
            (0x3870,0x2b,'b04750294c330a18327106458a971c0d49144a1344cdc233a19b8d1590798f93'),
            (0x38a0,0x129,'962b8567a4eed7e4e98f413ceff97828312a789e112dd6b57f0a7902818ce270'),
            (0x39d0,0x1b,'14f7567dec59da3598bc14b41d4ded48e458a2d47abd45e4392830c2d979b2fc'),
            (0x39f0,0xd8,'17b8f8fa451de5cfdda6ac69d66bea0a2580bc403eefe08d28b08e5cb1a3ff25'),
            (0x1840,0x119,'10f6ea022c40cf07ef8db5a1bb32de4f400fe0efa083561e29fc4fa66c7ffb43'),
            (0x1be0,0x9b,'4508f9206dafd704dd5085b3492e22ebdc2c2ef1b3163c0e8bc090cee2bf4f3d'),
            (0x3240,0x87,'e745276020016657820484a0f72760bba6441025e10e15704e6218b996d46519'),
            (0x192a0,0x71,'f2d7f96524a3eb4e75f9815cbe7cd962159282770eb92e2224b31a0cd48f90db'),
            (0x1500,0x14,'c5ffc2516599af6cadefc61d2bfc9924c6d7dd906576b17b2a2deb6aed6bd681')]:
            self.assertEqual(sha256(self.pe.get_data(rva,size)).hexdigest(),digest,hex(rva))
        self.assertEqual(sha256(self.pe.get_data(0xc710,32)).hexdigest(),'086f891a4a425b80aededee05a9e7da988514422d3216db07d838987648e1443')
        self.assertEqual(struct.unpack('<I',self.pe.get_data(0x2043c,4))[0],0x1000c710)

    def test_tables_and_owner_order(self):
        for table, slots in [(0x1d950,{0:0x16b0,0x188:0x1360,0x2d8:0x1840,0x2f8:0x3240,0x2fc:0x1be0,0x300:0x1500}), (0x1dce0,{0:0x3870,0x188:0x1360,0x2d8:0x1840,0x300:0x39f0,0x314:0x39d0})]:
            for slot,rva in slots.items():
                self.assertEqual(struct.unpack('<I',self.pe.get_data(table+slot,4))[0],0x10000000+rva)
        ctor=self.asm(0x3670,0x1f2)
        self.assertEqual(ctor[0x100036ec],('call','0x100011f0'))
        self.assertEqual(ctor[0x100037c5],('mov','dword ptr [esi + 8], eax'))
        self.assertEqual(ctor[0x100037d0],('call','dword ptr [0x1001d1b0]'))
        self.assertEqual(ctor[0x10003829],('xor','al, al'))
        dtor=self.asm(0x38a0,0x129)
        for address,op in {0x100038c3:('mov','dword ptr [esi], 0x1001d950'),0x10003949:('call','dword ptr [0x1001d0ac]'),0x10003964:('call','dword ptr [0x1001d0ac]'),0x10003996:('call','dword ptr [0x1001d1ac]'),0x100039b3:('call','dword ptr [0x1001d4b8]')}.items():
            self.assertEqual(dtor[address],op)

    def test_nonpet_identity_is_inherited_false_and_exact_outline_id209(self):
        for table in (0x1d950,0x1dce0):
            self.assertEqual(struct.unpack('<I',self.pe.get_data(table+0x10,4))[0],0x1001a5ca)
            self.assertEqual(struct.unpack('<I',self.pe.get_data(table+0x188,4))[0],0x10001360)
        self.assertEqual(self.pe.get_data(0x1360,5),bytes.fromhex('66b8d100c3'))
        self.assertEqual(self.pe.get_data(0x1a5ca,6),bytes.fromhex('ff25a8d40110'))
        entry=next(i for d in self.pe.DIRECTORY_ENTRY_IMPORT for i in d.imports if i.address==0x1001d4a8)
        exe=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
        target=next(x for x in exe.DIRECTORY_ENTRY_EXPORT.symbols if x.ordinal==entry.ordinal)
        self.assertEqual(target.address,0xb2670);self.assertEqual(exe.get_data(target.address,3),bytes.fromhex('32c0c3'))

    def test_generic_and_editor_surface_map_setters_share_original_body(self):
        self.assertEqual(struct.unpack('<I',self.pe.get_data(0x20430,4))[0],0x1001a91e)
        self.assertEqual(self.pe.get_data(0x1a91e,6),bytes.fromhex('ff25e0d60110'))
        entry=next(i for d in self.pe.DIRECTORY_ENTRY_IMPORT for i in d.imports if i.address==0x1001d6e0)
        exe=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
        target=next(x for x in exe.DIRECTORY_ENTRY_EXPORT.symbols if x.ordinal==entry.ordinal)
        self.assertEqual(target.address,0xeb230);self.assertEqual(struct.unpack('<I',exe.get_data(0x1bc128,4))[0],0x4eb230)

    def test_initialization_and_live_surface_profile(self):
        init=self.asm(0x1840,0x119)
        for address,op in {0x10001844:('sub','esp, 0x440'),0x10001856:('mov','esi, dword ptr [ebp]'),0x10001859:('call','dword ptr [0x1001d4e0]'),0x10001870:('call','dword ptr [esi + 0x1f4]'),0x10001876:('mov','esi, dword ptr [ebp]'),0x1000189a:('call','dword ptr [esi + 0x2c]'),0x10001927:('mov','edx, dword ptr [esi]')}.items():self.assertEqual(init[address],op)
        horizon=self.asm(0x39f0,0xd8)
        for address,op in {0x100039f0:('mov','eax, 0x1018'),0x10003a51:('idiv','edi'),0x10003a8e:('mov','edi, dword ptr [eax]'),0x10003a90:('add','eax, 0x20'),0x10003a9b:('mov','eax, dword ptr [ecx + 0x3cbc]'),0x10003aa3:('mov','ecx, dword ptr [eax + 0xc28]'),0x10003abe:('call','dword ptr [edx + 4]')}.items():self.assertEqual(horizon[address],op)


if __name__ == '__main__':
    unittest.main()
