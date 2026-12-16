const FRAME_BYTES=0x550,STATE_BYTES=0x134,POINT_BYTES=10,MAX_BALLS=512,MARGIN=48;
// Shared with the pose drawing replica (browser-ballz-pose-replica.js), which draws the same poses on another thread.
export const BALLZ_POSE_SIZES=Object.freeze({FRAME_BYTES,STATE_BYTES,POINT_BYTES,MAX_BALLS,MARGIN});
export const ballzPoseRect=r=>({left:Math.min(r.field0,r.field8),top:Math.min(r.field4,r.fieldc),right:Math.max(r.field0,r.field8),bottom:Math.max(r.field4,r.fieldc)});
export function ballzPoseStepArea(a,b){
 const left=Math.min(a.field0,a.field8,b.field0,b.field8),top=Math.min(a.field4,a.fieldc,b.field4,b.fieldc);
 return {left,top,width:Math.max(a.field0,a.field8,b.field0,b.field8)-left,height:Math.max(a.field4,a.fieldc,b.field4,b.fieldc)-top};
}
export const ballzPoseLerp=(a,b,t)=>Math.round(a+(b-a)*t);
// The frame, points and BallState of the pose at t between snapshots a and b, written into target's storage.
export function interpolateBallzPose(a,b,t,target,ownedSnapshot=false){
 const lerp=ballzPoseLerp,{frame,frameBytes,points,state}=target;
 const copiedEndpoint=ownedSnapshot===true&&a===b&&t===1&&independentBallzEndpoint(b,frameBytes,points,state);
 frameBytes.set(b.frame);state.set(b.state);
 // The local capture and worker message own their source bytes. Every copied
 // byte replaces a scratch byte before interpolation; the unused tail must
 // still be zero when a shorter pose follows a longer one.
 if(ownedSnapshot===true){
  const src=b.points,buffer=src?.buffer,destination=points.buffer;
  const privateCopy=src instanceof Uint8Array&&Object.getPrototypeOf(src)===Uint8Array.prototype&&
   Object.getPrototypeOf(points)===Uint8Array.prototype&&!Object.hasOwn(points,'fill')&&!Object.hasOwn(points,'set')&&
   destination instanceof ArrayBuffer&&buffer instanceof ArrayBuffer&&
   !destination.resizable&&!buffer.resizable&&destination!==buffer&&src.length<=points.length;
  if(privateCopy)points.fill(0,src.length);else points.fill(0);
  points.set(src);
 }else{
  points.fill(0);points.set(b.points);
 }
 if(copiedEndpoint)return frame;
 const fa=poseWordView(a.frame.buffer,a.frame.byteOffset,a.frame.byteLength,ownedSnapshot),fb=poseWordView(b.frame.buffer,b.frame.byteOffset,b.frame.byteLength,ownedSnapshot),out=poseWordView(frameBytes.buffer,frameBytes.byteOffset,FRAME_BYTES,ownedSnapshot);
 for(let o=0;o<12;o+=2)out.setInt16(o,lerp(fa.getInt16(o,true),fb.getInt16(o,true),t),true);
 for(let i=0;i<b.count;i++)out.setInt16(0x144+i*2,lerp(fa.getInt16(0x144+i*2,true),fb.getInt16(0x144+i*2,true),t),true);
 const pa=poseWordView(a.points.buffer,a.points.byteOffset,a.points.byteLength,ownedSnapshot),pb=poseWordView(b.points.buffer,b.points.byteOffset,b.points.byteLength,ownedSnapshot),po=poseWordView(points.buffer,points.byteOffset,points.byteLength,ownedSnapshot);
 const count=ownedSnapshot===true?Object.getOwnPropertyDescriptor(b,'count')?.value:0;
 if(Number.isInteger(count)&&count>=16&&count<=512&&Number.isFinite(t)&&
    pa.buffer instanceof ArrayBuffer&&pb.buffer instanceof ArrayBuffer&&po.buffer instanceof ArrayBuffer&&
    !pa.buffer.resizable&&!pb.buffer.resizable&&!po.buffer.resizable&&pa.buffer!==po.buffer&&pb.buffer!==po.buffer&&
    pa.byteLength>=count*10&&pb.byteLength>=count*10&&po.byteLength>=count*10&&
    pa.getInt16===poseReadWord&&pb.getInt16===poseReadWord&&po.setInt16===poseWriteWord){
  for(let at=0;at<count*10;at+=10){
   const from=pa.getUint32(at,true),to=pb.getUint32(at,true);
   let xy=to;
   if(from!==to){
    const x=lerp(from<<16>>16,to<<16>>16,t),y=lerp(from>>16,to>>16,t);
    xy=((y<<16)|(x&65535))>>>0;
   }
   if(po.getUint32(at,true)!==xy)po.setUint32(at,xy,true);
   const az=pa.getInt16(at+4,true),bz=pb.getInt16(at+4,true),z=az===bz?bz:lerp(az,bz,t);
   if(po.getInt16(at+4,true)!==z)po.setInt16(at+4,z,true);
  }
  return frame;
 }
 for(let i=0;i<b.count;i++)for(let o=0;o<6;o+=2)po.setInt16(i*10+o,lerp(pa.getInt16(i*10+o,true),pb.getInt16(i*10+o,true),t),true);
 return frame;
}
// Only the view is retained. Coordinates in a reused target or source are
// still read at the same point in each phase. An offset view can change range.
const poseWordViews=new WeakMap();
const poseReadWord=DataView.prototype.getInt16,poseWriteWord=DataView.prototype.setInt16;
export function poseWordView(buffer,offset,length,owned){
 if(owned!==true||!(buffer instanceof ArrayBuffer)||buffer.resizable||!buffer.byteLength||
    !Number.isSafeInteger(offset)||!Number.isSafeInteger(length))return new DataView(buffer,offset,length);
 const previous=poseWordViews.get(buffer);
 if(previous&&previous.byteOffset===offset&&previous.byteLength===length)return previous;
 const view=new DataView(buffer,offset,length);
 poseWordViews.set(buffer,view);return view;
}
// Verification draws the published snapshot as both endpoints. Its native
// frame and point words have already been copied verbatim to the draw target.
function independentBallzEndpoint(pose,frameBytes,points,state){
 // Read only ordinary stored fields. Diagnostic getters retain the word loop.
 const stored=key=>Object.getOwnPropertyDescriptor(pose,key)?.value;
 const frame=stored('frame'),sourcePoints=stored('points'),sourceState=stored('state'),count=stored('count');
 if(!Number.isInteger(count)||count<0||count>512)return false;
 // Six views bound the alias check to fifteen comparisons. Reuse the
 // inspected slots to hold their buffers as each view passes validation.
 const storage=[frame,sourcePoints,sourceState,frameBytes,points,state];
 for(let i=0;i<storage.length;i++){
  const view=storage[i];
  if(!ArrayBuffer.isView(view)||Object.getPrototypeOf(view)!==Uint8Array.prototype||
     Object.hasOwn(view,'buffer')||Object.hasOwn(view,'byteOffset')||Object.hasOwn(view,'byteLength')||
     Object.hasOwn(view,'length')||Object.hasOwn(view,'set')||Object.hasOwn(view,'fill'))return false;
  const buffer=view.buffer;
  if(!(buffer instanceof ArrayBuffer)||buffer.resizable)return false;
  for(let j=0;j<i;j++)if(storage[j]===buffer)return false;
  storage[i]=buffer;
 }
 return frame.length>=FRAME_BYTES&&frameBytes.length>=frame.length&&points.length>=sourcePoints.length&&
  sourcePoints.length>=count*10&&state.length>=sourceState.length;
}
