import ctypes,json,subprocess,sys,tempfile,unittest
from pathlib import Path
ROOT=Path(__file__).parents[2]
@unittest.skipUnless(sys.platform=='win32','Windows CRT required')
class ReadonlyTextTests(unittest.TestCase):
 def test_text_reads_match_actual_crt(self):
  crt=ctypes.CDLL('msvcrt');p=ctypes.c_void_p
  for n,a,r in [('fopen',[ctypes.c_char_p,ctypes.c_char_p],p),('fread',[p,ctypes.c_size_t,ctypes.c_size_t,p],ctypes.c_size_t),('fseek',[p,ctypes.c_long,ctypes.c_int],ctypes.c_int),('ftell',[p],ctypes.c_long),('fclose',[p],ctypes.c_int)]:f=getattr(crt,n);f.argtypes=a;f.restype=r
  cases=[b'a\r\nb\rc\n',b'a\x1ab\r\n',b'\xff\xfea\x00\r\x00\n\x00',b'\r\n\r\n']
  expected=[]
  with tempfile.TemporaryDirectory()as directory:
   for index,data in enumerate(cases):
    path=Path(directory)/str(index);path.write_bytes(data);file=crt.fopen(str(path).encode(),b'rt');self.assertTrue(file)
    try:crt.fseek(file,0,2);size=crt.ftell(file);crt.fseek(file,0,0);out=ctypes.create_string_buffer(len(data));read=crt.fread(out,1,len(data),file);expected.append([size,list(out.raw[:read])])
    finally:crt.fclose(file)
  script="""import {createBrowserReadonlyFilePlatform} from './web/petz/browser-readonly-file-platform.js';let s='';for await(const c of process.stdin)s+=c;console.log(JSON.stringify(JSON.parse(s).map(data=>{const h=createBrowserReadonlyFilePlatform({files:[{path:'C:/a',bytes:Uint8Array.from(data)}]}).hostServices,f=h.fopen('C:/a','rt');h.fseek(f,0,2);const size=h.ftell(f);h.fseek(f,0,0);const out=new Uint8Array(data.length),read=h.fread(out,1,data.length,f);h.fclose(f);return[size,[...out.subarray(0,read)]];})));"""
  result=subprocess.run([str(ROOT/'.venv/Lib/site-packages/playwright/driver/node.exe'),'--input-type=module','-e',script],cwd=ROOT,input=json.dumps([list(b)for b in cases]),text=True,capture_output=True,check=True);self.assertEqual(json.loads(result.stdout),expected)
