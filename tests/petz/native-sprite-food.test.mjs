import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeFamilyRoomToyConstruction,nativeFamilyRoomToyKind,nativeFamilyRoomToyHostKind} from '../../web/petz/native-family-room-toy-construction.js';
import {createNativeFamilyRoomToyInitialization} from '../../web/petz/native-family-room-toy-initialization.js';
import {createNativeFamilyRoomToyFactory} from '../../web/petz/native-family-room-toy-factory.js';
import {createNativeActorDeletion} from '../../web/petz/native-actor-deletion.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY as inventory} from '../../web/petz/native-family-room-toy-resource-inventory.js';
import {createNativeSpriteFood,NATIVE_SPRITE_FOOD_MODULES,isNativeCrumbFilmstripTable} from '../../web/petz/native-sprite-food.js';
import {createNativeToyUpdateVirtuals} from '../../web/petz/native-toy-update-virtuals.js';
import {constructNativeSpriteReference,createNativeReferenceLink} from '../../web/petz/native-reference-link.js';

// Sprite_Food 49b1a0..49b383 and Sprite_Crum 49afd0..49b19c in the Cheese
// module, with hooked rand. Expected values are written out from the original
// module and EXE bodies.
const row=container=>inventory.find(r=>r.container===container);
const adj=(actor,i)=>actor.execution[`field${(0x3ac4+4*i).toString(16)}`];
const cheese=row('Toyz/Cheese.toy'),module={container:cheese.container,sha256:cheese.sha256};
function fixture({draws=[0]}={}){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),rolls=[...draws],used=[],shell={flag2c:0,flag2d:1,field30:1,field2f8:-1,field2fc:-1};
 const world={...heap.hostServices,getShlGlobals:()=>shell,getNativeShellGlobalStorage:()=>({global668a84:{flag10:0}}),global66a094:null,global66a810:{field4c:null,field50:0},global66a338:{cursor:true},nextRandom:()=>{const value=rolls.length>1?rolls.shift():rolls[0];used.push(value);return value;}};
 // The factory zero-fills its allocation before GetSprite's constructor runs.
 const make=(crumb=false)=>{const raw=world.allocateNativePetConstruction(crumb?0x3c7c:0x3c74);heap.bytes(raw).fill(0);return createNativeFamilyRoomToyConstruction(world).construct(raw,module,crumb);};
 return{heap,world,used,make};
}
test('Cheese constructs Sprite_Food and its Sprite_Crum with module tables and constructor state',()=>{
 assert.deepEqual(NATIVE_SPRITE_FOOD_MODULES,['Toyz/Cheese.toy']);
 const f=fixture(),food=f.make(),s=food.execution;
 assert.equal(nativeFamilyRoomToyKind(s.field0),'food');assert.equal(nativeFamilyRoomToyHostKind(s.field3430.field0),'food');assert.equal(s.field0.rva,0x3860);
 assert.equal(s.field3c68.field4,s.field3c68);assert.equal(s.field130.field4,0x3c68-0x130);
 assert.deepEqual([s.flag365c,s.flag365d,s.flag365e,s.flag3660],[1,1,1,1]);
 const crumb=f.make(true),t=crumb.execution;
 assert.equal(nativeFamilyRoomToyKind(t.field0),'crumb');assert.equal(t.field0.rva,0x350c);assert.equal(t.field3c70.field4,t.field3c70);assert.equal(t.field130.field4,0x3c70-0x130);
 assert.deepEqual([t.flag365e,t.flag3661,t.flag3662,t.flag366a],[1,1,1,0]);assert.notEqual(t.flag365d,1);
 assert.deepEqual(f.used,[]);
});
test('module +2e4 writes food and crumb adjectives in rand order; the crumb always draws its variant',()=>{
 const draws=[0,4,8,12,16,20,24,28,32];
 let f=fixture({draws:[...draws]}),food=f.make(),init=createNativeFamilyRoomToyInitialization(f.world);
 init.invoke(food,food.execution.field0,0x2e4,1,null);
 // rand>>2 = 0..7 for the eight drawn rows: 8, 9, 10, 11, 13, 19, 23 and 26.
 assert.deepEqual([2,6,7,8,9,10,11,12,13,19,23,26].map(i=>adj(food,i)),[14,4,7,35,36,30,93,100,94,20,41,22]);assert.equal(f.used.length,8);
 f=fixture({draws:[...draws.slice(0,8),4*3]});const crumb=f.make(true);init=createNativeFamilyRoomToyInitialization(f.world);
 init.invoke(crumb,crumb.execution.field0,0x2e4,1,null);
 assert.deepEqual([2,6,7,8,9,10,11,12,13,19,23,26].map(i=>adj(crumb,i)),[15,4,7,5,6,30,88,100,94,20,41,22]);assert.equal(crumb.execution.field3c68,1);assert.equal(f.used.length,9);
 f=fixture({draws:[4*2]});const later=f.make(true);
 createNativeFamilyRoomToyInitialization(f.world).invoke(later,later.execution.field0,0x2e4,0,null);
 assert.equal(adj(later,2),-1);assert.equal(later.execution.field3c68,0);assert.equal(f.used.length,1);
});
test('crumb +2e0 loads the module filmstrip and banner list',()=>{
 const f=fixture(),crumb=f.make(true),s=crumb.execution,seen=[];
 Object.assign(f.world,{constructNativePetz5Filmstrip:raw=>raw,loadNativePetz5Filmstrip:(strip,path)=>seen.push(['film',path]),loadNativeStarterToyBanner:(a,m,t,path)=>seen.push(['banner',path])});
 createNativeFamilyRoomToyInitialization(f.world).invoke(crumb,s.field0,0x2e0);
 assert.deepEqual(seen,[['film','\\Art\\Sprites\\Toyz\\Food_C1\\Crum_C1.spr'],['banner','\\Art\\Sprites\\Toyz\\Food_C1\\BEvent_Crum_C1.txt']]);
 assert.ok(isNativeCrumbFilmstripTable(s.field3c24.field0));assert.equal(s.field3c24.field8.rva,0x347c);assert.equal(s.field3c24.field112,0);
});
test('GetNewCrum dispenses a crumb through DLLNew(2, own path, 1), runs InitToy(1, 0) and centres it on the food',()=>{
 const f=fixture(),food=f.make(),crumb=f.make(true),s=food.execution,calls=[];
 Object.assign(s,{field140:100,field144:200,field148:140,field14c:220});
 Object.assign(f.world,{loadNativeHostToyDownload:(...args)=>{calls.push(['load',...args]);return crumb;},castNativeHostToyDownload:(value,...args)=>{calls.push(['cast',...args]);return value;},
  invokeNativeFamilyRoomToyVirtual:(actor,table,slot,...args)=>{calls.push(['init',actor===crumb,slot,...args]);}});
 const base=createNativeToyUpdateVirtuals(f.world),dispatch=(actor,table,slot,...args)=>{if(actor===crumb&&slot===0x38){calls.push(['point',table===crumb.execution.field0,args[1],args[2]]);return args[0];}return base(actor,table,slot,...args);};
 assert.equal(createNativeSpriteFood(f.world,dispatch).invoke(food,s.field0,0x2ec),crumb);
 assert.deepEqual(calls,[['load',2,'\\Resource\\Toyz\\Cheese.toy',1],['cast','XDownload','ToySprite'],['init',true,0x2d8,1,0],['point',true,120,210]]);
 assert.equal(f.heap.stackDiagnostics().frames,0);
 // Without a crumb, nothing else happens.
 f.world.loadNativeHostToyDownload=()=>null;calls.length=0;assert.equal(createNativeSpriteFood(f.world,dispatch).newCrumb(food),null);assert.deepEqual(calls,[]);
});
test('crumb grab and drop play the groups of its variant through ToySprite pickup and release',()=>{
 const f=fixture(),crumb=f.make(true),s=crumb.execution,seen=[];
 s.flag3666=1;s.field3c24={strip:true};s.field3654=0;s.field3c68=1;
 Object.assign(f.world,{notifyNativeToyPickup:()=>{},resetNativeToyPickupFilmstrip:(film,value)=>seen.push(['reset',value]),selectNativeToyPickupFilmstrip:(film,name)=>seen.push(['select',name])});
 const dispatch=(actor,table,slot,...args)=>{if(slot===0x18c)return -1;if(slot===0x2a8||slot===0x1f8)return;return createNativeSpriteFood(f.world,dispatch).invoke(actor,table,slot,...args);};
 dispatch(crumb,s.field0,0x198,null);dispatch(crumb,s.field0,0x19c,'DroppedA','RestingA');
 assert.deepEqual(seen,[['reset',1],['select','GrabbedB'],['reset',0],['select','DroppedB'],['select','RestingB']]);
});
test('factory selector 1 builds the crumb, GetFilmstrip names both classes, and teardown releases both heads',()=>{
 const f=fixture(),factory=createNativeFamilyRoomToyFactory(f.world,f.heap),library={};
 const info=selector=>{const raw=f.world.allocateNativePetConstruction(0x430);const v=f.heap.bytes(raw);v.fill(0);new DataView(v.buffer,v.byteOffset,v.length).setUint32(0x308,selector,true);return Object.assign(raw,{field308:selector});};
 const food=factory.getSprite(cheese,info(0),library),crumb=factory.getSprite(cheese,info(1),library),aux=factory.getSprite(cheese,info(2),library);
 assert.equal(nativeFamilyRoomToyKind(food.execution.field0),'food');assert.equal(nativeFamilyRoomToyKind(crumb.execution.field0),'crumb');assert.equal(aux.field0.rva,0x34ac);
 assert.equal(factory.castDownload(crumb),crumb);assert.equal(factory.castDownload(aux),null);
 const deletion=createNativeActorDeletion(f.world);
 for(const actor of [food,crumb]){const s=actor.execution;s.field4=null;const head=s[nativeFamilyRoomToyKind(s.field0)==='food'?'field3c68':'field3c70'],ref=constructNativeSpriteReference({});ref.fieldc=actor;createNativeReferenceLink(f.world).link(ref,head);deletion.invoke(actor,s.field0,0,1);assert.equal(ref.fieldc,null);}
 assert.equal(f.heap.stackDiagnostics().frames,0);
 const paths=[];let stack;f.world.getNativeDownloadFilmstripStackBytes=n=>stack=new Uint8Array(n);
 for(const selector of [0,1]){f.world.allocateNativePetConstruction=()=>{paths.push(Buffer.from(stack).toString('latin1').split('\0')[0]);throw Error('stop');};assert.throws(()=>factory.invokeExport(cheese,factory.getProcAddress(cheese,'GetFilmstrip'),{field308:selector},library),/stop/);}
 assert.deepEqual(paths,['\\Art\\Sprites\\Toyz\\Food_C1\\Food_C1_Away.spr','\\Art\\Sprites\\Toyz\\Crum_C1\\Crum_C1_Away.spr']);
});
