import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {nativeLoadInfoStorage} from '../../web/petz/native-breed-load-info.js';
import {createNativeFamilyRoomToyFactory} from '../../web/petz/native-family-room-toy-factory.js';
import {nativeFamilyRoomToyKind,nativeFamilyRoomToyHostKind} from '../../web/petz/native-family-room-toy-construction.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY} from '../../web/petz/native-family-room-toy-resource-inventory.js';
import {createNativeSpriteBask,NATIVE_SPRITE_BASK_SLOTS} from '../../web/petz/native-sprite-bask.js';
import {isNativePillowFilmstripTable,nativePillowFilmstripTables} from '../../web/petz/native-toy-resource-initialization.js';
// EXE Sprite_Bask through Nest Bed.toy: GetSprite 10001440, InitToy 100012e0,
// +40 10001560, +2a8 10001360; EXE GetDropTest 493450, SetRects 4939c0,
// GetInBasketPoint 4932c0, GetCenterLipPoint 4932f0, FixRects 493730.
const module=NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY.find(m=>m.container==='Toyz/Nest Bed.toy');
const draws=list=>{const queue=[...list];return()=>{if(!queue.length)throw Error('unexpected rand');return queue.shift()*4;};};
function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),calls=[],shell={field2f8:0,field2fc:0};
 const world={...heap.hostServices,nextRandom:()=>0,getShlGlobals:()=>shell,getNativeSpriteBaskStackBytes:(_a,n)=>new Uint8Array(n).fill(0xa5)};
 const make=()=>{const info=nativeLoadInfoStorage(world.allocateNativePetConstruction(0x430));info.field308=0;info.field0=7;return createNativeFamilyRoomToyFactory(world,heap).getSprite(module,info,null);};
 const bed=make(),s=bed.execution;
 const place=(a,l,t,r,b)=>{const x=a.execution;x.field140=l;x.field144=t;x.field148=r;x.field14c=b;};
 const v=(actor,table,slot,...args)=>{calls.push([actor,slot,...args]);if(slot===0x1a8)return 1;};
 return{heap,world,bed,s,shell,calls,make,place,api:createNativeSpriteBask(world,v)};
}

test('Nest Bed builds a Sprite_Bask with the module tables and a cleared inner rectangle',()=>{
 const {s,bed,heap}=fixture();
 assert.equal(nativeFamilyRoomToyKind(s.field0),'bask');assert.equal(nativeFamilyRoomToyHostKind(s.field3430.field0),'bask');
 assert.deepEqual([s.field0.rva,s.field3430.field0.rva,s.field364c.field0.rva,s.field130.rva,s.field3434.rva],[0x24fc,0x24c8,0x24b8,0x27f8,0x27f0]);
 assert.equal(heap.bytes(bed).length,0x3c84);assert.equal(s.flag365d,1);
 for(const o of[0x3c68,0x3c6c,0x3c70,0x3c74])assert.equal(s['field'+o.toString(16)],0);
 assert.ok(isNativePillowFilmstripTable(nativePillowFilmstripTables(module).root));
 assert.deepEqual(NATIVE_SPRITE_BASK_SLOTS,[0x40,0x1a4,0x1a8,0x1ac,0x1cc,0x240,0x244,0x248,0x24c,0x2a8,0x2e8,0x2ec,0x2f0]);
});

test('InitToy sets the Nest Bed adjectives only on the first initialization',()=>{
 const f=fixture(),set=[];f.api.properties(f.bed,1,(i,v)=>set.push([i,v]));
 assert.deepEqual(set,[[2,2],[6,9],[7,12],[8,100],[9,40],[10,30],[0x13,20],[0x1a,20]]);f.api.properties(f.bed,0,()=>assert.fail());
});

test('+40 centres the draw rectangle on the point, GetInBasketPoint and GetCenterLipPoint drop 50 and 35, the class queries answer true and the cleanup order is 2',()=>{
 const f=fixture();f.place(f.bed,100,200,201,301);const out={};f.api.invoke(f.bed,f.s.field0,0x40,out,300,400);
 assert.deepEqual([f.s.field140,f.s.field144,f.s.field148,f.s.field14c],[250,350,351,451]);assert.deepEqual(out,{field0:300,field4:400});assert.deepEqual(f.calls.at(-1).slice(1),[0x4c,1]);
 const p={};f.api.invoke(f.bed,f.s.field0,0x248,p);assert.deepEqual(p,{field0:300,field4:450});f.api.invoke(f.bed,f.s.field0,0x24c,p);assert.deepEqual(p,{field0:300,field4:435});
 for(const slot of[0x1a8,0x240,0x244])assert.equal(f.api.invoke(f.bed,f.s.field0,slot),1);assert.equal(f.api.invoke(f.bed,f.s.field0,0x2ec),2);
});

test('SetRects keeps a child 20 pixels inside the sides and gives it the basket bottom as its grab rectangle',()=>{
 const f=fixture(),toy=f.make();Object.assign(f.s,{field3c68:100,field3c6c:200,field3c70:300,field3c74:240});
 f.place(toy,90,180,130,230);f.api.setRects(f.bed,toy,1);
 // left 90 -> 120 (+30); top 180 < 200 -> +20; bottom 250 <= 250 stays.
 assert.deepEqual([toy.execution.field140,toy.execution.field144,toy.execution.field148,toy.execution.field14c],[120,200,160,250]);
 const g=[0x3bb0,0x3bb4,0x3bb8,0x3bbc].map(o=>toy.execution['field'+o.toString(16)]);assert.deepEqual(g,[120,200,160,240]);
 f.place(toy,290,300,330,330);f.api.setRects(f.bed,toy,0);assert.deepEqual([toy.execution.field140,toy.execution.field148],[290,330]);
});

test('GetDropTest takes a Baskable sprite whose centre or the cursor is inside, only while the basket lies in an Area',()=>{
 const f=fixture(),toy=f.make(),area={};Object.assign(f.s,{field3c68:100,field3c6c:200,field3c70:300,field3c74:240});f.place(toy,140,210,160,230);
 f.world.castNativeAreaHost=h=>h===area?h:null;f.s.field3b64=null;assert.equal(f.api.dropTest(f.bed,toy),0);
 f.s.field3b64=area;toy.execution.flag365c=1;assert.equal(f.api.dropTest(f.bed,toy),2);toy.execution.flag365c=0;assert.equal(f.api.dropTest(f.bed,toy),1);
 f.place(toy,0,0,10,10);assert.equal(f.api.dropTest(f.bed,toy),0);f.shell.field2f8=150;f.shell.field2fc=220;assert.equal(f.api.dropTest(f.bed,toy),1);
});

test('FixRects (forced) takes the inner rectangle 55 below the top and 40 high in an Area, and the bed grab rectangle ends at that top',()=>{
 const f=fixture(),area={};f.place(f.bed,100,200,300,330);f.s.field3b64=area;f.world.castNativeAreaHost=h=>h===area?h:null;
 f.world.enumerateNativeSpriteBaskChildren4c0c90=(host,vector)=>{assert.equal(host,f.s.field3430);vector.field4=0;return 0;};
 const api=createNativeSpriteBask(f.world,(a,t,slot,...args)=>{if(slot===0x238)return 0;if(slot===0x28)return{field0:a.execution.field140,field4:a.execution.field144,field8:a.execution.field148,fieldc:a.execution.field14c};if(slot===0x23c)return;throw Error('slot '+slot.toString(16));});
 api.fixRects(f.bed,1);assert.deepEqual([f.s.field3c68,f.s.field3c6c,f.s.field3c70,f.s.field3c74],[100,255,300,295]);
 assert.deepEqual([0x3bb0,0x3bb4,0x3bb8,0x3bbc].map(o=>f.s['field'+o.toString(16)]),[100,200,300,255]);
});

test('PlayFoleySound: lifting plays 3 or 4, drops and slides the surface sound then 0..2',()=>{
 const f=fixture();f.world.nextRandom=draws([1]);f.api.foley(f.bed,0,0);assert.deepEqual(f.calls.at(-1).slice(1,3),[0x2a4,f.calls.at(-1)[2]]);assert.equal(f.calls.at(-1)[3],4);
 f.world.nextRandom=draws([5]);f.api.foley(f.bed,4,0);assert.deepEqual(f.calls.slice(-2).map(c=>c[1]),[0x2ac,0x2a4]);assert.equal(f.calls.at(-1)[3],2);
});


test('actual basket Match excludes unavailable children without an injected predicate and preserves explicit predicate ownership',()=>{
 for(const custom of[false,true]){const f=fixture(),child=f.make(),host=f.s.field3430;host.flag8=1;host.field114=1;host.field110=f.world.allocateNativePetConstruction(4);f.heap.writePointer(host.field110,0,child);child.execution.flag1c8=1;let calls=0;if(custom)f.world.invokeNativeSceneCandidatePredicate=(_p,_t,slot,a)=>{assert.equal(slot,0xc);assert.equal(a,child);calls++;return null;};const before=f.heap.diagnostics().heapAllocations;f.api.putStuffInShelf(f.bed);assert.equal(calls,Number(custom));assert.equal(f.heap.readPointer(host.field110,0),child);assert.equal(f.heap.diagnostics().heapAllocations,before);assert.equal(f.heap.stackDiagnostics().frames,0);}
});


test('basket FixRects forwards a real child dirty region including its manager tail',()=>{const f=fixture(),child=f.make(),host=f.s.field3430;f.world.getNativeRegionAddStackBytes=n=>new Uint8Array(n);f.world.getShell=()=>({field28c:0,field294:1024,field288:0,field290:768});host.flag8=1;host.field114=1;host.field110=f.world.allocateNativePetConstruction(4);f.heap.writePointer(host.field110,0,child);f.place(child,10,20,30,40);f.api.fixRects(f.bed,0);assert.equal(f.heap.stackDiagnostics().frames,0);const region=f.heap.bytes(f.bed,0x160,0x34);assert.ok(new DataView(region.buffer,region.byteOffset,region.length).getInt32(4,true)>0);assert.deepEqual([child.execution.field140,child.execution.field144,child.execution.field148,child.execution.field14c],[10,20,30,40]);});
