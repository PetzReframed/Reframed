// Options > Game Speed in Oddballz (web/oddballz/game-speed.js): the time between two updates for each choice, the
// default (what the program's 30 ms timer gave on Windows 3.1 and 95), the kept choice, and the rows in Petz 5's own
// Game Speed submenu (web/shared/browser-application-menu-platform.js). The playpen counting its updates by it, and a
// seeded run being the same run at every speed, are in oddballz-frame-buffer.test.mjs (it has the mounted fixture).
import test from 'node:test';
import assert from 'node:assert/strict';
import {createOddballzGameSpeed,ODDBALLZ_GAME_SPEEDS,ODDBALLZ_GAME_SPEED_MENU,ODDBALLZ_DEFAULT_GAME_SPEED,ODDBALLZ_SYSTEM_TICK_MS} from '../../web/oddballz/game-speed.js';
import {ODDBALLZ_UPDATE_MS} from '../../web/oddballz/creature.js';
import {oddballzPreferenceStorage} from '../../web/oddballz/storage.js';
import {oddballzGameSpeedOf} from '../../web/oddballz/app.js';
import {createBrowserApplicationMenuPlatform} from '../../web/shared/browser-application-menu-platform.js';
import {BROWSER_GAME_SPEED_MENU} from '../../web/shared/browser-game-speed.js';

const kept=()=>{const rows=new Map();return {rows,win:{localStorage:{getItem:key=>rows.get(key)??null,setItem:(key,value)=>rows.set(key,String(value))}}};};

test('each speed is a time between two updates: the system timer tick of Windows 95 by default, two and three times it, and the 30 ms asked for (stored value only)',()=>{
 // 1193182 Hz / 65536: 18.2065 ticks a second, one WM_TIMER a tick for a timer shorter than a tick.
 assert.ok(Math.abs(ODDBALLZ_SYSTEM_TICK_MS-54.9254)<1e-4);assert.ok(Math.abs(1000/ODDBALLZ_SYSTEM_TICK_MS-18.2065)<1e-4);
 assert.equal(ODDBALLZ_UPDATE_MS,30,'what the program asks of SETTIMER (11b0:18a3)');
 assert.deepEqual({...ODDBALLZ_GAME_SPEEDS},{original:ODDBALLZ_SYSTEM_TICK_MS,timer:30,double:ODDBALLZ_SYSTEM_TICK_MS/2,triple:ODDBALLZ_SYSTEM_TICK_MS/3});
 assert.equal(ODDBALLZ_DEFAULT_GAME_SPEED,'original');
 const speed=createOddballzGameSpeed(null);
 assert.deepEqual([speed.speed,speed.period],['original',ODDBALLZ_SYSTEM_TICK_MS]);
 for(const [name,period] of Object.entries(ODDBALLZ_GAME_SPEEDS)){speed.choose(name);assert.deepEqual([speed.speed,speed.period],[name,period]);}
 // Every period leaves room for the playpen's two updates a frame on a 60 Hz display.
 assert.ok(Object.values(ODDBALLZ_GAME_SPEEDS).every(period=>period*2>1000/60));
 assert.throws(()=>speed.choose('warp'),RangeError);assert.throws(()=>speed.choose(2),RangeError);assert.equal(speed.speed,'triple');
});

test('the choice is kept in the preferences of Oddballz through storage.js; nothing kept, or a value not in the list, is the original speed',()=>{
 const {rows,win}=kept(),storage=oddballzPreferenceStorage(win);
 const first=createOddballzGameSpeed(storage);
 assert.equal(first.speed,'original','a player with nothing kept gets the default');assert.equal(rows.size,0,'reading keeps nothing');
 first.choose('original');assert.equal(rows.size,0,'choosing the current speed writes nothing');
 first.choose('timer');assert.deepEqual([...rows],[['oddballz.game-speed','timer']]);
 assert.deepEqual([createOddballzGameSpeed(storage).speed,createOddballzGameSpeed(storage).period],['timer',30],'the next visit starts with it');
 first.choose('double');assert.equal(rows.get('oddballz.game-speed'),'double');
 for(const bad of ['warp','','2','Original','constructor','toString']){rows.set('oddballz.game-speed',bad);assert.equal(createOddballzGameSpeed(storage).speed,'original',bad);}
 // A browser that denies its storage: the default, and a choice lasts for the visit.
 const denied=oddballzPreferenceStorage({get localStorage(){throw Error('denied');}}),visit=createOddballzGameSpeed(denied);
 assert.equal(visit.speed,'original');visit.choose('triple');assert.equal(visit.speed,'triple');assert.equal(createOddballzGameSpeed(denied).speed,'original');
});

test('a page has one game speed, read from its window\'s preferences: the menu and the playpen share it',()=>{
 const {rows,win}=kept(),doc={},other={};rows.set('oddballz.game-speed','double');
 const speed=oddballzGameSpeedOf(doc,win);
 assert.equal(speed.speed,'double');assert.equal(oddballzGameSpeedOf(doc,win),speed);assert.equal(oddballzGameSpeedOf(doc,null),speed);
 assert.notEqual(oddballzGameSpeedOf(other,null),speed);assert.equal(oddballzGameSpeedOf(other,null).speed,'original','a page without a window');
});

// Minimal DOM: the operations the menu platform performs (as tests/petz/browser-game-speed.test.mjs).
function element(doc,tag){
 return {tag,ownerDocument:doc,style:{},dataset:{},children:[],attributes:{},listeners:{},disabled:false,offsetLeft:0,parent:null,textContent:'',
  setAttribute(k,v){this.attributes[k]=String(v);},getAttribute(k){return this.attributes[k]??null;},
  appendChild(c){c.parent=this;this.children.push(c);return c;},remove(){if(this.parent)this.parent.children=this.parent.children.filter(x=>x!==this);},
  replaceWith(n){const i=this.parent.children.indexOf(this);n.parent=this.parent;this.parent.children[i]=n;},
  addEventListener(type,fn){this.listeners[type]=fn;},removeEventListener(){},focus(){},
  querySelector(){return null;},click(){this.listeners.click?.();}};
}
function menu(gameSpeed){
 const doc={addEventListener(){},removeEventListener(){},defaultView:{addEventListener(){},removeEventListener(){}},createElement:tag=>element(doc,tag)},root=element(doc,'div');root.parentElement={clientHeight:500};
 const sent=[],options={},handle={};
 const trees=new Map([[handle,[{text:'&Options',id:null,flags:0,children:options}]],[options,[{text:'&General Options...',id:111,flags:0}]]]);
 const platform=createBrowserApplicationMenuPlatform({menuItems:h=>trees.get(h)},{gameSpeed,sendMessage:(...a)=>sent.push(a)});
 platform.attachMenu(handle,root,{},{originalOrder:true});
 const open=()=>{root.children[0].click();return root.children.at(-1);};
 const rows=panel=>{const sub=panel.children.find(c=>c.dataset?.uiControl==='menu.options.game_speed');sub.click();return panel.children.find(c=>c.tag==='div').children;};
 return {sent,open,rows};
}

test('Game Speed is the submenu of Petz 5 at the end of the Options menu, with the speeds of Oddballz as its radio rows and no Pause',()=>{
 const {rows:keptRows,win}=kept(),speed=createOddballzGameSpeed(oddballzPreferenceStorage(win)),m=menu(speed);
 assert.equal(speed.menu,ODDBALLZ_GAME_SPEED_MENU);
 assert.deepEqual([ODDBALLZ_GAME_SPEED_MENU.parent,ODDBALLZ_GAME_SPEED_MENU.text],[BROWSER_GAME_SPEED_MENU.parent,BROWSER_GAME_SPEED_MENU.text],'the same row, under the same deployment key');
 // The 30 ms period ('timer') is a stored value for the browser checks and has no row.
 assert.deepEqual(ODDBALLZ_GAME_SPEED_MENU.items.map(item=>item.speed),['original','double','triple']);
 const panel=m.open();
 assert.deepEqual(panel.children.map(c=>c.tag==='hr'?'-':c.textContent),['General Options...','-','Game Speed']);
 assert.equal(panel.children.at(-1).dataset.portCommand,'game-speed');
 let items=m.rows(panel);
 assert.deepEqual(items.map(i=>i.dataset.uiCommand),['61606','61607','61608']);
 assert.deepEqual(items.map(i=>i.dataset.uiControl),['menu.options.game_speed.normal','menu.options.game_speed.2x','menu.options.game_speed.3x']);
 assert.deepEqual(items.map(i=>i.textContent),['✓ Normal','2x','3x']);
 assert.deepEqual(items.map(i=>i.getAttribute('aria-checked')),['true','false','false']);
 assert.ok(items.every(i=>i.getAttribute('role')==='menuitemradio'&&!i.disabled));
 // Choosing a row changes the speed at once, keeps it and sends the game no command.
 items[1].click();
 assert.deepEqual([speed.speed,speed.period,keptRows.get('oddballz.game-speed')],['double',ODDBALLZ_SYSTEM_TICK_MS/2,'double']);
 assert.ok(m.sent.every(([,message])=>message!==0x111));
 items=m.rows(m.open());
 assert.deepEqual(items.map(i=>i.textContent),['Normal','✓ 2x','3x']);
 items[2].click();assert.equal(speed.speed,'triple');items=m.rows(m.open());items[0].click();assert.equal(speed.speed,'original');
});
