"""Goldfish selector1 complete bodies, sequence tables, ownership and drift evidence."""
from pathlib import Path
import hashlib,struct,unittest
import pefile
from capstone import Cs,CS_ARCH_X86,CS_MODE_32
ROOT=Path(__file__).resolve().parents[1]
BODIES={4368: (292,
        '8507598e5381dcb99f49835b4e093fedb17a589324b701244eb304328973c88d'),
 4672: (42, '8e60c046c67de42261ad2c252a809a8ae19a42a965ba50019990539ac5baf34a'),
 4720: (43, '32ad614956c71eb6bb2acd9e52edcb3fa6a16048f10cebd26728515ccaa19581'),
 4768: (247,
        '52b13940be7ae874aaceea1ca74920dae3fe4323b8ab1784f6ec41706d385be5'),
 5024: (200,
        'e1495f9441bc41684138efa79eaa705502fe640a7eb3aa5433d33cf9100dd7e6'),
 5232: (138,
        'b0a43bc14114a89d47adb891667b7bdbaf6c582122598ea633e7f4a20864b062'),
 5376: (32, '7fc4fc37ae2bb6de0b171b28562bcde4001f8bd61bdba46f920a452bff18d287'),
 5408: (319,
        '7c6d37eb8561d81756b515cab20c95330801accbce985c2ac532e7e243f444d9'),
 5728: (487,
        'a3d311c349c70c02457e112d4a9ebb870297ebca81786001f9c087b5052e066d'),
 6224: (72, 'dcbe963c320a88194ebd59ce68646abef45988626ed6ded2167cf047a9711a00'),
 6304: (69, 'b89481c97c1aac99011d80cb80db3d4354bb3ea2a2e9d434523374cb9f180923'),
 6384: (199,
        'b3d392ed3caf9a848c1f70956059e7b0d2ab599f9b09111d7f0a6ddf5dea6bd1'),
 6592: (466,
        '2f573206608677c5e833b5acc29c4bfda6a395a03dc41bdb31a6a9944ba50254'),
 7072: (607,
        '06bd828af078d60f0382e83484f0a267d9e95ad1ae279f314eb93b7a6a7e8dfb'),
 7680: (351,
        '73fe84de6b17dc23d2f8db01a882f87ae3ca3229903a8c12128f63e84ec28bab'),
 8032: (747,
        '7518b9e81f3330e359f47dd386b5c441632d692e9a2be2558f0956cf25b1294e'),
 8784: (68, '0409bbf71e3b70d2223e091a8966bbc63c247d91696b1ccb0c8e06776868c443')}
class GoldfishSource(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  cls.path=ROOT/'build/assets/source/Resource/Toyz/Goldfish Bowl.toy';cls.p=pefile.PE(str(cls.path));cls.md=Cs(CS_ARCH_X86,CS_MODE_32)
 def asm(self,a,n):return {i.address:f'{i.mnemonic} {i.op_str}'.strip() for i in self.md.disasm(self.p.get_data(a,n),a)}
 def test_complete_original_bodies_and_unwind_ownership(self):
  self.assertEqual(hashlib.sha256(self.path.read_bytes()).hexdigest(),'6329fbc954685646569655b549eb2e8d9c585c01306a701f521c58be06a6646f')
  for a,(n,digest) in BODIES.items():
   with self.subTest(rva=hex(a)):
    code=self.p.get_data(a,n);self.assertEqual(hashlib.sha256(code).hexdigest(),digest);last=list(self.md.disasm(code,a))[-1];self.assertEqual(last.mnemonic,'ret');self.assertEqual(last.address+last.size,a+n)
  for rva,expected in [(0x50a0,[(-1,0x10003710)]),(0x50c8,[(-1,0x10003740),(-1,0x10003749)]),(0x50f8,[(-1,0x10003760)])]:
   magic,count,table=struct.unpack('<3I',self.p.get_data(rva,12));self.assertEqual(magic,0x19930520);self.assertEqual(count,len(expected));self.assertEqual([struct.unpack('<iI',self.p.get_data(table-0x10000000+i*8,8)) for i in range(count)],expected)
  self.assertEqual(self.p.get_data(0x3740,9),bytes.fromhex('8b4df0ff2570430010')) # Toy destructor on owned-film failure
  self.assertEqual(self.p.get_data(0x3749,9),bytes.fromhex('8b4df0ff2574430010')) # Alpo after base publication
 def test_exact_derived_tables_size_and_separate_films(self):
  for slot,target in {0:0x1270,0x2e0:0x2250,0x2e4:0x13a0,0x2ec:0x1240}.items():self.assertEqual(self.p.get_dword_at_rva(0x4610+slot),0x10000000+target)
  self.assertEqual(self.p.get_dword_at_rva(0x45dc+8),0x10001f60)
  self.assertEqual(struct.unpack('<2i',self.p.get_data(0x4908,8)),(-0x130,0x3da8-0x130))
  code=self.asm(0x1470,0x8a);self.assertEqual(code[0x1495],'mov esi, eax');self.assertEqual(code[0x14b6],'mov dword ptr [esi], 0x10004938');self.assertEqual(code[0x14bc],'mov dword ptr [esi + 8], 0x10004914')
  self.assertEqual(self.p.get_data(0x62c8,64).split(b'\0')[0],b'\\Art\\Sprites\\Toyz\\Fish_G1\\FshL_G1.spr')
  self.assertEqual(self.p.get_data(0x62a0,64).split(b'\0')[0],b'\\Art\\Sprites\\Toyz\\Fish_G1\\FshR_G1.spr')
 def test_all_weight_tables_and_original_mutable_sequences(self):
  expected=[[(300,100,125,0,'IdleAA'),(300,100,125,0,'IdleAB'),(100,100,500,0,'Circle'),(100,100,125,0,'*0,SwitchDir'),(10,5,0,0,'*1,Flip'),(180,50,125,1,'TurnAtoB'),(10,545,0,2,'EatStart,Eat')],[(333,100,100,1,'IdleBA'),(333,100,100,1,'IdleBB'),(334,800,800,0,'TurnBtoA')],[(900,100,900,0,'EatEnd'),(50,900,20,2,'Eat'),(50,100,20,2,'EatAndTurn,*0')]]
  for rva,rows in zip([0x4488,0x4518,0x4558],expected):
   actual=[]
   for i in range(len(rows)):
    row=struct.unpack('<5I',self.p.get_data(rva+i*20,20));actual.append((*row[:4],self.p.get_data(row[4]-0x10000000,256).split(b'\0')[0].decode()))
   self.assertEqual(actual,rows)
   self.assertEqual([sum(r[column] for r in actual) for column in range(3)],[1000,1100,940] if rva==0x4558 else [1000,1000,1000])
  a=self.asm(0x18f0,199);self.assertEqual(a[0x191c],'mov al, byte ptr [ebp + 0x3d9c]');self.assertEqual(a[0x1954],'call dword ptr [edx + 0x21c]');self.assertEqual(a[0x1992],'lea edx, [ebp + 0x3c98]');self.assertEqual(a[0x19ab],'mov dword ptr [ebp + 0x3c94], edx')
 def test_drift_integer_outputs_and_host_automatic_lifetime(self):
  a=self.asm(0x1e00,351);self.assertEqual(a[0x1e00],'sub esp, 0x18');self.assertEqual(a[0x1e3a],'mov ebp, dword ptr [0x10004020]');self.assertEqual(a[0x1e76],'idiv edi');self.assertEqual(a[0x1e94],'idiv ebx');self.assertEqual(a[0x1efa],'idiv edi');self.assertEqual(a[0x1f08],'idiv edi');self.assertEqual(a[0x1f26],'lea eax, [esp + 0x18]');self.assertEqual(a[0x1f3c],'lea eax, [esp + 0x24]')
  a=self.asm(0x1f60,747);self.assertEqual(a[0x1f60],'sub esp, 0x100');self.assertEqual(a[0x1f6b],'call dword ptr [0x100043bc]');self.assertEqual(a[0x1f79],'call 0x1e00');self.assertEqual(a[0x1f98],'jg 0x2236');self.assertEqual(a[0x223b],'call dword ptr [eax + 0x1f8]')
if __name__=='__main__':unittest.main()
