import test from 'node:test';
import assert from 'node:assert/strict';
import {createMusicBoxSongTransport} from '../web/browser-music-box-song-transport.js';
function fixture(){
 const buffer={},handle=[0,7,1,0,123],row={handle:[...handle],field120:buffer,flag150:1},calls=[];
 let alive=true,enabled=true,position=1234,playing=true,error=0;
 const transport=createMusicBoxSongTransport({cache:()=>({count:1,slots:[row]}),live:()=>alive,canPlay:()=>enabled,invoke:(b,slot,...args)=>{calls.push([b,slot,...args]);if(error)return error;if(slot===0x48)playing=false;if(slot===0x30)playing=true;if(slot===0x34)position=args[0];return 0;}});
 return {transport,row,handle,buffer,calls,get position(){return position;},get playing(){return playing;},dead:()=>alive=false,disable:()=>enabled=false,enable:()=>enabled=true,fault:()=>error=-1};
}
test('Pause retains position, resume uses exact loop handle, Stop rewinds; capture copies automatic words',()=>{
 const f=fixture();assert.equal(f.transport.capture(f.handle),true);f.handle.fill(99);
 assert.equal(f.transport.pause(),true);assert.equal(f.position,1234);assert.equal(f.playing,false);assert.equal(f.row.flag150,0);
 assert.equal(f.transport.resume(),true);assert.equal(f.position,1234);assert.equal(f.playing,true);
 assert.equal(f.transport.stop(),true);assert.equal(f.position,0);
 assert.deepEqual(f.calls.map(r=>r.slice(1)),[[0x48],[0x30,0,0,1],[0x48],[0x34,0]]);
});
test('recycled handle generation, owner mixer or buffer cannot be resumed or stopped',()=>{
 for(const mutate of[f=>f.row.handle[1]++,f=>f.row.handle[4]++,f=>f.row.field120={},f=>f.dead()]){
  const f=fixture();f.transport.capture(f.handle);f.transport.pause();mutate(f);const before=f.calls.length;
  assert.equal(f.transport.resume(),false);assert.equal(f.transport.stop(),false);assert.equal(f.calls.length,before);
 }
});
test('global playback gate prevents user resume and failed operations do not claim state transitions',()=>{
 const f=fixture();f.transport.capture(f.handle);f.transport.pause();f.disable();assert.equal(f.transport.resume(),false);assert.equal(f.calls.length,1);
 f.enable();f.fault();assert.throws(()=>f.transport.resume(),e=>e.hresult===-1);assert.equal(f.transport.snapshot().paused,true);
});
test('invalid/missing sound and explicit invalidation never issue buffer calls',()=>{
 const f=fixture();assert.equal(f.transport.capture([0,0,0,0,0]),false);assert.equal(f.transport.pause(),false);
 f.transport.capture(f.handle);f.transport.invalidate();assert.equal(f.transport.stop(),false);assert.deepEqual(f.calls,[]);
});
