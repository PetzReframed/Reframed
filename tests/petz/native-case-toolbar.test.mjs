import {createNativeCaseSlots} from '../../web/petz/native-case-slots.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeTextureDrawing} from '../../web/petz/native-texture-drawing.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeCaseConstruction} from '../../web/petz/native-case-construction.js';
import {createNativeCaseGeometry} from '../../web/petz/native-case-geometry.js';
import {createNativeCaseDrawing} from '../../web/petz/native-case-drawing.js';
import {createNativeCasePhases} from '../../web/petz/native-case-phases.js';
import {createNativeCaseSize} from '../../web/petz/native-case-size.js';
import {createNativeAdoptionDoor} from '../../web/petz/native-adoption-door.js';
import {createNativeAlpoInitialization} from '../../web/petz/native-alpo-initialization.js';
import {NATIVE_CASE_BUTTON_NAMES} from '../../web/petz/native-case-button-frames.js';

// The 108 px block's left edge, the same in both sizes: centred on the Door, body x 21..105.
const LEFT=209,DOOR_CENTRE=263;
function fixture(size=1){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,nextRandom:()=>0,getNativeCaseGeometryStackBytes:n=>new Uint8Array(n),getNativeCaseDrawingStackBytes:(_a,n)=>new Uint8Array(n),getNativeCaseInputStackBytes:n=>new Uint8Array(n)};
 const actor=createNativeCaseConstruction(world).construct(world.allocateNativePetConstruction(0x43bc)),s=actor.execution,v=createNativeHeapRecordViews(heap,actor);
 // Distinct native-format normal/pressed rectangles. Camera is25px normally,
 // 24px pressed; shared slots must not move or shrink with that frame change.
 const shapes={ButtD:[20,45,45,23],ButtF:[65,45,19,23],ButtC:[70,45,25,23],ButtE:[87,45,19,23],ButtA:[20,69,85,22],ButtB:[20,91,85,22],ButtD2:[1,120,40,20],ButtIconA:[20,69,22,22],ButtIconB:[20,91,22,22],Scroll_Cursor:[80,140,9,10],ToyzA:[10,100,100,40]};
 const names=['SizeAA','SizeBA','SizeCA',...NATIVE_CASE_BUTTON_NAMES,'ToyzA'];
 const rows=names.map((name,index)=>{const data=new Uint8Array(24*4),view=new DataView(data.buffer),shape=shapes[name]??[0,0,130,160];for(let n=0;n<4;n++){const[x,y,w,h]=shape;view.setInt16(n*24,x,true);view.setInt16(n*24+2,y,true);view.setUint16(n*24+8,h+(name==='ButtF'&&n===3?1:0),true);view.setUint16(n*24+10,w-(name==='ButtC'&&n===1?1:0),true);}return{field10:name,field14:index*4,field1c:4,field18:data};});
 s.field3c24={fieldc:1,field112:size*4,field148:{field88:rows.length,field84:rows}};
 for(const row of rows){const d=new DataView(row.field18.buffer),w=d.getUint16(10,true),h=d.getUint16(8,true),payload=[];for(let y=0;y<h;y++){for(let x=0;x<w;){const n=Math.min(127,w-x);payload.push(n,...Array(n*3).fill(3));x+=n;}}row.field8=new Uint8Array(payload.length+4);new DataView(row.field8.buffer).setUint32(0,row.field8.length,true);row.field8.set(payload,4);for(let n=0;n<4;n++)d.setUint32(n*24+20,2,true);}
 const stacks=createNativeAlpoInitialization(null,world);s.field3c24.field114=stacks.constructStack(world.allocateNativePetConstruction(0xa4));stacks.initStack(s.field3c24.field114,0x100);
 s.field3c60=size;s.field3d54=size===2?0:2;s.flag3bcc=1;s.field3dc4=null;s.field3430.flag8=0;s.field3e10=0;
 Object.assign(v.record(0x140,16),{field0:200,field4:300,field8:330,fieldc:460});
 const rect=i=>{const r=v.record(0x3c74+i*16,16);return[r.field0,r.field4,r.field8,r.fieldc];};
 const geometry=createNativeCaseGeometry(world);return{heap,world,actor,s,v,rows,rect,geometry};
}
const expected=[[209,344,254,369],[254,344,279,369],[279,344,298,369],[298,344,317,369]],order=[3,2,6,5];
test('normal and open Case fit all four existing controls inside the130px body',()=>{
 for(const size of[0,1]){const f=fixture(size);f.geometry.update(f.actor,0);assert.deepEqual(order.map(f.rect),expected);const handle=f.v.record(0x3bb0,16);assert.ok(expected.every(r=>r[1]>=handle.fieldc));assert.equal(f.heap.stackDiagnostics().frames,0);}
});
test('pressed camera retains25px slot and translated dirty geometry stays contiguous',()=>{
 const f=fixture();f.s.field3d44=1;f.geometry.update(f.actor,0);assert.deepEqual(order.map(f.rect),expected);
 f.s.field140-=70;f.s.field148-=70;f.s.field144+=11;f.s.field14c+=11;f.s.flag3bcc=1;f.geometry.update(f.actor,0);
 assert.deepEqual(order.map(f.rect),expected.map(r=>[r[0]-70,r[1]+11,r[2]-70,r[3]+11]));
});
test('tiny Case keeps original camera and arrow geometry',()=>{
 const f=fixture(2);f.geometry.update(f.actor,0);assert.deepEqual(f.rect(2),[270,345,295,368]);assert.deepEqual(f.rect(6),[265,345,284,368]);assert.deepEqual(f.rect(5),[287,345,306,368]);
});
test('drawing uses fitted camera and both arrow slots with original pressed frame',()=>{
 const f=fixture(),paint=[];f.s.field3d44=1;f.s.field3d54=3;f.geometry.update(f.actor,0);for(let i=0;i<10;i++)f.s['flag'+(0x3e30+i).toString(16)]=[2,5,6].includes(i)?1:0;
 f.world.drawNativeCaseFilmstrip435540=(_film,frame,_dst,r)=>paint.push({frame,rect:[r.field0,r.field4,r.field8,r.fieldc]});
 const clip={field0:0,field4:0,field8:1000,fieldc:1000};createNativeCaseDrawing(f.world).draw(f.actor,clip,clip,{},0);
 for(const i of[2,5,6]){const base=f.rows.find(r=>r.field10===NATIVE_CASE_BUTTON_NAMES[i]).field14,offset=i===2?1:i===6?3:2;assert.deepEqual(paint.find(p=>p.frame===base+offset)?.rect,expected[order.indexOf(i)]);}
 const camera=f.rows.find(r=>r.field10==='ButtC').field14;assert.deepEqual(paint.filter(p=>p.frame===camera||p.frame===camera+1),[{frame:camera,rect:expected[1]},{frame:camera+1,rect:expected[1]}]);
 assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('fitted input queues camera once and preserves inventory and fold actions',()=>{
 const f=fixture(),shell={flag2da:0,flag2db:0},notices=[];f.geometry.update(f.actor,0);
 const door=createNativeAdoptionDoor(f.world).construct(f.world.allocateNativePetConstruction(0x3ca4));f.s.field3dc4=door;
 Object.assign(f.world,{getShlGlobals:()=>shell,global66a094:null,global66a0a4:null,global66a820:null,global66ab54:f.actor,resolveReferenceLinkHead:(a,o)=>a.execution['field'+o.toString(16)],getNativeApplicationGlobals:()=>({field24:null}),runNativeCaseBaseInput:()=>{},invokeNativeCaseDoorHostPhase:()=>{},queueNativeCaseNotice406280:(_app,row)=>notices.push(row.field0),invokeNativeCaseVirtual:(_a,_t,slot)=>assert.equal(slot,0x1f8)});
 createNativeCaseSize(f.world).size(f.actor,1);
 f.world.invokeNativeCasePhaseVirtual=(_actor,_table,slot)=>{assert.ok([0x48,0x2a4].includes(slot));};
 const input=createNativeCasePhases(f.world),click=i=>{const r=f.rect(i);shell.field2f8=Math.trunc((r[0]+r[2])/2);shell.field2fc=Math.trunc((r[1]+r[3])/2);shell.flag2da=1;shell.flag2db=0;input.input(f.actor);shell.flag2da=0;shell.flag2db=1;input.input(f.actor);};
 click(2);assert.deepEqual(notices,[5]);assert.equal(f.s.field3c60,1);
 click(5);assert.equal(f.s.field3c60,0);assert.deepEqual(notices,[5]);
 click(6);assert.equal(f.s.field3c60,2);assert.deepEqual(notices,[5]);
 assert.equal(f.heap.stackDiagnostics().frames,0);
});


test('pet rows align with toolbar, reserving the slot arrows only when installed',()=>{
 for(const slots of[false,true]){
  const f=fixture();if(slots)f.world.nativeCaseSlots={visible:(_s,i)=>i,target:()=>null};
  f.geometry.update(f.actor,0);
  assert.deepEqual(f.rect(0),[209,369,slots?304:317,391]);
  assert.deepEqual(f.rect(1),[209,391,slots?304:317,414]);
  assert.deepEqual(f.rect(8),[209,369,231,391]);
  assert.deepEqual(f.rect(9),[209,391,231,414]);
 }
});


test('occupied row keeps22px icon and73px label body before small arrows',()=>{
 const f=fixture(),pet={execution:{field0:{},field4b64:{flag5bbb0:1}}};
 f.world.invokeNativeCaseButtonTargetVirtual=()=>1;
 f.world.nativeCaseSlots={visible:(_s,i)=>i,target:(_s,k)=>k===0?pet:null};f.geometry.update(f.actor,0);
 assert.deepEqual(f.rect(0),[231,369,304,391]);assert.deepEqual(f.rect(8),[209,369,231,391]);assert.deepEqual(f.rect(1),[209,391,304,414]);
});


test('actual compressed SPR row pixels stay within108px without repeated bevel seams',()=>{
 for(const sourceWidth of[85,63])for(const pressed of[0,1])for(const shifted of[false,true]){
  const f=fixture(),row=f.rows.find(r=>r.field10==='ButtA'),height=22,width=400,surfaceHeight=430,stride=width*3,pixels=new Uint8Array(stride*surfaceHeight).fill(99),destination={};
  const payload=[];for(let y=0;y<height;y++)for(let x=0;x<sourceWidth;x++){const c=x<2?10+pressed:x>=sourceWidth-2?20+pressed:30+pressed;if(x===5)payload.push(129);else payload.push(1,c,c,c);}
  row.field8=new Uint8Array(4+payload.length);new DataView(row.field8.buffer).setUint32(0,row.field8.length,true);row.field8.set(payload,4);
  for(let n=0;n<4;n++){const d=new DataView(row.field18.buffer,n*24,24);d.setUint16(10,sourceWidth,true);d.setUint32(20,2,true);}
  Object.assign(f.world,{getNativeTextureRectangle:(_s,o)=>Object.assign(o,{field0:0,field4:0,field8:width,fieldc:surfaceHeight}),getNativeTextureOrigin:(_s,o)=>Object.assign(o,{field0:shifted?-220:0,field4:shifted?7:0}),getNativeTextureStride:()=>stride,getNativeTextureBitDepth:()=>24,lockNativeTexturePixels:()=>pixels,unlockNativeTexturePixels:()=>{},castNativeTextureSpriteSurface:s=>s,getPaletteEntries:()=>{},global6626a8:null,
   getShlGlobals:()=>({}),translateNativeCaseLabel47b0a0:()=>{},measureNativeCaseText4405d0:(_d,r)=>Object.assign(r,{field0:0,field4:0,field8:20,fieldc:10}),drawNativeCaseText440040:()=>{}
  });
  const texture=createNativeTextureDrawing(f.world);
  f.world.drawNativeCaseFilmstrip435540=(film,frame,d,r,c)=>{if(frame===row.field14+pressed)texture.draw(film,frame,d,r,c,253);};
  f.world.nativeCaseSlots={visible:(_s,i)=>i,target:()=>null,flag:()=>0,draw:()=>{}};f.s.field3d3c=pressed;f.geometry.update(f.actor,0);for(let i=0;i<10;i++)f.s['flag'+(0x3e30+i).toString(16)]=i===0?1:0;
  const clip=shifted?{field0:215,field4:373,field8:300,fieldc:388}:{field0:0,field4:0,field8:width,fieldc:surfaceHeight};createNativeCaseDrawing(f.world).draw(f.actor,clip,clip,destination,0);
  for(let y=365;y<402;y++)for(let x=0;x<width;x++){
   const localX=x+(shifted?220:0),localY=y-(shifted?7:0),rx=localX-209,sourceX=rx<2?rx:rx>=106?sourceWidth-108+rx:2+(rx-2)%(sourceWidth-4);
   const want=localX<Math.max(209,clip.field0)||localX>=Math.min(317,clip.field8)||localY<Math.max(369,clip.field4)||localY>=Math.min(391,clip.fieldc)||sourceX===5?99:rx<2?10+pressed:rx>=106?20+pressed:30+pressed;
   assert.deepEqual([...pixels.subarray((surfaceHeight-1-y)*stride+x*3,(surfaceHeight-1-y)*stride+x*3+3)],[want,want,want],`source${sourceWidth} pressed${pressed} x${x} y${y}`);
  }
 }
});


test('the 108px block sits in the same place in both sizes, centred on the Door',()=>{
 for(const size of[0,1]){const f=fixture(size);f.geometry.update(f.actor,0);const left=f.rect(3)[0],right=f.rect(5)[2];assert.equal(right-left,108);assert.equal((left+right)/2,DOOR_CENTRE,`size${size}`);}
});


test('the toolbar cells take in the row the normal body bakes above the native buttons, in both sizes',()=>{
 for(const size of[0,1]){const f=fixture(size);f.geometry.update(f.actor,0);for(const i of order)assert.deepEqual([f.rect(i)[1],f.rect(i)[3]],[344,369],`size${size} cell${i}`);assert.equal(f.rect(0)[1],369,'pet rows stay below the toolbar');}
});


test('small dirty redraw keeps widened rows and slot arrows intact after native body repaints in full',()=>{
 const f=fixture(),width=400,height=500,stride=width*3,pixels=new Uint8Array(stride*height).fill(99),destination={},row=f.rows.find(r=>r.field10==='ButtA');
 // Actual mode2 body/frame bytes: the original background overwrites the
 // complete Case even when its requested clip is a narrow dirty region.
 const desc=new DataView(row.field18.buffer),payload=[];
 for(let y=0;y<22;y++){payload.push(85);for(let x=0;x<85;x++){const c=x<2?10:x>=83?20:30;payload.push(c,c,c);}}
 row.field8=new Uint8Array(payload.length+4);new DataView(row.field8.buffer).setUint32(0,row.field8.length,true);row.field8.set(payload,4);
 Object.assign(f.world,{getNativeTextureRectangle:(_s,o)=>Object.assign(o,{field0:0,field4:0,field8:width,fieldc:height}),getNativeTextureOrigin:(_s,o)=>Object.assign(o,{field0:0,field4:0}),getNativeTextureStride:()=>stride,getNativeTextureBitDepth:()=>24,lockNativeTexturePixels:()=>pixels,unlockNativeTexturePixels:()=>{},castNativeTextureSpriteSurface:s=>s,getPaletteEntries:()=>{},global6626a8:null,getShlGlobals:()=>({}),translateNativeCaseLabel47b0a0:()=>{},measureNativeCaseText4405d0:(_d,r)=>Object.assign(r,{field0:0,field4:0,field8:20,fieldc:10}),drawNativeCaseText440040:()=>{}});
 const texture=createNativeTextureDrawing(f.world),arrowClips=[];
 const slots=createNativeCaseSlots(f.world,10);f.world.nativeCaseSlots={...slots,draw:(a,d,clip)=>{arrowClips.push({...clip});slots.draw(a,d,clip);}};
 f.geometry.update(f.actor,0);for(let i=0;i<10;i++)f.s['flag'+(0x3e30+i).toString(16)]=i===0?1:0;
 const bounds={field0:200,field4:300,field8:330,fieldc:460},api=createNativeCaseDrawing(f.world);
 api.draw(f.actor,bounds,bounds,destination,0);const expected=pixels.slice();
 const dirty={field0:230,field4:375,field8:234,fieldc:380};api.draw(f.actor,dirty,bounds,destination,0);
 assert.equal(pixels.findIndex((value,i)=>value!==expected[i]),-1,'partial redraw must equal the previous full-frame pixels');assert.deepEqual(arrowClips,[bounds,bounds]);slots.destroy(f.actor);
});

test('Case pixel scratch is reused across draws, cleared for transparency and isolated during reentry',()=>{
 const f=fixture(),width=400,height=500,stride=width*3,bounds={field0:200,field4:300,field8:330,fieldc:460};
 const destination={},nestedDestination={},pixels=new Uint8Array(stride*height),nestedPixels=new Uint8Array(pixels.length);
 Object.assign(f.world,{
  getNativeTextureRectangle:(_s,o)=>Object.assign(o,{field0:0,field4:0,field8:width,fieldc:height}),
  getNativeTextureOrigin:(_s,o)=>Object.assign(o,{field0:0,field4:0}),
  getNativeTextureStride:()=>stride,getNativeTextureBitDepth:()=>24,
  lockNativeTexturePixels:surface=>surface===nestedDestination?nestedPixels:pixels,unlockNativeTexturePixels:()=>{},
  castNativeTextureSpriteSurface:surface=>surface,getPaletteEntries:()=>{},global6626a8:null,getShlGlobals:()=>({}),
  translateNativeCaseLabel47b0a0:()=>{},measureNativeCaseText4405d0:(_d,r)=>Object.assign(r,{field0:0,field4:0,field8:20,fieldc:10}),
  drawNativeCaseText440040:()=>{},
 });
 f.geometry.update(f.actor,0);
 for(let i=0;i<10;i++)f.s['flag'+(0x3e30+i).toString(16)]=Number(i<2);
 const draw=(target=destination)=>createNativeCaseDrawing(f.world).draw(f.actor,bounds,bounds,target,0);
 const rowBytes=(85+1)*3*(22+1),gridBytes=(45+1)*3*(23+1),allocations=[];
 const read=(x,y)=>Array.from(pixels.subarray((height-1-y)*stride+x*3,(height-1-y)*stride+x*3+3));
 const NativeBytes=globalThis.Uint8Array;
 try{
  globalThis.Uint8Array=new Proxy(NativeBytes,{construct(target,args){
   if(args[0]===rowBytes||args[0]===gridBytes)allocations.push(args[0]);
   return Reflect.construct(target,args);
  }});
  pixels.fill(99);
  draw();
  assert.deepEqual(allocations,[rowBytes,rowBytes,gridBytes]);
  assert.deepEqual(read(LEFT,344),[3,3,3]);
  const first=pixels.slice();
  pixels.fill(99);allocations.length=0;
  draw();
  assert.deepEqual(allocations,[]);
  assert.deepEqual(pixels,first);

  const grid=f.rows.find(row=>row.field10==='ButtD');
  const transparent=new NativeBytes(4+23).fill(0x80|45,4);
  new DataView(transparent.buffer).setUint32(0,transparent.length,true);
  grid.field8=transparent;
  draw();
  assert.deepEqual(allocations,[]);
  assert.deepEqual(read(LEFT,344),[0,0,0]);

  let paletteReads=0;
  f.world.getPaletteEntries=()=>{if(++paletteReads===2)draw(nestedDestination);};
  pixels.fill(99);nestedPixels.fill(99);
  draw();
  assert.deepEqual(allocations,[rowBytes]);
  assert.deepEqual(pixels,nestedPixels);

  const failure=Object.assign(Error('palette read failed'),{nativeCode:7});
  paletteReads=0;allocations.length=0;
  f.world.getPaletteEntries=()=>{if(++paletteReads===2)throw failure;};
  assert.throws(draw,error=>error===failure);
  assert.equal(f.heap.stackDiagnostics().frames,0);
  f.world.getPaletteEntries=()=>{};
  pixels.fill(99);
  draw();
  assert.deepEqual(allocations,[]);
  assert.deepEqual(pixels,nestedPixels);
 }finally{
  globalThis.Uint8Array=NativeBytes;
 }
 assert.equal(f.heap.stackDiagnostics().frames,0);
});


test('joined grid normalizes occupied second-row native92px origin and removes arrow gap',()=>{
 for(const size of[0,1])for(const occupied of[false,true])for(const pressed of[0,1]){
  const f=fixture(size),pet={execution:{field0:{},field4b64:{flag5bbb0:1}}};
  const lower=f.rows.find(r=>r.field10==='ButtB'),icon=f.rows.find(r=>r.field10==='ButtIconB');
  // Original empty ButtB starts91; occupied ButtB and its icon start92.
  for(let n=0;n<4;n++){if(n>=2)new DataView(lower.field18.buffer).setInt16(n*24+2,92,true);new DataView(icon.field18.buffer).setInt16(n*24+2,92,true);}
  f.world.invokeNativeCaseButtonTargetVirtual=()=>1;
  const slots=createNativeCaseSlots(f.world,10);f.world.nativeCaseSlots={...slots,target:(_s,k)=>occupied&&k===1?pet:null};f.s.field3d40=pressed;f.geometry.update(f.actor,0);
  assert.deepEqual(f.rect(1),[occupied?LEFT+22:LEFT,391,LEFT+95,414]);assert.deepEqual(f.rect(9),[LEFT,391,LEFT+22,414]);
  assert.deepEqual(slots.arrow(f.s,1),{field0:LEFT+95,field4:391,field8:LEFT+108,fieldc:414});
  assert.equal(f.rect(0)[3],f.rect(1)[1]);for(const i of order)assert.equal(f.rect(i)[3],f.rect(0)[1]);slots.destroy(f.actor);
 }
});
