import {createSha256} from './browser-file-backup.js';
// JPEG XL pictures (port addition): the project's own form of a Windows bitmap. A BMP file, or a packed DIB (an
// RT_BITMAP resource: the bitmap without its 14-byte file header), becomes a lossless JPEG XL picture of its pixels
// and a recipe that holds everything else exactly; unpacking puts the original bytes back together and checks them
// against the original's SHA-256, because the game's code, a port of the original machine code, reads the bitmap's
// own layout (headers, palette indices, row strides) from memory.
// - The picture is an ordinary colour picture that JPEG XL viewers and paint programs show as it is: a 24-bit
//   bitmap's colours, and for a 1-, 4- or 8-bit bitmap the colour of each pixel's palette entry (black for an index
//   past the palette). When several entries share one colour, a pixel of that colour comes back as the entry most
//   of its pixels use (the lowest on a tie); the recipe lists those entries that are not the lowest one of their
//   colour (defaults) and every pixel that used another entry (indices), usually none.
// - The codestream is lossless, but the decoder that unpacks it (it converts its output to 8-bit sRGB through
//   skcms) gives some green-dominant colours back one level of red darker, 01ff01 as 00ff01: 80,431 of the
//   16,777,216 colours, measured over the whole RGB cube (docs, jpeg-xl-pictures.md). Packing decodes what it encoded
//   and lists each pixel that does not come back with its own colour (fixes).
// - The recipe is a JSON value kept apart from the picture, so that either can be stored on its own:
//   {format, sha256, size, width, height, bits, head, pad?, tail?, defaults?, indices?, fixes?}. format is
//   BROWSER_PICTURE_JXL_FORMAT; sha256 and size are the original's; width and height are the picture's (the height
//   is positive whichever way the rows run) and bits its depth; head is the hex of every byte before the first pixel
//   row (the file header, the info header, the palette and any gap); pad, present when any of its bytes is not
//   zero, is the hex of each row's bytes after its pixels, rows in file order, the unused low bits of a last partial
//   byte included (its pixel bits zero); tail is the hex of the bytes after the last row; defaults is an increasing
//   list of palette entries; indices is a flat [position, entry, ...] list and fixes a flat [position, red, green,
//   blue, ...] list, positions increasing and counted from the top left, row by row.
// - The package, one blob: 'PZJX', a version byte (1), three zero bytes, the length of the recipe's UTF-8 JSON
//   (uint32, little-endian), that JSON, then the JPEG XL codestream.
// - Packed: uncompressed (BI_RGB) 1-, 4-, 8- and 24-bit bitmaps with a 40-, 108- or 124-byte info header, bottom-up
//   or top-down, within the picture picker's bounds (4096 pixels a side, 4,194,304 pixels, 16 MB). Anything else
//   (run-length or bit-field coding, other depths or headers, a damaged file) gives null from the packer, and the
//   caller keeps the original; browserPictureJxlLayout says why (Error.reason 'corrupt', 'header', 'compression',
//   'bits', 'dimensions' or 'size'). A recipe over 1 MB also gives null.
// - The project's own asset tree (tools/assets/pictures.py, through tools/picture_jxl.mjs) passes {trusted:true} to
//   the layout, the packer and the unpacker, which lifts the bound on a side and keeps the others (its filmstrip
//   sheets are narrow and up to 12,854 pixels tall), and gives the packer the codestream another lossless encoder
//   made of the same pixels ({jxl}), which the packer then describes instead of encoding one.
// - Packages are untrusted: unpacking checks the recipe's fields and sizes ('recipe', 'dimensions', 'size'), then
//   the codestream header against the recipe ('codestream', 'dimensions': its size, 8-bit integer samples, at most
//   one 8-bit alpha channel, no XYB, RGB without an ICC profile) before decoding ('corrupt' when the decoder gives
//   nothing), and refuses a rebuilt bitmap whose SHA-256 is not the recipe's ('checksum').
// - The codec is jSquash's WebAssembly build of libjxl (web/vendor/jxl_*, see jxl-third-party.LICENSE), loaded on
//   first use by loadBrowserPictureJxl() (packing needs {encoder:true}, which loads both). Once it has resolved,
//   packing and unpacking are synchronous calls; each runs on a fresh codec instance (about 1 ms), so the memory a
//   picture needed is released with it.
export const BROWSER_PICTURE_JXL_FORMAT='petz-picture-jxl-v1';
export const BROWSER_PICTURE_JXL_LIMITS=Object.freeze({side:4096,pixels:4194304,bytes:16*1024*1024,recipe:1024*1024});
// Lossless at effort 7, without a faster-decoding tier (the measurements and the choice: docs, jpeg-xl-pictures.md).
export const BROWSER_PICTURE_JXL_SETTINGS=Object.freeze({effort:7,quality:100,progressive:false,epf:-1,lossyPalette:false,decodingSpeedTier:0,photonNoiseIso:0,lossyModular:false});
const MAGIC=[0x50,0x5a,0x4a,0x58],VERSION=1,HEADERS=[40,108,124],RATIOS=[null,[1,1],[12,10],[4,3],[3,2],[16,9],[5,4],[2,1]];
const KEYS=new Set(['format','sha256','size','width','height','bits','head','pad','tail','defaults','indices','fixes']);
const refuse=reason=>{throw Object.assign(Error(`Unusable picture (${reason}).`),{reason});};
const HEX=Array.from({length:256},(_,x)=>x.toString(16).padStart(2,'0')),hex=bytes=>{let text='';for(const x of bytes)text+=HEX[x];return text;};
const unhex=text=>{if(typeof text!=='string'||text.length%2||!/^[0-9a-f]*$/.test(text))refuse('recipe');const out=new Uint8Array(text.length/2);for(let i=0;i<out.length;i++)out[i]=parseInt(text.slice(i*2,i*2+2),16);return out;};
const sha256=bytes=>{const s=createSha256();s.update(bytes);return s.hex();};
const CODECS={decoder:{js:()=>import('./vendor/jxl_dec.js'),wasm:'./vendor/jxl_dec.wasm',call:'decode'},encoder:{js:()=>import('./vendor/jxl_enc.js'),wasm:'./vendor/jxl_enc.wasm',call:'encode'}};
const loaded={},loading={};
async function compile(file){
 const url=new URL(file,import.meta.url);
 if(url.protocol==='file:'){const {readFile}=await import('node:fs/promises');return WebAssembly.compile(await readFile(url));}
 const response=await fetch(url);if(!response.ok)throw Error(`${url} ${response.status}`);return WebAssembly.compile(await response.arrayBuffer());
}
// Resolves when the decoder (and with encoder:true the encoder) can be used; each loads once, and a failed load is
// tried again by the next call.
export function loadBrowserPictureJxl({encoder=false}={}){
 return Promise.all((encoder?['decoder','encoder']:['decoder']).map(kind=>loading[kind]??=Promise.all([CODECS[kind].js(),compile(CODECS[kind].wasm)])
  .then(([source,module])=>{loaded[kind]={factory:source.default,module};},error=>{delete loading[kind];throw error;}))).then(()=>{});
}
// A fresh instance of a loaded codec, made synchronously from its compiled module.
function codec(kind){
 const found=loaded[kind];if(!found)throw Error(`The JPEG XL ${kind} is not loaded (loadBrowserPictureJxl).`);
 const Module={noInitialRun:true,instantiateWasm(imports,receive){const instance=new WebAssembly.Instance(found.module,imports);receive(instance);return instance.exports;}};
 found.factory(Module).catch(()=>{});
 if(typeof Module[CODECS[kind].call]!=='function')throw Error(`The JPEG XL ${kind} did not start.`);return Module;
}
// Where a BMP file's or packed DIB's pixels are and how they are coded; refuses (Error.reason) what the recipe cannot
// rebuild exactly: 'corrupt', 'header', 'compression', 'bits', 'dimensions' or 'size'.
export function browserPictureJxlLayout(bytes,{trusted=false}={}){
 if(!(bytes instanceof Uint8Array))refuse('corrupt');if(bytes.length>BROWSER_PICTURE_JXL_LIMITS.bytes)refuse('size');
 const file=bytes.length>=2&&bytes[0]===0x42&&bytes[1]===0x4d,base=file?14:0;if(bytes.length<base+4)refuse('corrupt');
 const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),header=v.getUint32(base,true);if(!HEADERS.includes(header))refuse('header');if(bytes.length<base+header)refuse('corrupt');
 const width=v.getInt32(base+4,true),signed=v.getInt32(base+8,true),height=Math.abs(signed),bits=v.getUint16(base+14,true),used=v.getUint32(base+32,true);
 if(v.getUint16(base+12,true)!==1)refuse('header');if(v.getUint32(base+16,true)!==0)refuse('compression');if(![1,4,8,24].includes(bits))refuse('bits');
 const {side,pixels}=BROWSER_PICTURE_JXL_LIMITS,edge=trusted?pixels:side;if(width<=0||!signed||width>edge||height>edge||width*height>pixels)refuse('dimensions');
 const colours=bits<=8?used||1<<bits:used;if(bits<=8&&colours>1<<bits)refuse('corrupt');
 const palette=base+header,stride=Math.ceil(width*bits/32)*4;let at=palette+colours*4;
 if(file){const offset=v.getUint32(10,true);if(offset<at)refuse('corrupt');at=offset;}
 const end=at+stride*height;if(end>bytes.length)refuse('corrupt');
 return{width,height,bits,topDown:signed<0,stride,palette,colours,pixels:at,end};
}
// The codestream header the packer writes, read before anything is decoded (ISO/IEC 18181-1 SizeHeader and
// ImageMetadata, bits taken from the low end of each byte): its size, when it is the form packing gives, else
// 'codestream'.
function codestreamSize(jxl){
 const form=()=>refuse('codestream');if(jxl.length<2||jxl[0]!==0xff||jxl[1]!==0x0a)form();let at=16;
 const bit=()=>{if(at>>3>=jxl.length)form();const b=jxl[at>>3]>>(at&7)&1;at++;return b;},bits=n=>{let x=0;for(let i=0;i<n;i++)x+=bit()*2**i;return x;};
 const u32=(...d)=>{const [n,offset,fixed]=d[bits(2)];return fixed?offset:bits(n)+offset;},length=()=>u32([9,1],[13,1],[18,1],[30,1]);
 const small=bit(),height=small?(bits(5)+1)*8:length(),ratio=bits(3),width=ratio?Math.floor(height*RATIOS[ratio][0]/RATIOS[ratio][1]):small?(bits(5)+1)*8:length();
 // all_default (would mean XYB), extra_fields, float samples, bits per sample (selector 0 is 8), 16-bit buffer flag
 if(bit()||bit()||bit()||bits(2))form();bit();
 const extra=u32([0,0,1],[0,1,1],[4,2],[12,1]);if(extra>1||extra&&!bit())form(); //one default 8-bit alpha at most
 if(bit())form(); //xyb_encoded
 if(!bit()&&(bit()||u32([0,0,1],[0,1,1],[4,2],[6,18])!==0))form(); //colour: all default, or no ICC and RGB
 return{width,height};
}
export function browserPictureJxlPack(bytes,{trusted=false,jxl:given}={}){
 let layout;try{layout=browserPictureJxlLayout(bytes,{trusted});}catch{return null;}
 const {width,height,bits,topDown,stride,palette,colours,pixels:at,end}=layout,count=width*height,rgba=new Uint8Array(count*4),room=BROWSER_PICTURE_JXL_LIMITS.recipe/2;
 if(at+bytes.length-end>room)return null; //two hex digits a byte: the recipe could not hold them
 const recipe={format:BROWSER_PICTURE_JXL_FORMAT,sha256:sha256(bytes),size:bytes.length,width,height,bits,head:hex(bytes.subarray(0,at))};
 if(bits===24){for(let y=0;y<height;y++){const s=at+(topDown?y:height-1-y)*stride;for(let x=0,d=y*width*4;x<width;x++,d+=4){rgba[d]=bytes[s+x*3+2];rgba[d+1]=bytes[s+x*3+1];rgba[d+2]=bytes[s+x*3];rgba[d+3]=255;}}}
 else{
  const per=8/bits,mask=(1<<bits)-1,index=new Uint8Array(count),uses=new Uint32Array(256),key=k=>bytes[palette+k*4+2]<<16|bytes[palette+k*4+1]<<8|bytes[palette+k*4];
  for(let y=0;y<height;y++){const s=at+(topDown?y:height-1-y)*stride;
   for(let x=0;x<width;x++){const p=y*width+x,k=bits===8?bytes[s+x]:bytes[s+(x/per|0)]>>8-bits*(x%per+1)&mask;index[p]=k;uses[k]++;
    if(k<colours){const q=palette+k*4;rgba[p*4]=bytes[q+2];rgba[p*4+1]=bytes[q+1];rgba[p*4+2]=bytes[q];}rgba[p*4+3]=255;}}
  const lowest=new Map(),entry=new Map(),defaults=[],indices=[];
  for(let k=0;k<colours;k++){const c=key(k);if(!lowest.has(c))lowest.set(c,k);if(!entry.has(c)||uses[k]>uses[entry.get(c)])entry.set(c,k);}
  for(const [c,k]of entry)if(lowest.get(c)!==k)defaults.push(k);
  for(let p=0;p<count;p++){const k=index[p];if((k>=colours||entry.get(key(k))!==k)&&indices.push(p,k)>room)return null;}
  if(defaults.length)recipe.defaults=defaults.sort((a,b)=>a-b);if(indices.length)recipe.indices=indices;
 }
 const used=width*bits,full=used>>3,slack=used&7,span=stride-full,pad=new Uint8Array(span*height);
 for(let r=0;r<height;r++){pad.set(bytes.subarray(at+r*stride+full,at+(r+1)*stride),r*span);if(slack)pad[r*span]&=(1<<8-slack)-1;}
 if(pad.some(x=>x))recipe.pad=hex(pad);if(end<bytes.length)recipe.tail=hex(bytes.subarray(end));
 if(JSON.stringify(recipe).length>BROWSER_PICTURE_JXL_LIMITS.recipe)return null;
 if(given!==undefined){if(!(given instanceof Uint8Array))refuse('codestream');const coded=codestreamSize(given);if(coded.width!==width||coded.height!==height)refuse('dimensions');}
 const jxl=given??codec('encoder').encode(rgba,width,height,BROWSER_PICTURE_JXL_SETTINGS);if(!jxl||jxl.length>BROWSER_PICTURE_JXL_LIMITS.bytes)return null;
 // The picture as the decoder that unpacks it gives it back: a pixel whose colour comes back otherwise is listed with
 // its own colour (fixes), and a picture the decoder cannot read is not packed.
 const image=codec('decoder').decode(jxl);if(!image||image.width!==width||image.height!==height)return null;
 const got=image.data,fixes=[];
 for(let p=0,d=0;p<count;p++,d+=4)if((got[d]!==rgba[d]||got[d+1]!==rgba[d+1]||got[d+2]!==rgba[d+2])&&fixes.push(p,rgba[d],rgba[d+1],rgba[d+2])>room)return null;
 if(fixes.length)recipe.fixes=fixes;
 return JSON.stringify(recipe).length<=BROWSER_PICTURE_JXL_LIMITS.recipe?{recipe,jxl}:null;
}
const integers=(list,limit)=>Array.isArray(list)&&list.length&&list.length<=limit&&list.every(x=>Number.isSafeInteger(x)&&x>=0);
export function browserPictureJxlUnpack({recipe,jxl}={},{trusted=false}={}){
 if(recipe===null||typeof recipe!=='object'||Array.isArray(recipe)||Object.keys(recipe).some(k=>!KEYS.has(k))||recipe.format!==BROWSER_PICTURE_JXL_FORMAT)refuse('recipe');
 const {sha256:digest,size,width,height,bits}=recipe,{pixels,bytes}=BROWSER_PICTURE_JXL_LIMITS,side=trusted?pixels:BROWSER_PICTURE_JXL_LIMITS.side;
 if(typeof digest!=='string'||!/^[0-9a-f]{64}$/.test(digest)||!Number.isSafeInteger(size)||size<1||size>bytes||![1,4,8,24].includes(bits))refuse('recipe');
 if(!Number.isSafeInteger(width)||!Number.isSafeInteger(height)||width<1||height<1||width>side||height>side||width*height>pixels)refuse('dimensions');
 if(!(jxl instanceof Uint8Array)||jxl.length>bytes)refuse('size');
 const head=unhex(recipe.head),pad=recipe.pad===undefined?null:unhex(recipe.pad),tail=recipe.tail===undefined?new Uint8Array(0):unhex(recipe.tail);
 if(head.length+tail.length+(pad?.length??0)>size)refuse('recipe');
 const out=new Uint8Array(size);out.set(head);
 const layout=browserPictureJxlLayout(out,{trusted}),{topDown,stride,palette,colours,pixels:at,end}=layout,used=width*bits,full=used>>3,slack=used&7,span=stride-full;
 if(layout.width!==width||layout.height!==height||layout.bits!==bits||at!==head.length||end+tail.length!==size||pad&&pad.length!==span*height)refuse('recipe');
 const count=width*height,{defaults=[],indices=[],fixes=[]}=recipe;
 if(bits===24&&(recipe.defaults!==undefined||recipe.indices!==undefined))refuse('recipe');
 if(recipe.defaults!==undefined&&!integers(defaults,colours)||recipe.indices!==undefined&&(!integers(indices,count*2)||indices.length%2))refuse('recipe');
 if(recipe.fixes!==undefined&&(!integers(fixes,count*4)||fixes.length%4))refuse('recipe');
 const coded=codestreamSize(jxl);if(coded.width!==width||coded.height!==height)refuse('dimensions');
 const image=codec('decoder').decode(jxl);if(!image||image.width!==width||image.height!==height)refuse('corrupt');const rgba=image.data;
 for(let i=0;i<fixes.length;i+=4){const p=fixes[i];if(i&&p<=fixes[i-4]||p>=count||fixes[i+1]>255||fixes[i+2]>255||fixes[i+3]>255)refuse('recipe');rgba[p*4]=fixes[i+1];rgba[p*4+1]=fixes[i+2];rgba[p*4+2]=fixes[i+3];}
 if(bits===24){for(let y=0;y<height;y++){const s=at+(topDown?y:height-1-y)*stride;for(let x=0,d=y*width*4;x<width;x++,d+=4){out[s+x*3]=rgba[d+2];out[s+x*3+1]=rgba[d+1];out[s+x*3+2]=rgba[d];}}}
 else{
  const key=k=>out[palette+k*4+2]<<16|out[palette+k*4+1]<<8|out[palette+k*4],entry=new Map(),per=8/bits,limit=1<<bits;
  for(let k=0;k<colours;k++)if(!entry.has(key(k)))entry.set(key(k),k);
  const seen=new Set();for(let i=0;i<defaults.length;i++){const k=defaults[i];if(k>=colours||i&&k<=defaults[i-1]||seen.has(key(k)))refuse('recipe');seen.add(key(k));entry.set(key(k),k);}
  let next=0; //positions match in increasing order only: any other list is left unmatched and refused below
  for(let y=0;y<height;y++){const s=at+(topDown?y:height-1-y)*stride;
   for(let x=0;x<width;x++){const p=y*width+x;let k;
    if(next<indices.length&&indices[next]===p){k=indices[next+1];if(k>=limit)refuse('recipe');next+=2;}
    else{k=entry.get(rgba[p*4]<<16|rgba[p*4+1]<<8|rgba[p*4+2]);if(k===undefined)refuse('corrupt');}
    if(bits===8)out[s+x]=k;else out[s+(x/per|0)]|=k<<8-bits*(x%per+1);}}
  if(next!==indices.length)refuse('recipe');
 }
 if(pad)for(let r=0;r<height;r++){const s=at+r*stride+full;for(let i=0;i<span;i++)out[s+i]|=pad[r*span+i];}
 out.set(tail,end);
 if(sha256(out)!==digest)refuse('checksum');return out;
}
// A JPEG XL picture file as plain pixels, for a picture that is only shown (an Intro page's image,
// browser-intro-pages.js): {width, height, rgba}, the pixels as the decoder gives them, without a recipe. The file is
// a bare codestream or the container format, whose codestream box is found without decoding; its header must be the
// form packing writes (8-bit integer sRGB samples, at most one 8-bit alpha channel) and its size within the bounds,
// both read before the decoder sees the file. Anything else is refused (Error.reason: 'corrupt', 'size',
// 'codestream', 'dimensions').
const CONTAINER=[0,0,0,12,0x4a,0x58,0x4c,0x20,13,10,0x87,10];
export const browserPictureJxlFile=bytes=>bytes instanceof Uint8Array&&(bytes[0]===0xff&&bytes[1]===0x0a||bytes.length>=12&&CONTAINER.every((x,i)=>bytes[i]===x));
// The start of a file's codestream: the file itself, or the contents of its first jxlc or jxlp box.
function codestreamOf(bytes){
 if(!CONTAINER.every((x,i)=>bytes[i]===x))return bytes;
 const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 for(let at=12;at+8<=bytes.length;){
  let size=v.getUint32(at),head=8;const type=String.fromCharCode(...bytes.subarray(at+4,at+8));
  if(size===1){if(at+16>bytes.length||v.getUint32(at+8))refuse('corrupt');size=v.getUint32(at+12);head=16;}else if(size===0)size=bytes.length-at;
  if(size<head||size>bytes.length-at)refuse('corrupt');
  if(type==='jxlc')return bytes.subarray(at+head,at+size);if(type==='jxlp')return bytes.subarray(Math.min(at+head+4,at+size),at+size);
  at+=size;
 }
 refuse('codestream');
}
export function browserPictureJxlPixels(bytes){
 if(!browserPictureJxlFile(bytes))refuse('corrupt');if(bytes.length>BROWSER_PICTURE_JXL_LIMITS.bytes)refuse('size');
 const {width,height}=codestreamSize(codestreamOf(bytes)),{side,pixels}=BROWSER_PICTURE_JXL_LIMITS;if(width<1||height<1||width>side||height>side||width*height>pixels)refuse('dimensions');
 const image=codec('decoder').decode(bytes);if(!image||image.width!==width||image.height!==height)refuse('corrupt');
 return{width,height,rgba:image.data};
}
export function writeBrowserPictureJxlPackage({recipe,jxl}){
 const text=new TextEncoder().encode(JSON.stringify(recipe));if(text.length>BROWSER_PICTURE_JXL_LIMITS.recipe||jxl.length>BROWSER_PICTURE_JXL_LIMITS.bytes)refuse('size');
 const out=new Uint8Array(12+text.length+jxl.length);out.set(MAGIC);out[4]=VERSION;new DataView(out.buffer).setUint32(8,text.length,true);out.set(text,12);out.set(jxl,12+text.length);return out;
}
// {recipe, jxl} of a package, its parts checked by browserPictureJxlUnpack; jxl is a view into the package.
export function readBrowserPictureJxlPackage(bytes){
 if(!(bytes instanceof Uint8Array)||bytes.length<12||MAGIC.some((x,i)=>bytes[i]!==x))refuse('corrupt');if(bytes[4]!==VERSION)refuse('version');if(bytes[5]||bytes[6]||bytes[7])refuse('corrupt');
 const length=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength).getUint32(8,true);
 if(length>BROWSER_PICTURE_JXL_LIMITS.recipe||length>bytes.length-12)refuse('corrupt');if(bytes.length-12-length>BROWSER_PICTURE_JXL_LIMITS.bytes)refuse('size');
 let recipe;try{recipe=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes.subarray(12,12+length)));}catch{refuse('corrupt');}
 return{recipe,jxl:bytes.subarray(12+length)};
}
