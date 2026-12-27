import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeAreaHeadDeletion} from './native-area-head-deletion.js';
import {createNativePlaypenArea} from './native-playpen-area.js';
import {createNativeSceneCandidateQuery} from './native-scene-candidate-query.js';
import {createNativeSceneMembership} from './native-scene-membership.js';
import {createNativeSurfaceDestruction} from './native-surface-destruction.js';
import {invokeNativeFramePublicationVirtual} from './native-surface-virtuals.js';
import {createNativeHostToyInitialization} from './native-host-toy-initialization.js';
import {createNativeWorldFrameActorDrawing} from './native-world-frame-actor-drawing.js';
import {createNativeWorldFrameOutput,NATIVE_WORLD_OUTPUT_PREDICATE} from './native-world-frame-output.js';
import {createNativeWorldRendererSurfaces} from './native-world-renderer-surfaces.js';
import {drainTrialScene} from './browser-asset-trial-cleanup.js';

// Construct just the native Playpen body. Normal initialization would add it
// to Go To, load toys from storage and bring the Case and resident pets along.
// A private Area never enters the room list, travel history or saved hosts.
export function openTrialScene(context){
 const {world,heap,manager,stage}=context;
 const home=manager.field4.fieldc,pending=manager.field14.fieldc;
 const shell=world.getShlGlobals(),tip=heap.bytes(shell,0x3f1,1)[0],admission=shell.field370,mode=shell.field274;
 const retiring=world.retiringDormantRoom;
 const search=world.nativeCaseSearch?.text();
 const renderer=world.global668e30,backdrop=renderer.field4,brightness=renderer.fieldb8;
 const membership=createNativeSceneMembership(world),cursor=world.global66a338;
 const raw=world.allocateNativePetConstruction(0xaf4);
 if(!raw)throw Error('Could not allocate the Test Pen.');
 heap.bytes(raw).fill(0);
 let area,tile,restoreStage,moved=false;
 try{area=createNativePlaypenArea(world).construct(raw);}
 catch(error){world.freeNativePetConstruction(raw);throw error;}
 const name=Uint8Array.from('Test Pen\0',c=>c.charCodeAt(0));
 area.field32a.set(name);
 area.field9.set(name);
 area.flag8=1;
 area.field10c=3;
 area.field6a4=0;
 // The solid tile is already visible. Skip the normal room's fade from black.
 area.field9c4=0;
 area.flag9c9=0;
 area.field9cc=0x3f800000;
 function restore(){
  restoreStage?.();
  world.assignWorldSceneReference(manager.field4,home);
  world.assignWorldSceneReference(manager.field14,pending);
  renderer.fieldb8=brightness;
  shell.field370=admission;
  shell.field274=mode;
  heap.bytes(shell,0x3f1,1)[0]=tip;
  renderer.field4=backdrop;
  renderer.flag10=1;
  if(tile)createNativeSurfaceDestruction(world).invoke(tile,tile.field0,0,1);
  const head=area.fieldae8;
  try{createNativeAreaHeadDeletion(world).invoke(area,head,head.field0,8,1);}
  finally{world.retiringDormantRoom=retiring;}
  if(search)world.nativeCaseSearch.setText(search);
  membership.collectOrdinals(manager);
 }
 try{
  const surface=world.allocateNativePetConstruction(0xac);
  if(!surface)throw Error('Could not allocate the Test Pen background.');
  heap.bytes(surface).fill(0);
  const surfaces=createNativeWorldRendererSurfaces(world);
  tile=surfaces.constructSurface(surface);
  surfaces.initializeSurface(tile,{field0:0,field4:0,field8:640,fieldc:400},24,0,1,0);
  world.retiringDormantRoom=true;
  world.nativeCaseSearch?.close();
  world.nativeCaseMenuToggle?.close();
  world.nativeCameraOptions?.endUpdate();
  heap.bytes(shell,0x3f1,1)[0]=0;
  shell.field370=0x7fffffff;
  shell.field274=2;
  world.assignWorldSceneReference(manager.field14,null);
  world.assignWorldSceneReference(manager.field4,area);
  membership.rebindEquivalentArea(cursor,area);
  moved=true;
  renderer.field4=tile;
  renderer.fieldb8=0x3f800000;
  renderer.flag10=1;
  restoreStage=stage.openTrial();
  membership.collectOrdinals(manager);
  return {area,async close(){
   membership.rebindEquivalentArea(cursor,home);
   try{await drainTrialScene(context,area);}
   finally{restore();}
  }};
 }catch(error){
  if(moved)membership.rebindEquivalentArea(cursor,home);
  restore();
  throw error;
 }
}

// Use the room's toy loader so seed packets also get their first loose seed.
export function spawnTrialToy(world,name,point){
 const bytes=Uint8Array.from(name+'\0',c=>c.charCodeAt(0));
 const toy=createNativeHostToyInitialization(world).initialize(world.global66a820,bytes,0,point);
 if(!toy)throw Error('Could not load the selected toy in the Test Pen.');
 return toy;
}

// Render live Test Pen actors twice over black and white on the offscreen port
// to recover exact per-pixel alpha without touching the visible screen surface.
export function captureTrialFrame({world,heap}){
 const shell=world.getShlGlobals(),client=shell.field2ac;
 const left=client.left|0,top=client.top|0,right=client.right|0,bottom=client.bottom|0;
 const width=(right-left)|0,height=(bottom-top)|0;
 const renderer=world.global668e30,port=renderer?.fieldc;
 if(width<=0||height<=0||!port?.field94)throw Error('The Playpen frame is not ready.');
 if(Number.isInteger(world.global668e20)&&port.field0)invokeNativeFramePublicationVirtual(world,port,port.field0,0x20,world.global668e20,world.global668e20);
 const ox=port.fieldc|0,oy=port.field10|0,stride=port.field1c|0,surfaceW=port.field14|0,surfaceH=port.field18|0;
 if(left+ox<0||top+oy<0||right+ox>surfaceW||bottom+oy>surfaceH)throw Error('The Playpen frame is not ready.');
 const pixels=heap.bytes(port.field94);
 const raw=heap.registerStackStorage(new Uint8Array(28));
 const views=createNativeHeapRecordViews(heap,raw);
 for(const offset of [0,12,16,20])views.pointers.add(offset);
 const list=views.record(0,12),predicate=views.record(12,16);
 list.field0=world.allocateNativePetConstruction(1);
 if(!list.field0){heap.releaseStackStorage(raw);throw Error('Could not allocate Test Pen capture list.');}
 heap.bytes(list.field0).fill(0);list.field4=0;list.field8=0;
 const predicates=createNativeWorldFrameOutput(world);
 predicates.constructPredicate(predicate,0);predicate.field0=NATIVE_WORLD_OUTPUT_PREDICATE;predicate.fieldc=0;
 const actors=[];
 try{
  createNativeSceneCandidateQuery(world).query(world.global66a820,list,predicate,0,null,false,predicates.invokePredicate);
  const tips=world.global66a240,cursor=world.global66a338;
  const tipsToken=tips?heap.token(tips):null,cursorToken=cursor?heap.token(cursor):null;
  for(const backgroundLayer of [true,false]){
   for(let i=0;i<list.field4;i++){
    const actor=heap.readPointer(list.field0,i*4);
    if(!actor)continue;
    const token=heap.token(actor);
    if(token===cursorToken||token===tipsToken)continue;
    const memory=nativeRuntimeMemoryFor(actor);
    if(Boolean(memory.bytes(actor,0x136,1)[0])!==backgroundLayer)continue;
    const d=createNativeHeapRecordViews(memory,actor).record(0x140,16);
    if(d.field0<right&&d.field4<bottom&&left<d.field8&&top<d.fieldc)actors.push(actor);
   }
  }
 }finally{
  predicates.destroyPredicate(predicate);
  if(list.field0)world.freeNativePetConstruction(list.field0);
  heap.releaseStackStorage(raw);
 }
 const drawing=createNativeWorldFrameActorDrawing(world);
 const drawAll=()=>{for(const actor of actors)drawing.drawChild(actor,port,0);};
 const rowBytes=width*3,xByte=(left+ox)*3;
 const onBlack=new Uint8Array(height*rowBytes);
 try{
  pixels.fill(0);
  drawAll();
  for(let y=0;y<height;y++){
   const src=(surfaceH-1-(top+oy+y))*stride+xByte;
   onBlack.set(pixels.subarray(src,src+rowBytes),y*rowBytes);
  }
  pixels.fill(255);
  drawAll();
 }finally{
  renderer.flag10=1;
 }
 const rgba=new Uint8ClampedArray(width*height*4);
 for(let y=0;y<height;y++){
  const srcRow=(surfaceH-1-(top+oy+y))*stride+xByte,blkRow=y*rowBytes,dstRow=y*width*4;
  for(let x=0,s=srcRow,b=blkRow,d=dstRow;x<width;x++,s+=3,b+=3,d+=4){
   const bB=onBlack[b],bG=onBlack[b+1],bR=onBlack[b+2];
   const wB=pixels[s],wG=pixels[s+1],wR=pixels[s+2];
   if(bB===wB&&bG===wG&&bR===wR){
    rgba[d]=bR;rgba[d+1]=bG;rgba[d+2]=bB;rgba[d+3]=255;
   }else if(bB===0&&bG===0&&bR===0&&wB===255&&wG===255&&wR===255){
    // Empty background pixel remains transparent (0, 0, 0, 0).
   }else{
    const dB=wB-bB,dG=wG-bG,dR=wR-bR;
    if(dB<0||dG<0||dR<0){
     rgba[d]=bR;rgba[d+1]=bG;rgba[d+2]=bB;rgba[d+3]=255;
    }else{
     const alpha=Math.max(0,Math.min(255,255-Math.round((dB+dG+dR)/3)));
     if(alpha>0){
      rgba[d]=Math.min(255,Math.round(bR*255/alpha));
      rgba[d+1]=Math.min(255,Math.round(bG*255/alpha));
      rgba[d+2]=Math.min(255,Math.round(bB*255/alpha));
      rgba[d+3]=alpha;
     }
    }
   }
  }
 }
 return {tick:shell.field368??0,width,height,rgba};
}
