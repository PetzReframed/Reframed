import ctypes,hashlib,json,math,os,random,struct,subprocess,unittest
from pathlib import Path
import pefile
ROOT=Path(__file__).resolve().parents[2]
class NativeLnzTextOutput(unittest.TestCase):
 def test_crt_insertion_and_default_ios_source(self):
  path=Path(os.environ.get('WINDIR',r'C:\Windows'))/'SysWOW64'/'msvcirt.dll'
  if not path.exists():self.skipTest('Verified x86 CRT unavailable')
  p=pefile.PE(str(path))
  rows=[(0x7c70,0x7d40,'fabe4981f069931ab5c1d771c97010f6c1b06eeb03a74ef31bc6b3d39b11fbe1'),(0x7e90,0x7f51,'a457db859a0084e81bf7ab08e46d7f8d86e15543f1d8f37dd19aceec0accba26'),(0x72c0,0x7407,'5996868ac134844cae9ec125d6c551973caaa34cdd6db2027f520521d4b998e1'),(0x76b0,0x76de,'52cfcf40b4bbd2a62c7f06b50563a2803ef41be82895ecfd05bafba3c83b2a9b'),(0x7220,0x72ae,'de334f970b183532fe16f6ee330457f26e0e53fa63e4da4de44536277c435f28'),(0x4040,0x405e,'9bdde823554615e16a0669b3cf000ebcf986069ae0c623095aaa11f8d364e3f1'),(0x5960,0x59c0,'e32b2b23f2774b6230985d498856d807bd4951cd7be83ac75f74010e5fee0256')]
  for a,b,digest in rows:self.assertEqual(hashlib.sha256(p.get_data(a,b-a)).hexdigest(),digest)
  self.assertEqual(p.get_data(0x1fb4,11),b'%%%s.%.0ug\0')
  decimal=pefile.PE(str(path.with_name('msvcrt.dll')));body=decimal.get_data(0x97150,0x9729f-0x97150)
  self.assertEqual(hashlib.sha256(body).hexdigest(),'6422dd89654cef70b21ebc7a64badd2e645a8efaa08cca6f2b50a72d944e0e60')
  self.assertEqual(decimal.get_data(0x9723d,4),bytes.fromhex('6a006a11')) # decimal conversion requests17digits before finalprecision rounding
 def test_default_double_matches_owned_windows_crt_numeric_oracle(self):
  if os.name!='nt':self.skipTest('Windows native CRT oracle')
  fn=ctypes.CDLL('msvcrt.dll')._snprintf;fn.restype=ctypes.c_int
  r=random.Random(484);values=[0.,-0.,1.234565,1.234575,123456.5,999999.5,1e-5,1e-4,1e6,5e-324,2.2250738585072014e-308,1.7976931348623157e308,float('inf'),float('-inf'),float('nan')]
  for n in range(100001,101001):
   v=n/100000+0.000005;values.extend([math.nextafter(v,-math.inf),v,math.nextafter(v,math.inf)])
  values.extend(struct.unpack('<d',struct.pack('<Q',r.getrandbits(64)))[0] for _ in range(2000));cases=[]
  for value in values:
   b=ctypes.create_string_buffer(128);fn(b,128,b'%.6g',ctypes.c_double(value));cases.append([struct.pack('<d',value).hex(),b.value.decode('ascii')])
  node=ROOT/'.venv/Lib/site-packages/playwright/driver/node.exe'
  script="import {createNativeLnzTextOutput} from './web/petz/native-lnz-text-output.js';let input='';for await(const chunk of process.stdin)input+=chunk;let result='';const out=createNativeLnzTextOutput({writeNativeLnzOutputStream:(_s,b,n)=>result+=String.fromCharCode(...b.subarray(0,n))});for(const[bits,expected]of JSON.parse(input)){result='';out.double({},Buffer.from(bits,'hex').readDoubleLE());if(result!==expected)throw Error(JSON.stringify({bits,result,expected}));}"
  completed=subprocess.run([str(node),'--input-type=module','-e',script],input=json.dumps(cases),text=True,encoding='utf8',capture_output=True,cwd=ROOT)
  self.assertEqual(completed.returncode,0,completed.stderr)
