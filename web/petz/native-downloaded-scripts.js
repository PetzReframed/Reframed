import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeRawMemory,NATIVE_RAW_MEMORY_VTABLE} from './native-raw-memory.js';
import {nativeMemoryStorage} from './native-memory-storage.js';
import {createNativeMemoryLoading} from './native-memory-loading.js';
import {createNativeMemoryDestruction} from './native-memory-destruction.js';
import {createNativeBreedFrameLoading} from './native-breed-frame-loading.js';
import {createNativeFrameData} from './native-frame-data.js';
import {resolveNativeStack} from './native-stack-storage.js';
// LoadDownloadedScripts47d2f0..47d7f4, including its ErrorType catch.
// Frame maps EBP-40 through EBP+14:52 locals,20 saved bytes,12 incoming.
const MAGIC='PFM_[V2.001] (c) 1997 PF. Magic, Inc. Lets not talk about me.';
const nil=v=>v===null||v===0,key=n=>`field${n.toString(16)}`;
export function createNativeDownloadedScripts(world){
 const call=(name,...args)=>{const fn=world[name];if(typeof fn!=='function')throw Error(`Native downloaded scripts require ${name}.`);const value=fn.call(world,...args);if(value?.then)throw Error(`Native downloaded scripts require synchronous ${name}.`);return value;};
 const heap=p=>{const h=nativeRuntimeMemoryFor(p);if(!h)throw Error('Native downloaded scripts require shared backing.');return h;};
 const data=p=>{const b=heap(p).bytes(p);return new DataView(b.buffer,b.byteOffset,b.byteLength);};
 const get=(p,o)=>data(p).getInt32(o,true),put=(p,o,v)=>data(p).setInt32(o,v,true);
 const bytes=p=>p instanceof Uint8Array?p:heap(p).bytes(p);
 const text=p=>{if(typeof p==='string')return p.split('\0')[0];const b=bytes(p);let i=0;while(b[i]!==0){if(i>=b.length)throw Error('Native downloaded scripts require terminated text.');i++;}return String.fromCharCode(...b.subarray(0,i));};
 const alloc=n=>{const p=call('allocateNativePetConstruction',Math.max(n>>>0,1));if(nil(p)){const e=call('getRawMemoryErrorState');e.parameter=String(n>>>0);e.code=1;throw Object.assign(Error('Native downloaded script allocation failed'),{nativeCode:1});}bytes(p).fill(0);return p;};
 const frames=createNativeBreedFrameLoading(world),memory=createNativeRawMemory(world);
 function reserve(s,base,capacity,stride=4){const old=s[key(base)];s[key(base+8)]=capacity;const raw=alloc(Math.imul(capacity,stride)),count=s[key(base+4)];s[key(base)]=raw;for(let i=0;i<Math.imul(count,stride)/4;i++)put(raw,i*4,0);const copied=s[key(base+4)],destination=s[key(base)];for(let i=0;i<Math.imul(copied,stride)/4;i++)put(destination,i*4,get(old,i*4));if(!nil(old))call('freeNativePetConstruction',old);}
 function resize(s,base,count,stride=4){const cap=s[key(base+8)];if(cap<count)reserve(s,base,Math.max(1,(cap*2)|0,count),stride);const prior=s[key(base+4)];if(prior<count){const raw=s[key(base)];for(let i=Math.imul(prior,stride);i<Math.imul(count,stride);i+=4)put(raw,i,0);}s[key(base+4)]=count;}
 function zero(pointer,count){for(let i=0;i<count;i++)put(pointer,i*4,0);}
 function clear(s,base){const count=s[key(base+4)];if(count!==0)zero(s[key(base)],count);}
 function loadFrames(owner,path,library){const old=owner.field17c;if(!nil(old)){frames.destroy(old,1);owner.field17c=null;}owner.field17c=frames.create(owner,path,library);}
 const resolver=actor=>createNativeFrameData(actor,new Proxy(world,{get(t,k){if(k==='getFrameDataNode')return(_a,node)=>node;const v=Reflect.get(t,k,t);return typeof v==='function'?v.bind(t):v;}}));
 function unload(actor){const s=actor.execution;s.flag3389=0;s.field338c=0;s.field3394=0;resize(s,0x33d4,0);resize(s,0x33e0,0);const ignoredCount=s.field33d8,ignoredBase=s.field33d4;const count=s.field33d8,p=s.field33d4;zero(p,count);clear(s,0x33e0);s.field33f0=0;const bound=s.field339c;s.field3022=0;if(bound>0){resize(s,0x33a0,s.field33bc,32);const count=s.field33a4,source=s.field33b8,destination=s.field33a0;for(let i=0;i<count*8;i++)put(destination,i*4,get(source,i*4));s.field33b0=0;}const resource=s.field3080;if(nil(resource))return;const downloaded=resource.field17c;if(!nil(downloaded)){frames.destroy(downloaded,1);resource.field17c=null;}const resolve=resolver(actor);let frame=s.field3084,root=s.field3080;if(nil(resolve.getRealData(root,frame,false)))s.field3084=0;frame=s.field31b8;root=s.field3080;if(nil(resolve.getRealData(root,frame,false)))s.field31b8=s.field3084;}
 function load(actor,path,withFrames,library){if(typeof path==='string')path=Uint8Array.from([...path.split('\0')[0]].map(c=>c.charCodeAt(0)).concat(0));const h=heap(actor),input=call('getNativeDownloadedScriptsStackBytes',actor,84);if(!(input instanceof Uint8Array)||input.length!==84)throw Error('Native downloaded scripts require84 frame bytes.');const raw=h.registerStackStorage(input),s=actor.execution;h.writePointer(raw,72,path);put(raw,76,withFrames);h.writePointer(raw,80,library);h.writePointer(raw,36,actor);h.writePointer(raw,44,null);let armed=false,pending=false;
 const read=o=>get(raw,o),write=(o,v)=>put(raw,o,v),pointer=o=>h.readPointer(raw,o),store=(o,v)=>h.writePointer(raw,o,v);
 function destroy(p){if(p.field0===NATIVE_RAW_MEMORY_VTABLE)return createNativeMemoryDestruction(world).deleteMemory(p,1);return call('invokeNativeDownloadedScriptMemoryVirtual',p,p.field0,0,1);}
 function wrong(line,slot){const parameter=text(pointer(72)).slice(0,1023);call('reportRawMemoryDiagnostic',0x6444a8,parameter,0x3ff);call('getRawMemoryErrorState').parameter=parameter;call('getRawMemoryErrorState').code=10;call('reportRawMemoryDiagnostic',0x63ac58,0x64374c,line,10);const code=call('getRawMemoryErrorState').code;write(slot,code);throw Object.assign(Error('Native downloaded script signature mismatch'),{nativeCode:code});}
 function compare(p){const b=bytes(p);for(let i=0;i<=MAGIC.length;i++){if(i>=b.length)throw Error('Native downloaded script signature backing');if(b[i]!== (i===MAGIC.length?0:MAGIC.charCodeAt(i)))return false;}return true;}
 try{unload(actor);armed=true;if((read(76)&255)!==0){const lib=pointer(80),name=pointer(72),owner=s.field3080;loadFrames(owner,name,lib);}const allocated=alloc(32);store(76,allocated);pending=true;const object=nil(allocated)?null:memory.construct(nativeMemoryStorage(allocated),pointer(80));pending=false;store(44,object);createNativeMemoryLoading(world).load(object,pointer(72),'rb',0,1);const locked=memory.lock(object,0,0);if(!compare(locked))wrong(0x38d,32);const payload=heap(locked).bytes(locked),prefix=MAGIC.length+1,header=payload.subarray(prefix);let cursor=prefix+20;store(28,payload.subarray(cursor));write(0,get(header,0));write(4,get(header,4));write(8,get(header,8));const extra=get(header,12),actions=get(payload,cursor-4);write(80,actions);resize(s,0x33ac,actions,32);resize(s,0x33d4,Math.imul(s.field33ec,extra));resize(s,0x33e0,Math.imul((s.field33ec+extra)|0,extra));const ignoredCount=s.field33d8,ignoredPointer=s.field33d4;const count=s.field33d8,words=s.field33d4;zero(words,count);clear(s,0x33e0);const liveActions=read(80);s.field33f0=extra;cursor=(cursor+(liveActions<<5))|0;s.field3022=extra;let length=get(payload,cursor);cursor+=4;write(24,length);store(20,payload.subarray(cursor));write(76,0);
 while(read(76)<read(80)){const records=pointer(28),offset=read(76)<<5,row=heap(records).bytes(records,offset,32);let action=(s.field338c+100000)|0,from=get(row,8),to=get(row,12);if(from!==to&&data(row).getInt16(20,true)!==0){let width=s.field33ec,base,index;if(from<width){if(to<width){index=(Math.imul(width,from)+to)|0;base=s.field33c8;}else{index=(Math.imul(s.field33f0,from)+to-20000)|0;base=s.field33d4;}}else{if(to>=width)to=(width+to-20000)|0;write(40,to);index=(Math.imul((s.field33f0+width)|0,(from-20000)|0)+read(40))|0;base=s.field33e0;}put(base,index*4,action);}const sourceId=get(row,0),bound=s.field339c;let destination;
 if(sourceId<bound){destination=sourceId<s.field33a4?heap(s.field33a0).bytes(s.field33a0,sourceId<<5,32):heap(s.field33ac).bytes(s.field33ac,(sourceId-100000)<<5,32);for(let i=0;i<8;i++)put(destination,i*4,get(row,i*4));const id=get(row,0),limit=s.field33a4,target=id<limit?s.field33a0:s.field33ac,index=id<limit?id:id-100000;data(target).setInt16((index<<5)+26,1,true);}else{destination=action<s.field33a4?heap(s.field33a0).bytes(s.field33a0,action<<5,32):heap(s.field33ac).bytes(s.field33ac,(action-100000)<<5,32);for(let i=0;i<8;i++)put(destination,i*4,get(row,i*4));const limit=s.field33a4,target=action<limit?s.field33a0:s.field33ac,index=action<limit?action:action-100000;data(target).setInt16((index<<5)+26,1,true);s.field338c=(s.field338c+1)|0;}const previous=read(76);length=read(24);cursor=pointer(20);write(76,(previous+1)|0);}
 // ESI/EDI are retained length/input pointer; the zero-action branch uses their initial values.
 length=read(24);let source=pointer(20);const cap=s.field3398;if(length>cap)reserve(s,0x3390,Math.max(length,Math.max((cap*2)|0,1)));const prior=s.field3394;if(length>prior){const count=(length-prior)|0,p=s.field3390;for(let i=0;i<count;i++)put(p,(prior+i)*4,0);}s.field3394=length;write(76,length);const current=s.field3394,requested=current>length?current:read(76);resize(s,0x3390,requested);let destination=s.field3390,remaining=length;store(76,source);for(;;){const old=remaining;remaining=(remaining-1)|0;write(80,remaining);if(old<=0)break;const next=pointer(76),value=get(next,0);put(destination,0,value);destination=heap(destination).bytes(destination,4);store(76,heap(next).bytes(next,4));remaining=read(80);}const tail=heap(source).bytes(source,length*4);if(!compare(tail))wrong(0x3cc,16);const owned=pointer(44);memory.unlock(owned);if(!nil(owned))destroy(owned);h.releaseStackStorage(raw);return s.field338c>0;
 }catch(error){if(!Number.isInteger(error?.nativeCode))throw error;if(pending)call('freeNativePetConstruction',pointer(76));if(!armed){h.releaseStackStorage(raw);throw error;}const object=pointer(44);if(!nil(object))destroy(object);const owner=pointer(36);unload(owner);const state=call('getRawMemoryErrorState'),code=state.code;state.code=0;call('getRawMemoryErrorState').previousCode=code;const restored=pointer(36);h.releaseStackStorage(raw);return restored.execution.field338c>0;}
 }
 // PopScript's actionDone residency branch 482a29..482b45, reached with +3389 set and no +32ec
 // snapshot; the caller then writes +3030 = -1. An action still in use, or a current or
 // reference frame inside the downloaded frames, clears +3388; the first pass only arms it.
 function completeResidency(actor){
  const s=actor.execution,index=s.field3030;
  if(index<0||index>=s.field339c){s.flag3388=0;return;}
  const ordinary=index<s.field33a4,rows=ordinary?s.field33a0:s.field33ac,row=ordinary?index:(index-100000)|0;
  if(data(rows).getInt16((row<<5)+0x1a,true)!==0){s.flag3388=0;return;}
  for(const frame of['field3084','field31b8']){const root=s.field3080,downloaded=root.field17c;if(!nil(downloaded)&&resolver(actor).getRealData(root,s[frame],false)===downloaded){s.flag3388=0;return;}}
  if(!(Number(s.flag3388)&255)){s.flag3388=1;return;}
  if(s.field2d64!==0)return; //4098f0 diagnostic only
  const stack=resolveNativeStack(actor.stackReset,actor.stackReset.activeStack);
  if(stack.field90>stack.field98)return; //4098f0 diagnostic only
  unload(actor);
 }
 return{load,unload,loadFrames,completeResidency};
}
