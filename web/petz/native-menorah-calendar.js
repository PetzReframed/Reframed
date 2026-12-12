import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';

let hebrew;
function hebrewDay(date){
 hebrew??=new Intl.DateTimeFormat('en-US-u-ca-hebrew',{month:'long',day:'numeric'});
 return Object.fromEntries(hebrew.formatToParts(date).map(part=>[part.type,part.value]));
}

// Port addition: use the device's calendar, with a fixed local evening boundary.
// No location or network is needed. This is a game convention, not sunset calculation.
export function menorahHolidayNight(date){
 const day=new Date(date.getFullYear(),date.getMonth(),date.getDate(),12);
 if(date.getHours()>=18)day.setDate(day.getDate()+1);
 const value=hebrewDay(day),number=Number(value.day);
 if(value.month==='Kislev')return number>=25?number-24:0;
 if(value.month!=='Tevet'||number>3)return 0;
 day.setDate(day.getDate()-number);
 const night=Number(hebrewDay(day).day)-24+number;
 return night<=8?night:0;
}

// Candle centers in the original HNKA_M1 sprite coordinates. Grabbed and
// dropped frames tilt the holder. Animation crop origins must not move the mask.
const grabbed=[91,99,106.5,114.5,124,133.5,141.5,149.5,157.5];
const dropped=[
 [94.5,102.5,109.5,117.5,127.5,136.5,144.5,151.5,159.5],
 [96.5,104.5,112.5,119.5,129.5,139,146.5,154.5,162.5],
 [95.5,103.5,111.5,119.5,129.5,138.5,146.5,154.5,162.5],
];
const resting=[94.5,102.5,110,117.5,127.5,136.5,144.5,152.5,160.5];

// The flame animation also changes the wax highlights and transparency.
// Sample a still pose in film coordinates because the crops shift between frames.
function decodePose(sprite,index){
 const d=new DataView(sprite.field18.buffer,sprite.field18.byteOffset+(index-sprite.field14)*24,24);
 const x=d.getInt16(0,true),y=d.getInt16(2,true),w=d.getUint16(10,true),h=d.getUint16(8,true);
 const stream=sprite.field8,colors=new Int16Array(w*h).fill(-1);
 let read=d.getUint32(12,true),pixel=0;
 const end=read+new DataView(stream.buffer,stream.byteOffset+read,4).getUint32(0,true);
 read+=4;
 while(read<end){
  const control=stream[read++],count=(control&127)||128;
  if(!(control&128)){colors.set(stream.subarray(read,read+count),pixel);read+=count;}
  pixel+=count;
 }
 return (column,row)=>column<x||column>=x+w||row<y||row>=y+h?-1:colors[(row-y)*w+column-x];
}

export function createMenorahCalendarLighting(now=Date.now){
 const groups=new WeakMap();let minute=-1,night=0;
 return function light(film,index){
  const time=now(),current=Math.floor(time/60000);
  if(current!==minute){minute=current;night=menorahHolidayNight(new Date(time));}
  if(night===8||film.fieldc!==1)return film;
  const shared=film.field148,vector=shared.field84,memory=nativeRuntimeMemoryFor(vector);
  const entries=memory?memory.pointerWords(vector,0,shared.field88):vector;
  let sprite;
  for(let i=0;i<shared.field88;i++){
   const row=entries[i];
   if(index>=row.field14&&index<row.field14+row.field1c){sprite=row;break;}
  }
  if(!sprite)return film;
  let group=groups.get(sprite);
  if(!group||group.night!==night){group={night,frames:new Map()};groups.set(sprite,group);}
  if(group.frames.has(index))return group.frames.get(index);
  const offset=(index-sprite.field14)*24,bytes=sprite.field18.slice(offset,offset+24);
  const d=new DataView(bytes.buffer,bytes.byteOffset,24),x=d.getInt16(0,true),w=d.getUint16(10,true);
  // The put-away thumbnail has no animated flames and retains its original art.
  if(d.getUint32(20,true)!==1||w<75||d.getUint16(8,true)<80)return film;
  const centers=index<=11?grabbed:index<=14?dropped[index-12]:resting;
  // GrabbedA and RestingA loop in place. DroppedA needs each distinct pose.
  const currentPose=decodePose(sprite,index);
  const still=index<10||index>=17?(group.still??=decodePose(sprite,sprite.field14)):currentPose;
  const y=d.getInt16(2,true),h=d.getUint16(8,true),out=[];
  for(let row=y;row<y+h;row++){
   let candle=0;
   for(let column=x;column<x+w;column++){
    while(candle<8&&column>(centers[candle]+centers[candle+1])/2)candle++;
    const rank=candle<4?8-candle:9-candle;
    const lit=night>0&&(candle===4||rank<=night);
    const color=(lit?currentPose:still)(column,row);
    if(color<0||(!lit&&(color===160||color===161||color===164||color===251)))out.push(129);
    else out.push(1,color);
   }
  }
  const pixels=new Uint8Array(out.length+4);pixels.set(out,4);
  new DataView(pixels.buffer).setUint32(0,pixels.length,true);d.setUint32(12,0,true);
  const frame={field8:pixels,field14:index,field18:bytes,field1c:1};
  const result={fieldc:1,field112:index,field148:{field84:[frame],field88:1}};
  group.frames.set(index,result);return result;
 };
}
