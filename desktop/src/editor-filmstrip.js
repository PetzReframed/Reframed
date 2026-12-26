import {readItemModule} from '../../web/petz/custom-breed-file.js';
import {maxFrames,transparentIndex,readStrip,spriteGroups,encodeSprite,validateToySprite} from '../../web/petz/browser-item-sprites.js';

const maxBase64=900000;
const frame={type:'integer',minimum:0,maximum:maxFrames-1},index={type:'integer',minimum:0,maximum:255};
const coordinate={type:'integer',minimum:-1024,maximum:1024};
const dimension={type:'integer',minimum:1,maximum:512};
const selector={kind:{type:'string',enum:['toy','clothes'],default:'toy'},templateId:{type:'string'},
 assetId:{type:'string',pattern:'^draft-[0-9]+$'},resource:{type:'string',minLength:1,maxLength:255},frame};
const schema=(properties,required)=>({type:'object',properties,required,additionalProperties:false});
const frameEdit=schema({
 resource:{type:'string',minLength:1,maxLength:255},frame,
 x:coordinate,y:coordinate,width:dimension,height:dimension,
 pixels:{type:'string',minLength:4,maxLength:maxBase64}
},['frame','pixels']);
export const filmstripTools=[
 {name:'inspect_filmstrip',description:'Inspect a toy or clothes filmstrip by assetId or by installed templateId with kind. Read-only preview drafts are also readable by assetId. List filmstrips, select a resource to page through 64 frame records with start, or also select an absolute zero-based frame to read its top-down base64 palette indices and paletteBGRA. Index 253 is transparent. Frames sharing pixels change together.',
  inputSchema:schema({...selector,start:frame},[])},
 {name:'edit_filmstrip',description:'Stage a new standalone toy or clothes filmstrip copy by assetId or installed templateId with kind. Always creates a new item rather than replacing an existing game item. Optionally set itemName (file stem) and an unused itemId. Supply colors to remap indices across one resource or one frame, pixels (and optional x,y,width,height on Petz 4 templates) to replace one frame with top-down base64 indices, or frames to replace up to 512 frames across one or more filmstrip resources in one call. Index 253 is transparent. Any unedited sharedFrames keep sharing pixels unless resized. For installed Petz 5 templates keep the original frame bounds and compressed sprite size.',
  inputSchema:schema({...selector,itemName:{type:'string',minLength:1,maxLength:128},itemId:{type:'integer',minimum:1,maximum:65534},
   x:coordinate,y:coordinate,width:dimension,height:dimension,
   colors:{type:'array',minItems:1,maxItems:256,items:schema({from:index,to:index},['from','to'])},
   pixels:{type:'string',minLength:4,maxLength:maxBase64},
   frames:{type:'array',minItems:1,maxItems:512,items:frameEdit}},[])}
];

function check(value,message='Invalid filmstrip.'){if(!value)throw Error(message);}
const bounded=(n,last)=>Number.isInteger(n)&&n>=0&&n<=last;
const overlaps=(a,b)=>a.size&&b.size&&a.offset<b.offset+b.size&&b.offset<a.offset+a.size;
function base64(bytes){
 let text='';
 for(let i=0;i<bytes.length;i+=8192)text+=String.fromCharCode(...bytes.subarray(i,i+8192));
 return btoa(text);
}

function strips(asset,optional=false){
 check(asset?.kind==='toy'||asset?.kind==='clothes','Choose a toy or clothes template.');
 const {bytes}=asset,{sections,resources}=readItemModule(bytes);
 const pairs=new Map(),budget={frames:0,pixels:0};
 for(const row of resources){
  const {type,name,offset,size}=row;
  if(type!=='FLH'&&type!=='FLM')continue;
  const section=sections.find(s=>(asset.previewOnly||s.name==='.rsrc')&&!(s.flags&0x20000000)&&offset>=s.offset&&offset+size<=s.offset+s.rawSize);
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
 let index=frame,item=getFrame(frames,index);
 if(resource===undefined&&frame===0&&!item.block){
  const first=frames.findIndex(f=>f.block&&f.width<=1024&&f.height<=1024);
  if(first>=0){index=first;item=frames[first];}
 }
 const {width,height}=item;
 check(item.block&&width<=1024&&height<=1024,'Choose a nonempty frame up to 1024 by 1024.');
 check(palette?.length===1024,'This preview needs the game palette.');
 const rgba=new Uint8ClampedArray(4*width*height);
 readPixels(asset.bytes,item).forEach((colorIndex,i)=>{
  if(colorIndex===transparentIndex)return;
  const p=i*4,c=colorIndex*4;
  rgba[p]=palette[c+2];rgba[p+1]=palette[c+1];rgba[p+2]=palette[c];rgba[p+3]=255;
 });
 return {width,height,rgba,frame:index,frames:frames.length,source:'sprite'};
}

function decodeIndexPixels(pixels,width,height){
 check(typeof pixels==='string'&&pixels.length<=maxBase64&&pixels.length===4*Math.ceil(width*height/3)&&
  /^[A-Za-z0-9+/]+={0,2}$/.test(pixels),'Supply base64 indices for one complete frame.');
 const data=atob(pixels);
 check(data.length===width*height,'Wrong filmstrip pixel count.');
 const out=new Uint8Array(width*height);
 for(let i=0;i<out.length;i++)out[i]=data.charCodeAt(i);
 return out;
}

function parseColorMap(colors){
 check(Array.isArray(colors)&&colors.length&&colors.length<=256,'Supply up to 256 color mappings.');
 const map=new Map();
 for(const {from,to} of colors){
  check(bounded(from,255)&&bounded(to,255)&&!map.has(from),'Use distinct palette indices from 0 to 255.');
  map.set(from,to);
 }
 return map;
}

const frameEditKeys=new Set(['resource','frame','x','y','width','height','pixels']);
function checkFrameEntry(entry){
 check(entry&&typeof entry==='object'&&!Array.isArray(entry)&&Object.keys(entry).every(k=>frameEditKeys.has(k)),'Invalid filmstrip frame entry.');
}

export function editFilmstrip(asset,{resource,frame,colors,pixels,x,y,width,height,frames}){
 const all=strips(asset),bytes=new Uint8Array(asset.bytes);
 if(frames!==undefined){
  check(colors===undefined&&pixels===undefined&&frame===undefined&&x===undefined&&y===undefined&&width===undefined&&height===undefined,
   'Put frame coordinates and pixels inside frames.');
  check(Array.isArray(frames)&&frames.length&&frames.length<=512,'Supply 1 to 512 filmstrip frames.');
  let totalChars=0;
  const seen=new Set();
  for(const entry of frames){
   checkFrameEntry(entry);
   const resName=entry.resource??resource;
   check(typeof resName==='string'&&resName.length,'Choose a filmstrip resource for each frame.');
   const strip=select(all,resName),item=getFrame(strip.frames,entry.frame);
   const key=strip.resource.toUpperCase()+':'+item.frame;
   check(!seen.has(key),'Supply each filmstrip frame at most once.');
   seen.add(key);
   check(item.block,'Choose a frame with pixels.');
   check((entry.x??item.x)===item.x&&(entry.y??item.y)===item.y&&(entry.width??item.width)===item.width&&(entry.height??item.height)===item.height,
    'Keep the installed filmstrip frame bounds.');
   totalChars+=entry.pixels?.length??0;
   check(totalChars<=maxBase64,'Use at most 900000 base64 characters per filmstrip edit.');
   const data=decodeIndexPixels(entry.pixels,item.width,item.height);
   const {stride,at}=item.block;
   for(let row=0;row<item.height;row++)bytes.set(data.subarray(row*item.width,(row+1)*item.width),at+(item.height-1-row)*stride);
  }
  return bytes;
 }
 check(typeof resource==='string'&&resource.length,'Choose a filmstrip resource.');
 const strip=select(all,resource);
 const target=frame===undefined?null:getFrame(strip.frames,frame);
 const blocks=frame===undefined?strip.blocks:[target.block];
 check(blocks.length&&blocks[0],'Choose a frame with pixels.');
 check((colors===undefined)!==(pixels===undefined),'Supply either colors or pixels.');
 if(pixels!==undefined){
  check(frame!==undefined,'Choose a filmstrip frame.');
  check((x??target.x)===target.x&&(y??target.y)===target.y&&(width??target.width)===target.width&&(height??target.height)===target.height,
   'Keep the installed filmstrip frame bounds.');
  const {width:w,height:h,stride,at}=blocks[0];
  const data=decodeIndexPixels(pixels,w,h);
  for(let row=0;row<h;row++)bytes.set(data.subarray(row*w,(row+1)*w),at+(h-1-row)*stride);
 }else{
  check(x===undefined&&y===undefined&&width===undefined&&height===undefined,'Frame bounds apply to pixel edits only.');
  remapBlocks(bytes,blocks,parseColorMap(colors),false);
 }
 return bytes;
}

const sameBytes=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);

export function packLegacyFilmstrip(originalHeader,frames){
 const origView=new DataView(originalHeader.buffer,originalHeader.byteOffset,originalHeader.byteLength);
 check(originalHeader.byteLength>=12&&origView.getUint32(0,true)===101&&origView.getUint16(10,true)===0,'Expected an FLH 101 header.');
 const count=origView.getUint16(4,true);
 check(count>=1&&originalHeader.byteLength===12+count*40&&frames.length===count,'Keep the original filmstrip frame count.');
 let maxWidth=1,maxHeight=1,flmSize=0,hasVisible=false,totalPixels=0;
 const buckets=new Map(),blocks=[],offsets=new Int32Array(count);
 for(let i=0;i<count;i++){
  const {x,y,width,height,topDown}=frames[i];
  check(Number.isInteger(x)&&x>=-1024&&x<=1024&&Number.isInteger(y)&&y>=-1024&&y<=1024,'Use filmstrip offsets from -1024 to 1024.');
  if(width===0&&height===0){
   offsets[i]=-1;
   continue;
  }
  check(Number.isInteger(width)&&width>=1&&width<=512&&Number.isInteger(height)&&height>=1&&height<=512,
   'Use filmstrip frames from 1 by 1 to 512 by 512.');
  check(topDown instanceof Uint8Array&&topDown.length===width*height,'Wrong filmstrip pixel count.');
  totalPixels+=width*height;
  check(totalPixels<=8*1024*1024,'Too many filmstrip pixels.');
  if(width>maxWidth)maxWidth=width;
  if(height>maxHeight)maxHeight=height;
  if(!hasVisible)hasVisible=topDown.some(v=>v!==transparentIndex);
  const stride=(width+3)&~3,block=new Uint8Array(stride*height);
  for(let row=0;row<height;row++){
   block.set(topDown.subarray(row*width,(row+1)*width),(height-1-row)*stride);
  }
  const key=width*1024+height;
  let list=buckets.get(key);
  if(!list){list=[];buckets.set(key,list);}
  const existing=list.find(entry=>sameBytes(entry.bytes,block));
  if(existing){
   offsets[i]=existing.offset;
  }else{
   const entry={offset:flmSize,bytes:block};
   list.push(entry);
   blocks.push(block);
   offsets[i]=flmSize;
   flmSize+=block.length;
   check(flmSize<=16*1024*1024,'Converted filmstrips exceed the byte limit.');
  }
 }
 check(hasVisible,'A filmstrip must contain visible pixels.');
 const flm=new Uint8Array(flmSize);
 let cursor=0;
 for(const block of blocks){flm.set(block,cursor);cursor+=block.length;}
 const flh=new Uint8Array(originalHeader);
 const flhView=new DataView(flh.buffer);
 flhView.setUint16(6,maxWidth,true);
 flhView.setUint16(8,maxHeight,true);
 for(let i=0;i<count;i++){
  const at=12+i*40,{x,y,width,height}=frames[i];
  flhView.setInt16(at,x,true);
  flhView.setInt16(at+2,y,true);
  flhView.setInt16(at+4,x+width,true);
  flhView.setInt16(at+6,y+height,true);
  flhView.setUint32(at+36,offsets[i]<0?flmSize:offsets[i],true);
 }
 const parsed=readStrip(flh,{offset:0,size:flh.length,name:'FLH'},{offset:0,size:flm.length},{frames:0,pixels:0,limit:8*1024*1024});
 spriteGroups(parsed.frames);
 return {flh,flm};
}

function stripFrames(bytes,strip){
 return strip.frames.map(item=>({
  x:item.x,y:item.y,width:item.width,height:item.height,
  topDown:item.block?readPixels(bytes,item):null,sharedGroup:item.block??null
 }));
}

function stripToSprite(flh,flm){
 const parsed=readStrip(flh,{offset:0,size:flh.length,name:'FLH'},{offset:0,size:flm.length},{frames:0,pixels:0});
 const groups=spriteGroups(parsed.frames);
 const out=new Uint8Array(encodeSprite(flm,groups));
 encodeSprite(flm,groups,out);
 return out;
}

export function canonicalizeLegacyStrip(origFlh,origFlm,candFlh,candFlm){
 const origParsed=readStrip(origFlh,{offset:0,size:origFlh.length,name:'FLH'},{offset:0,size:origFlm.length},{frames:0,pixels:0});
 const candParsed=readStrip(candFlh,{offset:0,size:candFlh.length,name:'FLH'},{offset:0,size:candFlm.length},{frames:0,pixels:0,limit:8*1024*1024});
 check(origParsed.frames.length===candParsed.frames.length,'Keep the original filmstrip frame count.');
 for(let i=0;i<origParsed.frames.length;i++){
  const a=origFlh.subarray(12+i*40+8,12+i*40+36),b=candFlh.subarray(12+i*40+8,12+i*40+36);
  check(sameBytes(a,b),'Keep the original filmstrip sequence names and flags.');
 }
 const origFrames=stripFrames(origFlm,origParsed),candFrames=stripFrames(candFlm,candParsed);
 const activeUnchanged=origFrames.every((a,i)=>{
  const b=candFrames[i];
  return a.x===b.x&&a.y===b.y&&a.width===b.width&&a.height===b.height&&
   (a.topDown===null?b.topDown===null:b.topDown!==null&&sameBytes(a.topDown,b.topDown));
 });
 if(activeUnchanged)return {flh:origFlh,flm:origFlm,changed:false};
 const origSpr=stripToSprite(origFlh,origFlm),candSpr=stripToSprite(candFlh,candFlm);
 validateToySprite(origSpr,candSpr,true);
 const packed=packLegacyFilmstrip(origFlh,candFrames);
 return {...packed,changed:true};
}

export function editLegacyFilmstrips(asset,originalBytes,origKeyUpper,curKeyUpper,args){
 const all=strips(asset),origAll=strips({kind:asset.kind,petz4:true,bytes:originalBytes});
 const toOrigName=name=>{
  const upper=name.toUpperCase();
  if(curKeyUpper&&origKeyUpper){
   if(upper===curKeyUpper)return origKeyUpper;
   if(upper===curKeyUpper+'_AWAY')return origKeyUpper+'_AWAY';
  }
  return upper;
 };
 const framesByOrig=new Map();
 for(const strip of all){
  const origName=toOrigName(strip.resource);
  const origStrip=origAll.find(s=>s.resource.toUpperCase()===origName);
  check(origStrip,'Unknown Petz 4 filmstrip resource '+strip.resource+'.');
  framesByOrig.set(origName,{strip,origStrip,frames:stripFrames(asset.bytes,strip),touched:false});
 }
 const {resource,frame,colors,pixels,x,y,width,height,frames}=args;
 const modes=(colors!==undefined?1:0)+(pixels!==undefined?1:0)+(frames!==undefined?1:0);
 check(modes===1,'Supply colors, pixels or frames.');
 if(colors!==undefined){
  check(x===undefined&&y===undefined&&width===undefined&&height===undefined,'Frame bounds apply to pixel edits only.');
  check(typeof resource==='string'&&resource.length,'Choose a filmstrip resource.');
  const strip=select(all,resource),entry=framesByOrig.get(toOrigName(strip.resource));
  const map=parseColorMap(colors);
  const targets=frame===undefined?entry.frames:(()=>{
   const chosen=getFrame(entry.frames,frame);
   check(chosen.topDown,'Choose a frame with pixels.');
   return chosen.sharedGroup?entry.frames.filter(f=>f.sharedGroup===chosen.sharedGroup):[chosen];
  })();
  check(targets.some(f=>f.topDown),'Choose a frame with pixels.');
  for(const item of targets)if(item.topDown){
   const next=new Uint8Array(item.topDown);
   for(let i=0;i<next.length;i++){
    const to=map.get(next[i]);
    if(to!==undefined)next[i]=to;
   }
   item.topDown=next;
  }
  entry.touched=true;
 }else{
  const list=frames!==undefined?frames:(()=>{
   check(typeof resource==='string'&&resource.length&&frame!==undefined,'Choose a filmstrip resource and frame.');
   return [{resource,frame,x,y,width,height,pixels}];
  })();
  if(frames!==undefined){
   check(frame===undefined&&x===undefined&&y===undefined&&width===undefined&&height===undefined,'Put frame coordinates and pixels inside frames.');
   check(Array.isArray(list)&&list.length&&list.length<=512,'Supply 1 to 512 filmstrip frames.');
  }
  let totalChars=0;
  const seen=new Set(),propagateShared=frames===undefined&&x===undefined&&y===undefined&&width===undefined&&height===undefined;
  for(const edit of list){
   if(frames!==undefined)checkFrameEntry(edit);
   const resName=edit?.resource??resource;
   check(typeof resName==='string'&&resName.length,'Choose a filmstrip resource for each frame.');
   const strip=select(all,resName),origName=toOrigName(strip.resource),entry=framesByOrig.get(origName);
   const key=origName+':'+edit.frame;
   check(!seen.has(key),'Supply each filmstrip frame at most once.');
   seen.add(key);
   const target=getFrame(entry.frames,edit.frame);
   if(edit.width===undefined&&edit.height===undefined)check(target.width>0&&target.height>0,'Supply width and height to replace a blank frame.');
   const w=edit.width??target.width,h=edit.height??target.height;
   const nx=edit.x??target.x,ny=edit.y??target.y;
   check(Number.isInteger(w)&&w>=1&&w<=512&&Number.isInteger(h)&&h>=1&&h<=512,'Use filmstrip frames from 1 by 1 to 512 by 512.');
   check(Number.isInteger(nx)&&nx>=-1024&&nx<=1024&&Number.isInteger(ny)&&ny>=-1024&&ny<=1024,'Use filmstrip offsets from -1024 to 1024.');
   totalChars+=edit.pixels?.length??0;
   check(totalChars<=maxBase64,'Use at most 900000 base64 characters per filmstrip edit.');
   const decoded=decodeIndexPixels(edit.pixels,w,h);
   if(propagateShared&&target.sharedGroup){
    for(const shared of entry.frames)if(shared.sharedGroup===target.sharedGroup)shared.topDown=decoded;
   }else{
    target.x=nx;target.y=ny;target.width=w;target.height=h;target.topDown=decoded;target.sharedGroup=null;
   }
   entry.touched=true;
  }
 }
 const out=new Map();
 let anyChangedFromCurrent=false;
 for(const [origName,{strip,origStrip,frames:updated,touched}] of framesByOrig){
  const origFlh=originalBytes.subarray(origStrip.header.offset,origStrip.header.offset+origStrip.header.size);
  const origFlm=originalBytes.subarray(origStrip.data.offset,origStrip.data.offset+origStrip.data.size);
  const curFlh=asset.bytes.subarray(strip.header.offset,strip.header.offset+strip.header.size);
  const curFlm=asset.bytes.subarray(strip.data.offset,strip.data.offset+strip.data.size);
  if(!touched){
   out.set(origName,canonicalizeLegacyStrip(origFlh,origFlm,curFlh,curFlm));
   continue;
  }
  const before=stripFrames(asset.bytes,strip);
  const changedNow=updated.some((b,i)=>{
   const a=before[i];
   return a.x!==b.x||a.y!==b.y||a.width!==b.width||a.height!==b.height||
    (a.topDown===null?b.topDown!==null:b.topDown===null||!sameBytes(a.topDown,b.topDown));
  });
  if(changedNow)anyChangedFromCurrent=true;
  const packed=packLegacyFilmstrip(origFlh,updated);
  out.set(origName,canonicalizeLegacyStrip(origFlh,origFlm,packed.flh,packed.flm));
 }
 check(anyChangedFromCurrent,'No filmstrip pixels changed.');
 return out;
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
