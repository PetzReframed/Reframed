import {createNativeKitchenPropPhases} from '../../web/petz/native-kitchen-prop-phases.js';
import {createNativeWildWestProps} from '../../web/petz/native-wild-west-props.js';
import {createNativeToySceneMembership} from '../../web/petz/native-toy-scene-membership.js';
import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeWildWestPump,nativeWildWestPumpTables,nativeWildWestPumpView} from '../../web/petz/native-wild-west-pump.js';
import {createNativeFilmstripLoading} from '../../web/petz/native-filmstrip-loading.js';
const module={container:'Area/Wild West.env',sha256:'8b32f3148700a9857a1351760fe33fa1d34d44b1f9f3ec67a3bfc225bac2018c'};
function fixture(kind='pump'){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),events=[],shell={field368:1,flag2d:1,flag2da:0,flag2db:0,field2f8:10,field2fc:20},draws=[],times=[1000],world={...heap.hostServices,getNativeWildWestPropsStackBytes:(_a,n)=>new Uint8Array(n).fill(0xa5),getNativeWildWestPumpStackBytes:(_a,n)=>new Uint8Array(n).fill(0xa5),nextUnixTime:()=>times.length>1?times.shift():times[0],nextRandom:()=>{assert.ok(draws.length,'unexpected native RNG');return draws.shift()*4;},mapNativeLoadInfoId:id=>id,global66a094:null,global66a810:{field4c:null,field50:0},global66a088:{fieldc:null},global66a098:{fieldc:null},global66acf8:{},getShlGlobals:()=>shell,writeNativeWildWestTroughOption:(k,b)=>events.push(['write',new TextDecoder().decode(k).split('\0')[0],new Uint8Array(b)]),readNativeWildWestTroughOption:()=>false};
 const api=createNativeWildWestPump(world),make=k=>api.construct(k,world.allocateNativePetConstruction(['pump','trough'].includes(k)?0x3c84:0x3c74),module),actor=make(kind);return{heap,world,events,shell,draws,times,api,make,actor,s:actor.execution};
}
function film(){const names=['Pump','waterpumpanim','Refill0to1','Refill1to2','Refill2to3','Refill3to3','Drops','Pumped','LowerA','LowerB','LowerC'];return{fieldc:1,field112:-1,field118:1,field114:{field90:0,field98:0,words:Array(64).fill(0)},field148:{field84:names.map((n,i)=>({field10:Uint8Array.from(n+'\0',c=>c.charCodeAt(0)),field14:i*12,field1c:12,field18:new Uint8Array(288)})),field88:names.length}};}

test('Trough inherited prop update dispatches its live refresh through the canonical derived table',()=>{
 const f=fixture('trough');f.s.field3c24=film();f.s.flag3c70=1;f.s.flag3690=1;
 f.world.getNativeWildWestPumpFilmBounds=(_a,out)=>Object.assign(out,{field0:10,field4:20,field8:30,fieldc:40});
 let bases=0;const task=f.api.hostUpdateTask(f.actor,function*(){bases++;yield 'base';});
 assert.equal(task.next().value,'base');assert.equal(f.heap.stackDiagnostics().bytes,48);
 assert.equal(task.next().done,true);assert.equal(bases,1);assert.equal(f.s.flag3c70,0);assert.equal(f.s.flag3690,0);
 assert.deepEqual([f.s.field140,f.s.field144,f.s.field148,f.s.field14c],[10,20,30,40]);
 assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
 assert.throws(()=>createNativeWildWestProps(f.world).invoke(f.actor,{...f.s.field0},0x1f8),/invokeUnknownNativeWildWestPropVirtual/);
 f.s.field3c24=null;f.heap.bytes(f.actor,0x3696,256).fill(0);f.api.deleteActor(f.actor);assert.equal(f.heap.diagnostics().heapAllocations,0);
});
function voices(f){f.world.notifyNativeWildWestPumpEvent=(...a)=>f.events.push(['notify',...a]);f.world.invokeNativeWildWestPumpVirtual=(a,t,slot,...args)=>{if(slot===0x2a4){f.events.push(['sound',a,args[1],t]);return args[0];}if(slot===0x21c)return null;if(slot===0x28)return{field0:10,field4:20,field8:30,fieldc:40};if(slot===0x1f8){f.events.push(['refresh',a]);return;}throw Error('unexpected virtual '+slot.toString(16));};}
test('all four Pump classes construct exact canonical owners, preserve padding, and actually destroy films and head owners',()=>{for(const kind of['pump','handle','trough','water']){const f=fixture(kind),t=nativeWildWestPumpTables(module)[kind],head=f.s[['pump','trough'].includes(kind)?'field3c78':'field3c68'];assert.equal(f.s.field0,t.root);assert.equal(f.s.field3430.field0,t.host);assert.equal(head.field0,t.head);assert.equal(head.field4,head);assert.equal(nativeWildWestPumpView(f.heap.owner(f.actor)),f.actor);if(kind==='pump')assert.deepEqual([f.s.field3c60,f.s.field3c64,f.s.field3c68,f.s.field3c6c],[null,null,null,0]);if(kind==='trough'){assert.equal(f.s.field3c60.field0,nativeWildWestPumpTables(module).drinkable);assert.equal(f.s.field3c68,1);assert.equal(f.s.field3c6c,1000);assert.equal(f.s.flag3c70,0);}assert.equal(f.heap.bytes(f.actor)[['pump','trough'].includes(kind)?0x3c74:0x3c64],0xa5);f.s.field3c24=createNativeFilmstripLoading(f.world).construct(f.world.allocateNativePetConstruction(0x150),null);f.heap.bytes(f.actor,0x3696,256).fill(0);f.api.deleteActor(f.actor);assert.equal(f.heap.diagnostics().heapAllocations,0);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});}});
test('three native pump strokes refill Trough and start water while retaining all owner links',()=>{const f=fixture(),trough=f.make('trough'),water=f.make('water');trough.execution.field3c24=film();water.execution.field3c24=film();f.s.field3c64=trough;f.s.field3c68=water;voices(f);f.draws.push(1,2);f.api.pump(f.actor);assert.equal(f.s.field3c6c,1);f.api.pump(f.actor);assert.equal(f.s.field3c6c,2);f.api.pump(f.actor);assert.equal(f.s.field3c6c,0);assert.equal(trough.execution.field3c68,2);assert.equal(water.execution.field3c24.field114.words[0],7*12);assert.equal(trough.execution.field3c24.field114.words[0],3*12);assert.equal(f.events.filter(e=>e[0]==='notify').length,3);assert.equal(f.events.find(e=>e[0]==='sound')[2],7);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});});
test('drinking consumes and saves a level while blocking Pump until lowering completes',()=>{const f=fixture('trough'),s=f.s,t=nativeWildWestPumpTables(module).drinkable;s.field3c24=film();assert.equal(f.api.drinkable(s.field3c60,t,4),1);f.api.drinkable(s.field3c60,t,0,{});assert.equal(s.flag3c70,1);assert.equal(s.field3c68,0);assert.equal(s.field3c24.field114.words[0],8*12);const pump=f.make('pump');pump.execution.field3c64=f.actor;f.api.pump(pump);assert.equal(pump.execution.field3c6c,0);assert.deepEqual(f.events.map(e=>e[0]),['write']);assert.equal(new DataView(f.events[0][2].buffer).getInt32(0,true),0);assert.throws(()=>f.api.drinkable(s.field3c60,{...t},4),/canonical/);});
test('water Drops respects busy state, Pumped interrupts busy animation, refill saturates only original level3 branch',()=>{const f=fixture('water');f.s.field3c24=film();f.api.waterAnimation(f.actor);assert.equal(f.s.field3c24.field114.words[0],6*12);assert.equal(f.api.waterBusy(f.actor),1);f.api.waterAnimation(f.actor,true);assert.equal(f.s.field3c24.field114.words[0],7*12);const trough=f.make('trough');trough.execution.field3c24=film();trough.execution.field3c68=3;f.api.refill(trough);assert.equal(trough.execution.field3c68,3);assert.equal(trough.execution.field3c24.field114.words[0],5*12);});
test('Trough persisted8-byte state uses exact signed-time 20-minute/day gates and preserves read failure defaults',()=>{for(const[elapsed,level]of[[1200,3],[1260,2],[86399,2],[86400,0],[-86400,0]]){const f=fixture('trough');f.s.field3c68=3;f.s.field3c6c=1000;f.times[0]=1000+elapsed;f.api.saveLevel(f.actor,0);assert.equal(f.s.field3c68,level);assert.equal(f.s.field3c6c,1000);f.heap.bytes(f.actor,0x3696,256).fill(0);f.heap.bytes(f.actor,0x3696,7).set(new TextEncoder().encode('Trough\0'));f.s.field3694=1004;f.api.saveLevel(f.actor,1);assert.equal(f.events[0][1],"Trough 1004's Level");const saved=new DataView(f.events[0][2].buffer);assert.equal(saved.getInt32(0,true),level);assert.equal(saved.getInt32(4,true),1000+elapsed);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});}});
test('Handle real hit gates call Pump then live sound root then animation; no held/repeated/outside activation',()=>{for(const hit of[true,false]){const f=fixture('handle'),parent=f.make('pump'),water=f.make('water');water.execution.field3c24=film();parent.execution.field3c68=water;f.s.field3c60=parent;f.s.field3c24=film();voices(f);f.shell.flag2da=1;if(!hit)f.shell.field2f8=30;f.draws.push(1,8);f.api.handleClicks(f.actor,()=>f.events.push(['base']));assert.equal(parent.execution.field3c6c,Number(hit));assert.equal(f.s.field3c24.field114.field90,hit?12:0);assert.equal(f.events.filter(e=>e[0]==='sound').length,Number(hit));assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});}});
test('Pump update retains frame across base yield and reloads sound root after both draws',()=>{const f=fixture(),water=f.make('water');water.execution.field3c24=film();f.s.field3c68=water;voices(f);f.shell.field368=20;const replacement={};let calls=0;f.world.nextRandom=()=>{if(++calls===2)f.s.field0=replacement;return 0;};const task=f.api.hostUpdateTask(f.actor,function*(){yield'base';},'westpump');assert.equal(task.next().value,'base');assert.equal(f.heap.stackDiagnostics().frames,1);assert.equal(task.next().done,true);assert.equal(f.events.find(e=>e[0]==='sound')[3],replacement);assert.equal(water.execution.field3c24.field114.words[0],6*12);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});});
test('Trough update performs native level3 extra bounds before inherited update and refresh; flag clears only idle',()=>{const f=fixture('trough');f.s.field3c24=film();f.s.field3c68=3;f.s.flag3c70=1;f.world.getNativeWildWestPumpFilmBounds=(a,out,index)=>{f.events.push(['bounds',index]);out.field0=index;out.field4=20;out.field8=index+50;out.fieldc=80;return out;};f.world.invokeNativeWildWestPumpVirtual=(_a,_t,slot,...a)=>{assert.equal(slot,0x2c);f.events.push(['rect',a[0].field0]);};f.world.invokeNativeWildWestPropVirtual=(_a,_t,slot)=>{assert.equal(slot,0x1f8);f.events.push(['refresh']);};f.api.hostUpdate(f.actor,function*(){f.events.push(['base']);},'westtrough');assert.deepEqual(f.events,[['bounds',0],['bounds',70],['rect',70],['base'],['refresh']]);assert.equal(f.s.flag3c70,0);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});});
test('Trough native write failure runs Alpo base once and leaves wrapper head/free unreached',()=>{const f=fixture('trough'),error={nativeCode:4};f.heap.bytes(f.actor,0x3696,256).fill(0);f.world.writeNativeWildWestTroughOption=()=>{throw error;};assert.throws(()=>f.api.deleteActor(f.actor),e=>e===error);assert.equal(f.heap.diagnostics().heapAllocations,1);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});f.world.freeNativePetConstruction(f.actor);assert.equal(f.heap.diagnostics().heapAllocations,0);});


test('shared Pump Host dispatch preserves captured body through base suspension and Handle input reaches real stroke',()=>{
 const f=fixture(),water=f.make('water');water.execution.field3c24=film();f.s.field3c68=water;voices(f);f.world.runNativeKitchenPropBaseUpdate=function*(){yield 'paused';};const table=f.s.field3430.field0,phases=createNativeKitchenPropPhases(f.world),task=phases.invokeHostTask(f.heap.owner(f.actor),table,8);assert.equal(task.next().value,'paused');assert.equal(f.heap.stackDiagnostics().bytes,24);f.s.field0={};assert.equal(task.next().done,true);assert.equal(f.events.some(e=>e[0]==='refresh'),false);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
 const h=fixture('handle'),parent=h.make('pump');h.s.field3c60=parent;h.s.field3c24=film();voices(h);h.shell.flag2da=1;h.draws.push(1,8);h.world.runNativeKitchenPropBaseInput=()=>h.events.push(['base']);createNativeKitchenPropPhases(h.world).invokeHost(h.heap.owner(h.actor),h.s.field3430.field0,0);assert.equal(parent.execution.field3c6c,1);assert.equal(h.events[0][0],'base');assert.equal(h.s.field3c24.field114.field90,12);assert.deepEqual(h.heap.stackDiagnostics(),{frames:0,bytes:0});
});

test('all four constructed Pump owners reach inherited FixRects via actual shared dirty refresh',()=>{for(const kind of ['pump','handle','trough','water']){const f=fixture(kind);f.s.flag3690=1;f.s.field140=23;f.s.field144=41;createNativeToySceneMembership(f.world).refresh(f.heap.owner(f.actor));assert.equal(f.s.flag3690,0);assert.equal(f.s.field140,23);assert.equal(f.s.field144,41);f.heap.bytes(f.actor,0x3696,256).fill(0);f.api.deleteActor(f.actor);assert.equal(f.heap.diagnostics().heapAllocations,0);}});

test('shared Trough drawing executes captured custom bounds body before inherited drawing',()=>{const f=fixture('trough'),strip=film();strip.field112=7;f.s.field3c24=strip;f.world.getNativeWildWestPumpFilmBounds=(actor,out,index)=>{assert.equal(index,7);assert.equal(f.heap.stackDiagnostics().bytes,44);out.field0=1;out.field4=2;out.field8=3;out.fieldc=4;actor.execution.field3c24=null;return out;};createNativeKitchenPropPhases(f.world).invoke(f.heap.owner(f.actor),f.s.field0,0x74,{}, {}, {},0);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});f.heap.bytes(f.actor,0x3696,256).fill(0);f.api.deleteActor(f.actor);assert.equal(f.heap.diagnostics().heapAllocations,0);});


test('Pump rejects cloned captured class tables while Drinkable preserves its canonical body after root replacement',()=>{const f=fixture('trough'),table=f.s.field0,drink=nativeWildWestPumpTables(module).drinkable;f.s.field3c24=film();assert.throws(()=>f.api.invoke(f.actor,{...table},0x188),/canonical/);assert.throws(()=>f.api.deleteActor(f.actor,1,{...table}),/canonical/);f.s.field0={};assert.equal(f.api.drinkable(f.s.field3c60,drink,4),1);f.api.drinkable(f.s.field3c60,drink,0,{});assert.equal(f.s.flag3c70,1);assert.equal(f.s.field3c24.field114.words[0],8*12);assert.throws(()=>f.api.drinkable(f.s.field3c60,{...drink},4),/canonical/);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});});

test('all four constructed Pump owners retain inherited parent exclusion and half-open drop geometry',async()=>{
 const {createNativeAlpoDropTargets}=await import('../../web/petz/native-alpo-drop-targets.js'),{NATIVE_AREA_TABLES}=await import('../../web/petz/native-area-construction.js');
 for(const kind of ['pump','handle','trough','water']){
  const f=fixture(kind),table=f.s.field0,area={field0:NATIVE_AREA_TABLES.root},api=createNativeAlpoDropTargets(f.world);f.s.field3b64=area;
  Object.assign(f.s,{field140:10,field144:20,field148:30,field14c:40});
  assert.equal(api.invoke(f.actor,table,0x1bc,f.actor),0);
  assert.equal(api.invoke(f.actor,table,0x1a4,f.actor),1);
  f.s.field3b64=null;assert.equal(api.invoke(f.actor,table,0x1a4,f.actor),0);f.s.field3b64=area;
  const target=f.make('water');Object.assign(target.execution,{field140:30,field144:20,field148:30,field14c:20});f.shell.field2f8=30;f.shell.field2fc=20;
  assert.equal(api.invoke(f.actor,table,0x1a4,target),0);f.shell.field2f8=29;assert.equal(api.invoke(f.actor,table,0x1a4,target),1);
  assert.throws(()=>api.invoke(f.actor,{...table},0x1bc,f.actor),/invokeUnknown/);
  assert.throws(()=>api.invoke(f.actor,{...table},0x1a4,f.actor),/invokeUnknown/);
  f.s.field0={};assert.equal(api.invoke(f.actor,table,0x1bc,f.actor),0);f.s.field0=table;
  f.s.field3b64=null;f.heap.bytes(f.actor,0x3696,256).fill(0);f.api.deleteActor(target);f.api.deleteActor(f.actor);
  assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});assert.equal(f.heap.diagnostics().heapAllocations,0);
 }
});


test('restored trough keeps its world placement when idle, animating and full',()=>{
 const f=fixture('trough'),strip=film(),refreshes=[];
 f.world.restoredRoomSet={'Wild West':{}};
 f.s.field3c24=strip;
 f.s.field3c68=3;
 f.s.field140=61;f.s.field144=502;f.s.field3b6c=-50000;
 f.world.invokeNativeWildWestPumpVirtual=(_actor,_table,slot)=>refreshes.push(slot);
 for(const queued of [1,0]){
  strip.field114.field90=queued;
  f.s.flag3c70=1;
  f.api.hostUpdate(f.actor,function*(){refreshes.push('base');},'westtrough');
  assert.equal(f.s.flag3c70,queued);
  assert.deepEqual([f.s.field140,f.s.field144,f.s.field3b6c],[61,502,-50000]);
 }
 assert.deepEqual(refreshes,['base',0x1f8,'base',0x1f8]);
 assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('animated pump parts keep the root ground depth after their normal bounds refresh',()=>{
 for(const kind of ['handle','trough','water']){
  const f=fixture(kind),root=f.make('pump');root.execution.field14c=690;
  f.s[kind==='trough'?'field3c64':'field3c60']=root;f.s.field3c24=film();
  f.world.getNativeWildWestPumpFilmBounds=(_a,out)=>Object.assign(out,{field0:10,field4:20,field8:30,fieldc:643});
  f.world.invokeNativeWildWestPropVirtual=(_a,_t,slot)=>assert.equal(slot,0x1f8);
  f.world.invokeNativeWildWestPumpVirtual=(_a,_t,slot,...args)=>{if(slot===0x2c){f.s.field14c=args[0].fieldc;return;}assert.equal(slot,0x1f8);};
  for(const bottom of [600,625]){
   f.s.flag3b78=0;const task=f.api.hostUpdateTask(f.actor,function*(){yield 'bounds pending';f.s.field14c=bottom;},'west'+kind);
   assert.equal(task.next().value,'bounds pending');assert.equal(task.next().done,true);
   assert.equal(f.s.field14c+f.s.field3b6c,690);assert.equal(f.s.flag3b78,1);
  }
  f.s.field3c24=null;f.heap.bytes(f.actor,0x3696,256).fill(0);f.heap.bytes(root,0x3696,256).fill(0);f.api.deleteActor(f.actor);f.api.deleteActor(root);
  assert.equal(f.heap.diagnostics().heapAllocations,0);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
 }
});
