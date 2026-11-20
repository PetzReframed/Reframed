import ctypes
from hashlib import sha256
import os
import platform
from pathlib import Path
import struct
import sys
import unittest
from server.petz.assets import PeFile


class NativeDeviceControlTests(unittest.TestCase):
    @unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Set PETZ_GAME_DIR for native evidence')
    def test_complete_bodies_imports_and_crt_precision(self):
        import pefile
        pe = PeFile(Path(os.environ['PETZ_GAME_DIR']) / 'Petz 5.exe')
        self.assertEqual(sha256(pe.data).hexdigest(),
                         '908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab')
        for address, size, digest in [
            (0x52e520, 244, '7be79a0b4d12bcd0a3a72bfceab09cf72be482f918361c43d2e29674a1c868c2'),
            (0x52e620, 126, 'e28980c037d17b80c6489a47bae23584a8eb2da8eb7baba410c7630826e5297e'),
            (0x52e6c0, 28, 'e59ae49e93beae0b14945482a263cb4b22d8f848031d71d7e14f248a08eb19cb'),
            (0x594300, 6, 'bc5ae0c1cd976c47f0350192950e3f06f585f7bf8d77ec6f1650ff5fb6e56852'),
            (0x59461c, 18, '8ce1ac3594d663d954643c8c85cfb4c9743915e264097ad73aa3cb7ac5339cfc'),
        ]:
            offset = pe.rva_offset(address - 0x400000, size)
            self.assertEqual(sha256(pe.data[offset:offset + size]).hexdigest(), digest, hex(address))
        parsed = pefile.PE(data=pe.data, fast_load=True)
        parsed.parse_data_directories(directories=[1])
        imports = {item.address: (dll.dll, item.name) for dll in parsed.DIRECTORY_ENTRY_IMPORT for item in dll.imports}
        for address, name in [(0x5a70e4, b'DeviceIoControl'), (0x5a712c, b'CreateFileA'),
                              (0x5a71d4, b'GetLastError'), (0x5a70e8, b'OutputDebugStringA')]:
            self.assertEqual(imports[address], (b'KERNEL32.dll', name))
        self.assertEqual(imports[0x5a73b0], (b'MSVCRT.dll', b'_ftol'))

    @unittest.skipUnless(sys.platform == 'win32' and struct.calcsize('P') == 8 and platform.machine().lower() in ('amd64', 'x86_64'), 'Windows x64 x87 probe')
    def test_actual_x87_precision_changes_integer_boundary(self):
        # Owned probe instructions, never original/downloaded executable code:
        # saveCW; loadPC; FILDq[rcx]; FMULs[rcx+8]; load truncCW;
        # FISTPq[rcx+24]; restoreCW; RET. RCX is the Windows x64 first arg.
        code = bytes.fromhex('d97910d96912df29d84908d96914df7918d96910c3')
        kernel = ctypes.WinDLL('kernel32', use_last_error=True)
        kernel.VirtualAlloc.argtypes = [ctypes.c_void_p, ctypes.c_size_t, ctypes.c_uint32, ctypes.c_uint32]
        kernel.VirtualAlloc.restype = ctypes.c_void_p
        kernel.VirtualFree.argtypes = [ctypes.c_void_p, ctypes.c_size_t, ctypes.c_uint32]
        address = kernel.VirtualAlloc(None, len(code), 0x3000, 0x40)
        if not address:
            raise ctypes.WinError(ctypes.get_last_error())
        try:
            ctypes.memmove(address, code, len(code))
            execute = ctypes.CFUNCTYPE(None, ctypes.c_void_p)(address)
            for control, expected in [(0x027f, 4278189826), (0x037f, 4278189825)]:
                buffer = ctypes.create_string_buffer(32)
                struct.pack_into('<QI', buffer, 0, 0xff000001, 0x3f7fffff)
                struct.pack_into('<HH', buffer, 18, control, control | 0xc00)
                execute(ctypes.addressof(buffer))
                self.assertEqual(struct.unpack_from('<q', buffer, 24)[0], expected)
        finally:
            kernel.VirtualFree(address, 0, 0x8000)
