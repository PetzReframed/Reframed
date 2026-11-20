import ctypes
import platform
import struct
import sys
import unittest


@unittest.skipUnless(sys.platform == 'win32' and struct.calcsize('P') == 8 and
                     platform.machine().lower() in ('amd64', 'x86_64'), 'Windows x64 x87 probe')
class MouseTraitMappingPrecisionTests(unittest.TestCase):
    def test_original_operation_order_at_startup_53_bit_precision(self):
        # Authored probe only; never executes imported/original machine code.
        # SaveCW, PC53, FILD trait, FMUL .01, optional FSUBR 1,
        # FMUL width, truncate to signed64, restoreCW, return.
        code = bytes.fromhex('d97920d96922db01dc4908837904007403dc6918dc4910d96924df7928d96920c3')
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
            for value, invert, width, expected in [
                (29, 0, 100, 28), (58, 0, 100, 57),
                (25, 1, 80, 60), (25, 0, 80, 20),
                (50, 0, -1, 0), (1, 0, 11, 0),
            ]:
                buffer = ctypes.create_string_buffer(48)
                struct.pack_into('<ii3d', buffer, 0, value, invert, 0.01, width, 1.0)
                struct.pack_into('<HH', buffer, 34, 0x027f, 0x0e7f)
                execute(ctypes.addressof(buffer))
                self.assertEqual(struct.unpack_from('<q', buffer, 40)[0], expected)
        finally:
            kernel.VirtualFree(address, 0, 0x8000)
