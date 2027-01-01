import {browserPngToRgba} from '../../web/shared/browser-picture-png.js';
import {readPaletteFile} from '../../web/shared/browser-palette-file.js';
import {checkLocalFile} from '../../web/petz/browser-local-files-types.js';
import {indexedBitmap} from '../../web/petz/editor/preview-model.js';

const key=253;
function check(ok,message){if(!ok)throw Error(message);}
const index=n=>Number.isInteger(n)&&n>=0&&n<=255;
export function rgb(color){
 check(typeof color==='string'&&/^#[0-9a-f]{6}$/i.test(color),'Use #RRGGBB colors.');
 return [1,3,5].map(start=>parseInt(color.slice(start,start+2),16));
}
function colorTable(colors){
 check(Array.isArray(colors)&&colors.length===256,'Supply exactly 256 palette colors.');
 const table=new Uint8Array(1024);
 for(let i=0;i<256;i++)table.set(rgb(colors[i]).reverse(),4*i);
 return table;
}
function hexTable(table){
 return Array.from({length:256},(_,i)=>'#'+[2,1,0].map(c=>table[4*i+c].toString(16).padStart(2,'0')).join(''));
}
async function palette(context,id){
 if(id!==undefined){
  const asset=await context.get(id);
  check(asset?.kind==='palette','Choose a staged palette.');
  return readPaletteFile(asset.bytes);
 }
 const base=await context.palette();
 check(base instanceof Uint8Array&&base.length===1024,'Missing game palette.');
 return base;
}
export async function inspectPalette(context,{paletteId}){
 return {colors:hexTable(await palette(context,paletteId)),transparentIndex:key};
}

// File Manager and the game both read 8-bit, bottom-up DIBs with 256 BGR entries.
function bitmap(table,width,height,pixels){
 const stride=(width+3)&~3,bytes=new Uint8Array(1078+height*stride),d=new DataView(bytes.buffer);
 bytes.set([66,77]);d.setUint32(2,bytes.length,true);d.setUint32(10,1078,true);d.setUint32(14,40,true);
 d.setInt32(18,width,true);d.setInt32(22,height,true);d.setUint16(26,1,true);d.setUint16(28,8,true);
 d.setUint32(34,height*stride,true);d.setUint32(46,256,true);
 bytes.set(table,54);
 for(let y=0;y<height;y++)bytes.set(pixels.subarray(y*width,(y+1)*width),1078+(height-y-1)*stride);
 return bytes;
}
export async function makePalette(context,{colors,paletteId,changes=[],ramps=[]}){
 check(colors===undefined||paletteId===undefined,'Choose either colors or a staged palette.');
 check(Array.isArray(changes)&&changes.length<=256&&Array.isArray(ramps)&&ramps.length<=128,'Supply up to 256 changes and 128 ramps.');
 check(colors!==undefined||paletteId!==undefined||changes.length||ramps.length,'Supply colors, a palette, changes or ramps.');
 const table=colors===undefined?new Uint8Array(await palette(context,paletteId)):colorTable(colors);
 const seen=new Set();
 function put(i,[r,g,b]){
  check(index(i)&&!seen.has(i),'Choose each palette index from 0 to 255 once.');
  table.set([b,g,r,0],4*i);
  seen.add(i);
 }
 for(const {start,end,from,to} of ramps){
  check(index(start)&&index(end)&&start<end,'Choose an increasing range from 0 to 255.');
  const a=rgb(from),b=rgb(to);
  for(let i=start;i<=end;i++)put(i,a.map((v,c)=>Math.round(v+(b[c]-v)*(i-start)/(end-start))));
 }
 for(const change of changes)put(change.index,rgb(change.color));
 return bitmap(table,16,16,Uint8Array.from({length:256},(_,i)=>i));
}

function encode(bytes){
 let raw='';
 for(let i=0;i<bytes.length;i+=8192)raw+=String.fromCharCode(...bytes.subarray(i,i+8192));
 return btoa(raw);
}

export function textureData(asset){
 const {bytes,name}=asset;
 const {width,height,bits}=checkLocalFile('textures',name,bytes).info;
 if(bits===8)return indexedBitmap(bytes);
 const rgba=new Uint8ClampedArray(width*height*4),stride=(width*3+3)&~3;
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const i=54+(height-1-y)*stride+x*3;
  rgba.set([bytes[i+2],bytes[i+1],bytes[i],255],(y*width+x)*4);
 }
 return {width,height,rgba};
}
export function inspectTexture(asset){
 const {width,height,indices,colors,rgba}=textureData(asset);
 if(rgba)return {width,height,format:'rgba',pixels:encode(rgba)};
 return {width,height,format:'indices',pixels:encode(indices),colorTable:colors,transparentIndex:asset.transparentIndex};
}

// Match an RGB design to a displayed palette. Save the matching *game* index
// with its original color so the texture loader won't remap it before a swap.
function nearest(table,r,g,b,count=256){
 let best=Infinity,result=0;
 for(let i=1;i<Math.min(255,count);i++){
  if(i===key)continue;
  const score=(table[4*i]-b)**2+(table[4*i+1]-g)**2+(table[4*i+2]-r)**2;
  if(score<best){best=score;result=i;}
 }
 return result;
}

function pixelBytes(pixels,length){
 check(typeof pixels==='string'&&pixels.length===4*Math.ceil(length/3)&&/^[A-Za-z0-9+/]+={0,2}$/.test(pixels),
  'Use top-down base64 indices, indexAlpha pairs or RGBA bytes matching the dimensions.');
 const binary=atob(pixels);
 check(binary.length===length,'Wrong texture pixel count.');
 const bytes=new Uint8Array(length);
 for(let i=0;i<length;i++)bytes[i]=binary.charCodeAt(i);
 return bytes;
}

function rawPixels({width,height,pixels,format,alphaThreshold},display,rgba){
 const stride={indices:1,indexAlpha:2,rgba:4}[format];
 const raw=rgba??pixelBytes(pixels,width*height*stride);
 const result=new Uint8Array(width*height);
 for(let i=0;i<result.length;i++){
  const at=i*stride,alpha=stride===1?255:raw[at+stride-1];
  check(alpha===0||alpha===255||alphaThreshold!==undefined,'Choose alphaThreshold from 1 to 255 for partially transparent pixels.');
  if(alpha<(alphaThreshold??1))result[i]=key;
  else if(stride===4)result[i]=nearest(display,raw[at],raw[at+1],raw[at+2]);
  else{
   result[i]=raw[at];
   check(stride===1||result[i]!==key,'Index 253 is reserved for transparent pixels.');
  }
 }
 return result;
}

function grid({rows,colors={},transparent},display){
 const symbol=s=>typeof s==='string'&&/^[ -~]$/.test(s);
 check(colors&&typeof colors==='object'&&!Array.isArray(colors)&&Object.keys(colors).every(symbol),
  'Use one ASCII character per texture color.');
 check(transparent===undefined||symbol(transparent)&&!Object.hasOwn(colors,transparent),
  'Choose a separate transparent symbol.');
 const map=new Map();
 if(transparent!==undefined)map.set(transparent,key);
 for(const [name,value] of Object.entries(colors)){
  if(value==='transparent')map.set(name,key);
  else if(index(value))map.set(name,value);
  else{
   const channels=rgb(value);
   map.set(name,display?nearest(display,...channels):value.toLowerCase());
  }
 }
 const values=[];
 for(const row of rows){
  check(typeof row==='string'&&row.length===rows[0].length,'Texture rows must be the same width.');
  for(const name of row){
   check(map.has(name),'A texture symbol has no color.');
   values.push(map.get(name));
  }
 }
 return values;
}

export async function makeTexture(context,args,source){
 const {x=0,y=0,paletteId,colorTable:table,rows,uploadId,workFile,alphaThreshold}=args;
 let image;
 if(uploadId!==undefined||workFile!==undefined){
  check((uploadId===undefined)!==(workFile===undefined)&&[rows,args.colors,args.transparent,args.width,args.height,args.format,args.pixels,table].every(v=>v===undefined),
   'Supply one PNG uploadId or workFile without other pixel sources or dimensions.');
  const pngBytes=workFile!==undefined?await context.readWorkFile(workFile):context.upload(uploadId);
  image=browserPngToRgba(pngBytes,256);
  args={...args,width:image.width,height:image.height,format:'rgba'};
 }
 check(alphaThreshold===undefined||index(alphaThreshold)&&alphaThreshold>0&&['indexAlpha','rgba'].includes(args.format),
  'Use alphaThreshold from 1 to 255 with PNG, RGBA or indexAlpha pixels.');
 const symbols=rows!==undefined;
 if(symbols)check(Array.isArray(rows)&&typeof rows[0]==='string'&&[args.width,args.height,args.format,args.pixels,table].every(v=>v===undefined),
  'Choose symbol rows or raw pixels.');
 else check(args.colors===undefined&&args.transparent===undefined&&['indices','indexAlpha','rgba'].includes(args.format),
  'Supply symbol rows or a pixel format.');
 const width=symbols?rows[0].length:args.width,height=symbols?rows.length:args.height;
 check(Number.isInteger(width)&&Number.isInteger(height)&&width>=1&&width<=256&&height>=1&&height<=256,'Supply a grid up to 256 by 256.');
 const base=source&&textureData(source);
 check(!base||base.indices&&base.width<=256&&base.height<=256,'Edit indexed textures up to 256 by 256.');
 const w=base?.width??width,h=base?.height??height;
 check(index(x)&&index(y)&&x+width<=w&&y+height<=h,'Keep the texture patch within its original bounds.');
 check(table===undefined||!base&&args.format==='indices'&&paletteId===undefined,'Use colorTable only with new raw indices.');
 check(paletteId===undefined||symbols||args.format==='rgba','Supply paletteId to match RGB colors to a staged palette.');
 const display=paletteId!==undefined||args.format==='rgba'?await palette(context,paletteId):null;
 const values=symbols?grid(args,display):rawPixels(args,display,image?.rgba);
 const pixels=base?.indices??new Uint8Array(width*height);
 // Reserve every slot used outside the patch. Adding a symbol must never
 // change an earlier pixel just because both patches used the same letter.
 const used=new Set();
 if(base)for(let j=0;j<h;j++)for(let i=0;i<w;i++){
  if(i<x||i>=x+width||j<y||j>=y+height)used.add(pixels[j*w+i]);
 }
 const explicit=new Set();
 for(const value of values)if(typeof value==='number')explicit.add(value);
 const game=explicit.size&&(!table||explicit.has(key))?await palette(context):null;
 const colors=table?colorTable(table):base?colorTable(base.colors):new Uint8Array(game??1024);
 if(game)for(const i of explicit){
  if(table&&i!==key)continue;
  const entry=game.subarray(i*4,i*4+4);
  check(!used.has(i)||entry.every((value,c)=>colors[i*4+c]===value),'This index already holds a different color outside the patch.');
  colors.set(entry,i*4);
  used.add(i);
 }
 const mapped=new Map();
 const current=hexTable(colors);
 for(const i of used)if(i!==key)mapped.set(current[i],i);
 let next=0;
 for(let i=0;i<values.length;i++){
  const value=values[i];
  if(typeof value==='string'&&!mapped.has(value)){
   while(used.has(next)||next===key)next++;
   check(next<256,'No free texture colors remain. Use palette indices.');
   colors.set(rgb(value).reverse(),next*4);
   mapped.set(value,next);
   used.add(next++);
  }
  pixels[(y+Math.floor(i/width))*w+x+i%width]=typeof value==='string'?mapped.get(value):value;
 }
 return {bytes:bitmap(colors,w,h,pixels),...(pixels.includes(key)?{transparentIndex:key}:{})};
}

// A module can share its first bitmap palette with the entire breed.
// Only replace pixel indices. Preserve its palette, padding, headers and
// signed orientation, including packed DIBs with no file header.
export function bitmapDetails(bytes){
 const {width,height,colors}=indexedBitmap(bytes);
 return {width,height,colorCount:colors.length,editable:width<=256&&height<=256};
}
export function extractBitmap(bytes){
 const {width,height,indices,colors}=indexedBitmap(bytes);
 check(width<=256&&height<=256,'Choose an indexed bitmap up to 256 by 256.');
 const table=colorTable(colors.concat(Array(256-colors.length).fill('#000000')));
 return {bytes:bitmap(table,width,height,indices),...(indices.includes(key)?{transparentIndex:key}:{})};
}
function bitmapRows(bytes,write){
 const {width,height,colorCount,editable}=bitmapDetails(bytes);
 check(editable,'Choose an indexed bitmap up to 256 by 256.');
 const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),file=bytes[0]===66&&bytes[1]===77;
 const start=file?d.getUint32(10,true):40+colorCount*4,stride=(width+3)&~3;
 const bottomUp=d.getInt32(file?22:8,true)>0;
 for(let y=0;y<height;y++){
  const at=start+(bottomUp?height-1-y:y)*stride;
  write(bytes.subarray(at,at+width),at,y*width);
 }
}
export function replayBitmap(original,candidate){
 bitmapRows(original,(row,at)=>row.set(candidate.subarray(at,at+row.length)));
 indexedBitmap(original); // Every index must still exist in the original table.
}
// The Adoption Center replaces index 253 with its menu background. Fit the
// picture to the existing resource and sample the centre of each destination pixel.
export function replaceBreedPicture(bytes,{width,height,rgba}){
 check(Number.isInteger(width)&&Number.isInteger(height)&&width>=1&&width<=256&&height>=1&&height<=256&&
  (rgba instanceof Uint8Array||rgba instanceof Uint8ClampedArray)&&rgba.length===width*height*4,
  'Supply a complete RGBA breed picture up to 256 by 256.');
 const {width:w,height:h,colors}=indexedBitmap(bytes);
 check(colors.length>key,'The breed picture needs a palette with transparency index 253.');
 const table=colorTable(colors.concat(Array(256-colors.length).fill('#000000')));
 const scale=Math.min(w/width,h/height);
 const fitW=Math.max(1,Math.round(width*scale)),fitH=Math.max(1,Math.round(height*scale));
 const left=Math.floor((w-fitW)/2),top=Math.floor((h-fitH)/2);
 bitmapRows(bytes,(row,at,offset)=>{
  row.fill(key);
  const y=offset/w-top;
  if(y<0||y>=fitH)return;
  const sourceY=Math.floor((y+0.5)*height/fitH);
  for(let x=0;x<fitW;x++){
   const i=4*(sourceY*width+Math.floor((x+0.5)*width/fitW));
   if(rgba[i+3]>=128)row[left+x]=nearest(table,rgba[i],rgba[i+1],rgba[i+2],colors.length);
  }
 });
}
export function replaceBitmap(bytes,asset,match=false){
 const source=textureData(asset),target=indexedBitmap(bytes);
 check(source.indices&&source.width===target.width&&source.height===target.height,
  'Supply an indexed texture with the same dimensions as the embedded bitmap.');
 check(typeof match==='boolean','matchColors must be a boolean.');
 const table=colorTable(target.colors.concat(Array(256-target.colors.length).fill('#000000')));
 const remap=new Uint8Array(256);
 for(const i of new Set(source.indices)){
  const color=source.colors[i];
  if(target.colors[i]===color){remap[i]=i;continue;}
  check(i!==key,'The embedded bitmap has no matching transparency key.');
  const exact=target.colors.findIndex((value,index)=>value===color&&index!==key);
  if(exact>=0){remap[i]=exact;continue;}
  check(match&&target.colors.length>1,'The bitmap palette lacks '+color+'. Use matchColors to find the nearest color.');
  remap[i]=nearest(table,...rgb(color),target.colors.length);
 }
 bitmapRows(bytes,(row,at,offset)=>{
  for(let x=0;x<row.length;x++)row[x]=remap[source.indices[offset+x]];
 });
}
