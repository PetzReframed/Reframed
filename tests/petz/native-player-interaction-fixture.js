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

const dv=b=>new DataView(b.buffer,b.byteOffset,b.length);
// RelationshipManager (5310f0) at PetzInfo+5bb7c: "identity id/category" -> value.
export function relationsOf(heap,info){const raw=info.field5bb7c,m=dv(heap.bytes(raw,0,0x48)),out={},owner=new Map();
 const indexes=row=>{const n=dv(row).getInt32(8,true),p=n?heap.readPointer(row,4):null;return Array.from({length:n},(_,i)=>dv(heap.bytes(p,i*4,4)).getInt32(0,true));};
 const vn=m.getInt32(0x28,true),values=vn?dv(heap.bytes(heap.readPointer(raw,0x24),0,vn*4)):null;
 for(let i=0;i<m.getInt32(0x10,true);i++){const row=heap.bytes(heap.readPointer(raw,0xc),i*36,36);for(const k of indexes(row))owner.set(k,dv(row).getInt16(32,true));}
 for(let i=0;i<m.getInt32(0x1c,true);i++){const row=heap.bytes(heap.readPointer(raw,0x18),i*20,20);for(const k of indexes(row))out[`${owner.get(k)}/${dv(row).getInt16(16,true)}`]=values.getInt32(k*4,true);}
 return out;}
export function relationshipBytesOf(world,info){const out=createNativePetSaveOutput();createNativePetSaveWriting(world).writeRelationships(info.field5bb7c,out);return out.copyBytes();}
