import {oddballzCreatureDrawing} from './creature.js';
import {encodePhotoRgbPng} from '../shared/browser-photo-encoding.js';
import {createOddballzBallzCaptureSurface} from './art.js';
import {drawOddballzBallzFrame} from './draw.js';
import {createOddballzSurface,drawOddballzFrame} from './playpen.js';
import {drawOddballzPopBox} from './pop-box.js';
import {createOddballzRandom} from './raster.js';
import {oddballzPhotoTag} from './name-tags.js';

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

// What a photo is drawn on, its top left corner at (left, top) of the stage. The original fills with colour 245.
// background (port addition, the Background box of the Petz Photo dialog, shared/browser-photo-options.js): the
// playpen's background is behind instead, as the stage has it at that place (1060:1287: the tile repeated from the
// stage's corner, playpen.js drawOddballzBackground; black with the lights off, 1060:17ab).
function fillOddballzPhoto(world,surface,left,top,background,fill){
 const {scene}=world,{width,height,pixels}=surface;
 if(!background){pixels.fill(fill);return;}
 if(!(world.lightsOn??true)){pixels.fill(scene.colours.lookup[0]);return;}
 const {tile}=scene,wrap=(n,size)=>(n%size+size)%size;
 for(let y=0;y<height;y++){
  const source=(tile.height-1-wrap(top+y,tile.height))*tile.stride,row=y*width;
  for(let x=0;x<width;x++)pixels[row+x]=tile.pixels[source+wrap(left+x,tile.width)];
 }
}

// Working 8-bit surface before 1010:469c packages the DIB. The Egg
// filmstrip and Ballz draw into a new surface with their own origins.
// fill and clock serve the Transparent box's second drawing (captureOddballzPhoto): the colour in place of 245, and
// the whisker clock (1040:3033) in place of the stage's.
// nameTags (port addition, the Name tags box of the Photo dialog, shared/browser-photo-options.js): the photo of a named
// creature is made taller at its top until its name tag has room above the head, and says where the tag goes
// (surface.tag, name-tags.js; the page lays it over the photo's colours). The egg's photo has none.
export function renderOddballzPhoto(world,options={}){
 const {cat,scene}=world,clear=scene.colours.index(253),{background=false,fill=scene.colours.index(245),clock=world}=options;
 if(cat.sm.state===0x54){
  const egg=world.resolveSprite(14),player=egg.player,frame=player.strip.frames[player.current];
  const surface=createOddballzSurface(frame.width,frame.height);
  fillOddballzPhoto(world,surface,egg.rect?.left??0,egg.rect?.top??0,background,fill);drawOddballzFrame(surface,frame,0,0,clear);
  return surface;
 }
 const {catRect,bounds,behind,inFront}=prepareOddballzCatPhoto(world,options);
 const tag=options.nameTags===true?oddballzPhotoTag(world,catRect,bounds):null;
 world.shell.field424=100; // 1030:9c8b sets the shell's scale before capture.
 const surface=createOddballzBallzCaptureSurface(bounds.right-bounds.left,bounds.bottom-bounds.top,fill);
 if(background)fillOddballzPhoto(world,surface,bounds.left,bounds.top,background,fill);
 const lightsOn=world.lightsOn??true;
 function drawPhysical(owner){
  if(owner.type===20){drawOddballzPopBox(owner,world,surface,clear,bounds.left,bounds.top);return;}
  if((owner.type>=9&&owner.type<=13)||owner.type===25){
   if(owner.type===25&&owner.holder!==null)return;
   const frame=oddballzCreatureDrawing(owner);
   frame.pose=owner.poseOf(owner.state);frame.point={x:owner.rect.left-bounds.left,y:owner.rect.top-bounds.top};
   drawOddballzBallzFrame(surface,scene.drawing,frame,lightsOn,clock);return;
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
 drawOddballzBallzFrame(surface,cat.being.scene,frame,lightsOn,clock);
 if(inFront)drawPhysical(inFront);
 if(tag)surface.tag=tag;
 return surface;
}

// 11b8:55fa sends the hint and shutter for both the loose egg and the
// hatched creature. Event 9 follows capture on either branch.
// transparent (port addition, the Transparent box of the Petz Photo dialog; without background, as there): the same
// photo is drawn once more on another colour, and a pixel that took both fills had nothing drawn on it: surface.clear
// holds 1 for it (the alpha channel of the kept photo, oddballzPhotoPng), as Petz 5's photo mask does. The second
// drawing starts from the whisker clock the first started from, so the two differ in the fill alone and the stage's
// clock and random stream move as for one photo.
export function captureOddballzPhoto(world,options={}){
 if(!world.crate.out.length)return null;
 world.shelfSound?.camera();
 world.resolveSprite(30)?.showTip?.(world.retail?9034:9045);
 const transparent=options.transparent===true&&!options.background;
 const clock=transparent?{whiskerPhase:world.whiskerPhase,random:createOddballzRandom(world.random?.state)}:null;
 const surface=renderOddballzPhoto(world,options);
 if(transparent){
  const other=renderOddballzPhoto(world,{...options,fill:world.scene.colours.index(245)===0?1:0,clock});
  surface.clear=Uint8Array.from(surface.pixels,(value,i)=>Number(value!==other.pixels[i]));
 }
 world.event(9);
 return surface;
}

// Petz stages a lossless RGB PNG for its JPEG XL photo worker. The Oddballz
// renderer supplies top-down palette indices, so it can enter at the RGB step.
// rgba (port addition): the colours of a photo with a name tag laid over it (name-tags.js tagOddballzPhoto), kept in
// place of the palette's.
// oddballzPhotoRgb: the photo's colours alone, rows from the top ({width, height, rgb}): what a postcard is made of
// (shared/browser-postcards.js), where every pixel of the photo is opaque, as in Petz 5's.
export function oddballzPhotoRgb({width,height,pixels,rgba=null},palette){
 if(!Number.isSafeInteger(width)||!Number.isSafeInteger(height)||width<1||height<1||
    width*height>64*1024*1024/3||pixels?.length!==width*height||palette?.length!==768)
  throw Error('An indexed photo and its 256-colour palette are required.');
 const rgb=new Uint8Array(width*height*3);
 for(let i=0;i<pixels.length;i++){
  const source=pixels[i]*3,dest=i*3;
  rgb[dest]=palette[source];rgb[dest+1]=palette[source+1];rgb[dest+2]=palette[source+2];
 }
 if(rgba)for(let i=0;i<pixels.length;i++){rgb[i*3]=rgba[i*4];rgb[i*3+1]=rgba[i*4+1];rgb[i*3+2]=rgba[i*4+2];}
 return{width,height,rgb};
}
export function oddballzPhotoPng(photo,palette){
 const {width,height,clear=null}=photo;
 return encodePhotoRgbPng(oddballzPhotoRgb(photo,palette),clear&&{width,height,clear});
}
