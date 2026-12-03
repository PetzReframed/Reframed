import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeHostObjectSaving} from '../../web/petz/native-host-object-saving.js';
import {createNativeHostSavedObjects} from '../../web/petz/native-host-saved-objects.js';
import {reserveInactiveRoomObjects,isSavedGardenPlant,isEditionSpecificRoomActor} from '../../web/petz/native-restored-host-rows.js';
import {createNativeOptionStorage} from '../../web/petz/native-option-storage.js';
import {createNativeOptionWriting} from '../../web/petz/native-option-writing.js';
import {createBrowserOptionPlatform} from '../../web/petz/browser-option-platform.js';
import {createNativeFamilyRoomToyConstruction} from '../../web/petz/native-family-room-toy-construction.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY} from '../../web/petz/native-family-room-toy-resource-inventory.js';
const str=s=>new TextEncoder().encode(s+'\0');
function fixture(stored=new Map()){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),platform=createBrowserOptionPlatform({namespace:'host-test',storage:{getItem:k=>stored.get(k)??null,setItem:(k,v)=>stored.set(k,v)}});
 const shell={flag2c:1,field30:1},ssv={flag10:0},world={...heap.hostServices,...platform.hostServices,getShlGlobals:()=>shell,getNativeShellGlobalStorage:()=>({global668a84:ssv}),getNativeHostSaveStackBytes:n=>new Uint8Array(n).fill(0xa5)};
 const options=createNativeOptionStorage(world);world.global6658d0=options.initialize(heap.registerStaticStorage(new Uint8Array(0x3000)));
 const raw=world.allocateNativePetConstruction(0x120),v=createNativeHeapRecordViews(heap,raw);v.pointers.add(0x110);
 const host=v.record(0,0x120,{bytes:[8,0x109]});Object.defineProperty(host,'flag8',{get:()=>host.field8,set:x=>host.field8=x});Object.defineProperty(host,'flag109',{get:()=>host.field109});v.embed(host,'field9',heap.bytes(raw,9,256));host.field9.fill(0);host.field9.set(str('Room'));host.flag8=1;host.field109=0;host.field110=null;host.field114=0;
 const events=[];world.invokeNativeSceneCandidateActorVirtual=(a,t,slot)=>{assert.equal(slot,0x68);return 0;};world.invokeUnknownNativeGoalTargetTypes=(a,t,slot)=>{assert.equal(slot,0x20);return 1;};
 world.invokeNativeHostSaveVirtual=(a,t,slot,index)=>{events.push([a,slot,index]);if(slot===0x178)return a.eligible??1;if(slot===0x28)return{field0:11,field4:22,field8:33,fieldc:44};assert.equal(slot,0x18c);return index*7;};
 function children(rows){const slots=world.allocateNativePetConstruction(rows.length*4);rows.forEach((row,i)=>heap.writePointer(slots,i*4,row));host.field110=slots;host.field114=rows.length;}
 const actor=(id=7)=>({execution:{field0:{address:id},field3896:str('toy.toy'),field3696:str('Display'),field399c:123,field3694:0x1234,field39a8:0}});
 const read=(name,size)=>{const out=new Uint8Array(size);return options.read(world.global6658d0,`Host Room's ${name}`,out,size,3,1)?out:null;};
 return{heap,world,shell,ssv,host,events,children,actor,read,platform,api:createNativeHostObjectSaving(world),writer:createNativeOptionWriting(world)};
}
test('Back Yard native replay shares the seed packet and restores each room set’s planted flowers after reload',()=>{
 const storage=new Map();
 function open(restored){
  const f=fixture(storage);
  f.host.field9.fill(0);f.host.field9.set(str('Back Yard'));
  if(restored)f.world.restoredRoomSet={'Back Yard':{}};
  reserveInactiveRoomObjects(f.world);
  const loaded=[];
  f.world.getNativeHostLoadStackBytes=n=>new Uint8Array(n);
  f.world.loadNativeHostToyDownload=(_type,row,selector)=>{
   const path=String.fromCharCode(...row.subarray(0,row.indexOf(0)));
   loaded.push([path.split('\\').pop(),selector,new DataView(row.buffer,row.byteOffset).getInt16(0x20c,true)]);
   return null;
  };
  function save(rows){
   f.children(rows.map(([file,selector,id])=>{const a=f.actor(id);
    Object.assign(a.execution,{field3896:str('\\Resource\\Toyz\\'+file),field399c:selector,field3694:id,flag3c70:selector===1?1:0});
    return a;}));
   f.api.save(f.host,1);
  }
  function load(){loaded.length=0;createNativeHostSavedObjects(f.world).load(f.host);return loaded.slice();}
  return {load,save,reserved:f.world.nativeInactiveRoomIds};
 }
 const daisy=['Daisy Seeds.toy',1,16],rose=['Rose Seeds.toy',1,19],box=['Daisy Seeds.toy',0,11];
 open(false).save([daisy,box]); // An existing unversioned Petz 5 save.
 const restored=open(true);assert.deepEqual([...restored.reserved],[16]);assert.deepEqual(restored.load(),[box]);
 restored.save([box,rose]);assert.deepEqual(restored.load(),[box,rose]);
 assert.deepEqual(open(true).load(),[box,rose]);
 const classic=open(false);assert.deepEqual([...classic.reserved],[19]);assert.deepEqual(classic.load(),[box,daisy]);
 open(false).save([daisy]);assert.deepEqual(open(true).load(),[rose]);
 open(true).save([]);assert.deepEqual(open(true).load(),[]);
 assert.deepEqual(open(false).load(),[daisy]);
 open(false).save([]);assert.deepEqual(open(false).load(),[]);
});

test('a live room switch classifies roots and mounted lights from the current actor',()=>{
 const row=new Uint8Array(0x2b4),d=new DataView(row.buffer),actor={execution:{}};
 for(const file of ['Rose Seeds.toy','Carrot Seeds.toy']){
  row.set(str(file));d.setInt32(0x208,1,true);
  actor.execution.flag3c70=0;assert.equal(isEditionSpecificRoomActor('Back Yard',row,actor),false);
  actor.execution.flag3c70=1;assert.equal(isEditionSpecificRoomActor('Back Yard',row,actor),true);
  d.setInt32(0x208,0,true);assert.equal(isEditionSpecificRoomActor('Back Yard',row,actor),false);
 }
 for(const room of ['Kitchen','Family Room'])for(const file of ['Cat Night Light.toy','Paw Night Light.toy']){
  row.set(str(file));
  actor.execution.flag3669=0;assert.equal(isEditionSpecificRoomActor(room,row,actor),true);
  actor.execution.flag3669=1;assert.equal(isEditionSpecificRoomActor(room,row,actor),false);
  actor.execution.flag3669=0;assert.equal(isEditionSpecificRoomActor('Beach',row,actor),false);
  row.set(str('Cuckoo Clock.toy'));assert.equal(isEditionSpecificRoomActor(room,row,actor),false);
 }
});
test('legacy garden carrots use saved Snow position and Physical to distinguish decoration from a growing plant',()=>{
 const f=fixture(),row=new Uint8Array(0x2b4),d=new DataView(row.buffer);
 row.set(str('Carrot Seeds.toy'));d.setInt32(0x208,1,true);
 d.setInt32(0x210,10,true);d.setInt32(0x218,20,true);
 const write=(key,data)=>f.writer.write(f.world.global6658d0,key,data,data.length,3);
 assert.equal(isSavedGardenPlant(row,f.world),true);
 write('Carrot IDTotal Key',Uint8Array.of(1,0,0,0));
 write("Carrot 0's Location",Uint8Array.of(15,0,0,0,0,0,0,0));
 write("Carrot 0's Physical",Uint8Array.of(0));assert.equal(isSavedGardenPlant(row,f.world),false);
 write("Carrot 0's Physical",Uint8Array.of(1));assert.equal(isSavedGardenPlant(row,f.world),true);
});
test('both restored rooms preserve mounted light IDs through an empty save and share the loose light',()=>{
 for(const room of ['Family Room','Kitchen']){
  const storage=new Map();
  function open(restored){
   const f=fixture(storage);f.host.field9.fill(0);f.host.field9.set(str(room));
   if(restored){f.world.restoredFamilyRoom=true;f.world.restoredRoomSet={Kitchen:{}};}
   reserveInactiveRoomObjects(f.world);return f;
  }
  function loadIds(f){
   const ids=[];f.world.getNativeHostLoadStackBytes=n=>new Uint8Array(n);
   f.world.loadNativeHostToyDownload=(_type,row)=>{ids.push(new DataView(row.buffer,row.byteOffset).getInt16(0x20c,true));return null;};
   createNativeHostSavedObjects(f.world).load(f.host);return ids;
  }
  const classic=open(false);
  classic.children([16,19].map(id=>{const a=classic.actor(id);
   Object.assign(a.execution,{field3896:str('Cat Night Light.toy'),field399c:0,field3694:id});
   classic.writer.write(classic.world.global6658d0,`Display ${id}'s Physical`,Uint8Array.of(id===16?0:1),1,3);
   return a;}));
  classic.api.save(classic.host,1);const restored=open(true);
  assert.deepEqual([...restored.world.nativeInactiveRoomIds],[16]);assert.deepEqual(loadIds(restored),[19]);
  restored.children([]);restored.api.save(restored.host,1);
  assert.deepEqual(loadIds(open(true)),[]);assert.deepEqual(loadIds(open(false)),[16]);
 }
});
test('Host saving applies original gates but still allocates and retires both empty vectors',()=>{
 for(const gate of ['host','shell','ready','running','ssv']){const f=fixture();if(gate==='host')f.host.flag8=0;if(gate==='shell')f.world.getShlGlobals=()=>null;if(gate==='ready')f.shell.flag2c=0;if(gate==='running')f.shell.field30=0;if(gate==='ssv')f.ssv.flag10=1;
  f.writer.write(f.world.global6658d0,"Host Room's ListSize",Uint8Array.of(9,0,0,0),4,3);const before=f.heap.diagnostics().heapAllocations;f.api.save(f.host,1);assert.equal(f.read('ListSize',4)[0],9);assert.equal(f.heap.diagnostics().heapAllocations,before);assert.equal(f.heap.stackDiagnostics().frames,0);assert.deepEqual(f.events,[]);
 }
});
test('false low-byte persistence removes both saved keys through browser registry and leaves unrelated values',()=>{
 const f=fixture();for(const name of ['ListSize','AlpoInfo','OnceOnly'])f.writer.write(f.world.global6658d0,`Host Room's ${name}`,Uint8Array.of(9),1,3);
 f.api.save(f.host,256);assert.equal(f.read('ListSize',1),null);assert.equal(f.read('AlpoInfo',1),null);assert.equal(f.read('OnceOnly',1)[0],9);assert.equal(f.platform.diagnostics().openKeys,0);assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('populated Host writes two exact native AlpoInfo rows, excludes flagged/ineligible toys and balances temporaries',()=>{
 const f=fixture(),a=f.actor(),b=f.actor(8),skip=f.actor(9),denied=f.actor(10);skip.execution.field39a8=0x200;denied.eligible=0;f.children([a,skip,denied,b]);const before=f.heap.diagnostics().heapAllocations;
 f.api.save(f.host,1);assert.equal(new DataView(f.read('ListSize',4).buffer).getInt32(0,true),2);
 const bytes=f.read('AlpoInfo',0x568);for(const at of [0,0x2b4]){const d=new DataView(bytes.buffer,at,0x2b4);assert.deepEqual(bytes.subarray(at,at+8),str('toy.toy'));assert.equal(d.getInt32(0x208,true),123);assert.equal(d.getUint16(0x20c,true),0x1234);assert.equal(d.getUint16(0x20e,true),0);assert.deepEqual([0x210,0x214,0x218,0x21c].map(o=>d.getInt32(o,true)),[11,22,33,44]);assert.equal(d.getInt32(0x2b0,true),252);}
 assert.equal(f.events.filter(e=>e[1]===0x18c).length,74);assert.equal(f.heap.diagnostics().heapAllocations,before);assert.equal(f.heap.stackDiagnostics().frames,0);assert.equal(f.platform.diagnostics().openKeys,0);
});
test('snapshot preserves native alignment bytes and reloads the actor virtual table for each property',()=>{
 const f=fixture(),actor=f.actor(),row=new Uint8Array(0x2b4).fill(0xa5),first=actor.execution.field0,second={address:77};let properties=0;
 f.world.invokeNativeHostSaveVirtual=(a,t,slot,i)=>{if(slot===0x28){assert.equal(t,first);a.execution.field0=second;return{field0:0,field4:1,field8:2,fieldc:3};}assert.equal(t,second);assert.equal(slot,0x18c);properties++;return -i;};f.api.snapshot(row,actor);assert.deepEqual([...row.subarray(0x20e,0x210)],[0xa5,0xa5]);assert.equal(properties,37);
});
test('native snapshot failure frees both vectors; host contract errors retain the reached allocation prefix',()=>{
 for(const native of [true,false]){const f=fixture(),actor=f.actor();f.children([actor]);const before=f.heap.diagnostics().heapAllocations,error=Object.assign(Error('snapshot'),native?{nativeCode:5}:{}),invoke=f.world.invokeNativeHostSaveVirtual;
  f.world.invokeNativeHostSaveVirtual=(a,t,slot,...args)=>{if(slot===0x18c)throw error;return invoke(a,t,slot,...args);};assert.throws(()=>f.api.save(f.host,1),e=>e===error);assert.equal(f.heap.diagnostics().heapAllocations,before+(native?0:2));assert.equal(f.heap.stackDiagnostics().frames,native?0:1);assert.equal(f.read('ListSize',4),null);
 }
});

test('constructed Brush saves live inline bounds and all native properties without virtual substitutes',()=>{
 const f=fixture(),module=NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY.find(r=>r.container==='Toyz/Blue Dog Brush.toy');
 const actor=createNativeFamilyRoomToyConstruction(f.world).construct(f.world.allocateNativePetConstruction(0x3c74),module),s=actor.execution;
 delete f.world.invokeNativeHostSaveVirtual;
 s.field3896.fill(0);s.field3896.set(str('Blue Dog Brush.toy'));s.field3696.fill(0);s.field3696.set(str('Brush'));s.field399c=17;s.field3694=42;s.field39a8=0;s.flag366a=1;
 [s.field140,s.field144,s.field148,s.field14c]=[-15,4,86,124];
 for(let i=0;i<37;i++)s[`field${(0x3ac4+i*4).toString(16)}`]=-i*9;
 f.children([actor]);const before=f.heap.diagnostics().heapAllocations;f.api.save(f.host,1);
 const row=new DataView(f.read('AlpoInfo',0x2b4).buffer);
 assert.deepEqual([0x210,0x214,0x218,0x21c].map(o=>row.getInt32(o,true)),[-15,4,86,124]);
 for(let i=0;i<37;i++)assert.equal(row.getInt32(0x220+i*4,true),(-i*9)|0);
 assert.equal(f.heap.diagnostics().heapAllocations,before);assert.equal(f.heap.stackDiagnostics().frames,0);
 s.flag366a=0;f.api.save(f.host,1);assert.equal(f.read('AlpoInfo',0x2b4),null);
 s.field0={...s.field0};assert.throws(()=>f.api.save(f.host,1),/invokeNativeHostSaveVirtual/);
});


test('actual Hole save/load preserves midpoint but recreates ID, surface and default properties',async()=>{
 const {createNativeSpriteHole,isNativeHoleTable}=await import('../../web/petz/native-sprite-hole.js');
 const {createNativeHostSavedObjects}=await import('../../web/petz/native-host-saved-objects.js');
 const {NATIVE_DOWNLOAD_AREA_TABLES}=await import('../../web/petz/native-download-area-construction.js');
 const f=fixture(),w=f.world,added=[],filmPaths=[],surfacePoints=[],area=w.allocateNativePetConstruction(16);area.field0=NATIVE_DOWNLOAD_AREA_TABLES.root;let nextId=2000,surface=2;
 delete w.invokeNativeHostSaveVirtual;
 Object.assign(w,{getNativeHoleStackBytes:(_a,n)=>new Uint8Array(n),mapNativeLoadInfoId:id=>id,
  getScriptCallbackGlobals:()=>null,getAlpoInitializationRegistry:()=>({actors:[],count:0,minimumId:100}),
  constructNativeHoleFilmstrip:()=>({field114:{field98:0,field90:0,words:[]}}),loadNativeHoleFilmstrip:(_film,path)=>filmPaths.push(path),
  findNativeHoleFrame:()=>0,countNativeHoleFrames:()=>26,getNativeHoleRectangle:(_f,out)=>out,
  registerNativeHole:()=>{},initializeNativeHoleHost:()=>{},invokeNativeHoleAreaVirtual:(_area,_table,slot,point)=>{assert.equal(slot,0xb4);surfacePoints.push([point.field0,point.field4]);return surface;},
  allocateNativeHoleId4ac930:start=>{assert.equal(start,2000);return nextId++;},
  addNativeHole4cdf00:(_manager,hole,scene)=>{assert.equal(scene,area);added.push(hole);},
  getNativeHostLoadStackBytes:n=>new Uint8Array(n),castNativeHostLoadArea:()=>area,
  loadNativeHostToyDownload:()=>assert.fail('Hole must not enter DLL loader')});
 const delegated=createNativeSpriteHole(new Proxy(w,{get:(o,k)=>k==='invokeNativeHoleVirtual'?undefined:o[k]}));
 // Resource/geometry collaborators only; identity, LoadInfo, properties and save/load are real bodies.
 w.invokeNativeHoleVirtual=(actor,_table,slot,...args)=>{
  const s=actor.execution;
  if(slot===0x2c)return;
  if(slot===0x38){[s.field140,s.field144,s.field148,s.field14c]=[args[1]-5,args[2]-5,args[1]+5,args[2]+5];return;}
  if(slot===0x1cc)return;
  return delegated.virtual(actor,slot,...args);
 };
 const holes=createNativeSpriteHole(w),original=holes.makeHoleHere(area,{field0:31,field4:42});
 assert.ok(isNativeHoleTable(original.execution.field0));
 // Exercise actual digging; other adjective changes are isolated fixture inputs.
 for(let i=0;i<27;i++)holes.dig(original,true);
 for(const [index,value] of [[2,99],[9,17],[25,12]])holes.virtual(original,0x190,index,value);
 // A wider saved geometry fixture has the same midpoint as the initialized Hole.
 Object.assign(original.execution,{field140:20,field144:30,field148:42,field14c:54});
 f.children([original]);f.api.save(f.host,1);
 const bytes=f.read('AlpoInfo',0x2b4),d=new DataView(bytes.buffer),text=at=>Buffer.from(bytes.subarray(at,bytes.indexOf(0,at))).toString('latin1');
 assert.equal(text(0),'');assert.equal(text(0x104),'Hole');assert.equal(d.getInt32(0x208,true),-1);
 assert.equal(d.getUint16(0x20c,true),2000);assert.equal(d.getInt32(0x220,true),4);
 assert.deepEqual([2,8,9,25].map(i=>d.getInt32(0x220+i*4,true)),[99,80,17,12]);
 // Host::Load's Hole branch uses the current surface and saved midpoint only.
 // It does not restore the old ID, rectangle dimensions or 37 saved adjectives.
 surface=1;createNativeHostSavedObjects(w).load(f.host);
 assert.equal(added.length,2);const restored=added[1];assert.ok(isNativeHoleTable(restored.execution.field0));
 assert.notEqual(restored,original);assert.equal(restored.execution.field3694,2001);
 assert.deepEqual(surfacePoints,[[31,42],[31,42]]);
 assert.deepEqual(filmPaths,[String.raw`\Art\Sprites\Hole\Hole_G1.spr`,String.raw`\Art\Sprites\Hole\Hole_D1.spr`]);
 assert.deepEqual([0,2,8,9,25].map(i=>holes.virtual(restored,0x18c,i)),[4,16,-1,0,60]);
 assert.equal(restored.execution.field3c24.field114.words[0],0);
 assert.deepEqual([restored.execution.field140,restored.execution.field144,restored.execution.field148,restored.execution.field14c],[26,37,36,47]);
 assert.equal(f.heap.stackDiagnostics().frames,0);assert.equal(f.platform.diagnostics().openKeys,0);
});
