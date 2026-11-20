import hashlib
import os
import struct
import unittest
from pathlib import Path
import pefile
import capstone

@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original evidence")
class NativeWeatherSpawningTests(unittest.TestCase):
 def setUp(self):
  raw=(Path(os.environ["PETZ_GAME_DIR"])/"Petz 5.exe").read_bytes()
  self.assertEqual(hashlib.sha256(raw).hexdigest(),"908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab")
  self.pe=pefile.PE(data=raw)
 def read(self,address,size):return self.pe.get_data(address-0x400000,size)
 def test_complete_bodies_tables_and_animation_names(self):
  for address,size,digest in [(0x4f1060,254,"de5c09ed7f04841c40949bc24ea93d1c01ab8b3b71970aebd3d9d70b33fb555a"),(0x4f15e0,745,"7a020607f49a420bbe8c906e88c1c69a797fffda3943fbb8e7e1185e9a01439c"),(0x4efa00,86,"9ff2b825a8bbdc93eccca15c4832166a680fe9e3730a312a362feacb1429a75c")]:
   self.assertEqual(hashlib.sha256(self.read(address,size)).hexdigest(),digest)
  for table,target in [(0x5bd63c,0x4f1060),(0x5bd990,0x4f15e0)]:self.assertEqual(struct.unpack("<I",self.read(table+0x2e0,4))[0],target)
  names=[self.read(a,32).split(b"\0")[0] for a in struct.unpack("<6I",self.read(0x64b224,24))]
  self.assertEqual(names,[b"MedSnowFall1",b"MedSnowFall2",b"MedSnowFall3",b"MedSnowFall4",b"LiteSnowFall",b"SnowflakeBiganim"])
  self.assertEqual(self.read(0x64b330,12),b"MedRainFall\0")
 def test_nonpooled_order_and_growth_publication(self):
  dis=capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_32)
  rows={i.address:(i.mnemonic,i.op_str) for i in dis.disasm(self.read(0x4f15e0,745),0x4f15e0)}
  self.assertEqual(rows[0x4f1762],("mov","eax, dword ptr [ebp + 4]"))
  self.assertEqual(rows[0x4f1765],("mov","edi, dword ptr [esi]"))
  self.assertEqual(rows[0x4f1780],("call","dword ptr [edi + 0x2dc]"))
  self.assertEqual(rows[0x4f1843],("call","dword ptr [edx + 0x1f8]"))
  self.assertEqual(rows[0x4f1887],("call","0x4efa00"))
  self.assertEqual(rows[0x4f1890],("mov","dword ptr [edi + 4], ecx"))
  self.assertEqual(rows[0x4f1898],("mov","dword ptr [ecx + eax*4 - 4], 0"))
  self.assertEqual(rows[0x4f18a0],("mov","dword ptr [ecx + eax*4 - 4], esi"))
  rows={i.address:(i.mnemonic,i.op_str) for i in dis.disasm(self.read(0x4efa00,86),0x4efa00)}
  self.assertEqual(rows[0x4efa17],("mov","ecx, dword ptr [esi + 4]"))
  self.assertEqual(rows[0x4efa1e],("mov","dword ptr [esi], edi"))
  self.assertEqual(rows[0x4efa22],("mov","eax, dword ptr [esi + 4]"))
  self.assertEqual(rows[0x4efa41],("test","ebx, ebx"))
