import test from 'node:test';
import assert from 'node:assert/strict';
import {bindOddballzEggProfileImport} from '../../web/oddballz/egg-profile-page.js';
import {createBrowserI18n} from '../../web/shared/browser-i18n.js';
import {openOddballzStorage} from '../../web/oddballz/storage.js';
import {memoryOrigin} from './oddballz-origin-storage-model.mjs';

function setup(eggs=[{name:'Walret',tray:1,slot:7},{name:'Jester',tray:2,slot:4}]){
 const ids=new Map();
 function node(id){
  const n=Object.assign(new EventTarget(),{hidden:false,disabled:false,value:'',files:[],children:[],
   append(child){this.children.push(child);},focus(){doc.activeElement=this;},
   showModal(){this.open=true;},close(){this.open=false;this.dispatchEvent(new Event('close'));}});
  ids.set(id,n);return n;
 }
 const doc={defaultView:new EventTarget(),getElementById:id=>ids.get(id),createElement:()=>node(Symbol())};
 const launcher=node('odd-file-import'),dialog=node('egg-import-dialog'),target=node('egg-import-target'),
  file=node('egg-import-file'),status=node('egg-import-status'),confirm=node('egg-import-ok'),close=node('egg-import-close');
 const changes=[],world={crate:{eggs,out:[]},
  scene:{async importEggProfile(change){changes.push(change);}}};
 bindOddballzEggProfileImport(doc,world,createBrowserI18n().t);
 const click=n=>n.dispatchEvent(new Event('click',{cancelable:true}));
 const choose=f=>{file.files=[f];file.dispatchEvent(new Event('change'));};
 return {win:doc.defaultView,launcher,dialog,target,file,status,confirm,close,changes,world,click,choose};
}
const next=()=>new Promise(resolve=>setImmediate(resolve));
const profile=new Blob(['[ODDBALLZ]\r\nAge=18\r\nOddball Name=Wally\r\n']);

test('Import Egg Profile identifies the current named destination through file selection, cancellation and import',async()=>{
 const f=setup([{name:'Jester',tray:1,slot:7},{name:'Jester',tray:2,slot:4}]);
 const names=new Map([['1/6','<b>Joy</b>'],['2/3','']]);
 f.world.scene.creatureProfiles={eggNames:names};
 const labels=()=>f.target.children.map(option=>[option.value,option.textContent]);
 f.click(f.launcher);
 assert.deepEqual(labels(),[['1/7','"<b>Joy</b>" the Jester'],['2/4','Jester']]);
 f.target.value='2/4';names.set('2/3','<b>Joy</b>');
 f.choose(profile);await next();
 assert.equal(f.target.value,'2/4');assert.deepEqual(labels().map(row=>row[1]),['"<b>Joy</b>" the Jester','"<b>Joy</b>" the Jester']);
 f.click(f.close);assert.deepEqual(f.changes,[]);
 names.set('1/6','Renamed');f.click(f.launcher);assert.equal(f.target.value,'');
 assert.deepEqual(labels(),[['1/7','"Renamed" the Jester'],['2/4','"<b>Joy</b>" the Jester']]);
 f.target.value='2/4';f.choose(profile);await next();
 f.world.scene.importEggProfile=async edit=>{f.changes.push(edit);names.set(edit.tray+'/'+edit.slot,edit.name);};
 f.click(f.confirm);await next();
 assert.deepEqual(f.changes,[{tray:2,slot:3,values:[[20,18]],name:'Wally'}]);
 assert.equal(f.target.value,'2/4');assert.deepEqual(labels(),[['1/7','"Renamed" the Jester'],['2/4','"Wally" the Jester']]);
});

test('File rejects an impossible visit date before committing the imported age or name',async()=>{
 const f=setup();f.click(f.launcher);f.target.value='1/7';
 f.choose(profile);await next();assert.equal(f.confirm.disabled,false);
 f.choose(new Blob(['[ODDBALLZ]\nLast Year=126\nLast Month=2\nLast Day=29\nAge=95\nOddball Name=Replacement']));
 await next();assert.equal(f.confirm.disabled,true);assert.match(f.status.textContent,/visit date/i);
 f.click(f.confirm);assert.deepEqual(f.changes,[]);
});

test('File explains a visit date conflict and retries the same profile on a different egg',async()=>{
 const f=setup(),store=await openOddballzStorage({indexedDB:memoryOrigin().indexedDB});
 try{
  await store.importEggProfile({tray:1,slot:6,values:[[55,31],[56,3]]});
  f.world.scene.importEggProfile=change=>store.importEggProfile(change);
  f.click(f.launcher);f.target.value='1/7';
  f.choose(new Blob(['[ODDBALLZ]\nLast Month=4\nOddball Name=April']));
  await next();f.click(f.confirm);await next();
  assert.match(f.status.textContent,/visit date.*selected egg/i);
  assert.equal(f.confirm.disabled,false);assert.equal(f.dialog.open,true);
  f.target.value='2/4';f.target.dispatchEvent(new Event('change'));f.click(f.confirm);
  await next();assert.match(f.status.textContent,/Imported.*Jester/);
  const {integers,eggNames}=await store.readCreatureProfiles();
  assert.equal(integers.get('1/6/56'),3);assert.equal(eggNames.has('1/6'),false);
  assert.equal(integers.get('2/3/56'),4);assert.equal(eggNames.get('2/3'),'April');
 }finally{store.close();}
});

test('File imports only after a player chooses an installed egg and confirms the parsed profile',async()=>{
 const f=setup();f.click(f.launcher);assert.ok(f.dialog.open);assert.equal(f.confirm.disabled,true);
 f.choose(profile);await next();assert.equal(f.confirm.disabled,true);assert.deepEqual(f.changes,[]);
 f.target.value='1/7';f.target.dispatchEvent(new Event('change'));
 assert.equal(f.confirm.disabled,false);assert.match(f.status.textContent,/Age = 18/);assert.match(f.status.textContent,/Wally/);
 f.click(f.confirm);await next();assert.deepEqual(f.changes,[{tray:1,slot:6,values:[[20,18]],name:'Wally'}]);
 assert.match(f.status.textContent,/Walret/);assert.equal(f.confirm.disabled,true);
});

test('a failed import can be retried and a pending import takes only one confirmation',async()=>{
 const f=setup(),pending=Promise.withResolvers();let attempts=0;
 const canLeave=()=>{const event=new Event('beforeunload',{cancelable:true});
  Object.defineProperty(event,'returnValue',{value:'',writable:true});
  const proceed=f.win.dispatchEvent(event);assert.equal(Boolean(event.returnValue),!proceed);return proceed;};
 f.world.scene.importEggProfile=()=>++attempts===1?pending.promise:Promise.resolve();
 f.click(f.launcher);f.choose(profile);await next();
 f.target.value='1/7';f.target.dispatchEvent(new Event('change'));assert.ok(canLeave());f.click(f.confirm);
 f.click(f.confirm);f.click(f.close);
 assert.equal(attempts,1);assert.equal(f.dialog.open,true);
 assert.equal(canLeave(),false);
 assert.equal(f.dialog.dispatchEvent(new Event('cancel',{cancelable:true})),false);
 pending.reject(Error('Storage unavailable'));await next();
 assert.match(f.status.textContent,/could not be saved/);assert.equal(f.confirm.disabled,false);
 assert.ok(canLeave());f.click(f.confirm);assert.equal(canLeave(),false);
 await next();assert.equal(attempts,2);assert.match(f.status.textContent,/Walret/);assert.ok(canLeave());
});

test('profile selection rejects large files before reading, forgets cancelled reads and protects active eggs',async()=>{
 const f=setup(),old=Promise.withResolvers();
 f.click(f.launcher);f.choose({size:32,arrayBuffer:()=>old.promise});f.click(f.close);
 f.click(f.launcher);f.choose({size:70000,arrayBuffer(){assert.fail('oversize read');}});
 await next();old.resolve(await profile.arrayBuffer());await next();assert.match(f.status.textContent,/64 KiB/);
 f.target.value='2/4';f.target.dispatchEvent(new Event('change'));assert.equal(f.confirm.disabled,true);
 f.choose(profile);await next();assert.equal(f.confirm.disabled,false);
 f.world.crate.out.push({tray:2,slot:3});
 f.click(f.confirm);await next();assert.deepEqual(f.changes,[]);assert.match(f.status.textContent,/return.*egg/i);
 f.click(f.close);f.click(f.launcher);assert.equal(f.file.disabled,true);
});
