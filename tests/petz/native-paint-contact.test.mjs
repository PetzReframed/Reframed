import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {nativePaintActorView} from '../../web/petz/native-paint-lifecycle.js';
import {createNativePaintContact} from '../../web/petz/native-paint-contact.js';
import {NATIVE_CHARACTER_SCENE_PREDICATE} from '../../web/petz/native-scene-candidate-query.js';
function fixture(kind='can'){
 const h=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),alloc=h.hostServices.allocateNativePetConstruction,objects=[],make=(type='can')=>{const a=nativePaintActorView(alloc(type==='brush'?0x3c7c:0x3c8c),type);objects.push(a);a.execution.field0={test:true};a.execution.field3080={};return a;},a=make(kind),target=make(),cursor={execution:{field3cbc:0}},caseActor=make(),shell={flag2b:0},frames=[],events=[],w={...h.hostServices,getShlGlobals:()=>shell,getNativePaintCanStackBytes:(_a,n)=>{const b=new Uint8Array(n).fill(0xa5);frames.push(b);return b;}};
 w.getNativePaintBrushStackBytes=w.getNativePaintCanStackBytes;w.getNativePaintCursor=()=>cursor;cursor.execution.field3cbc=0;a.execution.field3c38=null;a.execution[kind==='can'?'field3c7c':'field3c6c']=8;a.execution.field3c24={field114:{field90:0,field98:0}};
 const rows=[target];w.queryNativePaintCharacters=(_scene,out,p)=>{assert.equal(p.field0,NATIVE_CHARACTER_SCENE_PREDICATE);w.freeNativePetConstruction(out.field0);out.field0=alloc(rows.length*4);out.field4=out.field8=rows.length;rows.forEach((r,i)=>h.writePointer(out.field0,i*4,r));};
 w.getNativePaintCaseReference=r=>{r.field4=r;r.field8=r;r.fieldc=caseActor;return r;};
 w.hitNativePaintColorGroup=(pet,node,rect,state,p)=>{assert.equal(pet,target);assert.equal(node,target.execution.field3080);assert.deepEqual([p.field0,p.field4],[20,30]);assert.equal(state.words.length,77);state.words[0]=123;return 3;};
 w.setNativePaintGroupColor=(...args)=>events.push(['color',...args]);w.setNativePaintGroupBallColor=(...args)=>events.push(['mouse',...args]);
 const dispatch=(o,t,slot,...args)=>{events.push([slot,o,t,...args]);if(w.virtual)return w.virtual(o,t,slot,...args);
  if(slot===0x34){args[0].field0=kind==='brush'?38:20;args[0].field4=kind==='brush'?40:30;return args[0];}
  if(slot===0x28)return{field0:0,field4:0,field8:50,fieldc:60};if(slot===0x1b8)return 0;if(slot===0x10)return 1;if(slot===0x1c)return 0;if(slot===0x790||slot===0x474||slot===0x2a8)return;assert.fail(slot.toString(16));};
 const api=createNativePaintContact(w,dispatch);
 return{h,w,a,target,cursor,caseActor,shell,frames,events,rows,make,api,kind,run(){api.paint(a,kind);},close(){for(const o of objects)w.freeNativePetConstruction(o);assert.equal(h.diagnostics().heapAllocations,0);assert.equal(h.stackDiagnostics().frames,0);}};
}
test('Can paints the live Cartesian state, inserts the real event arguments and requests portrait before cooldown and Foley',()=>{
 const f=fixture();f.run();assert.equal(new DataView(f.h.bytes(f.target).buffer,f.h.bytes(f.target).byteOffset).getInt32(0x31b8,true),123);
 assert.equal(f.a.execution.field3c78,14);assert.deepEqual(f.events.filter(e=>typeof e[0]==='number').map(e=>e[0]),[0x34,0x28,0x1b8,0x10,0x28,0x790,0x474,0x1c,0x2a8]);
 assert.deepEqual(f.events.find(e=>e[0]===0x790).slice(3),[14,f.a,f.cursor]);assert.deepEqual(f.events.find(e=>e[0]===0x474).slice(3),[243]);assert.equal(f.events.find(e=>e[0]==='color')[3],3);
 assert.notEqual(new DataView(f.frames[0].buffer).getUint32(28,true),0);assert.equal(f.frames[0][3],1);f.close();
});
test('Brush uses its actual tip, captures the film across lookup, and uses the live held film for UsedA',()=>{
 const f=fixture('brush'),first=f.a.execution.field3c24,next={field114:{field90:0,field98:0}},order=[];f.a.execution.field3c38=f.cursor;
 f.w.findNativePaintGroup=(film,name)=>{assert.equal(film,first);assert.equal(name,'UsedA');f.a.execution.field3c24=next;order.push('find');return 9;};
 f.w.countNativePaintGroup=(film,index)=>{assert.equal(film,first);assert.equal(index,9);order.push('count');return 17;};
 f.w.pushNativePaintGroup=(film,name)=>{assert.equal(film,next);assert.equal(name,'UsedA');order.push('push');};f.run();assert.equal(f.a.execution.field3c68,17);assert.deepEqual(order,['find','count','push']);f.close();
});
test('A front character blocked by the Case prevents painting a character behind it and releases both borrowed rings',()=>{
 const f=fixture(),behind=f.make();f.rows.unshift(behind);const old=f.w.getNativePaintCaseReference;let references=0;f.w.getNativePaintCaseReference=r=>{references++;return old(r);};
 f.w.virtual=(o,_t,slot,...args)=>{if(slot===0x34){args[0].field0=20;args[0].field4=30;return args[0];}if(slot===0x28){assert.notEqual(o,behind);return{field0:0,field4:0,field8:50,fieldc:60};}if(slot===0x1b8)return 1;assert.fail(slot.toString(16));};
 f.run();assert.equal(references,2);const d=new DataView(f.frames[0].buffer);assert.equal(d.getUint32(12+4,true),d.getUint32(12+8,true));assert.equal(d.getUint32(56+4,true),d.getUint32(56+8,true));assert.equal(f.frames[0][2],0);assert.equal(f.events.some(e=>e[0]==='color'),false);f.close();
});
test('The cursor gate frees and clears its empty vector, unlike normal inline retirement',()=>{
 const f=fixture();f.cursor.execution.field3cbc=0x20d1;f.run();assert.equal(f.events.length,0);assert.equal(new DataView(f.frames[0].buffer).getUint32(28,true),0);f.close();
});
test('Native target failure unwinds nested Case borrowers and clears only the owned vector pointer',()=>{
 const f=fixture(),failure=Object.assign(Error('native rectangle failure'),{nativeCode:17});f.w.virtual=(o,_t,slot,...args)=>{if(slot===0x34){args[0].field0=20;args[0].field4=30;return args[0];}if(slot===0x28){if(o===f.caseActor)throw failure;return{field0:0,field4:0,field8:50,fieldc:60};}if(slot===0x1b8)return 1;assert.fail(slot.toString(16));};
 assert.throws(()=>f.run(),e=>e===failure);const d=new DataView(f.frames[0].buffer);assert.equal(d.getUint32(28,true),0);assert.equal(d.getInt32(32,true),1);assert.equal(d.getInt32(36,true),1);f.close();
});
test('Protected pet painting is gated, while native Mouse color uses fixed ball9 and no pet portrait',()=>{
 const f=fixture();f.shell.flag2b=1;f.target.execution.field39a8=0;f.w.virtual=(o,_t,slot,...args)=>{if(slot===0x34){args[0].field0=20;args[0].field4=30;return args[0];}if(slot===0x28)return{field0:0,field4:0,field8:50,fieldc:60};if(slot===0x1b8)return 0;if(slot===0x10||slot===0x1c)return 1;if(slot===0x2a8)return;assert.fail(slot.toString(16));};
 f.run();assert.equal(f.events.some(e=>e[0]==='color'),false);assert.deepEqual(f.events.find(e=>e[0]==='mouse').slice(3),[9,8]);assert.equal(f.a.execution.field3c78,14);f.close();
});
