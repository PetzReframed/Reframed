"""Editor exports, initialization, inherited dispatch and module static data."""
import os
import struct
import unittest
from hashlib import sha256
from pathlib import Path
import pefile


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Set PETZ_GAME_DIR')
class EditorAreaInitializationEvidence(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        root = Path(os.environ['PETZ_GAME_DIR'])
        path = root / 'Resource' / 'Area' / 'Editor.env'
        assert sha256(path.read_bytes()).hexdigest() == '7b0584743d79996b72d035d32c6709caa25522cc533efd23267b2387a0c7c7ba'
        cls.pe = pefile.PE(str(path))
        exe = pefile.PE(str(root / 'Petz 5.exe'))
        cls.exports = {s.ordinal: s.address+0x400000 for s in exe.DIRECTORY_ENTRY_EXPORT.symbols}
        cls.imports = {s.address: s for d in cls.pe.DIRECTORY_ENTRY_IMPORT for s in d.imports}

    def read(self, rva, count):
        return self.pe.get_data(rva, count)

    def imported_slot(self, table, slot):
        address = struct.unpack('<I', self.read(table+slot, 4))[0]
        body = self.read(address-0x10000000, 6)
        self.assertEqual(body[:2], b'\xff\x25')
        return self.exports[self.imports[struct.unpack('<I', body[2:])[0]].ordinal]

    def test_complete_export_initialization_and_vector_bodies(self):
        for start, end, digest in [
            (0x179b0, 0x179dc, '7b600ebdc2e76b266cb706e79d6e1755576b44f87d9c932cc334896c58b4cd87'),
            (0x179e0, 0x17a87, '420bd32ef85b4d1d57f5158bdba8e792289da2e4f5b61aec28225f13fe503863'),
            (0xf160, 0xf2ee, 'ae0bc7260fe15ef88edd2d3890fa5afd6949acad965c03e99ffb0b007ea091b5'),
            (0x19110, 0x19147, 'c12e675e11a3c53f5188939762f1554dfbf615dddfc100a96a14364ef868b2d0'),
            (0x19150, 0x191a8, 'd62fa72d9994d956137cf0761c646bd28bd47902a977a8ae282022446051ae23'),
            (0x18830, 0x18833, '1d10894625976bca9d8906f3ecf1e766b94e9219ec3bf1c30e02feea5e18e45a'),
            (0xc510, 0xc70d, '23fad3a704c8dd3407831847d3850d9ec99e8e962c18281948e34f6f484fca22'),
        ]:
            self.assertEqual(sha256(self.read(start, end-start)).hexdigest(), digest, hex(start))

    def test_inherited_slots_and_empty_editor_overrides(self):
        for slot, address in [(0xc,0x4c15d0),(0x14,0x4c1c60),(0x28,0x4ad580),(0x2c,0x4af990),(0x34,0x4aeb10),(0x4c,0x4ae6e0),(0x94,0x4098f0),
                              (0x3c,0x4cfdb0),(0x40,0x4cfdb0),(0x54,0x4932b0),(0x70,0x4ad4b0),(0x78,0x4aefd0),(0x84,0x4af810)]:
            self.assertEqual(self.imported_slot(0x202dc,slot),address)
        for slot, rva, body in [(0x1c,0x10190,b'\xc2\x08\x00'),(0xf4,0xf000,b'\xc3')]:
            self.assertEqual(struct.unpack('<I',self.read(0x202dc+slot,4))[0],0x10000000+rva)
            self.assertEqual(self.read(rva,len(body)),body)
        for slot,address in [(0x2d8,0x49cc10),(0x1f4,0x4a6e00),(0x2c,0x4a8040),(0x188,0x49cc00)]:
            self.assertEqual(self.imported_slot(0x1eaac,slot),address)
        self.assertEqual(self.imported_slot(0x202d0,4),0x4b0290)
        self.assertEqual(self.imported_slot(0x20784,4),0x4635f0)

    def test_complete_mouse_distribution_and_first_lair_dispatch(self):
        self.assertEqual(struct.unpack('<I', self.read(0x202dc+0x5c,4))[0],0x1000f030)
        self.assertEqual(sha256(self.read(0xf030,0x12d)).hexdigest(),
                         '23925e8f6f90970f89ebd82caeaeeade54811092d7f91ec8c061b02d12dc059c')
        for iat,address in [(0x1001d544,0x5a799c),(0x1001d540,0x4c9720),
                            (0x1001d53c,0x410400),(0x1001d1b0,0x463f60)]:
            self.assertEqual(self.exports[self.imports[iat].ordinal],address)
        self.assertEqual(self.read(0xf104,8),bytes.fromhex('8b87800600008b00'))
        self.assertEqual(self.read(0xf110,12),bytes.fromhex('8b90303400008d8830340000'))  # captured Host root and adjusted receiver
        self.assertEqual(self.read(0xf120,8),bytes.fromhex('538b04b050ff5214'))  # push0, child, actual Host+14

    def test_module_cache_path_selector_table_and_unwind_states(self):
        self.assertEqual(struct.unpack('<I',self.read(0x24154,4))[0],0x100243b0)
        self.assertEqual(self.read(0x243b0,26),b'Playscene Editor Advanced\0')
        self.assertEqual(self.read(0x24ed4,1),b'\0')
        self.assertEqual(self.read(0x24ed8,4),b'\0'*4)
        self.assertEqual(self.pe.get_string_at_rva(0x24d5c),b'\\Art\\Sprites\\Area\\editor\\icons.spr')
        self.assertEqual(self.read(0x24f44,4),b'\0'*4)
        self.assertEqual(struct.unpack('<I',self.read(0x241e8,4))[0],0x44000004)
        self.assertEqual(struct.unpack('<2i',self.read(0x20420,8)),(-4,0x101c))
        self.assertEqual(struct.unpack('<5I',self.read(0x17a88,20)),(0x100179fe,0x10017a2c,0x10017a2c,0x10017a2c,0x10017a4d))
        self.assertEqual(struct.unpack('<4i',self.read(0x22568,16)),(-1,0x1001bb60,-1,0x1001bb6b))


if __name__ == '__main__':
    unittest.main()
