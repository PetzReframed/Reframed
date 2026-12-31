import {createNativeAdoptionPetIcons} from './native-adoption-pet-icons.js';
import {createNativeSurfaceText} from './native-surface-text.js';
import {NATIVE_DOOR_TABLES} from './native-adoption-door.js';
import {createNativeAdoptionDoorDrawing} from './native-adoption-door-drawing.js';
import {translateNativeShellLabel} from './native-shell-labels.js';
import {createNativeToyDrawing} from './native-toy-drawing.js';
import {createNativePetDrawing} from './native-pet-drawing.js';
import {createNativeFrameReference} from './native-frame-reference.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from './native-actor-storage.js';
import {isNativeAdoptionSpriteTable} from './native-adoption-sprite-construction.js';
import {createNativeFilmstripFrames} from './native-filmstrip-frames.js';
import {createNativeTextureDrawing} from './native-texture-drawing.js';
import {NATIVE_ADOPTION_REHOME_DISABLED_RGB} from './native-adoption-rehome.js';
// Sprite_Adpt::Draw4deba0..4df10c. Text services retain original ANSI bytes;
// this coordinator does not substitute browser fonts or omit native text.
// Port addition: Go To moves to the Toy Case in the Adoption Center, and row 3
// (ButtD) is drawn by nativeAdoptionRehome as the split Rehome menu.
export function createNativeAdoptionSpriteDrawing(world){
 const call=(n,...args)=>{if(world[n]===undefined&&n==='measureNativeAdoptionText4405d0')return createNativeSurfaceText(world).measure(...args);if(world[n]===undefined&&n==='drawNativeAdoptionText440040')return createNativeSurfaceText(world).draw(...args);if(typeof world[n]!=='function')throw Error(`Native Adoption sprite drawing requires ${n}.`);const r=world[n](...args);if(r?.then)throw Error(`Native Adoption sprite drawing requires synchronous ${n}.`);return r;};
 const half=n=>Math.trunc((n|0)/2)|0,shift=(r,x,y)=>{r.field0=(r.field0+x)|0;r.field4=(r.field4+y)|0;r.field8=(r.field8+x)|0;r.fieldc=(r.fieldc+y)|0;};
 const copy=(a,b)=>{for(const k of ['field0','field8','field4','fieldc'])a[k]=b[k];};
 const strings=['ButtA','ButtB','ButtC','ButtD'].map(s=>Uint8Array.from([...s].map(c=>c.charCodeAt(0)).concat(0))),labels=['Pick A Pet','Adopt Now'].map(s=>Uint8Array.from([...s].map(c=>c.charCodeAt(0)).concat(0)));
 const frames=createNativeFilmstripFrames(world),drawing=createNativeTextureDrawing(world);
 function draw(value,clip,bounds,destination,flags,capturedTable){const heap=nativeRuntimeMemoryFor(value),actor=value.execution?value:createNativeActorStorage(heap,heap.owner(value),'alpo'),s=actor.execution;if(!isNativeAdoptionSpriteTable(capturedTable??s.field0))throw Error('Native Adoption sprite drawing requires canonical actor.');
  const actorData=()=>{const b=heap.bytes(actor);return new DataView(b.buffer,b.byteOffset,b.length);},readU16=(_a,o)=>actorData().getUint16(o,true),readI32=(_a,o)=>actorData().getInt32(o,true);
  const raw=heap.registerStackStorage(call('getNativeAdoptionSpriteDrawingStackBytes',actor,0x1a4)),views=createNativeHeapRecordViews(heap,raw),textBounds=views.record(0,16),placement=views.record(16,16),indexWord=views.record(0x20,4),text=heap.bytes(raw,0xa4,256);
  const virtual=(target,slot,...args)=>{const table=target.execution?.field0??heap.readPointer(target,0);if(world.invokeNativeAdoptionDrawingVirtual===undefined&&slot===0x478)return createNativeAdoptionPetIcons(world).get(target,table);if(world.invokeNativeAdoptionDrawingVirtual===undefined&&table===NATIVE_DOOR_TABLES.root)return createNativeAdoptionDoorDrawing(world).invoke(target,table,slot,...args);return call('invokeNativeAdoptionDrawingVirtual',target,table,slot,...args);};
  let retire=true;try{
   // The complete widescreen painting already contains the static facade and sign.
   if(!world.wideAdoptionFacadeActive?.()){
    if(world.drawNativeAlpoSprite4ac7e0===undefined)createNativeToyDrawing(world).drawAlpo(actor,clip,bounds,destination,flags);else call('drawNativeAlpoSprite4ac7e0',actor,clip,bounds,destination,flags);
   }
   indexWord.field0=0;
   while((indexWord.field0|0)<3){const i=indexWord.field0|0;if(i<0||i>2){indexWord.field0=(i+1)|0;continue;}
    const button=viewsForActor().record(0x3c60+i*16,16),pressed=readU16(actor,0x3cb0+i*4);
    // The restored right buttons carry English lettering in both frames. ButtA has the
    // same dimensions and an empty face. Keep the Adopt medal to the left of its lettering.
    const captioned=i>=2&&world.restoredRoomSet?.['Adoption Center'];
    const base=frames.find(s.field3c24,strings[captioned?0:i]),index=((base+pressed)<<16)>>16;
    drawing.draw(s.field3c24,index,destination,button,button,253);
    if(i===2&&captioned){
     const medal={field0:button.field0,field4:button.field4,field8:button.field0+27,fieldc:button.fieldc};
     drawing.draw(s.field3c24,frames.find(s.field3c24,strings[i])+pressed,destination,button,medal,253,true);
    }
    let source;
    if(i<2){const pet=heap.readPointer(actor,0x3cf0+i*16);
     if(pet!==null&&pet!==0){const offset=(0x3cb0+i*4),iconRect=viewsForActor().record(0x3cc4+i*16,16),frame=(readU16(actor,offset)<<16)>>16,film=virtual(pet,0x478);drawing.draw(film,frame,destination,iconRect,iconRect,253);const delta=readI32(actor,offset);placement.field8=button.field8;placement.field0=readI32(actor,0x3ccc+i*16);placement.field4=(button.field4+delta)|0;placement.fieldc=(button.fieldc+delta)|0;source=heap.bytes(pet,0x39c4);}
     else{copy(placement,button);const delta=readI32(actor,0x3cb0+i*4);shift(placement,delta,delta);source=labels[0];}
    }else{copy(placement,button);const delta=readI32(actor,0x3cb0+i*4);shift(placement,delta,delta);source=labels[1];}
    let length=source.indexOf(0);if(length<0)throw Error('Native Adoption sprite drawing requires terminated ANSI label.');length++;const target=heap.bytes(raw,0xa4,length);for(let off=0;off<length;off++)target[off]=source[off];
    const shell=call('getShlGlobals');if(world.translateNativeAdoptionLabel47b0a0===undefined)translateNativeShellLabel(shell,text,world);else call('translateNativeAdoptionLabel47b0a0',shell,text);
    if(i<2){if(indexWord.field0===1){placement.field0=(placement.field0-2)|0;placement.field8=(placement.field8+7)|0;}placement.field8=(placement.field8-10)|0;}
    const out=views.record(i<2?0x74:0x94,16),measured=call('measureNativeAdoptionText4405d0',destination,out,text,1,1);copy(textBounds,measured);
    shift(textBounds,(half(placement.field0+placement.field8)-half(textBounds.field0+textBounds.field8))|0,(half(placement.field4+placement.fieldc)-half(textBounds.field4+textBounds.fieldc))|0);
    if(textBounds.field0<placement.field0)shift(textBounds,(placement.field0-textBounds.field0)|0,0);
    if(i===2)shift(textBounds,10,0);
    const width=(placement.field8-placement.field0-(i<2?15:0))|0;
    // The restored Adopt Now artwork uses yellow lettering, including its pressed frame.
    call('drawNativeAdoptionText440040',destination,text,textBounds,captioned&&i===2?251:245,-1,1,1,width);
    indexWord.field0=(indexWord.field0+1)|0;
   }
   if(world.nativeAdoptionRehome){
    const captioned=Boolean(world.restoredRoomSet?.['Adoption Center']);
    const base=frames.find(s.field3c24,strings[captioned?0:3]),items=[];
    world.nativeAdoptionRehome.draw(drawing,s.field3c24,destination,s,base,(source,cell,allowed,isPressed)=>items.push({source,cell,allowed,isPressed}));
    if(items.length){
     const shell=call('getShlGlobals'),out=views.record(0x84,16),translated=[];
     for(const item of items){
      let length=item.source.indexOf(0);if(length<0)throw Error('Native Adoption sprite drawing requires terminated ANSI label.');length++;
      const target=heap.bytes(raw,0xa4,length);for(let off=0;off<length;off++)target[off]=item.source[off];
      if(world.translateNativeAdoptionLabel47b0a0===undefined)translateNativeShellLabel(shell,text,world);else call('translateNativeAdoptionLabel47b0a0',shell,text);
      const end=text.indexOf(0);if(end<0)throw Error('Native Adoption sprite drawing requires terminated ANSI label.');
      translated.push(text.slice(0,end+1));
     }
     const cloneRect=r=>({field0:r.field0,field4:r.field4,field8:r.field8,fieldc:r.fieldc});
     let textStyle=1,fontSize=1,measured=translated.map(buf=>{text.set(buf);return cloneRect(call('measureNativeAdoptionText4405d0',destination,out,text,1,1));});
     const fits=pad=>measured.every((m,idx)=>(m.field8-m.field0)<=Math.max(1,(items[idx].cell.field8-items[idx].cell.field0-pad)|0));
     if(!fits(4)&&world.measureNativeAdoptionText4405d0===undefined){
      textStyle=0;measured=translated.map(buf=>{text.set(buf);return cloneRect(call('measureNativeAdoptionText4405d0',destination,out,text,0,1));});
      if(!fits(2)){fontSize=0;measured=translated.map(buf=>{text.set(buf);return cloneRect(call('measureNativeAdoptionText4405d0',destination,out,text,0,0));});}
     }
     for(let idx=0;idx<items.length;idx++){
      const {cell,allowed,isPressed}=items[idx],m=measured[idx];
      copy(placement,cell);if(isPressed)shift(placement,1,1);
      text.set(translated[idx]);
      const inset=(placement.field8-placement.field0)>4?1:0,top=(half(placement.field4+placement.fieldc)-half(m.field4+m.fieldc))|0;
      textBounds.field0=(placement.field0+inset)|0;textBounds.field8=(placement.field8-inset)|0;
      textBounds.field4=top;textBounds.fieldc=(top+(m.fieldc-m.field4))|0;
      const width=fontSize===0?Math.max(1,(textBounds.field8-textBounds.field0)|0):0;
      call('drawNativeAdoptionText440040',destination,text,textBounds,allowed?245:NATIVE_ADOPTION_REHOME_DISABLED_RGB,-1,textStyle|8,fontSize,width);
     }
    }
   }
   virtual(s.field3d1c,0x70,destination,0);
  }catch(error){if(!Number.isInteger(error?.nativeCode))retire=false;throw error;}finally{if(retire)heap.releaseStackStorage(raw);}
  function viewsForActor(){return createNativeHeapRecordViews(heap,heap.owner(actor));}
 }
 function invoke(value,table,slot,...args){if(!isNativeAdoptionSpriteTable(table))return call('invokeNativeAdoptionDrawingVirtual',value,table,slot,...args);if(slot===0x74)return draw(value,...args,table);const heap=nativeRuntimeMemoryFor(value),actor=value.execution?value:createNativeActorStorage(heap,heap.owner(value),'alpo');if(slot===0x50){createNativePetDrawing(world).afterDrawRegions(actor);if(!isNativeAdoptionSpriteTable(actor.execution.field0))return call('invokeNativeAdoptionDrawingVirtual',actor,actor.execution.field0,0x120,1);return createNativeFrameReference(actor,world).advanceToNextBallState(true);}return call('invokeNativeAdoptionDrawingVirtual',actor,table,slot,...args);}
 return{draw,invoke};
}
