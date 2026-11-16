import test from 'node:test';
import assert from 'node:assert/strict';
import {createBrowserFrameProducer} from '../web/browser-frame-producer.js';

// One turn of the producer: a publication runs as a microtask and sets a 0 ms timer for the poses it draws afterwards.
// Timers of one delay run in the order they were set, so a 0 ms timer set after the publication's microtask ends after
// that work whatever the machine's load. (A longer timer set before the publication can end first: a timer's time is
// read when it is set, and a slow publication sets its own some milliseconds late.)
const turn=async()=>{await null;await new Promise(resolve=>setTimeout(resolve,0));};
function fixture({now=()=>0,onSnapshot=()=>{}}={}){
 const sent=[],packets=[],calls=[],actor={},source={};
 const canvas={width:8,height:8,getContext:()=>({getImageData:(_x,_y,w,h)=>({data:new Uint8ClampedArray(w*h*4)})})};
 const producer=createBrowserFrameProducer({canvasFor:()=>canvas,now,snapshot:(...args)=>{onSnapshot();sent.push(args);},sendPoses:(...args)=>packets.push(args)});
 producer.motion({});const poses=producer.poses({world:{},heap:{},surface:{}});
 Object.assign(poses,{drawCost:()=>1,drawnActors:()=>[actor],continuous:()=>true,sameBitmap:()=>true,
  current:()=>({native:new Uint8Array(3),under:new Uint8Array(3),left:1,top:1,width:1,height:1,ox:0,oy:0,destination:source}),
  render:(a,t)=>{calls.push([a,t]);return{left:1,top:1,width:1,height:1,pixels:new Uint8Array(3),mask:new Uint8Array([1])};}});
 const backing={},visible={};producer.bind(backing,visible);producer.invalidate(backing,{source,x:0,y:0,sourceX:0,sourceY:0});
 return{producer,poses,backing,visible,sent,packets,calls,actor};
}
test('shared producer renders both budgeted phases and delivers the native frame identity',async()=>{
 const f=fixture();try{await turn();assert.deepEqual(f.calls,[[f.actor,1/3],[f.actor,2/3]]);assert.equal(f.sent.length,1);assert.equal(f.packets.length,1);assert.equal(f.packets[0][1].frame,f.sent[0][3]);assert.equal(f.sent[0][5](),true);}finally{f.producer.unbind(f.backing);}
 assert.equal(f.sent[0][5](),false,'an asynchronous snapshot cannot outlive its binding');
});
test('20 FPS disables capture and scheduled pose work; unbind/rebind invalidates old snapshots',async()=>{
 const f=fixture();try{f.producer.setFrameRate(20);await turn();assert.equal(f.poses.capturing,false);assert.deepEqual(f.calls,[]);assert.deepEqual(f.packets,[]);const current=f.sent[0][5];f.producer.unbind(f.backing);f.producer.bind(f.backing,f.visible);assert.equal(current(),false);}finally{f.producer.unbind(f.backing);}
});
test('a missed idle budget suppresses capture and poses without suppressing the native frame',async()=>{
 const f=fixture();try{f.poses.drawCost=()=>30;await turn();assert.equal(f.poses.capturing,false);assert.deepEqual(f.calls,[]);assert.equal(f.sent.length,1);}finally{f.producer.unbind(f.backing);}
});

test('native frame publication consumes the remaining pose budget',async()=>{
 let clock=0;
 const f=fixture({now:()=>clock,onSnapshot:()=>{clock+=45;}});
 try{await turn();assert.equal(f.sent.length,1);assert.deepEqual(f.calls,[],'publication must not extend the original idle deadline');assert.deepEqual(f.packets,[]);}
 finally{f.producer.unbind(f.backing);}
});
