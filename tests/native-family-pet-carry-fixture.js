import {createNativeLightFrameHost} from '../web/native-light-frame-host.js';
import {createNativeShiftSpriteUpdate} from '../web/native-shift-sprite-update.js';
import {castNativeStartupArea} from '../web/native-pet-startup-world-references.js';
import {createNativeHostToyInitialization} from '../web/native-host-toy-initialization.js';
import {nativeFamilyRoomToyKind} from '../web/native-family-room-toy-construction.js';
import {createNativePetPickupAttachment} from '../web/native-pet-pickup-attachment.js';
import {createNativeGoalTokens,createNativePettingCleanup} from '../web/native-petting-cleanup.js';
import {createNativeReferenceLink} from '../web/native-reference-link.js';
import {createNativeFrameConstraints} from '../web/native-frame-constraints.js';
import {createNativeAlpoDrawPoint} from '../web/native-alpo-draw-point.js';
import {createNativeWorldUpdate} from '../web/native-world-update.js';
import {createNativeScriptSpriteAttachment} from '../web/native-script-sprite-attachment.js';
// Deterministic Plan64 input at phase4, or full phase0 initiation. Subsequent
// approach, scripts and state updates use the admitted pet and original brush.
export function exerciseNativeFamilyPetCarry({world,heap,shell,actor,toy:pillow,area,assert,mode,initiated=false}){
 const s=actor.execution,plan=s.field3d50.field14[0].field40;
 assert.ok(castNativeStartupArea(s.field3430,world)===null);
 let toy=Array.from({length:area.field114},(_,i)=>heap.readPointer(area.field110,i*4)).find(a=>nativeFamilyRoomToyKind(a.execution.field0)==='brush');
 if(!toy)toy=createNativeHostToyInitialization(world).initialize(area,Uint8Array.from([..."Blue Dog Brush"].map(c=>c.charCodeAt(0)).concat(0)),0,{field0:320,field4:360});
 const t=toy.execution,stringBytes=new Uint8Array(256);
 assert.equal(world.loadStringA(t.field0.module,1002,stringBytes,256),7);
 assert.equal(String.fromCharCode(...stringBytes.subarray(0,7)),'Brus_D1');
 assert.equal(pillow.execution.field3ae4,100);
 assert.ok(t.field3ae4>=40&&t.field3ae4<=50);
 world.getNativeScriptSpriteAttachmentStackBytes=n=>new Uint8Array(n).fill(0xa5);
 for(let tick=0;tick<20;tick++)createNativeWorldUpdate(shell,world).update();
 // Place the actual geometry for the pickup animation: mode0 bends downward;
 // mode2 moves its mouth right before the native attachment opcode.
 createNativeAlpoDrawPoint(actor,world).setDrawPoint({},320,mode===0?310:360);
 const geometry=createNativeFrameConstraints(world),ball=geometry.invoke(actor,s.field0,0xe8,3),mouth=geometry.invoke(actor,s.field0,0xf8,ball);
 const p=pillow.execution,oldPillow={x:(p.field140+p.field148)>>1,y:(p.field144+p.field14c)>>1},attachment=createNativePetPickupAttachment(world);
 createNativeAlpoDrawPoint(pillow,world).setDrawPoint({},mouth.x,mouth.y);
 assert.equal(attachment.positionSafe(actor,pillow,ball,30),1);assert.equal(attachment.safe(actor,pillow,ball,30),0);
 createNativeAlpoDrawPoint(pillow,world).setDrawPoint({},oldPillow.x,oldPillow.y);
 createNativeAlpoDrawPoint(toy,world).setDrawPoint({},mouth.x+(mode===2?90:0),mouth.y);
 createNativeGoalTokens(actor,world).initializePlan(plan);plan.field4=64;plan.field34=initiated?0:1;plan.field38=initiated?0:4;plan.field2c=0;
 createNativeReferenceLink(world).assign(plan.field8,toy);
 const before=heap.stackDiagnostics().frames;
 createNativePettingCleanup(actor,world).updatePlan(s.field3d50,plan);
 const trace=[{initialMouth:mouth,initialToy:[t.field140,t.field144,t.field148,t.field14c],ball,traits:Array.from({length:12},(_,i)=>t[`field${(0x3ac4+i*4).toString(16)}`]),positionSafe:createNativePetPickupAttachment(world).positionSafe(actor,toy,ball,30)}];
 for(let tick=0;tick<(initiated?160:22);tick++){
  try{createNativeWorldUpdate(shell,world).update();}catch(error){error.message=`Pet carry tick${tick} retained=${JSON.stringify({count:s.field329c.field4,span:s.field329c.field0?heap.bytes(s.field329c.field0).length:0,ownerSpan:s.field329c.field0?heap.bytes(heap.owner(s.field329c.field0)).length:0})}: ${error.message}; trace=${JSON.stringify(trace)}`;throw error;}
  trace.push({state:s.field3d04,action:s.field302c,flags:s.field3068,phase:plan.field38,held:s.field32fc===toy,holder:t.field3c38===actor,mouth:geometry.invoke(actor,s.field0,0xf8,ball),toy:[t.field140,t.field144,t.field148,t.field14c],safe:createNativePetPickupAttachment(world).safe(actor,toy,ball,30)});
  if(s.field32fc===toy)break;
 }
 if(initiated){assert.ok(trace.some(x=>x.phase===1));assert.ok(trace.some(x=>x.state===4));assert.ok(trace.some(x=>x.phase===5&&x.state===18));}
 assert.ok(s.field32fc===toy,`Actual State18 attaches the brush: ${JSON.stringify(trace)}`);
 assert.ok(s.field330c===toy);assert.ok(t.field3320===actor);assert.ok(t.field3c38===null);assert.ok(t.field3b64===s.field3430);
 assert.ok(s.field329c.field4>ball);assert.ok(heap.readPointer(heap.owner(s.field329c.field0),ball*16+12)===toy);
 const hold=createNativeLightFrameHost(world),beforeBrush=hold.hold(toy,{}),beforePet=hold.hold(actor,{});
 createNativeAlpoDrawPoint(actor,world).setDrawPoint({},Math.trunc((s.field140+s.field148)/2)+20,Math.trunc((s.field144+s.field14c)/2)-10);
 createNativeShiftSpriteUpdate(world).updateShiftSprite(actor);
 const movedPet=hold.hold(actor,{}),movedBrush=hold.hold(toy,{});
 assert.deepEqual(movedBrush,movedPet);assert.equal(movedPet.x-beforePet.x,20);assert.equal(movedPet.y-beforePet.y,-10);
 assert.notDeepEqual(movedBrush,beforeBrush);
 for(let tick=0;tick<3;tick++){try{createNativeWorldUpdate(shell,world).update();}catch(e){e.message=`Held update ${tick}: ${e.message}`;throw e;}assert.ok(s.field32fc===toy);assert.deepEqual(hold.hold(toy,{}),hold.hold(actor,{}));}
 createNativeScriptSpriteAttachment(world).drop(actor,0,0);
 assert.ok(s.field32fc===null);assert.ok(s.field330c===null);assert.ok(t.field3320===null);assert.ok(t.field3c38===null);assert.equal(s.field329c.field4,0);
 assert.ok(t.field3b64===area);assert.ok(Array.from({length:area.field114},(_,i)=>heap.readPointer(area.field110,i*4)).includes(toy));
 try{createNativeWorldUpdate(shell,world).update();}catch(e){e.message=`Post-drop update: ${e.message}`;throw e;}assert.ok(s.field32fc===null);assert.ok(t.field3320===null);assert.ok(t.field3b64===area);
 assert.equal(heap.stackDiagnostics().frames,before);
 return{petCarry:{ball,mouth,trace,attached:true,heldUpdates:3,movedFrom:beforeBrush,movedTo:movedBrush,released:true}};
}
