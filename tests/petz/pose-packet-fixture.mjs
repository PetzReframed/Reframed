/* Opt-in local diagnostics. The collector imports this only in its instrumented
   pose worker. A packet contains renderer input and an in-room pixel crop. */
const LIMIT=24*1024*1024,MAX_RECORDS=12000;
const types={Uint8Array,Int32Array,Float64Array,Uint32Array,Int16Array,Uint16Array,Int8Array,Float32Array,Uint8ClampedArray};
export const maxPosePacketText=36*1024*1024;
function encode(value){
 let bytes=0;
 const text=JSON.stringify(value,(_,item)=>{
  if(!(item instanceof ArrayBuffer)&&!ArrayBuffer.isView(item))return item;
  const raw=item instanceof ArrayBuffer?new Uint8Array(item):new Uint8Array(item.buffer,item.byteOffset,item.byteLength);
  if((bytes+=raw.length)>LIMIT)throw Error('Pose packet exceeds byte cap');
  let binary='';for(let i=0;i<raw.length;i+=8192)binary+=String.fromCharCode(...raw.subarray(i,i+8192));
  return {type:item.constructor.name,data:btoa(binary)};
 });
 if(text.length>maxPosePacketText)throw Error('Pose packet exceeds encoded cap');
 return text;
}
export function decodePosePacket(text){
 if(text.length>maxPosePacketText)throw Error('Pose packet exceeds encoded cap');
 let total=0;
 const packet=JSON.parse(text,(_,item)=>{
  if(!item||typeof item.data!=='string'||!Object.hasOwn(item,'type'))return item;
  if(item.type!=='ArrayBuffer'&&!Object.hasOwn(types,item.type))throw Error('Unknown pose buffer type');
  const binary=atob(item.data);
  if((total+=binary.length)>LIMIT)throw Error('Pose packet exceeds byte cap');
  const b=Uint8Array.from(binary,c=>c.charCodeAt(0));
  return item.type==='ArrayBuffer'?b.buffer:new types[item.type](b.buffer);
 });
 if(packet.version!==1||packet.learned.added.length+packet.learned.named.length>MAX_RECORDS||
    !packet.learned.added.every(x=>Number.isSafeInteger(x.length)&&x.length>=0)||
    packet.learned.added.reduce((n,x)=>n+x.length,0)>LIMIT)throw Error('Invalid pose packet graph');
 return packet;
}
export function createPosePacketRecorder(){
 const state=new Map(),results=new Map();let selected=new Set(),retained=0;
 function forget(id){const p=state.get(id);if(p)retained-=p.bytes;state.delete(id);}
 function learn(id,chunk){
  let p=state.get(id);
  if(!p){if(state.size>=8)throw Error('Too many capture pets');p={added:new Map(),named:new Map(),bytes:0};state.set(id,p);}
  for(const item of chunk.added??[])if(!p.added.has(item.id)){
   if(!Number.isSafeInteger(item.length)||item.length<0||(retained+=item.length)>64*1024*1024)throw Error('Pose capture heap cap');
   p.bytes+=item.length;p.added.set(item.id,item);
  }
  for(const item of chunk.named??[])if(!item.retry&&!p.named.has(item.token))p.named.set(item.token,item);
  if(p.added.size+p.named.size>MAX_RECORDS)throw Error('Pose capture descriptor cap');
 }
 function verified(job){
  const id=job.captureActor;
  if(!selected.has(id)||results.has(id))return;
  const p=state.get(job.pet);if(!p)throw Error('Missing learned pose graph');
  const {a,b,layout,bitmap,ballz,destination,shell,globals,verify,sequence,pet}=job;
  let size=0;for(let i=0;i<layout.length;i+=4)size=Math.max(size,layout[i+1]+layout[i+3]);
  if(size>LIMIT||size>job.buffer.byteLength||p.bytes>LIMIT)throw Error('Pose capture exceeds per-pet cap');
  results.set(id,encode({version:1,actor:id,learned:{added:[...p.added.values()],named:[...p.named.values()]},
   job:{a,b,layout,bitmap,ballz,destination,shell,globals,verify,sequence,pet,buffer:job.buffer.slice(0,size)}}));
 }
 return {learn,forget,verified,select(ids){if(ids.length!==2||ids[0]===ids[1])throw Error('Expected two distinct actors');selected=new Set(ids);},
  has:id=>results.has(id),take(id){const value=results.get(id);results.delete(id);selected.delete(id);return value;}};
}
