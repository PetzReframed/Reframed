import {nativePersistentRetirement} from './native-persistent-retirement.js';
import {nativeSavedToyReadIdentity} from './native-saved-toy-read-identity.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews,nativeActorRecordViews} from './native-actor-storage.js';
import {createNativeFamilyRoomToyConstruction,registerNativeExeFamilyRoomToy} from './native-family-room-toy-construction.js';
import {NATIVE_REFERENCE_LINK_BASE_VTABLE} from './native-reference-link.js';
import {createNativeReferenceHeadDestruction} from './native-reference-head-destruction.js';
import {createNativeOptionStorage} from './native-option-storage.js';
import {createNativeOptionWriting} from './native-option-writing.js';
import {createNativeCaseOptions} from './native-case-options.js';
import {NATIVE_PAINT_ACTORS} from './native-paint-module.js';
const table=address=>Object.freeze({address});
export const NATIVE_PAINT_BASE_TABLES=Object.freeze({
 brush:Object.freeze({root:table(0x5b1218),host:table(0x5b11e4),member:table(0x5b11d4),head:table(0x5b11c4),vb:Object.freeze({address:0x5b1518,field0:-0x130,field4:0x3c70-0x130}),hostVb:Object.freeze({address:0x5b1510,field0:-4,field4:0x3c70-0x3434})}),
 can:Object.freeze({root:table(0x5b15e8),host:table(0x5b15b4),member:table(0x5b15a4),head:table(0x5b1594),vb:Object.freeze({address:0x5b18ec,field0:-0x130,field4:0x3c80-0x130}),hostVb:Object.freeze({address:0x5b18e4,field0:-4,field4:0x3c80-0x3434})}),
});
const projected=new WeakMap(),headBase=table(0x5a76d0),nil=x=>x===null||x===0;
export function nativePaintActorView(raw,kind){
 const spec=NATIVE_PAINT_ACTORS[kind],heap=nativeRuntimeMemoryFor(raw),owner=heap?.owner(raw);if(!spec||!owner||heap.bytes(owner).length!==spec.size)throw Error('Native Paint requires exact actor allocation.');const actor=createNativeActorStorage(heap,owner,'alpo');if(projected.has(actor)){if(projected.get(actor)!==kind)throw Error('Native Paint actor kind mismatch.');return actor;}
 if(owner instanceof Uint8Array&&!owner.execution)for(const key of['execution','fudgers','stackReset','field130'])Object.defineProperty(owner,key,Object.getOwnPropertyDescriptor(actor,key));
 const s=actor.execution,views=nativeActorRecordViews(heap,actor),bytes=heap.bytes(actor),d=new DataView(bytes.buffer,bytes.byteOffset,bytes.length);
 for(let offset=0x3c68;offset<spec.head;offset+=4){views.pointers.delete(offset);Object.defineProperty(s,'field'+offset.toString(16),{configurable:true,get:()=>d.getInt32(offset,true),set:n=>d.setInt32(offset,n,true)});}
 for(const o of[spec.head,spec.head+4,spec.head+8])views.pointers.add(o);Object.defineProperty(s,'field'+spec.head.toString(16),{configurable:true,value:views.record(spec.head,12)});projected.set(actor,kind);return actor;
}
export function createNativePaintLifecycle(world,virtual){
 const fail=n=>{throw Error('Native Paint lifecycle requires '+n+'.');},call=(n,...args)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...args);if(r?.then)fail('synchronous '+n);return r;},use=(n,f,...args)=>world[n]===undefined?f(...args):call(n,...args);
 const v=(a,slot,...args)=>{if(typeof virtual!=='function')fail('actual virtual dispatch');return virtual(a,a.execution.field0,slot,...args);};
 function frame(a,n,body){const h=nativeRuntimeMemoryFor(a),bytes=call('getNativePaintLifecycleStackBytes',a,n);if(!(bytes instanceof Uint8Array)||bytes.length!==n)fail('exact automatic bytes');const raw=h.registerStackStorage(bytes);try{const result=body(h,raw,createNativeHeapRecordViews(h,raw));h.releaseStackStorage(raw);return result;}catch(e){if(Number.isInteger(e?.nativeCode))h.releaseStackStorage(raw);throw e;}}
 function publish(a,t){const s=a.execution,vb=s.field130;s.field0=t.root;s.field3430.field0=t.host;s.field364c.field0=t.member;s['field'+(vb.field4+0x130).toString(16)].field0=t.head;}
 function construct(raw,kind,virtualBase=1){const a=nativePaintActorView(raw,kind),spec=NATIVE_PAINT_ACTORS[kind],t=NATIVE_PAINT_BASE_TABLES[kind],s=a.execution;
  registerNativeExeFamilyRoomToy(t,kind==='can'?'paintcan':'paintbrush');
  return frame(a,8,(h,r,views)=>{views.record(0,4).field0=0;h.writePointer(r,4,a);if(virtualBase){s.field130=t.vb;s.field3434=t.hostVb;views.record(0,4).field0=1;const head=s['field'+spec.head.toString(16)];head.field8=head;head.field4=head;head.field0=headBase;}
   try{use('constructNativePaintToyBase',x=>createNativeFamilyRoomToyConstruction(world).constructBase(x,0),a);}catch(e){if(Number.isInteger(e?.nativeCode)&&virtualBase)createNativeReferenceHeadDestruction(world).destroy(s['field'+spec.head.toString(16)]);throw e;}
   publish(a,t);for(const field of['flag365c','flag365d','flag365e',...(kind==='brush'?['flag365f']:[]),'flag3660'])s[field]=1;
   if(kind==='brush'){s.field3670=20;s.field3c68=0;s.field3c6c=7;}else{s.field366c=5;s.field3674=19;for(const offset of[0x3c68,0x3c6c,0x3c70,0x3c74,0x3c78])s['field'+offset.toString(16)]=0;s.field3c7c=7;}return a;
  });
 }
 function constructModule(raw,kind,tables){const a=nativePaintActorView(raw,kind),s=a.execution,head=s['field'+NATIVE_PAINT_ACTORS[kind].head.toString(16)];s.field130=tables.vb;s.field3434=tables.hostVb;head.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;head.field8=head;head.field4=head;head.field0=headBase;construct(a,kind,0);publish(a,tables);return a;}
 function factoryFrame(info,body){return frame(info,4,(_h,_r,views)=>{views.record(0,4).field0=0;return body();});}
 function optionKey(a,bytes,saved=null){const s=a.execution,h=nativeRuntimeMemoryFor(a),name=h.bytes(a).subarray(0x3696),end=name.indexOf(0);if(end<0)fail('terminated actor name');const key=(saved?.name??String.fromCharCode(...name.subarray(0,end)))+' '+(saved?.id??((s.field3694<<16)>>16))+"'s Paint Color";if(key.length>=bytes.length)fail('original option key capacity');bytes.set(Uint8Array.from(key+'\0',c=>c.charCodeAt(0)));return bytes;}
 function properties(a,kind){nativePaintActorView(a,kind);return frame(a,256,(h,r)=>{const key=optionKey(a,h.bytes(r),nativeSavedToyReadIdentity(a)),offset=kind==='can'?0x3c7c:0x3c6c;use('readNativePaintColorOption',(owner,k,out,n,type,zero)=>createNativeOptionStorage(world).read(owner,k,out,n,type,zero),world.global6658d0,key,h.bytes(a,offset,4),4,3,0);return v(a,kind==='can'?0x2f0:0x2ec,a.execution['field'+offset.toString(16)]);});}
 function destroy(a,kind,base){nativePaintActorView(a,kind);if(typeof base!=='function')fail('native Toy destructor');return frame(a,260,(h,r)=>{h.writePointer(r,0,a);publish(a,NATIVE_PAINT_BASE_TABLES[kind]);
  const shell=()=>call('getShlGlobals');try{
   if(!nil(shell())&&shell().flag2c&&(nil(shell())||shell().field30!==0)&&!call('getNativeShellGlobalStorage').global668a84.flag10&&(Number(v(a,0x178))&255)&&!(a.execution.field39a8&0x200)){
    const key=optionKey(a,h.bytes(r,4,256));if(shell().flag2d||nativePersistentRetirement(a))use('writeNativePaintColorOption',(owner,k,b,n,type)=>createNativeOptionWriting(world).write(owner,k,b,n,type),world.global6658d0,key,h.bytes(a,kind==='can'?0x3c7c:0x3c6c,4),4,3);else use('removeNativePaintColorOption',(owner,k)=>createNativeCaseOptions(world).removeOption(owner,k),world.global6658d0,key);
   }
  }catch(e){if(Number.isInteger(e?.nativeCode))base(a);throw e;}return base(a);
 });}
 return{construct,constructModule,factoryFrame,publish,properties,destroy};
}
