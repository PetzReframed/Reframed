import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeOberonPickArea,NATIVE_DESKTOP_COMMAND} from './native-oberon-pick-area.js';
import {createNativeOberonInitialization} from './native-oberon-initialization.js';
import {runNativeTask,isNativeTaskContinuation,failNativeTaskContinuation,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {createNativeGeneralOptions} from './native-general-options.js';
import {createNativeScreenSaverOptions} from './native-screen-saver-options.js';
import {desktopScreenSaverAction} from './desktop-screen-saver.js';
import {activeRoomPetz} from './native-active-room-pets.js';
import {createNativeActorRemoval} from './native-actor-removal.js';
import {createNativeCaseCleanup,normalizeNativeCleanupOptions} from './native-case-cleanup.js';
import {createNativeAboutDialogs} from './native-about-dialogs.js';
import {createNativeApplicationHelp} from './native-application-help.js';
import {createNativeApplicationIntroSequence} from './native-application-intro-sequence.js';
import {createNativeToyUpdateVirtuals} from './native-toy-update-virtuals.js';
import {createNativeCoalBag,isNativeCoalBagTable} from './native-coal-bag.js';
import {NATIVE_TOY_COLOR_COUNT,takeToyPaint} from './native-toy-color-menu.js';
import {createNativeImportAnyPetz,NATIVE_IMPORT_PETZ_4_COMMAND} from './native-import-any-petz.js';
import {createNativeImportSkin} from './native-import-skin.js';
import {createNativeShellLaunchCommands} from './native-shell-launch-commands.js';
import {createNativePetzProfile} from './native-petz-profile.js';
import {NATIVE_PLAYPEN_NAME,NATIVE_PLAYPEN_COMMAND} from './native-playpen-area-tables.js';
//4046b0 entry, Exit arms 4049ae..4049d8 (0x4e23 and Go To 0x2b0d), the Go To
//row range 0x2b5c..13999 (WinMenu::SetAreaByMenuText 409900) and the fixed
//Go To rows that queue a named scene through 4ceb10. Options > General Options
//(0x4e2a, DoGeneralDialog 40a890) and Screen Saver Options (0x4e2c, 4b2df0)
//run as native tasks: their DialogBoxParamA/MessageBox intents suspend this
//WM_COMMAND like the shell timer's commands, and the arm returns 1 afterwards.
//Help > Help... (0x4e34) runs DoHelpThing; How To Order and Startup Screens
//(0x4e35/0x4e36) run the Intro sequence; About and About Area yield their dialogs.
//File > Import From > Petz II... and Petz 3... (0x4e46/0x4e47, 404b4b/404c05)
//run ImportAnyPetz 4c4ed0 (native-import-any-petz.js), as do Dogz 1.0 and Catz 1.0
//(0x4e44/0x4e45: types 0 and 1 without the monitor, wait dialog or rescan).
//Port addition: File > Import From > Petz 4... (61101) runs the Petz 3 arm.
//Activate Screen Saver Now (0x4e21), Petz Publisher (0x4e4c/0x2b0e), Web Fun Pack
//(0x4e4f) and Go To www.petz.com (0x4e50/0x2b0c) run native-shell-launch-commands.js.
//Ids outside every arm return 0 as in the original.
const AREAS=Object.freeze({11000:'Adoption Center',0x2afb:'Editor',0x2b01:'Beach',0x2b02:'Back Yard',0x2b03:'Kitchen',0x2b04:'Family Room',0x2b05:'Wild West',0x2b06:'Arabia',0x2b07:'South Seas',0x2b08:'Snow Scene',0x2b09:'Circus',0x2b0b:'Fullscreen',
 [NATIVE_PLAYPEN_COMMAND]:NATIVE_PLAYPEN_NAME}); //port addition: Go To > Playpen (Petz 4's arm 4065f0 is SetArea("Playpen"))
const SHELL_LAUNCH=new Set([0x4e21,0x2b0c,0x2b0e,0x4e4c,0x4e4f,0x4e50]);
export function createNativeApplicationMenuCommand(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native application commands require ${name}.`);const value=world[name](...args);if(value?.then)throw Error(`Native application commands require synchronous ${name}.`);return value;};
 const use=(n,f,...a)=>world[n]===undefined?f(...a):call(n,...a);
 function* body(command){
  if(world.requestDesktopScreenSaver){
   const action=desktopScreenSaverAction(command);
   if(action){call('requestDesktopScreenSaver',action);return 1;}
  }
  if(command>27999&&command<29000){yield* createNativePetzProfile(world).runTask(command-28000);return 1;} //4046cd..4046ff: DoPetProfileDialog 415650, roster index (not a pet ID).
  if(command>0x2b5b&&command<14000){yield* resolveNativeTaskResultTask(use('setNativeAreaByMenuText409900',(menu,id)=>createNativeOberonPickArea(world).select(menu,id),world.global658868,command));return 1;}
  if(command>=100&&command<100+NATIVE_TOY_COLOR_COUNT){ //404733..40477a, extended palette shared by Paint Can and Coal Bag.
   const actor=call('getShlGlobals').field510,table=actor.execution.field0,color=takeToyPaint(actor,command);
   if(isNativeCoalBagTable(table))createNativeCoalBag(world).setColor(actor,color);
   else use('invokeNativeApplicationPaintColorVirtual',(a,t,slot,color)=>createNativeToyUpdateVirtuals(world)(a,t,slot,color),actor,table,0x2f0,color);
   call('getShlGlobals').field510=null;return 1;
  }
  if(command===0x4e23||command===0x2b0d){call('postMessageA',call('getShlGlobals').field540,0x10,0,0);return 1;}
  if(command===NATIVE_DESKTOP_COMMAND&&world.desktopSceneAvailable!==true)return 1;
  const area=world.restoredRoomSet&&command===11001?'Clothes Closet':world.restoredRoomSet&&command===11002?'Toy Closet':AREAS[command];
  if(area!==undefined){use('requestNativeOberonArea4ceb10',(m,n)=>createNativeOberonInitialization(world).request(m,n),world.global66a810,Uint8Array.from([...area].map(c=>c.charCodeAt(0)).concat(0)));return 1;}
  if(command===0x4e2a){yield* createNativeGeneralOptions(world).open();return 1;}
  if(command===0x4e2c){yield* createNativeScreenSaverOptions(world).open();return 1;}
  if(command===0x4e34){use('invokeNativeIntroHelp40a080',quit=>createNativeApplicationHelp(world,call('getNativeRuntimeMemory')).run(quit),0);return 1;} //404d23: DoHelpThing(0) 40a080
  if(command===0x4e35||command===0x4e36){yield* createNativeApplicationIntroSequence(world,call('getNativeRuntimeMemory')).task(command===0x4e35?3:2,1,0);return 1;} //404d42/404d65: DoIntroExitDialogs(3 or 2, true, false) 419980
  if(command===0x4e38){yield* createNativeAboutDialogs(world).about();return 1;} //404d88: DoAboutDialog 40bef0
  if(command===0x4e39){yield* createNativeAboutDialogs(world).aboutArea();return 1;} //404da2: 40c350
  if(command>=0x4e44&&command<=0x4e47||command===NATIVE_IMPORT_PETZ_4_COMMAND)return yield* createNativeImportAnyPetz(world).command(command); //the Dogz 1.0/Catz 1.0 arms, 404b4b/404c05 and the port's Petz 4 row, all return 1
  if(command===61212){
   const removal=createNativeActorRemoval(world);
   for(const pet of activeRoomPetz(world))if(!pet.execution.flag1c8)removal.invoke(pet,pet.execution.field0,0x6c,1);
   return 1;
  }
  if(command===0x4e2e||world.restoredRoomSet&&(command===20045||command===20046)){
   // Browser confirmation precedes every effect of the original 404a2d..404aec arm.
   const ansi=text=>Uint8Array.from(text+'\0',c=>c.charCodeAt(0));
   const prompt=command===20045?'Put away the loose toys in this room?':command===20046?'Put away the clothing in this room?':'Clean up this room? Toys and clothing will be put away.';
   const saved=command===0x4e2e?normalizeNativeCleanupOptions(world.readNativeCleanupOptions?.()):null;
   const checks=saved?Object.freeze([Object.freeze({id:'keepWalls',labelKey:'cleanup.keepWalls',checked:saved.keepWalls}),Object.freeze({id:'keepLedges',labelKey:'cleanup.keepLedges',checked:saved.keepLedges})]):undefined;
   const answer=yield Object.freeze({kind:'message-box',...(command===0x4e2e?{owner:'cleanup',checks}:{}),parent:call('getShlGlobals').field540,title:ansi('Cleanup'),message:ansi(prompt),flags:0x121});
   if(answer===1||answer?.result===1){
    if(command===0x4e2e){
     const options=answer?.checks?normalizeNativeCleanupOptions(answer.checks):saved;
     if(answer?.checks)world.writeNativeCleanupOptions?.(options);
     use('nativeApplicationCleanup4e2e',opts=>createNativeCaseCleanup(world).command(opts),options);
    }else{const toys=command===20045,closet=world.restoredClosets?.get(toys?'Toy Closet':'Clothes Closet');if(closet)createNativeCaseCleanup(world).nukeClot(closet,toys);}
   }
   return 1;
  }
  if(command===0x4e92){yield* createNativeImportSkin(world).open();return 1;} //404aef: DoImportSkin 40a2a0
  if(SHELL_LAUNCH.has(command))return yield* createNativeShellLaunchCommands(world).command(command); //4b2c80, 404ef0, 4050b0, GoToWeb(0x1eaf) 405950; all return 1
  return 0;
 }
 function* task(heap,stack,command){
  try{const handled=yield* body(command);heap.releaseStackStorage(stack);return handled;}
  catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(stack);throw error;}
 }
 function dispatch(app,hwnd,command,lParam){
  const heap=nativeRuntimeMemoryFor(app);if(!heap)throw Error('Native application commands require shared Application storage.');
  const bytes=call('getNativeApplicationCommandStackBytes',0x58);if(!(bytes instanceof Uint8Array)||bytes.length!==0x58)throw Error('Native application commands require actual 0x58-byte stack storage.');
  const stack=heap.registerStackStorage(bytes),result=runNativeTask(task(heap,stack,command));
  if(!isNativeTaskContinuation(result))return result;
  try{call('queueNativeApplicationTask',result);}catch(error){failNativeTaskContinuation(result,error);}
  return 1;
 }
 return{dispatch,hostServices:{nativeApplicationMessage4046b0:dispatch}};
}
