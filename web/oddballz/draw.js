// How the original program draws a creature's frame (ODDBALLZ.WAD, XPLAT\XBALLZ.CPP, segment 1030; addresses are
// Ghidra selector:offset): the order its balls are drawn in and the shade each takes from its depth (1030:7a46), the
// colour a shade gives (1030:817b), and the frame itself (1030:81fe) with its lines (1030:96ee) and its pupils (the
// first part of 1030:8d82). State the ballz keeps from one frame to the next is in the draw state.
import {ODDBALLZ_RAMPS,drawOddballzBall,drawOddballzLine,x87Round,x87Double,x87Int,x87Mul,x87Div,x87Sqrt,x87Chop,x87Store} from './raster.js';
import {oddballzTextureFor} from './texture.js';
export {ODDBALLZ_RAMPS};
const s16=v=>(v<<16)>>16;
const fail=message=>{throw Error(message);};
// 1030:7a46's slope: fild [Z Shade Slope]; fdiv 50.0f; fadd 2.2; fstp qword.
const slopes=new Map();
export function oddballzShadeSlope(z){
 if(!slopes.has(z))slopes.set(z,x87Store(x87Round(x87Div(x87Int(z),x87Double(50))+x87Double(2.2))));
 return slopes.get(z);
}
// fild (d * 6); fmul slope; fild range; fdivp; __ftol.
const shadeQuotient=(d6,slope,range)=>x87Chop(x87Div(x87Mul(x87Int(d6),x87Double(slope)),x87Int(range)));
// What the ballz keeps between frames (constructor 1030:01d6, 1030:2154): the drawing order (this+0x16fd, every ball
// in its own place), each ball's shade (this+0x1c75, 0) and the depth it was shaded at (this+0x1f31, 9999). After the
// creature's groups are set up (1030:2ac7 sets this+0xdf6) the next frame's order is a full sort (1030:7a23).
export function createOddballzDrawState(){
 return{order:Int16Array.from({length:350},(_,i)=>i),shade:new Int16Array(350),depth:new Int16Array(350).fill(9999),full:true};
}
// 1030:7a46 (pose, threshold 4; 7a23 passes 0): the order is bubble-sorted far to near, two neighbours swapping only
// when the later one lies more than threshold deeper (16-bit difference), so balls within the threshold keep last
// frame's order. Then each shown ball's shade from its depth below the middle of the chest and the butt (key balls),
// d = z - mid: recomputed only when d moved more than 10 since it was last computed, as ftol(16-bit (d * 6) * slope /
// depth range), slope = [Z Shade Slope] / 50.0f + 2.2, kept to -6..6. Without a chest or a butt ball or with no depth
// range no shade changes. The eyes' and head's swap (both eyes in front of the head, and the jaw and chin balls named)
// and the tongue's order are not ported: they need the jaw and chin key balls, which the chosen creature lacks.
export function orderOddballzBalls(state,pose,ballz,model){
 const total=ballz.balls+ballz.added,{order}=state,z=i=>pose.positions[3*i+2],threshold=state.full?0:4;state.full=false;
 if(model.keyBalls.jaw>=0&&model.keyBalls.chin>=0&&model.keyBalls.head>=0&&model.eyes[0]>=0&&model.eyes[1]>=0)fail('The eyes\' and head\'s order (jaw and chin key balls) is not ported.');
 for(let swapped=true;swapped;){
  swapped=false;
  for(let i=1;i<total;i++)if(s16(z(order[i])-z(order[i-1]))>threshold){const t=order[i];order[i]=order[i-1];order[i-1]=t;swapped=true;}
 }
 const {chest,butt}=model.keyBalls,range=pose.zRange;
 if(chest<0||butt<0||range===0)return order.subarray(0,total);
 const mid=Math.trunc(s16(z(chest)+z(butt))/2),slope=oddballzShadeSlope(model.zShadeSlope);
 for(let i=0;i<total;i++){
  if(i>=ballz.balls&&ballz.shown[i-ballz.balls]<1)continue;
  const d=s16(z(i)-mid);
  if(Math.abs(s16(d-state.depth[i]))<=10)continue;
  state.shade[i]=Math.max(-6,Math.min(6,s16(shadeQuotient(s16(d*6),slope,range))));state.depth[i]=d;
 }
 return order.subarray(0,total);
}
// 1030:817b: a colour of the ramps moved by a shade, kept inside its own ramp; other colours stay (the 16-colour
// display's mode 4 does not shade; not ported).
export function shadeOddballzColour(colour,shade){
 const {first,length,count}=ODDBALLZ_RAMPS;
 if(colour<first||colour>=first+count*length)return colour;
 const ramp=Math.trunc((colour-first)/length),low=ramp*length+first;
 return Math.max(low,Math.min(low+length-1,s16(colour+shade)));
}
// 1030:81fe: one frame drawn on the surface. scene: tables (raster.js createOddballzSpanTables), index (the colour
// look-up, art.js colours.index), textures(n) (the 128 by 64 pixels of [Texture List] entry n, texture.js
// readOddballzTexture, or null). frame: pose (ballz.js poseOddballzFrame), ballz, model, drawState, point (where the
// sprite's corner is on the stage: a ball's centre is point + its position - the pose's left and top bounds), state
// (the BallState's words the drawing reads: margin 0x28, eyeWiden 0x20, eyelids [0x1e, 0x1f], lookMode 0x2f, look
// [0x2d, 0x2e]; all 0 for a creature standing as made). The original's hooks the BallState may hold (+0x52, +0x56,
// +0x96) are empty for a creature and not ported; it draws as described for its normal drawing (1080:11dc not 0).
// Per ball, far to near (orderOddballzBalls): a hidden added ball, an iris and a tongue ball (unless the tongue is out)
// are not drawn; nor a ball of drawOmitted. Before a ball, with [Draw Linez Before Ballz] (the default), each of its lines
// not yet drawn; the ball: a rectangle of its radius about its centre (an eye's widened by eyeWiden), its colour (the
// colour table's low byte) shaded by its shade, its outline colour, type and fuzz (+ extraFuzz + margin), its texture
// when its colour is 10..170; the nose and nostrils as type -3; then an eye's pupil; then, lines after balls, each line
// whose count of drawn ends reaches the ball's number of lines (a line can so be drawn twice).
export function drawOddballzBallzFrame(surface,{tables,index,textures},{pose,ballz,model,drawState,point,state={}}){
 const order=orderOddballzBalls(drawState,pose,ballz,model),{balls}=ballz,{keyBalls:k,eyes,irises}=model;
 const margin=state.margin??0,widen=state.eyeWiden??0,{left:boundsLeft,top:boundsTop}=pose.bounds,tongueOut=ballz.tongueOut===true;
 if(model.whiskers.length)fail('Whiskers (1040:3033) are not ported.');
 const shown=i=>i<balls||ballz.shown[i-balls]>0,centre=i=>[s16(point.x+pose.positions[3*i]-boundsLeft),s16(point.y+pose.positions[3*i+1]-boundsTop)];
 const textureFor=(ball,colour)=>{
  const n=model.textures[ball];if(n<0||colour<ODDBALLZ_RAMPS.first||colour>ODDBALLZ_RAMPS.textureLast)return null;
  const pixels=textures(n);return pixels?oddballzTextureFor(pixels,model.textureList[n].flag===0?1:0,colour):null;
 };
 const lineDone=new Uint16Array(350);
 // 1030:96ee: line n of [Linez] between its balls' centres, its half widths their radii times its thicknesses (percent),
 // drawn when either is above 1 (then at least 1); a colour of -1 is the start ball's (another below 0 the end ball's),
 // with that ball's texture, shaded by the two balls' mean shade; edge colours of -1 are the line's colour unless
 // textured.
 const line=n=>{
  const L=model.linez[n];if(!L)fail(`Line ${n} of a ball's list was not read.`);
  const {start:s,end:e}=L;
  if(!shown(s)||!shown(e)||!(tongueOut||s!==k.tongue1&&e!==k.tongue2))return;
  const [x1,y1]=centre(s),[x2,y2]=centre(e);if(x1===x2&&y1===y2)return;
  let r1=s16(Math.trunc(pose.radii[s]*L.startThickness/100)),r2=s16(Math.trunc(pose.radii[e]*L.endThickness/100));
  if(r1<=1&&r2<=1)return;
  r1=Math.max(1,r1);r2=Math.max(1,r2);
  const mean=Math.trunc(s16(drawState.shade[s]+drawState.shade[e])/2);
  let colour=L.colour,texture=null,{left,right}=L;
  if(colour<0){const owner=colour===-1?s:e;colour=shadeOddballzColour(model.colours[owner],mean);texture=textureFor(owner,colour);}
  else colour=shadeOddballzColour(colour,mean);
  if(right<0&&!texture)right=colour;if(left<0&&!texture)left=colour;
  drawOddballzLine(surface,{x1,y1,x2,y2,r1,r2,colour,left,right,texture,mode:model.lineMode},index);
 };
 for(const ball of order){
  if(!shown(ball))continue;
  if(ball>=balls)fail('Drawing an added ball is not ported.');
  if(!(tongueOut||ball!==k.tongue1&&ball!==k.tongue2)||ball===irises[0]||ball===irises[1]||model.drawOmitted[ball])continue;
  const r=pose.radii[ball],[cx,cy]=centre(ball),list=model.lineLists.subarray(4*ball,4*ball+4),eye=ball===eyes[0]||ball===eyes[1];
  if(model.linesBefore&&list.some(Boolean))for(const n of list)if(n&&!lineDone[n]){line(n);lineDone[n]=1;}
  const grow=widen&&eye?widen:0,block={left:cx-r-grow,top:cy-r-grow,right:cx+r+grow,bottom:cy+r+grow,colour:model.colours[ball]&255,edge:model.outlines[ball]&255,fuzz:s16(model.fuzz[ball]+model.extraFuzz[ball]+margin),texture:null,mode:model.circleMode};
  block.diameter=block.bottom-block.top;
  if(ball===k.nose||ball===k.nostril1||ball===k.nostril2)block.outlineType=-3;
  else{block.outlineType=model.outlineTypes[ball];block.colour=shadeOddballzColour(block.colour,drawState.shade[ball]);block.texture=textureFor(ball,block.colour);}
  drawOddballzBall(surface,tables,block,index);
  if(eye)drawPupil(surface,tables,index,pose,model,state,ball,r,cx,cy);
  if(!model.linesBefore){
   let count=0;while(count<4&&list[count])count++;
   for(let j=0;j<count;j++){const n=list[j];if(n&&++lineDone[n]>=count)line(n);}
  }
 }
}
// 1030:8d82, the pupil: the eye's iris ball (its first eye the first iris) gives the direction, (iris - eye) on the
// screen, plus the BallState's look offset (lookMode 1) or none (lookMode 2); its travel is the eye's radius less ftol(its
// radius * 0.63 (DS:0de6)); when the direction is longer than the travel (its length kept as a float) it is cut to the
// travel; then kept inside -travel..travel (open ends), and not above the eyelid. The pupil is a disc of the first iris
// ball's radius (at most the eye's radius - 2), at the eye's centre + the direction, one pixel left; shrunk by 2 a side
// when wider than 7; in [Pupil Color] (fixed up; default 0xf4) with a black edge, type -1, no fuzz. An eyelid (its word
// not 0) is not ported.
function drawPupil(surface,tables,index,pose,model,state,eye,r,cx,cy){
 const iris=eye===model.eyes[1]?model.irises[1]:model.irises[0],p=pose.positions;
 let dx=s16(-(p[3*eye]-p[3*iris])),dy=s16(-(p[3*eye+1]-p[3*iris+1]));
 const look=state.lookMode??0;
 if(look===1){dx=s16(dx+state.look[0]);dy=s16(dy+state.look[1]);}else if(look===2)dx=dy=0;
 const travel=s16(r-x87Chop(x87Mul(x87Int(pose.radii[eye]),x87Double(0.63))));
 const length=x87Store(x87Sqrt(x87Int(dx*dx+dy*dy)),24);
 if(travel<length){
  const cut=v=>s16(x87Chop(x87Div(x87Int(v*travel),x87Double(length))));
  dx=cut(dx);dy=cut(dy);
 }
 if(dx>=travel)dx=travel-1;if(-travel>=dx)dx=1-travel;
 if(dy>=travel)dy=travel-1;if(-travel>=dy)dy=1-travel;
 const lid=(state.eyelids??[0,0])[eye===model.eyes[1]?1:0];
 const floor=s16(Math.trunc(s16(Math.imul(s16(lid*2),travel))/100)-travel-1);
 if(dy<floor)dy=floor;
 let ir=pose.radii[model.irises[0]];
 if(r-2<ir){ir=r-2;if(ir<0)ir=0;}
 const ox=s16(cx+dx-1),oy=s16(cy+dy),rect=[ox-ir,oy-ir,ox+ir,oy+ir];
 if(rect[2]-rect[0]>7){rect[0]+=2;rect[1]+=2;rect[2]-=2;rect[3]-=2;}
 drawOddballzBall(surface,tables,{left:rect[0],top:rect[1],right:rect[2],bottom:rect[3],colour:model.pupilColour&255,edge:0xf4,outlineType:-1,diameter:rect[3]-rect[1],fuzz:0,texture:null,mode:model.circleMode},index);
 if(lid!==0)fail('Eyelids (1030:8d82) are not ported.');
}
