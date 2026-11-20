"""Original DIB bridge and reached BitBlt behavior against real Windows GDI."""
import ctypes as c
from ctypes import wintypes as w
import hashlib,os,unittest
from pathlib import Path

@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original game required')
class IntroDibEvidence(unittest.TestCase):
 def test_complete_bodies(self):
  import pefile
  path=Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'
  self.assertEqual(hashlib.sha256(path.read_bytes()).hexdigest(),'908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab')
  pe=pefile.PE(str(path))
  for start,end,digest in [(0x43d430,0x43d4e6,'66d2469204e0c46fe0f7f32b6d917f463ea1159c873899733ccef5d4c2a74aed'),(0x460070,0x4600c9,'6cf5b3c8eabe93f5a31e0d774af19ad40459036d374f0f73b0862f71183fe75e')]:
   self.assertEqual(hashlib.sha256(pe.get_data(start-0x400000,end-start)).hexdigest(),digest)

@unittest.skipUnless(os.name=='nt','Windows GDI reference required')
class BitBltReference(unittest.TestCase):
 def test_source_clipping_retains_uncovered_destination(self):
  g=c.WinDLL('gdi32',use_last_error=True)
  class BI(c.Structure):
   _fields_=[('size',w.DWORD),('width',w.LONG),('height',w.LONG),('planes',w.WORD),('bits',w.WORD),('compression',w.DWORD),('image',w.DWORD),('xp',w.LONG),('yp',w.LONG),('used',w.DWORD),('important',w.DWORD)]
  g.CreateCompatibleDC.argtypes=[w.HDC];g.CreateCompatibleDC.restype=w.HDC
  g.CreateDIBSection.argtypes=[w.HDC,c.POINTER(BI),w.UINT,c.POINTER(c.c_void_p),w.HANDLE,w.DWORD];g.CreateDIBSection.restype=w.HBITMAP
  g.SelectObject.argtypes=[w.HDC,w.HANDLE];g.SelectObject.restype=w.HANDLE
  g.BitBlt.argtypes=[w.HDC,c.c_int,c.c_int,c.c_int,c.c_int,w.HDC,c.c_int,c.c_int,w.DWORD];g.BitBlt.restype=w.BOOL
  g.DeleteObject.argtypes=[w.HANDLE];g.DeleteDC.argtypes=[w.HDC]
  owned=[]
  def bitmap(width,height):
   dc=g.CreateCompatibleDC(None);self.assertTrue(dc)
   p=c.c_void_p();bi=BI(40,width,-height,1,24,0,0,0,0,0,0)
   bm=g.CreateDIBSection(dc,c.byref(bi),0,c.byref(p),None,0);self.assertTrue(bm)
   old=g.SelectObject(dc,bm);owned.append((dc,bm,old))
   return dc,(c.c_ubyte*(((width*3+3)//4*4)*height)).from_address(p.value)
  try:
   source,src=bitmap(2,2);destination,dst=bitmap(4,3)
   src[:]=[1,2,3,4,5,6,0,0,7,8,9,10,11,12,0,0]
   for sx,sy in [(0,0),(-1,-1),(3,0)]:
    dst[:]=[99]*len(dst);self.assertTrue(g.BitBlt(destination,0,0,4,3,source,sx,sy,0xcc0020));g.GdiFlush()
    expected=[99]*36
    for y in range(3):
     for x in range(4):
      if 0<=x+sx<2 and 0<=y+sy<2:
       at=(y+sy)*8+(x+sx)*3;expected[y*12+x*3:y*12+x*3+3]=src[at:at+3]
    self.assertEqual(list(dst),expected)
  finally:
   for dc,bm,old in reversed(owned):g.SelectObject(dc,old);g.DeleteObject(bm);g.DeleteDC(dc)

if __name__=='__main__':unittest.main()
