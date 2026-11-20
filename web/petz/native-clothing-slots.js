import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeLnzClothingConstruction,nativeLnzClothingAllocationView,NATIVE_CLOTHING_VTABLES,createNativeLnzClothingRecordStorage} from './native-lnz-clothing-construction.js';
import {createNativeLnzClothingAttachment} from './native-lnz-clothing-attachment.js';
import {createNativeGeometryRebuild} from './native-geometry-rebuild.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import {getNativeBreedVtableEvidence} from './native-breed-startup-values.js';
// Clothing (the pet's worn container: +0 flat rows of 0x110 bytes, +4 their count, +c added
// rows of 0x128, +10 their count, +18 the 512-byte ball mask) as the Salon dresses and
// undresses a pet: PutOnNearestEmptySlot 42a1c0 and RemoveItemFromPet 42a650, with
// XBallz::HitTestDistance 457fd0, XBallz::GetBallOffset 455140, ScriptSprite::GetGlueBall
// 47e790 (-1: the LnZ's default glue ball +322c), Clothing::AddTo 429330 and
// FixupAfterClothingEvent 42a120. A ClothingInfo's +18 is its first part's ball (flat 427e40)
// or the absolute first added ball (added 428b20).
const nil=x=>x===null||x===0||x===undefined;
export function createNativeClothingSlots(world){
 const fail=n=>{throw Error(`Native clothing slots require ${n}.`);};
 const k=createNativeLnzClothingConstruction(world);
 const kind=row=>row.field0===NATIVE_CLOTHING_VTABLES.flat?'flat':row.field0===NATIVE_CLOTHING_VTABLES.added?'added':fail('a flat or added ClothingInfo');
 const info=value=>{if(nil(value)||value.field0===NATIVE_CLOTHING_VTABLES.flat||value.field0===NATIVE_CLOTHING_VTABLES.added)return value;const heap=nativeRuntimeMemoryFor(value),t=heap.readPointer(value,0);return createNativeLnzClothingRecordStorage(heap.bytes(value),t===NATIVE_CLOTHING_VTABLES.flat?'flat':'added');};
 const rows=c=>{const out=[];for(let i=0;i<c.field4;i++)out.push(k.vectorEntry(c,0,'flat',i));for(let i=0;i<c.field10;i++)out.push(k.vectorEntry(c,0xc,'added',i));return out;};
 const words=p=>{const b=nativeRuntimeMemoryFor(p).bytes(p);return new DataView(b.buffer,b.byteOffset,b.byteLength);};
 function hitBall(row){if(kind(row)==='flat')return row.fielde4>0?k.vectorEntry(row,0xe0,'part',0).field0:0;return row.field104>0?Math.abs(words(row.field100).getInt32(0,true)):0;}
 const rect=pet=>{const r=pet.execution;return{field0:r.field140,field4:r.field144,field8:r.field148,fieldc:r.field14c};}; //+28 420c10
 const pose=(pet,base)=>{if(typeof world.getFrameGeometryPose!=='function')fail('getFrameGeometryPose');return world.getFrameGeometryPose(pet,pet.execution.field3080,base);};
 // GetBallOffset 455140 on BallState +3084 with the default glue ball.
 function glueOffset(pet){const ballz=pet.execution.field3080,ball=ballz.fieldc.field184.field322c,p=pose(pet,0x3084),q=p.points[ball],r=rect(pet);
  return{x:(((q[0]<<16)>>16)-((p.bounds.left<<16)>>16)+r.field0)|0,y:(((q[1]<<16)>>16)-((p.bounds.top<<16)>>16)+r.field4)|0};}
 // HitTestDistance 457fd0 on BallState +31b8: sqrt(z^2+dy^2+dx^2), rounded half up.
 function distance(pet,ball,r,point){const p=pose(pet,0x31b8),q=p.points[ball];
  const dy=(((q[1]<<16)>>16)-((p.bounds.top<<16)>>16)+r.field4-point.field4)|0,dx=(((q[0]<<16)>>16)-((p.bounds.left<<16)>>16)+r.field0-point.field0)|0,z=(q[2]<<16)>>16;
  const d=Math.sqrt(Math.imul(z,z)+Math.imul(dy,dy)+Math.imul(dx,dx));if(d>0){const n=Math.trunc(d);return d-n<0.5?n:n+1;}return 0;}
 function changed(pet){const ballz=pet.execution.field3080;if(world.clothesAddBallzChanged!==undefined)return world.clothesAddBallzChanged(pet,ballz);return createNativeGeometryRebuild(pet,world).clothesChanged(ballz);} //454570
 // FixupAfterClothingEvent 42a120 (and its inlined copy): the pet's rectangle moved so the glue
 // ball stays where it was before the change.
 function fixup(pet,before){const after=glueOffset(pet),r=rect(pet),dx=(before.x-after.x)|0,dy=(before.y-after.y)|0;
  createNativeAlpoDrawPoint(pet,world).setDrawRect({field0:(r.field0+dx)|0,field4:(r.field4+dy)|0,field8:(r.field8+dx)|0,fieldc:(r.fieldc+dy)|0});} //+2c 4a8040
 const isCat=pet=>{const e=getNativeBreedVtableEvidence(pet.execution.field0);if(!e)fail('a breed table for IsCat (+14)');return e.kind!=='bunny'&&e.kind!=='pig'&&e.name.endsWith('.cat');};
 // PutOnNearestEmptySlot 42a1c0(pet, garment vector, point).
 function putOnNearestEmptySlot(clothing,pet,vector,point){
  const c=nativeLnzClothingAllocationView(clothing),ballz=pet.execution.field3080,r=rect(pet);
  let best=null,bestDistance=0x7fffffff,seen2=false,seen56=false;
  const heap=nativeRuntimeMemoryFor(vector.field0);
  for(let i=0;i<vector.field4;i++){
   const item=info(heap.readPointer(vector.field0,i*4));if(nil(item))continue;
   const type=item.field4,worn=t=>rows(c).some(row=>row.field4===t);
   if(worn(type))continue;
   let is11=type===0x11;const worn2=worn(2),worn11=worn(0x11),worn56=worn(5)||worn(6),cat=isCat(pet);
   if(type===2)seen2=true;else if(type===5||type===6)seen56=true;
   const any2=seen2||worn2;
   if((is11||worn11)&&(any2||(is11&&worn56)))continue;
   const ball=hitBall(item),d=distance(pet,ball,r,point);
   if(best!==null&&d>=bestDistance)continue;
   if(seen56&&worn11&&(cat?(ball===0x29||ball===0x2a):(ball===0x24||ball===0xc)))continue;
   best=item;bestDistance=d;
  }
  if(best===null)return false;
  const before=glueOffset(pet);
  addTo(c,best,pet);changed(pet);fixup(pet,before);
  return true;
 }
 // Clothing::AddTo 429330(info, ballz): RemoveSlot of its category (an empty slot here), a copy
 // appended, its textures appended to the root LnZ texture vector, bound to the Ballz, attached.
 function addTo(c,item,pet){k.append(c,item);createNativeLnzClothingAttachment(pet,world).attach(c,pet.execution.field3080,1);}
 // RemoveItemFromPet 42a650(pet, ball, spec): a flat row with a part on the ball (its LnZ ball
 // colour is neither 19 nor 20 and the ball is masked) is taken off (ClothingInfo::TakeOff
 // 426e20), its category, file and resource (0x31 DWORDs from row +4) copied into the spec, the
 // row destroyed and removed, then FixupAfterClothingEvent. A ball of LnZ colour 19 or 20 takes the
 // added branch (42a80a): the last added row whose added balls (+104 of them from +10c, counted
 // past the bound LnZ's own ball count +8) hold the ball is taken off the same way (its textures
 // cleared or the vector cut back, +14, +4), its spec copied, the row destroyed (42ddb0) and removed,
 // then ClothesAddBallzChanged and the rectangle moved by the glue ball's change (42ae80, 42c510, +2c).
 function removeItemFromPet(clothing,pet,ball,spec){
  const c=nativeLnzClothingAllocationView(clothing),ballz=pet.execution.field3080;
  spec.fill(0,0,0xc4);
  const bound=c.field4>0?k.vectorEntry(c,0,'flat',0).fieldc8:c.field10>0?k.vectorEntry(c,0xc,'added',0).fieldc8:null; //GetBallzWornOn 429610
  if(nil(bound))return false;
  const root=ballz.fieldc.field184,color=root.field74[ball];
  if(color===0x13||color===0x14){
   for(let i=c.field10-1;i>=0;i--){const row=k.vectorEntry(c,0xc,'added',i),first=(ball-row.fieldc8.fieldc.field184.field8)|0;
    if(first<row.field10c||first>=((row.field104+row.field10c)|0))continue;
    const before=glueOffset(pet);
    createNativeLnzClothingAttachment(pet,world).takeOff(row);
    spec.set(row.backing.subarray(4,4+0xc4));
    k.removeCategory(c,row.field4);
    changed(pet);fixup(pet,before);
    return true;}
   return false;
  }
  const own=root.field3218;if(nil(own)||!nativeLnzClothingAllocationView(own).field18[ball])return false;
  for(let i=c.field4-1;i>=0;i--){const row=k.vectorEntry(c,0,'flat',i);
   for(let j=0;j<row.fielde4;j++){if(k.vectorEntry(row,0xe0,'part',j).field0!==ball)continue;
    const before=glueOffset(pet);
    createNativeLnzClothingAttachment(pet,world).takeOff(row);
    spec.set(row.backing.subarray(4,4+0xc4));
    k.removeCategory(c,row.field4);
    changed(pet);fixup(pet,before);
    return true;}
  }
  return false;
 }
 return{putOnNearestEmptySlot,removeItemFromPet,addTo,distance,glueOffset};
}
