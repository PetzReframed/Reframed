// The original Zott ANT model rendered by the shared Oddballz ball/line renderer.
// Petz supplies every animation phase. This adapter owns no clock or simulation.
import {emptyOddballzLnzModel} from '../oddballz/lnz.js';
import {createOddballzBallz,paintOddballzBall,paintableBalls,poseOddballzFrame,oddballzWrapAngle} from '../oddballz/ballz.js';
import {createOddballzDrawState,drawOddballzBallzFrame} from '../oddballz/draw.js';
import {createOddballzSpanTables,createOddballzRandom} from '../oddballz/raster.js';

const ANT_COUNT=4,LENGTH=18,SAMPLES=4,TILT=-24;
function restore(value,template){
 if(ArrayBuffer.isView(template))return new template.constructor(value);
 if(Array.isArray(value))return value.map((row,i)=>restore(row,template?.[i]));
 if(value&&typeof value==='object')return Object.fromEntries(Object.entries(value).map(([key,row])=>[key,restore(row,template?.[key])]));
 return value;
}
function facing(frame,model,heading){
 const p=frame.positions,head=model.keyBalls.head,butt=model.keyBalls.butt;
 const angle=Math.atan2(p[3*head+2]-p[3*butt+2],p[3*head]-p[3*butt]);
 // The ground is foreshortened by the view tilt. Correct the pan so that the
 // head points along the actual screen-space path, including vertical paths.
 const target=Math.atan2(Math.sin(heading)/Math.sin(TILT*Math.PI/128),Math.cos(heading));
 return oddballzWrapAngle(Math.round((angle-target)*128/Math.PI));
}
function rgbaFrame(surface,palette,pose,model){
 const {width:sw,height:sh,pixels}=surface,width=Math.ceil(sw/SAMPLES),height=Math.ceil(sh/SAMPLES);
 const rgba=new Uint8ClampedArray(width*height*4);
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  let count=0,red=0,green=0,blue=0;
  for(let dy=0;dy<SAMPLES;dy++)for(let dx=0;dx<SAMPLES;dx++){
   const sx=x*SAMPLES+dx,sy=y*SAMPLES+dy;
   if(sx>=sw||sy>=sh)continue;
   const index=pixels[sy*sw+sx];if(index===255)continue;
   count++;red+=palette[index*3];green+=palette[index*3+1];blue+=palette[index*3+2];
  }
  if(count){const at=(y*width+x)*4;rgba[at]=red/count;rgba[at+1]=green/count;rgba[at+2]=blue/count;rgba[at+3]=255*count/(SAMPLES*SAMPLES);}
 }
 const p=pose.positions,{left,top}=pose.bounds,chest=model.glueBall,{head,butt}=model.keyBalls,mouth=model.keyBalls.nose>=0?model.keyBalls.nose:head;
 // These six authored endpoints are the ant form's three pairs of feet.
 const ground=Math.max(...[41,42,63,64,34,35].map(ball=>p[3*ball+1]));
 return {width,height,rgba,anchorX:(p[3*chest]-left)/SAMPLES,anchorY:(ground-top)/SAMPLES,
  mouthX:(p[3*mouth]-left)/SAMPLES,mouthY:(p[3*mouth+1]-top)/SAMPLES,
  headX:(p[3*head]-left)/SAMPLES,headY:(p[3*head+1]-top)/SAMPLES,
  buttX:(p[3*butt]-left)/SAMPLES,buttY:(p[3*butt+1]-top)/SAMPLES};
}

// frame(index,{heading,phase,walking,carrying,scale}) returns an RGBA tile and
// local body/mouth anchors. Heading is screen-space radians, zero to the right.
// Phase counts native Petz updates, never presentation frames or elapsed time.
export function createBackyardAntModel(packet){
 if(packet?.format!=='reframed-backyard-ant-model'||packet.version!==1||packet.source!=='ZOTT/ANT')throw Error('Unsupported backyard ant model.');
 if(packet.header?.balls!==67||!packet.frames?.length||packet.frames.length>64||packet.palette?.length!==768||packet.index?.length!==256||!packet.walk?.length||!packet.carry?.length)throw Error('Incomplete backyard ant model.');
 const frames=packet.frames.map(frame=>{
  if(frame.positions?.length!==201)throw Error('Invalid backyard ant animation frame.');
  return {...frame,positions:Int16Array.from(frame.positions)};
 });
 const palette=Uint8Array.from(packet.palette),indices=Uint8Array.from(packet.index),tables=createOddballzSpanTables();
 const textures=packet.textures.map(pixels=>Uint8Array.from(pixels));
 const owners=Array.from({length:ANT_COUNT},(_,i)=>{
  const model=restore(packet.model,emptyOddballzLnzModel()),ballz=createOddballzBallz(packet.header,model);
  // The importer has already applied the inherited model's geometric shaping.
  ballz.fresh=false;ballz.tilt=0;
  for(const ball of paintableBalls(ballz,model))paintOddballzBall({model,ballz},ball,2);
  const drawState=createOddballzDrawState(createOddballzRandom(i+1));drawState.eyelidMemory={angle:0};
  const first=frames[packet.walk[0]],reference=poseOddballzFrame(first,ballz,model,{scale:256,ballScale:256,pan:facing(first,model,0),tilt:TILT});
  const units=LENGTH*256/(reference.bounds.right-reference.bounds.left-10);
  return {model,ballz,drawState,units,key:null,result:null};
 });
 return {frame(index,{heading=0,phase=0,walking=true,carrying=false,scale=1}={}){
  const owner=owners[index];if(!owner)throw Error('A backyard ant frame requires an index from 0 to 3.');
  if(!Number.isFinite(heading)||!Number.isFinite(phase)||!Number.isFinite(scale)||scale<=0||scale>4)throw Error('Invalid backyard ant pose.');
  const sequence=carrying?packet.carry:packet.walk,step=walking?((Math.floor(phase)%sequence.length)+sequence.length)%sequence.length:0;
  const frame=frames[sequence[step]],pan=facing(frame,owner.model,heading),size=Math.max(1,Math.round(owner.units*SAMPLES*scale));
  const key=[sequence[step],pan,size].join('/');if(key===owner.key)return owner.result;
  const state={scale:size,ballScale:size,pan,tilt:TILT},pose=poseOddballzFrame(frame,owner.ballz,owner.model,state);
  const width=pose.bounds.right-pose.bounds.left,height=pose.bounds.bottom-pose.bounds.top;
  if(width<1||height<1||width>384||height>384)throw Error('The backyard ant pose exceeds its small drawing surface.');
  const surface={width,height,pixels:new Uint8Array(width*height).fill(255)};
  drawOddballzBallzFrame(surface,{tables,index:n=>indices[n],textures:n=>textures[n]??textures[0]},
   {pose,ballz:owner.ballz,model:owner.model,drawState:owner.drawState,point:{x:0,y:0},state});
  owner.key=key;owner.result=rgbaFrame(surface,palette,pose,owner.model);return owner.result;
 }};
}
