import {readItemModule} from '../../web/petz/custom-breed-file.js';

const maxFrames=4096,maxPixels=64*1024*1024,maxBase64=900000,transparentIndex=253;
const frame={type:'integer',minimum:0,maximum:maxFrames-1},index={type:'integer',minimum:0,maximum:255};
const selector={kind:{type:'string',enum:['toy','clothes'],default:'toy'},templateId:{type:'string'},
 assetId:{type:'string',pattern:'^draft-[0-9]+$'},resource:{type:'string',minLength:1,maxLength:255},frame};
const schema=(properties,required)=>({type:'object',properties,required,additionalProperties:false});
export const filmstripTools=[
 {name:'inspect_filmstrip',description:'Inspect a toy or clothes filmstrip by assetId or by installed templateId with kind. List filmstrips, select a resource to page through 64 frame records with start, or also select an absolute zero-based frame to read its top-down base64 palette indices and paletteBGRA. Index 253 is transparent. Frames sharing pixels change together.',
  inputSchema:schema({...selector,start:frame},[])},
 {name:'edit_filmstrip',description:'Stage a toy or clothes filmstrip revision by assetId or installed templateId with kind. Supply colors to remap indices across one resource or one frame, or pixels to replace one frame with top-down base64 indices of the same dimensions. Index 253 is transparent. Any sharedFrames use the same pixels. For installed templates preserve the compressed sprite size by keeping transparent pixels in place.',
  inputSchema:schema({...selector,colors:{type:'array',minItems:1,maxItems:256,items:schema({from:index,to:index},['from','to'])},
   pixels:{type:'string',minLength:4,maxLength:maxBase64}},['resource'])}
];

function check(value,message='Invalid filmstrip.'){if(!value)throw Error(message);}
const bounded=(n,last)=>Number.isInteger(n)&&n>=0&&n<=last;
const overlaps=(a,b)=>a.size&&b.size&&a.offset<b.offset+b.size&&b.offset<a.offset+a.size;
function base64(bytes){
 let text='';
 for(let i=0;i<bytes.length;i+=8192)text+=String.fromCharCode(...bytes.subarray(i,i+8192));
 return btoa(text);
}

// FLH 101 records and FLM coverage follow server/petz/legacy_filmstrip.py.
// Aliases also need the same shape so one frame cannot edit another's padding.
function readStrip(bytes,header,data,budget){
 const view=new DataView(bytes.buffer,bytes.byteOffset+header.offset,header.size);
 const u=i=>view.getUint32(i,true),w=i=>view.getUint16(i,true),s=i=>view.getInt16(i,true);
 check(header.size>=12&&u(0)===101&&w(10)===0,'Expected an FLH 101 header.');
 const count=w(4),maxWidth=w(6),maxHeight=w(8);
 budget.frames+=count;
 check(count&&budget.frames<=maxFrames&&header.size===12+count*40&&maxWidth&&maxHeight);
 const frames=[],blocks=new Map();
 for(let frame=0;frame<count;frame++){
  const at=12+frame*40,x=s(at),y=s(at+2),width=s(at+4)-x,height=s(at+6)-y;
  check(bounded(width,maxWidth)&&bounded(height,maxHeight),'Invalid filmstrip rectangle.');
  budget.pixels+=width*height;
  check(budget.pixels<=maxPixels,'Too many filmstrip pixels.');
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

function strips(asset,optional=false){
 check(asset?.kind==='toy'||asset?.kind==='clothes','Choose a toy or clothes template.');
 const {bytes}=asset,{sections,resources}=readItemModule(bytes);
 const pairs=new Map(),budget={frames:0,pixels:0};
 for(const row of resources){
  const {type,name,offset,size}=row;
  if(type!=='FLH'&&type!=='FLM')continue;
  const section=sections.find(s=>s.name==='.rsrc'&&!(s.flags&0x20000000)&&offset>=s.offset&&offset+size<=s.offset+s.rawSize);
  check(section&&!sections.some(s=>s!==section&&overlaps(row,{offset:s.offset,size:s.rawSize}))&&
   !resources.some(r=>r!==row&&overlaps(row,r)),'Invalid filmstrip resource range.');
  if(!pairs.has(name))pairs.set(name,{});
  const pair=pairs.get(name);
  check(!pair[type],'Duplicate filmstrip resource.');
  pair[type]=row;
 }
 check(optional||pairs.size,asset.petz4?'No filmstrips found. Use inspect_asset for clothing definitions.':
  'No filmstrips found. Use inspect_toy_sprites for SPR pictures.');
 return [...pairs.values()].map(({FLH,FLM})=>{
  check(FLH&&FLM&&FLH.language===FLM.language,'Missing matching FLH and FLM resources.');
  return readStrip(bytes,FLH,FLM,budget);
 });
}

function select(all,resource){
 const strip=all.find(row=>row.resource===resource);
 check(strip,'Choose a listed filmstrip resource.');
 return strip;
}
function getFrame(frames,frame){
 check(bounded(frame,frames.length-1),'Choose a listed filmstrip frame.');
 return frames[frame];
}
function describe({block,...info}){
 return {...info,sharedFrames:block?block.shared.filter(id=>id!==info.frame):[]};
}
function readPixels(bytes,{block,width,height}){
 const indices=new Uint8Array(width*height);
 if(block)for(let y=0;y<height;y++){
  const at=block.at+(height-1-y)*block.stride;
  indices.set(bytes.subarray(at,at+width),y*width);
 }
 return indices;
}
export function inspectFilmstrip(asset,{resource,frame,start},palette){
 const all=strips(asset);
 if(resource===undefined){
  check(start===undefined&&frame===undefined,'Choose a filmstrip resource first.');
  return {transparentIndex,resources:all.map(({resource,maxWidth,maxHeight,frames})=>({resource,maxWidth,maxHeight,frames:frames.length}))};
 }
 const strip=select(all,resource),total=strip.frames.length;
 if(frame===undefined){
  start??=0;
  check(bounded(start,total-1),'Choose a starting frame in this resource.');
  return {resource,transparentIndex,total,start,frames:strip.frames.slice(start,start+64).map(describe)};
 }
 check(start===undefined&&palette?.length===1024,'Choose one frame with the game palette and omit start.');
 const item=getFrame(strip.frames,frame);
 check(4*Math.ceil(item.width*item.height/3)<=maxBase64,'Use a smaller frame for pixel transfer.');
 return {resource,...describe(item),transparentIndex,format:'indices',pixels:base64(readPixels(asset.bytes,item)),paletteBGRA:base64(palette)};
}

export function renderFilmstrip(asset,{resource,frame=0},palette){
 const all=strips(asset);
 const frames=resource===undefined?all.flatMap(strip=>strip.frames):select(all,resource).frames;
 const item=getFrame(frames,frame),{width,height}=item;
 check(item.block&&width<=1024&&height<=1024,'Choose a nonempty frame up to 1024 by 1024.');
 check(palette?.length===1024,'This preview needs the game palette.');
 const rgba=new Uint8ClampedArray(4*width*height);
 readPixels(asset.bytes,item).forEach((index,i)=>{
  if(index===transparentIndex)return;
  const p=i*4,c=index*4;
  rgba[p]=palette[c+2];rgba[p+1]=palette[c+1];rgba[p+2]=palette[c];rgba[p+3]=255;
 });
 return {width,height,rgba,frame,frames:frames.length,source:'sprite'};
}

export function editFilmstrip(asset,{resource,frame,colors,pixels}){
 const strip=select(strips(asset),resource);
 const blocks=frame===undefined?strip.blocks:[getFrame(strip.frames,frame).block];
 check(blocks.length&&blocks[0],'Choose a frame with pixels.');
 check((colors===undefined)!==(pixels===undefined),'Supply either colors or pixels.');
 const bytes=new Uint8Array(asset.bytes);
 if(pixels!==undefined){
  const {width,height,stride,at}=blocks[0];
  check(frame!==undefined&&typeof pixels==='string'&&pixels.length<=maxBase64&&pixels.length===4*Math.ceil(width*height/3)&&
   /^[A-Za-z0-9+/]+={0,2}$/.test(pixels),'Supply base64 indices for one complete frame.');
  const data=atob(pixels);
  check(data.length===width*height,'Wrong filmstrip pixel count.');
  for(let y=0;y<height;y++){
   const row=at+(height-1-y)*stride;
   for(let x=0;x<width;x++)bytes[row+x]=data.charCodeAt(y*width+x);
  }
 }else{
  check(Array.isArray(colors)&&colors.length&&colors.length<=256,'Supply up to 256 color mappings.');
  const map=new Map();
  for(const {from,to} of colors){
   check(bounded(from,255)&&bounded(to,255)&&!map.has(from),'Use distinct palette indices from 0 to 255.');
   map.set(from,to);
  }
  remapBlocks(bytes,blocks,map,false);
 }
 return bytes;
}

function remapBlocks(bytes,blocks,map,keepMask){
 for(const {width,height,stride,at} of blocks)for(let y=0;y<height;y++){
  const row=at+y*stride;
  for(let i=row;i<row+width;i++){
   const from=bytes[i];
   if(keepMask&&from===transparentIndex)continue;
   const to=map.get(from);
   if(to===undefined)continue;
   check(bounded(to,255)&&(!keepMask||to!==transparentIndex),'Choose a visible filmstrip color other than 253.');
   bytes[i]=to;
  }
 }
}

// Generic palette swaps only touch visible colors, as with SPR literal runs.
// edit_filmstrip can also change the mask of an individual resource.
export function remapFilmstrips(asset,map){
 for(const {blocks} of strips(asset,true))remapBlocks(asset.bytes,blocks,map,true);
}

// Replay only rows permitted by the verified source. This includes neither
// FLH metadata nor FLM padding, even if the candidate has different records.
export function validateFilmstripEdit(source,edited){
 const bytes=edited?.bytes;
 check(source.petz4===true&&bytes instanceof Uint8Array&&bytes.length===source.bytes.length&&edited.kind===source.kind&&
  edited.name===source.name&&edited.petz4===true,'Keep the original Petz 4 module.');
 const replay=new Uint8Array(source.bytes);
 for(const {blocks} of strips(source))copyPixels(blocks,bytes,replay);
 check(replay.every((v,i)=>v===bytes[i]),'Only active filmstrip pixels may change.');
 check(replay.some((v,i)=>v!==source.bytes[i]),'No filmstrip pixels changed.');
}

function copyPixels(blocks,bytes,replay){
 for(const {width,height,stride,at} of blocks)for(let y=0;y<height;y++){
  const row=at+y*stride;
  replay.set(bytes.subarray(row,row+width),row);
 }
}

// The game reads the SPR derived by server/petz/legacy_filmstrip.py. Keep
// terminal and blank frames so the animation still uses its original timing.
function spriteGroups(frames){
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
function encodeSprite(bytes,groups,output){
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

// clean starts as a copy of the verified installed module. The caller
// checks the final full-file replay after processing other resource types.
export function replayFilmstrips({kind,bytes},clean){
 check(bytes instanceof Uint8Array&&bytes.length===clean.length,'Keep the original module size.');
 const result=[];
 let total=0;
 for(const {header,data,frames,blocks} of strips({kind,bytes:clean},true)){
  const unchanged=({offset,size})=>clean.subarray(offset,offset+size).every((v,i)=>v===bytes[offset+i]);
  check(unchanged(header),'Keep the original filmstrip header.');
  if(unchanged(data))continue;
  const groups=spriteGroups(frames),size=encodeSprite(clean,groups);
  total+=size;
  check(total<=64*1024*1024,'Converted sprites exceed the byte limit.');
  copyPixels(blocks,bytes,clean);
  check(unchanged(data),'Keep the original filmstrip padding.');
  check(encodeSprite(clean,groups)===size,'Keep the original compressed sprite size. Preserve the transparent pixels.');
  const sprite=new Uint8Array(size);
  encodeSprite(clean,groups,sprite);
  result.push({type:'SPR',name:header.name,language:header.language,bytes:sprite});
 }
 return result;
}
