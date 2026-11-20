import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {NATIVE_MOUSE_SPRITE_TABLES} from './native-mouse-sprite-construction.js';
import {createNativeMouseStateInteraction} from './native-mouse-state-interaction.js';
import {createNativeMouseStateActivation} from './native-mouse-state-activation.js';
import {createNativeMouseStateMachine} from './native-mouse-state-machine.js';
import {createNativeFrameUpdate} from './native-frame-update.js';
import {createNativeFrameGeometry} from './native-frame-geometry.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import {createNativeScriptQueue} from './native-script-queue.js';
import {createNativeActionTransitions} from './native-action-transitions.js';
import {createNativePetBiorhythmUpdate} from './native-pet-biorhythm-update.js';
import {createNativePetLocomotionVirtuals} from './native-pet-locomotion-virtuals.js';
import {createNativeGoalTargetTypes} from './native-goal-target-types.js';
import {setNativeAlpoHolder} from './native-toy-update-virtuals.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {createNativeFudgerControls} from './native-fudger-controls.js';
import {createNativeWorldCursor} from './native-world-cursor.js';

// Complete Mouse contact/release states6(4cbde0..4cc0a0),7(4cc0b0..4cc1ff)
// and support probe+438(4cb640..4cb671). State6 captures the RNG import once.
export function createNativeMouseStateContact(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native Mouse contact state requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native Mouse contact state requires synchronous ${n}.`);return r;},nil=x=>x===null||x===0,low=x=>(Number(x)&255)!==0,state=a=>a.execution??a;
 const cursor=()=>('global66a338'in world?world.global66a338:call('getNativeCursorSprite4ba5a0')),shell=()=>call('getShlGlobals');
 function automatic(actor,size,body){const heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativeMouseContactStackBytes',actor,size);if(!heap||!(bytes instanceof Uint8Array)||bytes.length!==size)throw Error('Native Mouse contact state requires shared actor and exact automatic bytes.');const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw);try{const result=body(heap,views);heap.releaseStackStorage(raw);return result;}catch(e){if(Number.isInteger(e?.nativeCode))heap.releaseStackStorage(raw);throw e;}}
 function invoke(a,t,slot,...args){
  if(world.invokeNativeMouseActivationVirtual!==undefined)return call('invokeNativeMouseActivationVirtual',a,t,slot,...args);
  if(t===NATIVE_MOUSE_SPRITE_TABLES.root){if(slot===0x438)return probe(a);if(slot===0x90)return createNativeScriptQueue(a,world).queueStackWords(args[0]);if(slot===0x220)return setNativeAlpoHolder(a,world,...args);if(slot===0x2c)return createNativeAlpoDrawPoint(a,world).setDrawRect(...args);if(slot===0x368)return createNativePetLocomotionVirtuals(world).invoke(a,t,slot,...args);}
  if(slot===0x10)return createNativeGoalTargetTypes(world).invoke(a,t,slot,...args);
  return createNativeMouseStateInteraction(world).invoke(a,t,slot,...args);
 }
 function probe(actor){return automatic(actor,8,(_heap,views)=>{const s=state(actor),point=views.record(0,8);invoke(actor,s.field0,0x34,point);const y=(point.field4+100)|0,table=s.field0;point.field4=y;return invoke(actor,table,0x368,point.field0,y);});}
 const cursorCall=(name,...args)=>world[name]===undefined?createNativeWorldCursor(world).hostServices[name](...args):call(name,...args);
 function execute(actor,id,enter,leave){
  const s=state(actor),v=(slot,...args)=>invoke(actor,s.field0,slot,...args),change=next=>createNativeMouseStateActivation(world).change(actor,next),pop=()=>world.popNativeMouseContactScript===undefined?createNativeFrameUpdate(actor,world).popScript():call('popNativeMouseContactScript',actor),controls=createNativeFudgerControls(actor,world),links=createNativeReferenceLink(world);
  const action=()=>s.flag3d5c?40:4;
  if(id===7){
   if(low(enter)){const ref=s.field3d90;if(!nil(ref.fieldc)){if(ref.field4!==ref)links.detach(ref);ref.fieldc=null;}v(0x90,[0x40000062,0x40000063]);controls.setDriftTarget(0x1e0,0);s.flag214=1;
    if(low(v(0x438))){const selected=action(),table=s.field0;s.flag3d64=0;invoke(actor,table,0xac,selected,-1,0);}else{s.flag3d64=1;if(world.pushNativeMouseContactNeutral===undefined)createNativeActionTransitions(actor,world).pushTransitionToNeutralPos(9);else call('pushNativeMouseContactNeutral',actor,9);}}
   if(low(leave))return;const mask=pop();if(!s.flag3d64&&!low(v(0x438))){const table=s.field0;s.flag3d64=1;invoke(actor,table,0x84,2,5);v(0xac,41,-1,0);}
   if(mask&1){if(!s.flag3d64){v(0xac,action(),-1,0);pop();}else{const m=s.field3d48;createNativeMouseStateMachine(world).invoke(m,m.field0,0x20,2);}}return;
  }
  if(id!==6)throw Error('Native Mouse contact state requires state6 or7.');
  return automatic(actor,24,(heap,views)=>{
   const random=world.nextRandom,draw=()=>{if(typeof random!=='function')throw Error('Native Mouse contact state requires captured nextRandom.');const value=random.call(world);if(value?.then)throw Error('Native Mouse contact state requires synchronous nextRandom.');return value;},point=views.record(0,8),rect=views.record(8,16);
   const trait=(slot,value,backing=heap.readPointer(actor,0x3d4c))=>{const tv=createNativeHeapRecordViews(heap,backing);tv.pointers.add(44);const row=tv.record(44,44);return createNativePetBiorhythmUpdate(world).traitVirtual(row,row.field0,slot,value);};
   if(low(enter)){
    const contact=s.field3d9c,table=s.field0,id=(state(contact).field3694<<16)>>16;invoke(actor,table,0x90,[0x40000010,id,0x40000063]);
    const current=s.field3d9c;if(!nil(current)&&low(invoke(current,state(current).field0,0x10)))s.field3d68=0;
    else{const backing=heap.readPointer(actor,0x3d4c),amount=s.flag3d5c?100:45;trait(0x14,amount,backing);cursorCall('resetNativeAlpoInputCursor',world.global663238,0,0);cursorCall('setNativeAlpoInputCursor',world.global663238,1);}
    s.flag214=0;controls.setDriftTarget(0x1e0,(draw()>>2)%3-4);
   }
   if(low(leave)){v(0x220,0,0);links.assign(s.field3358,null);const current=cursor();if(s.field3d9c===current)cursorCall('setNativeAlpoInputCursor',world.global663238,0);return;}
   let released=nil(s.field3d9c);if(!released){const current=cursor();if(s.field3d9c===current&&!shell().flag2da&&!shell().flag2d0)released=true;}
   if(released){v(0x84,2,5);change(7);return;}
   if(pop()&1){const contact=s.field3d9c;if(!nil(contact)&&low(invoke(contact,state(contact).field0,0x10))){const count=s.field3d68,threshold=2+(draw()>>2)%3;if(count<threshold)s.field3d68=(count+1)|0;else if(!s.flag3d5c){change(8);return;}}
    else trait(0x14,5);
    v(0xac,action(),-1,0);if(low(v(0x2b8,50)))v(0xb8,21,-1,1,0,-1);pop();
   }
   const bounds=v(0x28);rect.field0=bounds.left;rect.field4=bounds.top;rect.field8=bounds.right;rect.fieldc=bounds.bottom;
   const offset=createNativeFrameGeometry(actor,world).getGazeBallOffset(actor,s.field3080,0x31b8,{left:rect.field0,top:rect.field4,right:rect.field8,bottom:rect.fieldc},15);point.field0=offset.x;point.field4=offset.y;
   const first=shell(),second=shell(),sy=second.field2fc,py=point.field4,px=point.field0,dy=(sy-py)|0,sx=first.field2f8,left=rect.field0,top=rect.field4,dx=(sx-px)|0,right=rect.field8;
   rect.field0=(left+dx)|0;const bottom=rect.fieldc,newRight=(right+dx)|0,newTop=(top+dy)|0,newBottom=(bottom+dy)|0,table=s.field0;rect.field4=newTop;rect.field8=newRight;rect.fieldc=newBottom;invoke(actor,table,0x2c,rect);
  });
 }
 return{execute,invoke,probe};
}
