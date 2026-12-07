import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeIntroDialog,initializeNativeIntroDialogGlobals,formatNativeIntroText} from '../../web/petz/native-intro-dialog.js';
import {createNativeApplicationSplashCrt} from '../../web/petz/native-application-splash-crt.js';
import {NATIVE_HELP_UNAVAILABLE_DIALOG} from '../../web/petz/native-application-help.js';
const ansi=s=>Uint8Array.from(s+'\0',c=>c.charCodeAt(0));
function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),events=[],options={field5c:{module:true},field34:0},shell={field278:0,field29c:0,field2a0:0,field2a4:800,field2a8:600,field540:{main:true}},world={loadStringA:()=>assert.fail("unexpected string load"),getShlGlobals:()=>shell,getNativeApplicationGlobals:()=>options,getNativeIntroDialogStackBytes:n=>new Uint8Array(n).fill(0xa5),getNativeIntroDialogCloseStackBytes:n=>new Uint8Array(n).fill(0xa5),loadCursorA:()=>({cursor:true}),setCursor:c=>events.push('cursor'),getWindowRect:(h,r)=>Object.assign(r,{field0:10,field4:20,field8:210,fieldc:120}),offsetRect:(r,x,y)=>{r.field0+=x;r.field4+=y;r.field8+=x;r.fieldc+=y;},moveWindow:(...a)=>events.push(['move',...a]),getDlgItem:(h,id)=>id,enableWindow:(...a)=>events.push(['enable',...a]),sendDlgItemMessageA:(...a)=>events.push(['itemmsg',...a]),sendMessageA:(...a)=>events.push(['msg',...a]),setFocus:id=>events.push(['focus',id]),screenToClient:(h,p)=>{p.field0-=3;p.field4-=4;},invalidateRect:(h,r,erase)=>events.push(['invalidate',r.field0,r.field4,r.field8,r.fieldc,erase]),endDialog:(h,result)=>events.push(['end',h,result]),...createNativeApplicationSplashCrt().hostServices};initializeNativeIntroDialogGlobals(world,heap);return{heap,events,options,shell,world,api:createNativeIntroDialog(world,heap)};}
test('INIT centers original rectangle and applies disabled/default/focus controls with exact messages',()=>{const f=fixture();f.world.global658df8=1;assert.equal(f.api.procedure('dialog',0x110,0,3),0);assert.deepEqual(f.events,['cursor',['move','dialog',300,250,200,100,0],['enable',10000,0],['enable',10002,0],['enable',10001,0],['itemmsg','dialog',10001,0xf4,0,1],['msg','dialog',0x401,10002,0],['itemmsg','dialog',10002,0xf4,1,1],['focus',10002]]);assert.equal(f.heap.stackDiagnostics().frames,0);});

test('Intro centers in the browser work area when the startup shell still has its original dimensions',()=>{
 const f=fixture();
 f.world.getNativeIntroWorkArea=()=>({left:0,top:26,right:1916,bottom:1104});
 f.api.procedure('dialog',0x110,0,0);
 assert.deepEqual(f.events.find(e=>e[0]==='move'),['move','dialog',858,515,200,100,0]);
 assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('close maps both corners and invalidates main client before preserving full command result in EndDialog',()=>{const f=fixture();assert.equal(f.api.procedure('dialog',0x111,0x10002,0),0);assert.deepEqual(f.events,[['invalidate',7,16,207,116,0],['end','dialog',0x10002]]);assert.equal(f.heap.stackDiagnostics().frames,0);assert.equal(f.options.field34,0);});
test('INIT captures LoadString function while reloading module and exact cancel label comparison',()=>{const f=fixture(),seen=[],module2={};f.world.global658988=1;f.world.loadStringA=(m,id,out)=>{seen.push([m,id]);out.set(ansi(id===1001?'Cancel':'Next'));if(id===1001){f.options.field5c=module2;f.world.loadStringA=()=>assert.fail('captured LoadString lost');}return 1;};f.world.getDlgItemTextA=(h,id,out)=>{out.set(ansi('Cancel'));return 6;};f.world.setDlgItemTextA=(h,id,out)=>seen.push([id,String.fromCharCode(...out.subarray(0,out.indexOf(0)))]);const first=f.options.field5c;assert.equal(f.api.procedure('dialog',0x110,0,0),1);assert.deepEqual(seen,[[first,1001],[module2,1002],[10002,'Next']]);});
test('nested dialog retains native frame across asynchronous result and uses captured modal for resource alias fallback',async()=>{const f=fixture();let finish;const calls=[];f.world.dialogBoxParamA=(...a)=>{calls.push(a);if(calls.length===1)return new Promise(resolve=>{finish=resolve;});return Promise.resolve(2);};f.world.loadStringA=(m,id,out)=>{assert.equal(id,70000);out.set(ansi('196609'));return 6;};const promise=f.api.procedureAsync('parent',0x111,70000,0);assert.equal(f.heap.stackDiagnostics().frames,1);assert.equal(f.options.field34,1);f.world.dialogBoxParamA=()=>assert.fail('captured modal lost');finish(-1);assert.equal(await promise,0);assert.deepEqual(calls.map(x=>[x[1],x[2],x[4]]),[[4464,'parent',10],[1,'parent',10]]);assert.equal(f.options.field34,2);assert.equal(f.heap.stackDiagnostics().frames,0);});
test('native nested-modal rejection releases automatic storage while host rejection retains it',async()=>{for(const native of [true,false]){const f=fixture(),error=Object.assign(Error('modal'),native?{nativeCode:4}:{});f.world.dialogBoxParamA=()=>Promise.reject(error);await assert.rejects(f.api.procedureAsync('parent',0x111,800,0),e=>e===error);assert.equal(f.heap.stackDiagnostics().frames,native?0:1);assert.equal(f.options.field34,1);}});
test('original Intro formatting accepts literal labels, percent signs and absent-control empty format',()=>{const out=new Uint8Array(256).fill(0xa5);assert.equal(formatNativeIntroText(out,ansi(''),ansi('Dogz'),ansi('unused')),0);assert.equal(out[0],0);assert.equal(out[1],0xa5);assert.equal(formatNativeIntroText(out,ansi('%s ID: %s (100%%)'),ansi('Catz'),ansi('123')),19);assert.equal(String.fromCharCode(...out.subarray(0,out.indexOf(0))),'Catz ID: 123 (100%)');});
test('help child may suspend its actual command continuation without closing parent dialog',async()=>{const f=fixture();let finish;f.world.invokeNativeIntroHelp40a080=zero=>{assert.equal(zero,0);return new Promise(resolve=>{finish=resolve;});};const result=f.api.procedureAsync('parent',0x111,9,0);assert.equal(f.heap.stackDiagnostics().frames,1);finish();assert.equal(await result,0);assert.deepEqual(f.events,[]);assert.equal(f.heap.stackDiagnostics().frames,0);});
test('default Help command uses the recovered unavailable dialog in both drivers and retains both async frames',async()=>{
 for(const asynchronous of[false,true]){
  const f=fixture();f.shell.field30=null;f.shell.field550=0;f.shell.field518={shellModule:true};
  f.world.getNativeApplicationHelpStackBytes=n=>new Uint8Array(n);let finish;
  f.world.dialogBoxParamA=(module,id,parent,procedure,flags)=>{
   assert.deepEqual([module,id,parent,procedure,flags],[f.shell.field518,172,f.shell.field540,NATIVE_HELP_UNAVAILABLE_DIALOG,0x1ba7]);
   assert.equal(f.heap.stackDiagnostics().frames,2);assert.equal(f.shell.field550,1);
   return asynchronous?new Promise(resolve=>{finish=resolve;}):1;
  };
  const result=f.api[asynchronous?'procedureAsync':'procedure']('parent',0x111,9,0);
  if(asynchronous){assert.equal(f.heap.stackDiagnostics().frames,2);finish(1);assert.equal(await result,0);}else assert.equal(result,0);
  assert.equal(f.heap.stackDiagnostics().frames,0);assert.equal(f.shell.field550,0);assert.equal(f.options.field34,1);assert.deepEqual(f.events,[]);
 }
});
test('Product.ID loading uses species paths, trims delimiters, preserves error defaults and caches shared IDs',()=>{
 const text=b=>String.fromCharCode(...b.subarray(0,b.indexOf(0)));
 for(const mode of[0,1,2]){
  const f=fixture(),opened=[],closed=[],labels=[];f.shell.field278=mode;f.shell.field38=ansi('C:\\Petz');
  Object.assign(f.world,{
   loadStringA:(module,id,out,count)=>{assert.equal(id,1053);assert.equal(count,21);out.set(ansi('Unknown'));return 7;},
   fopen:(path,access)=>{assert.equal(access,'rt');opened.push(path);return{path,flagc:path.includes('Catz')?32:0};},
   fread:(out,size,count,file)=>{assert.equal(size,1);assert.equal(count,20);out.set(ansi(file.path.includes('Dogz')?'DOG-ID@ignored':'BAD-ID'));return 14;},
   fclose:file=>closed.push(file.path),
   getDlgItemTextA:(h,id,out)=>{assert.equal(id,mode===2?1501:1502);out.set(ansi('%s / %s'));return 7;},
   showWindow:(id,show)=>assert.deepEqual([id,show],[mode===2?1502:1501,0]),
   setDlgItemTextA:(h,id,out)=>labels.push(text(out))
  });
  assert.equal(f.api.procedure('dialog',0x110,0,8),1);
  const paths=(mode===0?['Catz']:mode===1?['Dogz']:['Dogz','Catz']).map(species=>'C:\\Petz\\Adoption Kit\\'+species+'\\Product.ID');
  assert.deepEqual(opened,paths);assert.deepEqual(closed,paths);
  assert.equal(text(f.world.global659778),mode===0?'Unknown':'DOG-ID');assert.equal(text(f.world.global659790),'Unknown');
  const expected=mode===0?'Catz / Unknown':mode===1?'Dogz / DOG-ID':'DOG-ID / Unknown';assert.deepEqual(labels,[expected]);
  f.world.fopen=()=>assert.fail('cached product identifiers must not reopen files');
  assert.equal(f.api.procedure('dialog',0x110,0,8),1);assert.deepEqual(labels,[expected,expected]);assert.equal(f.heap.stackDiagnostics().frames,0);
 }
});
