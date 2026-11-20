import {createNativeIndependenceCommand} from './native-independence-command.js';
import {createNativeBirthCommand} from './native-birth-command.js';
import {createNativeHappyPetCertificateCommand} from './native-happy-pet-certificate.js';
import {createNativeWarningMessage} from './native-warning-message.js';
import {runNativeTask,isNativeTaskContinuation,failNativeTaskContinuation,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {createNativeApplicationNotice} from './native-application-notice.js';
import {createNativeApplicationMenuCommand} from './native-application-menu-command.js';
import {createNativeApplicationMenuPreparation} from './native-application-menu-preparation.js';
import {resumeNativeDirectoryWatcher} from './native-directory-watchers.js';
import {createNativeShellTimer} from './native-shell-timer.js';
import {createNativeRegionAdd} from './native-region-add.js';
import {setNativeApplicationClientRectangle} from './native-application-main-window.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeDirectoryChangeMessages} from './native-directory-change-messages.js';
import {createNativeApplicationActivation} from './native-application-activation.js';
import {createNativeWinMenuEvents} from './native-winmenu-events.js';
import {createNativeAreaActivation} from './native-area-activation.js';
import {createNativeApplicationUpdate} from './native-application-update.js';
//403590..404195, including all jump-table arms. Native helper addresses retain
// explicit owners; the caller supplies their implementations and the platform.
// 405340: WM_PAINT adds its rectangle to renderer region +0x14 (primary) or +0x48.
export function addNativeApplicationPaintRegion(world,owner,rectangle,primary){
 const heap=nativeRuntimeMemoryFor(owner);if(!heap)throw Error('Native application paint requires live region owner.');
 const at=primary?0x14:0x48,views=createNativeHeapRecordViews(heap,owner);for(const offset of[0,0xc,0x2c])views.pointers.add(at+offset);
 return createNativeRegionAdd(world).add(views.record(at,0x34),rectangle);
}
export function createNativeApplicationMessages(world){
 const nil=x=>x===null||x===0,call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native application messages require ${name}.`);const r=world[name](...args);if(r?.then)throw Error(`Native application messages require synchronous ${name}.`);return r;},shell=()=>call('getShlGlobals'),options=()=>call('getNativeApplicationGlobals');
 const global=name=>{if(!(name in world))throw Error(`Native application messages require ${name}.`);return world[name];};
 const invoke=(address,...args)=>{if(address===0x406280&&world.nativeApplicationMessage406280===undefined)return createNativeApplicationNotice(world).queue(...args);if(address===0x4046b0&&world.nativeApplicationMessage4046b0===undefined)return createNativeApplicationMenuCommand(world).dispatch(...args);if(address===0x4045c0&&world.nativeApplicationMessage4045c0===undefined)return createNativeApplicationMenuPreparation(world).prepare(...args);if(address===0x4042d0&&world.nativeApplicationMessage4042d0===undefined)return resumeNativeDirectoryWatcher(world,...args);if(address===0x404450&&world.nativeApplicationMessage404450===undefined)return createNativeApplicationActivation(world).activate(...args);if(address===0x404310&&world.nativeApplicationMessage404310===undefined)return createNativeShellTimer(world).dispatch(...args);if(address===0x405340&&world.nativeApplicationMessage405340===undefined)return addNativeApplicationPaintRegion(world,...args);if(address===0x406920&&world.nativeApplicationMessage406920===undefined)return createNativeWinMenuEvents(world).dispatch(...args);if(address===0x4ce3a0&&world.nativeApplicationMessage4ce3a0===undefined)return createNativeAreaActivation(world).finalize(...args);return call(`nativeApplicationMessage${address.toString(16)}`,...args);};
 const invokeTask=(address,...args)=>{
  const task=`nativeApplicationMessage${address.toString(16)}Task`;
  if(world[task]!==undefined)return call(task,...args);
  if(address===0x402f30&&world.nativeApplicationMessage402f30===undefined){
   if(world.updateNativeApplication402f30Task!==undefined)return call('updateNativeApplication402f30Task',...args);
   if(world.updateNativeApplication402f30!==undefined)return call('updateNativeApplication402f30',...args);
   return createNativeApplicationUpdate(world).updateNativeApplication402f30Task(...args);
  }
  return address===0x401b40&&world.nativeApplicationMessage401b40===undefined?createNativeWarningMessage(world).warning(...args):invoke(address,...args);
 };
 function* dispatchTask(app,hwnd,message,wParam,lParam){
  const heap=nativeRuntimeMemoryFor(app);if(!heap)throw Error('Native application messages require shared Application storage.');
  const bytes=call('getNativeApplicationMessageStackBytes',0x8c);if(!(bytes instanceof Uint8Array)||bytes.length!==0x8c)throw Error('Native application messages require actual0x8c-byte stack storage.');
  const stack=heap.registerStackStorage(bytes),v=createNativeHeapRecordViews(heap,stack),row=(at,size)=>v.record(at,size),span=(at,size)=>heap.bytes(stack,at,size),result=row(0x84,4);result.field0=0;
  const rect=at=>row(at,16),copy=(to,from)=>{for(const at of[0,8,4,12])to[`field${at.toString(16)}`]=from[`field${at.toString(16)}`];},shellRect=s=>{const sv=createNativeHeapRecordViews(heap,s);return sv.record(0x29c,16);};
  const def=()=>call('defWindowProcA',hwnd,message,wParam,lParam),blocked=()=>!nil(shell().field550)||shell().flag554!==0;
  // Browser input preserves accepted button edges until an ordinary simulation tick.
  const recordPointer=()=>{if(world.recordNativeApplicationPointerInput!==undefined)call('recordNativeApplicationPointerInput',app,hwnd,message,lParam);};
  const cancelPointer=()=>{if(world.cancelNativeApplicationPointerInput!==undefined)call('cancelNativeApplicationPointerInput',app);};
  function* body(){
   if(nil(shell()))return def();
   if(!app.flag11&&(yield* resolveNativeTaskResultTask(invokeTask(0x4ce4b0,global('global66a810'),hwnd,message,wParam,lParam,result))))return result.field0;
   switch(message){
    case 1:options().field34=0;break;
    case 2:
     if(!nil(shell())&&hwnd===shell().field544){if(!nil(shell().field534)){call('destroyIcon',shell().field534);shell().field534=null;}if(!nil(shell().field538)){call('destroyMenu',shell().field538);shell().field538=null;}if(!nil(shell().field544))shell().field544=null;}
     call('postQuitMessage',0);return 0;
    case 5:{const width=lParam&65535,height=lParam>>>16;if(shell().flag2d)break;if(hwnd===shell().field540&&width>0&&height>0){const r=rect(0x74);r.field0=0;r.field4=0;r.field8=width;r.fieldc=height;if(world.nativeApplicationMessage479140===undefined)setNativeApplicationClientRectangle(world,shell(),r);else invoke(0x479140,shell(),r);}shell().flag29=wParam===1?1:0;invoke(0x48c830,shell().flag29);if(!shell().flag29&&hwnd===shell().field540&&app.fieldc===2)invoke(0x4ce3a0,global('global66a810'));break;}
    case 8:if(!nil(wParam)&&wParam===global('global658868').field38)call('setFocus',hwnd);break;
    case 15:{if(nil(global('global668e30'))||app.flag11)break;call('beginPaint',hwnd,span(0,64));const p=rect(8),r=rect(0x74);copy(r,p);const dy=-shell().field2c0,dx=-shell().field2bc;r.field0=(r.field0+dx)|0;r.field4=(r.field4+dy)|0;r.field8=(r.field8+dx)|0;r.fieldc=(r.fieldc+dy)|0;invoke(0x405340,global('global668e30'),r,0);call('endPaint',hwnd,span(0,64));return 0;}
    case 16:{cancelPointer();const notice=row(0x50,20);notice.field0=18;heap.writePointer(stack,0x58,hwnd);invoke(0x406280,global('global6587e0'),notice);return 0;}
    case 20:if(hwnd===app.field3c){const r=rect(0x64);call('getClientRect',hwnd,span(0x64,16));call('fillRect',wParam,r,call('getStockObject',4));return 0;}if(app.fieldc===2)return 0;break;
    case 21:case 43:case 44:case 287:{const ui=global('global658868');return nil(ui)?0:invoke(0x406920,ui,hwnd,message,wParam,lParam);}
    case 26:if(wParam===47){call('nativeApplicationDiagnostic',4,0x63ae1c);const s=shell(),r=rect(0x64);call('systemParametersInfoA',48,0,span(0x64,16),0);copy(rect(0x40),r);copy(shellRect(s),rect(0x40));}break;
    case 28:if(!wParam)cancelPointer();invoke(0x404450,app,wParam);return 0;
    case 31:if(world.cancelNativeApplicationPointerInput!==undefined){cancelPointer();app.flag2c=app.flag2d=app.flag2e=app.flag2f=0;call('releaseCapture');return 0;}break; //Browser WM_CANCELMODE follows already-posted button messages.
    case 126:{let n=(shell().field288+(lParam&65535))|0;shell().field290=n;n=(shell().field294+(lParam>>>16))|0;shell().field294=n;const s=shell(),r=rect(0x74);call('systemParametersInfoA',48,0,span(0x74,16),0);copy(rect(0x54),r);copy(shellRect(s),rect(0x54));invoke(0x48dee0,global('global668e30'));const auxiliary=global('global659534');if(!nil(auxiliary))auxiliary.flag8=1;invoke(0x408db0,global('global658868'));if(!nil(shell())&&shell().flag2c)call('dispatchNativeApplicationMessageVirtual',global('global66a820'),0x64);break;}
    case 256:
     if(wParam===32&&shell().field274!==5&&!nil(options())&&!options().flag30){if(options().flag28&&hwnd===call('getForegroundWindow')&&!nil(options().field24)){call('setForegroundWindow',options().field24);const n=call('sendMessageA',options().field24,1024,0,0);if((n>>>16)===0x534b)call('postMessageA',options().field24,273,n&65535,0);}else options().flag29=1;}return 0;
    case 257:if(wParam===32)options().flag29=0;return 0;
    case 273:cancelPointer();if(invoke(0x4046b0,app,hwnd,wParam&65535,lParam))return 0;break;
    case 275:if(hwnd===shell().field544&&call('isWindowVisible',shell().field540)&&wParam===1003){invoke(0x404310,app);return 0;}break;
    case 279:cancelPointer();try{if(invoke(0x4045c0,app,wParam,lParam&65535))return 0;}catch(error){if(!Number.isInteger(error?.nativeCode))throw error;const state=call('getRawMemoryErrorState'),code=state.code;state.code=0;world.global6696c4=code;}break;
    case 513:case 516:{if(blocked())return 0;const flag=message===513?'flag2c':'flag2d';if(app[flag]){call('nativeApplicationDiagnostic',256,message===513?0x63adf8:0x63add4);app[flag]=0;yield* resolveNativeTaskResultTask(invokeTask(0x402f30,app));}app[flag]=1;recordPointer();call('setCapture',hwnd);return 0;}
    case 514:case 517:if(!blocked()){app[message===514?'flag2c':'flag2d']=0;recordPointer();if(!app[message===514?'flag2d':'flag2c'])call('releaseCapture');}return 0;
    case 515:case 518:if(!blocked()){app[message===515?'flag2e':'flag2f']=1;app[message===515?'flag2c':'flag2d']=0;recordPointer();}return 0;
    // Port addition: 403590 has no WM_MOUSEWHEEL case (DefWindowProc). Its
    // signed delta is kept for the open Case inventory (native-case-phases.js).
    case 522:world.nativeMouseWheelDelta=((world.nativeMouseWheelDelta|0)+(wParam>>16))|0;break;
    case 783:{call('nativeApplicationDiagnostic',0x63ad98);const dc=call('getDC',shell().field540);call('selectPalette',dc,global('global6626a8'),0);call('realizePalette',dc);call('releaseDC',shell().field540,dc);return 1;}
    case 785:{const thread=call('getWindowThreadProcessId',wParam,0),same=app.field18===thread;shell().flag755=same?1:0;const area=global('global668e30');if(!nil(area))area.flag11=1;break;}
    case 2142:call('nativeApplicationDiagnostic',4,0x63adbc);return 0;
    case 2143:if((wParam>>>0)===0x84a50000){yield* resolveNativeTaskResultTask(world.nativeApplicationMessage41c010Task!==undefined?invokeTask(0x41c010,lParam):world.nativeApplicationMessage41c010===undefined?createNativeDirectoryChangeMessages(world).dispatchTask(lParam):invoke(0x41c010,lParam));return 0;}break;
    case 2144:if((wParam>>>0)===0x84a50000){if(call('isIconic',shell().field540))call('showWindow',shell().field540,9);else call('setForegroundWindow',shell().field540);return 0;}break;
    case 2145:if((wParam>>>0)===0x84a50000){const a=global('global6597f0');if(!nil(a)){call('setEvent',a.field0);a.flag14=0;}const b=global('global6597f4');if(!nil(b))invoke(0x4042d0,b,0);return 0;}break;
    case 2146:
     if((wParam>>>0)!==0x84a50000)break;
     if(lParam===1){options().flag168=0;if(global('global6696c4')===52){world.global6696c4=0;return 0;}yield* resolveNativeTaskResultTask(invokeTask(0x401b40,47,0x159c,0x159d,heap.bytes(options(),0x16b),0,0,0,0));return 0;}
     if(lParam===2||lParam===3){options()[lParam===2?'flag169':'flag16a']=0;yield* resolveNativeTaskResultTask(invokeTask(0x401b40,lParam===2?69:68,0x1588,0x15b2,heap.bytes(options(),lParam===2?0x174:0x173),0,0,0,0));return 0;}break;
    case 2147:if((wParam>>>0)===0x84a50000){yield* resolveNativeTaskResultTask(world.nativeApplicationMessage4129f0Task!==undefined?invokeTask(0x4129f0,lParam):world.nativeApplicationMessage4129f0===undefined?createNativeBirthCommand(world).runTask(lParam):invoke(0x4129f0,lParam));return 0;}break;
    case 2148:if((wParam>>>0)===0x84a50000){yield* resolveNativeTaskResultTask(world.nativeApplicationMessage411770Task!==undefined?invokeTask(0x411770,lParam):world.nativeApplicationMessage411770===undefined?createNativeIndependenceCommand(world).runTask(lParam):invoke(0x411770,lParam));return 0;}break;
    case 2149:if((wParam>>>0)===0x84a50000){yield* resolveNativeTaskResultTask(world.nativeApplicationMessage40a750Task!==undefined?invokeTask(0x40a750,lParam):world.nativeApplicationMessage40a750===undefined?createNativeHappyPetCertificateCommand(world).runTask(lParam):invoke(0x40a750,lParam));return 0;}break;
    case 2150:invoke(0x41b170);return 0;
    case 2151:invoke(0x41b1d0);return 0;
   }
   return def();
  }
  try{const value=yield* body();heap.releaseStackStorage(stack);return value;}catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(stack);throw error;}
 }
 function dispatch(...args){const result=runNativeTask(dispatchTask(...args));if(!isNativeTaskContinuation(result))return result;
  try{if(call('queueNativeApplicationTask',result)===false)throw Error('Native Application message continuation requires exclusive task ownership.');}catch(error){failNativeTaskContinuation(result,error);}return 0;
 }
 return{dispatch,dispatchTask,hostServices:{dispatchNativeApplicationMessage403590:dispatch,dispatchNativeApplicationMessage403590Task:dispatchTask}};
}
