import {runNativeTask,isNativeTaskContinuation,claimNativeTaskContinuation,runNativeSynchronousTask} from './native-runtime-continuation.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeWorldUpdate} from './native-world-update.js';
//402f30 application wrapper;403370..403586 input history/poll;43e220..43e391
// GetDC/select palette and43e3a0..43e40a release. Whole bodies pinned in tests.
// Platform calls are synchronous Win32 signatures. No successful lock, cursor
// sample or scratch contents are fabricated. getNativeApplicationInputScratch
// returns32 caller-owned bytes (origin0,cursor8,rect16), preserving failed
// GetCursorPos output. global6626a8/ac/b0 and663500 are explicit live world cells.
// application.field1c is the four-byte world controller, not Shell.
//4f3550 obtains its Shell through4783f0 before reading cursor/admission fields.
// ErrorType only resets reentrancy; it does NOT release an acquired DC.
export function createNativeApplicationUpdate(world){
 const fail=n=>{throw new Error(`Native application update requires ${n}.`);};
 const call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n].call(world,...a);if(r&&typeof r.then==='function')fail(`synchronous ${n}`);return r;};
 const shell=()=>call('getShlGlobals');
 const nil=v=>v===null||v===0;
 const global=n=>{if(!(n in world))fail(n);return world[n];};
 function access(o,at,width,value){const memory=nativeRuntimeMemoryFor(o);if(memory){const b=memory.bytes(o),d=new DataView(b.buffer,b.byteOffset,b.length);if(value===undefined)return width===1?d.getUint8(at):d.getInt32(at,true);if(width===1)d.setUint8(at,value);else d.setInt32(at,value,true);return;}
  const key=`${width===1?'flag':'field'}${at.toString(16)}`;if(value===undefined){if(!Number.isInteger(o?.[key]))fail(key);return o[key];}o[key]=value;
 }
 const byte=(o,at,v)=>access(o,at,1,v),word=(o,at,v)=>access(o,at,4,v);
 const log=address=>call('nativeApplicationDiagnostic',address);
 function acquireDisplay(){
  if(!call('isWindow',shell().field540)){log(0x63e584);world.global6626b0=0;return true;}
  if(!nil(global('global6626b0'))){log(0x63e554);return true;}
  const dc=call('getDC',shell().field540);world.global6626b0=dc;if(nil(dc))return true;
  if(call('getDeviceCaps',dc,8)<1024||call('getDeviceCaps',global('global6626b0'),10)<768){
   log(0x63e510);const held=global('global6626b0');call('releaseDC',shell().field540,held);world.global6626b0=0;return true;
  }
  if(!nil(global('global663500'))){const s=shell();global('global663500').fieldc=word(s,0x2bc);global('global663500').field10=word(s,0x2c0);}
  const s=shell(),foreground=call('getForegroundWindow');
  if(foreground!==s.field540&&!byte(shell(),0x755)&&word(shell(),0x298)===8)return false;
  if(!nil(global('global6626a8'))&&!call('isIconic',shell().field540)){
   const dc=global('global6626b0'),palette=global('global6626a8');world.global6626ac=call('selectPalette',dc,palette,false);call('realizePalette',global('global6626b0'));
  }
  return false;
 }
 function releaseDisplay(){
  let dc=global('global6626b0');if(nil(dc)){if(word(shell(),0x274)!==3)log(0x63e5d4);return true;}
  const palette=global('global6626ac');if(!nil(palette)){call('selectPalette',dc,palette,false);dc=global('global6626b0');}
  world.global6626ac=0;call('releaseDC',shell().field540,dc);world.global6626b0=0;return false;
 }
 function inputPrelude(app,advance){
  if(advance)for(let i=9,at=0x338;at>0x2f0;i--,at-=8){
   for(const base of [0x2da,0x2d0,0x2ee,0x2e4]){const target=shell();byte(target,base+i,byte(shell(),base+i-1));}
   const target=shell(),source=shell();word(target,at+8,word(source,at));word(target,at+12,word(source,at+4));
  }
  const active=(byte(shell(),0x28)!==0||word(shell(),0x274)===5)&&word(shell(),0x550)===0&&byte(shell(),0x554)===0;
  const pointer=world.sampleNativeApplicationPointerInput===undefined?null:call('sampleNativeApplicationPointerInput',app,advance,active);
  for(const [at,source,key]of [[0x2da,0x2c,'left'],[0x2d0,0x2d,'right'],[0x2ee,0x2e,'doubleLeft'],[0x2e4,0x2f,'doubleRight']]){const target=shell();byte(target,at,active?(pointer?pointer[key]:byte(app,source)):0);}
  if(advance){byte(app,0x2e,0);byte(app,0x2f,0);}
  const raw=call('getNativeApplicationInputScratch');if(!(raw instanceof Uint8Array)||raw.length!==32)fail('actual32-byte input scratch');
  const data=new DataView(raw.buffer,raw.byteOffset,raw.length);
  const view=(at,names)=>{const result={backing:raw.subarray(at,at+names.length*4)};names.forEach((name,i)=>Object.defineProperty(result,name,{enumerable:true,get:()=>data.getInt32(at+i*4,true),set:v=>data.setInt32(at+i*4,v,true)}));return result;};
  const origin=view(0,['x','y']),cursor=view(8,['x','y']),rect=view(16,['left','top','right','bottom']);
  call('getCursorPos',cursor);const hwnd=shell().field540;
  rect.left=rect.top=rect.right=rect.bottom=0;origin.x=origin.y=0;
  call('clientToScreen',hwnd,origin);call('getClientRect',hwnd,rect);call('offsetRect',rect,origin.x,origin.y);
  // Port addition: a press the phone page took for its two-finger view (an abandoned sample,
  // browser-application-input-platform.js) comes up without acting. A held sprite is let go where it hangs: the point
  // stays the last one, so the release does not throw it. Otherwise the press ends off the window, as a captured press
  // slid off it, so no button under the finger acts on the release; the next update has the finger's point again.
  if(pointer?.abandoned){const held=world.global66a094===undefined?world.global66a088?.fieldc:world.global66a094;if(held===undefined||nil(held)){word(shell(),0x2f8,-1000);word(shell(),0x2fc,-1000);}return;}
  let target=shell(),source=shell();word(target,0x2f8,((pointer?.point?pointer.point.x:cursor.x-rect.left)-word(source,0x2bc))|0);
  target=shell();source=shell();word(target,0x2fc,((pointer?.point?pointer.point.y:cursor.y-rect.top)-word(source,0x2c0))|0);
 }
 const worldUpdaters=new WeakMap();
 function updaterFor(s){
  let u=worldUpdaters.get(s);
  if(!u){u=createNativeWorldUpdate(s,world);worldUpdaters.set(s,u);}
  return u;
 }
 function* updateNativeApplication402f30Task(app){
  if(byte(app,0x10))return;
  try{
   inputPrelude(app,true);byte(app,0x10,1);acquireDisplay();
   const r=runNativeTask(updaterFor(shell()).updateTask());
   if(isNativeTaskContinuation(r))yield* claimNativeTaskContinuation(r);
   releaseDisplay();byte(app,0x10,0);
  }
  catch(error){if(Number.isInteger(error?.nativeCode))byte(app,0x10,0);throw error;}
 }
 function updateNativeApplication402f30(app){return runNativeSynchronousTask(updateNativeApplication402f30Task(app));}
 return {inputPrelude,acquireDisplay,releaseDisplay,updateNativeApplication402f30,updateNativeApplication402f30Task,hostServices:{updateNativeApplication402f30,updateNativeApplication402f30Task}};
}
