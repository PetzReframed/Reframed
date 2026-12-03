// Oddballz drawing (web/oddballz/draw.js): the order the balls are drawn in and their shades (ODDBALLZ.WAD 1030:7a46),
// the colour of a shade (1030:817b). Each against a second writing of the decompiled statements; the shade's floating
// point worked out the x87's way (64-bit significands, rounded to nearest, cut by __ftol) in whole numbers. The first
// tests make their own inputs; the last ones read the asset tree (resources/oddballz/) and are skipped without it.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {readOddballzBallzHeader,readOddballzBallzFrames,createOddballzBallz,poseOddballzFrame} from '../../web/oddballz/ballz.js';
import {readOddballzLnzModel,emptyOddballzLnzModel} from '../../web/oddballz/lnz.js';
import {shapeOddballzFrames} from '../../web/oddballz/shape.js';
import {createOddballzDrawState,orderOddballzBalls,shadeOddballzColour,oddballzShadeSlope,drawOddballzBallzFrame,prepareOddballzStageWhiskers,ODDBALLZ_RAMPS} from '../../web/oddballz/draw.js';
import {drawOddballzBall,drawOddballzLine} from '../../web/oddballz/raster.js';
import {oddballzTextureFor} from '../../web/oddballz/texture.js';

const root=fileURLToPath(new URL('../..',import.meta.url)),s16=v=>(v<<16)>>16;
function rng(seed){return()=>{seed=(seed+0x6d2b79f5)|0;let t=Math.imul(seed^(seed>>>15),1|seed);t=(t+Math.imul(t^(t>>>7),61|t))^t;return((t^(t>>>14))>>>0)/4294967296;};}

// ---- x87 arithmetic a second way: exact fractions n / d and a rounding of a fraction to p significant bits (nearest,
// ties to even). The module works in fixed point; this works on fractions. ----
const frac=(n,d=1n)=>({n,d});
function fracOfDouble(x){const view=new DataView(new ArrayBuffer(8));view.setFloat64(0,x);const hi=view.getUint32(0),lo=view.getUint32(4),exp=(hi>>>20)&0x7ff,sign=hi>>>31?-1n:1n;
 const m=(BigInt(hi&0xfffff)<<32n|BigInt(lo))|1n<<52n,e=exp-1075;return e>=0?frac(sign*(m<<BigInt(e))):frac(sign*m,1n<<BigInt(-e));}
function roundBits({n,d},p){
 if(n===0n)return frac(0n);const sign=n<0n?-1n:1n,a=n<0n?-n:n;
 // Find s with 2^(p-1) <= a * 2^s / d < 2^p.
 let s=BigInt(p)-BigInt(a.toString(2).length-d.toString(2).length)-1n;const scaled=x=>s>=0n?[x<<s,d]:[x,d<<-s];
 for(;;){const [num,den]=scaled(a),q=num/den;if(q>=1n<<BigInt(p)){s--;continue;}if(q<1n<<BigInt(p-1)){s++;continue;}
  const r=num-q*den;let k=q;if(2n*r>den||2n*r===den&&(k&1n))k++;return s>=0n?frac(sign*k,1n<<s):frac(sign*(k<<-s));}
}
const add=(x,y)=>frac(x.n*y.d+y.n*x.d,x.d*y.d),mul=(x,y)=>frac(x.n*y.n,x.d*y.d),div=(x,k)=>frac(x.n,x.d*k);
const chop=x=>Number(x.n/x.d),toDouble=x=>{const r=roundBits(x,53);return Number(r.n)/Number(r.d);};
// The slope as 1030:7a46 makes it: fild word; fdiv dword 50.0f (64 bits); fadd qword 2.2 (64 bits); fstp qword (53).
const x87Slope=z=>toDouble(roundBits(add(roundBits(frac(BigInt(z),50n),64),fracOfDouble(2.2)),64));
// fild d6; fmul qword slope (64 bits); fild range; fdivp (64 bits); __ftol (chop).
const x87Shade=(d6,slope,range)=>chop(roundBits(div(roundBits(mul(frac(BigInt(d6)),fracOfDouble(slope)),64),BigInt(range)),64));

// ---- 1030:7a46 written out again (Ghidra's names). ----
function orderByHand(st,pose,X,model,param_3){
 const z=i=>pose.positions[3*i+2],local_10=X.balls+X.added,local_a=pose.zRange;let local_c=0,local_e=0;
 if(model.keyBalls.chest>-1&&model.keyBalls.butt>-1&&local_a!==0){local_c=Math.trunc(s16(z(model.keyBalls.chest)+z(model.keyBalls.butt))/2);local_e=1;}
 let local_6;do{local_6=0;for(let i=1;i<local_10;i++)if(param_3<s16(z(st.order[i])-z(st.order[i-1]))){const t=st.order[i];st.order[i]=st.order[i-1];st.order[i-1]=t;local_6=1;}}while(local_6!==0);
 const local_18=x87Slope(model.zShadeSlope);
 for(let i=0;i<local_10;i++)if((i<X.balls||X.shown[i-X.balls]>0)&&local_e!==0){
  const local_8=s16(z(i)-local_c);
  if(Math.abs(s16(local_8-st.depth[i]))>10){st.shade[i]=s16(x87Shade(s16(local_8*6),local_18,local_a));if(st.shade[i]>6)st.shade[i]=6;if(st.shade[i]<-6)st.shade[i]=-6;st.depth[i]=local_8;}
 }
}
const handState=()=>({order:Int16Array.from({length:350},(_,i)=>i),shade:new Int16Array(350),depth:new Int16Array(350).fill(9999)});

test('the slope 7a46 stores, worked out the x87\'s way; where a double sum would differ',()=>{
 for(let z=-200;z<=400;z++)assert.equal(oddballzShadeSlope(z),x87Slope(z),`slope ${z}`);
 assert.equal(oddballzShadeSlope(100),4.2,'[Z Shade Slope] 100 (MASTER): 2 + 2.2 is exact before the last rounding');
 // 99: 1.98 rounded to 64 bits plus 2.2 is 4.18000000000000017..., nearer the double above 4.18 than the one below.
 assert.deepEqual([oddballzShadeSlope(99),99/50+2.2],[4.180000000000001,4.18]);
});
test('the shade\'s quotient, chopped, as the x87 gives it, over every depth and range a creature has, and random others',()=>{
 // The module's shade for a ball at depth d below the middle against the fractions' result: every d from -500 to 500
 // against every depth range from 1 to 300 for the slope of [Z Shade Slope] 100, and 3,000 random cases over the whole
 // 16-bit range for three slopes. A ball's shade is kept to -6..6 after the cut.
 const X={balls:3,added:0,shown:new Int16Array(1)},model=emptyOddballzLnzModel();Object.assign(model.keyBalls,{chest:0,butt:1});
 const shadeOf=(d,range,z)=>{model.zShadeSlope=z;const st=createOddballzDrawState(),pose={positions:Int16Array.of(0,0,0, 0,0,0, 0,0,d),zRange:range};orderOddballzBalls(st,pose,X,model);return st.shade[2];};
 let checked=0;
 for(let d=-500;d<=500;d++)for(let range=1;range<=300;range+=d%7?11:1){const want=Math.max(-6,Math.min(6,s16(x87Shade(s16(d*6),x87Slope(100),range))));if(Math.abs(d)>10&&shadeOf(d,range,100)!==want)assert.fail(`d ${d} range ${range}`);checked++;}
 const random=rng(7);
 for(let n=0;n<3000;n++){const z=[0,37,99][n%3],d=s16(Math.round((random()*2-1)*5400)),range=1+Math.floor(random()*32767);const want=Math.max(-6,Math.min(6,s16(x87Shade(s16(d*6),x87Slope(z),range))));if(Math.abs(d)>10&&shadeOf(d,range,z)!==want)assert.fail(`d ${d} range ${range} z ${z}`);checked++;}
 assert.ok(checked>60000,String(checked));
});

test('moving balls retain x87 precision at shade boundaries and skip it between them',t=>{
 const slope=oddballzShadeSlope(140),zs=[0,0,-15,-13,13,15],range=90;
 const want=zs.map(z=>Math.max(-6,Math.min(6,s16(x87Shade(s16(z*6),slope,range)))));
 const positions=new Int16Array(zs.length*3);
 zs.forEach((z,i)=>{positions[3*i+2]=z;});
 const model=emptyOddballzLnzModel();model.zShadeSlope=140;Object.assign(model.keyBalls,{chest:0,butt:1});
 const state=createOddballzDrawState();state.depth[0]=state.depth[1]=0;
 const write=DataView.prototype.setFloat64;let conversions=0;
 t.mock.method(DataView.prototype,'setFloat64',function(...args){conversions++;return write.apply(this,args);});
 orderOddballzBalls(state,{positions,zRange:range},{balls:zs.length,added:0},model);
 assert.deepEqual([...state.shade.subarray(0,zs.length)],want);
 assert.equal(conversions,2,'only the two integral quotients consult the x87 path');
});

function smallScene(random,balls=12,added=[100,0,100]){
 const X={balls,added:added.length,shown:Int16Array.from(added)},model=emptyOddballzLnzModel();
 Object.assign(model.keyBalls,{chest:2,butt:5});model.zShadeSlope=100;
 const positions=Int16Array.from({length:3*(balls+added.length)},()=>Math.round((random()*2-1)*150));
 let near=9999,far=-9999;for(let i=0;i<balls+added.length;i++){near=Math.min(near,positions[3*i+2]-10);far=Math.max(far,positions[3*i+2]+10);}
 return{X,model,pose:{positions,zRange:s16(far-near)}};
}
test('the order: far to near, a full sort first, then neighbours swap only beyond 4; the shades from the depth below the body\'s middle',()=>{
 for(let seed=1;seed<=300;seed++){
  const random=rng(seed),{X,model,pose}=smallScene(random),ours=createOddballzDrawState(),hand=handState();
  for(let frame=0;frame<6;frame++){
   orderOddballzBalls(ours,pose,X,model);orderByHand(hand,pose,X,model,frame===0?0:4);
   assert.deepEqual([[...ours.order],[...ours.shade],[...ours.depth]],[[...hand.order],[...hand.shade],[...hand.depth]],`seed ${seed} frame ${frame}`);
   // The creature moves a little: some depths change by up to 12.
   for(let i=0;i<X.balls+X.added;i++)if(random()<0.5)pose.positions[3*i+2]=s16(pose.positions[3*i+2]+Math.round((random()*2-1)*12));
  }
 }
});
test('the order and shade rules on small numbers',()=>{
 const X={balls:4,added:0,shown:new Int16Array(1)},model=emptyOddballzLnzModel();Object.assign(model.keyBalls,{chest:0,butt:1});model.zShadeSlope=100;
 const st=createOddballzDrawState(),pose={positions:Int16Array.of(0,0,10, 0,0,30, 0,0,12, 0,0,31),zRange:100};
 // Full sort: 31 (3), 30 (1), 12 (2), 10 (0).
 assert.deepEqual([...orderOddballzBalls(st,pose,X,model)],[3,1,2,0]);
 // Later (threshold 4): ball 0 at 13 stays after ball 2 at 12 (1 is not beyond 4); ball 1 at 50 passes ball 3 at 40.
 const z=(ball,value)=>{pose.positions[3*ball+2]=value;};
 z(0,13);z(1,50);z(3,40);
 assert.deepEqual([...orderOddballzBalls(st,pose,X,model)],[1,3,2,0]);
 // Shade: middle (10 + 30) / 2 = 20; ball 3 at 31: d 11, 66 * 4.2 / 100 = 2.77 -> 2; ball 2 at 12: d -8, -48 * 4.2 / 100
 // = -2.016 -> -2. Then a move of 10 keeps the shade, a move of 59 gives 17.64, kept to 6.
 const fresh=createOddballzDrawState();z(0,10);z(1,30);z(3,31);orderOddballzBalls(fresh,pose,X,model);
 assert.deepEqual([fresh.shade[3],fresh.depth[3],fresh.shade[2],fresh.depth[2]],[2,11,-2,-8]);
 z(3,21);orderOddballzBalls(fresh,pose,X,model);assert.deepEqual([fresh.shade[3],fresh.depth[3]],[2,11],'10 is not beyond 10');
 z(3,90);orderOddballzBalls(fresh,pose,X,model);assert.deepEqual([fresh.shade[3],fresh.depth[3]],[6,70],'kept to 6');
 // No butt ball: no shade changes.
 const none=createOddballzDrawState();orderOddballzBalls(none,pose,X,{...model,keyBalls:{...model.keyBalls,butt:-1}});assert.equal(none.shade.some(Boolean),false);
});
test('a colour of the ramps moves by its shade inside its own ramp of ten; others stay',()=>{
 assert.deepEqual(ODDBALLZ_RAMPS,{first:10,length:10,count:16,textureLast:170});
 // 817b written out again.
 const byHand=(c,s)=>{const iVar1=Math.trunc((c-10)/10);if(10<=c&&c<16*10+10){c=s16(c+s);if((iVar1+1)*10+10<=c)c=(iVar1+1)*10+10-1;if(c<iVar1*10+10)c=iVar1*10+10;}return c;};
 for(let c=0;c<256;c++)for(let s=-6;s<=6;s++)assert.equal(shadeOddballzColour(c,s),byHand(c,s),`${c} ${s}`);
 assert.deepEqual([shadeOddballzColour(45,3),shadeOddballzColour(45,6),shadeOddballzColour(45,-6),shadeOddballzColour(169,1),shadeOddballzColour(170,-3),shadeOddballzColour(9,1),shadeOddballzColour(244,-6)],[48,49,40,169,170,9,244]);
});

// ---- 1030:81fe with 1030:96ee and 8d82's pupil, written out again (Ghidra's names), on the verified ball and line
// routines of raster.js (tests/oddballz/oddballz-raster.test.mjs). ----
const fracDiv=(a,b)=>({n:a.n*b.d,d:a.d*b.n}),fracOfInt=v=>frac(BigInt(v));
function sqrtFrac(n,p){if(n===0n)return frac(0n);const e=200n,N=n<<(2n*e);let x=1n<<BigInt((N.toString(2).length>>1)+1);for(;;){const y=(x+N/x)>>1n;if(y>=x)break;x=y;}return roundBits(frac(x*x===N?x*2n:x*2n+1n,1n<<(e+1n)),p);}
const toBits=(f,p)=>{const r=roundBits(f,p);return Number(r.n)/Number(r.d);};
function frameByHand(surface,{tables,index,textures},{pose,ballz,model,drawState,point,state={}}){
 const X=ballz,M=model,K=M.keyBalls,local_1e=pose,local_30=state.margin??0,local_38=X.balls+X.added,local_1a=pose.bounds.left,local_18=pose.bounds.top;
 const done=new Uint16Array(350),shown=i=>i<X.balls||X.shown[i-X.balls]>0,shade=drawState.shade;
 const order=orderOddballzBalls(drawState,pose,X,M);
 const tex=(ball,colour)=>{const n=M.textures[ball];if(n<0||colour<10||170<colour)return null;const raw=textures(n);return raw?oddballzTextureFor(raw,M.textureList[n].flag===0?1:0,colour):null;};
 const line96ee=param_6=>{
  const L=M.linez[param_6],iVar6=L.start,local_4=L.end;
  if(!(shown(iVar6)&&shown(local_4)&&(X.tongueOut||K.tongue1!==iVar6&&K.tongue2!==local_4)))return;
  const local_24=s16(local_1e.positions[3*iVar6]+(point.x-local_1a)),local_22=s16(point.y-local_18+local_1e.positions[3*iVar6+1]),local_20=s16(local_1e.positions[3*local_4]+(point.x-local_1a)),local_1e2=s16(point.y-local_18+local_1e.positions[3*local_4+1]);
  if(local_24===local_20&&local_22===local_1e2)return;
  let local_1c=s16(Math.trunc(local_1e.radii[iVar6]*L.startThickness/100)),local_1a2=s16(Math.trunc(local_1e.radii[local_4]*L.endThickness/100));
  if(!(1<local_1c||1<local_1a2))return;if(local_1c<1)local_1c=1;if(local_1a2<1)local_1a2=1;
  let local_16=L.left,local_14=L.right,local_18c=L.colour,local_10=null;
  if(local_18c<0){const local_8=local_18c===-1?iVar6:local_4;local_18c=shadeOddballzColour(M.colours[local_8],Math.trunc(s16(shade[iVar6]+shade[local_4])/2));local_10=tex(local_8,local_18c);}
  else local_18c=shadeOddballzColour(local_18c,Math.trunc(s16(shade[iVar6]+shade[local_4])/2));
  if(local_14<0&&!local_10)local_14=local_18c;if(local_16<0&&!local_10)local_16=local_18c;
  drawOddballzLine(surface,{x1:local_24,y1:local_22,x2:local_20,y2:local_1e2,r1:local_1c,r2:local_1a2,colour:local_18c,left:local_16,right:local_14,texture:local_10,mode:M.lineMode},index);
 };
 const pupil8d82=(param_5,si,cx,cy)=>{
  const iris=M.eyes[1]===param_5?M.irises[1]:M.irises[0],P=local_1e.positions;
  let local_a=s16(-(P[3*param_5]-P[3*iris])),local_8=s16(-(P[3*param_5+1]-P[3*iris+1]));
  const mode=state.lookMode??0;if(mode===1){local_a=s16(local_a+state.look[0]);local_8=s16(local_8+state.look[1]);}else if(mode===2)local_a=local_8=0;
  si=s16(si-chop(roundBits(mul(fracOfInt(local_1e.radii[param_5]),fracOfDouble(0.63)),64)));
  const local_1e3=toBits(sqrtFrac(BigInt(local_a*local_a+local_8*local_8),64),24);
  if(si<local_1e3){const f=v=>s16(chop(roundBits(fracDiv(fracOfInt(v*si),fracOfDouble(local_1e3)),64)));local_a=f(local_a);local_8=f(local_8);}
  if(local_a>=si)local_a=si-1;if(-si>=local_a)local_a=1-si;if(local_8>=si)local_8=si-1;if(-si>=local_8)local_8=1-si;
  const lid=(state.eyelids??[0,0])[M.eyes[1]===param_5?1:0],di=s16(Math.trunc(s16(Math.imul(s16(lid*2),si))/100)-si-1);if(local_8<di)local_8=di;
  let ir=local_1e.radii[M.irises[0]];if(local_1e.radii[param_5]-2<ir){ir=local_1e.radii[param_5]-2;if(ir<0)ir=0;}
  const r=[-ir+s16(cx+local_a-1),-ir+s16(cy+local_8),ir+s16(cx+local_a-1),ir+s16(cy+local_8)];
  if(7<r[2]-r[0]){r[0]+=2;r[1]+=2;r[2]-=2;r[3]-=2;}
  drawOddballzBall(surface,tables,{left:r[0],top:r[1],right:r[2],bottom:r[3],colour:M.pupilColour&255,edge:0xf4,outlineType:-1,diameter:r[3]-r[1],fuzz:0,texture:null,mode:M.circleMode},index);
 };
 for(let local_4=0;local_4<local_38;local_4++){
  const iVar5=order[local_4];
  if(!(iVar5<X.balls||0<X.shown[iVar5-X.balls]))continue;
  if(!((X.tongueOut||K.tongue1!==iVar5&&K.tongue2!==iVar5)&&M.irises[0]!==iVar5&&M.irises[1]!==iVar5))continue;
  const local_a=local_1e.radii[iVar5],local_2e=s16(point.x+local_1e.positions[3*iVar5]-local_1a),local_2c=s16(point.y+local_1e.positions[3*iVar5+1]-local_18);
  let local_12=local_2e-local_a,local_10=local_2c-local_a,local_e=local_2e+local_a,local_c=local_2c+local_a;
  if(M.drawOmitted[iVar5])continue;
  const list=[0,1,2,3].map(j=>M.lineLists[4*iVar5+j]);
  if(M.linesBefore!==0&&list.some(Boolean))for(let local_6=0;local_6<4;local_6++){const local_24=list[local_6];if(local_24!==0&&done[local_24]===0){line96ee(local_24);done[local_24]=1;}}
  const eye=M.eyes[1]===iVar5||M.eyes[0]===iVar5;
  if((state.eyeWiden??0)!==0&&eye){const w=state.eyeWiden;local_12-=w;local_10-=w;local_e+=w;local_c+=w;}
  const block={left:local_12,top:local_10,right:local_e,bottom:local_c,colour:M.colours[iVar5]&255,edge:M.outlines[iVar5]&255,diameter:local_c-local_10,fuzz:s16(M.fuzz[iVar5]+M.extraFuzz[iVar5]+local_30),texture:null,mode:M.circleMode};
  if(K.nose===iVar5||K.nostril1===iVar5||K.nostril2===iVar5)block.outlineType=-3;
  else{block.outlineType=M.outlineTypes[iVar5];block.colour=shadeOddballzColour(block.colour,shade[iVar5]);block.texture=tex(iVar5,block.colour);}
  drawOddballzBall(surface,tables,block,index);
  if(eye)pupil8d82(iVar5,local_a,local_2e,local_2c);
  if(M.linesBefore===0&&list.some(Boolean)){let local_8=0;while(local_8<4&&list[local_8]!==0)local_8++;for(let local_6=0;local_6<local_8;local_6++){const local_24=list[local_6];if(local_24!==0&&local_8<=++done[local_24])line96ee(local_24);}}
 }
}
// A small creature of nine balls: 0 butt, 1 chest, 2 head with eye 3 (iris 4) and 5, nose 6, 7 omitted, 8 with three
// lines; lines with the ball's colour (textured) and with colours of their own.
function creature(random){
 const model=emptyOddballzLnzModel(),balls=9;
 Object.assign(model.keyBalls,{butt:0,chest:1,head:2,nose:6});model.eyes=[3,5];model.irises=[4,4];model.zShadeSlope=100;
 for(let i=0;i<balls;i++){model.colours[i]=[45,47,15,15,244,15,70,45,103][i];model.outlines[i]=244;model.outlineTypes[i]=[-1,0,1,2,0,3,-1,1,0][i];model.fuzz[i]=Math.floor(random()*4);model.textures[i]=[0,0,-1,-1,-1,-1,-1,0,1][i];}
 model.textureList[0]={name:'a',flag:1};model.textureList[1]={name:'b',flag:0};model.drawOmitted[7]=1;
 const rows=[[0,1,1,-1,-1,-1,95,95],[1,2,1,-1,0xf4,0xf4,80,80],[8,1,0,15,244,244,60,110],[8,0,0,-1,-1,-1,90,90],[2,8,0,-1,-1,-1,100,100],[3,2,0,45,-1,-1,40,40]];
 rows.forEach(([start,end,fuzz,colour,left,right,a,b],k)=>{const n=k+1;model.linez[n]={start,end,fuzz,colour,left,right,startThickness:a,endThickness:b,extra:1};for(const ball of [end,start]){let j=0;while(model.lineLists[4*ball+j])j++;model.lineLists[4*ball+j]=n;}});
 const ballz={balls,added:1,shown:Int16Array.of(0),tilt:-7};
 const positions=new Int16Array(3*(balls+1)),radii=new Int16Array(balls+1);
 for(let i=0;i<balls;i++){positions.set([Math.round((random()*2-1)*60),Math.round((random()*2-1)*70),Math.round((random()*2-1)*80)],3*i);radii[i]=2+Math.floor(random()*24);}
 positions.set([0x5000,0x5000,0x5000],3*balls);
 return{model,ballz,pose:{positions,radii,bounds:{left:-90,top:-100,right:90,bottom:100},zRange:180}};
}
test('a frame: the balls far to near with their lines before (or after) them, the pupils, as 81fe, 96ee and 8d82 draw them',async()=>{
 const {createOddballzSpanTables}=await import('../../web/oddballz/raster.js'),tables=createOddballzSpanTables(),random=rng(21),index=c=>(c*5+1)&255;
 const raw=[Uint8Array.from({length:128*64},()=>10+Math.floor(random()*100)),Uint8Array.from({length:128*64},()=>10+Math.floor(random()*100))];
 let compared=0;
 for(let n=0;n<300;n++){
  const {model,ballz,pose}=creature(random);model.linesBefore=n%2;
  const state=n%3===0?{margin:1,eyeWiden:2,lookMode:1,look:[3,-4]}:{},point={x:100+Math.floor(random()*20),y:100};
  const a={width:300,height:300,pixels:new Uint8Array(90000)},b={width:300,height:300,pixels:new Uint8Array(90000)},scene={tables,index,textures:k=>raw[k]??null};
  drawOddballzBallzFrame(a,scene,{pose,ballz,model,drawState:createOddballzDrawState(),point,state});
  frameByHand(b,scene,{pose,ballz,model,drawState:createOddballzDrawState(),point,state});
  assert.ok(Buffer.from(a.pixels.buffer).equals(Buffer.from(b.pixels.buffer)),`frame ${n}`);compared++;
 }
 assert.equal(compared,300);
});

test('both line passes read authored ball links without allocating per-ball row views',async()=>{
 const {createOddballzSpanTables}=await import('../../web/oddballz/raster.js');
 const scene={tables:createOddballzSpanTables(),index:c=>c,textures:()=>null};
 const {model,ballz,pose}=creature(rng(21)),links=model.lineLists,point={x:60,y:60};
 links[2]=links[1];links[1]=0; // Before scans all four slots; after stops at the empty slot.
 let views=0;
 links.subarray=function(...args){views++;return Uint8Array.prototype.subarray.apply(this,args);};
 for(const before of [0,1]){
  model.linesBefore=before;
  const a={width:260,height:260,pixels:new Uint8Array(260*260)},b={...a,pixels:a.pixels.slice()};
  drawOddballzBallzFrame(a,scene,{model,ballz,pose,point,drawState:createOddballzDrawState(),state:{}});
  frameByHand(b,scene,{model,ballz,pose,point,drawState:createOddballzDrawState(),state:{}});
  assert.ok(b.pixels.some(Boolean));assert.deepEqual(a.pixels,b.pixels);
 }
 assert.equal(views,0);
});

test('stock whisker pixels follow horizontal steps, radius inset and the shared six-frame twitch',async()=>{
 const {createOddballzSpanTables}=await import('../../web/oddballz/raster.js');
 const scene={tables:createOddballzSpanTables(),index:c=>c===244?37:0,textures:()=>null};
 const {model,ballz,pose}=creature(rng(1));
 const surface={width:32,height:24,pixels:new Uint8Array(32*24)};
 model.eyes=[-1,-1];model.irises=[-1,-1];
 model.drawOmitted.fill(1);model.drawOmitted[0]=0;model.lineLists.fill(0);
 model.colours[0]=0;model.outlines[0]=0;model.outlineTypes[0]=0;model.fuzz[0]=0;model.textures[0]=-1;
 model.whiskers=[{start:0,end:1,colour:244}];
 pose.bounds={left:0,top:0};pose.positions.set([6,8,0,18,8,0]);pose.radii[0]=4;
 let draws=0;
 const drawState=createOddballzDrawState({next(){draws++;return 4;}});
 const draw=(x,y,tx,ty)=>{
  pose.positions.set([x,y,0,tx,ty,0]);surface.pixels.fill(0);
  drawOddballzBallzFrame(surface,scene,{model,ballz,pose,drawState,point:{x:0,y:0}});
  return Array.from(surface.pixels).flatMap((p,at)=>p===37?[at]:[]);
 };
 const at=(x,y)=>32*y+x;
 const flat=Array.from({length:10},(_,i)=>at(8+i,8));
 for(let i=0;i<30;i++)assert.deepEqual(draw(6,8,18,8),flat);
 assert.equal(draws,0);
 assert.deepEqual(draw(2,8,18,8),[],'clipping at the first endpoint does not advance the twitch');
 assert.deepEqual(draw(6,8,30,8),[],'the far endpoint must also clear the three-pixel margin');
 const twitched=[...flat.slice(0,5),...Array.from({length:5},(_,i)=>at(13+i,9))];
 for(let i=0;i<6;i++)assert.deepEqual(draw(6,8,18,8),twitched);
 assert.equal(draws,6);assert.deepEqual(draw(6,8,18,8),flat);
 // Source excludes the final x. Its integer slope steps vertically only
 // after the countdown reaches zero, and a vertical segment paints nothing.
 assert.deepEqual(draw(18,10,6,6),[at(7,8),at(8,8),at(9,8),at(10,8),at(11,9),at(12,9),at(13,9),at(14,9),at(15,10),at(16,10)]);
 assert.deepEqual(draw(6,8,6,18),[]);
});

test('stage whiskers consume twitch in tile and actor order and copy only each work tile interior',async()=>{
 const {createOddballzSpanTables}=await import('../../web/oddballz/raster.js');
 const scene={tables:createOddballzSpanTables(),index:c=>c===244?37:0,textures:()=>null};
 const surface={width:785,height:32,pixels:new Uint8Array(785*32)};
 function actor(x,y,endX,rect){
  const {model,ballz,pose}=creature(rng(1));
  model.eyes=[-1,-1];model.irises=[-1,-1];model.drawOmitted.fill(1);model.drawOmitted[0]=0;
  model.lineLists.fill(0);model.colours[0]=model.outlines[0]=model.outlineTypes[0]=0;model.textures[0]=-1;
  model.whiskers=[{start:0,end:1,colour:244}];pose.bounds={left:0,top:0};
  pose.positions.set([x,y,0,endX,y,0]);pose.radii[0]=0;
  return {frame:{model,ballz,pose,point:{x:0,y:0},drawState:createOddballzDrawState()},rect};
 }
 const seam={left:756,top:0,right:780,bottom:32};
 const actors=[actor(758,8,778,seam),actor(758,18,778,seam)];
 const random=[0,4,0],clock={whiskerPhase:29,random:{next:()=>random.shift()}};
 const render=rows=>{
  prepareOddballzStageWhiskers(surface,rows,true,clock);
  for(const {frame} of rows)drawOddballzBallzFrame(surface,scene,frame,true,clock);
 };
 render(actors);
 const at=(x,y)=>surface.pixels[y*surface.width+x];
 assert.deepEqual([clock.whiskerPhase,random.length],[33,0]);
 for(let x=758;x<778;x++){
  assert.equal(at(x,x<769?8:9),37);
  assert.equal(at(x,x<769?18:17),37);
 }
 assert.deepEqual([at(770,8),at(770,18),at(778,9)],[0,0,0]);
 surface.pixels.fill(0);clock.whiskerPhase=0;
 render([actor(-3,5,5,{left:-4,top:0,right:6,bottom:10})]);
 assert.deepEqual(Array.from(surface.pixels).flatMap((ink,i)=>ink?[i]:[]),
  [0,1,2,3,4].map(x=>5*surface.width+x));
 assert.equal(clock.whiskerPhase,1);
});

test('each visible whisker anchor paints at its depth and concealed anchors leave the shared twitch untouched',async()=>{
 const {createOddballzSpanTables}=await import('../../web/oddballz/raster.js');
 const scene={tables:createOddballzSpanTables(),index:c=>c,textures:()=>null};
 const {model,ballz,pose}=creature(rng(4)),surface={width:32,height:24,pixels:new Uint8Array(32*24)};
 model.eyes=[-1,-1];model.irises=[-1,-1];model.drawOmitted.fill(1);model.lineLists.fill(0);
 model.keyBalls.chest=-1;model.fuzz.fill(0);model.extraFuzz.fill(0);model.textures.fill(-1);
 model.outlineTypes.fill(0);model.colours.fill(0);model.outlines.fill(0);
 // The endpoint is omitted. The added anchor starts hidden independently of
 // omissions. Their coordinates straddle the entire inclusive surface margin.
 const anchor=ballz.balls,end=1,cover=2;
 model.drawOmitted[anchor]=0;model.whiskers=[{start:anchor,end,colour:244}];
 pose.bounds={left:0,top:0};pose.positions.set([3,21,10],3*anchor);
 pose.positions.set([29,21,0],3*end);pose.positions.set([15,21,0],3*cover);
 pose.radii[anchor]=2;pose.radii[cover]=5;model.colours[cover]=184;model.outlines[cover]=184;
 const clock={whiskerPhase:30,random:{next:()=>2}},at=x=>surface.pixels[21*32+x];
 function render(lightsOn=true){
  surface.pixels.fill(0);
  drawOddballzBallzFrame(surface,scene,{pose,ballz,model,drawState:createOddballzDrawState(),point:{x:0,y:0}},lightsOn,clock);
 }
 render();assert.equal(clock.whiskerPhase,30);assert.equal(at(15),0);
 ballz.shown[0]=1;render(false);assert.equal(clock.whiskerPhase,30);assert.equal(at(15),0);
 model.drawOmitted[anchor]=1;render();assert.equal(clock.whiskerPhase,30);
 model.drawOmitted[anchor]=0;model.drawOmitted[cover]=0;render();
 assert.deepEqual([at(4),at(15),at(28),at(29),clock.whiskerPhase],[244,184,244,0,31]);
 pose.positions[3*cover+2]=20;render();
 assert.deepEqual([at(15),clock.whiskerPhase],[244,32]);
});

test('camouflage uses the raw pattern on base and group-zero coats and their connecting lines',async()=>{
 const {createOddballzSpanTables}=await import('../../web/oddballz/raster.js');
 const scene={tables:createOddballzSpanTables(),index:c=>c,textures:()=>null};
 const {model,ballz,pose}=creature(rng(7));
 Object.assign(ballz,{balls:7,added:2,shown:Int16Array.of(1,1)});
 model.added=[{group:0},{group:1}];
 model.drawOmitted.fill(1);model.lineLists.fill(0);model.linesBefore=1;model.fuzz.fill(0);model.textures.fill(-1);
 pose.bounds={left:0,top:0,right:160,bottom:60};pose.positions.fill(0);pose.radii.fill(6);
 const columns=[[0,16],[7,48],[8,80],[6,104],[3,128]];
 for(const [id,x] of columns){model.drawOmitted[id]=0;pose.positions.set([x,30,0],id*3);}
 pose.positions.set([128,30,0],4*3);
 for(const [n,start,end] of [[1,0,7],[2,7,8]]){
  model.linez[n]={start,end,colour:45,left:244,right:244,startThickness:100,endThickness:100};
  model.lineLists[start*4]=n;
 }
 const render=()=>{
  const surface={width:160,height:60,pixels:new Uint8Array(9600).fill(240)};
  drawOddballzBallzFrame(surface,scene,{model,ballz,pose,point:{x:0,y:0},drawState:createOddballzDrawState()});
  return surface.pixels;
 };
 const ordinary=render();
 const pattern=Uint8Array.from({length:256*256},(_,i)=>201+((i+(i>>8))%3));
 ballz.textureOverride={pixels:pattern,stride:256,left:0,top:0,right:256,bottom:256,add:0};
 const camouflaged=render(),coatColour=c=>c>=201&&c<=203;
 for(const x of [16,32,48]){
  const at=30*160+x;assert.ok(coatColour(camouflaged[at]));assert.notEqual(camouflaged[at],ordinary[at]);
 }
 // Mixed-group line, nonzero-group ball, nose and eye retain their complete
 // ordinary raster, including outlines and the eye's independently drawn pupil.
 for(const x of [64,80,104,128]){
  for(let y=22;y<=38;y++)assert.deepEqual(camouflaged.subarray(y*160+x-6,y*160+x+7),ordinary.subarray(y*160+x-6,y*160+x+7));
 }
});

test('lights off draws the two eyes and pupils with black eyelids and suppresses lines on either side of the balls',async()=>{
 const {createOddballzSpanTables}=await import('../../web/oddballz/raster.js');
 const scene={tables:createOddballzSpanTables(),index:c=>c,textures:()=>null};
 const {model,ballz,pose}=creature(rng(7)),point={x:80,y:80};
 model.pupilColour=190;model.eyelidColour=230;
 pose.positions.set([-25,0,0],3*3);pose.positions.set([25,0,0],3*5);
 pose.radii[3]=pose.radii[5]=15;pose.radii[4]=5;
 const render=(m,state,lights)=>{
  const surface={width:300,height:300,pixels:new Uint8Array(90000).fill(211)};
  drawOddballzBallzFrame(surface,scene,{model:m,ballz,pose,state,point,drawState:createOddballzDrawState()},lights);
  return surface.pixels;
 };
 for(const linesBefore of [0,1]){
  model.linesBefore=linesBefore;
  // Independently build the visible geometry and materials in the ordinary renderer.
  const eyesOnly=structuredClone(model);eyesOnly.lineLists.fill(0);eyesOnly.drawOmitted.fill(1);
  for(const eye of model.eyes)eyesOnly.drawOmitted[eye]=0;
  eyesOnly.eyelidColour=244;
  for(const lid of [0,65]){
   const state={eyelids:[lid,lid],lookMode:2};
   const dark=render(model,state,false),expected=render(eyesOnly,state,true);
   assert.deepEqual(dark,expected);
   if(lid===0)assert.ok(dark.includes(190),'the pupils keep their authored colour');
   else assert.notDeepEqual(dark,render({...eyesOnly,eyelidColour:230},state,true));
  }
 }
});

// ---- With the asset tree: Walret standing. ----
const tree=path.join(root,'resources/oddballz'),reason=!fs.existsSync(path.join(tree,'index.json'))?'no resources/oddballz/ tree':false;
const entries=folder=>JSON.parse(fs.readFileSync(path.join(tree,folder,'module.json'),'utf8')).entries;
const resource=(folder,file)=>{const entry=entries(folder).find(e=>e.file===file)??assert.fail(`${folder} has no ${file}`),bytes=new Uint8Array(entry.padded);bytes.set(fs.readFileSync(path.join(tree,folder,file)));return bytes;};
export function walret(){
 const model=readOddballzLnzModel(resource('eggs/WALRET/odd','lnz/WA.lnz'),readOddballzLnzModel(resource('common/base','lnz/MASTER.lnz')));
 const header=readOddballzBallzHeader(fs.readFileSync(path.join(tree,'common/base/animations/ODD.bhd'))),ballz=createOddballzBallz(header,model);
 const frames=readOddballzBallzFrames(fs.readFileSync(path.join(tree,'common/base/animations/ODD1.bdt')),header,1);shapeOddballzFrames(frames,ballz,model);
 return{model,ballz,frames};
}
test('the tree: Walret\'s order and shades over its standing animation, as the statements written out again give them',{skip:reason},()=>{
 const {model,ballz,frames}=walret(),ours=createOddballzDrawState(),hand=handState();
 assert.deepEqual([model.zShadeSlope,model.linesBefore,model.circleMode,model.lineMode],[100,1,0,0],'[Z Shade Slope] 100 from MASTER; the others their defaults');
 for(const [k,frame] of frames.entries()){
  const pose=poseOddballzFrame(frame,ballz,model,{scale:model.scale,ballScale:model.ballScale});
  orderOddballzBalls(ours,pose,ballz,model);orderByHand(hand,pose,ballz,model,k===0?0:4);
  assert.deepEqual([[...ours.order],[...ours.shade],[...ours.depth]],[[...hand.order],[...hand.shade],[...hand.depth]],`ODD1 frame ${k}`);
  // Frame 0: the hidden added ball (posed from far away) first, then the tail; the shades of balls 0 to 7.
  if(k===0)assert.deepEqual([[...ours.order.subarray(0,8)],[...ours.shade.subarray(0,8)]],[[67,44,45,41,0,43,46,1],[5,4,0,2,-6,-6,-2,-6]]);
 }
});
const hairBmp=path.join(root,'build/resources/oddballz/installed/art/textures/HAIR10.BMP');
test('the tree: Walret\'s standing animation drawn frame by frame as the statements written out again draw it; frame 0 pinned',{skip:reason||(!fs.existsSync(hairBmp)&&'no rebuilt HAIR10.BMP (python -m tools.oddballz.assets build)')},async()=>{
 const {createOddballzSpanTables}=await import('../../web/oddballz/raster.js'),{readOddballzTexture}=await import('../../web/oddballz/texture.js'),{readOddballzPalette,oddballzColourLookup}=await import('../../web/oddballz/art.js');
 const {model,ballz,frames}=walret(),rgb=readOddballzPalette(fs.readFileSync(path.join(tree,'common/base/text/PAL.out'))),colours=oddballzColourLookup(rgb);
 const hair=readOddballzTexture(fs.readFileSync(hairBmp),rgb,colours),scene={tables:createOddballzSpanTables(),index:colours.index,textures:n=>model.textureList[n].name.toLowerCase()==='\\art\\textures\\hair10.bmp'?hair:null};
 assert.deepEqual([model.textureList[1],model.linez.length-1,model.pupilColour,[...model.textures.subarray(0,6)]],[{name:'\\art\\textures\\hair10.bmp',flag:1},114,0xf4,[1,1,1,1,-1,-1]]);
 const ours=createOddballzDrawState(),hand=createOddballzDrawState();let first=null;
 for(const [k,frame] of frames.entries()){
  const pose=poseOddballzFrame(frame,ballz,model,{scale:model.scale,ballScale:model.ballScale}),point={x:100+pose.bounds.left,y:20};
  const a={width:240,height:240,pixels:new Uint8Array(57600).fill(colours.index(15))},b={width:240,height:240,pixels:new Uint8Array(57600).fill(colours.index(15))};
  drawOddballzBallzFrame(a,scene,{pose,ballz,model,drawState:ours,point});frameByHand(b,scene,{pose,ballz,model,drawState:hand,point});
  assert.ok(Buffer.from(a.pixels.buffer).equals(Buffer.from(b.pixels.buffer)),`ODD1 frame ${k}`);
  if(k===0)first=a.pixels;
 }
 // 240 by 240, Walret's corner at (100 + left bound, 20), on colour 15, fuzz tables of ODDBALLZ_FUZZ_SEED.
 assert.equal(createHash('sha256').update(first).digest('hex'),'3dc14d25a44d0e63676c3a1b6d3094b4e265a6fdfd34332db79aa1592e28f760');
});
