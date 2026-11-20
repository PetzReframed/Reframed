"""Actual x87 4905c4/490652 arithmetic with original EXE constants."""
import ctypes,json,math,os,struct
from pathlib import Path
import pefile
p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
constants=[struct.unpack('<d',p.get_data(a-0x400000,8))[0] for a in [0x5ab4d8,0x5ab4f0,0x5a7678]]
# Win64 RCX points to int32 angle+padding,pi,1/128,256; RDX output cos/sin.
code=bytes.fromhex('db01 dc4908 dc4910 d9c0 d9ff dc4918 dd1a d9fe dc4918 dd5a08 c3')
k=ctypes.WinDLL('kernel32',use_last_error=True)
k.VirtualAlloc.argtypes=[ctypes.c_void_p,ctypes.c_size_t,ctypes.c_uint32,ctypes.c_uint32];k.VirtualAlloc.restype=ctypes.c_void_p
k.VirtualProtect.argtypes=[ctypes.c_void_p,ctypes.c_size_t,ctypes.c_uint32,ctypes.POINTER(ctypes.c_uint32)]
k.VirtualFree.argtypes=[ctypes.c_void_p,ctypes.c_size_t,ctypes.c_uint32]
a=k.VirtualAlloc(None,len(code),0x3000,4)
if not a:raise ctypes.WinError(ctypes.get_last_error())
try:
 ctypes.memmove(a,code,len(code));old=ctypes.c_uint32()
 if not k.VirtualProtect(a,len(code),0x20,ctypes.byref(old)):raise ctypes.WinError(ctypes.get_last_error())
 fn=ctypes.WINFUNCTYPE(None,ctypes.c_void_p,ctypes.POINTER(ctypes.c_double))(a)
 rows=[]
 for i in range(-128,129):
  source=ctypes.create_string_buffer(struct.pack('<i4xddd',i,*constants));out=(ctypes.c_double*2)();fn(source,out)
  rows.append([math.trunc(v)+(1 if v>0 else -1 if v<0 else 0)*(abs(v%1 if v>=0 else -((-v)%1))>=.5) for v in out])
 print(json.dumps(rows))
finally:k.VirtualFree(a,0,0x8000)
