// Dialog 615, New Egg (11b0:38a6 to 38c5 in the timer handler, 11b8:0068 and the dialog procedure 11b8:011d): shown at
// the second update, once for each egg counted as new, last first, and only when the program has run before
// ("Num Times Run", profile integer 138). A page double and a made-up world; no game files, browser or server.
import test from 'node:test';
import assert from 'node:assert/strict';
import {bindOddballzCreatureProfiles,bindOddballzNewEggs} from '../../web/oddballz/app.js';
import {authoredPlaypenBundle,openAuthoredBundle} from './oddballz-authored-playpen-bundle.mjs';
import {loadOddballzPlaypen,loadOddballzHatching} from '../../web/oddballz/bundle.js';
import {createOddballzPlaypen} from '../../web/oddballz/playpen.js';
import {openOddballzStorage} from '../../web/oddballz/storage.js';
import {memoryOrigin} from './oddballz-origin-storage-model.mjs';
import {ODDBALLZ_DIALOG_PLANS} from '../../web/oddballz/classic-dialogs.js';
import {oddballzDialogTemplate} from '../../web/oddballz/dialog-templates.js';

function page(){
 const nodes=new Map();
 const element=id=>{
  const listeners=new Map(),node={id,textContent:'',open:false,shown:0,focused:0,
   addEventListener(type,listener){(listeners.get(type)??listeners.set(type,[]).get(type)).push(listener);},
   emit(type){for(const listener of listeners.get(type)??[])listener({type,target:node});},
   click(){node.emit('click');},focus(){node.focused++;},
   show(){node.open=true;node.shown++;},close(){if(!node.open)return;node.open=false;node.emit('close');}};
  return node;
 };
 for(const id of ['new-egg-dialog','new-egg-ok','new-egg-help','new-egg-breed'])nodes.set(id,element(id));
 return{nodes,doc:{getElementById:id=>nodes.get(id)??null}};
}
function world(runs,newEggs){
 const written=[],options=new Map(runs===undefined?[]:[[138,runs]]);
 const eggs=[{code:'HK',name:'Honker',tray:1,slot:1},{code:'WA',name:'Walret',tray:1,slot:7},{code:'GZ',tray:2,slot:1}];
 const w={updates:0,crate:{eggs,newEggCount:newEggs.length,newEggSlots:newEggs},
  scene:{eggs,creatures:new Map([['GZ',{name:'Grinnz'}]]),creatureProfiles:{toyOptions:options},
   writeToyOptions:async changes=>{written.push([...changes]);}}};
 return{w,written,options};
}
const settle=()=>new Promise(resolve=>setImmediate(resolve));

test('nothing happens before the second update, and the run count is written once at it',async()=>{
 const {doc,nodes}=page(),{w,written,options}=world(undefined,[]),dispatch=bindOddballzNewEggs(doc,w);
 assert.equal(dispatch(),false);w.updates=1;assert.equal(dispatch(),false);await settle();
 assert.deepEqual([written,nodes.get('new-egg-dialog').shown],[[],0]);
 w.updates=2;assert.equal(dispatch(),false);w.updates=3;assert.equal(dispatch(),false);await settle();
 assert.deepEqual(written,[[[138,1]]]);assert.equal(options.get(138),1);
});

test('on the first run no egg is announced, although every egg counts as new',async()=>{
 const {doc,nodes}=page(),{w,written}=world(0,[{tray:1,slot:0},{tray:1,slot:6}]),dispatch=bindOddballzNewEggs(doc,w);
 w.updates=2;assert.equal(dispatch(),false);await settle();
 assert.equal(nodes.get('new-egg-dialog').shown,0);assert.deepEqual(written,[[[138,1]]]);
});

test('on a later run each new egg is announced at the second update, the last one registered first',async()=>{
 const {doc,nodes}=page(),{w,written}=world(3,[{tray:1,slot:6},{tray:2,slot:0}]),dispatch=bindOddballzNewEggs(doc,w);
 const dialog=nodes.get('new-egg-dialog'),breed=nodes.get('new-egg-breed'),ok=nodes.get('new-egg-ok');
 w.updates=1;assert.equal(dispatch(),false);assert.equal(dialog.shown,0);
 w.updates=2;assert.equal(dispatch(),true);
 // The egg on tray 2 has no name of its own in the roster: its creature's name is shown.
 assert.deepEqual([dialog.shown,breed.textContent,ok.focused],[1,'Grinnz',1]);
 assert.equal(dispatch(),true,'the announcement is still open; the playpen runs on under it (oddballz-frame-buffer.test.mjs)');
 ok.click();
 assert.deepEqual([dialog.shown,dialog.open,breed.textContent],[2,true,'Walret']);
 // Help ends the dialog as OK does (the page's Help binder opens the manual).
 nodes.get('new-egg-help').click();
 assert.deepEqual([dialog.shown,dialog.open],[2,false]);
 w.updates=3;assert.equal(dispatch(),false);await settle();
 assert.deepEqual([dialog.shown,written],[2,[[[138,4]]]]);
});

test('a page without the dialog binds nothing and writes nothing',()=>{
 const {w,written}=world(3,[{tray:1,slot:0}]);
 assert.equal(bindOddballzNewEggs({getElementById:()=>null},w),null);assert.deepEqual(written,[]);
});

test('the run count is kept with the other program options',async()=>{
 const {indexedDB}=memoryOrigin(),storage=await openOddballzStorage({indexedDB});
 assert.equal((await storage.readCreatureProfiles()).toyOptions.get(138),undefined);
 await storage.writeToyOptions(new Map([[138,4]]));
 assert.equal((await storage.readCreatureProfiles()).toyOptions.get(138),4);
 storage.close();
});

test('a newly installed unvoiced egg is announced once on a returning compact visit',async()=>{
 const {indexedDB}=memoryOrigin(),openStorage=()=>openOddballzStorage({indexedDB});
 const saved=await openStorage();
 await saved.writeToyOptions(new Map([[138,1]]));
 await saved.writeCreatureProfile({newEggSlots:[{tray:1,slot:0}]});
 saved.close();
 const bundle=await openAuthoredBundle(authoredPlaypenBundle({secondEgg:true}));
 async function visit(first){
  const scene=await loadOddballzPlaypen(bundle);
  Object.assign(scene,await loadOddballzHatching(bundle,scene,1));
  const close=await bindOddballzCreatureProfiles(scene,{openStorage,onFailure:assert.fail});
  try{
   const game=createOddballzPlaypen(scene,{width:375,height:300}),{doc,nodes}=page();
   const show=bindOddballzNewEggs(doc,game.world);
   assert.equal(game.world.crate.trayVoicesAvailable,false);
   game.update();assert.equal(show(),false);
   game.update();assert.equal(show(),first);
   if(first){
    assert.equal(nodes.get('new-egg-breed').textContent,'Birch');
    nodes.get('new-egg-ok').click();assert.equal(show(),false);
   }
   await settle();
  }finally{close();}
 }
 await visit(true);await visit(false);
 const reopened=await openStorage();
 try{assert.equal((await reopened.readCreatureProfiles()).integers.get('1/1/137'),0);}finally{reopened.close();}
});

test('the plan gives every control of template 615 a page element',()=>{
 const plan=ODDBALLZ_DIALOG_PLANS.find(row=>row.id===615),template=oddballzDialogTemplate(615);
 assert.equal(plan.dialog,'new-egg-dialog');
 assert.deepEqual([template.title,template.controls.length],['New Egg',8]);
 template.controls.forEach((item,index)=>assert.ok(plan.at?.[index]??plan.controls?.[item.id],'control '+index));
});
