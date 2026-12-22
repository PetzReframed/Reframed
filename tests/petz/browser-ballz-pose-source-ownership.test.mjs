import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {prepareNativePetzInfoStorage} from '../../web/petz/native-petz-info-storage.js';
import {createBrowserSurfacePlatform} from '../../web/petz/browser-surface-platform.js';
import {createBrowserBallzPoseSource} from '../../web/petz/browser-ballz-pose-source.js';

function fixture({resolvePointer}={}){
 const memory=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),surface=createBrowserSurfacePlatform(memory,{wasm:null}),h=memory.hostServices,alloc=n=>h.allocateNativePetConstruction(n);
 const destination=alloc(0xac),ballz=alloc(0x1100),lnz=alloc(16),shell=alloc(8),actor={},dc=surface.createDisplayContext();
 lnz.fill(0x37);shell.fill(0x5a);Object.assign(ballz,{field184:lnz});memory.writePointer(ballz,0x184,lnz);
 const world={getShell:()=>shell,globalLock:h.globalLock},heap=resolvePointer?{...memory,resolvePointer:token=>resolvePointer(token,memory)}:memory;
 const source=createBrowserBallzPoseSource({world,heap,surface});
 const bitmap=()=>{const handle=surface.hostServices.createCompatibleBitmap(dc,4,3),pixels=surface.bitmapPixels(handle);pixels.fill(231);memory.writePointer(destination,0x94,pixels);memory.writePointer(destination,0x9c,handle);return {handle,pixels};};
 const current=bitmap();let owner;
 function capture(){
  const original=Map.prototype.set;
  Map.prototype.set=function(key,value){if(value?.actor===actor&&value.ballz===ballz)owner=value;return original.call(this,key,value);};
  try{return source.capture(actor,ballz,destination);}finally{Map.prototype.set=original;}
 }
 return {memory,surface,h,world,source,actor,ballz,destination,current,bitmap,capture,owner:()=>owner};
}

test('a loose colour table is copied on every pose and can become a live heap view',()=>{
 const f=fixture(),bytes=new Uint8Array(256);
 f.world.global663388=bytes;
 const first=f.capture(),id=first.globals.global663388.node;
 const at=first.layout.findIndex((v,i)=>i%4===0&&v===id);
 assert.ok(at>=0);
 const start=first.layout[at+1];
 assert.deepEqual(first.globals.global663388,{node:id});
 f.source.sent(first);
 bytes[255]=17;
 const next=f.capture();
 assert.equal(next.layout,first.layout);
 assert.equal(new Uint8Array(first.buffer)[start+255],0);
 assert.equal(new Uint8Array(next.buffer)[start+255],17);
 f.memory.registerStaticStorage(bytes);
 assert.deepEqual(f.capture().globals.global663388,{node:id,offset:0,length:256});
 const owner=f.memory.owner;
 let calls=0;
 f.memory.owner=value=>{
  if(value===bytes){calls++;throw new Error('unavailable');}
  return owner(value);
 };
 assert.deepEqual(f.capture().globals.global663388,{node:id});
 assert.equal(calls,1);
});

test('an aggregate LnZ transfers the active drawing model and expands for a separately requested view',()=>{
 const f=fixture(),info=prepareNativePetzInfoStorage(f.memory,f.h.allocateNativePetConstruction(0x5bc88));
 const model=info.field1414;
 f.ballz.field184=model;f.memory.writePointer(f.ballz,0x184,model);
 info[0x1414+0x1e273]=41;
 const part=f.capture(),name=part.learned.named.find(item=>item.decoration==='lnz');
 assert.deepEqual([name.offset,name.length],[0x1414,0x1e274]);
 const at=part.layout.findIndex((id,i)=>i%4===0&&id===name.node);
 assert.deepEqual([...part.layout.slice(at+2,at+4)],[name.offset,name.length]);
 assert.equal(new Uint8Array(part.buffer)[part.layout[at+1]+name.length-1],41);
 f.source.sent(part);
 info[0x1414+0x1e273]=73;
 const updated=f.capture();
 assert.equal(updated.layout,part.layout);
 assert.equal(new Uint8Array(updated.buffer)[updated.layout[at+1]+name.length-1],73);
 assert.equal(new Uint8Array(part.buffer)[part.layout[at+1]+name.length-1],41);
 f.source.sent(updated);
 const token=f.memory.token(model.field1e274);
 f.source.answer(part.pet,{tokens:[token]});
 info[0x1f688]=89;
 const next=f.capture();
 assert.equal(next.layout[at+3],2*0x1e274);
 assert.equal(new Uint8Array(next.buffer)[next.layout[at+1]+name.length],89);
});

test('empty paint arrays keep distinct tokens without per-pose copies',()=>{
 const f=fixture(),alloc=n=>f.h.allocateNativePetConstruction(n);
 const model=alloc(0x8e4+60),rows=[alloc(0),alloc(0),alloc(144)];
 f.ballz.field184=model;f.memory.writePointer(f.ballz,0x184,model);
 rows.forEach((row,i)=>f.memory.writePointer(model,0x8e4+20*i,row));
 rows[2][0]=47;
 const part=f.capture(),names=rows.map(row=>part.learned.named.find(item=>item.token===f.memory.token(row)));
 assert.equal(new Set(names.map(item=>item.node)).size,3);
 for(const {node} of names.slice(0,2)){
  assert.deepEqual(part.learned.added.find(item=>item.id===node),{id:node,kind:'heap',length:0});
  assert.equal(part.layout.some((id,i)=>i%4===0&&id===node),false);
 }
 const at=part.layout.findIndex((id,i)=>i%4===0&&id===names[2].node);
 assert.ok(at>=0);
 f.source.sent(part);rows[2][0]=82;
 const next=f.capture();
 assert.equal(next.layout,part.layout);
 assert.equal(new Uint8Array(part.buffer)[part.layout[at+1]],47);
 assert.equal(new Uint8Array(next.buffer)[part.layout[at+1]],82);
});

test('returned pose buffers preserve first-fit order without allocating splice results', {concurrency:false},()=>{
 const f=fixture(),first=f.capture(),size=first.buffer.byteLength,expected=new Uint8Array(first.buffer).slice();
 f.source.sent(first);
 const small=new ArrayBuffer(size-1),large=new ArrayBuffer(size*2+1);
 const eligible=[new ArrayBuffer(size*2),first.buffer,new ArrayBuffer(size+1)];
 for(const buffer of [small,eligible[0],large,eligible[1],eligible[2]])f.source.recycle(buffer);
 const splice=Array.prototype.splice,parts=[];let bufferSplices=0;
 Array.prototype.splice=function(...args){if(this[0] instanceof ArrayBuffer)bufferSplices++;return splice.apply(this,args);};
 try{for(let i=0;i<=eligible.length;i++)parts.push(f.capture());}finally{Array.prototype.splice=splice;}
 for(let i=0;i<eligible.length;i++)assert.equal(parts[i].buffer,eligible[i]);
 const fresh=parts.at(-1).buffer;
 assert.equal(fresh.byteLength,size);assert.ok(!eligible.includes(fresh));
 for(const part of parts)assert.deepEqual(new Uint8Array(part.buffer,0,size),expected);
 assert.equal(bufferSplices,0,'a recycled buffer is removed without allocating a deletion result');
});

test('pose source retains bitmap identity and length without strong pixel or handle indexes', {concurrency:false},()=>{
 const f=fixture(),part=f.capture(),p=f.owner(),id=part.bitmap.bits;assert.ok(id);
 assert.ok(p.nodes instanceof WeakMap,'raw allocation identity lookup does not own its keys');assert.ok(p.pending instanceof WeakMap,'unresolved lock lookup does not own retired bitmap handles');
 assert.equal(p.byNode.get(id).raw,undefined,'bitmap nodes retain metadata rather than native pixel storage');
 assert.deepEqual(part.learned.added.find(item=>item.id===id),{id,kind:'bits',length:36});
 assert.equal(p.order.some(node=>node.id===id),false);assert.equal([...part.layout].filter((_,i)=>i%4===0).includes(id),false);
 assert.equal(f.source.stats(f.actor).copies,p.byNode.size);
 for(const node of p.order)assert.ok(node.raw instanceof Uint8Array,'ordinary copied allocations keep their exact live raw metadata');
});

test('bitmap aliases retain named offsets and repeated capture keeps exact non-bitmap bytes', {concurrency:false},()=>{
 const f=fixture(),part=f.capture(),p=f.owner(),id=part.bitmap.bits,alias=f.current.pixels.subarray(3,12),token=f.memory.token(alias);
 const answers=f.source.answer(part.pet,{tokens:[token]});assert.deepEqual(answers.named.find(item=>item.token===token),{token,node:id,offset:3,length:9});
 assert.equal(answers.added.some(item=>item.id===id&&'bytes' in item),false);
 const before=new Uint8Array(part.buffer).slice(),count=p.byNode.size;f.source.sent(part);f.source.recycle(part.buffer);f.current.pixels.fill(19);
 const next=f.capture();assert.equal(next.buffer,part.buffer);assert.equal(next.bitmap.bits,id);assert.deepEqual(new Uint8Array(next.buffer),before,'bitmap repaint never enters the captured replica buffer');assert.equal(p.byNode.size,count);assert.equal(f.source.stats(f.actor).copies,count);
 for(let i=0;i<next.layout.length;i+=4){const node=p.byNode.get(next.layout[i]);assert.deepEqual(new Uint8Array(next.buffer,next.layout[i+1],next.layout[i+3]),node.raw.subarray(next.layout[i+2],next.layout[i+2]+next.layout[i+3]));}
});

test('a live pet can replace a retired bitmap without retaining its pixel storage in source nodes', {concurrency:false},()=>{
 const f=fixture(),first=f.capture(),p=f.owner(),oldId=first.bitmap.bits;f.source.sent(first);
 assert.equal(f.surface.hostServices.deleteObject(f.current.handle),true);assert.throws(()=>f.memory.bytes(f.current.pixels),/freed/);
 const replacement=f.bitmap(),token=f.memory.token(replacement.pixels),answers=f.source.answer(first.pet,{tokens:[token]});
 const next=f.capture(),newId=next.bitmap.bits;assert.notEqual(newId,oldId);assert.equal(next.pet,first.pet);assert.equal(next.sequence,first.sequence+1);
 assert.equal(p.nodes instanceof WeakMap&&p.pending instanceof WeakMap,true,'both source lookup tables borrow allocation/handle identity');
 assert.equal(p.byNode.get(oldId).raw,undefined);assert.equal(p.byNode.get(newId).raw,undefined);
 assert.deepEqual(answers.added.find(item=>item.id===newId),{id:newId,kind:'bits',length:36});assert.deepEqual(answers.named.find(item=>item.token===token),{token,node:newId,offset:0,length:36});
 assert.deepEqual(replacement.pixels,new Uint8Array(36).fill(231));
});

test('one bitmap pixel lookup serves a batch of newly discovered heap pointers',()=>{
 const f=fixture(),first=f.capture();f.source.sent(first);
 const alloc=n=>f.h.allocateNativePetConstruction(n);
 const retired=f.current.pixels.subarray(1,3),stale=f.memory.token(retired);
 f.surface.hostServices.deleteObject(f.current.handle);
 const {pixels}=f.bitmap(),owners=[alloc(8),pixels.subarray(3,9),alloc(4),pixels.subarray(10,12)];
 const tokens=owners.map(raw=>f.memory.token(raw));
 const read=f.surface.bitmapPixels;let reads=0;
 f.surface.bitmapPixels=handle=>{reads++;return read(handle);};
 const answer=f.source.answer(first.pet,{tokens:[stale,...tokens]});
 assert.equal(reads,1);
 assert.deepEqual(answer.named.map(item=>item.token),[stale,...tokens]);
 assert.equal(answer.named[0].refused,true,'the retired pointer stays unreadable');
 const bitmap=answer.named[2].node;
 assert.notEqual(bitmap,first.bitmap.bits);
 assert.deepEqual(answer.named.slice(1).map(({node,offset,length})=>[node===bitmap,offset,length]),
  [[false,0,8],[true,3,6],[false,0,4],[true,10,2]]);
 assert.deepEqual(answer.added.find(item=>item.id===bitmap),{id:bitmap,kind:'bits',length:36});
 const next=f.capture();assert.equal(next.bitmap.bits,bitmap);
});

test('a growing line fuzz vector names its replacement before the next draw',()=>{
 const f=fixture(),alloc=n=>f.h.allocateNativePetConstruction(n);
 const vectors=alloc(96),old=alloc(208),next=alloc(416);
 f.world.global6634a0=vectors;
 f.memory.writePointer(vectors,72,old);
 const first=f.capture();
 f.source.sent(first);f.source.verified(first.pet,first.sequence);
 f.memory.writePointer(vectors,72,next);
 f.h.freeNativePetConstruction(old);
 next[415]=73;
 const second=f.capture();
 next[415]=19;
 const ref=second.learned.named.find(item=>item.token===f.memory.token(next));
 assert.ok(ref,'capture must include the new line offsets');
 assert.equal(second.verify,true);
 const at=second.layout.findIndex((id,i)=>i%4===0&&id===ref.node);
 assert.notEqual(at,-1);
 assert.equal(new Uint8Array(second.buffer)[second.layout[at+1]+415],73);
 f.source.sent(second);
 const repeated=f.capture();
 assert.equal(repeated.layout,second.layout);
 assert.equal(repeated.learned.named.length,0);
 assert.equal(new Uint8Array(repeated.buffer)[second.layout[at+1]+415],19);
});

test('first pose freezes paint rows, paint textures, line tables and retained resources before drawing',()=>{
 const f=fixture(),alloc=n=>f.h.allocateNativePetConstruction(n);
 const model=alloc(0x3100),row=alloc(0x90),textures=alloc(8),texture=alloc(0x144),state=alloc(0x134),resources=alloc(28);
 const offsets=alloc(24),corners=alloc(36),line=alloc(32),polygon=alloc(208);
 f.ballz.field184=model;f.memory.writePointer(f.ballz,0x184,model);
 f.memory.writePointer(model,0x8e4+20,row);f.memory.writePointer(model,0x8cc,textures);
 f.memory.writePointer(textures,4,texture);f.memory.writePointer(state,0xe4,resources);
 f.world.global663328=offsets;f.world.global6634a0=corners;
 f.memory.writePointer(offsets,12,line);f.memory.writePointer(corners,24,polygon);
 const inputs=[row,texture,resources,line,polygon];
 for(const bytes of inputs)bytes[1]=17;
 const part=f.source.capture(f.actor,f.ballz,f.destination,state);
 for(const bytes of inputs)bytes[1]=51;
 f.source.settle(part);
 for(const bytes of inputs){
  const ref=part.learned.named.find(item=>f.memory.resolvePointer(item.token)===bytes);
  assert.ok(ref,'missing input of length '+bytes.length);
  const at=part.layout.findIndex((id,i)=>i%4===0&&id===ref.node);
  assert.notEqual(at,-1);
  assert.equal(new Uint8Array(part.buffer)[part.layout[at+1]+1],17);
 }
});

test('paint angle pointers keep their original tokens in a captured subrange',()=>{
 const f=fixture(),alloc=n=>f.h.allocateNativePetConstruction(n);
 const model=alloc(0x3100),raw=alloc(0x90*4);
 const rows=f.memory.bytes(raw,0x90,0x90*2);
 f.ballz.field184=model;f.memory.writePointer(f.ballz,0x184,model);
 f.memory.writePointer(model,0x8e4,rows);
 new DataView(model.buffer,model.byteOffset).setInt32(0x8e8,3,true);
 const tokens=[];
 for(let i=0;i<4;i++){
  const angle=f.memory.bytes(raw,i*0x90+0x3c,8);
  f.memory.writePointer(raw,i*0x90+0x7c,angle);tokens.push(f.memory.token(angle));
 }
 const {learned}=f.source.capture(f.actor,f.ballz,f.destination);
 const angles=learned.named.filter(item=>tokens.includes(item.token));
 assert.deepEqual(angles.map(({token,offset,length})=>[token,offset,length]),[
  [tokens[1],0x90+0x3c,8],[tokens[2],0x120+0x3c,8],
 ]);
});

test('initial pose prefetch shares a successful bitmap lookup and retries a transient lookup failure',()=>{
 const f=fixture(),alloc=n=>f.h.allocateNativePetConstruction(n),table=alloc(8),first=alloc(4),second=alloc(4);
 f.memory.writePointer(f.ballz,0x10dc,table);f.memory.writePointer(table,0,first);f.memory.writePointer(table,4,second);
 const read=f.surface.bitmapPixels;let reads=0;
 f.surface.bitmapPixels=handle=>{if(++reads===1)throw Error('unavailable');return read(handle);};
 const part=f.capture();
 assert.equal(reads,3,'one failed prefetch lookup, one successful retry, and a fresh lookup for the published bitmap');
 const named=part.learned.named.map(item=>item.token);
 assert.deepEqual(named.slice(0,4),[f.ballz.field184,table,first,second].map(raw=>f.memory.token(raw)));
 assert.ok(part.bitmap.bits);assert.equal(part.learned.added.find(n=>n.id===part.bitmap.bits).kind,'bits');
});

test('pending live global-lock handles still resolve and retain exact non-bitmap bytes', {concurrency:false},()=>{
 const f=fixture(),handle=f.h.globalAlloc(2,8),bytes=f.h.globalLock(handle);bytes.set([1,2,3,4,5,6,7,8]);f.h.globalUnlock(handle);
 f.memory.writePointer(f.destination,0x18,handle);const token=f.memory.token(handle),part=f.capture(),p=f.owner();assert.equal(p.pending.get(handle),token);
 const restore=f.source.recordLocks();try{assert.equal(f.world.globalLock(handle),bytes);}finally{restore();f.h.globalUnlock(handle);}
 f.source.settle(part);assert.equal(p.pending.get(handle),undefined);assert.equal(p.waiting.has(token),false);
 const named=part.learned.named.find(item=>item.token===token&&item.block!==undefined);assert.ok(named);const block=part.learned.added.find(item=>item.id===named.block);
 assert.equal(block.kind,'block');assert.deepEqual(block.bytes,bytes);assert.notEqual(block.bytes,bytes,'the worker still gets its owned byte copy');assert.equal(p.byNode.get(block.id).raw,bytes);
});

test('a nested texture lock can read its current pixel pointer on the first pose',()=>{
 const f=fixture(),alloc=n=>f.h.allocateNativePetConstruction(n);
 const array=alloc(4),texture=alloc(0x138),data=alloc(0x184),variant=alloc(0x20);
 data.field154=0;
 f.memory.writePointer(f.ballz,0x10dc,array);
 f.memory.writePointer(array,0,texture);
 f.memory.writePointer(texture,0x134,data);
 f.memory.writePointer(data,0x154,variant);
 const restore=f.source.recordLocks(),locks=[];
 try{
  for(const [raw,start,size] of [[data,0x134,65537],[variant,0,16]]){
   const handle=f.h.globalAlloc(2,size),pixels=f.world.globalLock(handle);
   locks.push({handle,pixels});
   f.memory.writePointer(raw,start+0x18,handle);
   f.memory.writePointer(raw,start+4,pixels);
   raw[start+0xc]=1;
  }
 }finally{restore();}
 try{
  const part=f.capture();
  for(const {handle,pixels} of locks){
   const name=value=>part.learned.named.find(item=>item.token===f.memory.token(value));
   const block=name(handle).block;
   assert.ok(block);
   assert.equal(name(pixels)?.node,block);
   assert.equal(part.learned.added.filter(item=>item.id===block).length,1);
  }
 }finally{for(const {handle} of locks)f.h.globalUnlock(handle);}
});

test('a texture handle without a heap record keeps its pending token until the first lock',()=>{
 const f=fixture(),alloc=n=>f.h.allocateNativePetConstruction(n);
 const array=alloc(4),texture=alloc(0x138),data=alloc(0x184),handle=f.h.globalAlloc(2,8);
 data.field154=0;
 f.memory.writePointer(f.ballz,0x10dc,array);
 f.memory.writePointer(array,0,texture);
 f.memory.writePointer(texture,0x134,data);
 f.memory.writePointer(data,0x14c,handle);
 const token=f.memory.token(handle),part=f.capture();
 assert.equal(f.owner().pending.get(handle),token);
 assert.ok(!part.learned.named.some(entry=>entry.token===token));
 const restore=f.source.recordLocks();
 try{f.world.globalLock(handle).fill(37);}finally{restore();f.h.globalUnlock(handle);}
 f.source.settle(part);
 const names=part.learned.named.filter(entry=>entry.token===token);
 assert.equal(names.length,1);
 assert.deepEqual(part.learned.added.find(item=>item.id===names[0].block).bytes,new Uint8Array(8).fill(37));
});

test('numeric and null resolved tokens never enter the pending weak-key lookup', {concurrency:false},()=>{
 const numberToken=0x12345678,nullToken=0x12345679,f=fixture({resolvePointer:(token,memory)=>token===numberToken?42:token===nullToken?null:memory.resolvePointer(token)}),part=f.capture();
 const answers=f.source.answer(part.pet,{tokens:[numberToken,nullToken]});
 assert.deepEqual(answers.named.find(item=>item.token===numberToken),{token:numberToken,number:true});assert.deepEqual(answers.named.find(item=>item.token===nullToken),{token:nullToken,refused:true});
});

test('settling remote pose jobs does not allocate a temporary filtered node array', {concurrency:false},()=>{
 const f=fixture(),part=f.capture(),order=f.owner().order,original=Array.prototype.filter;let filtered=0;
 Array.prototype.filter=function(...args){if(this===order)filtered++;return original.apply(this,args);};
 try{for(let i=0;i<3;i++)f.source.settle(part);}finally{Array.prototype.filter=original;}
 assert.equal(filtered,0,'settle scans the existing node order without allocating a filtered snapshot');
 assert.equal(part.pet,f.source.petId(f.actor,f.ballz));
});

test('settle refreshes full live texture data without per-texture views and respects partial capture ranges',()=>{
 const f=fixture(),first=f.capture(),alloc=()=>f.h.allocateNativePetConstruction(0x184);
 const full=alloc(),other=alloc(),partial=alloc();
 for(const raw of [full,other,partial])raw.field154=0;
 const interior=partial.subarray(7,12),tokens=[full,other,interior].map(value=>f.memory.token(value));
 const answer=f.source.answer(first.pet,{tokens});
 const part=f.capture(),offsets=tokens.map(token=>{
  const id=answer.named.find(item=>item.token===token).node;
  for(let i=0;i<part.layout.length;i+=4)if(part.layout[i]===id)return Array.from(part.layout.slice(i+1,i+4));
  assert.fail('missing texture in packed capture');
 });
 assert.deepEqual(offsets.map(([,start,length])=>[start,length]),[[0,0x184],[0,0x184],[7,5]]);
 const calls=[];
 for(const raw of [full,other,partial])Object.defineProperty(raw,'subarray',{value(start,end){
  calls.push([raw,start,end]);return Uint8Array.prototype.subarray.call(this,start,end);
 }});
 const packed=new Uint8Array(part.buffer),expected=packed.slice();
 full[0x180]=41;other[0x180]=42;partial.fill(43,6,13);
 expected[offsets[0][0]+0x180]=41;expected[offsets[1][0]+0x180]=42;expected.fill(43,offsets[2][0],offsets[2][0]+5);
 f.source.settle(part);
 assert.deepEqual(packed,expected);
 assert.equal(calls.length,0,'settle reuses captured ranges for full and partial texture owners');
});

test('overlapping captures refresh only the texture range packed by each job',()=>{
 const f=fixture(),initial=f.capture(),raw=f.h.allocateNativePetConstruction(0x184);
 raw.field154=0;
 const token=f.memory.token(raw.subarray(7,12));
 const id=f.source.answer(initial.pet,{tokens:[token]}).named.find(item=>item.token===token).node;
 const narrow=f.capture();
 f.source.answer(initial.pet,{tokens:[f.memory.token(raw)]});
 const wide=f.capture();
 const expected=part=>{
  const bytes=new Uint8Array(part.buffer).slice(),layout=part.layout;
  for(let i=0;i<layout.length;i+=4)if(layout[i]===id){
   bytes.set(raw.subarray(layout[i+2],layout[i+2]+layout[i+3]),layout[i+1]);
   return bytes;
  }
  assert.fail('expected texture range');
 };
 for(const [part,fill] of [[wide,31],[narrow,65]]){
  raw.fill(fill,0,16);
  const bytes=expected(part);
  f.source.settle(part);
  assert.deepEqual(new Uint8Array(part.buffer),bytes);
 }
});
test('settle preserves the initial texture-node snapshot and exact late bytes across successive jobs', {concurrency:false},()=>{
 const f=fixture(),initial=f.capture(),alloc=n=>f.h.allocateNativePetConstruction(n),a=alloc(0x184),b=alloc(0x184),variant=alloc(0x1c),leaf=alloc(8);
 Object.assign(a,{field154:0});Object.assign(b,{field154:0});leaf.set([9,8,7,6,5,4,3,2]);
 const aToken=f.memory.token(a),bToken=f.memory.token(b),variantToken=f.memory.token(variant),leafToken=f.memory.token(leaf);
 const answer=f.source.answer(initial.pet,{tokens:[aToken]}),aId=answer.named.find(item=>item.token===aToken).node;
 const first=f.capture();f.source.sent(first);
 // The native draw has just built a variant that names another texture data allocation.
 f.memory.writePointer(a,0x154,variant);f.memory.writePointer(variant,0x18,b);f.memory.writePointer(b,0x14c,leaf);a[0x180]=173;b[0x180]=91;
 const prior=first.learned,priorCopies=prior.added.slice(),priorNames=prior.named.slice();
 f.source.settle(first);
 assert.notEqual(first.learned.added,prior.added);assert.notEqual(first.learned.named,prior.named);
 assert.deepEqual(prior.added,priorCopies);assert.deepEqual(prior.named,priorNames);
 const newNames=first.learned.named,variantName=newNames.find(item=>item.token===variantToken),bName=newNames.find(item=>item.token===bToken);
 assert.ok(variantName);assert.ok(bName);assert.equal(newNames.some(item=>item.token===leafToken),false,'newly appended texture data is not traversed in the current settle');
 assert.deepEqual(first.learned.added.map(item=>[item.id,item.kind]),[[variantName.node,'heap'],[bName.node,'textureData']]);
 for(const [id,raw]of [[variantName.node,variant],[bName.node,b]]){const copy=first.learned.added.find(item=>item.id===id).bytes;assert.deepEqual(copy,raw.slice());assert.notEqual(copy,raw);}
 const at=Array.from(first.layout).findIndex((value,i)=>i%4===0&&value===aId);assert.ok(at>=0);
 assert.deepEqual(new Uint8Array(first.buffer,first.layout[at+1],first.layout[at+3]),a.slice(),'existing texture data is refreshed after the native draw');
 f.source.sent(first);const second=f.capture();f.source.settle(second);
 const leafName=second.learned.named.find(item=>item.token===leafToken);assert.ok(leafName,'the next publication traverses the previously appended texture data');
 assert.deepEqual(second.learned.added.map(item=>[item.id,item.kind]),[[leafName.node,'heap']]);assert.deepEqual(second.learned.added[0].bytes,leaf);
 assert.equal(second.pet,first.pet);assert.equal(second.sequence,first.sequence+1);
});

test('texture discovery names both new variants before their links and skips empty result traversal on later settles',{concurrency:false},()=>{
 const f=fixture(),initial=f.capture(),alloc=n=>f.h.allocateNativePetConstruction(n);
 const data=alloc(0x184),first=alloc(0x1c),second=alloc(0x1c),a=alloc(3),b=alloc(4);
 data.field154=0;f.source.answer(initial.pet,{tokens:[f.memory.token(data)]});
 const part=f.capture();
 f.memory.writePointer(data,0x154,first);f.memory.writePointer(data,0x158,second);
 f.memory.writePointer(first,0x18,a);f.memory.writePointer(second,0x18,b);
 f.source.settle(part);
 const tokens=[first,second,a,b].map(owner=>f.memory.token(owner));
 assert.deepEqual(part.learned.named.map(item=>item.token),tokens);
 assert.deepEqual(part.learned.added.map(item=>item.bytes),[first,second,a,b]);
 f.source.sent(part);const steady=f.capture(),news=steady.learned;
 const iterate=Array.prototype[Symbol.iterator];let emptyTraversals=0;
 Array.prototype[Symbol.iterator]=function(){if(this.length===0)emptyTraversals++;return iterate.call(this);};
 try{for(let i=0;i<3;i++)f.source.settle(steady);}finally{Array.prototype[Symbol.iterator]=iterate;}
 assert.equal(emptyTraversals,0,'steady texture discovery should have no owner list to traverse');
 assert.equal(steady.learned,news);
});

function indexedCapture(f){
 const original=WeakMap.prototype.set;let index;
 WeakMap.prototype.set=function(key,value){if(key===f.actor&&value?.actor===f.actor&&value.ballz===f.ballz)index=this;return original.call(this,key,value);};
 let part;try{part=f.capture();}finally{WeakMap.prototype.set=original;}
 assert.ok(index);return {part,index};
}

test('pose capture and worker learning publish a single independent added-node array per delta',()=>{
 const f=fixture(),first=f.capture(),owner=f.owner(),snapshots=[];
 owner.added.slice=function(start){
  const result=Array.prototype.slice.call(this,start);
  snapshots.push(result);return result;
 };
 const answer=f.source.answer(first.pet,{},f.destination);
 assert.equal(answer.added===snapshots[0],true,'the snapshot that owns this delta is the published array');
 assert.deepEqual(answer.added.map(n=>n.id),first.learned.added.map(n=>n.id));
 const index=answer.added.findIndex(n=>n.kind==='heap');
 assert.ok(index>=0);assert.ok(answer.added[index].bytes instanceof Uint8Array);
 assert.equal(answer.added[index]===owner.added[index],false);
 assert.equal(owner.added[index].bytes,undefined);
 const next=f.capture(),later=f.capture();
 assert.equal(next.learned.added===snapshots[1],true);assert.equal(later.learned.added===snapshots[2],true);
 assert.equal(next.learned.added.length,0);assert.notEqual(next.learned.added,later.learned.added);
 assert.deepEqual(new Uint8Array(next.buffer),new Uint8Array(later.buffer));
});

test('reset removes the forgotten source owner while its actor and native storage stay live', {concurrency:false},()=>{
 const f=fixture(),{part,index}=indexedCapture(f),owner=f.owner(),before=f.memory.bytes(f.ballz).slice();
 assert.equal(index.get(f.actor),owner);assert.equal(f.source.reset(part.pet),f.actor);
 assert.equal(index.has(f.actor),false,'the live actor no longer roots the discarded node order, views or raw allocations through the source');
 assert.equal(f.source.stats(f.actor),null,'debug stats describe only a currently registered source owner');assert.equal(f.source.petId(f.actor,f.ballz),undefined);
 assert.equal(f.source.answer(part.pet,{tokens:[]}),null);assert.deepEqual(f.memory.bytes(f.ballz).slice(),before);assert.equal(f.surface.bitmapPixels(f.current.handle),f.current.pixels);
});

test('late reset and answers cannot remove a newly registered source for the same actor', {concurrency:false},()=>{
 const f=fixture(),{part:first,index}=indexedCapture(f);f.source.reset(first.pet);const second=f.capture(),current=f.owner();
 assert.ok(second.pet>first.pet);assert.equal(second.sequence,1);assert.equal(index.get(f.actor),current);
 assert.equal(f.source.reset(first.pet),undefined);assert.equal(f.source.answer(first.pet,{tokens:[]}),null);f.source.sent(first);f.source.verified(first.pet,100);
 assert.equal(index.get(f.actor),current);assert.equal(f.source.petId(f.actor,f.ballz),second.pet);assert.equal(f.source.stats(f.actor).id,second.pet);
 assert.equal(f.source.reset(second.pet),f.actor);assert.equal(index.has(f.actor),false,'the replacement owns only its own registration lifetime');
});

test('expiry removes only the expired actor source and leaves fresh registrations intact', {concurrency:false},()=>{
 const f=fixture(),{part:first,index}=indexedCapture(f),other={},second=f.source.capture(other,f.ballz,f.destination),old=index.get(f.actor),fresh=index.get(other);
 // Eligibility is deterministic; the sweep still executes its actual 64-call cadence.
 old.seen=-Infinity;fresh.seen=Infinity;
 for(let i=0;i<62;i++)assert.equal(f.source.expired(null),null);
 assert.deepEqual(f.source.expired(),[]);
 assert.deepEqual(f.source.expired(),[first.pet]);assert.equal(index.has(f.actor),false,'expiry releases the source index root even while the actor stays live');
 for(let i=0;i<64;i++)assert.equal(f.source.expired(null),null);
 assert.equal(f.source.stats(f.actor),null);assert.equal(index.get(other),fresh);assert.equal(f.source.stats(other).id,second.pet);
 assert.equal(f.source.answer(first.pet,{tokens:[]}),null);assert.equal(f.source.reset(first.pet),undefined);assert.equal(index.get(other),fresh);
 const again=f.capture();assert.ok(again.pet>second.pet);assert.equal(again.sequence,1);assert.equal(f.source.petId(f.actor,f.ballz),again.pet);
});

test('a pose replica declines Reframed effects and resumes when disabled for that pet',()=>{
 const f=fixture(),first=f.capture();
 f.world.nativeHexOptions={reframed:{addBallOpacity:30}};
 assert.equal(f.capture(),null);
 f.world.nativeHexForPet=actor=>actor===f.actor?{}:f.world.nativeHexOptions;
 const resumed=f.capture();
 assert.equal(resumed.pet,first.pet);
 assert.equal(resumed.sequence,first.sequence+1);
});

test('pose capture takes the current pet palette and appearance flags into the worker',()=>{
 const f=fixture(),game=f.h.allocateNativePetConstruction(1024),custom=f.h.allocateNativePetConstruction(1024);
 game.fill(42);custom.fill(74);f.world.global662cd8=game;
 f.world.nativePetPalettes={around(actor,draw){
  assert.equal(actor,f.actor);f.world.global662cd8=custom;
  try{return draw();}finally{f.world.global662cd8=game;}
 }};
 f.world.nativeHexForPet=actor=>({enableTransparency:actor===f.actor,texturedIrises:false});
 const shot=f.capture();
 assert.deepEqual(shot.hex,{enableTransparency:true,texturedIrises:false});
 assert.equal(f.world.global662cd8,game);
 assert.equal(f.owner().byNode.get(shot.globals.global662cd8.node).raw,custom);
});
