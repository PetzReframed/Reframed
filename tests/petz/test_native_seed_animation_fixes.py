"""Original seed animation-name defects and existing replacement artwork."""
from hashlib import sha256
import json
import os
from pathlib import Path
import struct
import unittest
import pefile
from server.petz.assets import PeFile
from server.petz.native_family_room_toy_inventory import INVENTORY

def groups(data):
    count,=struct.unpack_from('<I',data)
    base=4+count*4
    result={}
    for offset in struct.unpack_from(f'<{count}I',data,4):
        start=base+offset
        length=data[start]
        name=data[start+1:start+1+length].decode('ascii')
        flags,frames=struct.unpack_from('<II',data,start+length+2)
        result[name]=(flags,frames)
    return result

@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Original modules required')
class SeedAnimationFixes(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.root=Path(os.environ['PETZ_GAME_DIR'])
        cls.exe=pefile.PE(str(cls.root/'Petz 5.exe'))
        cls.rows={r['container']:r for r in [*INVENTORY,*json.loads((Path(__file__).parent/'fixtures/flower-seed-candidates/inventory.json').read_text(encoding='utf8'))]}

    def table(self,address):
        pointers=struct.unpack('<18I',self.exe.get_data(address-0x400000,72))
        return [self.exe.get_string_at_rva(p-0x400000).decode('ascii') for p in pointers]

    def art(self,name):
        container='Toyz/'+name+' Seeds.toy'
        pe=PeFile(self.root/'Resource'/container)
        self.assertEqual(sha256(pe.data).hexdigest(),self.rows[container]['sha256'])
        resource=next(r for r in pe.resources if r.kind=='SPR' and r.name.startswith('SEED_') and not r.name.endswith('_AWAY'))
        return groups(pe.data[resource.offset:resource.offset+resource.size])

    def test_original_planted_table_has_two_missing_names_and_all_six_modules_have_corrected_names(self):
        expected=[f'Planted{variety}{stage}' for variety in 'ABC' for stage in 'ABCDEF']
        original=expected.copy();original[4]='PlantedDE';original[5]='PlantedDF'
        self.assertEqual(self.table(0x646adc),original)
        for module in ['Daisy','Tulip','Carnation','Rose','Violet','Carrot']:
            with self.subTest(module=module):
                art=self.art(module)
                self.assertNotIn('PlantedDE',art);self.assertNotIn('PlantedDF',art)
                for name in expected[:6] if module=='Carrot' else expected:self.assertIn(name,art)

    def test_original_bloom_table_requests_missing_carnation_violet_and_carrot_groups(self):
        expected=[('Bloom'+variety+stage if stage=='A' else 'Used'+variety+stage) for variety in 'ABC' for stage in 'ABCDEF']
        self.assertEqual(self.table(0x646a94),expected)
        for module in ['Daisy','Tulip','Carnation','Rose','Violet','Carrot']:
            art=self.art(module)
            for variety in 'A' if module=='Carrot' else 'ABC':
                self.assertEqual('Bloom'+variety+'A' in art,module not in ['Carnation','Violet','Carrot'])
                self.assertIn('Planted'+variety+'A',art)

    def test_carrot_inherits_growth_but_fixes_variety_a_with_existing_mature_still(self):
        from server.petz.ui_assets import decode_ui_sprite

        path=self.root/'Resource/Toyz/Carrot Seeds.toy'
        pe=pefile.PE(str(path))
        self.assertEqual(pe.get_data(0x197d,10),bytes.fromhex('c7866c3c000000000000'))
        thunk,=struct.unpack('<I',pe.get_data(0x3584+4,4))
        self.assertEqual(thunk,0x100028cc)
        code=pe.get_data(thunk-0x10000000,6)
        self.assertEqual(code[:2],b'\xff\x25')
        imports={symbol.address:symbol for dll in pe.DIRECTORY_ENTRY_IMPORT for symbol in dll.imports}
        imported=imports[struct.unpack('<I',code[2:])[0]]
        exports={symbol.ordinal:0x400000+symbol.address for symbol in self.exe.DIRECTORY_ENTRY_EXPORT.symbols}
        self.assertEqual(exports[imported.ordinal],0x4a1f90)

        raw=PeFile(path).get('SPR','SEED_C1')
        metadata,art=groups(raw),decode_ui_sprite(raw)
        self.assertEqual(len(metadata),24)
        self.assertEqual(sum(count for _,count in metadata.values()),97)
        self.assertNotIn('BloomAA',art)
        self.assertEqual(metadata['PlantedAA'],(8,1))
        self.assertEqual(art['UsedAA'][0],art['PlantedAA'][0])
        self.assertNotEqual(art['UsedAA'][-1],art['PlantedAA'][0])

    def test_tulip_bloom_is_exact_mature_still_and_missing_variants_have_that_art(self):
        from server.petz.ui_assets import decode_ui_sprite

        def decoded(module, code):
            pe=PeFile(self.root/'Resource/Toyz'/(module+' Seeds.toy'))
            raw=pe.get('SPR','SEED_'+code)
            return groups(raw),decode_ui_sprite(raw)

        metadata,tulip=decoded('Tulip','T1')
        for variety in 'ABC':
            bloom='Bloom'+variety+'A';planted='Planted'+variety+'A'
            self.assertEqual(metadata[bloom],(8,1))
            self.assertEqual(metadata[planted],(8,1))
            # Whole decoded frame equality includes origin, dimensions and every
            # indexed pixel/transparency value, not merely matching group labels.
            self.assertEqual(tulip[bloom],tulip[planted])

        for module,code in [('Carnation','C2'),('Violet','V1')]:
            metadata,art=decoded(module,code)
            self.assertEqual(len(metadata),42)
            self.assertEqual(sum(count for _,count in metadata.values()),220)
            for variety in 'ABC':
                with self.subTest(module=module,variety=variety):
                    planted='Planted'+variety+'A';used='Used'+variety+'A'
                    self.assertNotIn('Bloom'+variety+'A',art)
                    self.assertEqual(metadata[planted],(8,1))
                    self.assertEqual(metadata[used],(8,10))
                    self.assertEqual(art[used][0],art[planted][0])
                    # Used is the interaction animation, not the canonical
                    # mature still: its final decoded frame is different.
                    self.assertNotEqual(art[used][-1],art[planted][0])

if __name__=='__main__':unittest.main()
