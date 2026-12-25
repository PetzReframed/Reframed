import {readItemModule} from '../../web/petz/custom-breed-file.js';
import {maxFrames,transparentIndex,readStrip,spriteGroups,encodeSprite} from '../../web/petz/browser-item-sprites.js';

const maxBase64=900000;
const frame={type:'integer',minimum:0,maximum:maxFrames-1},index={type:'integer',minimum:0,maximum:255};
const selector={kind:{type:'string',enum:['toy','clothes'],default:'toy'},templateId:{type:'string'},
 assetId:{type:'string',pattern:'^draft-[0-9]+$'},resource:{type:'string',minLength:1,maxLength:255},frame};
const schema=(properties,required)=>({type:'object',properties,required,additionalProperties:false});
export const filmstripTools=[
 {name:'inspect_filmstrip',description:'Inspect a toy or clothes filmstrip by assetId or by installed templateId with kind. List filmstrips, select a resource to page through 64 frame records with start, or also select an absolute zero-based frame to read its top-down base64 palette indices and paletteBGRA. Index 253 is transparent. Frames sharing pixels change together.',
  inputSchema:schema({...selector,start:frame},[])},
 {name:'edit_filmstrip',description:'Stage a new toy or clothes filmstrip copy by assetId or installed templateId with kind. Always creates a new item rather than replacing an existing game item. Optionally set itemName (file stem) and an unused itemId. Supply colors to remap indices across one resource or one frame, or pixels to replace one frame with top-down base64 indices of the same dimensions. Index 253 is transparent. Any sharedFrames use the same pixels. For installed templates preserve the compressed sprite size by keeping transparent pixels in place.',
  inputSchema:schema({...selector,itemName:{type:'string',minLength:1,maxLength:128},itemId:{type:'integer',minimum:1,maximum:65534},
   colors:{type:'array',minItems:1,maxItems:256,items:schema({from:index,to:index},['from','to'])},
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
