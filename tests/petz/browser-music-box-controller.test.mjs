import test from 'node:test';import assert from 'node:assert/strict';
import {createMusicBoxJukeboxController} from '../../web/petz/browser-music-box-controller.js';
test('commands wait for native boundary and stale session cannot reach native owner',async()=>{
 const pending=[],opened=[],calls=[];let alive=true;
 const control={snapshot:()=>({available:alive,tracks:['Real song'],index:0}),command:(...a)=>{calls.push(a);return{available:true};}};
 const api=createMusicBoxJukeboxController({onOpen:r=>opened.push(r),run:operation=>new Promise((resolve,reject)=>pending.push(()=>{try{resolve(operation());}catch(e){reject(e);}}))});
 api.open(control);const first=opened[0].session;
 const command=api.command(first,'pause');assert.deepEqual(calls,[]);
 api.open(control);pending.shift()();assert.deepEqual(await command,{available:false});assert.deepEqual(calls,[]);
 const next=api.command(opened[1].session,'next');pending.shift()();await next;assert.deepEqual(calls,[['next',undefined]]);
 const snapshot=api.snapshot(opened[1].session);alive=false;pending.shift()();assert.deepEqual(await snapshot,{available:false});
});
test('native faults retain identity; disposal and unknown command cannot mutate',async()=>{
 const error=Error('native fault'),api=createMusicBoxJukeboxController({onOpen(){},run:fn=>Promise.resolve().then(fn)});
 api.open({snapshot:()=>({available:true}),command(){throw error;}});
 await assert.rejects(api.command(1,'stop'),e=>e===error);await assert.rejects(api.command(1,'invalid'),TypeError);
 api.dispose();assert.deepEqual(await api.command(1,'play'),{available:false});
});
test('Repeat takes 0 (off), 1 (all) or 2 (one) through the command path',async()=>{
 const calls=[],api=createMusicBoxJukeboxController({onOpen(){},run:fn=>Promise.resolve().then(fn)});
 api.open({snapshot:()=>({available:true,tracks:['Song'],index:0}),command:(...a)=>{calls.push(a);return{available:true,repeat:['off','all','one'][a[1]]};}});
 assert.equal((await api.command(1,'repeat',2)).repeat,'one');await assert.rejects(api.command(1,'repeat',3),RangeError);await assert.rejects(api.command(1,'repeat'),RangeError);await assert.rejects(api.command(1,'loop',0),TypeError);assert.deepEqual(calls,[['repeat',2]]);
});
// The application's own controller (browser-native-application.js), run as written over stand-ins: while a save runs, a
// command is refused in the game catalog's words (jukebox.busySaving), which the Jukebox window's error line shows, and
// the native control is not reached; an entry the catalog leaves out stays English.
test('a command while a save runs is refused in the game catalog\'s words',async()=>{
 const {readFileSync}=await import('node:fs'),{createBrowserI18n}=await import('../../web/shared/browser-i18n.js');
 const application=readFileSync(new URL('../../web/petz/browser-native-application.js',import.meta.url),'utf8');
 const start=application.indexOf('const jukebox=createMusicBoxJukeboxController('),end=application.indexOf('})});',start)+'})});'.length;
 assert.ok(start>0&&end>start,'the controller\'s statement');
 const refusal=async gameI18n=>{
  const calls=[],make=new Function('createMusicBoxJukeboxController','onJukeboxRequest','afterAutosave','state','closingOperation','saveBoundary','gameI18n','applicationFailure',application.slice(start,end)+';return jukebox;');
  const jukebox=make(createMusicBoxJukeboxController,()=>{},operation=>operation(),'initialized',null,{saving:true},gameI18n,()=>assert.fail('no failure'));
  jukebox.open({snapshot:()=>({available:true,tracks:['Song'],index:0}),command:(...a)=>{calls.push(a);return{available:true};}});
  try{await jukebox.command(1,'play');}catch(error){assert.deepEqual(calls,[]);return error.message;}assert.fail('played while saving');
 };
 assert.equal(await refusal(createBrowserI18n()),'Music Box controls are busy while saving.');
 assert.equal(await refusal(createBrowserI18n({messages:{'jukebox.busySaving':'<b>Saving.</b>'}})),'<b>Saving.</b>');
 assert.equal(await refusal(createBrowserI18n({messages:{'jukebox.play':'Go'}})),'Music Box controls are busy while saving.');
});
