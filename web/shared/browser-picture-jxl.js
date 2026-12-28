import {createSha256} from './browser-file-backup.js';
import {zlibSync,Unzlib} from '../vendor/fflate.js';
// JPEG XL pictures (port addition): the project's own form of a picture file. A Windows bitmap (a BMP file, or a
// packed DIB: an RT_BITMAP resource, the bitmap without its 14-byte file header), and a photo the game saved as PNG or
// GIF (browser-photo-encoding.js), becomes a lossless JPEG XL picture of its pixels and a recipe that holds everything
// else exactly; unpacking puts the original bytes back together and checks them against the original's SHA-256,
// because the game's code, a port of the original machine code, reads the file's own layout from memory.
// - The picture is an ordinary colour picture that JPEG XL viewers and paint programs show as it is: a 24-bit
//   bitmap's colours, and for a 1-, 4- or 8-bit bitmap or a GIF the colour of each pixel's palette entry (black for an
//   index past a bitmap's palette). When several entries share one colour, a pixel of that colour comes back as the
//   entry most of its pixels use (the lowest on a tie); the recipe lists those entries that are not the lowest one of
//   their colour (defaults) and every pixel that used another entry (indices), usually none. A 16- or 32-bit bitmap
//   shows its channels widened to 8 bits (their bits repeated, so each narrower value has one 8-bit value); the bits no
//   channel uses (a 32-bit bitmap's fourth byte, a 5-5-5 bitmap's top bit) are the alpha channel when they vary, else
//   one number in the recipe (rest).
// - The codestream is lossless, but the decoder that unpacks it (it converts its output to 8-bit sRGB through
//   skcms) gives some green-dominant colours back one level of red darker, 01ff01 as 00ff01: 80,431 of the
//   16,777,216 colours, measured over the whole RGB cube (docs, formats/jpeg-xl-pictures.md). Packing decodes what it encoded
//   and lists each pixel that does not come back with its own colour (fixes). Alpha comes back as it was.
// - A picture the packer encodes itself that has more than BROWSER_PICTURE_JXL_BAND pixels is cut into bands of whole
//   rows, each its own codestream of at most that many pixels, one after the other in the package: the encoder needs
//   about 100 bytes a pixel (521 MiB for 4,194,304 pixels; the decoder 232 MiB), so with one encoder and one decoder
//   serving every band of a job (instances) either stays near a band's 110 MiB on any device. band is the rows a band
//   has (the last may have fewer) and streams the codestreams' lengths.
// - The recipe is a JSON value kept apart from the picture, so that either can be stored on its own. A bitmap's,
//   BROWSER_PICTURE_JXL_FORMAT: {format, sha256, size, width, height, bits, head, pad?, tail?, defaults?, indices?,
//   rest?, alpha?, fixes?, band?, streams?}. sha256 and size are the original's; width and height are the picture's
//   (the height is positive whichever way the rows run) and bits its depth; head is the hex of every byte before the
//   first pixel row (the file header, the info header, any channel masks, the palette and any gap); pad, present when
//   any of its bytes is not zero, is the hex of each row's bytes after its pixels, rows in file order, the unused low
//   bits of a last partial byte included (its pixel bits zero); tail is the hex of the bytes after the last row;
//   defaults is an increasing list of palette entries; indices is a flat [position, entry, ...] list and fixes a flat
//   [position, red, green, blue, ...] list, positions increasing and counted from the top left, row by row.
// - A PNG photo's, BROWSER_PICTURE_PNG_FORMAT: {format, sha256, size, width, height, head, idat?, fixes?, band?,
//   streams?}: head is its signature and IHDR chunk (8-bit RGB, or RGBA for a photo taken with the dialog's
//   Transparent box, whose alpha is the picture's alpha channel; not interlaced), the image data is the rows each after
//   a filter byte 0 compressed by fflate's zlibSync as the photo writer does, in one IDAT chunk or in chunks
//   of the sizes idat lists, then IEND. A PNG whose image data is not that stream is not packed (reason 'stream').
//   A refresh of fflate must give the same bytes, which tests/petz/browser-picture-jxl.test.mjs checks.
// - A GIF photo's, BROWSER_PICTURE_GIF_FORMAT: {format, sha256, size, width, height, head, defaults?, indices?, fixes?,
//   band?, streams?}: head is every byte before its image data (the GIF89a header, the colour table, the image
//   descriptor and the LZW minimum code size), the image data the photo writer's LZW stream of the pixels' entries
//   (a clear code before each run of literals, encodePhotoGif) in sub-blocks of 255 bytes, then the trailer. A GIF
//   whose image data is not that stream is not packed ('stream').
// - The package, one blob: 'PZJX', a version byte (1), three zero bytes, the length of the recipe's UTF-8 JSON
//   (uint32, little-endian), that JSON, then the JPEG XL codestream (or the bands' codestreams, one after the other).
// - Packed: uncompressed (BI_RGB) 1-, 4-, 8-, 16-, 24- and 32-bit bitmaps and 16- and 32-bit ones with bit-field masks
//   (BI_BITFIELDS, each channel one run of at most 8 bits), with a 40-, 108- or 124-byte info header, bottom-up or
//   top-down, and the photo writer's PNG and GIF, within the picture picker's bounds (4096 pixels a side, 4,194,304
//   pixels, 16 MB). Anything else (run-length coding, 2 bits, other headers, a damaged file, a PNG or GIF another
//   program wrote) gives null from the packer; browserPictureJxlLayout says why for a bitmap (Error.reason 'corrupt',
//   'header', 'compression', 'bits', 'dimensions' or 'size'), browserPictureJxlPackTurns for any file. A recipe over
//   1 MB also gives null.
// - The project's own asset tree (tools/petz/assets/pictures.py, through tools/petz/picture_jxl.mjs) passes {trusted:true} to
//   the layout, the packer and the unpacker, which lifts the bound on a side and keeps the others (its filmstrip
//   sheets are narrow and up to 12,854 pixels tall), and gives the packer the codestream another lossless encoder
//   made of the same pixels ({jxl}), which the packer then describes instead of encoding one; its pictures are never
//   cut into bands.
// - Packages are untrusted: unpacking checks the recipe's fields and sizes ('recipe', 'dimensions', 'size'), then
//   each codestream's header against the recipe ('codestream', 'dimensions': its size, 8-bit integer samples, at most
//   one 8-bit alpha channel, no XYB, RGB without an ICC profile) before decoding ('corrupt' when the decoder gives
//   nothing), and refuses a rebuilt file whose SHA-256 is not the recipe's ('checksum').
// - With {thumb: side} the packer also gives thumb, a small lossless JPEG XL picture (a bare codestream) of the
//   picture fitted in side x side pixels by averaging (its alpha too, the colours weighed by it), which the Picture
//   Gallery shows without decoding the
//   picture (browser-picture-gallery.js). browserPictureJxlThumbTurns makes one from a package.
// - The codec is jSquash's WebAssembly build of libjxl (web/vendor/jxl_*, see jxl-third-party.LICENSE), loaded on
//   first use by loadBrowserPictureJxl() (packing needs {encoder:true}, which loads both). Once it has resolved,
//   packing and unpacking are synchronous calls; each job makes fresh codec instances (about 1 ms) and drops them at
//   its end, so the memory a picture needed is released with it. An instance can be collected only once the event loop
//   has turned: browserPictureJxlPackTurns and browserPictureJxlUnpackTurns (the keeper's worker) let it turn after
//   each codestream.
export const BROWSER_PICTURE_JXL_FORMAT='petz-picture-jxl-v1',BROWSER_PICTURE_PNG_FORMAT='petz-picture-png-v1',BROWSER_PICTURE_GIF_FORMAT='petz-picture-gif-v1';
export const BROWSER_PICTURE_JXL_LIMITS=Object.freeze({side:4096,pixels:4194304,bytes:16*1024*1024,recipe:1024*1024});
export const BROWSER_PICTURE_JXL_BAND=1048576,BROWSER_PICTURE_JXL_THUMB=160;
// Lossless at effort 7, without a faster-decoding tier (the measurements and the choice: docs, formats/jpeg-xl-pictures.md).
export const BROWSER_PICTURE_JXL_SETTINGS=Object.freeze({effort:7,quality:100,progressive:false,epf:-1,lossyPalette:false,decodingSpeedTier:0,photonNoiseIso:0,lossyModular:false});
const MAGIC=[0x50,0x5a,0x4a,0x58],VERSION=1,HEADERS=[40,108,124],RATIOS=[null,[1,1],[12,10],[4,3],[3,2],[16,9],[5,4],[2,1]];
const SHARED=['format','sha256','size','width','height','head','fixes','band','streams'];
const KEYS={[BROWSER_PICTURE_JXL_FORMAT]:new Set([...SHARED,'bits','pad','tail','defaults','indices','rest','alpha']),[BROWSER_PICTURE_PNG_FORMAT]:new Set([...SHARED,'idat']),[BROWSER_PICTURE_GIF_FORMAT]:new Set([...SHARED,'defaults','indices'])};
const refuse=reason=>{throw Object.assign(Error(`Unusable picture (${reason}).`),{reason});};
const HEX=Array.from({length:256},(_,x)=>x.toString(16).padStart(2,'0')),hex=bytes=>{let text='';for(const x of bytes)text+=HEX[x];return text;};
const unhex=text=>{if(typeof text!=='string'||text.length%2||!/^[0-9a-f]*$/.test(text))refuse('recipe');const out=new Uint8Array(text.length/2);for(let i=0;i<out.length;i++)out[i]=parseInt(text.slice(i*2,i*2+2),16);return out;};
const sha256=bytes=>{const s=createSha256();s.update(bytes);return s.hex();};
const view=bytes=>new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
const concat=parts=>{const out=new Uint8Array(parts.reduce((n,p)=>n+p.length,0));let at=0;for(const p of parts){out.set(p,at);at+=p.length;}return out;};
const same=(a,b)=>a.length===b.length&&a.every((x,i)=>x===b[i]);
// The packers and unpackers are generators that yield after each codec call: run() goes straight through (a
// synchronous call), turns() lets the event loop turn at each yield.
const run=steps=>{for(;;){const step=steps.next();if(step.done)return step.value;}};
const turn=typeof MessageChannel==='function'
 ?()=>new Promise(resolve=>{const {port1,port2}=new MessageChannel();port1.onmessage=()=>{port1.close();resolve();};port2.postMessage(null);port2.close();})
 :()=>new Promise(resolve=>setTimeout(resolve,0));
async function turns(steps){for(;;){const step=steps.next();if(step.done)return step.value;await turn();}}
const CODECS={decoder:{js:()=>import('../vendor/jxl_dec.js'),wasm:'../vendor/jxl_dec.wasm',call:'decode'},encoder:{js:()=>import('../vendor/jxl_enc.js'),wasm:'../vendor/jxl_enc.wasm',call:'encode'}};
const loaded={},loading={};
async function compile(file){
 const url=new URL(file,import.meta.url);
 if(url.protocol==='file:'){const {readFile}=await import('node:fs/promises');return WebAssembly.compile(await readFile(url));}
 const response=await fetch(url);if(!response.ok)throw Object.assign(Error(`${url} ${response.status}`),{status:response.status});return WebAssembly.compile(await response.arrayBuffer());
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
// The codec instances of one job (a pack with its rebuild check and thumbnail, an unpack): each made once and used for
// every codestream of the job, so that a job holds one encoder's and one decoder's memory whatever the number of
// bands. An instance made for each band keeps its memory until a garbage collection, which the event loop's turns do
// not force: measured in Edge, the renderer then grew by about 110 MB a band. The codec answers copies, never views
// of its memory, so an instance is used again safely.
const instances=()=>{const made={};return kind=>made[kind]??=codec(kind);};
// A bit-field mask as {shift, width}: one run of bits (none: width 0), else null.
const field=mask=>{if(!mask)return{shift:0,width:0};let shift=0;while(!(mask>>>shift&1))shift++;let width=0;while(shift+width<32&&mask>>>shift+width&1)width++;return mask>>>shift===2**width-1?{shift,width}:null;};
// A value of `width` bits as 8 bits, its bits repeated (exactly undone by >> (8 - width)).
const widen=(v,width)=>{let x=0;for(let s=8-width;s>-width;s-=width)x|=s>=0?v<<s:v>>-s;return x&255;};
// Where a BMP file's or packed DIB's pixels are and how they are coded; refuses (Error.reason) what the recipe cannot
// rebuild exactly: 'corrupt', 'header', 'compression', 'bits', 'dimensions' or 'size'. masks (16 and 32 bits): the red,
// green and blue masks and the bits none of them uses.
export function browserPictureJxlLayout(bytes,{trusted=false}={}){
 if(!(bytes instanceof Uint8Array))refuse('corrupt');if(bytes.length>BROWSER_PICTURE_JXL_LIMITS.bytes)refuse('size');
 const file=bytes.length>=2&&bytes[0]===0x42&&bytes[1]===0x4d,base=file?14:0;if(bytes.length<base+4)refuse('corrupt');
 const v=view(bytes),header=v.getUint32(base,true);if(!HEADERS.includes(header))refuse('header');if(bytes.length<base+header)refuse('corrupt');
 const width=v.getInt32(base+4,true),signed=v.getInt32(base+8,true),height=Math.abs(signed),bits=v.getUint16(base+14,true),used=v.getUint32(base+32,true),coding=v.getUint32(base+16,true),deep=bits===16||bits===32;
 if(v.getUint16(base+12,true)!==1)refuse('header');if(coding!==0&&!(coding===3&&deep))refuse('compression');if(![1,4,8,16,24,32].includes(bits))refuse('bits');
 const {side,pixels}=BROWSER_PICTURE_JXL_LIMITS,edge=trusted?pixels:side;if(width<=0||!signed||width>edge||height>edge||width*height>pixels)refuse('dimensions');
 const colours=bits<=8?used||1<<bits:used;if(bits<=8&&colours>1<<bits)refuse('corrupt');
 // A 16- or 32-bit bitmap's channels: its own masks (BI_BITFIELDS: three DWORDs after a 40-byte header, or inside a
 // larger one), else Windows' 5-5-5 and 8-8-8.
 let palette=base+header,masks=null;
 if(deep){
  if(coding===3){if(bytes.length<base+52)refuse('corrupt');masks=[0,4,8].map(o=>v.getUint32(base+40+o,true));if(header===40)palette+=12;}else masks=bits===16?[0x7c00,0x3e0,0x1f]:[0xff0000,0xff00,0xff];
  const all=bits===16?0xffff:0xffffffff,rest=(all&~(masks[0]|masks[1]|masks[2]))>>>0,fields=[...masks,rest].map(field);masks.push(rest);
  if(masks.some(m=>(m&~all)>>>0)||(masks[0]&masks[1]|masks[0]&masks[2]|masks[1]&masks[2])||fields.some((f,i)=>!f||f.width>8||i<3&&!f.width))refuse('bits');
 }
 const stride=Math.ceil(width*bits/32)*4;let at=palette+colours*4;
 if(file){const offset=v.getUint32(10,true);if(offset<at)refuse('corrupt');at=offset;}
 const end=at+stride*height;if(end>bytes.length)refuse('corrupt');
 return{width,height,bits,topDown:signed<0,stride,palette,colours,pixels:at,end,...(masks?{masks}:{})};
}
// A codestream's header read from its start (ISO/IEC 18181-1, bits taken from the low end of each byte): bit(), bits(n),
// u32(...) (a U32 field: per selector [bits, offset], or [0, value, 1] for a value) and size() (a SizeHeader). fail is
// called, and must throw, for bytes without the codestream's signature and for a header that runs past their end.
function header(jxl,fail){
 if(jxl.length<2||jxl[0]!==0xff||jxl[1]!==0x0a)fail();let at=16;
 const bit=()=>{if(at>>3>=jxl.length)fail();const b=jxl[at>>3]>>(at&7)&1;at++;return b;},bits=n=>{let x=0;for(let i=0;i<n;i++)x+=bit()*2**i;return x;};
 const u32=(...d)=>{const [n,offset,fixed]=d[bits(2)];return fixed?offset:bits(n)+offset;},length=()=>u32([9,1],[13,1],[18,1],[30,1]);
 const size=()=>{const small=bit(),height=small?(bits(5)+1)*8:length(),ratio=bits(3),width=ratio?Math.floor(height*RATIOS[ratio][0]/RATIOS[ratio][1]):small?(bits(5)+1)*8:length();return{width,height};};
 return{bit,bits,u32,size};
}
// The codestream header the packer writes, read before anything is decoded (the SizeHeader and ImageMetadata): its size,
// when it is the form packing gives, else 'codestream'.
function codestreamSize(jxl){
 const form=()=>refuse('codestream'),{bit,bits,u32,size}=header(jxl,form),{width,height}=size();
 // all_default (would mean XYB), extra_fields, float samples, bits per sample (selector 0 is 8), 16-bit buffer flag
 if(bit()||bit()||bit()||bits(2))form();bit();
 const extra=u32([0,0,1],[0,1,1],[4,2],[12,1]);if(extra>1||extra&&!bit())form(); //one default 8-bit alpha at most
 if(bit())form(); //xyb_encoded
 if(!bit()&&(bit()||u32([0,0,1],[0,1,1],[4,2],[6,18])!==0))form(); //colour: all default, or no ICC and RGB
 return{width,height};
}
// The picture's codestream, or its bands' (a picture the packer encodes itself over BROWSER_PICTURE_JXL_BAND pixels):
// each decoded again as unpacking will decode it, and every pixel whose colour does not come back listed with its own
// (fixes). A picture the codec cannot read back, or whose alpha does not come back, is not packed. Answers the
// package's parts, or {reason}.
function* picture(rgba,width,height,recipe,{trusted=false,given}={},use=instances()){
 const room=BROWSER_PICTURE_JXL_LIMITS.recipe/2,rows=given!==undefined||trusted||width*height<=BROWSER_PICTURE_JXL_BAND?height:Math.max(1,Math.floor(BROWSER_PICTURE_JXL_BAND/width)),streams=[],fixes=[];
 if(given!==undefined){if(!(given instanceof Uint8Array))refuse('codestream');const coded=codestreamSize(given);if(coded.width!==width||coded.height!==height)refuse('dimensions');}
 for(let top=0;top<height;top+=rows){
  const h=Math.min(rows,height-top),part=h===height?rgba:rgba.slice(top*width*4,(top+h)*width*4);
  const jxl=given??use('encoder').encode(part,width,h,BROWSER_PICTURE_JXL_SETTINGS);if(!jxl||jxl.length>BROWSER_PICTURE_JXL_LIMITS.bytes)return{reason:'size'};
  yield;
  const image=use('decoder').decode(jxl);if(!image||image.width!==width||image.height!==h)return{reason:'corrupt'};
  const got=image.data;
  for(let p=0,d=0;p<width*h;p++,d+=4){if(got[d+3]!==part[d+3])return{reason:'alpha'};if((got[d]!==part[d]||got[d+1]!==part[d+1]||got[d+2]!==part[d+2])&&fixes.push(top*width+p,part[d],part[d+1],part[d+2])>room)return{reason:'recipe'};}
  streams.push(jxl);yield;
 }
 if(fixes.length)recipe.fixes=fixes;if(streams.length>1){recipe.band=rows;recipe.streams=streams.map(s=>s.length);}
 if(JSON.stringify(recipe).length>BROWSER_PICTURE_JXL_LIMITS.recipe||streams.reduce((n,s)=>n+s.length,0)>BROWSER_PICTURE_JXL_LIMITS.bytes)return{reason:'recipe'};
 return{recipe,jxl:streams.length===1?streams[0]:concat(streams)};
}
// The pixels of a package's codestream or bands, each codestream's header checked before it is decoded; then its
// fixes, applied in order.
function* decoded(recipe,jxl,width,height,use=instances()){
 const {band,streams}=recipe,count=width*height;let rgba;
 if(streams===undefined){
  if(band!==undefined)refuse('recipe');const coded=codestreamSize(jxl);if(coded.width!==width||coded.height!==height)refuse('dimensions');
  const image=use('decoder').decode(jxl);if(!image||image.width!==width||image.height!==height)refuse('corrupt');rgba=image.data;
 }else{
  if(!Number.isSafeInteger(band)||band<1||band>=height||!Array.isArray(streams)||streams.length!==Math.ceil(height/band)||!streams.every(n=>Number.isSafeInteger(n)&&n>0)||streams.reduce((a,b)=>a+b,0)!==jxl.length)refuse('recipe');
  rgba=new Uint8Array(count*4);
  for(let i=0,at=0;i<streams.length;at+=streams[i++]){const top=i*band,h=Math.min(band,height-top),part=jxl.subarray(at,at+streams[i]),coded=codestreamSize(part);if(coded.width!==width||coded.height!==h)refuse('dimensions');
   if(i)yield;const image=use('decoder').decode(part);if(!image||image.width!==width||image.height!==h)refuse('corrupt');rgba.set(image.data,top*width*4);}
 }
 const {fixes=[]}=recipe;
 for(let i=0;i<fixes.length;i+=4){const p=fixes[i];if(i&&p<=fixes[i-4]||p>=count||fixes[i+1]>255||fixes[i+2]>255||fixes[i+3]>255)refuse('recipe');rgba[p*4]=fixes[i+1];rgba[p*4+1]=fixes[i+2];rgba[p*4+2]=fixes[i+3];}
 return rgba;
}
const integers=(list,limit)=>Array.isArray(list)&&list.length&&list.length<=limit&&list.every(x=>Number.isSafeInteger(x)&&x>=0);
// The recipe's fields every format shares: its keys, the original's SHA-256 and size, the picture's size within the
// bounds, the codestream's size, and the shapes of fixes (the band fields are checked as they are read).
function common(recipe,jxl,format,{trusted=false}={}){
 if(recipe===null||typeof recipe!=='object'||Array.isArray(recipe)||Object.keys(recipe).some(k=>!KEYS[format].has(k))||recipe.format!==format)refuse('recipe');
 const {sha256:digest,size,width,height}=recipe,{pixels,bytes}=BROWSER_PICTURE_JXL_LIMITS,side=trusted?pixels:BROWSER_PICTURE_JXL_LIMITS.side;
 if(typeof digest!=='string'||!/^[0-9a-f]{64}$/.test(digest)||!Number.isSafeInteger(size)||size<1||size>bytes)refuse('recipe');
 return{digest,size,width,height,check:()=>{
  if(!Number.isSafeInteger(width)||!Number.isSafeInteger(height)||width<1||height<1||width>side||height>side||width*height>pixels)refuse('dimensions');
  if(!(jxl instanceof Uint8Array)||jxl.length>bytes)refuse('size');}};
}
const fixesShape=(recipe,count)=>{const {fixes=[]}=recipe;if(recipe.fixes!==undefined&&(!integers(fixes,count*4)||fixes.length%4))refuse('recipe');};
// Palette pictures (a 1-, 4- or 8-bit bitmap, a GIF): key(k) is entry k's colour as 0xrrggbb. entriesOf finds which
// entry a colour's pixels take back (the one most of them use, the lowest on a tie): defaults, the entries that are not
// the lowest of their colour, and indices, every pixel that used another entry or one past the palette; null when the
// list outgrows the recipe. entriesFrom gives each pixel its entry back.
function entriesOf(index,colours,key,room){
 const uses=new Uint32Array(256),lowest=new Map(),entry=new Map(),defaults=[],indices=[];for(const k of index)uses[k]++;
 for(let k=0;k<colours;k++){const c=key(k);if(!lowest.has(c))lowest.set(c,k);if(!entry.has(c)||uses[k]>uses[entry.get(c)])entry.set(c,k);}
 for(const [c,k]of entry)if(lowest.get(c)!==k)defaults.push(k);
 for(let p=0;p<index.length;p++){const k=index[p];if((k>=colours||entry.get(key(k))!==k)&&indices.push(p,k)>room)return null;}
 return{defaults:defaults.sort((a,b)=>a-b),indices};
}
function entriesFrom(rgba,count,colours,key,limit,defaults,indices){
 const entry=new Map();for(let k=0;k<colours;k++)if(!entry.has(key(k)))entry.set(key(k),k);
 const seen=new Set();for(let i=0;i<defaults.length;i++){const k=defaults[i];if(k>=colours||i&&k<=defaults[i-1]||seen.has(key(k)))refuse('recipe');seen.add(key(k));entry.set(key(k),k);}
 const out=new Uint8Array(count);let next=0; //positions match in increasing order only: any other list is left unmatched and refused below
 for(let p=0;p<count;p++){let k;if(next<indices.length&&indices[next]===p){k=indices[next+1];if(k>=limit)refuse('recipe');next+=2;}else{k=entry.get(rgba[p*4]<<16|rgba[p*4+1]<<8|rgba[p*4+2]);if(k===undefined)refuse('corrupt');}out[p]=k;}
 if(next!==indices.length)refuse('recipe');return out;
}
// A small copy of the picture fitted in side x side pixels, each pixel the average of those it covers: its alpha
// their mean, its colour theirs weighed by alpha (an opaque picture's plain average).
function shrink(rgba,width,height,side){
 const scale=Math.min(1,side/Math.max(width,height)),w=Math.max(1,Math.round(width*scale)),h=Math.max(1,Math.round(height*scale)),out=new Uint8Array(w*h*4);
 for(let y=0;y<h;y++){const y0=Math.floor(y*height/h),y1=Math.max(y0+1,Math.floor((y+1)*height/h));
  for(let x=0;x<w;x++){const x0=Math.floor(x*width/w),x1=Math.max(x0+1,Math.floor((x+1)*width/w)),n=(y1-y0)*(x1-x0);let r=0,g=0,b=0,a=0;
   for(let yy=y0;yy<y1;yy++)for(let s=(yy*width+x0)*4,e=(yy*width+x1)*4;s<e;s+=4){const k=rgba[s+3];r+=rgba[s]*k;g+=rgba[s+1]*k;b+=rgba[s+2]*k;a+=k;}
   const d=(y*w+x)*4;if(a){out[d]=Math.round(r/a);out[d+1]=Math.round(g/a);out[d+2]=Math.round(b/a);}out[d+3]=Math.round(a/n);}}
 return{rgba:out,width:w,height:h};
}
function* thumbOf(rgba,width,height,side,use=instances()){yield;const small=shrink(rgba,width,height,side);const jxl=use('encoder').encode(small.rgba,small.width,small.height,BROWSER_PICTURE_JXL_SETTINGS);if(!jxl)refuse('corrupt');return jxl;}
function* packBitmap(bytes,{trusted=false,jxl:given}={},use=instances()){
 let layout;try{layout=browserPictureJxlLayout(bytes,{trusted});}catch(error){return{reason:error?.reason??'corrupt'};}
 const {width,height,bits,topDown,stride,palette,colours,pixels:at,end,masks}=layout,count=width*height,rgba=new Uint8Array(count*4),room=BROWSER_PICTURE_JXL_LIMITS.recipe/2;
 if(at+bytes.length-end>room)return{reason:'recipe'}; //two hex digits a byte: the recipe could not hold them
 const recipe={format:BROWSER_PICTURE_JXL_FORMAT,sha256:sha256(bytes),size:bytes.length,width,height,bits,head:hex(bytes.subarray(0,at))};
 const row=y=>at+(topDown?y:height-1-y)*stride;
 if(bits===24){for(let y=0;y<height;y++){const s=row(y);for(let x=0,d=y*width*4;x<width;x++,d+=4){rgba[d]=bytes[s+x*3+2];rgba[d+1]=bytes[s+x*3+1];rgba[d+2]=bytes[s+x*3];rgba[d+3]=255;}}}
 else if(masks){
  const [r,g,b,x]=masks.map(field),size=bits>>3,plane=x.width?new Uint8Array(count):null,v=view(bytes);
  for(let y=0;y<height;y++){const s=row(y);for(let i=0,d=y*width*4;i<width;i++,d+=4){const value=size===2?v.getUint16(s+i*2,true):v.getUint32(s+i*4,true);
   rgba[d]=widen(value>>>r.shift&2**r.width-1,r.width);rgba[d+1]=widen(value>>>g.shift&2**g.width-1,g.width);rgba[d+2]=widen(value>>>b.shift&2**b.width-1,b.width);rgba[d+3]=255;if(plane)plane[y*width+i]=value>>>x.shift&2**x.width-1;}}
  if(plane){const first=plane[0];if(plane.some(k=>k!==first)){recipe.alpha=true;for(let p=0;p<count;p++)rgba[p*4+3]=widen(plane[p],x.width);}else if(first)recipe.rest=first;}
 }else{
  const per=8/bits,mask=(1<<bits)-1,index=new Uint8Array(count),key=k=>bytes[palette+k*4+2]<<16|bytes[palette+k*4+1]<<8|bytes[palette+k*4];
  for(let y=0;y<height;y++){const s=row(y);
   for(let x=0;x<width;x++){const p=y*width+x,k=bits===8?bytes[s+x]:bytes[s+(x/per|0)]>>8-bits*(x%per+1)&mask;index[p]=k;
    if(k<colours){const q=palette+k*4;rgba[p*4]=bytes[q+2];rgba[p*4+1]=bytes[q+1];rgba[p*4+2]=bytes[q];}rgba[p*4+3]=255;}}
  const found=entriesOf(index,colours,key,room);if(!found)return{reason:'recipe'};
  if(found.defaults.length)recipe.defaults=found.defaults;if(found.indices.length)recipe.indices=found.indices;
 }
 const used=width*bits,full=used>>3,slack=used&7,span=stride-full,pad=new Uint8Array(span*height);
 for(let r=0;r<height;r++){pad.set(bytes.subarray(at+r*stride+full,at+(r+1)*stride),r*span);if(slack)pad[r*span]&=(1<<8-slack)-1;}
 if(pad.some(x=>x))recipe.pad=hex(pad);if(end<bytes.length)recipe.tail=hex(bytes.subarray(end));
 if(JSON.stringify(recipe).length>BROWSER_PICTURE_JXL_LIMITS.recipe)return{reason:'recipe'};
 return{rgba,width,height,parts:yield* picture(rgba,width,height,recipe,{trusted,given},use)};
}
function* unpackBitmap(recipe,jxl,{trusted=false}={},use=instances()){
 const {digest,size,width,height,check}=common(recipe,jxl,BROWSER_PICTURE_JXL_FORMAT,{trusted}),{bits}=recipe;if(![1,4,8,16,24,32].includes(bits))refuse('recipe');check();
 const head=unhex(recipe.head),pad=recipe.pad===undefined?null:unhex(recipe.pad),tail=recipe.tail===undefined?new Uint8Array(0):unhex(recipe.tail);
 if(head.length+tail.length+(pad?.length??0)>size)refuse('recipe');
 const out=new Uint8Array(size);out.set(head);
 const layout=browserPictureJxlLayout(out,{trusted}),{topDown,stride,palette,colours,pixels:at,end,masks}=layout,used=width*bits,full=used>>3,slack=used&7,span=stride-full;
 if(layout.width!==width||layout.height!==height||layout.bits!==bits||at!==head.length||end+tail.length!==size||pad&&pad.length!==span*height)refuse('recipe');
 const count=width*height,{defaults=[],indices=[]}=recipe,rest=masks?field(masks[3]):null;
 if(bits>8&&(recipe.defaults!==undefined||recipe.indices!==undefined))refuse('recipe');
 if(recipe.alpha!==undefined&&(recipe.alpha!==true||!rest?.width||recipe.rest!==undefined)||recipe.rest!==undefined&&(!rest?.width||!Number.isSafeInteger(recipe.rest)||recipe.rest<1||recipe.rest>=2**rest.width))refuse('recipe');
 if(recipe.defaults!==undefined&&!integers(defaults,colours)||recipe.indices!==undefined&&(!integers(indices,count*2)||indices.length%2))refuse('recipe');
 fixesShape(recipe,count);
 const rgba=yield* decoded(recipe,jxl,width,height,use),row=y=>at+(topDown?y:height-1-y)*stride;
 if(bits===24){for(let y=0;y<height;y++){const s=row(y);for(let x=0,d=y*width*4;x<width;x++,d+=4){out[s+x*3]=rgba[d+2];out[s+x*3+1]=rgba[d+1];out[s+x*3+2]=rgba[d];}}}
 else if(masks){
  const [r,g,b]=masks.map(field),size2=bits>>3,fill=recipe.rest??0,v=view(out);
  for(let y=0;y<height;y++){const s=row(y);for(let i=0,d=y*width*4;i<width;i++,d+=4){
   const value=(rgba[d]>>8-r.width)*2**r.shift+(rgba[d+1]>>8-g.width)*2**g.shift+(rgba[d+2]>>8-b.width)*2**b.shift+(rest.width?(recipe.alpha?rgba[d+3]>>8-rest.width:fill)*2**rest.shift:0);
   if(size2===2)v.setUint16(s+i*2,value,true);else v.setUint32(s+i*4,value,true);}}
 }else{
  const key=k=>out[palette+k*4+2]<<16|out[palette+k*4+1]<<8|out[palette+k*4],per=8/bits,index=entriesFrom(rgba,count,colours,key,1<<bits,defaults,indices);
  for(let y=0;y<height;y++){const s=row(y);for(let x=0;x<width;x++){const k=index[y*width+x];if(bits===8)out[s+x]=k;else out[s+(x/per|0)]|=k<<8-bits*(x%per+1);}}
 }
 if(pad)for(let r=0;r<height;r++){const s=at+r*stride+full;for(let i=0;i<span;i++)out[s+i]|=pad[r*span+i];}
 out.set(tail,end);
 if(sha256(out)!==digest)refuse('checksum');return out;
}
// PNG: the photo writer's chunks (encodePhotoPng): the signature, IHDR, IDAT..., IEND and nothing else, CRCs right.
const PNG=[137,80,78,71,13,10,26,10],CRC=Uint32Array.from({length:256},(_,n)=>{for(let i=0;i<8;i++)n=n&1?0xedb88320^(n>>>1):n>>>1;return n>>>0;});
const crc32=(bytes,from,to)=>{let c=0xffffffff;for(let i=from;i<to;i++)c=CRC[(c^bytes[i])&255]^(c>>>8);return(c^0xffffffff)>>>0;};
function writePngChunk(out,v,at,type,data){
 const length=data?.length??0,end=at+8+length;
 v.setUint32(at,length);for(let i=0;i<4;i++)out[at+4+i]=type.charCodeAt(i);
 if(length)out.set(data,at+8);
 v.setUint32(end,crc32(out,at+4,end));return end+4;
}
function pngLayout(bytes){
 if(bytes.length>BROWSER_PICTURE_JXL_LIMITS.bytes)refuse('size');if(bytes.length<45||!PNG.every((x,i)=>bytes[i]===x))refuse('corrupt');
 const v=view(bytes),idat=[];let at=8,width=0,height=0,ended=false;
 while(at<bytes.length){if(ended||at+12>bytes.length)refuse('corrupt');const size=v.getUint32(at),type=String.fromCharCode(...bytes.subarray(at+4,at+8));if(size>bytes.length-at-12||crc32(bytes,at+4,at+8+size)!==v.getUint32(at+8+size))refuse('corrupt');
  if(at===8){if(type!=='IHDR'||size!==13)refuse('corrupt');width=v.getUint32(16);height=v.getUint32(20);if(bytes[24]!==8||bytes[25]!==2&&bytes[25]!==6||bytes[26]||bytes[27]||bytes[28])refuse('png');}
  else if(type==='IDAT')idat.push([at+8,size]);else if(type==='IEND'){if(size||!idat.length)refuse('corrupt');ended=true;}else refuse('png');
  at+=size+12;}
 if(!ended)refuse('corrupt');const {side,pixels}=BROWSER_PICTURE_JXL_LIMITS;if(!width||!height||width>side||height>side||width*height>pixels)refuse('dimensions');
 return{width,height,idat,channels:bytes[25]===6?4:3};
}
function inflate(packed,size){
 const out=new Uint8Array(size);let at=0;
 try{const stream=new Unzlib(piece=>{if(at+piece.length>size)refuse('corrupt');out.set(piece,at);at+=piece.length;});for(let i=0;i<packed.length;i+=65536)stream.push(packed.subarray(i,i+65536),i+65536>=packed.length);}catch{refuse('corrupt');}
 if(at!==size)refuse('corrupt');return out;
}
function* packPng(bytes,use=instances()){
 let layout,raw;try{layout=pngLayout(bytes);}catch(error){return{reason:error?.reason??'corrupt'};}
 const {width,height,idat,channels}=layout,line=width*channels+1,stream=concat(idat.map(([at,n])=>bytes.subarray(at,at+n)));
 try{raw=inflate(stream,height*line);}catch{return{reason:'corrupt'};}
 for(let y=0;y<height;y++)if(raw[y*line])return{reason:'stream'}; //the writer filters every row with None
 yield;if(!same(zlibSync(raw),stream))return{reason:'stream'};
 const rgba=new Uint8Array(width*height*4);for(let y=0;y<height;y++)for(let x=0,s=y*line+1,d=y*width*4;x<width;x++,s+=channels,d+=4){rgba[d]=raw[s];rgba[d+1]=raw[s+1];rgba[d+2]=raw[s+2];rgba[d+3]=channels===4?raw[s+3]:255;}
 const recipe={format:BROWSER_PICTURE_PNG_FORMAT,sha256:sha256(bytes),size:bytes.length,width,height,head:hex(bytes.subarray(0,33))};if(idat.length>1)recipe.idat=idat.map(([,n])=>n);
 return{rgba,width,height,parts:yield* picture(rgba,width,height,recipe,{},use)};
}
function* unpackPng(recipe,jxl,use=instances()){
 const {digest,size,width,height,check}=common(recipe,jxl,BROWSER_PICTURE_PNG_FORMAT);check();
 const head=unhex(recipe.head),v=view(head),{idat}=recipe;
 if(head.length!==33||!PNG.every((x,i)=>head[i]===x)||v.getUint32(8)!==13||String.fromCharCode(...head.subarray(12,16))!=='IHDR'||v.getUint32(16)!==width||v.getUint32(20)!==height||head[24]!==8||head[25]!==2&&head[25]!==6||head[26]||head[27]||head[28]||crc32(head,12,29)!==v.getUint32(29))refuse('recipe');
 if(idat!==undefined&&!(Array.isArray(idat)&&idat.length>=2&&idat.every(n=>Number.isSafeInteger(n)&&n>0)))refuse('recipe');
 fixesShape(recipe,width*height);
 const rgba=yield* decoded(recipe,jxl,width,height,use),channels=head[25]===6?4:3,line=width*channels+1,raw=new Uint8Array(height*line);
 for(let y=0;y<height;y++)for(let x=0,s=y*line+1,d=y*width*4;x<width;x++,s+=channels,d+=4){raw[s]=rgba[d];raw[s+1]=rgba[d+1];raw[s+2]=rgba[d+2];if(channels===4)raw[s+3]=rgba[d+3];}
 yield;const stream=zlibSync(raw),sizes=idat??[stream.length];if(sizes.reduce((a,b)=>a+b,0)!==stream.length)refuse('checksum');
 // The original chunk boundaries and compressed length determine the final
 // file size. Write each payload directly into the independently owned file.
 if(head.length+stream.length+12*(sizes.length+1)!==size)refuse('checksum');
 const out=new Uint8Array(size),outputView=view(out);out.set(head);
 let from=0,at=head.length;
 for(const length of sizes){
  at=writePngChunk(out,outputView,at,'IDAT',stream.subarray(from,from+length));
  from+=length;
 }
 writePngChunk(out,outputView,at,'IEND');
 if(sha256(out)!==digest)refuse('checksum');return out;
}
// GIF: the photo writer's file (encodePhotoGif): GIF89a with a colour table, one image at 0,0 of the whole size, no
// local table, not interlaced, its data in sub-blocks, the trailer, and nothing else.
function gifLayout(bytes){
 if(bytes.length>BROWSER_PICTURE_JXL_LIMITS.bytes)refuse('size');if(bytes.length<26||String.fromCharCode(...bytes.subarray(0,6))!=='GIF89a')refuse('corrupt');
 const v=view(bytes),width=v.getUint16(6,true),height=v.getUint16(8,true),flags=bytes[10];if(!(flags&0x80))refuse('gif');
 const entries=2<<(flags&7);let at=13+entries*3;if(at+11>bytes.length)refuse('corrupt');
 if(bytes[at]!==0x2c||v.getUint16(at+1,true)||v.getUint16(at+3,true)||v.getUint16(at+5,true)!==width||v.getUint16(at+7,true)!==height||bytes[at+9])refuse('gif');
 const minimum=bytes[at+10];if(minimum<2||minimum>8)refuse('gif');at+=11;const start=at,blocks=[];
 for(;;){if(at>=bytes.length)refuse('corrupt');const n=bytes[at++];if(!n)break;if(at+n>bytes.length)refuse('corrupt');blocks.push(bytes.subarray(at,at+n));at+=n;}
 if(at+1!==bytes.length||bytes[at]!==0x3b)refuse('gif');
 const {side,pixels}=BROWSER_PICTURE_JXL_LIMITS;if(!width||!height||width>side||height>side||width*height>pixels)refuse('dimensions');
 return{width,height,entries,minimum,start,data:concat(blocks)};
}
// The entries of an LZW stream (GIF's variable-length codes, least significant bit first).
function lzw(data,minimum,count,entries){
 const clear=1<<minimum,end=clear+1,out=new Uint8Array(count),prefix=new Int32Array(4096),suffix=new Uint8Array(4096),first=new Uint8Array(4096),length=new Int32Array(4096),total=data.length*8;
 for(let i=0;i<clear;i++){prefix[i]=-1;suffix[i]=first[i]=i;length[i]=1;}
 let bit=0,size=minimum+1,next=end+1,previous=-1,n=0;
 for(;;){
  if(bit+size>total)refuse('corrupt');let code=0;for(let i=0;i<size;i++,bit++)code|=(data[bit>>>3]>>>(bit&7)&1)<<i;
  if(code===clear){size=minimum+1;next=end+1;previous=-1;continue;}if(code===end)break;
  let len,lead;if(code<clear||code>end&&code<next){if(previous<0&&code>=clear)refuse('corrupt');len=length[code];lead=first[code];}else if(code===next&&previous>=0){len=length[previous]+1;lead=first[previous];}else refuse('corrupt');
  if(n+len>count)refuse('corrupt');
  if(code===next){out[n+len-1]=lead;for(let c=previous,o=n+len-2;c>=0;c=prefix[c])out[o--]=suffix[c];}else for(let c=code,o=n+len-1;c>=0;c=prefix[c])out[o--]=suffix[c];
  if(previous>=0&&next<4096){prefix[next]=previous;suffix[next]=lead;first[next]=first[previous];length[next]=length[previous]+1;next++;if(next===1<<size&&size<12)size++;}
  n+=len;previous=code;
 }
 if(n!==count||out.some(k=>k>=entries))refuse('corrupt');return out;
}
// The image data the photo writer gives the entries: a clear code before each run of clear - 2 literals, codes of
// minimum + 1 bits, the end code, in sub-blocks of 255 bytes, then the terminator and the trailer.
function gifData(index,minimum){
 const clear=1<<minimum,end=clear+1,width=minimum+1,limit=clear-2,packed=new Uint8Array(Math.ceil((index.length+Math.ceil(index.length/limit)+1)*width/8)+1);let word=0,count=0,o=0;
 const emit=code=>{word|=code<<count;count+=width;while(count>=8){packed[o++]=word&255;word>>>=8;count-=8;}};
 for(let at=0;at<index.length;){emit(clear);for(let n=0;n<limit&&at<index.length;n++)emit(index[at++]);}emit(end);if(count)packed[o++]=word&255;
 const out=new Uint8Array(o+Math.ceil(o/255)+2);let w=0;for(let at=0;at<o;at+=255){const n=Math.min(255,o-at);out[w++]=n;out.set(packed.subarray(at,at+n),w);w+=n;}out[w++]=0;out[w++]=0x3b;return out;
}
function* packGif(bytes,use=instances()){
 let layout,index;try{layout=gifLayout(bytes);}catch(error){return{reason:error?.reason??'corrupt'};}
 const {width,height,entries,minimum,start,data}=layout,count=width*height;
 try{index=lzw(data,minimum,count,entries);}catch{return{reason:'corrupt'};}
 yield;if(!same(gifData(index,minimum),bytes.subarray(start)))return{reason:'stream'};
 const key=k=>bytes[13+k*3]<<16|bytes[14+k*3]<<8|bytes[15+k*3],rgba=new Uint8Array(count*4);
 for(let p=0;p<count;p++){const c=key(index[p]);rgba[p*4]=c>>>16;rgba[p*4+1]=c>>>8&255;rgba[p*4+2]=c&255;rgba[p*4+3]=255;}
 const found=entriesOf(index,entries,key,BROWSER_PICTURE_JXL_LIMITS.recipe/2);if(!found)return{reason:'recipe'};
 const recipe={format:BROWSER_PICTURE_GIF_FORMAT,sha256:sha256(bytes),size:bytes.length,width,height,head:hex(bytes.subarray(0,start))};
 if(found.defaults.length)recipe.defaults=found.defaults;if(found.indices.length)recipe.indices=found.indices;
 return{rgba,width,height,parts:yield* picture(rgba,width,height,recipe,{},use)};
}
function* unpackGif(recipe,jxl,use=instances()){
 const {digest,size,width,height,check}=common(recipe,jxl,BROWSER_PICTURE_GIF_FORMAT);check();
 const head=unhex(recipe.head),v=view(head),entries=2<<(head[10]&7),at=13+entries*3,count=width*height,{defaults=[],indices=[]}=recipe;
 if(head.length!==at+11||String.fromCharCode(...head.subarray(0,6))!=='GIF89a'||v.getUint16(6,true)!==width||v.getUint16(8,true)!==height||!(head[10]&0x80)||head[at]!==0x2c||v.getUint16(at+1,true)||v.getUint16(at+3,true)||v.getUint16(at+5,true)!==width||v.getUint16(at+7,true)!==height||head[at+9]||head[at+10]<2||head[at+10]>8)refuse('recipe');
 if(recipe.defaults!==undefined&&!integers(defaults,entries)||recipe.indices!==undefined&&(!integers(indices,count*2)||indices.length%2))refuse('recipe');
 fixesShape(recipe,count);
 const rgba=yield* decoded(recipe,jxl,width,height,use),key=k=>head[13+k*3]<<16|head[14+k*3]<<8|head[15+k*3];
 yield;const out=concat([head,gifData(entriesFrom(rgba,count,entries,key,entries,defaults,indices),head[at+10])]);
 if(out.length!==size||sha256(out)!==digest)refuse('checksum');return out;
}
const kindOf=bytes=>bytes instanceof Uint8Array&&bytes.length>=8&&PNG.every((x,i)=>bytes[i]===x)?'png':bytes instanceof Uint8Array&&bytes.length>=6&&String.fromCharCode(...bytes.subarray(0,6))==='GIF89a'?'gif':'bmp';
// {recipe, jxl} (with {thumb: side}, thumb too), or {reason}.
function* packing(bytes,{trusted=false,jxl:given,thumb=0}={}){
 const kind=kindOf(bytes);if(kind!=='bmp'&&(trusted||given!==undefined))return{reason:'corrupt'};
 const use=instances(),made=kind==='png'?yield* packPng(bytes,use):kind==='gif'?yield* packGif(bytes,use):yield* packBitmap(bytes,{trusted,jxl:given},use);
 if(made.reason)return made;if(made.parts.reason)return made.parts;
 return thumb?{...made.parts,thumb:yield* thumbOf(made.rgba,made.width,made.height,thumb,use)}:made.parts;
}
function* unpacking({recipe,jxl}={},{trusted=false}={}){
 const format=recipe!==null&&typeof recipe==='object'?recipe.format:undefined;
 const use=instances();
 return format===BROWSER_PICTURE_PNG_FORMAT?yield* unpackPng(recipe,jxl,use):format===BROWSER_PICTURE_GIF_FORMAT?yield* unpackGif(recipe,jxl,use):yield* unpackBitmap(recipe,jxl,{trusted},use);
}
export function browserPictureJxlPack(bytes,options={}){const made=run(packing(bytes,options));return made.reason?null:made;}
export const browserPictureJxlUnpack=(parts,options)=>run(unpacking(parts,options));
// The same, letting the event loop turn after each codestream: {recipe, jxl, thumb?} or {reason}; the file's bytes.
export const browserPictureJxlPackTurns=(bytes,options={})=>turns(packing(bytes,options));
export const browserPictureJxlUnpackTurns=(parts,options)=>turns(unpacking(parts,options));
// A thumbnail ({thumb: side} of the packer) made from a package's parts: its picture decoded, its recipe checked as
// unpacking checks it, the file not rebuilt.
export function browserPictureJxlThumbTurns({recipe,jxl}={},side=BROWSER_PICTURE_JXL_THUMB){
 return turns(function*(){
  const format=recipe!==null&&typeof recipe==='object'?recipe.format:undefined,{width,height,check}=common(recipe,jxl,KEYS[format]?format:BROWSER_PICTURE_JXL_FORMAT);check();fixesShape(recipe,width*height);
  const use=instances();return yield* thumbOf(yield* decoded(recipe,jxl,width,height,use),width,height,side,use);
 }());
}
// A JPEG XL picture file as plain pixels, for a picture that is only shown (an Intro page's image,
// browser-intro-pages.js, a JPEG XL photo): {width, height, rgba}, the pixels as the decoder gives them, without a recipe. The file is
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
// browserPictureJxlFileInfo: the same checks without decoding, {width, height} of such a file.
export function browserPictureJxlFileInfo(bytes){
 if(!browserPictureJxlFile(bytes))refuse('corrupt');if(bytes.length>BROWSER_PICTURE_JXL_LIMITS.bytes)refuse('size');
 const {width,height}=codestreamSize(codestreamOf(bytes)),{side,pixels}=BROWSER_PICTURE_JXL_LIMITS;if(width<1||height<1||width>side||height>side||width*height>pixels)refuse('dimensions');
 return{width,height};
}
export function browserPictureJxlPixels(bytes){
 const {width,height}=browserPictureJxlFileInfo(bytes);
 const image=codec('decoder').decode(bytes);if(!image||image.width!==width||image.height!==height)refuse('corrupt');
 return{width,height,rgba:image.data};
}
// A JPEG XL file a player chose from the computer for a picture (Select a Picture, Postcards' Browse For Picture and
// the Picture Gallery's Add pictures..., browser-picture-picker.js): any still JPEG XL picture, a bare codestream or the
// container format, lossless or lossy, with a colour profile or without, at any depth, as the vendored decoder gives it:
// {width, height, rgba}, 8-bit sRGB samples and alpha, not premultiplied (opaque where the file has none), its
// orientation applied (orientations 5 to 8 turn it, so its width and height change places). The header is read before
// the decoder sees the file, and refused (Error.reason): more than 16 MiB ('size'), more than 4096 pixels a side or
// 4,194,304 pixels ('dimensions'), an animation ('animated': the decoder would give its first frame) and more than one
// extra channel (more channels than a PNG has: 'corrupt'); so is a file the decoder does not give back at that size
// ('corrupt').
export function browserPictureJxlChosen(bytes){
 if(!browserPictureJxlFile(bytes))refuse('corrupt');if(bytes.length>BROWSER_PICTURE_JXL_LIMITS.bytes)refuse('size');
 const {bit,bits,u32,size}=header(codestreamOf(bytes),()=>refuse('corrupt')),{width,height}=size(),{side,pixels}=BROWSER_PICTURE_JXL_LIMITS;
 if(width<1||height<1||width>side||height>side||width*height>pixels)refuse('dimensions');
 let turned=false,extra=0;
 if(!bit()){ //ImageMetadata not all default: extra fields (orientation, intrinsic size, preview, animation), bit depth, 16-bit buffers, extra channels
  if(bit()){turned=bits(3)>=4;if(bit())size();if(bit()){const div8=bit(),preview=()=>div8?u32([0,16,1],[0,32,1],[5,1],[9,33]):u32([6,1],[8,65],[10,321],[12,1345]);preview();if(!bits(3))preview();}if(bit())refuse('animated');}
  if(bit()){u32([0,32,1],[0,16,1],[0,24,1],[6,1]);bits(4);}else u32([0,8,1],[0,10,1],[0,12,1],[6,1]);
  bit();extra=u32([0,0,1],[0,1,1],[4,2],[12,1]);
 }
 if(extra>1)refuse('corrupt');
 const decoder=codec('decoder'),w=turned?height:width,h=turned?width:height;let image=null;try{image=decoder.decode(bytes);}catch{} //a decoder that stops on the file is a damaged file
 if(!image||image.width!==w||image.height!==h)refuse('corrupt');
 return{width:w,height:h,rgba:image.data};
}
// A photo the Petz Photo dialog takes in the JPEG XL format (port addition): its file petz<n>.jxl is a plain JPEG XL
// picture, no package. browserPictureJxlPhotoTurns(bytes, {thumb}) takes the photo writer's PNG (browser-photo-encoding.js:
// the form the game writes the photo in for the moment) or a .jxl photo file (one a backup brings back) and answers
// {jxl, alpha, thumb?}: jxl the file, for a PNG a bare lossless codestream of its pixels (a Transparent photo's alpha
// the picture's alpha channel, the colour under a clear pixel kept), else the file given; alpha whether a pixel is not
// opaque (the encoder writes an alpha channel into every picture, so the header cannot say); thumb a thumbnail as the
// packer's ({thumb: side}). A codestream made here is decoded again: its alpha must come back exactly and each colour
// as it was or one level of red darker (the vendored decoder's own deviation, The codec), else {reason: 'rebuild'}. A
// PNG of more than BROWSER_PICTURE_JXL_BAND pixels is not encoded ('dimensions': a file is one codestream, and the
// encoder's memory grows with it); a PNG the writer did not make gives the packer's reasons ('png', 'stream',
// 'corrupt'); a file is refused as browserPictureJxlPixels refuses one (thrown, Error.reason).
function* photoOf(bytes,thumb,maxPixels=BROWSER_PICTURE_JXL_BAND){
 const use=instances();let width,height,rgba,jxl;
 const limit=Number.isFinite(maxPixels)&&maxPixels>0?Math.min(BROWSER_PICTURE_JXL_LIMITS.pixels,Math.trunc(maxPixels)):BROWSER_PICTURE_JXL_BAND;
 if(browserPictureJxlFile(bytes)){({width,height,rgba}=browserPictureJxlPixels(bytes));jxl=bytes;}
 else{
  let layout,raw;try{layout=pngLayout(bytes);}catch(error){return{reason:error?.reason??'corrupt'};}
  ({width,height}=layout);if(width*height>limit)return{reason:'dimensions'};
  const {idat,channels}=layout,line=width*channels+1;try{raw=inflate(concat(idat.map(([at,n])=>bytes.subarray(at,at+n))),height*line);}catch{return{reason:'corrupt'};}
  for(let y=0;y<height;y++)if(raw[y*line])return{reason:'stream'};
  rgba=new Uint8Array(width*height*4);for(let y=0;y<height;y++)for(let x=0,s=y*line+1,d=y*width*4;x<width;x++,s+=channels,d+=4){rgba[d]=raw[s];rgba[d+1]=raw[s+1];rgba[d+2]=raw[s+2];rgba[d+3]=channels===4?raw[s+3]:255;}
  yield;jxl=use('encoder').encode(rgba,width,height,BROWSER_PICTURE_JXL_SETTINGS);if(!jxl||jxl.length>BROWSER_PICTURE_JXL_LIMITS.bytes)return{reason:'size'};
  yield;const image=use('decoder').decode(jxl),got=image?.data;if(!image||image.width!==width||image.height!==height)return{reason:'rebuild'};
  for(let d=0;d<rgba.length;d+=4)if(got[d+3]!==rgba[d+3]||got[d+1]!==rgba[d+1]||got[d+2]!==rgba[d+2]||got[d]!==rgba[d]&&got[d]+1!==rgba[d])return{reason:'rebuild'};
 }
 let alpha=false;for(let d=3;d<rgba.length;d+=4)if(rgba[d]!==255){alpha=true;break;}
 return{jxl,alpha,...(thumb?{thumb:yield* thumbOf(rgba,width,height,thumb,use)}:{})};
}
export const browserPictureJxlPhotoTurns=(bytes,{thumb=0,maxPixels=BROWSER_PICTURE_JXL_BAND}={})=>turns(photoOf(bytes,thumb,maxPixels));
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
