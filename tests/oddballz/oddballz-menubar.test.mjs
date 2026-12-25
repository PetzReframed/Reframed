import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {oddballzBackupPlaypen,bindOddballzBackup,oddballzBackupOf} from '../../web/oddballz/backup-page.js';
import {ODDBALLZ_MENU,bindOddballzCreatureProfiles,bindOddballzQuitCommand,bindOddballzMenubar,syncOddballzMenubar,oddballzMenuOpen,bindOddballzCleanup,bindOddballzFullScreenCommand,bindOddballzRateOverlay,oddballzRateOverlayOf} from '../../web/oddballz/app.js';
import {createBrowserI18n} from '../../web/shared/browser-i18n.js';
import {BROWSER_WEB_LINKS} from '../../web/shared/browser-application-menu-platform.js';
import {createBrowserRateOverlaySetting,BROWSER_RATE_OVERLAY_KEY} from '../../web/shared/browser-rate-overlay.js';
import {listeners,menuElement} from './oddballz-menubar-fixture.mjs';
import {bindOddballzDesktopUpdate} from '../../web/oddballz/app.js';

// The Oddballz page's menu bar is Petz Reframed's own (shared/browser-application-menu-platform.js); these tests run
// that platform on a small document and check Oddballz's part: the menu's content, the commands' buttons, its keys.
const t=createBrowserI18n().t,read=name=>fs.readFileSync(new URL('../../web/oddballz/'+name,import.meta.url),'utf8');
const element=menuElement;
const CAPTIONS={'oddballz-local-files':'File Manager...','oddballz-photos-open':'Picture Gallery...','oddballz-sound':'Sound Options...','oddballz-backup':t('oddballz.file.backUp'),'oddballz-restore':'Restore...'};
const sourcesOf=rows=>rows.flatMap(row=>Array.isArray(row)?(row[2]?[row[2]]:[]):sourcesOf(row.rows));
// Options > Online Options... and Help > Report a Bug... (reports-page.js): their buttons stay hidden until the page's
// reports show them, so a fixture has them only where a test shows them.
const REPORT_ROWS=['oddballz-online','oddballz-report-bug'];
const settle=async()=>{for(let i=0;i<3;i++)await new Promise(resolve=>setImmediate(resolve));};
// backup: File > Back Up... bound before the bar, as the page binds it (backup-page.js bindOddballzBackup, with these
// stand-ins for its stores, backup.js and the download).
function fixture({fullScreen=true,hidden=[],shown=[],win,backup=null}={}){
 const nodes=new Map(),clicked=[],state={modal:false,departures:0,fullScreen:0};
 const doc=Object.assign(listeners(),{activeElement:null,defaultView:listeners(),fullscreenEnabled:fullScreen,fullscreenElement:null,
  documentElement:{requestFullscreen(){state.fullScreen++;return Promise.resolve();}},exitFullscreen:()=>Promise.resolve(),
  getElementById:id=>nodes.get(id)??null,querySelector:selector=>{assert.equal(selector,'dialog:modal');return state.modal?{}:null;}});
 doc.createElement=tag=>element(doc,tag.toUpperCase());
 const add=(id,tag='BUTTON',props={})=>{const node=element(doc,tag,{id,...props});nodes.set(id,node);return node;};
 for(const id of sourcesOf(ODDBALLZ_MENU)){const button=add(id,'BUTTON',{textContent:CAPTIONS[id]??'',hidden:hidden.includes(id)||REPORT_ROWS.includes(id)&&!shown.includes(id)});button.addEventListener('click',()=>clicked.push(id));}
 add('odd-restore-colors','DIV',{hidden:hidden.includes('odd-restore-colors')});
 add('oddballz-back','A',{click(){state.departures++;}});
 const stage=add('oddballz-playpen','CANVAS'),bar=add('oddballz-menubar','NAV',{hidden:true});
 bar.parentElement={clientHeight:600};
 if(backup){add('oddballz-window','DIV').parentElement=element(doc,'DIV');bindOddballzBackup(doc,t,{win:{location:{reload(){}}},...backup});}
 const binding=bindOddballzMenubar(doc,t,win);
 const panel=()=>bar.children.find(node=>node.getAttribute('role')==='menu')??null;
 const texts=menu=>menu.children.map(node=>node.tagName==='HR'?'-':node.getAttribute('role')==='menu'?'(menu)':node.textContent);
 const heading=key=>bar.children.find(node=>node.dataset.uiControl===key);
 const open=key=>{heading(key).click();return panel();};
 const row=(menu,text)=>menu.children.find(node=>node.textContent===text);
 function key(key,props={}){
  const event={key,defaultPrevented:false,preventDefault(){this.defaultPrevented=true;},stopPropagation(){},...props};
  doc.fire('keydown',event);
  // A key in the bar reaches the bar's own listener first (Escape is its own).
  if(bar.contains(doc.activeElement))bar.fire('keydown',event);
  return event.defaultPrevented;
 }
 return{doc,nodes,bar,stage,binding,clicked,state,panel,texts,heading,open,row,key,add};
}

// Options > Online Options... (61611) and Help > Report a Bug... (61612), port additions placed as Petz 5's: rows of their
// buttons (reports-page.js decides when they are shown), with their deployment keys as their control keys. The bar has
// no Online heading of its own, in the browser or the installed game.
test('Online Options... follows Toy Options and Report a Bug... follows Help..., each a row of its button with a letter of its own',()=>{
 for(const win of [undefined,{__REFRAMED_DESKTOP__:true}])assert.equal(fixture({win}).heading('menu.online'),undefined);
 const f=fixture({shown:REPORT_ROWS});
 f.nodes.get('oddballz-online').textContent='Online Options...';f.nodes.get('oddballz-report-bug').textContent='Report a Bug...';
 const options=f.open('menu.options');
 assert.deepEqual(f.texts(options).slice(0,5),['General Options...','Sound Options...','Toy Options...','Online Options...','-']);
 assert.deepEqual(options.children.map(node=>node.dataset.uiCommand).filter(Boolean).slice(0,4),['111','61603','112','61611']);
 assert.equal(f.row(options,'Online Options...').dataset.uiControl,'menu.options.online_options');
 f.row(options,'Online Options...').click();assert.deepEqual(f.clicked,['oddballz-online']);assert.equal(oddballzMenuOpen(f.bar),false);
 const help=f.open('menu.help');
 assert.deepEqual(f.texts(help).slice(0,3),['Help...','Report a Bug...','-']);
 assert.equal(f.row(help,'Report a Bug...').dataset.uiControl,'menu.help.report_a_bug');assert.equal(f.row(help,'Report a Bug...').dataset.uiCommand,'61612');
 f.row(help,'Report a Bug...').click();assert.deepEqual(f.clicked,['oddballz-online','oddballz-report-bug']);
 // The letters the original's menus leave free: O in Options, R in Help.
 assert.ok(f.key('o',{altKey:true}));assert.ok(f.key('o'));assert.deepEqual(f.clicked.at(-1),'oddballz-online');
 assert.ok(f.key('h',{altKey:true}));assert.ok(f.key('r'));assert.deepEqual(f.clicked.at(-1),'oddballz-report-bug');
 // A deployment that disables a row greys it, and choosing it then does nothing.
 f.nodes.get('oddballz-report-bug').disabled=true;const greyed=f.row(f.open('menu.help'),'Report a Bug...');
 assert.equal(greyed.disabled,true);greyed.fire('click');assert.equal(f.clicked.length,4);
});

test('only the installed playpen routes Help update checks to its desktop window',()=>{
 const urls=[];
 let webRows;
 for(const desktop of [false,true]){
  const f=fixture({win:{__REFRAMED_DESKTOP__:desktop,location:{assign:url=>urls.push(url)}}});
  const menu=f.open('menu.help'),caption='Check for Updates';
  assert.equal(f.texts(menu).includes(caption),desktop);
  if(!desktop)webRows=f.texts(menu);
  else{
   assert.deepEqual(f.texts(menu),[...webRows,'-',caption]);
   f.row(menu,caption).click();
  }
 }
 assert.deepEqual(urls,['/__desktop/check-for-updates']);
});

test('the Oddballz bar is the shared bar with the original menu 1000 rows the port has, in their order',()=>{
 const f=fixture();
 assert.equal(f.bar.hidden,false);assert.equal(f.bar.getAttribute('role'),'menubar');
 // The shared bar's own look (browser-menubar.js), not a style of Oddballz's.
 assert.deepEqual([f.bar.style.height,f.bar.style.background,f.bar.style.font],['22px','ButtonFace','12px Tahoma, sans-serif']);
 // File, Options, Web and Help, as Petz 5's bar has them (it has Tools after Options, which Oddballz has no rows for).
 assert.deepEqual(f.bar.children.slice(0,4).map(node=>[node.textContent,node.dataset.uiControl,node.hidden]),[['File','menu.file',false],['Options','menu.options',false],['Web','menu.web',false],['Help','menu.help',false]]);
 // Its corner here: the full screen icon. The download icon is there where the page has File > Back Up... (bound before
 // the bar: below); Oddballz saves by itself, so there is never a save icon.
 assert.deepEqual(f.bar.children.slice(4).map(node=>node.dataset.portCommand),['full-screen']);
 f.bar.children[4].click();assert.equal(f.state.fullScreen,1);
 // File Manager... with Picture Gallery... right under it, as Petz 5's File menu has them (port additions 61601, 61600).
 // Back Up... and Restore... follow after a separator, as in Petz 5's (port additions 61604, 61605). The browser page has
 // no Exit: a page is closed by its tab (the installed game's File menu ends with it, below).
 assert.deepEqual(f.texts(f.open('menu.file')),['File Manager...','Picture Gallery...','-',t('oddballz.file.backUp'),'Restore...']);
 assert.deepEqual(f.panel().children.map(node=>node.dataset.uiCommand).filter(Boolean),['61601','61600','61604','61605']);
 // Their separator is theirs: without the two commands the menu ends with Picture Gallery....
 const bare=fixture({hidden:['oddballz-backup','oddballz-restore']});assert.deepEqual(bare.texts(bare.open('menu.file')),['File Manager...','Picture Gallery...']);
 assert.equal(f.panel().style.background,'ButtonFace');assert.equal(f.panel().style.top,'22px');
 const options=f.open('menu.options');
 // Sound Options... (a port addition, command 61603) follows General Options, as in Petz 5's Options menu.
 assert.deepEqual(f.texts(options),['General Options...','Sound Options...','Toy Options...','-','Cleanup','Restore Original Colors']);
 assert.deepEqual(options.children.map(node=>node.dataset.uiCommand).filter(Boolean),['111','61603','112','106']);
 // A submenu opens in place of its row, as Petz Reframed's Import From does.
 f.row(options,'Restore Original Colors').click();
 assert.deepEqual(f.texts(options),['General Options...','Sound Options...','Toy Options...','-','Cleanup','(menu)']);
 assert.deepEqual(f.texts(options.children.at(-1)),['Everything','-','Oddballz','Grubz','Liqui-Food','Locopop']);
 assert.deepEqual(options.children.at(-1).children.map(node=>node.dataset.uiCommand).filter(Boolean),['117','113','114','115','116']);
 const help=f.open('menu.help');
 assert.deepEqual(f.texts(help),['Help...','-','How To Order...','Startup Screens...','-','Get Oddballz Info...','About...']);
 assert.deepEqual(help.children.map(node=>node.dataset.uiCommand).filter(Boolean),['108','100','101','102','107']);
 // A browser that lets no page fill the screen has no icon.
 assert.deepEqual(fixture({fullScreen:false}).bar.children.map(node=>node.dataset.portCommand).filter(Boolean),[]);
});

test('desktop Shelf Quit and File Exit wait for one final save before closing the native window',async()=>{
 const destinations=[],win={__REFRAMED_DESKTOP__:true,location:{assign:url=>destinations.push(url)}};
 const f=fixture({win}),world={scene:{},shell:{field4:13}},saved=Promise.withResolvers();
 let checkpoints=0;
 oddballzBackupPlaypen(f.doc,{finish(drain){assert.equal(drain,true);checkpoints++;return saved.promise;}});
 const quit=bindOddballzQuitCommand(world,f.nodes.get('odd-file-exit'));
 assert.equal(quit(),true);
 // The installed game's File menu ends with Exit, after a separator of its own.
 assert.deepEqual(f.texts(f.open('menu.file')).slice(-2),['-','Exit']);
 f.row(f.open('menu.file'),'Exit').click();
 assert.equal(checkpoints,1);
 assert.deepEqual(destinations,[]);
 saved.resolve();await saved.promise;
 assert.deepEqual(destinations,['/__desktop/close']);
 assert.equal(f.state.departures,0);
});

test('desktop titlebar close keeps the playpen alive when its final option write fails and retries on close',async()=>{
 const destinations=[],win=Object.assign(listeners(),{__REFRAMED_DESKTOP__:true,location:{assign:url=>destinations.push(url)}});
 const f=fixture({win}),scene={},errors=[];
 let refused=true,closes=0,checkpoints=0;
 const store={
  readCreatureProfiles:async()=>({toyOptions:new Map()}),readVersion:async()=>null,
  writeToyOptions:async()=>{if(refused)throw Error('Disk full');},close:()=>{closes++;}
 };
 const visit=await bindOddballzCreatureProfiles(scene,{win,doc:f.doc,openStorage:async()=>store,
  onFailure:(_key,error)=>errors.push(error.message),checkpoint:options=>{
   assert.equal(options.continuing,true);checkpoints++;scene.writeToyOptions(new Map([[129,2]]));
  }});
 oddballzBackupPlaypen(f.doc,{finish:drain=>visit.finish(drain)});
 async function titlebar(){
  let caught=false;win.fire('reframed-close-request',{preventDefault(){caught=true;}});assert.ok(caught);
  await new Promise(resolve=>setImmediate(resolve));
 }
 await titlebar();assert.deepEqual(errors,['Disk full']);assert.deepEqual(destinations,[]);
 assert.equal(closes,0);assert.equal(scene.canWriteEggInfo(),true);
 refused=false;await titlebar();assert.equal(closes,1);assert.equal(checkpoints,2);
 assert.deepEqual(destinations,['/__desktop/close']);
});

test('desktop update drains Oddballz option writes and leaves a failed checkpoint retryable',async()=>{
 const win=Object.assign(listeners(),{__REFRAMED_DESKTOP__:true}),f=fixture({win}),scene={},errors=[];
 let refused=true,closes=0,releaseWrite;
 const store={readCreatureProfiles:async()=>({toyOptions:new Map()}),readVersion:async()=>null,
  writeToyOptions:async()=>{if(refused)throw Error('Disk full');await new Promise(resolve=>{releaseWrite=resolve;});},
  close:()=>closes++};
 const visit=await bindOddballzCreatureProfiles(scene,{win,doc:f.doc,openStorage:async()=>store,
  onFailure:()=>{},checkpoint:()=>scene.writeToyOptions(new Map([[129,2]]))});
 let phase='loading';
 const update=bindOddballzDesktopUpdate(f.doc,win,()=>phase,error=>errors.push(error.message));
 function prepare(){
  let saved;
  win.fire('reframed-prepare-update',{detail:{waitUntil(value){saved=value;}}});
  assert.ok(saved instanceof Promise);return saved;
 }
 assert.equal(await prepare(),'deferred');
 assert.equal(update.pending,false);
 phase='playing';
 assert.equal(await prepare(),false);
 oddballzBackupPlaypen(f.doc,{finish:drain=>visit.finish(drain)});
 assert.equal(await prepare(),false);
 assert.deepEqual(errors,['Disk full']);assert.equal(update.pending,false);
 assert.equal(scene.canWriteEggInfo(),true);
 refused=false;const saving=prepare();await settle();
 assert.equal(closes,0);assert.equal(update.pending,true);
 releaseWrite();assert.equal(await saving,true);assert.equal(closes,1);
});

test('a deferred desktop update adds a Restart button to the Oddballz menu bar and triggers restart on click',()=>{
 const destinations=[],win=Object.assign(listeners(),{__REFRAMED_DESKTOP__:true,location:{assign:url=>destinations.push(url)}});
 const f=fixture({win});
 const update=bindOddballzDesktopUpdate(f.doc,win,()=>'playing',assert.fail,t);
 assert.deepEqual(f.bar.children.slice(4).map(node=>node.dataset.portCommand),['full-screen']);
 win.__REFRAMED_DESKTOP_UPDATE_READY__=true;
 win.fire('reframed-update-ready',{detail:{ready:true}});
 assert.equal(update.ready,true);
 assert.deepEqual(f.bar.children.slice(4).map(node=>node.dataset.portCommand),['restart-update','full-screen']);
 const restart=f.bar.children[4];
 assert.equal(restart.textContent,t('desktopUpdate.restart'));
 assert.equal(restart.title,t('desktopUpdate.restartTitle'));
 restart.click();
 assert.deepEqual(destinations,['/__desktop/restart-for-update']);
 win.__REFRAMED_DESKTOP_UPDATE_READY__=false;
 win.fire('reframed-update-ready',{detail:{ready:false}});
 assert.deepEqual(f.bar.children.slice(4).map(node=>node.dataset.portCommand),['full-screen']);
});

test('a row is its command button: shown, greyed, chosen and its heading with it',()=>{
 const f=fixture({hidden:['oddballz-sound','oddballz-toys','odd-restore-colors','oddballz-help-topics','oddballz-order','oddballz-startup','oddballz-get-info','oddballz-about']});
 assert.deepEqual(['menu.file','menu.options','menu.help'].map(key=>f.heading(key).hidden),[false,false,true]);
 f.nodes.get('oddballz-cleanup').disabled=true;
 let options=f.open('menu.options');
 assert.deepEqual(f.texts(options),['General Options...','-','Cleanup']);
 const cleanup=f.row(options,'Cleanup');assert.equal(cleanup.disabled,true);cleanup.fire('click');
 assert.deepEqual(f.clicked,[]);assert.ok(oddballzMenuOpen(f.bar));
 f.row(options,'General Options...').click();
 assert.deepEqual(f.clicked,['oddballz-general']);assert.equal(oddballzMenuOpen(f.bar),false);assert.equal(f.doc.activeElement,f.heading('menu.options'));
 // No File > Exit on the browser page, but the Shelf's Quit, which presses the same hidden button, still leaves by the
 // Games link, as the original's command 109 closes the program.
 assert.equal(f.texts(f.open('menu.file')).includes('Exit'),false);assert.equal(f.nodes.get('odd-file-exit').hidden,true);
 f.nodes.get('odd-file-exit').click();assert.equal(f.state.departures,1);
 // A command shown later (How To Order waits for the deployment's settings) puts its heading on the bar.
 f.nodes.get('oddballz-about').hidden=false;syncOddballzMenubar(f.doc);
 assert.equal(f.heading('menu.help').hidden,false);assert.deepEqual(f.texts(f.open('menu.help')),['About...']);
});

test('a dialog opened from the bar gives the focus back to its heading',()=>{
 const f=fixture(),dialog=f.add('oddballz-cleanup-dialog','DIALOG',{open:false,show(){this.open=true;},close(){this.open=false;}});
 const cancel=f.add('oddballz-cleanup-cancel');f.add('oddballz-cleanup-yes');
 let cleanups=0;bindOddballzCleanup(f.doc,{cleanupPlaypen:()=>cleanups++},()=>{});
 f.row(f.open('menu.options'),'Cleanup').click();
 assert.equal(dialog.open,true);assert.equal(f.doc.activeElement,cancel);
 cancel.click();assert.equal(dialog.open,false);assert.equal(cleanups,0);assert.equal(f.doc.activeElement,f.heading('menu.options'));
});

test('the original menu keys work on the shared bar: Alt letters, arrows, row letters; Escape is the bar’s',()=>{
 const f=fixture();
 assert.equal(f.key('ArrowDown'),false);assert.equal(f.key('x'),false);
 assert.ok(f.key('f',{altKey:true}));assert.ok(oddballzMenuOpen(f.bar));
 const file=f.panel();assert.equal(f.doc.activeElement,f.row(file,'File Manager...'));
 assert.equal(f.key('ArrowDown',{ctrlKey:true}),false);assert.equal(f.key('ArrowDown',{shiftKey:true}),false);
 assert.ok(f.key('ArrowDown'));assert.equal(f.doc.activeElement,f.row(file,'Picture Gallery...'));
 assert.ok(f.key('ArrowUp'));assert.ok(f.key('ArrowUp'));assert.equal(f.doc.activeElement,f.row(file,'Restore...'));
 assert.ok(f.key('ArrowRight'));assert.equal(f.doc.activeElement,f.row(f.panel(),'General Options...'));
 assert.ok(f.key('ArrowLeft'));assert.equal(f.doc.activeElement,f.row(f.panel(),'File Manager...'));
 assert.ok(f.key('ArrowLeft'));assert.equal(f.doc.activeElement,f.row(f.panel(),'Help...'));
 // Escape closes the menu and gives the bar the focus (the shared bar's own key).
 assert.ok(f.key('Escape'));assert.equal(oddballzMenuOpen(f.bar),false);assert.equal(f.doc.activeElement,f.heading('menu.file'));
 assert.equal(f.key('g'),false);assert.equal(f.key('O',{ctrlKey:true,altKey:true}),false);
 assert.ok(f.key('O',{altKey:true}));assert.equal(f.key('z'),false);
 assert.ok(f.key('g',{repeat:true}));assert.deepEqual(f.clicked,[]);
 assert.ok(f.key('G'));assert.deepEqual(f.clicked,['oddballz-general']);assert.equal(oddballzMenuOpen(f.bar),false);
 // The port's Sound Options... row has a letter of its own, one the original's Options menu leaves free.
 assert.ok(f.key('o',{altKey:true}));assert.ok(f.key('s'));assert.deepEqual(f.clicked,['oddballz-general','oddballz-sound']);assert.equal(oddballzMenuOpen(f.bar),false);
 // Restore Original Colors opens in place; its rows' letters then choose.
 for(const [letter,id] of [['e','everything'],['o','oddball'],['g','grubz'],['f','tube'],['l','lollipop']]){
  assert.ok(f.key('o',{altKey:true}));assert.ok(f.key('r'));
  assert.equal(f.doc.activeElement.textContent,'Everything');
  assert.ok(f.key(letter));assert.equal(f.clicked.at(-1),'odd-restore-'+id);assert.equal(oddballzMenuOpen(f.bar),false);
 }
 // The browser page has no File > Exit, so its letter leaves nothing.
 assert.ok(f.key('f',{altKey:true}));f.key('x');assert.equal(f.state.departures,0);if(oddballzMenuOpen(f.bar))f.key('Escape');
 // No menu key while a modal dialog is open or the focus is in a dialog or a field.
 f.state.modal=true;assert.equal(f.key('f',{altKey:true}),false);f.state.modal=false;
 f.doc.activeElement={closest:()=>true};assert.equal(f.key('f',{altKey:true}),false);assert.equal(oddballzMenuOpen(f.bar),false);
});

test('the press that dismisses an open menu does nothing in the playpen',()=>{
 const f=fixture();let focused=0;f.stage.focus=()=>{focused++;};
 const press=target=>f.doc.fire('pointerdown',{type:'pointerdown',target,prevented:false,stopped:false,preventDefault(){this.prevented=true;},stopPropagation(){this.stopped=true;}});
 let event=press(f.stage);assert.deepEqual([event.prevented,event.stopped,focused],[false,false,0],'no menu open: the press is the playpen’s');
 f.open('menu.file');event=press(f.stage);
 assert.deepEqual([event.prevented,event.stopped,focused,oddballzMenuOpen(f.bar)],[true,true,1,false]);
 f.open('menu.file');event=press(f.nodes.get('oddballz-back'));
 assert.deepEqual([event.prevented,oddballzMenuOpen(f.bar)],[false,false]);
 // A press on the bar's own menu keeps it open.
 const panel=f.open('menu.help');press(panel.children[0]);assert.ok(oddballzMenuOpen(f.bar));
});

test('the page has the bar on the playpen’s top edge, no header strip, and its commands out of sight',()=>{
 const html=read('index.html'),css=read('style.css'),app=read('app.js');
 // The game window: the bar, then the playpen. A menu's height is held to this window by the shared platform. It is
 // not shown until the page has put it in the game area.
 assert.match(html,/<div id="oddballz-window" hidden>\s*<nav id="oddballz-menubar" aria-label="Oddballz" hidden><\/nav>\s*<div id="oddballz-stage">/);
 assert.match(html,/<body>\s*<div id="oddballz-commands" hidden>/);
 assert.doesNotMatch(html,/<details|<summary|oddballz-main-menu/);
 // No title area: no header strip, no name, no status line. The way back is a command (File > Exit presses it).
 assert.doesNotMatch(html,/<header|<h1|oddballz-status"|oddballz-storage|oddballz-milestone/);
 const commands=html.match(/<div id="oddballz-commands" hidden>([\s\S]*?)\n  <\/div>/)[1];
 for(const id of [...sourcesOf(ODDBALLZ_MENU),'odd-restore-colors','oddballz-back'])assert.match(commands,new RegExp(`id="${id}"`),id);
 // Nothing of the bar's look is Oddballz's: its place in the game window alone. The page's sheet for both games
 // (shared/browser-game-page.js) gives a menu bar's buttons their pointer, disabled look and focus outline.
 assert.match(css,/#oddballz-menubar\{flex:none\}/);
 assert.doesNotMatch(css,/#oddballz-menubar\)? button|details|summary|\[role="?menu|header/);
 assert.match(read('../shared/browser-game-page.js'),/:where\(\[role=menubar\]\) button\{cursor:pointer;border-radius:8px\}/);
 assert.match(app,/from '\.\.\/shared\/browser-application-menu-platform\.js'/);assert.doesNotMatch(app,/browser-menubar\.js|\/petz\//);
});

test('the Shelf window-size button and the bar’s Full screen icon are one switch: each shows what the other did, and Escape shows on both',()=>{
 const f=fixture(),icon=f.bar.children.find(node=>node.dataset.portCommand==='full-screen'),world={retail:true,shell:{field4:0},scene:{}};
 // The browser's part: the page is in full screen or not, and says so.
 f.doc.documentElement.requestFullscreen=()=>{f.state.fullScreen++;f.doc.fullscreenElement=f.doc.documentElement;f.doc.fire('fullscreenchange');return Promise.resolve();};
 f.doc.exitFullscreen=()=>{f.state.fullScreen--;f.doc.fullscreenElement=null;f.doc.fire('fullscreenchange');return Promise.resolve();};
 const dispatch=bindOddballzFullScreenCommand(world,f.doc),shown=()=>[f.state.fullScreen,icon.getAttribute('aria-pressed'),icon.getAttribute('aria-label'),world.shell.fullScreen];
 assert.equal(world.scene.fullScreenAvailable,true);assert.deepEqual(shown(),[0,'false','Full screen',0]);
 // The Shelf button (command 9) goes to full screen: the icon is pressed.
 world.shell.field4=9;dispatch();assert.deepEqual(shown(),[1,'true','Leave full screen',1]);assert.equal(world.shell.field4,0);
 // The icon leaves it: the Shell, by which the button draws itself (shelf-contents.js), is back in its window.
 icon.click();assert.deepEqual(shown(),[0,'false','Full screen',0]);
 // The icon enters it, the Shelf button (command 10) leaves it.
 icon.click();assert.deepEqual(shown(),[1,'true','Leave full screen',1]);
 world.shell.field4=10;dispatch();assert.deepEqual(shown(),[0,'false','Full screen',0]);
 // Escape (the browser leaves full screen by itself) shows on both.
 icon.click();f.doc.fullscreenElement=null;f.doc.fire('fullscreenchange');
 assert.deepEqual([icon.getAttribute('aria-pressed'),world.shell.fullScreen],['false',0]);
 // A browser without full screen for a page (an iPhone) has neither: no icon, and the button is not bound.
 const none=fixture({fullScreen:false}),kept={retail:true,shell:{field4:0},scene:{}};
 assert.deepEqual(none.bar.children.map(node=>node.dataset.portCommand).filter(Boolean),[]);
 assert.equal(bindOddballzFullScreenCommand(kept,none.doc),null);assert.equal(kept.scene.fullScreenAvailable,undefined);
});

// Web, before Help as on Petz 5's bar, is Petz 5's Web menu by the same code: its rows are the shared links
// (BROWSER_WEB_LINKS), which open in a new tab on the web and, in the installed game, are the page's own navigation, which
// the host hands to the system browser (desktop/src/main.rs). They send no command and have no button of the page.
test('Web, before Help, has Petz 5\'s three links: a new tab on the web, the system browser in the installed game',()=>{
 const expected=desktop=>BROWSER_WEB_LINKS.map(({url})=>desktop?[url]:[url,'_blank','noopener,noreferrer']);
 for(const desktop of [false,true]){
  const f=fixture({win:desktop?{__REFRAMED_DESKTOP__:true}:undefined}),view=f.doc.defaultView,opened=[];
  view.__REFRAMED_DESKTOP__=desktop;view.open=(...args)=>opened.push(args);view.location={assign:url=>opened.push([url])};
  assert.deepEqual(f.bar.children.slice(0,4).map(node=>node.dataset.uiControl),['menu.file','menu.options','menu.web','menu.help']);
  for(const index of BROWSER_WEB_LINKS.keys()){
   const web=f.open('menu.web');
   assert.deepEqual(f.texts(web),['Reframed','GitHub','Discord']);
   assert.deepEqual(web.children.map(node=>node.dataset.uiCommand),['20044','20047','20048']);
   web.children[index].click();assert.equal(oddballzMenuOpen(f.bar),false);
  }
  assert.deepEqual(opened,expected(desktop));assert.deepEqual(f.clicked,[]);
  // The menu keys: Alt with W opens it on its first row, and a link's own letter (R, G, D) chooses it.
  opened.length=0;
  assert.ok(f.key('w',{altKey:true}));assert.ok(oddballzMenuOpen(f.bar));assert.equal(f.doc.activeElement,f.row(f.panel(),'Reframed'));
  assert.ok(f.key('d'));assert.deepEqual(opened,[expected(desktop)[2]]);assert.equal(oddballzMenuOpen(f.bar),false);
 }
 // Its rows are always there, whatever the page's command buttons are.
 const bare=fixture({hidden:sourcesOf(ODDBALLZ_MENU)});
 assert.deepEqual([bare.heading('menu.web').hidden,bare.texts(bare.open('menu.web'))],[false,['Reframed','GitHub','Discord']]);
 // The links are Petz 5's.
 assert.deepEqual(BROWSER_WEB_LINKS.map(({id,text,url})=>[id,text,url]),[[20044,'Reframed','https://reframed.petzonline.party'],[20047,'GitHub','https://github.com/PetzReframed/Reframed'],[20048,'Discord','https://discord.com/invite/6YS8SAqZsV']]);
});

// The installed game's navigation handler (desktop/src/main.rs) hands the three links to the system browser from both
// games' windows. The source gate's sparse checkout has no desktop/src, so there this test skips.
test('the installed game opens the Web links of both games in the system browser',t=>{
 const file=new URL('../../desktop/src/main.rs',import.meta.url);
 if(!fs.existsSync(file))return t.skip('desktop/src/main.rs is not in this checkout.');
 const host=fs.readFileSync(file,'utf8');
 for(const {url} of BROWSER_WEB_LINKS)assert.ok(host.includes(`"${new URL(url).href}"`),url);
 assert.doesNotMatch(host,/game == "petz" && matches!\(url\.as_str\(\)/);
});

// The download icon (Petz 5's, shared/browser-back-up-now.js), where the page has File > Back Up... (backup-page.js,
// bound before the bar): one press makes that backup and starts its download. While it is made the icon is busy and
// greyed, a press makes nothing, and a keyboard user's focus comes back to it. Its name says whose backup it is.
test('the download icon makes File > Back Up...\'s backup in one press, before Full screen and with no save icon',async()=>{
 const exports=[],downloads=[],releases=[];
 const backup={oddballzBackupEmpty:result=>!result.file,oddballzBackupItems:()=>'your eggs and options',oddballzBackupLeftOut:()=>'',
  exportOddballzBackup:()=>{exports.push(true);return new Promise(resolve=>releases.push(resolve));}};
 const f=fixture({backup:{stores:{settings:()=>null},load:async()=>backup,core:async()=>({createBackupSettingsStore(){}}),
  preferences:{getItem:()=>null,setItem(){}},download:file=>{downloads.push(file.name);return true;}}});
 assert.equal(typeof oddballzBackupOf(f.doc)?.backUpNow,'function');
 // After the menus and before Full screen, as on Petz 5's bar, where the save icon would stand between them.
 assert.deepEqual(f.bar.children.slice(4).map(node=>node.dataset.portCommand),['back-up-now','full-screen']);
 const icon=f.bar.children[4],name=t('oddballz.backup.now');
 assert.equal(name,'Download a backup of your Oddballz');
 assert.deepEqual([icon.dataset.uiControl,icon.title,icon.getAttribute('aria-label'),icon.getAttribute('role'),icon.disabled],['menu.back_up_now',name,name,'menuitem',false]);
 icon.focus();icon.click();await settle();
 assert.deepEqual([exports.length,icon.disabled,icon.getAttribute('aria-busy'),icon.title],[1,true,'true',t('backup.now.busy')]);
 // A disabled button loses the focus in a browser; a press meanwhile makes no other backup.
 f.doc.activeElement=null;icon.fire('click');await settle();assert.equal(exports.length,1);
 releases[0]({file:{name:'oddballz-backup.zip'}});await settle();
 assert.deepEqual([downloads,icon.disabled,icon.getAttribute('aria-busy'),icon.title,icon.getAttribute('aria-label')],[['oddballz-backup.zip'],false,'false',name,name]);
 assert.equal(f.doc.activeElement,icon,'the focus is back on the icon');
 // Nothing to back up: no download, and the icon is ready again.
 icon.click();await settle();releases[1]({file:null});await settle();
 assert.deepEqual([exports.length,downloads.length,icon.disabled],[2,1,false]);
 // Without File > Back Up... the bar has no download icon.
 assert.deepEqual(fixture().bar.children.map(node=>node.dataset.portCommand).filter(Boolean),['full-screen']);
});

// Options > General Options > Show FPS / TPS overlay (app.js bindOddballzRateOverlay, the playpen's): Petz 5's readout
// (shared/browser-rate-overlay.js) on the bar after the menus and before its icons, while the box is ticked; the
// playpen's pictures and updates over the last second; gone with the playpen.
test('the FPS / TPS readout stands before the icons while its box is ticked, and goes with the playpen',()=>{
 const f=fixture({backup:{stores:{settings:()=>null},preferences:{getItem:()=>null,setItem(){}}}}),timers=new Map();
 let now=0,next=1,frames=0,ticks=0;
 Object.assign(f.doc.defaultView,{performance:{now:()=>now},setInterval:(run,ms)=>{timers.set(next,{run,ms});return next++;},clearInterval:id=>timers.delete(id)});
 f.doc.createTextNode=nodeValue=>({nodeValue});
 const kept=new Map(),setting=createBrowserRateOverlaySetting({storage:{getItem:key=>kept.get(key)??null,setItem:(key,value)=>kept.set(key,value)}});
 const life=new AbortController();bindOddballzRateOverlay(f.doc,t,setting,()=>({frames,ticks}),life.signal);
 const readout=()=>f.bar.children.find(node=>node.dataset.rateOverlay==='true');
 const sample=()=>[...timers.values()][0].run();
 assert.equal(readout(),undefined,'off by default: nothing is made');assert.equal(timers.size,0);
 setting.set(true);assert.equal(kept.get(BROWSER_RATE_OVERLAY_KEY),'true');
 assert.deepEqual(f.bar.children.map(node=>node.dataset.uiControl??(node.dataset.rateOverlay&&'readout')),['menu.file','menu.options','menu.web','menu.help','readout','menu.back_up_now','menu.full_screen']);
 assert.equal(readout().children[0].nodeValue,'FPS –  TPS –');assert.equal([...timers.values()][0].ms,500);
 // A second of the playpen at its original speed: 18 pictures and 18 updates.
 now=500;frames=9;ticks=9;sample();now=1000;frames=18;ticks=18;sample();
 assert.equal(readout().children[0].nodeValue,'FPS 18  TPS 18');
 // Unticked: gone at once; ticked again, back in its place; the playpen's end takes it away for good.
 setting.set(false);assert.deepEqual([readout(),timers.size],[undefined,0]);
 setting.set(true);assert.equal(f.bar.children.indexOf(readout()),4);
 life.abort();assert.deepEqual([readout(),timers.size],[undefined,0]);setting.set(false);setting.set(true);assert.equal(readout(),undefined);
 // The page's setting: one for the page.
 assert.equal(oddballzRateOverlayOf(f.doc,null),oddballzRateOverlayOf(f.doc,null));
});
