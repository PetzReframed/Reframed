import ctypes as c,json,pathlib,subprocess,sys,unittest
@unittest.skipUnless(sys.platform=='win32','Windows GDI oracle')
class BrowserDibReadbackTests(unittest.TestCase):
 def test_real_getdibits_rows_padding_and_partial_reads(self):
  g=c.WinDLL('gdi32');P=c.c_void_p;I=c.c_int;U=c.c_uint
  g.CreateCompatibleDC.argtypes=[P];g.CreateCompatibleDC.restype=P
  g.CreateDIBSection.argtypes=[P,P,U,c.POINTER(P),P,U];g.CreateDIBSection.restype=P
  g.GetDIBits.argtypes=[P,P,U,U,P,P,U];g.GetDIBits.restype=I
  g.DeleteObject.argtypes=[P];g.DeleteDC.argtypes=[P]
  def header(w,h):
   import struct
   return c.create_string_buffer(struct.pack('<IiiHHIIiiII',40,w,h,1,24,0,0,0,0,0,0))
  cases=[];dc=g.CreateCompatibleDC(None)
  try:
   for width in [1,2,3,4,5]:
    for source_height in [-3,3]:
     stride=(width*3+3)&~3;source=bytes((i*17+3)%256 for i in range(stride*3));info=header(width,source_height);bits=P();bitmap=g.CreateDIBSection(dc,info,0,c.byref(bits),None,0);self.assertTrue(bitmap);c.memmove(bits,source,len(source))
     try:
      for requested_height in [-3,3]:
       for start,count in [(0,3),(1,1),(2,3)]:
        out=c.create_string_buffer(b'\xcc'*(stride*3));request=header(width,requested_height);query=g.GetDIBits(dc,bitmap,start,count,None,request,0);result=g.GetDIBits(dc,bitmap,start,count,out,request,0)
        cases.append(dict(width=width,sourceHeight=source_height,height=requested_height,start=start,count=count,source=list(source),query=query,result=result,pixels=list(out.raw[:result*stride])))
     finally:g.DeleteObject(bitmap)
  finally:g.DeleteDC(dc)
  script="""
import fs from 'node:fs';import assert from 'node:assert/strict';import {createNativeRuntimeMemory} from './web/shared/native-runtime-memory.js';import {createBrowserSurfacePlatform} from './web/petz/browser-surface-platform.js';
for(const row of JSON.parse(fs.readFileSync(0,'utf8'))){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),api=createBrowserSurfacePlatform(heap),w=api.hostServices,alloc=n=>heap.hostServices.allocateNativePetConstruction(n),info=alloc(40),cell=alloc(4),d=new DataView(info.buffer,info.byteOffset,40);d.setUint32(0,40,true);d.setInt32(4,row.width,true);d.setInt32(8,row.sourceHeight,true);d.setUint16(12,1,true);d.setUint16(14,24,true);const bitmap=w.createDIBSection(null,info,0,cell,null,0);api.bitmapPixels(bitmap).set(row.source);d.setInt32(8,row.height,true);const dc=api.createDisplayContext(),out=alloc(row.source.length);out.fill(204);assert.equal(w.getDIBits(dc,bitmap,row.start,row.count,null,info,0),row.query);assert.equal(w.getDIBits(dc,bitmap,row.start,row.count,out,info,0),row.result);assert.deepEqual([...out.subarray(0,row.pixels.length)],row.pixels,JSON.stringify(row));}
"""
  root=pathlib.Path(__file__).resolve().parents[2];result=subprocess.run([str(root/'.venv/Lib/site-packages/playwright/driver/node.exe'),'--input-type=module','-e',script],input=json.dumps(cases),text=True,capture_output=True,cwd=root);self.assertEqual(result.returncode,0,result.stderr);self.assertEqual(len(cases),60)
if __name__=='__main__':unittest.main()
