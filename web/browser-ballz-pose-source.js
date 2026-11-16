// Game side of the pose drawing worker: what a pet's replica (browser-ballz-pose-replica.js) needs from the game's
// heap. Presentation only: it reads. It issues no pointer token, changes no byte and consumes no random value.
//
// A pet's replica holds copies of the allocations its Ballz draw reads. The copies are found on demand: the worker
// reports the pointer words and world globals its draw could not resolve (need), answer() resolves them in the live
// heap, and from then on capture() copies every such allocation's bytes at each observation, the bytes the pet's
// native draw starts from. An HGLOBAL block (a texture's pixels) is known by its handle from the locks of the pet's
// own native draws (recordLocks) and is copied once: only texture loading writes it. The destination's bits are
// not copied at all; the replica draws into a bitmap of its own, which each job names (bitmap.bits, once the draw
// has asked for it): a pet drawn into another surface later has another.
import {nativeMemoryStorageInstalled} from './native-memory-storage.js';

// An allocation above this size is not copied (the destination's bits are recognised before the limit applies).
const LIMIT=1<<20;
// A pet's published pose is compared with its native pixels after its replica learned something (asked with every
// job until the worker reports one compared: verified()) and every VERIFY jobs.
// A pet not captured for EXPIRY ms is forgotten (it has left; a pet that comes back is learned again).
const VERIFY=8,EXPIRY=10000;
// The largest allocation named ahead of the draw, and the world globals every Ballz draw reads.
const SMALL=1<<16,GLOBALS=['global662cd8','global663328','global663388','global663488','global66348c','global6634a0','global663530','global6631a0','global6631a8','global6655f8'];
export function createBrowserBallzPoseSource({world,heap,surface}){
 const pets=new WeakMap(),byId=new Map(),blocks=new WeakMap(),pool=[];let nextPet=1,sweep=0,fresh=[];
 // Handles the native draw locks while it runs: the handle's block is what GlobalLock returned. fresh holds the
 // handles first seen since the last settle.
 function recordLocks(){
  const shared=world.globalLock;if(typeof shared!=='function')return ()=>{};
  world.globalLock=function(handle){const block=shared.call(this,handle);if(block instanceof Uint8Array&&handle!==null&&typeof handle==='object'&&!blocks.has(handle)){blocks.set(handle,block);fresh.push(handle);}return block;};
  return ()=>{world.globalLock=shared;};
 }
 function pet(actor,ballz){
  let p=pets.get(actor);
  if(!p||p.ballz!==ballz||p.gone){
   if(p)byId.delete(p.id);
   // added and named grow for the pet's life; sent counts what the replica has been given of each.
   p={id:nextPet++,actor,ballz,nodes:new Map(),order:[],byNode:new Map(),nextNode:1,added:[],named:[],sent:[0,0],tokens:new Set(),pending:new Map(),waiting:new Set(),layout:null,globals:new Set(),sequence:0,verify:true,from:0,seen:0,gone:false,fetched:false};
   pets.set(actor,p);byId.set(p.id,p);
  }
  return p;
 }
 function nodeFor(p,raw,kind){
  let n=p.nodes.get(raw);
  if(!n){n={id:p.nextNode++,raw,kind,low:raw.length,high:0};p.nodes.set(raw,n);p.byNode.set(n.id,n);if(kind!=='block'&&kind!=='bits'){p.order.push(n);p.layout=null;}p.added.push({id:n.id,kind,length:raw.length});p.verify=true;}
  return n;
 }
 // The part of an allocation the replica has values for: only that part is copied at each capture (a pet's LnZ is
 // a third of the allocation it lies in). A read outside a value's own range fails in the replica as it does here.
 function reach(p,n,offset,length){if(offset<n.low){n.low=offset;p.layout=null;}if(offset+length>n.high){n.high=offset+length;p.layout=null;}}
 // (node, offset, length) of a heap value, or null when it is not storage of this heap or is too large.
 function locate(p,value,rootKind){
  let owner,bytes;try{owner=heap.owner(value);bytes=heap.bytes(value);}catch{return null;}
  if(owner.length>LIMIT)return null;
  const kind=rootKind&&owner===value?rootKind:owner.length===0x184&&Object.hasOwn(owner,'field154')?'textureData':'heap';
  const n=nodeFor(p,owner,kind),offset=bytes.byteOffset-owner.byteOffset;reach(p,n,offset,bytes.length);
  return {node:n.id,offset,length:bytes.length};
 }
 function bitsOf(destination){try{return heap.owner(surface.bitmapPixels(surface.bitmapForSurface(destination)));}catch{return null;}}
 // One pointer word of the game's heap for the replica. soft: named ahead of the draw, so a word that is not an
 // allocation of at most SMALL bytes, a table or a known block is left for the draw to ask for. Returns the
 // allocation named, or null.
 function name(p,token,destination,soft=false){
  if(p.tokens.has(token)||(soft&&p.waiting.has(token)))return null;
  const refuse=()=>{if(!soft){p.tokens.add(token);p.named.push({token,refused:true});}return null;};
  let value;try{value=heap.resolvePointer(token);}catch{return refuse();}
  if(typeof value==='number'){if(!soft){p.tokens.add(token);p.named.push({token,number:true});}return null;}
  if(value===null||(typeof value!=='object'&&typeof value!=='function'))return refuse();
  let owner=null;try{owner=heap.owner(value);}catch{}
  if(owner){
   if(owner===bitsOf(destination)){const bytes=heap.bytes(value);p.tokens.add(token);p.named.push({token,node:nodeFor(p,owner,'bits').id,offset:bytes.byteOffset-owner.byteOffset,length:bytes.length});return null;}
   if(soft&&owner.length>SMALL&&value!==p.lnz)return null;
   const place=locate(p,value,null);if(!place)return refuse();
   // What the drawing code reads through a value's own accessors is rebuilt by the replica: an XMemory, the pet's
   // LnZ (the Ballz's +184), and any other record as a plain record of its range.
   p.tokens.add(token);p.verify=true;
   p.named.push({token,...place,decoration:nativeMemoryStorageInstalled(value)?'memory':value===p.lnz?'lnz':ArrayBuffer.isView(value)?undefined:'record'});
   return owner;
  }
  if(value.address===token){p.tokens.add(token);p.named.push({token,table:true});return null;}
  const block=blocks.get(value);
  if(block){p.tokens.add(token);p.pending.delete(value);p.verify=true;p.named.push({token,block:nodeFor(p,block,'block').id});return null;}
  // A handle whose block no native draw has locked yet is named when one has (settle).
  p.pending.set(value,token);p.waiting.add(token);if(!soft)p.named.push({token,refused:true,retry:true});
  return null;
 }
 // Names, ahead of the draw, the pointer words of raw between two offsets (and a table at +0); returns the
 // allocations newly named.
 function follow(p,raw,destination,from,to){
  const out=[];
  for(let o=from;o+4<=to&&o+4<=raw.length;o+=4){const word=(raw[o]|raw[o+1]<<8|raw[o+2]<<16|raw[o+3]<<24)>>>0;if(word>=0x80000000||(o===0&&word!==0)){const owner=name(p,word,destination,true);if(owner)out.push(owner);}}
  return out;
 }
 // A texture's data (+134), the data's own XMemory handle (+14c) and its ten variants' XMemory (+154) with theirs (+18).
 function textureData(p,data,destination){follow(p,data,destination,0x14c,0x150);for(const memory of follow(p,data,destination,0x154,0x17c))follow(p,memory,destination,0x18,0x1c);}
 // What every pet's draw reads, named when the pet is first captured so its replica is whole after a few
 // questions: the LnZ (+184), the texture array (+10dc) with every texture, the destination's tables, the globals.
 function prefetch(p,ballz,destination){
  let z,d,range;try{z=heap.owner(ballz);d=heap.owner(destination);range=heap.bytes(destination);}catch{return;}
  follow(p,z,destination,0x184,0x188);
  for(const array of follow(p,z,destination,0x10dc,0x10e0))for(const texture of follow(p,array,destination,0,array.length)){follow(p,texture,destination,0,4);for(const data of follow(p,texture,destination,0x134,0x138))textureData(p,data,destination);}
  const start=range.byteOffset-d.byteOffset;follow(p,d,destination,start,start+range.length);
  for(const key of GLOBALS)p.globals.add(key);
 }
 // After the pet's native draw, before its job leaves: the variants the draw built or locked for the first time
 // are named (the poses use them, as browser-ballz-pose-frames.js render() does), the texture data go as the draw
 // left them, and what was named since the capture goes with this job, with its bytes.
 function settle(part){
  const p=byId.get(part.pet);if(!p)return;
  const data=p.order.filter(n=>n.kind==='textureData');
  for(const n of data)textureData(p,n.raw,p.destination);
  // Blocks first locked since the last job, for every pet that waits for them.
  if(fresh.length){for(const other of byId.values())for(const handle of fresh){const token=other.pending.get(handle);if(token!==undefined){other.waiting.delete(token);name(other,token,other.destination,true);}}fresh=[];}
  const bytes=new Uint8Array(part.buffer),layout=part.layout;for(let i=0;i<layout.length;i+=4){const n=p.byNode.get(layout[i]);if(n.kind==='textureData')bytes.set(n.raw.subarray(layout[i+2],layout[i+2]+layout[i+3]),layout[i+1]);}
  const [added,named]=part.learned.upTo;if(p.added.length===added&&p.named.length===named)return;
  part.learned={added:[...part.learned.added,...p.added.slice(added).map(item=>item.kind==='bits'?item:{...item,bytes:p.byNode.get(item.id).raw.slice()})],named:[...part.learned.named,...p.named.slice(named)],upTo:[p.added.length,p.named.length]};
  part.verify=true;
 }
 // The worker's report for a pet: words and globals its draw could not resolve. Returns what to send back now
 // ({added, named} with the new copies' current bytes, and the globals' values), for the worker to learn from;
 // the poses of that job are not used.
 function answer(id,need,destination){
  const p=byId.get(id);if(!p)return null;
  for(const token of need.tokens??[])name(p,token,destination??p.destination);
  const globals={};
  for(const global of need.globals??[]){if(!p.globals.has(global)){p.globals.add(global);p.verify=true;}globals[global]=globalValue(p,global);}
  const news=learned(p,true);p.sent=news.upTo;return {...news,globals};
 }
 // What the replica has not been given yet. A block's bytes always go with it (it is copied once); other copies'
 // bytes go with an answer, and with a job they are in the job's buffer.
 function learned(p,withBytes){
  const added=p.added.slice(p.sent[0]).map(item=>item.kind==='block'||(withBytes&&item.kind!=='bits')?{...item,bytes:p.byNode.get(item.id).raw.slice()}:item);
  return {added,named:p.named.slice(p.sent[1]),upTo:[p.added.length,p.named.length]};
 }
 // The job of this capture reached the worker. from: the first job that compares everything learned so far; the
 // comparison is asked for until the worker reports that job or a later one compared (a job can be replaced or
 // dropped before it is drawn).
 function sent(part){const p=byId.get(part.pet);if(!p)return;if(part.learned.upTo[0]>=p.sent[0])p.sent=part.learned.upTo;if(part.verify&&p.verify){p.verify=false;p.from=part.sequence;}}
 function verified(id,sequence){const p=byId.get(id);if(p&&p.from&&sequence>=p.from)p.from=0;}
 const petId=(actor,ballz)=>{const p=pets.get(actor);return p&&p.ballz===ballz&&!p.gone?p.id:undefined;};
 // The pet is learned from nothing, under a new number, at its next capture (its replica drew a pose that was not
 // the native one). Returns the pet's actor, or undefined for a pet not known here.
 function reset(id){const p=byId.get(id);if(!p)return undefined;p.gone=true;byId.delete(id);return p.actor;}
 // Pets that have not been captured for EXPIRY ms: forgotten here, and the caller tells the worker.
 function expired(){
  if(++sweep&63)return [];
  const out=[],limit=performance.now()-EXPIRY;for(const [id,p] of byId)if(p.seen<limit){p.gone=true;byId.delete(id);out.push(id);}
  return out;
 }
 // A job's buffer the worker has finished with is used for a later job.
 function recycle(buffer){if(buffer instanceof ArrayBuffer&&buffer.byteLength&&pool.length<16)pool.push(buffer);}
 function room(total){for(let i=0;i<pool.length;i++)if(pool[i].byteLength>=total&&pool[i].byteLength<=total*2)return pool.splice(i,1)[0];return new ArrayBuffer(total);}
 function globalValue(p,key){
  const value=world[key];
  if(value===undefined||value===null||typeof value==='number'||typeof value==='boolean')return value;
  if(!(value instanceof Uint8Array))return {refused:true};
  const place=locate(p,value,null);if(place)return place;
  const n=nodeFor(p,value,'loose');reach(p,n,0,value.length);return {node:n.id};
 }
 // At the observation of a pet's native draw: the replica's bytes as they are now. Returns the job's replica part,
 // or null when the pet cannot be copied.
 function capture(actor,ballz,destination){
  const p=pet(actor,ballz);p.destination=destination;p.seen=performance.now();
  try{p.lnz=ballz.field184;}catch{return null;}
  if(!p.fetched){p.fetched=true;prefetch(p,ballz,destination);}
  let shell;try{shell=world.getShell();}catch{return null;}
  const roots={ballz:locate(p,ballz,'ballz'),destination:locate(p,destination,null),shell:locate(p,shell,null)};
  if(!roots.ballz||!roots.destination||!roots.shell)return null;
  let bitmap;try{const info=surface.describeBitmap(surface.bitmapForSurface(destination));if(info.bitsPerPixel!==24)return null;bitmap={width:info.width,height:info.height,stride:info.stride,topDown:info.topDown,bits:p.nodes.get(bitsOf(destination))?.id};}catch{return null;}
  const globals={};for(const key of p.globals)globals[key]=globalValue(p,key);
  // layout: (copy, place in the buffer, first byte copied, length) for every copy, made again when one grows.
  if(!p.layout){
   const layout=new Int32Array(p.order.length*4),views=[];let at=0,i=0;
   for(const n of p.order){const length=Math.max(0,n.high-n.low);layout[i++]=n.id;layout[i++]=at;layout[i++]=n.low;layout[i++]=length;views.push(n.raw.subarray(n.low,n.low+length));at+=length;}
   p.layout=layout;p.views=views;p.total=at;
  }
  const total=p.total,layout=p.layout,views=p.views,buffer=room(total),bytes=new Uint8Array(buffer);
  for(let i=0;i<views.length;i++)bytes.set(views[i],layout[i*4+1]);
  // Before the count below: the copies made above are verified with this job.
  const news=learned(p,false);
  return {pet:p.id,sequence:++p.sequence,...roots,bitmap,globals,buffer,layout,learned:news,verify:p.verify||p.from>0||p.sequence%VERIFY===0};
 }
 return {capture,settle,sent,verified,answer,recordLocks,petId,reset,expired,recycle,stats:actor=>{const p=pets.get(actor);return p?{id:p.id,copies:p.nodes.size,bytes:p.total??0,names:p.named.length}:null;}};
}
