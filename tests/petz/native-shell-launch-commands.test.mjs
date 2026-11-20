import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeShellStorage,createNativeShellOptionsStorage} from '../../web/petz/native-shell-construction.js';
import {initializeNativeErrorMessageGlobals} from '../../web/petz/native-error-message.js';
import {createNativeShellLaunchCommands,NATIVE_WEB_CONFIRMATION_DIALOG} from '../../web/petz/native-shell-launch-commands.js';
const ansi=s=>Uint8Array.from(s+'\0',c=>c.charCodeAt(0)),text=b=>b===null?null:String.fromCharCode(...b.subarray(0,b.indexOf(0)));
const STRINGS={0x1e78:'Afx:400000:b:1486:6:50cf',0x1e79:'Ubi Soft Entertainment, Inc. Petz Publisher Copyright 2002',0x1eb3:'\\publisher.exe',0x1eaf:'\\Resource\\Online\\pfmpetz.url',
 0x158f:'Error Starting Screen Saver',0x1590:'Sorry: ',0x15a9:'Error Opening Petz Publisher',0x15aa:'Publisher: ',0x15af:'Error Opening Web Fun Pack',0x15b0:'Fun Pack: ',0x1582:'Error Accessing Web Site',0x1581:'Web: '};
function fixture({result=2,confirm=0,window=null}={}){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),shell=createNativeShellStorage(heap.registerStaticStorage(new Uint8Array(0x764))),dlg=createNativeShellOptionsStorage(heap.registerStaticStorage(new Uint8Array(0x18c))),hwnd={},calls=[];
 shell.field540=hwnd;shell.field518={exe:true};shell.field38.set(ansi('C:\\Petz'));shell.field13c.set(ansi('C:\\Petz\\Petz 5.exe'));dlg.field166=confirm;
 const world={getNativeRuntimeMemory:()=>heap,getShlGlobals:()=>shell,getNativeApplicationGlobals:()=>dlg,getNativeShellGlobalStorage:()=>({global668a84:null}),getNativeErrorMessageStackBytes:n=>new Uint8Array(n),global6587d0:0,global6587e0:null,
  loadStringA:(_m,id,out,n)=>{const s=(STRINGS[id]??`<${id.toString(16)}:%s>`).slice(0,n-1);out.set(ansi(s));return s.length;},
  getSystemDirectoryA:()=>0,findWindowA:(_c,name)=>{calls.push(['find',text(name)]);return window;},setForegroundWindow:w=>{calls.push(['foreground',w]);return 1;},
  shellExecuteA:(h,verb,file,parameters,directory,show)=>{calls.push(['execute',h===hwnd,text(verb),text(file),text(parameters),text(directory),show]);return result;},
  isDlgButtonChecked:()=>1,checkDlgButton:(_h,id,on)=>{calls.push(['check',id,on]);return 1;},closeNativeIntroDialog401ef0:(_h,r)=>{calls.push(['end',r]);return 1;}};
 initializeNativeErrorMessageGlobals(world,heap);
 return{heap,shell,dlg,world,calls,api:createNativeShellLaunchCommands(world)};
}
const run=(task,answer=()=>1)=>{const seen=[];let step=task.next();while(!step.done){seen.push(step.value);step=task.next(answer(step.value));}return{seen,value:step.value};};
const box=v=>[text(v.title),text(v.message)];
test('Activate Screen Saver Now (0x4e21, 4b2c80) runs "\\Petz 5.scr /s" from the empty system directory and names the file when it is not found',()=>{
 const f=fixture(),{seen,value}=run(f.api.command(0x4e21));
 assert.equal(value,1);assert.deepEqual(f.calls,[['execute',true,'open','\\Petz 5.scr','/s',null,1]]);
 assert.deepEqual(seen.map(v=>v.kind),['message-box']);assert.deepEqual(box(seen[0]),['Error Starting Screen Saver','Sorry: <15e5:\\Petz 5.scr>']);assert.equal(f.heap.stackDiagnostics().frames,0);
 for(const [result,detail] of[[8,'<15e0:an unknown number of>'],[5,'<15ea:5>']]){const g=fixture({result}),{seen}=run(g.api.command(0x4e21));assert.equal(box(seen[0])[1],'Sorry: '+detail);}
 assert.deepEqual(run(fixture({result:42}).api.command(0x4e21)).seen,[],'a launched program shows nothing');
});
test('Petz Publisher (0x4e4c and 0x2b0e, 404ef0) brings an open Publisher forward, else runs "<game>\\publisher.exe" in the game folder',()=>{
 const open={},f=fixture({window:open});assert.deepEqual(run(f.api.command(0x4e4c)).seen,[]);assert.deepEqual(f.calls,[['find',STRINGS[0x1e79]],['foreground',open]]);
 for(const id of[0x4e4c,0x2b0e]){const g=fixture(),{seen}=run(g.api.command(id));
  assert.deepEqual(g.calls,[['find',STRINGS[0x1e79]],['execute',true,'open','C:\\Petz\\publisher.exe',null,'C:\\Petz',1]]);assert.deepEqual(box(seen[0]),['Error Opening Petz Publisher','Publisher: <15e5:\\publisher.exe>']);assert.equal(g.heap.stackDiagnostics().frames,0);}
});
test('Web Fun Pack (0x4e4f, 4050b0) opens "Web Fun Pack\\intro.htm" beside argv[0] and names that folder when it is not found',()=>{
 const f=fixture(),{seen}=run(f.api.command(0x4e4f));
 assert.deepEqual(f.calls,[['execute',true,'open','C:\\Petz\\Web Fun Pack\\intro.htm',null,'C:\\Petz\\',1]]);assert.deepEqual(box(seen[0]),['Error Opening Web Fun Pack','Fun Pack: <15e5:C:\\Petz\\>']);
});
test('Go To www.petz.com (0x4e50 and 0x2b0c, GoToWeb(0x1eaf)) asks dialog 175 while Confirm Web Launch is set; No ends it, Yes opens pfmpetz.url',()=>{
 for(const id of[0x4e50,0x2b0c]){
  const f=fixture({confirm:1}),no=run(f.api.command(id),v=>v.kind==='dialog'?2:1);
  assert.deepEqual(no.seen,[{kind:'dialog',module:f.shell.field518,id:175,parent:f.shell.field540,procedure:NATIVE_WEB_CONFIRMATION_DIALOG,param:0}]);assert.deepEqual(f.calls,[]);assert.equal(f.shell.field550,0);assert.equal(f.dlg.field34,1);
  const g=fixture({confirm:1}),yes=run(g.api.command(id));
  assert.deepEqual(yes.seen.map(v=>v.kind),['dialog','message-box']);assert.deepEqual(g.calls,[['execute',true,'open','C:\\Petz\\Resource\\Online\\pfmpetz.url',null,null,1]]);
  assert.deepEqual(box(yes.seen[1]),['Error Accessing Web Site','Web: <15f6:C:\\Petz\\Resource\\Online\\pfmpetz.url>']);assert.equal(g.heap.stackDiagnostics().frames,0);
 }
 const off=fixture({confirm:0});assert.deepEqual(run(off.api.command(0x4e50)).seen.map(v=>v.kind),['message-box'],'no dialog once confirmation is off');
});
test('Confirm Web Connection 40cc50 clears its box at WM_INITDIALOG and stores the unticked box in DlgGlobals +166 when it ends',()=>{
 const f=fixture({confirm:1}),{procedure}=f.api.resolve(NATIVE_WEB_CONFIRMATION_DIALOG),h={};
 assert.equal(procedure(h,0x110,0,0),1);assert.equal(procedure(h,0x111,1,0),0);assert.equal(f.dlg.field166,0);
 f.world.isDlgButtonChecked=()=>0;assert.equal(procedure(h,0x10,0,0),0);assert.equal(f.dlg.field166,1);
 assert.deepEqual(f.calls,[['check',0x45d,0],['end',1],['end',2]]);assert.equal(f.api.resolve({address:0x40cc50}),null);
});
test('Go To Web distinguishes missing files, memory, association and other launch failures, then releases modal storage',()=>{
 for(const [result,code] of [[2,0x17],[3,0x17],[8,0x16],[0x1b,0x15],[0x1f,0x15],[0,0x18],[5,0x18],[32,0x18]]){
  const f=fixture({result}),{seen,value}=run(f.api.command(0x4e50));
  assert.equal(value,1);assert.equal(seen.length,1);assert.equal(seen[0].kind,'message-box');
  assert.equal(text(seen[0].title),'Error Accessing Web Site');assert.equal(seen[0].flags,0x2010);
  assert.equal(f.world.global6696c4,code,`ShellExecuteA result ${result}`);
  assert.equal(f.world.global6696c0,0);assert.equal(f.shell.field550,0);assert.equal(f.heap.stackDiagnostics().frames,0);
 }
 const f=fixture({result:33});assert.deepEqual(run(f.api.command(0x4e50)).seen,[]);assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('a native launch failure releases the automatic command frame and does not fabricate an error dialog',()=>{
 for(const id of [0x4e21,0x4e4c,0x4e4f,0x4e50]){
  const f=fixture(),error=Object.assign(Error('native failure'),{nativeCode:8});
  f.world.shellExecuteA=()=>{throw error;};
  assert.throws(()=>run(f.api.command(id)),e=>e===error);assert.equal(f.heap.stackDiagnostics().frames,0);
 }
});
