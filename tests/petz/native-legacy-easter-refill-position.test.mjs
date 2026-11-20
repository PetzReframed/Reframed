import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {createNativeFilmstripLoading,initializeNativeFilmstripCache} from '../../web/petz/native-filmstrip-loading.js';
import {createNativeFilmstripPlayback} from '../../web/petz/native-filmstrip-playback.js';
import {createNativeToyPickup} from '../../web/petz/native-toy-pickup.js';
import {createNativeToyUpdateVirtuals} from '../../web/petz/native-toy-update-virtuals.js';
import {nativeFamilyRoomToyTables} from '../../web/petz/native-family-room-toy-construction.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY as inventory} from '../../web/petz/native-family-room-toy-resource-inventory.js';
import {NATIVE_LEGACY_EASTER as D} from '../../web/petz/native-legacy-easter-tables.js';
// Decode the preserved original resource; no generated SPR fixture is checked in.
const root=fileURLToPath(new URL('../../',import.meta.url));
const decoded=spawnSync(join(root,'.venv',process.platform==='win32'?'Scripts/python.exe':'bin/python'),['-c',`
from pathlib import Path
import base64, hashlib
from server.petz.assets import PeFile
from tools.petz.assets.source import game_file
from server.petz.legacy_filmstrip import legacy_filmstrip_sprite
path=game_file('Resource/Toyz/Easter Basket.toy')
assert hashlib.sha256(path.read_bytes()).hexdigest()=='00d9a19cbb441e49e642c6868f09e58de2c9b3f47866eeafb3d83509ac92f639'
pe=PeFile(path)
print(base64.b64encode(legacy_filmstrip_sprite(pe.get('FLH','EBASKET_X1'),pe.get('FLM','EBASKET_X1'))).decode())
`],{cwd:root,encoding:'utf8',timeout:30000,windowsHide:true});
assert.equal(decoded.status,0,decoded.stderr||String(decoded.error));
const originalSprite=new Uint8Array(Buffer.from(decoded.stdout.trim(),'base64'));

function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),module={},events=[];
 const shell={flag18:0,field38:'',field518:module,field528:[],field52c:0,field51c:[],field520:0};
 const world={...heap.hostServices,getShlGlobals:()=>shell,getRawMemoryErrorState:()=>({code:0,parameter:'',previousCode:0}),updateInitGasGuage(){},getNativeFilmstripStackBytes:n=>new Uint8Array(n),findResource:()=>({bytes:originalSprite}),sizeofResource:(_,r)=>r.bytes.length,loadResource:(_,r)=>r,lockResource:r=>r.bytes,freeResource(){},notifyNativeToyPickup:(...args)=>events.push(['notify',...args])};
 initializeNativeFilmstripCache(world,heap);const loading=createNativeFilmstripLoading(world),film=loading.construct(world.allocateNativePetConstruction(0x150),null);
 assert.equal(loading.load(film,'EBASKET_X1.spr'),true);film.field112=25;
 const actor=createNativeActorStorage(heap,world.allocateNativePetConstruction(0x4000),'alpo');
 actor.execution.field3c24=film;actor.execution.flag3666=1;actor.execution.field3ad8=-1;
 const bounds={field0:214,field4:310,field8:393,fieldc:435},play=createNativeFilmstripPlayback(world);
 function finish(){let count=0;while(play.step(film,bounds))assert.ok(++count<40);assert.equal(count,16);assert.equal(film.field112,25);return {...bounds};}
 return{heap,world,actor,film,events,finish};
}
test('ordinary release keeps native centre-preserving animation and notification order',()=>{
 const f=fixture();createNativeToyPickup(f.world,(_a,_t,slot,...args)=>{f.events.push([slot,...args]);return slot===0x18c?-1:undefined;}).release(f.actor,null,null);
 assert.deepEqual(f.finish(),{field0:214,field4:319,field8:393,fieldc:444});
 assert.deepEqual(f.events.map(x=>x[0]),[0x2a8,'notify',0x18c]);assert.equal(f.events[1][1],3);
});
test('origin-preserving release retains the full original drop sequence and events without cumulative descent',()=>{
 const f=fixture();const release=()=>createNativeToyPickup(f.world,(_a,_t,slot,...args)=>{f.events.push([slot,...args]);return slot===0x18c?-1:undefined;}).release(f.actor,null,null,true);
 for(let i=0;i<3;i++){release();assert.deepEqual(f.finish(),{field0:214,field4:310,field8:393,fieldc:435});}
 assert.deepEqual(f.events.map(x=>x[0]),Array(3).fill([0x2a8,'notify',0x18c]).flat());
});
test('actual release router reserves origin preservation for Basket self-refill, not cursor/pet or other toys',()=>{
 for(const [kind,source,preserve] of [['basket','self',true],['basket','cursor',false],['basket','pet',false],['menorah','self',false]]){
  const f=fixture(),table=nativeFamilyRoomToyTables(kind==='basket'?D.basket:inventory.find(x=>x.container==='Toyz/Menorah.toy')).root;f.actor.execution.field0=table;
  // A fast drop takes the real base notification path without loading global audio resources.
  const bytes=f.heap.bytes(f.actor);new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength).setFloat64(0x3bd0,30,true);
  f.actor.execution.field3c48=source==='self'?f.actor:{source};
  if(source==='self')assert.equal(f.actor.execution.field3c48,f.actor,'native pointer read resolves the canonical actor');
  createNativeToyUpdateVirtuals(f.world)(f.actor,table,0x19c,null,null);
  assert.deepEqual(f.finish(),{field0:214,field4:preserve?310:319,field8:393,fieldc:preserve?435:444},kind+' '+source);
  assert.equal(f.events.length,1);assert.equal(f.events[0][1],5);
 }
});
