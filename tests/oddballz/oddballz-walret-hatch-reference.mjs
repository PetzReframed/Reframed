import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {oddballzCreatureDrawing} from '../../web/oddballz/creature.js';
import {copyOddballzDrawState,drawOddballzBallzFrame} from '../../web/oddballz/draw.js';
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');

// Independent first-start calculation for this pointer trace, including the
// hidden Cat's twelve positive-spread default factors before the inEgg roll.
export function expectedWalretHatch(pickupTick=3,releaseTick=24,{trayGreeting=false}={}){
 let seed=1;
 function rand(){seed=(Math.imul(seed,0x015a4e35)+1)>>>0;return (seed>>>16)&0x7fff;}
 for(let i=0;i<8*127*128/2+150;i++)rand(); // 1040:0e76 span jitter, then 1068:10d0.
 const factors=Array.from({length:12},()=>50+15-2*(rand()%15)); // 10c0:1a22 on the hidden model.
 // The fixed test date is past day two. With no saved slot and the Shelf open,
 // 10c0:4a4d checks the hunger roll before entering the egg state.
 if(rand()%101>=80)rand();
 let fear=factors[7];rand(); // First inEgg entry executes even with the crate still shut.
 let blinkCountdown=0,lidsClosed=false;
 for(let tick=1;tick<=5000;tick++){
  if(tick===pickupTick)rand(); // 1158:0608 pickup sound, before the Cat's update.
  // 10e0:0bea chooses the first new egg's greeting before blinking. Its ten-tick
  // delay lasts past pickup, when the loose egg suspends further tray calls.
  if(tick===1&&trayGreeting)rand();
  // 10e0:0983 runs before the in-egg decision, including on the hidden Cat.
  if(blinkCountdown>0)blinkCountdown--;
  else{blinkCountdown=lidsClosed?30+rand()%100:2+rand()%2;lidsClosed=!lidsClosed;}
  if(rand()%101>1||tick<pickupTick)continue;
  rand(); // Emotion 12 checks its extra-sound probability (10b8:0c83) on the hidden model.
  // 10d8:0386 and the egg wobble: the loop condition draws again on every check.
  for(let i=0;i<rand()%3+1;i++){}
  fear--;rand(); // Retail hatch selector chooses 5 or 20; either is nonzero.
  if(fear<50&&tick>=releaseTick)return tick;
 }
 throw Error('The original first-start RNG trace did not hatch Walret.');
}

// Recompose this stage from the original bottom-up PLAY/SHLF/egg images and
// the published Walret pose. The actor rasterizer is shared; stage traversal,
// tile addressing, frame placement, slot selection and palette expansion are independent.
export function expectedWalretPixels(scene,being,{width,height}={width:1280,height:757},{x,y}={x:922,y:440},stageState={}){
 const pixels=new Uint8Array(width*height),surface={width,height,pixels};
 const tile=scene.tile;
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  pixels[y*width+x]=tile.pixels[(tile.height-1-y%tile.height)*tile.stride+x%tile.width];
 }
 const {walretHome=false,looseEgg=null,funnel=null,eggInFront=true}=stageState;
 const clear=scene.colours.index(253),shelf=scene.shelf,home=scene.eggs.filter(e=>e.tray===1&&(walretHome||e.slot!==7)).sort((a,b)=>a.slot-b.slot);
 const paintSource=scene.colours.index(250),initialPaint=scene.colours.index(82);
 function stampAt(frame,left,top,paint=false){
  for(let y=0;y<frame.height;y++)for(let x=0;x<frame.width;x++){
   const px=left+x,py=top+y,value=frame.pixels[(frame.height-1-y)*frame.stride+x];
   if(px>=0&&px<width&&py>=0&&py<height&&value!==clear)pixels[py*width+px]=paint&&value===paintSource?initialPaint:value;
  }
 }
 function stamp(frame,at=frame,paint=false){stampAt(frame,x+at.left-29,y+at.top-24,paint);}
 const slot=egg=>'Egg'+'ABCDEFGHIJKL'[egg.slot-1];
 if(funnel)stampAt(scene.funnel.named('FunlA'),funnel.left,funnel.top);
 else stamp(shelf.named('Shlf_FnlA'));
 stamp(shelf.named('ShlfA'));
 for(const egg of home)stamp(shelf.named(slot(egg)+'_Shadow'));
 // 1150:353d applies the initial paint selector 7 to the Dropper and its swatch:
 // source index 250 becomes 10 + 7 * 10 + 2 on these two stock images.
 for(const name of ['RGunA','BallA','MagnA','MoleA','JackA','WindA','FireA','BarsA','LPopA','GJarA','SwchA','DropA','ViewA']){
  const frame=shelf.named(name);
  stamp(frame,frame,name==='DropA'||name==='ViewA');
 }
 for(const egg of home)stamp(egg.filmstrip.named('PutAwayA'),shelf.named(slot(egg)));
 function stampLooseEgg(){
  const strip=scene.eggs.find(e=>e.code==='WA').filmstrip;
  stampAt(strip.frames[looseEgg.frame],looseEgg.left,looseEgg.top);
 }
 if(looseEgg&&!eggInFront)stampLooseEgg();
 if(being){
  const before=sha(pixels),actor=oddballzCreatureDrawing(being);
  drawOddballzBallzFrame(surface,being.scene,{...actor,drawState:copyOddballzDrawState(actor.drawState)});
  assert.notEqual(sha(pixels),before,'Walret contributes visible stage pixels');
 }
 if(looseEgg&&eggInFront)stampLooseEgg();
 const rgba=new Uint8Array(pixels.length*4);
 for(let i=0;i<pixels.length;i++){
  const at=3*pixels[i];rgba[4*i]=scene.rgb[at];rgba[4*i+1]=scene.rgb[at+1];rgba[4*i+2]=scene.rgb[at+2];rgba[4*i+3]=255;
 }
 return rgba;
}
