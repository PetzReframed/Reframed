// A gameplay draw is speculative. Only the last atomic store publishes it.
// The game keeps drawing synchronously whenever a slot is late or rejected.
import {BALLZ_DRAW_HEADER_BYTES,createBrowserBallzPoseReplica} from './browser-ballz-pose-replica.js';

function reject(){throw Error('Unsupported gameplay draw.');}

// The shared input and its layout stay with one pet until the game sends
// a new key. Never use views left by a replacement actor or a failed job.
function bind(pet,job,key){
 if(job.layout){
  const {layout,buffer}=job;
  if(!(buffer instanceof SharedArrayBuffer)||buffer.growable||!(layout instanceof Int32Array)||
     (layout.length&3)||layout.length>4096*4)reject();
  const live=[],ids=new Set();
  let at=0;
  for(let i=0;i<layout.length;i+=4){
   const id=layout[i],start=layout[i+2],size=layout[i+3],{raw,kind}=pet.replica.node(id);
   if(ids.has(id)||kind==='bits'||kind==='block'||pet.tables.has(id)||layout[i+1]!==at||
      start<0||size<0||start+size>raw.length||at+size>buffer.byteLength)reject();
   at+=size;
   ids.add(id);
   live.push(new DataView(raw.buffer,raw.byteOffset+start,size));
  }
  pet.input={key,layout,buffer,live,ranges:[],original:new DataView(buffer)};
 }else{
  if(!pet.input||pet.input.key!==key||job.buffer)reject();
  job.layout=pet.input.layout;
  job.buffer=pet.input.buffer;
 }
 return pet.input;
}

function tableCopy(live,saved){
 if(!(saved instanceof Uint8Array)||live.length!==saved.length||live.byteOffset%4||saved.byteOffset%4)reject();
 const size=live.length>>>2;
 return {live,saved,a:new Uint32Array(live.buffer,live.byteOffset,size),b:new Uint32Array(saved.buffer,saved.byteOffset,size)};
}
function unchanged({live,saved,a,b}){
 let i=0;
 for(;i+8<=a.length;i+=8){
  if(a[i]!==b[i]||a[i+1]!==b[i+1]||a[i+2]!==b[i+2]||a[i+3]!==b[i+3]||
     a[i+4]!==b[i+4]||a[i+5]!==b[i+5]||a[i+6]!==b[i+6]||a[i+7]!==b[i+7])return false;
 }
 for(i*=4;i<live.length;i++)if(live[i]!==saved[i])return false;
 return true;
}

// The replica already wrote the mask and BGR triples into the slot. Follow
// them with one changed range per allocation, aligned to four bytes.
// The large model and most of the Ballz allocation typically match.
// Compare eight words per bounds check. Neither end of a packed range
// needs to be aligned. A different block is refined below to exact bytes.
function same32(a,i,b,j){
 return a.getUint32(i,true)===b.getUint32(j,true)&&a.getUint32(i+4,true)===b.getUint32(j+4,true)&&
  a.getUint32(i+8,true)===b.getUint32(j+8,true)&&a.getUint32(i+12,true)===b.getUint32(j+12,true)&&
  a.getUint32(i+16,true)===b.getUint32(j+16,true)&&a.getUint32(i+20,true)===b.getUint32(j+20,true)&&
  a.getUint32(i+24,true)===b.getUint32(j+24,true)&&a.getUint32(i+28,true)===b.getUint32(j+28,true);
}
function writeResult(words,input,scan,{area,high,last,locks,layers}){
 const {layout,original,live}=input,{width,height}=area;
 const bytes=new Uint8Array(words.buffer);
 let end=BALLZ_DRAW_HEADER_BYTES+width*height*4,rows=false;
 for(let i=0;i<layout.length;i+=4){
  const current=live[i/4],base=layout[i+1];
  let first=0,stop=current.byteLength;
  if(layout[i]===scan){
   // Earlier sprites may have left different scanline bytes in the game.
   // Include every initialized row, even one equal to the worker's input.
   if(layout[i+2]!==0||high*8>stop)reject();
   rows=true;stop=high*8;
  }else{
   while(first+32<=stop&&same32(current,first,original,base+first))first+=32;
   while(first+4<=stop&&current.getUint32(first)===original.getUint32(base+first))first+=4;
   while(first<stop&&current.getUint8(first)===original.getUint8(base+first))first++;
   if(first===stop)continue;
   while(stop-32>=first&&same32(current,stop-32,original,base+stop-32))stop-=32;
   while(stop-4>=first&&current.getUint32(stop-4)===original.getUint32(base+stop-4))stop-=4;
   while(stop>first&&current.getUint8(stop-1)===original.getUint8(base+stop-1))stop--;
  }
  const size=stop-first,word=end/4;
  if(end+12+size>bytes.length)reject();
  words[word]=i;words[word+1]=first;words[word+2]=size;
  bytes.set(new Uint8Array(current.buffer,current.byteOffset+first,size),end+12);
  end+=12+size+((-size)&3);
 }
 if(!rows||end+4+locks.size*12>bytes.length)reject();
 let at=end/4;
 words[at++]=locks.size;
 for(const [token,length] of locks){
  words[at++]=token;words[at++]=0;words[at++]=length;
 }
 // Sparse visible pixels for each of the six possible whisker offsets.
 const start=layers.length?at:0;
 for(const {colour,choices} of layers){
  words[at++]=colour;
  for(const pixels of choices){
   if(at+1+pixels.length>words.length)reject();
   words[at++]=pixels.length;
   words.set(pixels,at);at+=pixels.length;
  }
 }
 // One replayable pen token, no other allocation effects.
 words.set([area.left,area.top,width,height,high,last,layers.length,start,1,0,end],1);
}

export function createBrowserBallzDrawWorker(post){
 const pets=new Map(),scratch=typeof WeakRef==='function'?{}:null;
 return function receive(message){
  if(message.init){
   if(scratch)scratch.module=message.module;
   post(true);return;
  }
  if(message.remove){pets.delete(message.remove);return;}
  if(message.learn){
   const {pet:id,learn}=message;
   try{
    let pet=pets.get(id);
    if(!pet){
     const replica=createBrowserBallzPoseReplica({gameplay:true,clonedGlobals:true,scratch});
     pet={replica,tables:new Map(),input:null};
     pets.set(id,pet);
    }
    pet.replica.learn(learn);
    for(const item of learn.added)if(item.circle){
     const live=pet.replica.node(item.id).raw;
     pet.tables.set(item.id,tableCopy(live,item.bytes));
    }
   }catch{pets.delete(id);post([id,0,'learning failed']);}
   return;
  }
  const {j:job,seq,key,slot}=message;
  if(!job||!(slot instanceof SharedArrayBuffer)||slot.growable||(slot.byteLength&3)||
     slot.byteLength<BALLZ_DRAW_HEADER_BYTES||!Number.isInteger(seq)||seq<=0||seq>0x7fffffff)return;
  const words=new Int32Array(slot);
  try{
   const pet=pets.get(job.pet);
   if(!pet||!Number.isInteger(key)||key<=0)reject();
   const input=bind(pet,job,key);
   if(input.buffer===slot)reject();
   const result=pet.replica.draw(job,slot,input.ranges);
   for(const table of pet.tables.values())if(!unchanged(table))reject();
   writeResult(words,input,job.globals.global663488.node,result);
   Atomics.store(words,0,seq);
  }catch(error){
   pets.delete(job.pet);
   words[7]=error?.reason==='random'?1:2;
   Atomics.store(words,0,-seq);
  }
 };
}
if(typeof self!=='undefined'&&typeof document==='undefined'){
 const receive=createBrowserBallzDrawWorker(message=>self.postMessage(message));
 self.onmessage=event=>receive(event.data);
}
