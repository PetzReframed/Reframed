import test from 'node:test';
import assert from 'node:assert/strict';
import {createBrowserRemoteChannelBuffer,createBrowserRemoteSharedWord,BROWSER_REMOTE_AUDIO_WORD,BROWSER_REMOTE_FOCUS_WORD} from '../../web/petz/browser-remote-channel.js';
import {cachedForegroundWindowIndex} from '../../web/petz/browser-worker-bridge.js';
import {mirrorBrowserFocus} from '../../web/petz/browser-native-application-host.js';

// The worker asks the page which window is in front once per update. These tests pin that the answer is kept
// until the page's focus count or the list of windows changes, and that the page counts every focus change.
function page(){
 const listeners=new Map(),document={activeElement:'body',
  addEventListener:(type,fn,capture)=>{assert.equal(capture,true);listeners.set(type,fn);},
  removeEventListener:(type,fn,capture)=>{assert.equal(capture,true);if(listeners.get(type)===fn)listeners.delete(type);}};
 return {document,listeners,focus(element){document.activeElement=element;listeners.get('focusout')?.();listeners.get('focusin')?.();}};
}

test('the focus count has its own shared cell beside the audio state',()=>{
 const buffer=createBrowserRemoteChannelBuffer(),audio=createBrowserRemoteSharedWord(buffer),focus=createBrowserRemoteSharedWord(buffer,BROWSER_REMOTE_FOCUS_WORD);
 assert.notEqual(BROWSER_REMOTE_AUDIO_WORD,BROWSER_REMOTE_FOCUS_WORD);
 audio.write(3);focus.write(7);assert.deepEqual([audio.read(),focus.read()],[3,7]);
});

test('the page counts each change of the focused element and nothing else',()=>{
 const {document,listeners,focus}=page(),word=createBrowserRemoteSharedWord(createBrowserRemoteChannelBuffer(),BROWSER_REMOTE_FOCUS_WORD);
 const refresh=mirrorBrowserFocus(document,word);
 assert.deepEqual([...listeners.keys()].sort(),['focusin','focusout']);assert.equal(word.read(),0);
 focus('window');assert.equal(word.read(),1);
 focus('window');refresh();assert.equal(word.read(),1,'an event or a refresh without a change is not counted');
 // An element removed while focused loses the focus without an event; the refresh finds it.
 document.activeElement='body';assert.equal(word.read(),1);refresh();assert.equal(word.read(),2);
 refresh.stop();assert.equal(listeners.size,0);
});

test('the worker asks the page only after a focus change or a change of the window list',()=>{
 const asked=[],word=createBrowserRemoteSharedWord(createBrowserRemoteChannelBuffer(),BROWSER_REMOTE_FOCUS_WORD);
 let answer=1;const index=cachedForegroundWindowIndex(list=>{asked.push(list.slice());return answer;},word);
 const a={},b={},c={};
 assert.equal(index([a,b]),1);assert.equal(index([a,b]),1);assert.equal(asked.length,1,'a new list with the same windows is the same list');
 answer=-1;assert.equal(index([a,b]),1,'kept while nothing changed');
 word.write(1);assert.equal(index([a,b]),-1);assert.equal(asked.length,2);
 answer=0;assert.equal(index([a,b,c]),0,'a window was added');assert.equal(index([a,c,b]),0,'the order changed');assert.equal(index([a,c]),0,'a window was removed');
 assert.equal(asked.length,5);assert.equal(index([a,c]),0);assert.equal(asked.length,5);
});

test('a focus change while the page answers is asked about again',()=>{
 const word=createBrowserRemoteSharedWord(createBrowserRemoteChannelBuffer(),BROWSER_REMOTE_FOCUS_WORD);
 let calls=0;const index=cachedForegroundWindowIndex(()=>{calls++;if(calls===1){word.write(word.read()+1);return 0;}return -1;},word),list=[{}];
 assert.equal(index(list),0);assert.equal(index(list),-1);assert.equal(index(list),-1);assert.equal(calls,2);
});
