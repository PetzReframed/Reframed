import {register} from 'node:module';register('./fixtures/legacy-vacuum-candidate/loader.mjs',import.meta.url);
import test from 'node:test';import assert from 'node:assert/strict';
const {createNativeRuntimeMemory}=await import('../../web/shared/native-runtime-memory.js');
const {createNativeActorStorage}=await import('../../web/petz/native-actor-storage.js');
const {nativeLoadInfoStorage}=await import('../../web/petz/native-breed-load-info.js');
const {createNativeFamilyRoomToyFactory}=await import('../../web/petz/native-family-room-toy-factory.js');
const {nativeFamilyRoomToyKind,nativeFamilyRoomToyHostKind,createNativeFamilyRoomToyConstruction}=await import('../../web/petz/native-family-room-toy-construction.js');
const {createNativeActorDeletion}=await import('../../web/petz/native-actor-deletion.js');
const {createNativeLegacyVacuum}=await import('../../web/petz/native-legacy-vacuum.js');
const {createNativeFamilyRoomToyPhases}=await import('../../web/petz/native-family-room-toy-phases.js');
const {createNativeToyUpdateVirtuals}=await import('../../web/petz/native-toy-update-virtuals.js');
const {createNativeFamilyRoomToyInitialization}=await import('../../web/petz/native-family-room-toy-initialization.js');
const {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY:inventory}=await import('../../web/petz/native-family-room-toy-resource-inventory.js');
const module=inventory.find(x=>x.container==='Toyz/Vacuum.toy');
function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),sizes=[],world={...heap.hostServices,global66a094:null,global66a810:{field4c:null,field50:0,field4:{fieldc:{}}},nextRandom:()=>4,getShlGlobals:()=>({flag2d:1}),getNativeLegacyVacuumStackBytes:(_a,n)=>{sizes.push(n);return new Uint8Array(n).fill(0xa5);}},factory=createNativeFamilyRoomToyFactory(world,heap),info=nativeLoadInfoStorage(world.allocateNativePetConstruction(0x430));heap.bytes(info).fill(0);info.field0=14004;return{heap,world,factory,info,sizes};}
const retire=(f,a)=>{createNativeActorDeletion(f.world).invoke(a,a.execution.field0,0,1);f.world.freeNativePetConstruction(f.info);assert.equal(f.heap.stackDiagnostics().frames,0);assert.equal(f.heap.diagnostics().heapAllocations,0);};

test('actual candidate factory builds the compatible 3c8c owner through the original 8B frame and ToySprite-only publication',()=>{const f=fixture(),a=f.factory.getSprite(module,f.info,null),s=a.execution;assert.equal(f.heap.bytes(a).length,0x3c8c);assert.equal(nativeFamilyRoomToyKind(s.field0),'vacuum');assert.equal(nativeFamilyRoomToyHostKind(s.field3430.field0),'vacuum');assert.deepEqual([s.field0.rva,s.field3430.field0.rva,s.field364c.field0.rva,s.field3c80.field0.rva,s.field130.rva,s.field3434.rva],[0x3450,0x341c,0x340c,0x33fc,0x3748,0x3740]);assert.equal(s.field3c80.field4,s.field3c80);assert.deepEqual(f.sizes,[8]);
 assert.deepEqual([s.flag3667,s.flag365d,s.field3c68,s.field3c6c,s.field3c70,s.field3c74,s.flag3c78,s.flag3c79],[1,1,0,0,0,0,0,0]);assert.deepEqual([...f.heap.bytes(a,0x3c7a,6)],Array(6).fill(0),'factory PetzNew memory is zeroed; the ctor never writes padding');
 s.field3c68=-7;const decoded=createNativeActorStorage(f.heap,f.heap.owner(f.heap.resolvePointer(f.heap.token(a))),'alpo').execution;assert.equal(decoded.field0,s.field0);assert.equal(decoded.field3c68,-7,'scalar tail survives pointer roundtrip');s.field3c68=0;assert.throws(()=>createNativeLegacyVacuum(f.world).invoke(a,{...s.field0},0x1ac),/canonical/);
 for(let i=1;i<=4;i++){f.info.field308=i;const x=f.factory.getSprite(module,f.info,null);assert.equal(x.field0.rva,0x3754);f.world.freeNativePetConstruction(x);}f.info.field308=5;assert.equal(f.factory.getSprite(module,f.info,null),null);f.info.field308=0;
 retire(f,a);assert.equal(f.sizes.at(-1),4,'11f0/1220 saved-this frame');});

test('typed ToySprite base failure releases only the head link and leaves the caller allocation to GetSprite',()=>{const f=fixture(),raw=f.world.allocateNativePetConstruction(0x3c8c);f.heap.bytes(raw).fill(0);f.world.constructNativeScriptSprite=()=>{throw Object.assign(Error('typed base'),{nativeCode:3});};assert.throws(()=>createNativeFamilyRoomToyConstruction(f.world).construct(raw,module),e=>e.nativeCode===3);assert.equal(f.heap.stackDiagnostics().frames,0);f.world.freeNativePetConstruction(raw);f.world.freeNativePetConstruction(f.info);assert.equal(f.heap.diagnostics().heapAllocations,0);});

test('FixRects, hold and properties route to the module bodies through update and initialization dispatch',()=>{const f=fixture(),a=f.factory.getSprite(module,f.info,null),s=a.execution,v=createNativeToyUpdateVirtuals(f.world);Object.assign(s,{field140:100,field144:200,field148:180,field14c:260});v(a,s.field0,0x1ac,0);assert.deepEqual([s.field3c68,s.field3c6c,s.field3c70,s.field3c74],[155,235,205,285]);
 s.field3c68=0;createNativeFamilyRoomToyInitialization(f.world).invoke(a,s.field0,0x1ac,0);assert.equal(s.field3c68,155,'initialization FixRects is the module body, not the generic no-op');
 const out={};assert.deepEqual(v(a,s.field0,0x204,out),{field0:300,field4:300});
 const draws=[];f.world.nextRandom=()=>{draws.push(f.heap.stackDiagnostics().frames);return 8;};s.field3c38=null;createNativeFamilyRoomToyInitialization(f.world).invoke(a,s.field0,0x2e4,1,null);assert.deepEqual([2,6,7,8,9,10,26].map(i=>s['field'+(0x3ac4+i*4).toString(16)]),[84,0,15,100,100,30,17]);assert.equal(draws.length,2);
 retire(f,a);});

test('Area exit P5 +1b0 reaches the Vacuum inherited FixSound bare RET and changes nothing',async()=>{const{createNativeAreaActivation}=await import('../../web/petz/native-area-activation.js');const{createNativeAreaStorage}=await import('../../web/petz/native-area-construction.js');
 const f=fixture(),a=f.factory.getSprite(module,f.info,null),s=a.execution;s.flag3c78=1;s.flag3c79=1;s.field3c68=11;const before=[...f.heap.bytes(a)];
 const raw=f.world.allocateNativePetConstruction(0xaf4);raw.fill(0);const area=createNativeAreaStorage(f.heap,raw),table={address:123},slots=[];area.field0=table;area.field110=f.world.allocateNativePetConstruction(4);f.heap.pointerWords(area.field110)[0]=a;area.field114=area.field118=1;
 Object.assign(f.world,{getNativeApplicationGlobals:()=>({field24:null,flag30:1}),global66a338:{cursor:true},global66ac48:null,isNativeSceneActorUnavailable:()=>false,invokeNativeAreaActivationVirtual:(_r,captured,slot)=>{assert.equal(captured,table);slots.push(slot);return 0;}});
 createNativeAreaActivation(f.world).exit(area);assert.deepEqual(slots,[0x90,0x80]);assert.deepEqual([...f.heap.bytes(a)],before);
 f.world.freeNativePetConstruction(area.field110);f.world.freeNativePetConstruction(raw);retire(f,a);});

test('captured Host update runs ToySprite update, its film refresh, then the 44B mouse query',()=>{const f=fixture(),a=f.factory.getSprite(module,f.info,null),s=a.execution,host=s.field3430.field0,events=[];f.world.runNativeFamilyRoomToyBaseUpdate=function*(){events.push('base');yield 'base';};f.world.invokeNativeFamilyRoomToyUpdateVirtual=(actor,table,slot)=>{events.push(slot);if(slot===0x28)return{field0:0,field4:0,field8:10,fieldc:10};};f.world.enumerateNativeLegacyVacuumScene=(_s,out)=>{out.field4=0;};
 const task=createNativeFamilyRoomToyPhases(f.world).invokeHostTask(a,host,8);assert.equal(task.next().value,'base');assert.deepEqual(f.heap.stackDiagnostics(),{frames:1,bytes:44});assert.equal(task.next().done,true);assert.deepEqual(events,['base',0x1f8,0x28]);assert.equal(f.heap.stackDiagnostics().frames,0);
 delete f.world.invokeNativeFamilyRoomToyUpdateVirtual;delete f.world.runNativeFamilyRoomToyBaseUpdate;retire(f,a);});

test('scene Added keeps ToySprite added and stops sounds only through a live XSound mixer',()=>{const f=fixture(),a=f.factory.getSprite(module,f.info,null),s=a.execution,seen=[];f.world.addNativeLegacyVacuumBase=(x,p)=>seen.push(['base',x===a,p]);Object.assign(f.world,{getNativeSoundMixerGlobals:()=>({field662070:'lock',field65b390:0}),enterCriticalSection:l=>seen.push(['enter',l]),leaveCriticalSection:l=>seen.push(['leave',l])});
 const api=createNativeLegacyVacuum(f.world);s.field28=null;api.added(a,'scene');assert.deepEqual(seen,[['base',true,'scene']]);seen.length=0;s.field28={};api.added(a,'scene');assert.deepEqual(seen,[['base',true,'scene'],['enter','lock'],['leave','lock']]);seen.length=0;f.world.releaseNativeLegacyVacuumBase=(x,g,r)=>seen.push(['release',g,r]);api.dropped(a,'g','r');assert.deepEqual(seen,[['enter','lock'],['leave','lock'],['release','g','r']]);
 s.field28=null;retire(f,a);});
