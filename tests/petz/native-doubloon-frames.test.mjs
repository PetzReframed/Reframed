import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeFilmstripLoading,initializeNativeFilmstripCache} from '../../web/petz/native-filmstrip-loading.js';
import {createNativeFilmstripPlayback} from '../../web/petz/native-filmstrip-playback.js';
import {createNativeFilmstripFrames} from '../../web/petz/native-filmstrip-frames.js';
import {createNativeFamilyRoomToyConstruction} from '../../web/petz/native-family-room-toy-construction.js';
import {createNativeFamilyRoomToyInitialization} from '../../web/petz/native-family-room-toy-initialization.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY} from '../../web/petz/native-family-room-toy-resource-inventory.js';
import {createNativeToySceneMembership} from '../../web/petz/native-toy-scene-membership.js';
import {createNativeToyUpdateVirtuals} from '../../web/petz/native-toy-update-virtuals.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {createNativeAreaConstruction} from '../../web/petz/native-area-construction.js';
import {createNativePetUtilitySprites} from '../../web/petz/native-pet-utility-sprites.js';
import {bindNativeSpriteReferenceGlobals,constructNativeSpriteReference} from '../../web/petz/native-reference-link.js';
import {createNativeSharedWorldRouting} from '../../web/petz/native-shared-world-routing.js';
import {createNativeSouthSeasConstruction,NATIVE_SOUTH_SEAS_MODULE_SHA256} from '../../web/petz/native-south-seas-construction.js';
import {createNativeSouthSeasLifecycle} from '../../web/petz/native-south-seas-lifecycle.js';
import {authoredNativeFilmstripGroups} from './authored-native-filmstrip.js';

const names=['DoubloonA','DoubloonB','DoubloonC'];
const queued=film=>film.field114.field90-film.field114.field98;

function loadDoubloon(name,bytes){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),resource={};
 const shell={flag18:0,field38:'',field518:resource,field528:[],field52c:0,field51c:[],field520:0};
 const world={...heap.hostServices,getShlGlobals:()=>shell,getRawMemoryErrorState:()=>({}),updateInitGasGuage(){},
  getNativeFilmstripStackBytes:n=>new Uint8Array(n).fill(0xa5),findResource:()=>({bytes}),
  sizeofResource:(_m,r)=>r.bytes.length,loadResource:(_m,r)=>r,lockResource:r=>r.bytes,freeResource(){},
  nextRandom:()=>assert.fail('the missing resting group needs no random draw')};
 initializeNativeFilmstripCache(world,heap);
 const films=createNativeFilmstripLoading(world),film=films.construct(world.allocateNativePetConstruction(0x150),null);
 assert.equal(films.load(film,name+'.spr'),true);
 film.field112=0; // InitToyResources4eb900 writes frame 0 without a playback queue.
 const module=NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY.find(m=>m.container==='Toyz/'+name+'.toy');
 const actor=createNativeFamilyRoomToyConstruction(world).construct(world.allocateNativePetConstruction(0x3c74),module);
 actor.execution.field3c24=film;
 return {heap,world,shell,module,actor,film};
}

test('authored South Seas doubloons publish the last drop frame on their first room update',()=>{
 const frame=(left,top,width,height)=>({left,top,width,height});
 for(const [index,name] of names.entries()){
  const width=12+4*index,height=8+2*index;
  const bytes=authoredNativeFilmstripGroups([
   ['GrabbedA',[frame(-4,-9,8,18)]],
   ['DroppedA',[frame(-3,-6,6,12),frame(-9,3,width,height)]],
   ['DroppedB',[frame(-2,-3,4,6),frame(-1,0,2,4)]],
  ]);
  const {heap,world,shell,module,actor,film}=loadDoubloon(name,bytes);
  Object.assign(shell,{flag2d:1,flag2da:0,flag2db:0,flag2d0:0,field378:0,field4fc:3,
   field2ac:{left:10,top:20,right:730,bottom:570},field2b0:20,field2b4:730,field2b8:570,field278:2});
  const allocate=world.allocateNativePetConstruction,manager={field4:{fieldc:null},field34:[],field38:0,field4c:null,field50:0,field54:0};
  const draws=[100*(index+1),10*index],virtual=createNativeToyUpdateVirtuals(world);
  Object.assign(world,{global66a810:manager,global66a338:{},getShell:()=>shell,getScriptCallbackGlobals:()=>shell,
   getNativeApplicationGlobals:()=>({field24:null}),getNativeAreaConstructionScratch:()=>new Uint8Array(52),
   getNativeSouthSeasLifecycleStackBytes:(_area,size)=>new Uint8Array(size),
   resolveReferenceLinkHead:(a,offset)=>a.execution['field'+offset.toString(16)],
   readNativeHostOption(){},writeNativeHostOption(){},saveNativeAlpoHost4c18d0(){},removeNativeSceneActorGraphics(){},
   nextRandom(){assert.ok(draws.length,'only the two room placement draws are allowed');return draws.shift()*4;},
   dispatchNativeAlpoDrawPoint(_actor,_table,slot){assert.ok(slot===0x4c||slot===0x208);},
   loadNativeSouthSeasToy(type,path,selector){
    assert.deepEqual([type,selector],[2,0]);
    assert.equal(new TextDecoder().decode(path.subarray(0,-1)),'\\Resource\\Toyz\\'+name+'.toy');
    return actor;
   },
   invokeNativeStarterToyVirtual(coin,table,slot,...args){
    if(slot!==0x2d8)return createNativeFamilyRoomToyInitialization(world).invoke(coin,table,slot,...args);
    assert.equal(table.module,module);assert.deepEqual(args,[1,0]);
    createNativePetUtilitySprites(coin,world).register(coin);
   }});
  bindNativeSpriteReferenceGlobals(world,constructNativeSpriteReference({}),constructNativeSpriteReference({}));
  world.castNativeHost=createNativeSharedWorldRouting(world,heap).hostServices.castNativeHost;
  const area=createNativeSouthSeasConstruction(world).construct(allocate(0xcac),{container:'Area/South Seas.env',sha256:NATIVE_SOUTH_SEAS_MODULE_SHA256});
  const crib=createNativeAreaConstruction(world).constructCrib(allocate(0xaf4));
  crib.field32a.set(new TextEncoder().encode('Crib\0'));
  manager.field34=[{fieldc:area},{fieldc:crib}];manager.field38=2;
  manager.field4.fieldc=world.global66a820=area;
  const map=heap.registerStaticStorage(new Uint8Array(32)),horizon=heap.registerStaticStorage(new Uint8Array(12));
  new DataView(map.buffer).setInt32(0x14,250,true);new DataView(horizon.buffer).setInt32(4,400,true);
  heap.writePointer(map,0x18,horizon);area.fieldc28=map;

  const frames=createNativeFilmstripFrames(world),s=actor.execution;
  const bounds=()=>[s.field140,s.field144,s.field148,s.field14c];
  assert.equal(frames.find(film,'RestingA'),-1);
  assert.equal(createNativeSouthSeasLifecycle(world).makeThemedToy(area,'\\Resource\\Toyz\\'+name+'.toy'),actor);
  assert.equal(area.fieldc90.fieldc,actor);
  assert.equal(s.field3b64,area);
  const x=160+100*index,y=450+10*index;
  assert.deepEqual(bounds(),[x,y,x,y]);
  assert.equal(queued(film),1,'entry queues one flat frame');
  const update=()=>{s.flag3690=1;virtual(actor,s.field0,0x1f8);};
  update();
  assert.equal(film.field112,frames.find(film,'DroppedA')+1);
  const resting=[x-width/2,y-height/2,x+width/2,y+height/2];
  assert.deepEqual(bounds(),resting);
  assert.equal(queued(film),0);
  update();assert.deepEqual(bounds(),resting);
  assert.deepEqual(draws,[]);
  assert.equal(heap.stackDiagnostics().frames,0);
 }
});

const compareRetail=process.env.PETZ_VERIFY_RETAIL==='1';
let retailStrips;
async function comparisonStrips(){
 if(!compareRetail)return names.map((name,index)=>{
  const frame={left:-4-index,top:-3,width:9+index*2,height:7};
  return [name,authoredNativeFilmstripGroups([
   ['GrabbedA',[frame,frame]],['DroppedA',[frame,{...frame,top:-1,height:3}]],['DroppedB',[frame]],
  ])];
 });
 const {gameFilesAvailable,python}=await import('./game-files.mjs');
 if(retailStrips)return retailStrips;
 assert.ok(process.env.PETZ_GAME_DIR||gameFilesAvailable,'The retail comparison needs PETZ_GAME_DIR or the local asset tree');
 const script=`
import base64, json, os
from pathlib import Path
from server.petz.assets import PeFile
names = ['DoubloonA', 'DoubloonB', 'DoubloonC']
paths = ['Resource/Toyz/' + name + '.toy' for name in names]
if root := os.environ.get('PETZ_GAME_DIR'):
    files = [Path(root) / path for path in paths]
else:
    from tools.petz.assets.source import game_file
    game_file().source.warm(paths)
    files = [game_file(path) for path in paths]
print(json.dumps([[name, base64.b64encode(PeFile(file).get('SPR', f'SHEL_C{i}')).decode()]
                  for i, (name, file) in enumerate(zip(names, files), 1)]))
`;
 const result=spawnSync(python,['-c',script],{encoding:'utf8',timeout:30000});
 assert.equal(result.status,0,result.error?.message??result.stderr);
 retailStrips=JSON.parse(result.stdout).map(([name,encoded])=>[name,new Uint8Array(Buffer.from(encoded,'base64'))]);
 return retailStrips;
}

test('all three doubloons fall back to the flat frame only when the resting sequence is absent',async()=>{
 for(const[name,bytes]of await comparisonStrips()){
  const {heap,world,actor,film}=loadDoubloon(name,bytes);
  const frames=createNativeFilmstripFrames(world),playback=createNativeFilmstripPlayback(world);assert.equal(frames.find(film,'RestingA'),-1);assert.ok(frames.find(film,'GrabbedA')>=0);for(let i=0;i<film.field148.field88;i++){const sprite=film.field148.field84[i];for(let j=0;j<sprite.field1c;j++){const r=frames.rectangle(film,{},sprite.field14+j);assert.ok(r.field8>r.field0&&r.fieldc>r.field4);}}
  // Preserve evidence of the original failure: the absent group alone gives no bounds.
  playback.selectNamed(film,'RestingA');const rect={field0:650,field4:400,field8:650,fieldc:400},before={...rect};assert.equal(playback.step(film,rect),false);assert.deepEqual(rect,before);
  assert.equal(actor.execution.flag3666,1);createNativeToySceneMembership(world).removed(actor,null,null,null);
  assert.equal(film.field114.field90-film.field114.field98,1,'one flat frame, with no falling animation');
  assert.equal(playback.step(film,rect),true);const dropped=frames.find(film,'DroppedA');assert.equal(film.field112,dropped+frames.count(film,dropped)-1,'last frame of DroppedA');
  assert.ok(rect.field8>rect.field0&&rect.fieldc>rect.field4);assert.ok(rect.field0<=650&&rect.field8>=650&&rect.field4<=400&&rect.fieldc>=400,'coin is placed at the entry point');
  const resting={...rect};assert.equal(playback.step(film,rect),false);assert.deepEqual(rect,resting,'the resting coin stays still');
  // Production +1f8 consumes the same fallback and publishes the actor bounds.
  createNativeToySceneMembership(world).removed(actor,null,null,null);
  const state=actor.execution;[state.field140,state.field144,state.field148,state.field14c]=[650,400,650,400];state.flag3690=1;state.flag3665=0;
  createNativeToyUpdateVirtuals(world)(actor,state.field0,0x1f8);
  assert.deepEqual([state.field140,state.field144,state.field148,state.field14c],[resting.field0,resting.field4,resting.field8,resting.fieldc]);
  assert.equal(state.flag3690,0);
  // An explicitly requested animation remains intact rather than becoming a resting stand-in.
  createNativeToySceneMembership(world).removed(actor,null,null,'DroppedB');assert.equal(film.field114.field90-film.field114.field98,frames.count(film,frames.find(film,'DroppedB')));
  // A replacement asset with an authored RestingA must retain that full
  // sequence. Rename only this in-memory fixture's equally sized group label.
  const grabbed=frames.find(film,'GrabbedA'),authored=film.field148.field84.find(g=>g.field14===grabbed);
  authored.field10.set(new TextEncoder().encode('RestingA\0'));
  createNativeToySceneMembership(world).removed(actor,null,null,null);
  assert.equal(film.field114.field90-film.field114.field98,authored.field1c,'authored RestingA is preserved');
  assert.equal(film.field114.words[film.field114.field98],grabbed);
  assert.equal(heap.stackDiagnostics().frames,0);
 }
});

// Port fix (petz/world/bugs/original/held-doubloon-drawn-lying-flat.md): a host's gift and a pet's catch end with the holder's SetUsed (4a88f0), which leaves a
// pending holder; the next RunClicks takes it for a drop and calls the coin's RunClicksDropped (100011e0). While a
// holder still holds the coin (+3320) it keeps "GrabbedA": its two draws and the event stay, the strip is not
// changed. Let go (no +3320), it plays its dropped group as in the original.
test('a held doubloon keeps GrabbedA on a pending drop and selects its dropped group once released',async()=>{
 const [[,bytes]]=await comparisonStrips();
 for(const held of [true,false]){
  const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),draws=[4*50,4*10],events=[],strip=[];
  const world={...heap.hostServices,getShlGlobals:()=>({flag18:0,field38:'',field518:{},field528:[],field52c:0,field51c:[],field520:0}),getRawMemoryErrorState:()=>({}),updateInitGasGuage(){},getNativeFilmstripStackBytes:n=>new Uint8Array(n).fill(0xa5),findResource:()=>({bytes}),sizeofResource:(_m,r)=>r.bytes.length,loadResource:(_m,r)=>r,lockResource:r=>r.bytes,freeResource(){},
   nextRandom:()=>{assert.ok(draws.length,'two draws at most');return draws.shift();},notifyNativeToyPickup:(...args)=>events.push(args),resetNativeToyPickupFilmstrip:(_f,value)=>strip.push(['reset',value]),selectNativeToyPickupFilmstrip:(_f,name)=>strip.push(['select',name])};
  initializeNativeFilmstripCache(world,heap);const films=createNativeFilmstripLoading(world),film=films.construct(world.allocateNativePetConstruction(0x150),null);assert.equal(films.load(film,'DoubloonA.spr'),true);film.field112=0;
  const module=NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY.find(m=>m.container==='Toyz/DoubloonA.toy'),coin=createNativeFamilyRoomToyConstruction(world).construct(world.allocateNativePetConstruction(0x3c74),module),s=coin.execution;s.field3c24=film;
  createNativeFilmstripPlayback(world).selectNamed(film,'GrabbedA');const queued=[film.field114.field90,film.field114.field98];
  const bytesOf=heap.bytes(coin);new DataView(bytesOf.buffer,bytesOf.byteOffset,bytesOf.byteLength).setFloat64(0x3bd0,40,true); //at speed 30 or more the base sends event 5 and plays no sound
  const holder=createNativeActorStorage(heap,world.allocateNativePetConstruction(0x4be4),'pet');s.field3320=held?holder:null;
  createNativeToyUpdateVirtuals(world)(coin,s.field0,0x19c,0,0);
  assert.deepEqual(draws,[],'DroppedB was drawn (10% no, then 50% yes) in both cases');assert.equal(events.length,1);assert.equal(events[0][0],5);assert.equal(events[0][1],coin);
  if(held){assert.deepEqual(strip,[]);assert.deepEqual([film.field114.field90,film.field114.field98],queued,'still GrabbedA');}
  else assert.deepEqual(strip,[['reset',0],['select','DroppedB'],['select','RestingA']]);
 }
});
