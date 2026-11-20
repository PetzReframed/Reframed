import hashlib,json,os,struct,unittest
from pathlib import Path
import capstone,pefile

@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class PairedGoalEvidence(unittest.TestCase):
 def test_complete_bodies_registry_tables_and_call_arguments(self):
  exe=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  read=lambda a,n:exe.get_data(a-0x400000,n)
  source=(Path(__file__).parents[2]/'web/petz/native-behavior-registry-data.js').read_text(encoding='utf-8')
  registry=json.JSONDecoder().raw_decode(source.split('Object.freeze(',1)[1])[0]['goal']
  decoder=capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_32)
  rows=[
   (6,0x5be3d0,0x537a60,64,'13e12e98f9b157dff57fcea7e8d306f0fb6e79fb25dd0706676b0d65deedcbdf',362,363,20),
   (49,0x5be5b0,0x542230,64,'87ef615ffd881c186bd8c2e0c8ead431a67b680277d7363eec9671e0b2880a54',309,310,0),
   (53,0x5be600,0x542530,64,'fc4f679aad16784fe5f3172642c30ebf1e31fca6cde8e1437360f50e28b9bdc2',329,330,20),
   (84,0x5be86c,0x54a5b0,57,'fd6a1184073765e9f5a375ff9c4e96dccc97b01d17149396eecf45bfa1f02aeb',333,334,20),
   (89,0x5be8d0,0x54bf90,64,'c888def27b5e6dc8f3fc3fbfe03fcd5d605dbeba019cd8dd64958fdefc655a50',331,332,0),
  ]
  for goal,table,address,size,digest,first,second,chance in rows:
   with self.subTest(goal=goal):
    raw=read(address,size);self.assertEqual(hashlib.sha256(raw).hexdigest(),digest)
    self.assertEqual(registry[goal]['vtable'],table);self.assertEqual(registry[goal]['execute'],address)
    self.assertEqual(struct.unpack('<I',read(table+4,4))[0],address)
    instructions=list(decoder.disasm(raw,address));calls=[i.op_str for i in instructions if i.mnemonic=='call']
    self.assertEqual(calls,['0x59430c','dword ptr [edx + 0x804]'])
    pushes=[int(i.op_str,0) for i in instructions if i.mnemonic=='push' and i.op_str[0].isdigit()]
    self.assertEqual(pushes[-3:],[chance,second,first])
    stores=[i for i in instructions if i.mnemonic=='mov' and i.op_str=='byte ptr [ecx + 0x139], 1']
    self.assertEqual(len(stores),0 if goal==84 else 1)
    self.assertEqual((instructions[-1].mnemonic,instructions[-1].op_str),('ret','8'))
