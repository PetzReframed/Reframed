// The Shelf's button 3 as the menu bar's gear (port addition). In the original it is Create Starter Kit, a gift box
// (SHLF's Shlf_Button3A and its pressed frame); its release (1150:166f..16dd) tells the creatures event 12, leaves Shell
// command 5 and clicks, and 11b0:286e answers command 5 with the Starter Kit's confirmation and maker (11b0:4717,
// 11b0:3e13). On the page the button shows Petz 5's gear in the Shelf's own picture (web/oddballz/shelf-gear.js) and
// command 5 shows or hides the menu bar with Petz 5's switch (shared/browser-menu-bar-gear.js, app.js
// bindOddballzMenuBarCommand), kept in Oddballz's preferences. The Shelf, the world and the page are stand-ins, but for
// the finger's test, which runs the world's own update and the page's own touch input; the gear on the served page is
// checked in a browser by tests/oddballz/check_browser_oddballz_shelf_gear.py.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {memoryOrigin} from './oddballz-origin-storage-model.mjs';
import {listeners,menuElement} from './oddballz-menubar-fixture.mjs';
import {ODDBALLZ_SHELF_GEAR,ODDBALLZ_SHELF_GEAR_KEYS,oddballzShelfWithGear} from '../../web/oddballz/shelf-gear.js';
import {ODDBALLZ_SHELF_BUTTONS,pointOddballzShelfButtons} from '../../web/oddballz/shelf-contents.js';
import {requestOddballzShelfPopup} from '../../web/oddballz/shelf-popup.js';
import {drawOddballzShelf,createOddballzSurface} from '../../web/oddballz/playpen.js';
import {createOddballzCursor} from '../../web/oddballz/cursor.js';
import {createOddballzPointer,createOddballzShell} from '../../web/oddballz/input.js';
import {createOddballzFilmstripPlayer} from '../../web/oddballz/egg.js';
import {createOddballzWorld,updateOddballzWorld} from '../../web/oddballz/world.js';
import {ODDBALLZ_MENU,bindOddballzMenubar,bindOddballzMenuBarCommand,bindOddballzPlaypenPointer,oddballzMenuBarOf,oddballzMenuOpen} from '../../web/oddballz/app.js';
import {oddballzSettingsKey,oddballzSettingsBackupStore,resetOddballzStorage} from '../../web/oddballz/storage.js';
import {BROWSER_GEAR_GLYPH,BROWSER_MENU_BAR_VISIBLE_KEY} from '../../web/shared/browser-menu-bar-gear.js';
import {createBackupSettingsStore} from '../../web/shared/browser-backup-core.js';
import {createBrowserI18n} from '../../web/shared/browser-i18n.js';

const t=createBrowserI18n().t,KEY='oddballz.'+BROWSER_MENU_BAR_VISIBLE_KEY;
const source=name=>fs.readFileSync(new URL('../../web/'+name,import.meta.url),'utf8');
const code=text=>text.replace(/^\s*\/\/.*$/gm,'');

// SHLF's frames around button 3, with the original's rectangles and sequence flags (flag 4 ends a sequence):
// [name, left, top, right, bottom, flags]. Only these frames are made.
const LAYOUT=[['ShlfA',29,24,367,301,6],['ShlfB',171,24,367,301,6],['ShlfC',174,24,367,118,6],
 ['Shlf_Button2A',237,56,272,89,2],['',237,56,272,89,0],['',237,56,272,89,0],['',237,56,272,89,4],
 ['Shlf_Button3A',274,56,311,89,2],['',274,56,311,89,4],['Shlf_Button4A',312,56,340,89,2],['',312,56,340,89,4],
 ['BallA',275,98,329,153,6]];
const BUTTON={left:274,top:56},UP=[0,1,2,7],PRESSED=8;
// A frame's byte for a place of the strip: rows bottom-up, as the FLM keeps them.
const at=(frame,x,y)=>(frame.bottom-1-y)*frame.stride+x-frame.left;
// The keys in the original's colours, by place in the button's rectangle (37 by 33). Up: its left, right and bottom
// edges, the face shaded 140 left of column 25 and 141 from there, and a gift (a ribbon and a box) in the checker of 202
// and 192 with a lighter pixel (207) at each end of its lid. Pressed: a dark top edge (193), a light rim (221), the lit
// face 224 with the gift in solid 185, a dotted shadow (0) and the right edge.
function upKey(x,y){
 if(x===7&&y===11||x===32&&y===11)return 207;
 const ribbon=x>=16&&x<=22&&y>=3&&y<=25,box=(y===11||y===25)&&x>=7&&x<=32||(x===7||x===32)&&y>=11&&y<=25;
 if(x>=4&&x<34&&y<28&&(ribbon||box))return(x+y)&1?202:192;
 if(y>=28&&x>=2)return y===28?202:201;
 return[,,203,215][x]??{34:145,35:203,36:201}[x]??(x<25?140:141);
}
function pressedKey(x,y){
 if(x<2||y>=29||y===0)return 140;
 if(x>=33)return 201;
 if(y===1)return 193;if(y===2)return 221;
 if(x===32)return y&1?0:224;
 const ribbon=x>=14&&x<=20&&y>=5&&y<=26,box=(y===13||y===26)&&x>=5&&x<=30||(x===5||x===30)&&y>=13&&y<=26;
 return ribbon||box?185:224;
}
function shelfStrip(){
 const frames=LAYOUT.map(([name,left,top,right,bottom,flags],index)=>{
  const width=right-left,height=bottom-top,stride=(width+3)&~3;
  return{index,name,left,top,right,bottom,width,height,stride,flags,pixels:new Uint8Array(stride*height).fill(index===PRESSED?224:140)};
 });
 for(const [i,key] of [...UP.map(i=>[i,upKey]),[PRESSED,pressedKey]])
  for(let y=0;y<33;y++)for(let x=0;x<37;x++)frames[i].pixels[at(frames[i],BUTTON.left+x,BUTTON.top+y)]=key(x,y);
 return{frames,named:name=>frames.find(frame=>frame.name===name)??assert.fail('The stand-in Shelf has no frame '+name)};
}
// What a frame shows once painted: the gear (26 by 24) in the middle of the key's face, at (6, 2) of the button's
// rectangle up and at (4, 4) pressed, in the checker of 202 and 192 up and in 185 pressed; the rest of the face in its
// own colour of the column (140 or 141 up, 224 pressed); everything else as it was.
function expected(frame,before,pressed){
 const want=Uint8Array.from(before.pixels),[left,top,right,bottom]=pressed?[2,3,32,29]:[4,0,34,28],[gx,gy]=pressed?[4,4]:[6,2];
 for(let y=top;y<bottom;y++)for(let x=left;x<right;x++){
  const gear=ODDBALLZ_SHELF_GEAR[y-gy]?.[x-gx]==='X';
  want[at(frame,BUTTON.left+x,BUTTON.top+y)]=pressed?(gear?185:224):gear?((x+y)&1?202:192):x<25?140:141;
 }
 return want;
}
const firstDifference=(a,b)=>{const i=a.findIndex((v,n)=>b[n]!==v);return i<0?null:{at:i,got:a[i],want:b[i]};};

test('the gear is Petz 5\'s glyph, shared by both games and made twice as large for the Shelf',()=>{
 assert.deepEqual([BROWSER_GEAR_GLYPH.length,BROWSER_GEAR_GLYPH[0].length],[12,13]);
 // Scale2x keeps its eight teeth and its hole and rounds the steps of its diagonals.
 assert.deepEqual(ODDBALLZ_SHELF_GEAR,[
  '...........XXXX...........','..........XXXXXX..........','...XX.....XXXXXX.....XX...','..XXXXX..XXXXXXXX..XXXXX..',
  '..XXXXXXXXXXXXXXXXXXXXXX..','...XXXXXXXXXXXXXXXXXXXX...','....XXXXXXX....XXXXXXX....','....XXXXXX......XXXXXX....',
  '.XXXXX..XX......XX..XXXXX.','XXXXXX..XX......XX..XXXXXX','XXXXXXX.X........X.XXXXXXX','XXXXXXXX..........XXXXXXXX',
  'XXXXXXXX..........XXXXXXXX','XXXXXXX.X........X.XXXXXXX','XXXXXX..XX......XX..XXXXXX','.XXXXX..XX......XX..XXXXX.',
  '....XXXXXX......XXXXXX....','....XXXXXXX....XXXXXXX....','...XXXXXXXXXXXXXXXXXXXX...','..XXXXXXXXXXXXXXXXXXXXXX..',
  '..XXXXX..XXXXXXXX..XXXXX..','...XX.....XXXXXX.....XX...','..........XXXXXX..........','...........XXXX...........']);
 // Petz 5's Case draws the same rows from the shared module, and switches its bar with the shared switch: no copy.
 const caseSearch=source('petz/browser-case-search.js'),platform=source('petz/browser-application-window-platform.js');
 assert.match(caseSearch,/import \{BROWSER_GEAR_GLYPH\} from '\.\.\/shared\/browser-menu-bar-gear\.js';/);
 assert.match(caseSearch,/GEAR_PICTURE=buttonPicture\(BROWSER_GEAR_GLYPH\)/);assert.doesNotMatch(caseSearch,/GEAR_ROWS|'\.\.\.\.\.XXX\.\.\.\.\.'/);
 assert.match(platform,/createBrowserMenuBarSwitch\(bar,\{storage:optionStorage,/);assert.doesNotMatch(platform,/petz-port\.menu-bar-visible/);
 assert.equal(BROWSER_MENU_BAR_VISIBLE_KEY,'petz-port.menu-bar-visible');
});

test('button 3\'s pictures become the gear: up in ShlfA, ShlfB, ShlfC and its own first frame, pressed in the frame after it',()=>{
 const strip=shelfStrip(),before=strip.frames.map(frame=>({...frame,pixels:Uint8Array.from(frame.pixels)})),painted=oddballzShelfWithGear(strip);
 for(const i of [...UP,PRESSED]){
  const frame=painted.frames[i];
  assert.notEqual(frame,strip.frames[i],'a new frame');assert.deepEqual({...frame,pixels:null},{...strip.frames[i],pixels:null},'its place and its sequence are the original\'s');
  assert.equal(firstDifference(frame.pixels,expected(frame,before[i],i===PRESSED)),null,LAYOUT[i][0]||'the pressed frame');
 }
 // No gift is left: on each key's face only the face's colours and the gear's.
 for(const i of UP)for(let y=0;y<28;y++)for(let x=4;x<34;x++)assert.ok([140,141,202,192].includes(painted.frames[i].pixels[at(painted.frames[i],BUTTON.left+x,BUTTON.top+y)]),`${LAYOUT[i][0]} (${x}, ${y})`);
 // Every other frame (the other buttons, a toy) is the strip's own, and the decoded pictures are left as they were.
 for(const i of [3,4,5,6,9,10,11])assert.equal(painted.frames[i],strip.frames[i],LAYOUT[i][0]||'frame '+i);
 strip.frames.forEach((frame,i)=>assert.deepEqual(frame.pixels,before[i].pixels,'the decoded frame '+i));
 // The strip's names give the new frames.
 assert.equal(painted.named('Shlf_Button3A'),painted.frames[7]);assert.equal(painted.named('ShlfB'),painted.frames[1]);assert.equal(painted.named('BallA'),strip.frames[11]);
 // A Shelf without the original's button (two frames of one 37 by 33 rectangle) keeps its pictures.
 const without=shelfStrip();without.frames[8]={...without.frames[8],right:310};assert.equal(oddballzShelfWithGear(without),without);
 const other=shelfStrip();other.frames[7]={...other.frames[7],name:'Shlf_Button9A'};assert.equal(oddballzShelfWithGear(other),other);
 assert.deepEqual([ODDBALLZ_SHELF_GEAR_KEYS.up.face,ODDBALLZ_SHELF_GEAR_KEYS.pressed.face],[[4,0,34,28],[2,3,32,29]]);
});

test('the Shelf draws the gear in its own picture, up and pressed, in the retail and in the compact Shelf',()=>{
 const painted=oddballzShelfWithGear(shelfStrip());
 // The folded Shelf (ShlfC) drawn at (0, 0): button 3's rectangle is at (100, 32).
 const rect={left:100,top:32,right:137,bottom:65};
 function check(surface,pressed,what){
  const [gx,gy]=pressed?[4,4]:[6,2],pixel=(x,y)=>surface.pixels[(rect.top+y)*surface.width+rect.left+x];
  for(let y=0;y<24;y++)for(let x=0;x<26;x++){
   if(ODDBALLZ_SHELF_GEAR[y][x]!=='X')continue;
   assert.equal(pixel(gx+x,gy+y),pressed?185:(gx+x+gy+y)&1?202:192,`${what} (${x}, ${y})`);
  }
  assert.equal(pixel(31,27),pressed?224:141,what+': the face beside the gear');
 }
 const buttons=Array.from({length:13},()=>({left:0,top:0,right:0,bottom:0}));buttons[3]=rect;
 const owner={field7f73:0,field7f77:0,field825f:0,field8265:0,player:{current:2,strip:painted},buttonFrameOffsets:new Int16Array(13),
  contents:{lights:1,buttons,home:new Int16Array(25),slots:[],funnel:rect}};
 const compact={strip:painted,offsets:new Int16Array(13),entries:[],player:{current:2,strip:painted}};compact.entries[3]={start:7,rect:null};
 for(const pressed of [0,1]){
  owner.buttonFrameOffsets[3]=pressed;compact.offsets[3]=pressed;
  const retail=createOddballzSurface(193,94),older=createOddballzSurface(193,94);
  drawOddballzShelf(retail,painted,{clear:253,place:{x:0,y:0},owner,funnel:false});
  drawOddballzShelf(older,painted,{clear:253,place:{x:0,y:0},staticButtons:compact,shelfOpen:false,crateOpen:false});
  check(retail,pressed,'retail');check(older,pressed,'compact');
  assert.deepEqual(compact.entries[3].rect,rect);
 }
});

// The page's bar on a small document (oddballz-menubar.test.mjs's), with every command's button; win: its window.
function page(win){
 const nodes=new Map(),sourcesOf=rows=>rows.flatMap(row=>Array.isArray(row)?(row[2]?[row[2]]:[]):sourcesOf(row.rows));
 const doc=Object.assign(listeners(),{activeElement:null,defaultView:listeners(),fullscreenEnabled:false,fullscreenElement:null,getElementById:id=>nodes.get(id)??null,querySelector:()=>null});
 doc.createElement=tag=>menuElement(doc,tag.toUpperCase());
 const add=(id,tag='BUTTON',props={})=>{const node=menuElement(doc,tag,{id,...props});nodes.set(id,node);return node;};
 for(const id of new Set(sourcesOf(ODDBALLZ_MENU)))add(id,'BUTTON',{textContent:id});
 add('odd-restore-colors','DIV');add('oddballz-back','A');add('oddballz-playpen','CANVAS');
 const bar=add('oddballz-menubar','NAV',{hidden:true});bar.parentElement={clientHeight:600};
 bindOddballzMenubar(doc,t,win);
 const key=(key,props={})=>{const event={key,defaultPrevented:false,preventDefault(){this.defaultPrevented=true;},stopPropagation(){},...props};doc.fire('keydown',event);return event.defaultPrevented;};
 return{doc,bar,menuBar:oddballzMenuBarOf(doc),key,shows:()=>[bar.hidden,bar.style.display]};
}
// A retail Shelf folded to its buttons (1150:0e3c reads buttons 0 to 6), each button a box of its own.
const box=i=>({left:i*20,top:10,right:i*20+14,bottom:24});
function shelfWorld(){
 const shell=createOddballzShell({width:400,height:200}),heard=[],events=[];let draws=0;
 // Button 3's sequence has two frames (up, pressed); flag 4 ends a sequence.
 const strip={frames:[{flags:2},{flags:4}],named:()=>({index:0})};
 const shelf={field7f73:0,field7f77:0,field8259:0,buttonFrameOffsets:new Int16Array(13),player:{strip},
  contents:{buttons:ODDBALLZ_SHELF_BUTTONS.map((_,i)=>box(i)),crateBounds:null,toyBounds:box(30)}};
 const world={shelf,shell,held:null,retail:true,lightSwitch:{field7f73:1},scene:{},hand:createOddballzCursor(),
  cursor(){},event:id=>events.push(id),random:{next(){draws++;return 0;}},shelfSound:{buttonClick:even=>heard.push(even?0x7c:0x25)},
  shelfPopup:{strings:new Map([[9405,'Create Starter Kit']]),text:'',pending:0},list:[],crate:{eggs:[]}};
 const button=shelf.contents.buttons[3],over=()=>{shell.x[0]=button.left+5;shell.y[0]=button.top+5;},away=()=>{shell.x[0]=300;shell.y[0]=150;};
 // One update: the routine compares this sample of the left button with the one before.
 const step=down=>{shell.left[1]=shell.left[0];shell.left[0]=down?1:0;shell.x[1]=shell.x[0];shell.y[1]=shell.y[0];pointOddballzShelfButtons(world);};
 // Popup Help as the hand rests on the button (1150:1df4: fourteen still updates).
 const popup=()=>{over();shell.x[1]=shell.x[0];shell.y[1]=shell.y[0];shell.left[1]=shell.left[0];shelf.field8259=13;world.shelfPopup.pending=0;requestOddballzShelfPopup(world);return world.shelfPopup.text;};
 return{world,shell,shelf,heard,events,over,away,step,popup,frame:()=>shelf.buttonFrameOffsets[3],draws:()=>draws};
}

test('a press of the gear: the original\'s frames, event 12, command 5 and its click; command 5 shows or hides the bar and Popup Help says which',()=>{
 const origin=memoryOrigin(),f=page({localStorage:origin.storage}),w=shelfWorld(),{shell,shelf}=w;
 const dispatch=bindOddballzMenuBarCommand(w.world,f.menuBar,t);
 assert.equal(w.world.scene.menuBarAvailable,true);assert.deepEqual(f.shows(),[false,'flex']);
 assert.equal(w.popup(),'Hide Menu Bar','the catalogue\'s text: what a press does now, not string 9405');
 w.over();w.step(false);assert.equal(w.frame(),0);
 w.step(true);assert.deepEqual([w.frame(),shelf.pressedButton],[1,3],'pressed: the pressed picture');
 // Dragged off it the button comes up, and goes down again under the hand.
 w.away();w.step(true);assert.equal(w.frame(),0);w.over();w.step(true);assert.equal(w.frame(),1);
 w.step(false);
 assert.deepEqual([w.frame(),shell.field4,shelf.pressedButton],[0,5,null],'released inside: the up picture and command 5');
 assert.deepEqual([w.events,w.heard,w.draws()],[[12],[0x7c],1],'event 12 and the click of one random number, as 1150:166f..16dd');
 // The page answers command 5 after the update: the bar hides and the browser keeps it so. Another command is not its.
 shell.field4=6;dispatch();assert.equal(shell.field4,6);shell.field4=5;
 dispatch();assert.deepEqual([shell.field4,...f.shows(),f.menuBar.visible],[0,true,'none',false]);
 assert.deepEqual(origin.snapshot().keys,[[KEY,'false']]);
 assert.equal(w.popup(),'Show Menu Bar');
 w.over();w.step(false);w.step(true);w.step(false);assert.equal(shell.field4,5);dispatch();
 assert.deepEqual([...f.shows(),origin.snapshot().keys],[false,'flex',[[KEY,'true']]]);assert.equal(w.popup(),'Hide Menu Bar');
 // A release outside is no press.
 w.step(true);w.away();w.step(true);w.step(false);
 assert.deepEqual([w.frame(),shell.field4,shelf.pressedButton,w.events.length],[0,0,null,2]);
 assert.deepEqual([t('oddballz.shelf.hideMenuBar'),t('oddballz.shelf.showMenuBar')],['Hide Menu Bar','Show Menu Bar']);
});

// A finger on a phone's playpen, through the world's own update and the page's own touch input. The stage is a phone's
// upright below the bar (390 by 822), where 1150:07a1 puts the Shelf at (32, 505). The world is made from a stand-in
// strip with SHLF's rectangles of ShlfA and button 3 (an 8 by 8 frame for every other name it reads) and is given what
// the retail Shelf's input reads: its player on ShlfA, its frame offsets and the button rectangles its draw publishes
// (button 3's; the others empty). The bar's switch is a stand-in bound by bindOddballzMenuBarCommand. A finger is a
// pointer event of type "touch" on a stand-in canvas as large as the stage, which bindOddballzPlaypenPointer turns into
// the playpen's pointer as it does on the page.
function phonePlaypen(){
 const frame=(index,name,left,top,right,bottom,flags)=>({index,name,left,top,right,bottom,width:right-left,height:bottom-top,flags});
 const frames=[frame(0,'ShlfA',29,24,367,301,6),frame(1,'Shlf_Button3A',274,56,311,89,2),frame(2,'',274,56,311,89,4)];
 const strip={frames,named:name=>frames.find(f=>f.name===name)??frame(3,name,0,0,8,8,6)};
 const world=createOddballzWorld({shelf:strip,eggs:[],creatures:new Map()},{width:390,height:822},{next:()=>100});
 const {x,y}=world.place,none={left:0,top:0,right:0,bottom:0},buttons=ODDBALLZ_SHELF_BUTTONS.map(()=>({...none}));
 buttons[3]={left:x+245,top:y+32,right:x+282,bottom:y+65};
 Object.assign(world.shelf,{player:createOddballzFilmstripPlayer(strip),buttonFrameOffsets:new Int16Array(13),
  contents:{buttons,toyBounds:{...none},crateBounds:{...none}}});
 const bar={visible:true,toggle(){this.visible=!this.visible;}},dispatch=bindOddballzMenuBarCommand(world,bar,t);
 const playpen={world,pointer:createOddballzPointer()};
 const canvas=Object.assign(new EventTarget(),{dataset:{},getBoundingClientRect:()=>({left:0,top:0,width:390,height:822})});
 bindOddballzPlaypenPointer({canvas,win:new EventTarget(),playpen});
 // A finger's event in the middle of the gear, at a time of the page's clock (ms).
 const finger=(type,timeStamp)=>{
  const event=Object.assign(new Event(type,{cancelable:true}),{pointerType:'touch',pointerId:1,clientX:x+263,clientY:y+48});
  Object.defineProperty(event,'timeStamp',{value:timeStamp});canvas.dispatchEvent(event);
 };
 // One update, then the page's answer to the command it left, as the page runs them.
 const update=()=>{updateOddballzWorld(world,playpen.pointer);dispatch();};
 const {shelf}=world,state=()=>({held:world.held,shelf:shelf.held,button:shelf.pressedButton??null,frame:shelf.buttonFrameOffsets[3],bar:bar.visible});
 return{world,finger,update,state};
}

test('a finger on the gear: the playpen\'s first update gives its press to the Shelf, as the original\'s first tick does; after it a finger held on the gear keeps it down and its lift hides the bar, and a tap shows it again',()=>{
 // 1130:0000 leaves the Shelf's handle (+7e4b, the top 30 rows the hand takes it by) empty and 1150:1cf4 sets it at the
 // end of each update (world.js), after the pointer handling. The press that the first update samples is tested against
 // the whole Shelf (1130:0ed6: pointOddballzPhysicalToy in grub-jar.js, which pointOddballzShelf runs before the
 // buttons): the Shelf is taken, and the buttons, which see the held word, do nothing.
 let p=phonePlaypen();
 p.finger('pointerdown',1000);p.update();
 assert.deepEqual(p.state(),{held:1,shelf:1,button:null,frame:0,bar:true},'the Shelf in the hand, the gear up');
 p.finger('pointerup',1040);p.update();
 assert.deepEqual(p.state(),{held:0,shelf:0,button:null,frame:0,bar:true},'let go: no command');
 // A finger on a playpen that has had an update, as a player's is: the gear goes down at the update that samples it
 // and stays down while the finger rests, as every Shelf button does (1150:0e3c); the lift leaves command 5 and the page
 // hides the bar. The Shelf stays where it is.
 p=phonePlaypen();p.update();
 assert.deepEqual({...p.world.shelf.clampRect},{left:32,top:505,right:370,bottom:535},'the handle, set by the update');
 p.finger('pointerdown',2000);p.update();
 assert.deepEqual(p.state(),{held:0,shelf:0,button:3,frame:1,bar:true},'the finger down: the pressed gear');
 p.update();p.update();
 assert.deepEqual(p.state(),{held:0,shelf:0,button:3,frame:1,bar:true},'still down while the finger rests');
 p.finger('pointerup',2100);p.update();
 assert.deepEqual(p.state(),{held:0,shelf:0,button:null,frame:0,bar:false},'lifted on the gear: the bar hidden');
 // A tap (down and up before the next update) is pressed at that update and let go at the one after.
 p.finger('pointerdown',3000);p.finger('pointerup',3030);p.update();
 assert.deepEqual(p.state(),{held:0,shelf:0,button:3,frame:1,bar:false},'the tap\'s press');
 p.update();
 assert.deepEqual(p.state(),{held:0,shelf:0,button:null,frame:0,bar:true},'its release: the bar shown again');
 assert.deepEqual(p.world.place,{x:32,y:505});
});

test('the Starter Kit is never made: without a bar the button stays as it was, and command 5 is the bar\'s alone',()=>{
 const w=shelfWorld();
 assert.equal(bindOddballzMenuBarCommand(w.world,null,t),null);assert.equal(w.world.scene.menuBarAvailable,undefined);
 w.over();w.step(false);w.step(true);assert.equal(w.frame(),0,'it does not go down');
 w.step(false);assert.deepEqual([w.frame(),w.shell.field4,w.events,w.heard],[0,0,[],[]]);
 assert.equal(w.popup(),'Create Starter Kit','the original\'s Popup Help where the button is not the gear');
 // Nothing of the port reads command 5 but the bar's binder, nothing sets it but the Shelf's button, and nothing
 // confirms, starts or writes a Starter Kit (dialog 609, strings 7025 and 7026, the maker's command line 7850).
 const folder=new URL('../../web/oddballz/',import.meta.url),files=fs.readdirSync(folder).filter(name=>name.endsWith('.js'));
 const using=pattern=>files.filter(name=>pattern.test(code(fs.readFileSync(new URL(name,folder),'utf8'))));
 assert.deepEqual(using(/field4\s*[!=]==\s*5(?![0-9])/),['app.js']);
 assert.deepEqual(using(/field4=5(?![0-9])/),['shelf-contents.js']);
 assert.deepEqual(using(/startkit|setup\.exe|\b(?:7025|7026|7850)\b/i),[]);
});

test('the bar shows as the browser kept it from the page\'s binding on; a hidden bar takes no menu keys, and hiding it closes an open menu',()=>{
 const origin=memoryOrigin(),win={localStorage:origin.storage};
 let f=page(win);
 assert.deepEqual([...f.shows(),f.menuBar.visible,f.menuBar.kept],[false,'flex',true,true]);
 // Alt with a heading's letter opens its menu while the bar is shown; hiding the bar closes it.
 assert.ok(f.key('f',{altKey:true}));assert.ok(oddballzMenuOpen(f.bar));
 f.menuBar.toggle();assert.deepEqual([oddballzMenuOpen(f.bar),...f.shows()],[false,true,'none']);
 assert.equal(f.key('f',{altKey:true}),false);assert.equal(oddballzMenuOpen(f.bar),false);
 // The next start of the page (a new document on the same storage) has the bar hidden from its binding on, before the
 // playpen's box takes its size.
 f=page(win);assert.deepEqual([...f.shows(),f.menuBar.visible],[true,'none',false]);
 assert.equal(f.key('o',{altKey:true}),false);
 f.menuBar.toggle();assert.deepEqual(f.shows(),[false,'flex']);assert.ok(f.key('o',{altKey:true}));
 // A browser that keeps nothing shows the bar, and a press still shows or hides it for the visit.
 const denied={get localStorage(){throw Error('denied');}};
 f=page(denied);assert.deepEqual(f.shows(),[false,'flex']);f.menuBar.toggle();assert.deepEqual(f.shows(),[true,'none']);
 assert.deepEqual(page(denied).shows(),[false,'flex']);
});

test('the choice is Oddballz\'s own preference: a restart shows the bar as it was left, a backup carries it, a restore brings it back and Reset clears it',async()=>{
 const origin=memoryOrigin(),win={localStorage:origin.storage};
 page(win).menuBar.toggle();
 assert.deepEqual(origin.snapshot().keys,[[KEY,'false']],'the only key written, under Oddballz\'s prefix');
 assert.deepEqual(page(win).shows(),[true,'none'],'kept for the next start');
 assert.equal(oddballzSettingsKey(KEY),true);
 const store=oddballzSettingsBackupStore(createBackupSettingsStore,{storage:origin.storage}),entries=store.loadEntries();
 assert.deepEqual(entries,[[KEY,'false']],'a backup carries it with Oddballz\'s other settings');
 await resetOddballzStorage({storage:origin.storage,indexedDB:origin.indexedDB,cacheStorage:origin.cacheStorage});
 assert.deepEqual(origin.snapshot().keys,[]);assert.deepEqual(page(win).shows(),[false,'flex'],'Reset: the bar is shown again');
 store.restoreEntries(entries);assert.deepEqual(page(win).shows(),[true,'none'],'restored with the backup');
});

test('the page makes its Shelf with the gear on a page with the bar and answers command 5 after each update, as the Shelf\'s other commands',()=>{
 const app=source('oddballz/app.js');
 assert.match(app,/const menuBar=oddballzMenuBarOf\(doc\);\r?\n\s*if\(menuBar\)scene\.shelf=oddballzShelfWithGear\(scene\.shelf\);\r?\n\s*show\(\);/,'painted before the playpen is made');
 assert.match(app,/const dispatchMenuBar=bindOddballzMenuBarCommand\(playpen\.world,menuBar,t\);/);
 assert.match(app,/dispatchCamera\?\.\(\);dispatchHelp\?\.\(\);dispatchFullScreen\?\.\(\);dispatchMenuBar\?\.\(\);/);
 // The stages a browser check compares are drawn with the page's Shelf.
 assert.match(fs.readFileSync(new URL('./oddballz_stage_pins.mjs',import.meta.url),'utf8'),/\n\s*scene\.shelf=oddballzShelfWithGear\(scene\.shelf\);\r?\n\s*const \[width,height\]=sizes\[0\]/);
});
