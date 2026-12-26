// How the original program draws a creature's frame (ODDBALLZ.WAD, XPLAT\XBALLZ.CPP, segment 1030; addresses are
// Ghidra selector:offset): the order its balls are drawn in and the shade each takes from its depth (1030:7a46), the
// colour a shade gives (1030:817b), and the frame itself (1030:81fe) with its lines (1030:96ee) and its pupils (the
// 1030:8d82). State the ballz keeps from one frame to the next is in the draw state.
import {ODDBALLZ_RAMPS,createOddballzRandom,drawOddballzBall,drawOddballzBallPen,drawOddballzLine,x87Round,x87Double,x87Int,x87Mul,x87Div,x87Sqrt,x87Chop,x87Store} from './raster.js';
import {oddballzTextureFor} from './texture.js';
import {oddballzAngleOf,oddballzWrapAngle} from './ballz.js';
export {ODDBALLZ_RAMPS};
const s16=v=>(v<<16)>>16;
const fail=message=>{throw Error(message);};
// 1030:8d82 shares its last eye orientation across models (DS:0dcc).
const sharedEyelid={angle:0};
export const oddballzEyelidAngle=()=>sharedEyelid.angle;
// 1030:7a46's slope: fild [Z Shade Slope]; fdiv 50.0f; fadd 2.2; fstp qword.
const slopes=new Map();
export function oddballzShadeSlope(z){
 if(!slopes.has(z))slopes.set(z,x87Store(x87Round(x87Div(x87Int(z),x87Double(50))+x87Double(2.2))));
 return slopes.get(z);
}
// fild (d * 6); fmul slope; fild range; fdivp; __ftol.
function shadeQuotient(d6,slope,range){
 // Both operands of the product are exact doubles. With two rounded
 // operations, four double epsilons cover the error of both the double
 // and extended-precision paths. Outside that band they truncate alike.
 if(Number.isSafeInteger(range)){
  const q=d6*slope/range;
  if(Math.abs(q-Math.round(q))>4*Number.EPSILON*Math.abs(q))return Math.trunc(q);
 }
 return x87Chop(x87Div(x87Mul(x87Int(d6),x87Double(slope)),x87Int(range)));
}
// What the ballz keeps between frames (constructor 1030:01d6, 1030:2154): the drawing order (this+0x16fd, every ball
// in its own place), each ball's shade (this+0x1c75, 0) and the depth it was shaded at (this+0x1f31, 9999). After the
// creature's groups are set up (1030:2ac7 sets this+0xdf6) the next frame's order is a full sort (1030:7a23).
export function createOddballzDrawState(random=createOddballzRandom()){
 return{order:Int16Array.from({length:350},(_,i)=>i),shade:new Int16Array(350),depth:new Int16Array(350).fill(9999),full:true,whiskerPhase:0,random};
}
// An independent reference draw starts at the same depth order and random state.
export function copyOddballzDrawState(state,random=createOddballzRandom(state.random.state)){
 return {...state,order:state.order.slice(),shade:state.shade.slice(),depth:state.depth.slice(),random};
}

// 1040:3033 advances the shared clock after both endpoint checks.
function whiskerEndY(endY,clock){
 // DS:1258 counts accepted strokes. DS:125a/125c both contain six.
 if(clock.whiskerPhase++>=30)endY=s16(endY+s16(clock.random.next())%5-2);
 if(clock.whiskerPhase===36)clock.whiskerPhase=0;
 return endY;
}
// Advance one column on every iteration, including steep segments. The
// end pixel is excluded. For a work tile, only copied pixels reach the stage.
function drawWhisker(surface,x,y,endX,endY,radius,ink,clip){
 const {width,pixels}=surface;
 const dx=s16(endX-x),dy=s16(endY-y);
 const slope=dy===0?1000:Math.abs(Math.trunc(dx/dy));
 const stepX=x<endX?1:-1,stepY=y>endY?-1:1;
 const inset=Math.trunc(s16(2*Math.max(0,radius))/4);
 let remaining=slope;
 for(let i=0;i<Math.abs(dx);i++){
  if(i>=inset&&(!clip||(x>=clip.left&&x<clip.right&&y>=clip.top&&y<clip.bottom)))pixels[y*width+x]=ink;
  x+=stepX;
  if(remaining--===0){y+=stepY;remaining=slope;}
 }
}
function whiskerFits(x,y,endX,endY,left,top,width,height){
 return Math.min(x,endX)>=left+3&&Math.max(x,endX)<=left+width-3&&
  Math.min(y,endY)>=top+3&&Math.max(y,endY)<=top+height-3;
}
// 1030:81fe and 1030:96ee read the same pair of Ballz WORDs. Older
// standalone frame callers supplied the tongue state as a single boolean.
function tongueVisible(ballz){
 return (ballz.field14ea??1)!==0&&(ballz.field14ec??Number(ballz.tongueOut===true))!==0;
}
function visibleBall(ball,ballz,model,lightsOn,tongueOut){
 const {keyBalls:k,eyes,irises}=model;
 if(ball>=ballz.balls&&!(ballz.shown[ball-ballz.balls]>0))return false;
 if((!tongueOut&&(ball===k.tongue1||ball===k.tongue2))||ball===irises[0]||ball===irises[1])return false;
 return lightsOn||((ball===eyes[0]||ball===eyes[1])&&ball!==k.nose&&ball!==k.nostril1&&ball!==k.nostril2);
}
// 1080:19f5 full redraw. The shared phase advances tile first, then actor,
// anchor depth and authored row. Only the middle 768 pixels of each work
// surface reach the stage. Store the accepted strokes for their anchor pass.
export function prepareOddballzStageWhiskers(surface,actors,lightsOn,clock){
 for(const {frame} of actors.values()){
  const {model,pose,ballz,point,drawState}=frame;
  const tongueOut=tongueVisible(ballz);
  frame.whiskerOrder=orderOddballzBalls(drawState,pose,ballz,model);
  const strokes=frame.stageWhiskers=new Map();
  const centre=(ball,axis)=>s16((axis?point.y-pose.bounds.top:point.x-pose.bounds.left)+pose.positions[3*ball+axis]);
  for(const ball of frame.whiskerOrder){
   if(!visibleBall(ball,ballz,model,lightsOn,tongueOut)||model.drawOmitted[ball])continue;
   for(const row of model.whiskers)if(row.start===ball){
    if(!strokes.has(ball))strokes.set(ball,[]);
    strokes.get(ball).push({x:centre(ball,0),y:centre(ball,1),endX:centre(row.end,0),endY:centre(row.end,1),colour:row.colour,tiles:[]});
   }
  }
 }
 for(let top=0;top<surface.height;top+=768)for(let left=0;left<surface.width;left+=768){
  const right=left+768,bottom=top+768;
  const clip={left,top,right:Math.min(surface.width,right),bottom:Math.min(surface.height,bottom)};
  for(const {frame,rect} of actors.values()){
   if(Math.max(left,rect.left)>=Math.min(right,rect.right)||Math.max(top,rect.top)>=Math.min(bottom,rect.bottom))continue;
   for(const rows of frame.stageWhiskers.values())for(const row of rows){
    if(whiskerFits(row.x,row.y,row.endX,row.endY,left-128,top-128,1024,1024))
     row.tiles.push({clip,endY:whiskerEndY(row.endY,clock)});
   }
  }
 }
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
// (the BallState's words the drawing reads: margin 0x28, eyeWiden 0x20, eyelids [0x1e, 0x1f], eyelidTilts [0x1a,0x1b], lookMode 0x2f, look
// [0x2d, 0x2e]; all 0 for a creature standing as made). An attached Food uses the per-ball +0x96 callback.
// Per ball, far to near (orderOddballzBalls): a hidden added ball, an iris and a tongue ball (unless the tongue is out)
// are not drawn; nor a ball of drawOmitted. Before a ball, with [Draw Linez Before Ballz] (the default), each of its lines
// not yet drawn; the ball: a rectangle of its radius about its centre (an eye's widened by eyeWiden), its colour (the
// colour table's low byte) shaded by its shade, its outline colour, type and fuzz (+ extraFuzz + margin), its texture
// when its colour is 10..170; the nose and nostrils as type -3; then an eye's pupil; then, lines after balls, each line
// whose count of drawn ends reaches the ball's number of lines (a line can so be drawn twice).
const lineDonePool=[];
let lineDoneDepth=0;

export function drawOddballzBallzFrame(surface,{tables,index,textures},{pose,ballz,model,drawState,point,state={},whiskerOrder,stageWhiskers,attachedBall,drawAttachment},lightsOn=true,whiskerClock=drawState){
 const order=whiskerOrder??orderOddballzBalls(drawState,pose,ballz,model),{balls}=ballz,{keyBalls:k,eyes}=model;
 const margin=state.margin??0,widen=state.eyeWiden??0,{left:boundsLeft,top:boundsTop}=pose.bounds,tongueOut=tongueVisible(ballz);
 const {positions,radii}=pose,offsetX=point.x-boundsLeft,offsetY=point.y-boundsTop;
 const shown=i=>i<balls||ballz.shown[i-balls]>0;
 const centreX=i=>s16(offsetX+positions[3*i]),centreY=i=>s16(offsetY+positions[3*i+1]);
 const textureFor=(ball,colour)=>{
  if(colour<ODDBALLZ_RAMPS.first||colour>ODDBALLZ_RAMPS.textureLast)return null;
  //Actual bodies realize1030:1dd2 at setup/reload. Drawing uses the captured
  //texture owner/flag, not a later edit of model texture indices or names.
  if(ballz.materialsReady){const owner=ballz.materialTextures[ball];return owner?oddballzTextureFor(owner.pixels,ballz.textureFlags[ball]===0?1:0,colour):null;}
  //Existing standalone raster callers may provide geometry without setup.
  const n=model.textures[ball];if(n<0)return null;
  const pixels=textures(n);return pixels?oddballzTextureFor(pixels,model.textureList[n].flag===0?1:0,colour):null;
 };
 const lineDone=lightsOn?(lineDonePool[lineDoneDepth++]??=new Uint16Array(350)).fill(0):null;
 const linePen={x1:0,y1:0,x2:0,y2:0,r1:0,r2:0,colour:0,left:0,right:0,texture:null,mode:model.lineMode};
 const ballPen={left:0,top:0,right:0,bottom:0,colour:0,edge:0,outlineType:0,diameter:0,fuzz:0,texture:null,mode:model.circleMode};
 // 1030:96ee: line n of [Linez] between its balls' centres, its half widths their radii times its thicknesses (percent),
 // drawn when either is above 1 (then at least 1); a colour of -1 is the start ball's (another below 0 the end ball's),
 // with that ball's texture, shaded by the two balls' mean shade; edge colours of -1 are the line's colour unless
 // textured.
 // 1030:89d8 and the line pen at 1030:96ee test added-ball +a882.
 const coatBall=ball=>ball<balls||model.added[ball-balls].group===0;
 const line=n=>{
  const L=model.linez[n];if(!L)fail(`Line ${n} of a ball's list was not read.`);
  const {start:s,end:e}=L;
  if(!shown(s)||!shown(e)||!(tongueOut||s!==k.tongue1&&e!==k.tongue2))return;
  const x1=centreX(s),y1=centreY(s),x2=centreX(e),y2=centreY(e);if(x1===x2&&y1===y2)return;
  let r1=s16(Math.trunc(radii[s]*L.startThickness/100)),r2=s16(Math.trunc(radii[e]*L.endThickness/100));
  if(r1<=1&&r2<=1)return;
  if(r1<1)r1=1;if(r2<1)r2=1;
  const mean=Math.trunc(s16(drawState.shade[s]+drawState.shade[e])/2);
  let colour=L.colour,texture=null,{left,right}=L;
  if(colour<0){const owner=colour===-1?s:e;colour=shadeOddballzColour(model.colours[owner],mean);texture=textureFor(owner,colour);}
  else colour=shadeOddballzColour(colour,mean);
  if(right<0&&!texture)right=colour;if(left<0&&!texture)left=colour;
  if(ballz.textureOverride&&coatBall(s)&&coatBall(e)){colour=1;left=right=-1;texture=ballz.textureOverride;}
  linePen.x1=x1;linePen.y1=y1;linePen.x2=x2;linePen.y2=y2;linePen.r1=r1;linePen.r2=r2;
  linePen.colour=colour;linePen.left=left;linePen.right=right;linePen.texture=texture;linePen.mode=model.lineMode;
  drawOddballzLine(surface,linePen,index);
 };
 try{
  for(const ball of order){
   if(!visibleBall(ball,ballz,model,lightsOn,tongueOut))continue;
   if(model.drawOmitted[ball]){
    if(lightsOn&&ball===attachedBall)drawAttachment();
    continue;
   }
   const eye=ball===eyes[0]||ball===eyes[1],nose=ball===k.nose||ball===k.nostril1||ball===k.nostril2;
   const r=radii[ball],cx=centreX(ball),cy=centreY(ball),links=model.lineLists,firstLink=4*ball;
   // 1030:81fe checks LNZ +7881 before the pre-ball line pass. Snow sets
   // this word for its impact animation and clears it when returned to Limbo.
   if(lightsOn&&!model.field7881&&model.linesBefore)for(let j=0;j<4;j++){
    const n=links[firstLink+j];if(n&&!lineDone[n]){line(n);lineDone[n]=1;}
   }
   const grow=widen&&eye?widen:0;
   const block=eye?{left:cx-r-grow,top:cy-r-grow,right:cx+r+grow,bottom:cy+r+grow,colour:model.colours[ball]&255,edge:model.outlines[ball]&255,outlineType:0,diameter:0,fuzz:s16(model.fuzz[ball]+model.extraFuzz[ball]+margin),texture:null,mode:model.circleMode}:ballPen;
   if(!eye){
    block.left=cx-r;block.top=cy-r;block.right=cx+r;block.bottom=cy+r;
    block.colour=model.colours[ball]&255;block.edge=model.outlines[ball]&255;
    block.fuzz=s16(model.fuzz[ball]+model.extraFuzz[ball]+margin);block.texture=null;block.mode=model.circleMode;
   }
   block.diameter=block.bottom-block.top;
   if(nose)block.outlineType=-3;
   else{block.outlineType=model.outlineTypes[ball];block.colour=shadeOddballzColour(block.colour,drawState.shade[ball]);block.texture=textureFor(ball,block.colour);}
   if(ballz.textureOverride&&!eye&&!nose&&coatBall(ball)){
    block.outlineType=-1;block.colour=1;block.texture=ballz.textureOverride;
   }
   // drawPupil reads the eye's original rectangle and diameter below. All other blocks are private to this call.
   if(eye)drawOddballzBall(surface,tables,block,index);
   else drawOddballzBallPen(surface,tables,block,index);
   // 1030:8b00..8baa draws each attached whisker immediately after its anchor.
   if(stageWhiskers){
    const rows=stageWhiskers.get(ball);
    if(rows)for(const row of rows)for(const tile of row.tiles)drawWhisker(surface,cx,cy,row.endX,tile.endY,r,index(row.colour),tile.clip);
   }else for(const whisker of model.whiskers){
    if(whisker.start!==ball)continue;
    const endX=centreX(whisker.end),endY=centreY(whisker.end);
    const ink=index(whisker.colour);
    if(whiskerFits(cx,cy,endX,endY,0,0,surface.width,surface.height))drawWhisker(surface,cx,cy,endX,whiskerEndY(endY,whiskerClock),r,ink,null);
   }
   if(lightsOn&&ball===attachedBall)drawAttachment();
   if(eye)drawPupil(surface,tables,index,pose,model,state,ball,r,cx,cy,block,lightsOn,drawState.eyelidMemory??sharedEyelid);
   if(lightsOn&&!model.linesBefore){
    let count=0;while(count<4&&links[firstLink+count])count++;
    for(let j=0;j<count;j++){const n=links[firstLink+j];if(n&&++lineDone[n]>=count)line(n);}
   }
  }
 }finally{
  if(lineDone)lineDoneDepth--;
 }
}
// 1030:8d82, the pupil: the eye's iris ball (its first eye the first iris) gives the direction, (iris - eye) on the
// screen, plus the BallState's look offset (lookMode 1) or none (lookMode 2); its travel is the eye's radius less ftol(its
// radius * 0.63 (DS:0de6)); when the direction is longer than the travel (its length kept as a float) it is cut to the
// travel; then kept inside -travel..travel (open ends), and not above the eyelid. The pupil is a disc of the first iris
// ball's radius (at most the eye's radius - 2), at the eye's centre + the direction, one pixel left; shrunk by 2 a side
// when wider than 7; in [Pupil Color] (fixed up; default 0xf4) with a black edge, type -1, no fuzz. The eyelid covers
// the original eye rectangle after the pupil; its tilt diminishes as the lid closes.
function drawPupil(surface,tables,index,pose,model,state,eye,r,cx,cy,eyeRect,lightsOn,eyelidMemory){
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
 const ox=s16(cx+dx-1),oy=s16(cy+dy);
 let pLeft=ox-ir,pTop=oy-ir,pRight=ox+ir,pBottom=oy+ir;
 if(pRight-pLeft>7){pLeft+=2;pTop+=2;pRight-=2;pBottom-=2;}
 drawOddballzBallPen(surface,tables,{left:pLeft,top:pTop,right:pRight,bottom:pBottom,colour:model.pupilColour&255,edge:0xf4,outlineType:-1,diameter:pBottom-pTop,fuzz:0,texture:null,mode:model.circleMode},index);
 if(lid!==0){
  const nose=model.keyBalls.nose;if(nose<0||nose*3+2>=p.length)fail('Eyelid orientation requires a valid nose ball (1030:8d82).');
  const a=model.eyes[0]*3,b=model.eyes[1]*3,vector=axis=>s16(p[nose*3+axis]-s16(p[b+axis]+Math.trunc(s16(p[a+axis]-p[b+axis])/2))),nx=vector(0),ny=vector(1),abs=v=>s16(v<0?-v:v);
  let angle=abs(nx)<2&&abs(ny)<2?0:s16(-oddballzAngleOf(nx,ny));
  const previous=eyelidMemory.angle;
  if((angle>0)!==(previous>0)&&abs(angle)>64&&abs(previous)>64&&abs(s16(abs(angle)-abs(previous)))<20)angle=previous;
  eyelidMemory.angle=angle;
  // Native computes two inverse-distance caches here, but neither contributes
  // to the angle or pixels below (95a3..9615). No unused caches are retained.
  const tilts=state.eyelidTilts??[0,0],tilt=eye===model.eyes[1]?tilts[0]:s16(-tilts[1]);
  angle=oddballzWrapAngle(Math.trunc(s16(Math.imul(s16(angle+tilt),s16(100-lid)))/100));
  const diameter=Math.trunc(s16(Math.imul(s16(eyeRect.bottom-eyeRect.top),lid))/100);
  drawOddballzBall(surface,tables,{...eyeRect,colour:lightsOn?model.eyelidColour&255:244,edge:244,outlineType:-2,diameter,fuzz:0,angle,texture:null},index);
 }
}
