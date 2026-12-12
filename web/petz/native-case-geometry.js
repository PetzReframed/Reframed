import {isNativePictureFrameTable} from './native-family-room-picture-frame.js';
import {isNativeEnchantedBoxTable} from './native-enchanted-box-construction.js';
import {createNativeEnchantedBoxDrawing} from './native-enchanted-box-drawing.js';
import {CASE_BUTTON_WIDTH,CASE_BUTTON_HEIGHT} from './native-case-control-colors.js';
import {CASE_ARROW_WIDTH} from './native-case-slots.js';
import {NATIVE_CASE_TABLES} from './native-case-construction.js';
import {createNativeAdoptionDoor,NATIVE_DOOR_TABLES} from './native-adoption-door.js';
import {caseButtonName,createNativeCaseButtonFrames,NATIVE_CASE_BUTTON_NAMES} from './native-case-button-frames.js';
import {createNativeFilmstripFrames} from './native-filmstrip-frames.js';
import {createNativeSpriteBoundary} from './native-sprite-boundary.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import {createNativeSceneCandidateQuery} from './native-scene-candidate-query.js';
import {createNativeWorldFrameOutput} from './native-world-frame-output.js';
import {createNativeGoalTargetTypes} from './native-goal-target-types.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {nativeStarterToyKind} from './native-adoption-starter-toy-construction.js';
import {nativeAdoptionBallKind} from './native-adoption-ball-construction.js';
import {nativeFamilyRoomToyKind} from './native-family-room-toy-construction.js';
import {createNativeSpriteFlowers,isNativeFlowersTable} from './native-sprite-flowers.js';
import {createNativeKitchenCabinet} from './native-kitchen-cabinet.js';
export const NATIVE_CASE_TOY_PREDICATE=Object.freeze({address:0x5b696c});
// Full Case geometry4e26c0. Door geometry4e7a10 and child toy+2cc are
// genuine virtual consumers, not successful no-ops. Scratch is original72B.
// Internal RECTs share accessors. World hooks still receive fresh ordinary objects.
class CaseRect {
 #data;
 constructor(data){this.#data=data;}
 get field0(){return this.#data.getInt32(0,true);} set field0(v){this.#data.setInt32(0,v,true);}
 get field4(){return this.#data.getInt32(4,true);} set field4(v){this.#data.setInt32(4,v,true);}
 get field8(){return this.#data.getInt32(8,true);} set field8(v){this.#data.setInt32(8,v,true);}
 get fieldc(){return this.#data.getInt32(12,true);} set fieldc(v){this.#data.setInt32(12,v,true);}
}
export function createNativeCaseGeometry(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native Case geometry requires ${n}.`);return world[n](...a);},nil=x=>x===null||x===0,frames=createNativeFilmstripFrames(world),buttons=createNativeCaseButtonFrames(world),heads=createNativeWorldFrameOutput(world),types=createNativeGoalTargetTypes(world);
 const view=(heap,raw,offset,size)=>{const b=heap.bytes(raw);return new DataView(b.buffer,b.byteOffset+offset,size);};
 const internalRect=(heap,raw,offset)=>new CaseRect(view(heap,raw,offset,16));
 const numeric=(d,size)=>{const r={};for(let i=0;i<size;i+=4)Object.defineProperty(r,`field${i.toString(16)}`,{get:()=>d.getInt32(i,true),set:x=>d.setInt32(i,x,true)});return r;};
 const div=(a,b)=>{a|=0;b|=0;if(b===0||(a===-2147483648&&b===-1))throw Error('Native Case geometry IDIV fault.');return Math.trunc(a/b)|0;};
 function invoke(actor,table,slot,...args){return dispatch(actor,table,slot,args,false);}
 function boundsOf(actor,table){return dispatch(actor,table,0x28,[],true);}
 function dispatch(actor,table,slot,args,internal){if(world.invokeNativeCaseVirtual)return call('invokeNativeCaseVirtual',actor,table,slot,...args);const s=actor.execution??actor;if(isNativeEnchantedBoxTable(table)&&slot===0x2cc)return createNativeEnchantedBoxDrawing(world).away(actor,...args);if(slot===0x2cc&&isNativeFlowersTable(table))return createNativeSpriteFlowers(world).awayFrame(actor,...args);/*Flowers 10002cf0*/if(slot===0x2cc&&(isNativePictureFrameTable(table)||nativeStarterToyKind(table)||nativeAdoptionBallKind(table)||nativeFamilyRoomToyKind(table)))return createNativeKitchenCabinet(world).classSlot(actor,table,slot,...args);/*by class: Paint Can 49eee0, Surprise 4a1980, Catnip Plant 10001370, else ToySprite 4ebbe0*/if(table===NATIVE_CASE_TABLES.root){if(slot===0x238)return s.flag3bcc;if(slot===0x23c){s.flag3bcc=args[0];return;}if(slot===0x28){const h=nativeRuntimeMemoryFor(s);const d=view(h,h.owner(s),0x140,16);return internal?new CaseRect(d):numeric(d,16);}if(slot===0x1ac)return update(actor,...args);}if(table===NATIVE_DOOR_TABLES.root&&slot===0x1ac)return createNativeAdoptionDoor(world).updateGeometry(actor,...args);if(table===NATIVE_DOOR_TABLES.root&&slot===0x2c)return createNativeAlpoDrawPoint(actor,world).setDrawRect(...args);return call('invokeUnknownNativeCaseVirtual',actor,table,slot,...args);}
 function predicate(p,t,slot,actor){if(t!==NATIVE_CASE_TOY_PREDICATE)return call('invokeNativeSceneCandidatePredicate',p,t,slot,actor,0);if(slot===0x14){const captured=actor.execution.field0;return captured===NATIVE_DOOR_TABLES.root?0:types.invoke(actor,captured,0x20);}if(slot!==0xc)return call('invokeNativeSceneCandidatePredicate',p,t,slot,actor);if(nil(actor)||(Number(query.invokeActor(actor,0x68))&255))return null;const inverse=p.fieldc===2,accepted=predicate(p,p.field0,0x14,actor);return Boolean(Number(accepted)&255)!==inverse?actor:null;}
 const adapter=new Proxy(world,{get(o,k){if(k==='invokeNativeSceneCandidatePredicate')return predicate;const x=o[k];return typeof x==='function'?x.bind(world):x;}}),query=createNativeSceneCandidateQuery(adapter);
 const copy=(to,from)=>{to.field0=from.field0;to.field8=from.field8;to.field4=from.field4;to.fieldc=from.fieldc;};
 const translate=(r,x,y)=>{const left=r.field0,top=r.field4,right=r.field8,bottom=r.fieldc;r.field0=(left+x)|0;r.field4=(top+y)|0;r.field8=(right+x)|0;r.fieldc=(bottom+y)|0;};
 function update(actor,force){const s=actor.execution,heap=nativeRuntimeMemoryFor(s),owner=heap.owner(s),raw=heap.registerStackStorage(call('getNativeCaseGeometryStackBytes',72)),v=createNativeHeapRecordViews(heap,raw);v.pointers.add(28);const vector=v.record(28,12),rectData=view(heap,raw,4,16),secondData=view(heap,raw,56,16),doorData=view(heap,raw,40,16),boundsData=view(heap,owner,0x3bb0,16);let stage=-1,doorRect;
  const free=()=>{const p=vector.field0;if(!nil(p))call('freeNativePetConstruction',p);},at=(p,i,size)=>numeric(view(heap,p,i*size,size),size);
  try{vector.field0=null;vector.field4=0;vector.field8=0;const allocation=call('allocateNativePetConstruction',1);if(nil(allocation)){const e=call('getRawMemoryErrorState');e.parameter='0';e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Case geometry allocation failed'),{nativeCode:e.code});}heap.bytes(allocation).fill(0);vector.field0=allocation;stage=0;
   if((Number(invoke(actor,s.field0,0x238))&255)||(Number(force)&255)){
    const rect=new CaseRect(rectData),second=new CaseRect(secondData);
    invoke(actor,s.field0,0x23c,0);let strip=s.field3c24,r=frames.rectangle(strip,rect,strip.field112),table=s.field0,top=r.field4,left=r.field0;r=boundsOf(actor,table);const dy=(r.field4-top)|0,dx=(r.field0-left)|0;
    for(let i=0;i<10;i++){const index=buttons.frame(actor,i);r=frames.rectangle(s.field3c24,rect,(index<<16)>>16);const dest=internalRect(heap,owner,0x3c74+i*16);copy(dest,r);translate(dest,dx,dy);}
    const opening=strip.toolbarOpenings?.[s.field3c60];
    if(opening){
     // Coordinates are relative to the Case body. Button state changes the ink only.
     const bounds=boundsOf(actor,table),left=bounds.field0+opening.left,right=bounds.field0+opening.right;
     const top=bounds.field4+opening.top,bottom=bounds.field4+opening.bottom,folded=s.field3c60===2;
     const set=(i,x,y,r,b)=>{const cell=internalRect(heap,owner,0x3c74+i*16);cell.field0=x;cell.field4=y;cell.field8=r;cell.fieldc=b;};
     const toolbarBottom=folded?bottom:top+CASE_BUTTON_HEIGHT;
     // The outer arrow shares its divider with both paging buttons below.
     // The adjacent arrow shares its right border, so it needs one less pixel.
     const columnLeft=right-CASE_ARROW_WIDTH,foldRight=folded?right:columnLeft;
     const cameraRight=foldRight-(folded?19:CASE_ARROW_WIDTH-1),cameraLeft=cameraRight-(folded?25:CASE_BUTTON_WIDTH);
     set(folded?4:3,left,top,cameraLeft,toolbarBottom);set(2,cameraLeft,top,cameraRight,toolbarBottom);
     set(6,cameraRight,top,foldRight,toolbarBottom);
     if(!folded){
      set(5,columnLeft,top,right,toolbarBottom);
      const middle=toolbarBottom+Math.ceil((bottom-toolbarBottom)/2),rowRight=world.nativeCaseSlots?columnLeft:right;
      for(let i=0;i<2;i++){
       const slots=world.nativeCaseSlots,target=slots?slots.target(s,slots.visible(s,i)):s[i===0?'field3d98':'field3da8'].fieldc;
       const y=i?middle:toolbarBottom,b=i?bottom:middle;
       set(i,left+(nil(target)?0:22),y,rowRight,b);set(8+i,left,y,left+22,b);
      }
     }
    }
    // A prebuilt filmstrip has no bitmap template. Derive its slots from the sprite frames.
    else if(s.field3c60===0||s.field3c60===1){const fitted=s.field3c24.fittedToolbar;let x=0,y=0,bottom=0;
     for(const i of[3,2,6,5]){const base=frames.find(s.field3c24,caseButtonName(s,i)),normal=(base+(i===6||i===5&&s.field3c60===1?2:0))|0;
      const r=frames.rectangle(s.field3c24,rect,(normal<<16)>>16),width=(r.field8-r.field0)|0,height=(r.fieldc-r.field4)|0;
      if(i===3){x=(r.field0+dx+(fitted?1:-11))|0;y=(r.field4+dy)|0;}
      const pressed=frames.rectangle(s.field3c24,second,((normal+1)<<16)>>16),dest=internalRect(heap,owner,0x3c74+i*16);
      dest.field0=x;dest.field4=y;dest.field8=(x+Math.max(width,(pressed.field8-pressed.field0)|0))|0;dest.fieldc=(y+Math.max(height,(pressed.fieldc-pressed.field4)|0))|0;x=dest.field8;bottom=Math.max(bottom,dest.fieldc);
     }
     // The normal body bakes its blue panel one row above the native buttons; the cells take that row in.
     for(const i of[3,2,6,5]){const cell=internalRect(heap,owner,0x3c74+i*16);if(!fitted||s.field3c60===0)cell.field4=(cell.field4-1)|0;cell.fieldc=bottom;}
     const left=internalRect(heap,owner,0x3ca4).field0,right=(x-(world.nativeCaseSlots?CASE_ARROW_WIDTH:0))|0;
     // The baked Case body extends one pixel below the last native button; cover it with the joined border.
     for(let i=0;i<2;i++){
      const slots=world.nativeCaseSlots,target=slots?slots.target(s,slots.visible(s,i)):s[i===0?'field3d98':'field3da8'].fieldc;
      const row=internalRect(heap,owner,0x3c74+i*16),icon=internalRect(heap,owner,0x3c74+(i+8)*16);
      const base=frames.find(s.field3c24,NATIVE_CASE_BUTTON_NAMES[i]),nativeRow=frames.rectangle(s.field3c24,rect,base),height=(nativeRow.fieldc-nativeRow.field4)|0;
      row.field0=(left+(nil(target)?0:22))|0;row.field8=right;row.field4=bottom;row.fieldc=(bottom+height+(i===(fitted?0:1)?1:0))|0;icon.field0=left;icon.field8=(left+22)|0;icon.field4=row.field4;icon.fieldc=row.fieldc;bottom=row.fieldc;
     }
    }
    let door=s.field3dc4;if(!nil(door)&&s.field3c60!==2){strip=door.execution.field3c24;r=frames.rectangle(strip,second,strip.field112);doorRect=numeric(doorData,16);copy(doorRect,r);translate(doorRect,(dx-9)|0,(dy-6)|0);door=s.field3dc4;invoke(door,door.execution.field0,0x2c,doorRect);door=s.field3dc4;invoke(door,door.execution.field0,0x1ac,0);}
    r=frames.namedRectangle(s.field3c24,second,'ToyzA');const grid=internalRect(heap,owner,0x3de8);copy(grid,r);translate(grid,dx,dy);
    for(let i=0;i<s.field3e10;i++){const divisor=s.field3dfc,remainder=(i-div(i,divisor)*divisor)|0,height=s.field3e08,gridTop=s.field3dec,bottom=(Math.imul((remainder+1)|0,height)+gridTop)|0,relativeTop=Math.imul(remainder,height),column=div(i,divisor),width=s.field3e04,gridLeft=s.field3de8,right=(Math.imul((column+1)|0,width)+gridLeft)|0,relativeLeft=Math.imul(column,width),t=(relativeTop+s.field3dec)|0,l=(relativeLeft+s.field3de8)|0,dest=internalRect(heap,s.field3e0c,i*16);dest.field4=t;dest.field0=l;dest.field8=right;dest.fieldc=bottom;}
    if(s.field3430.flag8){for(const o of[4,8,12])v.pointers.add(o);const p=v.record(4,16);heads.constructPredicate(p,0);p.field0=NATIVE_CASE_TOY_PREDICATE;stage=1;query.enumerate(s.field3430,vector,p,1);stage=2;heads.destroyPredicate(p);stage=0;for(let i=0;i<s.field3e00;i++){const target=heap.readPointer(vector.field0,i*4);if(!nil(target)){const points=s.field3e18,t=target.execution.field0,point=at(points,i,8),cell=at(s.field3e0c,i,16),z=(div(i,s.field3df8)-s.field3dfc+5)|0;invoke(target,t,0x2cc,z,cell,point);}}}
    if(!nil(s.field3678)){r=boundsOf(actor,s.field0);doorRect??=numeric(doorData,16);doorRect.field0=r.field0;doorRect.field8=r.field8;const t=(r.field4+25)|0,b=s.field3678;doorRect.field4=t;doorRect.fieldc=(t+25)|0;createNativeSpriteBoundary(world).setRectangle(b,doorRect);}
   }
   const size=s.field3c60;if(size===2){let r=boundsOf(actor,s.field0);const half=div((r.fieldc-r.field4-26)|0,2);r=boundsOf(actor,s.field0);const bounds=new CaseRect(boundsData);copy(bounds,r);const bottom=bounds.fieldc,left=bounds.field0,top=bounds.field4;bounds.field4=(top+half)|0;bounds.fieldc=(bottom-half)|0;bounds.field8=(left+22)|0;}else if(size===0||size===1){boundsOf(actor,s.field0);let r=boundsOf(actor,s.field0);const half=div((r.field8-r.field0-80)|0,2);r=boundsOf(actor,s.field0);const bounds=new CaseRect(boundsData);copy(bounds,r);const left=bounds.field0,right=bounds.field8,top=bounds.field4;bounds.field0=(left+half)|0;bounds.field8=(right-half)|0;bounds.fieldc=(top+25)|0;}
   free();stage=-1;heap.releaseStackStorage(raw);
  }catch(e){if(Number.isInteger(e?.nativeCode)){if(stage===1)heads.destroyPredicate(v.record(4,16));if(stage>=0)free();heap.releaseStackStorage(raw);}throw e;}
 }
 return{update,invoke,enumerateToys:query.enumerate};
}
