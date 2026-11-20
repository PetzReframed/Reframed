import {createNativeNeglectProtection} from '../../web/petz/native-neglect-protection.js';
import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativePetRegistry} from '../../web/petz/native-pet-registry.js';
import {prepareNativePetzInfoStorage,nativePetzInfoTraits} from '../../web/petz/native-petz-info-storage.js';
import {createNativePetRegistryNormalization} from '../../web/petz/native-pet-registry-normalization.js';
function fixture(count=1){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),alloc=heap.hostServices.allocateNativePetConstruction,world={...heap.hostServices,mapNativeLoadInfoId:id=>id,getShell:()=>({flag364:0}),nextUnixTime:()=>400000,global6597e4:null};const registry=createNativePetRegistry(world,alloc(28));registry.constructDescriptors(count);registry.constructInfos(count);registry.bind();const pets=[],traits=[];for(let i=0;i<count;i++){registry.appendDescriptor().field0=3000+i;const info=prepareNativePetzInfoStorage(heap,alloc(0x5bc88));info.field9b0.field0=alloc(396);const ts=nativePetzInfoTraits(info.field9b0.field0);for(const t of ts){t.field0={address:0x5a95bc};t.field4=10;t.field1c=0;}info.field30=0;info.field34=86400;info.field38=0;info.field3c=86400;info.field20=100;info.field24=100;info.fieldc=4;info.field10=7;heap.writePointer(registry.infos.field0,i*16+12,info);registry.infos.field4++;pets.push(info);traits.push(ts);}return{heap,alloc,world,registry,pets,traits,api:createNativePetRegistryNormalization(world)};}
test('two elapsed deadlines add trait7, publish timestamps and clear flag4 in actual PetzInfo',()=>{const f=fixture();f.pets[0].flag4=255;f.api.run();assert.equal(f.traits[0][7].field4,21);assert.equal(f.pets[0].field30,86400);assert.equal(f.pets[0].field38,86400);assert.equal(f.pets[0].flag4,0);});
test('strict whole-day gates exclude partial days and capture clock function across callbacks',()=>{const f=fixture();f.pets[0].field34=86399;let n=0;f.world.nextUnixTime=()=>{n++;f.world.nextUnixTime=()=>{throw Error('replacement');};return 172800;};f.api.run();assert.equal(n,1);assert.equal(f.traits[0][7].field4,17);assert.equal(f.pets[0].field30,0);});
test('trait limit blocks timestamp consumption while pet exclusion only blocks increment',()=>{const f=fixture(2);f.pets[0].field20=10;f.pets[0].field24=10;f.pets[1].flag5bbb2=1;f.api.run();assert.equal(f.pets[0].field30,0);assert.equal(f.pets[1].field30,86400);assert.equal(f.traits[1][7].field4,10);});
test('Shell364 ages trait8 by3 or6, clamps to100, and marks actual dirty byte',()=>{for(const [start,end]of[[12,15],[13,19],[99,100]]){const f=fixture();f.traits[0][8].field4=start;f.world.getShell=()=>({flag364:1});f.api.run();assert.equal(f.traits[0][8].field4,end);assert.equal(f.pets[0].flag4,1);}});
test('real unique ID allocation reserves registry IDs then explicit save observes assigned WORD',()=>{const f=fixture(2);f.registry.descriptorRows()[0].field0=65535;f.registry.descriptorRows()[1].field0=3000;f.world.getAlpoInitializationRegistry=()=>({actors:[],count:0,minimumId:0});const events=[],after={field0:{},flag14:0};f.world.global6597e4={field0:{},flag14:0};f.world.resetEvent=handle=>{events.push('reset');assert.equal(f.world.global6597e4.flag14,1);};f.world.saveNativeRegistryPet4d9d20=(row,pet,flag)=>{assert.equal(row.field0,3001);assert.equal(pet,f.pets[0]);assert.equal(flag,1);events.push('save');f.world.global6597e4=after;};f.world.advanceNativeRegistryProgress4042d0=(progress,one)=>{assert.equal(progress,after);assert.equal(one,1);events.push('progress');};f.api.run();assert.deepEqual(events,['reset','save','progress']);});
test('without a host the re-ID save enters the original4d9d20 coordinator after the ID store',()=>{const f=fixture();f.registry.descriptorRows()[0].field0=65535;f.world.getAlpoInitializationRegistry=()=>({actors:[],count:0,minimumId:0});assert.throws(()=>f.api.run(),/Native pet save coordinator requires getNativePetSaveCoordinatorStackBytes/);assert.equal(f.registry.descriptorRows()[0].field0,3000);assert.equal(f.pets[0].field30,0);});
test('the re-ID save suspends normalization on its durable write and resumes with the rest of the row',()=>{const f=fixture();f.registry.descriptorRows()[0].field0=65535;f.world.getAlpoInitializationRegistry=()=>({actors:[],count:0,minimumId:0});const write={kind:'write'};let result;f.world.saveNativeRegistryPet4d9d20=function*(row,pet,flag){assert.equal(row.field0,3000);assert.equal(pet,f.pets[0]);assert.equal(flag,1);result=yield write;return result;};
 const task=f.api.runTask(),step=task.next();assert.equal(step.value,write);assert.equal(f.pets[0].field30,0);assert.equal(task.next(false).done,true);assert.equal(result,false);assert.equal(f.pets[0].field30,86400);assert.equal(f.pets[0].flag4,0);
 const g=fixture();g.registry.descriptorRows()[0].field0=65535;g.world.getAlpoInitializationRegistry=f.world.getAlpoInitializationRegistry;g.world.saveNativeRegistryPet4d9d20=function*(){yield write;};assert.throws(()=>g.api.run(),/asynchronous platform intent/);});
test('clock captured once and info pointer reloaded after each clock sample',()=>{const f=fixture(2);const old=f.pets[0];let n=0;f.world.nextUnixTime=()=>{n++;f.world.nextUnixTime=()=>{throw Error('replacement clock');};if(n===1)f.heap.writePointer(f.registry.infos.field0,12,f.pets[1]);return 400000;};f.api.run();assert.equal(old.field30,0);assert.equal(f.pets[1].field30,86400);assert.equal(f.traits[1][7].field4,21);assert.equal(n,2);});

test('normalization resumes the live post-save watcher through the real event and dirty-byte body',()=>{for(const throws of[false,true]){const f=fixture(),old={field0:{},flag14:0,flag15:0},next={field0:{},flag14:1,flag15:0},events=[],error=Error('event');f.registry.descriptorRows()[0].field0=65535;f.world.getAlpoInitializationRegistry=()=>({actors:[],count:0,minimumId:0});f.world.global6597e4=old;f.world.resetEvent=event=>{assert.equal(event,old.field0);assert.equal(old.flag14,1);events.push('pause');};f.world.saveNativeRegistryPet4d9d20=()=>{events.push('save');f.world.global6597e4=next;};f.world.setEvent=event=>{assert.equal(event,next.field0);assert.equal(next.flag15,1);assert.equal(next.flag14,1);events.push('resume');if(throws)throw error;return false;};if(throws)assert.throws(()=>f.api.run(),e=>e===error);else f.api.run();assert.deepEqual(events,['pause','save','resume']);assert.equal(old.flag14,1);assert.equal(next.flag14,throws?1:0);assert.equal(next.flag15,1);}});


test('protected elapsed gates preserve neglect, age and original timestamp updates',()=>{
 const f=fixture();f.world.getShell=()=>({flag364:1});f.traits[0][7].field4=23;
 f.world.nativeNeglectProtection={elapsedSeconds:(_info,start,end)=>Math.max(0,end-start-86400)};
 f.api.run();assert.equal(f.traits[0][7].field4,23);assert.equal(f.traits[0][8].field4,13);
 assert.equal(f.pets[0].field30,0);assert.equal(f.pets[0].field38,0);
 assert.deepEqual(f.traits[0].slice(0,7).map(t=>t.field4),Array(7).fill(10));
 // Credits remain available after the switches are off; unprotected time alone
 // must meet both original day gates before the ordinary increment occurs.
 f.pets[0].field34=172800;f.pets[0].field3c=172800;f.api.run();
 assert.equal(f.traits[0][7].field4,34);assert.equal(f.pets[0].field30,172800);
});

test('native ledger distinguishes current-room pet from stored pet and ignores small toy actors',()=>{
 const f=fixture(2),area={},toy=f.alloc(4),pet=f.alloc(4);let now=864000;
 toy.execution={field0:{address:123},get field4b64(){throw Error('Toy PetzInfo offset must not be read');}};
 pet.execution={field0:{address:0x5b7e28},flag1c8:0,field3b58:{fieldc:area},field4b64:f.pets[0]};
 f.world.global66a820=area;f.world.global66a860=2;f.world.global66a85c=f.alloc(8);
 f.heap.writePointer(f.world.global66a85c,0,toy);f.heap.writePointer(f.world.global66a85c,4,pet);
 f.registry.descriptorRows()[1].field320[0]=1;
 f.world.nativeNeglectPutAway=true;f.world.nativeNeglectOffline=false;
 const values=new Map(),storage={getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v)};
 const ledger=createNativeNeglectProtection(f.world,{storage,key:'test',now:()=>now*1000});ledger.start();
 now+=172800;ledger.checkpoint();
 assert.equal(ledger.elapsedSeconds(f.pets[0],864000,now),172800,'room actor retains all elapsed time');
 assert.equal(ledger.elapsedSeconds(f.pets[1],864000,now),0,'stored roster pet receives put-away credit');
});

for(const putAway of [false,true])for(const offline of [false,true])test(`real ledger and normalization put-away=${putAway} closed=${offline}`,()=>{
 const f=fixture(),day=86400;let now=10*day;
 const p=f.pets[0];p.field30=p.field38=10*day;p.field34=p.field3c=12*day;
 f.world.nativeNeglectPutAway=putAway;f.world.nativeNeglectOffline=offline;
 const values=new Map(),storage={getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v)};
 const make=()=>createNativeNeglectProtection(f.world,{storage,key:'timing',now:()=>now*1000});
 const session=make();session.start();now=12*day;session.close();
 now=15*day;f.world.nextUnixTime=()=>now;f.world.getShell=()=>({flag364:1});
 f.world.nativeNeglectProtection=make();f.api.run();
 assert.equal(f.traits[0][7].field4,putAway||offline?10:21);
 assert.equal(f.traits[0][8].field4,13,'age advances regardless of protection');
 assert.deepEqual(f.traits[0].slice(0,7).map(t=>t.field4),Array(7).fill(10));
 assert.equal(f.world.nativeNeglectProtection.elapsedSeconds(p,10*day,12*day),putAway?0:2*day);
 assert.equal(f.world.nativeNeglectProtection.elapsedSeconds(p,12*day,15*day),offline?0:3*day);
});

test('empty native roster starts and checkpoints before descriptor storage is populated',()=>{
 const f=fixture(0),values=new Map();
 const ledger=createNativeNeglectProtection(f.world,{storage:{getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v)},key:'empty',now:()=>1000000});
 ledger.start();ledger.checkpoint();ledger.close();
 assert.deepEqual(JSON.parse(values.get('empty')).pets,{});
});
