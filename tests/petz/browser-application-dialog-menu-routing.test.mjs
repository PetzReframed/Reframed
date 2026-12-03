import test from 'node:test';
import assert from 'node:assert/strict';
import {createBrowserDialogMenuDispatch} from '../../web/petz/browser-intro-dialog-platform.js';
import {createBrowserGameSpeedControl} from '../../web/petz/browser-game-speed-control.js';

test('top-menu dialog commands use the asynchronous final-command owner once; native windows and other messages stay synchronous',async()=>{
 const calls=[],dialog={},main={},sentinel={};let finish;
 const pending=new Promise(resolve=>{finish=resolve;});
 const windows={windowElement:h=>h===main?{}:null,sendMessage(...args){calls.push(['window',...args]);return sentinel;}};
 const world={sendMessageA(...args){calls.push(['sync',...args]);if(args[1]===0x111)throw Error('Native synchronous task reached an asynchronous platform intent.');return sentinel;}};
 const introDialogs={sendFinalMessageA(...args){calls.push(['final',...args]);void pending.then(()=>calls.push(['continued']));return 0;}};
 const dispatchMenu=createBrowserDialogMenuDispatch({windows,world,dialogs:introDialogs});
 const {sendMenuMessage:send}=createBrowserGameSpeedControl({dispatchMenu,debugPause:{paused:false}});
 for(const id of [61500,20000])assert.equal(send(dialog,0x111,id,0),0);
 assert.deepEqual(calls,[['final',dialog,0x111,61500,0],['final',dialog,0x111,20000,0]]);
 assert.equal(send(main,0x111,61500,0),sentinel);
 assert.equal(send(dialog,0x116,5,6),sentinel);
 assert.deepEqual(calls.slice(2),[['window',main,0x111,61500,0],['sync',dialog,0x116,5,6]]);
 finish();await pending;await Promise.resolve();assert.equal(calls.filter(row=>row[0]==='continued').length,2);
});
