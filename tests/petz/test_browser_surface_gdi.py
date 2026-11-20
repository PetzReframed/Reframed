"""Compare the browser's bounded rectangle adapter to actual Windows GDI."""
import ctypes
import json
from pathlib import Path
import struct
import subprocess
import sys
import unittest

ROOT = Path(__file__).parents[2]
NODE = ROOT / '.venv/Lib/site-packages/playwright/driver/node.exe'


@unittest.skipUnless(sys.platform == 'win32' and NODE.exists(), 'Windows GDI and project Node required')
class BrowserSurfaceGdiTests(unittest.TestCase):
    def test_unscaled_srccopy_pixels_match_gdi(self):
        gdi = ctypes.WinDLL('gdi32', use_last_error=True)
        pointer, integer = ctypes.c_void_p, ctypes.c_int
        signatures = {
            'CreateCompatibleDC': ([pointer], pointer),
            'CreateDIBSection': ([pointer, pointer, ctypes.c_uint, ctypes.POINTER(pointer), pointer, ctypes.c_uint], pointer),
            'SelectObject': ([pointer, pointer], pointer),
            'StretchBlt': ([pointer, integer, integer, integer, integer, pointer, integer, integer, integer, integer, ctypes.c_uint], integer),
            'GdiFlush': ([], integer), 'DeleteObject': ([pointer], integer), 'DeleteDC': ([pointer], integer),
        }
        for name, (args, result) in signatures.items():
            fn = getattr(gdi, name)
            fn.argtypes, fn.restype = args, result
        palette = [0, 0, 0, 0, 7, 11, 23, 0, 7, 11, 23, 0, 255, 255, 255, 0]
        cases = [dict(sourceBits=source, destinationBits=destination, sourceHeight=height,
                      destinationHeight=-height, destinationX=x, overlap=False, palette=palette)
                 for source in [8, 24] for destination in [8, 24] for height in [3, -3] for x in [0, -1]]
        cases += [dict(sourceBits=bits, destinationBits=bits, sourceHeight=3,
                       destinationHeight=3, destinationX=1, overlap=True, palette=palette) for bits in [8, 24]]
        expected = []
        for case in cases:
            def make_bitmap(bits, height, source):
                info = ctypes.create_string_buffer(1064)
                struct.pack_into('<IiiHH', info, 0, 40, 4, height, 1, bits)
                if bits == 8:
                    struct.pack_into('<I', info, 32, 4)
                    ctypes.memmove(ctypes.addressof(info) + 40, bytes(palette), len(palette))
                dc, pixels = gdi.CreateCompatibleDC(None), pointer()
                bitmap = gdi.CreateDIBSection(dc, info, 0, ctypes.byref(pixels), None, 0)
                self.assertTrue(bitmap)
                stride = ((4 * bits + 31) // 32) * 4
                initial = bytearray([0x77] * (stride * 3))
                if source:
                    for y in range(3):
                        for x in range(4):
                            index = (x + y) % 4
                            offset = (y if height < 0 else 2 - y) * stride + x * (bits // 8)
                            initial[offset:offset + bits // 8] = bytes([index]) if bits == 8 else bytes(palette[index * 4:index * 4 + 3])
                ctypes.memmove(pixels, bytes(initial), len(initial))
                return dc, bitmap, pixels, stride * 3, gdi.SelectObject(dc, bitmap)
            source = make_bitmap(case['sourceBits'], case['sourceHeight'], True)
            destination = source if case['overlap'] else make_bitmap(case['destinationBits'], case['destinationHeight'], False)
            try:
                self.assertTrue(gdi.StretchBlt(destination[0], case['destinationX'], 0, 3, 3, source[0], 0, 0, 3, 3, 0xcc0020))
                self.assertTrue(gdi.GdiFlush())
                expected.append(list(ctypes.string_at(destination[2], destination[3])))
            finally:
                for dc, bitmap, _, _, old in [source] if case['overlap'] else [source, destination]:
                    gdi.SelectObject(dc, old)
                    gdi.DeleteObject(bitmap)
                    gdi.DeleteDC(dc)
        script = """
import {createNativeRuntimeMemory} from './web/shared/native-runtime-memory.js';
import {createBrowserSurfacePlatform} from './web/petz/browser-surface-platform.js';
let input=''; for await(const chunk of process.stdin)input+=chunk;
const output=JSON.parse(input).map(c=>{
 const m=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),a=createBrowserSurfacePlatform(m),h=a.hostServices,alloc=n=>m.hostServices.allocateNativePetConstruction(n);
 function make(bits,height,source){
  const info=alloc(1064),d=new DataView(info.buffer,info.byteOffset,info.length),out=alloc(4);
  d.setUint32(0,40,true);d.setInt32(4,4,true);d.setInt32(8,height,true);d.setUint16(12,1,true);d.setUint16(14,bits,true);
  if(bits===8){d.setUint32(32,4,true);info.set(c.palette,40);}
  const dc=a.createMemoryContext(),bitmap=h.createDIBSection(dc,info,0,out,null,0),pixels=a.bitmapPixels(bitmap);pixels.fill(0x77);
  const stride=a.describeBitmap(bitmap).stride;
  if(source)for(let y=0;y<3;y++)for(let x=0;x<4;x++){const index=(x+y)%4,offset=(height<0?y:2-y)*stride+x*(bits/8);pixels.set(bits===8?[index]:c.palette.slice(index*4,index*4+3),offset);}
  const old=h.selectObject(dc,bitmap);return {dc,bitmap,old};
 }
 const source=make(c.sourceBits,c.sourceHeight,true),destination=c.overlap?source:make(c.destinationBits,c.destinationHeight,false);
 h.stretchBlt(destination.dc,c.destinationX,0,3,3,source.dc,0,0,3,3,0xcc0020);
 const pixels=[...a.bitmapPixels(destination.bitmap)];
 for(const s of c.overlap?[source]:[source,destination]){h.selectObject(s.dc,s.old);h.deleteObject(s.bitmap);}return pixels;
});console.log(JSON.stringify(output));
"""
        result = subprocess.run([str(NODE), '--input-type=module', '-e', script], input=json.dumps(cases),
                                cwd=ROOT, capture_output=True, text=True, check=True)
        for case, actual, native in zip(cases, json.loads(result.stdout), expected, strict=True):
            with self.subTest(case=case):
                self.assertEqual(actual, native)

    def test_null_pen_rectangle_pixels_match_gdi(self):
        gdi = ctypes.WinDLL('gdi32', use_last_error=True)
        pointer, integer = ctypes.c_void_p, ctypes.c_int
        signatures = {
            'CreateCompatibleDC': ([pointer], pointer),
            'CreateDIBSection': ([pointer, pointer, ctypes.c_uint, ctypes.POINTER(pointer), pointer, ctypes.c_uint], pointer),
            'SelectObject': ([pointer, pointer], pointer),
            'CreateSolidBrush': ([ctypes.c_uint], pointer),
            'GetStockObject': ([integer], pointer),
            'Rectangle': ([pointer, integer, integer, integer, integer], integer),
            'GdiFlush': ([], integer),
            'DeleteObject': ([pointer], integer),
            'DeleteDC': ([pointer], integer),
        }
        for name, (args, result) in signatures.items():
            fn = getattr(gdi, name)
            fn.argtypes, fn.restype = args, result
        palette = [0, 0, 0, 0, 7, 11, 23, 0, 7, 11, 23, 0, 255, 255, 255, 0]
        cases = [dict(bits=bits, height=height, rectangle=rect, color=color, palette=palette)
                 for bits in [8, 24] for height in [3, -3]
                 for rect in [[1, 0, 4, 3], [-2, -1, 3, 4], [1, 1, 2, 2], [1, 1, 1, 1]]
                 for color in [23 | (11 << 8) | (7 << 16), 0x02000000 | 23 | (11 << 8) | (7 << 16)]]
        expected = []
        for case in cases:
            info = ctypes.create_string_buffer(1064)
            struct.pack_into('<IiiHH', info, 0, 40, 4, case['height'], 1, case['bits'])
            if case['bits'] == 8:
                struct.pack_into('<I', info, 32, 4)
                ctypes.memmove(ctypes.addressof(info) + 40, bytes(palette), len(palette))
            dc, pixels = gdi.CreateCompatibleDC(None), pointer()
            bitmap = gdi.CreateDIBSection(dc, info, 0, ctypes.byref(pixels), None, 0)
            self.assertTrue(bitmap)
            stride = ((4 * case['bits'] + 31) // 32) * 4
            ctypes.memset(pixels, 0x77, stride * 3)
            old_bitmap = gdi.SelectObject(dc, bitmap)
            brush = gdi.CreateSolidBrush(case['color'])
            old_brush = gdi.SelectObject(dc, brush)
            old_pen = gdi.SelectObject(dc, gdi.GetStockObject(8))
            try:
                self.assertTrue(gdi.Rectangle(dc, *case['rectangle']))
                self.assertTrue(gdi.GdiFlush())
                expected.append(list(ctypes.string_at(pixels, stride * 3)))
            finally:
                gdi.SelectObject(dc, old_pen)
                gdi.SelectObject(dc, old_brush)
                gdi.SelectObject(dc, old_bitmap)
                gdi.DeleteObject(brush)
                gdi.DeleteObject(bitmap)
                gdi.DeleteDC(dc)
        script = """
import {createNativeRuntimeMemory} from './web/shared/native-runtime-memory.js';
import {createBrowserSurfacePlatform} from './web/petz/browser-surface-platform.js';
let input=''; for await(const chunk of process.stdin)input+=chunk;
const output=JSON.parse(input).map(c=>{
 const m=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),a=createBrowserSurfacePlatform(m),h=a.hostServices,alloc=n=>m.hostServices.allocateNativePetConstruction(n);
 const info=alloc(1064),d=new DataView(info.buffer,info.byteOffset,info.length),out=alloc(4);
 d.setUint32(0,40,true);d.setInt32(4,4,true);d.setInt32(8,c.height,true);d.setUint16(12,1,true);d.setUint16(14,c.bits,true);
 if(c.bits===8){d.setUint32(32,4,true);info.set(c.palette,40);}
 const dc=a.createMemoryContext(),bitmap=h.createDIBSection(dc,info,0,out,null,0);a.bitmapPixels(bitmap).fill(0x77);
 const oldBitmap=h.selectObject(dc,bitmap),brush=h.createSolidBrush(c.color),oldBrush=h.selectObject(dc,brush),oldPen=h.selectObject(dc,h.getStockObject(8));
 h.rectangle(dc,...c.rectangle);const bytes=[...a.bitmapPixels(bitmap)];
 h.selectObject(dc,oldPen);h.selectObject(dc,oldBrush);h.selectObject(dc,oldBitmap);h.deleteObject(brush);h.deleteObject(bitmap);return bytes;
});console.log(JSON.stringify(output));
"""
        result = subprocess.run([str(NODE), '--input-type=module', '-e', script], input=json.dumps(cases),
                                cwd=ROOT, capture_output=True, text=True, check=True)
        for case, actual, native in zip(cases, json.loads(result.stdout), expected, strict=True):
            with self.subTest(case=case):
                self.assertEqual(actual, native)


if __name__ == '__main__':
    unittest.main()
