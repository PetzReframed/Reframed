import unittest,os,json,re,hashlib,struct
from pathlib import Path
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original modules required')
class FriendlyEvidence(unittest.TestCase):
 def test_all32_complete_bodies_and_imports(self):
  from tests.petz.test_native_breed_startup_values import NativeBreedStartupValuesTests
  NativeBreedStartupValuesTests.setUpClass();audit=NativeBreedStartupValuesTests()
  source=(Path(__file__).parents[2]/'web/petz/native-breed-friendly-expression.js').read_text()
  rows=json.loads(re.search(r'Object.freeze\((\[.*?\])\.map',source).group(1))
  for row,p,_ in audit.modules():
   expected=next(x for x in rows if x['name']==row['name']);target=struct.unpack('<I',p.get_data(row['vtableRva']+0x3b8,4))[0];self.assertEqual(target-0x10000000,expected['rva']);body=p.get_data(expected['rva'],expected['size']);self.assertEqual(hashlib.sha256(body).hexdigest(),expected['sha256'])
   imports={s.address:s.ordinal for d in p.DIRECTORY_ENTRY_IMPORT for s in d.imports}
   if expected['size']==6:self.assertEqual(audit.exports[imports[struct.unpack('<I',body[2:6])[0]]][1],0x4b74d0)
   else:
    # All aim calls use original469be0; random variants capture490bc0.
    import capstone
    dis=capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_32)
    refs=[int(i.op_str.split('[')[1].split(']')[0],16) for i in dis.disasm(body,target) if i.mnemonic=='mov' and i.op_str.startswith(('edi, dword ptr [0x','ebx, dword ptr [0x'))]
    actual=[audit.exports[imports[x]][1]for x in refs];self.assertIn(0x469be0,actual)
    if expected['aims'] is None:self.assertIn(0x490bc0,actual)
  self.assertEqual(hashlib.sha256(audit.exe.get_data(0x4f5cb0-0x400000,56)).hexdigest(),'60882a4c547cf7906cbae53f834b7f281d2e84b490e6fa95ba8cbc81ecc9852c')
