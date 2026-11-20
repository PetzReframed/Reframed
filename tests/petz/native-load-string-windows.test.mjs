import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {loadNativeStateNameResources} from '../../web/petz/native-state-name-resources.js';

test('shared LoadStringA matches live Windows for missing, empty, wide IDs and capacities',{
  skip:process.platform!=='win32'||!process.env.PETZ_GAME_DIR,
},async()=>{
  // LoadLibraryEx datafile/image-resource flags read resources without running
  // executable initialization. The oracle is the OS, not reconstruction code.
  const result=spawnSync('.venv/Scripts/python.exe',['-c',`
import ctypes,json,os
from pathlib import Path
from ctypes import wintypes
from server.petz.assets import AssetStore
from server.petz.native_state_name_resources import native_state_name_sources
root=Path(os.environ['PETZ_GAME_DIR'])
k=ctypes.WinDLL('kernel32',use_last_error=True);u=ctypes.WinDLL('user32',use_last_error=True)
k.LoadLibraryExW.argtypes=[wintypes.LPCWSTR,wintypes.HANDLE,wintypes.DWORD];k.LoadLibraryExW.restype=wintypes.HMODULE
k.FreeLibrary.argtypes=[wintypes.HMODULE];k.FreeLibrary.restype=wintypes.BOOL
u.LoadStringA.argtypes=[wintypes.HINSTANCE,wintypes.UINT,ctypes.c_void_p,ctypes.c_int];u.LoadStringA.restype=ctypes.c_int
module=k.LoadLibraryExW(str(root/'Petz 5.exe'),None,0x22)
if not module:raise ctypes.WinError(ctypes.get_last_error())
cases=[]
try:
 for id in [0,1,15,16,96,97,449,65535,65985,0x10000,0x10001,0xffffffff]:
  for capacity in [-1,0,1,2,16]:
   out=(ctypes.c_ubyte*16)(*([0xa5]*16))
   count=u.LoadStringA(module,id,out,capacity)
   cases.append(dict(id=id,capacity=capacity,count=count,bytes=list(out)))
finally:k.FreeLibrary(module)
print(json.dumps(dict(packet=native_state_name_sources(AssetStore(root)),cases=cases)))
`],{encoding:'utf8',maxBuffer:1024*1024});
  assert.equal(result.status,0,result.stderr);
  const {packet,cases}=JSON.parse(result.stdout),provider=await loadNativeStateNameResources({fetchImpl:async()=>({ok:true,json:async()=>packet})});
  for(const row of cases){
    const out=new Uint8Array(16).fill(0xa5),count=provider.hostServices.loadStringA(provider.module,row.id,out,row.capacity);
    assert.equal(count,row.count,`id=${row.id}, capacity=${row.capacity}`);
    assert.deepEqual([...out],row.bytes,`id=${row.id}, capacity=${row.capacity}`);
  }
  assert.equal(provider.diagnostics().outstandingLoads,0);
});
