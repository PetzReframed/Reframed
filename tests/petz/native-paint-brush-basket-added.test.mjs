import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeFamilyRoomToyFactory} from '../../web/petz/native-family-room-toy-factory.js';
import {nativeLoadInfoStorage} from '../../web/petz/native-breed-load-info.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY as inventory} from '../../web/petz/native-family-room-toy-resource-inventory.js';
import {createNativeSpriteBask} from '../../web/petz/native-sprite-bask.js';
import {createNativePaintBrush} from '../../web/petz/native-paint-brush.js';
import {createNativeToyUpdateVirtuals} from '../../web/petz/native-toy-update-virtuals.js';
import {createNativeActorDeletion} from '../../web/petz/native-actor-deletion.js';
function fixture(parentKind){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,nextRandom:()=>0,nextUnixTime:()=>123,getNativeNullSprite:()=>null,getShlGlobals:()=>({flag2c:0,flag2d:1}),global66a810:{field4c:null,field50:0},getNativePaintLifecycleStackBytes:(_a,n)=>new Uint8Array(n),getNativePaintBrushStackBytes:(_a,n)=>new Uint8Array(n)};
 const factory=createNativeFamilyRoomToyFactory(world,heap),info=nativeLoadInfoStorage(world.allocateNativePetConstruction(0x430));
 const make=(path,selector,id,flags)=>{heap.bytes(info).fill(0);info.field308=selector;info.field0=id;info.field314=flags;return factory.getSprite(inventory.find(x=>x.container===path),info,null);};
 const brush=make('Toyz/Paint Can.toy',1,10035,1),parent=parentKind==='can'?make('Toyz/Paint Can.toy',0,10034,3):make(parentKind==='nest'?'Toyz/Nest Bed.toy':'Toyz/Wicker Basket.toy',0,10036,3),host=parent.execution.field3430;
 if(parentKind!=='can')createNativeSpriteBask(world).properties(parent,1,(index,value)=>{parent.execution['field'+(0x3ac4+index*4).toString(16)]=value;});
 const children=world.allocateNativePetConstruction(4);heap.writePointer(children,0,brush);Object.assign(host,{field110:children,field114:1,flag8:1});brush.execution.field3b64=host;
 world.castNativeHost=(a,h,type)=>{assert.equal(a,brush);assert.equal(h,host);assert.equal(type,'AlpoSprite');return parent;};
 const invoke=createNativeToyUpdateVirtuals(world),calls=[];
 // Dirty publication is a rendering boundary only; every predicate/color dispatch is real.
 const dispatch=(a,t,slot,...args)=>{calls.push([a===parent?'parent':'brush',slot,...args]);if(a===brush&&slot===0x4c)return;return invoke(a,t,slot,...args);};
 return {heap,world,brush,parent,host,calls,api:createNativePaintBrush(world,dispatch),close(){host.flag8=0;host.field114=0;host.field110=null;world.freeNativePetConstruction(children);for(const a of[brush,parent]){a.execution.field3b64=null;a.execution.field3c24=null;a.execution.field3c60=null;createNativeActorDeletion(world).invoke(a,a.execution.field0,0,1);}world.freeNativePetConstruction(info);}};
}
test('real Brush Added screens a Wicker Basket without stealing ownership or inheriting paint',()=>{
 const f=fixture('basket'),b=f.brush.execution,p=f.parent.execution; b.field3c6c=11;
 try{const before=f.heap.diagnostics().heapAllocations;f.api.added(f.brush,f.host);
 assert.equal(p.field3acc,2);assert.deepEqual(f.calls,[['parent',0x68],['parent',0x18c,2]]);assert.equal(b.field3c6c,11);assert.equal(b.field3b64,f.host);assert.equal(f.host.field114,1);assert.equal(f.heap.readPointer(f.host.field110,0),f.brush);assert.equal(p.flag1c8,0);
 assert.equal(f.heap.stackDiagnostics().frames,0);assert.equal(f.heap.diagnostics().heapAllocations,before);
 }finally{f.close();}
});
test('deleted Basket stops the real predicate before the adjective read',()=>{
 const f=fixture('basket');f.parent.execution.flag1c8=1;
 try{f.api.added(f.brush,f.host);assert.deepEqual(f.calls,[['parent',0x68]]);assert.equal(f.brush.execution.field3c6c,7);assert.equal(f.brush.execution.field3b64,f.host);assert.equal(f.heap.stackDiagnostics().frames,0);}finally{f.close();}
});
test('real Brush Added still inherits a Paint Can color after the same predicate',()=>{
 const f=fixture('can');f.parent.execution.field3acc=20;f.parent.execution.field3c7c=3;f.brush.execution.field3c6c=11;
 // Non-sprite films exercise native SetColor without introducing unrelated image resources.
 f.brush.execution.flag3666=0;f.brush.execution.field3c24={fieldc:0};f.brush.execution.field3c60={fieldc:0};
 try{f.api.added(f.brush,f.host);assert.equal(f.brush.execution.field3c6c,3);assert.equal(f.brush.execution.field3b64,f.host);assert.deepEqual(f.calls,[['parent',0x68],['parent',0x18c,2],['parent',0x2ec],['brush',0x2ec,3]]);assert.equal(f.heap.stackDiagnostics().frames,0);}finally{f.close();}
});

test('canonical Wicker and Nest inherited deletion queries preserve the raw byte and reject copied tables',()=>{
 for(const kind of ['basket','nest']){const f=fixture(kind);try{const a=f.parent,invoke=createNativeToyUpdateVirtuals(f.world);for(const value of [0,1,254]){a.execution.flag1c8=value;assert.equal(invoke(a,a.execution.field0,0x68),value);}
 assert.throws(()=>invoke(a,{...a.execution.field0},0x68),/unknown|Unknown/);
 }finally{f.close();}}
});
