import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativePetRegistry} from '../../web/petz/native-pet-registry.js';
import {prepareNativePetzInfoStorage} from '../../web/petz/native-petz-info-storage.js';
import {createNativePetSaveAll} from '../../web/petz/native-pet-save-all.js';
import {createNativePetSavePreparation} from '../../web/petz/native-pet-save-preparation.js';
function fixture(count=2){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),alloc=heap.hostServices.allocateNativePetConstruction,world={...heap.hostServices,mapNativeLoadInfoId:id=>id},shell={field30:1,flag2c:1};
 const registry=createNativePetRegistry(world,heap.registerStaticStorage(new Uint8Array(28)));registry.bind();registry.constructDescriptors(count+2);registry.constructInfos(count+2);const pets=[];
 for(let i=0;i<count;i++){registry.appendDescriptor().field0=3000+i;const info=prepareNativePetzInfoStorage(heap,alloc(0x5bc88));info.field1408.field4=info.field1408;info.field1408.field8=info.field1408;registry.assignInfo(registry.appendInfo(),info);pets.push(info);}
 Object.assign(world,{getShlGlobals:()=>shell,getNativePetSavePreparationStackBytes:n=>new Uint8Array(n).fill(0xa5),enumerateNativePetSavePreparation:()=>{},nextUnixTime:()=>0,prepareNativePetsForSave4d9f00:()=>1,resolveNativeShellPath479330:(path,flags)=>{assert.equal(path,'\\Adopted Petz\\');assert.equal(flags,0);return 'root'+path;},createDirectoryA:(path,security)=>{assert.equal(path,'root\\Adopted Petz\\');assert.equal(security,null);return false;}});
 return{heap,alloc,world,registry,pets,shell};
}
test('save-all suspends for each write, continues after cancellation and shrinks actual intrusive vectors',()=>{
 const f=fixture(),oldDescriptors=f.world.global66aa00,oldInfos=f.world.global66aa10,seen=[];
 f.world.saveNativePetForShutdown=function*(row,info,flag){seen.push([row.field0,info,flag]);return yield {kind:'write',id:row.field0};};
 const run=createNativePetSaveAll(f.world).saveAll();assert.deepEqual(run.next(),{done:false,value:{kind:'write',id:3000}});assert.equal(f.world.global66aa00,oldDescriptors);
 assert.deepEqual(run.next(false),{done:false,value:{kind:'write',id:3001}});assert.equal(run.next(true).done,true);
 assert.deepEqual(seen,[[3000,f.pets[0],0],[3001,f.pets[1],0]]);assert.equal(f.world.global66aa08,2);assert.equal(f.world.global66aa18,2);assert.throws(()=>f.heap.bytes(oldDescriptors));assert.throws(()=>f.heap.bytes(oldInfos));
 assert.deepEqual(f.registry.descriptorRows().map(r=>r.field0),[3000,3001]);for(let i=0;i<2;i++){const ref=f.registry.infoRows()[i];assert.equal(ref.fieldc,f.pets[i]);assert.equal(f.pets[i].field1408.field4,ref);assert.equal(ref.field4,f.pets[i].field1408);}
});
test('skipped null/excluded rows retain captured count while save reloads live count',()=>{
 const f=fixture(3);f.registry.assignInfo(f.registry.infoRows()[0],null);f.pets[1].flag5bbb2=1;const saved=[];
 f.world.saveNativePetForShutdown=function*(row){saved.push(row.field0);f.world.global66aa04=1;return false;};
 assert.equal(createNativePetSaveAll(f.world).saveAll().next().done,true);assert.deepEqual(saved,[3002]);assert.equal(f.world.global66aa08,1);
});
test('preparation low byte zero prevents directory creation or vector mutations',()=>{
 const f=fixture();f.world.prepareNativePetsForSave4d9f00=()=>256;f.world.createDirectoryA=()=>assert.fail('directory');const old=f.world.global66aa00;
 assert.equal(createNativePetSaveAll(f.world).saveAll().next().done,true);assert.equal(f.world.global66aa00,old);assert.equal(f.world.global66aa08,4);
});
test('preparation shell gates allocate and retire the native empty vector without querying actors',()=>{
 for(const shell of [null,{field30:0,flag2c:1},{field30:1,flag2c:0}]){const f=fixture();f.world.getShlGlobals=()=>shell;f.world.enumerateNativePetSavePreparation=()=>assert.fail('query');const before=f.heap.diagnostics();assert.equal(createNativePetSavePreparation(f.world).prepare(),false);assert.deepEqual(f.heap.diagnostics(),before);}
});
test('preparation synchronizes reverse live actor order, captures clock and reloads info after callbacks',()=>{
 const f=fixture(),events=[],actors=[{execution:{field4b64:{field5bb78:{}},field0:{address:1}}},{execution:{field4b64:null,field0:{address:2}}}];
 f.world.enumerateNativePetSavePreparation=vector=>{f.world.freeNativePetConstruction(vector.field0);vector.field0=f.alloc(8);vector.field4=2;vector.field8=2;actors.forEach((a,i)=>f.heap.writePointer(vector.field0,i*4,a));};
 f.world.aggregateNativePetHistory4ee750=(history,info)=>{events.push('history');assert.equal(info,actors[0].execution.field4b64);assert.equal(history,info.field5bb78);actors[0].execution.field0={address:3};};
 f.world.invokeNativePetSavePreparationVirtual=(actor,table,slot,flag)=>{events.push(table.address);assert.equal(slot,0x910);assert.equal(flag,0);};
 let calls=0;f.world.nextUnixTime=()=>{calls++;f.world.nextUnixTime=()=>assert.fail('replaced clock');if(calls===2)f.registry.assignInfo(f.registry.infoRows()[0],f.pets[1]);return 86400+calls;};
 const before=f.heap.diagnostics();assert.equal(createNativePetSavePreparation(f.world).prepare(),true);assert.deepEqual(events,[2,'history',3]);assert.equal(f.pets[0].field34,0);assert.equal(f.pets[1].field34,86406);assert.equal(f.pets[1].field3c,86408);assert.equal(calls,8);assert.deepEqual(f.heap.diagnostics(),before);
});
test('preparation whole-day boundary is strict and native query failure unwinds only native owned temporaries',()=>{
 const f=fixture(1);f.world.nextUnixTime=()=>86399;f.pets[0].field34=7;assert.equal(createNativePetSavePreparation(f.world).prepare(),true);assert.equal(f.pets[0].field34,7);
 const before=f.heap.diagnostics();f.world.enumerateNativePetSavePreparation=()=>{throw Object.assign(Error('native'),{nativeCode:9});};assert.throws(()=>createNativePetSavePreparation(f.world).prepare(),e=>e.nativeCode===9);assert.deepEqual(f.heap.diagnostics(),before);
});

test('preparation clears predicate unwind guard before its destructor owns a native failure',()=>{const f=fixture(),writes=[];f.world.enumerateNativePetSavePreparation=(vector,predicate)=>{Object.defineProperty(predicate,'field0',{configurable:true,get:()=>f.heap.readPointer(predicate,0),set:v=>{writes.push(v.address);f.heap.writePointer(predicate,0,v);}});const child={field0:{address:0x123456},field4:predicate,field8:predicate};predicate.field4=child;predicate.field8=child;};f.world.invokeNativeWorldScenePredicate=()=>{throw Object.assign(Error('predicate child'),{nativeCode:7});};const before=f.heap.diagnostics();assert.throws(()=>createNativePetSavePreparation(f.world).prepare(),e=>e.nativeCode===7);assert.deepEqual(writes,[0x5a76d0,0x5a76ac]);assert.deepEqual(f.heap.diagnostics(),before);});
