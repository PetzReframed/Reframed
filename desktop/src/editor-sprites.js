// Toy appearances keep the installed SPR size. Repack whole scan lines inside
// that budget so a new silhouette can change the lengths of transparent runs.
const view=bytes=>new DataView(bytes.buffer,bytes.byteOffset,bytes.length);
function check(ok,message='Invalid toy sprite.'){if(!ok)throw Error(message);}
const bounded=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max;
const same=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);

// Only the two formats used by seed packets and their Case pictures.
// Validate even unselected frames, but expand at most one picture per read.
function scan(bytes,select){
 const d=view(bytes),u=i=>d.getUint32(i,true),count=u(0),base=4+4*count,groups=[];
 check(bounded(count,1,256)&&u(4)===0);
 let pixels=0,frameCount=0;
 for(let i=0;i<count;i++){
  const at=base+u(4+i*4),end=i+1===count?bytes.length:base+u(8+i*4);
  const length=bytes[at],header=at+length+2,records=header+8,total=u(header+4),bits=u(header);
  const payload=records+24*total+4;
  check(length&&bytes[header-1]===0&&end<=bytes.length&&payload<=end&&payload+u(payload-4)===end);
  frameCount+=total;
  check(frameCount<=4096&&bounded(total,1,1024)&&(bits===8||bits===32),'Unsupported toy sprite format.');
  const sequence=String.fromCharCode(...bytes.subarray(at+1,header-1)),indexed=bits===8;
  check(!groups.some(group=>group.sequence===sequence));
  const frames=[],mask=indexed?127:63;
  let start=payload;
  for(let frame=0;frame<total;frame++){
   const r=records+frame*24,width=d.getUint16(r+10,true),height=d.getUint16(r+8,true);
   const x=d.getInt16(r,true),y=d.getInt16(r+2,true),size=width*height;
   pixels+=size;
   check(u(r+20)===(indexed?1:3)&&bounded(width,1,256)&&bounded(height,1,256)&&pixels<=1024*1024,
    'Use indexed or RGBA toy frames up to 256 by 256.');
   const stop=start+u(start);
   check(payload+u(r+12)===start&&stop<=end&&bounded(x,-1024,1024)&&bounded(y,-1024,1024));
   const data=select?.(sequence,frame)?new Uint8Array(size*(indexed?2:4)):null;
   let written=0,visible=false;
   for(let pos=start+4;pos<stop;){
    const command=bytes[pos++],run=command&mask||mask+1;
    const alpha=indexed?(command&128?0:255):(command>>>6)*85;
    check(written+run<=size&&written%width+run<=width);
    if(alpha){
     visible=true;
     const next=pos+run*(indexed?1:3);
     check(next<=stop);
     if(data)for(let j=written;j<written+run;j++){
      if(indexed){data[j*2]=bytes[pos++];data[j*2+1]=255;}
      else{data.set([bytes[pos+2],bytes[pos+1],bytes[pos],alpha],4*j);pos+=3;}
     }
     pos=next;
    }
    written+=run;
   }
   check(written===size&&visible,'A frame must contain visible pixels.');
   frames.push({frame,x,y,width,height,data,record:bytes.subarray(r,r+24),runs:bytes.subarray(start,stop)});
   start=stop;
  }
  check(start===end||i===count-1&&bytes.subarray(start).every(v=>v===0));
  groups.push({sequence,indexed,frames,header:bytes.subarray(at,records)});
 }
 return groups;
}

// Recheck installed differences against the original directory. Only position,
// dimensions and the validated pixel streams and their offsets may change.
export function validateToySprite(original,candidate){
 const before=scan(original),after=scan(candidate);
 check(before.length===after.length);
 before.forEach((group,i)=>{
  check(same(group.header,after[i].header));
  group.frames.forEach(({record},j)=>{
   const other=after[i].frames[j].record;
   check(same(record.subarray(4,8),other.subarray(4,8))&&same(record.subarray(16),other.subarray(16)));
  });
 });
}

function base64(bytes){
 let s='';
 for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode(...bytes.subarray(i,i+8192));
 return btoa(s);
}
export function inspectToySprite(bytes,{resource,sequence,frame},palette,preview=false){
 check((sequence===undefined)===(frame===undefined),'Choose both sequence and frame.');
 const groups=scan(bytes,(s,f)=>s===sequence&&f===frame);
 if(sequence===undefined)return {resource,capacity:bytes.length,sequences:groups.map(({sequence,indexed,frames})=>({
  sequence,format:indexed?'indexAlpha':'rgba',frames:frames.map(({x,y,width,height,frame})=>({frame,x,y,width,height}))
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
 return {resource,sequence,frame,x,y,width,height,pixels:base64(data),
  format:group.indexed?'indexAlpha':'rgba',paletteBGRA:group.indexed?base64(palette):undefined};
}

function encode({width,height,pixels},indexed){
 const stride=indexed?2:4,size=width*height*stride;
 check(typeof pixels==='string'&&pixels.length===4*Math.ceil(size/3),'Wrong pixel count.');
 const data=atob(pixels),runs=[0,0,0,0],opacity=i=>data.charCodeAt(i+stride-1);
 const maxRun=indexed?128:64,line=width*stride;
 check(data.length===size,'Wrong pixel count.');
 for(let i=0;i<size;){
  const alpha=opacity(i),limit=Math.min(i+maxRun*stride,i+line-i%line);
  check(alpha%(indexed?255:85)===0,'Invalid pixel opacity.');
  let end=i+stride;
  while(end<limit&&opacity(end)===alpha)end+=stride;
  const flag=indexed?(alpha?0:128):alpha/85*64;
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
  check(bounded(x,-1024,1024)&&bounded(y,-1024,1024)&&bounded(width,1,256)&&bounded(height,1,256),'Invalid toy frame bounds.');
  Object.assign(item,{x,y,width,height,edited:true,runs:encode(edit,group.indexed)});
 }
 const result=new Uint8Array(bytes.length),d=view(result),base=4+4*groups.length;
 const put=(at,n)=>d.setUint32(at,n,true);
 let pos=base;
 put(0,groups.length);
 for(const [i,{header,frames}] of groups.entries()){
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
