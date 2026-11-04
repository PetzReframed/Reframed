import {NATIVE_CASE_TABLES} from './native-case-construction.js';
import {createNativeCaseGeometry} from './native-case-geometry.js';
import {createNativeCaseButtonFrames} from './native-case-button-frames.js';
import {createNativeFilmstripFrames} from './native-filmstrip-frames.js';
import {createNativeTextureDrawing} from './native-texture-drawing.js';
import {createNativeSurfaceText} from './native-surface-text.js';
import {translateNativeShellLabel} from './native-shell-labels.js';
import {NATIVE_DOOR_TABLES} from './native-adoption-door.js';
import {createNativeAdoptionDoorDrawing} from './native-adoption-door-drawing.js';
import {createNativePetDrawing} from './native-pet-drawing.js';
import {createNativeFrameReference} from './native-frame-reference.js';
import {nativeRuntimeMemoryFor} from './native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from './native-actor-storage.js';

// Case4e40e0..4e4851. The unused zero-capacity vector is still an owned
// calloc(1) allocation; thumbnail and button rectangles remain live heap views.
// Speed (port): the two fixed labels are kept as their terminated ANSI bytes,
// the button flag names are built once, and each overridable service is
// tested where it is called: its arguments first, then world[name]===undefined
// for the port body, otherwise the world service.
const ansiLabel=text=>Uint8Array.from([...text].map(c=>c.charCodeAt(0)).concat(0));
const PICK_A_PET=ansiLabel('Pick A Pet'),GO_TO=ansiLabel('Go To'),BUTTON_FLAGS=Object.freeze(Array.from({length:10},(_,i)=>`flag${(0x3e30+i).toString(16)}`));
export function createNativeCaseDrawing(world){
 const call=(n,...args)=>{if(typeof world[n]!=='function')throw Error(`Native Case drawing requires ${n}.`);const r=world[n](...args);if(r?.then)throw Error(`Native Case drawing requires synchronous ${n}.`);return r;};
 const nil=x=>x===null||x===0,half=n=>Math.trunc((n|0)/2)|0;
 const frames=createNativeFilmstripFrames(world),buttons=createNativeCaseButtonFrames(world),textures=createNativeTextureDrawing(world),textApi=createNativeSurfaceText(world);
 const owner=a=>a.execution?a:createNativeActorStorage(nativeRuntimeMemoryFor(a),nativeRuntimeMemoryFor(a).owner(a),'alpo');
 const copy=(a,b)=>{a.field0=b.field0;a.field8=b.field8;a.field4=b.field4;a.fieldc=b.fieldc;};
 const shift=(r,x,y)=>{r.field0=(r.field0+x)|0;r.field4=(r.field4+y)|0;r.field8=(r.field8+x)|0;r.fieldc=(r.fieldc+y)|0;};
 function center(r,inRect){const y=half(r.fieldc+r.field4),x=half(r.field8+r.field0),top=inRect.field4,bottom=inRect.fieldc,left=inRect.field0,right=inRect.field8;shift(r,(half(right+left)-x)|0,(half(bottom+top)-y)|0);}
 function virtual(a,t,slot,...args){if(world.invokeNativeCaseDrawingVirtual!==undefined)return call('invokeNativeCaseDrawingVirtual',a,t,slot,...args);if(t===NATIVE_CASE_TABLES.root&&(slot===0x28||slot===0x1ac))return createNativeCaseGeometry(world).invoke(a,t,slot,...args);if(t===NATIVE_DOOR_TABLES.root)return createNativeAdoptionDoorDrawing(world).invoke(a,t,slot,...args);return invoke(a,t,slot,...args);}
 function draw(value,clip,bounds,destination,_flags){const actor=owner(value),s=actor.execution,heap=nativeRuntimeMemoryFor(actor),raw=heap.registerStackStorage(call('getNativeCaseDrawingStackBytes',actor,0x1d0)),v=createNativeHeapRecordViews(heap,raw),av=createNativeHeapRecordViews(heap,heap.owner(actor)),rect=v.record(4,16),labelRect=v.record(0x18,16),index=v.record(0,4),text=heap.bytes(raw,0xd0,256);let allocation=null,ready=false;
  const rectAt=(p,o)=>createNativeHeapRecordViews(heap,p).record(o,16),at=o=>av.record(o,16),readInt=(p,o)=>{const b=heap.bytes(p);return new DataView(b.buffer,b.byteOffset,b.length).getInt32(o,true);};
  const paint=(film,frame,placed,limit)=>world.drawNativeCaseFilmstrip435540===undefined?textures.draw(film,frame,destination,placed,limit,253):call('drawNativeCaseFilmstrip435540',film,frame,destination,placed,limit,253);
  const frame=i=>world.getNativeCaseButtonFrame4e3fd0===undefined?buttons.frame(actor,i):call('getNativeCaseButtonFrame4e3fd0',actor,i);
  const putText=source=>{const n=source.indexOf(0)+1;if(!n)throw Error('Native Case drawing requires terminated ANSI label.');const output=heap.bytes(raw,0xd0,n);for(let i=0;i<n;i++)output[i]=source[i];};
  const translate=()=>{const shell=call('getShlGlobals');return world.translateNativeCaseLabel47b0a0===undefined?translateNativeShellLabel(shell,text,world):call('translateNativeCaseLabel47b0a0',shell,text);};
  const measure=size=>{const output=v.record(size===1?0xb0:0x68,16),r=world.measureNativeCaseText4405d0===undefined?textApi.measure(destination,output,text,1,size):call('measureNativeCaseText4405d0',destination,output,text,1,size);copy(labelRect,r);center(labelRect,rect);if(labelRect.field0<rect.field0){const dx=(rect.field0-labelRect.field0)|0;labelRect.field0=(labelRect.field0+dx)|0;labelRect.field8=(labelRect.field8+dx)|0;}};
  const label=size=>{const width=(rect.field8-rect.field0)|0;return world.drawNativeCaseText440040===undefined?textApi.draw(destination,text,labelRect,245,-1,1,size,width):call('drawNativeCaseText440040',destination,text,labelRect,245,-1,1,size,width);};
  try{
   v.pointers.add(0x4c);const unused=v.record(0x4c,12);unused.field4=0;unused.field8=0;
   allocation=call('allocateNativePetConstruction',1);if(nil(allocation)){const e=call('getRawMemoryErrorState');e.parameter='0';e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Case drawing allocation failed'),{nativeCode:e.code});}heap.bytes(allocation).fill(0);heap.writePointer(raw,0x40,allocation);unused.field0=allocation;ready=true;
   const search=world.nativeCaseSearch,view=search?search.view(actor):null; //port addition: Case search's filtered rows, scroll row and knob (browser-case-search.js)
   if(search)search.drawn(actor); //port addition: the Case search's placement follows this drawing (browser-case-search.js)
   let film=s.field3c24;if(!nil(film))paint(film,film.field112,bounds,clip);
   for(index.field0=0;index.field0<10;index.field0=(index.field0+1)|0){let i=index.field0;if(s[BUTTON_FLAGS[i]]!==1)continue;const button=at(0x3c74+i*16);
    if(i===0||i===1){
     if(s.flag43a8){const t=s.field0;s.flag43a8=0;virtual(actor,t,0x1ac,1);}
     const base=i*16,slots=world.nativeCaseSlots,k=slots?slots.visible(s,i):i,slotTarget=()=>slots?slots.target(s,k):heap.readPointer(actor,0x3da4+base); //port addition: the logical slot this button shows (native-case-slots.js)
     let target=slotTarget();copy(rect,button);
     s[i===0?'flag3e38':'flag3e39']=nil(target)?0:1;
     if(!nil(target)){target=slotTarget();putText(heap.bytes(target,0x3696));}else{putText(PICK_A_PET);translate();}
     i=index.field0;if((slots?slots.flag(s,k):s[`flag${(0x3d6e+i).toString(16)}`])&&!slotTarget()){
      if(slots)slots.setFlag(s,k,0);else s[`flag${(0x3d6e+i).toString(16)}`]=0;const f=frame(i-2),r=frames.rectangle(s.field3c24,v.record(0x90,16),f);copy(button,r);virtual(actor,s.field0,0x1ac,1);copy(rect,button);
     }
     const f=frame(i);paint(s.field3c24,f,button,button);measure(1);label(1);
    }else if(i===3||i===4){
     rect.fieldc=button.fieldc;const delta=s[`field${(0x3d3c+i*4).toString(16)}`],left=button.field0,right=button.field8,top=button.field4;rect.field0=(left+delta)|0;rect.fieldc=(rect.fieldc+delta)|0;rect.field8=(right+delta)|0;rect.field4=(top+delta)|0;
     putText(GO_TO);translate();measure(2);const f=frame(index.field0);paint(s.field3c24,f,button,button);label(2);
    }else if(i===7){
     frames.namedRectangle(s.field3c24,v.record(0xc0,16),'ToyzA');film=s.field3c24;const r=frames.rectangle(film,v.record(0xa0,16),film.field112),left=r.field0,b=virtual(actor,s.field0,0x28),boundsLeft=b.field0,x=((view?view.knob:s.field3e44)+boundsLeft-left)|0,slider=at(0x3ce4),top=slider.field4,y=half(slider.fieldc+top),oldTop=slider.field4,oldBottom=slider.fieldc,oldLeft=slider.field0,oldRight=slider.field8;shift(slider,(x-half(oldRight+oldLeft))|0,(y-half(oldBottom+oldTop))|0);const f=frame(7);paint(s.field3c24,f,slider,slider);
    }else{const own=i===8||i===9?buttons.icon(actor,i):null;if(own)paint(own.film,own.frame,button,button);else{const f=frame(i);paint(s.field3c24,f,button,button);}} //port addition: a pig's or bunny's own CaseIcon (native-case-button-frames.js)
   }
   if(world.nativeCaseSlots)world.nativeCaseSlots.draw(actor,destination,clip); //port addition: the slot list's arrows (native-case-slots.js)
   let registerEDI=10;
   if(s.field3c60===1){for(index.field0=0;index.field0<s.field3e10;index.field0=(index.field0+1)|0){const i=index.field0,shown=(Math.imul(view?view.row:s.field3de4,s.field3dfc)+i)|0;if(shown<0||shown>=(view?view.count:s.field3dcc))continue;const item=view?view.rows[shown]:shown;let image=heap.readPointer(s.field3dd4,item*4);if(nil(image)||!image.fieldc||readInt(s.field3e24,i*4)!==0)continue;
     const found=frames.find(image,'AwayA');registerEDI=(((registerEDI&0xffff0000)|(found&65535))+1)|0;image=heap.readPointer(s.field3dd4,item*4);const r=frames.rectangle(image,v.record(0x68,16),registerEDI);copy(rect,r);const cell=rectAt(s.field3e0c,i*16);center(rect,cell);
     if(rect.field0>=clip.field8||rect.field4>=clip.fieldc||rect.field8<=clip.field0||rect.fieldc<=clip.field4)continue;const grid=at(0x3de8);image=heap.readPointer(s.field3dd4,item*4);paint(image,registerEDI,rect,grid);
   }}
   const door=s.field3dc4;if(!nil(door)&&s.field3c60!==2)virtual(door,door.execution?.field0??heap.readPointer(door,0),0x70,destination,0);
   const original=heap.readPointer(raw,0x40);ready=false;if(!nil(original))call('freeNativePetConstruction',original);heap.releaseStackStorage(raw);
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(ready){const live=heap.readPointer(raw,0x4c);if(!nil(live)){call('freeNativePetConstruction',live);heap.writePointer(raw,0x4c,null);}}heap.releaseStackStorage(raw);}throw error;}
 }
 function invoke(value,table,slot,...args){if(table!==NATIVE_CASE_TABLES.root)return call('invokeUnknownNativeCaseDrawingVirtual',value,table,slot,...args);const actor=owner(value);if(slot===0x74)return draw(actor,...args);if(slot===0x50){createNativePetDrawing(world).afterDrawRegions(actor);return invoke(actor,actor.execution.field0,0x120,1);}if(slot===0x120)return createNativeFrameReference(actor,world).advanceToNextBallState(Boolean(Number(args[0])&255));return call('invokeUnknownNativeCaseDrawingVirtual',actor,table,slot,...args);}
 return{draw,invoke};
}
