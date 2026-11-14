import test from 'node:test';import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {BROWSER_PICTURE_JXL_FORMAT,BROWSER_PICTURE_JXL_LIMITS,BROWSER_PICTURE_JXL_SETTINGS,loadBrowserPictureJxl,browserPictureJxlLayout,browserPictureJxlPack,browserPictureJxlUnpack,writeBrowserPictureJxlPackage,readBrowserPictureJxlPackage} from '../web/browser-picture-jxl.js';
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
const viewer=await(async()=>{const factory=(await import('../web/vendor/jxl_dec.js')).default,module=await WebAssembly.compile(await readFile(new URL('../web/vendor/jxl_dec.wasm',import.meta.url)));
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
  ['compression',bitmap({...ok,compression:1})],['compression',bitmap({...ok,bits:32,palette:[],compression:3,at:()=>0})],
  ['bits',bitmap({...ok,bits:16,palette:[],at:()=>0})],['bits',bitmap({...ok,bits:32,palette:[],at:()=>0})],['bits',bitmap({...ok,bits:2})],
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
 const notice=await readFile(new URL('../web/vendor/jxl-third-party.LICENSE',import.meta.url),'utf8');
 const rows=[...notice.matchAll(/^ {2}(jxl\S*) +(\d+) bytes {2}SHA-256 ([0-9a-f]{64}) {2}package\/\S+$/gm)];
 assert.deepEqual(rows.map(r=>r[1]),['jxl_dec.js','jxl_dec.wasm','jxl_enc.js','jxl_enc.wasm','jxl.LICENSE']);
 for(const [,name,size,sha]of rows){const bytes=await readFile(new URL('../web/vendor/'+name,import.meta.url));assert.equal(bytes.length,Number(size),name);assert.equal(createHash('sha256').update(bytes).digest('hex'),sha,name);}
 assert.match(notice,/sha512-IVOPTneyOd9eBAuow\+FnCYIP6wkIc7CjrCDnZGiqAPyJ63vMVxv3zoWiucGiZVh6u9vi\/l40AkcS9QwkoVSAqA==/);
 for(const part of['libjxl LICENSE (BSD-3-Clause)','libjxl PATENTS','brotli LICENSE (MIT)','skcms LICENSE (BSD-3-Clause)','highway LICENSE (Apache-2.0)'])assert.ok(notice.includes(part),part);
});
