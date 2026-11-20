// Oddballz shape changes at load (web/oddballz/shape.js; ODDBALLZ.WAD 1028:0000 and the eleven functions it calls).
// Each change is checked against a second writing of the decompiled statements, with the frame as the program has it
// (bytes, ball b at offset 0xe + 6b) and the offsets as Ghidra prints them; and, where Petz 5 has the same work (its
// XBallzData::Catz* functions, ported in web/native-raw-*.js), against the Petz 5 port on frames where 16 bits do not
// overflow. The first tests make their own inputs; the last ones read the asset tree (resources/oddballz/) and are skipped,
// with the reason, without it.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {readOddballzBallzHeader,readOddballzBallzFrames,createOddballzBallz,poseOddballzFrame,oddballzAngleOf} from '../../web/oddballz/ballz.js';
import {readOddballzLnzModel,emptyOddballzLnzModel} from '../../web/oddballz/lnz.js';
import {shapeOddballzFrames,oddballzFrameFacing} from '../../web/oddballz/shape.js';
import {createNativeRawBodyLegs} from '../../web/petz/native-raw-body-legs.js';
import {createNativeRawFaceHead} from '../../web/petz/native-raw-face-head.js';
import {createNativeRawEarsFeet} from '../../web/petz/native-raw-ears-feet.js';
import {createNativeRawBallModifiers} from '../../web/petz/native-raw-ball-modifiers.js';

const root=fileURLToPath(new URL('../..',import.meta.url)),ascii=text=>Uint8Array.from(text,c=>c.charCodeAt(0));
function rng(seed){return()=>{seed=(seed+0x6d2b79f5)|0;let t=Math.imul(seed^(seed>>>15),1|seed);t=(t+Math.imul(t^(t>>>7),61|t))^t;return((t^(t>>>14))>>>0)/4294967296;};}
const BALLS=67;
// A frame as readOddballzBallzFrames gives it, with random positions in -range..range.
function randomFrame(random,range){return{bounds:[0,0,0,0,0,0],word:0,positions:Int16Array.from({length:3*BALLS},()=>Math.round((random()*2-1)*range)),sizeChanges:[]};}
const copy=frame=>({...frame,positions:frame.positions.slice()});

// ---- The program's statements written out again (from the decompiled 1028 functions), on the frame's bytes. ----
// A frame as the program has it in memory: 14 header bytes, then x, y, z per ball. g/G read and write a 16-bit word at
// a byte offset; i16 keeps 16 bits; d2 is C's int / 2; the lengths are __ftol(sqrt(...)).
function bytesOf(frame){const view=new DataView(new ArrayBuffer(14+6*BALLS));frame.positions.forEach((v,i)=>view.setInt16(14+2*i,v,true));return view;}
const back=(view,frame)=>{for(let i=0;i<3*BALLS;i++)frame.positions[i]=view.getInt16(14+2*i,true);};
const i16=v=>(v<<16)>>16,d2=v=>Math.trunc(i16(v)/2),ftolSqrt=n=>Math.trunc(Math.sqrt(n)),ldiv=(a,b)=>Math.trunc(a/b);
const program={
 // 1028:0280 (+0xf8): 0x20/0x24 ball 3, 0xe6/0xea ball 36; 1090:1c60(dz, dx); 9999 below 500.
 facing(V){const g=o=>V.getInt16(o,true),x=i16(g(0x20)-g(0xe6)),z=i16(g(0x24)-g(0xea));let a=x===0&&z===0?9999:oddballzAngleOf(z,x);if(x*x+z*z<500)a=9999;return a;},
 // 1028:58d4 (+0xd4)
 body(V,amount){const g=o=>V.getInt16(o,true),G=(o,v)=>V.setInt16(o,i16(v),true);
  let a=i16(g(0x32)-g(0x20)),b=i16(g(0x34)-g(0x22)),c=i16(g(0x36)-g(0x24));const len=ftolSqrt(a*a+b*b+c*c),n=i16(-amount);
  if(len!==0){a=i16(ldiv(Math.imul(a,n),len));b=i16(ldiv(Math.imul(b,n),len));c=i16(ldiv(Math.imul(c,n),len));}
  for(const o of [0x20,0x110,0x116,0x11c,0x122,0x128,0x12e,0xaa,0xa4,0xd4,0xce,0x14,0xe,0x10a,0x104,0x146,0x14c,0x152,0x134,0x13a,0x140,0xda,0xe0]){G(o,g(o)+a);G(o+2,g(o+2)+b);G(o+4,g(o+4)+c);}
  G(0x1a,g(0x1a)+d2(a));G(0x1c,g(0x1c)+d2(b));G(0x1e,g(0x1e)+d2(c));},
 // 1028:3ce9 (+0xd0): in_stack_0000000c (the second value) for the hind legs, in_stack_0000000a (the first) for the front.
 legs(V,front,hind){const g=o=>V.getInt16(o,true),G=(o,v)=>V.setInt16(o,i16(v),true);
  const leg=(foot,o1,o2,top,amount)=>{
   const v0=[0,2,4].map(k=>i16(g(o1+k)-g(foot+k))),v1=[0,2,4].map(k=>i16(g(o2+k)-g(o1+k))),v2=[0,2,4].map(k=>i16(g(top+k)-g(o2+k)));
   const l0=ftolSqrt(v0[0]**2+v0[1]**2+v0[2]**2),l1=ftolSqrt(v1[0]**2+v1[1]**2+v1[2]**2),l2=ftolSqrt(v2[0]**2+v2[1]**2+v2[2]**2);
   const n0=l0+Math.trunc(i16(amount)/5),n1=l1+i16(amount),n2=l2+i16(amount);
   const s0=l0?v0.map(v=>i16(ldiv(Math.imul(v,n0),l0))):v0,s1=l1?v1.map(v=>i16(ldiv(Math.imul(v,n1),l1))):v1,s2=l2?v2.map(v=>i16(ldiv(Math.imul(v,n2),l2))):v2;
   for(const k of [0,1,2])G(o1+2*k,g(foot+2*k)+s0[k]);for(const k of [0,1,2])G(o2+2*k,g(o1+2*k)+s1[k]);for(const k of [0,1,2])G(top+2*k,g(o2+2*k)+s2[k]);};
  const hip=[0,2,4].map(k=>[g(0xaa+k),g(0xa4+k)]);
  leg(0x10a,0x14,0xd4,0xaa,hind);leg(0x104,0xe,0xce,0xa4,hind);
  const r=[0,2,4].map((k,j)=>i16(d2(g(0xaa+k)+g(0xa4+k))-d2(hip[j][0]+hip[j][1])));
  for(const o of [0x20,0x110,0x116,0x11c,0x122,0x128,0x12e])[0,2,4].forEach((k,j)=>G(o+k,g(o+k)+r[j]));
  const sh=[0,2,4].map(k=>[g(0xf8+k),g(0xf2+k)]);
  leg(0x10a,0x18e,0x5c,0xf8,front);leg(0x104,0x188,0x56,0xf2,front);
  const f=[0,2,4].map((k,j)=>i16(d2(g(0xf8+k)+g(0xf2+k))-d2(sh[j][0]+sh[j][1])));
  for(const o of [0x4a,0x50,0x3e,0x44,0x68,0xb6,0x62,0xb0,0x9e,0xbc,0x38,0xfe,0xc8,0xc2,0x158,0x15e,0xe6,0xec,0x32,0x26,0x2c,0x164,0x16a,0x170,0x176,0x17c,0x182,0x194,0x194])[0,2,4].forEach((k,j)=>G(o+k,g(o+k)+f[j]));
  [0,2,4].forEach((k,j)=>G(0x1a+k,g(0x1a+k)+d2(f[j]+r[j])));},
 // 1028:5ea7 (+0xd8)
 face(V,amount){const g=o=>V.getInt16(o,true),G=(o,v)=>V.setInt16(o,i16(v),true);
  let a=i16(g(0xbc)-g(0xec)),b=i16(g(0xbe)-g(0xee)),c=i16(g(0xc0)-g(0xf0));const len=ftolSqrt(a*a+b*b+c*c),n=i16(-amount);
  if(len!==0){a=i16(ldiv(Math.imul(a,n),len));b=i16(ldiv(Math.imul(b,n),len));c=i16(ldiv(Math.imul(c,n),len));}
  for(const o of [0xec,0xfe,0x38,200,0xc2,0x158,0x15e,0x26,0x2c,0x164,0x16a,0x170,0x176,0x17c,0x182,0x194,0x194]){G(o,g(o)+a);G(o+2,g(o+2)+b);G(o+4,g(o+4)+c);}},
 // 16-bit IMUL, CWD, IDIV 100 (6331, 6554, 6725, 3ae8)
 pct:(v,p)=>Math.trunc(i16(Math.imul(i16(v),i16(p)))/100),
 // 1028:6331 (+0xdc): head balls (model +0x6759) about 0x9e (ball 24) by percent - balance
 head(V,heads,percent,balance){const g=o=>V.getInt16(o,true),G=(o,v)=>V.setInt16(o,i16(v),true),p=i16(percent-balance);
  for(let i=0;i<BALLS;i++)if(heads[i])for(const k of [0,2,4])G(i*6+0xe+k,program.pct(g(i*6+0xe+k)-g(0x9e+k),p)+g(0x9e+k));},
 // 1028:6554 (+0xe0): 0x44, 0x50 about 0x9e
 ears(V,percent){const g=o=>V.getInt16(o,true),G=(o,v)=>V.setInt16(o,i16(v),true);
  for(const o of [0x44,0x50])for(const k of [0,2,4])G(o+k,program.pct(g(o+k)-g(0x9e+k),percent)+g(0x9e+k));},
 // 1028:6725 (+0xe4): pairs (target, anchor) by percent - balance
 feet(V,percent,balance){const g=o=>V.getInt16(o,true),G=(o,v)=>V.setInt16(o,i16(v),true),p=i16(percent-balance);
  for(const [o,a] of [[0x80,0x98],[0x86,0x98],[0x8c,0x98],[0x6e,0x92],[0x74,0x92],[0x7a,0x92],[0x146,0x10a],[0x14c,0x10a],[0x152,0x10a],[0x134,0x104],[0x13a,0x104],[0x140,0x104]])
   for(const k of [0,2,4])G(o+k,program.pct(g(o+k)-g(a+k),p)+g(a+k));},
 // 1028:30f4 (+0xe8), 345c (+0xec), 36f6 (+0xf0): rows {ball, amount}
 down(V){const g=o=>V.getInt16(o,true);return [0,2,4].map(k=>i16(d2(d2(g(0x10a+k)+g(0x104+k))+d2(g(0x98+k)+g(0x92+k)))-g(0x1a+k)));},
 forward(V){const g=o=>V.getInt16(o,true);return [0,2,4].map(k=>i16(g(0x9e+k)-g(0xec+k)));},
 move(V,v,rows){const g=o=>V.getInt16(o,true),G=(o,x)=>V.setInt16(o,i16(x),true),len=ftolSqrt(v[0]*v[0]+v[1]*v[1]+v[2]*v[2]);if(len===0)return;
  for(const {ball,amount} of rows){const n=i16(-amount),o=ball*6+0xe;for(const k of [0,1,2])G(o+2*k,g(o+2*k)+i16(ldiv(Math.imul(v[k],n),len)));}},
 sideways(V){const [fx,fy,fz]=program.forward(V),[dx,dy,dz]=program.down(V),m=(a,b)=>i16(Math.imul(a,b));return[i16(m(fy,dz)+m(fz,dy)),i16(m(fx,dz)+m(fz,dx)),i16(m(fx,dy)+m(fy,dx))];},
 // 1028:3ae8 (+0xf4): rows {anchor (-0x5c9a), ball (-0x5c98), percent (-0x5c96)}
 project(V,rows){const g=o=>V.getInt16(o,true),G=(o,v)=>V.setInt16(o,i16(v),true);
  for(const {anchor,ball,percent} of rows)for(const k of [0,2,4])G(ball*6+0xe+k,program.pct(g(ball*6+0xe+k)-g(anchor*6+0xe+k),percent)+g(anchor*6+0xe+k));},
};
// 1028:0000 written out again: the calls in their order, each on every frame, with the sizes of head (this+0x3a +
// 2i, model +0x6759) and feet (0x68, 0x60, 0x62, 0x64, 0x66, 0x5a, 0x5c, 0x5e, 0x8e, 0xa2, 0xa4, 0xa6, 0x8c, 0x9c,
// 0x9e, 0xa0 of this) while fresh.
function shapeByHand(frames,sizes,fresh,model){
 const s=model.shape,heads=model.limbs[8],facings=model.keyBalls.butt>-1&&model.keyBalls.neck>-1?frames.map(f=>program.facing(bytesOf(f))):null,out=Int16Array.from(sizes);
 const each=fn=>{for(const f of frames){const V=bytesOf(f);fn(V);back(V,f);}};
 if(s.body!==0)each(V=>program.body(V,s.body));
 if(s.legs[0]!==0||s.legs[1]!==0)each(V=>program.legs(V,s.legs[0],s.legs[1]));
 if(s.face!==0)each(V=>program.face(V,s.face));
 if(s.head[0]!==100){if(fresh)for(let i=0;i<BALLS;i++)if(heads[i])out[i]=program.pct(out[i],s.head[1]+s.head[0]);each(V=>program.head(V,heads,s.head[0],s.head[1]));}
 if(s.ears!==100)each(V=>program.ears(V,s.ears));
 if(s.feet[0]!==100){if(fresh)for(const o of [0x68,0x60,0x62,0x64,0x66,0x5a,0x5c,0x5e,0x8e,0xa2,0xa4,0xa6,0x8c,0x9c,0x9e,0xa0]){const i=(o-0x3a)/2;out[i]=program.pct(out[i],s.feet[1]+s.feet[0]);}each(V=>program.feet(V,s.feet[0],s.feet[1]));}
 if(s.moveUp.length)each(V=>program.move(V,program.down(V),s.moveUp));
 if(s.moveForward.length)each(V=>program.move(V,program.forward(V),s.moveForward));
 if(s.moveSideways.length)each(V=>program.move(V,program.sideways(V),s.moveSideways));
 if(s.project.length)each(V=>program.project(V,s.project));
 return{facings,sizes:out};
}

// ---- The LNZ's shape sections. ----
test('the LNZ\'s shape sections: the first section of a name, each line "%d", rows to a missing or -1 first number',()=>{
 const pad=text=>{const out=new Uint8Array(text.length+12);out.set(ascii(text));return out;};
 const empty=emptyOddballzLnzModel();
 assert.deepEqual(empty.shape,{legs:[0,0],body:0,face:0,head:[100,0],ears:100,feet:[100,0],moveUp:[],moveForward:[],moveSideways:[],project:[]},'the defaults of 1058:01ea');
 const lnz=pad(['[Leg Extension]','40\t\t','10','[Body Extension]','-90','[Face Extension]','x','[Head Enlargement]','120','5','[Feet Enlargement]','230','-50','[Ear Extension]','140',
  '[Move Up]','37, 2',';skip','4, -7','37,9','-1, 3','5, 5','[Move Foward]','15, 10',' ','16, 1','[Move Sideways]','','[Project Ball]','40, 7, 150','30, 57','x','[Leg Extension]','0','0',''].join('\r\n'));
 const model=readOddballzLnzModel(lnz);
 assert.deepEqual([model.shape.legs,model.shape.body,model.shape.face,model.shape.head,model.shape.feet,model.shape.ears],[[40,10],-90,0,[120,5],[230,-50],140],'the first [Leg Extension] counts; a line without a number keeps the value');
 // "37,9": %s takes ",9", so the amount is not read and keeps what its place held (nothing here: 0).
 assert.deepEqual(model.shape.moveUp,[{ball:37,amount:2},{ball:4,amount:-7},{ball:37,amount:0}],'a -1 row ends the section');
 assert.deepEqual([model.shape.moveForward,model.shape.moveSideways],[[{ball:15,amount:10}],[]],'a blank line ends a row section');
 assert.deepEqual(model.shape.project,[{anchor:40,ball:7,percent:150},{anchor:30,ball:57,percent:0}]);
 // A creature's own section replaces the default file's; an amount it does not give keeps the default file's.
 const again=readOddballzLnzModel(pad('[Move Up]\r\n8,5\r\n\r\n'),readOddballzLnzModel(pad('[Move Up]\r\n1, 6\r\n2, 7\r\n\r\n')));
 assert.deepEqual(again.shape.moveUp,[{ball:8,amount:6}]);
});

// ---- Each change against the statements written out again. ----
const SHAPE=(over={})=>({legs:[0,0],body:0,face:0,head:[100,0],ears:100,feet:[100,0],moveUp:[],moveForward:[],moveSideways:[],project:[],...over});
function modelWith(shape,{butt=-1,neck=-1}={}){const model=emptyOddballzLnzModel();model.shape=SHAPE(shape);model.keyBalls.butt=butt;model.keyBalls.neck=neck;[4,5,7,8,9,10,11,24,27,28,29,30,31,37,40].forEach(b=>{model.limbs[8][b]=1;});return model;}
const header={balls:BALLS,sizes:Int16Array.from({length:BALLS},(_,i)=>20+i%30)};
const rows=(random,count,fields)=>Array.from({length:count},()=>Object.fromEntries(fields.map(f=>[f,f==='percent'?Math.round(random()*300-50):f==='amount'?Math.round(random()*80-40):Math.floor(random()*BALLS)])));
const CASES=[
 ['body',r=>({body:Math.round(r()*200-100)})],['legs',r=>({legs:[Math.round(r()*120-60),Math.round(r()*120-60)]})],['face',r=>({face:Math.round(r()*120-60)})],
 ['head',r=>({head:[Math.round(r()*150+30),Math.round(r()*60-30)]})],['ears',r=>({ears:Math.round(r()*150+30)})],['feet',r=>({feet:[Math.round(r()*200+30),Math.round(r()*100-50)]})],
 ['moveUp',r=>({moveUp:rows(r,4,['ball','amount'])})],['moveForward',r=>({moveForward:rows(r,4,['ball','amount'])})],['moveSideways',r=>({moveSideways:rows(r,4,['ball','amount'])})],
 ['project',r=>({project:rows(r,5,['anchor','ball','percent'])})],
 ['all',r=>({body:-90,legs:[40,10],face:25,head:[120,-10],ears:140,feet:[230,-50],moveUp:rows(r,2,['ball','amount']),moveForward:rows(r,3,['ball','amount']),moveSideways:rows(r,3,['ball','amount']),project:rows(r,6,['anchor','ball','percent'])})],
];
test('each shape change, and all of them in 1028:0000\'s order, as the statements written out again give them, 16-bit overflow included',()=>{
 for(const [name,make] of CASES)for(let seed=1;seed<=40;seed++){
  const random=rng(seed*97+name.length),model=modelWith(make(random),{butt:3,neck:36}),range=seed<=30?300:12000;
  const frames=Array.from({length:3},()=>randomFrame(random,range)),hand=frames.map(copy),ballz=createOddballzBallz(header,model);
  const expected=shapeByHand(hand,ballz.sizes,true,model),{facings}=shapeOddballzFrames(frames,ballz,model);
  assert.deepEqual(frames.map(f=>[...f.positions]),hand.map(f=>[...f.positions]),`${name} seed ${seed}: positions`);
  assert.deepEqual([...ballz.sizes.subarray(0,BALLS)],[...expected.sizes.subarray(0,BALLS)],`${name} seed ${seed}: sizes`);
  assert.deepEqual([...facings],expected.facings,`${name} seed ${seed}: facings`);assert.equal(ballz.fresh,false);
 }
});
test('the sizes are scaled only while the ballz is fresh; nothing runs at the neutral values; the facing\'s rules',()=>{
 const random=rng(5),model=modelWith({head:[150,10],feet:[200,0]}),ballz=createOddballzBallz(header,model);
 shapeOddballzFrames([randomFrame(random,200)],ballz,model);const once=ballz.sizes.slice();
 shapeOddballzFrames([randomFrame(random,200)],ballz,model);assert.deepEqual(ballz.sizes,once,'a second animation leaves the sizes');
 assert.equal(once[24],Math.trunc((20+24%30)*160/100),'head ball 24: size * (balance + percent) / 100');assert.equal(once[23],Math.trunc((20+23)*200/100),'hand 23: feet');
 assert.equal(once[0],20,'a ball neither scales');
 const neutral=modelWith({head:[100,30],feet:[100,-20]}),frame=randomFrame(random,300),kept=copy(frame),still=createOddballzBallz(header,neutral);
 assert.deepEqual(shapeOddballzFrames([frame],still,neutral),{facings:null},'no butt or neck: no facings');
 assert.deepEqual([frame.positions,still.sizes],[kept.positions,createOddballzBallz(header,neutral).sizes],'the defaults change nothing; a percent of 100 skips head and feet whatever their balance');
 const at=(p,b,v)=>{p.positions.set(v,3*b);return p;},f=randomFrame(random,0);
 assert.equal(oddballzFrameFacing(at(at(f,3,[0,0,65]),36,[0,0,-91]),BALLS),63,'butt straight behind the neck: atan2(dz 156, dx 0), a quarter turn');
 assert.equal(oddballzFrameFacing(at(at(f,3,[10,0,10]),36,[0,0,0]),BALLS),9999,'200 is below 500');
 assert.equal(oddballzFrameFacing(at(at(f,3,[-30,0,0]),36,[0,0,0]),BALLS),127,'a half turn is 127');
 assert.throws(()=>shapeOddballzFrames([randomFrame(random,10)],createOddballzBallz(header,modelWith({project:[{anchor:0,ball:67,percent:50}]})),modelWith({project:[{anchor:0,ball:67,percent:50}]})),/ball 67, outside the frame/);
});

// ---- Against the Petz 5 port's cat functions (same ball lists, 32-bit arithmetic), where 16 bits do not overflow. ----
function petz5(frame,run,params={}){
 const points=Array.from({length:BALLS},(_,b)=>[...frame.positions.subarray(3*b,3*b+3)]),target={points,rotations:points.map(()=>[0,0,0])};
 const node={field164:'root',fieldc:{field184:params},field150:BALLS},header={fieldae:[1],field496:['group'],fieldc66:[0]};
 const world={getRawFrameNode:()=>node,getRawModificationHeader:()=>header,lockRawFrameMemory:()=>'locked',getRawFramePointer:()=>target,unlockRawFrameMemory(){}};
 run(world);return Int16Array.from(points.flat());
}
test('body, legs, face, head, ears, feet and projection give what the Petz 5 port\'s cat versions give, where nothing overflows',()=>{
 const actor={},areas=Array.from({length:BALLS},(_,b)=>modelWith({}).limbs[8][b]?8:0);
 const ours=(frame,shape)=>{const f=copy(frame),model=modelWith(shape);shapeOddballzFrames([f],createOddballzBallz(header,model),model);return f.positions;};
 let compared=0;
 for(let seed=1;seed<=200;seed++){
  const random=rng(seed),frame=randomFrame(random,100),int=(a,b)=>a+Math.floor(random()*(b-a+1));
  // Projection rows whose balls are never another row's anchor, so no moved ball is projected again past 16 bits. A
  // percent of 100 is left out: 1028:0000 does not call the change then (whatever the balance), the Petz 5 kernels
  // leave that test to their caller.
  const percent=(a,b)=>{const v=int(a,b);return v===100?101:v;};
  const body=int(-100,100),front=int(-60,60),hind=int(-60,60),face=int(-60,60),head=[percent(40,150),int(-10,10)],ears=percent(40,160),feet=[percent(40,150),int(-10,10)],project=Array.from({length:4},(_,k)=>({anchor:int(0,33),ball:34+8*k+int(0,7),percent:int(-50,160)}));
  const runs=[
   [{body},w=>createNativeRawBodyLegs(actor,w).extendBody('key',0,'cat',body)],
   [{legs:[front,hind]},w=>createNativeRawBodyLegs(actor,w).extendLegs('key',0,'cat',front,hind)],
   [{face},w=>createNativeRawFaceHead(actor,w).extendFace('key',0,'cat',face)],
   [{head},w=>createNativeRawFaceHead(actor,w).enlargeHead('key',0,'cat',head[0]),{field118f0:head[1],field74:areas}],
   [{ears},w=>createNativeRawEarsFeet(actor,w).extendEars('key',0,'cat',ears)],
   [{feet},w=>createNativeRawEarsFeet(actor,w).enlargeFeet('key',0,'cat',feet[0]),{field118f8:feet[1]}],
   [{project},w=>createNativeRawBallModifiers(actor,w).projectBallz('key',0),{field1b26c:project.length,field1b270:project.map(r=>({field0:r.anchor,field4:r.ball,field8:r.percent}))}]];
  for(const [shape,run,params] of runs){assert.deepEqual([...ours(frame,shape)],[...petz5(frame,run,params)],`seed ${seed} ${Object.keys(shape)[0]}`);compared++;}
 }
 assert.equal(compared,1400);
 // Where 16 bits overflow they part: ears at 140% of a 300 difference is 42,000, which the 16-bit product keeps as
 // -23,536 (so -235); Petz 5's 32-bit product gives 420.
 const frame=randomFrame(rng(1),0);frame.positions.set([0,0,0],3*24);frame.positions.set([300,0,0],3*9);
 assert.deepEqual([ours(frame,{ears:140})[27],petz5(frame,w=>createNativeRawEarsFeet(actor,w).extendEars('key',0,'cat',140))[27]],[-235,420]);
});

// ---- With the asset tree: Walret's shape and every animation of every creature. ----
const tree=path.join(root,'resources/oddballz'),reason=!fs.existsSync(path.join(tree,'index.json'))?'no resources/oddballz/ tree':false;
const entries=folder=>JSON.parse(fs.readFileSync(path.join(tree,folder,'module.json'),'utf8')).entries;
const resource=(folder,file)=>{const entry=entries(folder).find(e=>e.file===file)??assert.fail(`${folder} has no ${file}`),bytes=new Uint8Array(entry.padded);bytes.set(fs.readFileSync(path.join(tree,folder,file)));return bytes;};
const bdt=n=>fs.readFileSync(path.join(tree,fs.existsSync(path.join(tree,`common/base/animations/ODD${n}.bdt`))?'common/base':'common/retail','animations',`ODD${n}.bdt`));
const odd=()=>readOddballzBallzHeader(fs.readFileSync(path.join(tree,'common/base/animations/ODD.bhd')));
test('the tree: Walret\'s shape values, and its standing frame shaped and posed',{skip:reason},()=>{
 const model=readOddballzLnzModel(resource('eggs/WALRET/odd','lnz/WA.lnz'),readOddballzLnzModel(resource('common/base','lnz/MASTER.lnz')));
 const s=model.shape;
 assert.deepEqual([s.legs,s.body,s.face,s.head,s.feet,s.ears,s.moveUp,s.moveForward.length,s.moveSideways.length,s.project.length],[[40,10],-90,0,[100,0],[230,-50],140,[{ball:37,amount:2}],10,12,35],
  'the first [Leg Extension], [Body Extension] and [Face Extension] of its LNZ count (it has a second, all 0)');
 assert.deepEqual([s.project[0],s.project[34]],[{anchor:40,ball:7,percent:150},{anchor:7,ball:55,percent:70}]);
 const header=odd(),ballz=createOddballzBallz(header,model),frames=readOddballzBallzFrames(bdt(1),header,1);
 const {facings}=shapeOddballzFrames(frames,ballz,model);
 assert.deepEqual([facings.length,facings[0]],[frames.length,63]);
 assert.deepEqual([...ballz.sizes.subarray(16,24)],[39,39,39,39,39,39,55,55],'hands and fingers at 180% (230 - 50)');
 assert.deepEqual([...frames[0].positions.subarray(0,12)],[46,-49,-16,-49,-47,-25,0,-138,-55,0,-117,-24]);
 const pose=poseOddballzFrame(frames[0],ballz,model,{scale:125,ballScale:125});
 assert.deepEqual([pose.bounds,pose.zMin,pose.zRange],[{left:-65,top:-153,right:64,bottom:36},-145,151]);
});
test('the tree: every animation shaped for each of the thirteen creatures, as the statements written out again give it',{skip:reason},()=>{
 const header=odd(),creatures=JSON.parse(fs.readFileSync(path.join(tree,'index.json'),'utf8')).creatures,digest=createHash('sha256');let shaped=0;
 for(const row of creatures){
  const folder=`${row.egg}/odd`,lnz=entries(folder).find(e=>e.type==='LNZ'&&e.name===row.code)??assert.fail(row.code);
  const model=readOddballzLnzModel(resource(folder,lnz.file),readOddballzLnzModel(resource('common/base','lnz/MASTER.lnz'))),ballz=createOddballzBallz(header,model);
  let sizes=ballz.sizes.slice(),fresh=true;
  for(let n=0;n<header.animations.length;n++){
   if(!header.animations[n].count)continue;
   const frames=readOddballzBallzFrames(bdt(n),header,n),hand=frames.map(copy),expected=shapeByHand(hand,sizes,fresh,model);fresh=false;sizes=expected.sizes;
   const {facings}=shapeOddballzFrames(frames,ballz,model);shaped+=frames.length;
   assert.deepEqual(facings?[...facings]:null,expected.facings,`${row.code} ODD${n} facings`);
   for(let k=0;k<frames.length;k++)if(frames[k].positions.some((v,i)=>v!==hand[k].positions[i]))assert.fail(`${row.code} ODD${n} frame ${k}`);
   assert.deepEqual([...ballz.sizes],[...sizes],`${row.code} sizes`);
   if(row.code==='WA')for(const frame of frames)digest.update(new Uint8Array(frame.positions.buffer,frame.positions.byteOffset,frame.positions.byteLength));
  }
 }
 assert.equal(shaped,13*header.frames);
 assert.equal(digest.digest('hex'),'8021b9acf72de38f0e1c8b3f9d6e440062ef013c0b3bf5fdcf22e4b2902b2371');
});
