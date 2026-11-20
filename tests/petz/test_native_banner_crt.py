"""Pinned x86 MSVCRT profile plus separate current x64 ctypes corroboration.
The PE imports unversioned MSVCRT; this does not assert a 2002 CRT version.
"""
import ctypes,hashlib,os,unittest
from pathlib import Path
import pefile
FORMAT=b'%[^\t]\t%[^\t]\t'+b'\t'.join([b'%d']*14)
@unittest.skipUnless(os.environ.get('PETZ_CRT_PATH'),'Set PETZ_CRT_PATH for pinned x86 runtime evidence')
class NativeBannerCrtProfileTests(unittest.TestCase):
 def test_x86_export_profile_and_initial_strlen(self):
  raw=Path(os.environ['PETZ_CRT_PATH']).read_bytes();self.assertEqual(hashlib.sha256(raw).hexdigest(),'ee42755429a48f9101d014bfb0e6b9a8c639d28eebe954db928476d38271fc63');p=pefile.PE(data=raw);self.assertEqual(p.FILE_HEADER.Machine,0x14c)
  exports={s.name:s.address for s in p.DIRECTORY_ENTRY_EXPORT.symbols}
  for name,rva,digest in [(b'atoi',0x304e0,'df5bc66ab52da2af35708e4cacfaf7e38c80345f876cfb9806c786c6f4f06a23'),(b'sscanf',0x79130,'0406708aadba69c5957ca0d0608c3a5d7fb56066e9af1ae74290bb1245792624')]:self.assertEqual(exports[name],rva);self.assertEqual(hashlib.sha256(p.get_data(rva,128)).hexdigest(),digest)
  self.assertEqual(p.get_data(0x79165,10).hex(),'8d71018a014184c075f9')
@unittest.skipUnless(os.name=='nt' and ctypes.sizeof(ctypes.c_void_p)==8,'Windows x64 CRT corroboration')
class NativeBannerCrtOracleTests(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  cls.crt=ctypes.CDLL(str(Path(os.environ['WINDIR'])/'System32'/'msvcrt.dll'));cls.crt.setlocale.restype=ctypes.c_char_p;cls.previous=cls.crt.setlocale(0,None);assert cls.crt.setlocale(0,b'C')==b'C';cls.crt.atoi.argtypes=[ctypes.c_char_p];cls.crt.atoi.restype=ctypes.c_int;cls.crt.sscanf.restype=ctypes.c_int
 @classmethod
 def tearDownClass(cls):cls.crt.setlocale(0,cls.previous)
 def scan(self,text,first=None,number=None):
  a=ctypes.create_string_buffer(256);b=ctypes.create_string_buffer(256);values=[ctypes.c_int(123) for _ in range(14)];args=[first if first is not None else a,b]+[number if i==0 and number is not None else ctypes.byref(v) for i,v in enumerate(values)]
  count=self.crt.sscanf(text,FORMAT,*args);return count,a,b,values
 def test_numeric_overflow_and_whitespace(self):
  for text,value in [(b'2147483648',-2147483648),(b'4294967295',-1),(b'4294967296',0),(b'999999999999999999999',-559939585),(b'-2147483649',2147483647),(b'-999999999999999999999',559939585),(b' \v-23x',-23)]:
   self.assertEqual(self.crt.atoi(text),value);count,a,b,values=self.scan(b'first\tsecond\t'+text);self.assertEqual(count,3);self.assertEqual(values[0].value,value);self.assertEqual(values[1].value,123)
 def test_partial_conversion_and_retention(self):
  for text,expected in [(b'',-1),(b'\t',0),(b'abc',1),(b'abc\t',1),(b'abc\tx\t+',2),(b'abc\tx\t+x',2),(b'abc\tx\t',2),(b'abc\tx\t- 2',2)]:
   count,a,b,values=self.scan(text);self.assertEqual(count,expected);self.assertEqual(values[0].value,123)
 def test_overlapping_scansets_and_integer_output(self):
  for offset in [0,-1,-4,1]:
   storage=ctypes.create_string_buffer(b'xxxx12\tword\t3\t4\0'+b'Z'*128);count,a,b,values=self.scan(ctypes.byref(storage,4),ctypes.byref(storage,4+offset));self.assertEqual(count,1 if offset==1 else 4)
   if offset==0:self.assertEqual(b.raw[:6],b'\0word\0')
   if offset==1:self.assertEqual(storage.raw[4:16],b'111111111111')
   self.assertEqual(values[0].value,123 if offset==1 else 3)
  storage=ctypes.create_string_buffer(b'a\tb\t5\t99\0'+b'Z'*32);count,a,b,values=self.scan(storage,number=ctypes.byref(storage,6));self.assertEqual(count,3);self.assertEqual(values[1].value,123)
if __name__=='__main__':unittest.main()
