// Game side of the pose drawing worker: what a pet's replica (browser-ballz-pose-replica.js) needs from the game's
// heap. Capture never issues a pointer token, changes a game byte or consumes a random value.
//
// A pet's replica holds copies of the allocations its Ballz draw reads. The copies are found on demand: the worker
// reports the pointer words and world globals its draw could not resolve (need), answer() resolves them in the live
// heap, and from then on capture() copies every such allocation's bytes at each observation, the bytes the pet's
// native draw starts from. An HGLOBAL block (a texture's pixels) is known by its handle from the locks of the pet's
// own native draws (recordLocks) and is copied once: only texture loading writes it. The destination's bits are
// not copied at all; the replica draws into a bitmap of its own, which each job names (bitmap.bits, once the draw
// has asked for it): a pet drawn into another surface later has another.
import {createNativeDrawSnapshots,nativeDrawBytesEqual,nativeDrawInputsEqual} from './native-wasm-kernels.js';
import {nativeMemoryStorageInstalled} from './native-memory-storage.js';
import {nativeRuntimeHeldToken,nativeRuntimeOptionalOwner,nativeRuntimeSpan} from '../shared/native-runtime-memory.js';

// An allocation above this size is not copied (the destination's bits are recognised before the limit applies).
const LIMIT=1<<20;
// A pet's published pose is compared with its native pixels after its replica learned something (asked with every
// job until the worker reports one compared: verified()) and every VERIFY jobs.
// A pet not captured for EXPIRY ms is forgotten (it has left; a pet that comes back is learned again).
const VERIFY=8,EXPIRY=10000;
// The largest allocation named ahead of the draw, and the world globals every Ballz draw reads.
const SMALL=1<<16,GLOBALS=['global662cd8','global663328','global663388','global663488','global66348c','global6634a0','global663530','global6631a0','global6631a8','global6655f8'];
// Gameplay has a separate source. Bound each pet's live ranges and retained
// copies together. Destination pixels live only in the replica's scratch
// bitmap. A job's mutable bytes must fit in the shared input slot.
const MAX_RETAINED=8<<20,MAX_BITMAP=16<<20,MAX_INPUT=1<<18,MAX_ENTRIES=4096;
export const BALLZ_DRAW_SIZES=Object.freeze({MAX_SLOTS:24,MAX_INPUT,MAX_RESULT:1<<19});
// Keep the original ten slots' aggregate byte ceilings. Charge the extra
// shared buffers against the bitmap allowance, even before they are used.
const EXTRA_BUFFERS=(BALLZ_DRAW_SIZES.MAX_SLOTS-10)*(MAX_INPUT+BALLZ_DRAW_SIZES.MAX_RESULT);
const unavailable=Symbol('unsupported gameplay capture');
function reject(p){p.invalid=true;throw unavailable;}
function reserve(p,length){
 if(p.retained+length>MAX_RETAINED||length>p.budget.retained)reject(p);
 p.retained+=length;p.budget.retained-=length;
}
function snapshot(p,raw){
 if(raw.length>=4096&&raw.length<=SMALL){
  // Charge the entire fixed store once, including unused space and scratch.
  if(p.snapshots===undefined){
   p.snapshots=createNativeDrawSnapshots(Math.min(MAX_RETAINED-p.retained,p.budget.retained));
   if(p.snapshots)reserve(p,p.snapshots.size);
  }
  const saved=p.snapshots?.save(raw);
  if(saved)return {raw,saved};
 }
 reserve(p,raw.length);
 const copy=new Uint8Array(raw);
 // Byte tables can end between words. Compare an unaligned view entirely
 // as bytes, including when a heap allocator supplied a subarray.
 const count=raw.byteOffset%4?0:raw.length>>>2;
 const liveWords=new Uint32Array(raw.buffer,count?raw.byteOffset:0,count);
 return {raw,copy,length:raw.length,liveWords,savedWords:new Uint32Array(copy.buffer,0,count)};
}
function unchanged({raw,saved,copy,length,liveWords:a,savedWords:b}){
 if(saved)return saved.matches(raw);
 if(raw.length!==length||copy.length!==length||a.length!==b.length)return false;
 if(length>=4096){
  const equal=nativeDrawBytesEqual(raw,copy);
  if(equal!==null)return equal;
 }
 const n=a.length;
 let i=0;
 for(;i+8<=n;i+=8){
  if(a[i]!==b[i]||a[i+1]!==b[i+1]||a[i+2]!==b[i+2]||a[i+3]!==b[i+3]||
     a[i+4]!==b[i+4]||a[i+5]!==b[i+5]||a[i+6]!==b[i+6]||a[i+7]!==b[i+7])return false;
 }
 for(;i<n;i++)if(a[i]!==b[i])return false;
 for(let i=n*4;i<raw.length;i++)if(raw[i]!==copy[i])return false;
 return true;
}
// A scanline buffer may not alias any input. Names are appended for the
// lifetime of this replica, so only new names need checking until it moves.
function namedScan(p,scan){
 const names=p.named;
 for(let i=p.checkedScan===scan?p.checkedNames:0;i<names.length;i++)if(names[i].node===scan)return true;
 p.checkedScan=scan;p.checkedNames=names.length;
 return false;
}
export function createBrowserBallzPoseSource({world,heap,surface,gameplay=false}){
 const pets=new WeakMap(),byId=new Map(),blocks=new WeakMap(),pool=[];let nextPet=1,sweep=0,fresh=[];
 const budget=gameplay?{retained:10*MAX_RETAINED,bitmap:10*MAX_BITMAP-EXTRA_BUFFERS}:null;
 function forget(p){
  if(!byId.delete(p.id))return;
  if(gameplay){budget.retained+=p.retained;budget.bitmap+=p.bitmapBytes;}
 }
 // Handles the native draw locks while it runs: the handle's block is what GlobalLock returned. fresh holds the
 // handles first seen since the last settle.
 function recordLocks(){
  const shared=world.globalLock;if(typeof shared!=='function')return ()=>{};
  world.globalLock=function(handle){const block=shared.call(this,handle);if(block instanceof Uint8Array&&handle!==null&&typeof handle==='object'&&!blocks.has(handle)){blocks.set(handle,gameplay?true:block);fresh.push(handle);}return block;};
  return ()=>{world.globalLock=shared;};
 }
 function pet(actor,ballz){
  let p=pets.get(actor);
  if(!p||p.ballz!==ballz||p.gone){
   if(p)forget(p);
   // added and named grow for the pet's life; sent counts what the replica has been given of each.
   // While this pet is registered, overlapping jobs may use different texture ranges.
   p={id:nextPet++,actor,ballz,nodes:new WeakMap(),order:[],textures:[],textureCopies:new WeakMap(),byNode:new Map(),nextNode:1,added:[],named:[],sent:[0,0],tokens:new Set(),pending:new WeakMap(),waiting:new Set(),layout:null,globals:new Set(),sequence:0,verify:true,from:0,seen:0,gone:false,fetched:false};
   if(gameplay)Object.assign(p,{budget,retained:0,bitmapBytes:0,bitmapLives:[],storage:heap.createDrawStorageGuard(),paintRows:[],locks:new Map(),bindings:new Map(),tables:[],blocks:new Map(),invalid:false});
   pets.set(actor,p);byId.set(p.id,p);
  }
  return p;
 }
 function checkBitmap(p,raw){
  if(p.bitmapBytes+raw.length>MAX_BITMAP||raw.length>budget.bitmap)reject(p);
 }
 function nodeFor(p,raw,kind){
  let n=p.nodes.get(raw);
  if(gameplay&&n&&(kind==='bits')!==(n.kind==='bits'))reject(p);
  // Destination bits are never read or copied here: only their identity and
  // length name the replica's scratch bitmap. Other nodes keep their live bytes.
  // Empty paint arrays still need distinct nodes and pointer tokens.
  // They have no bytes to restore when the next pose arrives.
  if(!n){
   if(gameplay){
    if(p.added.length>=MAX_ENTRIES)reject(p);
    if(kind==='bits'){
     checkBitmap(p,raw);
     p.bitmapBytes+=raw.length;budget.bitmap-=raw.length;
    }else{
     // Keeping a subarray alive also retains the rest of its backing.
     if(raw.length>LIMIT)reject(p);
     reserve(p,raw.buffer.byteLength);
    }
    if(kind==='bits'){
     const span=nativeRuntimeSpan(raw);
     if(!span||span.memory!==heap||span.bytes!==raw)reject(p);
     p.bitmapLives.push(span.life);
    }else if(!p.storage.add(raw,kind==='loose'))reject(p);
   }
   n={id:p.nextNode++,raw:kind==='bits'?undefined:raw,kind,low:raw.length,high:0};
   p.nodes.set(raw,n);p.byNode.set(n.id,n);
   if(kind!=='block'&&kind!=='bits'&&raw.length!==0){p.order.push(n);p.layout=null;}
   if(kind==='textureData')p.textures.push(raw);
   p.added.push({id:n.id,kind,length:raw.length});p.verify=true;
  }
  return n;
 }
 // The part of an allocation the replica has values for: only that part is copied at each capture (a pet's LnZ is
 // a third of the allocation it lies in). A read outside a value's own range fails in the replica as it does here.
 function reach(p,n,offset,length){if(offset<n.low){n.low=offset;p.layout=null;}if(offset+length>n.high){n.high=offset+length;p.layout=null;}}
 // (node, offset, length) of a heap value, or null when it is not storage of this heap or is too large.
 function locate(p,value,rootKind){
  let owner,bytes;try{owner=nativeRuntimeOptionalOwner(heap,value);if(!owner)return null;bytes=heap.bytes(value);}catch{return null;}
  if(owner.length>LIMIT)return null;
  const kind=rootKind&&owner===value?rootKind:owner.length===0x184&&Object.hasOwn(owner,'field154')?'textureData':'heap';
  const n=nodeFor(p,owner,kind),offset=bytes.byteOffset-owner.byteOffset;
  // PetzInfo +1414 embeds the active LnZ followed by two growth models.
  // The draw uses just the first record. A pointer into either of the
  // other models still extends this node's range through reach().
  const length=value===p.lnz&&offset===0x1414&&bytes.length===0x5a764?0x1e274:bytes.length;
  reach(p,n,offset,length);
  return {node:n.id,offset,length};
 }
 function bitsOf(destination){try{return heap.owner(surface.bitmapPixels(surface.bitmapForSurface(destination)));}catch{return null;}}
 // One pointer word of the game's heap for the replica. soft: named ahead of the draw, so a word that is not an
 // allocation of at most SMALL bytes, a table or a known block is left for the draw to ask for. Returns the
 // allocation named, or null.
 function name(p,token,destination,soft=false,batch,texture=false){
  if(p.tokens.has(token)||(soft&&p.waiting.has(token)))return null;
  if(gameplay&&p.named.length+p.waiting.size>=MAX_ENTRIES)reject(p);
  const refuse=()=>{if(!soft){p.tokens.add(token);p.named.push({token,refused:true});}return null;};
  let value;try{value=heap.resolvePointer(token);}catch{return refuse();}
  if(typeof value==='number'){if(!soft){if(gameplay)p.bindings.set(token,value);p.tokens.add(token);p.named.push({token,number:true});}return null;}
  if(value===null||(typeof value!=='object'&&typeof value!=='function'))return refuse();
  // Tables and movable texture handles normally have no allocation of their own.
  let owner=null;try{owner=nativeRuntimeOptionalOwner(heap,value);}catch{}
  if(owner){
   // The synchronous scan borrows the destination's pixel owner only for
   // this batch. A failed lookup is retried on the next live pointer.
   const bits=batch?(batch.bits??=bitsOf(destination)):bitsOf(destination);
   if(owner===bits){
    if(gameplay&&nativeRuntimeHeldToken(value)!==token)reject(p);
    const bytes=heap.bytes(value);p.tokens.add(token);p.named.push({token,node:nodeFor(p,owner,'bits').id,offset:bytes.byteOffset-owner.byteOffset,length:bytes.length});return null;}
   if(soft&&owner.length>SMALL&&value!==p.lnz&&p.nodes.get(owner)?.kind!=='block')return null;
   const place=locate(p,value,null);if(!place)return refuse();
   // Allocation-owned tokens last for the lifetime tracked by nodeFor.
   // A binding outside that map has to be resolved again before use.
   if(gameplay&&nativeRuntimeHeldToken(value)!==token)p.bindings.set(token,value);
   // What the drawing code reads through a value's own accessors is rebuilt by the replica: an XMemory, the pet's
   // LnZ (the Ballz's +184), and any other record as a plain record of its range.
   p.tokens.add(token);p.verify=true;
   p.named.push({token,...place,decoration:nativeMemoryStorageInstalled(value)?'memory':value===p.lnz?'lnz':ArrayBuffer.isView(value)?undefined:'record'});
   return owner;
  }
  if(value.address===token){
   if(gameplay)p.bindings.set(token,value);
   p.tokens.add(token);p.named.push({token,table:true});return null;
  }
  // Read a known texture handle without acquiring a native lock. Always
  // query the current allocation, since GlobalReAlloc can reuse the handle.
  const block=gameplay?(texture||blocks.has(value)?heap.peekMovableBlock(value):null):blocks.get(value);
  if(block){
   const n=nodeFor(p,block,'block');
   if(gameplay){
    if(n.kind!=='block'||!block.length)reject(p);
    p.bindings.set(token,value);
    n.snapshot??=snapshot(p,block);
    p.blocks.set(token,{handle:value,...n.snapshot});
   }
   p.tokens.add(token);p.pending.delete(value);p.verify=true;
   p.named.push({token,block:n.id});return null;
  }
  // A handle whose block no native draw has locked yet is named when one has (settle).
  p.pending.set(value,token);p.waiting.add(token);if(!soft)p.named.push({token,refused:true,retry:true});
  return null;
 }
 // A pointer word (or a table at +0) returns its newly named owner directly.
 function followAt(p,raw,destination,o,batch,texture=false){
  if(o+4>raw.length)return null;
  const word=(raw[o]|raw[o+1]<<8|raw[o+2]<<16|raw[o+3]<<24)>>>0;
  return word>=0x80000000||(o===0&&word!==0)?name(p,word,destination,true,batch,texture):null;
 }
 // Name siblings in pointer order before visiting their links. A settled
 // texture usually has no new variants, so there is no list to allocate.
 function follow(p,raw,destination,from,to,batch){
  let owners;
  for(let o=from;o+4<=to&&o+4<=raw.length;o+=4){
   const owner=followAt(p,raw,destination,o,batch);
   if(owner)(owners??=[]).push(owner);
  }
  return owners;
 }
 // A texture's data (+134), the data's own XMemory handle (+14c) and its ten variants' XMemory (+154) with theirs (+18).
 function textureData(p,data,destination,batch){
  textureMemory(p,data,destination,0x134,batch);
  const variants=follow(p,data,destination,0x154,0x17c,batch);
  if(variants)for(const memory of variants)textureMemory(p,memory,destination,0,batch);
 }
 // A nested XMemory lock reads +4 without asking globalLock for the
 // pixels again. Name the handle first so both references share one block.
 function textureMemory(p,raw,destination,start,batch){
  followAt(p,raw,destination,start+0x18,batch,true);
  const i=start+0xc;
  if(gameplay){
   if(start+0x1c>raw.length)reject(p);
   if(!p.locks.has(raw))p.locks.set(raw,new DataView(raw.buffer,raw.byteOffset+start,0x1c));
  }
  if((raw[i]|raw[i+1]<<8|raw[i+2]<<16|raw[i+3]<<24)>0)followAt(p,raw,destination,start+4,batch);
 }
 // What every pet's draw reads, named when the pet is first captured so its replica is whole after a few
 // questions: the LnZ (+184), the texture array (+10dc) with every texture, the destination's tables, the globals.
 function prefetch(p,ballz,destination,state){
  let z,d,range;try{z=heap.owner(ballz);d=heap.owner(destination);range=heap.bytes(destination);}catch{return;}
  // Reject a full room before copying textures or allocating SIMD snapshots.
  // The pointer walk charges the actual bitmap when it reaches its token.
  const batch={bits:gameplay?bitsOf(destination):null};
  if(batch.bits)checkBitmap(p,batch.bits);
  followAt(p,z,destination,0x184,batch);
  const array=followAt(p,z,destination,0x10dc,batch);
  const textures=array&&follow(p,array,destination,0,array.length,batch);
  if(textures)for(const texture of textures){
   followAt(p,texture,destination,0,batch);
   const data=followAt(p,texture,destination,0x134,batch);
   if(data)textureData(p,data,destination,batch);
  }
  // The draw writes back into the model's paint rows. A later answer can
  // supply the right pointer with the wrong frame's contents. Follow the
  // LnZ view, which can begin partway through a larger allocation.
  let model;try{model=heap.bytes(p.lnz);}catch{}
  if(model){
   for(let i=0;i<512;i++){
    const at=0x8e4+i*20,rows=followAt(p,model,destination,at,batch);
    if(!rows||at+8>model.length)continue;
    // followAt returned a newly named allocation. Only its named range
    // belongs to this array. Each paint pen stores a pointer at +7c to
    // its angles at +3c. Teach the replica the existing token before it
    // writes the pointer, otherwise it allocates a private token instead.
    const {offset,length}=p.named.at(-1);
    const count=model[at+4]|model[at+5]<<8|model[at+6]<<16|model[at+7]<<24;
    const end=offset+Math.min(count*0x90,length);
    if(gameplay)p.paintRows.push({rows,offset,end});
    for(let row=offset;row+0x90<=end;row+=0x90)followAt(p,rows,destination,row+0x7c,batch);
   }
   const paint=followAt(p,model,destination,0x8cc,batch);
   if(paint)follow(p,paint,destination,0,paint.length,batch);
  }
  if(state)followAt(p,state,destination,0xe4,batch);
  // Native screen surfaces use eight vectors of 8,385 bytes and eight
  // stride-scaled WORD vectors. Only a complete table at its expected
  // pointer slot can be omitted from the mutable layout. Both endpoints
  // compare it with its initial bytes before accepting a gameplay draw.
  const lines=world.global663328;
  if(lines instanceof Uint8Array)for(let at=0;at<lines.length;at+=12){
   const owner=followAt(p,lines,destination,at,batch);
   if(gameplay&&at<8*12)saveTable(p,owner,8385,lines,at);
  }
  const start=range.byteOffset-d.byteOffset,end=start+range.length;
  for(let o=start;o+4<=end;o+=4){
   const owner=followAt(p,d,destination,o,batch),at=o-start-0x2c;
   if(gameplay&&at>=0&&at<8*12&&at%12===0)saveTable(p,owner,8385*2,d,o);
  }
  for(const key of GLOBALS)p.globals.add(key);
  if(gameplay)p.globals.add('global663490');
 }
 function saveTable(p,owner,length,vector,at){
  if(!owner||owner.length!==length)return;
  const n=p.nodes.get(owner);
  if(!n||n.kind!=='heap'||n.low!==0||n.high!==length)return;
  const index=p.order.indexOf(n);
  if(index<0)return;
  const saved=snapshot(p,owner),item=p.added[n.id-1];
  n.snapshot=saved;item.circle=true;
  const slot=new DataView(vector.buffer,vector.byteOffset+at,4);
  p.tables.push({slot,token:slot.getUint32(0,true),saved});
  p.order.splice(index,1);
 }
 // After the pet's native draw, before its job leaves: the variants the draw built or locked for the first time
 // are named (the poses use them, as browser-ballz-pose-frames.js render() does), the texture data go as the draw
 // left them, and what was named since the capture goes with this job, with its bytes.
 function settle(part){
  const p=byId.get(part.pet);if(!p||p.invalid)return gameplay?null:undefined;
  // Naming variants can append nodes; newly found texture data waits for the next settle.
  try{
   for(let i=0,end=p.textures.length;i<end;i++)textureData(p,p.textures[i],p.destination);
  }catch(error){if(error!==unavailable)throw error;}
  // Blocks first locked since the last job, for every pet that waits for them.
  // Rejection invalidates just that pet. Still notify the other waiters.
  if(fresh.length){
   const handles=fresh;fresh=[];
   for(const other of byId.values()){
    if(other.invalid)continue;
    try{
     for(const handle of handles){
      const token=other.pending.get(handle);
      if(token!==undefined){other.waiting.delete(token);name(other,token,other.destination,true);}
     }
    }catch(error){if(error!==unavailable)throw error;}
   }
  }
  if(p.invalid)return null;
  if(gameplay){
   // A real draw may have issued base pointers for pixel blocks and
   // pointers to 52-byte Ballz rows. Reuse those exact tokens on replay.
   const batch={bits:null};
   // A first draw can also create the angle pointers for its paint pens.
   for(const {rows,offset,end} of p.paintRows)
    for(let row=offset;row+0x90<=end;row+=0x90)followAt(p,rows,p.destination,row+0x7c,batch);
   for(const n of p.byNode.values()){
    if(n.kind==='block'){
     const token=nativeRuntimeHeldToken(n.raw);
     if(token!==undefined)name(p,token,p.destination,true,batch);
    }else if(n.kind==='ballz'){
     for(const token of heap.heldPointerTokens(n.raw,0x10f0,52))name(p,token,p.destination,true,batch);
    }
   }
  }
  const copies=p.textureCopies.get(part.layout);
  if(copies){
   const bytes=new Uint8Array(part.buffer);
   for(const copy of copies)bytes.set(copy.view,copy.at);
  }
  const [added,named]=part.learned.upTo;if(p.added.length===added&&p.named.length===named)return;
  const newCopies=part.learned.added.slice(),newNames=part.learned.named.slice();
  for(let i=added,end=p.added.length;i<end;i++){
   const item=p.added[i];
   newCopies.push(item.kind==='bits'?item:withCopy(p,item));
  }
  for(let i=named,end=p.named.length;i<end;i++)newNames.push(p.named[i]);
  part.learned={added:newCopies,named:newNames,upTo:[p.added.length,p.named.length]};
  part.verify=true;
 }
 // The worker's report for a pet: words and globals its draw could not resolve. Returns what to send back now
 // ({added, named} with the new copies' current bytes, and the globals' values), for the worker to learn from;
 // the poses of that job are not used.
 function answer(id,need,destination){
  const p=byId.get(id);if(!p||p.invalid)return null;
  const batch=need.tokens?.length>1?{bits:null}:undefined;
  for(const token of need.tokens??[])name(p,token,destination??p.destination,false,batch);
  const globals={};
  for(const global of need.globals??[]){if(!p.globals.has(global)){p.globals.add(global);p.verify=true;}globals[global]=globalValue(p,global);}
  const news=learned(p,true);p.sent=news.upTo;return {...news,globals};
 }
 // What the replica has not been given yet. A block's bytes always go with it (it is copied once); other copies'
 // bytes go with an answer, and with a job they are in the job's buffer.
 function withCopy(p,item){
  const node=p.byNode.get(item.id),snapshot=node.snapshot;
  return {...item,bytes:snapshot?.saved?.copy()??(snapshot?.copy??node.raw).slice()};
 }
 function learned(p,withBytes){
  const sent=p.sent;
  const added=p.added.slice(sent[0]);
  for(let i=0;i<added.length;i++){
   const item=added[i];
   if(item.circle||item.kind==='block'||(withBytes&&item.kind!=='bits')){
    added[i]=withCopy(p,item);
   }
  }
  return {added,named:p.named.slice(sent[1]),upTo:[p.added.length,p.named.length]};
 }
 // The job of this capture reached the worker. from: the first job that compares everything learned so far; the
 // comparison is asked for until the worker reports that job or a later one compared (a job can be replaced or
 // dropped before it is drawn).
 function sent(part){const p=byId.get(part.pet);if(!p)return;if(part.learned.upTo[0]>=p.sent[0])p.sent=part.learned.upTo;if(part.verify&&p.verify){p.verify=false;p.from=part.sequence;}}
 // Losing an ordered layout reference schedules a complete verified job.
 function retryLayout(id){const p=byId.get(id);if(p){p.verify=true;return p.layout;}}
 function verified(id,sequence){const p=byId.get(id);if(p&&p.from&&sequence>=p.from)p.from=0;}
 const petId=(actor,ballz)=>{const p=pets.get(actor);return p&&p.ballz===ballz&&!p.gone?p.id:undefined;};
 // The pet is learned from nothing, under a new number, at its next capture (its replica drew a pose that was not
 // the native one). Returns the pet's actor, or undefined for a pet not known here.
 // Reset and expiry release the actor index too: stats(actor) is null for a forgotten source.
 function reset(id){const p=byId.get(id);if(!p)return undefined;p.gone=true;forget(p);if(pets.get(p.actor)===p)pets.delete(p.actor);return p.actor;}
 // Pets that have not been captured for EXPIRY ms: forgotten here, and the caller tells the worker.
 // Pass null on the draw path when only a nonempty list will be consumed.
 function expired(empty=[]){
  if(++sweep&63)return empty;
  let out;
  const limit=performance.now()-EXPIRY;
  for(const [id,p] of byId)if(p.seen<limit){
   p.gone=true;forget(p);
   if(pets.get(p.actor)===p)pets.delete(p.actor);
   (out??=[]).push(id);
  }
  return out??empty;
 }
 // A job's buffer the worker has finished with is used for a later job.
 function recycle(buffer){if(buffer instanceof ArrayBuffer&&buffer.byteLength&&pool.length<16)pool.push(buffer);}
 function room(total){
  for(let i=0;i<pool.length;i++){
   const buffer=pool[i];
   if(buffer.byteLength<total||buffer.byteLength>total*2)continue;
   // Retain first-fit order for later captures, without a splice result array.
   for(let j=i+1;j<pool.length;j++)pool[j-1]=pool[j];
   pool.pop();return buffer;
  }
  return new ArrayBuffer(total);
 }
 function globalValue(p,key){
  // Capture happens before the live draw selects the pet's palette.
  const value=key==='global662cd8'&&world.nativePetPalettes?world.nativePetPalettes.around(p.actor,()=>world[key]):world[key];
  if(value===undefined||value===null||typeof value==='number'||typeof value==='boolean')return value;
  if(!(value instanceof Uint8Array))return {refused:true};
  // The scanline renderer can grow a fuzz vector after the first pose.
  // Capture its new offsets alongside the 12-byte vector that names them.
  if(key==='global6634a0'){
   const batch={bits:null};
   for(let at=0;at<value.length;at+=12)followAt(p,value,p.destination,at,batch);
  }
  const place=locate(p,value,null);if(place)return place;
  const n=nodeFor(p,value,'loose');reach(p,n,0,value.length);return {node:n.id};
 }
 // At the observation of a pet's native draw: the replica's bytes as they are now. Returns the job's replica part,
 // or null when the pet cannot be copied.
 function capture(actor,ballz,destination,state,shared,submitted){
  const p=pet(actor,ballz);if(p.invalid)return null;
  p.destination=destination;p.seen=performance.now();
  try{p.lnz=ballz.field184;}catch{return null;}
  if(!p.fetched){p.fetched=true;prefetch(p,ballz,destination,state);}
  let shell;try{shell=world.getShell();}catch{return null;}
  const roots={ballz:locate(p,ballz,'ballz'),destination:locate(p,destination,null),shell:locate(p,shell,null)};
  if(!roots.ballz||!roots.destination||!roots.shell)return null;
  let bitmap;try{const info=surface.describeBitmap(surface.bitmapForSurface(destination));if(info.bitsPerPixel!==24)return null;bitmap={width:info.width,height:info.height,stride:info.stride,topDown:info.topDown,bits:p.nodes.get(bitsOf(destination))?.id};}catch{return null;}
  const globals={};for(const key of p.globals)globals[key]=globalValue(p,key);
  if(gameplay){
   const scan=globals.global663488?.node;
   if(scan&&(roots.ballz.node===scan||roots.destination.node===scan||roots.shell.node===scan||
     namedScan(p,scan)||Object.keys(globals).some(key=>key!=='global663488'&&globals[key]?.node===scan)))reject(p);
  }
  // layout: (copy, place in the buffer, first byte copied, length) for every copy, made again when one grows.
  if(!p.layout){
   const layout=new Int32Array(p.order.length*4),views=[],copies=[];let at=0,i=0;
   for(const n of p.order){
    const length=Math.max(0,n.high-n.low);
    layout[i++]=n.id;layout[i++]=at;layout[i++]=n.low;layout[i++]=length;
    const view=n.low===0&&length===n.raw.length?n.raw:n.raw.subarray(n.low,n.low+length);
    views.push(view);
    if(n.kind==='textureData')copies.push({view,at});
    at+=length;
   }
   if(copies.length)p.textureCopies.set(layout,copies);
   p.layout=layout;p.views=views;p.total=at;
  }
  const total=p.total,layout=p.layout,views=p.views;
  if(gameplay&&total>MAX_INPUT)reject(p);
  // Only the lane that owns an idle slot supplies its shared input.
  if(gameplay&&shared!==undefined&&(typeof SharedArrayBuffer==='undefined'||!(shared instanceof SharedArrayBuffer)||shared.byteLength<total))return null;
  // A live recheck needs only a verdict. Keep the ordinary snapshot
  // for initial captures, layout changes and hosts without SIMD.
  const bytesMatch=gameplay&&submitted?.layout===layout?
   nativeDrawInputsEqual(submitted.buffer,views,layout,total,globals.global663488?.node):null;
  let buffer;
  if(bytesMatch===null){
   buffer=gameplay&&shared!==undefined?shared:room(total);
   const bytes=new Uint8Array(buffer);
   for(let i=0;i<views.length;i++)bytes.set(views[i],layout[i*4+1]);
  }
  // Before the count below: the copies made above are verified with this job.
  const news=learned(p,false);
  const options=world.nativeHexForPet?.(actor)??world.nativeHexOptions;
  const hex=options&&(options.texturedIrises||options.enableTransparency)?{texturedIrises:options.texturedIrises,enableTransparency:options.enableTransparency}:undefined;
  return {pet:p.id,sequence:++p.sequence,...roots,bitmap,globals,hex,buffer,layout,bytesMatch,learned:news,verify:p.verify||p.from>0||p.sequence%VERIFY===0};
 }
 // Gameplay callers must reject a result after any allocation, binding
 // or static table has changed, and check every reported texture lock.
 function stableTables(id){
  const p=byId.get(id);if(!p||p.invalid)return false;
  try{
   if(!p.storage.stable())return false;
   for(const life of p.bitmapLives)if(life.freed)return false;
   // Nested locks reuse the pointer at +4 without entering globalLock.
   // Check both the handle and the exact live bytes of that retained block.
   for(const lock of p.locks.values()){
    if(lock.getInt32(12,true)<=0)continue;
    const block=p.blocks.get(lock.getUint32(24,true));
    if(!block||heap.resolvePointer(lock.getUint32(4,true))!==block.raw||
       heap.peekMovableBlock(block.handle)!==block.raw||!unchanged(block))return false;
   }
   for(const [token,value] of p.bindings)if(heap.resolvePointer(token)!==value)return false;
   for(const {slot,token,saved} of p.tables)if(slot.getUint32(0,true)!==token||!unchanged(saved))return false;
   return true;
  }catch{return false;}
 }
 function textureBlock(id,token){
  const p=byId.get(id),block=p?.blocks.get(token);
  if(!block||p.invalid)return null;
  try{
   if(heap.peekMovableBlock(block.handle,true)!==block.raw||!unchanged(block))return null;
   return block;
  }catch{return null;}
 }
 // A failed admission may have added names. Keep the source invalid until
 // reset so no subsequent capture can publish an incomplete set of changes.
 function guarded(fn){
  return (...args)=>{
   try{return fn(...args);}
   catch(error){if(error!==unavailable)throw error;return null;}
  };
 }
 const source={capture,settle,sent,verified,retryLayout,answer,recordLocks,petId,reset,expired,recycle,stats:actor=>{const p=pets.get(actor);return p?{id:p.id,copies:p.byNode.size,bytes:p.total??0,names:p.named.length}:null;}};
 if(gameplay)Object.assign(source,{capture:guarded(capture),settle:guarded(settle),answer:guarded(answer),stableTables,textureBlock,nodesFor:id=>byId.get(id)?.byNode});
 return source;
}
