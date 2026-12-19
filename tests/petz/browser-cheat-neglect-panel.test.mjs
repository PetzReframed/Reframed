import test from 'node:test';
import assert from 'node:assert/strict';
import {createBrowserOptionsPanels} from '../../web/petz/browser-options-panels.js';
import {ADOPTION_NAMES} from './test-pets.js';
import {createBrowserLocalFilesPanel} from '../../web/petz/browser-local-files-panel.js';
import {localFilesDocument,localFilesWindowView,localFilesIdle,shownText} from '../shared/local-files-window-dom.mjs';

const {adopted:FIRST,secondAdopted:SECOND,thirdAdopted:MOTHER,fourthAdopted:RETURNED}=ADOPTION_NAMES;
const key=name=>'menu.options.cheat_options.'+name;
const settle=()=>new Promise(resolve=>setImmediate(resolve));

async function files(configuration={}){
 const {doc,add,createElement}=localFilesDocument(),container=add('area'),view=localFilesWindowView(container);
 doc.createElement=tag=>{
  const element=createElement(tag);
  if(tag==='dialog')Object.assign(element,{showModal(){this.open=true;},close(){this.open=false;}});
  return element;
 };
 const calls=[],pets=[FIRST,SECOND,MOTHER].map((name,i)=>({name,file:name+'.pet',kind:'cat',size:60,place:i?'case':'out',id:3000+i,hexPetKey:String(i+1).repeat(32),canNeglect:i!==2}));
 const returned=[{...pets[1],file:RETURNED+'2.pet',name:RETURNED}],runaway=[];
 let hold;
 const owner={snapshot:async()=>({pets,returned,runaway,failed:[],folders:[],mounted:[]}),
  async pets(action,request){
   calls.push({action,...request});
   if(hold)await hold;
   if(action==='neglect'){
    const [row]=pets.splice(pets.findIndex(r=>r.file===request.file),1);
    runaway.push(row);return {ok:true,name:row.name,file:row.file};
   }
   const source=request.runaway?runaway:returned;
   const pet=source.find(r=>r.file===request.file);
   if(action==='read')return {ok:true,name:pet.file,bytes:new Uint8Array(4)};
   if(action!=='restore')throw Error('Unexpected pet action');
   source.splice(source.indexOf(pet),1);pets.push(pet);
   return {ok:true,name:pet.name,file:pet.file};
  }};
 const panel=createBrowserLocalFilesPanel({container,configuration,game:()=>owner,pets:{deletion:{allowed:()=>true}},download:()=>{},openStore:async()=>({list:async()=>[],close(){}})});
 await panel.open();
 const box=()=>view.one('[data-cheat-confirm]'),answer=name=>box().querySelectorAll('button').find(b=>b.textContent===name);
 return {...view,doc,calls,box,answer,pets,runaway,hold:promise=>{hold=promise;},close:panel.close};
}

test('Neglect needs exactly one eligible pet in the room or Case',async()=>{
 const f=await files(),action=f.button('Neglect...');
 assert.equal(action.disabled,true);
 f.row(FIRST+'.pet').click();assert.equal(action.disabled,false);
 f.row(SECOND+'.pet').fire('click',{ctrlKey:true});assert.equal(action.disabled,true);
 f.row(MOTHER+'.pet').click();assert.equal(action.disabled,true);
 f.row(SECOND+'.pet').click();assert.equal(action.disabled,false);
 f.pets[1].disabled=true;
 f.button('Refresh').click();await localFilesIdle(f);assert.equal(action.disabled,true);
 f.close();
});

test('No, Escape, the close box and Enter on No keep the selected file and the window open',async()=>{
 const f=await files();f.row(FIRST+'.pet').click();
 for(const choice of ['no','escape','close','enter']){
  const action=f.button('Neglect...');action.click();
  const box=f.box();assert.ok(box?.open);assert.equal(box.getAttribute('role'),'alertdialog');
  assert.ok(f.doc.activeElement===f.answer('No'));assert.match(f.answer('No').className,/nd-default/);
  assert.ok(shownText(box).includes(FIRST));assert.match(shownText(box),/run away/i);assert.equal(action.disabled,true);
  if(choice==='no')f.answer('No').click();
  else if(choice==='escape'){f.answer('No').fire('keydown',{key:'Escape'});box.fire('cancel');}
  else if(choice==='close')box.querySelectorAll('button').find(b=>b.className==='nd-close').click();
  else f.answer('No').fire('keydown',{key:'Enter'});
  await localFilesIdle(f);assert.ok(!f.box());assert.equal(box.open,false);assert.ok(f.row(FIRST+'.pet'));
 }
 assert.deepEqual(f.calls,[]);f.close();
});

test('the context action waits for Yes, steps aside for the game and restores from the correct folder',async()=>{
 const f=await files(),file=SECOND+'.pet',pet=f.pets[1];
 let release;f.hold(new Promise(resolve=>{release=resolve;}));
 f.row(file).fire('contextmenu',{clientX:5,clientY:5});
 f.one('[data-file-menu]').querySelectorAll('button').find(b=>b.textContent==='Neglect...').click();
 assert.ok(shownText(f.box()).includes(SECOND));assert.deepEqual(f.calls,[]);
 f.answer('Yes').click();await settle();assert.equal(f.overlay().style.display,'none');
 release();await localFilesIdle(f);assert.equal(f.overlay().style.display,'flex');
 assert.deepEqual(f.calls,[{action:'neglect',file,id:pet.id,hexPetKey:pet.hexPetKey}]);
 assert.ok(!f.row(file));assert.ok(f.row(FIRST+'.pet'));
 assert.equal(f.folder('runaway').textContent,'Runaway (1)');
 f.folder('runaway').click();
 const move=f.button('Move to Petz');assert.equal(move.disabled,true);
 f.row(file).click();assert.equal(move.disabled,false);assert.equal(f.button('Delete').disabled,true);
 f.button('Download').click();await localFilesIdle(f);
 assert.deepEqual(f.calls[1],{action:'read',file,runaway:true});
 move.click();await localFilesIdle(f);
 assert.deepEqual(f.calls[2],{action:'restore',file,runaway:true});
 assert.deepEqual(f.names(),[]);f.folder('petz').click();assert.ok(f.row(file));
 f.folder('returned').click();f.row(RETURNED+'2.pet').click();move.click();await localFilesIdle(f);
 assert.deepEqual(f.calls[3],{action:'restore',file:RETURNED+'2.pet'});f.close();
});

test('File Manager preserves action and legacy window restrictions without locking Returned',async()=>{
 for(const control of [key('neglect_pet'),key('restore_pet'),'menu.options.cheat_options','command.61202']){
  for(const list of ['hidden','disabled']){
   const f=await files({[list]:[control]});
   f.row(FIRST+'.pet').click();
   const canNeglect=control===key('restore_pet'),action=f.button('Neglect...');
   assert.equal(Boolean(action&&!action.disabled),canNeglect);
   if(list==='hidden'&&!canNeglect)assert.ok(!action);
   f.runaway.push(f.pets[0]);f.button('Refresh').click();await localFilesIdle(f);
   f.folder('runaway').click();f.row(FIRST+'.pet').click();
   const move=f.button('Move to Petz');
   assert.equal(move.disabled,control!==key('neglect_pet'));
   if(list==='hidden'&&control!==key('neglect_pet'))assert.equal(move.style.visibility,'hidden');
   f.folder('returned').click();f.row(RETURNED+'2.pet').click();assert.equal(move.disabled,false);
   assert.deepEqual(f.calls,[]);f.close();
  }
 }
});

test('Pet Manager still resets neglect in the Case without confirmation and respects its own gate',async()=>{
 for(const gate of ['allowed','disabled','hidden']){
  const {add}=localFilesDocument(),container=add('area'),calls=[];
  const status={ready:true,pets:[],awayPets:[{name:SECOND,id:'case:1',away:true}]};
  const cheats={snapshot:async()=>status,apply:async value=>{calls.push(value);return status;},control:k=>({hidden:k===key('reset_neglect')&&gate==='hidden',allowed:k!==key('reset_neglect')||gate==='allowed'})};
  const api=createBrowserOptionsPanels({container,cheats});
  await api.open('pet-manager');
  const button=name=>container.querySelectorAll('button').find(b=>b.textContent===name);
  const reset=button('Reset Neglect'),pet=container.querySelector('[aria-label=Pet]');
  if(gate==='hidden'){assert.ok(!reset);api.dispose();continue;}
  assert.equal(reset.disabled,true);
  pet.value='case:1';pet.fire('change');
  for(const label of ['Satisfy Needs','Heal Pet','Set Need','Retake Picture'])assert.equal(button(label).disabled,true,label);
  assert.equal(reset.disabled,gate==='disabled');reset.click();await settle();
  assert.deepEqual(calls,gate==='allowed'?[{action:'reset-neglect',petId:'case:1'}]:[]);
  assert.ok(!container.querySelector('dialog'));api.dispose();
 }
});
