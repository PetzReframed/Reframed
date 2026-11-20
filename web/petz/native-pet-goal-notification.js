import {constructNativeParameterizedEmotionToken,createNativePetEmotions} from './native-pet-emotions.js';
import {createNativePetReinforcement} from './native-pet-reinforcement.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeGoalTokens} from './native-petting-cleanup.js';
import {createNativeReferenceLink,constructNativeSpriteReference,NATIVE_REFERENCE_LINK_BASE_VTABLE} from './native-reference-link.js';
import {randomSample} from './goal-selection.js';
// Pet+8a8:57a750..57aa67. Temporary GoalToken construction51a2f0,
// normal destruction51aaf0/500900; event constructor4ff140 and owner8b0
// remain explicit consumers until their bodies are provided. No successful substitutes.
export function createNativePetGoalNotification(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native pet goal notification requires ${name}.`);const v=world[name](...args);if(v?.then)throw Error(`Native pet goal notification requires synchronous ${name}.`);return v;};
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address);
 const singleton=()=>{if(!('global66acf8' in world))return world.getNativeCurrentPet===undefined?call('getNativeNullSprite'):call('getNativeCurrentPet');return world.global66acf8;};
 const links=createNativeReferenceLink(world);
 function child(actor,table,slot,...args){
  if(known(table)&&slot===0x2b8&&world.invokeNativePetGoalNotificationVirtual===undefined)return Number((randomSample(()=>call('nextRandom'))>>2)%100<args[0]);
  if(known(table)&&slot===0x8b0&&world.invokeNativePetGoalNotificationVirtual===undefined)return createNativePetReinforcement(world).invoke(actor,table,slot,...args);
  if(known(table)&&slot===0x418&&world.invokeNativePetGoalNotificationVirtual===undefined)return; //4b8d20 RET12.
  return call('invokeNativePetGoalNotificationVirtual',actor,table,slot,...args);
 }
 function manager(actor,receiver,slot,...args){
  const table=receiver.field0;
  if(slot===0xc&&table?.address===0x5bf1ec)return receiver.field14[0];
  if(slot===0x14&&table?.address===0x5be078&&world.invokeNativePetGoalNotificationManagerVirtual===undefined)return createNativePetEmotions(actor,world).addEmotion(receiver,...args);
  return call('invokeNativePetGoalNotificationManagerVirtual',actor,receiver,table,slot,...args);
 }
 // Inline base destruction changes only the base table and linked neighbours;
 // the target DWORD survives destruction, unlike assign(null).
 function retire(ref){const next=ref.field4;ref.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;if(next!==ref){next.field8=ref.field8;ref.field8.field4=ref.field4;ref.field8=ref;ref.field4=ref;}}
 function interaction(token){token.field0={address:0x5b87c8};retire(token.field18);retire(token.field8);}
 function destroyGoal(token){token.field0={address:0x5b8830};const plan=token.field40;plan.field0={address:0x5b8824};retire(plan.fielde4);retire(plan.fieldd0);retire(plan.fieldc0);interaction(plan);token.field0={address:0x5b883c};interaction(token);}
 function project(views,offset,goal){
  const token=views.record(offset,goal?0x140:0xf4);views.pointers.add(offset);
  for(const at of goal?[8,0x18]:[8,0x18,0xc0,0xd0,0xe4]){for(const x of [0,4,8,12])views.pointers.add(offset+at+x);views.embed(token,`field${at.toString(16)}`,views.record(offset+at,16));}
  if(goal)views.embed(token,'field40',project(views,offset+0x40,false));return token;
 }
 function notify(actor,first,second,optional,extra){
  if(first===singleton()&&second===singleton())return;
  if((optional&255)&&(Number(child(actor,actor.execution.field0,0x2b8,95))&255))return;
  const goal=manager(actor,actor.execution.field3d50,0xc);
  child(actor,actor.execution.field0,0x8b0,goal,1,optional,extra);
  const heap=nativeRuntimeMemoryFor(actor);if(!heap)throw Error('Native pet goal notification requires shared actor storage.');
  const bytes=call('getNativePetGoalNotificationStackBytes',0x1a8);
  if(!(bytes instanceof Uint8Array)||bytes.length!==0x1a8)throw Error('Native pet goal notification requires exact stack bytes.');
  const stack=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,stack),token=project(views,0x18,true);
  let active=false,event=null,firstArg=null,secondArg=null;
  try{
   createNativeGoalTokens(actor,world).constructGoal(token);active=true;
   links.assign(token.field8,first);links.assign(token.field18,second);
   child(actor,actor.execution.field0,0x8b0,token,1,optional,extra);
   if(!(optional&255)){
    child(actor,actor.execution.field0,0x418,actor,3,3);
    const other=second===actor?(world.getNativeCursorSprite4ba5a0===undefined?world.global66a338:call('getNativeCursorSprite4ba5a0')):second;
    for(const offset of [0x188,0x198])for(const x of [0,4,8,12])views.pointers.add(offset+x);
    secondArg=constructNativeSpriteReference(views.record(0x188,16));links.assign(secondArg,other);
    firstArg=constructNativeSpriteReference(views.record(0x198,16));links.assign(firstArg,first);
    const firstReference=firstArg,secondReference=secondArg;firstArg=null;secondArg=null;
    const output=views.record(0x158,0x30);views.pointers.add(0x158);for(const offset of [0x160,0x170]){for(const n of [0,4,8,12])views.pointers.add(offset+n);views.embed(output,offset===0x160?'field8':'field18',views.record(offset,16));}
    event=world.constructNativeGoalNotificationEmotion4ff140===undefined?constructNativeParameterizedEmotionToken(world,output,5,100,firstReference,secondReference):call('constructNativeGoalNotificationEmotion4ff140',actor,output,5,100,firstReference,secondReference);
    manager(actor,actor.execution.field3d54,0x14,event);
    event.field0={address:0x5b87c8};event.field18.field0={address:0x5b57ec};links.destroy(event.field18,0);links.destroy(event.field8,0);event=null;
   }
   active=false;destroyGoal(token);heap.releaseStackStorage(stack);
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(firstArg)links.destroy(firstArg,0);if(secondArg)links.destroy(secondArg,0);if(event){links.destroy(event.field18,0);links.destroy(event.field8,0);}if(active)destroyGoal(token);heap.releaseStackStorage(stack);}throw error;}
 }
 function invoke(actor,table,slot,...args){if(known(table)&&slot===0x8a8)return notify(actor,...args);return call('invokeUnknownNativePetGoalNotificationVirtual',actor,table,slot,...args);}
 return{notify,invoke,destroyGoal,projectGoal:(views,offset)=>project(views,offset,true)};
}
