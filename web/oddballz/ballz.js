// Oddballz ballz animations and the pose of one frame, as the original program computes it (ODDBALLZ.WAD,
// XPLAT\XBALLZ.CPP, segment 1030; addresses are Ghidra selector:offset). A creature is balls: a frame of a BDT gives
// each ball a position (x, y, z); the pose scales and turns them and gives each ball its radius on the stage.
// Not ported yet: the creature's shape changes that the program applies to each animation when it loads it
// (1030:427a -> +0xb0, 1028:0000: Leg, Body and Face Extension, Head, Feet and Ear sizes, Move Up / Foward /
// Sideways, Project Ball, key balls), and the per-frame shape changes the scripts switch on. Layered animations
// (+0x98): blendOddballzFrames.
export const ODDBALLZ_BALLZ_VERSION=11,ODDBALLZ_MAX_BALLS=350;
const fail=message=>{throw Error(message);};
// BHD (as oddballz/ballz.py reads it): 3,830 bytes of header, then one 32-bit offset per frame into its animation's
// BDT. Words: 0 frame table (3830), 2 frame header size (14), 4 version (11), 6 ball count, 8 frame count, 10 bounds,
// 28 ball sizes (350 slots), 1428 animation count, 1430 the frame each animation ends at (1,200 slots).
export function readOddballzBallzHeader(bytes){
 const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 if(bytes.length<3830)fail('The BHD is shorter than its header.');
 const word=at=>view.getUint16(at,true),[table,frameHeader,version,balls,frames]=[0,2,4,6,8].map(word);
 if(version!==ODDBALLZ_BALLZ_VERSION||table!==3830||frameHeader!==14)fail(`Not a version 11 BHD (version ${version}).`);
 const animations=word(1428);
 if(balls<1||balls>ODDBALLZ_MAX_BALLS||animations<1||animations>1200||table+4*frames>bytes.length)fail('The BHD is damaged.');
 const ends=Array.from({length:animations},(_,i)=>word(1430+2*i)),offsets=Uint32Array.from({length:frames},(_,i)=>view.getUint32(table+4*i,true));
 let first=0;const ranges=ends.map(end=>{if(end<first||end>frames)fail('The BHD\'s animations are not in order.');const range={first,count:end-first};first=end;return range;});
 if(first!==frames)fail('The BHD\'s animations do not cover its frames.');
 // The sizes as the program copies them into the ballz (1030:2604: this+0x3a + 2i, words used signed).
 return{balls,frames,sizes:Int16Array.from({length:balls},(_,i)=>view.getInt16(28+2*i,true)),animations:ranges,offsets};
}
// One animation's frames from its BDT: its length (32 bits), version 11, a NUL-ended text, then frames one after
// another: six signed words of bounds, one word, x, y, z per ball, a count of size changes and that many
// (ball, change) pairs. Each frame is where the BHD's offset says.
export function readOddballzBallzFrames(bytes,header,animation){
 const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),range=header.animations[animation]??fail(`The BHD has no animation ${animation}.`),{balls}=header;
 if(bytes.length<7||view.getUint32(0,true)!==bytes.length||view.getUint16(4,true)!==ODDBALLZ_BALLZ_VERSION)fail('Not a whole version 11 BDT.');
 let at=bytes.indexOf(0,6)+1;if(!at)fail('The BDT\'s text is not closed.');
 return Array.from({length:range.count},(_,n)=>{
  if(header.offsets[range.first+n]!==at)fail('The BDT\'s frames do not follow one another.');
  const rows=at+14+6*balls;if(rows+2>bytes.length)fail('A BDT frame runs past the end.');
  const changes=view.getInt16(rows,true);if(changes<0||changes>balls||rows+2+4*changes>bytes.length)fail('A BDT frame has an invalid size-change count.');
  const frame={bounds:Array.from({length:6},(_,i)=>view.getInt16(at+2*i,true)),word:view.getInt16(at+12,true),
   positions:Int16Array.from({length:3*balls},(_,i)=>view.getInt16(at+14+2*i,true)),
   sizeChanges:Array.from({length:changes},(_,i)=>[view.getInt16(rows+2+4*i,true),view.getInt16(rows+4+4*i,true)])};
  if(frame.sizeChanges.some(([ball])=>ball<0||ball>=balls))fail('A BDT size change names no ball.');
  at=rows+2+4*changes;return frame;
 }).concat(at===bytes.length?[]:fail('The BDT has bytes after its last frame.'));
}
// The turning tables (XPLAT\XSTRUCT.CPP? 1090:1942, at start-up): for k = 0..256 the angle a = (k - 128) * PI / 256
// * 2, stored as a double, with the program's own PI (3.14159265358979, a 15-digit constant at DS:2336), and
// cos(a) * 256 and sin(a) * 256 cut toward zero (__ftol, 1000:147f, chops). An angle is a whole number from -128 to
// 128, 256 to a turn; ODDBALLZ_COS[angle + 128] is the table the program reaches through DS:81ca, ODDBALLZ_SIN through
// DS:81ce. That a double's cos and sin here give the x87's cut is checked entry by entry in the tests.
export const ODDBALLZ_PI=3.14159265358979,ODDBALLZ_TWO_PI=6.28318530717959;
const angleOf=k=>(k-128)*ODDBALLZ_PI/256*2;
export const ODDBALLZ_COS=Int32Array.from({length:257},(_,k)=>Math.trunc(Math.cos(angleOf(k))*256)|0);
export const ODDBALLZ_SIN=Int32Array.from({length:257},(_,k)=>Math.trunc(Math.sin(angleOf(k))*256)|0);
const C=angle=>ODDBALLZ_COS[angle+128],S=angle=>ODDBALLZ_SIN[angle+128];
const checkAngle=(angle,what)=>{if(!Number.isInteger(angle)||angle<-128||angle>128)fail(`The ${what} angle ${angle} is outside -128..128.`);return angle;};
// 1090:1c60: the angle of (dx, dz) in 256ths of a turn: trunc(256 * atan2(dx, dz) / 2PI) (2PI the 15-digit constant at
// DS:2346), 0 when both are 0. 1090:1d20 brings an angle into -128..128.
export const oddballzAngleOf=(dx,dz)=>dx===0&&dz===0?0:Math.trunc(256*Math.atan2(dx,dz)/ODDBALLZ_TWO_PI)|0;
export function oddballzWrapAngle(angle){while(angle<-128)angle+=256;while(angle>128)angle-=256;return angle;}
const s16=v=>(v<<16)>>16,s32=v=>v|0,mul=(a,b)=>s32(Math.imul(a,b));
// The creature's ballz once loaded (1030:2604 copies the BHD's sizes; 1030:2154 sets up the added balls; then
// 1030:2ac7(group 0, 100%, forced)): the group of every added ball that is not in group 0 is set to 0 (hidden; groups
// no added ball uses stay -1, group 0 is 100); an added ball of group 0 has its own size and offset, the others none;
// each added ball goes into the list of its body area (so one of area 8 turns with the head); each takes its group's
// value as its own; the count of added balls the pose and the drawing go through is one more than the last whose
// value is above 0, and never less than 1. The ballz's own tilt is -7 (constructor 1030:01d6, this+0x14ee). fresh: the
// LNZ was just given to the ballz (1030:296c sets this+0x21ed), so the first animation shaped also scales the sizes
// (shape.js).
export function createOddballzBallz(header,model){
 const balls=header.balls,rows=model.added,sizes=new Int16Array(ODDBALLZ_MAX_BALLS),groups=new Int16Array(256).fill(-1),offsets=new Int16Array(3*Math.max(1,rows.length));
 sizes.set(header.sizes);groups[0]=100;
 const limbs=model.limbs.map(list=>Uint8Array.from(list));
 rows.forEach((row,j)=>{
  if(balls+j>=ODDBALLZ_MAX_BALLS)fail('The LNZ adds too many balls.');
  if(row.area>=0&&row.area<limbs.length)limbs[row.area][balls+j]=1;
  if(row.group===0){offsets.set([row.x,row.y,row.z],3*j);sizes[balls+j]=row.size;}else if(row.group>0&&row.group<256)groups[row.group]=0;else fail(`Added ball ${j} has the group ${row.group}.`);
 });
 const shown=new Int16Array(Math.max(1,rows.length));rows.forEach((row,j)=>{shown[j]=groups[row.group];});
 let last=0;shown.forEach((value,j)=>{if(value>0&&last<j)last=j;});
 return{balls,sizes,groups,offsets,limbs,shown,added:last+1,tilt:-7,fresh:true};
}
// A layered animation on a frame, 1030:4b02 (the ballz's +0x98, called by the pose for each layer of the BallState
// whose first frame and frame are both set and differ): the base frame's header, and each ball's position plus (frame -
// first) unless [Dont Layer Ballz] names it; the size changes summed per ball (the base's, less the first frame's, plus
// the frame's), those that are not 0 in ball order. base, first, frame: frames of readOddballzBallzFrames (shaped).
export function blendOddballzFrames(base,first,frame,balls,model){
 const positions=Int16Array.from(base.positions.subarray(0,3*balls));
 for(let i=0;i<balls;i++)if(!model.dontLayer[i])for(let a=0;a<3;a++)positions[3*i+a]=s16(positions[3*i+a]+s16(frame.positions[3*i+a]-first.positions[3*i+a]));
 const sums=new Int16Array(balls),add=(changes,sign)=>{for(const [ball,change] of changes)sums[ball]=s16(sums[ball]+sign*change);};
 add(base.sizeChanges,1);add(first.sizeChanges,-1);add(frame.sizeChanges,1);
 const sizeChanges=[];sums.forEach((sum,ball)=>{if(sum)sizeChanges.push([ball,sum]);});
 return{bounds:base.bounds,word:base.word,positions,sizeChanges};
}
// The pose of one frame, 1030:4e80 (with 1030:61a8), from:
//  frame  a frame of readOddballzBallzFrames;
//  ballz  createOddballzBallz: balls (the BHD's), sizes (this+0x3a), offsets of the added balls (model -0x3b96),
//         limbs (the body areas' lists, +0x5179), shown (this+0xffe: posed from 0, drawn and bounded above 0),
//         groups (this+0xdfe), added (this+0x11fe), tilt (this+0x14ee);
//  model  the LNZ's (lnz.js readOddballzLnzModel): sizeDiffs, omitted, limbs, keyBalls, eyes, added;
//  state  the creature's BallState (its sprite +0xc79, zero but for the scales the creature sets, 10c0:0fcf):
//         scale (master, long word 7), axes {x, y, z} (long words 1, 3, 5), ballScale (long word 0x15), pan (9),
//         tilt (10), roll (11), head [w17, w18, w19], margin (0x28), eyeGrowth [w0x1c, w0x1d], areaGrowth (10 words at 0x30).
// Answers positions (x, y, z for every ball, 16-bit), radii, the bounds (left, top, right, bottom) and the depth range.
export function poseOddballzFrame(frame,ballz,model,state){
 const total=ballz.balls+ballz.added,{balls}=ballz;
 if(ballz.added<1||total>ODDBALLZ_MAX_BALLS)fail('The ballz has an invalid number of added balls.');
 const p=new Int16Array(3*ODDBALLZ_MAX_BALLS),radii=new Int16Array(ODDBALLZ_MAX_BALLS),shown=i=>i<balls||ballz.shown[i-balls]>0;
 p.set(frame.positions.subarray(0,3*balls));
 // Added balls: where their base ball is, plus their offset; a base that is an added ball of a group that is not
 // shown is passed over for its own base (the added-ball loop of 1030:4e80). One below 1 goes far away (0x5000).
 for(let j=0;j<ballz.added;j++){
  const at=3*(balls+j);
  if(ballz.shown[j]<1){p[at]=p[at+1]=p[at+2]=0x5000;continue;}
  const row=model.added[j]??fail(`The LNZ has no added ball ${j}.`);let base=row.base;
  for(let next=base;;){
   if(next<balls||ballz.groups[model.added[next-balls].group]!==0){base=next;break;}
   next=model.added[next-balls].base;
   if(next<0||next>=balls+model.added.length){base=row.base;break;}
  }
  if(base<0||base>=total)fail(`Added ball ${j} hangs on ball ${base}.`);
  p[at]=s16(ballz.offsets[3*j]+p[3*base]);p[at+1]=s16(ballz.offsets[3*j+1]+p[3*base+1]);p[at+2]=s16(ballz.offsets[3*j+2]+p[3*base+2]);
 }
 // The head turns about the neck (key ball at +0x2557) by three angles; the balls of [Head Balls] that are shown.
 const neck=model.keyBalls.neck,[a17,a18,a19]=(state.head??[0,0,0]).map(angle=>checkAngle(angle,'head'));
 if(neck>=0){
  const nx=p[3*neck],ny=p[3*neck+1],nz=p[3*neck+2];
  for(let i=0;i<total;i++){
   if(!ballz.limbs[8][i]||!shown(i))continue;
   const x=p[3*i]-nx,y=p[3*i+1]-ny,z=p[3*i+2]-nz;
   const a=(mul(C(a19),y)-mul(S(a19),x))>>8,b=(mul(S(a19),y)+mul(C(a19),x))>>8,c=(mul(C(a18),z)-mul(S(a18),a))>>8;
   p[3*i]=s16(((mul(S(a17),c)+mul(C(a17),b))>>8)+nx);p[3*i+1]=s16(((mul(S(a18),z)+mul(C(a18),a))>>8)+ny);p[3*i+2]=s16(((mul(C(a17),c)-mul(S(a17),b))>>8)+nz);
  }
 }
 // The scales: master plus each axis's own, in 256ths; the four turns, in this order: pan (z with x), roll (y with x),
 // tilt (z with y), then the ballz's own tilt. That last one is -7 from the constructor and leans with the line from
 // the neck to the butt (key ball +0x2567) of the frame as it was read: tilt - |64 - a| / 10 for a > 0, else
 // tilt - |a + 64| / 10, with a = pan + that line's angle brought into -128..128.
 const axes=state.axes??{x:0,y:0,z:0},sx=s32(state.scale+axes.x),sy=s32(state.scale+axes.y),sz=s32(state.scale+axes.z);
 const pan=checkAngle(state.pan??0,'pan'),tilt=checkAngle(state.tilt??0,'tilt'),roll=checkAngle(state.roll??0,'roll');
 let lean=ballz.tilt;
 if(lean!==0){
  let a=pan;const butt=model.keyBalls.butt;
  if(butt!==neck){if(butt<0||neck<0)fail('The LNZ names a butt or a neck ball without the other.');const dx=s16(frame.positions[3*butt]-frame.positions[3*neck]),dz=s16(frame.positions[3*butt+2]-frame.positions[3*neck+2]);if(dx||dz)a=s32(a+oddballzAngleOf(dx,dz));}
  a=oddballzWrapAngle(s16(a));
  lean=s16(lean-Math.trunc(Math.abs(a>0?64-a:a+64)/10));
  checkAngle(lean,'lean');
 }
 for(let i=0;i<total;i++){
  let x,y,z=0,radius=0;
  if(i<balls||ballz.shown[i-balls]>=0){
   x=mul(p[3*i],sx)>>8;y=mul(p[3*i+1],sy)>>8;z=mul(p[3*i+2],sz)>>8;
   let t=(mul(C(pan),z)-mul(S(pan),x))>>8;x=(mul(S(pan),z)+mul(C(pan),x))>>8;z=t;
   if(roll){t=(mul(C(roll),y)-mul(S(roll),x))>>8;x=(mul(S(roll),y)+mul(C(roll),x))>>8;y=t;}
   if(tilt){t=(mul(C(tilt),z)-mul(S(tilt),y))>>8;y=(mul(S(tilt),z)+mul(C(tilt),y))>>8;z=t;}
   if(lean){t=(mul(C(lean),z)-mul(S(lean),y))>>8;y=(mul(S(lean),z)+mul(C(lean),y))>>8;z=t;}
   radius=mul(state.ballScale,s16(model.sizeDiffs[i]+ballz.sizes[i]))>>9;
  }else{x=y=0x5000;z=i>0?p[3*i-1]:0;}
  // (A ball that is not shown keeps the depth of the ball before it: the program does not set it.)
  radii[i]=s16(radii[i]+radius);p[3*i]=s16(x);p[3*i+1]=s16(y);p[3*i+2]=s16(z);
 }
 // The frame's size changes: (size diff + size + change), times the ball scale's low word, kept to 16 bits, >> 9.
 for(const [ball,change] of frame.sizeChanges)radii[ball]=s16(Math.imul(s16(model.sizeDiffs[ball]+ballz.sizes[ball]+change),s16(state.ballScale)))>>9;
 // 1030:61a8: the eyes (+0x254b, +0x254d) grow by the state's words 0x1d and 0x1c, the balls of each of ten body areas
 // by its word from 0x30; no radius of the creature's own balls stays below 0.
 const [eyeLeft,eyeRight]=state.eyeGrowth??[0,0];
 if(model.eyes[0]>=0)radii[model.eyes[0]]=s16(radii[model.eyes[0]]+eyeRight);
 if(model.eyes[1]>=0)radii[model.eyes[1]]=s16(radii[model.eyes[1]]+eyeLeft);
 (state.areaGrowth??[]).forEach((growth,area)=>{if(growth)for(let i=0;i<balls;i++)if(ballz.limbs[area][i])radii[i]=s16(radii[i]+growth);});
 for(let i=0;i<balls;i++)if(radii[i]<0)radii[i]=0;
 // The bounds: every shown ball that is not omitted, its position plus and minus its radius (from 9999 and -9999,
 // DS:0dac), widened by margin + 5.
 let left=9999,top=9999,near=9999,right=-9999,bottom=-9999,far=-9999;
 for(let i=0;i<total;i++){
  if(!(i<balls||ballz.shown[i-balls]>0)||model.omitted[i])continue;
  const r=radii[i],x=p[3*i],y=p[3*i+1],z=p[3*i+2];
  left=Math.min(left,x-r);right=Math.max(right,x+r);top=Math.min(top,y-r);bottom=Math.max(bottom,y+r);near=Math.min(near,z-r);far=Math.max(far,z+r);
 }
 const margin=(state.margin??0)+5;
 return{count:total,positions:p.subarray(0,3*total),radii:radii.subarray(0,total),bounds:{left:s16(left-margin),top:s16(top-margin),right:s16(right+margin),bottom:s16(bottom+margin)},zMin:s16(near),zRange:s16(far-near)};
}
