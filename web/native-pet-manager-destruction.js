import {createNativeInteractionTokens} from './native-petting-cleanup.js';
import {nativePetTokenArray} from './native-pet-manager-storage.js';
import {NATIVE_EMOTION_MANAGER_VTABLE} from './native-pet-emotions.js';
import {NATIVE_GOAL_MANAGER_VTABLE,NATIVE_STOCHASTICS_MANAGER_VTABLE,NATIVE_CHARACTER_DEBUG_MANAGER_VTABLE} from './native-pet-managers.js';
import {nativeGoalHistoryArray} from './native-goal-history.js';
import {nativeGoalRequestRow,createNativeGoalManagerCandidates} from './native-goal-manager-candidates.js';
import {createNativePetGoalNotification} from './native-pet-goal-notification.js';

// EmotionManager4ff420..4ff463; StochasticsManager577a80..577aa1;
// deleting wrappers4ff400/577a60; CharacterDebugManager4d1250..4d126f.
// All are reached by PetSprite4d05ca..4d060c. No outer actor is freed here.
export function createNativePetManagerDestruction(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native pet manager destruction requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native pet manager destruction requires synchronous ${n}.`);return r;};
 const free=p=>call('freeNativePetConstruction',p),nil=p=>p===0||p===null;
 function vector(manager){const raw=manager.field4;if(!nil(raw)){free(raw);manager.field4=null;}}
 function destroyEmotion(manager){
  manager.field0=NATIVE_EMOTION_MANAGER_VTABLE;
  const count=manager.field8,storage=nativePetTokenArray(manager.field4,'emotion');
  if(!Number.isInteger(count)||count<0||(count>0&&(!storage||count>storage.length)))throw Error('Native pet manager destruction requires bounded constructed emotion rows.');
  const tokens=createNativeInteractionTokens(world);
  for(let i=0;i<count;i++){
   const row=storage[i],table=row.field0;
   if((table?.address??table)===0x5be06c)tokens.destroy(row);
   else call('invokeUnknownNativePetManagerDestructor',row,table,0,0);
  }
  vector(manager); // Reload allocation after child virtuals, preserving native mutation.
 }
 function destroyStochastics(manager){manager.field0=NATIVE_STOCHASTICS_MANAGER_VTABLE;vector(manager);}
 function destroyDebug(manager){manager.field0=NATIVE_CHARACTER_DEBUG_MANAGER_VTABLE;}
 // GoalManager51b3d0..51b509; EH map5e5080 runs embedded goal, goal
 // vector and request vector after failure at stages2,1,0 respectively.
 function destroyGoal(manager){
  manager.field0=NATIVE_GOAL_MANAGER_VTABLE;
  const cleanup=createNativePetGoalNotification(world),requests=createNativeGoalManagerCandidates(world);
  function release(key,countKey,project,retire){
   const count=manager[countKey],raw=manager[key];
   if(!Number.isInteger(count)||count<0)throw Error('Native pet manager destruction requires nonnegative vector count.');
   for(let i=0;i<count;i++){const row=project(raw,i);retire(row,row.field0);}
   const live=manager[key];if(!nil(live)){free(live);manager[key]=null;}
  }
  const todo=()=>release('field4','field8',nativeGoalRequestRow,(r,t)=>requests.destroyRow(r,t,0));
  const goals=()=>release('field14','field18',(raw,i)=>nativePetTokenArray(raw,'goal')[i],(r,t)=>{
   if((t?.address??t)===0x5b8830)cleanup.destroyGoal(r);
   else call('invokeUnknownNativePetManagerDestructor',r,t,0,0);
  });
  const embedded=()=>cleanup.destroyGoal(manager.field24);
  const steps=[todo,goals,embedded];let stage=2;
  try{
   release('field168','field16c',(raw,i)=>nativeGoalHistoryArray(raw)[i],(r,t)=>{
    if((t?.address??t)===0x5bf1e4)r.field0=t;
    else call('invokeUnknownNativePetManagerDestructor',r,t,0,0);
   });
   stage=1;embedded();stage=0;goals();stage=-1;todo();
  }catch(error){if(Number.isInteger(error?.nativeCode))while(stage>=0){const step=stage--;steps[step]();}throw error;}
 }
 function deleting(body,manager,flags){
  if(!Number.isInteger(flags)||flags<0||flags>0xffffffff)throw Error('Native pet manager destruction requires unsigned flags.');
  body(manager);if(flags&1)free(manager);return manager;
 }
 return{destroyGoal,destroyEmotion,destroyStochastics,destroyDebug,
  deleteGoal:(m,f)=>deleting(destroyGoal,m,f),deleteEmotion:(m,f)=>deleting(destroyEmotion,m,f),deleteStochastics:(m,f)=>deleting(destroyStochastics,m,f),deleteDebug:(m,f)=>deleting(destroyDebug,m,f)};
}
