import assert from 'node:assert/strict';
import test from 'node:test';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeKitchenSink,createNativeKitchenWindow} from '../../web/petz/native-kitchen-props.js';
import {createNativeKitchenPropPhases} from '../../web/petz/native-kitchen-prop-phases.js';
import {blitNativeTextureSpritePixels} from '../../web/petz/native-texture-sprite-pixels.js';
import {NATIVE_KITCHEN_MODULE_SHA256} from '../../web/petz/native-kitchen-construction.js';
import {createWideFixtureLighting} from '../../web/petz/native-wide-yard-lighting.js';
import {CLASSIC_ROOM_HEIGHT,WIDE_ROOM_HEIGHT,WIDE_ROOM_WING} from '../../web/petz/wide-room-geometry.js';

function sprite(name,index,x,y,width,height,count){
 const descriptors=new Uint8Array(count*24),view=new DataView(descriptors.buffer),payload=[];
 for(let frame=0;frame<count;frame++){
  const at=frame*24,stream=[0,0,0,0];
  for(let row=0;row<height;row++)for(let col=0;col<width;){
   const count=Math.min(128,width-col);stream.push(count&127);
   for(let n=0;n<count;n++,col++)stream.push(1+(row*width+col+frame)%200);
  }
  const bytes=Uint8Array.from(stream);new DataView(bytes.buffer).setUint32(0,bytes.length,true);
  view.setInt16(at,x,true);view.setInt16(at+2,y,true);
  view.setUint16(at+8,height,true);view.setUint16(at+10,width,true);
  view.setUint32(at+12,payload.length,true);view.setUint32(at+20,1,true);payload.push(...bytes);
 }
 return{field10:new TextEncoder().encode(name+'\0'),field14:index,field1c:count,field18:descriptors,field8:Uint8Array.from(payload)};
}

function kitchen(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),shell={flag18:0},draws=[],shades=[];
 const world={...heap.hostServices,getShell:()=>shell,getShlGlobals:()=>shell,nextRandom:()=>0,
  restoredRoomSet:{Kitchen:{}},getNativeKitchenPropsStackBytes:(_actor,n)=>new Uint8Array(n),
  shadeWideRoomFixture(_actor,film,index){shades.push([film,index]);return film;},
  drawNativeBitmap(film,index,_surface,rect){draws.push({film,index,rect:[rect.field0,rect.field4,rect.field8,rect.fieldc]});},
 };
 const module={container:'Area/Kitchen.env',sha256:NATIVE_KITCHEN_MODULE_SHA256};
 const sink=createNativeKitchenSink(world).construct(world.allocateNativePetConstruction(0x3c9c),module);
 const windows=[0,1].map(()=>createNativeKitchenWindow(world).construct(world.allocateNativePetConstruction(0x3c7c),module));
 const entries=[sprite('SinkA',0,452,99,141,61,1),sprite('KnobA',1,452,121,48,18,2),sprite('KnobB',3,542,120,50,21,2)];
 const film={fieldc:1,field112:0,field148:{field84:entries,field88:entries.length}};
 const windowEntries=[sprite('OpenA',0,366,0,155,133,1),sprite('OpenA',0,521,0,144,133,1)];
 const windowFilms=windowEntries.map(entry=>({fieldc:1,field112:0,field148:{field84:[entry],field88:1}}));
 windows.forEach((window,i)=>{window.execution.field3c24=windowFilms[i];});
 Object.assign(sink.execution,{field3c24:film,field140:452,field144:99,field148:593,field14c:160,
  flag3c60:1,flag3c61:1,field3c68:windows[0],field3c6c:windows[1]});
 const phases=createNativeKitchenPropPhases(world);
 function draw(openA,openB){
  windows[0].execution.flag3c60=Number(openA);windows[1].execution.flag3c60=Number(openB);
  draws.length=shades.length=0;phases.invoke(sink,sink.execution.field0,0x74,{}, {},{},0);
  assert.deepEqual(heap.stackDiagnostics(),{frames:0,bytes:0});
  return draws.slice();
 }
 function drawWindow(index,open=true){
  const window=windows[index],entry=windowEntries[index],descriptor=new DataView(entry.field18.buffer);
  window.execution.flag3c60=Number(open);
  const x=descriptor.getInt16(0,true),y=descriptor.getInt16(2,true);
  const rect={field0:x,field4:y,field8:x+descriptor.getUint16(10,true),fieldc:y+descriptor.getUint16(8,true)};
  draws.length=shades.length=0;phases.invoke(window,window.execution.field0,0x74,rect,rect,{},0);
  assert.equal(window.execution.field3c24,windowFilms[index],'the actor retains its original film after drawing');
  return draws[0];
 }
 return{film,entries,draw,shades,windowEntries,windowFilms,drawWindow};
}

function rendered(sprite,frame){
 const descriptor=new DataView(sprite.field18.buffer,sprite.field18.byteOffset+frame*24,24);
 const width=descriptor.getUint16(10,true),height=descriptor.getUint16(8,true),stride=(width+2)*3;
 const pixels=new Uint8Array(stride*(height+2)).fill(17),palette=new Uint8Array(1024);
 for(let i=0;i<256;i++)palette.set([i,255-i,91,0],i*4);
 const views={lock:()=>pixels,unlock(){},stride:()=>stride,bitDepth:()=>24,palette:()=>palette,
  origin:(_surface,out)=>Object.assign(out,{field0:0,field4:0}),
  rectangle:(_surface,out)=>Object.assign(out,{field0:0,field4:0,field8:width+2,fieldc:height+2})};
 assert.equal(blitNativeTextureSpritePixels(views,sprite,frame,{},
  {field0:0,field4:0,field8:width,fieldc:height},{field0:0,field4:0}),true);
 return{pixels,stride,height};
}

test('open-window faucet knobs skip only their detached pixel before lighting and reuse the repaired frame',()=>{
 const {film,entries,draw,shades}=kitchen(),originals=entries.map(entry=>({data:entry.field8.slice(),descriptors:entry.field18.slice()}));
 const closed=draw(false,false);assert.ok(closed.every(row=>row.film===film));
 const open=draw(true,true);
 assert.deepEqual(open.map(row=>[row.index,...row.rect]),[[2,452,121,500,139],[4,542,120,592,141]]);
 for(const [i,col,row]of [[0,45,6],[1,3,4]]){
  const repaired=open[i].film,source=entries[i+1],replacement=repaired.field148.field84[i+1];
  assert.notEqual(repaired,film);assert.equal(shades[i][0],repaired,'lighting receives repaired coverage');
  assert.equal(repaired.field148.field88,entries.length,'lighting retains every source group');
  assert.equal(repaired.field148.fixtureMaterialSource,film.field148,'repairs retain the original material cache');
  for(let entry=0;entry<entries.length;entry++)if(entry!==i+1)assert.equal(repaired.field148.field84[entry],entries[entry]);
  assert.equal(replacement.field14,source.field14);assert.equal(replacement.field1c,source.field1c);
  const before=rendered(source,1),after=rendered(replacement,1),expected=before.pixels.slice();
  const at=(before.height+1-row)*before.stride+col*3;expected.fill(17,at,at+3);
  assert.notDeepEqual(after.pixels,before.pixels,'the detached pixel was previously opaque');
  assert.deepEqual(after.pixels,expected,'all remaining pixels and transparent padding are unchanged');
  const descriptors=source.field18.slice();new DataView(descriptors.buffer).setUint32(24+12,source.field8.length,true);
  assert.deepEqual(replacement.field18,descriptors,'only the repaired frame payload offset changes');
  assert.deepEqual(replacement.field8.subarray(0,source.field8.length),source.field8,'original encoded frames remain intact');
  assert.deepEqual(rendered(replacement,0).pixels,rendered(source,0).pixels,'the other frame retains its colors and coverage');
 }
 const repeated=draw(true,true);assert.equal(repeated[0].film,open[0].film);assert.equal(repeated[1].film,open[1].film);
 const mixed=draw(false,true);assert.equal(mixed[0].film,film);assert.equal(mixed[1].film,open[1].film);
 for(let i=0;i<entries.length;i++){
  assert.deepEqual(entries[i].field8,originals[i].data);assert.deepEqual(entries[i].field18,originals[i].descriptors);
 }
});

test('a differently sized authored knob retains all of its coverage',()=>{
 const {film,entries,draw}=kitchen(),view=new DataView(entries[1].field18.buffer);
 view.setUint16(24+10,47,true);
 assert.equal(draw(true,false)[0].film,film);
});

test('repaired knobs retain cached night materials after a window changes the lit backdrop',()=>{
 const {film,draw}=kitchen(),open=draw(true,true),dayStride=1024*3,litStride=(1024+WIDE_ROOM_WING*2)*3;
 const day=new Uint8Array(dayStride*CLASSIC_ROOM_HEIGHT).fill(240),lit=new Uint8Array(litStride*WIDE_ROOM_HEIGHT).fill(60);
 const palette=new Uint8Array(1024);for(let i=0;i<256;i++)palette.set([i,255-i,91,0],i*4);
 const shade=createWideFixtureLighting(day,dayStride,lit,litStride,palette,true);
 const before=open.map(({index})=>rendered(shade(film,index).field148.field84[0],0));
 lit.fill(110);
 const resampled=createWideFixtureLighting(day,dayStride,lit,litStride,palette,true);
 assert.notDeepEqual(rendered(resampled(film,2).field148.field84[0],0).pixels,before[0].pixels,'new material sampling would recolor the original knob');
 for(const [i,col,row]of [[0,45,6],[1,3,4]]){
  const after=rendered(shade(open[i].film,open[i].index).field148.field84[0],0),expected=before[i].pixels.slice();
  const at=(before[i].height+1-row)*before[i].stride+col*3;expected.fill(17,at,at+3);
  assert.deepEqual(after.pixels,expected,'only the detached pixel changes, without resampling the modified backdrop');
 }
});

test('the left open window supplies garden color behind its knob without changing the right window',()=>{
 const {windowEntries,windowFilms,drawWindow,shades}=kitchen(),source=windowEntries[0];
 const originalData=source.field8.slice(),originalDescriptors=source.field18.slice();
 const draw=drawWindow(0),replacement=draw.film.field148.field84[0];
 assert.notEqual(draw.film,windowFilms[0]);assert.equal(shades[0][0],draw.film,'window repair precedes lighting');
 assert.equal(draw.film.field148.fixtureMaterialSource,windowFilms[0].field148);
 const before=rendered(source,0),after=rendered(replacement,0),expected=before.pixels.slice();
 expected.set([137,255-137,91],(before.height+1-127)*before.stride+131*3);
 assert.deepEqual(after.pixels,expected,'only the palette color beneath the detached left pixel changes');
 assert.deepEqual(source.field8,originalData);assert.deepEqual(source.field18,originalDescriptors);
 assert.equal(drawWindow(0).film,draw.film,'repeat draws reuse the corrected frame');
 assert.equal(drawWindow(1).film,windowFilms[1],'the other window remains original');
 assert.equal(drawWindow(0,false),undefined,'a closed window draws no replacement');
});
