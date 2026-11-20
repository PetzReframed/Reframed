"""Read-only Windows oracle for the portable truecolor palette profile."""
import ctypes,json,subprocess,sys,unittest
from pathlib import Path
ROOT=Path(__file__).parents[2];NODE=ROOT/'.venv/Lib/site-packages/playwright/driver/node.exe'
@unittest.skipUnless(sys.platform=='win32' and NODE.exists(),'Windows GDI and Node required')
class BrowserPaletteGdiTests(unittest.TestCase):
 def test_truecolor_entries_write_even_when_return_is_zero(self):
  u=ctypes.WinDLL('user32',use_last_error=True);g=ctypes.WinDLL('gdi32',use_last_error=True);p=ctypes.c_void_p;n=ctypes.c_uint
  u.GetDC.argtypes=[p];u.GetDC.restype=p;u.ReleaseDC.argtypes=[p,p]
  g.GetDeviceCaps.argtypes=[p,ctypes.c_int];g.GetSystemPaletteEntries.argtypes=[p,n,n,p];g.GetSystemPaletteEntries.restype=n;g.GetSystemPaletteUse.argtypes=[p];g.GetSystemPaletteUse.restype=n
  dc=u.GetDC(None)
  try:
   if g.GetDeviceCaps(dc,12)<=8:self.skipTest('Truecolor display required')
   output=(ctypes.c_ubyte*1024)(*[165]*1024);count=g.GetSystemPaletteEntries(dc,0,256,output);usage=g.GetSystemPaletteUse(dc)
   script="import {browserTruecolorSystemPalette} from './web/shared/browser-palette-platform.js';process.stdout.write(JSON.stringify(Array.from(browserTruecolorSystemPalette())));"
   result=subprocess.run([str(NODE),'--input-type=module','-e',script],cwd=ROOT,capture_output=True,text=True,check=True)
   self.assertEqual(count,0);self.assertEqual(usage,0);self.assertEqual(list(output),json.loads(result.stdout))
  finally:u.ReleaseDC(None,dc)

 def test_invalid_palette_handles_return_zero_preserve_output_and_set_error_six(self):
  g=ctypes.WinDLL('gdi32',use_last_error=True);g.GetPaletteEntries.argtypes=[ctypes.c_void_p,ctypes.c_uint,ctypes.c_uint,ctypes.c_void_p];g.GetPaletteEntries.restype=ctypes.c_uint
  native=[]
  for handle in [None,0,1,0x12345678]:
   output=(ctypes.c_ubyte*16)(*[165]*16);ctypes.set_last_error(1234)
   result=g.GetPaletteEntries(handle,0,4,output);native.append([result,ctypes.get_last_error(),list(output)])
  script="import {createBrowserPalettePlatform} from './web/shared/browser-palette-platform.js';const p=createBrowserPalettePlatform({surface:{hostServices:{getDeviceCaps(){}}},systemColors:Array(20).fill(0)});process.stdout.write(JSON.stringify([null,0,1,0x12345678].map(h=>{const out=new Uint8Array(16).fill(165);return[p.getPaletteEntries(h,0,4,out),p.getLastError(),Array.from(out)];})));"
  result=subprocess.run([str(NODE),'--input-type=module','-e',script],cwd=ROOT,capture_output=True,text=True,check=True)
  self.assertEqual(native,json.loads(result.stdout));self.assertEqual(native,[[0,6,[165]*16]]*4)
