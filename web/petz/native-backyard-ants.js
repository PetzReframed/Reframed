import {nativeSceneOfAreaTable} from './native-scene-area-tables.js';
import {createNativeBackyardAntFood} from './native-backyard-ant-food.js';
import {createBackyardAntGroup} from './backyard-ant-group.js';
import {createNativePetRestoredAdmission} from './native-pet-restored-admission.js';
import {createNativeAlpoPhysicsArea} from './native-alpo-physics-area.js';
import {createBackyardAntModel} from '../shared/backyard-ant-model.js';

const isBackYard=area=>nativeSceneOfAreaTable(area?.field0)==='backYard';
const rect=(left,top,right,bottom)=>({field0:left,field4:top,field8:right,fieldc:bottom});
const union=(a,b)=>rect(Math.min(a.field0,b.field0),Math.min(a.field4,b.field4),Math.max(a.field8,b.field8),Math.max(a.fieldc,b.fieldc));
const overlaps=(a,b)=>a.field0<b.field8&&b.field0<a.field8&&a.field4<b.fieldc&&b.field4<a.fieldc;

// Port addition: a bounded four-member visitor group. Food remains an actual
// native sprite. Only the ant poses and their transient claims live here.
export function createNativeBackyardAnts(world,{surface,loadModel=async()=>{
 const response=await fetch('/api/petz/backyard-ants/model.json');
 if(!response.ok)throw Error(`Back Yard ant model failed to load (${response.status}).`);
 return createBackyardAntModel(await response.json());
}}){
 const food=createNativeBackyardAntFood(world),admission=createNativePetRestoredAdmission(world),physics=createNativeAlpoPhysicsArea(world);
 const assetWait=Object.freeze({kind:'assets',room:'Back Yard'});
 let model=null,loading=null,area=null,rows=[],previous=[],disposed=false;
 function bounds(){
  const s=world.getShell(),r=s.field2ac;
  return typeof r==='number'?{left:r,top:s.field2b0,right:s.field2b4,bottom:s.field2b8}:
   {left:r.field0??r.left,top:r.field4??r.top,right:r.field8??r.right,bottom:r.fieldc??r.bottom};
 }
 const frame=ant=>model.frame(ant.id,{heading:ant.heading,phase:ant.phase,walking:ant.walking,carrying:ant.mode==='carry'||ant.mode==='plate-carry'});
 const group=createBackyardAntGroup({food,bounds,
  ground:(x,y)=>admission.floor(area,area.field0,{field0:Math.round(x),field4:Math.round(y)}),
  mouth:ant=>{const f=frame(ant);return{x:f.mouthX-f.anchorX,y:f.mouthY-f.anchorY};}
 });
 function sceneGate(destination){
  if(disposed||!isBackYard(destination)||model)return null;
  return assetWait;
 }
 const ownsAssetWait=intent=>intent===assetWait;
 function resolveAssetWait(intent){
  if(!ownsAssetWait(intent))throw Error('Back Yard ant loading requires its own asset intent.');
  if(disposed)throw Error('Back Yard ant loading has been disposed.');
  return loading??=Promise.resolve().then(loadModel).then(value=>{if(!disposed)model=value;return true;}).catch(error=>{loading=null;throw error;});
 }
 function reset(){group.reset();food.dispose();area=null;rows=[];}
 function update(current){
  if(!isBackYard(current)){if(area)reset();group.update(null);return;}
  if(!model)return;
  if(area&&area!==current)reset();
  // Scene > Disable Ants (world.nativeGameplay.disableAnts): ants that are out let go of what they hold and run out of
  // the room, and none come while it is on.
  if(world.nativeGameplay?.disableAnts===true){
   if(!group.ants.length){if(area)reset();group.update(null);return;}
   group.flee();
  }
  area=current;
  group.update(current);
  rows=group.ants.map(ant=>{
   const image=frame(ant),left=Math.round(ant.x-image.anchorX),top=Math.round(ant.y-image.anchorY);
   return{ant,image,bounds:rect(left,top,left+image.width,top+image.height)};
  }).sort((a,b)=>a.ant.y-b.ant.y||a.ant.id-b.ant.id);
 }
 // Both regions are necessary: merely marking the final screen dirty would
 // leave the previous ant pixels in the intermediate composition buffer.
 function dirty(add){
  for(const old of previous)add(old.bounds);
  for(const row of rows)add(row.bounds);
 }
 function spray(source,contact){
  if(!area||world.global66a820!==area||source.execution.field3b64!==area)return false;
  for(const {image,bounds:r} of rows){
   if(!overlaps(r,contact))continue;
   for(let y=Math.max(r.field4,contact.field4);y<Math.min(r.fieldc,contact.fieldc);y++){
    for(let x=Math.max(r.field0,contact.field0);x<Math.min(r.field8,contact.field8);x++){
     if(image.rgba[((y-r.field4)*image.width+x-r.field0)*4+3])return group.spray();
    }
   }
  }
  return false;
 }
 function depth(actor){
  const s=actor.execution;let ground=0;
  if(area&&(s.field3c10===0||s.field3c10===3))ground=Math.max(0,physics.invoke(area,area.field0,0xc0,s.field140,s.field148)-s.field3c0c);
  return s.field14c+ground+(s.field3b6c||0);
 }
 function beginDraw(destination,clips){
  if(!rows.length){previous=[];return null;}
  const painted=new Set();
  function draw(row){
   const handle=surface.bitmapForSurface(destination),info=surface.describeBitmap(handle);
   if(info.bitsPerPixel!==24)throw Error('Back Yard ants require the native 24-bit composition surface.');
   const pixels=surface.bitmapPixels(handle),origin=surface.bitmapOriginForSurface(destination);
   const old=previous.find(value=>value.ant===row.ant),motion=old?union(old.bounds,row.bounds):row.bounds;
   world.nativeFrameMotion?.before(row.ant,destination,motion);
   const {image,bounds:r}=row;
   for(let y=0;y<image.height;y++)for(let x=0;x<image.width;x++){
    const source=(y*image.width+x)*4,alpha=image.rgba[source+3];if(!alpha)continue;
    const wx=r.field0+x,wy=r.field4+y,bx=wx+origin.x,by=wy+origin.y;
    if(bx<0||by<0||bx>=info.width||by>=info.height||!clips.some(c=>wx>=c.field0&&wx<c.field8&&wy>=c.field4&&wy<c.fieldc))continue;
    const target=(info.topDown?by:info.height-1-by)*info.stride+bx*3;
    for(let channel=0;channel<3;channel++)pixels[target+channel]=Math.round((image.rgba[source+2-channel]*alpha+pixels[target+channel]*(255-alpha))/255);
   }
   world.nativeFrameMotion?.after(row.ant,destination,motion,r);
  }
  return{
   beforeActor(actor){
    if(painted.size===rows.length)return;
    const s=actor.execution,r=rect(s.field140,s.field144,s.field148,s.field14c);
    const touching=rows.filter(row=>!painted.has(row)&&overlaps(row.bounds,r));
    if(!touching.length)return;
    // Native ordering is not globally monotone in depth. An unrelated actor
    // must not flush ants ahead of a later, spatially overlapping background.
    const z=depth(actor),ready=new Set(touching.filter(row=>row.ant.y<=z));
    for(let i=rows.length-1;i>=0;i--)if(ready.has(rows[i])){
     for(let j=0;j<i;j++)if(!painted.has(rows[j])&&overlaps(rows[j].bounds,rows[i].bounds))ready.add(rows[j]);
    }
    for(const row of rows)if(ready.has(row)){draw(row);painted.add(row);}
   },
   finish(){for(const row of rows)if(!painted.has(row))draw(row);previous=rows;}
  };
 }
 function dispose(){reset();previous=[];disposed=true;model=null;}
 return{sceneGate,ownsAssetWait,resolveAssetWait,update,reset,dirty,beginDraw,spray,dispose,visits:isBackYard,get ants(){return group.ants;}};
}
