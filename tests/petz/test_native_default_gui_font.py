"""Actual Windows DEFAULT_GUI_FONT17 selection, metrics and picker DrawText oracle."""
import ctypes,json,os,struct,subprocess,unittest
from contextlib import ExitStack
import pefile
from ctypes import wintypes as w
from pathlib import Path
from server.petz.native_font_resources import native_font_resource_packet,native_goto_dialog_font,GOTO_DIALOG_FONT
ROOT=Path(__file__).parents[2];NODE=ROOT/'.venv/Lib/site-packages/playwright/driver/node.exe'
@unittest.skipUnless(os.name=='nt' and NODE.exists() and os.environ.get('PETZ_GAME_DIR'),'Windows GDI and Node required')
class DefaultGuiFont(unittest.TestCase):
 def test_actual_stock17_measurement_and_dialog_font_pixels(self):
  with pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe')) as original:template=original.get_data(8410800,212)
  packet=native_font_resource_packet(sizes=(0,1),styles=(1,),system=True,default_gui=True,goto_dialog=template)
  converted=[f for f in packet['fonts'] if f.get('stock')==17];self.assertEqual(len(converted),1);self.assertEqual(len(converted[0]['glyphs']),256);self.assertTrue(converted[0]['measurementOnly'])
  g=ctypes.WinDLL('gdi32');u=ctypes.WinDLL('user32')
  signatures={'CreateCompatibleDC':([w.HDC],w.HDC),'GetStockObject':([ctypes.c_int],w.HGDIOBJ),'SelectObject':([w.HDC,w.HGDIOBJ],w.HGDIOBJ),'DeleteObject':([w.HGDIOBJ],w.BOOL),'DeleteDC':([w.HDC],w.BOOL),'CreateDIBSection':([w.HDC,ctypes.c_void_p,w.UINT,ctypes.POINTER(ctypes.c_void_p),w.HANDLE,w.DWORD],w.HBITMAP),'GetTextExtentPoint32A':([w.HDC,ctypes.c_char_p,ctypes.c_int,ctypes.c_void_p],w.BOOL),'GetTextFaceA':([w.HDC,ctypes.c_int,ctypes.c_char_p],ctypes.c_int),'SetTextColor':([w.HDC,w.COLORREF],w.COLORREF),'SetBkMode':([w.HDC,ctypes.c_int],ctypes.c_int),'GdiFlush':([],w.BOOL)}
  for name,(args,result) in signatures.items():getattr(g,name).argtypes=args;getattr(g,name).restype=result
  u.DrawTextA.argtypes=[w.HDC,ctypes.c_char_p,ctypes.c_int,ctypes.c_void_p,w.UINT];u.DrawTextA.restype=ctypes.c_int
  cases=[];expected=[]
  with ExitStack() as owners:
   dialog_handle,metadata=owners.enter_context(native_goto_dialog_font(template))
   self.assertEqual(next(f for f in packet['fonts'] if 'dialogFont' in f)['dialogFontSource'],metadata['dialogFontSource'])
   for dialog in (False,True):
    profile=next(f for f in packet['fonts'] if 'dialogFont' in f) if dialog else converted[0]
    for text in (b'More Travel Scenes',b'AsianTemple',b'Family Room'):
     for flags in ((0x420,0x24,0x25) if dialog else (0x420,)):
      dc=g.CreateCompatibleDC(None);font=dialog_handle if dialog else g.GetStockObject(17);self.assertTrue(font);old=g.SelectObject(dc,font)
      header=ctypes.create_string_buffer(struct.pack('<IiiHHIIiiII',40,160,-48,1,24,0,160*48*3,0,0,0,0));address=ctypes.c_void_p();bitmap=g.CreateDIBSection(dc,header,0,ctypes.byref(address),None,0);old_bitmap=g.SelectObject(dc,bitmap)
      try:
       face=ctypes.create_string_buffer(256);self.assertTrue(g.GetTextFaceA(dc,256,face));self.assertEqual(profile['selectedFace'],face.value.decode('mbcs'))
       ctypes.memset(address,255,160*48*3);g.SetTextColor(dc,0x2468ac);g.SetBkMode(dc,1);extent=(ctypes.c_int*2)();self.assertTrue(g.GetTextExtentPoint32A(dc,text,len(text),extent));rect=(ctypes.c_int*4)(3,2,147,45);result=u.DrawTextA(dc,text,len(text),rect,flags);g.GdiFlush()
       cases.append({'text':list(text),'flags':flags,**({'dialogFont':GOTO_DIALOG_FONT} if dialog else {})});expected.append({'extent':list(extent),'rect':list(rect),'result':result,'pixels':list(ctypes.string_at(address,160*48*3)),'owned':{'ownedBitmaps':0,'ownedBytes':0}})
      finally:
       g.SelectObject(dc,old_bitmap);g.DeleteObject(bitmap);g.SelectObject(dc,old);g.DeleteDC(dc) # stock font is never deleted
  script="import{renderDefaultGui}from'./tests/petz/browser-default-gui-font-fixture.mjs';let s='';for await(const c of process.stdin)s+=c;const p=JSON.parse(s);process.stdout.write(JSON.stringify(p.cases.map(c=>renderDefaultGui(p.packet,c))));"
  run=subprocess.run([str(NODE),'--input-type=module','-e',script],cwd=ROOT,input=json.dumps({'packet':packet,'cases':cases}),capture_output=True,text=True,check=True)
  for case,actual,want in zip(cases,json.loads(run.stdout),expected):
   with self.subTest(case=case):
    for key in ('extent','rect','result','owned'):self.assertEqual(actual[key],want[key],key)
    self.assertEqual([(i,a,b) for i,(a,b) in enumerate(zip(actual['pixels'],want['pixels'])) if a!=b][:20],[])
