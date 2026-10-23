"""Read-only Windows oracle for the portable truecolor palette profile."""
import ctypes,json,subprocess,sys,unittest
from pathlib import Path
ROOT=Path(__file__).parents[1];NODE=ROOT/'.venv/Lib/site-packages/playwright/driver/node.exe'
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
   script="import {browserTruecolorSystemPalette} from './web/browser-palette-platform.js';process.stdout.write(JSON.stringify(Array.from(browserTruecolorSystemPalette())));"
   result=subprocess.run([str(NODE),'--input-type=module','-e',script],cwd=ROOT,capture_output=True,text=True,check=True)
   self.assertEqual(count,0);self.assertEqual(usage,0);self.assertEqual(list(output),json.loads(result.stdout))
  finally:u.ReleaseDC(None,dc)
