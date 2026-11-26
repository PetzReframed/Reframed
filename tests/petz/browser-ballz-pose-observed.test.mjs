import test from 'node:test';
import assert from 'node:assert/strict';
import {createBrowserBallzPoseFrames} from '../../web/petz/browser-ballz-pose-frames.js';

function fixture(){
 const raw=n=>new Uint8Array(n),bitmap={},pixels=raw(4*4*3),shared=()=>7,world={nextRandom:shared};
 const heap={bytes:value=>value.raw??value,owner:value=>value.raw??value,readPointer:()=>null,resolvePointer(){throw Error('no pointer');}};
 const surface={bitmapForSurface:()=>bitmap,describeBitmap:()=>({bitsPerPixel:24,width:4,height:4,stride:12,topDown:true}),bitmapPixels:()=>pixels};
 const poses=createBrowserBallzPoseFrames({world,heap,surface}),bounds={field0:0,field4:0,field8:2,fieldc:2};
 const pet=()=>({actor:{execution:{field302c:1}},ballz:{raw:raw(64),field150:1,field10c0:0,field184:{raw:raw(16)}},frame:{bytes:raw(0x550),field544:raw(10)},state:{raw:raw(0x134)},destination:{raw:raw(32)}});
 const begin=p=>poses.observe(p.actor,p.ballz,p.frame,bounds,p.state,p.destination),draw=p=>{begin(p);pixels[0]++;poses.drawn(p.actor);};
 return {poses,pet,begin,draw,world,shared,heap};
}

test('a populated pet uses one capture-local Set and snapshots aliased drawing storage once in discovery order', {concurrency:false},()=>{
 const f=fixture(),p=f.pet(),first=Uint8Array.of(11),second=Uint8Array.of(25),child=Uint8Array.of(31);
 p.ballz.field150=3;p.frame.field544=new Uint8Array(30);
 const model=p.ballz.field184.raw;new DataView(model.buffer).setUint32(0,0x80000001,true);
 p.ballz.extra=second;f.world.global663488=child;
 f.heap.readPointer=(_table,offset)=>[first,second,first][offset/4];
 f.heap.resolvePointer=()=>{first[0]=12;return child;};
 const original=globalThis.Set;let constructions=0;
 globalThis.Set=new Proxy(original,{construct(target,args){constructions++;return Reflect.construct(target,args,target);}});
 try{f.draw(p);}finally{globalThis.Set=original;}
 const rows=f.poses.snapshots(p.actor).current.texturesBefore;
 assert.deepEqual(rows.map(([bytes])=>bytes),[first,second,child,model]);
 rows.forEach(([bytes,copy])=>{assert.notEqual(bytes.buffer,copy.buffer);assert.deepEqual(bytes,copy);});
 first[0]=99;assert.equal(rows[0][1][0],12);
 assert.equal(constructions,1);
});

test('draining observed actors does not construct another deduplication Set per publication', {concurrency:false},()=>{
 const f=fixture(),pet=f.pet();f.draw(pet);f.draw(pet);
 const original=globalThis.Set;let constructions=0,results;
 // Observe only these synchronous drains; delegate construction unchanged and
 // restore the intrinsic before assertions or other tests can use it.
 globalThis.Set=new Proxy(original,{construct(target,args){constructions++;return Reflect.construct(target,args,target);}});
 try{results=Array.from({length:4},()=>f.poses.drawnActors());}finally{globalThis.Set=original;}
 assert.deepEqual(results,[[pet.actor],[],[],[]]);assert.equal(constructions,0,'reuse the private observation set across nonempty and empty publications');
});

test('pose publication reuses each captured bitmap origin after native surfaces move',{concurrency:false},()=>{
 const f=fixture(),a=f.pet(),b=f.pet();
 const origin=(pet,x,y)=>{const d=new DataView(pet.destination.raw.buffer);d.setInt32(12,x,true);d.setInt32(16,y,true);};
 origin(a,1,-1);origin(b,-1,1);f.draw(a);f.draw(b);origin(a,3,3);origin(b,0,0);
 const original=DataView.prototype.getInt32;let reads=0,rows;
 DataView.prototype.getInt32=function(...args){reads++;return original.apply(this,args);};
 try{rows=f.poses.drawnActors().map(actor=>f.poses.current(actor));}finally{DataView.prototype.getInt32=original;}
 assert.deepEqual(rows.map(r=>[r.ox,r.oy]),[[1,-1],[-1,1]]);
 assert.equal(reads,0,'the capture already decoded both signed origins');
 origin(a,0,1);f.draw(a);assert.equal(f.poses.current(a.actor).ox,0);
});

test('observed actors retain first observation order and independent mutable result arrays',()=>{
 const f=fixture(),a=f.pet(),b=f.pet(),extra={};f.draw(a);f.draw(b);f.draw(a);
 const first=f.poses.drawnActors();assert.deepEqual(first,[a.actor,b.actor]);first.reverse();first.push(extra);
 f.draw(b);f.draw(a);const second=f.poses.drawnActors();assert.deepEqual(second,[b.actor,a.actor]);assert.notEqual(second,first);assert.deepEqual(first,[b.actor,a.actor,extra]);
 const empty=f.poses.drawnActors();empty.push(extra);assert.deepEqual(f.poses.drawnActors(),[]);
});

test('a publication during a native draw keeps later observations and the in-progress capture independent',()=>{
 const f=fixture(),a=f.pet(),b=f.pet();f.begin(a);
 const before=f.poses.drawnActors();assert.deepEqual(before,[a.actor]);assert.ok(f.poses.snapshots(a.actor));
 f.poses.drawn(a.actor);assert.equal(f.world.nextRandom,f.shared);assert.ok(f.poses.current(a.actor).native);
 f.draw(b);assert.deepEqual(f.poses.drawnActors(),[b.actor]);assert.deepEqual(before,[a.actor]);
});

test('nested native draw invalidation retains the existing observation membership and restores RNG',()=>{
 const f=fixture(),a=f.pet(),b=f.pet(),c=f.pet();f.begin(a);f.begin(b);
 assert.equal(f.poses.snapshots(a.actor),null);assert.equal(f.poses.snapshots(b.actor),null);assert.equal(f.world.nextRandom,f.shared);
 f.poses.drawn(b.actor);f.poses.drawn(a.actor);f.draw(c);
 assert.deepEqual(f.poses.drawnActors(),[a.actor,c.actor],'only the outer observation was queued before nested capture was rejected');assert.deepEqual(f.poses.drawnActors(),[]);
});

test('disabling capture preserves queued observations once and adds none from later uncaptured draws',()=>{
 const f=fixture(),a=f.pet(),b=f.pet();f.draw(a);f.poses.setCapturing(false);f.draw(b);
 assert.deepEqual(f.poses.drawnActors(),[a.actor]);assert.deepEqual(f.poses.drawnActors(),[]);
 f.poses.setCapturing(true);f.draw(b);assert.deepEqual(f.poses.drawnActors(),[b.actor]);assert.equal(f.world.nextRandom,f.shared);
});

test('an uncaptured nested draw leaves the outer draw in charge of the timing sample',()=>{
 const f=fixture(),outer=f.pet(),inner=f.pet();
 f.poses.setCapturing(false);
 f.begin(outer);f.begin(inner);f.poses.drawn(inner.actor);
 assert.equal(f.poses.drawCost(),null);
 f.poses.drawn(outer.actor);assert.ok(Number.isFinite(f.poses.drawCost()));
 assert.deepEqual(f.poses.drawnActors(),[]);
 f.poses.setCapturing(true);f.draw(inner);
 assert.deepEqual(f.poses.drawnActors(),[inner.actor]);
});
