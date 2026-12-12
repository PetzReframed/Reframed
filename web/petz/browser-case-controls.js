// Port addition: the port's controls on the Case (the magnifier of the Case search and the menu button that shows or hides
// the menu bar, browser-case-search.js, and the camera button's alternate-press zone, browser-camera-options.js)
// belong to the Case's picture, as the Case's own buttons do. Whatever the game draws after the Case (a toy, a pet)
// covers them where it draws, and whatever it draws before the Case stays behind them.
// - The magnifier and the menu button are pictures in the Case's picture. Each Case drawing (4e40e0, native-case-drawing.js)
//   paints them after everything the Case draws, over their whole rectangle within the Case's bounds, as it paints
//   its own buttons. The frame then shows a sprite drawn after the Case in front of them, and the in-between frames
//   (browser-frame-motion.js, the pets' in-between poses) slide them with the Case's layer and keep a later sprite
//   in front of them, as they do with the Case's own pixels. The camera button is the game's own drawing.
// - Each control's page element (the magnifier and menu buttons and the camera zone, none of which draws anything)
//   takes the pointer only where the frame shows the Case's own pixels there. A frame publication (48e350,
//   native-world-frame-publication.js) names the screen surface it composes (composing). Each Case drawing into it
//   keeps the Case's pixels at each control within the drawing's clip, which lies in the publication's dirty
//   rectangles, where every later sprite is drawn again. Once every sprite is drawn, before 43e770 shades the
//   picture (composed), the kept pixels that the surface still shows are the control's shown part. When that part
//   changes, the control's element gets it as a clip-path with that frame (covered), so a press on a covered part
//   reaches the game's client under the element and goes to the game, as it would for the sprite there. A sprite
//   pixel of exactly the Case's colour at that place counts as shown: it looks like the control's pixel. The
//   clip-path is the published frame's, which is the state the game's own hit test reads. The in-between frames
//   move it with the Case, as they move the element.
// add(control): control.area(actor) is the control's rectangle on that Case drawing, [left, top, right, bottom] in
// client pixels, or null when the control is not on it; control.picture, when there is one, is its picture (rows
// top-down of the rectangle's size, BGR); control.covered(path) receives each new clip-path ('' when all of it shows).
import {createNativeTextureDrawing} from './native-texture-drawing.js';

// The world's controls, made when the first control joins them.
export function browserCaseControls(world){return world.nativeCaseControls??=createBrowserCaseControls(world);}

export function createBrowserCaseControls(world){
 const controls=[];let textures=null,surface=null;
 // A 24-bit surface's pixels and the offset of a client point in them (-1 outside it); its rows are bottom-up.
 function open(destination){
  textures??=createNativeTextureDrawing(world);
  if(textures.bitDepth(destination)!==24)return null;
  const origin=textures.origin(destination,{}),bounds=textures.rectangle(destination,{}),stride=textures.stride(destination);
  const width=bounds.field8-bounds.field0,height=bounds.fieldc-bounds.field4,pixels=textures.lock(destination),ox=origin.field0,oy=origin.field4;
  return{pixels,at:(x,y)=>{const column=x+ox,row=height-1-y-oy;return column>=0&&column<width&&row>=0&&row<height?row*stride+column*3:-1;}};
 }
 // The end of a Case drawing (4e40e0) into destination within clip.
 function painted(actor,destination,clip){
  const s=actor.execution,keep=destination===surface;let view=null;
  try{
   for(const c of controls){
    const area=c.area(actor);
    if(!area||area[2]<=area[0]||area[3]<=area[1]){c.kept=null;continue;}
    const [left,top,right,bottom]=area,width=right-left;let k=c.kept;
    if(!k||k.left!==left||k.top!==top||k.right!==right||k.bottom!==bottom){
     const n=width*(bottom-top);
     c.kept=k={left,top,right,bottom,own:new Uint8Array(n*3),fresh:new Uint8Array(n),shown:new Uint8Array(n).fill(1),any:false};
    }
    const x0=Math.max(left,s.field140),y0=Math.max(top,s.field144),x1=Math.min(right,s.field148),y1=Math.min(bottom,s.field14c);
    if(x0>=x1||y0>=y1||!c.picture&&!keep)continue;
    view??=open(destination);if(!view)return;
    const {pixels,at}=view,picture=c.picture,{own,fresh}=k,cl=clip.field0,ct=clip.field4,cr=clip.field8,cb=clip.fieldc;
    for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
     const to=at(x,y);if(to<0)continue;
     const i=(y-top)*width+x-left;
     // The picture over the whole rectangle; the Case's pixels kept within the clip.
     if(picture){pixels[to]=picture[i*3];pixels[to+1]=picture[i*3+1];pixels[to+2]=picture[i*3+2];}
     if(keep&&x>=cl&&x<cr&&y>=ct&&y<cb){own[i*3]=pixels[to];own[i*3+1]=pixels[to+1];own[i*3+2]=pixels[to+2];fresh[i]=1;k.any=true;}
    }
   }
  }finally{if(view)textures.unlock(destination);}
 }
 // A frame publication's screen surface, before its first sprite is drawn into it.
 function composing(destination){
  surface=destination;
  for(const c of controls)if(c.kept){c.kept.fresh.fill(0);c.kept.any=false;}
 }
 // The same surface after its last sprite, before 43e770: each control's shown part where this frame drew it.
 function composed(destination){
  if(destination!==surface)return;
  surface=null;const changed=[];let view=null;
  try{
   for(const c of controls){
    const k=c.kept;if(!k?.any)continue;
    view??=open(destination);if(!view)return;
    const {pixels,at}=view,{left,top,own,fresh,shown}=k,width=k.right-left;
    for(let i=0;i<fresh.length;i++){
     if(!fresh[i])continue;
     const from=at(left+i%width,top+Math.trunc(i/width));
     shown[i]=from>=0&&pixels[from]===own[i*3]&&pixels[from+1]===own[i*3+1]&&pixels[from+2]===own[i*3+2]?1:0;
    }
    const path=clipPath(shown,width,k.bottom-top);
    if(path!==c.path){c.path=path;changed.push(c);}
   }
  }finally{if(view)textures.unlock(destination);}
  for(const c of changed)c.covered(c.path);
 }
 function add(control){controls.push({area:control.area,get picture(){return control.picture??null;},covered:control.covered,kept:null,path:''});}
 return{add,painted,composing,composed};
}
// The shown pixels of a control (rows top-down) as a CSS clip-path in its own pixels: none ('') when all of them
// show, an empty inset when none does, else the rectangles that each row's runs of shown pixels make with the same
// runs in the rows below.
function clipPath(shown,width,height){
 if(!shown.includes(0))return'';
 if(!shown.includes(1))return'inset(50%)';
 let path='',open=new Map();
 for(let y=0;y<=height;y++){
  const runs=new Map();
  for(let x=0;y<height&&x<width;x++){
   if(!shown[y*width+x])continue;
   const from=x;while(x+1<width&&shown[y*width+x+1])x++;
   const key=from+' '+(x+1);runs.set(key,open.get(key)??y);
  }
  for(const [key,top]of open)if(!runs.has(key)){const [from,to]=key.split(' ');path+=`M${from} ${top}H${to}V${y}H${from}Z`;}
  open=runs;
 }
 return`path('${path}')`;
}
