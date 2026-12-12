// Port addition: the Shelf's button 3 as the menu bar's gear (app.js bindOddballzMenuBarCommand). In the original it is
// Create Starter Kit, a gift box: SHLF's frame Shlf_Button3A (274, 56 to 311, 89) and the pressed frame after it. The
// port makes no Starter Kits, and on the page the button shows or hides the menu bar as the Petz Case menu button does. Its pictures
// become the gear in the Shelf's own picture, in every frame that holds the button's whole rectangle: up in ShlfA, ShlfB
// and ShlfC (the Shelf open, with its egg crate folded, and folded) and in the button's own first frame, pressed in the
// frame after it. The Shelf draws them where and when it draws itself and its buttons, so whatever is drawn in front of
// the Shelf covers the gear, and the Shelf's drawing order is unchanged.
// The gear is the original glyph (shared/browser-menu-bar-gear.js) made twice as large by Scale2x, the size of the gift and of
// the Shelf's other pictures, and drawn as the Shelf draws its own: up, in the checker of indices 202 and 192 that the
// gift's ribbon is drawn in on the orange key; pressed, in solid 185 on the lit yellow key, as the pressed gift is. The
// gift goes first: on the key's face (inside its edges), a pixel that is not one of the face's colours takes the colour
// of the nearest face pixel in its column, so the face keeps its own shading. The gear stands in the middle of the face.
import {BROWSER_GEAR_GLYPH} from '../shared/browser-menu-bar-gear.js';

// Scale2x (EPX): each pixel becomes four, and a corner takes the value that two of the pixel's neighbours share where
// they differ from the other two, so the glyph's diagonals stay smooth at twice its size.
function scale2x(rows){
 const at=(x,y)=>rows[y]?.[x]??'.',out=[];
 for(let y=0;y<rows.length;y++){
  let upper='',lower='';
  for(let x=0;x<rows[y].length;x++){
   const p=at(x,y),a=at(x,y-1),b=at(x+1,y),c=at(x-1,y),d=at(x,y+1);
   upper+=(c===a&&c!==d&&a!==b?a:p)+(a===b&&a!==c&&b!==d?b:p);
   lower+=(d===c&&d!==b&&c!==a?c:p)+(b===d&&b!==a&&d!==c?d:p);
  }
  out.push(upper,lower);
 }
 return out;
}
// The gear as the Shelf draws it, 26 by 24 pixels, rows top-down ('X' drawn).
export const ODDBALLZ_SHELF_GEAR=Object.freeze(scale2x(BROWSER_GEAR_GLYPH));
// Each key: its face in the button's rectangle ([left, top, right, bottom), from the rectangle's corner), the face's
// colours (the original's palette indices) and the gear's colour at a place of the rectangle.
export const ODDBALLZ_SHELF_GEAR_KEYS=Object.freeze({
 up:Object.freeze({face:[4,0,34,28],colours:[140,141,142,143],gear:(x,y)=>(x+y)&1?202:192}),
 pressed:Object.freeze({face:[2,3,32,29],colours:[224],gear:()=>185})});

// A frame's pixels with the gear on the key; rect is the button's rectangle. A frame's rows are bottom-up.
function paint(frame,rect,key){
 const source=frame.pixels,pixels=new Uint8Array(source),[left,top,right,bottom]=key.face,face=new Set(key.colours);
 const at=(x,y)=>(frame.bottom-1-rect.top-y)*frame.stride+rect.left-frame.left+x;
 for(let x=left;x<right;x++)for(let y=top;y<bottom;y++){
  if(face.has(source[at(x,y)]))continue;
  let colour=key.colours[0];
  for(let d=1;d<bottom-top;d++){
   if(y-d>=top&&face.has(source[at(x,y-d)])){colour=source[at(x,y-d)];break;}
   if(y+d<bottom&&face.has(source[at(x,y+d)])){colour=source[at(x,y+d)];break;}
  }
  pixels[at(x,y)]=colour;
 }
 const gear=ODDBALLZ_SHELF_GEAR,x0=left+((right-left-gear[0].length)>>1),y0=top+((bottom-top-gear.length)>>1);
 for(let y=0;y<gear.length;y++)for(let x=0;x<gear[y].length;x++)if(gear[y][x]==='X')pixels[at(x0+x,y0+y)]=key.gear(x0+x,y0+y);
 return pixels;
}
const holds=(frame,rect)=>frame.left<=rect.left&&frame.top<=rect.top&&frame.right>=rect.right&&frame.bottom>=rect.bottom;
// The Shelf's strip with the gear. The frames that show button 3 are new ones; the decoded pictures, which other
// playpens may share, are left as they are, and every other frame is the strip's own. A strip without the original's
// button (two frames of one 37 by 33 rectangle) is answered as it is.
export function oddballzShelfWithGear(strip){
 const up=strip.frames.find(frame=>frame?.name==='Shlf_Button3A'),pressed=up&&strip.frames[up.index+1];
 if(!pressed||up.right-up.left!==37||up.bottom-up.top!==33||pressed.left!==up.left||pressed.top!==up.top||pressed.right!==up.right||pressed.bottom!==up.bottom)return strip;
 const {up:upKey,pressed:pressedKey}=ODDBALLZ_SHELF_GEAR_KEYS;
 const frames=strip.frames.map(frame=>frame?.pixels&&holds(frame,up)?{...frame,pixels:paint(frame,up,frame===pressed?pressedKey:upKey)}:frame);
 return{...strip,frames,named:name=>frames[strip.named(name).index]};
}
