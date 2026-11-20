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
