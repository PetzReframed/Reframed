import test from 'node:test';import assert from 'node:assert/strict';
import {livedInPetBytes,LIVED_IN_PET_REQUIRED} from './native-lived-in-pet-fixture.js';
import {ADOPTION_NAMES} from './test-pets.js';
import {createBrowserCrtTime,nativeUnixTime,nativeUnixSeconds} from '../../web/shared/browser-system-time.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeShellStorage} from '../../web/petz/native-shell-construction.js';
import {createNativeShellStartup} from '../../web/petz/native-shell-startup.js';
import {prepareNativePetzInfoStorage,nativePetzInfoTraits} from '../../web/petz/native-petz-info-storage.js';
import {createNativePetHistorySnapshot} from '../../web/petz/native-pet-history-snapshot.js';
import {createNativePetLifecycle} from '../../web/petz/native-pet-lifecycle.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {createNativeAreaStorage} from '../../web/petz/native-area-construction.js';
import {nativeOberonSceneReferences,createNativeOberonStorage,NATIVE_OBERON_REFERENCE_VTABLE} from '../../web/petz/native-oberon-construction.js';
import {createNativeMouseSpriteConstruction} from '../../web/petz/native-mouse-sprite-construction.js';
import {createNativeMouseActivity} from '../../web/petz/native-mouse-activity.js';
import {createNativePetMatchmaker} from '../../web/petz/native-pet-matchmaker.js';
import {createNativePetRegistry} from '../../web/petz/native-pet-registry.js';
import {createNativePetRegistryNormalization} from '../../web/petz/native-pet-registry-normalization.js';
import {createBrowserNativePetPersistence} from '../../web/petz/browser-native-pet-persistence.js';
import {createBrowserRuntimeFilesystem} from '../../web/petz/browser-runtime-filesystem.js';
import {constructNativePetzInfo} from '../../web/petz/native-petz-info-construction.js';
import {createNativePetSaveInput,nativePetSaveInputHostServices} from '../../web/petz/native-pet-save-input.js';
import {nativePetSaveOutputHostServices} from '../../web/petz/native-pet-save-output.js';
import {createNativeLnzSaveStreamPlatform} from '../../web/petz/native-lnz-save-stream-platform.js';
import {createNativePetSaveDeserialization} from '../../web/petz/native-pet-save-deserialization.js';

// Original-bug correction: time() past 0x7fffffff wraps modulo 2^32 instead
// of returning -1, so the unchecked localtime results at479ab4/4ee78b/49639a
// stay valid and every native difftime continues across 2038-01-19.
const DAY=86400,utc=(...a)=>Date.UTC(...a),stamp=ms=>nativeUnixTime(ms);
const inUtc=body=>()=>{const previous=process.env.TZ;process.env.TZ='UTC';try{body();}finally{if(previous===undefined)delete process.env.TZ;else process.env.TZ=previous;}};
const tm=(heap,p)=>Array.from(new Int32Array(heap.bytes(p).buffer,heap.bytes(p).byteOffset,9));

test('shared clock wraps modulo 2^32 after 2038 and is unchanged before it',()=>{
 for(const ms of[0,999,1709251199987,2147483647000,2147483647999])assert.equal(nativeUnixTime(ms),Math.floor(ms/1000));
 assert.equal(nativeUnixTime(-1000),-1);assert.equal(nativeUnixTime(2147483648000),-2147483648);
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),ms=utc(2040,2,2,12),crt=createBrowserCrtTime(heap,{now:()=>ms}),cell=heap.registerStaticStorage(new Uint8Array(4));
 assert.equal(crt.nextUnixTime(cell),ms/1000-2**32);assert.equal(new DataView(cell.buffer,cell.byteOffset,4).getInt32(0,true),ms/1000-2**32);
 // Stored DWORDs resolve to the epoch window nearest the current clock.
 for(const now of[0,utc(2001,0,1),utc(2037,11,31)])for(const s of[0,1,1000000000,2147483647])assert.equal(nativeUnixSeconds(s,now),s);
 assert.equal(nativeUnixSeconds(-1,0),-1);assert.equal(nativeUnixSeconds(stamp(ms),ms),ms/1000);assert.equal(nativeUnixSeconds(1000000000,ms),1000000000);
});

test('localtime converts wrapped 2040 and stored pre-2038 time_t against a 2040 clock',inUtc(()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)});let now=utc(2040,2,2,12,30,15);const crt=createBrowserCrtTime(heap,{now:()=>now}),cell=heap.registerStaticStorage(new Uint8Array(4)),d=new DataView(cell.buffer,cell.byteOffset,4);
 crt.nextUnixTime(cell);assert.deepEqual(tm(heap,crt.localtime(cell)),[15,30,12,2,2,140,5,61,0]);
 d.setInt32(0,stamp(utc(2037,11,31,23,59,59)),true);assert.deepEqual(tm(heap,crt.localtime(cell)),[59,59,23,31,11,137,4,364,0]);
 d.setInt32(0,-1,true);assert.deepEqual(tm(heap,crt.localtime(cell)).slice(3,6),[7,1,206]); // 0xffffffff is 2106 in this window
 now=utc(2024,1,29);assert.equal(crt.localtime(cell),null);d.setInt32(0,1709251199,true);assert.deepEqual(tm(heap,crt.localtime(cell)),[59,59,23,29,1,124,4,59,0]);
}));

function launch(currentMs,previousMs){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),shell=createNativeShellStorage(heap.hostServices.allocateNativePetConstruction(0x764)),events=[];
 const world={...heap.hostServices,global6658d0:{},...createBrowserCrtTime(heap,{now:()=>currentMs}).hostServices,
  readNativeShellOption477e40(_o,name,out){events.push(name);new DataView(out.buffer,out.byteOffset,4).setInt32(0,stamp(previousMs),true);},
  writeNativeShellOption477ab0(_o,name,out){events.push([name,new DataView(out.buffer,out.byteOffset,4).getInt32(0,true)]);},
  loadNativeAdoptedPets4d93d0(){events.push(['pets',shell.flag364]);}};
 world.nextUnixTime(heap.bytes(shell,0x35c,4));const cell=heap.registerStackStorage(new Uint8Array(4));
 try{createNativeShellStartup(world).loadAdoptedPetsForLaunch(shell,cell);}finally{heap.releaseStackStorage(cell);}
 return events;
}
test('launch-day check at479aa5 runs with a 2040 clock and compares day of year',inUtc(()=>{
 const now=utc(2040,2,2,12);
 for(const [previous,changed]of[[utc(2040,2,2,1),0],[utc(2040,2,1,23),1],[utc(2037,5,1),1],[utc(2037,2,2,9),1],[utc(2039,2,3,9),0]])
  assert.deepEqual(launch(now,previous),['Time Last Launched',['pets',changed],['Time Last Launched',stamp(now)]]);
 assert.deepEqual(launch(utc(2024,2,2),utc(2024,2,1)),['Time Last Launched',['pets',1],['Time Last Launched',stamp(utc(2024,2,2))]]);
}));

test('daily history snapshot at4ee789 appends wrapped 2040 samples once per local day',inUtc(()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),alloc=heap.hostServices.allocateNativePetConstruction,history=alloc(24);let now=utc(2037,11,31,8);
 const world={...heap.hostServices,getNativePetHistorySnapshotStackBytes:n=>new Uint8Array(n).fill(0xa5),...createBrowserCrtTime(heap,{now:()=>now}).hostServices},info=prepareNativePetzInfoStorage(heap,alloc(0x5bc88));
 heap.writePointer(history,0,alloc(1));heap.writePointer(history,12,alloc(1));info.field9b0.field0=alloc(396);nativePetzInfoTraits(info.field9b0.field0).forEach((t,i)=>{t.field0={address:0x5a95bc};t.field4=10+i;});
 const run=()=>createNativePetHistorySnapshot(world).snapshot(history,info),count=()=>new DataView(heap.bytes(history).buffer,heap.bytes(history).byteOffset,24).getInt32(16,true);
 const stamps=()=>Array.from({length:count()},(_,i)=>new DataView(heap.bytes(heap.readPointer(heap.readPointer(history,12),i*4)).buffer,heap.bytes(heap.readPointer(heap.readPointer(history,12),i*4)).byteOffset,4).getInt32(0,true));
 run();now=utc(2040,2,2,9);run();now=utc(2040,2,2,23);run();now=utc(2040,2,3,0,0,1);run();
 assert.equal(count(),3);assert.deepEqual(stamps(),[stamp(utc(2037,11,31,8)),stamp(utc(2040,2,2,9)),stamp(utc(2040,2,3,0,0,1))]);assert.ok(stamps()[1]<0);
}));

function pregnancy(conceivedMs,nowMs){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices},a=world.allocateNativePetConstruction,actor=createNativeActorStorage(heap,a(0x4be4),'pet'),info=prepareNativePetzInfoStorage(heap,a(0x5bc88));
 actor.execution.field4b64=info;info.flag5bbb0=1;info.field5bb90=a(4);info.field5bb98=stamp(conceivedMs);actor.execution.field4bd0=0;
 const manager=createNativeOberonStorage(heap,a(0x64)),area=createNativeAreaStorage(heap,a(0xaf4)),head=area.fieldae8;
 area.field32a.set(new TextEncoder().encode('Nursery\0'));area.field4={field4:0xae4};head.field4=head.field8=head;
 for(const r of[manager.field4,manager.field14]){r.field0=NATIVE_OBERON_REFERENCE_VTABLE;r.field4=r.field8=r;r.fieldc=null;}
 manager.field34=a(16);manager.field38=manager.field3c=1;const row=nativeOberonSceneReferences(manager.field34)[0];row.field0=NATIVE_OBERON_REFERENCE_VTABLE;row.field4=row.field8=row;row.fieldc=area;
 Object.assign(world,{global66a810:manager,getScriptCallbackGlobals:()=>({field378:0,flag19:1}),getPettingGoalTime:()=>stamp(nowMs)});
 createNativePetLifecycle(actor,world).updatePetLifecycle();return actor.execution.field4bd0;
}
test('pregnancy conceived 2038-01-17 becomes due two days later across the boundary',()=>{
 const conceived=utc(2038,0,17,12);assert.ok(stamp(conceived+2*DAY*1000)<0);
 assert.equal(pregnancy(conceived,conceived+2*DAY*1000-1000),0);assert.equal(pregnancy(conceived,conceived+2*DAY*1000),1);assert.equal(pregnancy(conceived,conceived+30*DAY*1000),1);
 assert.equal(pregnancy(utc(2024,0,1),utc(2024,0,3)-1000),0);assert.equal(pregnancy(utc(2024,0,1),utc(2024,0,3)),1);
});

test('age and elapsed-day gates continue across 2038-01-19',()=>{
 const first=stamp(utc(2038,0,10));
 // Mouse+4a0 cockroach age gate: seven whole days since Time First Launched.
 const mouse=nowMs=>{const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),shell={field24:first,field278:0,field368:24000,flag3ef:0},world={...heap.hostServices,getShlGlobals:()=>shell,nextUnixTime:()=>stamp(nowMs),getNativeMouseActivityStackBytes:(_a,n)=>new Uint8Array(n).fill(165),global66a820:{field0:{}}},actor=createNativeMouseSpriteConstruction(world).construct(world.allocateNativePetConstruction(0x3dd4)),refs=world.allocateNativePetConstruction(80);world.global66a7c0=refs;for(let i=0;i<3;i++)heap.writePointer(refs,44+16*i,createNativeMouseSpriteConstruction(world).construct(world.allocateNativePetConstruction(0x3dd4)));world.invokeNativeMouseActivityVirtual=(_a,_t,slot)=>slot===0x43c?0:1;actor.execution.flag3d5c=1;return createNativeMouseActivity(world).canActivate(actor);};
 assert.equal(mouse(utc(2038,0,16)),0);assert.equal(mouse(utc(2038,0,18)),1);assert.equal(mouse(utc(2038,0,20)),1);assert.equal(mouse(utc(2040,0,1)),1);
 // IsRecentlyMated52a000: the last mate stays recent for trait19 whole days.
 const mated=nowMs=>{const traits=Array.from({length:22},()=>({field4:0,field8:0,fieldc:100,flag10:1,flag11:0,flag12:0,field14:0,field18:60,field1c:0}));traits[19].field4=3;const storage=new Uint8Array(24),d=new DataView(storage.buffer);[9,9,9,9,stamp(utc(2038,0,18)),0].forEach((w,i)=>d.setInt32(i*4,w,true));
  const info={field9b0:{field0:[]},field5bb84:{field4:traits},field5bbdc:{field0:storage,field4:1}},actor={execution:{field0:{address:0x5b7e28},field4b64:info,field39b4:1,field39b8:2,field39bc:3,field39c0:4}};actor.execution.field3d44={field14:actor};
  return createNativePetMatchmaker(actor,{nextUnixTime:()=>stamp(nowMs)}).recentlyMated(actor);};
 assert.equal(mated(utc(2038,0,20,12)),true);assert.equal(mated(utc(2038,0,21,12)),false);assert.equal(mated(utc(2040,0,1)),false);
 // 4d982f registry normalization: the elapsed deadline credits trait7 after the boundary.
 const normalize=(old,nowMs)=>{const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),alloc=heap.hostServices.allocateNativePetConstruction,world={...heap.hostServices,mapNativeLoadInfoId:id=>id,getShell:()=>({flag364:0}),nextUnixTime:()=>stamp(nowMs),global6597e4:null},registry=createNativePetRegistry(world,alloc(28));registry.constructDescriptors(1);registry.constructInfos(1);registry.bind();registry.appendDescriptor().field0=3000;
  const info=prepareNativePetzInfoStorage(heap,alloc(0x5bc88));info.field9b0.field0=alloc(396);const ts=nativePetzInfoTraits(info.field9b0.field0);for(const t of ts){t.field0={address:0x5a95bc};t.field4=10;t.field1c=0;}
  Object.assign(info,{field30:old,field34:(old+DAY)|0,field38:old,field3c:(old+DAY)|0,field20:100,field24:100,fieldc:4,field10:7});heap.writePointer(registry.infos.field0,12,info);registry.infos.field4++;createNativePetRegistryNormalization(world).run();return [ts[7].field4,info.field30===info.field34];};
 const old=stamp(utc(2038,0,17));assert.deepEqual(normalize(old,utc(2038,0,18,12)),[10,false]);assert.deepEqual(normalize(old,utc(2038,0,20)),[21,true]);assert.ok(((old+DAY)|0)>0&&stamp(utc(2038,0,20))<0);
});

// A cat that has lived (native-lived-in-pet-fixture.js): its file holds the history the shift moves. Its world's clock
// starts 123 seconds after 1970, so its save time (PetzInfo +0x48) is that; loaded in 2040 the wrapped clock is then
// further than 2^31 seconds from it. This test needs a pet saved before 2038 on a real clock, so it sets that time in its
// own copy (savedAt) and leaves the lived-in world, which other tests share, as it is.
const SAVED=stamp(utc(2037,11,31));
// The save with PetzInfo +0x48 set to `seconds`: the base record (4dc3a0) after the 0x330-byte header reads the 17-byte
// marker, +0x4 (1 byte), +0x8..+0x1c and +0x24, +0x28 (4 each), +0x2c (1) and +0x30..+0x44 (4 each) before +0x48, so
// +0x48 is at 0x330+75 (native-petz-info-base-reading.js lists the offsets in decimal: 72 is 0x48). The two checksums the
// save writes are sums of the written bytes (+31e of the PetzInfo record, +31c of the header that holds +31e): they move
// by the change.
function savedAt(source,seconds){
 const bytes=new Uint8Array(source),view=new DataView(bytes.buffer),sum=(at,n)=>bytes.subarray(at,at+n).reduce((a,b)=>a+b,0),at=0x330+75;
 assert.equal(Buffer.from(bytes.subarray(0x330,0x341)).toString('latin1'),'p.f.magicpetzIII\0');
 const before=sum(at,4),checksum=sum(0x31e,2);view.setInt32(at,seconds,true);
 view.setUint16(0x31e,(view.getUint16(0x31e,true)+sum(at,4)-before)&0xffff,true);
 view.setUint16(0x31c,(view.getUint16(0x31c,true)+sum(0x31e,2)-checksum)&0xffff,true);
 return bytes;
}
test('saved-pet away shift at4d8150 uses the wrapped difference for a pet loaded in 2040',async context=>{
 const lived=await livedInPetBytes();if(!lived){context.skip(LIVED_IN_PET_REQUIRED);return;}
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),bytes=savedAt(lived,SAVED),bodyEnd=Buffer.from(bytes).indexOf(Buffer.from('PFMAGICPETZIII ')),now=stamp(utc(2040,2,2,12));let first=null;
 const view=(x,o)=>{const b=heap.bytes(x,o,4);return new DataView(b.buffer,b.byteOffset,4);};
 const world={...heap.hostServices,...nativePetSaveInputHostServices,...nativePetSaveOutputHostServices,getNativePetSaveStackBytes:n=>new Uint8Array(n).fill(0xa5),global66a598:null,global66a59c:0,getShell:()=>({field278:2}),nextMilliseconds:()=>performance.now()>>>0,
  nextUnixTime(){if(first===null&&input.position===bodyEnd){const history=heap.readPointer(info,0x5bb78),row=heap.readPointer(heap.readPointer(history,0),0);first={data:heap.readPointer(row,8),saved:view(info,0x48).getInt32(0,true)};first.value=view(first.data,0).getInt32(0,true);}return now;}};
 Object.assign(world,createNativeLnzSaveStreamPlatform(world).hostServices);
 const info=constructNativePetzInfo(world.allocateNativePetConstruction(0x5bc88),world),header=world.allocateNativePetConstruction(0x430),input=createNativePetSaveInput(bytes);
 // Stop at the thumbnail allocation, after the history shift (as the existing reader test does).
 const alloc=world.allocateNativePetConstruction,signal=Object.assign(Error('stop before thumbnail'),{nativeCode:1});world.allocateNativePetConstruction=n=>{if(n===8&&input.position===bodyEnd+15)throw signal;return alloc(n);};
 assert.throws(()=>createNativePetSaveDeserialization(world).read(input,header,info,false,new Uint8Array(1),new Uint8Array(1)),e=>e===signal);assert.ok(first);
 // The signed double difference is negative; the wrapped DWORD is the real absence.
 assert.equal(first.saved,SAVED,'the save time the test set');
 const days=Math.trunc(((now-first.saved)|0)*1.1574074074074073e-5);assert.ok(first.saved>0&&now<0&&now-first.saved<0&&days>1,JSON.stringify({saved:first.saved,now,days}));
 assert.equal(days,Math.trunc((utc(2040,2,2,12)/1000-first.saved)/DAY));assert.equal(view(first.data,0).getInt32(0,true),(first.value+Math.imul(days-1,DAY))|0);
});

const PET=ADOPTION_NAMES.adopted; // the name of a pet row of the test's own (tests/petz/test-pets.js)
test('PET save heads and fstat carry wrapped post-2038 file times',async()=>{
 const ms=utc(2040,2,2,12),seconds=stamp(ms);let request;const mounted=[];
 const persistence=await createBrowserNativePetPersistence({store:{loadFiles:async()=>[],commit:async args=>{request=args;return{key:PET.toLowerCase()+'.pet',name:PET+'.pet',path:'C:\\Petz\\Adopted Petz\\'+PET+'.pet',id:'new',stat:args.stat};}},filesystem:{mountFile:f=>mounted.push(f)},now:()=>ms});
 function* save(){return yield{kind:'write',name:PET,relativePath:'\\Adopted Petz\\'+PET+'.pet',bytes:Uint8Array.of(1)};}
 assert.equal(await persistence.save(save()),true);assert.deepEqual(request.stat,{ctime:seconds,mtime:seconds});assert.ok(seconds<0);
 const fsys=createBrowserRuntimeFilesystem({files:[{path:'C:\\Game\\'+PET+'.pet',bytes:Uint8Array.of(1),stat:mounted[0].stat}],currentDirectory:'C:\\Game'}),stream=fsys.hostServices.constructNativePetSaveFileInput('C:\\Game\\'+PET+'.pet',0x81,0x1a4,1),out=new Uint8Array(36);
 assert.equal(fsys.hostServices.nativePetSaveFstat(stream.fileDescriptor,out),0);const d=new DataView(out.buffer);assert.deepEqual([d.getInt32(28,true),d.getInt32(32,true)],[seconds,seconds]);
});
