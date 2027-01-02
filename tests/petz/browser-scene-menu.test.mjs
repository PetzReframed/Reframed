import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {createBrowserApplicationMenuPlatform,BROWSER_SCENE_MENU,BROWSER_SCENE_ROWS,browserSceneRowKeys} from '../../web/shared/browser-application-menu-platform.js';
// The Scene menu (port addition, browser-application-menu-platform.js): the main bar's menu of the settings of the room
// the game is in. The game gives the rows (native-scene-options.js, native-scene-options.test.mjs). Here: the menu's
// place, its greyed-out state in a room without settings, its ticked rows, a click, and the deployment's keys.
const source=name=>readFileSync(new URL('../../web/'+name,import.meta.url),'utf8');
function target(){const listeners=new Map();return{listeners,addEventListener(type,fn){if(!listeners.has(type))listeners.set(type,new Set());listeners.get(type).add(fn);},removeEventListener(type,fn){listeners.get(type)?.delete(fn);},fire(type,event={}){for(const fn of [...listeners.get(type)??[]])fn(event);}};}
// The game's side: the settings a room has, by kind, each with its state. show(...) changes the room.
function rooms(kinds){
 const state={'mouse-holes':false,ants:false,cockroaches:false,'leaking-faucet':false},listeners=new Set(),toggled=[];let here=kinds;
 return{state,toggled,listeners,rows:()=>here.map(kind=>({kind,checked:state[kind],toggle(){toggled.push(kind);state[kind]=!state[kind];}})),
  subscribe(listener){listeners.add(listener);return()=>listeners.delete(listener);},show(...next){here=next;for(const listener of [...listeners])listener();}};
}
// The main menu bar. scene: the game's rows, or null for a game without a Scene menu.
function bar(scene,uiConfiguration={},{tools=['breed'],main=true}={}){
 const doc={...target(),defaultView:target()};
 doc.createElement=tag=>({...target(),tag,ownerDocument:doc,style:{},dataset:{},attributes:{},children:[],disabled:false,offsetLeft:0,setAttribute(name,value){this.attributes[name]=value;},appendChild(child){child.parentElement=this;this.children.push(child);return child;},remove(){this.parentElement.children=this.parentElement.children.filter(c=>c!==this);},replaceWith(other){const p=this.parentElement;other.parentElement=p;p.children[p.children.indexOf(this)]=other;},contains(node){return node===this||this.children.some(c=>c.contains(node));},querySelector(){return null;},focus(){doc.fire('focusin',{target:this});}});
 const root=doc.createElement('div');root.clientWidth=800;root.parentElement={clientHeight:500};
 const menu={},handles=['File','Options','Help'].map(()=>({})),sent=[],items=new Map([[menu,['File','Options','Help'].map((text,i)=>({text,children:handles[i],flags:0}))],...handles.map((handle,i)=>[handle,[{text:'Row '+i,id:100+i,flags:0}]])]);
 const platform=createBrowserApplicationMenuPlatform({menuItems:h=>items.get(h)},{uiConfiguration,sceneMenu:scene,optionsPanels:Object.fromEntries(tools.map(kind=>[kind,()=>{}])),sendMessage:(...args)=>sent.push(args)}),attached=platform.attachMenu(menu,root,{},{main});
 const header=text=>root.children.find(e=>e.tag==='button'&&e.textContent===text),panel=()=>root.children.find(e=>e.tag==='div');
 return{sent,attached,header,panel,names:()=>root.children.filter(e=>e.tag==='button').map(e=>e.textContent),open(){header('Scene').fire('click');return panel()?.children??null;}};
}
const shown=rows=>rows.map(row=>[row.textContent,row.attributes['aria-checked'],row.disabled]);

test('the Scene menu rows have their commands and deployment keys',()=>{
 assert.equal(BROWSER_SCENE_MENU,'menu.scene');
 assert.deepEqual(BROWSER_SCENE_ROWS.map(row=>[row.kind,row.id,row.text,row.caption]),[['mouse-holes',61220,'Mouse Holes Closed','menu.scene.mouseHoles'],['ants',61221,'Disable Ants','menu.scene.disableAnts'],['cockroaches',61222,'Disable Cockroaches','menu.scene.disableCockroaches'],['leaking-faucet',61223,'Leaking Faucet','menu.scene.leakingFaucet'],['refrigerator-hum',61231,'Disable Refrigerator Hum','menu.scene.disableRefrigeratorHum'],['mosquito',61224,'Disable Mosquito','menu.scene.disableMosquito'],['ship',61225,'Disable Ship','menu.scene.disableShip'],['waves',61226,'Disable Waves','menu.scene.disableWaves'],['outdoor-noises',61232,'Disable Outdoor Noises','menu.scene.disableOutdoorNoises'],['weather',61227,'Weather Effects','menu.scene.weather'],['lighting',61228,'Day-Night Effects','menu.scene.lighting'],['room-items',61229,'Room Items','menu.scene.roomItems']]);
 assert.ok(Object.isFrozen(BROWSER_SCENE_ROWS)&&BROWSER_SCENE_ROWS.every(row=>Object.isFrozen(row)));
 assert.deepEqual(browserSceneRowKeys('mouse-holes'),['menu.scene','menu.scene.mouse_holes_closed','command.61220']);
 assert.deepEqual(browserSceneRowKeys('ants'),['menu.scene','menu.scene.disable_ants','command.61221']);
 assert.deepEqual(browserSceneRowKeys('cockroaches'),['menu.scene','menu.scene.disable_cockroaches','command.61222']);
 assert.deepEqual(browserSceneRowKeys('leaking-faucet'),['menu.scene','menu.scene.leaking_faucet','command.61223']);
 assert.deepEqual(browserSceneRowKeys('refrigerator-hum'),['menu.scene','menu.scene.disable_refrigerator_hum','command.61231']);
 assert.deepEqual(browserSceneRowKeys('mosquito'),['menu.scene','menu.scene.disable_mosquito','command.61224']);
 assert.deepEqual(browserSceneRowKeys('ship'),['menu.scene','menu.scene.disable_ship','command.61225']);
 assert.deepEqual(browserSceneRowKeys('outdoor-noises'),['menu.scene','menu.scene.disable_outdoor_noises','command.61232']);
 assert.deepEqual(browserSceneRowKeys('weather'),['menu.scene','menu.scene.weather_effects','command.61227']);
 assert.deepEqual(browserSceneRowKeys('lighting'),['menu.scene','menu.scene.day_night_effects','command.61228']);
 assert.deepEqual(browserSceneRowKeys('unknown'),[]);
});

test('Room Items opens the current room dialog and respects Scene and earlier Bring restrictions',()=>{
 let room='backYard',opened=0;
 const scene={rows:()=>[{kind:'room-items',room,open:()=>opened++}]},f=bar(scene),[item]=f.open();
 assert.deepEqual([item.textContent,item.dataset.portCommand,item.attributes.role,item.attributes['aria-haspopup']],['Room Items...','scene-room-items','menuitem','dialog']);
 assert.equal(item.attributes['aria-checked'],undefined);
 item.fire('click');assert.equal(opened,1);assert.ok(!f.panel());
 const [stale]=f.open();room='kitchen';stale.fire('click');assert.equal(opened,1);
 const keys=['menu.scene','menu.scene.room_items','command.61229','menu.options.cheat_options.room_item','menu.options.cheat_options','command.61202'];
 assert.deepEqual(browserSceneRowKeys('room-items'),keys);
 for(const key of keys.slice(1)){
  assert.equal(bar(scene,{hidden:[key]}).header('Scene').disabled,true,key);
  const [off]=bar(scene,{disabled:[key]}).open();assert.equal(off.disabled,true,key);off.fire('click');assert.equal(opened,1);
 }
});

test('Scene stands after Tools on the main bar, and only where the game gives its rows',()=>{
 assert.deepEqual(bar(rooms(['ants'])).names(),['File','Options','Tools','Scene','Help']);
 assert.deepEqual(bar(rooms(['ants']),{},{tools:[]}).names(),['File','Options','Scene','Help'],'without a Tools menu it follows Options');
 assert.deepEqual(bar(null).names(),['File','Options','Tools','Help'],'a game that gives no rows has no Scene menu');
 assert.deepEqual(bar(rooms(['ants']),{},{main:false}).names(),['File','Options','Help'],'another window\'s menu bar has neither');
 assert.equal(bar(rooms(['ants'])).header('Scene').attributes['aria-haspopup'],'menu');
});

test('Scene is greyed out in a room without settings and follows the game from room to room',()=>{
 const scene=rooms([]),f=bar(scene),header=f.header('Scene');
 assert.equal(header.disabled,true);assert.equal(f.open(),null,'a greyed-out menu does not open');
 scene.show('mouse-holes','ants');assert.equal(header.disabled,false);
 assert.deepEqual(shown(f.open()),[['Mouse Holes Closed','false',false],['Disable Ants','false',false]]);
 header.fire('click');scene.show('cockroaches');assert.equal(header.disabled,false);
 assert.deepEqual(shown(f.open()),[['Disable Cockroaches','false',false]]);
 header.fire('click');scene.show();assert.equal(header.disabled,true);
 // A row the game names that the menu does not know is left out.
 scene.show('unknown');assert.equal(header.disabled,true);
 f.attached.dispose();assert.equal(scene.listeners.size,0,'a bar that is gone no longer listens');
});

test('a row is a check box with its tick, and a click changes the setting and closes the menu',()=>{
 const scene=rooms(['mouse-holes','ants','cockroaches']);scene.state.ants=true;
 const f=bar(scene),rows=f.open();
 assert.deepEqual(rows.map(row=>[row.textContent,row.dataset.uiControl,row.dataset.uiCommand,row.dataset.portCommand,row.attributes.role,row.attributes['aria-checked']]),[
  ['Mouse Holes Closed','menu.scene.mouse_holes_closed','61220','scene-mouse-holes','menuitemcheckbox','false'],
  ['Disable Ants','menu.scene.disable_ants','61221','scene-ants','menuitemcheckbox','true'],
  ['Disable Cockroaches','menu.scene.disable_cockroaches','61222','scene-cockroaches','menuitemcheckbox','false']]);
 rows[0].fire('click');assert.deepEqual(scene.toggled,['mouse-holes']);assert.equal(f.panel(),undefined,'the menu closes');
 assert.deepEqual(shown(f.open()),[['Mouse Holes Closed','true',false],['Disable Ants','true',false],['Disable Cockroaches','false',false]]);
 f.panel().children[1].fire('click');assert.deepEqual(scene.toggled,['mouse-holes','ants']);assert.equal(scene.state.ants,false);
 assert.deepEqual(f.sent,[],'the rows are the port\'s own: the game gets no menu command');
 // The room changes while the menu is open: a row the new room does not have changes nothing.
 const stale=f.open();scene.show('cockroaches');stale[0].fire('click');assert.deepEqual(scene.toggled,['mouse-holes','ants']);
});

test('a ticked row has its tick in the gutter left of its name, outside the name a screen reader says',()=>{
 const scene=rooms(['mouse-holes','ants']);scene.state.ants=true;
 const [plain,ticked]=bar(scene).open();
 for(const row of [plain,ticked])assert.deepEqual([row.style.position,row.style.paddingLeft],['relative','22px'],'the gutter');
 assert.deepEqual(plain.children,[]);
 assert.deepEqual(ticked.children.map(mark=>[mark.tag,mark.textContent,mark.attributes['aria-hidden'],mark.style.position,mark.style.left]),[['span','\u2713','true','absolute','7px']]);
 assert.equal(ticked.textContent,'Disable Ants');
});

test('Disable Leaking Faucet shows the disabled state and retains its row and command policy keys',()=>{
 const scene=rooms(['cockroaches','leaking-faucet']),f=bar(scene);
 const rows=f.open();assert.deepEqual(shown(rows),[['Disable Cockroaches','false',false],['Disable Leaking Faucet','false',false]]);
 assert.deepEqual([rows[1].dataset.uiControl,rows[1].dataset.uiCommand,rows[1].attributes.role],['menu.scene.leaking_faucet','61223','menuitemcheckbox']);
 rows[1].fire('click');assert.equal(scene.state['leaking-faucet'],true);assert.equal(f.panel(),undefined);
 assert.deepEqual(shown(f.open()),[['Disable Cockroaches','false',false],['Disable Leaking Faucet','true',false]]);
 f.panel().children[1].fire('click');assert.equal(scene.state['leaking-faucet'],false);assert.deepEqual(f.sent,[]);
 for(const key of ['menu.scene.leaking_faucet','command.61223']){
  assert.deepEqual(shown(bar(rooms(['cockroaches','leaking-faucet']),{hidden:[key]}).open()),[['Disable Cockroaches','false',false]],key);
  const lockedScene=rooms(['leaking-faucet']),locked=bar(lockedScene,{disabled:[key]}).open();
  assert.deepEqual(shown(locked),[['Disable Leaking Faucet','false',true]],key);locked[0].fire('click');assert.deepEqual(lockedScene.toggled,[]);
 }
});

test('Scene effect choices open beside the menu and apply only to the room that opened it',()=>{
 let room='beach',selected='default';
 const scene={rows:()=>['weather','lighting'].map(kind=>({kind,room,selected,select:value=>{selected=value;}}))};
 const f=bar(scene),[weather,lighting]=f.open(),root=f.panel().parentElement;
 assert.equal(weather.attributes['aria-haspopup'],'menu');
 weather.fire('click');
 const choices=()=>root.children.filter(e=>e.tag==='div').at(-1).children;
 assert.deepEqual(shown(choices()),[['Use Global','true',false],['Enabled','false',false],['Disabled','false',false]]);
 lighting.fire('click');
 assert.equal(weather.attributes['aria-expanded'],'false');
 assert.deepEqual(choices().map(b=>b.textContent),['Use Global','Compressed Time','Real Time','Always Night','Off (Always Day)']);
 choices()[3].fire('click');assert.equal(selected,'night');assert.equal(f.panel(),undefined);
 f.open()[1].fire('click');assert.equal(choices()[3].attributes['aria-checked'],'true');
 room='kitchen';choices()[0].fire('click');assert.equal(selected,'night');
 assert.deepEqual(bar(scene,{hidden:['command.61227']}).open().map(b=>b.textContent),['Day-Night Effects']);
});

test('Weather Effects separates the room switch from supported weather and checks the current room again on click',()=>{
 let room='wildWest',enabled=true,mode='natural';
 const scene={rows:()=>[{kind:'weather',room,selected:'default',manual:{selected:mode,choices:['natural','clear','sandstorm'],disabled:value=>!enabled&&value!=='natural',select:value=>{mode=value;}}}]};
 const key='menu.options.cheat_options.room_weather';
 for(const rule of ['hidden','disabled']){
  const limited=bar(scene,{[rule]:[key]});limited.open()[0].fire('click');
  const rows=limited.panel().parentElement.children.at(-1).children;
  if(rule==='hidden')assert.equal(rows.length,3);
  else assert.deepEqual(rows.slice(4).map(b=>b.disabled),[true,true,true]);
 }
 const f=bar(scene);
 function open(){
  f.open()[0].fire('click');
  const side=f.panel().parentElement.children.at(-1);
  assert.equal(side.children[3].tag,'hr');
  return side.children.slice(4);
 }
 let choices=open();
 assert.deepEqual(shown(choices),[['Natural Weather','true',false],['Clear','false',false],['Sandstorm','false',false]]);
 choices[2].fire('click');assert.equal(mode,'sandstorm');
 enabled=false;choices=open();
 assert.deepEqual(shown(choices),[['Natural Weather','false',false],['Clear','false',true],['Sandstorm','true',true]]);
 choices[1].fire('click');assert.equal(mode,'sandstorm');
 choices[0].fire('click');assert.equal(mode,'natural');
 enabled=true;choices=open();room='beach';choices[2].fire('click');assert.equal(mode,'natural');
});

test('the outdoor weather menu labels and checks Thunderstorm and Fog independently of Rain',()=>{
 let mode='thunderstorm';
 const f=bar({rows:()=>[{kind:'weather',room:'beach',selected:'enabled',manual:{
  selected:mode,choices:['natural','clear','rain','thunderstorm','fog'],select:value=>{mode=value;}
 }}]});
 function open(){
  f.open()[0].fire('click');
  return f.panel().parentElement.children.at(-1).children.slice(-3);
 }
 const choices=open();
 assert.deepEqual(shown(choices),[['Rain','false',false],['Thunderstorm','true',false],['Fog','false',false]]);
 choices[2].fire('click');
 assert.equal(mode,'fog');
 assert.deepEqual(shown(open()),[['Rain','false',false],['Thunderstorm','false',false],['Fog','true',false]]);
});

test('the deployment hides or disables the menu, a row by its key or its command',()=>{
 const all=['mouse-holes','ants','cockroaches'];
 assert.deepEqual(bar(rooms(all),{hidden:['menu.scene']}).names(),['File','Options','Tools','Help']);
 const locked=bar(rooms(all),{disabled:['menu.scene']});assert.equal(locked.header('Scene').disabled,true);assert.equal(locked.open(),null);
 for(const key of ['menu.scene.disable_ants','command.61221']){
  assert.deepEqual(shown(bar(rooms(all),{hidden:[key]}).open()),[['Mouse Holes Closed','false',false],['Disable Cockroaches','false',false]],key);
  const scene=rooms(all),rows=bar(scene,{disabled:[key]}).open();
  assert.deepEqual(shown(rows),[['Mouse Holes Closed','false',false],['Disable Ants','false',true],['Disable Cockroaches','false',false]],key);
  rows[1].fire('click');assert.deepEqual(scene.toggled,[],key);
 }
 assert.equal(bar(rooms(['ants']),{hidden:['menu.scene.disable_ants']}).header('Scene').disabled,true,'a room whose only row is hidden has nothing to show');
 // The keys Mouse Holes Closed had as a General Options box do not restrict the row.
 assert.deepEqual(shown(bar(rooms(['mouse-holes']),{hidden:['menu.options.general_options']}).open()),[['Mouse Holes Closed','false',false]]);
});

test('the game gives the Scene menu its rows and refreshes them in every world update',()=>{
 const app=source('petz/browser-native-application.js'),update=source('petz/native-world-update.js');
 assert.match(app,/world\.nativeSceneOptions=createNativeSceneOptions\(world,\{[^}]*storage:optionStorage[^}]*openRoomItems:[^}]*onOptionsRequest\('room-items'\)/);
 assert.match(source('petz/native-application-page.js'),/kind==='room-items'\?!browserSceneRowKeys\(kind\)\.every\(availability\.allowed\)/);
 assert.ok(app.includes('createBrowserApplicationMenuPlatform(ui,{i18n:gameI18n,uiConfiguration,sceneMenu:world.nativeSceneOptions,'));
 assert.ok(app.indexOf('world.nativeSceneOptions=createNativeSceneOptions(')<app.indexOf('sceneMenu:world.nativeSceneOptions'),'made before the menu bar');
 assert.ok(update.includes('world.nativeSceneOptions?.refresh(currentScene(value));'));
 // The source server answers every file of web/petz at the address of its own path (web_files in server/shared/server.py).
 assert.ok(existsSync(new URL('../../web/petz/native-scene-options.js',import.meta.url)));
});
