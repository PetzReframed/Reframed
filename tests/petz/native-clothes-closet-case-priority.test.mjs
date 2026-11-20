import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeClothesCloset} from '../../web/petz/native-clothes-closet.js';
import {createNativeCaseConstruction} from '../../web/petz/native-case-construction.js';
import {createNativeCasePhases} from '../../web/petz/native-case-phases.js';
import {createNativeAlpoUpdatePhases} from '../../web/petz/native-alpo-update-phases.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {constructNativeSpriteReference,bindNativeSpriteReferenceGlobals} from '../../web/petz/native-reference-link.js';
import {NATIVE_AREA_TABLES} from '../../web/petz/native-area-construction.js';

function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),shell={field2f8:50,field2fc:50,flag2da:1,flag2db:0,flag2d0:0},loads=[],phases=[];
 const world={...heap.hostServices,nextRandom:()=>0,getScriptCallbackGlobals:()=>({field4fc:3}),getShlGlobals:()=>shell,getNativeClothesClosetStackBytes:(_a,n)=>new Uint8Array(n),loadNativeClothesClosetDownload:(...args)=>{loads.push(args);return null;},resolveReferenceLinkHead:(a,o)=>a.execution['field'+o.toString(16)],resetNativeAlpoInputCursor:()=>{},setNativeAlpoInputCursor:()=>{}};
 const api=createNativeClothesCloset(world),closet=api.construct(world.allocateNativePetConstruction(0x3d34)),s=closet.execution;
 const cases=createNativeCaseConstruction(world),bag=cases.construct(world.allocateNativePetConstruction(0x43bc)),cursor=cases.construct(world.allocateNativePetConstruction(0x43bc)),k=bag.execution;
 const reference=()=>constructNativeSpriteReference(createNativeHeapRecordViews(heap,heap.registerStaticStorage(new Uint8Array(16))).record(0,16));
 bindNativeSpriteReferenceGlobals(world,reference(),reference());
 const area={field0:NATIVE_AREA_TABLES.root,field10c:3};Object.assign(world,{global66ab54:bag,global66a338:cursor,global663238:{},global66a820:area});s.field3b64=area;k.field3b64=area;k.flag3667=1;
 assert.equal(s.flag3667,0,'original closet constructor disables generic pointer input');
 const rect=(r,a)=>[r.field0,r.field4,r.field8,r.fieldc]=a;
 Object.assign(s,{field140:10,field144:10,field148:100,field14c:100});Object.assign(k,{field140:30,field144:40,field148:90,field14c:110,field3bb0:40,field3bb4:40,field3bb8:80,field3bbc:60});
 rect(s.field3cd0,[10,10,100,100]);rect(s.field3ce0,[10,10,100,100]);s.field3ccc=0;s.field3d00.field4=1;
 rect(createNativeHeapRecordViews(heap,s.field3d00.field0).record(0,16),[10,10,100,100]);
 world.freeNativePetConstruction(s.field3ca4.field0);s.field3ca4.field0=world.allocateNativePetConstruction(0x430);s.field3ca4.field4=1;
 const caseApi=createNativeCasePhases(world);
 const virtual=(actor,table,slot,...args)=>{if(slot===0x1d0||slot===0x1d4)return 0;return caseApi.root(actor,table,slot,...args);};
 const base=actor=>createNativeAlpoUpdatePhases(actor,world,(host,slot)=>phases.push([host,slot]),virtual).runInputPhase();
 return{heap,world,api,closet,s,bag,k,shell,loads,phases,rect,base,clickCloset:()=>api.runClicks(closet,base),clickCase:()=>base(bag)};
}

for(const order of ['closet-first','case-first'])test(`actual Case holder wins a covered handle with ${order} input`,()=>{
 const f=fixture();for(const step of order==='closet-first'?[f.clickCloset,f.clickCase]:[f.clickCase,f.clickCloset])step();
 assert.equal(f.loads.length,0,'the closet must not request clothing over the Case handle');
 assert.equal(f.world.global66a094,f.bag);assert.equal(f.k.field3c38,f.world.global66a338,'real reciprocal SetHolder');
 assert.equal(f.phases.length,2,'both original base child phases still run');assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('handle edges are inclusive at left/top and exclusive at right/bottom; uncovered clothing still loads',()=>{
 for(const [x,y,covered]of[[40,40,true],[79,59,true],[80,50,false],[50,60,false],[39,50,false]]){
  const f=fixture();f.shell.field2f8=x;f.shell.field2fc=y;f.clickCloset();assert.equal(f.loads.length,covered?0:1,`${x},${y}`);
 }
});

test('disabled, absent, differently attached, or already held Case does not reserve the closet',()=>{
 for(const reason of ['disabled','absent','other-area','holder']){
  const f=fixture();if(reason==='disabled')f.k.flag3667=0;if(reason==='absent')f.world.global66ab54=null;if(reason==='other-area')f.k.field3b64={};if(reason==='holder')f.k.field3c38=f.world.global66a338;
  f.clickCloset();assert.equal(f.loads.length,1,reason);assert.equal(f.phases.length,1);
 }
});

test('uncovered scroll arrow remains active and existing third-party hover still blocks clothes',()=>{
 const f=fixture();f.rect(f.s.field3c60,[110,10,130,30]);f.s.field3ccc=0;f.shell.field2f8=120; //the left end (corrected: column 0), where the press moves nothing
 f.shell.field2fc=20;
 f.world.invokeNativeClothesClosetVirtual=(_actor,_table,slot)=>{assert.equal(slot,0x48);};
 f.clickCloset();assert.equal(f.s.field3c80,1);assert.equal(f.s.field3c88,1);assert.equal(f.loads.length,0);
 const other=fixture();other.world.global66a0a4=other.world.global66a338;other.clickCloset();assert.equal(other.loads.length,0);
});
