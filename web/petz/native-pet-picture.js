import {createNativeBallzBitmapRendering} from './native-ballz-bitmap-rendering.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {nativeActorRetainedView,createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeCartesianPoseState,createNativeCartesianPoseCache} from './native-cartesian-pose-cache.js';
import {createNativeHeapFrameGeometry} from './native-heap-frame-geometry.js';
import {createNativeBallStateConstruction} from './native-ball-state-construction.js';
import {createNativeRetainedDestruction} from './native-retained-destruction.js';
import {copyNativeBallStateRaw} from './native-frame-reference.js';
import {createNativePetSaveBitmap} from './native-pet-save-bitmap.js';
import {combinePortraitCoverage} from './native-pet-portrait-coverage.js';
import {NATIVE_PET_CONSTRUCTION_VTABLES} from './native-pet-construction.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
// Pet portrait4d3620..4d3ccb. EH5def70/map5def90 owns the copied
// BallState and the temporary XBitmap allocation only. Rendered DIB handles
// are not EH-owned. The unused caller argument does not select the backdrop:
// rendering uses palette index4; XBitmap conversion always uses index243.
export function createNativePetPicture(world){
 const fail=n=>{throw Error(`Native pet picture requires ${n}.`);},nil=x=>x===null||x===0;
 const call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const v=world[n](...a);if(v?.then)fail(`synchronous ${n}`);return v;};
 const geometry=createNativeHeapFrameGeometry(world).hostServices;
 const scoped=new Proxy(world,{get(t,n){const v=t[n]??geometry[n];return typeof v==='function'?v.bind(t):v;}});
 const bitmap=createNativePetSaveBitmap(world),free=p=>call('freeNativePetConstruction',p);
 const midpoint=(a,b)=>Math.trunc(((a+b)|0)/2)|0;
 const ftol=x=>!Number.isFinite(x)||x<-(2**63)||x>=2**63?0:Math.trunc(x)|0;
 function capture(actor){
  const heap=nativeRuntimeMemoryFor(actor);if(!heap)fail('shared actor heap');
  const bytes=call('getNativePetPictureStackBytes',0x194);if(!(bytes instanceof Uint8Array)||bytes.length!==0x194)fail('404 automatic bytes');
  const stack=heap.registerStackStorage(bytes),raw=heap.bytes(stack),state=createNativeCartesianPoseState(new Uint32Array(raw.buffer,raw.byteOffset+0x60,77));
  const arrays=new WeakMap(),lists=new WeakMap();
  function array(p){if(nil(p))return null;if(Array.isArray(p))return p;if(arrays.has(p))return arrays.get(p);const b=heap.bytes(p),views=createNativeHeapRecordViews(heap,p),a=Array.from({length:b.length/16},(_,i)=>{for(const o of [0,4,8,12])views.pointers.add(i*16+o);return views.record(i*16,16);});heap.bindView(a,p);arrays.set(p,a);return a;}
  function list(p){p=nativeActorRetainedView(p);if(lists.has(p))return lists.get(p);const v={get field0(){return array(p.field0);},set field0(x){p.field0=x;},get field4(){return p.field4;},set field4(x){p.field4=x;},get field8(){return p.field8;},set field8(x){p.field8=x;},get fieldc(){return p.fieldc;},pointerToken:heap.token(p)};lists.set(p,v);return v;}
  const bridge={...geometry,allocateBallStateRetained:n=>{const p=call('allocateNativePetConstruction',n);return nil(p)?null:list(p);},allocateRetainedReferences:n=>array(call('allocateNativePetConstruction',n)),getBallStateRetained:token=>list(heap.resolvePointer(token)),freeRetainedReferences:free,
   destroyBallStateRetained:token=>createNativeRetainedDestruction({...geometry,freeRetainedReferences:free}).destroy(list(heap.resolvePointer(token))),freeBallStateRetained:token=>free(heap.resolvePointer(token))};
  const states=createNativeBallStateConstruction(bridge),source=p=>{const b=heap.bytes(p.execution.field4b64,0x44f0,0x134);return createNativeCartesianPoseState(new Uint32Array(b.buffer,b.byteOffset,77));};
  const rect=(offset)=>{const v=new DataView(raw.buffer,raw.byteOffset+offset,16),r={};for(const [i,k]of ['left','top','right','bottom'].entries())Object.defineProperty(r,k,{get:()=>v.getInt32(i*4,true),set:x=>v.setInt32(i*4,x,true),enumerable:true});for(const [i,k]of ['field0','field4','field8','fieldc'].entries())Object.defineProperty(r,k,{get:()=>v.getInt32(i*4,true),set:x=>v.setInt32(i*4,x,true)});return r;};
  const target=rect(0xc),bounds=rect(0x2c);
  const compute=p=>world.computeNativePetPicturePose4564b0===undefined?createNativeCartesianPoseCache(p,scoped).get(p.execution.field3080,state):call('computeNativePetPicturePose4564b0',p,state);
  let pictureFrame;
  function fit(p,w,h,captureInfo=true){const info=p.execution.field4b64;target.left=0;target.top=0;target.right=w;target.bottom=h;state.field14=info.field12d10;state.field3c=(captureInfo?info:p.execution.field4b64).field12d14;compute(p);
   const x=w/((state.field10c-state.field104)|0),y=Math.fround(h/((state.field110-state.field108)|0)),factor=x<y||Number.isNaN(x)||Number.isNaN(y)?Math.fround(x):y;
   state.field14=ftol(factor*state.field14);state.field3c=ftol(factor*state.field3c);pictureFrame=compute(p);
   bounds.left=state.field104;bounds.top=state.field108;bounds.right=state.field10c;bounds.bottom=state.field110;
   const dx=(midpoint(bounds.left,bounds.right)-midpoint(target.left,target.right))|0,dy=(midpoint(bounds.top,bounds.bottom)-midpoint(target.top,target.bottom))|0;
   target.left=(target.left+dx)|0;target.right=(target.right+dx)|0;target.top=(target.top+dy)|0;target.bottom=(target.bottom+dy)|0;
  }
  function render(p){const model=p.execution.field3080,order=model.field9a20,saved=pictureFrame?order.slice():null;
   try{
    if(saved){
     // Exact depth ties retain room animation history in the original sorter.
     // Keep overlapping body balls behind the portrait's eyes without changing
     // the authored pose, geometry, or the room's live ordering.
     const data=model.field184,eyes=[data.field8a0,data.field8a4],pupils=[data.field8a8,data.field8ac],points=pictureFrame.field544.points,radii=pictureFrame.field144,total=(model.field150+model.field10c0)|0;
     for(const eye of eyes){
      if(eye<0||eye>=total||radii[eye]<=0)continue;
      let at=order.subarray(0,total).indexOf(eye);if(at<0)continue;
      for(let j=at+1;j<total;j++){
       const body=order[j];if(eyes.includes(body)||pupils.includes(body)||radii[body]<=0||points[body][2]!==points[eye][2])continue;
       if(body>=model.field150&&model.field9cc[body-model.field150]<=0||data['field'+(0x74+body*4).toString(16)]===14)continue;
       const dx=points[body][0]-points[eye][0],dy=points[body][1]-points[eye][1],radius=radii[body]+radii[eye];
       if(dx*dx+dy*dy>=radius*radius)continue;
       order[at]=body;order[j]=eye;at=j;
      }
     }
    }
    if(world.renderNativePetPicture45a960!==undefined)return call('renderNativePetPicture45a960',model,state,bounds,target,4,0,0);const views=createNativeHeapRecordViews(heap,stack);views.pointers.add(0x60+0xe4);return createNativeBallzBitmapRendering(world).render(p,model,views.record(0x60,0x134),bounds,target,4,0,0,true);
   }finally{if(saved)order.set(saved);}
  }
  let eh=-1,allocation=null;
  try{
   states.copyConstruct(state,source(actor));eh=0;fit(actor,108,80);heap.bytes(actor.execution.field3080,0x78e8,1)[0]=1;
   const info=actor.execution.field4b64,old=heap.readPointer(info,0x1404);if(!nil(old)){bitmap.destroy(old);free(old);heap.writePointer(info,0x1404,null);}
   allocation=call('allocateNativePetConstruction',8);eh=1;const next=nil(allocation)?null:bitmap.construct(allocation);heap.writePointer(actor.execution.field4b64,0x1404,next);eh=0;
   const first=render(actor),id=actor.execution.field4900&65535;
   if(id!==65535){
    const width=(target.right-target.left)|0,height=(target.bottom-target.top)|0,count=world.global66a860,rows=count>0?heap.pointerWords(world.global66a85c):null;let partner=null;
    for(let i=0;i<count;i++){const p=rows[i];if(((p.execution??p).field3694&65535)===(id&65535)){partner=p;break;}}
    if(world.castNativePetPicturePartner!==undefined)partner=call('castNativePetPicturePartner',partner);else if(partner&&!isNativeBreedVtable(partner.execution.field0)&&partner.execution.field0!==NATIVE_PET_CONSTRUCTION_VTABLES.root)fail('canonical PetSprite partner RTTI');
    if(!partner)fail('nonnull paired PetSprite after native RTTI');
    const views=createNativeHeapRecordViews(heap,stack);views.pointers.add(0x60+0xe4);const destination=views.record(0,0x194),partnerInfo=partner.execution.field4b64,srcViews=createNativeHeapRecordViews(heap,partnerInfo);srcViews.pointers.add(0x44f0+0xe4);
    copyNativeBallStateRaw(destination,0x60,srcViews.record(0,heap.bytes(partnerInfo).length),0x44f0,scoped);
    fit(partner,72,53,false);heap.bytes(partner.execution.field3080,0x78e8,1)[0]=1;const second=render(partner),pixels=call('globalLock',first),w=(target.right-target.left)|0,h=(target.bottom-target.top)|0,palette=world.global662cd8;
    if(!(palette instanceof Uint8Array)||palette.length<19)fail('live palette bytes662ce8..a');
    const green=palette[17],red=palette[18],blue=palette[16],clear=o=>pixels[o]===blue&&pixels[o+1]===green&&pixels[o+2]===red;let padding=0;
    outer:for(;padding<width;padding++)for(let y=0;y<height;y++)if(!clear(40+(y*width+padding)*3))break outer;
    if(padding>1){for(let y=0;y<height;y++){let to=40+y*width*3+3,from=40+(y*width+padding)*3;for(let n=(width-padding)*3;n>0;n--)pixels[to++]=pixels[from++];}
     // Original4d3bba never advances its destination, leaving stale pixels.
     // Clear the complete original trailing span, retaining its start column.
     const tail=(width-padding+2)*3;if(tail<width*3)for(let y=0;y<height;y++)for(let x=tail;x<width*3;x+=3){const o=40+y*width*3+x;pixels[o]=blue;pixels[o+1]=green;pixels[o+2]=red;}}
    const overlay=call('globalLock',second);let from=40,to=40+(2*width-w)*3;
    for(let y=0;y<h;y++){for(let x=0;x<w;x++){if(overlay[from]!==blue||overlay[from+1]!==green||overlay[from+2]!==red){pixels[to]=overlay[from];pixels[to+1]=overlay[from+1];pixels[to+2]=overlay[from+2];}from+=3;to+=3;}to+=(width-w)*3;}
    combinePortraitCoverage(first,second,width,height,w,h,padding);
    const unlock=world.globalUnlock;if(typeof unlock!=='function')fail('globalUnlock');unlock.call(world,second);call('globalFree',second);unlock.call(world,first);
   }
   bitmap.install(heap.readPointer(actor.execution.field4b64,0x1404),first,243);eh=-1;states.destroy(state);heap.releaseStackStorage(stack);
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(eh===1)free(allocation);if(eh>=0)states.destroy(state);heap.releaseStackStorage(stack);}throw error;}
 }
 return{capture};
}
