import ctypes,json,struct,subprocess,sys,unittest
from pathlib import Path
ROOT=Path(__file__).parents[2];NODE=ROOT/'.venv/Lib/site-packages/playwright/driver/node.exe'
@unittest.skipUnless(sys.platform=='win32','Windows GDI oracle')
class ShellBitmapGdiTests(unittest.TestCase):
 def test_default_blackonwhite_scaling(self):
  g=ctypes.WinDLL('gdi32');p=ctypes.c_void_p;i=ctypes.c_int
  for n,a,r in [('CreateCompatibleDC',[p],p),('CreateDIBSection',[p,p,ctypes.c_uint,ctypes.POINTER(p),p,ctypes.c_uint],p),('SelectObject',[p,p],p),('StretchBlt',[p,i,i,i,i,p,i,i,i,i,ctypes.c_uint],i),('GdiFlush',[],i),('DeleteObject',[p],i),('DeleteDC',[p],i)]:f=getattr(g,n);f.argtypes=a;f.restype=r
  cases=[]
  for width,height in [(7,9),(13,13),(19,21),(24,32),(16,16),(13,24)]:
   def make(w,h):
    info=ctypes.create_string_buffer(40);struct.pack_into('<IiiHH',info,0,40,w,h,1,24);dc=g.CreateCompatibleDC(None);bits=p();bitmap=g.CreateDIBSection(dc,info,0,ctypes.byref(bits),None,0);old=g.SelectObject(dc,bitmap);return dc,bitmap,bits,old
   source=make(16,16);target=make(width,height);data=bytes((n*37+11)%256 for n in range(16*16*3));ctypes.memmove(source[2],data,len(data));stride=(width*3+3)//4*4;ctypes.memset(target[2],0,stride*height)
   try:self.assertTrue(g.StretchBlt(target[0],0,0,width,height,source[0],0,0,16,16,0xcc0020));g.GdiFlush();cases.append(dict(width=width,height=height,pixels=list(ctypes.string_at(target[2],stride*height))))
   finally:
    for dc,bmp,bits,old in [source,target]:g.SelectObject(dc,old);g.DeleteObject(bmp);g.DeleteDC(dc)
  script="""import {createNativeRuntimeMemory} from './web/shared/native-runtime-memory.js';import {createBrowserSurfacePlatform} from './web/petz/browser-surface-platform.js';import {createBrowserShellBitmapPlatform} from './web/petz/browser-shell-bitmap-platform.js';let text='';for await(const c of process.stdin)text+=c;console.log(JSON.stringify(JSON.parse(text).map(({width,height})=>{const m=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),s=createBrowserSurfacePlatform(m),dc=s.createDisplayContext(),a=s.hostServices.createCompatibleBitmap(dc,16,16),b=s.hostServices.createCompatibleBitmap(dc,width,height);s.bitmapPixels(a).set(Uint8Array.from({length:768},(_,n)=>(n*37+11)%256));const h=createBrowserShellBitmapPlatform(m,s,{hostServices:{}}).hostServices,sd=s.createMemoryContext(),dd=s.createMemoryContext();h.selectObject(sd,a);h.selectObject(dd,b);h.stretchBlt(dd,0,0,width,height,sd,0,0,16,16,0xcc0020);return [...s.bitmapPixels(b)];})));"""
  run=subprocess.run([str(NODE),'--input-type=module','-e',script],input=json.dumps(cases),cwd=ROOT,text=True,capture_output=True,check=True)
  for case,actual in zip(cases,json.loads(run.stdout)):
   with self.subTest(width=case['width'],height=case['height']):self.assertEqual(actual,case['pixels'])
