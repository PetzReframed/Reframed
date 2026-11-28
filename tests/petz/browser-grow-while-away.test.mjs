import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createBrowserGeneralOptionsExtension,browserGeneralOptionsLayout,createBrowserGrowWhileAwaySetting,BROWSER_GROW_WHILE_AWAY_KEY,BROWSER_GROW_WHILE_AWAY_CONTROL,BROWSER_CATS_EAT_MICE_CONTROL} from '../../web/petz/browser-general-options-extension.js';
import {loadUiConfiguration} from '../../web/shared/ui-availability.js';
import {resetBrowserGame} from '../../web/petz/browser-game-reset.js';
import {browserSettingsBackupKey} from '../../web/petz/browser-player-backup.js';
import {createBrowserCrtTime} from '../../web/shared/browser-system-time.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativePetRegistry} from '../../web/petz/native-pet-registry.js';
import {prepareNativePetzInfoStorage,nativePetzInfoTraits} from '../../web/petz/native-petz-info-storage.js';
import {createNativePetRegistryNormalization} from '../../web/petz/native-pet-registry-normalization.js';

// Petz grow up while game is closed (port addition, off by default): the launch-day growth step of
// 4d982f..4d9ae2 once for each calendar day since Time Last Launched, then the per-browser setting,
// its absence from General Options (the box is in Behavior Options), the deployment default's validation,
// Reset Game and Back Up.

// A registry of fresh pets (port code, no saved files), the real CRT localtime on a test clock, and a
// Shell holding +35c (this launch), +360 (Time Last Launched) and +364 as 4795c0 sets it from the two.
const noon=(year,month,day)=>Math.floor(new Date(year,month-1,day,12).getTime()/1000);
function launch({last,now,on,growth=[0],shell=null,localtime=true}){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),alloc=heap.hostServices.allocateNativePetConstruction;
 const crt=createBrowserCrtTime(heap,{now:()=>now*1000}),calls=[];
 const yday=seconds=>{const time=new Uint8Array(4);new DataView(time.buffer).setInt32(0,seconds,true);const b=heap.bytes(crt.localtime(time));return new DataView(b.buffer,b.byteOffset,b.length).getInt32(0x1c,true);};
 const flag=Number(yday(now)!==yday(last));
 const world={...heap.hostServices,mapNativeLoadInfoId:id=>id,getShell:()=>shell??{flag364:flag,field35c:now,field360:last},nextUnixTime:()=>now,global6597e4:null};
 if(localtime)world.localtime=pointer=>{calls.push(new DataView(pointer.buffer,pointer.byteOffset,4).getInt32(0,true));return crt.localtime(pointer);};
 if(on!==undefined)world.nativeGrowWhileAway=on;
 const registry=createNativePetRegistry(world,alloc(28));registry.constructDescriptors(growth.length);registry.constructInfos(growth.length);registry.bind();
 const pets=[],traits=[];
 for(const [i,value] of growth.entries()){
  registry.appendDescriptor().field0=3000+i;const info=prepareNativePetzInfoStorage(heap,alloc(0x5bc88));info.field9b0.field0=alloc(396);
  const all=nativePetzInfoTraits(info.field9b0.field0);for(const t of all){t.field0={address:0x5a95bc};t.field4=10;t.field1c=0;}all[8].field4=value;
  // No care deadline has passed: only the growth step can change anything.
  info.field30=info.field34=info.field38=info.field3c=now;info.field20=info.field24=100;info.fieldc=4;info.field10=7;
  heap.writePointer(registry.infos.field0,i*16+12,info);registry.infos.field4++;pets.push(info);traits.push(all);
 }
 createNativePetRegistryNormalization(world).run();
 return{flag,calls,growth:traits.map(t=>t[8].field4),dirty:pets.map(p=>p.flag4),others:traits.map(t=>t.slice(0,8).map(x=>x.field4))};
}
const original=value=>Math.min(100,value+(value<=12?3:6));
const STARTS=[0,3,11,12,13,50,94,95,99,100];

test('off, a start after any number of days away is the one original step and reads no clock or Shell date',()=>{
 for(const on of[undefined,false,'true',1])for(const days of[1,2,7,30,400]){
  const shell={flag364:1,get field35c(){throw Error('Shell +35c must not be read');},get field360(){throw Error('Shell +360 must not be read');}};
  const f=launch({last:noon(2026,3,1),now:noon(2026,3,1+days),on,growth:STARTS,shell});
  assert.deepEqual(f.growth,STARTS.map(original),`${on} after ${days} days`);assert.deepEqual(f.dirty,STARTS.map(()=>1));assert.deepEqual(f.calls,[],'normalization does not call localtime');
  assert.deepEqual(f.others,STARTS.map(()=>Array(8).fill(10)),'no other biorhythm changes');
 }
});

test('on, one day away is exactly the original step',()=>{
 const last=noon(2026,3,1),now=noon(2026,3,2),on=launch({last,now,on:true,growth:STARTS}),off=launch({last,now,on:false,growth:STARTS});
 assert.equal(on.flag,1);assert.deepEqual(on.growth,off.growth);assert.deepEqual(on.growth,STARTS.map(original));assert.deepEqual(on.dirty,off.dirty);assert.deepEqual(on.others,off.others);
 // Late in the evening to early the next morning is one calendar day, as for the original's flag.
 const evening=Math.floor(new Date(2026,2,1,23,50).getTime()/1000),morning=Math.floor(new Date(2026,2,2,0,10).getTime()/1000);
 assert.deepEqual(launch({last:evening,now:morning,on:true,growth:[0,13]}).growth,[3,19]);
});

test('on, each missed calendar day is one step by the original rule on the value it then has, capped at 100',()=>{
 const after=(days,growth)=>launch({last:noon(2026,3,1),now:noon(2026,3,1+days),on:true,growth}).growth;
 assert.deepEqual(after(2,[0,9,12,13]),[6,15,21,25],'+3 while 12 or less (12 itself still +3), then +6');
 assert.deepEqual(after(4,[0]),[12],'a newborn is of the Juvenile age after four days, as after four new-day starts');
 assert.deepEqual(after(7,[0,12,13,90]),[27,51,55,100]);
 assert.deepEqual(after(3,[90,97,100]),[100,100,100],'the cap holds at every step');
 const f=launch({last:noon(2026,3,1),now:noon(2026,3,8),on:true,growth:[0,50]});
 assert.deepEqual(f.dirty,[1,1],'each pet is marked changed once, as by the original step');assert.deepEqual(f.others,[Array(8).fill(10),Array(8).fill(10)]);
 assert.deepEqual(f.calls,[noon(2026,3,1),noon(2026,3,8)],'the two dates are read once for the whole registry: Time Last Launched, then this launch');
 // Repeating the original step N times is the same thing.
 for(const days of[2,5,9,14])assert.deepEqual(after(days,STARTS),STARTS.map(value=>{for(let i=0;i<days;i++)value=original(value);return value;}));
});

test('on, at most twenty steps: twenty take growth 0 to 100, so a longer absence changes nothing more',()=>{
 const after=days=>launch({last:noon(2026,1,1),now:noon(2026,1,1+days),on:true,growth:[0]}).growth[0];
 assert.equal(after(19),99);assert.equal(after(20),100);assert.equal(after(21),100);assert.equal(after(300),100);
 // Days are calendar days across a year's end. The same date a year later does not set the original's flag (it compares
 // only the day of the year): with the option on, the full calendar difference counts all the same; off, nothing grows.
 assert.deepEqual(launch({last:noon(2026,12,30),now:noon(2027,1,2),on:true,growth:[0,13]}).growth,[9,31]);
 const year=launch({last:noon(2026,3,1),now:noon(2027,3,1),on:true,growth:[0,13]});assert.equal(year.flag,0);assert.deepEqual(year.growth,[100,100]);assert.deepEqual(year.dirty,[1,1]);
 const off=launch({last:noon(2026,3,1),now:noon(2027,3,1),on:false,growth:[0,13]});assert.equal(off.flag,0);assert.deepEqual(off.growth,[0,13]);assert.deepEqual(off.dirty,[0,0]);assert.deepEqual(off.calls,[]);
});

test('on, a clock set back or a missing or unreadable last launch date gives the one original step',()=>{
 const single=STARTS.map(original);
 assert.deepEqual(launch({last:noon(2026,3,9),now:noon(2026,3,2),on:true,growth:STARTS}).growth,single,'clock set back a week');
 assert.deepEqual(launch({last:noon(2027,3,2),now:noon(2026,3,1),on:true,growth:STARTS}).growth,single,'clock set back a year');
 const now=noon(2026,3,9);
 for(const shell of[{flag364:1},{flag364:1,field35c:now,field360:0},{flag364:1,field35c:now},{flag364:1,field35c:now,field360:1.5},{flag364:1,field35c:'x',field360:noon(2026,3,1)}])
  assert.deepEqual(launch({last:noon(2026,3,1),now,on:true,growth:STARTS,shell}).growth,single,JSON.stringify(shell));
 assert.deepEqual(launch({last:noon(2026,3,1),now,on:true,growth:STARTS,localtime:false}).growth,single,'no localtime');
});

test('on or off, a start on the same day changes nothing',()=>{
 const last=Math.floor(new Date(2026,2,1,8).getTime()/1000),now=Math.floor(new Date(2026,2,1,22).getTime()/1000);
 // Off, the two dates are not read at all; on, they are read once to see that no calendar day has passed.
 for(const on of[false,true]){const f=launch({last,now,on,growth:STARTS});assert.equal(f.flag,0);assert.deepEqual(f.growth,STARTS);assert.deepEqual(f.dirty,STARTS.map(()=>0));assert.deepEqual(f.calls,on?[last,now]:[]);}
});

const doc={createElement:tag=>({tag,style:{},dataset:{},attributes:{},children:[],listeners:{},disabled:false,checked:false,value:'',textContent:'',
 setAttribute(k,v){this.attributes[k]=v;},getAttribute(k){return this.attributes[k];},appendChild(c){this.children.push(c);return c;},addEventListener(k,f){this.listeners[k]=f;},fire(k){this.listeners[k]();}})};
const all=node=>node.children.flatMap(c=>[c,...all(c)]);
const find=(node,label)=>all(node).find(c=>c.getAttribute?.('aria-label')===label);
const rowOf=(node,box)=>all(node).find(c=>c.children.includes(box));
const service=(enabled=false)=>{const listeners=new Set();return{enabled,set(v){this.enabled=v;for(const f of listeners)f(v);},subscribe(f){listeners.add(f);return()=>listeners.delete(f);}};};
const LABEL='Petz grow up while game is closed',NEIGHBOURS=['Prevent neglect while put away','Prevent neglect while game is closed','Cats hunt and eat mice'];

test('the setting is off by default; a stored choice overrides the deployment default; reading never writes',()=>{
 assert.equal(BROWSER_GROW_WHILE_AWAY_KEY,'petz-port.grow-while-away');assert.equal(BROWSER_GROW_WHILE_AWAY_CONTROL,'menu.options.behavior_options.grow_while_away');
 assert.equal(createBrowserGrowWhileAwaySetting().enabled,false);
 for(const fallback of[false,true])for(const stored of[null,'true','false','invalid']){
  const setting=createBrowserGrowWhileAwaySetting({fallback,storage:{getItem(key){assert.equal(key,BROWSER_GROW_WHILE_AWAY_KEY);return stored;},setItem(){assert.fail('reading must not write');}}});
  assert.equal(setting.enabled,stored==='true'?true:stored==='false'?false:fallback);
 }
 const writes=[],events=[],setting=createBrowserGrowWhileAwaySetting({storage:{getItem:()=>null,setItem:(...a)=>writes.push(a)}}),stop=setting.subscribe(v=>events.push(v));
 setting.set(true);setting.set(true);setting.set(false);stop();setting.set(true);
 assert.deepEqual(events,[true,false]);assert.deepEqual(writes,[[BROWSER_GROW_WHILE_AWAY_KEY,'true'],[BROWSER_GROW_WHILE_AWAY_KEY,'false'],[BROWSER_GROW_WHILE_AWAY_KEY,'true']]);
 // The stored choice persists: a setting made later over the same storage starts from it.
 const map=new Map(),storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)};createBrowserGrowWhileAwaySetting({storage}).set(true);
 assert.equal(createBrowserGrowWhileAwaySetting({storage}).enabled,true);
});

// The box moved from General Options' Pets group to Behavior Options' Reframed section on 2026-11-22
// (browser-behavior-panel.test.mjs tests it there, with its policy key).
test('General Options no longer has the box, and the dialog is back to its height before the fourth Pets row',async()=>{
 assert.equal(JSON.parse(readFileSync(new URL('../../web/content/ui-en.json',import.meta.url),'utf8'))['general.growWhileAway'],LABEL);
 const grow=service();assert.equal(createBrowserGeneralOptionsExtension({neglectPutAway:service(),neglectOffline:service(),catsEatMice:service(),growWhileAway:grow})(doc),null,'the moved services alone give no extension');
 const {createBrowserPetAutosaveSettings}=await import('../../web/petz/browser-pet-autosave-settings.js');
 const node=createBrowserGeneralOptionsExtension({neglectPutAway:service(),neglectOffline:service(),catsEatMice:service(),growWhileAway:grow,petAutosave:createBrowserPetAutosaveSettings()})(doc);
 for(const label of [...NEIGHBOURS,LABEL])assert.equal(find(node,label),undefined,label);
 assert.deepEqual(Object.fromEntries(node.children.filter(c=>c.getAttribute('role')==='group').map(c=>[c.dataset.optionsGroup,[c.style.top,c.style.height]])),{'pet autosave':['223px','39px']});
 assert.deepEqual(['Automatically save active pets','Save every'].map(label=>rowOf(node,find(node,label)).style.top),['233px','246px']);
 grow.set(true);node.finish(2);assert.equal(grow.enabled,true,'closing the dialog does not touch the setting');
 // The footer and the dialog's height do not depend on the pet switches: 289, and 64 more with the room downloads group
 // (60 high and 4 apart) under the columns.
 const template={controls:[{id:1},{id:2},{id:9}]},footer=options=>{const out=browserGeneralOptionsLayout(template,options);return[out.height,...out.controls.map(c=>c.y)];};
 for(const options of [undefined,{catsEatMice:service()},{growWhileAway:service()},{catsEatMice:service(),growWhileAway:service()}])assert.deepEqual(footer(options),[289,266,266,266]);
 assert.deepEqual(footer({catsEatMice:service(),growWhileAway:service(),roomDownloads:{}}),[353,330,330,330],'with the room downloads group under it');
});

test('the control key is Behavior Options\'',()=>{
 assert.equal(BROWSER_GROW_WHILE_AWAY_CONTROL,'menu.options.behavior_options.grow_while_away');assert.equal(BROWSER_CATS_EAT_MICE_CONTROL,'menu.options.behavior_options.cats_eat_mice');
});

test('the deployment default is an optional boolean',async()=>{
 const load=value=>loadUiConfiguration(async()=>({ok:true,json:async()=>({hidden:[],disabled:[],growWhileAway:value})}));
 for(const value of[undefined,true,false])assert.equal((await load(value)).growWhileAway,value);
 for(const value of['true',null,1])await assert.rejects(load(value),/grow while away setting/);
});

test('Reset Game removes the stored choice and Back Up carries it',async()=>{
 const map=new Map([[BROWSER_GROW_WHILE_AWAY_KEY,'true'],['unrelated','kept']]),storage={get length(){return map.size;},key:i=>[...map.keys()][i]??null,getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,String(v)),removeItem:k=>map.delete(k)};
 let reloaded=0;assert.equal(await resetBrowserGame({scope:'rooms',storage,close:async()=>true,reload:()=>{reloaded++;}}),true);
 assert.deepEqual([...map],[['unrelated','kept']]);assert.equal(reloaded,1);
 assert.equal(browserSettingsBackupKey(BROWSER_GROW_WHILE_AWAY_KEY),true);
});
