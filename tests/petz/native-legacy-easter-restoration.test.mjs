import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {createNativeFilmstripLoading,initializeNativeFilmstripCache} from '../../web/petz/native-filmstrip-loading.js';
import {createNativeFilmstripPlayback} from '../../web/petz/native-filmstrip-playback.js';
import {createNativeToyUpdateVirtuals} from '../../web/petz/native-toy-update-virtuals.js';
import {nativeFamilyRoomToyTables} from '../../web/petz/native-family-room-toy-construction.js';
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
 assert.equal(loading.load(film,'EBASKET_X1.spr'),true);film.field112=0;
 const actor=createNativeActorStorage(heap,world.allocateNativePetConstruction(0x4000),'alpo');
 actor.execution.field3c24=film;actor.execution.flag3666=1;actor.execution.field3ad8=-1;
 actor.execution.field0=nativeFamilyRoomToyTables(D.basket).root;
 return{heap,world,actor,film,events};
}

import {createNativeHostSavedObjects} from '../../web/petz/native-host-saved-objects.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeAlpoDrawPoint} from '../../web/petz/native-alpo-draw-point.js';
import {createNativeLegacyEasterBasket} from '../../web/petz/native-legacy-easter-basket.js';
import {createNativeToyUse} from '../../web/petz/native-toy-use.js';
import {createNativeFilmstripFrames} from '../../web/petz/native-filmstrip-frames.js';
// This selected component composes actual HostLoad/rectangle restoration/playback.
// Resource loading starts at the original main frame0; actual Basket HostStuff
// and ToyUse run, with selected egg construction/admission and notification
// boundaries. This is not a complete world factory or nested-egg restore test.
function restore(saved){
 const f=fixture(),h=f.heap,world=f.world,raw=h.registerStaticStorage(new Uint8Array(0x120)),views=createNativeHeapRecordViews(h,raw),host=views.record(0,0x120),row=new Uint8Array(0x2b4),d=new DataView(row.buffer),s=f.actor.execution;
 host.flag8=1;Object.defineProperty(host,'field9',{value:h.bytes(raw,9,256)});host.field9.set(new TextEncoder().encode('Room\0'));
 row.set(new TextEncoder().encode('\\Resource\\Toyz\\Easter Basket.toy\0'));row.set(new TextEncoder().encode('Easter Basket\0'),0x104);d.setInt16(0x20c,123,true);saved.forEach((v,i)=>d.setInt32(0x210+i*4,v,true));for(let i=0;i<37;i++)d.setInt32(0x220+i*4,-1,true);
 world.getNativeHostLoadStackBytes=n=>new Uint8Array(n);world.readNativeHostOption=(_h,_k,c)=>{c.field0=1;return true;};world.readNativeHostSavedOption=(_h,_k,p)=>{h.bytes(p).set(row);return true;};
 world.loadNativeHostToyDownload=()=>f.actor;world.castNativeHostToyDownload=a=>a;world.ensureNativeHostLoadedAlpoId=()=>{};world.loadNativeHostNestedObjects=()=>{};
 world.dispatchNativeAlpoDrawPoint=()=>{};new DataView(h.bytes(f.actor).buffer,h.bytes(f.actor).byteOffset).setFloat64(0x3bd0,30,true);
 const egg={execution:{field0:{}}};world.getNativeEasterBasketStackBytes=(_a,n)=>new Uint8Array(n);world.initializeNativeEasterBasketHost=()=>{};world.loadNativeEasterEgg=()=>egg;world.invokeNativeEasterBasketHost=()=>{};world.getShlGlobals=()=>({...shellStub,field2b8:768});
 const shellStub={};const basketDispatch=(a,t,slot,...args)=>{if(a===egg){assert.equal(slot,0x2d8);return;}if(slot===0x28)return {field0:s.field140,field4:s.field144,field8:s.field148,fieldc:s.field14c};if(slot===0x274)return createNativeToyUse(world,(_a,_t,sub,...v)=>{if(sub===0x2a8)return;assert.equal(sub,0x220);s.field3c48=v[1];}).use(a,...args);throw Error('Unexpected Basket virtual '+slot);};
 world.invokeNativeHostLoadToyVirtual=(a,t,slot,...args)=>{if(slot===0x2c)return createNativeAlpoDrawPoint(a,world).setDrawRect(args[0]);if(slot===0x190){s['field'+(0x3ac4+4*args[0]).toString(16)]=args[1];return;}assert.equal(slot,0x2d8);assert.equal(args[0],0);assert.equal(f.film.field112,0);createNativeLegacyEasterBasket(world,basketDispatch).hostStuff(a);assert.equal(s.field3c48,a);assert.equal(f.film.field112,0);assert.equal(f.film.field114.field90,0);};
 world.invokeNativeHostLoadParentVirtual=()=>{const rect={field0:s.field140,field4:s.field144,field8:s.field148,fieldc:s.field14c};assert.equal(createNativeFilmstripPlayback(world).step(f.film,rect),false);assert.deepEqual([rect.field0,rect.field4,rect.field8,rect.fieldc],saved);};
 createNativeHostSavedObjects(world).load(host);
 // Actual deferred self-release follows Host admission; unlike ordinary release it preserves origin.
 createNativeToyUpdateVirtuals(world)(f.actor,s.field0,0x19c,null,null);
 const bounds={field0:s.field140,field4:s.field144,field8:s.field148,fieldc:s.field14c},play=createNativeFilmstripPlayback(world);let steps=0;while(play.step(f.film,bounds)){assert.ok(++steps<40);}
 assert.equal(h.stackDiagnostics().frames,0);return{saved,restored:[bounds.field0,bounds.field4,bounds.field8,bounds.fieldc],frame:f.film.field112,resting:createNativeFilmstripFrames(world).find(f.film,'RestingA'),steps};
}
test('resting Easter Basket saved rectangle survives native HostLoad and original film transition',()=>{let saved=[415,430,594,555];for(let cycle=0;cycle<2;cycle++){const result=restore(saved);console.log(JSON.stringify({cycle,...result}));assert.deepEqual(result.restored,saved);saved=result.restored;}});

test('restore basis changes only current frame, preserving the live queued refill and origin flag',()=>{const f=fixture(),play=createNativeFilmstripPlayback(f.world);play.reset(f.film,1);play.selectNamed(f.film,'DroppedA');play.selectNamed(f.film,'RestingA');const stack=f.film.field114,before={words:stack.words.slice(),count:stack.field90,read:stack.field98,origin:f.film.field118};f.world.nextRandom=()=>assert.fail('restore must not draw RNG');createNativeLegacyEasterBasket(f.world).restoreRestingFrame(f.actor);assert.equal(f.film.field112,createNativeFilmstripFrames(f.world).find(f.film,'RestingA'));assert.deepEqual({words:stack.words.slice(),count:stack.field90,read:stack.field98,origin:f.film.field118},before);});
