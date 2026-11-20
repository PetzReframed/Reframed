import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeShellStorage,createNativeShellOptionsStorage} from '../../web/petz/native-shell-construction.js';
import {initializeNativeApplicationRegistrationGlobals} from '../../web/petz/native-application-registration.js';
import {initializeNativeApplicationIntroGlobals,NATIVE_INTRO_DIALOG} from '../../web/petz/native-application-intro-sequence.js';
import {createNativeApplicationSplashCrt} from '../../web/petz/native-application-splash-crt.js';
import {createNativeApplicationHelp,NATIVE_HELP_UNAVAILABLE_DIALOG} from '../../web/petz/native-application-help.js';
const ansi=s=>Uint8Array.from(s+'\0',c=>c.charCodeAt(0)),text=b=>String.fromCharCode(...b.subarray(0,b.indexOf(0)));
function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),alloc=n=>heap.registerStaticStorage(new Uint8Array(n)),shell=createNativeShellStorage(alloc(0x764)),options=createNativeShellOptionsStorage(alloc(0x18c)),events=[],world={...createNativeApplicationSplashCrt().hostServices};
 initializeNativeApplicationRegistrationGlobals(world,heap);initializeNativeApplicationIntroGlobals(world,heap);
 shell.field30=1;shell.field278=2;shell.field540={window:true};shell.field518={module:true};shell.field38.set(ansi('C:\\Petz'));options.field5c={intro:true};
 Object.assign(world,{getShlGlobals:()=>shell,getNativeApplicationGlobals:()=>options,getNativeApplicationHelpStackBytes:n=>new Uint8Array(n),getNativeApplicationHelpDialogStackBytes:n=>new Uint8Array(n),getNativeApplicationIntroStackBytes:n=>new Uint8Array(n),loadNativeShellString441950:(m,id,b,n)=>{events.push(['label',m,id,n]);b.set(ansi(id===0x1ba7?'Help unavailable':'\\Help\\'+id+'.hlp'));},winHelpA:(h,p,command,data)=>{events.push(['help',h,text(p),command,data]);return command===3;},dialogBoxParamA:(...a)=>{events.push(['dialog',...a]);return 1;}});
 return{heap,shell,options,world,events,api:createNativeApplicationHelp(world,heap)};
}
test('active help loads each original species filename and falls back from finder9 to index3',()=>{
 for(const [species,id]of[[0,0x1eb1],[1,0x1eb0],[2,0x1eb2]]){const f=fixture();f.shell.field278=species;f.api.run(0);assert.deepEqual(f.events,[['label',f.shell.field518,id,260],['help',f.shell.field540,'C:\\Petz\\Help\\'+id+'.hlp',9,0],['help',f.shell.field540,'C:\\Petz\\Help\\'+id+'.hlp',3,0]]);assert.equal(f.heap.stackDiagnostics().frames,0);assert.equal(f.options.field34,0);}
 const f=fixture();f.api.run(257);assert.equal(f.events.length,2);assert.equal(f.events[1][3],2);
});
test('finder captures platform import while fallback reloads the current window',()=>{
 const f=fixture(),replacement={window:'reentrant'},calls=[];f.world.winHelpA=(h,path,command)=>{calls.push([h,command]);if(command===9){f.shell.field540=replacement;f.world.winHelpA=()=>{assert.fail('captured WinHelpA import must survive callback');};return 0;}return 1;};const original=f.shell.field540;f.api.run(0);assert.deepEqual(calls,[[original,9],[replacement,3]]);
 const g=fixture();g.world.winHelpA=(...a)=>{g.events.push(['help',a[2]]);return 1;};g.api.run(0);assert.equal(g.events.length,2);
});
test('inactive quit is silent while unavailable dialog preserves original counters and arguments',()=>{
 const f=fixture();f.shell.field30=0;f.api.run(1);assert.deepEqual(f.events,[]);f.world.global6587ec=9;f.world.global6587ed=8;f.api.run(0);
 assert.deepEqual(f.events,[['dialog',f.shell.field518,172,f.shell.field540,NATIVE_HELP_UNAVAILABLE_DIALOG,0x1ba7]]);assert.equal(f.options.field34,1);assert.equal(f.shell.field550,0);assert.equal(f.world.global6587ec,0);assert.equal(f.world.global6587ed,0);assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('async unavailable dialog can enter actual Intro sequence with both native frames retained',async()=>{
 const f=fixture();f.shell.field30=0;let answer,second,notify;const secondReady=new Promise(r=>{notify=r;});
 Object.assign(f.world,{loadCursorA:()=>({}),setCursor:()=>null,findResourceA:()=>null,loadStringA:(_m,id,b)=>{const value=id===1004?'2000':id===1000?'(c) 2002 Ubi Soft Entertainment, Inc.':'';b.set(ansi(value));return value.length;},dialogBoxParamA:(...a)=>{f.events.push(['dialog',...a]);if(a[3]===NATIVE_HELP_UNAVAILABLE_DIALOG)return new Promise(r=>{answer=r;});assert.equal(a[3],NATIVE_INTRO_DIALOG);assert.equal(a[1],2000);notify();return new Promise(r=>{second=r;});}});
 const pending=f.api.runAsync(0);assert.equal(f.shell.field550,1);assert.equal(f.heap.stackDiagnostics().frames,1);answer(1049);await secondReady;assert.equal(f.heap.stackDiagnostics().frames,2);assert.equal(f.shell.field550,1);second(10002);await pending;assert.equal(f.shell.field550,0);assert.equal(f.heap.stackDiagnostics().frames,0);assert.equal(f.options.field34,2);
});
test('help dialog initializes original label, paints palette and preserves full command result',()=>{
 const f=fixture(),hwnd={},dc={},palette={},previous={},closed=[];Object.assign(f.world,{global6626a8:palette,setDlgItemTextA:(h,id,b)=>f.events.push(['text',h,id,text(b)]),beginPaint:(h,p)=>{assert.equal(h,hwnd);p.field0=dc;},selectPalette:(d,p,force)=>{f.events.push(['palette',d,p,force]);return previous;},realizePalette:d=>f.events.push(['realize',d]),endPaint:(h,p)=>{assert.equal(h,hwnd);assert.equal(p.field0,dc);},closeNativeIntroDialog401ef0:(h,result)=>closed.push([h,result])});
 assert.equal(f.api.procedure(hwnd,272,0,0x1ba7),1);assert.deepEqual(f.events[1],['text',hwnd,1101,'Help unavailable']);assert.equal(f.api.procedure(hwnd,15,0,0),0);assert.deepEqual(f.events.slice(2),[['palette',dc,palette,0],['realize',dc],['palette',dc,previous,0]]);
 for(const command of[1,0x20000+1049,17])assert.equal(f.api.procedure(hwnd,273,command,0),0);assert.equal(f.api.procedure(hwnd,16,0,0),0);assert.deepEqual(closed,[[hwnd,1],[hwnd,0x20000+1049],[hwnd,1]]);assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('native help failure releases frame but preserves incremented modal guard',async()=>{
 const f=fixture(),error=Object.assign(Error('dialog'),{nativeCode:9});f.shell.field30=0;f.world.dialogBoxParamA=()=>Promise.reject(error);await assert.rejects(f.api.runAsync(0),e=>e===error);assert.equal(f.shell.field550,1);assert.equal(f.options.field34,1);assert.equal(f.heap.stackDiagnostics().frames,0);
 const g=fixture();delete g.world.winHelpA;assert.throws(()=>g.api.run(0),/requires winHelpA/);assert.equal(g.heap.stackDiagnostics().frames,1);
});
