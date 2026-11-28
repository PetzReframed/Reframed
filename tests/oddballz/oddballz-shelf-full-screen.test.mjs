// The Shelf's window-size button (button 2, "Shlf_Button2A": four arrows pointing outwards). In the original it
// switches the playpen between its window and the whole screen (1150:152c..166c: Shell command 9 or 10, which
// 11b0:286e answers with 11b0:402e or 11b0:43ca). In the port it is the browser's full screen, through the function
// the menu bar's Full screen icon uses (shared/browser-application-menu-platform.js). The world and the page are
// stand-ins; the icon and the button together are in oddballz-menubar.test.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {ODDBALLZ_SHELF_BUTTONS,pointOddballzShelfButtons} from '../../web/oddballz/shelf-contents.js';
import {createOddballzCursor} from '../../web/oddballz/cursor.js';
import {createOddballzShell} from '../../web/oddballz/input.js';
import {requestOddballzShelfPopup} from '../../web/oddballz/shelf-popup.js';
import {bindOddballzFullScreenCommand} from '../../web/oddballz/app.js';
import {toggleBrowserFullScreen} from '../../web/shared/browser-application-menu-platform.js';

const settle=()=>new Promise(resolve=>setImmediate(resolve));
const box=i=>({left:i*20,top:10,right:i*20+14,bottom:24});
function fixture({available=true,retail=true}={}){
 const shell=createOddballzShell({width:400,height:200}),heard=[],events=[],tips=[];let draws=0;
 // The button's sequence has four frames (window, pressed, full screen, pressed); flag 4 ends a sequence.
 const frames=[{flags:0},{flags:0},{flags:0},{flags:4},{flags:4}],strip={frames,named:name=>({index:name==='Shlf_Button2A'?0:4})};
 const shelf={field7f73:0,field7f77:0,field8259:9,buttonFrameOffsets:new Int16Array(13),player:{strip},
  contents:{buttons:ODDBALLZ_SHELF_BUTTONS.map((_,i)=>box(i)),crateBounds:null,toyBounds:box(30)}};
 const w={shelf,shell,held:null,retail,lightSwitch:{field7f73:1},scene:{fullScreenAvailable:available},hand:createOddballzCursor(),
  cursor(){},event:id=>events.push(id),random:{next(){draws++;return 0;}},
  shelfSound:{setFullScreen:full=>heard.push(full?0x29:0x2a),buttonClick:()=>heard.push('click')},
  resolveSprite:type=>({showTip:id=>tips.push([type,id])})};
 const button=shelf.contents.buttons[2],over=()=>{shell.x[0]=button.left+5;shell.y[0]=button.top+5;},away=()=>{shell.x[0]=300;shell.y[0]=150;};
 // One update: the routine compares this sample of the left button with the one before.
 const step=down=>{shell.left[1]=shell.left[0];shell.left[0]=down?1:0;pointOddballzShelfButtons(w);};
 return{w,shell,shelf,heard,events,tips,over,away,step,frame:()=>shelf.buttonFrameOffsets[2],draws:()=>draws};
}

test('the window-size button: its pressed frames, command 9 with sound 0x29, event 7 and the tip going to full screen, command 10 with event 8 and sound 0x2a coming back',()=>{
 const f=fixture(),{shell,shelf}=f;
 f.over();f.step(false);assert.equal(f.frame(),0);
 f.step(true);assert.deepEqual([f.frame(),shelf.pressedButton],[1,2],'pressed');
 // Dragged off it the button comes up, and goes down again under the hand.
 f.away();f.step(true);assert.equal(f.frame(),0);f.over();f.step(true);assert.equal(f.frame(),1);
 f.step(false);
 assert.deepEqual([f.frame(),shell.field4,shelf.pressedButton,shelf.field8259],[2,9,null,0],'released inside: the full-screen picture and command 9');
 assert.deepEqual([f.heard,f.events,f.tips],[[0x29],[7],[[30,0x2349]]]);
 // The page answers the command (bindOddballzFullScreenCommand): the Shell is in full screen from the next update.
 shell.field4=0;shell.fullScreen=1;f.step(false);assert.equal(f.frame(),2);
 f.step(true);assert.equal(f.frame(),3);f.step(false);
 assert.deepEqual([f.frame(),shell.field4,shelf.field8259],[0,10,0],'released inside again: the window picture and command 10');
 assert.deepEqual([f.heard,f.events,f.tips],[[0x29,0x2a],[7,8],[[30,0x2349]]]);
 shell.field4=0;shell.fullScreen=0;f.step(false);assert.equal(f.frame(),0);
 // A release outside is no press.
 f.step(true);f.away();f.step(true);f.step(false);
 assert.deepEqual([f.frame(),shell.field4,shelf.pressedButton,f.heard.length],[0,0,null,2]);
 assert.equal(f.draws(),0,'the retail branches draw no random number');
});

test('the button shows the state of the page: full screen entered or left by another control, and a refused request',()=>{
 const f=fixture(),{shell}=f;
 f.away();
 // The menu bar's icon went to full screen: the button nobody presses takes its full-screen picture.
 shell.fullScreen=1;f.step(false);assert.equal(f.frame(),2);
 // Escape left it (1150:0efb: a frame above 1 without the Shell's full-screen word goes back to 0).
 shell.fullScreen=0;f.step(false);assert.equal(f.frame(),0);
 // No page answered command 9 (or the browser refused): the button springs back at the next update.
 f.over();f.step(true);f.step(false);assert.deepEqual([f.frame(),shell.field4],[2,9]);
 shell.field4=0;f.step(false);assert.equal(f.frame(),0);
 // Full screen ending under a held button: the button is let go with its window picture, and its release is no press.
 shell.fullScreen=1;f.step(false);f.step(true);assert.equal(f.frame(),3);
 shell.fullScreen=0;f.step(true);assert.deepEqual([f.frame(),f.shelf.pressedButton],[0,null]);
 f.step(false);f.away();f.step(false);assert.deepEqual([f.frame(),f.shelf.pressedButton,shell.field4],[0,null,0]);
 // Nothing is changed by the state alone: no command, sound, event or tip.
 assert.deepEqual([shell.field4,f.heard,f.events,f.tips],[0,[0x29],[7],[[30,0x2349]]]);
});

test('where the browser has no full screen, and in the Starter Kit, the button stays as it was: it does not go down',()=>{
 for(const options of [{available:false},{retail:false}]){
  const f=fixture(options);
  f.over();f.step(false);f.step(true);assert.equal(f.frame(),0,JSON.stringify(options));
  f.step(false);assert.deepEqual([f.frame(),f.shell.field4,f.heard,f.events,f.tips],[0,0,[],[],[]]);
 }
});

test('Popup Help names the button by the state of the page: Fullscreen, or Playpen while in full screen',()=>{
 const f=fixture(),{shell,shelf}=f,popup={strings:new Map([[9403,'Fullscreen'],[9404,'Playpen']]),text:'',pending:0};
 Object.assign(f.w,{shelfPopup:popup,list:[],crate:{eggs:[]}});
 f.over();shell.x[1]=shell.x[0];shell.y[1]=shell.y[0];
 shelf.field8259=13;requestOddballzShelfPopup(f.w);assert.deepEqual([popup.text,popup.pending],['Fullscreen',1]);
 shell.fullScreen=1;requestOddballzShelfPopup(f.w);assert.equal(popup.text,'Playpen');
});

// A document with the Fullscreen API: what the browser does at a request, and its fullscreenchange event.
function page({enabled=true,refuse=false}={}){
 const listeners=new Map(),calls=[];
 const doc={fullscreenEnabled:enabled,fullscreenElement:null,
  documentElement:{requestFullscreen(options){calls.push(['request',options]);if(refuse)return Promise.reject(Error('denied'));doc.fullscreenElement=doc.documentElement;doc.fire();return Promise.resolve();}},
  exitFullscreen(){calls.push(['exit']);doc.fullscreenElement=null;doc.fire();return Promise.resolve();},
  addEventListener(type,fn,options){assert.equal(type,'fullscreenchange');listeners.set(fn,options);},
  fire(){for(const fn of listeners.keys())fn();}};
 return{doc,calls,listeners};
}
const world=(retail=true)=>({retail,shell:{field4:0},scene:{}});

test('commands 9 and 10 are the browser full screen through the menu icon’s own function, and the Shell follows the page',async()=>{
 const {doc,calls,listeners}=page(),w=world(),abort=new AbortController(),dispatch=bindOddballzFullScreenCommand(w,doc,abort.signal);
 assert.deepEqual([w.scene.fullScreenAvailable,w.shell.fullScreen],[true,0]);
 assert.deepEqual([...listeners.values()],[{signal:abort.signal}],'the page is watched for as long as the playpen runs');
 // Another command is not this binder's.
 w.shell.field4=7;dispatch();assert.deepEqual([w.shell.field4,calls],[7,[]]);
 w.shell.field4=9;dispatch();
 assert.deepEqual([w.shell.field4,w.shell.fullScreen,calls],[0,1,[['request',{navigationUI:'hide'}]]]);
 await settle();assert.equal(w.shell.fullScreen,1);
 // Escape leaves it: the Shell follows without a command.
 doc.fullscreenElement=null;doc.fire();assert.equal(w.shell.fullScreen,0);
 // The icon's function enters it: the Shell follows, and command 10 leaves it by that same function.
 await toggleBrowserFullScreen(doc);assert.deepEqual([w.shell.fullScreen,calls.length],[1,2]);
 w.shell.field4=10;dispatch();assert.deepEqual([w.shell.field4,w.shell.fullScreen,calls.at(-1)],[0,0,['exit']]);
 // A command for the state the page is already in asks the browser for nothing.
 w.shell.field4=10;dispatch();assert.deepEqual([w.shell.field4,w.shell.fullScreen,calls.length],[0,0,3]);
 await toggleBrowserFullScreen(doc);w.shell.field4=9;dispatch();assert.deepEqual([w.shell.fullScreen,calls.length],[1,4]);
 await settle();
 // The page asks the browser through the shared function alone.
 const app=fs.readFileSync(new URL('../../web/oddballz/app.js',import.meta.url),'utf8');
 assert.match(app,/import \{createBrowserApplicationMenuPlatform,browserFullScreenAvailable,toggleBrowserFullScreen,BROWSER_WEB_LINKS\} from '\.\.\/shared\/browser-application-menu-platform\.js';/);
 assert.doesNotMatch(app,/requestFullscreen|exitFullscreen|fullscreenEnabled/);
});

test('a refused request puts the Shell back, and a page without full screen or the Starter Kit binds nothing',async()=>{
 const {doc,calls}=page({refuse:true}),w=world(),dispatch=bindOddballzFullScreenCommand(w,doc);
 w.shell.field4=9;dispatch();assert.deepEqual([w.shell.fullScreen,calls.length],[1,1],'believed until the browser answers');
 await settle();assert.equal(w.shell.fullScreen,0);
 // An iPhone has no full screen for a page (the menu bar has no icon there either).
 const none=world();assert.equal(bindOddballzFullScreenCommand(none,page({enabled:false}).doc),null);assert.equal(none.scene.fullScreenAvailable,undefined);
 const kit=world(false);assert.equal(bindOddballzFullScreenCommand(kit,page().doc),null);assert.equal(kit.scene.fullScreenAvailable,undefined);
});
