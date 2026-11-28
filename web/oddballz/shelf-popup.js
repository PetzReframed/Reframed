import {createOddballzSprite,setOddballzSpriteRect} from './egg.js';
import {initializeOddballzNamedPhysicalOwner,putOddballzPhysicalInLimbo} from './physical-owner.js';
import {oddballzShelfSlotRect} from './shelf-contents.js';

// 1150:46f7, DS:44a8 and DS:4394. Slot hit-testing precedes all buttons.
const slotStrings=[9300,9301,9302,9303,9304,9305,9306,9307,9308,9309,9310,9312,9313];
const buttonStrings=[9401,9402,9403,9405,9406,9407,9408,9410,9412,9413,9415,9416,9417];
function popupLabel(w){
 const {shelf,shell,crate}=w,layout=shelf.contents??shelf.paintedTray,strings=w.shelfPopup.strings;
 if(!layout)return;
 const slots=shelf.contents?layout.slots:layout.helpSlots;
 const x=shell.x[0],y=shell.y[0],hit=r=>r&&x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom;
 if(shelf.field7f73){
  for(let i=0;i<slots.length;i++){
   if(!hit(oddballzShelfSlotRect(slots[i],i)))continue;
   if(i<13)return strings.get(slotStrings[i]);
   if(!shelf.field7f77)return;
   const egg=crate.eggs.find(egg=>egg.tray===crate.tray&&egg.slot===i-12);
   return egg&&(egg.name||w.scene.creatures?.get(egg.code)?.name)||strings.get(9311);
  }
 }
 const count=shelf.field7f73?(shelf.field7f77?13:10):7;
 for(let i=0;i<count;i++){
  if(!hit(shelf.contents?layout.buttons[i]:shelf.staticButtons?.entries[i]?.rect))continue;
  // 1150:48c2 reads Shell +2b8; the port's full screen is the browser's (shell.fullScreen: shelf-contents.js).
  if(i===2)return strings.get(shell.fullScreen?9404:9403);
  // Port addition: where button 3 is the menu bar's gear (app.js bindOddballzMenuBarCommand), what a press does to the
  // bar now; string 9405, Create Starter Kit, names the original's command.
  if(i===3&&w.scene?.menuBarLabel)return w.scene.menuBarLabel();
  if(i===6)return strings.get(shelf.field7f73?9408:9409);
  if(i===9)return strings.get(shelf.field7f77?9413:9414);
  if((i===12&&w.retail)||((i===10||i===11)&&!w.retail))return;
  return strings.get(buttonStrings[i]);
 }
 if(count===13&&hit(layout.funnel))return strings.get(9418);
}

export function createOddballzShelfPopup(strings,resources,context){
 const owner=Object.assign(createOddballzSprite(31),{field67:1,takeable:0,text:'',pending:0,drawn:0,strings});
 initializeOddballzNamedPhysicalOwner(owner,31,'PopUp',resources,context);
 putOddballzPhysicalInLimbo(owner,1,context);
 return owner;
}

// 1150:1df4..1e87. Disabled automatic help freezes the hover counter.
// The separate right-button path queries the actual stage holders on every sample.
export function requestOddballzShelfPopup(w){
 const {shell,shelf,shelfPopup}=w;
 let hover=false;
 if(shell.field440){
  const still=shell.x[0]===shell.x[1]&&shell.y[0]===shell.y[1]&&shell.left[0]===shell.left[1];
  shelf.field8259=still?(shelf.field8259+1)<<16>>16:0;
  hover=shelf.field8259>=14;
 }
 if(!hover&&!(shell.right[0]&&!w.list.some(s=>s.field5b&&s.held)))return;
 const text=popupLabel(w);
 if(text){shelfPopup.text=text;shelfPopup.pending=1;}
}

// 1140:3a6b. The render receipt survives until the next owner update.
export function tickOddballzShelfPopup(w){
 const owner=w.shelfPopup;
 if(!owner.pending){
  if(owner.drawn)putOddballzPhysicalInLimbo(owner,1,w);
  return;
 }
 const {width,height}=w.scene.textPlatform.measurePopupText(owner.text);
 const x=w.shell.x[0]-Math.trunc(width/2),y=w.shell.y[0]+40-Math.trunc(height/2);
 putOddballzPhysicalInLimbo(owner,0,w);
 setOddballzSpriteRect(owner,{left:x-5,top:y-3,right:x+width+5,bottom:y+height+3},w.stage);
}

// 1140:3bc6, FillRect, centered DrawText and a one-pixel FrameRect.
export function drawOddballzShelfPopup(owner,surface,platform){
 if(!owner.shown)return;
 if(owner.pending){
  const {left,top,right,bottom}=owner.rect,{width,height,pixels}=surface;
  const background=platform.systemColorIndex(15),foreground=platform.systemColorIndex(16),border=platform.systemColorIndex(19);
  const x0=Math.max(0,left),x1=Math.min(width,right);
  if(x0<x1){
   for(let y=Math.max(0,top);y<Math.min(height,bottom);y++)pixels.fill(background,y*width+x0,y*width+x1);
   platform.drawText(surface,owner.text,{left:left+3,right:right-3,top:top+3,bottom:bottom-3},
    {height:-10,face:'MS Sans Serif',align:'center',foreground,background});
   for(let y=Math.max(0,top);y<Math.min(height,bottom);y++){
    if(y===top||y===bottom-1)pixels.fill(border,y*width+x0,y*width+x1);
    else{
     if(left>=0)pixels[y*width+left]=border;
     if(right<=width)pixels[y*width+right-1]=border;
    }
   }
  }
 }
 owner.drawn=owner.pending;owner.pending=0;
}
