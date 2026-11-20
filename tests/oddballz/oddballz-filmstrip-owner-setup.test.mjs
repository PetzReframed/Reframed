//1048:0000/03d5/05b3/097c using tiny actual FLH/FLM decoding, no assets or game execution.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as film from '../../web/oddballz/egg.js';
import {readOddballzFilmstrip} from '../../web/oddballz/art.js';
const path='\\art\\flmstrps\\RGun.flm';
function decoded(){
 const flh=new Uint8Array(92),v=new DataView(flh.buffer),flm=Uint8Array.of(1,2,99,98,3,4,97,96);
 v.setUint32(0,101,true);v.setUint16(4,2,true);v.setUint16(6,2,true);v.setUint16(8,1,true);
 for(let i=0;i<2;i++){
  const at=12+i*40;[10+i*2,20,12+i*2,21].forEach((n,k)=>v.setInt16(at+k*2,n,true));
  if(i===0)flh.set(new TextEncoder().encode('RunA'),at+16);
  v.setUint32(at+32,i===1?4:0,true);v.setUint32(at+36,i*4,true);
 }
 return {strip:readOddballzFilmstrip(flh,flm),flh,flm};
}
const resources=strip=>({filmstrips:new Map([[path,strip]])});
const create=()=>film.createOddballzFilmstripOwner();
const setup=(p,strip,option=0)=>film.setupOddballzFilmstripOwner(p,path,option,resources(strip));

test('fresh native Filmstrip initializes only source-written owner fields',()=>{
 const p=create();
 assert.deepEqual([p.strip,p.queue,p.loaded,p.path,p.resourceId,p.option],[null,null,0,'',-1,0]);
 for(const name of ['count','current','stepped'])assert.equal(Object.hasOwn(p,name),false,name);
 assert.throws(()=>film.oddballzFilmstripIdle(p),/uninitialized.*queue/i);
 assert.throws(()=>film.stepOddballzFilmstrip(p,{}),/uninitialized.*queue/i);
 assert.equal(Object.hasOwn(p,'stepped'),false);
});

test('decoded setup borrows exact frame bytes and gives each owner its own empty queue',()=>{
 const {strip,flm}=decoded(),before=flm.slice(),a=create(),b=create();setup(a,strip,0);setup(b,strip,1);
 assert.equal(a.strip===strip,true);assert.equal(b.strip===strip,true);assert.equal(a.strip.frames[0].pixels.buffer===flm.buffer,true);
 assert.deepEqual([a.loaded,a.path,a.resourceId,a.option,a.count,a.pos,a.top],[1,path,-1,0,2,0,0]);
 assert.deepEqual([b.loaded,b.option,b.count],[1,1,2]);assert.notEqual(a.queue,b.queue);assert.notEqual(a.words,b.words);
 assert.equal(a.current,undefined);assert.equal(a.stepped,undefined);
 film.queueOddballzFilmstrip(a,'RunA');assert.deepEqual(a.words,[0,1]);assert.deepEqual(b.words,[]);assert.deepEqual(flm,before);
});

test('clear then real queue and step initializes the previously unknown current frame',()=>{
 const {strip}=decoded(),p=create();setup(p,strip);
 film.clearOddballzFilmstrip(p);assert.equal(p.stepped,0);assert.equal(p.current,undefined);
 film.queueOddballzFilmstrip(p,'RunA');
 const first=film.stepOddballzFilmstrip(p,{left:0,top:0,right:10,bottom:10});
 assert.deepEqual(first,{left:4,top:5,right:6,bottom:6});assert.deepEqual([p.current,p.stepped,p.pos],[0,1,1]);
 assert.deepEqual(film.stepOddballzFilmstrip(p,first),{left:6,top:5,right:8,bottom:6});
 assert.equal(film.oddballzFilmstripIdle(p),true);assert.equal(film.stepOddballzFilmstrip(p,first),null);assert.equal(p.current,1);
});

test('empty step and unknown sequence do not invent an initial frame',()=>{
 const p=create();setup(p,decoded().strip);
 film.queueOddballzFilmstrip(p,'Missing');assert.deepEqual(p.words,[]);assert.equal(p.stepped,undefined);
 assert.equal(film.stepOddballzFilmstrip(p,{left:0,top:0,right:1,bottom:1}),null);
 assert.equal(p.stepped,1);assert.equal(p.current,undefined);
});

test('reached unknown animation words fail explicitly after consuming the next queued word',()=>{
 for(const initial of [undefined,1]){
  const p=create();setup(p,decoded().strip);if(initial!==undefined)p.stepped=initial;
  film.queueOddballzFilmstrip(p,'RunA');const rect={left:0,top:0,right:10,bottom:10},before={...rect};
  assert.throws(()=>film.stepOddballzFilmstrip(p,rect),e=>e.name==='Error'&&/uninitialized.*(stepped|current)/i.test(e.message));
  assert.equal(p.pos,1,'0ee2 consumes the frame number before reading these words');
  assert.equal(p.current,undefined);assert.equal(p.stepped,initial);assert.deepEqual(rect,before);
 }
});

test('reload preserves current and stepped but replaces the queue after publishing frame count',()=>{
 const p=create(),old=decoded().strip;setup(p,old);film.queueOddballzFilmstrip(p,'RunA');p.pos=1;p.current=1;p.stepped=1;
 const queue=p.queue,next=decoded().strip,events=[];let count=p.count,loaded=p.loaded;
 Object.defineProperty(p,'count',{configurable:true,get:()=>count,set(value){events.push(['count',value,p.queue===queue,p.strip===next]);count=value;}});
 Object.defineProperty(p,'loaded',{configurable:true,get:()=>loaded,set(value){events.push(['loaded',value,p.queue!==queue,p.pos,p.top]);loaded=value;}});
 setup(p,next,65537);
 assert.deepEqual(events,[['count',2,true,true],['loaded',1,true,0,0]]);
 assert.deepEqual([p.current,p.stepped,p.option],[1,1,1]);assert.deepEqual(queue,{words:[0,1],pos:1,top:2});assert.deepEqual(p.words,[]);
});

test('resource-open failure preserves old queue, loaded and count after reset and path stores',()=>{
 const p=create();setup(p,decoded().strip);film.queueOddballzFilmstrip(p,'RunA');p.current=1;p.stepped=1;p.resourceId=123;
 const queue=p.queue,error=Error('resource unavailable'),events=[];
 const input={get filmstrips(){events.push([p.path,p.option,p.resourceId,p.strip,p.queue===queue,p.loaded,p.count]);throw error;}};
 assert.throws(()=>film.setupOddballzFilmstripOwner(p,path,1,input),e=>e===error);
 assert.deepEqual(events,[[path,1,-1,null,true,1,2]]);
 assert.deepEqual([p.current,p.stepped,p.loaded,p.count],[1,1,1,2]);assert.equal(p.queue===queue,true);assert.deepEqual(p.words,[0,1]);
});

test('count publication failure happens with new decoded strip but before replacing the old queue',()=>{
 const p=create();setup(p,decoded().strip);film.queueOddballzFilmstrip(p,'RunA');
 const queue=p.queue,next=decoded().strip,error=Error('count write');
 Object.defineProperty(p,'count',{get:()=>2,set(){assert.equal(p.strip===next,true);throw error;}});
 assert.throws(()=>setup(p,next),e=>e===error);assert.equal(p.queue===queue,true);assert.deepEqual(p.words,[0,1]);assert.equal(p.loaded,1);
});

test('missing decoded input is rejected without replacing initialized queue or changing the strict decoder',()=>{
 const p=create();setup(p,decoded().strip);const queue=p.queue;
 assert.throws(()=>film.setupOddballzFilmstripOwner(p,path,0,{filmstrips:new Map()}),e=>e.name==='Error'&&/filmstrip/i.test(e.message));
 assert.equal(p.queue===queue,true);assert.equal(p.loaded,1);assert.equal(p.count,2);
 const {flh,flm}=decoded();assert.throws(()=>readOddballzFilmstrip(flh,flm.subarray(0,1)),/outside its pixels/);
});

test('existing egg convenience factory retains its initialized compatibility state',()=>{
 const {strip}=decoded(),p=film.createOddballzFilmstripPlayer(strip);
 assert.deepEqual([p.current,p.stepped,p.pos,p.top],[0,0,0,0]);film.queueOddballzFilmstrip(p,'RunA');
 assert.deepEqual(film.stepOddballzFilmstrip(p,{left:0,top:0,right:10,bottom:10}),{left:4,top:5,right:6,bottom:6});
});
