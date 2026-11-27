import {createNativeTextureSprite} from '../../web/petz/native-texture-sprite.js';
import {createNativePetStateDispatch} from '../../web/petz/native-pet-state-dispatch.js';
import {createNativeBannerSpriteConstruction} from '../../web/petz/native-banner-sprite-construction.js';
import {createNativeBannerCrt} from '../../web/petz/native-banner-crt.js';
import {createNativeLightFrameHost} from '../../web/petz/native-light-frame-host.js';
import {createNativeShiftSpriteUpdate} from '../../web/petz/native-shift-sprite-update.js';
import {castNativeStartupArea} from '../../web/petz/native-pet-startup-world-references.js';
import {createNativeHostToyInitialization} from '../../web/petz/native-host-toy-initialization.js';
import {nativeFamilyRoomToyKind} from '../../web/petz/native-family-room-toy-construction.js';
import {createNativePetPickupAttachment} from '../../web/petz/native-pet-pickup-attachment.js';
import {createNativeGoalTokens,createNativePettingCleanup} from '../../web/petz/native-petting-cleanup.js';
import {createNativeReferenceLink} from '../../web/petz/native-reference-link.js';
import {createNativeFrameConstraints} from '../../web/petz/native-frame-constraints.js';
import {createNativeAlpoDrawPoint} from '../../web/petz/native-alpo-draw-point.js';
import {createNativeWorldUpdate} from '../../web/petz/native-world-update.js';
import {createNativeScriptSpriteAttachment} from '../../web/petz/native-script-sprite-attachment.js';
import {createNativePetPickupApproach} from '../../web/petz/native-pet-pickup-approach.js';
import {createNativeActionTransitions} from '../../web/petz/native-action-transitions.js';
import {createNativeFrameUpdate} from '../../web/petz/native-frame-update.js';
// Measure actual destination colors around the selected brush's native clipped SPR draw.
// Measurements are in world coordinates, excluding transparent runs and pixels whose BGR is unchanged.
function measureBrushUpdate(world,surface,toy,actor,mouth,label,samples,update){
 const sprites=createNativeTextureSprite(world);
 let brushBitmap=null;
 const priorMotion=world.nativeFrameMotion,priorDraw=world.drawNativeBitmapSpriteClipped;
 world.nativeFrameMotion={before(){},after(){},sprite(drawn,_destination,bitmap){brushBitmap=drawn===toy?bitmap:null;}};
 world.drawNativeBitmapSpriteClipped=(bitmap,frame,destination,area,source)=>{
  const draw=()=>priorDraw?priorDraw.call(world,bitmap,frame,destination,area,source):sprites.drawClipped(bitmap,frame,destination,area,source);
  if(bitmap!==brushBitmap||actor.execution.field32fc!==toy)return draw();
  const point=mouth(),handle=surface.bitmapForSurface(destination),info=surface.describeBitmap(handle);
  if(info.bitsPerPixel!==24)throw Error('Brush measurement requires the native BGR surface.');
  const origin=surface.bitmapOriginForSurface(destination),pixels=surface.bitmapPixels(handle);
  const {field0:left,field4:top,field8:right,fieldc:bottom}=area;
  const before=pixels.slice();
  const result=draw();
  let changed=0,closest=null,minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;
  for(let y=top;y<bottom;y++)for(let x=left;x<right;x++){
   const at=(info.topDown?y+origin.y:info.height-1-y-origin.y)*info.stride+(x+origin.x)*3;
   if(before[at]===pixels[at]&&before[at+1]===pixels[at+1]&&before[at+2]===pixels[at+2])continue;
   changed++;
   minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y);
   const dx=x-point.x,dy=y-point.y,distance2=dx*dx+dy*dy;
   if(!closest||distance2<closest.distance2)closest={x,y,dx,dy,distance2};
  }
  samples.push({label,tick:actor.execution.field3e1c,frame,mouth:{x:point.x,y:point.y},clip:[left,top,right,bottom],
   changed,inkBounds:changed?[minX,minY,maxX+1,maxY+1]:null,closest});
  return result;
 };
 try{return update();}finally{
  if(priorDraw===undefined)delete world.drawNativeBitmapSpriteClipped;else world.drawNativeBitmapSpriteClipped=priorDraw;
  if(priorMotion===undefined)delete world.nativeFrameMotion;else world.nativeFrameMotion=priorMotion;
 }
}
// Deterministic Plan64 input at phase4, or full phase0 initiation. Subsequent
// approach, scripts and state updates use the admitted pet and original brush.
export function exerciseNativeFamilyPetCarry({world,heap,shell,actor,toy:pillow,area,assert,mode,initiated=false,userTake=false,woodBrush=false,surface}){
 const s=actor.execution,plan=s.field3d50.field14[0].field40;
 assert.ok(castNativeStartupArea(s.field3430,world)===null);
 const brushName=woodBrush?'Wood Cat Brush':'Blue Dog Brush',paint=[];
 let toy=!woodBrush&&Array.from({length:area.field114},(_,i)=>heap.readPointer(area.field110,i*4)).find(a=>nativeFamilyRoomToyKind(a.execution.field0)==='brush');
 if(!toy)toy=createNativeHostToyInitialization(world).initialize(area,Uint8Array.from([...brushName].map(c=>c.charCodeAt(0)).concat(0)),0,{field0:320,field4:360});
 const t=toy.execution,stringBytes=new Uint8Array(256);
 assert.equal(world.loadStringA(t.field0.module,1002,stringBytes,256),7);
 assert.equal(String.fromCharCode(...stringBytes.subarray(0,7)),woodBrush?'Brus_C1':'Brus_D1');
 assert.equal(pillow.execution.field3ae4,100);
 assert.ok(t.field3ae4>=40&&t.field3ae4<=50);
 world.getNativeScriptSpriteAttachmentStackBytes=n=>new Uint8Array(n).fill(0xa5);
 for(let tick=0;tick<20;tick++)createNativeWorldUpdate(shell,world).update();
 // Place the actual geometry for the pickup animation: mode0 bends downward.
 // Plan64 562960 enters phase4 only after CheckForBlendAlign 5294a0 has set +3d88: the pet's motion, blended
 // into the pickup posture (+84(1,5), PushTransitionToNeutralPos, PopScript to its end), must leave the mouth
 // within 30 of the target. A cat that enters at a run slides on, so a forced phase4 puts the Brush where that
 // same prediction ends, not at the mouth of the moment. An initiated plan gets there through its own approach.
 createNativeAlpoDrawPoint(actor,world).setDrawPoint({},320,mode===0?310:360);
 const geometry=createNativeFrameConstraints(world),ball=geometry.invoke(actor,s.field0,0xe8,3),mouth=geometry.invoke(actor,s.field0,0xf8,ball);
 const p=pillow.execution,oldPillow={x:(p.field140+p.field148)>>1,y:(p.field144+p.field14c)>>1},attachment=createNativePetPickupAttachment(world);
 createNativeAlpoDrawPoint(pillow,world).setDrawPoint({},mouth.x,mouth.y);
 assert.equal(attachment.positionSafe(actor,pillow,ball,30),1);assert.equal(attachment.safe(actor,pillow,ball,30),0);
 createNativeAlpoDrawPoint(pillow,world).setDrawPoint({},oldPillow.x,oldPillow.y);
 let landing=mouth;if(!initiated){const blend=createNativePetPickupApproach(world),frames=createNativeFrameUpdate(actor,world);blend.save(actor,0);blend.invoke(actor,s.field0,0x84,1,5);createNativeActionTransitions(actor,world).pushTransitionToAction(blend.invoke(actor,s.field0,0x8b4,1));while(!(frames.popScript()&1)){}landing=geometry.invoke(actor,s.field0,0xf8,ball);blend.restore(actor);}
 createNativeAlpoDrawPoint(toy,world).setDrawPoint({},initiated?mouth.x+(mode===2?90:0):landing.x,mouth.y);
 createNativeGoalTokens(actor,world).initializePlan(plan);plan.field4=64;plan.field34=initiated?0:1;plan.field38=initiated?0:4;plan.field2c=0;
 createNativeReferenceLink(world).assign(plan.field8,toy);
 const before=heap.stackDiagnostics().frames;
 createNativePettingCleanup(actor,world).updatePlan(s.field3d50,plan);
 const update=label=>{
  const step=()=>createNativeWorldUpdate(shell,world).update();
  return woodBrush?measureBrushUpdate(world,surface,toy,actor,()=>geometry.invoke(actor,s.field0,0xf8,ball),label,paint,step):step();
 };
 const trace=[{initialMouth:mouth,initialToy:[t.field140,t.field144,t.field148,t.field14c],ball,traits:Array.from({length:12},(_,i)=>t[`field${(0x3ac4+i*4).toString(16)}`]),positionSafe:createNativePetPickupAttachment(world).positionSafe(actor,toy,ball,30)}];
 for(let tick=0;tick<(initiated?(mode===0?600:160):22);tick++){
  try{update('pickup');}catch(error){error.message=`Pet carry tick${tick} retained=${JSON.stringify({count:s.field329c.field4,span:s.field329c.field0?heap.bytes(s.field329c.field0).length:0,ownerSpan:s.field329c.field0?heap.bytes(heap.owner(s.field329c.field0)).length:0})}: ${error.message}; trace=${JSON.stringify(trace)}`;throw error;}
  trace.push({state:s.field3d04,action:s.field302c,flags:s.field3068,phase:plan.field38,held:s.field32fc===toy,holder:t.field3c38===actor,mouth:geometry.invoke(actor,s.field0,0xf8,ball),toy:[t.field140,t.field144,t.field148,t.field14c],safe:createNativePetPickupAttachment(world).safe(actor,toy,ball,30)});
  if(s.field32fc===toy)break;
 }
 // In modes 1 and 2 the cat enters at a run (GoalIdle or its mode2 goal, a metascript), which carries it past the
 // Brush while State3 ends, so no blend is found and phase2 takes the docking branch: phase8 State19, then the
 // phase12 pickup in State24. In mode0 it walks (State4) and pounces (phase16, State32).
 if(initiated){assert.ok(trace.some(x=>x.phase===1));if(mode!==0){assert.ok(trace.some(x=>x.phase===9&&x.state===19),JSON.stringify(trace));assert.ok(trace.some(x=>x.state===24),JSON.stringify(trace));}else{assert.ok(trace.some(x=>x.state===4));assert.ok(trace.some(x=>x.state===32),JSON.stringify(trace));}}
 assert.ok(s.field32fc===toy,`Actual pickup state attaches the brush: ${JSON.stringify(trace)}`);
 assert.ok(s.field330c===toy);assert.ok(t.field3320===actor);assert.ok(t.field3c38===null);assert.ok(t.field3b64===s.field3430);
 assert.ok(s.field329c.field4>ball);assert.ok(heap.readPointer(heap.owner(s.field329c.field0),ball*16+12)===toy);
 const hold=createNativeLightFrameHost(world),beforeBrush=hold.hold(toy,{}),beforePet=hold.hold(actor,{});
 createNativeAlpoDrawPoint(actor,world).setDrawPoint({},Math.trunc((s.field140+s.field148)/2)+20,Math.trunc((s.field144+s.field14c)/2)-10);
 createNativeShiftSpriteUpdate(world).updateShiftSprite(actor);
 const movedPet=hold.hold(actor,{}),movedBrush=hold.hold(toy,{});
 assert.deepEqual(movedBrush,movedPet);assert.equal(movedPet.x-beforePet.x,20);assert.equal(movedPet.y-beforePet.y,-10);
 assert.notDeepEqual(movedBrush,beforeBrush);
 for(let tick=0;tick<3;tick++){try{update('held-'+tick);}catch(e){e.message=`Held update ${tick}: ${e.message}`;throw e;}assert.ok(s.field32fc===toy);assert.deepEqual(hold.hold(toy,{}),hold.hold(actor,{}));}
 let take=null;
 if(userTake){
  Object.assign(world,createNativeBannerCrt({locale:'C'}).hostServices,{getNativeBannerLoadScratch:n=>new Uint8Array(n).fill(0xa5),getNativeBannerParseScratch:n=>new Uint8Array(n).fill(0xa5),getNativeBannerSpriteInitializationStackBytes:(_a,n)=>new Uint8Array(n).fill(0xa5)});
  world.global66a1f8=heap.registerStaticStorage(new Uint8Array(12));
  world.global66a240=createNativeBannerSpriteConstruction(world).construct(world.allocateNativePetConstruction(0x3ec4),1);
  createNativeBannerSpriteConstruction(world).initialize(world.global66a240,-1);
  world.getNativeBannerUpdateStackBytes=(_actor,n)=>new Uint8Array(n).fill(0xa5);
  world.getNativeBannerDrawingStackBytes=(_actor,n)=>new Uint8Array(n).fill(0xa5);
  for(const name of ['PetGoalNotification','PetReinforcement','PersonalityReinforcement'])world[`getNative${name}StackBytes`]=n=>new Uint8Array(n).fill(0xa5);
  const matrix=s.field4b64.field5bb7c,values=()=>{const raw=heap.readPointer(matrix,0x24),n=new DataView(heap.bytes(matrix).buffer,heap.bytes(matrix).byteOffset).getInt32(0x28,true);return Array.from(new Int32Array(heap.bytes(raw).buffer,heap.bytes(raw).byteOffset,n));},priorValues=values();
  shell.field2f8=(t.field140+t.field148)>>1;shell.field2fc=(t.field144+t.field14c)>>1;shell.field300=shell.field2f8;shell.field304=shell.field2fc;shell.flag2da=1;shell.flag2db=0;
  const clickTrace=[],stateTrace=[];
  const nativeDispatch=createNativePetStateDispatch(world);
  world.dispatchPetState=(owner,machine,enter,exit)=>{const index=machine.field4;if(index===52&&enter)assert.deepEqual(heap.bytes(world.global647d28),heap.bytes(world.global66a240.execution.field3650).subarray(0,576));const result=nativeDispatch.dispatch(owner,machine,enter,exit);stateTrace.push({index,enter,exit});return result;};
  for(let clickTick=0;clickTick<12;clickTick++){
   shell.field2f8=(t.field140+t.field148)>>1;shell.field2fc=(t.field144+t.field14c)>>1;shell.field300=shell.field2f8;shell.field304=shell.field2fc;
   try{createNativeWorldUpdate(shell,world).update();}catch(error){error.message=`User grabs held Brush tick${clickTick}: ${error.message}`;throw error;}
   clickTrace.push({state:s.field3d04,held:s.field32fc===toy,ownerCursor:t.field3320===world.global66a338,cursorHeld:world.global66a088.fieldc===toy,cursorClass:world.global66a088.fieldc?.execution?.field3692});
   if(s.field32fc===null&&world.global66a088.fieldc===toy)break;
  }

  assert.ok(s.field32fc===null,`click ownership ${JSON.stringify({clickTrace,petHeld:s.field32fc===toy,held:s.field330c===toy,cursorHeld:world.global66a088.fieldc===toy,ownerPet:t.field3320===actor,ownerCursor:t.field3320===world.global66a338,state:s.field3d04,tug:s.flag496c,mouse:[shell.field2f8,shell.field2fc],cursor:[world.global66a338.execution.field140,world.global66a338.execution.field144],rect:[t.field140,t.field144,t.field148,t.field14c]})}`);assert.ok(s.field330c===null);assert.ok(world.global66a088.fieldc===toy,JSON.stringify(clickTrace));assert.ok(t.field3320===null);assert.ok(t.field3c38===world.global66a338);
  assert.ok(stateTrace.some(x=>x.index===52&&x.enter));assert.notDeepEqual(values(),priorValues);
  assert.ok(world.global66a240.execution.field3b64===area);assert.ok(Array.from({length:area.field114},(_,i)=>heap.readPointer(area.field110,i*4)).includes(world.global66a240));
  // The exact petting Banner copy is checked at State52 entry above. A later
  // real Brush pickup can replace the pending message with its grooming tip.
  take={takenByUser:true,enteredPettingState:52,finalState:s.field3d04,clickTrace,stateTrace,associationValues:values(),bannerWords:144};
  shell.flag2da=0;shell.flag2db=1;
  try{createNativeWorldUpdate(shell,world).update();}catch(error){error.message=`User releases Brush: ${error.message}`;throw error;}
  shell.flag2db=0;assert.ok(world.global66a088.fieldc===null);
 }else createNativeScriptSpriteAttachment(world).drop(actor,0,0);
 assert.ok(s.field32fc===null);assert.ok(s.field330c===null);assert.ok(t.field3320===null);assert.ok(t.field3c38===null);assert.equal(s.field329c.field4,0);
 assert.ok(t.field3b64===area);assert.ok(Array.from({length:area.field114},(_,i)=>heap.readPointer(area.field110,i*4)).includes(toy));
 try{createNativeWorldUpdate(shell,world).update();}catch(e){e.message=`Post-drop update: ${e.message}`;throw e;}assert.ok(s.field32fc===null);assert.ok(t.field3320===null);assert.ok(t.field3b64===area);
 assert.equal(heap.stackDiagnostics().frames,before);
 if(woodBrush)assert.ok(paint.some(sample=>sample.changed>0),'Held Wood Cat Brush writes observable destination pixels: '+JSON.stringify(paint));
 return{petCarry:{...take,ball,mouth,trace,...(woodBrush?{paint}:{}),attached:true,heldUpdates:3,movedFrom:beforeBrush,movedTo:movedBrush,released:true}};
}
