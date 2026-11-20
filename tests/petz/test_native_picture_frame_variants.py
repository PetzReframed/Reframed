"""Original frame module factories, color differences and candidate resources."""
from hashlib import sha256
import json
import os
from pathlib import Path
import struct
import unittest
import pefile
from server.petz.assets import PeFile

ROWS = {
    'Yellow': ('04e6fedf42ef597a4b1f9d95237f5afddab5c520370be30693cb40c8d468d3fb','Y1',4,'10729e73c3d372e27b1e71ee96a931cfc3c7e5a81131db0aee8806b8fe3f5657'),
    'Blue': ('55211df7f89291f91718342fa5f3c29d74d334275acacaf6d91072281ccbb1d5','B1',5,'9ed16cc46e3fc039b96f6a7991623736518a087619a986bff24e1ba3ca3a5e1b'),
    'Brown': ('99482c125565352773baaac56be288df8e45c2367865f7283fbf9fdff0dbc2a7','D1',9,'74d746e2c21afa4a251ba9ee51868e439e2af768cfd842fbdfec8d4345bd3138'),
    'Green': ('db7b4c4baa73197515dd63929f38cd719e86678ea4edcea21e6bdcf99b643697','D2',3,'a2a7a649b5d352b512053f61f94ba9d9616154db51897cd7aea2c5ef8663176c'),
    'Red': ('4a21c44e2ef753095f1fa95889621064e90fe0cb5e55500eb09f45145e9ea6a4','R1',2,'dda01009e2b44376e559c3c3b2432a3675ea86b339f641cb5cea510261f2f881'),
}

@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Original modules required')
class PictureFrameVariants(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.root = Path(os.environ['PETZ_GAME_DIR'])
        cls.modules = {color:pefile.PE(str(cls.root/'Resource/Toyz'/(color+' Picture Frame.toy'))) for color in ROWS}

    def test_complete_module_properties_differ_only_in_original_color_immediate(self):
        baseline = self.modules['Yellow'].get_data(0x1110,186)
        for color,(identity,suffix,value,digest) in ROWS.items():
            pe=self.modules[color]
            self.assertEqual(sha256(pe.__data__).hexdigest(),identity)
            body=bytearray(pe.get_data(0x1110,186))
            self.assertEqual(sha256(body).hexdigest(),digest)
            self.assertEqual(body[0x20:0x24],bytes([0x6a,value,0x6a,6]))
            body[0x21]=4
            self.assertEqual(bytes(body),baseline)

    def test_all_factories_and_virtual_bases_match_with_exact_film_names(self):
        yellow=self.modules['Yellow']
        for color,(_,suffix,_,_) in ROWS.items():
            pe=self.modules[color]
            self.assertEqual(sha256(pe.get_data(0x1260,261)).hexdigest(),'eba7d60897e2a17731e1a61aa9f271e2822d0282291005bf4ef16b7f92642713')
            self.assertEqual(pe.get_data(0x13e0,33),yellow.get_data(0x13e0,33))
            self.assertEqual(pe.get_data(0x243c,0x36c),yellow.get_data(0x243c,0x36c))
            self.assertEqual(struct.unpack('<iiii',pe.get_data(0x2798,16)),(-4,0xbec,-0x130,0x3ef0))
            pointers=struct.unpack('<5I',pe.get_data(0x3030,20))
            self.assertEqual([pe.get_string_at_rva(p-0x10000000) for p in pointers],[('Sprite_Pict_'+suffix).encode()]+[b'XDownload']*4)

    def test_all_frame_hold_points_import_shared_alpo_methods(self):
        exe=pefile.PE(str(self.root/'Petz 5.exe'))
        exports={s.ordinal:s.address+0x400000 for s in exe.DIRECTORY_ENTRY_EXPORT.symbols}
        for color,pe in self.modules.items():
            imports={s.address:s.ordinal for d in pe.DIRECTORY_ENTRY_IMPORT for s in d.imports}
            for slot,target in [(0x3c,0x4a8180),(0x40,0x4a82b0),(0x34,0x48d490),(0x144,0x4205b0),(0x210,0x4a8620),(0x194,0x49f7c0),(0x19c,0x49f7f0),(0x2d8,0x4eb890),(0x1a0,0x4a7780),(0x1c4,0x4206f0),(0x1c8,0x420700),(0x18c,0x4206c0),(0x190,0x4206d0),(0x2cc,0x4ebbe0),(0x6c,0x4a85e0)]:
                with self.subTest(color=color,slot=hex(slot)):
                    address,=struct.unpack('<I',pe.get_data(0x249c+slot,4))
                    thunk=pe.get_data(address-0x10000000,6)
                    self.assertEqual(thunk[:2],b'\xff\x25')
                    imported,=struct.unpack('<I',thunk[2:])
                    self.assertEqual(exports[imports[imported]],target)

    def test_complete_frame_click_drop_and_unwind_source(self):
        from capstone import Cs,CS_ARCH_X86,CS_MODE_32
        pe=pefile.PE(str(self.root/'Petz 5.exe'))
        for address,size,digest in [(0x49f7c0,43,'70ea9e308a539a7ce1d0f7725eb71bc7a73bfcf7a6e276596824a2a6ebb303d2'),(0x49f7f0,637,'f2cd5f301952f9fd6564646c93a07506f7367a047f7f742ec3b575fa917703ef')]:
            self.assertEqual(sha256(pe.get_data(address-0x400000,size)).hexdigest(),digest)
        body={i.address:(i.mnemonic,i.op_str) for i in Cs(CS_ARCH_X86,CS_MODE_32).disasm(pe.get_data(0x9f7f0,637),0x49f7f0)}
        for address,expected in {0x49f805:('sub','esp, 0x34'),0x49f84c:('add','eax, 7'),0x49f870:('call','0x41b990'),0x49f938:('push','3'),0x49f9ac:('call','0x47b6b0'),0x49fa02:('call','0x4ebb50'),0x49fa48:('mov','ecx, esi'),0x49fa4a:('mov','dword ptr [esi + 0x3b6c], 0xffff3cb0')}.items():
            self.assertEqual(body[address],expected)
        self.assertEqual(struct.unpack('<d',pe.get_data(0x1a9540,8))[0],1.0)
        self.assertEqual(pe.get_string_at_rva(0x2458a4),b'HangingA')
        self.assertEqual(pe.get_string_at_rva(0x2458b0),b'MountedA')
        self.assertEqual(struct.unpack('<4I',pe.get_data(0x1dc268,16)),(0xffffffff,0x598440,0,0x598448))
        self.assertEqual(pe.get_data(0x198440,3),b'\x8d\x4d\xc8')
        self.assertEqual(pe.get_data(0x198448,3),b'\x8d\x4d\xe4')

    def test_candidate_data_is_complete_original_data_without_executable_payloads(self):
        rows=json.loads((Path(__file__).parent/'fixtures/picture-frame-candidates/inventory.json').read_text(encoding='utf-8'))
        self.assertEqual(len(rows),4)
        for row in rows:
            pe=PeFile(self.root/'Resource'/row['container'])
            self.assertEqual(row['size'],len(pe.data));self.assertEqual(row['sha256'],sha256(pe.data).hexdigest())
            expected=[dict(type=r.kind,name=r.name,language=r.language,offset=r.offset,size=r.size,sha256=sha256(pe.data[r.offset:r.offset+r.size]).hexdigest()) for r in pe.resources]
            self.assertEqual(row['resources'],expected)
            self.assertEqual(len(expected),10)

    def test_wanted_poster_inherits_settings_method_not_yellow_module_override(self):
        pe=pefile.PE(str(self.root/'Resource/Area/Wild West.env'))
        exe=pefile.PE(str(self.root/'Petz 5.exe'))
        address,=struct.unpack('<I',pe.get_data(0xaac8+0x2e4,4));thunk=pe.get_data(address-0x10000000,6)
        self.assertEqual(thunk[:2],b'\xff\x25')
        imported,=struct.unpack('<I',thunk[2:]);imports={s.address:s.ordinal for d in pe.DIRECTORY_ENTRY_IMPORT for s in d.imports};exports={s.ordinal:s.address+0x400000 for s in exe.DIRECTORY_ENTRY_EXPORT.symbols}
        self.assertEqual(exports[imports[imported]],0x49f6f0)

if __name__=='__main__':
    unittest.main()
