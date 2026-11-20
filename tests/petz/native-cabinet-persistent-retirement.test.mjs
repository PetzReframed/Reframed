import test from 'node:test';import assert from 'node:assert/strict';
import{createNativeRuntimeMemory}from'../../web/shared/native-runtime-memory.js';
import{createNativeKitchenCabinet}from'../../web/petz/native-kitchen-cabinet.js';
import{NATIVE_KITCHEN_MODULE_SHA256}from'../../web/petz/native-kitchen-construction.js';
import{createNativePaintLifecycle}from'../../web/petz/native-paint-lifecycle.js';
import{NATIVE_PAINT_ACTORS}from'../../web/petz/native-paint-module.js';
import{createNativeAlpoDestruction}from'../../web/petz/native-alpo-destruction.js';
import{createNativeActorRemoval}from'../../web/petz/native-actor-removal.js';
import{createNativeSceneMembership}from'../../web/petz/native-scene-membership.js';
import{createNativeToyUpdateVirtuals}from'../../web/petz/native-toy-update-virtuals.js';
import{createNativeAreaConstruction}from'../../web/petz/native-area-construction.js';
import{createNativeFamilyRoomToyDestruction}from'../../web/petz/native-family-room-toy-destruction.js';
import{markNativePersistentRetirement,nativePersistentRetirement}from'../../web/petz/native-persistent-retirement.js';
// Actual heap-backed owners, Host/+6c/Crib and Paint destruction; option I/O records exact keys.
function fixture(persistent,closing){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),shell={flag2c:1,field30:1,flag2d:Number(closing)},events=[],queue=[],world={...heap.hostServices,global66a094:null,global66a810:{field4c:null,field50:0,field4:{fieldc:null}},getShlGlobals:()=>shell,getNativeShellGlobalStorage:()=>({global668a84:{flag10:0}}),getNativePaintLifecycleStackBytes:(_a,n)=>new Uint8Array(n),getNativeKitchenCabinetStackBytes:(_a,n)=>new Uint8Array(n),resolveReferenceLinkHead:(a,o)=>a.execution['field'+o.toString(16)],notifyNativeSceneMembership:()=>{},notifyNativeActorSceneMembership:()=>{},notifyNativeAlpoDestruction4cefd0:()=>{}};
 const alloc=world.allocateNativePetConstruction,api=createNativeAlpoDestruction(world),invoke=createNativeToyUpdateVirtuals(world),paint=createNativePaintLifecycle(world,invoke),cab=createNativeKitchenCabinet(world).construct(alloc(0x3cd4),{container:'Area/Kitchen.env',sha256:NATIVE_KITCHEN_MODULE_SHA256}),can=paint.construct(alloc(NATIVE_PAINT_ACTORS.can.size),'can'),brush=paint.construct(alloc(NATIVE_PAINT_ACTORS.brush.size),'brush');
 const name=(a,n,id)=>{heap.bytes(a).set(Buffer.from(n+'\0'),0x3696);a.execution.field3694=id;a.execution.field39a8=0;a.execution.field3430.flag8=1;a.execution.field3430.field9.fill(0);a.execution.field3430.field9.set(Buffer.from(n+' '+id+'\0'));};name(cab,'Cabinet',5000);name(can,'Paint Can',141);name(brush,'Paint Brush',142);cab.execution.field3430.flag10a=Number(persistent);can.execution.field3c7c=3;brush.execution.field3c6c=3;
 // Canonical membership links and vector ownership; film notifications are out of scope.
 world.getNativeAreaConstructionScratch=()=>new Uint8Array(0x34);world.nextRandom=()=>20;world.getScriptCallbackGlobals=()=>shell;shell.field4fc=0;const crib=createNativeAreaConstruction(world).construct(alloc(0xaf4),1);world.global66a810.field4.fieldc=crib;can.execution.flag3b68=1;brush.execution.flag3b68=1;
 const membership=createNativeSceneMembership(world);membership.moveToArea(world.global66a810,can,cab.execution.field3430,-1);membership.moveToArea(world.global66a810,brush,can.execution.field3430,-1);
 world.findNativeArea4ced30=()=>crib;
 world.moveNativeActorToArea=(_manager,a,target)=>{assert.equal(target,crib);events.push(['crib',a.execution.field3694]);membership.moveToArea(world.global66a810,a,target,-1);assert.equal(a.execution.field3b58.fieldc,crib);};
 world.saveNativeAlpoHost4c18d0=(host,persist)=>events.push(['host-save',String.fromCharCode(...host.field9).split('\0')[0],persist]);
 world.removeNativeAlpoHostOption477fd0=key=>events.push(['remove-host',key]);
 world.removeNativePaintColorOption=(_owner,key)=>events.push(['remove-color',Buffer.from(key).toString().split('\0')[0]]);
 world.writeNativePaintColorOption=(_owner,key,bytes)=>events.push(['write-color',Buffer.from(key).toString().split('\0')[0],Array.from(bytes)]);
 function retire(a){const kind=a===can?'can':'brush';paint.destroy(a,kind,createNativeFamilyRoomToyDestruction(world).destroyToy);assert.equal(nativePersistentRetirement(a),false,'final Alpo destruction clears inherited intent');}
 world.invokeNativeAlpoDestructionVirtual=(a,table,slot,value)=>{events.push(['dispatch',a.execution.field3694,slot,value]);if(slot===0x6c){createNativeActorRemoval(world).invoke(a,table,slot,value);queue.push(a);}else{assert.equal(slot,0);retire(a);}};
 return{heap,world,shell,events,queue,api,cab,can,brush,retire};
}
for(const[persistent,closing]of[[true,false],[false,false],[false,true]])test(`persistent=${persistent} wholeClose=${closing} retains appropriate keyed state and deferred order`,()=>{
 const f=fixture(persistent,closing);f.api.destroyHost(f.cab,f.cab.execution.field3430);const markedBeforeDrain=nativePersistentRetirement(f.can);
 if(!closing){assert.equal(f.queue[0],f.can);assert.equal(f.can.execution.flag1c8,1);assert.equal(f.shell.flag2d,0);assert.equal(nativePersistentRetirement(f.brush),false,'inherit only when its own parent retires');while(f.queue.length)f.retire(f.queue.shift());}
 const expected=persistent||closing?1:0;
 assert.deepEqual(f.events.filter(x=>x[0]==='host-save').map(x=>x[2]),[expected,expected,expected]);
 if(!closing)assert.equal(markedBeforeDrain,persistent,'intent survives until deferred drain');
 assert.equal(f.events.filter(x=>x[0]==='write-color').length,expected?2:0);
 assert.equal(f.events.filter(x=>x[0]==='remove-color').length,expected?0:2);
 const colors=f.events.filter(x=>x[0]===(expected?'write-color':'remove-color'));assert.deepEqual(colors.map(x=>x[1]),["Paint Can 141's Paint Color","Paint Brush 142's Paint Color"]);if(expected)assert.deepEqual(colors.map(x=>x[2]),[[3,0,0,0],[3,0,0,0]]);
 assert.equal(f.events.filter(x=>x[0]==='remove-host').length,expected?0:3);
 assert.equal(f.shell.flag2d,Number(closing));assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('cancelled deferred removal clears inherited intent before later ordinary destruction',()=>{
 const f=fixture(true,false);f.api.destroyHost(f.cab,f.cab.execution.field3430);
 assert.equal(nativePersistentRetirement(f.can),true);assert.equal(f.can.execution.flag1c8,1);
 createNativeActorRemoval(f.world).invoke(f.can,f.can.execution.field0,0x6c,0);
 assert.equal(nativePersistentRetirement(f.can),false);assert.equal(f.can.execution.flag1c8,0);
 assert.equal(f.can.execution.field3430.flag10a,0,'no persistent Host flag was changed');
 f.events.length=0;while(f.queue.length)f.retire(f.queue.shift());
 assert.deepEqual(f.events.filter(x=>x[0]==='host-save').map(x=>x[2]),[0,0]);
 assert.deepEqual(f.events.filter(x=>x[0]==='remove-color').map(x=>x[1]),["Paint Can 141's Paint Color","Paint Brush 142's Paint Color"]);
});

test('native keyed-write failure still reaches final Alpo cleanup and clears intent',()=>{
 const f=fixture(false,false),error=Object.assign(Error('selected option write failure'),{nativeCode:7});
 markNativePersistentRetirement(f.can);f.world.writeNativePaintColorOption=()=>{throw error;};
 assert.throws(()=>f.retire(f.can),e=>e===error);
 assert.equal(nativePersistentRetirement(f.can),false);assert.equal(f.heap.stackDiagnostics().frames,0);
});

for(const [label,exclude,removedColors] of [
 ['unsaveable',a=>a.execution.flag366a=0,["Paint Brush 142's Paint Color"]],
 ['already deleted',a=>a.execution.flag1c8=1,["Paint Can 141's Paint Color","Paint Brush 142's Paint Color"]],
 ['excluded options',a=>a.execution.field39a8|=0x200,["Paint Brush 142's Paint Color"]],
])test(`persistent parent does not retain ${label} child or its descendants`,()=>{
 const f=fixture(true,false);exclude(f.can);f.api.destroyHost(f.cab,f.cab.execution.field3430);
 assert.equal(nativePersistentRetirement(f.can),false);assert.equal(f.can.execution.flag1c8,1);
 while(f.queue.length)f.retire(f.queue.shift());
 assert.deepEqual(f.events.filter(x=>x[0]==='host-save').map(x=>x[2]),[1,0,0]);
 assert.equal(f.events.filter(x=>x[0]==='write-color').length,0);
 assert.deepEqual(f.events.filter(x=>x[0]==='remove-color').map(x=>x[1]),removedColors);
 assert.deepEqual(f.events.filter(x=>x[0]==='remove-host').map(x=>x[1]),["Host Paint Can 141's OnceOnly","Host Paint Brush 142's OnceOnly"]);
 assert.equal(nativePersistentRetirement(f.brush),false);assert.equal(f.shell.flag2d,0);
});

test('canonical cabinet prop is not treated as a saved toy by persistent parent',()=>{
 const f=fixture(true,false),prop=createNativeKitchenCabinet(f.world).construct(f.world.allocateNativePetConstruction(0x3cd4),{container:'Area/Kitchen.env',sha256:NATIVE_KITCHEN_MODULE_SHA256});
 prop.execution.flag366a=1;prop.execution.flag1c8=0;prop.execution.field39a8=0;prop.execution.flag3b68=0;prop.execution.field3694=5001;
 prop.execution.field3430.flag8=1;prop.execution.field3430.field9.fill(0);prop.execution.field3430.field9.set(Buffer.from('Cabinet 5001\0'));
 createNativeSceneMembership(f.world).add(f.cab.execution.field3430,prop,-1);
 const dispatch=f.world.invokeNativeAlpoDestructionVirtual;
 f.world.invokeNativeAlpoDestructionVirtual=(a,t,slot,value)=>{if(a!==prop)return dispatch(a,t,slot,value);assert.equal(slot,0x6c);createNativeActorRemoval(f.world).removeAlpo(a,value);};
 f.api.destroyHost(f.cab,f.cab.execution.field3430);
 assert.equal(nativePersistentRetirement(prop),false);assert.equal(prop.execution.flag1c8,1);
 f.api.destroyHost(prop,prop.execution.field3430);
 assert.deepEqual(f.events.filter(x=>x[0]==='host-save').map(x=>x[2]),[1,0]);
 assert.ok(f.events.some(x=>x[0]==='remove-host'&&x[1]==="Host Cabinet 5001's OnceOnly"));
});
