import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createNativeRuntimeMemory,nativeRuntimeSpan} from '../../web/shared/native-runtime-memory.js';
import {createNativeHeapRecordViews,nativeHeapRecordHasDirectFields} from '../../web/petz/native-actor-storage.js';
import {copyNativeTextureBytes} from '../../web/petz/native-texture-images.js';
import {createNativeTextureSpritePixels} from '../../web/petz/native-texture-sprite-pixels.js';
import {createNativeTextureSprite} from '../../web/petz/native-texture-sprite.js';

// Differential gate for native-texture-sprite-pixels-kernel.js: each seeded
// case draws one sprite frame twice, on twin heaps. One heap is ordinary, so
// the run decoder takes the kernel; the other heap's bytes method is an
// identical wrapper, so the sprite has no span and the checked loop runs.
// Results, failures, destination bytes, all heap bytes and view calls must match.
const rng=seed=>()=>((seed=Math.imul(seed^(seed>>>15),0x2c1b3c6d)+0x6d2b79f5|0)>>>0)/4294967296;
const FAULTS=['none','palette-null','palette-short','free-sprite','move-encoded','rewrite-descriptor','null-encoded','palette-aliases-destination','destination-in-heap','destination-over-descriptors'];
function scene(seed,checked){
 const r=rng(seed),int=n=>Math.floor(r()*n),small=()=>int(2)?int(8):int(256),buffers=[new ArrayBuffer(1<<20),new ArrayBuffer(1<<12)],next=[0,0];let region=0;
 // The sprite record lives in a second buffer, so a destination can share the descriptors' buffer alone.
 const memory=createNativeRuntimeMemory({allocateBytes:n=>{const view=new Uint8Array(buffers[region],next[region],n);next[region]+=(n+7)&~7;return view;}});
 if(checked){const bytes=memory.bytes;memory.bytes=function(...a){return bytes.apply(this,a);};}
 const world={...memory.hostServices},alloc=n=>{const raw=world.allocateNativePetConstruction(n);memory.bytes(raw).fill(0);return raw;};
 // Half the frames are long enough for the kernel (256 encoded bytes or more).
 const fault=FAULTS[int(FAULTS.length)],big=int(2)===0,mode=1+int(4)+(int(12)===0?4:0),width=int(9)===0?0:big?16+int(24):1+int(6),height=big?8+int(8):1+int(5);
 // Encoded runs: each run is a control byte and its payload, ending at the frame length.
 const runs=[];for(let n=big?(width*height)>>1:1+int(2*height+2);n>0;n--){
  // Mostly short runs that fit the destination; some of any length.
  const control=int(6)===0?int(256):(int(4)<<6)|(1+int(3)),count=(control&(mode===3?63:127))||(mode===3?64:128);
  runs.push(control);const literal=int(8)===0?Math.min(count,1+int(4)):count;
  if(mode===1&&!(control&128))for(let i=0;i<literal;i++)runs.push(small());
  else if(mode===2&&!(control&128))for(let i=0;i<literal*3;i++)runs.push(int(256));
  else if(mode===3&&(control>>>6))for(let i=0;i<literal*3;i++)runs.push(int(256));
  else if(mode===4)for(let i=0;i<literal;i++)runs.push(int(3)===0?253:small());
 }
 const lead=int(3)*4,encoded=alloc(lead+4+runs.length+int(6)),encodedBytes=memory.bytes(encoded);
 new DataView(encodedBytes.buffer,encodedBytes.byteOffset).setUint32(lead,4+runs.length-int(2)*int(3),true);encodedBytes.set(runs,lead+4);
 const other=alloc(encodedBytes.length);memory.bytes(other).set(encodedBytes);memory.bytes(other)[lead+4]=int(256);
 const descriptors=alloc(48),d=new DataView(memory.bytes(descriptors).buffer,memory.bytes(descriptors).byteOffset,48);
 for(const at of [0,24]){d.setUint16(at+8,height,true);d.setUint16(at+10,width,true);d.setUint32(at+12,lead,true);d.setUint32(at+20,mode,true);}
 region=1;const raw=alloc(0x20);region=0;const views=createNativeHeapRecordViews(memory,raw);views.pointers.add(8);views.pointers.add(0x18);
 const sprite=views.record(0,0x20);sprite.field8=encoded;sprite.field18=descriptors;sprite.field1c=2;
 const stride=3*(width+2+int(3)),rows=height+1+int(3),events=[];
 const area={field0:int(3),field4:int(2)*int(2),field8:0,fieldc:0},point=int(2)?null:{field0:int(2),field4:int(2)};
 // Over the descriptors, the first pixels written land on frame 1's width and offset.
 const first=(rows-1-area.field4+(point?point.field4:0))*stride+3*(area.field0-(point?point.field0:0));
 const descriptorsAt=memory.bytes(descriptors).byteOffset,destination=fault==='destination-in-heap'?memory.bytes(alloc(stride*rows))
  :fault==='destination-over-descriptors'?new Uint8Array(buffers[0],Math.max(0,descriptorsAt+34-int(4)-first),stride*rows)
  :new Uint8Array(Math.max(1,stride*rows-int(2)*int(8)));
 if(fault!=='destination-over-descriptors')for(let i=0;i<destination.length;i++)destination[i]=int(256);
 const palette=new Uint8Array(1024);for(let i=0;i<1024;i++)palette[i]=int(256);
 let paletteCalls=0;
 const surface={},api=createNativeTextureSpritePixels(world,{
  lock(){events.push('lock');return destination;},stride(){events.push('stride');return stride;},
  origin(_s,out){events.push('origin');return Object.assign(out,{field0:0,field4:0});},
  rectangle(_s,out){events.push('rectangle');return Object.assign(out,{field0:0,field4:0,field8:stride/3,fieldc:rows});},
  bitDepth(){events.push('depth');return 24;},unlock(){events.push('unlock');},
  palette(){events.push('palette');paletteCalls++;
   if(fault==='palette-null')return null;
   if(fault==='palette-short')return palette.subarray(0,4*int(8)+int(4));
   if(fault==='free-sprite')world.freeNativePetConstruction(raw);
   if(fault==='move-encoded')sprite.field8=other;
   if(fault==='rewrite-descriptor'){d.setUint32(24+12,int(2)?lead+int(3):0,true);d.setUint16(24+10,int(4),true);}
   if(fault==='null-encoded')sprite.field8=null;
   if(fault==='palette-aliases-destination')return destination.subarray(0);
   return palette;}});
 const draw=()=>{try{return{value:api.blit(sprite,1,surface,area,point)};}catch(error){return{error:error.message};}};
 return {big:runs.length>=260,draw,heap:()=>buffers.map(b=>new Uint8Array(b).slice()),destination,events,paletteCalls:()=>paletteCalls,memory,sprite,fault};
}

test('the texture sprite run kernel matches the checked run decoder over seeded runs and faults',()=>{
 let kernels=0,drawn=0;const outcomes=new Map();
 for(let seed=1;seed<=3000;seed++){
  const a=scene(seed,false),b=scene(seed,true);
  if(a.big&&nativeRuntimeSpan(a.sprite)!==null&&!a.fault.startsWith('destination'))kernels++;
  assert.equal(nativeRuntimeSpan(b.sprite),null,'the twin takes the checked loop');
  const x=a.draw(),y=b.draw();
  assert.deepEqual(x,y,`seed ${seed} outcome (${a.fault})`);
  assert.deepEqual(a.destination,b.destination,`seed ${seed} destination`);
  assert.deepEqual(a.heap(),b.heap(),`seed ${seed} heap`);
  assert.deepEqual(a.events,b.events,`seed ${seed} calls`);
  assert.deepEqual(a.memory.stackDiagnostics(),b.memory.stackDiagnostics());
  if(x.value===true)drawn++;
  const key=x.error?x.error.replace(/0x[0-9a-f]+/g,''):String(x.value);outcomes.set(key,(outcomes.get(key)??0)+1);
 }
 assert.ok(kernels>900&&drawn>400,`kernel cases ${kernels}, drawn ${drawn}`);
 // Every failure the checked loop can raise is reached.
 for(const pattern of [/in-bounds encoded or pixel access/,/comparable live encoded allocation/,/nonzero run row divisor/,/freed/])
  assert.ok([...outcomes.keys()].some(k=>pattern.test(k)),`reaches ${pattern}: ${[...outcomes.keys()].join(' | ')}`);
});

// A run ending exactly one byte beyond the destination must fail on that
// byte, preserving every earlier store and leaving the surface locked.
function finalByteScene(mode,short,checked,paletteLength=8,repeat=1,alias=false,mutation=null){
 const memory=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)});
 if(checked){const bytes=memory.bytes;memory.bytes=function(...args){return bytes.apply(this,args);};}
 const world={...memory.hostServices},alloc=n=>world.allocateNativePetConstruction(n),width=130*repeat,stride=(width+1)*3;
 const runs=[];for(let i=0;i<130;i++){
  if(mode===2){
   const count=mutation==='mixed'?[24,2,8,8,8][i%5]:repeat;
   runs.push(count&127);
   for(let j=0;j<count*3;j++)runs.push((i*31+j*23)&255);
  }else if(mutation==='transparent-literal'){
   runs.push(repeat&127);
   for(let j=0;j<repeat;j++)runs.push(i===0||i===1&&j<31||i===2&&j===0||j>=4&&j<8||j===9?253:(j*13+i)%253);
  }else if(mode===3&&repeat>1){
   runs.push((i%2===0?0x40:0x80)|(repeat&63));
   for(let j=0;j<repeat*3;j++)runs.push((i*11+j*67)&255);
  }else runs.push(...(mode===4?[0x80|(repeat&127),1]:mode===3?[0x41,12,24,36]:[repeat&127,...Array(repeat).fill(1)]));
 }
 const sourceOverlap=mutation==='source-overlap',lead=sourceOverlap?stride-20:0,destinationLength=stride+width*3-Number(short);
 const source=alloc(sourceOverlap?Math.max(lead+4+runs.length,destinationLength):4+runs.length),encoded=memory.bytes(source);new DataView(encoded.buffer,encoded.byteOffset).setUint32(lead,4+runs.length,true);encoded.set(runs,lead+4);
 const rawDescriptors=alloc(24),descriptors=memory.bytes(rawDescriptors),d=new DataView(descriptors.buffer,descriptors.byteOffset,24);
 d.setUint16(8,1,true);d.setUint16(10,width,true);d.setUint32(12,lead,true);d.setUint32(20,mode,true);
 const raw=alloc(0x20),records=createNativeHeapRecordViews(memory,raw);records.pointers.add(8);records.pointers.add(0x18);
 const sprite=records.record(0,0x20);sprite.field8=source;sprite.field18=rawDescriptors;sprite.field1c=1;
 const destination=sourceOverlap?encoded.subarray(0,destinationLength):new Uint8Array(mutation==='shared-destination'?new SharedArrayBuffer(destinationLength):destinationLength).fill(9);
 const palette=new Uint8Array(mutation==='shared-palette'?new SharedArrayBuffer(paletteLength):paletteLength);palette.set([12,24,36,0].slice(0,paletteLength-4),4);
 if(alias)for(let i=0;i<destination.length;i++)destination[i]=i%251;
 const events=[],views={lock(){events.push('lock');return destination;},stride:()=>stride,
  origin:(_s,out)=>Object.assign(out,{field0:0,field4:0}),rectangle:(_s,out)=>Object.assign(out,{field0:0,field4:0,field8:width+1,fieldc:2}),
  bitDepth:()=>24,palette(){events.push('palette');
   if(mutation==='zero-width')d.setUint16(10,0,true);
   if(mutation==='null-source')sprite.field8=null;
   return alias?destination.subarray(stride-5):palette;},unlock(){events.push('unlock');}};
 const draw=(frame=0)=>createNativeTextureSpritePixels(world,views).blit(sprite,frame,{}, {field0:0,field4:0},null);
 assert.equal(nativeRuntimeSpan(sprite)===null,checked);
 return {draw,destination,events,memory,stride,sprite,views};
}

test('authored short BGR sprite runs copy unaligned words and exact byte tails',()=>{
 for(const repeat of [4,5,6,7,16]){
  const fast=finalByteScene(2,false,false,1024,repeat),checked=finalByteScene(2,false,true,1024,repeat);
  const expected=fast.destination.slice();
  for(let i=0;i<130;i++)for(let j=0;j<repeat*3;j++)expected[fast.stride+i*repeat*3+j]=(i*31+j*23)&255;
  assert.equal(checked.draw(),true);
  const buffer=fast.destination.buffer,write=DataView.prototype.setUint32;
  let packed=0;
  try{
   DataView.prototype.setUint32=function(...args){if(this.buffer===buffer)packed++;return write.apply(this,args);};
   assert.equal(fast.draw(),true);
  }finally{DataView.prototype.setUint32=write;}
  assert.deepEqual(fast.destination,expected);assert.deepEqual(fast.destination,checked.destination);assert.deepEqual(fast.events,checked.events);
  assert.equal(packed,130*Math.floor(repeat*3/4));
 }
});
test('consecutive BGR runs reuse private views only within the same draw',()=>{
 for(const mutation of ['mixed','shared-destination'])for(const short of [false,true]){
  const make=checked=>finalByteScene(2,short,checked,1024,10,false,mutation);
  const fast=make(false),checked=make(true);
  const draw=f=>short?assert.throws(()=>f.draw(),/in-bounds/):assert.equal(f.draw(),true);
  const own=Object.hasOwn;
  let checks=0;
  try{
   Object.hasOwn=(value,key)=>{
    if(value===fast.destination&&key==='constructor')checks++;
    return own(value,key);
   };
   draw(fast);
  }finally{Object.hasOwn=own;}
  draw(checked);
  assert.deepEqual(fast.destination,checked.destination);
  assert.deepEqual(fast.events,checked.events);
  // Each group contains one bulk copy, two pixels, then three short
  // word copies. The first word copy checks the private destination.
  if(mutation==='mixed')assert.equal(checks,26);
  if(!short){
   fast.sprite.field8[5]^=255;checked.sprite.field8[5]^=255;
   fast.destination.fill(3);checked.destination.fill(3);
   draw(fast);draw(checked);
   assert.deepEqual(fast.destination,checked.destination);
  }
 }
});
test('indexed sprite runs reuse private views only after the palette callback and within one draw',()=>{
 for(const mode of [1,4]){
  const [fast,checked]=[false,true].map(check=>finalByteScene(mode,false,check,1024,64,false,'transparent-literal'));
  for(const offset of [0,83]){
   const palette=Uint8Array.from({length:1024},(_,i)=>(i+offset)&255);
   for(const f of [fast,checked]){
    f.views.palette=()=>{f.events.push('palette');return palette;};
    f.destination.fill(17);
   }
   const own=Object.hasOwn;
   let checks=0;
   try{
    Object.hasOwn=(value,key)=>{
     if(value===palette&&key==='byteLength')checks++;
     return own(value,key);
    };
    assert.equal(fast.draw(),true);
   }finally{Object.hasOwn=own;}
   assert.equal(checked.draw(),true);
   assert.deepEqual(fast.destination,checked.destination);
   assert.deepEqual(fast.events,checked.events);
   // The palette opens during a run. Only the next run can keep
   // the views after rereading the descriptor and live source.
   assert.equal(checks,2);
  }
 }
});
test('authored transparent sprite literals defer the palette and preserve embedded holes',()=>{
 const scenes=[false,true].map(checked=>finalByteScene(4,false,checked,1024,32,false,'transparent-literal'));
 const palette=Uint8Array.from({length:1024},(_,i)=>(i*41+11)&255);
 for(const f of scenes){
  const source=f.sprite.field8;
  f.views.palette=()=>{f.events.push('palette');source[5+66]=17;return palette;};
 }
 const [fast,checked]=scenes;assert.equal(checked.draw(),true);
 const input=fast.sprite.field8.buffer,out=fast.destination.buffer;
 const read=DataView.prototype.getUint32,write=DataView.prototype.setUint32;
 let indices=0,packed=0;
 try{
  DataView.prototype.getUint32=function(at,little){if(this.buffer===input&&at>=4)indices++;return read.call(this,at,little);};
  DataView.prototype.setUint32=function(...args){if(this.buffer===out)packed++;return write.apply(this,args);};
  assert.equal(fast.draw(),true);
 }finally{DataView.prototype.getUint32=read;DataView.prototype.setUint32=write;}
 assert.deepEqual(fast.destination,checked.destination);assert.deepEqual(fast.events,checked.events);
 assert.equal(fast.events.filter(event=>event==='palette').length,1);
 // The first two literals scan eight groups each before the first visible index.
 assert.deepEqual([indices,packed],[16+128*8,128*6*3]);
});
test('authored transparent sprite frames skip complete literal words without opening the palette',()=>{
 const repeat=128,scenes=[false,true].map(checked=>finalByteScene(4,false,checked,1024,repeat,false,'transparent-literal'));
 for(const scene of scenes){
  const source=scene.sprite.field8;
  for(let run=0;run<130;run++)source.fill(253,5+run*(repeat+1),5+run*(repeat+1)+repeat);
  scene.views.palette=()=>{throw Error('transparent frame requested a palette');};
 }
 const [fast,checked]=scenes;assert.equal(checked.draw(),true);
 const source=fast.sprite.field8.buffer,read=DataView.prototype.getUint32;let groups=0;
 try{
  DataView.prototype.getUint32=function(at,little){if(this.buffer===source&&at>=4)groups++;return read.call(this,at,little);};
  assert.equal(fast.draw(),true);
 }finally{DataView.prototype.getUint32=read;}
 assert.equal(groups,130*repeat/4);assert.deepEqual(fast.destination,checked.destination);
 assert.ok(fast.destination.every(value=>value===9));assert.deepEqual(fast.events,checked.events);
});
test('authored transparent sprite prefix preserves a palette write into the next encoded index',()=>{
 const scenes=[false,true].map(checked=>finalByteScene(4,false,checked,1024,16));
 for(const f of scenes){
  const shared=f.memory.hostServices.allocateNativePetConstruction(f.destination.length);
  const skips=127,prefix=8,visible=f.stride+(skips+prefix)*3;
  const nextIndex=4+skips*2+1+prefix+1,lead=visible-nextIndex;
  const encoded=[...Array.from({length:skips},()=>[0x81,253]).flat(),16,...Array(prefix).fill(253),1,...Array(7).fill(253)];
  new DataView(shared.buffer,shared.byteOffset).setUint32(lead,encoded.length+4,true);
  shared.set(encoded,lead+4);f.sprite.field8=shared;
  const table=f.sprite.field18;
  new DataView(table.buffer,table.byteOffset).setUint32(12,lead,true);
  f.views.lock=()=>{f.events.push('lock');return shared;};
  const palette=new Uint8Array(1024);palette.set([2,253,253,0,253,253,61,0],4);
  f.views.palette=()=>{f.events.push('palette');assert.equal(shared[visible],253);return palette;};
  assert.equal(f.draw(),true);
  // The first ink changes index 253 to 2. The next pixel must now draw colour 2.
  assert.deepEqual([...shared.subarray(visible,visible+6)],[2,253,253,253,253,61]);
 }
 assert.deepEqual(scenes[0].sprite.field8,scenes[1].sprite.field8);
 assert.deepEqual(scenes[0].events,['lock','palette','unlock']);
 assert.deepEqual(scenes[0].events,scenes[1].events);
});

test('authored translucent sprite runs pack both one-third blends and preserve partial stores',()=>{
 for(const short of [false,true]){
  const f=finalByteScene(3,short,false,1024,17),checked=finalByteScene(3,short,true,1024,17);
  for(let i=0;i<f.destination.length;i++)f.destination[i]=checked.destination[i]=(i*43+51)&255;
  const outcome=s=>{try{return s.draw();}catch(e){return e.message;}};
  const expected=outcome(checked),out=f.destination.buffer,set=DataView.prototype.setUint32;
  let writes=0,actual;
  try{
   DataView.prototype.setUint32=function(...args){if(this.buffer===out)writes++;return set.apply(this,args);};
   actual=outcome(f);
  }finally{DataView.prototype.setUint32=set;}
  assert.equal(actual,expected);
  if(short)assert.match(actual,/in-bounds/);else assert.equal(actual,true);
  assert.equal(writes,(short?129:130)*12);
  assert.deepEqual(f.destination,checked.destination);assert.deepEqual(f.events,checked.events);
 }
});
test('authored translucent sprite draws skip matching words in both blend directions',()=>{
 const repeat=16;
 const fast=finalByteScene(3,false,false,1024,repeat),checked=finalByteScene(3,false,true,1024,repeat);
 for(const f of [fast,checked]){
  for(let run=0;run<130;run++){
   const start=5+run*(1+repeat*3),out=f.stride+run*repeat*3;
   f.destination.set(f.sprite.field8.subarray(start,start+repeat*3),out);
   f.destination[out+7]^=255;
  }
 }
 assert.equal(checked.draw(),true);
 const buffer=fast.destination.buffer,write=DataView.prototype.setUint32;let writes=0;
 try{
  DataView.prototype.setUint32=function(...args){if(this.buffer===buffer)writes++;return write.apply(this,args);};
  assert.equal(fast.draw(),true);
 }finally{DataView.prototype.setUint32=write;}
 assert.deepEqual(fast.destination,checked.destination);assert.deepEqual(fast.events,checked.events);
 assert.equal(writes,130);
});

test('authored indexed sprite literals pack after the first live palette lookup',()=>{
 const fast=finalByteScene(1,false,false,1024,32),checked=finalByteScene(1,false,true,1024,32);
 const palette=Uint8Array.from({length:1024},(_,i)=>(i*47+(i>>>2))&255);
 for(const f of [fast,checked]){
  const src=f.sprite.field8;
  for(let run=0;run<130;run++)for(let i=0;i<32;i++)src[5+33*run+i]=(run*19+i*7)&255;
  f.views.palette=()=>{f.events.push('palette');src[6]=253;return palette;};
 }
 assert.equal(checked.draw(),true);
 const input=fast.sprite.field8.buffer,out=fast.destination.buffer;
 const get=DataView.prototype.getUint32,set=DataView.prototype.setUint32;
 let loads=0,stores=0;
 try{
  DataView.prototype.getUint32=function(at,little){if(this.buffer===input&&at>=4)loads++;return get.call(this,at,little);};
  DataView.prototype.setUint32=function(at,value,little){if(this.buffer===out)stores++;return set.call(this,at,value,little);};
  assert.equal(fast.draw(),true);
 }finally{DataView.prototype.getUint32=get;DataView.prototype.setUint32=set;}
 assert.deepEqual(fast.destination,checked.destination);assert.deepEqual(fast.events,checked.events);
 const groups=7+129*8;
 assert.deepEqual([loads,stores],[groups,groups*3]);
});

test('authored alternating sprite literals resolve two packed colours per run through native blit',()=>{
 const repeat=32,fast=finalByteScene(1,false,false,1024,repeat),checked=finalByteScene(1,false,true,1024,repeat);
 const palette=Uint8Array.from({length:1024},(_,i)=>(i*19+(i>>2)*47)&255);
 for(const f of [fast,checked]){
  const source=f.sprite.field8;
  for(let run=0;run<130;run++)for(let i=0;i<repeat;i++)source[5+run*(repeat+1)+i]=i%2?7:129;
  f.views.palette=()=>{f.events.push('palette');return palette;};
 }
 assert.equal(checked.draw(),true);
 const get=DataView.prototype.getUint32;let reads=0;
 try{
  DataView.prototype.getUint32=function(...args){if(this.buffer===palette.buffer)reads++;return get.apply(this,args);};
  assert.equal(fast.draw(),true);
 }finally{DataView.prototype.getUint32=get;}
 assert.deepEqual(fast.destination,checked.destination);assert.deepEqual(fast.events,checked.events);
 assert.equal(reads,130*2);
});

test('long repeated sprite colors resolve one palette pixel per run with checked raster parity',()=>{
 const text=readFileSync(new URL('../../web/petz/native-texture-sprite-pixels-kernel.js',import.meta.url),'utf8');
 const entry='const writeIndex=index=>{';assert.equal(text.split(entry).length,2);
 let resolutions=0;
 const kernel=new Function('nativeRuntimeSpan','nativeHeapRecordHasDirectFields','copyNativeTextureBytes','count',
  text.replace(/^import .*;\r?$/gm,'').replace('export function','function')
   .replace(entry,entry+'count();')+'\nreturn runNativeTextureSpriteKernel;'
 )(nativeRuntimeSpan,nativeHeapRecordHasDirectFields,copyNativeTextureBytes,()=>resolutions++);
 for(const [short,alias,mutation,want] of [
  [false,false,null,130],[true,false,null,129+128],[false,true,null,130*128],
  [false,false,'shared-palette',130*128],[false,false,'shared-destination',130*128],
 ]){
  resolutions=0;
  const f=finalByteScene(4,short,false,1024,128,alias,mutation),checked=finalByteScene(4,short,true,1024,128,alias,mutation);
  const src=f.sprite.field8,table=f.sprite.field18,d=new DataView(table.buffer,table.byteOffset,table.byteLength);
  const run=()=>kernel(f.views,f.sprite,table,d,src,f.destination,4,f.stride,src.length,f.stride,4);
  if(short){assert.throws(run,/in-bounds/);assert.throws(checked.draw,/in-bounds/);}
  else{assert.equal(run(),true);assert.equal(checked.draw(),true);}
  assert.deepEqual(f.destination,checked.destination);
  assert.deepEqual(f.events,['palette']);assert.equal(resolutions,want);
 }
});

test('long grey sprite runs fill the remaining bytes in one pass after the first checked pixel',async()=>{
 const repeat=128,fast=finalByteScene(4,false,false,1024,repeat),checked=finalByteScene(4,false,true,1024,repeat);
 const palette=new Uint8Array(1024);palette.set([71,71,71,0],4);
 for(const f of [fast,checked])f.views.palette=()=>{f.events.push('palette');return palette;};
 assert.equal(checked.draw(),true);
 const proto=Uint8Array.prototype,old=Object.getOwnPropertyDescriptor(proto,'fill'),fill=proto.fill,fills=[];
 let kernel;
 try{
  Object.defineProperty(proto,'fill',{configurable:true,writable:true,value:function(value,start,end){
   if(this===fast.destination)fills.push([value,start,end]);
   return fill.call(this,value,start,end);
  }});
  ({runNativeTextureSpriteKernel:kernel}=await import('../../web/petz/native-texture-sprite-pixels-kernel.js?count-grey-runs'));
 }finally{if(old)Object.defineProperty(proto,'fill',old);else delete proto.fill;}
 const src=fast.sprite.field8,table=fast.sprite.field18,d=new DataView(table.buffer,table.byteOffset,table.byteLength);
 assert.equal(kernel(fast.views,fast.sprite,table,d,src,fast.destination,4,fast.stride,src.length,fast.stride,4),true);
 assert.deepEqual(fast.destination,checked.destination);
 assert.deepEqual(fills,Array.from({length:130},(_,run)=>[71,fast.stride+run*repeat*3+3,fast.stride+(run+1)*repeat*3]));
});

test('animated sprite bounds and paint reuse live descriptor and encoded byte views across frame selections',()=>{
 const f=finalByteScene(4,false,false),sprite=f.sprite,api=createNativeTextureSprite({});
 const original=sprite.field8,alloc=f.memory.hostServices.allocateNativePetConstruction;
 const descriptors=alloc(48),encoded=alloc(original.length*2);
 encoded.set(original);encoded.set(original,original.length);
 for(let i=original.length+5;i<encoded.length;i+=2)encoded[i]=0;
 sprite.field8=encoded;
 descriptors.set(sprite.field18);descriptors.set(sprite.field18,24);sprite.field18=descriptors;sprite.field1c=2;
 const fields=new DataView(descriptors.buffer,descriptors.byteOffset,48);fields.setUint32(24+12,original.length,true);
 const NativeView=globalThis.DataView,constructions=[];
 const bytesBefore=encoded.slice();
 try{
  globalThis.DataView=new Proxy(NativeView,{construct(target,args){
   if(args[0]===descriptors.buffer||args[0]===encoded.buffer)constructions.push(args[0]);
   return Reflect.construct(target,args);
  }});
  for(const frame of [0,1,0,1]){
   const x=7+frame;fields.setInt16(24*frame,x,true);
   assert.deepEqual(api.frameRectangle(sprite,{},frame),{field0:x,field4:0,field8:x+130,fieldc:1});
   f.destination.fill(9);assert.equal(f.draw(frame),true);
   const expected=new Uint8Array(f.destination.length).fill(9);
   for(let i=0;i<130;i++)expected.set(frame?[0,0,0]:[12,24,36],f.stride+i*3);
   assert.deepEqual(f.destination,expected);
  }
 }finally{globalThis.DataView=NativeView;}
 assert.deepEqual(encoded,bytesBefore);
 assert.ok(constructions.length<=2,`four frames constructed ${constructions.length} views over the same two backings`);
});

test('the texture sprite kernel fails at the exact final destination byte with the checked store prefix',()=>{
 for(const mode of[1,3,4])for(const short of[false,true]){
  const a=finalByteScene(mode,short,false),b=finalByteScene(mode,short,true);
  for(const f of[a,b]){
   if(short)assert.throws(f.draw,/in-bounds encoded or pixel access/);
   else assert.equal(f.draw(),true);
   assert.equal(f.events.includes('unlock'),!short);
   assert.deepEqual(f.memory.stackDiagnostics(),{frames:0,bytes:0});
   const triple=mode===3?[10,14,18]:[12,24,36];
   assert.ok(f.destination.subarray(0,f.stride).every(n=>n===9));
   for(let i=f.stride;i<f.destination.length;i++)assert.equal(f.destination[i],triple[(i-f.stride)%3]);
  }
  assert.deepEqual(a.destination,b.destination);assert.deepEqual(a.events,b.events);
 }
});

// A palette that ends inside the drawn entry fails on its first missing
// component, after the earlier components' stores (index 1 of 5 or 6 bytes).
test('the texture sprite kernel fails on a palette entry cut short with the checked store prefix',()=>{
 for(const mode of[1,4])for(const length of[5,6]){
  const a=finalByteScene(mode,false,false,length),b=finalByteScene(mode,false,true,length);
  for(const f of[a,b])assert.throws(f.draw,/in-bounds encoded or pixel access/);
  assert.deepEqual(a.destination,b.destination);assert.deepEqual(a.events,b.events);
  assert.deepEqual([...a.destination.subarray(a.stride,a.stride+3)],length===5?[12,9,9]:[12,24,9]);
 }
});

test('long indexed runs preserve checked pixels, aliased palette reads and partial failure stores',()=>{
 for(const mode of[1,4])for(const repeat of[2,16,31,32,128])for(const short of[false,true])for(const alias of[false,true])for(const paletteLength of[5,6,8,1023,1024]){
  const a=finalByteScene(mode,short,false,paletteLength,repeat,alias),b=finalByteScene(mode,short,true,paletteLength,repeat,alias);
  const outcome=f=>{try{return {value:f.draw()};}catch(error){return {error:error.message};}};
  const x=outcome(a),y=outcome(b);
  assert.deepEqual(x,y,`repeat ${repeat}, short ${short}, alias ${alias}, palette ${paletteLength}`);
  assert.equal(x.value===true,!short&&(alias||paletteLength>=8));
  assert.deepEqual(a.destination,b.destination);
  assert.deepEqual(a.events,b.events);
  assert.deepEqual(a.memory.stackDiagnostics(),b.memory.stackDiagnostics());
  assert.equal(a.events.filter(v=>v==='palette').length,1);
 }
});

test('long indexed runs reread fields changed by the initial palette callback',()=>{
 for(const mode of[1,4])for(const repeat of[32,128])for(const mutation of['zero-width','null-source']){
  const a=finalByteScene(mode,false,false,1024,repeat,false,mutation),b=finalByteScene(mode,false,true,1024,repeat,false,mutation);
  const outcome=f=>{try{return {value:f.draw()};}catch(error){return {error:error.message};}};
  const x=outcome(a);assert.deepEqual(x,outcome(b));
  assert.match(x.error,mutation==='zero-width'?/nonzero run row divisor/:/comparable live encoded allocation/);
  assert.deepEqual(a.destination,b.destination);assert.deepEqual(a.events,b.events);
  assert.deepEqual(a.memory.stackDiagnostics(),b.memory.stackDiagnostics());
 }
});

test('long literal runs retain interleaved reads when pixels overwrite unread encoded bytes',()=>{
 for(const repeat of[32,128]){
  const a=finalByteScene(1,false,false,1024,repeat,false,'source-overlap'),b=finalByteScene(1,false,true,1024,repeat,false,'source-overlap');
  const outcome=f=>{try{return {value:f.draw()};}catch(error){return {error:error.message};}};
  assert.deepEqual(outcome(a),outcome(b));assert.deepEqual(a.destination,b.destination);assert.deepEqual(a.events,b.events);
  assert.deepEqual(a.memory.stackDiagnostics(),b.memory.stackDiagnostics());
 }
});
