import json, struct, pefile
from pathlib import Path
import os
import unittest
from hashlib import sha256
from tests.petz.test_native_behavior_registry import Evidence

@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'requires original executable')
class ToySceneMembershipEvidence(unittest.TestCase):
    def test_complete_alpo_scene_notification_bodies(self):
        evidence = Evidence()
        for address, digest, event in [
            (0x4a7e70, 'cf411743f71ba29e8d33888db27347c3b840a79f7a0390b88881edad59217fdf', '1'),
            (0x4a7ef0, '615e65b8048a5f45e4256b135a9a41638f405a92b1fbd4c3ef50578fd21bf332', '0')]:
            self.assertEqual(sha256(evidence.read(address, 115)).hexdigest(), digest)
            instructions = evidence.instructions(address, 115)
            self.assertEqual([i.op_str for i in instructions if i.mnemonic == 'call'], ['0x4e0950', '0x4cefd0'])
            call = next(i for i, ins in enumerate(instructions) if ins.mnemonic == 'call' and ins.op_str == '0x4cefd0')
            self.assertEqual((instructions[call-1].mnemonic, instructions[call-1].op_str), ('push', event))

    def test_breed_host_thunks_and_mouse_notifications(self):
        evidence = Evidence()
        self.assertEqual(sha256(evidence.read(0x4a7e00, 106)).hexdigest(), 'a2e03b12a407758a8468b3fac2407187c3e65d2d54216b636b5f45c3344aa083')
        self.assertEqual(struct.unpack('<II', evidence.read(0x5b7124 + 0x1fc, 8)), (0x4a7e70, 0x4a7ef0))
        root=Path(os.environ['PETZ_GAME_DIR']);exe=pefile.PE(str(root/'Petz 5.exe'))
        exports={v.ordinal:v.address+0x400000 for v in exe.DIRECTORY_ENTRY_EXPORT.symbols};count=0
        for line in (Path(__file__).resolve().parents[2]/'web'/'petz' / 'native-breed-startup-values.js').read_text().splitlines():
            if not line.strip().startswith('{"name"'):continue
            value=json.loads(line.strip().rstrip(','));module=pefile.PE(str(root/'Resource'/('Catz' if value['name'].endswith('.cat') else 'Dogz')/value['name']))
            imports={v.address:v.ordinal for d in module.DIRECTORY_ENTRY_IMPORT for v in d.imports};count+=1
            for slot in [0x28,0x2c]:
                target=struct.unpack('<I',module.get_data(value['vtableRva']-0x34+slot,4))[0];code=module.get_data(target-0x10000000,6)
                self.assertEqual(code[:2],b'\xff\x25');self.assertEqual(exports[imports[struct.unpack('<I',code[2:])[0]]],0x4a7e00)
            for slot,expected in [(0x28,0x420c10),(0x3c,0x4a8180),(0x40,0x4a82b0),(0x44,0x420840),(0x48,0x4207b0),(0x10c,0x47f510),(0x1ac,0x4ad580)]:
                target=struct.unpack('<I',module.get_data(value['vtableRva']+slot,4))[0];code=module.get_data(target-0x10000000,6)
                self.assertEqual(code[:2],b'\xff\x25');self.assertEqual(exports[imports[struct.unpack('<I',code[2:])[0]]],expected)
        self.assertEqual(count,32)

    def test_held_alpo_generic_classes_keep_added_and_removed(self):
        # The scene-membership generic branch completes 4a7e70/4a7ef0 for AlpoSprite, the utility sprite, the
        # pets, 5bbe20, the Door and MouseSprite 5b7124 (a Mouse a pet takes from the hand), and for all
        # 32 breeds. ~AlpoSprite (4a6bf0) stores AlpoSprite's root
        # 5b5510 first (4a6c24), so a deleted toy still held by a pet takes this branch.
        evidence = Evidence()
        for table in [0x5b5510, 0x5b7648, 0x5b7e28, 0x5b88c0, 0x5b92d8, 0x5bbe20, 0x5bad18, 0x5b7124]:
            self.assertEqual(struct.unpack('<II', evidence.read(table + 0x1fc, 8)), (0x4a7e70, 0x4a7ef0))
        self.assertEqual(evidence.read(0x4a6c24, 6).hex(), 'c70610555b00')
        root=Path(os.environ['PETZ_GAME_DIR']);exe=pefile.PE(str(root/'Petz 5.exe'))
        exports={v.ordinal:v.address+0x400000 for v in exe.DIRECTORY_ENTRY_EXPORT.symbols};count=0
        for line in (Path(__file__).resolve().parents[2]/'web'/'petz' / 'native-breed-startup-values.js').read_text().splitlines():
            if not line.strip().startswith('{"name"'):continue
            value=json.loads(line.strip().rstrip(','));module=pefile.PE(str(root/'Resource'/('Catz' if value['name'].endswith('.cat') else 'Dogz')/value['name']))
            imports={v.address:v.ordinal for d in module.DIRECTORY_ENTRY_IMPORT for v in d.imports};count+=1
            for slot,expected in [(0x1fc,0x4a7e70),(0x200,0x4a7ef0)]:
                target=struct.unpack('<I',module.get_data(value['vtableRva']+slot,4))[0];code=module.get_data(target-0x10000000,6)
                self.assertEqual(code[:2],bytes.fromhex('ff25'));self.assertEqual(exports[imports[struct.unpack('<I',code[2:])[0]]],expected)
        self.assertEqual(count,32)

    def test_brush_use_override(self):
        evidence=Evidence()
        self.assertEqual(sha256(evidence.read(0x4954a0,18)).hexdigest(),'479c0372a15ce83389a001bde6489c12d94daccf9a72d8c2899f25eceb02f975')
        root=Path(os.environ['PETZ_GAME_DIR']);module=pefile.PE(str(root/'Resource'/'Toyz'/'Blue Dog Brush.toy'));exe=pefile.PE(str(root/'Petz 5.exe'))
        imports={v.address:v.ordinal for d in module.DIRECTORY_ENTRY_IMPORT for v in d.imports};exports={v.ordinal:v.address+0x400000 for v in exe.DIRECTORY_ENTRY_EXPORT.symbols}
        address=struct.unpack('<I',module.get_data(0x249c+0x274,4))[0];code=module.get_data(address-0x10000000,6)
        self.assertEqual(code[:2],b'\xff\x25');self.assertEqual(exports[imports[struct.unpack('<I',code[2:])[0]]],0x4954a0)

    def test_shift_hold_wrapper_and_brush_geometry_slots(self):
        evidence=Evidence()
        self.assertEqual(sha256(evidence.read(0x4a88b0,62)).hexdigest(),'49ffad9afc48169164c33bbc12db832f9f06709f9fe70862c2ddaa1b103bb8a8')
        self.assertEqual(sha256(evidence.read(0x48d230,28)).hexdigest(),'f92a5d86dee34697c17440eba92e68ce33898d868d34600d01db380017b5b74a')
        self.assertEqual(sha256(evidence.read(0x4206c0,14)).hexdigest(),'d99aba3b2612b35f58f6079ca1e58d1bac78b51e27ab50a65a3acace9ad1d9b9')
        self.assertEqual(sha256(evidence.read(0x47f510,23)).hexdigest(),'6f5b169e610077067d4d602b677bac6cafad9bc019279e4b2cee7b894f6c5a4e')
        root=Path(os.environ['PETZ_GAME_DIR']);module=pefile.PE(str(root/'Resource'/'Toyz'/'Blue Dog Brush.toy'));exe=pefile.PE(str(root/'Petz 5.exe'))
        imports={v.address:v.ordinal for d in module.DIRECTORY_ENTRY_IMPORT for v in d.imports};exports={v.ordinal:v.address+0x400000 for v in exe.DIRECTORY_ENTRY_EXPORT.symbols}
        for slot,target in [(0x224,0x4a88b0),(0x1a0,0x4a7780),(0x28,0x420c10),(0x3c,0x4a8180),(0x40,0x4a82b0),(0x44,0x420840),(0x48,0x4207b0),(0x10c,0x47f510),(0x204,0x420920),(0x18c,0x4206c0),(0x70,0x48d230),(0x10,0x4b2670),(0x240,0x4b2670)]:
            address=struct.unpack('<I',module.get_data(0x249c+slot,4))[0];code=module.get_data(address-0x10000000,6)
            self.assertEqual(code[:2],b'\xff\x25');self.assertEqual(exports[imports[struct.unpack('<I',code[2:])[0]]],target)
            if slot not in [0x224,0x1a0,0x204,0x18c,0x10,0x240]:
                for table in [0x5b7e28,0x5b88c0,0x5b92d8]:self.assertEqual(struct.unpack('<I',evidence.read(table+slot,4))[0],target)
