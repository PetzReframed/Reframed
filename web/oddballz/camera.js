import {oddballzCreatureDrawing} from './creature.js';
import {encodePhotoRgbPng} from '../shared/browser-photo-encoding.js';
import {createOddballzBallzCaptureSurface} from './art.js';
import {drawOddballzBallzFrame} from './draw.js';
import {createOddballzSurface,drawOddballzFrame} from './playpen.js';
import {drawOddballzPopBox} from './pop-box.js';
import {createOddballzRandom} from './raster.js';
import {oddballzPhotoTag} from './name-tags.js';
import {oddballzUnitsOut,tellOddballzCreatures} from './units.js';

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
// subject (port addition, units.js): the creature unit photographed when several are out; with one, the first unit,
// which is the world itself until it has a view of its own (a second creature, or a copy of a toy: the toy the
// creature holds is then found by the creature's lookup, toy-copies.js).
export function renderOddballzPhoto(world,options={}){
 const unit=options.subject??world.allUnits?.[0]??world,{scene}=world,{cat}=unit;
 const clear=scene.colours.index(253),{background=false,fill=scene.colours.index(245),clock=world}=options;
 if(cat.sm.state===0x54){
  const egg=unit===world?world.resolveSprite(14):unit.egg,player=egg.player,frame=player.strip.frames[player.current];
  const surface=createOddballzSurface(frame.width,frame.height);
  fillOddballzPhoto(world,surface,egg.rect?.left??0,egg.rect?.top??0,background,fill);drawOddballzFrame(surface,frame,0,0,clear);
  return surface;
 }
 const {catRect,bounds,behind,inFront}=prepareOddballzCatPhoto(unit,options);
 const tag=options.nameTags===true?oddballzPhotoTag(world,catRect,bounds,unit):null;
 world.shell.field424=100; // 1030:9c8b sets the shell's scale before capture.
 const surface=createOddballzBallzCaptureSurface(bounds.right-bounds.left,bounds.bottom-bounds.top,fill);
 if(background)fillOddballzPhoto(world,surface,bounds.left,bounds.top,background,fill);
 drawOddballzPhotoSubject(world,surface,bounds,{cat,catRect,behind,inFront},clear,clock);
 if(tag)surface.tag=tag;
 return surface;
}
// One creature with what it holds and the toy photographed with it, drawn on a photo whose corner is the corner of
// bounds on the stage (the drawing of 11b8:59fd's capture).
function drawOddballzPhotoSubject(world,surface,bounds,{cat,catRect,behind,inFront},clear,clock){
 const {scene}=world,lightsOn=world.lightsOn??true;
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
  // Port addition (units.js, toy-copies.js): the sprite the creature's attach took, where it is known: its own eye
  // or its own copy of a toy, which the room's lookup by type does not tell from another creature's.
  frame.drawAttachment=()=>drawPhysical(cat.attachedSprite?.type===cat.attachedType?cat.attachedSprite:world.resolveSprite(cat.attachedType));
 }
 drawOddballzBallzFrame(surface,cat.being.scene,frame,lightsOn,clock);
 if(inFront)drawPhysical(inFront);
}
// Port addition (Take All Oddballz Photo, photo-page.js; Petz 5's Take Both Petz Photo): every creature and loose egg
// that is out in one photo. Its rectangle is the union of what each one's own photo would cover; they are drawn
// back to front in the stage's order, each as its own photo draws it. units: the units with an egg out.
export function renderOddballzGroupPhoto(world,units,options={}){
 const {scene}=world,clear=scene.colours.index(253),{background=false,fill=scene.colours.index(245),clock=world}=options;
 const parts=units.map(unit=>{
  const {cat,egg}=unit;
  if(cat.sm.state!==0x54)return {unit,sprite:cat,...prepareOddballzCatPhoto(unit,options)};
  const frame=egg.player.strip.frames[egg.player.current],{left,top}=egg.rect;
  return {unit,sprite:egg,frame,bounds:{left,top,right:left+frame.width,bottom:top+frame.height}};
 });
 // The photo is of the playpen: the common rectangle is held to the stage, so a creature or an egg that is partly
 // or wholly past an edge (thrown, carried there, on its way into the funnel) does not make the photo larger than
 // the playpen; what lies outside is not in the picture. With nothing inside the stage the rectangle stays as it is.
 const all=parts.map(part=>part.bounds).reduce(union),{width,height}=world.stage;
 const inside={left:Math.max(0,all.left),top:Math.max(0,all.top),right:Math.min(width,all.right),bottom:Math.min(height,all.bottom)};
 const bounds=inside.left<inside.right&&inside.top<inside.bottom?inside:all;
 // The first pass gives every tag its room above the heads; the second places them in the photo as it then is.
 const tagged=options.nameTags===true?parts.filter(part=>!part.frame):[];
 for(const part of tagged)oddballzPhotoTag(world,part.catRect,bounds,part.unit);
 const tags=tagged.map(part=>oddballzPhotoTag(world,part.catRect,bounds,part.unit)).filter(Boolean);
 world.shell.field424=100;
 const surface=createOddballzBallzCaptureSurface(bounds.right-bounds.left,bounds.bottom-bounds.top,fill);
 if(background)fillOddballzPhoto(world,surface,bounds.left,bounds.top,background,fill);
 parts.sort((a,b)=>world.list.indexOf(a.sprite)-world.list.indexOf(b.sprite));
 for(const part of parts){
  if(part.frame)drawOddballzFrame(surface,part.frame,part.sprite.rect.left-bounds.left,part.sprite.rect.top-bounds.top,clear);
  else drawOddballzPhotoSubject(world,surface,bounds,{cat:part.sprite,catRect:part.catRect,behind:part.behind,inFront:part.inFront},clear,clock);
 }
 if(tags.length)surface.tags=tags;
 return surface;
}
// Port addition (units.js): the creature a photo is of when several are out: the one the hand last took (stroked
// or lifted), else the first that came out. With one out, the world itself, as the camera always took it.
export function oddballzCameraSubject(world){
 if(!(world.allUnits?.length>1))return world;
 const out=oddballzUnitsOut(world);
 return out.find(unit=>unit.cat===world.touchedCat)??out[0]??world.allUnits[0];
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
 // Port addition (units.js): with several out, options.all asks for all of them in one photo (Take All), and
 // options.subject names the one to take; without either it is the camera's own choice (oddballzCameraSubject).
 const out=options.all===true?oddballzUnitsOut(world):[];
 const render=out.length>1?drawn=>renderOddballzGroupPhoto(world,out,drawn):
  world.allUnits?.length>1&&!options.subject?drawn=>renderOddballzPhoto(world,{...drawn,subject:oddballzCameraSubject(world)}):
  drawn=>renderOddballzPhoto(world,drawn);
 const surface=render(options);
 if(transparent){
  const other=render({...options,fill:world.scene.colours.index(245)===0?1:0,clock});
  surface.clear=Uint8Array.from(surface.pixels,(value,i)=>Number(value!==other.pixels[i]));
 }
 // The shutter is the room's: every creature out is told (the original tells its one Cat).
 tellOddballzCreatures(world,9);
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
