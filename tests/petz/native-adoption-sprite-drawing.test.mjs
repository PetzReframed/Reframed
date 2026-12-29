import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {constructNativeAdoptionSprite} from '../../web/petz/native-adoption-sprite-construction.js';
import {createNativeTextureBitmapStorage} from '../../web/petz/native-texture-bitmap.js';
import {createNativeAdoptionSpriteDrawing} from '../../web/petz/native-adoption-sprite-drawing.js';
import {createNativeAdoptionRehome,NATIVE_ADOPTION_REHOME_DISABLED_RGB} from '../../web/petz/native-adoption-rehome.js';
import {createUiAvailability} from '../../web/shared/ui-availability.js';
import {ADOPTION_NAMES} from './test-pets.js';
function setup(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,nextUnixTime:()=>123,nextRandom:()=>0,getNativeNullSprite:()=>null},actor=constructNativeAdoptionSprite(heap,world.allocateNativePetConstruction(0x3d2c),world),views=createNativeHeapRecordViews(heap,actor),events=[],film=createNativeTextureBitmapStorage(world.allocateNativePetConstruction(0x150));film.fieldc=1;film.field148={field88:4,field84:['ButtA','ButtB','ButtC','ButtD'].map((name,i)=>({field10:Uint8Array.from([...name].map(c=>c.charCodeAt(0)).concat(0)),field14:i,field1c:1}))};actor.execution.field3c24=film;for(let i=0;i<4;i++)Object.assign(views.record(0x3c60+i*16,16),{field0:0,field4:0,field8:100,fieldc:30});actor.execution.field3d1c={execution:{field0:{door:true}}};Object.assign(world,{getNativeAdoptionSpriteDrawingStackBytes:(_a,n)=>new Uint8Array(n).fill(0xa5),drawNativeAlpoSprite4ac7e0:()=>events.push('base'),drawNativeBitmap:(_film,index)=>events.push(['film',index]),getShlGlobals:()=>world,translateNativeAdoptionLabel47b0a0:(shell,text)=>{assert.equal(shell,world);events.push(['label',Buffer.from(text.subarray(0,text.indexOf(0))).toString('latin1')]);},measureNativeAdoptionText4405d0:(_surface,out,_text,a,b)=>{assert.deepEqual([a,b],[1,1]);Object.assign(out,{field0:0,field4:0,field8:20,fieldc:10});return out;},drawNativeAdoptionText440040:(_surface,_text,r,...args)=>events.push(['text',r.field0,r.field4,r.field8,r.fieldc,...args]),invokeNativeAdoptionDrawingVirtual:(_actor,_table,slot,...args)=>events.push(['virtual',slot,...args])});return{heap,world,actor,events,api:createNativeAdoptionSpriteDrawing(world)};}
test('Adpt draws the three native controls without Go To and ends with the Door call',()=>{const f=setup(),destination={};f.api.draw(f.actor,{}, {},destination,0);assert.equal(f.events[0],'base');assert.deepEqual(f.events.filter(x=>x[0]==='label').map(x=>x[1]),['Pick A Pet','Pick A Pet','Adopt Now']);assert.deepEqual(f.events.filter(x=>x[0]==='text'),[['text',35,10,55,20,245,-1,1,1,75],['text',37,10,57,20,245,-1,1,1,84],['text',50,10,70,20,245,-1,1,1,100]]);assert.deepEqual(f.events.at(-1),['virtual',0x70,destination,0]);assert.equal(f.heap.stackDiagnostics().frames,0);});
test('Adpt draws the split Rehome row on ButtD with independent enabled and disabled colors',()=>{
 const f=setup(),destination={};
 f.world.nativeAdoptionRehome=createNativeAdoptionRehome(f.world,{policy:createUiAvailability({}),shared:false});
 f.world.nativeAdoptionRehome.layout(f.actor.execution);
 f.api.draw(f.actor,{},{},destination,0);
 assert.deepEqual(f.events.filter(x=>x[0]==='label').map(x=>x[1]),['Pick A Pet','Pick A Pet','Adopt Now','Adopt','Rehome']);
 assert.deepEqual(f.events.filter(x=>x[0]==='text').slice(3),[['text',1,10,44,20,NATIVE_ADOPTION_REHOME_DISABLED_RGB,-1,9,1,0],['text',47,10,99,20,245,-1,9,1,0]]);
});
test('complete widescreen shelter painting replaces only the static facade',()=>{
 const original=setup(),destination={};
 original.api.draw(original.actor,{},{},destination,0);
 assert.equal(original.events[0],'base');
 assert.deepEqual(original.events.filter(x=>x[0]==='film'),[['film',0],['film',1],['film',2]]);
 for(const active of [false,true]){
  const f=setup();f.world.wideAdoptionFacadeActive=()=>active;
  f.api.draw(f.actor,{},{},destination,0);
  assert.deepEqual(f.events,active?original.events.slice(1):original.events);
  assert.equal(f.heap.stackDiagnostics().frames,0);
 }
});
test('font failure stops before Door and native unwind retires automatic bytes only',()=>{for(const native of [true,false]){const f=setup(),error=Error('font');if(native)error.nativeCode=1;f.world.measureNativeAdoptionText4405d0=()=>{throw error;};assert.throws(()=>f.api.draw(f.actor,{}, {},{},0),e=>e===error);assert.equal(f.events.filter(x=>x[0]==='virtual').length,0);assert.equal(f.heap.stackDiagnostics().frames,native?0:1);}});
test('restored shelter keeps yellow Adopt Now lettering with its medal and uses ButtA for the split Rehome row',()=>{
 for(const pressed of [0,1])for(const split of [false,true]){
  const f=setup(),s=f.actor.execution,draws=[],translated=[],colors=[];
  f.world.restoredRoomSet={'Adoption Center':true};
  s.field3c24.field148.field84.forEach((group,index)=>{group.field14=index*2;group.field1c=2;});
  const bytes=f.heap.bytes(f.actor),data=new DataView(bytes.buffer,bytes.byteOffset);
  for(let i=0;i<3;i++)data.setInt32(0x3cb0+4*i,pressed,true);
  f.world.drawNativeBitmap=(_strip,frame,_target,bounds,clip)=>draws.push([frame,clip.field8-bounds.field0]);
  f.world.translateNativeAdoptionLabel47b0a0=(_shell,text)=>{
   translated.push(Buffer.from(text.subarray(0,text.indexOf(0))).toString('latin1'));text.set([88,0]);
  };
  f.world.drawNativeAdoptionText440040=(_surface,text,_bounds,color)=>{assert.deepEqual([...text.slice(0,2)],[88,0]);colors.push(color);};
  if(split){
   f.world.nativeAdoptionRehome=createNativeAdoptionRehome(f.world,{policy:createUiAvailability({}),shared:true});
   f.world.nativeAdoptionRehome.layout(s);
   if(pressed)f.world.nativeAdoptionRehome.input(f.actor,20,10,true,false,false,()=>{});
  }
  f.api.draw(f.actor,{},{},{},0);
  assert.deepEqual(draws,split?[[pressed,100],[2+pressed,100],[pressed,100],[4+pressed,27],[pressed,23],[pressed,100],[0,27],[0,100]]:[[pressed,100],[2+pressed,100],[pressed,100],[4+pressed,27]]);
  assert.deepEqual(translated,split?['Pick A Pet','Pick A Pet','Adopt Now','Adopt','Rehome']:['Pick A Pet','Pick A Pet','Adopt Now']);
  assert.deepEqual(colors,split?[245,245,251,245,245]:[245,245,251]);
 }
});
test('nonnull adoption pet selects its icon and inline ANSI name with original text left edge',()=>{const f=setup(),pet=f.world.allocateNativePetConstruction(0x3a00),name=Uint8Array.from([...ADOPTION_NAMES.adopted].map(c=>c.charCodeAt(0)).concat(0));f.heap.bytes(pet,0x39c4,name.length).set(name);f.heap.writePointer(f.actor,0x3cf0,pet);const views=createNativeHeapRecordViews(f.heap,f.actor);Object.assign(views.record(0x3cc4,16),{field0:10,field4:0,field8:30,fieldc:20});f.world.invokeNativeAdoptionDrawingVirtual=(owner,_table,slot)=>{if(slot===0x478){assert.equal(owner,pet);return f.actor.execution.field3c24;}f.events.push(['door',slot]);};f.api.draw(f.actor,{}, {},{},0);assert.deepEqual(f.events.filter(x=>x[0]==='label')[0],['label',ADOPTION_NAMES.adopted]);assert.deepEqual(f.events.filter(x=>x[0]==='text')[0],['text',50,10,70,20,245,-1,1,1,45]);assert.deepEqual(f.events.at(-1),['door',0x70]);});
test('split Rehome row blits two separate bevelled buttons onto a live 0x5aa34c XDrawPort without pixel readback hooks',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),alloc=heap.hostServices.allocateNativePetConstruction;
 const width=120,height=40,stride=width*3,pixels=alloc(stride*height);
 // Fill surface with dark recessed gap RGB (1, 2, 3 -> BGR 3, 2, 1).
 for(let i=0;i<pixels.length;i+=3){pixels[i]=3;pixels[i+1]=2;pixels[i+2]=1;}
 const port=alloc(0xa0),portView=new DataView(heap.bytes(port).buffer,heap.bytes(port).byteOffset,0xa0);
 heap.writePointer(port,0,{address:0x5aa34c});
 portView.setInt32(8,24,true);portView.setInt32(12,0,true);portView.setInt32(16,0,true);
 portView.setInt32(20,width,true);portView.setInt32(24,height,true);portView.setInt32(28,stride,true);
 heap.writePointer(port,0x94,pixels);
 // Build a 98x4 mode-2 SPR frame: left bevel col 0 = cyan (BGR 220,170,30), interior = blue (BGR 200,100,40), right bevel col 97 = navy (BGR 80,30,10).
 const fw=98,fh=4,stream=[];
 for(let y=0;y<fh;y++){
  stream.push(fw);
  for(let x=0;x<fw;x++){
   if(x===0)stream.push(220,170,30);
   else if(x===fw-1)stream.push(80,30,10);
   else stream.push(200,100,40);
  }
 }
 const encoded=new Uint8Array(4+stream.length);
 new DataView(encoded.buffer).setUint32(0,encoded.length,true);encoded.set(stream,4);
 const desc=new Uint8Array(24),dv=new DataView(desc.buffer);
 dv.setInt16(0,10,true);dv.setInt16(2,10,true);dv.setUint16(8,fh,true);dv.setUint16(10,fw,true);dv.setUint32(12,0,true);dv.setUint32(20,2,true);
 const film=createNativeTextureBitmapStorage(alloc(0x150));
 film.fieldc=1;film.field148={field88:1,field84:[{field8:encoded,field10:Uint8Array.from([...'ButtA',0].map(c=>typeof c==='number'?c:c.charCodeAt(0))),field14:0,field18:desc,field1c:1}]};
 const world={...heap.hostServices,global6626a8:{pal:true},getPaletteEntries:()=>256,getShlGlobals:()=>({field514:0}),restoredRoomSet:{'Adoption Center':true}};
 const actor=constructNativeAdoptionSprite(heap,alloc(0x3d2c),{...world,nextUnixTime:()=>1,nextRandom:()=>0,getNativeNullSprite:()=>null});
 const s=actor.execution,av=createNativeHeapRecordViews(heap,actor);
 s.field3c24=film;s.field3d1c={execution:{field0:{door:true}}};
 for(let i=0;i<3;i++)Object.assign(av.record(0x3c60+i*16,16),{field0:10,field4:2,field8:10+fw,fieldc:2+fh});
 Object.assign(av.record(0x3c90,16),{field0:10,field4:10,field8:10+fw,fieldc:10+fh});
 world.nativeAdoptionRehome=createNativeAdoptionRehome(world,{policy:createUiAvailability({}),shared:true});
 world.nativeAdoptionRehome.layout(s);
 world.wideAdoptionFacadeActive=()=>true;
 world.getNativeAdoptionSpriteDrawingStackBytes=(_a,n)=>new Uint8Array(n);
 world.translateNativeAdoptionLabel47b0a0=()=>{};
 const textCalls=[];
 world.measureNativeAdoptionText4405d0=(_surf,out)=>Object.assign(out,{field0:0,field4:0,field8:33,fieldc:13});
 world.drawNativeAdoptionText440040=(_surf,_txt,r,fg,_bg,style,size,w)=>textCalls.push({l:r.field0,r:r.field8,fg,style,size,w});
 world.invokeNativeAdoptionDrawingVirtual=()=>{};
 createNativeAdoptionSpriteDrawing(world).draw(actor,{},{},port,0);
 // Bottom-up row for y=11: rowIndex = height - 1 - 11 = 28.
 const bgrAt=x=>{const o=28*stride+x*3;return[pixels[o],pixels[o+1],pixels[o+2]];};
 // Adopt spans x=10..53 (44 px), gap at x=54 (1 px untouched), Rehome spans x=55..107 (53 px).
 assert.deepEqual(bgrAt(10),[220,170,30],'Adopt left bevel');
 assert.deepEqual(bgrAt(30),[200,100,40],'Adopt blue face');
 assert.deepEqual(bgrAt(53),[80,30,10],'Adopt right bevel');
 assert.deepEqual(bgrAt(54),[3,2,1],'1px dark recessed divider gap');
 assert.deepEqual(bgrAt(55),[220,170,30],'Rehome left bevel');
 assert.deepEqual(bgrAt(80),[200,100,40],'Rehome blue face');
 assert.deepEqual(bgrAt(107),[80,30,10],'Rehome right bevel');
 assert.deepEqual(textCalls.slice(3),[{l:11,r:53,fg:245,style:9,size:1,w:0},{l:56,r:107,fg:245,style:9,size:1,w:0}]);
});
