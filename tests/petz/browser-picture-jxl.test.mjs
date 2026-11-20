import test from 'node:test';import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {BROWSER_PICTURE_JXL_FORMAT,BROWSER_PICTURE_PNG_FORMAT,BROWSER_PICTURE_GIF_FORMAT,BROWSER_PICTURE_JXL_LIMITS,BROWSER_PICTURE_JXL_BAND,BROWSER_PICTURE_JXL_SETTINGS,loadBrowserPictureJxl,browserPictureJxlLayout,browserPictureJxlPack,browserPictureJxlUnpack,browserPictureJxlPackTurns,browserPictureJxlUnpackTurns,browserPictureJxlThumbTurns,browserPictureJxlPixels,writeBrowserPictureJxlPackage,readBrowserPictureJxlPackage} from '../../web/shared/browser-picture-jxl.js';
import {encodePhotoPng,encodePhotoGif} from '../../web/shared/browser-photo-encoding.js';
import {zlibSync} from '../../web/vendor/fflate.js';
// Synthetic bitmaps only: no original installation or asset tree is read.
// bitmap(): a BMP file (file:true) or packed DIB. palette [[r,g,b,reserved?],...] (biClrUsed = used, by default its
// length); at(x,y) is a pixel's index or [r,g,b], top row first; pad(row,i) the byte after the pixels of file row
// `row` at i (only the unused bits of a last partial byte are kept); gap bytes before the pixels, tail after them.
function bitmap({bits,width,height,topDown=false,file=true,header=40,palette=[],used=palette.length,at,pad=()=>0,gap=[],tail=[],compression=0,planes=1,fileSize,reserved=[0,0],offset}){
 const stride=Math.ceil(width*bits/32)*4,base=file?14:0,start=offset??base+header+palette.length*4+gap.length,size=Math.max(start,base+header+palette.length*4+gap.length)+stride*height+tail.length,out=new Uint8Array(size),v=new DataView(out.buffer);
 if(file){out[0]=0x42;out[1]=0x4d;v.setUint32(2,fileSize??size,true);v.setUint16(6,reserved[0],true);v.setUint16(8,reserved[1],true);v.setUint32(10,start,true);}
 v.setUint32(base,header,true);v.setInt32(base+4,width,true);v.setInt32(base+8,topDown?-height:height,true);v.setUint16(base+12,planes,true);v.setUint16(base+14,bits,true);v.setUint32(base+16,compression,true);v.setUint32(base+20,stride*height,true);v.setUint32(base+32,used,true);
 palette.forEach(([r,g,b,x=0],k)=>out.set([b,g,r,x],base+header+k*4));out.set(gap,base+header+palette.length*4);
 const full=width*bits>>3,slack=width*bits&7,per=8/bits;
 for(let y=0;y<height;y++){const row=start+(topDown?y:height-1-y)*stride,fileRow=topDown?y:height-1-y;
  for(let x=0;x<width;x++){const p=at(x,y);if(bits===24)out.set([p[2],p[1],p[0]],row+x*3);else if(bits===8)out[row+x]=p;else out[row+(x/per|0)]|=p<<8-bits*(x%per+1);}
  for(let i=0;i<stride-full;i++)out[row+full+i]|=i===0&&slack?pad(fileRow,i)&(1<<8-slack)-1:pad(fileRow,i);}
 out.set(tail,size-tail.length);return out;
}
const grey=n=>Array.from({length:n},(_,k)=>[k*7&255,k*13&255,k*29&255]);
const rgb=(x,y)=>[x*19+y*3&255,y*37+x&255,x*y*11+5&255];
const roundTrip=bytes=>{const packed=browserPictureJxlPack(bytes);assert.ok(packed,'packed');assert.ok(!(packed instanceof Promise));
 const blob=writeBrowserPictureJxlPackage(packed),back=browserPictureJxlUnpack(readBrowserPictureJxlPackage(blob));
 assert.ok(back instanceof Uint8Array&&!(back instanceof Promise));assert.deepEqual(back,bytes);return packed;};
const reason=(fn,expected)=>assert.throws(fn,error=>{assert.equal(error.reason,expected,error.message);return true;});
// The vendored decoder alone, for what a viewer of the stored picture sees.
const viewer=await(async()=>{const factory=(await import('../../web/vendor/jxl_dec.js')).default,module=await WebAssembly.compile(await readFile(new URL('../../web/vendor/jxl_dec.wasm',import.meta.url)));
 return jxl=>{const M={noInitialRun:true,instantiateWasm(imports,receive){const i=new WebAssembly.Instance(module,imports);receive(i);return i.exports;}};factory(M);return M.decode(jxl);};})();
const colourAt=(image,x,y)=>Array.from(image.data.subarray((y*image.width+x)*4,(y*image.width+x)*4+4));
// A codestream header for 8x8 with the bits pack writes (ISO/IEC 18181-1 SizeHeader and ImageMetadata), one field
// changed by `fields`, followed by bytes no decoder takes.
const stream=fields=>{const f={allDefault:0,extraFields:0,float:0,depth:0,extra:1,alphaDefault:1,xyb:0,colourDefault:1,icc:0,space:0,ratio:1,...fields},bits=[],put=(x,n)=>{for(let i=0;i<n;i++)bits.push(x>>i&1);};
 put(1,1);put(0,5);put(f.ratio,3);put(f.allDefault,1);
 if(!f.allDefault){put(f.extraFields,1);put(f.float,1);put(f.depth,2);put(1,1);put(f.extra,2);if(f.extra===1)put(f.alphaDefault,1);put(f.xyb,1);put(f.colourDefault,1);if(!f.colourDefault){put(f.icc,1);put(f.space,2);}}
 const out=new Uint8Array(2+(bits.length+7>>3)+16).fill(0x55);out[0]=0xff;out[1]=0x0a;out.fill(0,2,2+(bits.length+7>>3));bits.forEach((x,i)=>out[2+(i>>3)]|=x<<(i&7));return out;};

test('before loading, packing and unpacking say the codec is not loaded',()=>{
 const bytes=bitmap({bits:24,width:8,height:8,at:rgb});
 assert.throws(()=>browserPictureJxlPack(bytes),/not loaded/);
 assert.throws(()=>browserPictureJxlUnpack({recipe:{format:BROWSER_PICTURE_JXL_FORMAT,sha256:'0'.repeat(64),size:bytes.length,width:8,height:8,bits:24,head:Buffer.from(bytes.subarray(0,54)).toString('hex')},jxl:stream({})}),/not loaded/);
});
test('the codec loads once for any number of callers',async()=>{
 await Promise.all([loadBrowserPictureJxl({encoder:true}),loadBrowserPictureJxl(),loadBrowserPictureJxl({encoder:true})]);
 assert.equal(BROWSER_PICTURE_JXL_SETTINGS.effort,7);assert.equal(BROWSER_PICTURE_JXL_SETTINGS.quality,100);
 assert.deepEqual({...BROWSER_PICTURE_JXL_LIMITS},{side:4096,pixels:4194304,bytes:16*1024*1024,recipe:1024*1024});
});
test('24-bit: padding, odd header fields and trailing bytes come back exactly, bottom-up and top-down, file and DIB',()=>{
 const a=bitmap({bits:24,width:13,height:7,at:rgb,pad:(r,i)=>r*7+i+1,tail:[0xde,0xad],reserved:[1,2],fileSize:999});
 const packed=roundTrip(a);
 assert.equal(packed.recipe.pad,'01080f161d242b');assert.equal(packed.recipe.tail,'dead');assert.equal(packed.recipe.head,Buffer.from(a.subarray(0,54)).toString('hex'));
 assert.deepEqual(Object.keys(packed.recipe),['format','sha256','size','width','height','bits','head','pad','tail']);
 assert.equal(packed.recipe.sha256,createHash('sha256').update(a).digest('hex'));
 const image=viewer(packed.jxl);for(const [x,y]of[[0,0],[12,6],[5,3]])assert.deepEqual(colourAt(image,x,y),[...rgb(x,y),255]);
 for(const header of[40,108,124])roundTrip(bitmap({bits:24,width:5,height:3,file:false,header,topDown:true,at:rgb}));
 roundTrip(bitmap({bits:24,width:4,height:2,at:rgb})); //no padding, no tail: the recipe has neither
 assert.equal(browserPictureJxlPack(bitmap({bits:24,width:4,height:2,at:rgb})).recipe.pad,undefined);
});
test('8-bit: the picture shows palette colours; repeated colours come back through defaults and indices',()=>{
 // Entries k and k+64 share a colour. 133 (colour 5) is used most, 5 and 69 less: 133 is the default, 5 and 69 are listed.
 const palette=Array.from({length:256},(_,k)=>[k%64*4,k%64*2,255-k%64*3,k===9?7:0]);
 const at=(x,y)=>{const p=y*11+x;return p<40?133:p<45?5:p<47?69:p*3%64;};
 const bytes=bitmap({bits:8,width:11,height:9,palette,at,pad:r=>r+1,tail:[1,2]}),packed=roundTrip(bytes);
 assert.deepEqual(packed.recipe.defaults,[133]);
 const listed=[];for(let p=0;p<99;p++){const k=at(p%11,p/11|0);if(k===5||k===69)listed.push(p,k);}
 assert.deepEqual(packed.recipe.indices,listed);
 const image=viewer(packed.jxl);for(let p=0;p<99;p++){const k=at(p%11,p/11|0);assert.deepEqual(colourAt(image,p%11,p/11|0),[...palette[k].slice(0,3),255]);}
 // A short palette (biClrUsed 16) with indices past it: those pixels show black and are listed.
 const short=grey(16),at2=(x,y)=>x===0&&y===0?200:x===1&&y===1?255:(x+y)%16,dib=bitmap({bits:8,width:6,height:4,file:false,palette:short,at:at2});
 const packed2=roundTrip(dib);assert.deepEqual(packed2.recipe.indices,[0,200,7,255]);assert.equal(packed2.recipe.defaults,undefined);
 const image2=viewer(packed2.jxl);assert.deepEqual(colourAt(image2,0,0),[0,0,0,255]);assert.deepEqual(colourAt(image2,2,0),[...short[2],255]);
 // A gap after the palette (bfOffBits), a 108-byte header and top-down rows.
 roundTrip(bitmap({bits:8,width:3,height:3,palette:grey(4),at:(x,y)=>(x+y)%4,gap:[9,8,7,6,5],header:108,topDown:true}));
});
test('4-bit and 1-bit: a last partial byte keeps its unused bits, and two entries of one colour still come back',()=>{
 const p16=grey(16);p16[12]=p16[3];
 const at=(x,y)=>x===4?3:(x+y*3)%16===3?12:(x+y*3)%16;
 const four=bitmap({bits:4,width:9,height:4,topDown:true,palette:p16,at,pad:(r,i)=>i?0xa0+r:0x0f}),packed=roundTrip(four);
 assert.deepEqual(packed.recipe.defaults,undefined);assert.ok(packed.recipe.indices.length>0); //3 and 12 tie at 4 uses: the lowest is the default
 assert.equal(packed.recipe.pad,'0fa0a0a00fa1a1a10fa2a2a20fa3a3a3'); //the partial byte's unused low nibble, then 3 pad bytes, per row
 // 1-bit, 13 pixels a row: 3 unused bits in the second byte. Both entries are white; entry 1 is used most.
 const one=bitmap({bits:1,width:13,height:3,file:false,palette:[[255,255,255],[255,255,255]],at:(x,y)=>x%5===0&&y===1?0:1,pad:(r,i)=>i?r+1:7});
 const packed1=roundTrip(one);assert.deepEqual(packed1.recipe.defaults,[1]);assert.deepEqual(packed1.recipe.indices,[13,0,18,0,23,0]);
 assert.equal(packed1.recipe.pad,'070101070202070303');
 for(const bits of[1,4,8,24])for(const file of[true,false])for(const topDown of[true,false])
  roundTrip(bitmap({bits,width:1,height:1,file,topDown,palette:bits<24?grey(2):[],at:()=>bits<24?1:[1,2,3]}));
});
test('colours the decoder gives back one level off are listed with their own colours (fixes)',()=>{
 // 01ff01 decodes as 00ff01, 0afb12 as 09fb12; 00ff00 and 0a0b12 come back as they are.
 const colours=[[1,255,1],[0,255,0],[10,251,18],[10,11,18]],at=(x,y)=>colours[(x+y)%4];
 const packed=roundTrip(bitmap({bits:24,width:4,height:2,at}));
 assert.deepEqual(packed.recipe.fixes,[0,1,255,1,2,10,251,18,5,10,251,18,7,1,255,1]);
 assert.deepEqual(colourAt(viewer(packed.jxl),0,0),[0,255,1,255]); //what the decoder alone gives
 // Two palette entries the decoder gives the same colour: fixes tell them apart before colours become entries.
 const palette=[[1,255,1],[0,255,1],[9,9,9],[200,10,10]],p8=roundTrip(bitmap({bits:8,width:3,height:3,file:false,palette,at:(x,y)=>(x+2*y)%4}));
 assert.deepEqual(p8.recipe.fixes,[0,1,255,1,5,1,255,1,6,1,255,1]);assert.equal(p8.recipe.indices,undefined); //entry 0's pixels
 const bad=patch=>reason(()=>browserPictureJxlUnpack({recipe:{...packed.recipe,...patch},jxl:packed.jxl}),'recipe');
 bad({fixes:[0,1,255]});bad({fixes:[8,1,255,1]});bad({fixes:[2,1,255,1,0,1,255,1]});bad({fixes:[0,256,0,0]});bad({fixes:[]});bad({fixes:[0,-1,0,0]});
 reason(()=>browserPictureJxlUnpack({recipe:{...packed.recipe,fixes:undefined},jxl:packed.jxl}),'checksum');
 reason(()=>browserPictureJxlUnpack({recipe:{...p8.recipe,fixes:undefined},jxl:p8.jxl}),'checksum');
});
test('bitmaps the recipe cannot rebuild exactly give null, and the layout says why',()=>{
 const ok={bits:8,width:4,height:2,palette:grey(4),at:()=>1};
 const cases=[
  ['compression',bitmap({...ok,compression:1})],['compression',bitmap({...ok,compression:2})],['compression',bitmap({...ok,bits:24,palette:[],compression:3,at:()=>[0,0,0]})],
  ['bits',bitmap({...ok,bits:32,palette:[],compression:3,at:()=>0})] /*bit fields with no masks*/,['bits',bitmap({...ok,bits:2})],
  ['header',bitmap({...ok,header:12})],['header',bitmap({...ok,header:64})],['header',bitmap({...ok,planes:2})],
  ['dimensions',bitmap({...ok,width:0})],['dimensions',bitmap({...ok,height:0})],
  ['corrupt',bitmap({...ok,offset:60})],['corrupt',bitmap({...ok,used:300})],['corrupt',bitmap(ok).subarray(0,75)],['corrupt',Uint8Array.of(0x42,0x4d,1,2)],
 ];
 for(const [expected,bytes]of cases){assert.equal(browserPictureJxlPack(bytes),null,expected);reason(()=>browserPictureJxlLayout(bytes),expected);}
 // Bounds: 4096 a side and 4,194,304 pixels, from the header alone (no pixels are needed to refuse).
 const header=(width,height)=>{const b=bitmap({bits:24,width:1,height:1,at:()=>[0,0,0]}),v=new DataView(b.buffer);v.setInt32(18,width,true);v.setInt32(22,height,true);return b;};
 for(const [w,h]of[[4097,1],[1,4097],[1,-4097],[2049,2049]])reason(()=>browserPictureJxlLayout(header(w,h)),'dimensions');
 reason(()=>browserPictureJxlLayout(new Uint8Array(16*1024*1024+1)),'size');reason(()=>browserPictureJxlLayout([0x42,0x4d]),'corrupt');
});
test('unpacking refuses a recipe or picture that does not rebuild the original, checked before decoding where it can be',()=>{
 const a=bitmap({bits:24,width:8,height:8,at:rgb,tail:[1,2]}),b=bitmap({bits:24,width:8,height:8,at:(x,y)=>rgb(y,x),tail:[1,2]}),wide=bitmap({bits:24,width:16,height:8,at:rgb});
 const {recipe,jxl}=browserPictureJxlPack(a);
 reason(()=>browserPictureJxlUnpack({recipe:{...recipe,sha256:'0'.repeat(64)},jxl}),'checksum');
 reason(()=>browserPictureJxlUnpack({recipe,jxl:browserPictureJxlPack(b).jxl}),'checksum'); //same size, other pixels
 reason(()=>browserPictureJxlUnpack({recipe,jxl:browserPictureJxlPack(wide).jxl}),'dimensions');
 // Codestream headers for 8x8 (stream: the bits pack writes, one field changed): only the form packing writes reaches the decoder.
 reason(()=>browserPictureJxlUnpack({recipe,jxl:stream({})}),'corrupt'); //the form packing writes: the decoder is reached and fails
 reason(()=>browserPictureJxlUnpack({recipe,jxl:stream({extra:0})}),'corrupt'); //no alpha channel is accepted too
 reason(()=>browserPictureJxlUnpack({recipe,jxl:stream({colourDefault:0})}),'corrupt'); //RGB without ICC, written out
 reason(()=>browserPictureJxlUnpack({recipe,jxl:stream({ratio:7})}),'dimensions'); //16x8
 for(const fields of[{allDefault:1},{extraFields:1},{float:1},{depth:1},{extra:2},{alphaDefault:0},{xyb:1},{colourDefault:0,icc:1},{colourDefault:0,space:1}])
  reason(()=>browserPictureJxlUnpack({recipe,jxl:stream(fields)}),'codestream');
 for(const jxl2 of[Uint8Array.of(0xff),Uint8Array.of(0,0,0,0x0c,0x4a,0x58,0x4c,0x20,0x0d,0x0a,0x87,0x0a),Uint8Array.of(0xff,0x0a)])reason(()=>browserPictureJxlUnpack({recipe,jxl:jxl2}),'codestream');
 reason(()=>browserPictureJxlUnpack({recipe,jxl:[...jxl]}),'size');reason(()=>browserPictureJxlUnpack({recipe,jxl:new Uint8Array(16*1024*1024+1)}),'size');
 // The recipe's own fields.
 const bad=(patch,expected='recipe')=>reason(()=>browserPictureJxlUnpack({recipe:{...recipe,...patch},jxl}),expected);
 bad({format:'petz-picture-jxl-v2'});bad({extra:1});bad({head:'zz'});bad({head:recipe.head+'0'});bad({head:recipe.head.slice(0,-2)});bad({size:recipe.size+1});bad({size:16*1024*1024+1});
 bad({tail:undefined});bad({tail:'01'});bad({pad:'00'});bad({bits:8});bad({width:7});bad({width:4097},'dimensions');bad({height:0},'dimensions');bad({sha256:'ABC'});bad({defaults:[1]});bad({indices:[0,1]});
 reason(()=>browserPictureJxlUnpack({recipe:null,jxl}),'recipe');reason(()=>browserPictureJxlUnpack({recipe:JSON.parse('{"__proto__":{}}'),jxl}),'recipe');
 // Palette fields: entries past the palette, out of order, two entries of one colour; odd, unordered or overlong lists.
 const palette=grey(4);palette[3]=palette[1];
 const small=bitmap({bits:8,width:3,height:2,palette,at:(x,y)=>x?3:y}),p8=browserPictureJxlPack(small);assert.deepEqual(p8.recipe.indices,[3,1]);assert.deepEqual(p8.recipe.defaults,[3]);
 const bad8=patch=>reason(()=>browserPictureJxlUnpack({recipe:{...p8.recipe,...patch},jxl:p8.jxl}),'recipe');
 bad8({defaults:[4]});bad8({defaults:[3,1]});bad8({defaults:[1,3]});bad8({defaults:[]});bad8({defaults:[-1]});bad8({defaults:[1.5]});
 bad8({indices:[1]});bad8({indices:[1,256]});bad8({indices:[4,1,1,1]});bad8({indices:[1,1,1,1]});bad8({indices:[6,1]});bad8({indices:[]});bad8({indices:'1,1'});
 reason(()=>browserPictureJxlUnpack({recipe:{...p8.recipe,indices:undefined},jxl:p8.jxl}),'checksum');
 assert.deepEqual(browserPictureJxlUnpack(p8),small);
});
test('options of the asset tree: no bound on a side when trusted, and a recipe for a codestream made elsewhere',()=>{
 // Taller than a player's picture may be, as the tree's filmstrip sheets are; the pixel and byte bounds stay.
 const tall=bitmap({bits:8,width:8,height:BROWSER_PICTURE_JXL_LIMITS.side+4,palette:grey(5),at:(x,y)=>(x+(y>>4))%5});
 reason(()=>browserPictureJxlLayout(tall),'dimensions');assert.equal(browserPictureJxlPack(tall),null);
 assert.equal(browserPictureJxlLayout(tall,{trusted:true}).height,BROWSER_PICTURE_JXL_LIMITS.side+4);
 const packed=browserPictureJxlPack(tall,{trusted:true});assert.ok(packed);
 reason(()=>browserPictureJxlUnpack(packed),'dimensions');assert.deepEqual(browserPictureJxlUnpack(packed,{trusted:true}),tall);
 const huge=bitmap({bits:1,width:4096,height:1025,palette:[[0,0,0],[9,9,9]],at:()=>0});
 reason(()=>browserPictureJxlLayout(huge,{trusted:true}),'dimensions');assert.equal(browserPictureJxlPack(huge,{trusted:true}),null);
 // A given codestream is described, not encoded again: the same recipe, fixes included, and the same stream.
 const green=bitmap({bits:24,width:16,height:16,at:(x,y)=>(x+y)%3?[1,255,1]:rgb(x,y)}),own=browserPictureJxlPack(green);assert.ok(own.recipe.fixes);
 const given=browserPictureJxlPack(green,{jxl:own.jxl});assert.deepEqual(given.recipe,own.recipe);assert.equal(given.jxl,own.jxl);assert.deepEqual(browserPictureJxlUnpack(given),green);
 const other=browserPictureJxlPack(bitmap({bits:24,width:8,height:8,at:rgb}));
 reason(()=>browserPictureJxlPack(green,{jxl:other.jxl}),'dimensions');reason(()=>browserPictureJxlPack(green,{jxl:stream({xyb:1})}),'codestream');reason(()=>browserPictureJxlPack(green,{jxl:'ff0a'}),'codestream');
});
test('the package is one versioned blob whose header and recipe are checked before use',()=>{
 const packed=browserPictureJxlPack(bitmap({bits:24,width:3,height:2,at:rgb})),blob=writeBrowserPictureJxlPackage(packed),text=JSON.stringify(packed.recipe);
 assert.deepEqual([...blob.subarray(0,8)],[0x50,0x5a,0x4a,0x58,1,0,0,0]);assert.equal(new DataView(blob.buffer).getUint32(8,true),text.length);
 assert.equal(Buffer.from(blob.subarray(12,12+text.length)).toString(),text);assert.deepEqual(blob.subarray(12+text.length),packed.jxl);
 const read=readBrowserPictureJxlPackage(blob);assert.deepEqual(read.recipe,packed.recipe);assert.deepEqual(read.jxl,packed.jxl);
 const edit=(at,value)=>{const b=blob.slice();b[at]=value;return b;};
 reason(()=>readBrowserPictureJxlPackage(edit(0,0x51)),'corrupt');reason(()=>readBrowserPictureJxlPackage(edit(4,2)),'version');reason(()=>readBrowserPictureJxlPackage(edit(6,1)),'corrupt');
 reason(()=>readBrowserPictureJxlPackage(edit(11,1)),'corrupt');reason(()=>readBrowserPictureJxlPackage(edit(12,0xff)),'corrupt');reason(()=>readBrowserPictureJxlPackage(edit(12,0x20)),'corrupt');
 reason(()=>readBrowserPictureJxlPackage(blob.subarray(0,11)),'corrupt');reason(()=>readBrowserPictureJxlPackage([...blob]),'corrupt');
 const huge=new Uint8Array(12+text.length+16*1024*1024+1);huge.set(blob.subarray(0,12+text.length));reason(()=>readBrowserPictureJxlPackage(huge),'size');
 const long=new Uint8Array(12);long.set(blob.subarray(0,8));new DataView(long.buffer).setUint32(8,1024*1024+1,true);reason(()=>readBrowserPictureJxlPackage(long),'corrupt');
 reason(()=>writeBrowserPictureJxlPackage({recipe:{...packed.recipe,head:'0'.repeat(1024*1024)},jxl:packed.jxl}),'size');
});
test('the vendored codec files are the published package files the notice lists',async()=>{
 const notice=await readFile(new URL('../../web/vendor/jxl-third-party.LICENSE',import.meta.url),'utf8');
 const rows=[...notice.matchAll(/^ {2}(jxl\S*) +(\d+) bytes {2}SHA-256 ([0-9a-f]{64}) {2}package\/\S+$/gm)];
 assert.deepEqual(rows.map(r=>r[1]),['jxl_dec.js','jxl_dec.wasm','jxl_enc.js','jxl_enc.wasm','jxl.LICENSE']);
 for(const [,name,size,sha]of rows){const bytes=await readFile(new URL('../../web/vendor/'+name,import.meta.url));assert.equal(bytes.length,Number(size),name);assert.equal(createHash('sha256').update(bytes).digest('hex'),sha,name);}
 assert.match(notice,/sha512-IVOPTneyOd9eBAuow\+FnCYIP6wkIc7CjrCDnZGiqAPyJ63vMVxv3zoWiucGiZVh6u9vi\/l40AkcS9QwkoVSAqA==/);
 for(const part of['libjxl LICENSE (BSD-3-Clause)','libjxl PATENTS','brotli LICENSE (MIT)','skcms LICENSE (BSD-3-Clause)','highway LICENSE (Apache-2.0)'])assert.ok(notice.includes(part),part);
});
// 16- and 32-bit bitmaps: masks (BI_BITFIELDS, after a 40-byte header or inside a 108-byte one) or Windows' defaults.
function deep({bits,width,height,masks=null,header=40,topDown=false,value,tail=[]}){
 const stride=Math.ceil(width*bits/32)*4,fields=masks&&header===40?12:0,start=14+header+fields,out=new Uint8Array(start+stride*height+tail.length),v=new DataView(out.buffer);
 out[0]=0x42;out[1]=0x4d;v.setUint32(2,out.length,true);v.setUint32(10,start,true);v.setUint32(14,header,true);v.setInt32(18,width,true);v.setInt32(22,topDown?-height:height,true);v.setUint16(26,1,true);v.setUint16(28,bits,true);v.setUint32(30,masks?3:0,true);v.setUint32(34,stride*height,true);
 if(masks)masks.forEach((m,i)=>v.setUint32(54+i*4,m,true));
 for(let y=0;y<height;y++){const row=start+(topDown?y:height-1-y)*stride;for(let x=0;x<width;x++){const n=value(x,y);if(bits===16)v.setUint16(row+x*2,n,true);else v.setUint32(row+x*4,n,true);}}
 out.set(tail,out.length-tail.length);return out;
}
test('16- and 32-bit bitmaps: every channel and the unused bits come back exactly, as alpha when they vary',()=>{
 const n16=(x,y)=>(x*977+y*131)&0x7fff;
 assert.equal(roundTrip(deep({bits:16,width:9,height:5,value:n16})).recipe.alpha,undefined); //5-5-5, top bit always 0
 const top=roundTrip(deep({bits:16,width:9,height:5,value:(x,y)=>n16(x,y)|((x+y)%3?0x8000:0)})).recipe;assert.equal(top.alpha,true);
 assert.equal(roundTrip(deep({bits:16,width:7,height:3,value:(x,y)=>n16(x,y)|0x8000})).recipe.rest,1);
 const p565=roundTrip(deep({bits:16,width:6,height:4,masks:[0xf800,0x7e0,0x1f],value:(x,y)=>(x*4099+y*257)&0xffff,tail:[7]}));assert.equal(p565.recipe.tail,'07');
 const image=viewer(p565.jxl),n=(0*4099+0*257)&0xffff;assert.deepEqual(colourAt(image,0,0).slice(0,3),[(n>>11)<<3|(n>>11)>>2,((n>>5)&63)<<2|((n>>5)&63)>>4,(n&31)<<3|(n&31)>>2]);
 const n32=(x,y)=>((x*61+y*7)&255)<<16|((x*3+y*29)&255)<<8|((x*y*5+11)&255);
 assert.equal(roundTrip(deep({bits:32,width:5,height:5,value:n32})).recipe.rest,undefined); //fourth byte 0
 assert.equal(roundTrip(deep({bits:32,width:5,height:5,value:(x,y)=>(n32(x,y)|0x7f000000)>>>0})).recipe.rest,0x7f);
 const alpha=roundTrip(deep({bits:32,width:6,height:5,topDown:true,value:(x,y)=>(n32(x,y)|((x*40+y*9)&255)<<24)>>>0})).recipe;assert.equal(alpha.alpha,true);
 roundTrip(deep({bits:32,width:4,height:3,header:108,masks:[0xff00,0xff0000,0xff000000],value:(x,y)=>(n32(x,y)<<8|x+y)>>>0})); //masks in a V4 header, rest in the low byte
 for(const masks of[[0x3ff00000,0xffc00,0x3ff],[0xf0f0,0x0f00,0x000f],[0xff,0xff,0xff00]])reason(()=>browserPictureJxlLayout(deep({bits:32,width:2,height:2,masks,value:()=>0})),'bits');
});
// A photo's DIB as the game makes it (24 bits, bottom-up), the input of the photo writers (browser-photo-encoding.js).
const photoDib=(width,height,at)=>bitmap({bits:24,width,height,file:false,at});
const crcOf=(bytes,from,to)=>{let c=0xffffffff;for(let i=from;i<to;i++){c^=bytes[i];for(let k=0;k<8;k++)c=c&1?0xedb88320^(c>>>1):c>>>1;}return(c^0xffffffff)>>>0;};
const pngChunk=(type,data)=>{const out=new Uint8Array(12+data.length),w=new DataView(out.buffer);w.setUint32(0,data.length);out.set([...type].map(c=>c.charCodeAt(0)),4);out.set(data,8);w.setUint32(8+data.length,crcOf(out,4,8+data.length));return out;};
// A PNG of 8-bit RGB rows (raw: each row after its filter byte), its zlib stream in the given IDAT sizes.
const pngOf=(width,height,raw,{stream=zlibSync(raw),split=[stream.length],extra=[],colour=2}={})=>{const ihdr=new Uint8Array(13),v=new DataView(ihdr.buffer);v.setUint32(0,width);v.setUint32(4,height);ihdr[8]=8;ihdr[9]=colour;
 const parts=[];for(let at=0,i=0;i<split.length;at+=split[i++])parts.push(pngChunk('IDAT',stream.subarray(at,at+split[i])));
 return new Uint8Array(Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),pngChunk('IHDR',ihdr),...extra,...parts,pngChunk('IEND',new Uint8Array(0))]));};
test('PNG photos: the writer\'s file is rebuilt byte for byte, its IDAT chunks as they were; another PNG is not packed',()=>{
 for(const [w,h,at]of[[1,1,rgb],[17,9,rgb],[64,48,(x,y)=>[x*4,255-y*5,(x^y)&255]],[160,120,(x,y)=>(x+y)%7?[1,255,1]:rgb(x,y)],[300,200,(x,y)=>[(x*y)&255,(x*3)&255,(y*7)&255]]]){
  const png=encodePhotoPng(photoDib(w,h,at)),packed=roundTrip(png);assert.equal(packed.recipe.format,BROWSER_PICTURE_PNG_FORMAT);
  assert.deepEqual(Object.keys(packed.recipe).filter(k=>k!=='fixes'),['format','sha256','size','width','height','head']);
  const image=viewer(packed.jxl);assert.ok(colourAt(image,w-1,h-1).slice(0,3).every((c,i)=>Math.abs(c-at(w-1,h-1)[i])<=1));}
 // The same image data in three IDAT chunks (as another writer may split it): their sizes are kept.
 const raw=new Uint8Array(20*(3*30+1));for(let i=0;i<raw.length;i++)raw[i]=i%91?(i*37)&255:0;const stream=zlibSync(raw),split=[100,200,stream.length-300];
 assert.deepEqual(roundTrip(pngOf(30,20,raw,{split})).recipe.idat,split);roundTrip(pngOf(30,20,raw));
 // Not the writer's: other compression, a row filter, another chunk, another colour type.
 const level1=zlibSync(raw,{level:1});assert.ok(level1.length!==stream.length||level1.some((x,i)=>x!==stream[i]));assert.equal(browserPictureJxlPack(pngOf(30,20,raw,{stream:level1})),null);
 const filtered=raw.slice();filtered[91]=1;assert.equal(browserPictureJxlPack(pngOf(30,20,filtered)),null,'a row filter');
 assert.equal(browserPictureJxlPack(pngOf(30,20,raw,{extra:[pngChunk('tEXt',Uint8Array.of(65,0,66))]})),null,'a chunk the writer does not write');
 assert.equal(browserPictureJxlPack(pngOf(30,20,raw,{colour:6})),null);
 // The recipe is checked like a bitmap's.
 const p=browserPictureJxlPack(encodePhotoPng(photoDib(17,9,rgb)));
 for(const patch of[{head:p.recipe.head.slice(0,-2)},{head:p.recipe.head.replace(/^89/,'88')},{idat:[1]},{idat:[0,5]},{extra:1},{bits:24},{width:18}])reason(()=>browserPictureJxlUnpack({recipe:{...p.recipe,...patch},jxl:p.jxl}),'recipe');
 reason(()=>browserPictureJxlUnpack({recipe:{...p.recipe,idat:[5,6]},jxl:p.jxl}),'checksum');reason(()=>browserPictureJxlUnpack({recipe:{...p.recipe,size:p.recipe.size+1},jxl:p.jxl}),'checksum');
});
test('gallery PNG rebuild writes the compressed bytes directly into the returned file',async()=>{
 await loadBrowserPictureJxl({encoder:true});
 const width=11,height=7,row=width*3+1,raw=Uint8Array.from({length:row*height},(_,i)=>i%row?i*71&255:0);
 const stream=zlibSync(raw);
 for(const split of [[stream.length],[5,stream.length-5]]){
  const png=pngOf(width,height,raw,{stream,split}),packed=browserPictureJxlPack(png);
  let intermediateBytes=0,rebuilt;const set=Uint8Array.prototype.set;
  try{
   Uint8Array.prototype.set=function(source,offset){
    if(offset===8&&this.length===source.length+12&&this[4]===73&&this[5]===68&&this[6]===65&&this[7]===84)intermediateBytes+=source.length;
    return set.call(this,source,offset);
   };
   rebuilt=browserPictureJxlUnpack(packed);
  }finally{Uint8Array.prototype.set=set;}
  assert.deepEqual(rebuilt,png);assert.equal(intermediateBytes,0);
  rebuilt.fill(0);
  assert.deepEqual(browserPictureJxlUnpack(packed),png,'the downloaded bytes are independently owned');
 }
});
test('the vendored deflate still gives the photo writer\'s PNG bytes (PNG photos are rebuilt with it; a refresh of fflate must keep them)',()=>{
 assert.equal(createHash('sha256').update(encodePhotoPng(photoDib(64,48,(x,y)=>[x*4,y*5,(x*y)&255]))).digest('hex'),'87459cfb15de358637f39f4ee3e34185218835597a761ff940766f279440a983');
});
test('GIF photos: the writer\'s file is rebuilt byte for byte, exact colours or quantized; another GIF is not packed',()=>{
 const few=(x,y)=>[[0,0,0],[255,255,255],[1,255,1],[200,10,10],[0,0,0]][(x+y*3)%5],many=(x,y)=>[x*5&255,y*3&255,(x*y)&255];
 for(const [w,h,at]of[[1,1,few],[10,7,few],[33,21,many],[120,90,many],[5,4,(x,y)=>x?[9,9,9]:[0,0,0]]]){const packed=roundTrip(encodePhotoGif(photoDib(w,h,at)));assert.equal(packed.recipe.format,BROWSER_PICTURE_GIF_FORMAT);}
 // Not the writer's: other LZW codes, an extension block, an interlaced image.
 const gif=encodePhotoGif(photoDib(10,7,few)),start=13+(2<<(gif[10]&7))*3+11;
 const n=gif[start],split=new Uint8Array(Buffer.concat([gif.subarray(0,start),Buffer.from([10]),gif.subarray(start+1,start+11),Buffer.from([n-10]),gif.subarray(start+11)])); //the same LZW data in two sub-blocks
 assert.ok(n>20);assert.equal(browserPictureJxlPack(split),null);
 assert.equal(browserPictureJxlPack(new Uint8Array(Buffer.concat([gif.subarray(0,start-11),Buffer.from([0x21,0xf9,4,0,0,0,0,0]),gif.subarray(start-11)]))),null);
 const laced=gif.slice();laced[start-2]=0x40;assert.equal(browserPictureJxlPack(laced),null);
 const q=browserPictureJxlPack(gif);
 for(const patch of[{head:q.recipe.head.slice(2)},{head:q.recipe.head.replace(/^47/,'48')},{defaults:[999]},{indices:[0]},{bits:8},{pad:'00'},{height:8}])reason(()=>browserPictureJxlUnpack({recipe:{...q.recipe,...patch},jxl:q.jxl}),'recipe');
});
test('a picture over a band is packed as bands of rows, each its own codestream; the tree\'s pictures never are',async()=>{
 const width=320,rows=Math.floor(BROWSER_PICTURE_JXL_BAND/width),height=rows+150,big=bitmap({bits:24,width,height,at:(x,y)=>(x*7+y*13)%997?[x&255,y&255,(x*y)&255]:[1,255,1]});
 const packed=roundTrip(big);assert.equal(packed.recipe.band,rows);assert.equal(packed.recipe.streams.length,2);assert.equal(packed.recipe.streams.reduce((a,b)=>a+b),packed.jxl.length);
 assert.ok(packed.recipe.fixes.some((v,i)=>i%4===0&&v>=rows*width),'fixes count from the top left across bands');
 assert.deepEqual(await browserPictureJxlUnpackTurns(readBrowserPictureJxlPackage(writeBrowserPictureJxlPackage(packed))),big);
 const turned=await browserPictureJxlPackTurns(big);assert.deepEqual(turned.recipe,packed.recipe);assert.deepEqual(turned.jxl,packed.jxl);
 const bad=patch=>reason(()=>browserPictureJxlUnpack({recipe:{...packed.recipe,...patch},jxl:packed.jxl}),'recipe');
 bad({band:0});bad({band:height});bad({streams:[packed.jxl.length]});bad({streams:[...packed.recipe.streams,1]});bad({streams:undefined});
 reason(()=>browserPictureJxlUnpack({recipe:{...packed.recipe,band:rows+1},jxl:packed.jxl}),'dimensions');
 assert.throws(()=>browserPictureJxlUnpack({recipe:{...packed.recipe,streams:[packed.recipe.streams[0]+1,packed.recipe.streams[1]-1]},jxl:packed.jxl}),e=>['codestream','corrupt'].includes(e.reason));
 reason(()=>browserPictureJxlUnpack({recipe:{...packed.recipe,streams:undefined,band:undefined},jxl:packed.jxl}),'dimensions');
 assert.equal(browserPictureJxlPack(big,{trusted:true}).recipe.band,undefined,'trusted: one codestream');
 // One encoder and one decoder for the whole job, whatever the number of bands: an instance made for each band kept
 // its memory until a garbage collection.
 const Real=WebAssembly.Instance;let made=0;WebAssembly.Instance=class extends Real{constructor(...given){super(...given);made++;}};
 try{assert.ok(browserPictureJxlPack(big,{thumb:64}).thumb);assert.equal(made,2,'a pack with its rebuild check and thumbnail');made=0;
  await browserPictureJxlPackTurns(big);assert.equal(made,2);made=0;browserPictureJxlUnpack(packed);assert.equal(made,1,'an unpack');}finally{WebAssembly.Instance=Real;}
});
test('thumbnails: a small opaque JPEG XL picture fitted in the asked size, made with the package or from it',async()=>{
 const dib=photoDib(200,100,(x,y)=>x<100?[200,0,0]:[0,0,200]),{thumb,recipe}=browserPictureJxlPack(dib,{thumb:160});
 const small=browserPictureJxlPixels(thumb);assert.deepEqual([small.width,small.height],[160,80]);assert.deepEqual(Array.from(small.rgba.subarray(0,4)),[200,0,0,255]);assert.deepEqual(Array.from(small.rgba.subarray(159*4,160*4)),[0,0,200,255]);
 assert.deepEqual([browserPictureJxlPixels(browserPictureJxlPack(photoDib(20,10,rgb),{thumb:160}).thumb).width,browserPictureJxlPixels(browserPictureJxlPack(photoDib(20,10,rgb),{thumb:160}).thumb).height],[20,10],'never enlarged');
 assert.deepEqual(await browserPictureJxlThumbTurns(readBrowserPictureJxlPackage(writeBrowserPictureJxlPackage(browserPictureJxlPack(dib))),160),thumb);
 for(const bytes of[encodePhotoPng(dib),encodePhotoGif(dib)])assert.equal(browserPictureJxlPixels(browserPictureJxlPack(bytes,{thumb:64}).thumb).width,64);
 assert.equal(recipe.thumb,undefined,'the thumbnail is not part of the recipe');
});
test('a Transparent photo (an RGBA PNG) is rebuilt byte for byte with its alpha in the picture, and its thumbnail is see-through too',async()=>{
 const w=200,h=100,dib=photoDib(w,h,(x,y)=>x<100?[200,0,0]:[255,251,240]),clear=Uint8Array.from({length:w*h},(_,p)=>Number(p%w>=100)),png=encodePhotoPng(dib,{width:w,height:h,clear});assert.equal(png[25],6);
 const made=browserPictureJxlPack(png,{thumb:160});assert.equal(made.recipe.format,BROWSER_PICTURE_PNG_FORMAT);assert.deepEqual(browserPictureJxlUnpack({recipe:made.recipe,jxl:made.jxl}),png);
 assert.deepEqual(await browserPictureJxlUnpackTurns(readBrowserPictureJxlPackage(writeBrowserPictureJxlPackage(made))),png);
 const shown=viewer(made.jxl);assert.deepEqual(colourAt(shown,10,10),[200,0,0,255]);assert.equal(colourAt(shown,150,10)[3],0,'the picture itself carries the alpha');
 const small=browserPictureJxlPixels(made.thumb);assert.deepEqual([small.width,small.height],[160,80]);assert.deepEqual(Array.from(small.rgba.subarray(0,4)),[200,0,0,255]);assert.equal(small.rgba[159*4+3],0,'clear in the thumbnail');
 assert.deepEqual(await browserPictureJxlThumbTurns(readBrowserPictureJxlPackage(writeBrowserPictureJxlPackage(made)),160),made.thumb);
 // An edge pixel of the thumbnail mixes only the drawn colours: half as opaque, not tinted by the fill.
 const edge=browserPictureJxlPixels(browserPictureJxlPack(encodePhotoPng(photoDib(4,2,(x)=>x<1?[10,20,30]:[255,255,255]),{width:4,height:2,clear:Uint8Array.of(0,1,1,1,0,1,1,1)}),{thumb:2}).thumb);assert.deepEqual(Array.from(edge.rgba.subarray(0,8)),[10,20,30,128,0,0,0,0]);
 // The recipe still refuses a head that is neither form, and an opaque photo's package is what it was.
 const bad={...made.recipe,head:made.recipe.head.slice(0,50)+'04'+made.recipe.head.slice(52)};assert.throws(()=>browserPictureJxlUnpack({recipe:bad,jxl:made.jxl}),e=>e.reason==='recipe');
 const opaque=browserPictureJxlPack(encodePhotoPng(dib));assert.equal(viewer(opaque.jxl).data.every((x,i)=>i%4!==3||x===255),true);
});
