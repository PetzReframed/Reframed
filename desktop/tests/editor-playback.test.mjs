import assert from 'node:assert/strict';
import test from 'node:test';
import {playClip} from '../src/editor-playback.js';

function fixture(options={},throwsAt=-1){
 let time=0,callback,disposed=0;
 const drawn=[],errors=[],abort=new AbortController();
 const page={performance:{now:()=>time},
  requestAnimationFrame(fn){assert.equal(callback,undefined);callback=fn;return 0;},
  cancelAnimationFrame(){callback=undefined;}};
 const clip={frames:6,firstGlobalFrame:4724,draw(frame){if(frame===throwsAt)throw Error('draw failed');return frame;},dispose(){disposed++;}};
 const pen={place({frame},image){assert.equal(frame,image);drawn.push(frame);}};
 const position={frame:0,speed:1,loop:true,...options};
 const player=playClip(clip,position,pen,abort.signal,error=>errors.push(error.message),page);
 return {player,drawn,errors,position,abort,
  get disposed(){return disposed;},get pending(){return !!callback;},
  advance(ms,visible=true){time+=ms;if(visible&&callback){const fn=callback;callback=undefined;fn();}}};
}

test('the global frame follows playback and wraps with the clip',()=>{
 const f=fixture({frame:4});
 assert.equal(f.position.globalFrame,4728);
 f.advance(70);
 assert.equal(f.position.globalFrame,4729);
 f.advance(70);
 assert.equal(f.position.globalFrame,4724);
 f.player.stop();
});

test('clip playback uses elapsed time, skips duplicate draws and can be sampled in the background',()=>{
 const f=fixture({frame:2});
 f.advance(33);f.advance(34);f.advance(200);
 assert.deepEqual(f.drawn,[2,3,0]);
 f.advance(1000,false);
 f.player.sync();
 assert.equal(f.position.frame,3);
 assert.equal(f.position.frames,6);
 f.abort.abort();f.player.stop();f.advance(200);f.player.sync();
 assert.equal(f.position.playing,false);
 assert.equal(f.pending,false);
 assert.equal(f.disposed,1);
 assert.deepEqual(f.drawn,[2,3,0,3]);
});

test('a single pass holds the final frame and paused or half-speed clips keep the selected pose',()=>{
 const once=fixture({speed:2,loop:false});
 once.advance(100);once.advance(200);
 assert.deepEqual(once.drawn,[0,3,5]);
 assert.equal(once.position.playing,false);
 assert.equal(once.pending,false);
 assert.equal(once.disposed,1);
 const paused=fixture({speed:0,frame:4});
 assert.equal(paused.pending,false);
 assert.deepEqual(paused.drawn,[4]);
 const slow=fixture({speed:0.5});
 slow.advance(100);slow.advance(34);
 assert.deepEqual(slow.drawn,[0,1]);
 slow.player.stop();
});

test('a failed frame frees the renderer and stops scheduling redraws',()=>{
 const f=fixture({},1);
 f.advance(67);
 assert.deepEqual(f.errors,['draw failed']);
 assert.equal(f.pending,false);
 assert.equal(f.disposed,1);
 assert.equal(f.position.playing,false);
 assert.throws(()=>fixture({},0),/draw failed/);
});
