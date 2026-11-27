import {pointOddballzPhysicalToy} from './grub-jar.js';
import {dirtyOddballzPhysicalOwner,playOddballzPhysicalSound,putOddballzPhysicalInShelf} from './physical-owner.js';
import {setOddballzSpriteRect} from './egg.js';
import {selectOddballzShelfPaint} from './shelf-contents.js';
import {drawOddballzFrame} from './playpen.js';

const word=n=>n<<16>>16;
const inside=(r,x,y)=>x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom;
const translate=(r,x,y)=>({left:word(r.left+x),top:word(r.top+y),right:word(r.right+x),bottom:word(r.bottom+y)});
const expand=(r,n)=>({left:word(r.left-n),top:word(r.top-n),right:word(r.right+n),bottom:word(r.bottom+n)});

// 1150:6a0f..6f23. The popup is anchored to the shelf swatch, even when
// the press fell near its edge. Row five initially holds the current colour.
function open(picker,w){
 const slot=picker.rect,strip=picker.player.strip,base=strip.named('BaseA');
 const x=word(slot.right-base.left),y=word(slot.top-base.top-137);
 const frame=translate(base,x,y);
 picker.held=0;w.held=1;picker.z=10000;
 const count=picker.field7f73=16+(w.scene.colours.patterns?.length??0);
 picker.field7f75=(w.shell.field404-5+count)%count;
 picker.field7f7b=1;picker.field7f79=0;
 picker.slotBounds=expand(slot,20);picker.popupBounds=expand(frame,10);
 picker.arrows=[0,1].map(i=>translate(strip.named('View_Button'+i+'B'),x,y));
 picker.swatches=Array.from({length:6},(_,i)=>translate(strip.named('View_View'+i+'A'),x,y));
 picker.selectors=Int16Array.from(picker.swatches,(_,i)=>(picker.field7f75+i)%count);
 setOddballzSpriteRect(picker,frame,w.stage);dirtyOddballzPhysicalOwner(picker);
 if(picker.sound)playOddballzPhysicalSound(picker,97,w.shell);
}
// 1150:7291. The first immediate scroll subtracts four extra ticks,
// then held scrolling consumes two ticks per row.
function scroll(picker,direction){
 picker.field7f77=word(picker.field7f77-2);
 turn(picker,direction);
}
// The rows move by one, as 1150:7291 moves them; the held-arrow tick count (+7f77) is the arrows' own.
function turn(picker,direction){
 const count=picker.field7f73;
 picker.field7f75=(picker.field7f75+direction+count)%count;
 const rows=picker.selectors;
 if(direction<0){rows.copyWithin(1,0,5);rows[0]=picker.field7f75;}
 else{rows.copyWithin(0,1);rows[5]=(picker.field7f75+5)%count;}
 dirtyOddballzPhysicalOwner(picker);
}
function close(picker,w){
 w.held=0;picker.field7f7b=0;putOddballzPhysicalInShelf(picker,1,w);
 if(picker.sound)playOddballzPhysicalSound(picker,97,w.shell);
}

// 1150:69b1..7290, the type32 +f0 override. Walking out of both rectangles
// closes the popup even without a button edge. A release over plain chrome
// leaves it open for a subsequent press and release.
export function pointOddballzFlavorPicker(picker,w){
 if(!picker.field7f7b){
  pointOddballzPhysicalToy(picker,w);
  if(!picker.held)return;
  open(picker,w);
 }
 const {shell}=w,x=shell.x[0],y=shell.y[0],press=shell.left[0]&&!shell.left[1];
 const held=shell.left[0]&&shell.left[1],release=!shell.left[0]&&shell.left[1];
 if(picker.field7f7d||picker.field7f7f)dirtyOddballzPhysicalOwner(picker);
 picker.field7f7d=picker.field7f7f=0;
 const slot=inside(picker.slotBounds,x,y);
 // Port addition: wheel notches the page counted since the last update turn the open list, one
 // row each, while the pointer is over it. Nothing is counted while the list is shut, so a run without a wheel is as before.
 const notches=w.flavorWheel|0;w.flavorWheel=0;
 if((!inside(picker.popupBounds,x,y)&&!slot)||(picker.field7f79>0&&press&&slot))close(picker,w);
 else{
  for(let n=Math.min(Math.abs(notches),picker.field7f73);n>0;n--)turn(picker,Math.sign(notches));
  const arrow=picker.arrows.findIndex(r=>inside(r,x,y));
  if(arrow>=0){
   w.grabWait=3;
   picker[arrow===0?'field7f7d':'field7f7f']=Number(!!shell.left[0]);
   if(held)picker.field7f77=word(picker.field7f77+1);
   if(picker.field7f77>1||press){
    if(press)picker.field7f77=word(picker.field7f77-4);
    scroll(picker,arrow===0?-1:1);
   }
  }else if(picker.field7f79>1&&release){
   const row=picker.swatches.findIndex(r=>inside(r,x,y));
   if(row>=0){selectOddballzShelfPaint(w,picker.selectors[row]);close(picker,w);}
  }
 }
 picker.field7f79=Math.min(word(picker.field7f79+1),32766);
}

// 1150:73b9. Solid swatches use inclusive GDI rectangles, painted from
// shade 9 back to 0. The remaining width after division by ten goes to
// the first shade. Pattern swatches use an opaque, unscaled +50 FLM blit.
export function drawOddballzFlavorPicker(picker,w,surface,clear){
 const strip=picker.player.strip;
 drawOddballzFrame(surface,strip.named('BaseA'),picker.rect.left,picker.rect.top,clear);
 for(let i=0;i<2;i++)if(i===0?picker.field7f7d:picker.field7f7f){
  const r=picker.arrows[i];drawOddballzFrame(surface,strip.named('View_Button'+i+'B'),r.left,r.top,clear);
 }
 for(let i=0;i<6;i++){
  const r=picker.swatches[i],selector=picker.selectors[i],left=Math.max(0,r.left),top=Math.max(0,r.top);
  if(selector<16){
   const step=Math.trunc((r.right-r.left)/10),right=Math.min(surface.width-1,r.right),bottom=Math.min(surface.height-1,r.bottom);
   for(let shade=0;shade<10;shade++){
    const start=shade===0?left:Math.max(left,r.right-(10-shade)*step+1);
    const end=Math.min(right,r.right-(9-shade)*step);
    if(start>end)continue;
    const colour=w.scene.colours.index(10+selector*10+shade);
    for(let y=top;y<=bottom;y++)surface.pixels.fill(colour,y*surface.width+start,y*surface.width+end+1);
   }
  }else{
   const pattern=w.scene.colours.patterns[selector-16];
   const right=Math.min(surface.width,r.right),bottom=Math.min(surface.height,r.bottom);
   if(left>=right)continue;
   for(let y=top;y<bottom;y++){
    const from=(pattern.height-1-(y-r.top))*pattern.stride+left-r.left;
    surface.pixels.set(pattern.pixels.subarray(from,from+right-left),y*surface.width+left);
   }
  }
 }
}
