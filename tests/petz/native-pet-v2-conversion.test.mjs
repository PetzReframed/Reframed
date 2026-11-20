import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {prepareNativePetzInfoStorage,nativePetzInfoTraits} from '../../web/petz/native-petz-info-storage.js';
import {constructNativePetzInfo,NATIVE_PETZ_INFO_VTABLES as T} from '../../web/petz/native-petz-info-construction.js';
import {createNativePetzInfoDestruction} from '../../web/petz/native-petz-info-destruction.js';
import {createNativePetSaveInput,nativePetSaveInputHostServices} from '../../web/petz/native-pet-save-input.js';
import {createNativePetSaveOutput,nativePetSaveOutputHostServices} from '../../web/petz/native-pet-save-output.js';
import {createNativePetV2Conversion} from '../../web/petz/native-pet-v2-conversion.js';
import {createNativePetSaveWriting} from '../../web/petz/native-pet-save-writing.js';
import {createNativePetzInfoBaseReading} from '../../web/petz/native-petz-info-base-reading.js';
import {createNativePetHistoryReading} from '../../web/petz/native-pet-history-reading.js';
import {createNativeRelationshipReading} from '../../web/petz/native-relationship-reading.js';
import {createNativePetIdentityReading} from '../../web/petz/native-pet-identity-reading.js';

const sum=bytes=>bytes.reduce((a,b)=>(a+b)&65535,0),text=b=>String.fromCharCode(...b.subarray(0,b.indexOf(0)));
function payload(){const b=new Uint8Array(0x81c4),d=new DataView(b.buffer);for(let i=0;i<20;i++)d.setInt32(i*4,1000+i,true);for(let i=0;i<200;i++)d.setInt16(0x4c+i*28,i%2?-1:i,true);for(let i=0;i<24;i++)b.fill(i+1,0x450c+i*300,0x450c+(i+1)*300);for(const[i,o]of[0x7c98,0x7c9c,0x7ca0,0x7ca4,0x7ca8,0x7cac,0x7cd0,0x7cd4,0x7cd8].entries())d.setInt32(o,i===0?-20:i===1?120:i*10,true);for(let i=0;i<56;i++)b[0x7cdc+i]=i+31;d.setInt32(0x7d14,73,true);d.setInt32(0x81c0,19,true);return b;}
function fixture(bytes=payload()){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),frames=[],allocations=[],frees=[];let ticks=0,draws=0;
 const world={...heap.hostServices,...nativePetSaveInputHostServices,...nativePetSaveOutputHostServices,getNativePetSaveStackBytes:n=>{const b=new Uint8Array(n).fill(0xa5);frames.push(b);return b;},nextUnixTime:()=>1000+ ++ticks,nextRandom:()=>[200,32767][draws++],getShlGlobals:()=>({field240:Uint8Array.from('Legacy Owner\0',c=>c.charCodeAt(0))})};
 const info=prepareNativePetzInfoStorage(heap,world.allocateNativePetConstruction(0x5bc88)),traits=world.allocateNativePetConstruction(0x18c);info.field9b0.field0=traits;info.field9b0.field4=9;info.field9b0.field8=9;for(const t of nativePetzInfoTraits(traits))t.field0=T.trait;
 const allocate=world.allocateNativePetConstruction,free=world.freeNativePetConstruction;world.allocateNativePetConstruction=n=>{const p=allocate(n);allocations.push([n,p]);return p;};world.freeNativePetConstruction=p=>{frees.push(p);free(p);};
 const input=createNativePetSaveInput(bytes);return{heap,world,info,traits,bytes,input,frames,allocations,frees,ticks:()=>ticks,draws:()=>draws,run:(checksum=sum(bytes))=>createNativePetV2Conversion(world).read(info,input,checksum)};
}
test('complete conversion preserves original scalar/trick migration, native trait clamping, pending appearance and RNG order',()=>{
 const f=fixture(),original=f.bytes.slice();f.info[5]=0x8d;assert.equal(f.run(),true);assert.equal(f.input.position,0x81c4);assert.equal(f.ticks(),207);assert.equal(f.draws(),2);
 assert.equal(f.info.flag4,1);assert.equal(f.info.flag2c,1);assert.equal(f.info[5],0x8d);for(let o=8;o<=0x4c;o+=4)if(o!==0x2c)assert.equal(f.info[`field${o.toString(16)}`],1000+(o-4)/4);
 for(const[i,index]of[20,21,22,23,15,14,17,16].entries())assert.ok(f.heap.bytes(f.info,0x50+i*300,300).every(x=>x===index+1));
 assert.deepEqual(nativePetzInfoTraits(f.traits).map(t=>t.field4),[0,100,20,30,40,50,60,70,92]);assert.deepEqual(f.heap.bytes(f.info.field5bc84),original.subarray(0x7cdc,0x7d14));
 assert.equal(f.info.field9bc,73);assert.equal(f.info.field1404,19);assert.equal(f.info.flag5bbb0,0);assert.equal(f.info.field5bbcc,108191);assert.equal(text(f.info.field5bbb8.field4),'Legacy Owner');
 assert.deepEqual(f.allocations.map(([n])=>n),[56,24,0,0,72,0,0,0,0,0,12,13]);assert.deepEqual(f.bytes,original);assert.equal(f.heap.stackDiagnostics().frames,0);
 // Source594140 is RET4 even for the100 populated old attitude tags.
 for(const o of[12,24,36,48,60])assert.equal(f.info.field5bb7c[`field${(o+4).toString(16)}`],0);
});
test('migrated base, history, relationships and adopter survive native current-format write/read/write',()=>{
 const f=fixture();assert.equal(f.run(),true);const writer=createNativePetSaveWriting(f.world),g=fixture();
 for(const kind of['Base','History','Relationships','Identity']){
  const source=kind==='Base'?f.info:f.info[kind==='History'?'field5bb78':kind==='Relationships'?'field5bb7c':'field5bbb8'],out=createNativePetSaveOutput();writer[`write${kind}`](source,out);const input=createNativePetSaveInput(out.copyBytes());let target;
  if(kind==='Base'){target=g.info;createNativePetzInfoBaseReading(g.world).readBase(target,input);}else{const reader=kind==='History'?createNativePetHistoryReading(g.world):kind==='Relationships'?createNativeRelationshipReading(g.world):createNativePetIdentityReading(g.world);target=kind==='Identity'?reader.create('text'):reader.construct();reader.read(target,input);}
  assert.equal(input.failed,false,kind);assert.equal(input.position,out.length,kind);const again=createNativePetSaveOutput();createNativePetSaveWriting(g.world)[`write${kind}`](target,again);assert.deepEqual(again.copyBytes(),out.copyBytes(),kind);
 }
 assert.equal(g.info.field30,f.info.field30);assert.deepEqual(g.heap.bytes(g.info,0x50,0x960),f.heap.bytes(f.info,0x50,0x960));assert.deepEqual(nativePetzInfoTraits(g.traits).map(t=>t.field4),nativePetzInfoTraits(f.traits).map(t=>t.field4));
});
test('checksum, short input, rdstate and gcount gates leave the destination and RNG untouched after207 captured clock calls',()=>{
 for(const mode of['checksum','short','state','count']){const bytes=payload(),f=fixture(mode==='short'?bytes.subarray(0,100):bytes),before=f.info.slice();
  // Use a proxy stream to expose native status/count mismatches independently.
  const input=mode==='state'||mode==='count'?{read:(out,n)=>f.input.read(out,n),rdstate:mode==='state'?2:0,lastCount:0x81c3}:f.input;
  const clock=f.world.nextUnixTime;f.world.nextUnixTime=()=>{f.world.nextUnixTime=()=>assert.fail('captured clock');return clock();};
  assert.equal(createNativePetV2Conversion(f.world).read(f.info,input,mode==='checksum'?sum(bytes)^1:sum(bytes)),false,mode);assert.equal(f.ticks(),207);assert.equal(f.draws(),0);assert.deepEqual(f.info.slice(),before);assert.equal(f.allocations.length,0);assert.equal(f.heap.stackDiagnostics().frames,0);
 }
});
test('trait virtual calls reload the current trait allocation and preserve partial conversion on diagnostics',()=>{
 const f=fixture(),other=f.world.allocateNativePetConstruction(0x18c);for(const t of nativePetzInfoTraits(other))t.field0=T.trait;nativePetzInfoTraits(f.traits)[0].field0={address:123};
 f.world.invokeNativeBiorhythmTraitVirtual=(trait,table,slot,value)=>{assert.equal(value,-20);assert.equal(slot,16);f.info.field9b0.field0=other;};assert.equal(f.run(),true);assert.equal(nativePetzInfoTraits(f.traits)[1].field4,0);assert.equal(nativePetzInfoTraits(other)[1].field4,100);
 const g=fixture(),error=Error('trait');nativePetzInfoTraits(g.traits)[0].field0={address:123};g.world.invokeNativeBiorhythmTraitVirtual=()=>{throw error;};assert.throws(g.run,e=>e===error);assert.equal(g.info.field30,1011);assert.equal(g.heap.stackDiagnostics().frames,1);assert.equal(g.allocations.length,0);assert.equal(g.draws(),0);
});
test('native constructor failures free only unpublished owners; diagnostic failures preserve allocations and frame',()=>{
 for(const kind of['history','relationships','text'])for(const native of[true,false]){
  const f=fixture(),error=Object.assign(Error(kind),native?{nativeCode:9}:{}),allocate=f.world.allocateNativePetConstruction;let zero=0;
  f.world.allocateNativePetConstruction=n=>{if((kind==='history'&&n===0&&++zero===2)||(kind==='relationships'&&n===0&&++zero===4)||(kind==='text'&&n===13))throw error;return allocate(n);};
  assert.throws(f.run,e=>e===error);assert.deepEqual(f.heap.bytes(f.info.field5bc84),f.bytes.subarray(0x7cdc,0x7d14));assert.equal(f.heap.stackDiagnostics().frames,native?0:1);
  const pending=f.allocations.find(([n])=>n===(kind==='history'?24:kind==='relationships'?72:12))[1];assert.equal(f.frees.includes(pending),native);assert.equal(f.frees.includes(f.info.field5bc84),false);
  if(kind!=='history')assert.ok(f.info.field5bb78);if(kind==='text')assert.ok(f.info.field5bb7c);
 }
});
test('nullable history, relationship and text allocations retain the original successful null branches',()=>{
 const f=fixture(),alloc=f.world.allocateNativePetConstruction;f.world.allocateNativePetConstruction=n=>[24,72,12].includes(n)?null:alloc(n);assert.equal(f.run(),true);assert.equal(f.info.field5bb78,null);assert.equal(f.info.field5bb7c,null);assert.equal(f.info.field5bbb8,null);assert.equal(f.draws(),2);assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('read faults unwind only native frames; null appearance fails at its actual copy after scalar/trait migration',()=>{
 for(const native of[true,false]){const f=fixture(),before=f.info.slice(),error=Object.assign(Error('read'),native?{nativeCode:4}:{});f.world.readNativePetSaveStream=()=>{throw error;};assert.throws(f.run,e=>e===error);assert.deepEqual(f.info.slice(),before);assert.equal(f.ticks(),207);assert.equal(f.heap.stackDiagnostics().frames,native?0:1);assert.equal(f.allocations.length,0);}
 const f=fixture(),allocate=f.world.allocateNativePetConstruction;f.world.allocateNativePetConstruction=n=>n===56?null:allocate(n);assert.throws(f.run);assert.equal(f.info.field30,1011);assert.equal(nativePetzInfoTraits(f.traits)[8].field4,92);assert.equal(f.info.field5bc84,null);assert.equal(f.info.field5bb78,null);assert.equal(f.heap.stackDiagnostics().frames,1);assert.equal(f.draws(),0);
});
test('RNG failures preserve sex and owner publication at the exact reached draw',()=>{
 for(const draw of[1,2]){const f=fixture(),error={nativeCode:7};let count=0;f.info.flag5bbb0=7;f.info.flag5bbb1=8;f.info.field5bbcc=123;f.world.nextRandom=()=>{if(++count===draw)throw error;return 4;};assert.throws(f.run,e=>e===error);assert.ok(f.info.field5bb78);assert.ok(f.info.field5bb7c);assert.equal(f.info.flag5bbb0,draw===1?7:1);assert.equal(f.info.flag5bbb1,draw===1?8:0);assert.equal(f.info.field5bbcc,123);assert.equal(f.info.field5bbb8,null);assert.equal(f.heap.stackDiagnostics().frames,0);assert.equal(f.frees.length,0);}
});
test('actual PetzInfo construction, legacy conversion and native destruction restore the complete heap baseline',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),baseline=heap.diagnostics(),freed=[];
 const world={...heap.hostServices,...nativePetSaveInputHostServices,getNativePetSaveStackBytes:n=>new Uint8Array(n).fill(0xa5),nextUnixTime:()=>1234,nextRandom:()=>400,getShlGlobals:()=>({field240:Uint8Array.from([65,0])})};
 const info=constructNativePetzInfo(world.allocateNativePetConstruction(0x5bc88),world),bytes=payload();new DataView(bytes.buffer).setInt32(0x81c0,0,true);
 assert.ok(heap.diagnostics().heapAllocations>1500);assert.equal(createNativePetV2Conversion(world).read(info,createNativePetSaveInput(bytes),sum(bytes)),true);
 const owners=[info.field5bc84,info.field5bb78,info.field5bb7c,info.field5bbb8,info.field5bbb8.field4].map(p=>heap.owner(p)),free=world.freeNativePetConstruction;world.freeNativePetConstruction=p=>{freed.push(heap.owner(p));free(p);};
 createNativePetzInfoDestruction(world).invoke(info,T.root,0,1);
 for(const owner of owners){assert.equal(freed.filter(p=>p===owner).length,1);assert.throws(()=>heap.bytes(owner),/freed/);}
 assert.deepEqual(heap.diagnostics(),baseline);assert.deepEqual(heap.stackDiagnostics(),{frames:0,bytes:0});assert.equal(freed.at(-1),info);
});
