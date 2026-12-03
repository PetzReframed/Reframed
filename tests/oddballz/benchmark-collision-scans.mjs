// node tests/oddballz/benchmark-collision-scans.mjs
// Component replay. No playpen, assets or simulated elapsed-time claims.
import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {oddballzCreatureHitBall} from '../../web/oddballz/creature.js';
import {applyOddballzFastBallContacts} from '../../web/oddballz/metal-ball-contacts.js';

const word=n=>n<<16>>16;
// Trial limited to scalar centres. Preserve input capture, pose callbacks,
// retained draw order, live rectangles and the signed WORD endpoint tests.
function scalarHit(c,point,paddingX=0,paddingY=0,rect){
 const x=word(point.x),y=word(point.y),pose=c.poseOf(c.state),{balls,added}=c.ballz,{order}=c.drawState;
 const padX=Math.trunc(word(paddingX)/2),padY=Math.trunc(word(paddingY)/2);
 for(let i=balls+added-1;i>=0;i--){
  const ball=order[i];if(ball>=balls||c.model.drawOmitted[ball]||c.model.omitted[ball])continue;
  const r=rect===undefined?c.rect:rect;
  const cx=word(pose.positions[ball*3]+word(r.left-pose.bounds.left));
  const cy=word(pose.positions[ball*3+1]+word(r.top-pose.bounds.top));
  const rx=word(pose.radii[ball]+padX),ry=word(pose.radii[ball]+padY);
  if(x>word(cx-rx)&&x<word(cx+rx)&&y>word(cy-ry)&&y<word(cy+ry))return ball;
 }
 return -1;
}
const lanes=[oddballzCreatureHitBall,scalarHit];
function actor(){
 const balls=68,added=16,total=balls+added;
 const pose={bounds:{left:0,top:0},positions:new Int16Array(3*total),radii:new Int16Array(total).fill(8)};
 const order=Int16Array.from({length:total},(_,i)=>i);
 for(let b=0;b<balls;b++){pose.positions[3*b]=8+(b%9)*12;pose.positions[3*b+1]=8+Math.floor(b/9)*12;}
 const model={drawOmitted:new Uint8Array(total),omitted:new Uint8Array(total)};
 model.drawOmitted[63]=1;model.omitted[12]=1;
 return {pose,rect:{left:0,top:0,right:112,bottom:108},poseOf:()=>pose,drawState:{order},model,ballz:{balls,added},responsePacket:[]};
}
// The point is captured before poseOf, while the drawing order and live
// rectangle are read afterwards. Two overlapping balls expose tie order.
for(const hit of lanes){
 const c=actor(),point={x:201,y:101};
 c.poseOf=()=>{
  point.x=point.y=-99;c.rect.left=193;c.rect.top=93;
  c.drawState.order=Int16Array.of(1,0);c.ballz.balls=2;c.ballz.added=0;
  c.pose.positions[3]=8;return c.pose;
 };
 assert.equal(hit(c,point),0);
 c.rect.left=32760;c.poseOf=()=>c.pose;
 assert.equal(hit(c,{x:-32768,y:101}),-1,'wrapped strict endpoints');
}
// A hit changes both the live roster and the speed threshold. Later recipients
// see the replacement and the new speed. The original ball rectangle stays fixed.
{
 const rect={left:0,top:0,right:16,bottom:16},ball={rect:{...rect},speed:80},seen=[];
 const unit=id=>({cat:{rect,responsePacket:[]},event:()=>seen.push(id),brain:{recordEvent(){}}});
 const w={units:[unit(1),unit(2),unit(3)],resolveSprite:()=>null};
 w.units[0].event=()=>{seen.push(1);ball.rect.left=100;w.units[1]=unit(4);w.units[1].brain.recordEvent=()=>{ball.speed=75;};};
 applyOddballzFastBallContacts(ball,w);assert.deepEqual(seen,[1,4]);
}
const median=a=>{const copy=a.slice().sort((x,y)=>x-y);return (copy[3]+copy[4])/2;};
for(const count of [1,5,10,100]){
 const cats=Array.from({length:count},actor);
 let events=0;
 const w={units:cats.map(cat=>({cat,event(){events++;},brain:{recordEvent(){}}})),resolveSprite:()=>null};
 const samples=[[],[],[]],repeats=24,frames=16;
 let hits=0,contactEvents=0;
 for(let round=0;round<10;round++){
  const times=[0,0,0],sums=[0,0];
  for(let t=0;t<frames;t++){
   for(const [i,c] of cats.entries()){
    const left=(i%8)*143+(t*3+i)%19,top=Math.floor(i/8)*107+(t+i)%11;
    Object.assign(c.rect,{left,top,right:left+112,bottom:top+108});
    const order=c.drawState.order;[order[0],order[67]]=[order[67],order[0]];
   }
   const rect=cats[t%count].rect,p={x:rect.left+(t%4===0?130:8+t*3),y:rect.top+8+(t%3)*12};
   const ball={speed:t%4===0?50:80,rect:{left:p.x-10,top:p.y-10,right:p.x+10,bottom:p.y+10}};
   const expected=cats.map(c=>lanes[0](c,p,1,-1));
   assert.deepEqual(cats.map(c=>lanes[1](c,p,1,-1)),expected);
   if(round===0)hits+=expected.filter(b=>b!==-1).length;
   for(const i of round%2?[1,0]:[0,1]){
    const start=performance.now();for(let n=0;n<repeats;n++)for(const c of cats)sums[i]+=lanes[i](c,p,1,-1);
    times[i]+=performance.now()-start;
   }
   events=0;const start=performance.now();
   for(let n=0;n<repeats;n++)applyOddballzFastBallContacts(ball,w);
   times[2]+=performance.now()-start;
   if(round===0)contactEvents+=events/repeats;
  }
  assert.equal(sums[0],sums[1]);
  if(round>=2)for(let i=0;i<3;i++)samples[i].push(times[i]/(repeats*frames));
 }
 console.log(JSON.stringify({count,frames,queries:frames*count,hits,contactEvents,
  medianMsPerRoster:{hit:median(samples[0]),scalarHit:median(samples[1]),seismoFastContacts:median(samples[2])},
  hitPairedRatio:median(samples[1].map((ms,i)=>ms/samples[0][i]))}));
}
