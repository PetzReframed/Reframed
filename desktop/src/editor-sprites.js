import {view,check,bounded,pixelLimit,frameSize,scan,same} from '../../web/petz/browser-item-sprites.js';
export {validateToySprite} from '../../web/petz/browser-item-sprites.js';

function base64(bytes){
 let s='';
 for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode(...bytes.subarray(i,i+8192));
 return btoa(s);
}
export function inspectToySprite(bytes,{resource,sequence,frame},palette,preview=false){
 check((sequence===undefined)===(frame===undefined),'Choose both sequence and frame.');
 const groups=scan(bytes,(s,f)=>s===sequence&&f===frame);
 if(sequence===undefined)return {resource,capacity:bytes.length,sequences:groups.map(({sequence,indexed,frames})=>({
  sequence,format:indexed?'indexAlpha':'rgba',frames:frames.map(({x,y,width,height,frame,encoding})=>({frame,x,y,width,height,encoding}))
 }))};
 const group=groups.find(g=>g.sequence===sequence),item=group?.frames[frame];
 check(item?.data,'Unknown toy frame.');
 const {x,y,width,height,data}=item;
 if(preview){
  const rgba=new Uint8ClampedArray(4*width*height);
  if(group.indexed){
   for(let i=0;i<width*height;i++){
    const color=data[2*i]*4;
    rgba.set([palette[color+2],palette[color+1],palette[color],data[2*i+1]],4*i);
   }
  }else rgba.set(data);
  return {width,height,rgba,frame,frames:group.frames.length,source:'sprite'};
 }
 return {resource,sequence,frame,x,y,width,height,encoding:item.encoding,pixels:base64(data),
  format:group.indexed?'indexAlpha':'rgba',paletteBGRA:group.indexed?base64(palette):undefined};
}

function encode({width,height,pixels},encoding){
 const indexed=encoding===1,blend=encoding===3;
 const stride=indexed?2:4,size=frameSize(width,height,indexed)*stride;
 check(typeof pixels==='string'&&pixels.length===4*Math.ceil(size/3),'Wrong pixel count.');
 const data=atob(pixels),runs=[0,0,0,0],opacity=i=>data.charCodeAt(i+stride-1);
 const maxRun=blend?64:128,line=width*stride;
 check(data.length===size,'Wrong pixel count.');
 for(let i=0;i<size;){
  const alpha=opacity(i),limit=Math.min(i+maxRun*stride,i+line-i%line);
  check(alpha%(blend?85:255)===0,blend?'Use alpha 0, 85, 170 or 255.':'Use alpha 0 or 255.');
  let end=i+stride;
  while(end<limit&&opacity(end)===alpha)end+=stride;
  const flag=blend?alpha/85*64:(alpha?0:128);
  runs.push(flag|((end-i)/stride%maxRun));
  for(;i<end;i+=stride)if(alpha){
   if(indexed)runs.push(data.charCodeAt(i));
   else runs.push(data.charCodeAt(i+2),data.charCodeAt(i+1),data.charCodeAt(i));
  }
 }
 const bytes=Uint8Array.from(runs);
 view(bytes).setUint32(0,bytes.length,true);
 return bytes;
}

export function editToySprite(bytes,edits){
 const groups=scan(bytes);
 for(const edit of edits){
  const {sequence,frame,x,y,width,height}=edit;
  const group=groups.find(g=>g.sequence===sequence),item=group?.frames[frame];
  check(bounded(frame,0,1023)&&item&&!item.edited,'Unknown or repeated toy frame.');
  check(bounded(x,-1024,1024)&&bounded(y,-1024,1024),'Invalid toy frame bounds.');
  Object.assign(item,{x,y,width,height,edited:true,runs:encode(edit,item.encoding)});
 }
 const result=new Uint8Array(bytes.length),d=view(result),base=4+4*groups.length;
 const put=(at,n)=>d.setUint32(at,n,true);
 let pos=base,pixels=0;
 put(0,groups.length);
 for(const [i,{header,frames}] of groups.entries()){
  pixels+=frames.reduce((n,f)=>n+f.width*f.height,0);
  check(pixels<=pixelLimit,'Too many toy sprite pixels.');
  const records=pos+header.length,payload=records+24*frames.length+4;
  check(payload+frames.reduce((n,f)=>n+f.runs.length,0)<=bytes.length,'Frames exceed the original sprite capacity.');
  put(4+i*4,pos-base);
  result.set(header,pos);
  pos=payload;
  for(const {frame,x,y,width,height,record,runs} of frames){
   const r=records+frame*24;
   result.set(record,r);
   d.setInt16(r,x,true);d.setInt16(r+2,y,true);
   d.setUint16(r+8,height,true);d.setUint16(r+10,width,true);
   put(r+12,pos-payload);
   result.set(runs,pos);pos+=runs.length;
  }
  put(payload-4,(i===groups.length-1?bytes.length:pos)-payload);
 }
 bytes.set(result);
}
