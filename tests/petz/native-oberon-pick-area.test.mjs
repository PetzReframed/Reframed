import test from 'node:test';import assert from 'node:assert/strict';import {spawnSync} from 'node:child_process';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeApplicationUiResources} from '../../web/petz/native-application-ui-resources.js';import {createNativeGotoMenu} from '../../web/petz/native-goto-menu.js';
import {createNativeOberonPickArea,NATIVE_DESKTOP_COMMAND} from '../../web/petz/native-oberon-pick-area.js';import {createNativeApplicationMenuCommand} from '../../web/petz/native-application-menu-command.js';
import {createNativeWinMenuEvents} from '../../web/petz/native-winmenu-events.js';
const ansi=s=>Uint8Array.from(s+'\0',c=>c.charCodeAt(0)),text=b=>Buffer.from(b).toString().split('\0')[0];
const original={skip:!process.env.PETZ_GAME_DIR};
// The Go To menu is built by the original-resource 408db0 path with one home scene, and one travel
// scene for each room of `shown`, which gives the name the TranslationKit shows that room under.
async function fixture(area='Family Room',shown={}){
 const run=spawnSync('.venv/Scripts/python.exe',['-c',"import os,json;from pathlib import Path;from server.petz.assets import AssetStore;from server.petz.native_application_ui_resources import native_application_ui_sources;print(json.dumps(native_application_ui_sources(AssetStore(Path(os.environ['PETZ_GAME_DIR'])))))"],{encoding:'utf8',maxBuffer:1<<24});assert.equal(run.status,0,run.stderr);
 const module={},ui=await createNativeApplicationUiResources({module,payload:JSON.parse(run.stdout)}),heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xcc)}),log=[],shell={field518:module,field2a8:950,field2a0:0,field378:0,field540:'main',field504:0,field508:0,flag50c:1};
 const stack=n=>new Uint8Array(n).fill(0xa5);
 const world={...heap.hostServices,...ui.hostServices,getNativeGotoMenuStackBytes:stack,getNativeOberonAreaLoadingStackBytes:n=>new Uint8Array(n).fill(0x55),getNativeGotoMenuEnableStackBytes:stack,getNativePickAreaStackBytes:stack,getNativeGotoAreaSelectionStackBytes:stack,getNativeApplicationCommandStackBytes:stack,getShlGlobals:()=>shell,
  global66a578:[{field102:ansi('Family Room'),field314:0},...Object.keys(shown).map(name=>({field102:ansi(name),field314:0x40}))],global66a57c:1+Object.keys(shown).length,global66a368:0,global66a810:{manager:true},global6587e0:{commands:true},global66a820:{field32a:ansi(area)},
  translateNativeOberonAreaName:()=>{},translateNativeGotoShellLabel:(_shell,label)=>{const to=shown[text(label)];if(to)label.set(ansi(to));},loadNativeShellString441950:(_m,id,out)=>out.set(ansi(id===0x1c08?'More ':'No custom scenes')),findNativeArea4ced30:()=>({hidden:0}),getNativeGotoAreaHidden:a=>a.hidden,getNativeOberonMenuBitmap4ce6c0:()=>({icon:true}),deleteObject:()=>{},
  clientToScreen:(hwnd,point)=>{log.push(['clientToScreen',hwnd]);const d=new DataView(point.buffer,point.byteOffset,8);d.setInt32(0,d.getInt32(0,true)+100,true);d.setInt32(4,d.getInt32(4,true)+50,true);return 1;},
  queueNativeAreaNotice:(vector,record)=>{const d=new DataView(record.buffer,record.byteOffset,20);log.push(['queue',vector,d.getInt32(0,true),heap.readPointer(record,4)]);},
  requestNativeOberonArea4ceb10:(manager,name)=>{log.push(['area',manager,text(name)]);return null;},postMessageA:(...a)=>log.push(['post',...a])};
 const raw=world.allocateNativePetConstruction(0x84),views=createNativeHeapRecordViews(heap,raw),menu=views.record(0,0x84);for(const at of[0x5c,0x60,0x64,0x6c]){views.pointers.add(at);menu['field'+at.toString(16)]=null;}menu.field70=0;menu.field74=0;
 const goto=createNativeGotoMenu(world);ui.bindOwnerDrawMenuText(i=>goto.text(menu,i));goto.build(menu);world.global658868=menu;
 return{heap,world,menu,ui,shell,log,api:createNativeOberonPickArea(world)};
}
const states=f=>Object.fromEntries(f.ui.menuItems(f.menu.field5c).filter(r=>!(r.type&0x800)).map(r=>[r.text,r.state]));
test('409a20 disables the current scene row and re-enables the others except the empty custom row',original,async()=>{
 const f=await fixture('Family Room');f.api.enable(f.menu);
 // Port addition: Petz 4's Playpen row stands directly above Desktop (native-goto-menu.js).
 assert.deepEqual(f.ui.menuItems(f.menu.field5c).filter(r=>!(r.type&0x800)).map(r=>r.text),['Adoption Center','Family Room','Editor','Custom Scenes','Playpen','Desktop','www.petz.com','Petz Publisher','Exit']);
 assert.equal(states(f)['Family Room'],3);assert.equal(states(f)['Adoption Center'],0);
 // Separators carry state 3 and data 0, so they compare against row 0 ("Adoption Center") and are enabled.
 assert.ok(f.ui.menuItems(f.menu.field5c).filter(r=>r.type&0x800).every(r=>r.state===0));
 assert.equal(f.ui.menuItems(f.menu.field64)[0].state,3);
 f.world.global66a820={field32a:ansi('Fullscreen')};f.api.enable(f.menu);
 assert.equal(states(f).Desktop,3);assert.equal(states(f)['Family Room'],0);
 f.world.global66a820={field32a:ansi('Adoption Center')};f.api.enable(f.menu);
 assert.equal(states(f)['Adoption Center'],3);assert.equal(states(f).Desktop,3); //port limitation: Desktop stays disabled
 assert.ok(f.ui.menuItems(f.menu.field5c).filter(r=>r.type&0x800).every(r=>r.state===3));
 assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('4cec20 refreshes rows, converts the corner to screen and queues command 9 for the standard popup',original,async()=>{
 const f=await fixture('Adoption Center');f.api.pick(f.world.global66a810,560,420);
 assert.deepEqual(f.log,[['clientToScreen','main'],['queue',f.world.global6587e0,9,f.menu.field5c]]);
 assert.equal(f.shell.field504,660);assert.equal(f.shell.field508,470);assert.equal(f.shell.flag50c,0);
 assert.equal(states(f)['Adoption Center'],3);assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('409900 copies the row string, prefers a Trn Area and queues the scene',original,async()=>{
 const f=await fixture();const id=f.ui.menuItems(f.menu.field5c).find(r=>r.text==='Family Room').id;assert.equal(id,0x2b5e); // home rows take 0x2b5c+insertion position (2, after the first separator)
 const looked=[];f.world.findNativeArea4ced30=(_m,p)=>{looked.push(text(p));return null;};
 f.api.select(f.menu,id);assert.deepEqual(looked,['Family RoomTrn']);assert.deepEqual(f.log.at(-1),['area',f.world.global66a810,'Family Room']);
 f.world.findNativeArea4ced30=()=>({area:true});f.api.select(f.menu,id);assert.deepEqual(f.log.at(-1),['area',f.world.global66a810,'Family RoomTrn']);
 const listed=[];f.world.showNativeGotoSceneList410f00=n=>listed.push(n);for(const n of[0x2cea,0x2ede,0x36ae])f.api.select(f.menu,n);assert.deepEqual(listed,[0x2cea,0x2ede,0x36ae]);
 assert.equal(f.heap.stackDiagnostics().frames,0);
});
// Port presentation change: the TranslationKit of the port shows the Snow Scene as "Snow".
test('a room shown under another name has its row disabled while it is open and asks for its travel scene by the shown name',original,async()=>{
 const f=await fixture('Snow Scene',{'Snow Scene':'Snow'}),row=()=>f.ui.menuItems(f.menu.field5c).find(r=>r.text==='Snow');
 assert.equal(f.ui.menuItems(f.menu.field5c).some(r=>r.text==='Snow Scene'),false,'the row carries the shown name');
 f.api.enable(f.menu);assert.equal(row().state,3,'the open room');assert.equal(states(f)['Family Room'],0);
 f.world.global66a820={field32a:ansi('Family Room')};f.api.enable(f.menu);assert.equal(row().state,0);assert.equal(states(f)['Family Room'],3);
 const looked=[];f.world.findNativeArea4ced30=(_m,p)=>{looked.push(text(p));return null;};
 f.api.select(f.menu,row().id);assert.deepEqual(looked,['SnowTrn']);assert.deepEqual(f.log.at(-1),['area',f.world.global66a810,'Snow']);
 assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('4046b0 Go To arms: fixed scenes, the row range, Exit and unknown commands',original,async()=>{
 const f=await fixture(),app=f.world.allocateNativePetConstruction(0x40),d=createNativeApplicationMenuCommand(f.world).dispatch;f.world.findNativeArea4ced30=()=>null;
 for(const [id,name] of [[11000,'Adoption Center'],[0x2afb,'Editor'],[0x2b04,'Family Room'],[0x2b5e,'Family Room']]){assert.equal(d(app,'main',id,0),1);assert.deepEqual(f.log.at(-1),['area',f.world.global66a810,name]);}
 for(const id of [0x2b0d,0x4e23]){assert.equal(d(app,'main',id,0),1);assert.deepEqual(f.log.at(-1),['post','main',0x10,0,0]);}
 assert.equal(d(app,'main',0x2afc,0),0);assert.equal(d(app,'main',0x4e24,0),0);
 assert.equal(f.heap.stackDiagnostics().frames,0);
 // The adjacent profile range has separate continuation and roster-index coverage.
 assert.equal(d(app,'main',29000,0),0);assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('Desktop is unavailable off desktop and queues native Fullscreen on a supported desktop',original,async()=>{
 const f=await fixture('Family Room'),row=()=>f.ui.menuItems(f.menu.field5c).find(r=>r.text==='Desktop');
 assert.equal(row().id,NATIVE_DESKTOP_COMMAND);assert.equal(NATIVE_DESKTOP_COMMAND,0x2b0b);
 for(const area of['Family Room','Adoption Center','Fullscreen']){f.world.global66a820={field32a:ansi(area)};f.api.enable(f.menu);assert.equal(row().state,3,area);}
 assert.equal(states(f)['Family Room'],0);assert.equal(states(f)['Adoption Center'],0);
 const app=f.world.allocateNativePetConstruction(0x40),before=f.log.length;
 assert.equal(createNativeApplicationMenuCommand(f.world).dispatch(app,'main',NATIVE_DESKTOP_COMMAND,0),1);assert.equal(f.log.length,before);
 f.world.desktopSceneAvailable=true;
 f.world.global66a820={field32a:ansi('Family Room')};f.api.enable(f.menu);assert.equal(row().state,0);
 assert.equal(createNativeApplicationMenuCommand(f.world).dispatch(app,'main',NATIVE_DESKTOP_COMMAND,0),1);
 assert.deepEqual(f.log.at(-1),['area',f.world.global66a810,'Fullscreen']);
 f.world.global66a820={field32a:ansi('Active Background')};f.api.enable(f.menu);assert.equal(row().state,3);
 assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('the Playpen row (11018) is a row of the menu, disabled in the Playpen, and queues the Playpen',original,async()=>{
 const f=await fixture('Family Room'),rows=f.ui.menuItems(f.menu.field5c),at=rows.findIndex(r=>r.text==='Playpen');
 assert.deepEqual([rows[at].id,rows[at+1].id,rows[at-1].type&0x800],[0x2b0a,NATIVE_DESKTOP_COMMAND,0x800],'between the separator after Custom Scenes and Desktop');
 assert.ok(rows[at].type&0x100,'owner-drawn with its icon, as the template rows');assert.equal(rows[at].state,0);
 f.world.global66a820={field32a:ansi('Playpen')};f.api.enable(f.menu);assert.equal(states(f).Playpen,3);assert.equal(states(f)['Family Room'],0);
 const app=f.world.allocateNativePetConstruction(0x40);assert.equal(createNativeApplicationMenuCommand(f.world).dispatch(app,'main',0x2b0a,0),1);
 assert.deepEqual(f.log.at(-1),['area',f.world.global66a810,'Playpen']);assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('406920 WM_MENUSELECT holds Shell +554 for owner-drawn rows and clears it when the menu closes',()=>{
 const shell={flag554:1},world={getShlGlobals:()=>shell,global6587ec:1,global6587ed:1,capture:{},getCapture(){return this.capture;},releaseCapture(){this.capture=null;}},e=createNativeWinMenuEvents(world);
 assert.equal(e.dispatch({},'main',0x11f,0x00800003,{menu:1}),1);assert.equal(world.global6587ec,1);
 assert.equal(e.dispatch({},'main',0x11f,0x01800003,{menu:1}),0);assert.equal(shell.flag554,1);assert.equal(world.capture,null);assert.equal(world.global6587ec,0);
 assert.equal(e.dispatch({},'main',0x11f,0xffff0000,0),0);assert.equal(shell.flag554,0);
 assert.throws(()=>e.dispatch({},'main',0x2b,0,0),/not recovered/);
});
