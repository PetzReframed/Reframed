import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {createBrowserI18n} from '../../web/shared/browser-i18n.js';
const text=name=>readFileSync(new URL('../../web/petz/'+name,import.meta.url),'utf8');
const gameI18n=createBrowserI18n({messages:JSON.parse(readFileSync(new URL('../../web/content/ui-en.json',import.meta.url),'utf8'))});
test('actual staged worker command table forwards only opaque session/action/index once and preserves rejection',async()=>{
 const source=text('browser-native-application-worker.js'),start=source.indexOf('const commands={'),end=source.indexOf('\n};',start)+3;assert.ok(start>0&&end>start);
 const calls=[],failure=Error('native command failure'),application={jukebox:{snapshot:id=>{calls.push(['snapshot',id]);return Promise.resolve({session:id,available:true});},command:(...args)=>{calls.push(['command',...args]);return Promise.reject(failure);}}};
 const commands=Function('application','create',source.slice(start,end)+';return commands;')(application,()=>{});
 assert.deepEqual(await commands.jukeboxSnapshot(19),{session:19,available:true});await assert.rejects(commands.jukeboxCommand(19,'select',2),e=>e===failure);
 assert.deepEqual(calls,[['snapshot',19],['command',19,'select',2]]);
});
test('actual staged application facade waits autosave/task owner, rejects closing, and preserves native failure',async()=>{
 const source=text('browser-native-application.js'),start=source.indexOf('const jukebox=createMusicBoxJukeboxController('),end=source.indexOf("if(typeof onJukeboxRequest",start);assert.ok(start>0&&end>start);
 let pending=null,failed=null,called=0;const setup=Function('createMusicBoxJukeboxController','afterAutosave','applicationFailure','state','closingOperation','saveBoundary','onJukeboxRequest','gameI18n',source.slice(start,end)+';return jukebox;');
 const make=(state='initialized',closing=null,busy=false)=>setup(x=>x,operation=>{pending=operation;return 'queued';},e=>{failed=e;},state,closing,{saving:busy},null,gameI18n);
 let facade=make();assert.equal(facade.run(()=>++called),'queued');assert.equal(called,0);assert.equal(pending(),1);
 facade=make('closed');facade.run(()=>++called);assert.deepEqual(pending(),{available:false});assert.equal(called,1);
 facade=make('initialized',{});facade.run(()=>++called);assert.deepEqual(pending(),{available:false});
 facade=make('initialized',null,true);facade.run(()=>++called);await assert.rejects(pending(),{message:gameI18n.t('jukebox.busySaving')});assert.equal(called,1);
 const error=Error('native failure');facade=make();facade.run(()=>{throw error;});assert.throws(()=>pending(),e=>e===error);assert.equal(failed,error);
});
