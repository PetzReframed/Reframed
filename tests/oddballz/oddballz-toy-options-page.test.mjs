import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {bindOddballzGeneralOptions,bindOddballzPlaypenPointer,bindOddballzToyOptions} from '../../web/oddballz/app.js';
import {createOddballzPointer,createOddballzShell,sampleOddballzShell} from '../../web/oddballz/input.js';
import {createOddballzSprite,createOddballzFilmstripPlayer,setOddballzSpriteRect} from '../../web/oddballz/egg.js';
import {bindOddballzToySettings} from '../../web/oddballz/toy-settings.js';
import {bindOddballzPopBoxTunes} from '../../web/oddballz/pop-box-tunes.js';
import {bindOddballzPopBoxJukebox} from '../../web/oddballz/pop-box-jukebox.js';
import * as sharedJukebox from '../../web/shared/browser-music-box-jukebox.js';
import * as sharedJukeboxController from '../../web/shared/browser-music-box-controller.js';
import * as petzJukebox from '../../web/petz/browser-music-box-jukebox.js';
import * as petzJukeboxController from '../../web/petz/browser-music-box-controller.js';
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
 return {doc,nodes,dialog,button,form,fields};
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

test('Toy Options authored mnemonics preview both checkboxes and respect dialog ownership; Choose Tunes is no longer its control',()=>{
 const {doc,nodes,button,dialog,fields}=page();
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
 assert.equal(press('c'),false,'Alt+C was Choose Tunes: the tunes are chosen in the Pop Box panel now');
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

test('public Toy Options stays hidden without live owners and omits an unavailable Transformer',()=>{
 const {doc,nodes,button}=page(),world={openToyOptions:()=>assert.fail('dialog opened during binding')};
 bindOddballzToyOptions(doc,world);assert.equal(button.hidden,true);
 world.bigMetalBall={};world.magnet={};world.atomicBall={};bindOddballzToyOptions(doc,world);
 assert.equal(button.hidden,false);assert.equal(nodes.get('toy-transformer').disabled,true);
 assert.equal(nodes.get('toy-transformer').hidden,true);assert.equal(nodes.get('toy-gravitron').hidden,false);
 assert.equal(nodes.get('toy-atomic').hidden,true);assert.equal(nodes.get('toy-atomic').disabled,true);
 assert.equal(nodes.get('toy-popbox'),undefined,'the Pop Box group is not in Toy Options');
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
 assert.deepEqual(fields.map(field=>field.dataset.option),['100','101','101','102','102','103','103','104','104','105','106','106','108']);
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

// The Pop Box's panel: Petz 5's Music Box window (web/shared), opened by a click on the box. The page is the
// recording stand-in tests/petz/browser-music-box-jukebox.test.mjs uses for the same window; the box is a plain
// object with the words pop-box.js reads and a sound owner that records. The tunes are the box's real list
// (pop-box-tunes.js bindOddballzPopBoxTunes) over a saved selection that records its writes.
function panelPage(){
 const timers=new Map();let serial=0;const doc={activeElement:null,adoptedStyleSheets:[],ids:new Map(),getElementById:id=>doc.ids.get(id)??null,
  defaultView:{setTimeout:fn=>{timers.set(++serial,fn);return serial;},clearTimeout:id=>timers.delete(id),CSSStyleSheet:class{replaceSync(text){this.text=text;}}}};
 doc.createElement=tag=>({tag,ownerDocument:doc,style:{},dataset:{},attributes:{},children:[],listeners:new Map(),disabled:false,checked:false,hidden:false,tabIndex:0,select(){},value:'',textContent:'',parentElement:null,clicks:0,
  setAttribute(k,v){this.attributes[k]=v;},getAttribute(k){return this.attributes[k];},append(...items){for(const item of items)this.appendChild(item);},replaceChildren(...items){this.children=[];this.append(...items);},
  appendChild(child){child.parentElement=this;this.children.push(child);return child;},remove(){if(this.parentElement)this.parentElement.children=this.parentElement.children.filter(c=>c!==this);this.parentElement=null;},
  get firstChild(){return this.children[0]??null;},insertBefore(child,before){child.parentElement=this;const at=this.children.indexOf(before);this.children.splice(at<0?this.children.length:at,0,child);return child;},
  get isConnected(){return this===doc.root||Boolean(this.parentElement?.isConnected);},addEventListener(type,fn){if(!this.listeners.has(type))this.listeners.set(type,[]);this.listeners.get(type).push(fn);},
  fire(type,event={}){event.preventDefault??=()=>{event.prevented=true;};event.stopPropagation??=()=>{event.stopped=true;};for(const fn of this.listeners.get(type)??[])fn(event);return event;},
  click(){this.clicks++;},focus(){doc.activeElement=this;},querySelectorAll(selector){const tags=selector.split(','),out=[];const visit=n=>{for(const c of n.children){if(tags.includes(c.tag))out.push(c);visit(c);}};visit(this);return out;}});
 doc.root=doc.createElement('main');const playpen=doc.createElement('div');doc.root.append(playpen);doc.ids.set('oddballz-window',playpen);
 const walk=test=>{const out=[];const visit=n=>{for(const c of n.children){if(test(c))out.push(c);visit(c);}};visit(doc.root);return out;};
 const own=name=>walk(n=>n.dataset.popBox===name);
 return{doc,timers,walk,panel:()=>doc.root.children.find(n=>'jukebox'in n.dataset),rows:()=>walk(n=>n.attributes.role==='option'),list:()=>walk(n=>n.attributes.role==='listbox')[0],
  controls:()=>walk(n=>n.tag==='button'&&n.dataset.jukeboxControl),status:()=>walk(n=>n.attributes.role==='status')[0].textContent,
  // The window's own error line (a refused command) and the game's message line (ticks and Add Song).
  alert:()=>walk(n=>n.attributes.role==='alert'&&n.dataset.popBox!=='note')[0].textContent,note:()=>own('note')[0].textContent,
  volume:()=>walk(n=>n.tag==='input'&&n.type==='range')[0],ticks:()=>own('tick'),add:()=>own('add')[0],file:()=>own('file')[0],
  // The window asks the box again (its quarter-second poll).
  poll:()=>[...timers.values()].at(-1)()};
}
const SONG=name=>'\\songs\\'+name+'.wav';
function panelWorld({excluded=['Second']}={}){
 const events=[],admitted=[],stops=[],written=[],previews=[],saves=[];
 const jack={holder:null,held:0,heldRight:0,field7fc7:0,field7fc9:0,field7fcb:0,field7fd1:0,field7fd3:0,field7fd5:0,
  sound:{requestDefaults:{field3c:0,field40:0,field44:0},stop:()=>stops.push('stop'),clear(){},admit:request=>admitted.push(request.filename)}};
 const cat={sound:{stop:()=>stops.push('creature')}};
 const world={jack,cat,retail:true,brain:{},random:{next:()=>50},event:id=>events.push(id),shell:{popBoxSongLength:1},
  shelfSound:{registerPopBoxTune(){},previewPopBoxTune:(filename,owner)=>previews.push([filename,owner])},
  // The saved selection: the names left out, as Select Tunes kept them (upper case), and each write of it.
  scene:{popBoxTunes:['First','Second','Third'].map(SONG),creatureProfiles:{excludedPopBoxTunes:excluded.map(name=>SONG(name).toUpperCase())},
   writePopBoxSelection:(left,changed)=>new Promise((resolve,reject)=>saves.push({left,changed,resolve,reject}))}};
 bindOddballzPopBoxTunes(world);
 world.writeToyOption=(id,value)=>{written.push([id,value]);world.shell.popBoxSongLength=value;};
 return{world,jack,cat,events,admitted,stops,written,previews,saves};
}
const settled=()=>new Promise(resolve=>setImmediate(resolve));
const english=JSON.parse(readFileSync(new URL('../../web/content/ui-en.json',import.meta.url),'utf8'));
const named=(key,values={})=>(english[key]??key).replace(/\{(\w+)\}/g,(whole,name)=>values[name]??whole);
const levelSound=()=>{const levels={musicVolume:40},applied=[];return{levels,applied,sound:{snapshot:()=>({...levels}),apply:values=>{applied.push(values);return Object.assign(levels,values);}}};};

test('the window is Petz 5\'s Music Box window moved to the shared folder; each game names it, and neither Toy Options nor a Select Tunes window has Pop Box controls',()=>{
 for(const name of ['createBrowserMusicBoxJukebox','jukeboxListRows','jukeboxListKey','jukeboxAllowed','jukeboxRepeatMode','BROWSER_JUKEBOX_REPEAT_KEY','JUKEBOX_REPEAT'])assert.equal(petzJukebox[name],sharedJukebox[name],name);
 assert.deepEqual(Object.keys(petzJukebox).sort(),Object.keys(sharedJukebox).sort());
 assert.equal(petzJukeboxController.createMusicBoxJukeboxController,sharedJukeboxController.createMusicBoxJukeboxController);
 const read=name=>readFileSync(new URL('../../web/'+name,import.meta.url),'utf8');
 assert.match(read('oddballz/pop-box-jukebox.js'),/from '\.\.\/shared\/browser-music-box-jukebox\.js'/);assert.match(read('oddballz/pop-box-jukebox.js'),/from '\.\.\/shared\/browser-music-box-controller\.js'/);
 // Petz 5's window is titled Music Box, Oddballz's Pop Box; neither shows the word Jukebox.
 assert.deepEqual([english['jukebox.title'],english['oddballz.toys.popBox']],['Music Box','Pop Box']);
 assert.equal(Object.entries(english).some(([key,text])=>/^(jukebox|oddballz)\./.test(key)&&/jukebox/i.test(text)),false);
 for(const id of ['toy-popbox','toy-song-length','toy-choose-tunes','toy-jukebox'])assert.equal(html.includes('id="'+id+'"'),false,id+' left the page');
 // Select Tunes (program dialog 10065) is no window of the page: its ticks and Add Song are in the panel.
 assert.doesNotMatch(html,/toy-tunes|tune-actions/);
 assert.doesNotMatch(read('oddballz/app.js'),/bindOddballzSelectTunes|toy-tunes/);assert.doesNotMatch(read('oddballz/classic-dialogs.js'),/10065|toy-tunes/);
 for(const key of ['chooseTunes','selectTunes','highlightSongs','previewTune','allTunes','clearTunes','noTunes'])assert.equal(english['oddballz.toys.'+key],undefined,key);
 assert.deepEqual([english['oddballz.toys.addSong'],english['oddballz.toys.lastTune']],['Add Song...','The Pop Box needs at least one ticked tune.']);
 // Petz 5's window passes nothing for the rows: the list is the shared window's own.
 assert.doesNotMatch(read('petz/browser-music-box-jukebox.js'),/rows\s*:/);
 // A press beside the panel is the playpen's, as beside Sound Options.
 assert.match(read('oddballz/style.css'),/\[data-jukebox\]\{pointer-events:none\}/);assert.match(read('oddballz/style.css'),/\[data-jukebox\]>\*\{pointer-events:auto\}/);
});

test('a click on the Pop Box opens the panel named Pop Box: every tune with its tick, every control on the box, Repeat and Song Length',async()=>{
 const f=panelPage(),{world,jack,cat,events,admitted,stops,written,previews}=panelWorld(),{levels,applied,sound}=levelSound(),kept=new Map();
 const storage={getItem:key=>kept.get(key)??null,setItem:(key,value)=>kept.set(key,value)};
 const bound=bindOddballzPopBoxJukebox(f.doc,world,named,{sound,storage});
 assert.ok(bound);assert.equal(typeof world.openPopBoxPanel,'function');assert.equal(f.panel(),undefined);
 // pop-box.js calls this inside an update: the window comes once the update is over.
 world.openPopBoxPanel();assert.equal(f.panel(),undefined);await settled();
 const panel=f.panel();assert.ok(panel,'a layer of the page, not a modal dialog');assert.equal(panel.parentElement,f.doc.root,'beside the playpen\'s window, where Sound Options stands');
 assert.equal(f.walk(n=>n.attributes.role==='dialog')[0].attributes['aria-label'],'Pop Box');
 assert.equal(f.walk(n=>String(n.className).includes('nd-caption'))[0].textContent,'Pop Box');
 world.openPopBoxPanel();await settled();assert.equal(f.panel(),panel,'a click on the box while the panel is open leaves it as it is');
 // Every tune the box has, named without its folder and extension, each with a tick box before the name: ticked
 // where the saved selection (what Select Tunes kept) has it.
 assert.deepEqual(f.rows().map(row=>row.textContent),['First','Second','Third']);
 assert.deepEqual(f.rows().map(row=>row.children[0]),f.ticks());
 assert.deepEqual(f.ticks().map(tick=>[tick.type,tick.checked,tick.disabled,tick.tabIndex,tick.attributes['aria-label']]),
  [['checkbox',true,false,-1,'The Pop Box plays First'],['checkbox',false,false,-1,'The Pop Box plays Second'],['checkbox',true,false,-1,'The Pop Box plays Third']]);
 assert.deepEqual(f.controls().map(control=>control.dataset.jukeboxControl),['previous','play','next','repeat']);
 assert.equal(f.status(),'Stopped');assert.deepEqual([events,admitted],[[],[]],'opening moves nothing');
 assert.equal(bound.control.snapshot().repeat,'all','the kept Repeat mode (all at first) reaches the box on opening');
 // A choice of a ticked track starts that tune on the box.
 f.list().fire('click',{target:f.rows()[2]});await settled();
 assert.deepEqual([admitted,events,jack.field7fcb,jack.field7fc7],[[SONG('Third')],[117],2,1]);
 assert.equal(f.status(),'Playing');assert.equal(f.controls()[1].dataset.jukeboxControl,'pause');
 // A press on a tick box is not a choice of the row.
 f.list().fire('click',{target:f.ticks()[0]});f.list().fire('dblclick',{target:f.ticks()[0]});await settled();assert.equal(admitted.length,1);
 // Previous and Next walk the ticked tunes, past the unticked one.
 f.controls()[0].fire('click');await settled();assert.deepEqual([admitted.at(-1),events.slice(-2),jack.field7fcb],[SONG('First'),[118,117],0]);
 f.controls()[2].fire('click');await settled();assert.deepEqual([admitted.at(-1),jack.field7fcb],[SONG('Third'),2]);
 // Pause stops the box; the toggle then offers Play, which starts the tune again.
 const heard=stops.length;f.controls()[1].fire('click');await settled();
 assert.deepEqual([jack.field7fc7,jack.field7fc9,events.at(-1)],[0,0,118]);assert.ok(stops.length>heard);
 assert.equal(f.status(),'Stopped');assert.equal(f.controls()[1].dataset.jukeboxControl,'play');
 f.controls()[1].fire('click');await settled();assert.deepEqual([admitted.at(-1),jack.field7fc7,events.at(-1)],[SONG('Third'),1,117]);
 // A choice of the unticked track lets it be heard, as Select Tunes' double click did: the box's tune stops, the
 // file plays on the creature's sound owner, the box does not start, and the row stays the selected one.
 const started=admitted.length;f.list().fire('click',{target:f.rows()[1]});await settled();
 assert.deepEqual(previews,[[SONG('Second'),cat.sound]]);assert.deepEqual([jack.field7fc7,events.at(-1),admitted.length],[0,118,started]);
 assert.equal(f.status(),'Stopped');assert.deepEqual(f.rows().map(row=>row.attributes['aria-selected']),['false','true','false']);
 await f.poll();assert.deepEqual(f.rows().map(row=>row.attributes['aria-selected']),['false','true','false']);
 assert.deepEqual(world.shell.popBoxTunes.map(song=>song.selected),[true,false,true],'hearing a tune does not tick it');
 // Play then starts the next ticked tune after it, and ends the preview.
 f.controls()[1].fire('click');await settled();assert.deepEqual([admitted.at(-1),jack.field7fcb,stops.includes('creature')],[SONG('Third'),2,true]);
 // Repeat: Petz 5's three-state button, kept in Oddballz's preferences under the shared key.
 const repeat=f.controls()[3];assert.equal(repeat.dataset.jukeboxRepeat,'all');
 repeat.fire('click');await settled();
 assert.deepEqual([repeat.dataset.jukeboxRepeat,bound.control.snapshot().repeat,kept.get(sharedJukebox.BROWSER_JUKEBOX_REPEAT_KEY)],['one','one','one']);
 // The level is Sound Options' Music.
 const volume=f.volume();assert.equal(volume.value,'40');volume.value='15';volume.fire('input');await settled();assert.deepEqual(applied,[{musicVolume:15}]);assert.equal(levels.musicVolume,15);
 // Song Length: the option Toy Options had (107), kept as it is chosen.
 const length=f.walk(n=>n.tag==='select')[0];
 assert.deepEqual([length.value,length.children.map(option=>[option.value,option.textContent])],['1',[['0','Jingle'],['1','Single'],['2','Extended Remix'],['3','Random']]]);
 assert.equal(length.parentElement.children[0].textContent,'Song Length:');
 length.value='3';length.fire('change');await settled();assert.deepEqual(written,[[107,3]]);
 // There is no Choose Tunes button and no second window: Add Song... is the panel's own. No Close button: the
 // caption's X closes the panel.
 assert.deepEqual(f.walk(n=>n.tag==='button'&&!n.dataset.jukeboxControl).map(button=>button.textContent).filter(Boolean).sort(),['Add Song...']);
});

test('the panel stays while a creature carries the box and closes by itself when the box is back in the Shelf',async()=>{
 const f=panelPage(),{world,jack,cat,events}=panelWorld(),{sound}=levelSound();
 bindOddballzPopBoxJukebox(f.doc,world,named,{sound});
 world.openPopBoxPanel();await settled();assert.ok(f.panel());
 // Carried by a creature: the panel stays and says why nothing plays.
 jack.holder=cat;const sent=events.length;f.controls()[2].fire('click');await settled();
 assert.match(f.alert(),/Put the Pop Box in the playpen/);assert.equal(events.length,sent);assert.ok(f.panel());
 await f.poll();assert.ok(f.panel());
 // Carried by the hand: the panel stays, and a command is left for the drop.
 jack.holder=null;jack.held=1;f.controls()[1].fire('click');await settled();await f.poll();
 assert.ok(f.panel());assert.equal(events.length,sent);assert.equal(f.status(),'Stopped');
 // Back in the Shelf (the hand's drop on it, or Cleanup: the Shelf holds the box): the next poll closes the panel.
 jack.held=0;jack.holder={shelf:true};
 await f.poll();assert.equal(f.panel(),undefined);
 world.openPopBoxPanel();await settled();assert.equal(f.panel(),undefined,'a box in the Shelf has no panel');
 // Taken out again, a click on it opens the panel as before.
 jack.holder=null;world.openPopBoxPanel();await settled();assert.ok(f.panel());
});

test('a tick is the saved selection Select Tunes kept: changed and kept at once, locked while it is kept, put back when the write fails',async()=>{
 const f=panelPage(),{world,saves,admitted,events}=panelWorld(),{sound}=levelSound();
 bindOddballzPopBoxJukebox(f.doc,world,named,{sound});
 world.openPopBoxPanel();await settled();
 const selected=()=>world.shell.popBoxTunes.map(song=>song.selected),shown=()=>f.ticks().map(tick=>tick.checked),locked=()=>[...f.ticks(),f.add()].map(control=>control.disabled);
 const own=()=>f.walk(n=>'jukeboxExtras'in n.dataset)[0];
 const press=async(index,checked)=>{const tick=f.ticks()[index];tick.checked=checked;tick.fire('change');await settled();};
 // Ticking the unticked tune writes the selection: nothing left out, that name changed.
 await press(1,true);
 assert.deepEqual(saves.map(({left,changed})=>[left,changed]),[[[],[SONG('Second').toUpperCase()]]]);
 assert.deepEqual(locked(),[true,true,true,true],'the ticks and Add Song... wait for the write');assert.equal(own().attributes['aria-busy'],'true');
 assert.deepEqual(selected(),[true,false,true],'the box keeps its list until the write is done');
 await f.poll();assert.deepEqual(shown(),[true,true,true],'the poll leaves the pressed box as the player set it');
 saves[0].resolve();await settled();
 assert.deepEqual([selected(),locked(),own().attributes['aria-busy'],f.note()],[[true,true,true],[false,false,false,false],'false','']);
 assert.deepEqual([admitted,events],[[],[]],'a tick starts and stops nothing');
 // A write that fails puts the tick back and says why; the next press tries again.
 await press(0,false);saves[1].reject(Error('storage full'));await settled();
 assert.deepEqual([shown(),selected(),f.note(),locked()],[[true,true,true],[true,true,true],'storage full',[false,false,false,false]]);
 await press(0,false);assert.equal(f.note(),'');saves[2].resolve();await settled();
 assert.deepEqual(saves.slice(1).map(({left,changed})=>[left,changed]),[[[SONG('First').toUpperCase()],[SONG('First').toUpperCase()]],[[SONG('First').toUpperCase()],[SONG('First').toUpperCase()]]]);
 assert.deepEqual(selected(),[false,true,true]);await f.poll();assert.deepEqual(shown(),[false,true,true]);
 // Space ticks the selected row from the keyboard (the tick boxes are no Tab stops).
 assert.equal(f.rows()[0].attributes['aria-selected'],'true');
 const space=f.list().fire('keydown',{key:' ',target:f.list()});await settled();
 assert.equal(space.prevented,true);saves[3].resolve();await settled();assert.deepEqual(selected(),[true,true,true]);
 assert.equal(f.list().fire('keydown',{key:' ',target:f.ticks()[0]}).prevented,undefined,'Space on a tick box itself is the box\'s own');assert.equal(saves.length,4);
 // The last tick cannot be taken away: the box stays ticked, nothing is written and the panel says why.
 await press(0,false);saves[4].resolve();await settled();await press(1,false);saves[5].resolve();await settled();
 assert.deepEqual(selected(),[false,false,true]);
 await press(2,false);
 assert.deepEqual([saves.length,shown(),selected(),f.note()],[6,[false,false,true],[false,false,true],'The Pop Box needs at least one ticked tune.']);
 await press(1,true);assert.equal(f.note(),'','the next change clears the message');saves[6].resolve();await settled();
 // What was ticked is what the next visit reads: the names left out, as Select Tunes wrote them.
 assert.deepEqual(saves.at(-1).left,[SONG('First').toUpperCase()]);
});

test('a player who had saved no tune keeps that: the panel opens with nothing ticked, says what Play needs, and a tick is taken',async()=>{
 const f=panelPage(),{world,saves,admitted}=panelWorld({excluded:['First','Second','Third']}),{sound}=levelSound();
 bindOddballzPopBoxJukebox(f.doc,world,named,{sound});
 world.openPopBoxPanel();await settled();
 assert.ok(f.panel());assert.deepEqual(f.ticks().map(tick=>tick.checked),[false,false,false]);
 f.controls()[1].fire('click');await settled();assert.match(f.alert(),/Tick a tune for the Pop Box to play/);assert.deepEqual(admitted,[]);
 const tick=f.ticks()[2];tick.checked=true;tick.fire('change');await settled();saves[0].resolve();await settled();
 f.controls()[1].fire('click');await settled();assert.deepEqual(admitted,[SONG('Third')]);
});

test('Add Song... in the panel takes the player\'s own WAV with Select Tunes\' checks and messages, locked while the song is kept',async()=>{
 const f=panelPage(),{world}=panelWorld(),{sound}=levelSound(),asked=[];
 let finish=null;const real=world.openPopBoxTuneSelection;
 // The copy itself (the file's checks, the store, the box's new row) is pop-box-tunes.js addSong, tested in
 // oddballz-pop-box-library.test.mjs: here it is held open, then ends as that routine ends.
 world.openPopBoxTuneSelection=()=>({...real(),addSong(file){asked.push(file.name);
  return new Promise((resolve,reject)=>{finish=error=>{if(error)return reject(error);world.shell.popBoxTunes.push({filename:SONG('Mine'),selected:true});resolve(SONG('Mine'));};});}});
 bindOddballzPopBoxJukebox(f.doc,world,named,{sound});
 world.openPopBoxPanel();await settled();
 const add=f.add(),file=f.file(),locked=()=>[...f.ticks(),f.add()].map(control=>control.disabled);
 assert.deepEqual([add.textContent,file.type,file.accept,file.hidden,file.tabIndex],['Add Song...','file','.wav,audio/wav,audio/x-wav',true,-1]);
 add.fire('click');assert.equal(file.clicks,1,'the button opens the browser\'s file chooser');
 const pick=name=>{file.files=name?[{name}]:[];file.value=name??'';file.fire('change');};
 pick(null);assert.deepEqual(asked,[],'a chooser closed without a file');
 pick('Mine.wav');assert.equal(file.value,'','the same file can be chosen again');
 assert.deepEqual([asked,locked()],[['Mine.wav'],[true,true,true,true]]);
 pick('Other.wav');f.ticks()[1].checked=true;f.ticks()[1].fire('change');await settled();
 assert.deepEqual(asked,['Mine.wav'],'one copy at a time');assert.equal(f.ticks()[1].checked,false,'and no tick meanwhile');
 // The window can be closed meanwhile: the song is still kept, and a reopened panel is locked until it is.
 f.walk(n=>n.tag==='button'&&n.className==='nd-close')[0].fire('click');assert.equal(f.panel(),undefined); //the caption's X
 world.openPopBoxPanel();await settled();assert.deepEqual(locked(),[true,true,true,true]);
 finish();await settled();assert.deepEqual(locked(),[false,false,false,false]);assert.equal(f.note(),'');
 await f.poll();
 assert.deepEqual(f.rows().map(row=>row.textContent),['First','Second','Third','Mine']);assert.deepEqual(f.ticks().map(tick=>tick.checked),[true,false,true,true],'the new song comes ticked');
 // A file the box cannot take: the routine's own message, and the panel is free again.
 f.file().files=[{name:'Bad.wav'}];f.file().fire('change');finish(Error('Choose an 8-bit or 16-bit mono or stereo PCM WAV.'));await settled();
 assert.equal(f.note(),'Choose an 8-bit or 16-bit mono or stereo PCM WAV.');assert.deepEqual(locked(),[false,false,false,false,false]);
 assert.equal(f.rows().length,4);
});

test('the box has no panel without sound, without a Pop Box and where the playpen does not run it; leaving the page closes the panel',async()=>{
 const sound={snapshot:()=>({musicVolume:100}),apply:values=>values};
 for(const spoil of [null,w=>{w.jack=null;},w=>{w.brain=null;},w=>{w.retail=false;},w=>{delete w.shell.popBoxTunes;}]){
  const f=panelPage(),{world}=panelWorld();spoil?.(world);
  assert.equal(bindOddballzPopBoxJukebox(f.doc,world,named,{sound:spoil?sound:null}),null);assert.equal(world.openPopBoxPanel,undefined);
 }
 // Without the option writer or a kept selection the window has only what it can do: the ticks are shown and fixed.
 const bare=panelPage(),plain=panelWorld().world;delete plain.writeToyOption;delete plain.openPopBoxTuneSelection;
 bindOddballzPopBoxJukebox(bare.doc,plain,named,{sound});plain.openPopBoxPanel();await settled();
 assert.ok(bare.panel());assert.deepEqual([bare.walk(n=>n.tag==='select'),bare.add(),bare.file()],[[],undefined,undefined]);
 assert.deepEqual(bare.ticks().map(tick=>[tick.checked,tick.disabled]),[[true,true],[false,true],[true,true]]);
 const f=panelPage(),{world}=panelWorld(),lifetime=new AbortController();
 bindOddballzPopBoxJukebox(f.doc,world,named,{sound,signal:lifetime.signal});
 world.openPopBoxPanel();await settled();assert.ok(f.panel());
 lifetime.abort();assert.equal(f.panel(),undefined);assert.equal(f.timers.size,0);assert.equal(world.openPopBoxPanel,undefined);
});

// Several Pop Boxes (web/oddballz/toy-copies.js) have the one window, as Petz 5's Music Boxes have.
test('with several Pop Boxes the window is for the box that was clicked, and a click on another box moves it there',async()=>{
 const f=panelPage(),{world,jack}=panelWorld(),{sound}=levelSound();
 const other={...jack,sound:{...jack.sound},field7fcb:2};
 world.toys=new Map([[20,[jack,other]]]);world.copiedToys=1;world.toyTurn=null;
 const bound=bindOddballzPopBoxJukebox(f.doc,world,named,{sound});
 assert.equal(bound.box(),null);
 world.openPopBoxPanel(jack);await settled();
 const first=f.panel();
 assert.ok(first);assert.equal(bound.box()===jack,true);
 world.openPopBoxPanel(jack);await settled();
 assert.equal(f.panel(),first,'a click on the window\'s own box leaves it as it is');
 world.openPopBoxPanel(other);await settled();
 assert.ok(f.panel());assert.equal(bound.box()===other,true,'the window is the other box\'s');
 assert.equal(f.panel()===first,false,'it was opened anew for that box');
 // A box in the Shelf has no window: asked for, it leaves the open one where it is.
 jack.holder={};world.openPopBoxPanel(jack);await settled();
 assert.equal(bound.box()===other,true);
 bound.close();assert.equal(bound.box(),null);
});
