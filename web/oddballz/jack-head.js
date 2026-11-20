import {createOddballzSprite,setOddballzSpriteRect,spriteCenterHalf} from './egg.js';
import {initializeOddballzNamedPhysicalOwner,putOddballzPhysicalInLimbo} from './physical-owner.js';
import {drawOddballzFrame} from './playpen.js';

const word=n=>n<<16>>16;

// 1140:16e5/1797. Head borrows Jack's Filmstrip owner, including its asset.
export function createOddballzJackHead(resources,context){
 const head=createOddballzSprite(37);
 head.takeable=0;
 initializeOddballzNamedPhysicalOwner(head,37,'Head',resources,context);
 if(context.retail)head.player=context.resolveSprite(20).player;
 putOddballzPhysicalInLimbo(head,1,context);
 // 1140:180d stores two separate rectangles, then publishes the union of
 // the head and a two-pixel box at the center of the body.
 head.updateFrame=(body,face,frame)=>{
  Object.assign(head.bodyRect??={},body);Object.assign(head.headRect??={},face);head.headFrame=word(frame);
  const x=spriteCenterHalf(body.left,body.right),y=spriteCenterHalf(body.top,body.bottom);
  setOddballzSpriteRect(head,{left:Math.min(word(x-1),face.left),top:Math.min(word(y-1),face.top),
   right:Math.max(word(x+1),face.right),bottom:Math.max(word(y+1),face.bottom)},context.stage);
 };
 return head;
}

// 1040:40e1. Trace one ellipse quadrant, stamping a 2x2 dot every fourth
// iteration. The counter carries across the transition between regions.
function drawSpring(surface,bodyX,bodyY,faceX,faceY,colour){
 const dx=word(bodyX-faceX),dy=word(bodyY-faceY),a=Math.imul(dx,dx),b=Math.imul(dy,dy);
 let x=0,y=dy,count=0;
 const dot=()=>{
  if(++count%4!==0)return;
  const left=faceX+(bodyX<faceX?-x:x),top=bodyY-y;
  for(let row=Math.max(0,top);row<Math.min(surface.height,top+2);row++){
   const start=row*surface.width;
   for(let col=Math.max(0,left);col<Math.min(surface.width,left+2);col++)surface.pixels[start+col]=colour;
  }
 };
 let decision=(b-Math.imul(a,y)+Math.trunc(a/4))|0;
 while(Math.imul(x+1,b)<(y-.5)*a){
  const delta=Math.imul(2*x+3,b);
  if(decision>=0){decision+=(delta+Math.imul(2-2*y,a))|0;y--;}
  else decision+=delta;
  x++;dot();
 }
 decision=b*(x+.5)*(x+.5)+Math.imul(Math.imul(y-1,y-1),a)-Math.imul(a,b);
 while(y>0){
  const delta=Math.imul(3-2*y,a);
  if(decision<0){decision+=(delta+Math.imul(2*x+2,b))|0;x++;}
  else decision+=delta;
  y--;dot();
 }
}

// Jack's draw calls 1140:198c. Head's independent stage draw is a RETF.
export function drawOddballzJackHead(head,surface,colours,originX=0,originY=0){
 const body=head.bodyRect,face=head.headRect;
 drawSpring(surface,word(spriteCenterHalf(body.left,body.right)+7-originX),word(spriteCenterHalf(body.top,body.bottom)+5-originY),
  word(spriteCenterHalf(face.left,face.right)-originX),word(spriteCenterHalf(face.top,face.bottom)+8-originY),colours.index(244));
 drawOddballzFrame(surface,head.player.strip.frames[head.headFrame],face.left-originX,face.top-originY,colours.index(253));
}
