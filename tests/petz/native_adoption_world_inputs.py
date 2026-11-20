import ctypes,json;from ctypes import wintypes as w;a=ctypes.windll.advapi32;h=w.HKEY();path=r'Software\StudioMythos\Petz 5\4.00.00';opened=a.RegOpenKeyExA(w.HKEY(0x80000002),path.encode(),0,0xf003f|0x200,ctypes.byref(h));data=(ctypes.c_ubyte*4)();size=w.DWORD(4);queried=a.RegQueryValueExA(h,b'Day-Night Mode',None,None,data,ctypes.byref(size)) if opened==0 else None;closed=a.RegCloseKey(h) if opened==0 else None;options={'open':opened,'query':queried,'close':closed,'bytes':list(data),'size':size.value}
from server.petz.import_assets import load_project_assets
from server.petz.native_toy_resources import native_toy_resource_packet
from server.petz.native_palette_resources import native_palette_sources
from server.petz.native_sound_resources import native_sound_resource_packet
def inputs():
 store=load_project_assets()
 return {'sounds':[native_sound_resource_packet(store,k) for k in ['common','dog','cat']],'options':options,'metrics':{i:ctypes.windll.user32.GetSystemMetrics(i) for i in [32,33,15,4]},'toys':native_toy_resource_packet(store),'palette':{'packet':native_palette_sources(store),'colors':[ctypes.windll.user32.GetSysColor(i) for i in range(20)]}}
if __name__=='__main__': print(json.dumps(inputs()))
