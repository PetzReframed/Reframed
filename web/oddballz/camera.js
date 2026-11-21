import {oddballzCreatureDrawing} from './creature.js';
import {encodePhotoRgbPng} from '../shared/browser-photo-encoding.js';
import {createOddballzBallzCaptureSurface} from './art.js';
import {drawOddballzBallzFrame} from './draw.js';
import {createOddballzSurface,drawOddballzFrame} from './playpen.js';
import {drawOddballzPopBox} from './pop-box.js';

const word=value=>value<<16>>16;
export const hasOddballzPhotoResources=scene=>Boolean(scene.creatures?.size&&scene.drawing&&scene.eggs.length);

function union(a,b){
 return {left:Math.min(a.left,b.left),top:Math.min(a.top,b.top),
  right:Math.max(a.right,b.right),bottom:Math.max(a.bottom,b.bottom)};
}

// 11b8:5607..5916. These are the two separate RECTs and the optional
// sprites passed to the hatched Cat's Ballz capture (+3c at 59fd).
// toys (port addition, the Toyz box of the Petz Photo dialog, shared/browser-photo-options.js): false leaves the
// overlapping shelf toy out, so the photo is the Cat's own rectangle with what it holds.
export function prepareOddballzCatPhoto(world,{toys=true}={}){
 const cat=world.cat,catRect={...cat.rect};
 let bounds={...catRect},behind=null,inFront=null;
 if(cat.attachedType)bounds=union(catRect,world.resolveSprite(cat.attachedType).rect);
 const type=cat.field94b3;
 if(toys&&type>=16&&type<=26){
  const toy=world.resolveSprite(type),rect=toy.rect;
  if(Math.max(bounds.left,rect.left)<Math.min(bounds.right,rect.right)&&
     Math.max(bounds.top,rect.top)<Math.min(bounds.bottom,rect.bottom)&&toy.shown){
   // Overlap used the attachment-expanded bounds. The padded union uses
   // the original Cat RECT again, even if the attachment extends farther.
   const merged=union(catRect,rect);
   bounds={left:word(merged.left-5),top:word(merged.top-5),
    right:word(merged.right+5),bottom:word(merged.bottom+5)};
   // 1080:18ac publishes each owner's stage-list index at +63.
   if(world.list.indexOf(toy)<world.list.indexOf(cat))behind=toy;
   else inFront=toy;
  }
 }
 return {catRect,bounds,behind,inFront};
}

// Working 8-bit surface before 1010:469c packages the DIB. The Egg
// filmstrip and Ballz draw into a new surface with their own origins.
export function renderOddballzPhoto(world,options){
 const {cat,scene}=world,clear=scene.colours.index(253),background=scene.colours.index(245);
 if(cat.sm.state===0x54){
  const player=world.resolveSprite(14).player,frame=player.strip.frames[player.current];
  const surface=createOddballzSurface(frame.width,frame.height);
  surface.pixels.fill(background);drawOddballzFrame(surface,frame,0,0,clear);
  return surface;
 }
 const {catRect,bounds,behind,inFront}=prepareOddballzCatPhoto(world,options);
 world.shell.field424=100; // 1030:9c8b sets the shell's scale before capture.
 const surface=createOddballzBallzCaptureSurface(bounds.right-bounds.left,bounds.bottom-bounds.top,background);
 const lightsOn=world.lightsOn??true;
 function drawPhysical(owner){
  if(owner.type===20){drawOddballzPopBox(owner,world,surface,clear,bounds.left,bounds.top);return;}
  if((owner.type>=9&&owner.type<=13)||owner.type===25){
   if(owner.type===25&&owner.holder!==null)return;
   const frame=oddballzCreatureDrawing(owner);
   frame.pose=owner.poseOf(owner.state);frame.point={x:owner.rect.left-bounds.left,y:owner.rect.top-bounds.top};
   drawOddballzBallzFrame(surface,scene.drawing,frame,lightsOn,world);return;
  }
  if(owner.player&&owner.holder===null){
   drawOddballzFrame(surface,owner.player.strip.frames[owner.player.current],owner.rect.left-bounds.left,owner.rect.top-bounds.top,clear);
  }
 }
 if(behind)drawPhysical(behind);
 const frame=oddballzCreatureDrawing(cat.being);
 frame.point={x:catRect.left-bounds.left,y:catRect.top-bounds.top};
 if(cat.attachedType){
  frame.attachedBall=cat.attachedBall;
  frame.drawAttachment=()=>drawPhysical(world.resolveSprite(cat.attachedType));
 }
 drawOddballzBallzFrame(surface,cat.being.scene,frame,lightsOn,world);
 if(inFront)drawPhysical(inFront);
 return surface;
}

// 11b8:55fa sends the hint and shutter for both the loose egg and the
// hatched creature. Event 9 follows capture on either branch.
export function captureOddballzPhoto(world,options){
 if(!world.crate.out.length)return null;
 world.shelfSound?.camera();
 world.resolveSprite(30)?.showTip?.(world.retail?9034:9045);
 const surface=renderOddballzPhoto(world,options);
 world.event(9);
 return surface;
}

// Petz stages a lossless RGB PNG for its JPEG XL photo worker. The Oddballz
// renderer supplies top-down palette indices, so it can enter at the RGB step.
export function oddballzPhotoPng({width,height,pixels},palette){
 if(!Number.isSafeInteger(width)||!Number.isSafeInteger(height)||width<1||height<1||
    width*height>64*1024*1024/3||pixels?.length!==width*height||palette?.length!==768)
  throw Error('An indexed photo and its 256-colour palette are required.');
 const rgb=new Uint8Array(width*height*3);
 for(let i=0;i<pixels.length;i++){
  const source=pixels[i]*3,dest=i*3;
  rgb[dest]=palette[source];rgb[dest+1]=palette[source+1];rgb[dest+2]=palette[source+2];
 }
 return encodePhotoRgbPng({width,height,rgb});
}
