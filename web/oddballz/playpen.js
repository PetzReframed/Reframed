// The Oddballz playpen (ODDBALLZ.WAD; addresses are Ghidra selector:offset): the tiled background and the shelf with
// its egg crate and funnel, on an 8-bit stage.
// In the playpen window the stage is the window's client area with its origin at (0, 0) (PETZ\WINMAIN.CPP 11b0:286e,
// 11b0:43ca), of whatever size the player gives the window: the original asks Windows for a default size (CreateWindow
// with CW_USEDEFAULT, 11b0:18a3) and lets the window be made as small as 375 by 300 (WM_GETMINMAXINFO, 11b0:3036). The
// port's stage is the space the page gives the playpen (oddballzStageLayout), never less than ODDBALLZ_MIN_STAGE.
import {drawOddballzBallzFrame} from './draw.js';
import {createOddballzRandom,ODDBALLZ_FUZZ_SEED} from './raster.js';
import {createOddballzPointer} from './input.js';
import {createOddballzWorld,updateOddballzWorld,resizeOddballzWorld,drawOddballzWorld,oddballzWorldCursor} from './world.js';
import {ODDBALLZ_SHELF_BUTTONS} from './shelf-contents.js';
import {browserStageLayout} from '../shared/browser-stage-layout.js';
export const ODDBALLZ_MIN_STAGE=Object.freeze({width:375,height:300});
// The port's scale (port's rule): one stage pixel per CSS pixel, the 96-per-inch reference pixel of the screens the
// original drew on. Only a page that could hold a stage of ODDBALLZ_ZOOM_STAGE (the client area of a maximized window on
// the largest common screen of the original's day, 1280 by 1024) twice over each way gets a whole-number zoom: the
// largest that still leaves at least that much stage. A page smaller than the smallest stage shows it scaled down to
// fit. Answers the stage, the zoom, the scale the canvas is shown at and that CSS size: the rule both games' playpens
// share (shared/browser-stage-layout.js), with Oddballz's zoom.
export const ODDBALLZ_ZOOM_STAGE=Object.freeze({width:1280,height:960});
export function oddballzStageLayout(width,height){return browserStageLayout(width,height,{minimum:ODDBALLZ_MIN_STAGE,zoomStage:ODDBALLZ_ZOOM_STAGE});}
export const createOddballzSurface=(width,height)=>({width,height,pixels:new Uint8Array(width*height)});
// A frame's pixels with their top left at (x, y), clipped to the surface; an index equal to clear is skipped
// (Filmstrip draw, XPLAT\XFLMSTRP.CPP 1048:1609). A frame's rows are bottom-up.
const bufferViews=new WeakMap();
function bufferViewOf(bytes){
 let view=bufferViews.get(bytes.buffer);
 if(!view){view=new DataView(bytes.buffer);bufferViews.set(bytes.buffer,view);}
 return view;
}

export function drawOddballzFrame(surface,frame,x,y,clear=-1){
 const left=Math.max(0,-x),right=Math.min(frame.width,surface.width-x);
 const top=Math.max(0,-y),bottom=Math.min(frame.height,surface.height-y);
 if(left>=right||top>=bottom)return;
 if(right-left>=64&&Number.isInteger(clear)&&clear>=0&&clear<=255&&Number.isInteger(x)&&Number.isInteger(y)){
  const src=frame.pixels,dst=surface.pixels;
  if(src instanceof Uint8Array&&dst instanceof Uint8Array&&src.buffer instanceof ArrayBuffer&&dst.buffer instanceof ArrayBuffer&&src.buffer!==dst.buffer&&
     Number.isInteger(frame.width)&&Number.isInteger(frame.height)&&Number.isInteger(frame.stride)&&
     frame.stride>=frame.width&&frame.stride*frame.height<=src.length&&
     Number.isInteger(surface.width)&&Number.isInteger(surface.height)&&surface.width*surface.height<=dst.length){
   const read=bufferViewOf(src),write=bufferViewOf(dst),srcBase=src.byteOffset,dstBase=dst.byteOffset;
   const key=clear*0x01010101;
   for(let row=top;row<bottom;row++){
    const from=(frame.height-1-row)*frame.stride,to=(y+row)*surface.width+x;
    const readFrom=srcBase+from,writeTo=dstBase+to;
    let p=left;
    for(;p+4<=right;p+=4){
     const word=read.getUint32(readFrom+p),different=word^key;
     if(different===0)continue;
     // Subtracting one per byte tests for any zero byte in the XOR.
     // With none, all four source pixels are opaque, even at unaligned offsets.
     if(((different-0x01010101)&~different&0x80808080)===0){write.setUint32(writeTo+p,word);continue;}
     for(let k=0;k<4;k++){const ink=src[from+p+k];if(ink!==clear)dst[to+p+k]=ink;}
    }
    for(;p<right;p++){const ink=src[from+p];if(ink!==clear)dst[to+p]=ink;}
   }
   return;
  }
 }
 for(let row=top;row<bottom;row++){
  const from=(frame.height-1-row)*frame.stride,to=(y+row)*surface.width+x;
  for(let column=left;column<right;column++){
   const index=frame.pixels[from+column];
   if(index!==clear)surface.pixels[to+column]=index;
  }
 }
}
// The background (XPLAT\XSAVEBUF.CPP): 1060:0d48 fills a pattern surface, the tile's size times (256 / size + 1) each
// way, with the tile at steps of its size from (0, 0); 1060:1287 copies the pattern over the stage at multiples of the
// pattern's size. So pixel (x, y) is the tile's (x mod width, y mod height), whatever the stage's size; a new size
// (WM_SIZE -> 1080:0d17 -> 1060:09d0) makes the buffer again from the same corner.
export function oddballzPattern(tile){
 const pattern=createOddballzSurface((Math.trunc(256/tile.width)+1)*tile.width,(Math.trunc(256/tile.height)+1)*tile.height);
 drawOddballzBackground(pattern,tile);
 return pattern;
}
export function drawOddballzBackground(surface,tile){
 if(!tile.width||!tile.height)throw Error('The playpen background has no pixels.');
 const {width,height,pixels}=surface;
 if(!width||!height)return;
 // Seed one tile at the top left. Repeating directly in the destination preserves
 // the pattern phase without allocating an intermediate pattern on every resize.
 const columns=Math.min(width,tile.width),rows=Math.min(height,tile.height);
 for(let y=0;y<rows;y++){
  const source=(tile.height-1-y)*tile.stride,row=y*width;
  for(let x=0;x<columns;x++)pixels[row+x]=tile.pixels[source+x];
  for(let filled=columns;filled<width;filled*=2){
   pixels.copyWithin(row+filled,row,row+Math.min(filled,width-filled));
  }
 }
 for(let filled=rows;filled<height;filled*=2){
  pixels.copyWithin(filled*width,0,Math.min(filled,height-filled)*width);
 }
}
// The shelf (PETZ\OSHELF.CPP). Its place, 1150:07a1, computed once, when the shelf is made at start-up (11a0:1bbb): 20
// pixels from the stage's right edge and 40 from its bottom, then moved inside the stage (right and bottom first, then
// left and top). Profile rectangle 1 supplies the saved corner; the open
// ShlfA filmstrip always supplies the width and height.
export function oddballzShelfPlace(stage,frame,saved){
 let x=stage.width-frame.width-20,y=stage.height-frame.height-40;
 if(Array.isArray(saved)&&saved.length===4&&saved.every(word=>Number.isInteger(word)&&word>=-32768&&word<=32767)){
  [x,y]=saved;
 }
 if(x+frame.width>stage.width)x=stage.width-frame.width;if(y+frame.height>stage.height)y=stage.height-frame.height;
 return{x:Math.max(0,x),y:Math.max(0,y)};
}
// After that the shelf is never placed by that rule again: a new window size (WM_SIZE, 11b0:353e) does not move it.
// Each tick the shelf (1150:1cf4, its virtual +0xf4), while nobody holds it, keeps its top strip, its own rectangle cut
// to ODDBALLZ_SHELF_STRIP pixels tall, inside the stage (its virtual +0x124, 1130:0739): the strip moves right if it
// starts left of the stage, then left if it ends right of it, then down, then up (so the right and bottom edges win),
// and the shelf moves by as much as the strip's middle moved (halves rounded toward zero, as the original divides).
export const ODDBALLZ_SHELF_STRIP=30;
export function oddballzShelfKeptInside(stage,place,frame){
 let left=place.x,top=place.y,right=left+frame.width,bottom=top+ODDBALLZ_SHELF_STRIP;
 const middle=(a,b)=>Math.trunc((a+b)/2),x=middle(left,right),y=middle(top,bottom);
 if(left<0){right-=left;left=0;}
 if(right>stage.width){left+=stage.width-right;right=stage.width;}
 if(top<0){bottom-=top;top=0;}
 if(bottom>stage.height){top+=stage.height-bottom;bottom=stage.height;}
 return{x:(place.x+middle(left,right)-x)|0,y:(place.y+middle(top,bottom)-y)|0};
}
// The shelf's places for toys (the name table at 11d8:4412) and the letters of its twelve egg slots.
export const ODDBALLZ_SHELF_TOYS=Object.freeze(['RGunA','BallA','MagnA','MoleA','JackA','WindA','FireA','BarsA','LPopA','GJarA','SwchA','DropA','ViewA']);
export const ODDBALLZ_EGG_SLOTS='ABCDEFGHIJKL';
// ShelfSprite draw, 1150:4b86, for an open shelf with its egg crate open and the lights on (the constructors' state,
// 1150:0214 and 1150:789c) in the full game: every frame of SHLF at its own rectangle, moved with the shelf, skipping
// the transparent index (253 through the index mapping). In order: the funnel; the shelf; the shadow of each egg in
// the crate; each toy that is at home (a button has a frame of its own only while it is pressed or lit); each egg's
// own "PutAwayA" frame at its slot's rectangle. toys: the places to draw, eggs: [{slot (from 1), filmstrip}] of the
// tray shown, place: where the shelf is (else oddballzShelfPlace for this surface).
export function drawOddballzShelf(surface,shelf,{clear,toys=ODDBALLZ_SHELF_TOYS,home=null,eggs=[],place=null,funnel=true,owner=null,tray=1,drawEggTrayNumber,staticButtons=null,shelfOpen=true,crateOpen=true,darkSwitch=null,foodOffset=0}){
 if(owner)return drawRetailShelf(surface,owner,clear,place,funnel,eggs,tray,drawEggTrayNumber);
 const player=staticButtons?.player,base=player?shelf.frames[player.current]:shelf.named('ShlfA');
 const at=place??oddballzShelfPlace(surface,base),dx=at.x-base.left,dy=at.y-base.top;
 const draw=(frame,rect=frame)=>drawOddballzFrame(surface,frame,rect.left+dx,rect.top+dy,clear);
 const slot=egg=>{const letter=ODDBALLZ_EGG_SLOTS[egg.slot-1];if(!letter)throw Error(`The egg crate has no slot ${egg.slot}.`);return letter;};
 // The funnel's frame only while the funnel sprite is not out (+0x7f79; milestone 6, world.js).
 if(!darkSwitch){if(crateOpen&&funnel)draw(shelf.named('Shlf_FnlA'));draw(base);}
 if(crateOpen&&(staticButtons?.entries[10]||staticButtons?.entries[11]))drawEggTrayNumber?.(surface,tray,at.x+(tray<10?129:126),at.y+59);
 const lastButton=shelfOpen?(crateOpen?11:9):6;
 if(staticButtons)for(let i=0;i<staticButtons.entries.length&&i<=lastButton;i++){
  const entry=staticButtons.entries[i];if(!entry)continue;
  const offset=staticButtons.offsets[i],frame=shelf.frames[entry.start+offset];
  const rect=entry.rect??={};
  rect.left=frame.left+dx;rect.right=frame.right+dx;rect.top=frame.top+dy;rect.bottom=frame.bottom+dy;
  if(!darkSwitch&&offset)draw(frame);
 }
 if(darkSwitch){draw(darkSwitch);return{x:at.x,y:at.y,width:base.width,height:base.height};}
 if(crateOpen)for(const egg of eggs)draw(shelf.named(`Egg${slot(egg)}_Shadow`));
 if(shelfOpen)for(let i=0;i<ODDBALLZ_SHELF_TOYS.length;i++){
  const name=ODDBALLZ_SHELF_TOYS[i];
  if(home?home[i]:toys.includes(name)){
   const strip=staticButtons?.strip??shelf,baseFrame=strip.named(name);
   draw(i===7&&foodOffset?strip.frames[baseFrame.index+foodOffset]:baseFrame,baseFrame);
  }
 }
 if(crateOpen)for(const egg of eggs)draw(egg.filmstrip.named('PutAwayA'),shelf.named(`Egg${slot(egg)}`));
 return{x:at.x,y:at.y,width:base.width,height:base.height};
}

// 1150:4dbf..4e63, 5e14..6289. The stage has published the destination
// rectangles before painting. They can differ from a sequence frame's own origin.
function drawRetailShelf(surface,owner,clear,place,funnel,eggs,tray,drawEggTrayNumber){
 const {strip,current}=owner.player,base=strip.frames[current],layout=owner.contents;
 const at=place??oddballzShelfPlace(surface,base);
 const placed={x:at.x,y:at.y,width:base.width,height:base.height};
 const draw=(frame,rect)=>drawOddballzFrame(surface,frame,rect.left,rect.top,clear);
 const sequence=(name,offset)=>strip.frames[strip.named(name).index+offset];
 const open=owner.field7f73!==0,crateOpen=open&&owner.field7f77!==0;
 if(layout.lights){
  if(crateOpen&&funnel)draw(strip.named('Shlf_FnlA'),layout.funnel);
  drawOddballzFrame(surface,base,at.x,at.y,clear);
 }
 // 1150:5bab..5c11 writes the one-based tray number before the controls and eggs.
 if(crateOpen)drawEggTrayNumber?.(surface,tray,at.x+(tray<10?129:126),at.y+59);
 if(!layout.lights){draw(strip.named('SwchB'),layout.slots[10]);return placed;}
 // The retail draw skips button 12 even when the crate is open.
 for(let i=0;i<(open?(crateOpen?12:10):7);i++){
  const offset=owner.buttonFrameOffsets[i];
  if(offset)draw(sequence(ODDBALLZ_SHELF_BUTTONS[i],offset),layout.buttons[i]);
 }
 if(crateOpen)for(const egg of eggs){
  if(layout.home[12+egg.slot])draw(strip.named('Egg'+ODDBALLZ_EGG_SLOTS[egg.slot-1]+'_Shadow'),layout.shadows[egg.slot-1]);
 }
 // Port addition (toy-copies.js): the toy slots are drawn by the layout's offer where it has one (shelf-contents.js).
 const shown=layout.offer??layout.home;
 if(open)for(let i=0;i<13;i++){
  if(!shown[i]&&i!==12)continue;
  const offset=i===9?owner.field825f:i===7?owner.field8265:0;
  draw(sequence(ODDBALLZ_SHELF_TOYS[i],offset),layout.slots[i]);
 }
 if(crateOpen)for(const egg of eggs){
  if(layout.home[12+egg.slot])draw(egg.filmstrip.named('PutAwayA'),layout.slots[12+egg.slot]);
 }
 return placed;
}
// The stage of a first start at a given size: background (or a copy of background, the same stage's background drawn
// before), then the shelf (at place, else where 1150:07a1 puts it for this stage) with the eggs of its first tray. With
// creature (what draw.js draws: oddballzCreatureDrawing, with its scene) the creature is drawn between the two: the
// stage draws its sprites from the front of its list (1080:19f5) and puts a new sprite at the front (1080:1647), so a
// creature that comes after the shelf is drawn first, under it (inferred: the creature's own way onto the stage,
// hatching, is milestone 6).
export function drawOddballzPlaypen({tile,shelf,eggs,colours,stage,place=null,creature=null,background=null}){
 if(!stage)throw Error('The playpen needs the stage\'s size.');
 const surface=createOddballzSurface(stage.width,stage.height);
 if(background&&background.width===stage.width&&background.height===stage.height)surface.pixels.set(background.pixels);else drawOddballzBackground(surface,tile);
 if(creature)drawOddballzBallzFrame(surface,creature.scene,creature);
 const placed=drawOddballzShelf(surface,shelf,{clear:colours.index(253),place,eggs:eggs.filter(egg=>egg.tray===1).sort((a,b)=>a.slot-b.slot)});
 return{surface,shelf:placed};
}
// The playpen over time (milestone 6: world.js, the program's first start): made at a first size (the shelf placed by
// 1150:07a1; the eggs in their crate; the creature in its egg until one hatches), then given each new size of the
// window (resize: the stage takes it and, as at the original's next tick, the shelf's strip is kept inside), updated
// one timer message at a time with the pointer as the page last saw it (update; pointer: input.js) and drawn on demand.
// The random numbers go on from the span tables' (scene.randomState, bundle.js loadOddballzHatching), so two playpens
// made from one scene and given the same pointer move alike.
// creatures: how many may be out at once (world.js; port addition: the page passes its server's number).
// toyCopies: whether the Shelf hands a toy out again while that toy is out (toy-copies.js; the page asks for it).
export function createOddballzPlaypen(scene,stage,{readLocalTime,retainTrace,creatures,toyCopies}={}){
 const random=createOddballzRandom(scene.randomState??ODDBALLZ_FUZZ_SEED),world=createOddballzWorld({...scene,eggs:scene.eggs??[]},stage,random,{readLocalTime,retainTrace,creatures,toyCopies}),pointer=createOddballzPointer();
 let background=null,backgroundTile=null;
 return{world,pointer,
  get stage(){return{...world.stage};},
  get shelf(){
   const {left,top,right,bottom}=world.shelf.rect;
   return{x:left,y:top,width:right-left,height:bottom-top};
  },
  get creature(){const c=world.cat;return c.shown&&c.being?{...c.being.rect}:null;},
  get updates(){return world.updates;},
  get being(){return world.cat.being;},
  get cursor(){return oddballzWorldCursor(world);},
  resize(next){resizeOddballzWorld(world,next);},
  update(){updateOddballzWorld(world,pointer);},
  draw(surface){
   if(!background||background.width!==world.stage.width||background.height!==world.stage.height){
    background=createOddballzSurface(world.stage.width,world.stage.height);backgroundTile=null;
   }
   if(backgroundTile!==world.scene.tile){drawOddballzBackground(background,world.scene.tile);backgroundTile=world.scene.tile;}
   return drawOddballzWorld(world,background,surface);
  }};
}
// The playpen uses one palette for its lifetime. Build the words through their bytes
// so a native-endian word store always produces R,G,B,A bytes in canvas order.
export function oddballzPackedPalette(rgb){
 const bytes=new Uint8ClampedArray(256*4);
 for(let i=0;i<256;i++){
  bytes[i*4]=rgb[i*3];bytes[i*4+1]=rgb[i*3+1];bytes[i*4+2]=rgb[i*3+2];bytes[i*4+3]=255;
 }
 return new Uint32Array(bytes.buffer);
}
// What a new picture changes in the one shown (port speed-up of the page's paint): shown, the indices last shown, and
// words, their colours (palette[shown[i]] at every pixel); pixels, the new indices. Each row's first and last pixel whose
// colour changed are found, the words between them take their new colours, and shown takes the new indices. Pixels are
// passed over four at a time while their indices are the same, over the picture and inside a row; a pixel whose index
// changed is compared by colour, since two indices can share one. Answers the box of what changed, [left, top, right,
// bottom], or null: the same words and box as comparing every pixel's colour.
const wordViews=new WeakMap();
function wordsOf(bytes){
 let view=wordViews.get(bytes);
 const length=bytes.length>>2;
 if(!view||view.buffer!==bytes.buffer||view.byteOffset!==bytes.byteOffset||view.length!==length){
  view=new Uint32Array(bytes.buffer,bytes.byteOffset,length);
  wordViews.set(bytes,view);
 }
 return view;
}
const nextDifferentWord=(now,before,w,end)=>{while(w<end&&now[w]===before[w])w++;return w;};
const lastDifferentWord=(now,before,w,start)=>{while(w>=start&&now[w]===before[w])w--;return w;};
export function updateOddballzShownPicture(pixels,shown,words,palette,width,height){
 const aligned=!(pixels.byteOffset&3)&&!(shown.byteOffset&3);
 const now=aligned?wordsOf(pixels):null,before=aligned?wordsOf(shown):null;
 let left=width,right=0,top=height,bottom=0;
 const row=y=>{
  const start=y*width,end=start+width;let first=start,last=end;
  if(aligned){
   // The row's whole words: the pixels before the first whose indices differ, and after the last, are the same.
   const from=(start+3)>>2,to=end>>2;
   if(from<to){
    let same=true;for(let i=start;i<from<<2;i++)if(shown[i]!==pixels[i]){same=false;break;}
    if(same)first=nextDifferentWord(now,before,from,to)<<2;
    same=true;for(let i=to<<2;i<end;i++)if(shown[i]!==pixels[i]){same=false;break;}
    if(same)last=(lastDifferentWord(now,before,to-1,from)+1)<<2;
   }
  }
  while(first<end&&(shown[first]===pixels[first]||words[first]===palette[pixels[first]]))first++;
  if(first===end)return;
  if(last<first+1)last=first+1;
  while(last>first+1&&(shown[last-1]===pixels[last-1]||words[last-1]===palette[pixels[last-1]]))last--;
  for(let i=first;i<last;i++)words[i]=palette[pixels[i]];
  if(first-start<left)left=first-start;if(last-start>right)right=last-start;if(y<top)top=y;bottom=y+1;
 };
 let historyStart=0,historyEnd=pixels.length;
 if(!aligned)for(let y=0;y<height;y++)row(y);
 else{
  let next=0; // the first row not yet looked at
  const firstWord=nextDifferentWord(now,before,0,now.length);
  const tailStart=now.length*4;
  while(historyEnd>tailStart&&shown[historyEnd-1]===pixels[historyEnd-1])historyEnd--;
  historyStart=firstWord*4;
  let wordEnd=now.length;
  if(historyEnd===tailStart){
   if(firstWord===now.length)return null;
   wordEnd=lastDifferentWord(now,before,now.length-1,firstWord)+1;
   historyEnd=wordEnd*4;
  }
  // Each word whose pixels changed index: the rows that hold its four pixels, then on from the word that holds the next
  // row's start.
  // Include a changed partial final word. Copy index history in bands when
  // actors leave more than sixteen untouched rows between them.
  const endWord=wordEnd+Number(historyEnd>tailStart);
  for(let w=firstWord;w<endWord&&next<height;w=nextDifferentWord(now,before,w+1,wordEnd)){
   const first=Math.floor((w<<2)/width),last=Math.min(height-1,Math.floor(((w<<2)+3)/width));
   if(first>next+16&&w!==firstWord){
    shown.set(pixels.subarray(historyStart,next*width),historyStart);
    historyStart=w*4;
   }
   for(let y=Math.max(next,first);y<=last;y++)row(y);
   next=last+1;w=Math.max(w,((next*width)>>2)-1);
  }
 }
 if(historyStart===0&&historyEnd===pixels.length)shown.set(pixels);
 else shown.set(pixels.subarray(historyStart,historyEnd),historyStart);
 return top<height?[left,top,right,bottom]:null;
}
// The stage's colours: 4 bytes a pixel for a canvas, each index's palette colour (the 256-colour display's palette).
// A canvas owner may reuse its RGBA destination; callers without one still receive an independent picture.
export function oddballzSurfaceRgba(surface,rgb,out=new Uint8ClampedArray(surface.pixels.length*4)){
 if(!(out instanceof Uint8ClampedArray)||out.length!==surface.pixels.length*4)throw Error('The RGBA destination must have four bytes per stage pixel.');
 for(let i=0;i<surface.pixels.length;i++){const at=surface.pixels[i]*3;out[i*4]=rgb[at];out[i*4+1]=rgb[at+1];out[i*4+2]=rgb[at+2];out[i*4+3]=255;}
 return out;
}
