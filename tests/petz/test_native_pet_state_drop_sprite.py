import hashlib,json,os,re,struct,unittest
from pathlib import Path
import capstone,pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class DropSpriteEvidence(unittest.TestCase):
 def test_complete_body_descriptor_name_and_critical_stores(self):
  exe=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'));read=lambda a,n:exe.get_data(a-0x400000,n)
  raw=read(0x4fcfa0,389);self.assertEqual(hashlib.sha256(raw).hexdigest(),'c546422196ca359f0aabf3668b841d118062b38ca98c5d6abff57d1a6bfcc7ea')
  self.assertEqual(struct.unpack('<I',read(0x5bdfb0,4))[0],0x4fcfa0);self.assertEqual(read(0x64c280,22).split(b'\0')[0],b'.?AVStateDropSprite@@')
  code={i.address:(i.mnemonic,i.op_str) for i in capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_32).disasm(raw,0x4fcfa0)}
  for at,want in {0x4fcfa0:('sub','esp, 0x14'),0x4fcfcc:('mov','di, word ptr [esi + 0x4900]'),0x4fd014:('mov','dword ptr [esi + 0x4b30], 0x4f'),0x4fd03d:('lea','eax, [esp + 0x28]'),0x4fd091:('mov','ebp, dword ptr [esi]'),0x4fd0c8:('call','dword ptr [ebp + 0x2a4]'),0x4fd0df:('mov','eax, dword ptr [esi + 0x4b2c]'),0x4fd0fc:('call','dword ptr [edx + 0x14]'),0x4fd110:('call','dword ptr [eax + 0x5c]')}.items():self.assertEqual(code[at],want)
  self.assertEqual(read(0x4cfe80,7),bytes.fromhex('8b81f43e0000c3'))
 def test_all_base_and32_breed_carried_pet_getters(self):
  root=Path(os.environ['PETZ_GAME_DIR']);exe=pefile.PE(str(root/'Petz 5.exe'))
  exports={entry.ordinal:entry.address+exe.OPTIONAL_HEADER.ImageBase for entry in exe.DIRECTORY_ENTRY_EXPORT.symbols}
  for table in [0x5b7e28,0x5b88c0,0x5b92d8]:
   self.assertEqual(struct.unpack('<I',exe.get_data(table+0x73c-0x400000,4))[0],0x4cfe80)
  source=(Path(__file__).parents[2]/'web/petz/native-breed-startup-values.js').read_text(encoding='utf-8')
  rows=[json.loads(row) for row in re.findall(r'\{"name"[^\n]+\}',source)];self.assertEqual(len(rows),32)
  for row in rows:
   with self.subTest(breed=row['name']):
    module=pefile.PE(str(root/'Resource'/('Catz' if row['name'].endswith('.cat') else 'Dogz')/row['name']))
    imports={entry.address:entry.ordinal for library in module.DIRECTORY_ENTRY_IMPORT for entry in library.imports}
    target=struct.unpack('<I',module.get_data(row['vtableRva']+0x73c,4))[0]
    thunk=module.get_data(target-module.OPTIONAL_HEADER.ImageBase,6)
    self.assertEqual(thunk[:2],b'\xff\x25')
    self.assertEqual(exports[imports[struct.unpack('<I',thunk[2:])[0]]],0x4cfe80)
