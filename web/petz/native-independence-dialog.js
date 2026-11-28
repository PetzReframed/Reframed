import {createNativeAdoptionDialogs,NATIVE_ADOPTION_DIALOGS} from './native-adoption-dialogs.js';
import {createNativeIntroDialog} from './native-intro-dialog.js';
import {runNativeSynchronousTask} from './native-runtime-continuation.js';
export const NATIVE_INDEPENDENCE_DIALOG=Object.freeze({address:0x4112f0});
export function initializeNativeIndependenceDialogGlobals(world){for(const key of['global658ae4','global659418'])if(world[key]===undefined)world[key]=0;}
//4112f0..411761. Every message counts live child indices before dispatch. The
// first portrait deliberately tests the mother's picture, then reads child0.
// Port guard (petz/interface/bugs/port/growing-up-part-of-a-litter-stopped-the-game.md): child0 is drawn only when
// its index is set, as the other three are. The original draws it unconditionally: a litter grows up together, so
// when 4d1590 posts 0x864 child0 grew up too. A litter split by an earlier version of the Grow up cheat left it at
// -1, and the original then reads the DWORD before 66aa10.
export function createNativeIndependenceDialog(world){
 const fail=n=>{throw Error(`Native independence dialog requires ${n}.`);},nil=x=>x===null||x===0;
 const capture=n=>{const f=world[n];if(typeof f!=='function')fail(n);return(...a)=>{const r=f.call(world,...a);if(r?.then)fail(`synchronous ${n}`);return r;};},call=(n,...a)=>capture(n)(...a),life=()=>call('getPetLifecycleGlobals'),heap=()=>call('getNativeRuntimeMemory'),global=n=>world[n]===undefined?fail(n):world[n];
 const item=(h,id)=>call('getDlgItem',h,id),info=i=>heap().readPointer(global('global66aa10'),Math.imul(i,16)+12),name=i=>heap().bytes(global('global66aa00'),Math.imul(i,0x430)+2,256),adoption=createNativeAdoptionDialogs(world);
 const close=(h,result)=>world.closeNativeIntroDialog401ef0===undefined?createNativeIntroDialog(world,heap()).close(h,result):call('closeNativeIntroDialog401ef0',h,result);
 function* procedureTask(h,message,wp,lp){
  const memory=heap(),supplied=call('getNativeIndependenceDialogStackBytes',0x240);if(!(supplied instanceof Uint8Array)||supplied.length!==0x240)fail('0x240-byte automatic storage');const raw=memory.registerStackStorage(supplied),at=(o,n)=>memory.bytes(raw,o,n);let result=0;
  try{
   let count=0;for(let o=0x17c;o<0x18c;o+=4)if(life()['field'+o.toString(16)]>=0)count++;void count;
   if(message===0x10)close(h,2);
   else if(message===0xf){
    for(let i=0;i<4;i++)life();const ps=at(0,64);call('beginPaint',h,ps);
    const draw=(index,id)=>{const picture=heap().readPointer(info(index),0x1404),bitmap=nil(picture)?null:heap().readPointer(picture,0);const dc=heap().readPointer(ps,0);(world.nativeAdoptionDialogGdi??fail('nativeAdoptionDialogGdi')).drawBitmap(bitmap,h,dc,id,0,0);};
    if(!nil(heap().readPointer(info(life().field178),0x1404))&&life().field17c>=0)draw(life().field17c,0x4a9);
    for(const[o,id]of[[0x180,0x4ab],[0x184,0x4ac],[0x188,0x4ad]])if(life()['field'+o.toString(16)]>=0)draw(life()['field'+o.toString(16)],id);
    call('endPaint',h,ps);result=1;
   }else if(message===0x110){
    world.global658ae4=Number((lp>>>16)!==0);const selected=life().field178;world.global659418=selected;
    call('getDlgItemTextA',h,0x4aa,at(0x40,256),256);call('sprintf',at(0x140,256),at(0x40,256),name(global('global659418')));const setText=capture('setDlgItemTextA');setText(h,0x4aa,at(0x140,256));
    if(global('global658ae4')){
     const getItem=capture('getDlgItem'),first=getItem(h,0x4ac),setLong=capture('setWindowLongA'),previous=setLong(first,-4,NATIVE_ADOPTION_DIALOGS.edit);setLong(getItem(h,0x4ac),-21,previous);
     call('getDlgItemTextA',h,0x4ab,at(0x40,256),256);const current=name(global('global659418'));call('sprintf',at(0x140,256),at(0x40,256),current,current);setText(h,0x4ab,at(0x140,256));setText(h,0x4ac,name(global('global659418')));call('setFocus',getItem(h,0x4ac));call('sendMessageA',getItem(h,0x4ac),0xb1,0,-1);
    }result=1;
   }else if(message===0x111){
    const id=wp&65535;if(id===2)close(h,wp);
    else if(id===1){
     call('getDlgItemTextA',h,0x4ac,global('global658e10'),256);
     if(global('global658ae4')&&!(yield* adoption.valid(global('global659418'),global('global658e10')))){
      call('setDlgItemTextA',h,0x4ac,global('global658e10'));const getItem=capture('getDlgItem');call('setFocus',getItem(h,0x4ac));call('sendMessageA',getItem(h,0x4ac),0xb1,0,-1);result=1;
     }else{const getItem=capture('getDlgItem'),previous=call('getWindowLongA',getItem(h,0x4ac),-21);call('setWindowLongA',getItem(h,0x4ac),-4,previous);close(h,wp);}
    }
   }
   memory.releaseStackStorage(raw);return result;
  }catch(error){if(Number.isInteger(error?.nativeCode))memory.releaseStackStorage(raw);throw error;}
 }
 async function procedureAsync(...args){const task=procedureTask(...args);let step=task.next();while(!step.done){if(step.value?.kind!=='message-box'||typeof world.resolveNativeMessageBox!=='function')fail('MessageBox continuation owner');let answer;try{answer=await world.resolveNativeMessageBox(step.value);}catch(error){step=task.throw(error);continue;}step=task.next(answer);}return step.value;}
 return{procedureTask,procedure:(...args)=>runNativeSynchronousTask(procedureTask(...args)),procedureAsync};
}
