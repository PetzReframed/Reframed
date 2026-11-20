import ctypes,os,unittest
from pathlib import Path
@unittest.skipUnless(os.name=='nt','requires trusted Windows RPC runtime')
class BrowserUuidPlatformWindowsEvidence(unittest.TestCase):
 def test_real_rpc_create_layout_and_nil_status_alias(self):
  rpc=ctypes.WinDLL(str(Path(os.environ['SystemRoot'])/'System32/Rpcrt4.dll'));Guid=ctypes.c_ubyte*16
  rpc.UuidCreate.argtypes=[ctypes.c_void_p];rpc.UuidCreate.restype=ctypes.c_ulong
  rpc.UuidIsNil.argtypes=[ctypes.c_void_p,ctypes.POINTER(ctypes.c_ulong)];rpc.UuidIsNil.restype=ctypes.c_int
  for _ in range(4):
   a=Guid();self.assertEqual(rpc.UuidCreate(a),0);self.assertEqual(a[7]>>4,4);self.assertEqual(a[8]>>6,2);status=ctypes.c_ulong(77);self.assertEqual(rpc.UuidIsNil(a,ctypes.byref(status)),0);self.assertEqual(status.value,0)
  for offset in[0,4,8,12]:
   a=Guid();a[offset]=1;status=ctypes.cast(ctypes.byref(a,offset),ctypes.POINTER(ctypes.c_ulong));self.assertEqual(rpc.UuidIsNil(a,status),1);self.assertEqual(bytes(a),bytes(16))
 def test_real_rpc_equality_and_status_alias_order(self):
  rpc=ctypes.WinDLL(str(Path(os.environ['SystemRoot'])/'System32/Rpcrt4.dll'))
  equal=rpc.UuidEqual;equal.argtypes=[ctypes.c_void_p,ctypes.c_void_p,ctypes.POINTER(ctypes.c_ulong)];equal.restype=ctypes.c_int
  Guid=ctypes.c_ubyte*16
  for changed in[-1,*range(16)]:
   a=Guid(*range(1,17));b=Guid(*range(1,17));status=ctypes.c_ulong(0xdeadbeef)
   if changed>=0:b[changed]^=128
   self.assertEqual(equal(a,b,ctypes.byref(status)),int(changed<0));self.assertEqual(status.value,0)
  for offset in[0,4,8,12]:
   a=Guid(*range(1,17));b=Guid(*range(1,17));status=ctypes.cast(ctypes.byref(a,offset),ctypes.POINTER(ctypes.c_ulong))
   self.assertEqual(equal(a,b,status),0);self.assertEqual(list(a)[offset:offset+4],[0]*4)
 @unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'requires original EXE')
 def test_original_import(self):
  import pefile
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  imports={i.address:(e.dll,i.name) for e in p.DIRECTORY_ENTRY_IMPORT for i in e.imports}
  self.assertEqual(imports[0x5a743c],(b'RPCRT4.dll',b'UuidEqual'))
  self.assertEqual(imports[0x5a7438],(b'RPCRT4.dll',b'UuidCreate'))
