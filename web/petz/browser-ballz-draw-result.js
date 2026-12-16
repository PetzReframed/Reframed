import {nativeWhiskerChoice} from './native-ballz-whiskers.js';

// The worker publishes a completed slot with one atomic sequence store.
// The caller keeps it reserved through commit or rejection, verifies the
// source allocations and texture locks, and supplies the live bitmap mapping.
const HEADER_BYTES=48;
const setBytes=Uint8Array.prototype.set;

// Each mask byte is either clear or a single opaque pixel. Check four
// together before any native state, including the pen token, can change.
function binaryMask(data,count){
 let i=HEADER_BYTES;
 const end=i+count;
 for(;i+4<=end;i+=4)if(data.getUint32(i,true)&0xfefefefe)return false;
 for(;i<end;i++)if(data.getUint8(i)>1)return false;
 return true;
}

export function prepareDrawResult({slot,sequence,layout,nodes,globals,area,mapping,valid}){
 if(typeof SharedArrayBuffer!=='function'||!(slot instanceof SharedArrayBuffer)||
    slot.byteLength<HEADER_BYTES||(slot.byteLength&3)||!Number.isInteger(sequence)||sequence<=0||
    !(layout instanceof Int32Array)||(layout.length&3)||!nodes||!area||!mapping?.info||
    typeof valid!=='function'||!valid())return null;
 const words=new Int32Array(slot);
 // Exactly one new pointer, the pen at +40 of the 294h stack frame.
 // Other token, allocation or free events require ordinary drawing.
 if(Atomics.load(words,0)!==sequence||words[9]!==1||words[10]!==0)return null;
 const {left,top,width,height}=area,{pixels,info,ox,oy}=mapping;
 const {width:columns,height:rows,stride,topDown}=info;
 const x=left+ox,y=top+oy;
 if(words[1]!==left||words[2]!==top||words[3]!==width||words[4]!==height||width<=0||height<=0||
    !Number.isSafeInteger(x)||!Number.isSafeInteger(y)||!Number.isSafeInteger(columns)||
    !Number.isSafeInteger(rows)||!Number.isSafeInteger(stride)||info.bitsPerPixel!==24||
    x<=0||y<0||x+width>=columns||y+height>rows||stride<columns*3||
    !(pixels instanceof Uint8Array)||pixels.buffer===slot||pixels.byteLength<rows*stride)return null;
 const high=words[5],last=words[6],end=words[11],scan=globals?.global663488;
 const count=width*height;
 let offset=HEADER_BYTES+count*4;
 if(!scan||!Number.isInteger(globals.global66348c)||high<=0||last<0||last>high||
    high>globals.global66348c||end<offset||end>slot.byteLength||(end&3))return null;

 // The mask and BGR triples are followed by aligned changes. Each change
 // names one captured allocation via its four-word layout entry, in order.
 const changes=[];
 let previous=-1,hasScanlines=false;
 while(offset<end){
  if(offset+12>end)return null;
  const word=offset/4,index=words[word],first=words[word+1],size=words[word+2];
  if(index<=previous||(index&3)||index+4>layout.length||first<0||size<=0||
     first+size>layout[index+3]||offset+12+size>end)return null;
  const id=layout[index],raw=nodes.get(id)?.raw,base=layout[index+2],start=base+first;
  if(!(raw instanceof Uint8Array)||raw.buffer===slot||raw.buffer===pixels.buffer||
     layout[index+1]<0||base<0||base+layout[index+3]>raw.byteLength)return null;
  if(id===scan.node){
   // The final row count can be smaller than the region touched by earlier lines.
   if(hasScanlines||first!==0||start!==(scan.offset??0)||size!==high*8)return null;
   hasScanlines=true;
  }
  const value=new Uint8Array(slot,offset+12,size);
  changes.push({id,raw,start,value,packed:layout[index+1]+first});
  offset+=12+size+((-size)&3);
  previous=index;
 }
 const data=new DataView(slot);
 if(!hasScanlines||offset!==end||!binaryMask(data,count))return null;

 // No random number is consumed unless every variant fits the draw.
 const lines=words[7],start=words[8];
 if(lines<0||lines>16||(!lines&&start!==0))return null;
 if(lines){
  const locks=end/4;
  if(locks>=words.length||words[locks]<0||start!==locks+1+3*words[locks])return null;
  let at=start;
  for(let i=0;i<lines;i++){
   if(at>=words.length||words[at]>>>24)return null;
   at++;
   for(let k=0;k<6;k++){
    if(at>=words.length)return null;
    const n=words[at++];
    if(n<0||n>64||at+n>words.length)return null;
    for(let j=0;j<n;j++)if((words[at++]>>>0)>=count)return null;
   }
  }
 }
 // Derive every row from the checked mapping. The commit runs without a
 // callback to compute row addresses after issuing a native pointer.
 const firstRow=(topDown?y:rows-1-y)*stride+x*3,step=topDown?stride:-stride;
 function paint(raw,random){
  const dest=new DataView(raw.buffer,raw.byteOffset,raw.byteLength);
  let mask=HEADER_BYTES,source=mask+count;
  for(let row=0;row<height;row++){
   let at=firstRow+row*step;
   const limit=mask+width;
   while(mask<limit){
    if(mask+4<=limit){
     const bits=data.getUint32(mask,true);
     if(bits===0||bits===0x01010101){
      if(bits){
       dest.setUint32(at,data.getUint32(source,true),true);
       dest.setUint32(at+4,data.getUint32(source+4,true),true);
       dest.setUint32(at+8,data.getUint32(source+8,true),true);
      }
      mask+=4;source+=12;at+=12;
      continue;
     }
    }
    if(data.getUint8(mask)){
     raw[at]=data.getUint8(source);raw[at+1]=data.getUint8(source+1);raw[at+2]=data.getUint8(source+2);
    }
    mask++;source+=3;at+=3;
   }
  }
  let cursor=start;
  for(let i=0;i<lines;i++){
   const colour=words[cursor++],choice=nativeWhiskerChoice(random());
   for(let k=0;k<6;k++){
    const n=words[cursor++];
    if(k===choice)for(let j=0;j<n;j++){
     const index=words[cursor+j],pos=firstRow+Math.floor(index/width)*step+index%width*3;
     raw[pos]=colour;raw[pos+1]=colour>>8;raw[pos+2]=colour>>16;
    }
    cursor+=n;
   }
  }
 }
 let consumed=false;
 function commit(world,heap,pen){
  if(consumed)return false;
  consumed=true;
  if(!valid()||Atomics.load(words,0)!==sequence||mapping.pixels!==pixels||mapping.info!==info||
     mapping.ox!==ox||mapping.oy!==oy||info.bitsPerPixel!==24||info.width!==columns||info.height!==rows||
     info.stride!==stride||info.topDown!==topDown||pixels.byteLength<rows*stride)return false;
  for(const {id,raw,start,value} of changes){
   if(nodes.get(id)?.raw!==raw||start+value.length>raw.byteLength)return false;
  }
  if(lines&&typeof world.nextRandom!=='function')return false;
  heap.token(pen);
  for(const {raw,start,value} of changes)setBytes.call(raw,value,start);
  world.global665620=last;
  paint(pixels,lines?()=>world.nextRandom():null);
  return true;
 }
 // Comparisons need the offsets in the packed input, never a writable
 // reference to a live allocation or to the result held for commit.
 return {commit,paint,get changes(){return changes.map(({packed,value})=>({packed,value:value.slice()}));}};
}
