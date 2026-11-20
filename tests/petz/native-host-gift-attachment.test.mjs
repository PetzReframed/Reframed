import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeAreaStorage} from '../../web/petz/native-area-construction.js';
import {createNativeMouseSpriteConstruction} from '../../web/petz/native-mouse-sprite-construction.js';
import {nativeWildWestAreaTables,NATIVE_WILD_WEST_MODULE_SHA256} from '../../web/petz/native-wild-west-area-construction.js';
import {nativeCircusAreaTables,NATIVE_CIRCUS_MODULE_SHA256} from '../../web/petz/native-circus-area-construction.js';
import {createNativeWildWestHost} from '../../web/petz/native-wild-west-host.js';
import {createNativeCircusHost} from '../../web/petz/native-circus-host.js';

// Source host creation/download/goal scheduling are isolated here. Both actual
// constructed CharacterSprite receivers execute the inherited attachment body,
// ScriptSprite attachment, holder links and native Host transfer without an
// attach override. This distinguishes enabled/mode/action, not just argument count.
for(const circus of[false,true])test(`${circus?'Circus':'Wild West'} gift default attachment keeps all seven native arguments and actual reciprocal ownership`,()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,getNativeRegionAddStackBytes:n=>new Uint8Array(n),getNativeWildWestHostStackBytes:(_a,n)=>new Uint8Array(n),getNativeCircusHostStackBytes:(_a,n)=>new Uint8Array(n),global66ab54:null,global66a810:{field4:{fieldc:null}},global66a820:{field114:0,field110:[]}},make=()=>createNativeMouseSpriteConstruction(world).construct(world.allocateNativePetConstruction(0x3dd4)),host=make(),toy=make(),cursor=make();
 world.global66a338=cursor;world.global66acf8=cursor;world.resolveReferenceLinkHead=(a,o)=>(a.execution??a)['field'+o.toString(16)];host.execution.field3d50={field0:{address:0x5bf1ec}};toy.execution.flag3667=1;toy.execution.field3d00.field4=0;
 const area=createNativeAreaStorage(heap,world.allocateNativePetConstruction(circus?0xcc8:0xcb0),circus?'circus':'wildWest'),module={container:circus?'Area/Circus.env':'Area/Wild West.env',sha256:circus?NATIVE_CIRCUS_MODULE_SHA256:NATIVE_WILD_WEST_MODULE_SHA256},tables=(circus?nativeCircusAreaTables:nativeWildWestAreaTables)(module);area.field0=tables.root;area.flagc84=0;area.fieldc6c.field0=tables.hostLink;area.fieldc6c.field4=area.fieldc6c;area.fieldc6c.field8=area.fieldc6c;area.fieldc6c.fieldc=null;if(!circus)area.field9d4=world.allocateNativePetConstruction(24);
 const prefix=circus?'Circus':'WildWest';world['createNative'+prefix+'HostCharacter']=()=>host;world['loadNative'+prefix+'Gift']=()=>toy;world.castNativeHostToyDownload=()=>toy;world['invokeNative'+prefix+'GiftVirtual']=(_a,_t,slot)=>assert.ok([0x2d8,0x274].includes(slot));world['moveNative'+prefix+'GiftHere']=()=>{};world['invokeNative'+prefix+'HostPetVirtual']=(_a,_t,slot,...args)=>{assert.equal(slot,0xe8);assert.deepEqual(args,[3]);return 0;};world['clearNative'+prefix+'HostGoals']=()=>{};world['addNative'+prefix+'HostGoal']=(_a,g)=>{assert.equal(g.field4,42);assert.equal(g.field8.fieldc,toy);};world.nextRandom=()=>0;
 (circus?createNativeCircusHost:createNativeWildWestHost)(world).makeHost(area);
 assert.ok(host.execution.field32fc===toy);assert.ok(host.execution.field330c===toy);assert.ok(toy.execution.field3320===host);assert.ok(toy.execution.field3b64===host.execution.field3430);assert.equal(host.execution.field3430.field114,1);assert.equal(heap.readPointer(host.execution.field3430.field110,0),toy);assert.equal(heap.readPointer(host.execution.field329c.field0,12),toy);assert.deepEqual(heap.stackDiagnostics(),{frames:0,bytes:0});
});

// Execute the exact Arabia giveGem wrapper with real constructed receivers and
// inherited attachment. Loading/ball lookup/Area insertion are isolated seams;
// no replacement of the attachment or its reciprocal ownership operations.
test('Arabia original gift wrapper preserves GetBall RET4 and all seven attachment arguments',async()=>{
 const {readFileSync}=await import('node:fs');
 const {nativeRuntimeMemoryFor}=await import('../../web/shared/native-runtime-memory.js');
 const {createNativePetPickupAttachment}=await import('../../web/petz/native-pet-pickup-attachment.js');
 const source=readFileSync(new URL('../../web/petz/native-arabia-lifecycle.js',import.meta.url),'utf8');
 const start=source.indexOf(' function giveGem(host,name){'),end=source.indexOf(' function assign2(',start);assert.ok(start>=0&&end>start);
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,getNativeRegionAddStackBytes:n=>new Uint8Array(n),global66ab54:null,global66a810:{field4:{fieldc:null}},global66a820:{field114:0,field110:[]}};
 const make=()=>createNativeMouseSpriteConstruction(world).construct(world.allocateNativePetConstruction(0x3dd4)),host=make(),toy=make(),cursor=make();world.global66a338=cursor;world.global66acf8=cursor;world.resolveReferenceLinkHead=(a,o)=>(a.execution??a)['field'+o.toString(16)];toy.execution.flag3667=1;toy.execution.field3d00.field4=0;
 const calls=[];
 const giveGem=Function('nativeRuntimeMemoryFor','loadToy','cstring','toyVirtual','createNativeSceneMembership','createNativeFrameConstraints','createNativePetPickupAttachment','createNativeToyUpdateVirtuals','world','const nil=x=>x===null||x===0;'+source.slice(start,end)+';return giveGem;')(
  nativeRuntimeMemoryFor,(_heap,path)=>{assert.equal(_heap,heap);assert.equal(path,'\\Resource\\Toyz\\ScarabA.toy');return toy;},x=>x,
  (a,slot,...args)=>{assert.equal(a,toy);assert.equal(slot,0x2d8);assert.deepEqual(args,[1,0]);calls.push('init');},
  ()=>({addToCurrent:(m,a,index)=>{assert.equal(m,world.global66a810);assert.equal(a,toy);assert.equal(index,-1);calls.push('move');}}),
  ()=>({invoke:(a,t,slot,...args)=>{assert.equal(a,host);assert.equal(slot,0xe8);calls.push(['ball',...args]);return 0;}}),
  createNativePetPickupAttachment,()=>((a,t,slot,owner)=>{assert.equal(a,toy);assert.equal(slot,0x274);assert.equal(owner,host);calls.push('used');}),world);
 assert.equal(giveGem(host,'ScarabA'),toy);
 assert.ok(host.execution.field330c===toy,'forward attachment');assert.ok(toy.execution.field3320===host,'reciprocal attachment');
 assert.equal(host.execution.field3310,0);assert.equal(toy.execution.field3310,-1);assert.equal(toy.execution.field3b64,host.execution.field3430);
 assert.equal(heap.readPointer(host.execution.field329c.field0,12),toy);assert.deepEqual(calls,['init','move',['ball',3],'used']);assert.deepEqual(heap.stackDiagnostics(),{frames:0,bytes:0});
});
