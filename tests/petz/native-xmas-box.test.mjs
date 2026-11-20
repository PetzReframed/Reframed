import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {nativeXmasBoxView,createNativeXmasBox} from '../../web/petz/native-xmas-box.js';
import {nativeXmasDecorationView,NATIVE_XMAS_DECORATION_MODULES} from '../../web/petz/native-xmas-decoration.js';
import {createNativeReferenceLink,NATIVE_REFERENCE_LINK_BASE_VTABLE} from '../../web/petz/native-reference-link.js';

function fixture(light=false){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),world={...heap.hostServices,getNativeXmasBoxStackBytes:(_a,n)=>new Uint8Array(n).fill(0xa5),nextRandom:()=>0},container=`Toyz/Xmas ${light?'Light':'Ornament'} Box.toy`,module={container,sha256:NATIVE_XMAS_DECORATION_MODULES[container].sha256},raw=world.allocateNativePetConstruction(light?0x3cdc:0x3ccc),actor=nativeXmasBoxView(raw,module),s=actor.execution,calls=[],dispatch=(a,t,slot,...args)=>calls.push({a,t,slot,args});s.field0={box:true};s.field3430.field0={host:true};const inner=createNativeHeapRecordViews(heap,actor).record(light?0x3cbc:0x3cac,16);
 return{heap,world,raw,actor,s,module,inner,calls,dispatch,api:()=>createNativeXmasBox(world,dispatch),close(){world.freeNativePetConstruction(raw);assert.equal(heap.diagnostics().heapAllocations,0);assert.equal(heap.stackDiagnostics().frames,0);}};
}

test('both Box constructors publish the canonical saved-this view before Toy base and initialize only native tail fields',()=>{
 for(const light of[false,true]){const f=fixture(light),head=light?0x3cd0:0x3cc0,tables={root:{},host:{},member:{},head:{},vb:{field4:head-0x130},hostVb:{}},before=f.heap.bytes(f.actor,0x3c68,16).slice();
  const result=f.api().construct(f.raw,f.module,tables,(a,virtual)=>{assert.equal(virtual,0);assert.equal(a,f.actor);assert.equal(f.heap.stackDiagnostics().bytes,8);assert.equal(f.raw.execution,a.execution);assert.equal(f.heap.resolvePointer(f.heap.token(a)),a);});assert.equal(result,f.actor);assert.equal(f.s.field0,tables.root);assert.equal(f.s.field3430.field0,tables.host);assert.equal(f.s['field'+head.toString(16)].field0,tables.head);assert.deepEqual([f.inner.field0,f.inner.field4,f.inner.field8,f.inner.fieldc],[0,0,0,0]);assert.deepEqual(f.heap.bytes(f.actor,0x3c68,16),before);for(const flag of['flag365c','flag365d','flag365e','flag3660'])assert.equal(f.s[flag],1);f.close();
 }
});

test('Box trait initialization retains per-module type/color/weight and captured RNG tables',()=>{
 for(const light of[false,true]){const f=fixture(light),roots=[];let draw=0;f.world.nextRandom=()=>{roots.push(f.s.field0);f.s.field0={draw:++draw};f.world.nextRandom=()=>{throw Error('changed RNG');};return draw*4;};f.api().properties(f.actor,1);assert.deepEqual(f.calls.map(c=>c.args),[[2,light?50:49],[6,light?3:5],[7,12],[8,(light?65:80)+1],[9,67],[10,31],[11,0],[12,0],[19,19],[26,10]]);assert.deepEqual(f.calls.filter(c=>[8,9,10,19,26].includes(c.args[0])).map(c=>c.t),roots);f.close();}
});

test('Box dispenser requests original selector1, colors before initialization and uses the post-init Host table',()=>{
 for(const light of[false,true]){const f=fixture(light),childRaw=f.world.allocateNativePetConstruction(light?0x3c84:0x3c7c),child=nativeXmasDecorationView(childRaw,light),loaded={},hostAfter={};child.execution.field0={child:true};let api;f.world.loadNativeHostToyDownload=(type,path,index)=>{assert.deepEqual([type,path,index],[2,`\\Resource\\Toyz\\Xmas ${light?'Light':'Ornament'} Box.toy`,1]);return loaded;};f.world.castNativeHostToyDownload=(value,source,target)=>{assert.equal(value,loaded);assert.deepEqual([source,target],['XDownload','ToySprite']);return child;};
  api=createNativeXmasBox(f.world,(a,t,slot,...args)=>{if(slot===0x2f0)return api.newDecoration(a);if(slot===0x2d8){assert.equal(a,child);assert.equal(child.execution.field3c68,2);assert.deepEqual(args,[1,0]);f.s.field3430.field0=hostAfter;return;}assert.equal(slot,0x14);assert.equal(t,hostAfter);assert.deepEqual(args,[child,0]);return 1;});assert.equal(api.dispense(f.actor,2),1);f.world.freeNativePetConstruction(childRaw);f.close();
 }
});

test('returning matching decorations retire, while new items use signed-center placement and exact clipping before native admission',()=>{
 for(const light of[false,true]){const f=fixture(light),childRaw=f.world.allocateNativePetConstruction(light?0x3c84:0x3c7c),child=nativeXmasDecorationView(childRaw,light),trace=[];child.execution.field0={};[f.inner.field0,f.inner.field4,f.inner.field8,f.inner.fieldc]=[-7,-5,2,2];f.world.moveNativeXmasBoxChild=(box,item,from)=>{assert.equal(box,f.actor);assert.equal(item,child);trace.push(['move',from]);return 1;};const api=createNativeXmasBox(f.world,(a,t,slot,...args)=>{if(slot===0x18c)return light?43:42;if(slot===0x38){assert.deepEqual(args.slice(1),[-2,-1]);trace.push(['point']);return args[0];}if(slot===0x22c){assert.deepEqual([args[0].field0,args[0].field4,args[0].field8,args[0].fieldc],[-7,-5,2,2]);trace.push(['clip']);return;}if(slot===0x6c){trace.push(['retire',args[0]]);return;}throw Error('unexpected slot');});assert.equal(api.moveInside(f.actor,child,0),1);assert.deepEqual(trace,[['point'],['clip'],['move',0]]);trace.length=0;assert.equal(api.moveInside(f.actor,child,{}),1);assert.deepEqual(trace,[['retire',1]]);f.world.freeNativePetConstruction(childRaw);f.close();}
});

test('Box drop hit-test uses draw point then cursor and distinguishes matching return from Area-contained generic drop',()=>{
 const f=fixture(),child={execution:{field0:{}}};[f.inner.field0,f.inner.field4,f.inner.field8,f.inner.fieldc]=[10,20,30,40];let point={field0:0,field4:0},cursor={field2f8:15,field2fc:25},type=42;f.s.field3b64={};f.world.getShlGlobals=()=>cursor;f.world.castNativeXmasBoxArea=()=>({});const api=createNativeXmasBox(f.world,(a,t,slot,out)=>{if(slot===0x34)return point;if(slot===0x18c)return type;if(slot===0x1a8)return 1;throw Error('unexpected slot');});assert.equal(api.accepts(f.actor,child),2);type=0;assert.equal(api.accepts(f.actor,child),1);cursor.field2f8=30;assert.equal(api.accepts(f.actor,child),0);point={field0:10,field4:20};assert.equal(api.accepts(f.actor,child),1);f.s.field3b64=null;assert.equal(api.accepts(f.actor,child),0);f.close();
});

test('Box FixRects builds three/four original color cells and clips last child even when unchanged',()=>{
 for(const light of[false,true]){const f=fixture(light),childRaw=f.world.allocateNativePetConstruction(light?0x3c84:0x3c7c),child=nativeXmasDecorationView(childRaw,light),list=f.world.allocateNativePetConstruction(4),trace=[];child.execution.field0={};f.heap.writePointer(list,0,child);Object.assign(f.s.field3430,{field110:list,field114:1,flag109:0});f.s.field3b64=null;f.world.getNativeXmasBoxCaseReference=out=>{out.field4=out;out.field8=out;out.fieldc={};return out;};const source={field0:10,field4:100,field8:130,fieldc:180};let moved=1;
  const api=createNativeXmasBox(f.world,(a,t,slot,...args)=>{if(slot===0x68)return 0;if(slot===0x238)return moved;if(slot===0x23c)return;if(slot===0x28)return source;if(slot===0x38){trace.push(['point',...args.slice(1)]);return args[0];}if(slot===0x22c){trace.push(['clip',args[0].fieldc]);return;}throw Error('unexpected slot '+slot.toString(16));});api.fixRects(f.actor,0);assert.deepEqual(trace,[['point',70,112],['clip',125]]);const view=createNativeHeapRecordViews(f.heap,f.actor),cells=Array.from({length:light?4:3},(_,i)=>{const r=view.record(0x3c68+i*16,16);return[r.field0,r.field4,r.field8,r.fieldc];});assert.deepEqual(cells,light?[[13,110,39,170],[41,110,67,170],[67,107,93,167],[93,107,119,167]]:[[17,110,52,170],[54,110,89,170],[89,110,124,170]]);trace.length=0;moved=0;api.fixRects(f.actor,0);assert.deepEqual(trace,[['clip',125]]);f.world.freeNativePetConstruction(list);f.world.freeNativePetConstruction(childRaw);f.close();}
});

function clicksFixture(light){const f=fixture(light),shell={flag2da:1,flag2db:0,field2f8:115,field2fc:115,field514:0},caseActor={execution:{field0:{case:true}}},parent={},empty={},trace=[],headRaw=f.world.allocateNativePetConstruction(12),headViews=createNativeHeapRecordViews(f.heap,headRaw);for(const o of[0,4,8])headViews.pointers.add(o);const head=headViews.record(0,12);head.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;head.field4=head;head.field8=head;
 f.s.field3b64={};f.world.global66a088={fieldc:null};f.world.global66a098={fieldc:null};f.world.global66acf8=empty;f.world.castNativeXmasBoxArea=()=>({});f.world.castNativeHost=()=>parent;f.world.getShlGlobals=()=>shell;
 f.world.getNativeXmasBoxCaseReference=out=>{out.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;out.field4=out;out.field8=out;out.fieldc=caseActor;createNativeReferenceLink(f.world).link(out,head);return out;};f.world.notifyNativeXmasBoxEvent=(...args)=>trace.push(['notify',...args]);
 for(let i=0;i<(light?4:3);i++){const r=createNativeHeapRecordViews(f.heap,f.actor).record(0x3c68+i*16,16);[r.field0,r.field4,r.field8,r.fieldc]=[100+i*20,100,120+i*20,130];}
 const dispatch=(actor,t,slot,...args)=>{if(slot===0x21c)return null;if(slot===0x28){assert.equal(actor,caseActor);return{field0:0,field4:0,field8:50,fieldc:50};}if(slot===0x2ec){assert.equal(f.heap.stackDiagnostics().bytes,light?16:20);trace.push(['color',...args]);f.world.getShlGlobals=()=>{throw Error('captured Shell getter replaced');};return;}throw Error('unexpected click slot'+slot.toString(16));};
 return{...f,shell,caseActor,parent,empty,trace,head,dispatch,api:createNativeXmasBox(f.world,dispatch),base:host=>{assert.equal(host,f.s.field3430);trace.push(['base']);},close(){assert.equal(head.field4,head);assert.equal(head.field8,head);f.world.freeNativePetConstruction(headRaw);f.close();}};
}

test('Box clicks choose each original color on a rising press, notify using EmptySprite and retain captured Shell import',()=>{
 for(const light of[false,true])for(let color=0;color<(light?4:3);color++){const f=clicksFixture(light);f.shell.field2f8=110+color*20;f.api.runClicks(f.actor,f.base);assert.equal(f.shell.field514,10);assert.deepEqual(f.trace,[['color',color],['notify',13,f.actor,f.empty,0],['base']]);f.close();}
});

test('Ornament excludes cursor over Case; Light excludes Case parent, before its rising-edge test',()=>{
 const ornament=clicksFixture(false);ornament.shell.field2f8=10;ornament.shell.field2fc=10;ornament.api.runClicks(ornament.actor,ornament.base);assert.deepEqual(ornament.trace,[['base']]);ornament.close();
 const light=clicksFixture(true);light.world.castNativeHost=()=>light.caseActor;light.world.getShlGlobals=()=>{throw Error('Case gate must precede input');};light.api.runClicks(light.actor,light.base);assert.deepEqual(light.trace,[['base']]);light.close();
});

test('Box gates still delegate inherited input; an eligible press outside color cells still performs original notification',()=>{
 for(const kind of['held','selected','previous','outside']){const f=clicksFixture(false);if(kind==='held')f.world.global66a088.fieldc={};if(kind==='selected')f.world.global66a098.fieldc={};if(kind==='previous')f.shell.flag2db=1;if(kind==='outside')f.shell.field2f8=400;f.api.runClicks(f.actor,f.base);assert.deepEqual(f.trace,kind==='outside'?[['notify',13,f.actor,f.empty,0],['base']]:[['base']]);f.close();}
});

test('Ornament Case-rectangle native failure detaches its borrowed reference without running inherited input',()=>{
 const f=clicksFixture(false),error=Object.assign(Error('native Case rectangle'),{nativeCode:57}),api=createNativeXmasBox(f.world,(a,t,slot,...args)=>{if(slot===0x28)throw error;return f.dispatch(a,t,slot,...args);});assert.throws(()=>api.runClicks(f.actor,f.base),e=>e===error);assert.equal(f.trace.length,0);assert.equal(f.heap.stackDiagnostics().frames,0);f.close();
});
