import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeReferenceLink,constructNativeSpriteReference,NATIVE_REFERENCE_LINK_BASE_VTABLE} from './native-reference-link.js';
import {createNativePetGoalNotification} from './native-pet-goal-notification.js';
import {createNativeGoalTokens} from './native-petting-cleanup.js';
import {createNativeGoalInsertion} from './native-goal-insertion.js';
import {constructNativeParameterizedEmotionToken,createNativePetEmotions} from './native-pet-emotions.js';
import {resolveNativeTaskResultTask} from './native-runtime-continuation.js';
//Jack O'Lantern1890..210d: live pet snapshot, five original goal arms and
//two emotion arms. All tokens occupy their original6c8-byte caller frame.
export function createNativeJackReactions(world,{virtual,automatic,snapshot,random,call}){
 const nil=x=>x===null||x===0,low=x=>(Number(x)&255)!==0,links=createNativeReferenceLink(world),notifications=createNativePetGoalNotification(world);
 const v=(a,s,...args)=>virtual(a,a.execution.field0,s,...args),empty=()=>world.getNativeJackEmptySprite===undefined?world.global66acf8:call('getNativeJackEmptySprite');
 const constructor=()=>world.constructNativeJackGoal===undefined?((p,...a)=>createNativeGoalTokens(p,world).constructParameterizedGoal(...a)):world.constructNativeJackGoal.bind(world);
 function retire(ref){ref.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;const next=ref.field4;if(next!==ref){next.field8=ref.field8;ref.field8.field4=ref.field4;ref.field8=ref;ref.field4=ref;}}
 function emotionView(f,at){const token=f.views.record(at,0x30);f.views.pointers.add(at);for(const o of[8,24]){for(let n=0;n<16;n+=4)f.views.pointers.add(at+o+n);f.views.embed(token,'field'+o.toString(16),f.views.record(at+o,16));}return token;}
 function* reactTask(actor){const f=automatic(actor,0x6c8);let vector=null,argsRaw=null,argsLive=[],transferred=false,goal=null,emotion=null;let makeGoal=null;
  function argument(ref,target,scoped){const build=()=>{constructNativeSpriteReference(ref);argsLive.push(ref);links.assign(ref,target);};if(scoped){const sf=automatic(actor,4);try{f.h.writePointer(sf.raw,0,ref);build();sf.release();}catch(e){if(Number.isInteger(e?.nativeCode))sf.release();throw e;}}else build();}
  function args(second,first,secondScoped=true){argsRaw=f.h.registerStackStorage(new Uint8Array(32));const av=createNativeHeapRecordViews(f.h,argsRaw);for(let n=0;n<32;n+=4)av.pointers.add(n);const a=av.record(0,16),b=av.record(16,16);argument(b,second,secondScoped);argument(a,first,true);return[a,b];}
  function consumed(){argsLive=[];transferred=false;f.h.releaseStackStorage(argsRaw);argsRaw=null;}
  function* add(p,offset,id,rank,a=-1,b=-1,c=-1){const second=empty(),refs=args(second,actor),token=notifications.projectGoal(f.views,offset);transferred=true;const constructed=makeGoal(p,token,id,rank,...refs,a,b,c);goal=token;consumed();const manager=p.execution.field3d50,table=manager.field0;
   if(world.invokeNativeJackManagerVirtual!==undefined)yield*resolveNativeTaskResultTask(call('invokeNativeJackManagerVirtual',p,manager,table,0x10,constructed));else if(table?.address===0x5bf1ec)yield*createNativeGoalInsertion(p,world).addGoalTask(manager,constructed);else throw Error('Native Jack requires canonical GoalManager+10.');
   notifications.destroyGoal(token);goal=null;
  }
  function addEmotion(p,offset,id,lifetime){const refs=args(actor,actor,false),token=emotionView(f,offset);transferred=true;constructNativeParameterizedEmotionToken(world,token,id,typeof lifetime==='function'?lifetime():lifetime,...refs);emotion=token;consumed();const manager=p.execution.field3d54,table=manager.field0;
   if(world.invokeNativeJackManagerVirtual!==undefined)call('invokeNativeJackManagerVirtual',p,manager,table,0x14,token);else if(table?.address===0x5be078)createNativePetEmotions(p,world).addEmotion(manager,token);else throw Error('Native Jack requires canonical EmotionManager+14.');
   token.field0={address:0x5b87c8};retire(token.field18);retire(token.field8);emotion=null;
  }
  try{vector=snapshot(actor,f,8,24);if(vector.field4>0)makeGoal=constructor();for(let i=0;i<vector.field4;i=(f.views.record(20,4).field0+1)|0){
    f.views.record(20,4).field0=i;const candidate=f.h.readPointer(vector.field0,i*4);if(nil(candidate)||!low(v(candidate,0x10)))continue;
    //Reload the row after its virtual type query; callbacks can replace it.
    const pet=f.h.readPointer(vector.field0,i*4),s=pet.execution;if(s.flag3e0c)continue;const manager=s.field3d50;if(manager.flag20!==1)continue;const active=Array.isArray(manager.field14)?manager.field14[0]:manager.field14;if(active.field38>=99)continue;if(low(v(pet,0x47c))||(s.field4900&65535)!==65535)continue;
    let selected=null;if(v(pet,0x414,pet,3)>=75){const petTable=s.field0,toyTable=actor.execution.field0,value=virtual(pet,petTable,0x410,3,0,50);if(low(virtual(actor,toyTable,0x2b8,value)))selected=9;makeGoal=constructor();}
    if(selected===null){if(actor.execution.flag3c6c)selected=92;else{const petTable=s.field0,toyTable=actor.execution.field0,value=virtual(pet,petTable,0x410,3,50,90);selected=low(virtual(actor,toyTable,0x2b8,value))?(world.pickNativeJackFrom4===undefined?[105,28,47,47][random()%4]:call('pickNativeJackFrom4',105,28,47,47)):92;makeGoal=constructor();}}
    if(selected===105)yield*add(pet,0x448,105,98);
    else if(selected===28)yield*add(pet,0x308,28,98,150,1,0);
    else if(selected===47)yield*add(pet,0x588,47,98);
    else if(selected===9){addEmotion(pet,0x58,4,100);if(low(v(actor,0x2b8,25))&&low(v(pet,0x18)))yield*add(pet,0x1c8,9,98);}
    else if(selected===92){const scare=actor.execution.flag3c6c;yield*add(pet,0x88,92,100,scare?473:510,0,-1);v(pet,0x3a0,-1,666);addEmotion(pet,0x28,6,()=>actor.execution.flag3c6c?100:99);}
   }
   const old=vector;vector=null;if(!nil(old.field0))call('freeNativePetConstruction',old.field0);f.release();
  }catch(e){if(Number.isInteger(e?.nativeCode)){if(goal)notifications.destroyGoal(goal);if(emotion){retire(emotion.field18);retire(emotion.field8);}if(argsRaw){if(!transferred)for(const ref of argsLive.reverse())links.destroy(ref,0);f.h.releaseStackStorage(argsRaw);}if(vector&&!nil(vector.field0)){call('freeNativePetConstruction',vector.field0);vector.field0=null;}f.release();}throw e;}
 }
 return{reactTask};
}
