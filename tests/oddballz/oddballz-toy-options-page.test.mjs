import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {bindOddballzGeneralOptions,bindOddballzHelp,bindOddballzPlaypenPointer,bindOddballzToyOptions} from '../../web/oddballz/app.js';
import {createOddballzPointer,createOddballzShell,sampleOddballzShell} from '../../web/oddballz/input.js';
import {createOddballzSprite,createOddballzFilmstripPlayer,setOddballzSpriteRect} from '../../web/oddballz/egg.js';
import {bindOddballzToySettings} from '../../web/oddballz/toy-settings.js';
import {bindOddballzPopBoxTunes} from '../../web/oddballz/pop-box-tunes.js';
import {bindOddballzEggName} from '../../web/oddballz/egg-info-page.js';
import {tickOddballzRoboPogo} from '../../web/oddballz/robo-pogo.js';
import {createOddballzWorld} from '../../web/oddballz/world.js';
import {initializeOddballzStageContents} from '../../web/oddballz/stage-contents.js';
import {pointOddballzShelf} from '../../web/oddballz/shelf-contents.js';
import {createOddballzRandom} from '../../web/oddballz/raster.js';
import {readOddballzStageContentsFixture} from './oddballz-stage-contents-fixture.mjs';

const html=readFileSync(new URL('../../web/oddballz/index.html',import.meta.url),'utf8');
function secondaryDoubleTap(canvas,x,y){
 const touch=(type,id,clientX,time)=>canvas.dispatchEvent(Object.assign(
  Object.defineProperty(new Event(type,{cancelable:true}),'timeStamp',{value:time}),
  {pointerType:'touch',pointerId:id,clientX,clientY:y}));
 touch('pointerdown',1,x,1000);
 touch('pointerdown',2,x+20,1035);touch('pointerup',2,x+20,1070);
 touch('pointerdown',3,x+20,1105);touch('pointerup',3,x+20,1140);
 return ()=>touch('pointerup',1,x,1175);
}
function page(){
 const nodes=new Map(),fields=[];
 const element=()=>Object.assign(new EventTarget(),{children:[],append(...items){this.children.push(...items);},
  replaceChildren(){this.children=[];},click(){this.dispatchEvent(new Event('click'));},focus(){this.focused=true;},setAttribute(key,value){this[key]=value;}});
 const doc=Object.assign(element(),{getElementById:id=>nodes.get(id),createElement:element});
 for(const [,id] of html.matchAll(/ id="([^"]+)"/g))nodes.set(id,element());
 const button=nodes.get('oddballz-toys'),dialog=nodes.get('oddballz-toy-dialog'),form=element();
 button.hidden=true;dialog.show=()=>{dialog.open=true;};dialog.close=()=>{dialog.open=false;};
 dialog.querySelector=selector=>{assert.equal(selector,'form');return form;};
 const toyForm=/<dialog id="oddballz-toy-dialog"[^>]*>([\s\S]*?)<\/dialog>/.exec(html)[1];
 for(const [,id,body] of toyForm.matchAll(/<fieldset id="([^"]+)" hidden>([\s\S]*?)<\/fieldset>/g)){
  const inputs=[];
  for(const [tag] of body.matchAll(/<(?:input|select)\b[^>]+>/g)){
   const input=element(),type=tag.startsWith('<select')?'select-one':/type="([^"]+)"/.exec(tag)[1],option=/data-option="(\d+)"/.exec(tag)[1];
   Object.assign(input,{type,dataset:{option},validity:{valid:true}});
   Object.defineProperty(input,'valueAsNumber',{get:()=>Number(input.value)});
   inputs.push(input);fields.push(input);
  }
  nodes.get(id).querySelectorAll=selector=>{assert.equal(selector,'[data-option]');return inputs;};
 }
 const tunes=nodes.get('toy-tunes-dialog'),tuneForm=element(),list=nodes.get('toy-tunes-list');
 tunes.show=()=>{tunes.open=true;};tunes.close=()=>{tunes.open=false;};tunes.querySelector=()=>tuneForm;
 list.querySelectorAll=selector=>list.children.map(label=>label.children[0]).filter(input=>selector==='input'||input.checked);
 return {doc,nodes,dialog,button,form,fields,tunes,tuneForm,list};
}

test('Escape on the playpen leaves a modeless Toy Options preview active',()=>{
 const {doc,nodes,button,dialog,fields}=page(),canvas=nodes.get('oddballz-playpen');
 const world={roboPogo:{type:21},shell:createOddballzShell({width:800,height:600}),scene:{creatureProfiles:{}}};
 bindOddballzToySettings(world);bindOddballzToyOptions(doc,world);button.click();
 const follow=fields.find(field=>field.dataset.option==='108');
 follow.value='2';follow.dispatchEvent(new Event('change'));assert.equal(world.shell.roboPogoFollow,2);
 // The EventTarget fixture has no DOM ancestors. Deliver the bubbling key along its actual path.
 function escape(target,path){
  doc.activeElement=target;
  const key=Object.assign(new Event('keydown',{cancelable:true,bubbles:true}),{key:'Escape'});
  Object.defineProperty(key,'target',{value:target});
  for(const node of path)node.dispatchEvent(key);
  return key;
 }
 assert.equal(escape(canvas,[canvas,doc]).defaultPrevented,false);
 assert.equal(dialog.open,true);assert.equal(world.shell.roboPogoFollow,2);
 assert.equal(escape(follow,[follow,dialog,doc]).defaultPrevented,true);
 assert.equal(dialog.open,false);assert.equal(world.shell.roboPogoFollow,0);
});

test('Escape from first-return Name preserves the open Toy Options preview until its own dismissal',()=>{
 const {doc,nodes,button,dialog,fields}=page(),name=nodes.get('egg-name-dialog'),nameForm=new EventTarget();
 name.querySelector=()=>nameForm;name.show=()=>{name.open=true;};name.close=()=>{name.open=false;};
 // No Oddballz dialog is modal: the Name prompt is a window beside Toy Options, and each answers its own Escape.
 doc.querySelector=selector=>{assert.equal(selector,'dialog:modal');return null;};
 const world={roboPogo:{type:21},shell:createOddballzShell({width:800,height:600}),crate:{eggs:[{code:'HK',name:'Honker',tray:1,slot:1}]},
  scene:{creatureProfiles:{},writeEggInfo:assert.fail}};
 bindOddballzToySettings(world);bindOddballzToyOptions(doc,world);button.click();
 const follow=fields.find(field=>field.dataset.option==='108');
 follow.value='2';follow.dispatchEvent(new Event('change'));assert.equal(world.shell.roboPogoFollow,2);
 const dispatchName=bindOddballzEggName(doc,world,k=>k,assert.fail);
 Object.assign(world.shell,{field4:16,field20c:0,field20e:0});assert.equal(dispatchName(),true);
 const escape=()=>Object.assign(new Event('keydown',{cancelable:true}),{key:'Escape'});
 const first=escape();doc.dispatchEvent(first);
 assert.equal(first.defaultPrevented,false,'Toy Options takes Escape only from its own controls');
 name.dispatchEvent(new Event('cancel',{cancelable:true}));
 assert.equal(dispatchName(),false);assert.ok(dialog.open);assert.equal(world.shell.roboPogoFollow,2);
 const second=escape();dialog.dispatchEvent(second);assert.ok(second.defaultPrevented);
 assert.equal(dialog.open,false);assert.equal(world.shell.roboPogoFollow,0);
});

test('retrying Toy Options OK after a failed save restores Robo Pogo follow mode on the next visit',async()=>{
 const stored=new Map([[108,1]]),attempts=[];
 function visit(){
  const ui=page(),world={roboPogo:{type:21},shell:createOddballzShell({width:800,height:600}),
   scene:{creatureProfiles:{toyOptions:new Map(stored)},async writeToyOptions(changes){
    attempts.push([...changes]);
    if(attempts.length===1)return false;
    for(const [id,value] of changes)stored.set(id,value);
    return true;
   }}};
  bindOddballzToySettings(world);bindOddballzToyOptions(ui.doc,world);
  return {...ui,world,follow:ui.fields.find(input=>input.dataset.option==='108')};
 }
 const first=visit();
 first.button.click();assert.equal(first.follow.value,'1');
 first.follow.value='2';first.follow.dispatchEvent(new Event('change'));
 first.form.dispatchEvent(new Event('submit',{cancelable:true}));
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(stored.get(108),1);
 assert.equal(first.world.scene.creatureProfiles.toyOptions.get(108),1);
 if(!first.dialog.open)first.button.click();
 assert.equal(first.follow.value,'2');
 first.follow.value='0';first.follow.dispatchEvent(new Event('change'));
 assert.equal(first.world.shell.roboPogoFollow,0);
 first.nodes.get('toy-cancel').click();
 assert.equal(first.world.shell.roboPogoFollow,2);
 assert.deepEqual(attempts,[[[108,2]]],'Cancel only restores the preview');
 assert.equal(stored.get(108),1);
 first.button.click();assert.equal(first.follow.value,'2');
 first.form.dispatchEvent(new Event('submit',{cancelable:true}));
 await new Promise(resolve=>setImmediate(resolve));
 assert.deepEqual(attempts,[[[108,2]],[[108,2]]]);
 const reopened=visit();reopened.button.click();
 assert.equal(reopened.follow.value,'2');assert.equal(reopened.world.shell.roboPogoFollow,2);
});

test('overlapping Toy Options submissions keep the first committed mode when the second save fails',async()=>{
 const stored=new Map([[108,1]]),pending=[];
 const scene={creatureProfiles:{toyOptions:new Map(stored)},writeToyOptions(changes){
  return new Promise(resolve=>pending.push(ok=>{
   if(ok)for(const [id,value] of changes)stored.set(id,value);
   resolve(ok);
  }));
 }};
 const world={shell:createOddballzShell({width:800,height:600}),scene};
 bindOddballzToySettings(world);
 function submit(mode){
  const editor=world.openToyOptions();
  if(mode!==undefined)editor.preview(108,mode);
  return editor.accept();
 }
 const first=submit(2),second=submit(0);
 assert.equal(pending.length,2);
 pending[0](true);await first;
 pending[1](false);await second;
 assert.equal(stored.get(108),2);
 assert.equal(world.shell.roboPogoFollow,0);
 assert.equal(scene.creatureProfiles.toyOptions.get(108),2,'the profile reflects the last successful commit');
 const retry=submit();assert.equal(pending.length,3);
 pending[2](true);await retry;
 assert.equal(stored.get(108),0);
 assert.equal(scene.creatureProfiles.toyOptions.get(108),0);
});

test('Toy Options Enter commits the focused range or checkbox through the retail default OK',async()=>{
 for(const [type,option,value] of [['range','101',6],['checkbox','100',1]]){
  const {doc,button,form,dialog,fields}=page(),writes=[];
  const world={shell:createOddballzShell({width:800,height:600}),bigMetalBall:{},rayBullet:{},
   scene:{writeToyOptions:changes=>writes.push([...changes])}};
  bindOddballzToySettings(world);bindOddballzToyOptions(doc,world);button.click();
  const control=fields.find(field=>field.type===type&&field.dataset.option===option);
  if(type==='range')control.value=String(value);else control.checked=true;
  control.dispatchEvent(new Event('input'));form.requestSubmit=()=>form.dispatchEvent(new Event('submit',{cancelable:true}));
  const enter=()=>Object.assign(new Event('keydown',{cancelable:true}),{key:'Enter'});
  const blocked=enter();doc.querySelector=()=>({open:true});control.dispatchEvent(blocked);
  assert.equal(blocked.defaultPrevented,false);assert.ok(dialog.open);
  const accept=enter();doc.querySelector=()=>null;control.dispatchEvent(accept);
  await Promise.resolve();
  assert.equal(dialog.open,false);assert.ok(accept.defaultPrevented);
  assert.deepEqual(writes,[[[Number(option),value]]]);
 }
});

test('Toy Options preserves native Enter on focused Cancel, numeric edit and follow select',()=>{
 const {doc,button,form,dialog,fields,nodes}=page(),writes=[];
 const world={shell:createOddballzShell({width:800,height:600}),bigMetalBall:{},roboPogo:{},
  scene:{writeToyOptions:changes=>writes.push([...changes])}};
 bindOddballzToySettings(world);bindOddballzToyOptions(doc,world);button.click();
 form.requestSubmit=assert.fail;
 const numeric=fields.find(field=>field.type==='number'),follow=fields.find(field=>field.type==='select-one'&&field.dataset.option==='108');
 const cancel=nodes.get('toy-cancel'),initial=numeric.value;
 numeric.value='7';numeric.dispatchEvent(new Event('input'));
 for(const control of [numeric,follow,cancel]){
  control.focus();
  const event=Object.assign(new Event('keydown',{cancelable:true}),{key:'Enter'});
  control.dispatchEvent(event);assert.equal(event.defaultPrevented,false);assert.ok(dialog.open);
 }
 cancel.click();assert.equal(dialog.open,false);assert.deepEqual(writes,[]);
 button.click();assert.equal(numeric.value,initial);
});

test('Toy Options authored mnemonics preview both checkboxes, open Select Tunes and respect dialog ownership',()=>{
 const {doc,nodes,button,dialog,fields,tunes}=page();
 const world={shell:createOddballzShell({width:800,height:600}),rayBullet:{},magnet:{},jack:{},
  scene:{},openPopBoxTuneSelection:()=>({songs:[]})};
 bindOddballzToySettings(world);bindOddballzToyOptions(doc,world);
 const check=id=>fields.find(control=>control.dataset.option===id);
 // Supply the checkbox activation performed by a browser's HTMLInputElement.click().
 for(const input of [check('100'),check('105')])input.addEventListener('click',()=>{
  input.checked=!input.checked;input.dispatchEvent(new Event('input'));
 });
 function press(key,target=dialog,flags={}){
  const event=Object.assign(new Event('keydown',{cancelable:true}),{key,altKey:true,...flags});
  target.dispatchEvent(event);return event.defaultPrevented;
 }
 assert.equal(press('m'),false);button.click();
 assert.equal(press('o',doc),false);
 assert.equal(press('o',dialog,{ctrlKey:true}),false);
 assert.equal(press('m'),true);assert.equal(world.profileInts.get(100),1);
 assert.equal(press('M',dialog,{repeat:true}),true);assert.equal(world.profileInts.get(100),1);
 assert.equal(press('o'),true);assert.equal(world.shell.magnetOnlyWhenHeld,true);
 assert.equal(press('c'),true);assert.equal(tunes.open,true);
 assert.equal(press('o'),false);assert.equal(world.shell.magnetOnlyWhenHeld,true);
 nodes.get('toy-tunes-cancel').click();
 doc.querySelector=()=>({open:true});
 assert.equal(press('m'),false);assert.equal(world.profileInts.get(100),1);
 doc.querySelector=()=>null;
 nodes.get('toy-cancel').click();
 assert.equal(world.profileInts.get(100),0);assert.equal(world.shell.magnetOnlyWhenHeld,false);
 const limited=page(),onlyPogo={shell:createOddballzShell({width:800,height:600}),scene:{},roboPogo:{}};
 bindOddballzToySettings(onlyPogo);bindOddballzToyOptions(limited.doc,onlyPogo);limited.button.click();
 for(const key of ['m','o','c'])assert.equal(press(key,limited.dialog),false);
});

test('General Options accepts a retail Alt mnemonic (Alt+C, Close Grubz Hole) and commits its checkbox only on OK',()=>{
 const {doc,nodes}=page(),get=id=>nodes.get(id),form=new EventTarget(),dialog=get('odd-general-dialog');
 dialog.querySelector=()=>form;dialog.show=()=>{dialog.open=true;};dialog.close=()=>{dialog.open=false;};
 const grub=get('odd-general-grub'),writes=[];
 grub.accessKey=/id="odd-general-grub" accesskey="([^"]+)"/.exec(html)[1];
 grub.addEventListener('click',()=>{grub.checked=!grub.checked;});
 const world={foodOwners:[],shell:{field436:1},scene:{writeToyOptions:rows=>writes.push([...rows])}};
 bindOddballzGeneralOptions(doc,world);
 const press=(key,flags={})=>{
  const event=Object.assign(new Event('keydown',{cancelable:true}),{key,altKey:true,...flags});
  form.dispatchEvent(event);return event.defaultPrevented;
 };
 assert.equal(press('c'),false);get('oddballz-general').click();
 assert.equal(press('p'),false);assert.equal(press('c',{ctrlKey:true}),false);
 assert.equal(press('C'),true);assert.equal(grub.checked,false);assert.equal(world.shell.field436,1);
 assert.equal(press('c',{repeat:true}),true);assert.equal(grub.checked,false);
 get('odd-general-cancel').click();assert.deepEqual(writes,[]);
 get('oddballz-general').click();assert.equal(grub.checked,true);press('c');
 form.dispatchEvent(new Event('submit',{cancelable:true}));
 assert.equal(world.shell.field436,0);assert.deepEqual(writes,[[[47,0]]]);
 // Play Sound Effects is no longer a box of this dialog (nor of any: Sound Options' levels and Mute say it): its letter does nothing here.
 assert.doesNotMatch(html,/odd-general-sound/);get('oddballz-general').click();assert.equal(press('e'),false);
});

test('General Options Enter on a check box commits the preference',()=>{
 const {doc,nodes}=page(),get=id=>nodes.get(id),form=new EventTarget(),dialog=get('odd-general-dialog');
 dialog.querySelector=()=>form;dialog.show=()=>{dialog.open=true;};dialog.close=()=>{dialog.open=false;};
 form.requestSubmit=()=>form.dispatchEvent(new Event('submit',{cancelable:true}));
 const writes=[],world={foodOwners:[],shell:{field436:1},scene:{writeToyOptions:rows=>writes.push([...rows])}};
 bindOddballzGeneralOptions(doc,world);get('oddballz-general').click();
 const grub=get('odd-general-grub');grub.checked=false;grub.dispatchEvent(new Event('input'));
 // EventTarget has no parent chain. Deliver the focused checkbox event to its form.
 const enter=Object.assign(new Event('keydown',{cancelable:true}),{key:'Enter'});
 Object.defineProperty(enter,'target',{value:grub});form.dispatchEvent(enter);
 assert.equal(dialog.open,false);assert.ok(enter.defaultPrevented);
 assert.deepEqual(writes,[[[47,0]]]);assert.equal(world.shell.field436,0);
});

test('Select Tunes Enter on a song saves the checked filenames and returns to Toy Options',async()=>{
 const {doc,nodes,button,dialog,tunes,tuneForm,list}=page(),writes=[];
 const world={shell:createOddballzShell({width:800,height:600}),jack:{},scene:{},openPopBoxTuneSelection:()=>({
  songs:[{filename:'First.wav',selected:true},{filename:'Second.wav',selected:true}],accept:files=>writes.push(files)})};
 tuneForm.requestSubmit=()=>tuneForm.dispatchEvent(new Event('submit',{cancelable:true}));
 bindOddballzToySettings(world);bindOddballzToyOptions(doc,world);button.click();nodes.get('toy-choose-tunes').click();
 const song=list.children[0].children[0];song.checked=false;
 const enter=Object.assign(new Event('keydown',{cancelable:true}),{key:'Enter'});song.dispatchEvent(enter);
 await Promise.resolve();
 assert.deepEqual(writes,[['Second.wav']]);assert.ok(enter.defaultPrevented);assert.equal(tunes.open,false);assert.ok(dialog.open);
});

test('Select Tunes arrow keys move between songs and stop at the list boundaries',async()=>{
 const {doc,nodes,button,tuneForm,tunes,list}=page(),writes=[],previews=[];
 const world={shell:createOddballzShell({width:800,height:600}),jack:{},scene:{},openPopBoxTuneSelection:()=>({
  songs:['First.wav','Middle.wav','Last.wav'].map((filename,i)=>({filename,selected:i!==1})),
  preview:file=>previews.push(file),accept:files=>writes.push(files)})};
 tuneForm.requestSubmit=()=>tuneForm.dispatchEvent(new Event('submit',{cancelable:true}));
 bindOddballzToySettings(world);bindOddballzToyOptions(doc,world);button.click();nodes.get('toy-choose-tunes').click();
 const songs=list.querySelectorAll('input');let focus;
 for(const song of songs)song.focus=()=>{focus=song;};
 songs[0].focus();
 const key=(key,extra={})=>!focus.dispatchEvent(Object.assign(new Event('keydown',{cancelable:true}),{key,...extra}));
 assert.ok(key('ArrowUp'));assert.equal(focus,songs[0]);
 assert.ok(key('ArrowDown'));assert.equal(focus,songs[1]);
 assert.equal(key('ArrowDown',{shiftKey:true}),false);assert.equal(focus,songs[1]);
 assert.ok(key('ArrowDown'));assert.ok(key('ArrowDown'));assert.equal(focus,songs[2]);
 assert.ok(key('Home'));assert.equal(focus,songs[0]);
 assert.equal(key('End',{ctrlKey:true}),false);assert.equal(focus,songs[0]);
 assert.ok(key('End'));assert.equal(focus,songs[2]);
 assert.ok(key('ArrowUp'));assert.equal(focus,songs[1]);
 assert.deepEqual(songs.map(song=>song.checked),[true,false,true]);
 assert.equal(key(' '),false); // Browser checkbox default remains available.
 list.children[1].dispatchEvent(new Event('dblclick'));assert.deepEqual(previews,['Middle.wav']);
 assert.ok(key('Enter'));await Promise.resolve();
 assert.deepEqual(writes,[['First.wav','Last.wav']]);assert.equal(tunes.open,false);
 assert.ok(nodes.get('toy-choose-tunes').focused);
});

test('public Toy Options stays hidden without live owners and omits an unavailable Transformer',()=>{
 const {doc,nodes,button}=page(),world={openToyOptions:()=>assert.fail('dialog opened during binding')};
 bindOddballzToyOptions(doc,world);assert.equal(button.hidden,true);
 world.bigMetalBall={};world.magnet={};world.atomicBall={};bindOddballzToyOptions(doc,world);
 assert.equal(button.hidden,false);assert.equal(nodes.get('toy-transformer').disabled,true);
 assert.equal(nodes.get('toy-transformer').hidden,true);assert.equal(nodes.get('toy-gravitron').hidden,false);
 assert.equal(nodes.get('toy-atomic').hidden,true);assert.equal(nodes.get('toy-atomic').disabled,true);
 assert.equal(nodes.get('toy-popbox').hidden,true);
 assert.equal(nodes.get('toy-robo-pogo').hidden,true);
 assert.equal(nodes.get('toy-robo-pogo').disabled,true);
});

test('right double-click on the retail Shelf toy area opens Toy Options only for an unclaimed pointer inside its published bounds',
 {skip:!existsSync(new URL('../../resources/oddballz/common/retail/lnz/LOLP.lnz',import.meta.url))},()=>{
 const {doc,dialog,nodes}=page(),stage={width:640,height:480},pointer=createOddballzPointer();
 const fixture=readOddballzStageContentsFixture(),world=createOddballzWorld({shelf:fixture.strip,eggs:[]},stage,createOddballzRandom(1));
 initializeOddballzStageContents(world,fixture.resources,fixture.platform);
 const {toyBounds:{left,right,top,bottom},slots}=world.publishShelfContents();
 const canvas=Object.assign(new EventTarget(),{dataset:{},getBoundingClientRect:()=>({left:0,top:0,...stage})});
 bindOddballzPlaypenPointer({canvas,doc,playpen:{pointer,world}});
 const dispatch=bindOddballzToyOptions(doc,world);
 const tick=()=>{sampleOddballzShell(world.shell,pointer);pointOddballzShelf(world);dispatch();};
 function mouse(button,detail,x,y,down=true){
  (down?canvas:doc).dispatchEvent(Object.assign(new Event(down?'mousedown':'mouseup',{cancelable:true}),{button,detail,clientX:x,clientY:y}));
  tick();
 }
 function double(x,y){mouse(2,2,x,y);mouse(2,2,x,y,false);}
 mouse(2,1,left,top);mouse(2,1,left,top,false);assert.equal(!!dialog.open,false);
 for(const [x,y] of [[left-1,top],[right+1,bottom],[left,top-1],[right,bottom+1]]){
  double(x,y);assert.equal(!!dialog.open,false);
 }
 mouse(0,1,world.shelf.rect.left+3,world.shelf.rect.top+2);assert.equal(world.shelf.held,1);
 double(left,top);assert.equal(!!dialog.open,false);mouse(0,1,left,top,false);
 for(const [x,y] of [[left,top],[right,bottom]]){
  double(x,y);assert.equal(dialog.open,true);assert.equal(world.shell.field4,0);
  nodes.get('toy-cancel').click();tick();assert.equal(dialog.open,false);
 }
 const ball=slots[1],lift=secondaryDoubleTap(canvas,(ball.left+ball.right)>>1,(ball.top+ball.bottom)>>1);
 tick();assert.equal(dialog.open,true);assert.equal(world.held,0);
 lift();nodes.get('toy-cancel').click();tick();assert.equal(dialog.open,false);
});

test('right double-click on a loose Robo Pogo opens Toy Options once and keeps a live draft',()=>{
 const {doc,dialog,fields,nodes}=page(),stage={width:320,height:240},pointer=createOddballzPointer();
 const pogo=createOddballzSprite(21),shell=createOddballzShell(stage),world={stage,shell,scene:{},roboPogo:pogo};
 Object.assign(pogo,{field7f73:0,field7f87:100,player:createOddballzFilmstripPlayer({frames:[]})});
 setOddballzSpriteRect(pogo,{left:40,top:40,right:60,bottom:60},stage);
 bindOddballzToySettings(world);
 let shows=0;dialog.show=()=>{shows++;dialog.open=true;};
 const dispatch=bindOddballzToyOptions(doc,world);
 const canvas=Object.assign(new EventTarget(),{dataset:{},getBoundingClientRect:()=>({left:0,top:0,...stage})});
 bindOddballzPlaypenPointer({canvas,doc,playpen:{world,pointer}});
 const press=(target,type,x,detail)=>target.dispatchEvent(Object.assign(new Event(type,{cancelable:true}),{clientX:x,clientY:50,button:2,detail}));
 const tick=()=>{sampleOddballzShell(shell,pointer);tickOddballzRoboPogo(pogo,world);dispatch();};
 press(canvas,'mousedown',50,1);tick();press(doc,'mouseup',50,1);tick();
 assert.equal(shows,0);
 press(canvas,'mousedown',10,2);tick();assert.equal(shows,0);
 press(doc,'mouseup',10,2);tick();
 press(canvas,'mousedown',50,2);tick();assert.equal(shows,1);assert.equal(shell.field4,0);
 const follow=fields.find(input=>input.dataset.option==='108');
 follow.value='2';follow.dispatchEvent(new Event('change'));
 press(doc,'mouseup',50,2);tick();press(canvas,'mousedown',50,2);tick();
 assert.deepEqual([shows,follow.value,shell.roboPogoFollow,shell.field4],[1,'2',2,0]);
 nodes.get('toy-cancel').click();tick();assert.equal(dialog.open,false);assert.equal(shell.roboPogoFollow,0);
 const lift=secondaryDoubleTap(canvas,50,50);tick();
 assert.equal(shows,2);assert.equal(dialog.open,true);assert.equal(shell.field4,0);
 lift();tick();assert.equal(shows,2);
});

test('Robo Pogo Follow previews the retail cursor, Oddballz and nobody choices on the active toy',()=>{
 const {doc,nodes,button,fields}=page(),changes=[];
 let current=0;
 const world={roboPogo:{type:21},openToyOptions(){return {read:()=>current,preview(id,mode){current=mode;changes.push([id,mode]);}};}};
 bindOddballzToyOptions(doc,world);button.click();
 assert.equal(nodes.get('toy-robo-pogo').hidden,false);
 const follow=fields.find(field=>field.dataset.option==='108');
 assert.equal(follow.value,'0');
 const options=/<select id="toy-follow"[^>]*>([\s\S]*?)<\/select>/.exec(html)[1];
 assert.deepEqual([...options.matchAll(/<option value="(\d+)"[^>]*>([^<]+)/g)].map(([,id,label])=>[id,label]),
  [['0','Cursor'],['1','Oddballz'],['2','Nobody']]);
 for(const mode of ['1','2','0']){
  follow.value=mode;follow.dispatchEvent(new Event('change'));assert.equal(follow.value,mode);
 }
 assert.deepEqual(changes,[[108,1],[108,2],[108,0]]);
});

test('Pop Box song length previews on change and Select Tunes keeps cancel, playback and empty confirmation independent',async()=>{
 const {doc,nodes,button,dialog,tunes,tuneForm,list,fields}=page(),calls=[],commits=[];
 const one='\\songs\\JB_TUNE1.WAV',two='\\songs\\JB_TUNE2.WAV';
 // The question is asked in the dialog: the page's own question box would stop the page, playpen included.
 doc.defaultView={confirm(){assert.fail('no page-stopping question box');}};
 const world={jack:{},openToyOptions(){return{read:()=>1,preview:(id,n)=>calls.push([id,n]),cancel:()=>calls.push('parent cancel')};},
  openPopBoxTuneSelection(){return {songs:[{filename:one,selected:true},{filename:two,selected:false}],
   preview:f=>calls.push(f),accept:values=>commits.push(values)};}};
 bindOddballzToyOptions(doc,world);button.click();assert.equal(nodes.get('toy-popbox').hidden,false);
 const length=fields.find(input=>input.dataset.option==='107');assert.equal(length.value,'1');
 length.value='3';length.dispatchEvent(new Event('change'));assert.deepEqual(calls,[[107,3]]);
 const choose=nodes.get('toy-choose-tunes');
 choose.click();assert.deepEqual(list.children.map(label=>label.children[1]),['JB_TUNE1.WAV','JB_TUNE2.WAV']);
 list.children[1].dispatchEvent(new Event('dblclick'));assert.equal(calls.at(-1),two);
 nodes.get('toy-tunes-all').click();assert.deepEqual(list.querySelectorAll('input:checked').map(o=>o.value),[one,two]);
 doc.dispatchEvent(Object.assign(new Event('keydown'),{key:'Escape'}));
 tunes.dispatchEvent(new Event('cancel',{cancelable:true}));
 assert.deepEqual(commits,[]);assert.equal(dialog.open,true);assert.equal(choose.focused,true);
 choose.click();assert.deepEqual(list.querySelectorAll('input:checked').map(o=>o.value),[one]);
 nodes.get('toy-tunes-clear').click();const submit=()=>tuneForm.dispatchEvent(new Event('submit',{cancelable:true}));
 submit();assert.equal(tunes.open,true);assert.deepEqual(commits,[]);
 assert.match(nodes.get('toy-tunes-error').textContent,/don't want the Pop Box/);
 submit();submit();await Promise.resolve();assert.equal(tunes.open,false);assert.deepEqual(commits,[[]]);
});

test('Select Tunes retains its edited selection across repeated Help, failed loading and retry',async()=>{
 const {doc,nodes,button,tunes,list}=page(),loads=[],writes=[];
 const world={jack:{},openToyOptions:()=>({read:()=>1}),openPopBoxTuneSelection:()=>({
  songs:[{filename:'one.wav',selected:true}],accept:values=>writes.push(values)})};
 bindOddballzToyOptions(doc,world);button.click();nodes.get('toy-choose-tunes').click();nodes.get('toy-tunes-clear').click();
 const trigger=nodes.get('toy-tunes-help'),help=nodes.get('oddballz-help-dialog'),close=nodes.get('oddballz-help-close');
 const topic=nodes.get('oddballz-help-topic'),status=nodes.get('oddballz-help-status');
 for(const node of [trigger,close,topic])node.focus=()=>{doc.activeElement=node;};
 help.show=()=>{assert.ok(tunes.open);help.open=true;};
 help.close=()=>{help.open=false;help.dispatchEvent(new Event('close'));};
 bindOddballzHelp(doc,key=>key,()=>{const request=Promise.withResolvers();loads.push(request);return request.promise;});
 trigger.click();trigger.click();assert.equal(loads.length,1);
 loads[0].reject(Error('offline'));await Promise.resolve();
 assert.equal(status.textContent,'oddballz.help.failed');assert.equal(doc.activeElement,close);
 close.click();assert.equal(doc.activeElement,trigger);trigger.click();
 loads[1].resolve([{title:'Contents',paragraphs:['Welcome']}]);await Promise.resolve();
 assert.equal(doc.activeElement,topic);assert.equal(topic.selectedIndex,0);close.click();
 assert.equal(doc.activeElement,trigger);assert.ok(tunes.open);assert.deepEqual(list.querySelectorAll('input:checked'),[]);assert.deepEqual(writes,[]);
});

test('Select Tunes imports a WAV into the draft selection and keeps prior edits after an import error',async()=>{
 const {doc,nodes,button,tuneForm,list}=page(),songs=[{filename:'one.wav',selected:true}],commits=[];
 const world={jack:{},openToyOptions:()=>({read:()=>1}),openPopBoxTuneSelection:()=>({songs,
  async addSong(file){if(file.name==='bad.wav')throw Error('Invalid WAV');songs.push({filename:file.name});return file.name;},
  accept:values=>commits.push(values)})};
 bindOddballzToyOptions(doc,world);button.click();nodes.get('toy-choose-tunes').click();nodes.get('toy-tunes-clear').click();
 const file=nodes.get('toy-tunes-file'),ok=nodes.get('toy-tunes-ok');
 async function pick(name){file.files=[{name}];file.dispatchEvent(new Event('change'));assert.equal(ok.disabled,true);await Promise.resolve();}
 await pick('bad.wav');assert.equal(nodes.get('toy-tunes-error').textContent,'Invalid WAV');assert.equal(ok.disabled,false);
 assert.equal(nodes.get('toy-tunes-all').disabled,false);
 assert.equal(list.querySelectorAll('input')[0].disabled,false);
 await pick('two.wav');assert.equal(nodes.get('toy-tunes-error').textContent,'');
 assert.deepEqual(list.querySelectorAll('input:checked').map(input=>input.value),['two.wav']);assert.deepEqual(commits,[]);
 tuneForm.dispatchEvent(new Event('submit',{cancelable:true}));await Promise.resolve();assert.deepEqual(commits,[['two.wav']]);
});

test('Pop Box finishes Add Song before Cancel can reopen a stale song inventory',async()=>{
 const {doc,nodes,button,tunes,list}=page(),songs=[{filename:'one.wav',selected:true}];
 let finish,opens=0;const previews=[];
 function openPopBoxTuneSelection(){
  opens++;
  return {get songs(){return songs.slice();},preview:name=>previews.push(name),addSong(file){
   return new Promise(resolve=>{
    finish=()=>{songs.push({filename:file.name,selected:true});resolve(file.name);};
   });
  }};
 }
 const world={jack:{},openToyOptions:()=>({read:()=>1}),openPopBoxTuneSelection};
 bindOddballzToyOptions(doc,world);button.click();
 const choose=nodes.get('toy-choose-tunes'),cancel=nodes.get('toy-tunes-cancel'),file=nodes.get('toy-tunes-file');
 choose.click();nodes.get('toy-tunes-clear').click();
 file.files=[{name:'two.wav'}];file.dispatchEvent(new Event('change'));
 const row=list.children[0],checkbox=list.querySelectorAll('input')[0];
 assert.ok(checkbox.disabled&&nodes.get('toy-tunes-all').disabled&&nodes.get('toy-tunes-clear').disabled);
 row.dispatchEvent(new Event('dblclick'));
 assert.deepEqual(previews,[]);
 cancel.click();tunes.dispatchEvent(new Event('cancel',{cancelable:true}));choose.click();
 assert.equal(opens,1,'the in-flight copy still owns the song chooser');
 finish();await Promise.resolve();
 assert.equal(nodes.get('toy-tunes-all').disabled,false);
 list.children[1].dispatchEvent(new Event('dblclick'));assert.deepEqual(previews,['two.wav']);
 assert.deepEqual(list.querySelectorAll('input:checked').map(input=>input.value),['two.wav']);
 cancel.click();assert.equal(tunes.open,false);
 choose.click();assert.equal(opens,2);
 assert.deepEqual(list.querySelectorAll('input:checked').map(input=>input.value),['one.wav','two.wav']);
});

test('a pending Pop Box save locks the displayed draft and a failed write can be edited and retried',async()=>{
 const {doc,nodes,button,tunes,tuneForm,list}=page(),writes=[];
 const world={jack:{},shell:{},openToyOptions:()=>({read:()=>1}),scene:{popBoxTunes:['one.wav','two.wav'],
  writePopBoxSelection:(excluded,changed)=>new Promise((resolve,reject)=>writes.push({excluded,changed,resolve,reject}))}};
 bindOddballzPopBoxTunes(world);bindOddballzToyOptions(doc,world);button.click();
 const choose=nodes.get('toy-choose-tunes'),all=nodes.get('toy-tunes-all'),clear=nodes.get('toy-tunes-clear');
 choose.click();
 const [one,two]=list.querySelectorAll('input'),submit=()=>tuneForm.dispatchEvent(new Event('submit',{cancelable:true}));
 one.checked=false;submit();
 assert.deepEqual([one,two,all,clear].map(control=>control.disabled),[true,true,true,true]);
 submit();assert.equal(writes.length,1);
 writes[0].reject(Error('storage full'));await new Promise(resolve=>setImmediate(resolve));
 assert.equal(tunes.open,true);assert.equal(nodes.get('toy-tunes-error').textContent,'storage full');
 assert.deepEqual([one,two,all,clear].map(control=>control.disabled),[false,false,false,false]);
 assert.deepEqual([one.checked,two.checked],[false,true]);
 assert.deepEqual(world.shell.popBoxTunes.map(row=>row.selected),[true,true]);
 one.checked=true;two.checked=false;submit();
 assert.deepEqual(writes.map(({changed})=>changed),[['ONE.WAV'],['TWO.WAV']]);
 writes[1].resolve();await new Promise(resolve=>setImmediate(resolve));
 assert.equal(tunes.open,false);choose.click();
 assert.deepEqual(list.querySelectorAll('input:checked').map(input=>input.value),['one.wav']);
 assert.equal(clear.disabled,false);
});

test('public Toy Options previews both numeric controls and checkboxes, restores defaults, cancels and accepts',()=>{
 const {doc,nodes,dialog,button,form,fields}=page(),calls=[],stock=[0,4,350,2,4,0,2];
 const world={rayBullet:{},magnet:{},bigMetalBall:{},atomicBall:{},quark:{},openToyOptions(){
  calls.push('open');let values=stock.slice();
  return {read:id=>values[id-100],preview(id,value){values[id-100]=value;calls.push([id,value]);},
   defaults(){values=stock.slice();calls.push('defaults');},cancel(){calls.push('cancel');},accept(){calls.push('accept');}};
 }};
 bindOddballzToyOptions(doc,world);
 const click=node=>node.dispatchEvent(new Event('click'));
 click(button);click(button);assert.equal(dialog.open,true);assert.deepEqual(calls,['open']);
 assert.deepEqual(fields.map(field=>field.dataset.option),['100','101','101','102','102','103','103','104','104','105','106','106','107','108']);
 const [permanent,number,range]=fields;
 range.value='7';range.dispatchEvent(new Event('input'));assert.equal(number.value,'7');
 number.value='2';number.dispatchEvent(new Event('input'));assert.equal(range.value,'2');
 const held=fields.find(input=>input.dataset.option==='105'),[valence,slider]=fields.filter(input=>input.dataset.option==='106');
 for(const check of [permanent,held]){check.checked=true;check.dispatchEvent(new Event('input'));}
 assert.equal(nodes.get('toy-atomic').hidden,false);assert.equal(valence.value,'2');
 slider.value='7';slider.dispatchEvent(new Event('input'));assert.equal(valence.value,'7');
 click(nodes.get('toy-defaults'));
 assert.deepEqual([number.value,range.value,permanent.checked,held.checked,valence.value,slider.value],['4','4',false,false,'2','2']);
 dialog.dispatchEvent(Object.assign(new Event('keydown'),{key:'Escape'}));assert.equal(dialog.open,false);
 assert.equal(button.focused,true);click(button);click(nodes.get('toy-cancel'));click(button);
 const submit=new Event('submit',{cancelable:true});form.dispatchEvent(submit);
 assert.equal(submit.defaultPrevented,true);assert.equal(button['aria-expanded'],'false');
 assert.deepEqual(calls,['open',[101,7],[101,2],[100,1],[105,1],[106,7],'defaults','cancel','open','cancel','open','accept']);
});
