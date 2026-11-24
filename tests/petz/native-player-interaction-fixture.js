import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runSavedPetWorldOriginal} from './native-saved-pet-world-runner.js';
import {createNativeWorldUpdate} from '../../web/petz/native-world-update.js';
import {createNativePetSocialAwareness} from '../../web/petz/native-pet-social-awareness.js';
import {createNativeBannerSpriteConstruction} from '../../web/petz/native-banner-sprite-construction.js';
import {createNativeAlpoIdAllocation} from '../../web/petz/native-alpo-id-allocation.js';
import {createNativePetSaveWriting} from '../../web/petz/native-pet-save-writing.js';
import {createNativePetSaveOutput} from '../../web/petz/native-pet-save-output.js';
import {nativePetEventRow} from '../../web/petz/native-pet-event-insertion.js';
import {isNativeBreedVtable} from '../../web/petz/native-breed-startup-values.js';
import {createBrowserSystemTime,createBrowserCrtTime} from '../../web/shared/browser-system-time.js';
import {createNativePettingContact} from '../../web/petz/native-petting-contact.js';
import {createNativePetRelativePoint} from '../../web/petz/native-pet-relative-point.js';
import {NATIVE_DOOR_TABLES} from '../../web/petz/native-adoption-door.js';
import {NATIVE_CASE_TABLES} from '../../web/petz/native-case-construction.js';

// Production's automatic-stack name lists; each provider takes its size as the last argument.
const productionStackNames=[...readFileSync(new URL('../../web/petz/browser-native-application.js',import.meta.url),'utf8').matchAll(/for\(const name of \[([^\]]*)\]\)world\['getNative'\+name\+'StackBytes'\]/g)].flatMap(m=>m[1].match(/'([^']+)'/g).map(x=>x.slice(1,-1)));
export const PETTING=[0x34,0x35,0x36,0x37];

// Observation setup shared by the player-interaction tests: the test's pet
// enters the Family Room through the writable Case command and finishes its
// Door entrance. Afterwards only the shell's mouse fields change (cursor x/y,
// previous x/y and the button bytes); production world updates do the rest.
// step(label, point, press): a boolean press sets only the left button (+2da).
// An object {left, right, double} also sets the right button (+2d0) and the
// left double-click byte (+2ee), and shifts each button's previous byte
// (+2db, +2d1) as the application input prelude (403370) does.
export function observePlayerInteraction(context,body,pet={}){return runSavedPetWorldOriginal(true,context,{tickCount:10,...pet,afterLiveTicks:async owners=>{
 const {world,heap,actor,shell}=owners;
 for(const name of productionStackNames)world['getNative'+name+'StackBytes']??=(...args)=>new Uint8Array(args.at(-1)).fill(0xa5);
 // Production's Oberon initialization constructs the global banner (66a240, 4b3d10/4b3f10);
 // the minimal startup fixture leaves it null. Positive petting reinforcement copies its +3650 rows.
 if(world.global66a240===null||world.global66a240===undefined){
  world.getNativeBannerSpriteInitializationStackBytes??=(_a,n)=>new Uint8Array(n).fill(0xa5);
  const raw=world.allocateNativePetConstruction(0x3ec4);heap.bytes(raw).fill(0);const banners=createNativeBannerSpriteConstruction(world);
  world.global66a240=banners.construct(raw,1);banners.initialize(world.global66a240,createNativeAlpoIdAllocation(null,world).getUniqueId(1000));
 }
 // Platform time advances 100 ms per world update, so the later save records a new timestamp.
 const start=world.nextUnixTime()*1000;let elapsed=0;const now=()=>start+elapsed;
 Object.assign(world,createBrowserSystemTime({now}).hostServices,createBrowserCrtTime(heap,{now}).hostServices);
 const s=actor.execution,update=createNativeWorldUpdate(shell,world),manager=world.global663238;
 const actions=[],push=world.pushStoredAction;world.pushStoredAction=function(a,action,...rest){if(a===actor)actions.push(action);return push.call(this,a,action,...rest);};
 assert.equal(world.global66a088.fieldc,null,'default hand cursor holds nothing');
 const rect=()=>{const r=createNativePetSocialAwareness(world).invoke(actor,s.field0,0x328,{},actor);return {left:r.field0,top:r.field4,right:r.field8,bottom:r.fieldc};};
 const fuzz=()=>Array.from(s.field3080.fieldc.field184.field1da70);
 const log=[],peerEvents=[];let last='';
 // Other pets whose event queues (+4b48) hold StatePetting's Event 0x2b from the petted cat.
 // Inspected before each other pet's own update (phase 8) consumes its queue.
 const dispatch=world.dispatchWorldSpriteUpdateTask;world.dispatchWorldSpriteUpdateTask=function*(a,receiver,phase,...rest){
  if(phase===8&&a!==actor&&isNativeBreedVtable(a.execution?.field0)){const q=a.execution.field4b48;for(let i=0;i<q.field4;i++){const row=nativePetEventRow(q.field0,i);if(row.field4===0x2b&&row.field18.fieldc===actor)peerEvents.push(a);}}
  return yield* dispatch.call(this,a,receiver,phase,...rest);};
 const step=(label,point,press)=>{
  shell.field300=shell.field2f8;shell.field304=shell.field2fc;
  if(typeof press==='object'){shell.flag2db=shell.flag2da;shell.flag2d1=shell.flag2d0;shell.flag2da=press.left?1:0;shell.flag2d0=press.right?1:0;shell.flag2ee=press.double?1:0;}
  else shell.flag2da=press?1:0;
  shell.field2f8=point.x;shell.field2fc=point.y;
  const count=actions.length;elapsed+=100;
  try{update.update();}catch(error){context.diagnostic(log.join(' | '));error.message=`${label}: ${error.message}`;throw error;}
  const key=JSON.stringify({state:actor.stateMachine.field4,modes:actor.pettingModes.slice(0,3),purr:s.field3e9c,cursor:manager.field128,goals:s.field3d50.field14.filter(g=>g.field4>0).map(g=>`${g.field4}/${g.field40.field4}`)});
  const pressed=typeof press==='object'?(press.right?'R':'')+(press.left?'*':'')+(press.double?'D':''):press?'*':'';
  if(key!==last||actions.length>count){log.push(`${label}${pressed} ${key} ${actions.slice(count)}`);last=key;}
  return actions.slice(count);
 };
 // Door entrance (state 16 with a disabled GoalManager) ends before any input.
 const settle=limit=>{let n=0;while(!(s.field3d50.flag20&&!PETTING.includes(actor.stateMachine.field4)&&actor.stateMachine.field4!==16)&&n<limit)step(`settle${n++}`,rect(),false);return n;};
 assert.ok(settle(200)<200,'pet finishes its entrance');
 try{return await body({...owners,context,s,manager,actions,rect,fuzz,step,settle,log,start,now,peerEvents});}
 finally{context.diagnostic(log.join(' | '));world.pushStoredAction=push;world.dispatchWorldSpriteUpdateTask=dispatch;}
}});}

// The player puts the room's other pets out through the Case's Door: each is pressed by the scruff with the right
// button (model ball 2, the square the pet input phase 4d2860 tests), carried to the Door's centre with the button
// held, held still there and released; StateDropped answers a pet released by the Door with State 13, the way out.
// The startup fixture's young cat shares the Family Room of these tests; a test of one pet with the player puts her
// away first, so that the partner rules between the two pets do not decide what the test pet does.
export function putOtherPetsAway({world,heap,actor,companionActor=null,step,rect:actorRect}){
 const m=world.global66a810,area=world.global66a820,scene=()=>heap.pointerWords(m.field4c).slice(0,m.field50);
 const pets=()=>scene().filter(a=>isNativeBreedVtable(a?.execution?.field0)&&a.execution.field3b64===area);
 // The Case's Door (Sprite_Door root 5bad18), found by its table so that no door-selection draw is spent.
 const door=scene().filter(a=>a?.execution?.field0===NATIVE_DOOR_TABLES.root&&a.execution.field3b64?.field0===NATIVE_CASE_TABLES.host).map(a=>{const d=a.execution;return{x:(d.field3c68+d.field3c70)>>1,y:(d.field3c6c+d.field3c74)>>1};})[0];
 const inside=(r,p)=>p.x>=r.left&&p.x<r.right&&p.y>=r.top&&p.y<r.bottom,away=[];
 for(const other of pets().filter(p=>p!==actor&&p!==companionActor)){
  assert.ok(door,'the Case has its Door');
  const contact=createNativePettingContact(other,world),scruff=contact.getModelBall(2);
  const rect=()=>{const r=createNativePetSocialAwareness(world).invoke(other,other.execution.field0,0x328,{},other);return{left:r.field0,top:r.field4,right:r.field8,bottom:r.fieldc};};
  const scruffPoint=()=>{const r=rect(),hits=[];for(let y=r.top;y<r.bottom;y++)for(let x=r.left;x<r.right;x++)if(contact.pickCartesianBall(other.execution.field3080,{x:r.left,y:r.top},{x,y})===scruff)hits.push({x,y});return hits.length?hits[hits.length>>1]:null;};
  // A press where the test pet stands over the other pet's scruff would take the test pet; the hand waits instead.
  let point=null;
  for(let tick=0;tick<40&&other.stateMachine.field4!==9;tick++){point=scruffPoint();if(point===null||inside(actorRect(),point)){step(`awayWait${tick}`,{x:20,y:20},{});continue;}step(`away${tick}`,point,{right:true});if(other.stateMachine.field4!==9)step(`awayUp${tick}`,point,{});}
  assert.equal(other.stateMachine.field4,9,'a right press on its scruff picks the other pet up (State 9)');
  for(let tick=0;tick<150;tick++){const p=createNativePetRelativePoint(world).relativePoint(other,{},other),dx=door.x-p.field0,dy=door.y-p.field4;if(Math.hypot(dx,dy)<20)break;point={x:point.x+Math.max(-12,Math.min(12,dx)),y:point.y+Math.max(-12,Math.min(12,dy))};step(`toDoor${tick}`,point,{right:true});}
  for(let tick=0;tick<6;tick++)step(`doorHold${tick}`,point,{right:true});
  step('putAway',point,{});
  assert.equal(other.stateMachine.field4,13,'released by the Door, the other pet goes out through it (State 13)');
  let left=0;for(;left<400&&pets().includes(other);left++)step(`leaving${left}`,{x:20,y:20},{});
  assert.ok(!pets().includes(other),'the other pet has left the room');away.push(left);
 }
 return away;
}

const dv=b=>new DataView(b.buffer,b.byteOffset,b.length);
// RelationshipManager (5310f0) at PetzInfo+5bb7c: "identity id/category" -> value.
export function relationsOf(heap,info){const raw=info.field5bb7c,m=dv(heap.bytes(raw,0,0x48)),out={},owner=new Map();
 const indexes=row=>{const n=dv(row).getInt32(8,true),p=n?heap.readPointer(row,4):null;return Array.from({length:n},(_,i)=>dv(heap.bytes(p,i*4,4)).getInt32(0,true));};
 const vn=m.getInt32(0x28,true),values=vn?dv(heap.bytes(heap.readPointer(raw,0x24),0,vn*4)):null;
 for(let i=0;i<m.getInt32(0x10,true);i++){const row=heap.bytes(heap.readPointer(raw,0xc),i*36,36);for(const k of indexes(row))owner.set(k,dv(row).getInt16(32,true));}
 for(let i=0;i<m.getInt32(0x1c,true);i++){const row=heap.bytes(heap.readPointer(raw,0x18),i*20,20);for(const k of indexes(row))out[`${owner.get(k)}/${dv(row).getInt16(16,true)}`]=values.getInt32(k*4,true);}
 return out;}
export function relationshipBytesOf(world,info){const out=createNativePetSaveOutput();createNativePetSaveWriting(world).writeRelationships(info.field5bb7c,out);return out.copyBytes();}
