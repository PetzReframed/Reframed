import test from 'node:test';import assert from 'node:assert/strict';import {spawnSync} from 'node:child_process';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeFamilyRoomToyConstruction,nativeFamilyRoomToyTables} from '../../web/petz/native-family-room-toy-construction.js';
import {createNativeFamilyRoomToyDestruction} from '../../web/petz/native-family-room-toy-destruction.js';
import {createNativeBalloon,nativeBalloonInterface} from '../../web/petz/native-balloon.js';
import {createNativeCircusPump,nativeCircusPumpInterface} from '../../web/petz/native-circus-pump.js';
import {createNativeCircusProps} from '../../web/petz/native-circus-props.js';
import {initializeNativeFilmstripCache} from '../../web/petz/native-filmstrip-loading.js';
import {createNativeFilmstripFrames} from '../../web/petz/native-filmstrip-frames.js';
import {createNativeFilmstripPlayback} from '../../web/petz/native-filmstrip-playback.js';
import {constructNativeSpriteReference,createNativeReferenceLink} from '../../web/petz/native-reference-link.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY as inventory} from '../../web/petz/native-family-room-toy-resource-inventory.js';
const circus={container:'Area/Circus.env',sha256:'3e38b03c3bc5c99e71a8027bbc93da3d1759b0eeafd5387427b52cfdcd632768'};
// Actual original SPR/RT_STRING, complete native actors/interfaces/playback and
// retirement. Scene admission, base physics and audio endpoints are isolated;
// this component fixture makes no public room or natural RNG-selection claim.
test('all original Balloon colors and actual Pump/dial films inflate, burst, detach and retire',{skip:!process.env.PETZ_GAME_DIR},context=>{
 const extracted=spawnSync('.venv/Scripts/python.exe',['-c',`import os,json,base64,hashlib
from pathlib import Path
from server.petz.assets import PeFile
root=Path(os.environ['PETZ_GAME_DIR'])/'Resource';out={}
for name in ['Area/Circus.env']+['Toyz/'+c+' Balloon.toy' for c in ['Red','Green','Blue']]:
 p=PeFile(root/name);out[name]={str(r.kind)+'/'+str(r.name):base64.b64encode(p.data[r.offset:r.offset+r.size]).decode() for r in p.resources if str(r.kind) in ['SPR','6']}
print(json.dumps(out))`],{encoding:'utf8',maxBuffer:16*1024*1024});assert.equal(extracted.status,0,extracted.stderr);const resources=Object.fromEntries(Object.entries(JSON.parse(extracted.stdout)).map(([name,rows])=>[name,Object.fromEntries(Object.entries(rows).map(([key,v])=>[key,new Uint8Array(Buffer.from(v,'base64'))]))]));
 for(const color of['Red','Green','Blue']){
  const module=inventory.find(x=>x.container===`Toyz/${color} Balloon.toy`);assert.ok(module,'Run with tests/petz/fixtures/circus-toy-candidates/loader.mjs');
  const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),shell={flag18:0,flag2d:1,field38:'',field368:0,field518:{},field528:[],field52c:0,field51c:[],field520:0,flag2da:1,flag2db:0,field2f8:5,field2fc:5},bounds={field0:0,field4:0,field8:0,fieldc:0},sounds=[],events=[];
  const world={...heap.hostServices,global663324:[circus],global66a094:null,global66a810:{field4c:null,field50:0},global66acf8:{},getShlGlobals:()=>shell,getRawMemoryErrorState:()=>({}),reportRawMemoryDiagnostic(){},updateInitGasGuage(){},getNativeFilmstripStackBytes:n=>new Uint8Array(n),getNativeCircusPropsStackBytes:(_a,n)=>new Uint8Array(n),getNativeCircusPumpStackBytes:(_a,n)=>new Uint8Array(n),getNativeBalloonStackBytes:(_a,n)=>new Uint8Array(n),getNativeStarterToyAssetsScratch:(_a,n)=>new Uint8Array(n),resolveReferenceLinkHead:(a,o)=>a.execution['field'+o.toString(16)],
   findResource:(m,name,type)=>{const n=typeof name==='string'?name:name instanceof Uint8Array?String.fromCharCode(...name).split('\0')[0]:String(name),rows=resources[m?.container??world.global663324[0].container],bytes=rows[`${String(type).toUpperCase()}/${n.toUpperCase()}`];return bytes?{bytes}:null;},sizeofResource:(_m,r)=>r.bytes.length,loadResource:(_m,r)=>r,lockResource:r=>r.bytes,freeResource(){},registerNativeCircusProp(){},moveNativeCircusPropHere(){},loadNativeStarterToySounds:(_a,p)=>sounds.push(String.fromCharCode(...p).split('\0')[0]),loadNativeStarterToyBanner(){},notifyNativeBalloonEvent:(...a)=>events.push(a),
   invokeNativeCircusPropVirtual(a,t,slot){if(slot===0x21c)return null;if(slot===0x28)return{field0:0,field4:0,field8:10,fieldc:10};assert.ok([0x38,0x1f8].includes(slot),slot.toString(16));}};
  world.global66a088=constructNativeSpriteReference({});world.global66a098=constructNativeSpriteReference({});initializeNativeFilmstripCache(world,heap);
  const props=createNativeCircusProps(world),pumpApi=createNativeCircusPump(world),pump=pumpApi.construct(world.allocateNativePetConstruction(0x3c84),circus),dials=['Dial01','Dial02'].map(name=>{const a=props.construct('prop',world.allocateNativePetConstruction(0x3c6c),circus);props.initArt(a,-49950,null,name+'.spr','Turn',{field0:5,field4:5});return a;});pumpApi.initialize(pump,null,{field0:294,field4:268},...dials);
  world.global663324[0]=module;const actor=createNativeFamilyRoomToyConstruction(world).construct(world.allocateNativePetConstruction(0x3c84),module),member=nativeBalloonInterface(actor),balloon=createNativeBalloon(world,(a,t,slot,...args)=>{if(slot===0x40){assert.deepEqual(args.slice(1),[413,152]);return args[0];}if(slot===0x2a8){events.push(['foley',...args]);return;}if(slot===0x6c){events.push(['delete',...args]);return;}assert.fail(slot.toString(16));});balloon.resources(actor);const film=actor.execution.field3c24,playback=createNativeFilmstripPlayback(world),frames=createNativeFilmstripFrames(world);assert.equal(actor.execution.field3c60,null);assert.equal(film.field112,0);assert.equal(sounds.length,1);assert.match(sounds[0],/Sounds_Blln_[RGB]1\.txt$/);
  const machine=nativeCircusPumpInterface(pump);balloon.attach(actor,{field0:413,field4:152},machine);pump.execution.field3c6c=member;assert.equal(member.field8,machine);assert.equal(member.field4,1);assert.equal(film.field114.words[0],frames.find(film,'RestingB'));
  // Pump input calls the actual Balloon interface; only sound/position platform
  // endpoints are delegated, so native InflateA completion decides readiness.
  world.invokeNativeCircusBalloonInterface=(m,t,slot,...a)=>balloon.interfaceInvoke(m,t,slot,...a);pumpApi.clicks(pump);assert.equal(member.field4,2);assert.equal(world.global66a098.fieldc,pump);createNativeReferenceLink(world).assign(world.global66a098,null);const inflateFrames=film.field114.field90;let ticks=0;while(member.field4===2){balloon.runUpdate(actor,()=>playback.step(film,bounds));assert.ok(++ticks<1000);}assert.equal(member.field4,3);assert.equal(actor.execution.flag3667,1);assert.ok(bounds.field8>bounds.field0&&bounds.fieldc>bounds.field4);
  pumpApi.clicks(pump);assert.equal(member.field4,5);assert.equal(pump.execution.field3c6c,null);assert.equal(pump.execution.field3c70,20);createNativeReferenceLink(world).assign(world.global66a098,null);while(film.field114.field90>film.field114.field98){balloon.runUpdate(actor,()=>playback.step(film,bounds));assert.ok(++ticks<2000);}assert.ok(events.some(x=>x[0]==='delete'&&x[1]===1));assert.ok(events.some(x=>x[0]===9));
  const strips=[film,pump.execution.field3c24,...dials.map(a=>a.execution.field3c24)].map(f=>f.field148);createNativeFamilyRoomToyDestruction(world).deleteActor(actor,1,nativeFamilyRoomToyTables(module).root);pumpApi.deleteActor(pump);for(const dial of dials)props.deleteActor(dial);for(const shared of strips){assert.equal(shared.field0,0);assert.equal(shared.field88,0);}assert.equal(heap.stackDiagnostics().frames,0);assert.throws(()=>heap.bytes(actor));assert.throws(()=>heap.bytes(pump));context.diagnostic(JSON.stringify({color,inflateFrames,ticks,bounds,heap:heap.diagnostics()}));
 }
});
