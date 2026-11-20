import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeRuntimeMemory as referenceMemory} from './native-runtime-memory-reference.js';

// Released pointer tokens as bits plus a Set (tenth pass) against the former
// single Set (reference copy). Seeded heap, automatic-frame, pointer-slot,
// token and resolve operations run on both heaps; every result, token value
// and failure message must match. Address tokens are drawn from inside the
// synthetic token range, below and above the next synthetic token.
function random(seed){return()=>{seed|=0;seed=seed+0x6d2b79f5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
function runCase(seed,create,steps=300){
 const rand=random(seed),int=n=>Math.floor(rand()*n),pick=a=>a[int(a.length)],out=[];
 const heap=create({allocateBytes:n=>new Uint8Array(n)}),s=heap.hostServices,ids=new Map(),name=v=>v===null?null:typeof v==='number'?v:ids.get(v)??'unnamed';
 const id=v=>{if(v&&typeof v==='object'&&!ids.has(v))ids.set(v,`o${ids.size}`);return v;};
 const live=[],frames=[],seen=[0],others=[];
 const addresses=()=>[0x1000,0x5ab464,0x80000000+int(64),0x80000000+int(4096),0xfffffff0,int(0x7fffffff)+1];
 const step=(op,f)=>{try{const r=f();if(typeof r==='number')seen.push(r);out.push([op,'ok',name(r)]);}catch(e){out.push([op,'error',e.message]);}};
 const slot=()=>{const pool=[...live,...frames];if(!pool.length)return null;const raw=pick(pool);return[raw,4*int(raw.length/4)];};
 const target=()=>{const r=int(8);if(r<3&&live.length)return pick(live);if(r<4&&live.length){const raw=pick(live),off=4*int(raw.length/4);return id(heap.bytes(raw,off,raw.length-off));}
  if(r<5)return id({address:pick(addresses())});if(r<6&&others.length)return pick(others);if(r<7){const o=id({field4:0,field8:0,fieldc:0});others.push(o);return o;}return rand()<.5?null:pick(seen);};
 for(let i=0;i<steps;i++){
  switch(int(11)){
   case 0:case 1:step('alloc',()=>{const raw=id(s.allocateNativePetConstruction(4+4*int(16)));if(rand()<.15)raw.address=pick(addresses());live.push(raw);return raw;});break;
   case 2:if(live.length)step('free',()=>{const raw=live.splice(int(live.length),1)[0];s.freeNativePetConstruction(raw);});break;
   case 3:step('frame',()=>{const raw=id(heap.registerStackStorage(new Uint8Array(4+4*int(8))));frames.push(raw);return raw;});break;
   case 4:if(frames.length)step('release frame',()=>heap.releaseStackStorage(frames.splice(int(frames.length),1)[0]));break;
   case 5:case 6:{const at=slot(),v=target();if(at)step('write',()=>heap.writePointer(at[0],at[1],v));break;}
   case 7:{const at=slot();if(at)step('read',()=>heap.readPointer(at[0],at[1]));break;}
   case 8:{const v=target();step('token',()=>heap.token(v));break;}
   case 9:{const t=rand()<.7?pick(seen):pick(addresses());step('resolve',()=>heap.resolvePointer(t));break;}
   case 10:step('freed resolve',()=>{const raw=id(s.allocateNativePetConstruction(8)),t=heap.token(raw);s.freeNativePetConstruction(raw);seen.push(t);return heap.resolvePointer(t);});break;
  }
 }
 out.push(['diagnostics',heap.diagnostics()]);
 return out;
}

test('seeded token operations match the former released-token Set',()=>{
 const messages=new Set();
 for(let seed=1;seed<=300;seed++){
  const reference=runCase(seed,referenceMemory),current=runCase(seed,createNativeRuntimeMemory);
  assert.deepEqual(current,reference,`seed ${seed}`);
  for(const [,kind,v]of reference)if(kind==='error')messages.add(v);
 }
 for(const m of ['Native runtime memory requires pointer to an allocation that has not been freed.','Native runtime memory requires native address without an opaque token collision.','Native runtime memory requires pointer to a temporary reference that is still held.'])
  assert.ok([...messages].some(x=>x===m||x.includes(m.replace('Native runtime memory requires ','').replace(/\.$/,''))),`cases reach: ${m} (${[...messages].join(' | ')})`);
});

test('an address token released above the next synthetic token stays released once synthetic tokens pass it',()=>{
 for(const create of [referenceMemory,createNativeRuntimeMemory]){
  const heap=create({allocateBytes:n=>new Uint8Array(n)}),s=heap.hostServices;
  const raw=s.allocateNativePetConstruction(8);raw.address=0x80000005;
  assert.equal(heap.token(raw),0x80000005);s.freeNativePetConstruction(raw);
  const early=s.allocateNativePetConstruction(4),earlyToken=heap.token(early);s.freeNativePetConstruction(early);
  const tokens=[];for(let i=0;i<8;i++)tokens.push(heap.token({}));
  assert.ok(!tokens.includes(0x80000005),'the released address is skipped');
  assert.throws(()=>heap.resolvePointer(0x80000005),/has not been freed/);
  // Many synthetic releases grow the bits past it.
  for(let i=0;i<40000;i++){const a=s.allocateNativePetConstruction(4);heap.token(a);s.freeNativePetConstruction(a);}
  assert.throws(()=>heap.resolvePointer(0x80000005),/has not been freed/);
  assert.throws(()=>heap.resolvePointer(earlyToken),/has not been freed/,'an early synthetic token stays released');
  assert.throws(()=>heap.token({address:0x80000005}),/token collision/);
 }
});

test('tokens stay per heap for shared, frozen and proxy values and for dropped temporaries',()=>{
 const run=create=>{
  const a=create({allocateBytes:n=>new Uint8Array(n)}),b=create({allocateBytes:n=>new Uint8Array(n)}),out=[];
  const shared={},frozen=Object.freeze({}),proxy=new Proxy({},{}),fn=()=>0;
  for(const v of [shared,frozen,proxy,fn])out.push(a.token(v),b.token({}),b.token(v),a.token(v),b.token(v));
  // A temporary (field4/8/c) written into a slot and overwritten is dropped, then tokenized afresh.
  for(const heap of [a,b]){
   const slot=heap.hostServices.allocateNativePetConstruction(8),temp={field4:0,field8:0,fieldc:0};
   heap.writePointer(slot,0,temp);const first=heap.readPointer(slot,0)===temp;heap.writePointer(slot,0,null);
   let again;try{again=heap.token(temp);}catch(e){again=e.message;}
   out.push(first,again,heap.resolvePointer(typeof again==='number'?again:0)===temp);
  }
  return out;
 };
 assert.deepEqual(run(createNativeRuntimeMemory),run(referenceMemory));
});
