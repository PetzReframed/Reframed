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
export const ODDBALLZ_MIN_STAGE=Object.freeze({width:375,height:300});
// The port's scale (port's rule): one stage pixel per CSS pixel, the 96-per-inch reference pixel of the screens the
// original drew on. Only a page that could hold a stage of ODDBALLZ_ZOOM_STAGE (the client area of a maximized window on
// the largest common screen of the original's day, 1280 by 1024) twice over each way gets a whole-number zoom: the
// largest that still leaves at least that much stage. A page smaller than the smallest stage shows it scaled down to
// fit. Answers the stage, the zoom, the scale the canvas is shown at and that CSS size.
export const ODDBALLZ_ZOOM_STAGE=Object.freeze({width:1280,height:960});
export function oddballzStageLayout(width,height){
 const w=Math.max(0,Math.floor(width)),h=Math.max(0,Math.floor(height));
 const zoom=Math.max(1,Math.min(Math.floor(w/ODDBALLZ_ZOOM_STAGE.width),Math.floor(h/ODDBALLZ_ZOOM_STAGE.height)));
 const stage={width:Math.max(ODDBALLZ_MIN_STAGE.width,Math.floor(w/zoom)),height:Math.max(ODDBALLZ_MIN_STAGE.height,Math.floor(h/zoom))};
 const scale=Math.min(zoom,w/stage.width,h/stage.height);
 return{stage,zoom,scale,css:{width:Math.min(w,stage.width*scale),height:Math.min(h,stage.height*scale)}};
}
export const createOddballzSurface=(width,height)=>({width,height,pixels:new Uint8Array(width*height)});
// A frame's pixels with their top left at (x, y), clipped to the surface; an index equal to clear is skipped
// (Filmstrip draw, XPLAT\XFLMSTRP.CPP 1048:1609). A frame's rows are bottom-up.
export function drawOddballzFrame(surface,frame,x,y,clear=-1){
 for(let row=Math.max(0,-y);row<frame.height&&y+row<surface.height;row++){
  const from=(frame.height-1-row)*frame.stride,to=(y+row)*surface.width+x;
  for(let column=Math.max(0,-x);column<frame.width&&x+column<surface.width;column++){const index=frame.pixels[from+column];if(index!==clear)surface.pixels[to+column]=index;}
 }
}
// The background (XPLAT\XSAVEBUF.CPP): 1060:0d48 fills a pattern surface, the tile's size times (256 / size + 1) each
// way, with the tile at steps of its size from (0, 0); 1060:1287 copies the pattern over the stage at multiples of the
// pattern's size. So pixel (x, y) is the tile's (x mod width, y mod height), whatever the stage's size; a new size
// (WM_SIZE -> 1080:0d17 -> 1060:09d0) makes the buffer again from the same corner.
export function oddballzPattern(tile){
 const pattern=createOddballzSurface((Math.trunc(256/tile.width)+1)*tile.width,(Math.trunc(256/tile.height)+1)*tile.height);
 for(let y=0;y<pattern.height;y+=tile.height)for(let x=0;x<pattern.width;x+=tile.width)drawOddballzFrame(pattern,tile,x,y);
 return pattern;
}
export function drawOddballzBackground(surface,tile){
 if(!tile.width||!tile.height)throw Error('The playpen background has no pixels.');
 const pattern=oddballzPattern(tile);
 for(let y=0;y<surface.height;y+=pattern.height)for(let x=0;x<surface.width;x+=pattern.width)
  for(let row=0;row<pattern.height&&y+row<surface.height;row++)surface.pixels.set(pattern.pixels.subarray(row*pattern.width,row*pattern.width+Math.min(pattern.width,surface.width-x)),(y+row)*surface.width+x);
}
// The shelf (PETZ\OSHELF.CPP). Its place, 1150:07a1, computed once, when the shelf is made at start-up (11a0:1bbb): 20
// pixels from the stage's right edge and 40 from its bottom, then moved inside the stage (right and bottom first, then
// left and top). A place the player saved is not read yet.
export function oddballzShelfPlace(stage,frame){
 let x=stage.width-frame.width-20,y=stage.height-frame.height-40;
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
// tray shown, place: where the shelf is (else oddballzShelfPlace for this surface). The tray's number, which the
// original writes as text, is not drawn.
export function drawOddballzShelf(surface,shelf,{clear,toys=ODDBALLZ_SHELF_TOYS,eggs=[],place=null,funnel=true}){
 const base=shelf.named('ShlfA'),at=place??oddballzShelfPlace(surface,base),dx=at.x-base.left,dy=at.y-base.top;
 const draw=(frame,rect=frame)=>drawOddballzFrame(surface,frame,rect.left+dx,rect.top+dy,clear);
 const slot=egg=>{const letter=ODDBALLZ_EGG_SLOTS[egg.slot-1];if(!letter)throw Error(`The egg crate has no slot ${egg.slot}.`);return letter;};
 // The funnel's frame only while the funnel sprite is not out (+0x7f79; milestone 6, world.js).
 if(funnel)draw(shelf.named('Shlf_FnlA'));draw(base);
 for(const egg of eggs)draw(shelf.named(`Egg${slot(egg)}_Shadow`));
 for(const name of ODDBALLZ_SHELF_TOYS)if(toys.includes(name))draw(shelf.named(name));
 for(const egg of eggs)draw(egg.filmstrip.named('PutAwayA'),shelf.named(`Egg${slot(egg)}`));
 return{x:at.x,y:at.y,width:base.width,height:base.height};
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
export function createOddballzPlaypen(scene,stage){
 const random=createOddballzRandom(scene.randomState??ODDBALLZ_FUZZ_SEED),world=createOddballzWorld({...scene,eggs:scene.eggs??[]},stage,random),pointer=createOddballzPointer();
 const base=scene.shelf.named('ShlfA');let background=null;
 return{world,pointer,
  get stage(){return{...world.stage};},
  get shelf(){return{...world.place,width:base.width,height:base.height};},
  get creature(){const c=world.cat;return c.shown&&c.being?{...c.being.rect}:null;},
  get updates(){return world.updates;},
  get being(){return world.cat.being;},
  get cursor(){return oddballzWorldCursor(world);},
  resize(next){resizeOddballzWorld(world,next);},
  update(){updateOddballzWorld(world,pointer);},
  draw(){
   if(!background||background.width!==world.stage.width||background.height!==world.stage.height){background=createOddballzSurface(world.stage.width,world.stage.height);drawOddballzBackground(background,scene.tile);}
   return drawOddballzWorld(world,background);
  }};
}
// The stage's colours: 4 bytes a pixel for a canvas, each index's palette colour (the 256-colour display's palette).
export function oddballzSurfaceRgba(surface,rgb){
 const out=new Uint8ClampedArray(surface.pixels.length*4);
 for(let i=0;i<surface.pixels.length;i++){const at=surface.pixels[i]*3;out[i*4]=rgb[at];out[i*4+1]=rgb[at+1];out[i*4+2]=rgb[at+2];out[i*4+3]=255;}
 return out;
}
