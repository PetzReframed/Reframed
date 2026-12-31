import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeApplicationStorage} from '../../web/petz/native-application-construction.js';
import {createNativeApplicationMenuCommand} from '../../web/petz/native-application-menu-command.js';
import {createNativeShellStorage} from '../../web/petz/native-shell-construction.js';
import {createNativeOberonPickArea} from '../../web/petz/native-oberon-pick-area.js';
import {NATIVE_GOTO_SCENE_LIST_DIALOG} from '../../web/petz/native-goto-scene-list.js';
import {claimNativeTaskContinuation} from '../../web/petz/native-runtime-continuation.js';
test('only the restored room set dispatches the two closet destination commands',()=>{
 const f=fixture(),asked=[];
 f.world.requestNativeOberonArea4ceb10=(_manager,name)=>asked.push(String.fromCharCode(...name.subarray(0,name.indexOf(0))));
 for(const command of [11001,11002])assert.equal(f.api.dispatch(f.app,null,command,0),0);
 f.world.restoredRoomSet={};
 for(const command of [11001,11002])assert.equal(f.api.dispatch(f.app,null,command,0),1);
 assert.deepEqual(asked,['Clothes Closet','Toy Closet']);
});
function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),app=createNativeApplicationStorage(heap.registerStaticStorage(new Uint8Array(0x48))),target={},world={getNativeApplicationCommandStackBytes:n=>new Uint8Array(n).fill(0xa5),getShlGlobals:()=>({field540:target})};return{heap,app,target,world,api:createNativeApplicationMenuCommand(world)};}

test('all More Scenes commands suspend the installed Go To service and resume the same command frame',()=>{
 for(const installed of[false,true])for(const command of[0x2cea,0x2ede,0x36ae]){
  const f=fixture(),queued=[],shell={field540:f.target,field518:{exe:true},field550:0},globals={field34:3};
  Object.assign(f.world,{getShlGlobals:()=>shell,getNativeApplicationGlobals:()=>globals,queueNativeApplicationTask:t=>queued.push(t),global6587ec:1,global6587ed:1});
  if(installed)Object.assign(f.world,createNativeOberonPickArea(f.world).hostServices);
  assert.equal(f.api.dispatch(f.app,null,command,0),1);assert.equal(queued.length,1);assert.equal(f.heap.stackDiagnostics().frames,1);
  const task=claimNativeTaskContinuation(queued[0]);assert.deepEqual(task.next().value,{kind:'dialog',module:shell.field518,id:215,parent:f.target,procedure:NATIVE_GOTO_SCENE_LIST_DIALOG,param:command});
  assert.equal(shell.field550,1);assert.equal(globals.field34,4);assert.equal(f.world.global6587ec,0);assert.equal(f.world.global6587ed,0);
  // A second command while the dialog owns the modal guard must not open it again.
  assert.equal(f.api.dispatch(f.app,null,command,0),1);assert.equal(queued.length,1);assert.equal(f.heap.stackDiagnostics().frames,1);
  assert.deepEqual(task.next(0),{value:1,done:true});assert.equal(shell.field550,0);assert.equal(f.heap.stackDiagnostics().frames,0);
 }
});
test('More Scenes preserves injected synchronous selectors and resumes task-capable selectors once',()=>{
 for(const taskCapable of[false,true]){
  const f=fixture(),menu={},queued=[],seen=[];f.world.global658868=menu;f.world.queueNativeApplicationTask=t=>queued.push(t);
  f.world.setNativeAreaByMenuText409900=(m,id)=>{seen.push([m,id]);return taskCapable?(function*(){yield{kind:'test-dialog'};return 7;})():7;};
  assert.equal(f.api.dispatch(f.app,null,0x2cea,0),1);assert.deepEqual(seen,[[menu,0x2cea]]);
  if(taskCapable){assert.equal(f.heap.stackDiagnostics().frames,1);const task=claimNativeTaskContinuation(queued[0]);assert.deepEqual(task.next().value,{kind:'test-dialog'});assert.deepEqual(task.next(0),{value:1,done:true});}
  else assert.equal(queued.length,0);
  assert.equal(f.heap.stackDiagnostics().frames,0);assert.equal(seen.length,1);
 }
});
test('More Scenes failure unwinds native command storage without inventing dialog return cleanup',()=>{
 for(const native of[false,true]){
  const f=fixture(),queued=[],shell={field540:f.target,field518:{exe:true},field550:0},globals={field34:0};
  Object.assign(f.world,{getShlGlobals:()=>shell,getNativeApplicationGlobals:()=>globals,queueNativeApplicationTask:t=>queued.push(t)});
  f.api.dispatch(f.app,null,0x2ede,0);const task=claimNativeTaskContinuation(queued[0]);task.next();
  const error=Object.assign(Error('dialog failure'),native?{nativeCode:7}:{});assert.throws(()=>task.throw(error),e=>e===error);
  assert.equal(f.heap.stackDiagnostics().frames,native?0:1);assert.equal(shell.field550,1);
 }
});
test('Exit posts close to live Shell HWND, ignores command sender and failed PostMessage result',()=>{const f=fixture(),seen=[];f.world.postMessageA=(...args)=>{seen.push(args);assert.equal(f.heap.stackDiagnostics().frames,1);return 0;};assert.equal(f.api.dispatch(f.app,{sender:true},0x4e23,99),1);assert.deepEqual(seen,[[f.target,16,0,0]]);assert.equal(f.heap.stackDiagnostics().frames,0);});
test('Exit resolves PostMessage import after Shell getter and captures target before callback',()=>{const f=fixture(),target={new:true};f.world.postMessageA=()=>assert.fail('old import');f.world.getShlGlobals=()=>{f.world.postMessageA=(h)=>{assert.equal(h,target);f.world.getShlGlobals=()=>assert.fail('extra Shell read');};return{field540:target};};assert.equal(f.api.dispatch(f.app,null,0x4e23,0),1);});

import {customToyPaint,toyPaintPreview} from '../../web/petz/native-toy-color-menu.js';
test('a full RGB paint choice is consumed once by its own target through a classic command',()=>{
 const f=fixture(),actor={execution:{field0:{}}},shell={field510:actor},seen=[];
 f.world.getShlGlobals=()=>shell;
 const palette=f.world.global662cd8=new Uint8Array(1024);palette.set([48,32,16],189*4);
 f.world.invokeNativeApplicationPaintColorVirtual=(a,t,slot,color)=>seen.push(color);
 const rgb=[17,33,49];
 assert.deepEqual(toyPaintPreview(f.world,rgb),[16,32,48]);
 const id=customToyPaint(f.world,rgb);assert.equal(id,117);
 f.api.dispatch(f.app,null,id,0);assert.equal(shell.field510,null);
 shell.field510=actor;f.api.dispatch(f.app,null,id,0);
 assert.deepEqual(seen,[0x1112131,17]);
});

test('Paint menu maps all eighteen commands to captured Can SetColor and clears the freshly read Shell target',()=>{
 for(let color=0;color<18;color++){
  const f=fixture(),table={},actor={execution:{field0:table}},first={field510:actor},second={field510:{replacement:true}},seen=[];let reads=0;
  f.world.getShlGlobals=()=>++reads===1?first:second;
  f.world.invokeNativeApplicationPaintColorVirtual=(a,t,slot,value)=>{assert.equal(f.heap.stackDiagnostics().frames,1);seen.push([a,t,slot,value]);actor.execution.field0={changed:true};};
  assert.equal(f.api.dispatch(f.app,null,100+color,0),1);assert.deepEqual(seen,[[actor,table,0x2f0,color]]);assert.equal(reads,2);assert.equal(second.field510,null);assert.equal(first.field510,actor);assert.equal(f.heap.stackDiagnostics().frames,0);
 }
 for(const id of[99,118]){const f=fixture();f.world.getShlGlobals=()=>assert.fail('out-of-range paint command');assert.equal(f.api.dispatch(f.app,null,id,0),0);assert.equal(f.heap.stackDiagnostics().frames,0);}
});
test('failed Paint selection retains pending Can and native failures release the command frame',()=>{
 for(const native of[false,true]){const f=fixture(),actor={execution:{field0:{}}},shell={field510:actor},error=Object.assign(Error('color'),native?{nativeCode:7}:{});let reads=0;
  f.world.getShlGlobals=()=>{reads++;return shell;};f.world.invokeNativeApplicationPaintColorVirtual=()=>{throw error;};assert.throws(()=>f.api.dispatch(f.app,null,100,0),e=>e===error);assert.equal(shell.field510,actor);assert.equal(reads,1);assert.equal(f.heap.stackDiagnostics().frames,native?0:1);
 }
});

test('Paint selection target survives actual Shell pointer storage and clears its native pointer word',()=>{
 const f=fixture(),shell=createNativeShellStorage(f.heap.registerStaticStorage(new Uint8Array(0x764))),actor=f.heap.registerStaticStorage(new Uint8Array(8)),table={root:true};actor.execution={field0:table};shell.field510=actor;
 assert.equal(f.heap.readPointer(shell,0x510),actor);assert.equal(new DataView(f.heap.bytes(shell).buffer).getUint32(0x510,true),f.heap.token(actor));
 f.world.getShlGlobals=()=>shell;f.world.invokeNativeApplicationPaintColorVirtual=(a,t,slot,color)=>{assert.equal(a,actor);assert.equal(t,table);assert.equal(slot,0x2f0);assert.equal(color,13);};
 assert.equal(f.api.dispatch(f.app,null,113,0),1);assert.equal(shell.field510,null);assert.equal(f.heap.readPointer(shell,0x510),null);assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('File > Import From > Petz 4... (port command 61101) runs ImportAnyPetz like Petz 3..., not the unhandled return 0',()=>{
 const f=fixture();assert.throws(()=>f.api.dispatch(f.app,null,61101,0),/Native Import From requires/);
});
test('File > Import From > Dogz 1.0... and Catz 1.0... (0x4e44/0x4e45) run ImportAnyPetz types 0 and 1, not the unrecovered command error',()=>{
 for(const id of[0x4e44,0x4e45]){const f=fixture();assert.throws(()=>f.api.dispatch(f.app,null,id,0),/Native Import From requires/);}
});
test('native failures retire automatic storage and host failures remain explicit; the shell launch commands run native-shell-launch-commands.js',()=>{for(const native of[true,false]){const f=fixture(),error=Object.assign(Error('post'),native?{nativeCode:9}:{});f.world.postMessageA=()=>{throw error;};assert.throws(()=>f.api.dispatch(f.app,null,0x4e23,0),e=>e===error);assert.equal(f.heap.stackDiagnostics().frames,native?0:1);}for(const id of[0x4e21,0x2b0c,0x2b0e,0x4e4c,0x4e4f,0x4e50]){const f=fixture();assert.throws(()=>f.api.dispatch(f.app,null,id,0),/Native shell launch commands require/);}});
test('Help arms: Help runs DoHelpThing(0); How To Order and Startup Screens run the Intro sequence; About and About Area queue their dialogs',async()=>{
 const {claimNativeTaskContinuation}=await import('../../web/petz/native-runtime-continuation.js');
 const {NATIVE_ABOUT_DIALOG,NATIVE_ABOUT_AREA_DIALOG}=await import('../../web/petz/native-about-dialogs.js');
 const {NATIVE_INTRO_DIALOG}=await import('../../web/petz/native-application-intro-sequence.js');
 const f=fixture(),help=[],queued=[],shell={field540:f.target,field518:{exe:true},field550:0},dlg={field34:0,field5c:{intro:true}};
 Object.assign(f.world,{getShlGlobals:()=>shell,getNativeApplicationGlobals:()=>dlg,getNativeRuntimeMemory:()=>f.heap,invokeNativeIntroHelp40a080:quit=>help.push(quit),queueNativeApplicationTask:task=>queued.push(task)});
 assert.equal(f.api.dispatch(f.app,null,0x4e34,0),1);assert.deepEqual(help,[0]);
 for(const [command,procedure,id] of [[0x4e38,NATIVE_ABOUT_DIALOG,0x81],[0x4e39,NATIVE_ABOUT_AREA_DIALOG,0xbe]]){
  assert.equal(f.api.dispatch(f.app,null,command,0),1);const task=claimNativeTaskContinuation(queued.pop());
  assert.deepEqual(task.next().value,{kind:'dialog',module:shell.field518,id,parent:f.target,procedure,param:0});assert.equal(shell.field550,1);
  assert.equal(task.next(0).done,true);assert.equal(shell.field550,0);assert.equal(f.heap.stackDiagnostics().frames,0);
 }
 // DoIntroExitDialogs(3 or 2, true, false), with Intro Retail.dll's strings and dialogs: string 1004 names the order
 // page and 1013 the Startup Screens list of both species. The port leaves the gift page 2007 out of that list
 // (native-application-intro-sequence.js); the order page stays, as no deployment key hides it here.
 const strings={1000:'(c) 2002 Ubi Soft Entertainment, Inc.',1004:'2000',1013:'2006 2007 2000'},templates=new Set([2000,2006,2007]);
 Object.assign(f.world,{getNativeApplicationIntroStackBytes:n=>new Uint8Array(n),loadStringA:(m,id,out)=>{const s=strings[id];if(!s){out[0]=0;return 0;}for(let i=0;i<s.length;i++)out[i]=s.charCodeAt(i);out[s.length]=0;return s.length;},
  sscanf:(input,format,...outputs)=>{const values=String.fromCharCode(...input.subarray(0,input.indexOf(0))).split(' ').map(Number);values.forEach((v,i)=>new DataView(outputs[i].buffer,outputs[i].byteOffset,4).setInt32(0,v,true));return values.length;},
  setCursor:()=>null,loadCursorA:()=>null,findResourceA:(_module,id)=>templates.has(id)?{id}:null});
 shell.field278=2;
 // [template, flags] of each page asked for: flag 2 the first page, 8 the order page, 1 no next page.
 for(const [command,pages] of [[0x4e35,[[2000,10]]],[0x4e36,[[2006,2],[2000,8]]]]){
  assert.equal(f.api.dispatch(f.app,null,command,0),1);const task=claimNativeTaskContinuation(queued.pop()),asked=[];let step=task.next();
  // Next on every page. After the last one 419980 asks for the list's next cell, -1 (template 0xffff): no module has
  // it, so DialogBoxParamA answers -1, as the browser's dialog platform does, and the sequence ends.
  while(!step.done&&asked.length<6){assert.equal(step.value.kind,'dialog');assert.equal(step.value.procedure,NATIVE_INTRO_DIALOG);asked.push([step.value.id,step.value.param]);step=task.next(templates.has(step.value.id)?10001:-1);}
  assert.deepEqual(asked,[...pages,[0xffff,1]]);assert.deepEqual(step,{value:1,done:true});
  assert.equal(f.world.global658988,1);assert.equal(f.world.global658df8,0);assert.equal(shell.field550,0);assert.equal(f.heap.stackDiagnostics().frames,0);
 }
});

test('Cleanup suspends before changing the room, defaults to Cancel, and only OK runs it once',()=>{
 for(const answer of [2,0,7,1]){
  const f=fixture(),queued=[];let cleaned=0;
  f.world.queueNativeApplicationTask=task=>queued.push(task);
  f.world.nativeApplicationCleanup4e2e=()=>{assert.equal(f.heap.stackDiagnostics().frames,1);cleaned++;};
  assert.equal(f.api.dispatch(f.app,null,0x4e2e,0),1);assert.equal(cleaned,0);assert.equal(queued.length,1);assert.equal(f.heap.stackDiagnostics().frames,1);
  const task=claimNativeTaskContinuation(queued[0]),intent=task.next().value;
  assert.equal(intent.kind,'message-box');assert.equal(intent.flags,0x121);assert.equal(cleaned,0);
  assert.deepEqual(task.next(answer),{value:1,done:true});assert.equal(cleaned,answer===1?1:0);assert.equal(f.heap.stackDiagnostics().frames,0);
  assert.throws(()=>task.next(1),/pending task before resumption/);assert.equal(cleaned,answer===1?1:0);
 }
});

test('Cleanup confirmation native failure unwinds its frame without cleaning the room',()=>{
 const f=fixture(),queued=[];let cleaned=0;f.world.queueNativeApplicationTask=task=>queued.push(task);f.world.nativeApplicationCleanup4e2e=()=>cleaned++;
 f.api.dispatch(f.app,null,0x4e2e,0);const task=claimNativeTaskContinuation(queued[0]);task.next();
 const error=Object.assign(Error('confirmation failed'),{nativeCode:7});assert.throws(()=>task.throw(error),e=>e===error);
 assert.equal(cleaned,0);assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('Cleanup failures after OK preserve the native versus host error storage boundary',()=>{
 for(const native of [true,false]){
  const f=fixture(),queued=[],error=Object.assign(Error('cleanup failed'),native?{nativeCode:7}:{});let cleaned=0;
  f.world.queueNativeApplicationTask=task=>queued.push(task);f.world.nativeApplicationCleanup4e2e=()=>{cleaned++;throw error;};
  f.api.dispatch(f.app,null,0x4e2e,0);const task=claimNativeTaskContinuation(queued[0]);task.next();assert.equal(cleaned,0);
  assert.throws(()=>task.next(1),e=>e===error);assert.equal(cleaned,1);assert.equal(f.heap.stackDiagnostics().frames,native?0:1);
 }
});

test('Cleanup confirmation seeds checkboxes from saved options and persists changes only on OK',()=>{
 let stored={keepWalls:true,keepLedges:false};const writes=[],cleaned=[];
 const f=fixture(),queued=[];
 Object.assign(f.world,{queueNativeApplicationTask:task=>queued.push(task),readNativeCleanupOptions:()=>stored,writeNativeCleanupOptions:next=>{writes.push(next);stored=next;},nativeApplicationCleanup4e2e:opts=>cleaned.push(opts)});
 assert.equal(f.api.dispatch(f.app,null,0x4e2e,0),1);
 let task=claimNativeTaskContinuation(queued.shift()),intent=task.next().value;
 assert.equal(intent.owner,'cleanup');
 assert.deepEqual(intent.checks,[{id:'keepWalls',labelKey:'cleanup.keepWalls',checked:true},{id:'keepLedges',labelKey:'cleanup.keepLedges',checked:false}]);
 assert.deepEqual(task.next(2),{value:1,done:true});
 assert.deepEqual(writes,[]);assert.deepEqual(cleaned,[]);
 assert.equal(f.api.dispatch(f.app,null,0x4e2e,0),1);
 task=claimNativeTaskContinuation(queued.shift());task.next();
 assert.deepEqual(task.next({result:1,checks:{keepWalls:false,keepLedges:true}}),{value:1,done:true});
 assert.deepEqual(writes,[{keepWalls:false,keepLedges:true}]);
 assert.deepEqual(cleaned,[{keepWalls:false,keepLedges:true}]);
 assert.equal(f.heap.stackDiagnostics().frames,0);
});
