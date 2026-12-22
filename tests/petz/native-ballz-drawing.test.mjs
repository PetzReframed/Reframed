import test from 'node:test';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {createNativeBallzDrawing} from '../../web/petz/native-ballz-drawing.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {nativeBallzFrameStorage,prepareNativeBallzStorage} from '../../web/petz/native-ballz-storage.js';
import {createNativePetPalettes} from '../../web/petz/native-pet-palettes.js';
import {fillNativePaletteSpan,copyNativeTextureSpan,copyNativeTextureSpanAt} from '../../web/petz/native-palette-spans.js';
import {createNativeLnzClothingConstruction} from '../../web/petz/native-lnz-clothing-construction.js';
import {resolveReframedHex} from '../../web/petz/reframed-hex.js';

function fixture(count=1){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices},alloc=n=>world.allocateNativePetConstruction(n),record=n=>createNativeHeapRecordViews(heap,alloc(n)).record(0,n);
 const ballz=prepareNativeBallzStorage(heap,alloc(0xb220)),model=record(0x1e274),state=record(0x134),frame=record(0x550),shell=record(8),retained=record(0x20);
 ballz.field184=model;ballz.field150=count;ballz.field10c0=0;ballz.field9a20.set([0,1]);Object.assign(model,{field874:-1,field878:-1,field894:-1,field8a0:-1,field8a4:-1,field8a8:-1,field8ac:-1});
 const points=alloc(Math.max(count*10,1));heap.writePointer(frame,0x544,points);Object.defineProperty(frame,'field544',{get:()=>heap.readPointer(frame,0x544)});heap.writePointer(state,0xe4,retained);
 const events=[];world.getNativeBallzDrawingStackBytes=n=>new Uint8Array(n).fill(0xa5);world.getNativeBallzDrawingCartesian=(a,b,p)=>{events.push('Cartesian');return frame;};world.getShell=()=>shell;
 const bounds={field0:10,field4:20,field8:40,fieldc:60},actor={},destination={};
 const api=createNativeBallzDrawing(world),run=()=>api.draw(actor,ballz,destination,bounds,state);
 const word=(p,o,v)=>{const bytes=heap.bytes(p);new DataView(bytes.buffer,bytes.byteOffset,bytes.length).setInt16(o,v,true);};
 const byte=(p,o,v)=>{heap.bytes(p)[o]=v;};
 return {heap,world,actor,ballz,model,state,frame,shell,retained,events,points,bounds,api,run,word,byte};
}

// A bottom-up game surface with an origin and row padding. A single painted
// pixel per ball makes movement, layer order and opacity independently visible.
function hexDrawing(options){
 const f=fixture(5),{world,heap,model,ballz,frame,points,word}=f;
 const surface=world.allocateNativePetConstruction(0xac),stride=256;
 const pixels=new Uint8Array(stride*80).fill(20);
 const at=(x,y)=>(79-y-3)*stride+(x+2)*3;
 new DataView(heap.bytes(surface).buffer,heap.bytes(surface).byteOffset).setInt32(12,2,true);
 new DataView(heap.bytes(surface).buffer,heap.bytes(surface).byteOffset).setInt32(16,3,true);
 world.nativeHexSurface={bitmapForSurface:()=>1,describeBitmap:()=>({bitsPerPixel:24,width:84,height:80,stride,topDown:false}),bitmapPixels:()=>pixels};
 world.nativeHexForPet=()=>({reframed:resolveReframedHex(options)});
 world.global662cd8=new Uint8Array(1024);
 world.prepareNativeBallzPen458740=()=>{};
 ballz.field150=4;ballz.field10c0=1;ballz.field9cc[0]=1;ballz.field9a20.set([0,1,2,3,4]);
 for(const [i,category] of [8,15,15,13,19].entries()){
  model['field'+(0x74+4*i).toString(16)]=category;
  word(points,i*10,10+i*3);word(points,i*10+2,10+i*5);word(frame,0x144+i*2,2);
 }
 model.field8a0=1;model.field8a4=2;
 world.drawNativeSurfaceCircle467500=(_,pen)=>{
  pixels.set([120,80,40],at(pen.field20+2,pen.field24+2));return 1;
 };
 world.drawNativeBallzIris459ba0=(_a,_b,_d,_f,_s,_i,_pen,_r,point)=>pixels.set([40,50,60],at(point.field0+1,point.field4));
 const pixel=(x,y)=>[...pixels.subarray(at(x,y),at(x,y)+3)];
 const draw=()=>f.api.draw(f.actor,ballz,surface,f.bounds,f.state);
 return {f,pixel,pixels,draw};
}

test('Hex opacity blends base and added balls with the scene and honors individual overrides',()=>{
 const {pixel,pixels,draw}=hexDrawing({ballOpacity:50,addBallOpacity:25,opacity:{1:0,3:100}});
 draw();
 assert.deepEqual(pixel(20,30),[70,50,30]);
 assert.deepEqual(pixel(23,35),[20,20,20]);
 assert.deepEqual(pixel(24,35),[20,20,20]);
 assert.deepEqual(pixel(29,45),[120,80,40]);
 assert.deepEqual(pixel(32,50),[45,35,25]);
 assert.equal(pixels[255],20);
});

test('extra eye pairs, heads and tails follow the same pose without adding any native records',()=>{
 const {f,pixel,draw}=hexDrawing({eyePairs:2,eyeY:-100,heads:2,headX:100,tails:3,tailX:100});
 const before=f.points.slice();
 draw();
 assert.deepEqual(pixel(23,26),[120,80,40]);
 assert.deepEqual(pixel(24,26),[40,50,60]);
 assert.deepEqual(pixel(30,30),[120,80,40]);
 assert.deepEqual(pixel(34,26),[40,50,60]);
 assert.deepEqual(pixel(33,45),[120,80,40]);
 assert.deepEqual(pixel(37,45),[120,80,40]);
 assert.deepEqual(f.points,before);
 assert.equal(f.ballz.field150,4);assert.equal(f.ballz.field10c0,1);
});

test('zero opacity also hides line tapers wider than the endpoint balls',()=>{
 const {f,pixel,pixels,draw}=hexDrawing({opacity:{0:0}});
 const d=new DataView(f.heap.bytes(f.model).buffer,f.heap.bytes(f.model).byteOffset);
 d.setInt32(0x87d4,1,true);d.setUint8(0x87d8,0);
 d.setInt32(0x37d4,0,true);d.setInt32(0x37d8,1,true);
 d.setInt32(0x37e0,1000,true);d.setInt32(0x37e4,1000,true);
 f.world.drawNativeBallzLines458e30=()=>pixels.set([120,80,40],(79-30-3)*256+(6+2)*3);
 draw();
 assert.deepEqual(pixel(6,30),[20,20,20]);
});

test('an interrupted copy restores the underlay and never leaves its colour key on screen',()=>{
 const {f,pixels,draw}=hexDrawing({heads:2});
 const before=pixels.slice();
 f.world.drawNativeSurfaceCircle467500=()=>{throw Error('interrupted drawing');};
 assert.throws(draw,/interrupted drawing/);
 assert.deepEqual(pixels,before);
});

test('scaled copies use the source centre and a moving tail updates on its next draw',()=>{
 const {f,pixel,pixels,draw}=hexDrawing({tails:2,tailScale:200,tailX:-100});
 draw();
 assert.deepEqual(pixel(25,45),[120,80,40]);
 assert.deepEqual(pixel(26,46),[120,80,40]);
 pixels.fill(20);
 f.word(f.points,30,23);
 draw();
 assert.deepEqual(pixel(25,45),[20,20,20]);
 assert.deepEqual(pixel(29,45),[120,80,40]);
});

function dressedFixture(){
 const f=fixture(3),{world,actor,ballz,heap}=f,clothing=createNativeLnzClothingConstruction(world);
 const items=new Map([['clothes/shirt.clo','Blue'],['clothes/hat.clo','Gold']]);
 const tables=new Map([['Blue',new Uint8Array(1024).fill(2)],['Gold',new Uint8Array(1024).fill(3)]]);
 const game=world.global662cd8=new Uint8Array(1024);
 world.nativePetPalettes=createNativePetPalettes({world,heap,items:()=>items,palette:n=>tables.get(n)});
 const c={field0:new Uint8Array(0x110),field4:1,fieldc:new Uint8Array(0x128),field10:1};
 actor.execution={field0:{module:{}},field4b64:{field462c:c}};
 world.nativePetPalettes.assign(actor.execution.field0.module,new Uint8Array(1024).fill(1));
 const flat=clothing.vectorEntry(c,0,'flat',0),added=clothing.vectorEntry(c,12,'added',0);
 flat.field8.set(new TextEncoder().encode('Shirt.clo'));
 flat.fieldc8={};flat.fielde0=new Uint8Array(0x30);flat.fielde4=1;
 clothing.vectorEntry(flat,0xe0,'part',0).field0=1;
 added.field8.set(new TextEncoder().encode('\\Resource\\Clothes\\Hat.clo'));
 added.fieldc8={};added.field10c=0;added.field110=1;
 ballz.field150=2;ballz.field10c0=1;ballz.field9cc[0]=1;ballz.field9a20.set([0,1,2]);
 for(let i=0;i<3;i++){f.word(f.frame,0x144+i*2,3);f.word(f.points,i*10,4+i);f.word(f.points,i*10+2,7);}
 world.prepareNativeBallzPen458740=()=>{};
 return {f,items,world,game};
}
test('flat and added clothing use independent palettes and leave uncovered balls in the pet palette',()=>{
 const {f,items,world,game}=dressedFixture(),seen={};
 world.drawNativeSurfaceCircle467500=(_,pen)=>{seen[pen.field20]=world.global662cd8[0];return 0;};
 f.run();assert.deepEqual(seen,{11:1,12:2,13:3});assert.equal(world.global662cd8,game);
 items.set('addballz/clothes/hat.clo','');f.run();assert.deepEqual(seen,{11:1,12:2,13:0});
 items.set('addballz/clothes/hat.clo','Blue');f.run();assert.deepEqual(seen,{11:1,12:2,13:2});
 items.delete('addballz/clothes/hat.clo');
 items.delete('clothes/hat.clo');f.run();assert.deepEqual(seen,{11:1,12:2,13:1});
});

test('index 253 follows a transparent pet through worn palettes but stays opaque on held sprites',()=>{
 const {f,items,world,game}=dressedFixture(),seen={},held=[];
 const texture=Uint8Array.of(253,252);
 const sample=()=>{
  const pixels=new Uint8Array(15).fill(19),palette=world.global662cd8;
  fillNativePaletteSpan(pixels,palette,0,1,253);
  copyNativeTextureSpan(pixels,palette,3,texture,0,2,false,0);
  copyNativeTextureSpanAt(pixels,palette,9,texture,0,2,0,2,false,0);
  return [pixels[0],pixels[3],pixels[6],pixels[9],pixels[12]];
 };
 const rows=world.allocateNativePetConstruction(48),sprite=world.allocateNativePetConstruction(4);
 f.heap.writePointer(f.retained,0,rows);f.retained.field4=3;
 f.heap.writePointer(rows,44,sprite);f.heap.writePointer(sprite,0,{address:0x1234});
 world.invokeNativeBallzDrawingVirtual=()=>held.push(sample());
 world.drawNativeSurfaceCircle467500=(_,pen)=>{seen[pen.field20]=sample();return 0;};
 let enabled=true;
 world.nativeHexForPet=actor=>({enableTransparency:enabled&&actor===f.actor});
 items.set('addballz/clothes/hat.clo','Gold');
 f.run();
 assert.deepEqual(seen,{11:[19,19,1,19,1],12:[19,19,2,19,2],13:[19,19,3,19,3]});
 items.set('addballz/clothes/hat.clo','');
 f.run();
 assert.deepEqual(seen[13],[19,19,0,19,0]);
 assert.deepEqual(held,[[0,0,0,0,0],[0,0,0,0,0]]);
 assert.equal(world.global662cd8,game);assert.deepEqual(sample(),[0,0,0,0,0]);
 enabled=false;f.run();
 assert.deepEqual(seen,{11:[1,1,1,1,1],12:[2,2,2,2,2],13:[0,0,0,0,0]});
});

test('empty drawing bounds still acquire actual Cartesian state before returning',()=>{
 const f=fixture();f.bounds.field8=10;f.run();assert.deepEqual(f.events,['Cartesian']);
});
test('empty Ballz draws bind observable stack aliases in native order before pen writes and Cartesian lookup',()=>{
 const f=fixture(),bind=f.heap.bindView,seen=[],words=[];
 let stack,rect;
 f.bounds.field8=f.bounds.field0;
 f.world.getNativeBallzDrawingStackBytes=n=>stack=new Uint8Array(n).fill(0xa5);
 f.heap.bindView=(view,owner)=>{
  const result=bind(view,owner);
  if(owner===stack){
   const offset=view.backing.byteOffset-stack.byteOffset;seen.push(offset);
   if(offset===0x60){rect=view;words.push(rect.field0);rect.field0=17;}
   if(offset===0x84)words.push(rect.field0);
  }
  return result;
 };
 f.world.getNativeBallzDrawingCartesian=()=>{words.push(rect.field0);rect.field4=23;return f.frame;};
 f.run();
 assert.deepEqual(seen,[0x40,0x60,0x2c,0x1c,0x84]);
 assert.deepEqual(words,[0xa5a5a5a5|0,17,0]);assert.equal(new DataView(stack.buffer).getInt32(0x64,true),23);
});
test('a binder installed by Cartesian lookup sees only normally later Ballz stack records during a fallback circle draw',()=>{
 const f=fixture(1),bind=f.heap.bindView,offsets=[],circles=[];let stack;
 f.word(f.frame,0x144,3);f.word(f.points,0,4);f.word(f.points,2,7);
 f.world.prepareNativeBallzPen458740=()=>{};
 f.world.drawNativeSurfaceCircle467500=(_destination,pen)=>{circles.push([pen.field20,pen.field24,pen.field28,pen.field2c]);return 0;};
 f.world.getNativeBallzDrawingStackBytes=n=>stack=new Uint8Array(n);
 f.world.getNativeBallzDrawingCartesian=()=>{
  f.heap.bindView=(view,owner)=>{const result=bind(view,owner);if(owner===stack)offsets.push(view.backing.byteOffset-stack.byteOffset);return result;};
  return f.frame;
 };
 f.run();assert.deepEqual(circles,[[11,24,17,30]]);assert.deepEqual(offsets,[0x94]);
});
test('Ballz draws project only the stack records used after bounds and effect selection',()=>{
 const f=fixture(0),construct=Reflect.construct,offsets=[];
 let raw;
 f.world.getNativeBallzDrawingStackBytes=n=>raw=new Uint8Array(n).fill(0xa5);
 try{
  Reflect.construct=function(type,args,target){
   if(args[1] instanceof Uint8Array&&args[1].buffer===raw?.buffer)offsets.push(args[1].byteOffset);
   return construct(type,args,target??type);
  };
  f.bounds.field8=10;f.run();
  assert.deepEqual(f.events,['Cartesian']);
  assert.deepEqual(offsets,[0x40],'only the initialized pen is projected for empty bounds');
  assert.deepEqual([...raw.slice(0x5c,0x80)],Array(4).fill(255).concat(Array(32).fill(0)));
  offsets.length=0;f.bounds.field8=40;f.run();
  assert.deepEqual(f.events,['Cartesian','Cartesian']);
  assert.ok(!offsets.includes(0x84),'ordinary draws do not construct the temporary effect rectangle');
  assert.ok(!offsets.includes(0x60),'no painted fallback ball requested the pen bounds rectangle');
 }finally{Reflect.construct=construct;}
});
test('four Ballz draws initialize native XColor words in order without formatting field names',()=>{
 fixture().run(); // Install the lazy shared native field setters before counting warm draws.
 const actors=Array.from({length:4},()=>fixture());
 const format=Number.prototype.toString,store=DataView.prototype.setInt32;
 let buffer,initializing=false;
 const formatted=[],offsets=[];
 try{
  Number.prototype.toString=function(radix){
   if(initializing&&radix===16)formatted.push(Number(this));
   return format.call(this,radix);
  };
  DataView.prototype.setInt32=function(offset,value,...rest){
   const at=this.byteOffset+offset;
   if(this.buffer===buffer){
    if(at===0x5c&&value===-1)initializing=true;
    if(initializing)offsets.push([at,value]);
    if(at===0x7c)initializing=false;
   }
   return store.call(this,offset,value,...rest);
  };
  for(const f of actors){
   f.world.getNativeBallzDrawingStackBytes=n=>{
    const raw=new Uint8Array(n).fill(0xa5);buffer=raw.buffer;return raw;
   };
   offsets.length=0;f.run();
   assert.deepEqual(offsets,[[0x5c,-1],[0x60,0],[0x64,0],[0x68,0],[0x6c,0],[0x70,0],[0x74,0],[0x78,0],[0x7c,0]]);
   assert.deepEqual(f.events,['Cartesian']);
  }
 }finally{Number.prototype.toString=format;DataView.prototype.setInt32=store;}
 assert.deepEqual(formatted,[]);
});
test('warm native Ballz draws publish changing slot bounds without constructing 77 input fields',()=>{
 const f=fixture();
 delete f.world.getNativeBallzDrawingCartesian;
 f.world.getRawFrameNode=(_actor,node)=>node;
 const cached=nativeBallzFrameStorage(f.world.allocateNativePetConstruction(0x550));
 cached.field544=f.points;cached.field130=1;f.ballz.field10cc[0]=cached;
 const descriptors=Object.defineProperties;
 let projections=0;
 Object.defineProperties=function(target,fields){
  if(Object.hasOwn(fields,'fielde4')&&Object.hasOwn(fields,'field130')&&Object.keys(fields).length===77)projections++;
  return descriptors(target,fields);
 };
 try{
  for(const shift of [0,3]){
   cached.bounds.set([-1-shift,-2,7,18+shift,22,0]);
   f.byte(f.ballz,0x9014,99);
   f.run();
   assert.equal(f.heap.bytes(f.ballz)[0x9014],0);
   assert.deepEqual([f.state.field104,f.state.field108,f.state.field10c,f.state.field110],[-1-shift,-2,18+shift,22]);
  }
 }finally{Object.defineProperties=descriptors;}
 assert.equal(projections,0);
});
test('Cartesian draw override receives fresh full states backed by the original input',()=>{
 const f=fixture(),seen=[];
 f.bounds.field8=f.bounds.field0;
 f.world.getNativeBallzDrawingCartesian=(_actor,_node,pose)=>{
  assert.equal(Object.getOwnPropertyNames(pose).filter(key=>key.startsWith('field')).length,77);
  assert.equal(pose.field104,seen.length*9);pose.field104+=9;
  seen.push(pose);return f.frame;
 };
 f.run();f.run();
 assert.notEqual(seen[0],seen[1]);
 assert.equal(seen[0].field104,18);
 assert.equal(f.state.field104,18);
});
test('zero-radius branch clears actual flags and resets first-sort flag only after sorting',()=>{
 const f=fixture();f.byte(f.ballz,0x78e8,1);f.byte(f.ballz,0x9014,99);f.run();assert.equal(f.heap.bytes(f.ballz)[0x9014],0);assert.equal(f.heap.bytes(f.ballz)[0x78e8],0);
});
test('raster preparation failure stops after prefix, without publishing drawn marker',()=>{
 const f=fixture();f.word(f.frame,0x144,3);f.world.prepareNativeBallzPen458740=()=>{throw new Error('prepareNativeBallzPen458740 failure');};assert.throws(f.run,/prepareNativeBallzPen458740/);assert.equal(f.heap.bytes(f.ballz)[0x9014],0);
});
test('shared XColor, live rectangle, color-band shading and completed marker follow raster call',()=>{
 const f=fixture();f.word(f.frame,0x144,3);f.word(f.points,0,4);f.word(f.points,2,7);f.model.fieldd7d4=18;f.ballz.fielda220[0]=6;f.model.fielde7d4=25;
 let pen;f.world.prepareNativeBallzPen458740=(a,b,p,state,frame,index)=>{pen=p;assert.equal(index,0);assert.equal(p.field4,19);assert.equal(p.field8,25);assert.deepEqual([p.field20,p.field24,p.field28,p.field2c],[11,24,17,30]);};
 f.world.drawNativeSurfaceCircle467500=(destination,p)=>{assert.equal(p,pen);assert.equal(f.heap.bytes(f.ballz)[0x9014],0);return false;};f.run();assert.equal(f.heap.bytes(f.ballz)[0x9014],1);
});
test('only failed temporary construction unwinds its allocation and completed member vectors',()=>{
 const f=fixture(0);f.byte(f.state,0xe8,1);const allocate=f.world.allocateNativePetConstruction,free=f.world.freeNativePetConstruction,allocated=[],released=[];
 f.world.allocateNativePetConstruction=n=>{if(allocated.length===2)throw Object.assign(new Error('native ctor failure'),{nativeCode:7});const p=allocate(n);allocated.push(p);return p;};
 f.world.freeNativePetConstruction=p=>{released.push(p);free(p);};assert.throws(f.run,/native ctor failure/);assert.deepEqual(released,[allocated[1],allocated[0]]);
});
test('later temporary initialization error preserves native absence of destructor unwind',()=>{
 const f=fixture(0);f.byte(f.state,0xe8,1);const free=f.world.freeNativePetConstruction;let freed=0;
 f.world.freeNativePetConstruction=p=>{freed++;free(p);};f.world.initializeNativeSurfacePlatform43d970=()=>{throw Object.assign(new Error('platform failure'),{nativeCode:9});};
 assert.throws(f.run,/platform failure/);assert.equal(freed,0);
});

test('attached ball drawing indexes the full retained array when its pointer resolves to a narrow first-row view',()=>{
 for(const offset of [0,8]){const f=fixture(2),raw=f.world.allocateNativePetConstruction(offset+32),views=createNativeHeapRecordViews(f.heap,raw),first=views.record(offset,16),resource=f.world.allocateNativePetConstruction(4),table={address:0x1234};
  f.heap.writePointer(f.retained,0,first);f.retained.field4=2;assert.equal(f.heap.bytes(f.heap.readPointer(f.retained,0)).length,16);
  f.heap.writePointer(raw,offset+28,resource);f.heap.writePointer(resource,0,table);f.byte(f.model,0x35cd,1);let drawn=0;
  f.world.invokeNativeBallzDrawingVirtual=(actor,value,captured,slot,destination,part)=>{assert.equal(value,resource);assert.equal(captured,table);assert.equal(slot,0x70);assert.equal(part,0);drawn++;};
  f.run();assert.equal(drawn,1);assert.equal(f.heap.stackDiagnostics().frames,0);
 }
});
test('attached ball lookup still rejects an index beyond the owned array allocation',()=>{
 const f=fixture(2),raw=f.world.allocateNativePetConstruction(16),first=createNativeHeapRecordViews(f.heap,raw).record(0,16);f.heap.writePointer(f.retained,0,first);f.retained.field4=2;f.byte(f.model,0x35cd,1);
 assert.throws(f.run,/in-bounds pointer access/);
});


test('native Cartesian failure retires only automatic drawing storage; host failure retains the diagnostic frame',()=>{for(const native of[true,false]){const f=fixture(),before=f.heap.diagnostics(),error=Object.assign(Error('Cartesian'),native?{nativeCode:7}:{});f.world.getNativeBallzDrawingCartesian=()=>{throw error;};assert.throws(f.run,e=>e===error);assert.equal(f.heap.stackDiagnostics().frames,native?0:1);assert.deepEqual(f.heap.diagnostics(),before);}});
test('native raster failure releases automatic storage without publishing the drawn marker',()=>{const f=fixture(),error=Object.assign(Error('raster'),{nativeCode:7});f.word(f.frame,0x144,3);f.world.prepareNativeBallzPen458740=()=>{throw error;};assert.throws(f.run,e=>e===error);assert.equal(f.heap.stackDiagnostics().frames,0);assert.equal(f.heap.bytes(f.ballz)[0x9014],0);});

test('native pet draw dispatch reuses its Ballz renderer across clips and honors a late host override',async()=>{
 const file=new URL('../../web/petz/native-pet-drawing.js',import.meta.url);
 const source=readFileSync(file,'utf8').replace(/from '(\.\.?\/[^']+)'/g,(_,path)=>"from '"+new URL(path,file).href+"'");
 const observed=source.replace('import {createNativeBallzDrawing}', 'import {createNativeBallzDrawing as realDrawing}');
 assert.notEqual(observed,source);
 const hook='\nexport let builds=0;function createNativeBallzDrawing(world){builds++;return realDrawing(world);}';
 const counted=await import('data:text/javascript;base64,'+Buffer.from(observed+hook).toString('base64'));
 for(const x of [4,7]){
  const f=fixture(),out={},actor=createNativeActorStorage(f.heap,f.world.allocateNativePetConstruction(0x4be4),'pet');
  const s=actor.execution;s.field0={address:0x5b7e28};s.field3080=f.ballz;
  f.heap.writePointer(actor,0x329c,f.retained);
  const dispatch=counted.createNativePetDrawing(f.world);
  const paint=()=>dispatch.invoke(actor,s.field0,0x74,{},f.bounds,out,0);
  f.word(f.frame,0x144,3);f.word(f.points,0,x);f.word(f.points,2,7);
  f.model.fieldd7d4=18;f.ballz.fielda220[0]=6;f.model.fielde7d4=25;
  const seen=[];
  f.world.prepareNativeBallzPen458740=()=>{};
  f.world.drawNativeSurfaceCircle467500=(destination,pen)=>{
   assert.equal(destination,out);seen.push([pen.field20,pen.field24,pen.field28,pen.field2c,pen.field4]);return false;
  };
  f.world.drawNativeBallz459140=()=>42;
  const before=counted.builds;assert.equal(paint(),42);assert.equal(counted.builds,before);
  delete f.world.drawNativeBallz459140;paint();assert.equal(f.heap.bytes(f.ballz)[0x9014],1);
  f.world.drawNativeBallz459140=()=>71;assert.equal(paint(),71);
  f.word(f.points,0,x+1);delete f.world.drawNativeBallz459140;paint();
  assert.deepEqual(seen,[[x+7,24,x+13,30,19],[x+8,24,x+14,30,19]]);
  assert.deepEqual(f.events,['Cartesian','Cartesian']);
 }
 assert.equal(counted.builds,2,'one native Ballz renderer for each game');
});
