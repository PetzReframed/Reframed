import test from 'node:test';import assert from 'node:assert/strict';import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';import {createNativeOberonStorage} from '../../web/petz/native-oberon-construction.js';import {createNativeApplicationCaseMessages} from '../../web/petz/native-application-case-messages.js';
function setup(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),manager=createNativeOberonStorage(heap,heap.registerStaticStorage(new Uint8Array(0x64))),output=createNativeHeapRecordViews(heap,heap.registerStaticStorage(new Uint8Array(4))).record(0,4),shell=createNativeHeapRecordViews(heap,heap.registerStaticStorage(new Uint8Array(0x800))).record(0,0x800),world={getNativeApplicationCaseMessageStackBytes:n=>new Uint8Array(n).fill(0x5a),getNativeRunawayPetCommandStackBytes:n=>new Uint8Array(n).fill(0x5a),getShlGlobals:()=>shell},api=createNativeApplicationCaseMessages(world);return{heap,manager,output,shell,world,api};}
test('empty original manager passes creation messages through without virtual calls',()=>{const f=setup();for(const message of[0x81,0x83,1,5,3])assert.equal(f.api.dispatch(f.manager,{},message,0,0,f.output),0);assert.equal(f.heap.stackDiagnostics().frames,0);});
test('scene vector and count are reloaded after callbacks, stopping at first consumed message',()=>{const f=setup(),a={},b={},c={},calls=[];f.manager.field34=[{fieldc:a},{fieldc:b}];f.manager.field38=2;f.world.dispatchNativeApplicationMessageVirtual=(scene,slot,h,m,w,l,o)=>{calls.push(scene);assert.equal(slot,0x88);if(scene===a){f.manager.field34=[{fieldc:a},{fieldc:c}];return 0;}o.field0=91;return 1;};assert.equal(f.api.dispatch(f.manager,{},1,0,0,f.output),1);assert.deepEqual(calls,[a,c]);assert.equal(f.output.field0,91);assert.equal(f.heap.stackDiagnostics().frames,0);});
test('GETMINMAXINFO copies work area, clamps negative maximum position and uses fresh active scene each virtual',()=>{const f=setup(),info=f.heap.registerStaticStorage(new Uint8Array(40)),d=new DataView(info.buffer,info.byteOffset,40),a={},b={},calls=[];d.setInt32(16,-5,true);d.setInt32(20,-8,true);f.manager.field4.fieldc=a;f.world.nativeApplicationDiagnostic=()=>{};f.world.systemParametersInfoA=(id,z,raw,flags)=>{assert.deepEqual([id,z,flags],[48,0,0]);const x=new DataView(raw.buffer,raw.byteOffset,16);[1,2,801,602].forEach((n,i)=>x.setInt32(i*4,n,true));return 1;};f.world.dispatchNativeApplicationMessageVirtual=(scene,slot,...args)=>{calls.push([scene,slot]);if(slot===0x48){f.manager.field4.fieldc=b;}else if(slot===0x4c){for(const raw of args)new DataView(raw.buffer,raw.byteOffset,4).setInt32(0,123,true);}else{assert.equal(slot,0x60);assert.deepEqual(args.slice(2),[123,123]);assert.equal(new DataView(args[0].buffer,args[0].byteOffset,4).getInt32(0,true),0);}};assert.equal(f.api.dispatch(f.manager,{},36,0,info,f.output),1);assert.deepEqual(calls,[[a,0x48],[b,0x4c],[b,0x4c],[b,0x60]]);assert.deepEqual([f.shell.field29c,f.shell.field2a0,f.shell.field2a4,f.shell.field2a8],[1,2,801,602]);assert.equal(f.heap.stackDiagnostics().frames,0);});
test('native scene failure unwinds while preserving output already written',()=>{const f=setup(),failure=Object.assign(Error('native'),{nativeCode:9});f.manager.field34=[{fieldc:{}}];f.manager.field38=1;f.world.dispatchNativeApplicationMessageVirtual=(_s,_v,_h,_m,_w,_l,out)=>{out.field0=77;throw failure;};assert.throws(()=>f.api.dispatch(f.manager,{},1,0,0,f.output),e=>e===failure);assert.equal(f.output.field0,77);assert.equal(f.heap.stackDiagnostics().frames,0);});
import {constructNativePetzInfo} from '../../web/petz/native-petz-info-construction.js';
import {createNativePetRegistry} from '../../web/petz/native-pet-registry.js';
import {nativePetzInfoTraits} from '../../web/petz/native-petz-info-storage.js';
test('Case command non-runaway gate reads actual roster and preserves explicit runaway override',()=>{const f=setup();Object.assign(f.world,f.heap.hostServices);const registry=createNativePetRegistry(f.world,f.heap.registerStaticStorage(new Uint8Array(28)));registry.bind();registry.constructDescriptors();registry.constructInfos();assert.equal(f.api.allowCommand(3004),true);const descriptor=registry.appendDescriptor();descriptor.field0=3004;const info=constructNativePetzInfo(f.world.allocateNativePetConstruction(0x5bc88),f.world);registry.assignInfo(registry.appendInfo(),info);info.field28=50;nativePetzInfoTraits(info.field9b0.field0)[7].field4=49;assert.equal(f.api.allowCommand(3004),true);nativePetzInfoTraits(info.field9b0.field0)[7].field4=50;f.world.getSystemTime=b=>b.fill(1);f.world.continueNativeRunawayPetCommand415975=(id,index)=>{assert.deepEqual([id,index],[3004,0]);return false;};assert.equal(f.api.allowCommand(3004),false);});

import {NATIVE_DOWNLOAD_AREA_TABLES} from '../../web/petz/native-download-area-construction.js';

 test('actual Area MINMAXINFO defaults write shared DWORD outputs and preserve native maximum client size',()=>{
  const f=setup(),info=f.heap.registerStaticStorage(new Uint8Array(40)),d=new DataView(info.buffer,info.byteOffset,40);for(const n of[8,32])d.setInt32(n,1172,true);for(const n of[12,36])d.setInt32(n,818,true);
  f.manager.field4.fieldc={field0:NATIVE_DOWNLOAD_AREA_TABLES.root};f.world.getScriptCallbackGlobals=()=>f.shell;f.world.getNativeAreaSystemMetric=n=>({32:2,33:2,15:22,4:24})[n];f.world.nativeApplicationDiagnostic=()=>{};f.world.systemParametersInfoA=(_a,_b,raw)=>{new Int32Array(raw.buffer,raw.byteOffset,4).set([0,0,1172,818]);return true;};
  assert.equal(f.api.dispatch(f.manager,{},36,0,info,f.output),1);assert.deepEqual([8,12,16,20,32,36].map(n=>d.getInt32(n,true)),[1028,818,72,0,1028,818]);assert.equal(f.heap.stackDiagnostics().frames,0);
 });


import {NATIVE_ADOPTION_RANDOM_COMMAND,adoptionMenuRows} from '../../web/petz/native-adoption-pet-menu.js';
function randomAdoptionFixture({count=6,mode=2,on=false,active=true,present=true}={}){
 const f=setup(),scene={field32a:'Adoption Center'},sprite={adoption:true},calls=[];
 f.manager.field34=present?[{fieldc:scene}]:[];f.manager.field38=present?1:0;f.manager.field4.fieldc=active&&present?scene:null;
 f.shell.field278=mode;f.shell.field378=0;Object.assign(f.world,{global66a59c:count,nativePigsBunnies:on,global66aacc:sprite,
  insertNativeAdoptionPet4ddfe0:(...args)=>calls.push(args),dispatchNativeApplicationMessageVirtual:()=>assert.fail('Random must not fall through to scene messages')});
 return {...f,scene,sprite,calls};
}
test('Random uses one native random draw to select only visible breeds and preserves ordinary insertion flags',()=>{
 for(const [count,mode,on] of [[6,2,false],[6,0,false],[6,1,false],[6,2,true]])for(const sample of [0,8191,8192,16384,32767]){
  const f=randomAdoptionFixture({count,mode,on}),eligible=count-(on?0:mode===2?2:1);let draws=0;
  f.world.nextRandom=()=>{draws++;assert.equal(f.heap.stackDiagnostics().frames,1);return sample;};
  assert.equal(f.api.dispatch(f.manager,{},273,NATIVE_ADOPTION_RANDOM_COMMAND,0,f.output),1);
  assert.equal(draws,1);assert.deepEqual(f.calls,[[f.sprite,3000+Math.floor(sample*eligible/32768),1,1]]);assert.equal(f.heap.stackDiagnostics().frames,0);
 }
});
test('Random outside Adoption Center or with no eligible breeds consumes the command without RNG or insertion',()=>{
 for(const options of [{active:false},{present:false},{count:2},{count:1},{count:0,on:true}]){
  const f=randomAdoptionFixture(options);f.world.nextRandom=()=>assert.fail('no eligible active adoption');
  assert.equal(f.api.dispatch(f.manager,{},273,NATIVE_ADOPTION_RANDOM_COMMAND,0,f.output),1);assert.deepEqual(f.calls,[]);assert.equal(f.heap.stackDiagnostics().frames,0);
 }
});
function speciesAdoptionFixture(options={}){
 const breeds=[[1,0],[0,0],[1,0],[0,0],[1,0],[1,8],[0,8]];
 const f=randomAdoptionFixture({count:breeds.length,on:true,...options});
 const raw=f.world.global66a598=f.heap.hostServices.allocateNativePetConstruction(breeds.length*0x430);
 const d=new DataView(raw.buffer,raw.byteOffset,raw.length);
 breeds.forEach(([engine,flags],i)=>{d.setInt32(i*0x430+0x310,engine,true);d.setInt32(i*0x430+0x314,flags,true);});
 return f;
}
test('species menus keep catalog order and use the translated Random label and first visible breed icon',()=>{
 const f=speciesAdoptionFixture(),random={id:NATIVE_ADOPTION_RANDOM_COMMAND,text:'Zufall',state:0,type:0};
 const rows=[random,...[0,1,3,4,5,6].map(i=>({id:3000+i,text:String(i),uncheckedBitmap:i+10,checkedBitmap:i+20,state:0,type:0}))];
 const [top,...menus]=adoptionMenuRows(f.world,rows);
 assert.equal(top,random);
 assert.deepEqual(menus.map(m=>[m.species,m.text,m.uncheckedBitmap,m.children.map(r=>r.id)]),[
  ['dogz','Dogz',10,[0xef04,3000,3004]],['catz','Catz',11,[0xef03,3001,3003]],
  ['pigz','Pigz',15,[0xef05,3005]],['bunnyz','Bunnyz',16,[0xef06,3006]],
 ]);
 for(const m of menus){assert.equal(m.children[0].text,random.text);assert.equal(m.id,undefined);assert.equal(m.checkedBitmap,undefined);}
 assert.deepEqual(adoptionMenuRows(f.world,[random]),[random]);
});
test('each species Random draws once from its enabled descriptors and keeps their original command IDs',()=>{
 for(const [command,first,last] of [[0xef03,3001,3003],[0xef04,3000,3004],[0xef05,3005,3005],[0xef06,3006,3006]]){
  const f=speciesAdoptionFixture(),draws=[0,16384,32767];
  f.world.nativeContentSwitch={breedOff:i=>i===2};
  f.world.nextRandom=()=>draws.shift();
  for(let i=0;i<3;i++)assert.equal(f.api.dispatch(f.manager,{},273,command,0,f.output),1);
  assert.deepEqual(draws,[]);assert.deepEqual(f.calls,[first,last,last].map(id=>[f.sprite,id,1,1]));
  assert.equal(f.heap.stackDiagnostics().frames,0);
 }
});
test('species Random ignores inactive scenes, disabled animals and species with no enabled breeds without a draw',()=>{
 for(const [options,command] of [[{active:false},0xef04],[{present:false},0xef04],[{on:false},0xef05],[{on:false},0xef06],[{},0xef03]]){
  const f=speciesAdoptionFixture(options);
  f.world.nativeContentSwitch={breedOff:i=>i===1||i===3};
  f.world.nextRandom=()=>assert.fail('no eligible active breed of this species');
  assert.equal(f.api.dispatch(f.manager,{},273,command,0,f.output),1);
  assert.deepEqual(f.calls,[]);assert.equal(f.heap.stackDiagnostics().frames,0);
 }
});
test('explicit adoption breed commands remain deterministic and native random insertion failures unwind',()=>{
 const f=randomAdoptionFixture();f.world.nextRandom=()=>assert.fail('explicit selection must not draw RNG');
 assert.equal(f.api.dispatch(f.manager,{},273,3002,0,f.output),1);assert.deepEqual(f.calls,[[f.sprite,3002,1,1]]);
 const g=randomAdoptionFixture(),error=Object.assign(Error('insert failed'),{nativeCode:7});g.world.nextRandom=()=>32767;g.world.insertNativeAdoptionPet4ddfe0=()=>{throw error;};
 assert.throws(()=>g.api.dispatch(g.manager,{},273,NATIVE_ADOPTION_RANDOM_COMMAND,0,g.output),e=>e===error);assert.equal(g.heap.stackDiagnostics().frames,0);
});

test('the alternate adoption command resolves the live enabled breed file only inside Adoption Center',()=>{
 for(const [active,off] of [[true,false],[true,true],[false,false]]){
  const f=randomAdoptionFixture({count:4,active});
  f.world.global66a598=f.heap.hostServices.allocateNativePetConstruction(4*0x430);
  f.heap.bytes(f.world.global66a598,0x430+0x202,260).set(new TextEncoder().encode('Resource\\Catz\\Alley Cat.cat\0'));
  f.world.nativeContentSwitch={breedOff:i=>i===1&&off};
  assert.equal(f.api.dispatch(f.manager,{},273,0xef02,0,f.output),1);
  if(active&&!off){
   assert.deepEqual(f.calls[0].slice(0,4),[f.sprite,3001,1,1]);
   assert.deepEqual(f.calls[0][4].behavior,{11:3});
  }else assert.equal(f.calls.length,0);
 }
});
