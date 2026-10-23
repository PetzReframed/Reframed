import {prepareNativePetzInfoStorage,nativePetzInfoTraits} from '../web/native-petz-info-storage.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../web/native-runtime-memory.js';
import {createNativeActorStorage} from '../web/native-actor-storage.js';
import {createNativeWorldAdmission} from '../web/native-world-admission.js';
function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),shell={flag2b:1,field348:42,field34a:0},world={...heap.hostServices,getShell:()=>shell,global66aa04:2};
 const actor=id=>{const a=createNativeActorStorage(heap,world.allocateNativePetConstruction(0x4be4),'pet');a.execution.field0={address:0x5b88c0};a.execution.field3694=id;a.execution.field4b64={flag5bbb2:0};return a;};
 const first=actor(42),second=actor(43);world.global66a820={field110:[first,second],field114:2};
 const output={field0:world.allocateNativePetConstruction(1),field4:0,field8:0};
 return {heap,shell,world,first,second,output,api:createNativeWorldAdmission(world)};
}
test('admission collects recursive live pets, filters actual PetzInfo byte and consumes matched startup WORD',()=>{
 const f=fixture();f.second.execution.field4b64.flag5bbb2=1;const blocked={field0:0},index={field0:0},before=f.heap.diagnostics().heapAllocations;
 f.api.collect(f.output,blocked,index);
 assert.equal(f.output.field4,1);assert.equal(f.heap.pointerWords(f.output.field0)[0],f.first);
 assert.equal(blocked.field0,1);assert.equal(index.field0,-1);assert.equal(f.shell.field348,0);
 assert.equal(f.heap.diagnostics().heapAllocations,before);assert.equal(f.heap.stackDiagnostics().frames,0);
 assert.equal(f.api.available(f.output),1);
});
test('admission gate requires actual registry count and short circuits it at two existing pets',()=>{
 const f=fixture();delete f.world.global66aa04;assert.throws(()=>f.api.available(f.output),/global66aa04/);
 f.output.field4=2;f.output.field0=f.world.allocateNativePetConstruction(8);f.heap.pointerWords(f.output.field0)[0]=f.first;
 assert.equal(f.api.available(f.output),0);
 f.output.field4=0;f.world.global66aa04=0;assert.equal(f.api.available(f.output),0);
});
test('non-adoption gate selects first empty real slot before entrance flag veto',()=>{
 const f=fixture();Object.assign(f.shell,{flag2b:0,flag554:0,field550:0,field274:0});
 const raw=f.world.allocateNativePetConstruction(0x3d10),data=new DataView(raw.buffer,raw.byteOffset,raw.length);data.setUint32(0x3cf0,123,true);data.setInt32(0x3d04,-1,true);f.world.global66aacc=raw;
 assert.equal(f.api.available(f.output),1);assert.equal(data.getInt32(0x3d04,true),1);
 f.output.field0=f.world.allocateNativePetConstruction(4);f.output.field4=1;f.heap.pointerWords(f.output.field0)[0]=f.first;f.first.execution.flag3e0c=1;
 data.setInt32(0x3d04,-1,true);assert.equal(f.api.available(f.output),0);assert.equal(data.getInt32(0x3d04,true),1);
});

function infoFixture(f){
 const info=prepareNativePetzInfoStorage(f.heap,f.world.allocateNativePetConstruction(0x5bc88));
 info.field9b0.field0=f.world.allocateNativePetConstruction(9*0x2c);
 const trait=nativePetzInfoTraits(info.field9b0.field0)[7];trait.field0={address:0x5a95bc};trait.field1c=1;trait.field4=0;info.field28=50;
 return {info,trait};
}
test('threshold preserves conditional timestamp and reloads trait after threshold read callback',()=>{
 const f=fixture(),{info,trait}=infoFixture(f),bytes=f.heap.bytes(info),d=new DataView(bytes.buffer,bytes.byteOffset,bytes.length);let times=0;
 f.world.getLocalTime=out=>{times++;out[0]=23;};trait.field4=50;
 assert.equal(f.api.threshold(info),1);assert.equal(times,1);assert.equal(f.api.threshold(info),1);assert.equal(times,1);
 info.flag5bbb2=1;info.field28=-3;assert.equal(f.api.threshold(info),0);assert.equal(trait.field4,0);
 d.setInt32(0x5bc6c,2,true);trait.field4=80;assert.equal(f.api.threshold(info),0);assert.equal(trait.field4,80);
});
test('registry filter consumes startup WORD even when matching descriptor is already present and appends actual DWORD indices',()=>{
 const f=fixture(),infos=[infoFixture(f),infoFixture(f),infoFixture(f)];
 f.world.global66aa00=f.world.allocateNativePetConstruction(3*0x430);f.world.global66aa10=f.world.allocateNativePetConstruction(3*16);f.world.global66aa04=3;
 const bytes=f.heap.bytes(f.world.global66aa00),d=new DataView(bytes.buffer,bytes.byteOffset,bytes.length);
 for(let i=0;i<3;i++){d.setUint16(i*0x430,42+i,true);f.heap.writePointer(f.world.global66aa10,i*16+12,infos[i].info);}
 f.first.execution.field3e16=42;f.output.field0=f.world.allocateNativePetConstruction(4);f.output.field4=1;f.heap.pointerWords(f.output.field0)[0]=f.first;
 infos[2].info.flag5bbb2=1;
 const output={field0:f.world.allocateNativePetConstruction(1),field4:0,field8:0},selected={field0:-1},startup={field0:0};
 f.api.filter(output,selected,startup,f.output);
 assert.equal(selected.field0,0);assert.equal(startup.field0,0);assert.equal(f.shell.field348,0);
 assert.equal(output.field4,1);const rows=f.heap.bytes(output.field0);assert.equal(new DataView(rows.buffer,rows.byteOffset,rows.length).getInt32(0,true),1);
});

test('selection source prefix skips descriptor selection for actual empty adopted roster and frees both buffers',()=>{
 const f=fixture();f.world.global66aa04=0;const before=f.heap.diagnostics().heapAllocations;
 f.api.selection(f.shell,{startupIndex:-1});
 assert.equal(f.heap.diagnostics().heapAllocations,before);assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('admission random choice uses exactly one gate draw and only then a selection draw',()=>{
 const f=fixture(),raw=f.world.allocateNativePetConstruction(8),d=new DataView(raw.buffer,raw.byteOffset,raw.length);d.setInt32(0,7,true);d.setInt32(4,9,true);
 const candidates={field0:raw,field4:2,field8:2},selected={field0:-1},pets={field4:1};let draws=[];
 f.world.nextRandom=()=>draws.shift();draws=[200];f.api.choose(candidates,selected,pets);assert.equal(selected.field0,-1);assert.equal(draws.length,0);
 draws=[196,4];f.api.choose(candidates,selected,pets);assert.equal(selected.field0,9);assert.equal(draws.length,0);
 Object.assign(f.shell,{flag2b:0,field274:0});f.world.global66a59c=3;pets.field4=0;draws=[0];f.api.choose(candidates,selected,pets);assert.equal(selected.field0,0);assert.equal(draws.length,0);
});
test('preference threshold measures whole days and avoids tie RNG when trait already exceeds best',()=>{
 const f=fixture(),{info,trait}=infoFixture(f);f.world.global66aa10=f.world.allocateNativePetConstruction(16);f.heap.writePointer(f.world.global66aa10,12,info);
 info.field44=0;info.field1c=40;trait.field4=70;const raw=f.world.allocateNativePetConstruction(4),output={field0:raw,field4:1,field8:1},selected={field0:-1},best={field0:-1};
 let now=86399,random=0;f.world.nextUnixTime=arg=>{assert.equal(arg,null);return now;};f.world.nextRandom=()=>{random++;return 200;};
 f.api.prefer(output,selected,best);assert.equal(selected.field0,-1);now=86400;f.api.prefer(output,selected,best);assert.equal(selected.field0,0);assert.equal(best.field0,70);assert.equal(random,0);
 f.api.prefer(output,selected,best);assert.equal(random,1);
});
