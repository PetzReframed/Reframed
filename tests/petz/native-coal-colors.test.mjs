import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeFamilyRoomToyConstruction} from '../../web/petz/native-family-room-toy-construction.js';
import {createNativeFamilyRoomToyInitialization} from '../../web/petz/native-family-room-toy-initialization.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY} from '../../web/petz/native-family-room-toy-resource-inventory.js';
import {createNativeCoalBag} from '../../web/petz/native-coal-bag.js';
import {createNativeCoal,nativeCoalColor} from '../../web/petz/native-coal.js';
import {createNativeToyUpdateVirtuals} from '../../web/petz/native-toy-update-virtuals.js';
import {createBrowserMenuPlatform} from '../../web/petz/browser-menu-platform.js';
import {createBrowserOptionPlatform} from '../../web/petz/browser-option-platform.js';
import {createNativeOptionStorage} from '../../web/petz/native-option-storage.js';
import {withNativeSavedToyReadIdentity} from '../../web/petz/native-saved-toy-read-identity.js';
import {createNativeApplicationSplashCrt} from '../../web/petz/native-application-splash-crt.js';
import {NATIVE_TOY_COLOR_COUNT} from '../../web/petz/native-toy-color-menu.js';
import {createNativeApplicationStorage} from '../../web/petz/native-application-construction.js';
import {createNativeApplicationMenuCommand} from '../../web/petz/native-application-menu-command.js';

const ansi=s=>new TextEncoder().encode(s+'\0');
function fixture(stored=new Map()){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),storage={getItem:k=>stored.get(k)??null,setItem:(k,v)=>stored.set(k,String(v)),removeItem:k=>stored.delete(k)},platform=createBrowserOptionPlatform({storage,namespace:'coal-colors'}),menus=createBrowserMenuPlatform(),shell={flag2c:1,flag2d:1,field30:1,field38:'C:\\Petz',field75c:null,field540:17};
 const world={...heap.hostServices,...platform.hostServices,...menus.hostServices,...createNativeApplicationSplashCrt().hostServices,getShlGlobals:()=>shell,getNativeShellGlobalStorage:()=>({global668a84:{flag10:0}}),getNativeModulePathBuffer:()=>new Uint8Array(260),getNativeCoalBagStackBytes:(_a,n)=>new Uint8Array(n),getNativeCoalStackBytes:(_a,n)=>new Uint8Array(n)};
 const options=createNativeOptionStorage(world);world.global6658d0=options.initialize(heap.registerStaticStorage(new Uint8Array(0x3000)));
 const module=NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY.find(row=>row.container==='Toyz/Coal Bag.toy'),make=(child,id)=>{const actor=createNativeFamilyRoomToyConstruction(world).construct(world.allocateNativePetConstruction(child?0x3c7c:0x3c84),module,child),s=actor.execution;s.field3696.fill(0);s.field3696.set(ansi(child?'Coal':'Coal Bag'));s.field3694=id;s.field3c24={fieldc:0};return actor;};
 const bag=make(false,120),coal=make(true,121),other=make(true,122),dirty=[];
 const children=rows=>{const host=bag.execution.field3430;host.field110=world.allocateNativePetConstruction(rows.length*4);host.field114=rows.length;rows.forEach((a,i)=>heap.writePointer(host.field110,i*4,a));};children([coal]);
 const dispatch=(actor,table,slot,...args)=>{if(slot===0x4c){dirty.push(actor);return;}if(slot===0x178)return actor.execution.flag366a;if(slot===0x34){args[0].field0=actor.execution.field140;args[0].field4=actor.execution.field144;return args[0];}if(slot===0x17c){actor.execution.flag366a=args[0];return;}return world.virtual?.(actor,table,slot,...args);};
 return{stored,heap,world,shell,options,menus,bag,coal,other,make,children,dirty,dispatch,bagApi:()=>createNativeCoalBag(world,dispatch),coalApi:()=>createNativeCoal(world,dispatch)};
}

test('canonical Coal Bag right-click uses the same expanded palette and live menu target',()=>{
 const f=fixture();Object.assign(f.bag.execution,{field140:10,field144:20,field148:60,field14c:90});f.world.clientToScreen=()=>{};let notice;
 f.world.queueNativeAreaNotice=(_app,bytes)=>{notice=bytes.slice();};createNativeToyUpdateVirtuals(f.world)(f.bag,f.bag.execution.field0,0x194);
 assert.deepEqual(f.menus.items(f.shell.field75c).map(row=>row.id),Array.from({length:NATIVE_TOY_COLOR_COUNT},(_,i)=>100+i));assert.equal(f.shell.field510,f.bag);assert.deepEqual([f.shell.field504,f.shell.field508],[57,55]);assert.equal(new DataView(notice.buffer).getInt32(0,true),9);assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('Coal Bag palette command recolors the bag and its piece without dispatching the paint or dispense slot',()=>{
 const f=fixture(),app=createNativeApplicationStorage(f.heap.registerStaticStorage(new Uint8Array(0x48)));f.shell.field510=f.bag;
 f.world.getNativeApplicationCommandStackBytes=n=>new Uint8Array(n);f.world.invokeNativeApplicationPaintColorVirtual=()=>assert.fail('Coal Bag must not receive Paint Can SetColor +2f0');
 const before=f.heap.diagnostics().heapAllocations;assert.equal(createNativeApplicationMenuCommand(f.world).dispatch(app,null,117,0),1);
 assert.equal(nativeCoalColor(f.bag),17);assert.equal(nativeCoalColor(f.coal),17);assert.equal(f.shell.field510,null);assert.equal(f.bag.execution.field3430.field114,1);assert.equal(f.heap.diagnostics().heapAllocations,before);assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('Coal Bag updates its contained piece and applies the color after initializing its next piece',()=>{
 const f=fixture();f.bagApi().setColor(f.bag,17);assert.equal(nativeCoalColor(f.bag),17);assert.equal(nativeCoalColor(f.coal),17);assert.equal(nativeCoalColor(f.other),2);
 f.world.virtual=(actor,_table,slot)=>{if(slot===0x2f0)return f.other;if(slot===0x2d8){assert.equal(actor,f.other);assert.equal(nativeCoalColor(actor),2);return;}assert.fail(slot.toString(16));};
 f.world.invokeNativeCoalBagHostVirtual=(_a,_t,slot,child,from)=>{assert.equal(slot,0x14);assert.equal(child,f.other);assert.equal(from,0);assert.equal(nativeCoalColor(child),17);return 1;};assert.equal(f.bagApi().newCoal(f.bag),1);
 f.bagApi().setColor(f.bag,2);assert.equal(nativeCoalColor(f.coal),2);assert.equal(nativeCoalColor(f.other),17,'previously dispensed piece keeps its color');assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('Coal Bag colors persist through native options and restore using the saved ID before live reassignment',()=>{
 const first=fixture();first.bagApi().setColor(first.bag,15);let destroyed=0;first.bagApi().destroy(first.bag,()=>destroyed++);assert.equal(destroyed,1);
 const second=fixture(first.stored);second.bag.execution.field3694=450;
 withNativeSavedToyReadIdentity(second.bag,{name:'Coal Bag',id:120},()=>second.bagApi().properties(second.bag,0));assert.equal(nativeCoalColor(second.bag),15);
 const third=fixture();third.bagApi().properties(third.bag,0);assert.equal(nativeCoalColor(third.bag),2,'older saves and new bags keep original black');
 for(const f of[first,second,third])assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('a custom Coal Bag and a previously dispensed RGB decoration restore their own colors',()=>{
 const first=fixture(),piece=0x1df3973,bag=0x1000000;
 first.bagApi().setColor(first.bag,piece);assert.equal(nativeCoalColor(first.coal),piece);
 first.bag.execution.field3430.field114=0;first.bagApi().setColor(first.bag,bag);
 assert.equal(nativeCoalColor(first.coal),piece);
 first.coal.execution.flag366a=1;first.coal.execution.flag3669=0;
 first.coalApi().saveDecoration(first.coal);first.bagApi().destroy(first.bag,()=>{});
 const second=fixture(first.stored);
 second.bagApi().properties(second.bag,0);
 second.coal.execution.field140=20;second.coalApi().properties(second.coal,0);
 assert.equal(nativeCoalColor(second.bag),bag);assert.equal(nativeCoalColor(second.coal),piece);
 assert.equal(nativeCoalColor(second.other),2);
 for(const f of [first,second])assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('Coal decoration color restores through the initialization dispatcher and marks its sprite dirty',()=>{
 const first=fixture(),s=first.coal.execution;first.coalApi().setColor(first.coal,16);s.flag366a=1;s.flag3669=0;s.field3c68=2;first.coalApi().saveDecoration(first.coal);
 const second=fixture(first.stored),restored=second.coal.execution;restored.field140=20;restored.flag137=0;restored.flag13c=0;
 createNativeFamilyRoomToyInitialization(second.world).invoke(second.coal,restored.field0,0x2e4,0);
 assert.equal(nativeCoalColor(second.coal),16);assert.equal(second.coal.execution.field3c68,2);assert.equal(second.coal.execution.flag3669,0);assert.equal(second.coal.execution.flag366a,1);
 assert.equal(restored.flag137,1);assert.equal(restored.flag13c,1);assert.deepEqual(second.dirty,[],'restoration uses the inherited dirty method rather than the fixture callback');
 assert.equal(first.heap.stackDiagnostics().frames,0);assert.equal(second.heap.stackDiagnostics().frames,0);
});
