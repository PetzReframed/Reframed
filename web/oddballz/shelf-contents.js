// ShelfSprite 1150:4b86, geometry and physical-owner publication.
import {createOddballzFilmstripPlayer,oddballzCrateRects,oddballzFilmstripSequenceLength,oddballzSpriteEdges,queueOddballzFilmstrip,setOddballzSpriteRect} from './egg.js';
import {setOddballzCursor} from './cursor.js';
import {pointOddballzPhysicalToy} from './grub-jar.js';
import {dirtyOddballzPhysicalOwner,initializeJackHead,putOddballzPhysicalInShelf,setOddballzPhysicalHolder} from './physical-owner.js';
import {remapOddballzFlavorFrames,remapOddballzFoodTube} from './food-filmstrip.js';
import {paintOddballzBall} from './ballz.js';
import {oddballzUnits,tellOddballzCreatures} from './units.js';
import {oddballzCopiesOf} from './toy-copies.js';

const ids=[16,17,18,19,20,21,22,24,25,15,26,23,32],NO_EGGS=Object.freeze([]);
// Port addition (toy-copies.js): every sprite of a slot's toy, which is the one the stage finds until it has copies.
const spritesOf=(w,type)=>oddballzCopiesOf(w,type)??[w.resolveSprite(type)];
// 1150:3cf7. Slots 9/10 (Jar and Switch) and the picker/egg slots have no case.
export function cleanupOddballzShelfToys(w){
 for(const slot of [0,1,2,3,4,5,6,7,8,11]){
  if(!w.retail&&slot!==0&&slot!==3)continue;
  for(const toy of spritesOf(w,ids[slot])){
   // A compact playpen can lack this toy. The stage lookup falls back to an eye.
   if(toy?.type!==ids[slot])continue;
   if(slot===4)initializeJackHead(toy,w.random);
   toy.sound?.stop();toy.sound?.clear();
   // The confirmation is modeless. A toy can still be in the player's hand when Cleanup returns it.
   if(toy.held){toy.held=0;w.held=0;w.cursor(0,0);}
   const clamp=toy.clampRect;clamp.left=clamp.right=clamp.top=clamp.bottom=0;
   putOddballzPhysicalInShelf(toy,1,w);
  }
 }
}
// Port addition (toy-copies.js): a copy just made takes the colour its type has now, as the three refreshes below
// give it to every sprite of the type: the Flavorizer the chosen paint, the Liqui-Food the Shelf's flavor, the
// Locopop the Shelf's Locopop colour.
export function colourOddballzToyCopy(w,toy){
 if(toy.type===25){toy.field7f71=s16(w.shelf.field8269+1);paintOddballzBall(toy,6,w.shelf.field8269,w);return;}
 const selector=toy.type===23?w.shell.field404:toy.type===24?w.shelf.field8267:null;
 if(selector===null)return;
 toy.field7f71=s16(selector+1);remapOddballzFoodTube(toy,selector,w.scene.colours);
}
const toys=['RGunA','BallA','MagnA','MoleA','JackA','WindA','FireA','BarsA','LPopA','GJarA','SwchA','DropA','ViewA'];
export const ODDBALLZ_SHELF_BUTTONS=['Shlf_Button0A','Shlf_Button1A','Shlf_Button2A','Shlf_Button3A','Shlf_Button4A','Shlf_Button5A','Shlf_TabA',
 'Drop_Button0A','Drop_Button1A','EgCr_TabA','EgCr_Button0A','EgCr_Button1A','EgCr_Button2A'];
const letters='ABCDEFGHIJKL';
export function compactOddballzShelfControls(shelf,strip){
 return shelf.staticButtons??={strip,offsets:new Int16Array(ODDBALLZ_SHELF_BUTTONS.length),entries:[]};
}
// Earlier bundles have the authored SHLF sequences without the physical toy owners.
export function enableLegacyShelfButton(world,index){
 const strip=world.scene.shelf;
 if(world.scene.stageContents||world.shelf?.contents||!strip?.frames)return;
 const start=strip.frames.find(frame=>frame?.name===ODDBALLZ_SHELF_BUTTONS[index]);
 if(!start||start.flags&4||!strip.frames[start.index+1])return;
 const tab=index===6||index===9;
 if((index===2||tab)&&oddballzFilmstripSequenceLength({strip},start.index)!==4)return;
 if(index===6&&!strip.frames.some(frame=>frame?.name==='ShlfC'))return;
 if(index===9&&!strip.frames.some(frame=>frame?.name==='ShlfB'))return;
 const buttons=compactOddballzShelfControls(world.shelf,strip);
 buttons.entries[index]={start:start.index,rect:null};
 if(tab&&!buttons.player){buttons.player=createOddballzFilmstripPlayer(strip);buttons.player.current=strip.named('ShlfA').index;}
}
const s16=n=>(n<<16)>>16;
// 1150:353d. The current paint belongs to the Dropper and its two Shelf
// images. The Lollipop keeps its previous selector until actually painted.
export function refreshOddballzShelfPaint(w){
 const {shelf,shell}=w,selector=shell.field404;
 const player=shelf.player??shelf.staticButtons;
 if(player){
  const strip=player.strip;
  remapOddballzFlavorFrames(player,[strip.named('DropA').index,strip.named('ViewA').index],selector,w.scene.colours,true);
  if((shelf.player||w.dropper)&&w.retail){
   for(const dropper of spritesOf(w,23))if(dropper){dropper.field7f71=s16(selector+1);remapOddballzFoodTube(dropper,selector,w.scene.colours);}
  }
  dirtyOddballzPhysicalOwner(shelf);
 }
 const flavor=s16(selector+1);
 // Port addition (units.js): each creature has its own favourite and poison flavor.
 for(const u of oddballzUnits(w)){
  const id=u.cat.field9223===flavor?13:u.cat.field9225===flavor?14:0;
  if(id){u.event(id);u.brain?.recordEvent(id,flavor);}
 }
}
// 11a8:098a reads global row 0x32. Keep the native refresh for every
// selection. Persist a changed choice or an explicit retry of a failed one.
const paintSaves=new WeakMap();
export function selectOddballzShelfPaint(w,selector){
 const changed=w.shell.field404!==selector;
 w.shell.field404=selector;
 refreshOddballzShelfPaint(w);
 if(!changed&&!paintSaves.get(w)?.failed)return;
 const profiles=w.scene.creatureProfiles;
 profiles?.toyOptions?.set(0x32,selector);
 if(!w.scene.writeToyOptions)return;
 const submission={failed:false};paintSaves.set(w,submission);
 let write;
 try{write=w.scene.writeToyOptions(new Map([[0x32,selector]]));}
 catch(error){submission.failed=true;throw error;}
 return Promise.resolve(write).then(saved=>{
  submission.failed=saved===false;
  if(!submission.failed&&paintSaves.get(w)===submission)paintSaves.delete(w);
  return saved;
 },error=>{submission.failed=true;throw error;});
}
// 1150:24d9..2612, after inherited motion and the funnel decision.
export function tickOddballzShelfHandEdges(w){
 const shelf=w.shelf,edge=oddballzSpriteEdges(shelf);
 if(edge.dropped||(!shelf.was.field7e47&&shelf.field7e47)){
  shelf.fielda7=1;
  if(edge.dropped){w.cursor(0,0);tellOddballzCreatures(w,shelf.speed>50?4:3);}
 }else if(edge.grabbed||edge.grabbedRight){
  shelf.fielda7=0;
  if(edge.grabbed){w.cursor(1,1);tellOddballzCreatures(w,2);}
 }
}
export function pointOddballzShelf(w){
 if(w.shelf.field826b){
  setOddballzCursor(w.hand,0,w.shell,1);w.shelf.field826b=0;
 }
 pointOddballzPhysicalToy(w.shelf,w);
 pointOddballzShelfButtons(w);
}
// 1150:4109. Retail presses on the first nine toy slots consult the
// physical holder. Jar, switch, Dropper and viewer explain the slot itself.
const retailSlotTips=[0x233c,0x233d,0x2340,0x2342,0x2343,0x2344,0x2341,0x2347,0x233f,0x2346,0x233e,0x2345,0x2345];
const starterSlotTips=[0x233c,0x234b,0x234e,0x2342,0x2350,0x2356,0x234f,0x2352,0x234d,0x2346,0x234c,0x2351,0x2351];
// 1150:3349 distinguishes a registered egg from its current home flag.
export function checkCratePress(w){
 const {shelf,shell,crate}=w,layout=shelf.contents??shelf.paintedTray??oddballzCrateRects(crate,w.place);
 const crateBounds=shelf.contents?layout.crateBounds:layout.crate;
 const x=shell.x[0],y=shell.y[0];
 if(!crateBounds||x<crateBounds.left||x>crateBounds.right||y<crateBounds.top||y>crateBounds.bottom)return;
 let tip=9114;
 if(shelf.field7f73&&shelf.field7f77){
  for(let slot=0;slot<12;slot++){
   const index=shelf.contents?slot+13:slot,r=layout.slots[index];
   if(x<r.left||x>r.right||y<r.top||y>r.bottom)continue;
   if(!crate.eggs.some(egg=>egg.tray===crate.tray&&egg.slot===slot+1))continue;
   // Port addition (units.js): where several may be out, the empty slot of an egg that is out says nothing until
   // the most are out; tip 9047 ("first drop this one in the funnel") would not be true before that.
   if(crate.out.length<crate.most&&(!layout.home||layout.home[index]||crate.most>1))return;
   tip=9047;break;
  }
 }
 w.shelfSound?.refuseEgg?.();
 w.textTips?.showTip(tip);
}
export function explainShelfSlot(w){
 if(!w.textTips?.field7f73)return;
 const {shelf,shell}=w,x=shell.x[0],y=shell.y[0];
 const slots=shelf.contents?.slots??shelf.paintedTray?.helpSlots;
 if(!slots||(!shelf.contents&&!shelf.field7f73))return;
 const tips=w.retail?retailSlotTips:starterSlotTips;
 for(let i=0;i<tips.length;i++){
  const r=oddballzShelfSlotRect(slots[i],i);
  if(x<r.left||x>r.right||y<r.top||y>r.bottom)continue;
  const needsToy=w.retail?i<9:i===0||i===3;
  if(needsToy&&!spritesOf(w,ids[i]).some(toy=>toy?.type===ids[i]&&toy.holder===shelf))return;
  if(!w.retail&&i===10)shell.field4=0x12;
  w.textTips.showTip(tips[i]);
  return;
 }
}
// Shelf +f0 (1150:0e3c). A release inside commits the pressed frame.
export function pointOddballzShelfButtons(w,staticButtons=null){
 const {shelf,shell}=w;
 if(staticButtons&&shelf.field826b){setOddballzCursor(w.hand,0,shell,1);shelf.field826b=0;}
 const offsets=staticButtons?.offsets??shelf.buttonFrameOffsets;
 // 1150:0efb: the window-size button (2; its frames: window, pressed, full screen, pressed) loses its full-screen
 // picture when the Shell is not in full screen (the original's word is +2b8; the port's is shell.fullScreen, the
 // browser's full screen as app.js keeps it, so +2b8 and what the game does by it stay as in a window). Port additions:
 // a button nobody is pressing also takes the full-screen picture when the page went there by another control (the
 // menu bar's icon), so the two always show the same state; and a button held down when full screen ends (Escape,
 // which the original's full screen has no like of) is let go with its picture.
 const sizeRect=staticButtons?staticButtons.entries[2]?.rect:shelf.contents?.buttons[2];
 if(sizeRect){
  const full=shell.fullScreen===1,rest=full?2:0,pressed=shelf.pressedButton===2;
  if(pressed?!full&&offsets[2]>1:offsets[2]!==rest){
   if(pressed){shelf.pressedButton=null;shelf.buttonOutside=false;}
   offsets[2]=rest;dirtyShelfSlot(shelf,sizeRect);
  }
 }
 if(w.held){
  // The held-object branch of 1150:0e3c disarms each pressed button.
  const i=shelf.pressedButton;
  if(i!=null){
   if(!shelf.buttonOutside)offsets[i]--;
   shelf.pressedButton=null;shelf.buttonOutside=false;dirtyShelfSlot(shelf,staticButtons?staticButtons.entries[i].rect:shelf.contents.buttons[i]);
  }
  return;
 }
 const press=shell.left[0]&&!shell.left[1],release=!shell.left[0]&&shell.left[1];
 if(press&&!staticButtons){checkCratePress(w);explainShelfSlot(w);}
 if(w.retail===false&&!staticButtons)return;
 // 1150:0e3c tests shell +240 against the last published +8249 RECT.
 if(shell.rightDouble[0]){
  const r=staticButtons?(w.toyOptionsAvailable&&shelf.field7f73&&shelf.paintedTray?.toyBounds):shelf.contents.toyBounds;
  const x=shell.x[0],y=shell.y[0];
  if(r&&x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom)shell.field4=2;
 }
 const open=staticButtons?shelf.field7f73!==0:shelf.field7f73,crateOpen=staticButtons?shelf.field7f77!==0:shelf.field7f77;
 const last=open?(crateOpen?11:9):6;
 for(let i=0;i<=last;i++){
  if(staticButtons&&!staticButtons.entries[i]?.rect)continue;
  const help=i===0&&w.scene?.helpAvailable;
  const camera=i===4&&(w.crate?.out?.length?w.scene?.cameraAvailable:w.scene?.showEmptyCamera);
  const quit=i===5&&w.scene?.quitAvailable;
  const size=i===2&&w.retail&&w.scene?.fullScreenAvailable;
  // Port addition: button 3 is the menu bar's gear where the page has a bar (app.js bindOddballzMenuBarCommand).
  const menuBar=i===3&&w.scene?.menuBarAvailable;
  if(i<6&&!help&&!(i===1&&w.scene?.eggInfoAvailable)&&!camera&&!quit&&!size&&!menuBar&&shelf.pressedButton!==i)continue;
  const r=staticButtons?staticButtons.entries[i].rect:shelf.contents.buttons[i],x=shell.x[0],y=shell.y[0];
  const inside=x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom;
  const tab=i===6||i===9;
  if(press&&inside&&(!tab||(w.lightSwitch?.field7f73??w.lightsOn))){
   shelf.pressedButton=i;w.grabWait=3;offsets[i]++;dirtyShelfSlot(shelf,r);setOddballzCursor(w.hand,6,shell);
  }
  if(shelf.pressedButton!==i)continue;
  if(release){
   shelf.pressedButton=null;
   if(inside){
    const player=staticButtons??shelf.player;
    offsets[i]=(offsets[i]+1)%oddballzFilmstripSequenceLength(player,player.strip.named(ODDBALLZ_SHELF_BUTTONS[i]).index);
    w.cursor(0,0);
   }else if(!shelf.buttonOutside)offsets[i]--;
   shelf.buttonOutside=false;dirtyShelfSlot(shelf,r);
   if(i===0){
    // 1150:142b..1496. The shelf announces event 10 before opening Help.
    if(inside&&help){tellOddballzCreatures(w,10);shell.field4=6;w.shelfSound?.buttonClick(w.random.next()%2===0);}
   }else if(inside&&i===1){
    // 1150:1499..152b. Shell stores both identifiers zero-based.
    const egg=w.crate.out[0];
    tellOddballzCreatures(w,11);shell.field4=15;shell.field20c=egg?egg.tray-1:-1;shell.field20e=egg?.slot??-1;
    w.shelfSound?.buttonClick(w.random.next()%2===0);
   }else if(i===2){
    // 1150:152c..166c, the retail branches (DS:82e0 set). The release left the frame at 0 (back to the window:
    // command 10, event 8, then sound 0x2a) or at 2 (full screen: command 9, sound 0x29, event 7, then the tip
    // 0x2349). Both clear the pop-up's hover count (+8259). Neither draws a random number.
    if(inside&&size){
     shelf.field8259=0;
     if(offsets[i]===0){shell.field4=10;tellOddballzCreatures(w,8);w.shelfSound?.setFullScreen(false);}
     else{shell.field4=9;w.shelfSound?.setFullScreen(true);tellOddballzCreatures(w,7);w.resolveSprite(30)?.showTip?.(0x2349);}
    }
   }else if(i===3){
    // 1150:166f..16dd, in both editions: event 12, Shell command 5, then a button click (0x7c or 0x25 by one random
    // number). The original's command 5 makes a Starter Kit; the page answers it with the menu bar instead.
    if(inside&&menuBar){tellOddballzCreatures(w,12);shell.field4=5;w.shelfSound?.buttonClick(w.random.next()%2===0);}
   }else if(i===4){
    if(inside&&camera)shell.field4=7;
   }else if(i===5){
    if(inside&&quit){shell.field4=13;w.shelfSound?.buttonClick(w.random.next()%2===0);}
   }else if(inside&&tab){
    if(i===9&&w.crate.funnel){offsets[i]=0;continue;}
    const minimized=offsets[i]!==0;
    if(i===6){
     shelf.field8259=0;
     queueOddballzFilmstrip(staticButtons?.player??shelf.player,minimized?'ShlfC':shelf.field7f77?'ShlfA':'ShlfB');
     shelf.field7f73=Number(!minimized);
    }else{
     queueOddballzFilmstrip(staticButtons?.player??shelf.player,minimized?'ShlfB':'ShlfA');
     shelf.field7f77=Number(!minimized);
    }
    shelf.field7f75=1;
    tellOddballzCreatures(w,minimized?5:6);w.shelfSound?.setShelfMinimized(minimized);
   }else if(inside&&i>=10){
    const count=oddballzEggTrayCount(w.crate);
    w.crate.tray=1+(w.crate.tray-1+(i===10?-1:1)+count)%count;
    setOddballzCursor(w.hand,-99,shell,1);shelf.field826b=1;
    // All twelve PutAwayA strips are already decoded in the browser bundle.
    // The draw pass selects them by their authored tray and slot.
    w.shelfSound?.turnEggTray();
    w.crate.startupVoices=false;
    w.cat.field9259=-1;w.cat.field925b=14;
    dirtyShelfSlot(shelf,staticButtons?shelf.rect:shelf.contents.crateBounds);
   }else if(inside){
    const direction=i===7?-1:1,count=16+(w.scene.colours.patterns?.length??0);
    selectOddballzShelfPaint(w,(shell.field404+direction+count)%count);
    w.shelfSound?.stepPaintSelector(direction);
   }
  }else if(inside===!!shelf.buttonOutside){
   shelf.buttonOutside=!inside;offsets[i]+=inside?1:-1;dirtyShelfSlot(shelf,r);
   if(inside)setOddballzCursor(w.hand,6,shell);else w.cursor(0,0);
  }
 }
}
// 1118 TAG registration first reserves the authored trays, then adds one
// for unassigned eggs. Manifest tray/slot records are already assigned.
export function oddballzEggTrayCount(crate){
 return crate.eggs.reduce((highest,egg)=>Math.max(highest,egg.tray),0)+1;
}
// 1150:3af4. The shelf marker uses ramp shade 2; the physical Lollipop
// takes the one-based flavor and paints ball 6 using that ball's own shade.
export function refreshOddballzShelfLollipop(w){
 const {shelf}=w;
 const player=shelf.player??(w.lollipop?shelf.staticButtons:null);
 if(!w.retail||!player)return;
 const selector=shelf.field8269;
 remapOddballzFlavorFrames(player,[player.strip.named('LPopA').index],selector,w.scene.colours);
 for(const lollipop of spritesOf(w,25))if(lollipop){
  lollipop.field7f71=s16(selector+1);
  paintOddballzBall(lollipop,6,selector,w);
 }
 dirtyOddballzPhysicalOwner(shelf);
}
// 1150:38b8. Both drawings take their flavor from the Shelf selector.
export function refreshOddballzShelfFlavor(w){
 const {shelf}=w;
 const player=shelf.player??(w.slimeFood?shelf.staticButtons:null);
 if(!w.retail||!player)return;
 const flavor=shelf.field8267,start=player.strip.named('BarsA').index;
 const count=shelf.player?7:Math.min(7,oddballzFilmstripSequenceLength(player,start));
 remapOddballzFlavorFrames(player,Array.from({length:count},(_,i)=>start+i),flavor,w.scene.colours);
 for(const tube of spritesOf(w,24))if(tube){
  tube.field7f71=flavor+1;
  remapOddballzFoodTube(tube,flavor,w.scene.colours);
 }
 dirtyOddballzPhysicalOwner(shelf);
}
const zero=()=>({left:0,top:0,right:0,bottom:0});
const rects=n=>Array.from({length:n},zero);
function translate(out,source,x,y){
 out.left=s16(source.left+x);out.right=s16(source.right+x);
 out.top=s16(source.top+y);out.bottom=s16(source.bottom+y);
 return out;
}
function expanded(out,a,b,c){
 out.left=s16(Math.min(a.left,b.left,c?c.left:Infinity)-5);
 out.right=s16(Math.max(a.right,b.right,c?c.right:-Infinity)+5);
 out.top=s16(Math.min(a.top,b.top,c?c.top:Infinity)-5);
 out.bottom=s16(Math.max(a.bottom,b.bottom,c?c.bottom:-Infinity)+5);
}
// 1150:4b86 builds the return area from the Ball, Dropper and Food slots.
export function compactOddballzToyBounds(strip,dx,dy,foodSlot=null){
 const bounds=zero();
 const food=strip.named('BarsA');
 if(foodSlot)translate(foodSlot,food,dx,dy);
 expanded(bounds,strip.named('BallA'),strip.named('DropA'),food);
 return translate(bounds,bounds,dx,dy);
}

// 1150:4019. The jumps for slots 3 and 4 enter straight-line code that
// continues into the subsequent slot's arithmetic. These are the net deltas.
const slotDeltas=[[2,2,-2,-2],[4,4,-2,-3],[2,3,-2,-2],[2,0,-5,-4],[4,3,-10,-2],[4,3,-4,0],
 [14,5,0,-5],[0,0,0,0],[2,2,-2,-2]];
export function oddballzShelfSlotRect(rect,slot){
 const [left,top,right,bottom]=slotDeltas[slot]??[0,0,0,0];
 return{left:s16(rect.left+left),right:s16(rect.right+right),top:s16(rect.top+top),bottom:s16(rect.bottom+bottom)};
}
function indexed(strip,index){
 const frame=strip.frames[index];
 if(!frame)throw Error(`Shelf filmstrip has no frame at index ${index}.`);
 return frame;
}

// 1080:0395 with a non-null slot rectangle and Shelf +af set.
function dirtyShelfSlot(shelf,rect){
 if(rect.left||rect.top||rect.right||rect.bottom){
  if(shelf.fieldb5||shelf.fieldb7||shelf.fieldb9||shelf.fieldbb){
   shelf.fieldb5=Math.min(shelf.fieldb5,rect.left);shelf.fieldb7=Math.min(shelf.fieldb7,rect.top);
   shelf.fieldb9=Math.max(shelf.fieldb9,rect.right);shelf.fieldbb=Math.max(shelf.fieldbb,rect.bottom);
  }else{
   shelf.fieldb5=rect.left;shelf.fieldb9=rect.right;shelf.fieldb7=rect.top;shelf.fieldbb=rect.bottom;
  }
 }
 if(shelf.fieldb3===0)shelf.fieldb1=0;
}

// 1150:1e8a..2269 advances GJarA first, then BarsA. Automatic opening
// ignores the grab claim; hovering with an existing grab leaves the cover alone.
export function tickOddballzShelfCovers(world){
 const {shelf,shell}=world,x=s16(shell.x[0]),y=s16(shell.y[0]);
 function advance(rect,automatic,offset,length,flag,availability){
  const hover=x>=rect.left&&x<=rect.right&&y>=rect.top&&y<=rect.bottom;
  const opening=automatic||hover;
  if(!automatic&&hover&&world.held)return;
  if(opening&&shelf[offset]===0)world.shelfSound?.irisOpen();
  else if(!opening&&shelf[offset]===shelf[length]-1)world.shelfSound?.irisClose();
  const next=s16(shelf[offset]+(opening?1:-1));
  shelf[offset]=next;
  if(opening&&next>=shelf[length])shelf[offset]=s16(shelf[length]-1);
  else if(!opening&&next<0)shelf[offset]=0;
  else if(automatic||shelf.field7f73!==0)dirtyShelfSlot(shelf,rect);
  shell[availability]=Number(opening);shelf[flag]=Number(opening);
 }
 const layout=shelf.contents;
 if(layout)advance(layout.slots[9],shell.field436===0,'field825f','field825d','field825b','field438');
 const rect=layout?.slots[7]??shelf.paintedTray?.foodSlot;
 if(rect){
  const away=layout?layout.home[7]===0:shelf.paintedTray.foodAtHome===0;
  advance(rect,shell.field43a!==0||away,'field8265','field8263','field8261','field43c');
 }
}
function offsetFrame(strip,name,offset){
 if(!Number.isInteger(offset))throw Error('Shelf contents require the native animation frame offset.');
 return indexed(strip,s16(strip.named(name).index+offset));
}

export function publishOddballzShelfContents(shelf,drawRect,context){
 const resolve=id=>{
  const owner=context.resolveSprite(id);
  if(owner?.type!==id)throw Error(`Shelf contents require the actual type ${id} owner.`);
  return owner;
 };
 const limbo=resolve(3);
 // Port addition (units.js): the egg sprites of the creature units after the first follow the one egg (type 14).
 const otherEggs=context.otherEggs?.()??NO_EGGS;
 const open=shelf.field7f73!==0,crateOpen=open&&shelf.field7f77!==0;
 const buttonCount=open?(crateOpen?13:10):7,slotCount=open?(crateOpen?25:13):0;
 const lights=resolve(26).field7f73;
 const {strip,current}=shelf.player,base=indexed(strip,current);
 const dx=s16(drawRect.left-base.left),dy=s16(drawRect.top-base.top);
 const layout=shelf.contents??={buttons:rects(13),shadows:rects(12),slots:rects(25),home:new Int16Array(25),
  funnel:zero(),toyBounds:zero(),crateBounds:zero()};
 translate(layout.funnel,strip.named('Shlf_FnlA'),dx,dy);
 layout.lights=lights;
 for(let i=0;i<buttonCount;i++)translate(layout.buttons[i],offsetFrame(strip,ODDBALLZ_SHELF_BUTTONS[i],shelf.buttonFrameOffsets[i]),dx,dy);
 for(let i=13;i<slotCount;i++)translate(layout.shadows[i-13],strip.named('Egg'+letters[i-13]+'_Shadow'),dx,dy);
 for(let i=0;i<slotCount;i++){
  let frame;
  if(i===9)frame=offsetFrame(strip,toys[i],shelf.field825f);
  else if(i===10)frame=strip.named(lights?'SwchA':'SwchB');
  else frame=strip.named(i<13?toys[i]:'Egg'+letters[i-13]);
  translate(layout.slots[i],frame,dx,dy);
 }
 if(shelf.field7f73!==0)expanded(layout.toyBounds,layout.slots[1],layout.slots[11],layout.slots[7]);
 else Object.assign(layout.toyBounds,zero());
 if(shelf.field7f73!==0&&shelf.field7f77!==0)expanded(layout.crateBounds,layout.slots[13],layout.slots[24]);
 else Object.assign(layout.crateBounds,zero());

 // 5777..5a1e. Lookup repeats before +24 because the stage owns the receiver.
 // Port addition (toy-copies.js): the sprites of a toy that has copies (nothing for a toy of one sprite, which is
 // looked up as before). Each of them moves with the Shelf, lies in the slot and takes the slot's rectangle.
 const copies=id=>context.copiesOf?.(id);
 const migrate=(id,from,to)=>{
  const made=copies(id);
  if(made){for(const toy of made)if(toy.holder===from)setOddballzPhysicalHolder(toy,to,context);return;}
  if(resolve(id).holder===from)setOddballzPhysicalHolder(resolve(id),to,context);
 };
 if(shelf.field7f75!==0){
  const opening=shelf.field7f73!==0,from=opening?limbo:shelf,to=opening?shelf:limbo;
  for(const id of ids)migrate(id,from,to);
  if(opening&&shelf.field7f77!==0)migrate(14,limbo,shelf);
  else migrate(14,shelf,limbo);
  for(const egg of otherEggs){
   const [eggFrom,eggTo]=opening&&shelf.field7f77!==0?[limbo,shelf]:[shelf,limbo];
   if(egg.holder===eggFrom)setOddballzPhysicalHolder(egg,eggTo,context);
  }
 }
 // Port addition (toy-copies.js): offer says which toy slots the Shelf's picture shows a toy in. It is home's word
 // for each slot (a toy at home is shown) unless the Shelf hands out copies: then a slot shows a toy to take while
 // its own toy is out, and nothing while it waits. It is kept apart from home, which the Food's cover reads.
 const offer=layout.offer??=new Int16Array(ids.length);
 for(let i=0;i<ids.length;i++){
  const id=ids[i],made=copies(id);
  layout.home[i]=made?Number(made.some(toy=>toy.holder===shelf||toy.holder===limbo)):Number(resolve(id).holder===shelf||resolve(id).holder===limbo);
  offer[i]=context.toyOffer?context.toyOffer(i,id,layout.home[i]):layout.home[i];
 }
 const trayEggs=layout.trayEggs??=[];
 trayEggs.length=0;
 if(shelf.field7f73!==0&&shelf.field7f77!==0){
  const {tray,eggs,out}=context.crate;
  layout.home.fill(0,13,25);
  let lastSlot=0,unsorted=false;
  for(const egg of eggs){
   if(egg.tray!==tray)continue;
   const slot=egg.slot;
   if(!Number.isInteger(slot)||slot<1||slot>12)continue;
   layout.home[12+slot]=1;
   if(lights){
    if(slot<lastSlot)unsorted=true;
    lastSlot=slot;trayEggs.push(egg);
   }
  }
  if(unsorted)trayEggs.sort((a,b)=>a.slot-b.slot);
  // The original's list of eggs out has five entries (1150:3033) and this loop reads five. Port addition (units.js):
  // where the playpen allows more than five out (crate.most), the list holds as many and all of them are read.
  const listed=context.crate.most>5?out.length:Math.min(5,out.length);
  for(let i=0;i<listed;i++){
   const egg=out[i];
   if(egg.tray===tray&&Number.isInteger(egg.slot)&&egg.slot>=0&&egg.slot<12)layout.home[13+egg.slot]=0;
  }
 }
 // 5c19..5e14. The copied and adjusted rectangle precedes the next lookup.
 // Physical +4 finishes with +14(NULL,1) after the stored middle and offstage flag.
 const publish=(owner,rect)=>{
  setOddballzSpriteRect(owner,rect,context.stage);dirtyOddballzPhysicalOwner(owner);
 };
 for(let i=0;i<ids.length;i++)if(layout.home[i]){
  const rect=shelf.field7f73!==0?oddballzShelfSlotRect(layout.slots[i],i):oddballzShelfSlotRect(drawRect,-1);
  const made=copies(ids[i]);
  if(made){for(const toy of made)if(toy.holder===shelf||toy.holder===limbo)publish(toy,rect);}
  else publish(resolve(ids[i]),rect);
 }
 if(resolve(14).holder===shelf)publish(resolve(14),layout.crateBounds);
 else if(resolve(14).holder===resolve(3))publish(resolve(14),drawRect);
 for(const egg of otherEggs){
  if(egg.holder===shelf)publish(egg,layout.crateBounds);
  else if(egg.holder===limbo)publish(egg,drawRect);
 }
 return layout;
}
