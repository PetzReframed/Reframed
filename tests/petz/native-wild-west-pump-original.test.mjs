import {nativeWildWestAreaTables} from '../../web/petz/native-wild-west-area-construction.js';
import test from 'node:test';import assert from 'node:assert/strict';import {spawnSync} from 'node:child_process';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {initializeNativeFilmstripCache,getNativeFilmstripCache} from '../../web/petz/native-filmstrip-loading.js';
import {createNativeFilmstripCacheDestruction} from '../../web/petz/native-filmstrip-cache-destruction.js';
import {createNativeFilmstripFrames} from '../../web/petz/native-filmstrip-frames.js';
import {createNativeFilmstripPlayback} from '../../web/petz/native-filmstrip-playback.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeWorldSceneOrder} from '../../web/petz/native-world-scene-order.js';
import {NATIVE_AREA_TABLES} from '../../web/petz/native-area-construction.js';
import {createNativeWildWestPump} from '../../web/petz/native-wild-west-pump.js';
const module={container:'Area/Wild West.env',sha256:'8b32f3148700a9857a1351760fe33fa1d34d44b1f9f3ec67a3bfc225bac2018c'};
// Full four-owner assembly and real films. Alpo admission, mouse transport and
// audio are isolated endpoints; no browser entry or naturally drinking pet claim.
test('original Wild West Pump constructs all four films, links owners, refills and lowers the Trough, then retires everything',{skip:!process.env.PETZ_GAME_DIR},context=>{
 const r=spawnSync('.venv/Scripts/python.exe',['-c',"import os,json,base64,hashlib;from pathlib import Path;from server.petz.assets import PeFile;p=Path(os.environ['PETZ_GAME_DIR'])/'Resource/Area/Wild West.env';pe=PeFile(p);print(json.dumps({'sha':hashlib.sha256(p.read_bytes()).hexdigest(),'rows':{n:base64.b64encode(pe.get('SPR',n)).decode() for n in ['PUMP_X1','PMPH_X1','TRGH_X1','PUMP_X2']}}))"],{encoding:'utf8',maxBuffer:16*1024*1024});assert.equal(r.status,0,r.stderr);const input=JSON.parse(r.stdout);assert.equal(input.sha,module.sha256);const resources=Object.fromEntries(Object.entries(input.rows).map(([k,v])=>[k,new Uint8Array(Buffer.from(v,'base64'))]));
 const h=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),shell={flag18:0,flag2d:1,field38:'',field368:1,field518:{},field528:[],field52c:0,field51c:[],field520:0},saved=[],sounds=[],events=[],draws=[1,2],bounds=new Map();let id=1000;
 const world={...h.hostServices,global66a094:null,global66a810:{field4c:null,field50:0},global66a088:{fieldc:null},global66a098:{fieldc:null},global66acf8:{},getShlGlobals:()=>shell,getRawMemoryErrorState:()=>({}),reportRawMemoryDiagnostic(){},updateInitGasGuage(){},getNativeFilmstripStackBytes:n=>new Uint8Array(n).fill(0xa5),getNativeWildWestPropsStackBytes:(_a,n)=>new Uint8Array(n).fill(0xa5),getNativeWildWestPumpStackBytes:(_a,n)=>new Uint8Array(n).fill(0xa5),mapNativeLoadInfoId:()=>++id,nextUnixTime:()=>1000,nextRandom:()=>{assert.ok(draws.length);return draws.shift()*4;},
  findResource:(_m,name)=>{const key=(typeof name==='string'?name:String.fromCharCode(...name).split('\0')[0]).toUpperCase();assert.ok(resources[key],key);return{bytes:resources[key]};},sizeofResource:(_m,r)=>r.bytes.length,loadResource:(_m,r)=>r,lockResource:r=>r.bytes,freeResource(){},registerNativeWildWestProp(){},moveNativeWildWestPropHere(){},loadNativeWildWestPumpSounds:(_a,name)=>sounds.push(name),readNativeWildWestTroughOption:()=>false,writeNativeWildWestTroughOption:(key,bytes)=>saved.push(new Uint8Array(bytes)),notifyNativeWildWestPumpEvent:n=>events.push(n)};
 initializeNativeFilmstripCache(world,h);const api=createNativeWildWestPump(world),pump=api.construct('pump',world.allocateNativePetConstruction(0x3c84),module),frames=createNativeFilmstripFrames(world),play=createNativeFilmstripPlayback(world);
 world.invokeNativeWildWestPumpVirtual=(a,t,slot,...args)=>{if(slot===0)return api.deleteActor(a,args[0],t);if(slot===0x1f4){a.execution.field3694=args[0].field0;h.bytes(a,0x3696,256).fill(0);return;}if(slot===0x1f8)return;if(slot===0x2d8)return api.properties(a,...args);if(slot===0x2c){const r=['field0','field4','field8','fieldc'].map(k=>args[0][k]);bounds.set(h.token(a),r);[a.execution.field140,a.execution.field144,a.execution.field148,a.execution.field14c]=r;return;}if(slot===0x38){const r=frames.rectangle(a.execution.field3c24,{},0);[a.execution.field140,a.execution.field144,a.execution.field148,a.execution.field14c]=[r.field0,r.field4,r.field8,r.fieldc];return args[0];}if(slot===0x2a4)return args[0];throw Error('Unexpected component virtual '+slot.toString(16));};
 api.initialize('pump',pump,1000,null);const s=pump.execution,handle=s.field3c60,trough=s.field3c64,water=s.field3c68,actors=[pump,handle,trough,water];assert.equal(actors.length,4);assert.equal(h.token(handle.execution.field3b7c.fieldc),h.token(pump));assert.equal(h.token(trough.execution.field3b7c.fieldc),h.token(handle));assert.equal(h.token(water.execution.field3b7c.fieldc),h.token(trough));for(const a of actors){assert.equal(a.execution.field3c24.field114.field90,1);}
 context.diagnostic(JSON.stringify(actors.map(a=>({kind:a.execution.field0.rva,groups:a.execution.field3c24.field148.field88,bounds:bounds.get(h.token(a))}))));assert.equal(sounds.length,2);assert.ok(frames.find(handle.execution.field3c24,'waterpumpanim')>=0);assert.ok(frames.find(water.execution.field3c24,'Pumped')>=0);
 // The original root used -50000 as well. With the walkable pump footprint,
 // normal ground depth must let the assembly cover a pet behind it, while
 // nearer, held and on-ledge pets remain in front. Exercise the real sorter
 // and the initialized relative-reference chain, not a copied comparator.
 const alloc=n=>{const b=world.allocateNativePetConstruction(n);h.bytes(b).fill(0);return b;};
 const sceneRaw=alloc(0xcb0),sv=createNativeHeapRecordViews(h,sceneRaw);sv.pointers.add(0);sv.pointers.add(0x110);const scene=h.resolvePointer(h.token(sv.record(0,0xcb0)));
 scene.field0=NATIVE_AREA_TABLES.root;scene.flag8=1;
 const rootBounds=bounds.get(h.token(pump)),base=rootBounds[3],pets=[];
 for(const [bottom,depth]of[[base-80,50],[base+80,50],[base-120,20000],[base-120,20000]]){
  const pet=createNativeActorStorage(h,alloc(0x4be4),'pet'),q=pet.execution;q.field0=Object.freeze({address:0x5b7e28});
  Object.assign(q,{field140:rootBounds[0],field144:bottom-100,field148:rootBounds[2],field14c:bottom,field3b6c:depth,field3c10:1,flag3b78:1});pets.push(pet);
 }
 const hostEnabled=actors.map(a=>a.execution.field3430.flag8);for(const a of actors)a.execution.field3430.flag8=0;
 const originalHosts=actors.map(a=>a.execution.field3b64),originalModes=actors.map(a=>a.execution.field3c10);
 for(const a of actors){a.execution.flag3b78=1;assert.equal(a.execution.field3c10,1);assert.equal(a.execution.field14c+a.execution.field3b6c,base);}
 const all=[...actors,...pets];scene.field110=alloc(all.length*4);scene.field114=scene.field118=all.length;
 all.forEach((a,i)=>{h.writePointer(scene.field110,i*4,a);a.execution.field3b64=scene;});
 world.global66a820=scene;world.getNativeWorldSceneOrderScratch=n=>new Uint8Array(n);
 const beforeSort=h.diagnostics();createNativeWorldSceneOrder(world).sort(scene,1);
 assert.deepEqual(h.pointerWords(scene.field110).slice(0,all.length).map(a=>h.token(a)),[pets[0],...actors,...pets.slice(1)].map(a=>h.token(a)),'behind pet is occluded by the whole assembly; front/held/ledge pets draw after it');
 assert.deepEqual(h.diagnostics(),beforeSort);assert.equal(h.stackDiagnostics().frames,0);
 // Moving through an overlapping foreground silhouette does not set native
 // sort-dirty. The pump's normal phase8 must request depth comparison so a
 // walking pet can cross behind it, then return to the foreground.
 const crossingSorter=createNativeWorldSceneOrder(world),crossingIndex=a=>h.pointerWords(scene.field110).slice(0,all.length).map(p=>h.token(p)).indexOf(h.token(a));
 Object.assign(pets[0].execution,{field140:110,field148:220,field144:650,field14c:750});crossingSorter.sort(scene,1);
 assert.ok(crossingIndex(pets[0])>crossingIndex(water));
 for(const [top,bottom,behind]of [[340,456,true],[650,750,false]]){
  pets[0].execution.field144=top;pets[0].execution.field14c=bottom;
  for(const [a,kind]of actors.map((a,i)=>[a,['westpump','westhandle','westtrough','westwater'][i]]))api.hostUpdate(a,function*(){},kind);
  crossingSorter.sort(scene,0);
  assert.equal(crossingIndex(pets[0])<crossingIndex(pump),behind,'normal phase8 refreshes overlapping pump/pet depth order');
 }
 // Autonomous State47 can retain a before-Case relationship on this area
 // ledge. Both supported pets must be visible above the assembly, but ordinary
 // walkers and pets on another ledge keep the native depth/relative result.
 const areaTables=nativeWildWestAreaTables(module),ledgeRaw=alloc(48),otherRaw=alloc(48),lv=createNativeHeapRecordViews(h,ledgeRaw),ov=createNativeHeapRecordViews(h,otherRaw);
 lv.pointers.add(0);ov.pointers.add(0);const ledge=h.resolvePointer(h.token(lv.record(0,48))),other=h.resolvePointer(h.token(ov.record(0,48)));ledge.field0=other.field0=areaTables.ledge;
 for(const offset of[0x658,0xc88])sv.pointers.add(offset);
 scene.field0=areaTables.root;scene.fieldc88=pump;scene.field658=alloc(4);h.writePointer(scene.field658,0,ledge);scene.field65c=1;
 pets.forEach((pet,i)=>Object.assign(pet.execution,{field140:100,field144:300,field148:250,field14c:400,field3b6c:50,field3d04:i===0?47:i===1?48:i===3?49:4,field4968:i===3?other:ledge,flag3b78:1}));
 // The ordinary pet is the native relative-order target in this fixture;
 // mode0 is exactly the before-Case relationship left by State47 cue1.
 pets[0].execution.field3b88=pets[2];pets[0].execution.field3b8c=0;
 const sorter=createNativeWorldSceneOrder(world),tokens=()=>h.pointerWords(scene.field110).slice(0,all.length).map(a=>h.token(a));
 const index=a=>tokens().indexOf(h.token(a));
 sorter.sort(scene,1);
 assert.ok(index(pets[0])>index(water));assert.ok(index(pets[1])>index(pets[0]),'multiple supported pets retain their order');
 assert.ok(index(pets[2])<index(pump));assert.ok(index(pets[3])<index(pump),'same table on another unregistered ledge does not qualify');
 assert.equal(pets[0].execution.field3b88,pets[2]);assert.equal(pets[0].execution.field3b8c,0,'native relationship is untouched');
 assert.equal(pets[0].execution.flag3b78,1);assert.equal(pets[1].execution.flag3b78,1);
 // No geometry change and no forced sort: dirty marking restores ordinary
 // order on the first tick after leaving support, even for overlapping bounds.
 pets[0].execution.field3d04=pets[1].execution.field3d04=4;sorter.sort(scene,0);
 assert.ok(index(pets[0])<index(pump));assert.ok(index(pets[1])<index(pump));assert.equal(pets[0].execution.flag3b78,0);
 pets[0].execution.field3d04=49;sorter.sort(scene,1);assert.ok(index(pets[0])>index(water));
 scene.field0=NATIVE_AREA_TABLES.root;sorter.sort(scene,0);assert.ok(index(pets[0])<index(pump),'another scene resumes native order immediately');
 world.freeNativePetConstruction(scene.field658);world.freeNativePetConstruction(ledgeRaw);world.freeNativePetConstruction(otherRaw);

 actors.forEach((a,i)=>{a.execution.field3430.flag8=hostEnabled[i];a.execution.field3b64=originalHosts[i];a.execution.field3c10=originalModes[i];});
 for(const pet of pets)world.freeNativePetConstruction(h.owner(pet));world.freeNativePetConstruction(scene.field110);world.freeNativePetConstruction(sceneRaw);
 delete world.global66a820;
 // Complete the first queued frame normally before the three native strokes.
 for(const a of actors)while(a.execution.field3c24.field114.field98<a.execution.field3c24.field114.field90)play.step(a.execution.field3c24,{});
 for(let i=0;i<3;i++)api.pump(pump);assert.equal(trough.execution.field3c68,2);assert.equal(events.length,3);
 let steps=0;for(const a of[trough,water])while(a.execution.field3c24.field114.field98<a.execution.field3c24.field114.field90){assert.ok(steps++<1000);play.step(a.execution.field3c24,{});}
 const member=trough.execution.field3c60;assert.equal(api.drinkable(member,member.field0,4),1);api.drinkable(member,member.field0,0,null);assert.equal(trough.execution.flag3c70,1);assert.equal(trough.execution.field3c68,2);assert.equal(trough.execution.field3c24.field114.words[0],frames.find(trough.execution.field3c24,'LowerB'));
 api.deleteActor(pump);assert.equal(saved.length,1);assert.equal(new DataView(saved[0].buffer).getInt32(0,true),2);for(const a of actors)assert.throws(()=>h.bytes(a),/freed|live|allocation/i);const cache=getNativeFilmstripCache(world);assert.equal(cache.field4,4);for(let i=0;i<4;i++){assert.equal(cache.field0[i].field0,0);assert.equal(cache.field0[i].field88,0);}world.getNativeFilmstripCacheDestructionStackBytes=n=>new Uint8Array(n);createNativeFilmstripCacheDestruction(world).destroy(cache);assert.deepEqual(h.stackDiagnostics(),{frames:0,bytes:0});assert.deepEqual(h.diagnostics(),{heapAllocations:0,globalAllocations:0,globalLocks:0,allocatedBytes:0});
});
