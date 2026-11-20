import {createNativeFilmstripFrames} from '../../web/petz/native-filmstrip-frames.js';
import test from 'node:test';import assert from 'node:assert/strict';import {spawnSync} from 'node:child_process';
import {runAlley} from './native-lnz-heap.test.mjs';
import {createNativeFamilyRoomResourcesFromPayload} from '../../web/petz/native-family-room-resources.js';
import {createNativeOptionStorage} from '../../web/petz/native-option-storage.js';
import {createNativeFamilyRoomBackground} from '../../web/petz/native-family-room-background.js';
const r=spawnSync('.venv/Scripts/python.exe',['-c','import json;from server.petz.import_assets import load_project_assets;from server.petz.native_family_room_resources import native_family_room_resource_packet;print(json.dumps(native_family_room_resource_packet(load_project_assets())))'],{encoding:'utf8',maxBuffer:24*1024*1024});assert.equal(r.status,0,r.stderr);const payload=JSON.parse(r.stdout);
test('original Family Room initializes all five backgrounds with real shared resources and observed settings',async context=>{
 await runAlley(context,'active',true,async({world,heap,provider,libraries})=>{
  const family=await createNativeFamilyRoomResourcesFromPayload({payload,moduleRegistry:provider.moduleRegistry});
  world.getNativeFamilyRoomBackgroundStackBytes=(_actor,n)=>new Uint8Array(n).fill(0xa5);
  const query=(name,size)=>{const code=`import ctypes,json,sys
from ctypes import wintypes as w
a=ctypes.windll.advapi32;h=w.HKEY();opened=a.RegOpenKeyExA(w.HKEY(0x80000002),br'Software\\StudioMythos\\Petz 5\\4.00.00',0,0xf003f|0x200,ctypes.byref(h));data=(ctypes.c_ubyte*int(sys.argv[2]))();size=w.DWORD(len(data));status=a.RegQueryValueExA(h,sys.argv[1].encode('mbcs'),None,None,data,ctypes.byref(size)) if opened==0 else opened;closed=a.RegCloseKey(h) if opened==0 else None;print(json.dumps(dict(open=opened,status=status,closed=closed,size=size.value,bytes=list(data))))`;const r=spawnSync('.venv/Scripts/python.exe',['-c',code,name,String(size)],{encoding:'utf8'});assert.equal(r.status,0,r.stderr);return JSON.parse(r.stdout);};
  const open=query('',1);world.regOpenKeyExA=(_key,_path,_reserved,_access,out)=>{assert.deepEqual([_key,_path,_reserved,_access],[0x80000002,'Software\\StudioMythos\\Petz 5\\4.00.00',0,0xf003f]);if(open.open===0)out.field0=open;return open.open;};world.regQueryValueExA=(handle,name,_reserved,_type,out,size)=>{assert.equal(handle,open);const r=query(name,size[0]);if(r.status===0)out.set(r.bytes);size[0]=r.size;return r.status;};world.regCloseKey=handle=>{assert.equal(handle,open);return open.closed;};
  world.global6658d0=createNativeOptionStorage(world).initialize(heap.registerStaticStorage(new Uint8Array(0x3000)));
  const api=createNativeFamilyRoomBackground(world),library=libraries.clone(family.library);
  const actor=api.construct(world.allocateNativePetConstruction(0x3c9c),family.modules[0],'background');
  api.initializeFireBackground(actor,world.mapNativeLoadInfoId(1000),library);
  const verify=(actor,depth)=>{const s=actor.execution,strip=s.field3c24;assert.equal(s.field3692,209);assert.equal(strip.field110,1);assert.equal(strip.fieldc,1);assert.ok(strip.field148);assert.ok(strip.field148.field88>0);assert.equal(s.field3b6c,depth);assert.equal(heap.stackDiagnostics().frames,0);};
  verify(actor,-50000);
  const frames=createNativeFilmstripFrames(world),s=actor.execution,selected=frames.rectangle(s.field3c24,{},s.field3c24.field112),knob=frames.namedRectangle(s.field3c24,{},'KnobA'),dx=(s.field140-selected.field0)|0,dy=(s.field144-selected.field4)|0;
  s.flag3bcc=1;api.updateFireGeometry(actor,0);assert.equal(s.flag3bcc,0);assert.deepEqual([s.field3c60,s.field3c64,s.field3c68,s.field3c6c],[(knob.field0+dx)|0,(knob.field4+dy)|0,(knob.field8+dx)|0,(knob.fieldc+dy)|0]);assert.equal(heap.stackDiagnostics().frames,0);
  for(const [kind,size,name]of[['foreground',0x3c74,null],['weather',0x3c94,'Snow'],['weather',0x3c94,'Rain'],['fire',0x3c6c,null]]){
   const next=api.construct(world.allocateNativePetConstruction(size),family.modules[0],kind);
   if(kind==='weather')api.initializeOther(next,kind,world.mapNativeLoadInfoId(4000),name,1,library);else api.initializeOther(next,kind,world.mapNativeLoadInfoId(kind==='foreground'?1000:4000),library);
   verify(next,kind==='foreground'?-30000:-40000);
  }
  libraries.destroy(library,1);assert.equal(family.diagnostics().outstandingLoads,0);
 });
});
