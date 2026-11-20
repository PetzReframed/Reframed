"""Actual Windows DrawText/extent oracle against converted browser font pixels."""
import ctypes,json,os,struct,subprocess,unittest,itertools
from ctypes import wintypes as w
from pathlib import Path
from server.petz.native_font_resources import native_font_resource_packet
ROOT=Path(__file__).parents[2];NODE=ROOT/'.venv/Lib/site-packages/playwright/driver/node.exe'
@unittest.skipUnless(os.name=='nt' and NODE.exists(),'Windows GDI and Node required')
class BrowserFontGdi(unittest.TestCase):
 @classmethod
 def setUpClass(cls):cls.packet=native_font_resource_packet(banner=True)
 def test_original_metrics_and_native_transparent_pixels(self):
  g=ctypes.WinDLL('gdi32');u=ctypes.WinDLL('user32')
  spec={'CreateCompatibleDC':([w.HDC],w.HDC),'CreateFontA':([ctypes.c_int]*5+[w.DWORD]*8+[ctypes.c_char_p],w.HFONT),'SelectObject':([w.HDC,w.HGDIOBJ],w.HGDIOBJ),'DeleteObject':([w.HGDIOBJ],w.BOOL),'DeleteDC':([w.HDC],w.BOOL),'CreateDIBSection':([w.HDC,ctypes.c_void_p,w.UINT,ctypes.POINTER(ctypes.c_void_p),w.HANDLE,w.DWORD],w.HBITMAP),'GetTextExtentPoint32A':([w.HDC,ctypes.c_char_p,ctypes.c_int,ctypes.c_void_p],w.BOOL),'SetTextColor':([w.HDC,w.COLORREF],w.COLORREF),'SetBkMode':([w.HDC,ctypes.c_int],ctypes.c_int)}
  for name,(args,result) in spec.items():getattr(g,name).argtypes=args;getattr(g,name).restype=result
  u.DrawTextA.argtypes=[w.HDC,ctypes.c_char_p,ctypes.c_int,ctypes.c_void_p,w.UINT];u.DrawTextA.restype=ctypes.c_int
  cases=[];expected=[]
  for size,style in list(itertools.product(range(4),range(4)))+[(size,0) for size in range(-24,-11)]:
   for foreground,background in ([(0xffffff,0),(0x2165c9,101),(0,255),(0xffffff,[10,101,215])] if size in (0,1) and style==1 else [(0xffffff,0)]):
    for flags in [0,1,2]:
     options={'size':size,'style':style,'foreground':foreground,'background':background,'flags':flags,'text':list(b'1 of 2')};cases.append(options)
     height=-size if size<0 else [12,10,15,28][size];face=(b'MS Sans Serif' if height<=16 else b'Times New Roman') if size<0 else [b'SmallFonts',b'MS Sans Serif',b'MS Sans Serif',b'Times New Roman'][size]
     dc=g.CreateCompatibleDC(None);font=g.CreateFontA(height,0,0,0,700 if style&1 else 400,style&2,0,0,0,0,0,0,0,face);old=g.SelectObject(dc,font)
     header=ctypes.create_string_buffer(struct.pack('<IiiHHIIiiII',40,160,-48,1,24,0,160*48*3,0,0,0,0));address=ctypes.c_void_p();bitmap=g.CreateDIBSection(dc,header,0,ctypes.byref(address),None,0);old_bitmap=g.SelectObject(dc,bitmap)
     try:
      ctypes.memmove(address,bytes(reversed(background))*(160*48),160*48*3) if isinstance(background,list) else ctypes.memset(address,background,160*48*3);g.SetTextColor(dc,foreground);g.SetBkMode(dc,1);text=bytes(options['text']);extent=(ctypes.c_int*2)();g.GetTextExtentPoint32A(dc,text,len(text),extent);rect=(ctypes.c_int*4)(3,2,147,45);result=u.DrawTextA(dc,text,len(text),rect,flags);g.GdiFlush();expected.append({'pixels':list(ctypes.string_at(address,160*48*3)),'extent':list(extent),'result':result})
     finally:g.SelectObject(dc,old_bitmap);g.DeleteObject(bitmap);g.SelectObject(dc,old);g.DeleteObject(font);g.DeleteDC(dc)
  script="import{renderFontCase}from'./tests/petz/browser-font-fixture.mjs';let s='';for await(const c of process.stdin)s+=c;const p=JSON.parse(s);process.stdout.write(JSON.stringify(p.cases.map(c=>renderFontCase(p.packet,c))));"
  result=subprocess.run([str(NODE),'--input-type=module','-e',script],cwd=ROOT,input=json.dumps({'packet':self.packet,'cases':cases}),capture_output=True,text=True,check=True);actual=json.loads(result.stdout)
  for i,(a,e) in enumerate(zip(actual,expected)):
   with self.subTest(case=cases[i]):
    self.assertEqual(a['extent'],e['extent']);self.assertEqual(a['result'],e['result']);self.assertEqual([(i,x,y)for i,(x,y)in enumerate(zip(a['pixels'],e['pixels']))if x!=y][:20],[])
