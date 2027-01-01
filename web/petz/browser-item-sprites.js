// Toy appearances keep the installed SPR size. Repack whole scan lines inside
// that budget so a new silhouette can change the lengths of transparent runs.
const view=bytes=>new DataView(bytes.buffer,bytes.byteOffset,bytes.length);
function check(ok,message='Invalid toy sprite.'){if(!ok)throw Error(message);}
const bounded=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max;
const same=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);

const pixelLimit=8*1024*1024;
function frameSize(width,height,indexed){
 check(bounded(width,1,512)&&bounded(height,1,512),'Use toy frames up to 512 by 512.');
 const size=width*height;
 check(4*Math.ceil(size*(indexed?2:4)/3)<=900000,'Use at most 900000 base64 characters per toy frame.');
 return size;
}

// Native mode 2 uses the indexed run lengths but stores opaque BGR triples.
// A 32-bit sequence can mix these with mode 3's four opacity levels.
// Validate even unselected frames, but expand at most one picture per read.
function scan(bytes,select,filmstrip=false){
 const d=view(bytes),u=i=>d.getUint32(i,true),count=u(0),base=4+4*count,groups=[];
 check(bounded(count,1,256)&&u(4)===0);
 let pixels=0,frameCount=0,hasArtwork=false;
 for(let i=0;i<count;i++){
  const at=base+u(4+i*4),end=i+1===count?bytes.length:base+u(8+i*4);
  const length=bytes[at],header=at+length+2,records=header+8,total=u(header+4),bits=u(header);
  const payload=records+24*total+4;
  check(length&&bytes[header-1]===0&&end<=bytes.length&&payload<=end&&payload+u(payload-4)===end);
  frameCount+=total;
  check(frameCount<=4096&&bounded(total,1,1024)&&(bits===8||bits===32),'Unsupported toy sprite format.');
  const sequence=String.fromCharCode(...bytes.subarray(at+1,header-1)),indexed=bits===8;
  check(!groups.some(group=>group.sequence===sequence));
  const frames=[];
  let start=payload;
  for(let frame=0;frame<total;frame++){
   const r=records+frame*24,width=d.getUint16(r+10,true),height=d.getUint16(r+8,true);
   const x=d.getInt16(r,true),y=d.getInt16(r+2,true);
   const encoding=u(r+20),mask=encoding===3?63:127;
   check(bounded(x,-1024,1024)&&bounded(y,-1024,1024));
   if(filmstrip&&indexed&&encoding===5){
    check(width===0&&height===0&&payload+u(r+12)===start);
    frames.push({record:bytes.subarray(r,r+24)});
    continue;
   }
   const size=frameSize(width,height,indexed);
   check(indexed?encoding===1:encoding===2||encoding===3,'Unsupported toy frame encoding.');
   pixels+=size;
   check(pixels<=pixelLimit,'Too many toy sprite pixels.');
   const stop=start+u(start);
   check(payload+u(r+12)===start&&stop<=end);
   const data=select?.(sequence,frame)?new Uint8Array(size*(indexed?2:4)):null;
   let written=0,visible=false;
   for(let pos=start+4;pos<stop;){
    const command=bytes[pos++],run=command&mask||mask+1;
    const alpha=encoding===3?(command>>>6)*85:(command&128?0:255);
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
   check(written===size&&(visible||filmstrip&&indexed),'A frame must contain visible pixels.');
   hasArtwork||=visible;
   frames.push({frame,x,y,width,height,encoding,data,record:bytes.subarray(r,r+24),runs:bytes.subarray(start,stop)});
   start=stop;
  }
  check(start===end||i===count-1&&bytes.subarray(start).every(v=>v===0));
  groups.push({sequence,indexed,frames,header:bytes.subarray(at,records)});
 }
 check(!filmstrip||hasArtwork,'A filmstrip must contain visible pixels.');
 return groups;
}

// Converted FLH groups retain their own timing, including transparent frames.
// The Case indexes Away frames by shelf position, so keep those slots available.
export function validateToySprite(original,candidate,filmstrip=false){
 const before=scan(original,null,filmstrip),after=scan(candidate,null,filmstrip);
 check(before.length===after.length);
 before.forEach((group,i)=>{
  if(filmstrip){
   const edited=after[i];
   // Five indexed shelf frames are standard in Petz 4. Some Petz 5
   // previews use true color and add a sixth frame. An unterminated
   // 16-byte FLH group name in a stock SPR can carry a trailing control byte.
   const away=group.sequence==='AwayA';
   const sameGroup=group.sequence===edited.sequence||
    edited.sequence.length===16&&group.sequence.startsWith(edited.sequence)&&
    [...group.sequence.slice(16)].every(c=>c.charCodeAt(0)<32);
   check((group.indexed||away)&&edited.indexed&&sameGroup,'Expected the original filmstrip groups in order.');
   if(away)check(edited.frames.length>=Math.min(5,group.frames.length),'Missing Case frames.');
   let raw=0;
   for(const {record,width=0,height=0} of edited.frames){
    const d=view(record);
    check(d.getUint32(4,true)===0&&d.getUint32(16,true)===raw);
    raw+=width*height;
   }
   return;
  }
  // Direct SPR edits preserve the directory and per-frame metadata.
  check(same(group.header,after[i].header));
  group.frames.forEach(({record},j)=>{
   const {record:other}=after[i].frames[j];
   check(same(record.subarray(4,8),other.subarray(4,8))&&same(record.subarray(20),other.subarray(20)));
   check(view(other).getUint32(16,true)===view(record).getUint32(16,true));
  });
 });
}

export {view,check,bounded,pixelLimit,frameSize,scan,same};

export const maxFrames=4096,transparentIndex=253;

// FLH 101 records and FLM coverage follow server/petz/legacy_filmstrip.py.
// Aliases also need the same shape so one frame cannot edit another's padding.
export function readStrip(bytes,header,data,budget){
 const view=new DataView(bytes.buffer,bytes.byteOffset+header.offset,header.size);
 const u=i=>view.getUint32(i,true),w=i=>view.getUint16(i,true),s=i=>view.getInt16(i,true);
 check(header.size>=12&&u(0)===101&&w(10)===0,'Expected an FLH 101 header.');
 const count=w(4),maxWidth=w(6),maxHeight=w(8);
 budget.frames+=count;
 check(count&&budget.frames<=maxFrames&&header.size===12+count*40&&maxWidth&&maxHeight);
 const frames=[],blocks=new Map();
 for(let frame=0;frame<count;frame++){
  const at=12+frame*40,x=s(at),y=s(at+2),width=s(at+4)-x,height=s(at+6)-y;
  check(bounded(width,0,maxWidth)&&bounded(height,0,maxHeight),'Invalid filmstrip rectangle.');
  budget.pixels+=width*height;
  check(budget.pixels<=(budget.limit??64*1024*1024),'Too many filmstrip pixels.');
  const stride=(width+3)&~3,offset=u(at+36),size=stride*height;
  check(offset+size<=data.size,'Frame exceeds its FLM resource.');
  let name='';
  for(let i=at+16;i<at+32;i++){
   const c=view.getUint8(i);
   if(!c)break;
   check(c>=32&&c<=126,'Invalid filmstrip frame name.');
   name+=String.fromCharCode(c);
  }
  const record={frame,x,y,width,height,name,flags:u(at+32)};
  if(size){
   if(!blocks.has(offset))blocks.set(offset,{at:data.offset+offset,width,height,stride,shared:[]});
   const block=blocks.get(offset);
   check(width===block.width&&height===block.height,'Shared filmstrip frames have different dimensions.');
   block.shared.push(frame);
   record.block=block;
  }
  frames.push(record);
 }
 const ordered=[...blocks.values()].sort((a,b)=>a.at-b.at);
 let cursor=data.offset;
 for(const block of ordered){
  check(cursor===block.at,'Filmstrip pixels overlap or have gaps.');
  cursor+=block.stride*block.height;
 }
 check(cursor===data.offset+data.size,'Unclaimed filmstrip pixels.');
 return {resource:header.name,header,data,maxWidth,maxHeight,frames,blocks:ordered};
}

// The game reads the SPR derived by server/petz/legacy_filmstrip.py. Keep
// terminal and blank frames so the animation still uses its original timing.
export function spriteGroups(frames){
 const groups=[],names=new Set();
 let group;
 for(const frame of frames){
  const {name,width,height,flags}=frame;
  check(!(flags&~7)&&(width===0)===(height===0),'Invalid filmstrip playback flags or bounds.');
  if(!group){
   check(name&&!names.has(name.toLowerCase()),'Expected a distinct filmstrip group name.');
   names.add(name.toLowerCase());
   group={name,frames:[]};
   groups.push(group);
  }else check(!name,'Overlapping filmstrip groups.');
  group.frames.push(frame);
  if(flags&4)group=null;
 }
 check(!group,'Unterminated filmstrip group.');
 return groups;
}

// The sizing pass only counts runs. Each literal run uses one palette
// byte per visible pixel. Transparent runs have just the high-bit marker.
export function encodeSprite(bytes,groups,output){
 const view=output&&new DataView(output.buffer);
 const u=(i,n)=>view?.setUint32(i,n,true),w=(i,n)=>view?.setUint16(i,n,true);
 const base=4+groups.length*4;
 let pos=base;
 u(0,groups.length);
 for(const [i,{name,frames}] of groups.entries()){
  u(4+4*i,pos-base);
  if(output){
   output[pos]=name.length;
   for(let j=0;j<name.length;j++)output[pos+1+j]=name.charCodeAt(j);
  }
  pos+=name.length+2;
  u(pos,8);u(pos+4,frames.length);
  const records=pos+8,payload=records+24*frames.length+4;
  pos=payload;
  let raw=0;
  for(const [j,{x,y,width,height,block}] of frames.entries()){
   const record=records+24*j;
   w(record,x);w(record+2,y);w(record+8,height);w(record+10,width);
   u(record+12,pos-payload);u(record+16,raw);u(record+20,block?1:5);
   if(!block)continue;
   raw+=width*height;
   const start=pos;
   pos+=4;
   for(let row=height-1;row>=0;row--){
    const at=block.at+row*block.stride,end=at+width;
    for(let a=at;a<end;){
     const clear=bytes[a]===transparentIndex,limit=Math.min(a+128,end);
     let b=a+1;
     while(b<limit&&(bytes[b]===transparentIndex)===clear)b++;
     if(output)output[pos]=((b-a)&127)|(clear?128:0);
     pos++;
     if(!clear){
      if(output)output.set(bytes.subarray(a,b),pos);
      pos+=b-a;
     }
     a=b;
    }
   }
   u(start,pos-start);
  }
  u(payload-4,pos-payload);
 }
 return pos;
}

// File Manager installs a new byte stream. Unlike an in-place editor
// export its compressed size can change when visible pixels move.
export function filmstripSprite(original,header,pixels){
 const {frames}=readStrip(header,{offset:0,size:header.length},{offset:0,size:pixels.length},
  {frames:0,pixels:0,limit:pixelLimit});
 const groups=spriteGroups(frames),size=encodeSprite(pixels,groups);
 check(size<=4*1024*1024,'Converted filmstrip exceeds the byte limit.');
 const sprite=new Uint8Array(size);
 encodeSprite(pixels,groups,sprite);
 validateToySprite(original,sprite,true);
 return sprite;
}
