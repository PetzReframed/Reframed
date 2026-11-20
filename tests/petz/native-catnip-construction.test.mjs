import test from 'node:test';
import assert from 'node:assert/strict';
import {register} from 'node:module';
register('./fixtures/catnip-plant-candidate/loader.mjs',import.meta.url);
const {createNativeRuntimeMemory}=await import('../../web/shared/native-runtime-memory.js');
const {nativeLoadInfoStorage}=await import('../../web/petz/native-breed-load-info.js');
const {createNativeFamilyRoomToyFactory}=await import('../../web/petz/native-family-room-toy-factory.js');
const {createNativeActorDeletion}=await import('../../web/petz/native-actor-deletion.js');
const {createNativeCatnipPlant,isNativeCatnipPlantTable}=await import('../../web/petz/native-catnip-plant.js');
const {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY:inventory}=await import('../../web/petz/native-family-room-toy-resource-inventory.js');
const {createNativeFamilyRoomToyInitialization}=await import('../../web/petz/native-family-room-toy-initialization.js');
const {createNativeSpriteBowl}=await import('../../web/petz/native-sprite-bowl.js');
const module=inventory.find(m=>m.container==='Toyz/Catnip Plant.toy');
function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),frames=[],world={...heap.hostServices,nextRandom:()=>644,global66a094:null,global66a810:{field4c:null,field50:0},getShlGlobals:()=>({flag2c:0,flag2d:1,field30:1}),getNativeShellGlobalStorage:()=>({global668a84:{flag10:0}}),getNativeCatnipPlantStackBytes:(_a,n)=>{const bytes=new Uint8Array(n).fill(0xa5);frames.push(bytes);return bytes;}};
 const info=nativeLoadInfoStorage(world.allocateNativePetConstruction(0x430));heap.bytes(info).fill(0);info.field0=10017;const api=createNativeFamilyRoomToyFactory(world,heap),actor=api.getSprite(module,info,null),s=actor.execution;
 const close=()=>{createNativeActorDeletion(world).invoke(actor,s.field0,0,1);world.freeNativePetConstruction(info);assert.equal(heap.diagnostics().heapAllocations,0);assert.equal(heap.stackDiagnostics().frames,0);};
 return{heap,world,info,api,actor,s,frames,close};
}

test('Catnip original factory retains nested4/8-byte scopes, moved virtual head and all four auxiliary selectors',()=>{
 const f=fixture(),s=f.s;assert.ok(isNativeCatnipPlantTable(s.field0));assert.equal(isNativeCatnipPlantTable({...s.field0}),false);assert.equal(f.heap.bytes(f.actor).length,0x3c94);assert.deepEqual([s.field0.rva,s.field3430.field0.rva,s.field364c.field0.rva,s.field3c88.field0.rva],[0x24b4,0x2480,0x2470,0x2460]);assert.deepEqual(f.frames.map(b=>b.length),[4,8]);assert.equal(f.heap.resolvePointer(new DataView(f.frames[1].buffer).getUint32(4,true)).execution,s);assert.deepEqual([s.field3c68,s.field3c6c,s.field3c70,s.flag3c74,s.field3c7c,s.field3c80,s.flag3c84],[0,100,0,0,1281,3,0]);
 for(let i=1;i<=4;i++){f.info.field308=i;const aux=f.api.getSprite(module,f.info,null);assert.equal(aux.field0.rva,0x2454);assert.equal(f.heap.bytes(aux).length,8);f.world.freeNativePetConstruction(aux);}f.info.field308=5;assert.equal(f.api.getSprite(module,f.info,null),null);assert.deepEqual(f.frames.slice(2).map(b=>b.length),[4,4,4,4,4]);f.close();
});

test('Catnip default initialization sets regrowth on restore and inherited SetUsed reaches its captured virtual override',()=>{
 const f=fixture();createNativeFamilyRoomToyInitialization(f.world).invoke(f.actor,f.s.field0,0x2e4,0,null);assert.deepEqual([f.s.field3c68,f.s.flag3c74,f.s.field3c80],[5,1,10]);
 const calls=[],root=f.s.field0;f.s.field3c24={field114:{field90:0,field98:0}};f.world.selectNativeToyFilmstrip4351a0=(_f,name)=>{calls.push(name);if(name==='RestingA')f.s.field0={changed:true};};
 createNativeSpriteBowl(f.world,(actor,table,slot,...args)=>{assert.equal(actor,f.actor);assert.equal(table,f.s.field0);assert.equal(slot,0x2a8);assert.deepEqual(args,[1,-1]);calls.push('module-foley');}).setUsed(f.actor);
 assert.deepEqual(calls,['UsedA','RestingA','module-foley']);f.s.field0=root;f.s.field3c24=null;f.close();
});


test('Catnip publishes both moved heads through the virtual base reloaded after real base and RNG callbacks',async()=>{
 const {createNativeScriptSpriteConstruction}=await import('../../web/petz/native-script-sprite-construction.js');
 const {nativeFamilyRoomToyTables}=await import('../../web/petz/native-family-room-toy-construction.js');
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),reads=[],world={...heap.hostServices,global66a094:null,global66a810:{field4c:null,field50:0},getShlGlobals:()=>({flag2c:0,flag2d:1,field30:1}),getNativeShellGlobalStorage:()=>({global668a84:{flag10:0}}),getNativeCatnipPlantStackBytes:(_a,n)=>new Uint8Array(n)};
 let actor;
 const replacement=label=>({field0:-0x130,get field4(){reads.push([label,actor.execution.field0?.address??actor.execution.field0?.rva]);return 0x3c88-0x130;}});
 world.constructNativeScriptSprite=(value,flag)=>{actor=value;createNativeScriptSpriteConstruction(actor,world).construct(flag);actor.execution.field130=replacement('after-base');};
 world.nextRandom=()=>{assert.ok(reads.some(([label,root])=>label==='after-base'&&root===0x5ac7a8),'Bowl publication must reload the post-base virtual table');actor.execution.field130=replacement('after-random');return 0;};
 const info=nativeLoadInfoStorage(world.allocateNativePetConstruction(0x430));heap.bytes(info).fill(0);info.field0=10017;
 const api=createNativeFamilyRoomToyFactory(world,heap),result=api.getSprite(module,info,null);assert.equal(result,actor);
 assert.ok(reads.some(([label,root])=>label==='after-random'&&root===0x24b4),'module publication must reload the post-RNG virtual table');
 assert.equal(actor.execution.field3c88.field0,nativeFamilyRoomToyTables(module).head);
 actor.execution.field130=nativeFamilyRoomToyTables(module).vb;createNativeActorDeletion(world).invoke(actor,actor.execution.field0,0,1);world.freeNativePetConstruction(info);assert.equal(heap.diagnostics().heapAllocations,0);assert.equal(heap.stackDiagnostics().frames,0);
});

test('Catnip GetSpeed +27c reaches AlpoSprite 420b50 through the toy dispatcher (Foley 1220 asks it off area type 3)',async()=>{
 const {createNativeToyUpdateVirtuals}=await import('../../web/petz/native-toy-update-virtuals.js');
 const f=fixture(),bytes=f.heap.bytes(f.actor,0x3bd0,8);new DataView(bytes.buffer,bytes.byteOffset,8).setFloat64(0,12.5,true);
 assert.equal(createNativeToyUpdateVirtuals(f.world)(f.actor,f.s.field0,0x27c),12.5);
 // The original Foley: a drop outdoors (Area +b8 type 0) is quiet below speed 10 and asks for no sound.
 new DataView(bytes.buffer,bytes.byteOffset,8).setFloat64(0,0,true);const area={field0:{area:true}};Object.assign(f.world,{global66a820:area,invokeNativeCatnipAreaVirtual:()=>0});
 const sounds=[];const dispatch=createNativeToyUpdateVirtuals(f.world),api=createNativeCatnipPlant(f.world,(a,t,slot,...args)=>{if(slot===0x2a4){sounds.push(args.slice(1));return;}if(slot===0x2ac||slot===0x34){if(slot===0x34){args[0].field0=5;args[0].field4=6;return args[0];}return;}return dispatch(a,t,slot,...args);});
 api.foley(f.actor,1,0);assert.deepEqual(sounds,[]);f.close();
});
