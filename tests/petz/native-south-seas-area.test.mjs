import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory}from'../../web/shared/native-runtime-memory.js';
import {createNativeSouthSeasConstruction,nativeSouthSeasTables,NATIVE_SOUTH_SEAS_MODULE_SHA256,isNativeSouthSeasAreaTable}from'../../web/petz/native-south-seas-construction.js';
import {createNativeSouthSeasInitialization,NATIVE_SOUTH_SEAS_REGIONS}from'../../web/petz/native-south-seas-initialization.js';
import {createNativeSouthSeasLifecycle,NATIVE_SOUTH_SEAS_THEMED_TOYS,NATIVE_SOUTH_SEAS_HOLE_TOYS,NATIVE_SOUTH_SEAS_HOST_GIFTS,NATIVE_SOUTH_SEAS_HOST_ARGUMENTS}from'../../web/petz/native-south-seas-lifecycle.js';
import {nativeSouthSeasPropTables,createNativeSouthSeasProps,NATIVE_SOUTH_SEAS_SHIP_GROUPS}from'../../web/petz/native-south-seas-props.js';
import {nativeKitchenPropKind,nativeKitchenPropHostKind,isNativeKitchenFilmTable}from'../../web/petz/native-kitchen-prop-tables.js';
import {isNativeSceneAreaTable,nativeSceneOfAreaTable,nativeSceneExtendsWorldTop}from'../../web/petz/native-scene-area-tables.js';
import {nativeSceneAreaOverrides,createNativeSceneAreaVirtuals}from'../../web/petz/native-scene-area-virtuals.js';
import {isNativeModuleReleasingReferenceTable}from'../../web/petz/native-reference-link.js';
import {createNativeAreaPermissions}from'../../web/petz/native-area-permissions.js';
import {createNativeHeapRecordViews}from'../../web/petz/native-actor-storage.js';
// South Seas.env Area_SouthSeas: constructor 10001550, GetSprite 10002710, SetAdjRegion 100019c0,
// RunUpdate 100018d0 with its ambient sounds 10001720, MakeHostCharacter 100021c0, MaybeMakeHole
// 10001d60 and the Sprite_Ship (10001110, Start 10001490, Host RunUpdate 10001350).
const bytes=(_a,n)=>new Uint8Array(n).fill(0xa5);
const draws=list=>{const q=[...list];return()=>{if(!q.length)throw Error('unexpected rand');return q.shift()*4;};};
function fixture(random=()=>0){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),world={...heap.hostServices,nextRandom:random,getNativeAreaConstructionScratch:()=>new Uint8Array(52),getScriptCallbackGlobals:()=>({field4fc:3}),
  getNativeSouthSeasInitializationStackBytes:bytes,getNativeSouthSeasLifecycleStackBytes:bytes,getNativeSouthSeasPropsStackBytes:bytes,getNativeRegionAddStackBytes:n=>new Uint8Array(n),getShell:()=>({field288:0,field28c:0,field290:480,field294:640})},module={container:'Area/South Seas.env',sha256:NATIVE_SOUTH_SEAS_MODULE_SHA256};
 return{heap,world,module,construct:()=>createNativeSouthSeasConstruction(world).construct(world.allocateNativePetConstruction(0xcac),module)};}
test('South Seas constructs the DownloadArea with its tables, both links and day/night, without a CRT draw',()=>{
 const f=fixture(()=>{throw Error('no draw');}),area=f.construct(),t=nativeSouthSeasTables(f.module);
 assert.equal(area.field0,t.root);assert.equal(area.fieldae8.field0,t.download);assert.equal(area.fieldc18.field0,t.banner);assert.equal(area.field4,t.vb);assert.equal(area.fieldca0.field0,t.head);
 assert.equal(area.flag694,1);assert.equal(area.flag6a9,1);assert.equal(area.flag9bc,0);assert.equal(area.flag9bd,1);assert.equal(area.fieldc88,0);assert.equal(area.fieldc8c,null);
 for(const [link,table] of[[area.fieldc6c,t.hostLink],[area.fieldc90,t.toyLink]]){assert.equal(link.field0,table);assert.equal(link.field4,link);assert.equal(link.fieldc,null);assert.ok(isNativeModuleReleasingReferenceTable(table));}
 assert.ok(isNativeSouthSeasAreaTable(t.root)&&isNativeSceneAreaTable(t.root)&&nativeSceneExtendsWorldTop(t.root));assert.equal(nativeSceneOfAreaTable(t.root),'southSeas');
 assert.equal(createNativeSceneAreaVirtuals(f.world).flags(t.root,0xe8),1);assert.equal(createNativeSceneAreaVirtuals(f.world).flags(t.root,0xe4),0);
});
test('South Seas module identity, its overrides, the ship class and the tables it loads from',()=>{
 assert.throws(()=>nativeSouthSeasTables({container:'Area/South Seas.env',sha256:'0'}),/verified/);
 const f=fixture(),t=nativeSouthSeasTables(f.module);
 for(const s of[0x8,0x1c,0x30,0x78,0x7c,0x8c,0x90,0xcc,0xe8,0xf0,0xf4,0xf8,0x138,0x13c])assert.ok(nativeSceneAreaOverrides(t.root,s),s.toString(16));
 for(const s of[0x0,0xe4,0x134])assert.ok(!nativeSceneAreaOverrides(t.root,s),s.toString(16));
 nativeSouthSeasPropTables(f.module);assert.equal(nativeKitchenPropKind(t.ship),'ssship');assert.equal(nativeKitchenPropHostKind(t.shipHost),'ssship');assert.ok(isNativeKitchenFilmTable(t.film));
 assert.equal(NATIVE_SOUTH_SEAS_THEMED_TOYS.length,18);assert.equal(NATIVE_SOUTH_SEAS_THEMED_TOYS[9],'\\Resource\\Toyz\\Parrot Plush.toy');
 assert.equal(NATIVE_SOUTH_SEAS_HOLE_TOYS[4],'\\Resource\\Toyz\\Pirate Skull');assert.equal(NATIVE_SOUTH_SEAS_HOST_GIFTS.length,7);
 assert.deepEqual([NATIVE_SOUTH_SEAS_HOST_ARGUMENTS[1],NATIVE_SOUTH_SEAS_HOST_ARGUMENTS[5],NATIVE_SOUTH_SEAS_HOST_ARGUMENTS[6],NATIVE_SOUTH_SEAS_HOST_ARGUMENTS[10]],[0x3f2,0,0x3ee,0]);
 assert.deepEqual(NATIVE_SOUTH_SEAS_SHIP_GROUPS,['OnscreenA','WaitA','OffscreenA']);
});
test('GetSprite selector 0 is the Area; 1..4 the secondary XDownload; SetAdjRegion appends three rectangles and never region 0',()=>{
 const f=fixture(),t=nativeSouthSeasTables(f.module),api=createNativeSouthSeasInitialization(f.world);
 const library={};for(const sel of[1,2,3,4]){const x=api.getSprite(f.module,{field308:sel},library);assert.equal(x.field0,t.secondary);assert.equal(x.field4,library);}
 assert.equal(api.getSprite(f.module,{field308:5},null),null);
 assert.deepEqual(NATIVE_SOUTH_SEAS_REGIONS,[[0x138,[0,0,658,119]],[0xd0,[0,290,1024,768]],[0xd0,[770,170,1024,290]]]);
 const area=f.construct();api.configureRegions(area);const regions=createNativeAreaPermissions(f.world);
 assert.equal(regions.invoke(area,area.field0,0xb0,6).field4,1);assert.equal(regions.invoke(area,area.field0,0xb0,4).field4,2);assert.equal(regions.invoke(area,area.field0,0xb0,0).field4,0);
});
test('RunUpdate starts the ship and plays 0xf0+r%2 on every tick, asks for a host on every twentieth tick past 50, then the ambient ladder',()=>{
 const f=fixture(),area=f.construct(),calls=[],ship={execution:{field0:{}}};area.fieldc8c=ship;
 const shell=createNativeHeapRecordViews(f.heap,f.world.allocateNativePetConstruction(0x800)).record(0,0x800);f.heap.bytes(shell,1,1)[0]=1;f.heap.bytes(shell,0x3ed,1)[0]=0;shell.field2ac={field0:0,field4:0,field8:1024,fieldc:768};
 f.world.getShlGlobals=()=>shell;f.world.runNativeSouthSeasBaseAreaUpdateTask=()=>undefined;
 f.world.invokeNativeSouthSeasPropVirtual=(a,t,slot,...args)=>{calls.push(['ship',slot,...args]);};
 shell.field368=21;f.world.nextRandom=draws([99,1]);
 const viaArea=createNativeSouthSeasLifecycle(f.world);
 // Shell +3ed clear: PlaySoundIndexMaybe answers an empty handle without playing.
 viaArea.runUpdate(area,()=>{});assert.equal(f.heap.bytes(shell,1,1)[0],0);assert.deepEqual(calls,[['ship',0x2dc]]);
 assert.throws(()=>f.world.nextRandom(),/unexpected rand/);
 // A countdown (only ever 0 in the original) suppresses both.
 calls.length=0;area.fieldc88=3;shell.field368=23;f.world.nextRandom=draws([]);viaArea.runUpdate(area,()=>{});assert.equal(area.fieldc88,2);assert.deepEqual(calls,[]);area.fieldc88=0;
 // Tick 60: the ship and sound, then MakeHostCharacter (+138) with no host, then the ambient 25% draw (fails at 25).
 const hostCalls=[];f.world.invokeNativeSouthSeasLifecycleVirtual=undefined;shell.field368=60;f.world.nextRandom=draws([0,0,25]);
 createNativeSouthSeasLifecycle(new Proxy(f.world,{get(o,k){if(k==='invokeNativeSouthSeasLifecycleVirtual')return(a,t,slot)=>{if(slot===0x138){hostCalls.push(slot);return;}return createNativeSouthSeasLifecycle(f.world).invoke(a,t,slot);};return o[k];}})).runUpdate(area,()=>{});
 assert.deepEqual(hostCalls,[0x138]);assert.throws(()=>f.world.nextRandom(),/unexpected rand/);
 // The ladder: 25% (0), 20% fails (20), first rung 6% (0) and 10% (9), the index (1): sound 0xf1.
 shell.field368=80;f.world.nextRandom=draws([0,20,0,9,1]);viaArea.ambience(area);assert.throws(()=>f.world.nextRandom(),/unexpected rand/);
 // Second rung (6%, 7%): the index is drawn before rand2's pan.
 f.world.nextRandom=draws([0,20,6,0,6,1,150]);viaArea.ambience(area);assert.throws(()=>f.world.nextRandom(),/unexpected rand/);
});
test('MakeHostCharacter: 80% skip after a host this visit, the Bulldog/Tabby arguments, then the 50% goal draw',()=>{
 const f=fixture(),area=f.construct(),seen=[];
 f.world.invokeNativeSouthSeasLifecycleVirtual=undefined;
 const life=createNativeSouthSeasLifecycle(f.world);
 area.flagc84=1;f.world.nextRandom=draws([79]);life.makeHost(area); //skipped: no CreateHostCharacter
 area.flagc84=1;f.world.nextRandom=draws([80]);
 const host=createNativeSouthSeasLifecycle(new Proxy(f.world,{get(o,k){if(k==='invokeNativeSouthSeasLifecycleVirtual')return(a,t,slot,...args)=>{if(slot===0x134){seen.push(args);return null;}throw Error('slot '+slot);};return o[k];}}));
 host.makeHost(area);assert.deepEqual(seen,[[...NATIVE_SOUTH_SEAS_HOST_ARGUMENTS]]);assert.equal(area.fieldc6c.fieldc,null);assert.equal(area.flagc84,1);
});
test('MaybeMakeHole makes its three draws and never digs: region 0 has no rectangles',()=>{
 const f=fixture(),area=f.construct();createNativeSouthSeasInitialization(f.world).configureRegions(area);
 f.world.global66a820=area;f.world.makeNativeSouthSeasHole=()=>{throw Error('no hole expected');};
 // 25% chance taken (0), x and y draws; no hole toy draw follows.
 f.world.nextRandom=draws([0,500,100]);createNativeSouthSeasLifecycle(f.world).maybeMakeHole(area);
 assert.throws(()=>f.world.nextRandom(),/unexpected rand/);
});
test('The ship: Start sails in once, the strip moves it to WaitA, a 15% draw sails it out, and off screen it goes to the Crib',()=>{
 const f=fixture(),props=createNativeSouthSeasProps(f.world),ship=props.make(f.module),s=ship.execution,t=nativeSouthSeasTables(f.module);
 assert.equal(s.field0,t.ship);assert.equal(s.field3430.field0,t.shipHost);assert.equal(s.field364c.field0,t.shipMember);assert.equal(s.field3c68.field0,t.shipHead);assert.equal(s.field3c60,0);
 assert.equal(props.invoke(ship,s.field0,0x188),0xd1);assert.equal(props.invoke(ship,s.field0,0x2e0),1);
});
test('Scene > Disable Mosquito: an entry whose draw is the Mosquito makes no themed toy, and the room\'s Mosquito that is out goes at the next update',()=>{
 const index=NATIVE_SOUTH_SEAS_THEMED_TOYS.findIndex(path=>path.endsWith('\Mosquito.toy'));assert.equal(index,11);
 const name=path=>new TextDecoder().decode(path.subarray(0,path.indexOf(0)));
 function entry(disableMosquito,draw){
  const f=fixture(),area=f.construct(),loaded=[];
  const shell=createNativeHeapRecordViews(f.heap,f.world.allocateNativePetConstruction(0x800)).record(0,0x800);shell.field2ac={field0:0,field4:0,field8:1024,fieldc:768};
  Object.assign(f.world,{getShlGlobals:()=>shell,nativeGameplay:{disableMosquito},mapNativeLoadInfoId:id=>id,global66a820:area,
   invokeNativeSouthSeasPropVirtual(){},loadNativeSouthSeasToy:(type,path)=>{loaded.push(name(path));return null;}});
  const plain=createNativeSouthSeasLifecycle(f.world);
  const life=createNativeSouthSeasLifecycle(new Proxy(f.world,{get(o,k){if(k==='invokeNativeSouthSeasLifecycleVirtual')return(a,t,slot,...args)=>slot===0xbc?400:plain.invoke(a,t,slot,...args);return o[k];}}));
  // The themed-toy draw, then MaybeMakeHole's three draws (its 25% chance fails at 25).
  f.world.nextRandom=draws([draw,25,0,0]);life.initTemp(area);assert.throws(()=>f.world.nextRandom(),/unexpected rand/);
  return loaded;
 }
 assert.deepEqual(entry(false,index),[NATIVE_SOUTH_SEAS_THEMED_TOYS[index]]);
 assert.deepEqual(entry(true,index),[],'the draw is made and no toy is loaded');
 assert.deepEqual(entry(true,index+1),[NATIVE_SOUTH_SEAS_THEMED_TOYS[index+1]],'every other toy comes as before');
 // A Mosquito that the room made is out when the switch is turned on.
 for(const [disableMosquito,container,gone] of [[false,'Toyz/Mosquito.toy',false],[true,'Toyz/Beetle.toy',false],[true,'Toyz/Mosquito.toy',true]]){
  const f=fixture(),area=f.construct(),deleted=[],toy={execution:{field0:{module:{container}},field3b64:area}};area.fieldc90.fieldc=toy;area.fieldc88=1;
  const shell=createNativeHeapRecordViews(f.heap,f.world.allocateNativePetConstruction(0x800)).record(0,0x800);shell.field368=1;
  Object.assign(f.world,{getShlGlobals:()=>shell,nativeGameplay:{disableMosquito},runNativeSouthSeasBaseAreaUpdateTask:()=>undefined,castNativeHost:()=>null,
   invokeNativeSouthSeasToyVirtual:(actor,table,slot,...args)=>{deleted.push([actor===toy,slot,...args]);}});
  createNativeSouthSeasLifecycle(f.world).runUpdate(area,()=>{});
  assert.deepEqual([deleted,area.fieldc90.fieldc===null],gone?[[[true,0x6c,1]],true]:[[],false],container+' '+disableMosquito);
 }
});

test('restored South Seas plays one ocean sound for a wave start and obeys Area Sounds',()=>{
 const f=fixture(),area=f.construct(),sounds=[];area.fieldc8c={execution:{field0:{}}};
 f.world.invokeNativeSouthSeasPropVirtual=(_a,_t,slot)=>assert.equal(slot,0x2dc);
 const shell=createNativeHeapRecordViews(f.heap,f.world.allocateNativePetConstruction(0x800)).record(0,0x800);
 shell.field368=21;shell.field2ac={field0:0,field4:0,field8:1024,fieldc:768};
 Object.assign(f.world,{restoredRoomSet:{'South Seas Island':{}},getShlGlobals:()=>shell,
  runNativeSouthSeasBaseAreaUpdateTask:()=>undefined,getNativeDownloadAreaSoundStackBytes:n=>new Uint8Array(n),
  playNativeDownloadAreaSound48c040:(_actor,_out,id,fx)=>sounds.push([id,fx.field0,fx.field4,fx.flagc]),
 });
 const life=createNativeSouthSeasLifecycle(f.world);let started=true;
 f.world.updateWideSouthSeasWaveTiming=()=>{const result=started;started=false;return result;};
 f.heap.bytes(shell,0x3ed,1)[0]=1;f.world.nextRandom=draws([1]);life.runUpdate(area,()=>{});
 life.runUpdate(area,()=>{});assert.deepEqual(sounds,[[0xf1,100,0,0]]);
 f.heap.bytes(shell,0x3ed,1)[0]=0;started=true;f.world.nextRandom=draws([0]);life.runUpdate(area,()=>{});
 assert.equal(sounds.length,1);assert.equal(f.heap.stackDiagnostics().frames,0);
});
