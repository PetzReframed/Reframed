import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews,nativeActorRetainedView} from './native-actor-storage.js';
import {copyNativeBallStateRaw} from './native-frame-reference.js';
import {createNativeReferenceLink,constructNativeSpriteReference,NATIVE_REFERENCE_LINK_VTABLE} from './native-reference-link.js';
import {createNativeWorldRendererSurfaces} from './native-world-renderer-surfaces.js';
import {invokeNativeFramePublicationVirtual} from './native-surface-virtuals.js';
import {createNativeSurfaceDestruction} from './native-surface-destruction.js';
import {createNativeBallzDrawing} from './native-ballz-drawing.js';
import {createNativeCartesianPoseCache,createNativeCartesianPoseState} from './native-cartesian-pose-cache.js';
import {createNativeHeapFrameGeometry} from './native-heap-frame-geometry.js';
import {createNativeSurfaceDibExport} from './native-surface-dib-export.js';
import {beginPortraitCoverage,bindNativePetPortraitCoverage,watchStackedPortrait,finishStackedPortrait,cancelStackedPortrait} from './native-pet-portrait-coverage.js';
import {nativeAdoptionBallKind} from './native-adoption-ball-construction.js';

// XBallz45a960..45ac37, typed catch45ac37..45ac78. Actor supplies the
// existing shared geometry services; the original receiver is captured Ballz.
export function createNativeBallzBitmapRendering(world){
 const nil=x=>x===null||x===0,fail=n=>{throw Error(`Native Ballz bitmap rendering requires ${n}.`);},call=(n,...a)=>{if(typeof world[n]!=="function")fail(n);const r=world[n](...a);if(r?.then)fail(`synchronous ${n}`);return r;};
 const allocate=n=>{const p=call('allocateNativePetConstruction',Math.max(n>>>0,1));if(!nil(p)){nativeRuntimeMemoryFor(p).bytes(p).fill(0);return p;}const e=call('getRawMemoryErrorState');e.parameter=String(n|0);e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native bitmap allocation failed'),{nativeCode:e.code});};
 const surfaces=createNativeWorldRendererSurfaces(world),links=createNativeReferenceLink(world),geometry=createNativeHeapFrameGeometry(world).hostServices,scoped=new Proxy(world,{get(t,k){return geometry[k]??Reflect.get(t,k,t);}});
 function render(actor,ballz,source,sourceRect,destinationRect,color,under,over,captureCoverage=false){
  const heap=nativeRuntimeMemoryFor(ballz),bytes=call('getNativeBallzBitmapStackBytes',actor,0x184);if(!heap||!(bytes instanceof Uint8Array)||bytes.length!==0x184)fail('shared Ballz and exact automatic bytes');
  const raw=heap.registerStackStorage(bytes),v=createNativeHeapRecordViews(heap,raw);v.pointers.add(0xe4);const pose=v.record(0,0x134),src=v.record(0x160,16),dst=v.record(0x170,16),surfaceRect=v.record(0x138,16),overlayRect=v.record(0x150,16);
  let retainedRaw=null,retained=null,surface=null,ownedPose=false;
  const destroyPose=(clear=false)=>{const list=retained;links.destroy(list.fieldc,0);const count=list.field4,storage=list.field0;if(count){const rv=createNativeHeapRecordViews(heap,heap.owner(storage)),base=heap.bytes(storage).byteOffset-heap.owner(storage).byteOffset;for(let i=0;i<(count>>>0);i++){const off=base+i*16;for(const d of[0,4,8,12])rv.pointers.add(off+d);const row=rv.record(off,16),ref=heap.resolvePointer(heap.token(row));if(ref.field0===NATIVE_REFERENCE_LINK_VTABLE)links.destroy(ref,0);else call('invokeNativeBitmapRetainedVirtual',ref,ref.field0,8,0);}}const storageNow=list.field0;if(!nil(storageNow)){call('freeNativePetConstruction',storageNow);list.field0=null;}call('freeNativePetConstruction',retainedRaw);if(clear)pose.fielde4=null;};
  const deleteSurface=()=>{if(!nil(surface))createNativeSurfaceDestruction(world).invoke(surface,surface.field0,0,1);};
  const copyRect=(to,from)=>{to.field0=from.field0;to.field4=from.field4;to.field8=from.field8;to.fieldc=from.fieldc;};
  const overlay=other=>{if(nil(other))return;const rect=call('invokeNativeBitmapActorVirtual',other,other.execution.field0,0x28);overlayRect.field0=rect.field0;overlayRect.field4=rect.field4;overlayRect.field8=rect.field8;const bottom=rect.fieldc,table=other.execution.field0;overlayRect.fieldc=bottom;call('invokeNativeBitmapActorVirtual',other,table,0x74,overlayRect,overlayRect,surface,0);};
  try{
   pose.fielde4=null;retainedRaw=allocate(0x1c);
   try{retained=nativeActorRetainedView(retainedRaw);retained.field0=null;retained.field4=0;retained.field8=0;retained.field0=allocate(0);constructNativeSpriteReference(retained.fieldc);retained.fieldc.field0=NATIVE_REFERENCE_LINK_VTABLE;}catch(e){if(Number.isInteger(e?.nativeCode))call('freeNativePetConstruction',retainedRaw);throw e;}
   pose.fielde4=retained;copyNativeBallStateRaw(pose,0,source,0,world);ownedPose=true;
   try{
    if(!nil(sourceRect)){
     if(nil(destinationRect)){const left=sourceRect.field0,right=sourceRect.field8,top=sourceRect.field4,bottom=sourceRect.fieldc;src.field0=0;src.field4=0;src.field8=(right-left)|0;src.fieldc=(bottom-top)|0;copyRect(dst,src);}
     else{const left=destinationRect.field0,right=destinationRect.field8,top=destinationRect.field4,bottom=destinationRect.fieldc;src.field0=sourceRect.field0;src.field8=sourceRect.field8;src.field4=sourceRect.field4;src.fieldc=sourceRect.fieldc;dst.field0=left;dst.field4=top;const width=(right-left)|0;dst.field8=width%4?(left+Math.trunc(width/4)*4+4)|0:right;dst.fieldc=bottom;}
    }else{
     const p=createNativeCartesianPoseState(new Uint32Array(bytes.buffer,bytes.byteOffset,77));if(world.getNativeBitmapCartesian===undefined)createNativeCartesianPoseCache(actor,scoped).get(ballz,p);else call('getNativeBitmapCartesian',actor,ballz,p);
     const width=(pose.field10c-pose.field104)|0,height=(pose.field110-pose.field108)|0,aligned=width%4?(Math.trunc(width/4)*4+4)|0:width;src.field0=0;src.field4=0;src.field8=aligned;src.fieldc=height;copyRect(dst,src);
    }
    surfaceRect.field0=0;surfaceRect.field4=0;surfaceRect.field8=((dst.field8-dst.field0)+32)|0;surfaceRect.fieldc=((dst.fieldc-dst.field4)+32)|0;
    const allocation=allocate(0xac);try{surface=surfaces.constructSurface(allocation);}catch(e){if(Number.isInteger(e?.nativeCode))call('freeNativePetConstruction',allocation);throw e;}
    surfaces.initializeSurface(surface,surfaceRect,24,1,1,1);const y=(-dst.field4)|0,x=(-dst.field0)|0;let table=surface.field0;invokeNativeFramePublicationVirtual(world,surface,table,0x20,x,y);table=surface.field0;invokeNativeFramePublicationVirtual(world,surface,table,0x18,dst,color);
    let finishCoverage=null,beforeStacked;
    if(captureCoverage&&nil(under)&&nil(over)&&surface.field94&&world.drawNativeBallz459140===undefined){
     // A clipping effect saves a copy of the backdrop. Its later restore could
     // reintroduce marker pixels if a stacked draw cancelled capture meanwhile.
     let stacked=!nil(heap.readPointer(retained,0x18));
     if(!stacked&&retained.field4>0){
      const rows=retained.field0,owner=heap.owner(rows),base=heap.bytes(rows).byteOffset-owner.byteOffset;
      for(let i=0;i<retained.field4&&!stacked;i++)stacked=!nil(heap.readPointer(owner,base+16*i+12));
     }
     if(!stacked||!heap.bytes(pose,0xe8,1)[0]){
      const palettes=[world.global662cd8];
      world.nativePetPalettes?.around(actor,()=>{
       palettes.push(world.global662cd8);
       const parts=world.nativePetPalettes.parts;
       if(parts)for(const table of new Set([...parts.balls,...parts.lines]))if(table)palettes.push(table);
      },ballz);
      finishCoverage=beginPortraitCoverage(heap.bytes(surface.field94),surface.field1c,surface.field18,dst.field8-dst.field0,dst.fieldc-dst.field4,palettes);
      if(stacked&&finishCoverage){
       watchStackedPortrait(surface,()=>{finishCoverage();finishCoverage=null;});
       beforeStacked=table=>{
        // Both original ornament classes inherit Alpo Draw 4ac7e0. The
        // texture decoder checks the reached film and actual frame mode.
        const kind=nativeAdoptionBallKind(table);
        if((kind!=='hoop'&&kind!=='fthr')||world.invokeNativeBallzDrawingVirtual!==undefined||
           world.invokeNativeFramePublicationVirtual!==undefined||world.drawNativeBitmap!==undefined||
           world.drawNativeBitmapSpriteClipped!==undefined||world.blitNativeBitmapSpriteFrame!==undefined||
           world.castNativeTextureSpriteSurface!==undefined)cancelStackedPortrait(surface);
       };
      }
     }
    }
    try{
     // A portrait is stored in the classic pet. Leave display-only copies and opacity out of it.
     overlay(under);if(world.drawNativeBallz459140===undefined)createNativeBallzDrawing(world,beforeStacked).draw(actor,ballz,surface,src,pose,false);else call('drawNativeBallz459140',actor,ballz,surface,src,pose);overlay(over);
    }finally{if(beforeStacked)finishStackedPortrait(surface);}
    const coverage=finishCoverage?.();
    var result=world.exportNativeSurfaceDib440a60===undefined?createNativeSurfaceDibExport(world).exportBitmap(surface,dst):call('exportNativeSurfaceDib440a60',surface,dst);
    if(coverage)bindNativePetPortraitCoverage(result,coverage);
   }catch(e){if(Number.isInteger(e?.nativeCode)){deleteSurface();const code=call('getRawMemoryErrorState').code;call('reportRawMemoryDiagnostic',0x63ac58,0x63fb90,0xd86,code);throw Object.assign(Error('Native Ballz bitmap rendering failed'),{nativeCode:call('getRawMemoryErrorState').code});}throw e;}
   deleteSurface();ownedPose=false;destroyPose();heap.releaseStackStorage(raw);return result;
  }catch(e){if(Number.isInteger(e?.nativeCode)){if(ownedPose)destroyPose(true);heap.releaseStackStorage(raw);}throw e;}
 }
 return{render};
}
