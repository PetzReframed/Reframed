"""Compare thumbnail CreateDIBitmap colors against the actual Windows device."""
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
class BrowserDibitmapGdiTests(unittest.TestCase):
    def test_indexed_and_direct_color_thumbnail_conversion(self):
        gdi, user = ctypes.WinDLL('gdi32'), ctypes.WinDLL('user32')
        pointer, integer = ctypes.c_void_p, ctypes.c_int
        user.GetDC.argtypes, user.GetDC.restype = [pointer], pointer
        user.ReleaseDC.argtypes, user.ReleaseDC.restype = [pointer, pointer], integer
        gdi.CreateDIBitmap.argtypes = [pointer, pointer, ctypes.c_uint, pointer, pointer, ctypes.c_uint]
        gdi.CreateDIBitmap.restype = pointer
        gdi.GetDIBits.argtypes = [pointer, pointer, ctypes.c_uint, ctypes.c_uint, pointer, pointer, ctypes.c_uint]
        gdi.GetDIBits.restype = integer
        gdi.DeleteObject.argtypes, gdi.DeleteObject.restype = [pointer], integer
        colors = [[3, 7, 11, 0], [17, 23, 29, 0], [255, 0, 255, 0], [0, 255, 0, 0]]
        palette = bytes(channel for color in colors for channel in color)
        cases, expected = [], []
        dc = user.GetDC(None)
        self.assertTrue(dc)
        try:
            for bits in [8, 24]:
                for height in [2, -2]:
                    header = bytearray(1064)
                    struct.pack_into('<IiiHH', header, 0, 40, 3, height, 1, bits)
                    if bits == 8:
                        struct.pack_into('<I', header, 32, 4)
                        header[40:56] = palette
                    stride = ((3 * bits + 31) // 32) * 4
                    pixels = bytearray([0xa5] * (stride * 2))
                    for row in range(2):
                        for col in range(3):
                            index = (row * 2 + col) % 4
                            offset = row * stride + col * (bits // 8)
                            pixels[offset:offset + bits // 8] = bytes([index]) if bits == 8 else bytes(colors[index][:3])
                    info, source = ctypes.create_string_buffer(bytes(header)), ctypes.create_string_buffer(bytes(pixels))
                    bitmap = gdi.CreateDIBitmap(dc, info, 4, source, info, 0)
                    self.assertTrue(bitmap)
                    try:
                        output_info = ctypes.create_string_buffer(40)
                        struct.pack_into('<IiiHH', output_info, 0, 40, 3, -2, 1, 24)
                        output = ctypes.create_string_buffer(24)
                        self.assertEqual(gdi.GetDIBits(dc, bitmap, 0, 2, output, output_info, 0), 2)
                        rgba = []
                        for row in range(2):
                            for col in range(3):
                                at = row * 12 + col * 3
                                blue, green, red = output.raw[at:at + 3]
                                rgba.extend([red, green, blue, 255])
                        expected.append(rgba)
                        cases.append(dict(header=list(header), pixels=list(pixels)))
                    finally:
                        self.assertTrue(gdi.DeleteObject(bitmap))
        finally:
            user.ReleaseDC(None, dc)
        script = """
import {createNativeRuntimeMemory} from './web/shared/native-runtime-memory.js';
import {createBrowserSurfacePlatform} from './web/petz/browser-surface-platform.js';
let text='';for await(const chunk of process.stdin)text+=chunk;
const output=JSON.parse(text).map(c=>{
 const m=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),a=createBrowserSurfacePlatform(m),h=a.hostServices;
 const info=m.registerStaticStorage(Uint8Array.from(c.header)),pixels=m.registerStaticStorage(Uint8Array.from(c.pixels));
 const bitmap=h.createDIBitmap(a.createDisplayContext(),info,4,pixels,info,0),surface=m.hostServices.allocateNativePetConstruction(0xac);
 m.writePointer(surface,0x9c,bitmap);const ctx={createImageData:(width,height)=>({data:new Uint8ClampedArray(width*height*4)}),putImageData(){}};
 const result=[...a.present(surface,ctx).data];h.deleteObject(bitmap);return result;
});process.stdout.write(JSON.stringify(output));
"""
        completed = subprocess.run([str(NODE), '--input-type=module', '-e', script], cwd=ROOT,
                                   input=json.dumps(cases), text=True, capture_output=True, check=True)
        self.assertEqual(json.loads(completed.stdout), expected)


if __name__ == '__main__':
    unittest.main()
