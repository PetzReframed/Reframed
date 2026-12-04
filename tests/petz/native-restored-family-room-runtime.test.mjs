import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeFamilyRoomConstruction,NATIVE_FAMILY_ROOM_MODULE_SHA256} from '../../web/petz/native-family-room-construction.js';
import {createNativeFamilyRoomInitialization} from '../../web/petz/native-family-room-initialization.js';
import {createNativeFamilyRoomBackground,nativeFamilyRoomBackgroundKind} from '../../web/petz/native-family-room-background.js';
import {createNativeFamilyRoomBackgroundPhases} from '../../web/petz/native-family-room-background-phases.js';
import {createNativeFamilyRoomLifecycle} from '../../web/petz/native-family-room-lifecycle.js';

const module={container:'Area/Family Room.env',sha256:NATIVE_FAMILY_ROOM_MODULE_SHA256};
const stack=(_actor,size)=>new Uint8Array(size);
function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:size=>new Uint8Array(size)});
 const world={...heap.hostServices,restoredFamilyRoom:true,mapNativeLoadInfoId:id=>id,
  getShell:()=>({field288:0,field28c:0,field290:1024,field294:768}),
  getNativeAreaConstructionScratch:()=>new Uint8Array(52),getScriptCallbackGlobals:()=>({field4fc:3}),
  getNativeRegionAddStackBytes:size=>new Uint8Array(size),getNativeFamilyRoomInitializationScratch:stack};
 const area=createNativeFamilyRoomConstruction(world).construct(world.allocateNativePetConstruction(0xc8c),module);
 return {heap,world,area};
}

test('Restored Family Room keeps its wall and switches its window actors with indoor weather',()=>{
 const {heap,world,area}=fixture();
 for(const flag of ['flag694','flag6a9','flag9bf'])assert.equal(area[flag],0);
 for(const flag of ['flag9bc','flag9bd','flag9be'])assert.equal(area[flag],1);
 createNativeFamilyRoomInitialization(world).configureRegions(area);
 const regions=createNativeHeapRecordViews(heap,area.field668);
 assert.ok(regions.record(3*52,52).field4>0);
 assert.equal(regions.record(13*52,52).field4,0);

 const initialized=[],admitted=[],base=[],weather=[];
 world.initializeNativeFamilyRoomBackgroundActor=(_actor,table,_slot,_id,name,mode)=>{
  const kind=nativeFamilyRoomBackgroundKind(table);initialized.push(kind);
  if(kind==='weather')weather.push([name,mode&255]);
 };
 world.registerNativeFamilyRoomBackgroundActor=actor=>admitted.push(actor);
 world.runNativeFamilyRoomBaseAreaUpdate=receiver=>{base.push(receiver);};
 const lifecycle=createNativeFamilyRoomLifecycle(world);
 lifecycle.invoke(area,area.field0,0x8c);
 assert.deepEqual(initialized,['background','foreground','weather','weather']);
 assert.deepEqual(weather,[['Snow',1],['Rain',1]]);
 assert.deepEqual(admitted,[area.fieldc6c,area.fieldc70]);
 assert.equal(area.fieldc7c,null);
 area.field9b8=world.allocateNativePetConstruction(0x44);
 const flags=heap.bytes(area.field9b8);
 world.resetNativeFamilyRoomFilmstrip=()=>{};
 for(const [rain,snow] of [[1,0],[0,1],[0,0]]){
  flags[0xc]=rain;flags[0xd]=snow;
  lifecycle.update(area);
  assert.deepEqual([area.fieldc78.execution.flag3c60,area.fieldc74.execution.flag3c60],[rain,snow]);
 }
 assert.deepEqual(base,[area,area,area]);

 const persisted=[];
 world.global66a094=null;
 world.global66a810={field4c:null,field50:0};
 world.getShlGlobals=()=>({flag2d:1});
 world.getNativeFamilyRoomDestructionStackBytes=stack;
 world.writeNativeFamilyRoomBackgroundOption=(_owner,key)=>persisted.push(new TextDecoder().decode(key.subarray(0,key.indexOf(0))));
 lifecycle.invoke(area,area.field0,0x90);
 assert.deepEqual([area.fieldc6c,area.fieldc70,area.fieldc74,area.fieldc78],[null,null,null,null]);
 assert.deepEqual(persisted.map(key=>key.split(' ').pop()),['Burn','Open']);
 assert.equal(heap.stackDiagnostics().frames,0);
});

test('Restored window uses OpenA for its click area and paints it only while open',()=>{
 const {world,heap}=fixture(),background=createNativeFamilyRoomBackground(world);
 const window=background.construct(world.allocateNativePetConstruction(0x3c74),module,'foreground');
 const state=window.execution,strip={},names=[],paint=[],events=[];
 const rect={field0:873,field4:43,field8:1024,fieldc:228};
 world.getNativeFamilyRoomBackgroundStackBytes=stack;
 world.constructNativeFamilyRoomFilmstrip=()=>strip;
 world.loadNativeFamilyRoomFilmstrip=()=>{};
 world.loadNativeFamilyRoomSound=()=>{};
 world.findNativeFamilyRoomFrame=(_strip,text)=>{names.push(new TextDecoder().decode(text.subarray(0,text.indexOf(0))));return 0;};
 world.selectNativeFamilyRoomFrame=()=>{};
 world.getNativeFamilyRoomNamedRectangle=(_strip,out)=>Object.assign(out,rect);
 world.readNativeFamilyRoomBurnOption=(_owner,_key,value)=>{value[0]=1;};
 world.registerNativeFamilyRoomInitializedBackground=()=>{};
 world.invokeNativeFamilyRoomBackgroundVirtual=(_actor,_table,slot,...args)=>{
  if(slot===0x1f4||slot===0x4c||slot===0x2a4)return;
  if(slot===0x2c){assert.equal(args[0].field0,rect.field0);return;}
  if(slot===0x2b8)return 1;
  if(slot===0x21c)return null;
  if(slot===0x28)return rect;
  assert.fail('Unexpected window slot '+slot);
 };
 background.initializeOther(window,'foreground',1000,null);
 assert.deepEqual(names,['OpenA','OpenA']);
 assert.equal(state.field3b6c,-50000);
 const phases=createNativeFamilyRoomBackgroundPhases(world);
 world.getNativeFamilyRoomPhaseStackBytes=stack;
 world.getShlGlobals=()=>({flag2da:1,flag2db:0,field2f8:900,field2fc:100});
 world.inputNativeFamilyRoomBase=()=>{};
 world.global66a088={fieldc:null};world.global66a098={fieldc:null};
 world.getNativeFamilyRoomEmptySprite=()=>null;
 world.pushNativeFamilyRoomEventToAllPets=event=>events.push(event);
 world.drawNativeFamilyRoomAlpo=()=>paint.push(state.flag3c60);
 for(const open of [1,0,1]){
  assert.equal(state.flag3c60,open);
  phases.invoke(window,state.field0,0x74);
  if(events.length<2)phases.input(window,false);
 }
 assert.deepEqual(events,[18,17]);
 assert.deepEqual(paint,[1,1]);
 assert.deepEqual(names,['OpenA','OpenA']);
 assert.equal(heap.stackDiagnostics().frames,0);
});
