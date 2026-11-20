import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeMarbleVase} from '../../web/petz/native-marble-vase.js';

function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),owners=[],frames=[],events=[];
 const actor=()=>{const raw=heap.hostServices.allocateNativePetConstruction(0x3c84);heap.bytes(raw).fill(0);owners.push(raw);const a=createNativeActorStorage(heap,raw,'alpo'),tail=createNativeHeapRecordViews(heap,raw).record(0x3c68,16);for(let o=0;o<16;o+=4)Object.defineProperty(a.execution,'field'+(0x3c68+o).toString(16),{get:()=>tail['field'+o.toString(16)],set:x=>tail['field'+o.toString(16)]=x});Object.defineProperty(a.execution,'flag3c68',{get:()=>tail.flag0,set:x=>tail.flag0=x});return a;};
 const vase=actor(),plant=actor(),s=vase.execution,root={root:true};s.field0=root;plant.execution.field0={plant:true};
 Object.assign(s,{field3c68:100,field3c6c:100,field3c70:150,field3c74:120,field3b64:{area:true}});
 let point=[110,110],rect=[100,90,140,140],type=31,live=0,hold=[110,110];
 const world={...heap.hostServices,getNativeMarbleVaseStackBytes:(_a,n)=>{const b=new Uint8Array(n).fill(0xa5);frames.push(b);return b;},getShlGlobals:()=>({field2f8:0,field2fc:0}),castNativeMarbleVaseBehavior:()=>null,castNativeMarbleVaseArea:h=>h,castNativeMarbleVaseSeed:a=>a};
 const dispatch=(a,t,slot,...args)=>{events.push({a,t,slot,args});if(world.dispatch)return world.dispatch(a,t,slot,...args);
  if(slot===0x34){args[0].field0=point[0];args[0].field4=point[1];return args[0];}
  if(slot===0x3c){args[0].field0=hold[0];args[0].field4=hold[1];return args[0];}
  if(slot===0x18c)return type;if(slot===0x2ec)return live;if(slot===0x1a8)return 1;
  if(slot===0x28)return Object.fromEntries(['field0','field4','field8','fieldc'].map((k,i)=>[k,a===vase?[90,90,150,180][i]:rect[i]]));
  if(slot===0x2c||slot===0x22c)events.at(-1).values=['field0','field4','field8','fieldc'].map(k=>args[0][k]);
 };
 const api=createNativeMarbleVase(world,dispatch),close=()=>{for(const raw of owners)heap.hostServices.freeNativePetConstruction(raw);assert.equal(heap.diagnostics().heapAllocations,0);assert.equal(heap.stackDiagnostics().frames,0);};
 return{heap,world,vase,plant,s,frames,events,api,close,set(o){if(o.point)point=o.point;if(o.rect)rect=o.rect;if(o.hold)hold=o.hold;if(o.type!==undefined)type=o.type;if(o.live!==undefined)live=o.live;}};
}

test('Vase property initialization has exact fixed rows, live virtual capture and no random draws',()=>{
 const f=fixture();f.world.nextRandom=()=>assert.fail('fixed Vase properties do not draw RNG');f.world.dispatch=(_a,t,slot)=>{assert.equal(t,f.s.field0);assert.equal(slot,0x190);f.s.field0={next:true};};
 f.api.properties(f.vase,1);assert.deepEqual(f.events.map(e=>e.args),[[2,65],[6,10],[7,13],[8,80],[9,40],[10,30],[19,5],[26,5]]);
 f.events.length=0;f.api.properties(f.vase,0);assert.equal(f.events.length,0);f.close();
});

test('Vase mouth uses half-open center bounds and the live cursor as fallback',()=>{
 for(const[p,mouse,want]of[[[100,100],[0,0],2],[[149,119],[0,0],2],[[150,110],[0,0],0],[[110,120],[0,0],0],[[0,0],[100,100],2],[[0,0],[150,100],0]]){
  const f=fixture();f.set({point:p});f.world.getShlGlobals=()=>({field2f8:mouse[0],field2fc:mouse[1]});assert.equal(f.api.dropTest(f.vase,f.plant),want);assert.equal(f.frames[0].length,16);f.close();
 }
});

test('Vase accepts only dead non-seed plants and an Area host; a Carrot is never admitted',()=>{
 const carrot={module:{container:'Toyz/Carrot Seeds.toy'}},daisy={module:{container:'Toyz/Daisy Seeds.toy'}};
 for(const[options,seed,host,want,table=daisy]of[[{},0,true,2],[{live:1},0,true,1],[{},1,true,1],[{type:5},0,true,1],[{rect:[0,0,70,40]},0,true,2],[{rect:[0,0,70,40]},0,true,1,carrot],[{rect:[0,0,69,40]},0,true,1,carrot],[{rect:[0,0,200,40]},0,true,2],[{rect:[0,0,200,40],live:1},0,true,1],[{rect:[0,0,200,40]},1,true,1],[{},0,false,1]]){
  const f=fixture();f.set(options);f.plant.execution.field0=table;f.plant.execution.flag3c68=seed;if(!host)f.world.castNativeMarbleVaseArea=()=>null;
  assert.equal(f.api.dropTest(f.vase,f.plant),want);assert.equal(f.events.filter(e=>e.slot===0x28).length,2,'both original rectangle queries still run');f.close();
 }
});

test('VaseBehavior runs its own admission before Area and live container acceptance',()=>{
 const f=fixture(),behavior={field0:{interface:true}};f.world.castNativeMarbleVaseBehavior=()=>behavior;f.world.castNativeMarbleVaseSeed=()=>assert.fail('interface short circuits seed cast');
 f.world.invokeNativeMarbleVaseBehavior=(b,t,slot,a)=>{assert.equal(b,behavior);assert.equal(t,behavior.field0);assert.equal(slot,0);assert.equal(a,f.vase);f.s.field3b64=null;return 1;};
 assert.equal(f.api.dropTest(f.vase,f.plant),1);f.close();
});

test('Vase child positioning clamps the hold point and clips grabbing below the mouth',()=>{
 const f=fixture();f.set({rect:[10,20,50,70],hold:[10,150]});f.api.position(f.vase,f.plant,1);
 assert.deepEqual(f.events.filter(e=>e.values).map(e=>[e.slot,e.values]),[[0x2c,[105,-10,145,40]],[0x22c,[105,-10,145,120]]]);assert.equal(f.frames[0].length,24);
 f.events.length=0;f.api.position(f.vase,f.plant,0);assert.deepEqual(f.events.filter(e=>e.values).map(e=>[e.slot,e.values]),[[0x22c,[10,20,50,120]]]);f.close();
});

test('Vase typed callback failures release automatic storage; mass notifications use signed DWORD arithmetic',()=>{
 const f=fixture(),error=Object.assign(Error('geometry'),{nativeCode:2});f.world.dispatch=()=>{throw error;};assert.throws(()=>f.api.position(f.vase,f.plant,1),e=>e===error);
 f.s.field138=0x7fffffff;f.plant.execution.field138=2;const seen=[];f.world.notifyNativeMarbleVaseBaseChild=(a,c,added)=>seen.push([a.execution.field138,added]);f.api.childAdded(f.vase,f.plant);f.api.childRemoved(f.vase,f.plant);assert.deepEqual(seen,[[-2147483647,true],[2147483647,false]]);f.close();
});

function children(f,rows){f.world.enumerateNativeMarbleVaseChildren=(_host,vector,predicate)=>{
 assert.equal(predicate.fieldc,0);f.world.freeNativePetConstruction(vector.field0);vector.field0=f.world.allocateNativePetConstruction(Math.max(rows.length*4,1));vector.field4=rows.length;vector.field8=rows.length;
 rows.forEach((a,i)=>f.heap.writePointer(vector.field0,i*4,a));return rows.length;
};}

test('Vase Host admission preserves base result and runs seed removal, death and old-holder reset in original order',()=>{
 const f=fixture(),order=[];f.world.moveNativeMarbleVaseChild=(a,c,from)=>{assert.equal(a,f.vase);assert.equal(c,f.plant);assert.equal(from,17);order.push('base');return 0;};
 f.world.dispatch=(a,_t,slot,...args)=>{order.push(slot);if(slot===0x2f0)assert.deepEqual(args,[f.plant,1]);};
 f.world.removeNativeMarbleVaseSeedFromHost=(a,host,first,second)=>{assert.equal(a,f.plant);assert.equal(host,f.s.field3430);assert.deepEqual([first,second],[0,'GrabbedB']);order.push('removal');};
 assert.equal(f.api.moveInside(f.vase,f.plant,17),0);assert.deepEqual(order,['base',0x2f0,0x218,'removal',0x2f4,0x17c,0x17c]);f.close();
});

test('Vase spill allocates only its original28-byte scope and returns Case-refused children to Area',()=>{
 const f=fixture();children(f,[f.plant]);f.s.flag3438=1;const order=[],caseActor={execution:{field3430:{field0:{case:true}}}};
 f.world.dispatch=(_a,_t,slot)=>{assert.equal(slot,0x144);return 1;};
 f.world.getNativeMarbleVaseCaseReference=ref=>{ref.fieldc=caseActor;ref.field4=ref;ref.field8=ref;return ref;};
 f.world.admitNativeMarbleVaseCaseChild=(a,h,t,c,from)=>{assert.equal(a,caseActor);assert.equal(h,caseActor.execution.field3430);assert.equal(t,h.field0);assert.equal(c,f.plant);assert.equal(from,f.vase);order.push('case');return 0;};
 f.world.moveNativeMarbleVaseChildToArea=a=>{assert.equal(a,f.plant);order.push('area');};f.api.spill(f.vase);assert.deepEqual(order,['case','area']);assert.equal(f.frames.at(-1).length,28);f.close();
});

test('Inactive Vase Host skips enumeration but still releases the allocated vector',()=>{
 const f=fixture();f.s.flag3438=0;f.world.enumerateNativeMarbleVaseChildren=()=>assert.fail('inactive Host');f.api.spill(f.vase);f.close();
});

test('Vase FixRects derives a floor mouth, positions children and captures dirty root before child callback',()=>{
 const f=fixture();children(f,[f.plant]);f.s.field3b64=null;let dirtied=0;
 f.world.dispatch=(a,t,slot,...args)=>{
  if(slot===0x238)return 0;if(slot===0x23c){assert.equal(args[0],0);return;}
  if(slot===0x28){if(a===f.plant)f.s.field0={afterChild:true};return{field0:50,field4:60,field8:120,fieldc:180};}
  if(slot===0x20)return 1;if(slot===0x2f0){assert.deepEqual(args,[f.plant,1]);return;}
  if(slot===0x48){assert.notEqual(t,f.s.field0,'root captured before child GetDrawRect');dirtied++;return;}
  if(slot===0x44){assert.equal(t,f.s.field0);assert.equal(f.heap.bytes(args[0]).byteLength,0x34);dirtied++;return;}
  assert.fail('unexpected slot '+slot);
 };
 f.api.fixRects(f.vase,1);assert.deepEqual([f.s.field3c68,f.s.field3c6c,f.s.field3c70,f.s.field3c74],[60,60,110,80]);assert.equal(dirtied,2);assert.equal(f.frames.at(-1).length,44);f.close();
});

test('Vase draw retains vector ownership through base, child, group mask and texture callbacks',()=>{
 const f=fixture();children(f,[f.plant]);const film={field10:Uint8Array.from(Buffer.from('RestingA\0')),field112:23},order=[];f.s.field3c24=film;
 f.world.drawNativeMarbleVaseBase=()=>{assert.equal(f.heap.diagnostics().heapAllocations,3);order.push('base');};
 f.world.drawNativeMarbleVaseChild=(a,d,k)=>{assert.equal(a,f.plant);assert.equal(d,17);assert.equal(k,0);order.push('child');};
 f.world.findNativeMarbleVaseFrame=(filmArg,n)=>{assert.equal(filmArg,film);order.push(n);f.world.findNativeMarbleVaseFrame=()=>assert.fail('imported lookup reloaded');return n==='RestingA'?20:100;};
 f.world.moveNativeMarbleVaseFrameRect=(f,r,to,from)=>{assert.equal(f,film);assert.deepEqual([to,from],[103,23]);order.push('rect');return r;};
 f.world.drawNativeMarbleVaseMask=(f,n,d,r,c,k)=>{assert.equal(f,film);assert.deepEqual([n,d,k],[103,17,253]);assert.equal(r,c);order.push('mask');};
 f.api.draw(f.vase,0,0,17,2);assert.deepEqual(order,['base','child','RestingA','RestingB','rect','mask']);assert.equal(f.frames.at(-1).length,304);f.close();
});

test('Vase typed child-draw failure frees its actual snapshot and automatic frame',()=>{
 const f=fixture();children(f,[f.plant]);const error=Object.assign(Error('draw'),{nativeCode:4});f.world.drawNativeMarbleVaseBase=()=>{};f.world.drawNativeMarbleVaseChild=()=>{throw error;};assert.throws(()=>f.api.draw(f.vase,0,0,0,0),e=>e===error);f.close();
});

test('Vase spill respects the captured false query result even with a nonempty vector',()=>{
 const f=fixture();children(f,[f.plant]);const enumerate=f.world.enumerateNativeMarbleVaseChildren;f.world.enumerateNativeMarbleVaseChildren=(...a)=>{enumerate(...a);return 0;};f.s.flag3438=1;
 f.world.dispatch=()=>assert.fail('false list result must skip children');f.api.spill(f.vase);f.close();
});

test('Vase snapshot unwind clears only its freed vector pointer in all original scopes',()=>{
 for(const[method,n,offset]of[['spill',28,0],['fixRects',44,32],['draw',304,4]]){
  const f=fixture();children(f,[f.plant]);f.s.flag3438=1;const error=Object.assign(Error(method),{nativeCode:8});f.world.dispatch=()=>{throw error;};f.world.drawNativeMarbleVaseBase=()=>{};f.world.drawNativeMarbleVaseChild=()=>{throw error;};
  assert.throws(()=>f.api[method](f.vase,0,0,0,0),e=>e===error);const raw=f.frames.at(-1);assert.equal(raw.length,n);assert.equal(new DataView(raw.buffer).getUint32(offset,true),0);f.close();
 }
});

test('Vase captures Case-reference acquisition once for the entire contents snapshot',()=>{
 const f=fixture();children(f,[f.plant,f.plant]);f.s.flag3438=1;const caseActor={execution:{field3430:{field0:{case:true}}}};let calls=0;
 f.world.dispatch=()=>1;f.world.getNativeMarbleVaseCaseReference=ref=>{calls++;f.world.getNativeMarbleVaseCaseReference=()=>assert.fail('GetCase import reloaded');ref.fieldc=caseActor;ref.field4=ref;ref.field8=ref;return ref;};
 f.world.admitNativeMarbleVaseCaseChild=()=>1;f.api.spill(f.vase);assert.equal(calls,2);const raw=f.frames.at(-1);assert.notEqual(new DataView(raw.buffer).getUint32(0,true),0,'normal inline free retains original vector pointer bytes');f.close();
});


test('Vase movement captures y before x and keeps previous-center bytes distinct from held dy',()=>{
 const f=fixture();children(f,[f.plant]);f.s.field3ba4=1;f.s.field3ba0=null;
 f.world.getNativeMarbleVasePreviousRect=()=>({field0:10,field4:20,field8:30,fieldc:60});let queries=0,positioned=false;
 f.world.dispatch=(a,_t,slot,...args)=>{
  const raw=new DataView(f.frames.at(-1).buffer);
  if(slot===0x238)return ++queries===1?1:0;
  if(slot===0x34&&a===f.vase){
   assert.deepEqual([raw.getInt32(0,true),raw.getInt32(4,true)],[20,40]);
   raw.setInt32(0,25,true);raw.setInt32(4,45,true);let x=70;
   return{get field4(){x=110;return 100;},get field0(){return x;}};
  }
  if(slot===0x34){
   assert.deepEqual([raw.getInt32(0,true),raw.getInt32(4,true)],[85,45]);
   raw.setInt32(0,90,true);raw.setInt32(4,999,true);
   args[0].field0=10;args[0].field4=20;return args[0];
  }
  if(slot===0x38){assert.deepEqual(args.slice(1),[100,75]);positioned=true;return;}
  if(slot===0x20)return 0;if(slot===0x28)return{field0:0,field4:0,field8:10,fieldc:10};
  if(slot===0x48||slot===0x44)return;assert.fail('unexpected slot '+slot);
 };
 f.api.fixRects(f.vase,0);assert.equal(positioned,true);f.close();
});
