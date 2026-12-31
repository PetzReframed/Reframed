import {createReframedBallz} from './native-reframed-ballz.js';
import {createNativeSurfaceDestruction} from './native-surface-destruction.js';
import {createNativeBallzWhiskers} from './native-ballz-whiskers.js';
import {createNativeBallzIris} from './native-ballz-iris.js';
import {createNativeBallzPaint} from './native-ballz-paint.js';
import {nativeTransparencyActive,selectNativePartPalette,withNativeTransparentPalette} from './native-palette-spans.js';
import {createNativeBallzPen} from './native-ballz-pen.js';
import {createNativeSurfaceCircle} from './native-surface-circle.js';
import {createNativeBallzLineDrawing} from './native-ballz-line-drawing.js';
import {NativeRuntimeView,nativeRuntimeMemoryFor,nativeByteDataView,nativeRuntimeByteDataView} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {getNativeCartesianDrawingFrame} from './native-cartesian-pose-cache.js';
import {createNativeHeapFrameGeometry} from './native-heap-frame-geometry.js';
import {createNativeBallzDrawOrder} from './native-ballz-draw-order.js';
import {createNativeWorldRendererSurfaces} from './native-world-renderer-surfaces.js';
import {invokeNativeFramePublicationVirtual} from './native-surface-virtuals.js';
import {createNativeSurfaceBlit} from './native-surface-blit.js';
import {NATIVE_HEAD_FLAGS} from './native-base-ball-sizes.js';
import {createNativeBallzDrawKernel,drawNativeBallzKernelLoop} from './native-ballz-draw-kernel.js';
//459140..459812: complete Ballz drawing coordinator. Inner raster, iris,
//Recovered line and clipping bodies compose the shared surface and frame owners.
//Only temporary CONSTRUCTION has native unwind ownership; later draw failures
//must not be turned into successful cleanup or a completed rendered frame.
export function createNativeBallzDrawing(world,beforeStacked,isNativeFrameActorTable,createNativeWorldFrameActorDrawing){
 const fail=n=>{throw new Error(`Native Ballz drawing requires ${n}.`);};
 const defaults={...createNativeBallzLineDrawing(world).hostServices,...createNativeSurfaceCircle(world).hostServices,...createNativeBallzPen(world).hostServices,...createNativeBallzIris(world).hostServices,...createNativeBallzWhiskers(world).hostServices};
 const call=(n,...a)=>{if(world[n]===undefined&&typeof defaults[n]==='function')return defaults[n](...a);if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then)fail(`synchronous ${n}`);return r;};
 const nil=x=>x===null||x===0;
 const bytes=p=>{const m=nativeRuntimeMemoryFor(p);if(!m)fail('shared storage');return m.bytes(p);};
 const data=p=>nativeRuntimeByteDataView(p)??nativeByteDataView(bytes(p));
 const i=(p,o)=>data(p).getInt32(o,true), w=(p,o)=>data(p).getInt16(o,true), b=(p,o)=>data(p).getUint8(o);
 const ptr=(p,o)=>nativeRuntimeMemoryFor(p).readPointer(p,o);
 const set=(p,o,v)=>data(p).setInt32(o,v,true);
 let frameActors,paintRenderer;
 function drawPaint(actor,ballz,destination,index,pen,state,frame){
  if(world.drawNativeBallzPaint458b70!==undefined)return call('drawNativeBallzPaint458b70',actor,ballz,destination,index,pen,state,frame);
  return (paintRenderer??=createNativeBallzPaint(world)).draw(actor,ballz,destination,index,pen,state,frame);
 }
 const resourceRow=(retained,index)=>{
  const rows=ptr(retained,0),heap=nativeRuntimeMemoryFor(rows),owner=heap.owner(rows);
  // A native array pointer can resolve to its first reference's narrow view.
  // Index from that address within the allocation, preserving interior offsets.
  return heap.readPointer(owner,heap.bytes(rows).byteOffset-owner.byteOffset+index*16+12);
 };
 const resource=(state,index)=>{
  const retained=ptr(state,0xe4);
  return index>=i(retained,4)?null:resourceRow(retained,index);
 };
 //XSprite::DrawStacked 48d230 is +70 of every AlpoSprite class in Petz 5.exe and the Resource modules
 //(a held toy, garment, caught Mouse or carried pet): +74(this+140, this+140, port, flags) through the
 //sprite +74 dispatch the world frame draws with (tests/petz/test_native_held_sprite_drawing.py).
 const invokeOwn=(actor,p,slot,...args)=>{const table=ptr(p,0);if(world.invokeNativeBallzDrawingVirtual===undefined&&slot===0&&table?.address===0x5aa34c)return createNativeSurfaceDestruction(world).invoke(p,table,slot,...args);if(world.invokeNativeBallzDrawingVirtual===undefined&&slot===0x70&&isNativeFrameActorTable?.(table)){const heap=nativeRuntimeMemoryFor(p),owner=heap.owner(p),rect=createNativeHeapRecordViews(heap,owner).record(heap.bytes(p).byteOffset-heap.bytes(owner).byteOffset+0x140,16);return (frameActors??=createNativeWorldFrameActorDrawing(world)).virtual(p,table,0x74,rect,rect,...args);}if(world.invokeNativeBallzDrawingVirtual===undefined)fail('invokeNativeBallzDrawingVirtual for '+(table?.module?.container??'EXE')+' table '+Number(table?.rva??table?.address??0).toString(16)+' slot '+Number(slot).toString(16)+' owner '+nativeRuntimeMemoryFor(p).token(p));return call('invokeNativeBallzDrawingVirtual',actor,p,table,slot,...args);};
 //Breed palettes (native-pet-palettes.js): what the pet carries or wears as a sprite (DrawStacked, slot 70) is drawn with
 //the game's palette; a carried pet's own draw takes its own.
 const stacked=(actor,p,args)=>{
  if(world.nativePetPalettes!==undefined)return world.nativePetPalettes.around(null,()=>invokeOwn(actor,p,0x70,...args));
  return invokeOwn(actor,p,0x70,...args);
 };
 const invoke=(actor,p,slot,...args)=>{
  if(slot!==0x70)return invokeOwn(actor,p,slot,...args);
  beforeStacked?.(ptr(p,0));
  if(nativeTransparencyActive())return withNativeTransparentPalette(null,()=>stacked(actor,p,args));
  return stacked(actor,p,args);
 };
 function allocate(n){const p=call('allocateNativePetConstruction',n);if(!nil(p)){bytes(p).fill(0);return p;}const s=call('getRawMemoryErrorState');s.parameter=String(n);s.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(new Error('Native Ballz drawing allocation failure'),{nativeCode:s.code});}
 const geometry=createNativeHeapFrameGeometry(world).hostServices;
 const scoped=new Proxy(world,{get(t,k){return geometry[k]??Reflect.get(t,k,t);}});
 const surfaces=createNativeWorldRendererSurfaces(world),sort=createNativeBallzDrawOrder(world);
 //459040 restores the four strips outside the BallState clipping rectangle.
 //Each strip rereads live bounds/state after the preceding surface blit.
 function restoreClip(state,bounds,temporary,destination){const memory=nativeRuntimeMemoryFor(state),bytes=call('getNativeBallzClipStackBytes',16);if(!(bytes instanceof Uint8Array)||bytes.length!==16)fail('16 clipping automatic bytes');const raw=memory.registerStackStorage(bytes),rect=createNativeHeapRecordViews(memory,raw).record(0,16),blit=()=>createNativeSurfaceBlit(world).blit(temporary,destination,rect,rect,0);
  try{rect.field8=bounds.field8;rect.field4=bounds.field4;rect.field0=bounds.field0;rect.fieldc=i(state,0xf4);blit();
   rect.field8=bounds.field8;rect.fieldc=bounds.fieldc;rect.field0=bounds.field0;rect.field4=i(state,0xfc);blit();
   rect.fieldc=i(state,0xfc);rect.field0=bounds.field0;rect.field4=i(state,0xf4);rect.field8=i(state,0xf0);blit();
   rect.fieldc=i(state,0xfc);rect.field8=bounds.field8;rect.field4=i(state,0xf4);rect.field0=i(state,0xf8);blit();memory.releaseStackStorage(raw);
  }catch(error){if(Number.isInteger(error?.nativeCode))memory.releaseStackStorage(raw);throw error;}
 }
 //Breed palettes (port addition; native-pet-palettes.js): a pet of a player's breed that names a palette is drawn
 //with that palette's colours. world.nativePetPalettes exists only while such a breed is in the game.
 function draw(actor,ballz,destination,bounds,state,live=true){
  const palettes=world.nativePetPalettes;
  return palettes===undefined?drawBallz(actor,ballz,destination,bounds,state,live):palettes.around(actor,()=>drawBallz(actor,ballz,destination,bounds,state,live),ballz);
 }
 function drawBallz(actor,ballz,destination,bounds,state,live){
  const options=world.nativeHexForPet?.(actor)??world.nativeHexOptions,transparent=options?.enableTransparency;
  const effects=live?options?.reframed:undefined;
  if(transparent||nativeTransparencyActive())return withNativeTransparentPalette(transparent?world.global662cd8:null,
   ()=>paintBallz(actor,ballz,destination,bounds,state,effects),transparent?world.nativePetPalettes?.parts:null);
  return paintBallz(actor,ballz,destination,bounds,state,effects);
 }
 function paintBallz(actor,ballz,destination,bounds,state,options){
  let layers;
  const memory=nativeRuntimeMemoryFor(ballz);if(!memory)fail('actual Ballz receiver');
  const raw=call('getNativeBallzDrawingStackBytes',0x294);
  if(!(raw instanceof Uint8Array)||raw.length!==0x294)fail('explicit 0x294 stack bytes');
  const stack=memory.registerStackStorage(raw),base=NativeRuntimeView.base(memory,stack),views=createNativeHeapRecordViews(memory,stack,base);
  try{
  // Offsets below exclude the four pushed registers (native esp+10).
  // Observable binders can retain or mutate every alias before the pen is initialized.
  // A deferred projection uses the binder in force here, even if Cartesian lookup replaces it.
  const deferred=base?.fixed&&Object.getOwnPropertyDescriptor(memory,'bindView')?.value===base.bindView&&
   Object.getPrototypeOf(raw)===Uint8Array.prototype&&!Object.hasOwn(raw,'constructor')&&!Object.hasOwn(Uint8Array,Symbol.species);
  const pen=views.record(0x40,0x40,{bytes:[0x18]});
  let rect,point,offset,tempRect;
  if(!deferred){
   rect=views.record(0x60,16);point=views.record(0x2c,8);offset=views.record(0x1c,8);tempRect=views.record(0x84,16);
  }
  pen.field0=i(ballz.field184,0x3224);pen.field4=244;pen.field8=244;
  pen.fieldc=0;pen.field10=0;pen.field14=0;pen.flag18=0;
  const total=(ballz.field150+ballz.field10c0)|0;
  pen.field1c=-1;
  pen.field20=0;pen.field24=0;pen.field28=0;pen.field2c=0;
  pen.field30=0;pen.field34=0;pen.field38=0;pen.field3c=0;
  const stateBytes=bytes(state),words=new Uint32Array(stateBytes.buffer,stateBytes.byteOffset,77);
  const frame=getNativeCartesianDrawingFrame(actor,scoped,ballz,words,call);
  if(bounds.field0>=bounds.field8||bounds.field4>=bounds.fieldc){memory.releaseStackStorage(stack);return;}
  world.nativePetNameTags?.head(actor,ballz,frame,bounds,destination); // port addition, presentation-only, read-only: Draw name tags on petz (browser-pet-name-tags.js)
  world.nativeBallzPoseFrames?.observe(actor,ballz,frame,bounds,state,destination); // presentation-only, read-only
  if(world.nativeBallzDraws?.draw(actor,ballz,frame,bounds,state,destination,pen)){
   memory.releaseStackStorage(stack);
   return;
  }
  let temporary=null,effect=false,headStarted=false,headCount=0;
  if(b(state,0xe8)){
   tempRect??=views.record(0x84,16,undefined,base);
   tempRect.field0=0;tempRect.field4=bounds.field4;
   tempRect.field8=(bounds.field8-bounds.field0)|0;const bottom=bounds.fieldc,top=tempRect.field4;tempRect.field4=0;tempRect.fieldc=(bottom-top)|0;
   const allocation=allocate(0xac);
   try{temporary=surfaces.constructSurface(allocation);}catch(error){if(Number.isInteger(error?.nativeCode))call('freeNativePetConstruction',allocation);throw error;}
   surfaces.initializeSurface(temporary,tempRect,24,0,1,0);
   const table=temporary.field0,y=(-bounds.field4)|0,x=(-bounds.field0)|0;
   invokeNativeFramePublicationVirtual(world,temporary,table,0x20,x,y);
   createNativeSurfaceBlit(world).blit(destination,temporary,bounds,bounds,0);
  }
  point??=views.record(0x2c,8,undefined,base);offset??=views.record(0x1c,8,undefined,base);
  offset.field0=(bounds.field0-w(frame,0))|0;offset.field4=(bounds.field4-w(frame,2))|0;
  const lineFlags=views.record(0x94,512);raw.fill(0,0x94,0x294);
  const drawn=bytes(ballz).subarray(0x9014);if(total<0||total>drawn.length)fail('bounded native drawn flags');drawn.fill(0,0,total);
  if(b(ballz,0x78e8)){sort.sort(ballz,frame,0);data(ballz).setUint8(0x78e8,0);}else sort.sort(ballz,frame,4);
  // The same loop over per-draw storage views when the Ballz is canonical.
  const parts=world.nativePetPalettes?.parts;
  if(options)layers=createReframedBallz(world,options,destination,ballz,frame,bounds,offset,data);
  const kernel=layers?null:createNativeBallzDrawKernel(world,memory,ballz,frame,destination,stack);
  if(kernel)effect=drawNativeBallzKernelLoop(kernel,{actor,destination,state,frame,total,drawn,stack,views,pen,point,offset,lineFlags,call,invoke,resource,resourceRow,
   paint:index=>drawPaint(actor,ballz,destination,index,pen,state,frame),
   effectDraw:()=>{if(world.drawNativeBallzEffect459040===undefined)restoreClip(state,bounds,temporary,destination);else call('drawNativeBallzEffect459040',actor,ballz,state,bounds,temporary,destination);}});
  else for(let position=0;position<total;position++){
   const index=ballz.field9a20[position];let model=ballz.field184;
   if(parts)selectNativePartPalette(world,parts,parts.balls[index]);
   const category=i(model,0x74+index*4),head=NATIVE_HEAD_FLAGS[category];if(head===undefined)fail('native head category');
   if(head){headCount++;
    if(!headStarted){headStarted=true;const r=ptr(ptr(state,0xe4),0x18);if(!nil(r))invoke(actor,r,0x70,destination,1);}
    if(headCount===i(ballz.field184,0x70)){const r=ptr(ptr(state,0xe4),0x18);if(!nil(r))invoke(actor,r,0x70,destination,2);}
   }
   const baseBallCount=ballz.field150;if(index>=baseBallCount&&ballz.field9cc[index-baseBallCount]<=0)continue;
   model=ballz.field184;const iris=index===i(model,0x8a0)||index===i(model,0x8a4);
   if(index===i(model,0x8a8)||index===i(model,0x8ac))continue;
   if(b(model,0x35cc+index)){const r=resource(state,index);if(!nil(r))invoke(actor,r,0x70,destination,0);continue;}
   const radius=w(frame,0x144+index*2);if(radius<=0||i(model,0x74+index*4)===14)continue;
   if(b(state,0xe8)&&!effect&&w(frame.field544,index*10+4)<((i(state,0xec)+i(state,0x100))|0)){
    effect=true;if(world.drawNativeBallzEffect459040===undefined)restoreClip(state,bounds,temporary,destination);else call('drawNativeBallzEffect459040',actor,ballz,state,bounds,temporary,destination);
   }
   const points=frame.field544;point.field0=(offset.field0+w(points,index*10))|0;point.field4=(offset.field4+w(points,index*10+2))|0;
   rect??=views.record(0x60,16,undefined,base);
   rect.field0=(point.field0-radius)|0;rect.field4=(point.field4-radius)|0;rect.field8=(point.field0+radius)|0;rect.fieldc=(point.field4+radius)|0;
   layers?.begin(index,iris?i(state,0x78):0);
   if(i(ballz.field184,0x87d4+index*40)>0)call('drawNativeBallzLines458e30',actor,ballz,destination,state,frame,lineFlags,index,offset);
   const expansion=i(state,0x78);if(expansion&&iris){rect.field0=(rect.field0-expansion)|0;rect.field4=(rect.field4-expansion)|0;rect.field8=(rect.field8+expansion)|0;rect.fieldc=(rect.fieldc+expansion)|0;}
   model=ballz.field184;pen.field1c=i(model,0xefd4+index*4);let color=i(model,0xd7d4+index*4);
   if(!iris){const shade=ballz.fielda220[index];if(color>=10&&color<150){const band=Math.trunc((color-10)/10);color=Math.max(band*10+10,Math.min(band*10+19,(color+shade)|0));}}
   pen.field4=color;model=ballz.field184;pen.field8=i(model,0xe7d4+index*4);pen.fieldc=(i(model,0x1da70+index*4)+i(model,0x1ca70+index*4))|0;
   call('prepareNativeBallzPen458740',actor,ballz,pen,state,frame,index);
   if(b(call('getShell'),4))pen.field10=0;
   const rendered=call('drawNativeSurfaceCircle467500',destination,pen);
   if(Number(rendered)&255){
    if(i(ballz.field184,0x8e8+index*20)>0)drawPaint(actor,ballz,destination,index,pen,state,frame);
    const split=iris&&layers?.splitIris(index);
    if(iris)call('drawNativeBallzIris459ba0',actor,ballz,destination,frame,state,index,pen,radius,point);
    if(i(ballz.field184,0x100d4+index*12)>0){
     if(split){layers.finish();layers.begin(index);}
     call('drawNativeBallzWhiskers458f00',actor,ballz,destination,state,frame,index,offset);
    }
   }
   layers?.finish();
   drawn[index]=1;
   const r=resource(state,index);if(!nil(r))invoke(actor,r,0x70,destination,0);
   model=ballz.field184;if(b(model,0x87f8+index*40)&&i(model,0x87d4+index*40)>0){
    layers?.begin(index);
    call('drawNativeBallzLines458e30',actor,ballz,destination,state,frame,lineFlags,index,offset);
    layers?.finish();
   }
  }
  if(b(state,0xe8)&&!effect){if(world.drawNativeBallzEffect459040===undefined)restoreClip(state,bounds,temporary,destination);else call('drawNativeBallzEffect459040',actor,ballz,state,bounds,temporary,destination);}
  if(!nil(temporary))invoke(actor,temporary,0,1);
  memory.releaseStackStorage(stack);
  }catch(error){if(Number.isInteger(error?.nativeCode))memory.releaseStackStorage(stack);throw error;}
  finally{layers?.restore();world.nativeBallzDraws?.drawn(actor);world.nativeBallzPoseFrames?.drawn(actor);}
 }
 return {draw,restoreClip,hostServices:{drawNativeBallz459140:draw}};
}
