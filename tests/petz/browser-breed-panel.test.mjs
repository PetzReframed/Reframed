import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {createBrowserI18n} from '../../web/shared/browser-i18n.js';
import {createBrowserOptionsPanels} from '../../web/petz/browser-options-panels.js';
import {createBrowserApplicationMenuPlatform,BROWSER_BREED_COMMAND,browserBreedKeys,browserBreedState} from '../../web/shared/browser-application-menu-platform.js';
import {createUiAvailability} from '../../web/shared/ui-availability.js';
import {BROWSER_KID_NAMES_FILE} from '../../web/petz/browser-pet-names.js';
import {TEST_PETS} from './test-pets.js';
// Tools > Breed: the window's controls, enabling, requests and sentences (browser-breed-panel.js), the Tools menu
// and its deployment keys (browser-application-menu-platform.js), and the wiring between them. The DOM double is
// the one of browser-cheat-panel.test.mjs.
const settle=()=>new Promise(resolve=>setImmediate(resolve));
const source=name=>readFileSync(new URL('../../web/'+name,import.meta.url),'utf8');
function dom(){
 const doc={activeElement:null,adoptedStyleSheets:[],defaultView:{navigator:{},CSSStyleSheet:class{replaceSync(text){this.text=text;}}}};
 doc.createElement=tag=>({tag,ownerDocument:doc,style:{},dataset:{},attributes:{},children:[],listeners:new Map(),disabled:false,checked:false,tabIndex:0,value:'',textContent:'',parentElement:null,
  setAttribute(k,v){this.attributes[k]=v;},getAttribute(k){return this.attributes[k];},appendChild(child){child.parentElement=this;this.children.push(child);return child;},remove(){if(this.parentElement)this.parentElement.children=this.parentElement.children.filter(c=>c!==this);this.parentElement=null;},
  get isConnected(){return this===doc.root||Boolean(this.parentElement?.isConnected);},addEventListener(type,fn){if(!this.listeners.has(type))this.listeners.set(type,[]);this.listeners.get(type).push(fn);},
  fire(type,event={}){event.preventDefault??=()=>{event.prevented=true;};event.stopPropagation??=()=>{event.stopped=true;};for(const fn of this.listeners.get(type)??[])fn(event);return event;},
  focus(){doc.activeElement=this;},select(){this.selected=true;},querySelectorAll(selector){const tags=selector.split(','),out=[];const visit=n=>{for(const c of n.children){if(tags.includes(c.tag))out.push(c);visit(c);}};visit(this);return out;}});
 doc.root=doc.createElement('main');const prior=doc.createElement('button');doc.root.appendChild(prior);prior.focus();return{doc,container:doc.root,prior};
}
const pet=(id,name,female,extra={})=>({id,name,species:'cat',female,age:40,pregnant:false,raisingLitter:false,...extra});
// The rows' pets are named by role (tests/petz/test-pets.js): the breeding pair, a male dog, a second female cat (a
// young one here), a pet of no breeding kind (the boar's name), a young male cat, the buck and the sow.
const {maleCat:{name:MALE},femaleCat:{name:FEMALE},maleDog:{name:DOG},secondFemaleCat:{name:YOUNG_FEMALE},boar:{name:OTHER_KIND},youngMaleCat:{name:YOUNG_MALE},olderMaleCat:{name:OLDER_MALE},buck:{name:BUNNY_NAME},sow:{name:SOW_NAME}}=TEST_PETS;
const kid=(name,extra={})=>({name,female:true,age:12,saved:true,out:false,...extra});
// answer(request, state): what the service returns for a Breed request; the state alone otherwise.
// blocked: the tool's pairs that may not be parents and why (browser-breed-tool.js snapshot).
function fixture(pets,{room={most:2,free:0},ready=true,answer=null,i18n,help,blocked={},cheats}={}){
 const f=dom(),calls=[];let state={ready,pets,room,blocked};
 const breed={snapshot:async()=>state,apply:async request=>{calls.push(request);return answer?answer(request,state):{...state,result:{made:[kid('Calico2')],mother:FEMALE,father:MALE,stopped:null}};}};
 const api=createBrowserOptionsPanels({container:f.container,debug:{},sound:{},breed,cheats,i18n,help,reset:async()=>{}});
 const overlay=()=>f.container.children.find(e=>e.dataset.browserOptions),all=()=>overlay()?.children.find(e=>e.getAttribute('role')==='dialog').querySelectorAll('button,input,select,textarea')??[];
 const button=name=>all().find(e=>e.tag==='button'&&e.getAttribute('role')!=='tab'&&e.textContent===name),input=name=>all().find(e=>e.getAttribute('aria-label')===name);
 const choose=(name,value)=>{input(name).value=value;input(name).fire('change');},type=(name,value)=>{input(name).value=String(value);input(name).fire('input');},tick=(name,on=true)=>{input(name).checked=on;input(name).fire('change');};
 const part=name=>{let found=null;const visit=n=>{for(const c of n.children){if(c.dataset.breed===name)found=c;visit(c);}};visit(overlay());return found;};
 const press=async()=>{button('Breed').fire('click');await settle();return part('status').textContent;};
 return{...f,api,calls,overlay,button,input,choose,type,tick,part,press,set:next=>{state={...state,...next};}};
}
const cats=[pet('a',MALE,false),pet('b',FEMALE,true),pet('c',DOG,false,{species:'dog'}),pet('d',YOUNG_FEMALE,true,{age:3}),pet('e',OTHER_KIND,false,{species:null})];
// The tool's blocked (browser-breed-tool.js snapshot) for these pets with every Behavior Options rule off: a cat and
// the dog need their pair's chain, two males of the two kinds the males' chain on both tabs too, and two female cats
// that sex's chain on the Catz tab.
const needs=(pair,sex=[],tabs=[])=>({code:'needs',args:{pair,sex,tabs}}),chain=name=>[name+'Courtship',name+'MateScene',name+'Litter'];
const dogCat=needs(chain('dogzCatz')),males=needs(chain('dogzCatz'),chain('male'),['dogz','catz']),females=needs([],chain('female'),['catz']);
const catsBlocked={a:{c:males},b:{c:dogCat,d:females},c:{a:males,b:dogCat,d:dogCat},d:{b:females,c:dogCat}};
const greyed=select=>select.children.map(o=>o.dataset.breedBlocked==='true');

test('the window is a port panel that lists the pets out; the second list holds every other pet, the first parent\'s kind first, the ones it can\'t have kids with greyed; the mother is named',async()=>{
 const f=fixture(cats,{blocked:catsBlocked});await f.api.open('breed');
 assert.equal(f.overlay().dataset.browserOptions,'breed');assert.equal(f.container.querySelectorAll('section').find(e=>e.getAttribute('role')==='dialog').getAttribute('aria-label'),'Breed');
 assert.deepEqual(f.input('First parent').children.map(o=>[o.value,o.textContent]),[['','Choose a pet'],['a',`${MALE} (cat, male, age 40)`],['b',`${FEMALE} (cat, female, age 40)`],['c',`${DOG} (dog, male, age 40)`],['d',`${YOUNG_FEMALE} (cat, female, age 3)`]],'a pet that is no breeding kind is not offered');
 assert.deepEqual(greyed(f.input('First parent')),[false,false,false,false,false]);
 assert.deepEqual(f.input('Second parent').children.map(o=>o.textContent),['Choose the first parent']);assert.equal(f.input('Second parent').disabled,true);assert.equal(f.button('Breed').disabled,true);
 assert.equal(f.part('mother').textContent,'Choose two parents.');assert.equal(f.part('status').textContent,'Choose two parents and press Breed.');
 // The cats first, then the dog, greyed: a greyed pet can be chosen, and the line under the lists says why it may not.
 f.choose('First parent','a');assert.deepEqual(f.input('Second parent').children.map(o=>o.value),['','b','d','c']);assert.deepEqual(greyed(f.input('Second parent')),[false,false,false,true]);assert.equal(f.input('Second parent').children[3].className,'nd-disabled');
 assert.equal(f.input('Second parent').disabled,false);assert.equal(f.button('Breed').disabled,true);
 f.choose('Second parent','b');assert.equal(f.part('mother').textContent,`Mother: ${FEMALE}.`);assert.equal(f.button('Breed').disabled,false);
 f.choose('Second parent','c');assert.equal(f.part('mother').textContent,'Tick Dogz With Catz Courtship, Dogz With Catz Mating and Dogz With Catz Litter in Options > Behavior Options, and Male + Male Courtship, Male + Male Mating and Male + Male Litter on the Dogz and Catz tabs, to breed these two.');assert.equal(f.button('Breed').disabled,true);
 // Two females: the boxes to tick, Breed off.
 f.choose('First parent','b');f.choose('Second parent','d');assert.equal(f.part('mother').textContent,'Tick Female + Female Courtship, Female + Female Mating and Female + Female Litter on the Catz tab of Options > Behavior Options to breed these two.');assert.equal(f.button('Breed').disabled,true);
 // With those boxes ticked the next snapshot greys nothing among the cats: of two females the first chosen is the mother.
 f.set({blocked:{...catsBlocked,b:{c:dogCat},d:{c:dogCat}}});f.button('Refresh').fire('click');await settle();
 assert.deepEqual(greyed(f.input('Second parent')),[false,false,false,true]);assert.match(f.part('mother').textContent,new RegExp(`^Mother: ${FEMALE}\\.`));assert.equal(f.button('Breed').disabled,false);
 f.choose('First parent','d');f.choose('Second parent','b');assert.match(f.part('mother').textContent,new RegExp(`^Mother: ${YOUNG_FEMALE}\\.`));
 // The dog first: the cats follow, all greyed, the chosen one with them; a lone pet has no partner at all.
 f.choose('First parent','c');assert.deepEqual(f.input('Second parent').children.map(o=>o.value),['','a','b','d']);assert.deepEqual(greyed(f.input('Second parent')),[false,true,true,true]);
 assert.equal(f.input('Second parent').value,'b');assert.equal(f.part('mother').textContent,'Tick Dogz With Catz Courtship, Dogz With Catz Mating and Dogz With Catz Litter in Options > Behavior Options to breed these two.');assert.equal(f.button('Breed').disabled,true);
 f.set({pets:[cats[2]],blocked:{}});f.button('Refresh').fire('click');await settle();f.choose('First parent','c');assert.deepEqual(f.input('Second parent').children.map(o=>o.textContent),['You have no other petz']);
 // The caption and Close both leave the chooser.
 assert.deepEqual(f.calls,[]);assert.ok(f.button('Close'));f.input('Close window').fire('click');assert.equal(f.overlay(),undefined);assert.equal(f.doc.activeElement,f.prior);f.api.dispose();
});
test('two kinds: the mother line says the kids are of her kind; the second list puts the first parent\'s kind first and then the kinds in the window\'s order',async()=>{
 const pets=[pet('cat',FEMALE,true),pet('dog',DOG,false,{species:'dog'}),pet('bunny',BUNNY_NAME,false,{species:'bunny'}),pet('sow',SOW_NAME,true,{species:'pig'}),pet('tom',MALE,false)];
 // Dogz with Pigz and Catz with Bunnyz ticked with what they need, the other pairs' rules off.
 const f=fixture(pets,{blocked:{dog:{cat:dogCat,bunny:needs(chain('dogzBunnyz'),chain('male'),['dogz','bunnyz']),tom:males},cat:{dog:dogCat,sow:needs(chain('catzPigz'),chain('female'),['catz','pigz'])}}});await f.api.open('breed');
 f.choose('First parent','dog');assert.deepEqual(f.input('Second parent').children.map(o=>o.value),['','cat','tom','sow','bunny'],'no other dog, then cats, pigs and bunnies');assert.deepEqual(greyed(f.input('Second parent')),[false,true,true,false,true]);
 f.choose('Second parent','sow');assert.equal(f.part('mother').textContent,`Mother: ${SOW_NAME}. The kids will be piglets, the mother’s kind, with the looks of the mother’s family and some of the father’s personality.`);assert.equal(f.button('Breed').disabled,false);
 f.choose('First parent','cat');assert.deepEqual(f.input('Second parent').children.map(o=>o.value),['','tom','dog','sow','bunny']);f.choose('Second parent','bunny');
 assert.equal(f.part('mother').textContent,`Mother: ${FEMALE}. The kids will be kittens, the mother’s kind, with the looks of the mother’s family and some of the father’s personality.`);
 await f.press();assert.deepEqual(f.calls,[{firstId:'cat',secondId:'bunny',count:1,age:null,sex:null,tree:null,destination:'case'}]);
 // Mixed looks in effect (the snapshot's mixedLooks): kids of two kinds have looks from both parents; a pair of one
 // kind is named as before.
 f.set({mixedLooks:true});f.button('Refresh').fire('click');await settle();
 assert.equal(f.part('mother').textContent,`Mother: ${FEMALE}. The kids will be kittens, the mother’s kind, with looks from both parents (Mixed looks) and some of the father’s personality.`);
 f.choose('Second parent','tom');assert.equal(f.part('mother').textContent,`Mother: ${FEMALE}.`);
 // With the Dogz with Pigz litter rule too (the snapshot's partMixing), a dog's and a pig's kids have parts and looks
 // from both parents; a cat's and a bunny's still looks only.
 f.set({partMixing:true});f.button('Refresh').fire('click');await settle();
 f.choose('First parent','dog');f.choose('Second parent','sow');
 assert.equal(f.part('mother').textContent,`Mother: ${SOW_NAME}. The kids will be piglets, the mother’s kind, with parts and looks from both parents (Mixed looks) and some of the father’s personality.`);
 f.choose('First parent','cat');f.choose('Second parent','bunny');
 assert.equal(f.part('mother').textContent,`Mother: ${FEMALE}. The kids will be kittens, the mother’s kind, with looks from both parents (Mixed looks) and some of the father’s personality.`);f.api.dispose();
});
test('a pet that is put away is offered like one that is out, marked in the list, and can be either parent',async()=>{
 const f=fixture([pet('a',MALE,false),pet('case:3001',FEMALE,true,{away:true}),pet('case:3002',YOUNG_MALE,false,{away:true,age:12})]);await f.api.open('breed');
 assert.deepEqual(f.input('First parent').children.map(o=>o.textContent),['Choose a pet',`${MALE} (cat, male, age 40)`,`${FEMALE} (cat, female, age 40, put away)`,`${YOUNG_MALE} (cat, male, age 12, put away)`]);
 f.choose('First parent','case:3002');assert.deepEqual(f.input('Second parent').children.map(o=>o.value),['','a','case:3001']);f.choose('Second parent','case:3001');assert.match(f.part('mother').textContent,new RegExp(`^Mother: ${FEMALE}\\.`));
 await f.press();assert.deepEqual(f.calls,[{firstId:'case:3002',secondId:'case:3001',count:1,age:null,sex:null,tree:null,destination:'case'}]);
 // With no pet at all, and with none out: the lists say so and what there is can be chosen.
 f.set({pets:[]});f.button('Refresh').fire('click');await settle();assert.deepEqual(f.input('First parent').children.map(o=>o.textContent),['You have no petz that can breed']);assert.equal(f.input('First parent').disabled,true);f.api.dispose();
});
test('each option is off until its box is ticked; the request carries exactly what is set',async()=>{
 const f=fixture(cats,{room:{most:4,free:2}});await f.api.open('breed');f.choose('First parent','a');f.choose('Second parent','b');
 for(const name of ['Age (12–100)','Sex','Family tree','Generations above the parents (0–20)'])assert.equal(f.input(name).disabled,true,name);
 assert.deepEqual([f.input('Amount of kids (1–10)').value,f.input('Age (12–100)').value,f.input('Generations above the parents (0–20)').value,f.input('Where the kids go').value],['1','12','1','case']);
 assert.deepEqual(f.input('Sex').children.map(o=>[o.value,o.textContent]),[['male','Male'],['female','Female'],['half','Half and half']]);assert.deepEqual(f.input('Family tree').children.map(o=>[o.value,o.textContent]),[['keep','Keep generations'],['none','Keep none']]);
 assert.deepEqual(f.input('Where the kids go').children.map(o=>[o.value,o.textContent]),[['case','Put away (waiting in Pick A Pet)'],['room','Out in the room']]);
 await f.press();assert.deepEqual(f.calls.at(-1),{firstId:'a',secondId:'b',count:1,age:null,sex:null,tree:null,destination:'case'});
 f.type('Amount of kids (1–10)',10);f.tick('Set age to');assert.equal(f.input('Age (12–100)').disabled,false);f.type('Age (12–100)',40);
 f.tick('Sex of all kids');f.choose('Sex','half');f.tick('Trim family tree');assert.equal(f.input('Generations above the parents (0–20)').disabled,false);f.type('Generations above the parents (0–20)',3);f.choose('Where the kids go','room');
 await f.press();assert.deepEqual(f.calls.at(-1),{firstId:'a',secondId:'b',count:10,age:40,sex:'half',tree:3,destination:'room'});
 f.choose('Family tree','none');assert.equal(f.input('Generations above the parents (0–20)').disabled,true);f.choose('Sex','female');
 await f.press();assert.deepEqual(f.calls.at(-1),{firstId:'a',secondId:'b',count:10,age:40,sex:'female',tree:'none',destination:'room'});
 f.tick('Set age to',false);f.tick('Sex of all kids',false);f.tick('Trim family tree',false);
 await f.press();assert.deepEqual(f.calls.at(-1),{firstId:'a',secondId:'b',count:10,age:null,sex:null,tree:null,destination:'room'});
 // A value outside its range keeps Breed off, only while its option is on.
 const sent=f.calls.length;
 for(const value of [0,11,'','2.5'])  {f.type('Amount of kids (1–10)',value);assert.equal(f.button('Breed').disabled,true,'count '+value);}
 f.type('Amount of kids (1–10)',4);assert.equal(f.button('Breed').disabled,false);
 f.type('Age (12–100)',11);assert.equal(f.button('Breed').disabled,false,'the age box is not ticked');f.tick('Set age to');assert.equal(f.button('Breed').disabled,true);f.type('Age (12–100)',100);assert.equal(f.button('Breed').disabled,false);
 f.tick('Trim family tree');f.choose('Family tree','keep');f.type('Generations above the parents (0–20)',21);assert.equal(f.button('Breed').disabled,true);f.choose('Family tree','none');assert.equal(f.button('Breed').disabled,false);
 f.type('Amount of kids (1–10)',0);f.button('Breed').fire('click');await settle();assert.equal(f.calls.length,sent,'a disabled Breed sends nothing');f.api.dispose();
});
test('the line under Breed says what was made and where it went, or why not; the room line says how many can come out',async()=>{
 const made=(rows,stopped=null)=>(_request,state)=>({...state,result:{made:rows,mother:FEMALE,father:MALE,stopped}});
 const say=async(answer,destination='case')=>{const f=fixture(cats,{answer});await f.api.open('breed');f.choose('First parent','a');f.choose('Second parent','b');f.choose('Where the kids go',destination);const text=await f.press();f.api.dispose();return text;};
 assert.equal(await say(made([kid('Calico2')])),`1 kid of ${FEMALE} and ${MALE} was made: Calico2. It is put away and waits in Pick A Pet.`);
 assert.equal(await say(made([kid('Calico2'),kid('Calico3'),kid('Calico4')])),`3 kids of ${FEMALE} and ${MALE} were made: Calico2, Calico3 and Calico4. They are put away and wait in Pick A Pet.`);
 assert.equal(await say(made([kid('Calico2',{out:true}),kid('Calico3'),kid('Calico4')]),'room'),`3 kids of ${FEMALE} and ${MALE} were made: Calico2, Calico3 and Calico4. Out in the room: 1. Put away, waiting in Pick A Pet: 2.`);
 assert.equal(await say(made([kid('Calico2'),kid('Calico3',{saved:false})],'save')),`2 kids of ${FEMALE} and ${MALE} were made: Calico2 and Calico3. They are put away and wait in Pick A Pet. A kid could not be saved, so the tool stopped there. Free some storage in the browser and use File > Save Petz to try again.`);
 for(const [stopped,start]of [['conceive','The game could not start another litter'],['child','The game could not make another kid'],['away','A kid could not be put away']])assert.ok((await say(made([kid('Calico2')],stopped))).includes(start),stopped);
 const refused=(code,args={})=>(_request,state)=>({...state,refused:{code,args}});
 for(const [code,args,text]of [['pregnant',{name:FEMALE},`${FEMALE} is already expecting a litter. Choose another parent or wait for the birth.`],['litter',{name:FEMALE},`${FEMALE} would be the mother, but is caring for a newborn litter. Wait until the litter has grown up.`],['gone',{},'A chosen parent is no longer where it was. Choose the parents again.'],['parent',{name:FEMALE},`${FEMALE} could not be read from the Case, so no kid was made.`],['awayFamily',{name:FEMALE},`${FEMALE} is put away and is pregnant or keeps a newborn litter. Take the pet out to choose it here.`],['same',{},'Choose two different petz.'],['never',{first:MALE,second:DOG},`${MALE} and ${DOG} can’t have kids together.`],
  ['needs',{pair:['dogzPigzMateScene','dogzPigzLitter'],sex:[],tabs:[]},'Tick Dogz With Pigz Mating and Dogz With Pigz Litter in Options > Behavior Options to breed these two.'],
  ['needs',{pair:[],sex:['maleLitter'],tabs:['catz']},'Tick Male + Male Litter on the Catz tab of Options > Behavior Options to breed these two.'],
  ['needs',{pair:[],sex:['femaleCourtship','femaleMateScene','femaleLitter'],tabs:['dogz','pigz']},'Tick Female + Female Courtship, Female + Female Mating and Female + Female Litter on the Dogz and Pigz tabs of Options > Behavior Options to breed these two.'],
  ['needs',{pair:['catzBunnyzLitter'],sex:['maleMateScene','maleLitter'],tabs:['catz']},'Tick Catz With Bunnyz Litter in Options > Behavior Options, and Male + Male Mating and Male + Male Litter on the Catz tab, to breed these two.'],
  ['needs',{pair:['catzBunnyzMateScene','catzBunnyzLitter'],sex:['femaleCourtship','femaleMateScene','femaleLitter'],tabs:['catz','bunnyz']},'Tick Catz With Bunnyz Mating and Catz With Bunnyz Litter in Options > Behavior Options, and Female + Female Courtship, Female + Female Mating and Female + Female Litter on the Catz and Bunnyz tabs, to breed these two.'],
  ['storage',{},'The game’s pet storage is not available, so kids cannot be saved.'],['conceive',{},'The game refused this pair, so no kid was made.'],['start',{},'Start the game first.']])assert.equal(await say(refused(code,args)),text,code);
 assert.equal(await say(()=>({ready:false,busy:true,pets:[],room:{most:0,free:0}})),'The game is busy. Press Refresh in a moment.');
 // A game that is not running: nothing to choose, and the line says so.
 const idle=fixture([],{ready:false});await idle.api.open('breed');assert.equal(idle.part('status').textContent,'Start the game first.');assert.equal(idle.input('First parent').disabled,true);assert.equal(idle.input('Set age to').disabled,true);idle.api.dispose();
 // The room line follows the choice and the Case's free slots; Refresh reads them again.
 const f=fixture(cats,{room:{most:4,free:2}});await f.api.open('breed');assert.equal(f.part('room').textContent,'');
 f.choose('Where the kids go','room');assert.equal(f.part('room').textContent,'Room for 2 more now (at most 4 petz out). Kids that do not fit are put away.');
 f.set({room:{most:4,free:0},pets:[cats[0]]});f.button('Refresh').fire('click');await settle();assert.equal(f.part('room').textContent,'No more petz can come out right now: every kid will be put away.');assert.deepEqual(f.input('First parent').children.map(o=>o.value),['','a']);
 f.choose('Where the kids go','case');assert.equal(f.part('room').textContent,'');f.api.dispose();
});
// The tool's refusals and stops travel as codes (browser-breed-tool.js, browser-breed-options.js); each is a sentence of
// the catalog that the window says in its words, a pet's name as given.
test('every refusal and stop of the Breed tool names its sentence in the catalog, said in the window\'s words',async()=>{
 const tool=source('petz/browser-breed-tool.js'),catalog=JSON.parse(readFileSync(new URL('../../web/content/ui-en.json',import.meta.url),'utf8'));
 // A pair's refusal is the code of its pairing (never, needs), thrown as it is; the window's own is start.
 assert.match(tool,/\{code:'never',args:\{first:a\.name,second:b\.name\}\}:\{code:'needs',args:needs\}/);assert.match(tool,/const blocked=pairing\(a\.row,b\.row\);if\(blocked\)refuse\(blocked\.code,blocked\.args\);/);assert.match(source('petz/browser-breed-options.js'),/refused:\{code:'start'/);
 const refusals=[...new Set([...tool.matchAll(/refuse\('([A-Za-z]+)'/g)].map(m=>m[1])),'needs','start'],stops=[...new Set([...tool.matchAll(/stopped='([a-z]+)'|return'([a-z]+)'/g)].map(m=>m[1]??m[2]))];
 assert.deepEqual([refusals.length,stops.sort()],[13,['away','child','conceive','save']]);
 for(const code of refusals)assert.equal(typeof catalog['breed.error.'+code],'string',code);for(const code of stops)assert.equal(typeof catalog['breed.stopped.'+code],'string',code);
 // needs says its boxes in one of three sentences, by whether a pair's rules or a sex's (with its tabs) or both are missing.
 for(const key of ['breed.error.needsTab','breed.error.needsBoth'])assert.deepEqual(Object.keys(catalog[key]),['one','other'],key);
 const marked=FEMALE+' <b>{name}</b>',injected=()=>createBrowserI18n({messages:{'breed.error.pregnant':'{name} expects a litter.'}});
 const say=async(code,i18n)=>{const f=fixture(cats,{answer:(_request,state)=>({...state,refused:{code,args:{name:marked}}}),i18n});await f.api.open('breed');f.choose('First parent','a');f.choose('Second parent','b');const text=await f.press();f.api.dispose();return text;};
 assert.equal(await say('pregnant',injected()),`${marked} expects a litter.`);
 assert.equal(await say('litter',injected()),`${marked} would be the mother, but is caring for a newborn litter. Wait until the litter has grown up.`,'English for a refusal it leaves out');
 assert.equal(await say('pregnant'),`${marked} is already expecting a litter. Choose another parent or wait for the birth.`);
});
test('the window keeps its choices over a result, and its sentences come from the catalog',async()=>{
 const messages={'breed.title':'Pair up','breed.first':'One','breed.second':'Other','breed.make':'Go','breed.petRow':'{name} / {kind} / {sex} / {age}','breed.kind.cat':'feline','breed.male':'he','breed.mother':'Dam is {name}'};
 const f=fixture([pet('id:{a}',MALE+' <b>',false),pet('b',FEMALE,true)],{i18n:createBrowserI18n({messages})});await f.api.open('breed');
 assert.equal(f.container.querySelectorAll('section').find(e=>e.getAttribute('role')==='dialog').getAttribute('aria-label'),'Pair up');
 assert.deepEqual(f.input('One').children[1].textContent,`${MALE} <b> / feline / he / 40`);f.choose('One','id:{a}');f.choose('Other','b');assert.equal(f.part('mother').textContent,`Dam is ${FEMALE}`);
 f.button('Go').fire('click');await settle();assert.deepEqual(f.calls,[{firstId:'id:{a}',secondId:'b',count:1,age:null,sex:null,tree:null,destination:'case'}]);
 assert.deepEqual([f.input('One').value,f.input('Other').value],['id:{a}','b'],'the parents stay chosen for another press');assert.equal(f.button('Go').disabled,false);f.api.dispose();
});

test('the last litter survives a reload and resolves the parents after their room IDs change',async()=>{
 const mother={...cats[1],guid:'a'.repeat(32)},father={...cats[0],guid:'b'.repeat(32)};
 const values=new Map(),storage={getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,value)};
 const first=fixture([father,mother]);first.doc.defaultView.localStorage=storage;
 await first.api.open('breed');first.choose('First parent',father.id);first.choose('Second parent',mother.id);
 first.type('Amount of kids (1–10)',4);first.tick('Set age to');first.type('Age (12–100)',29);
 first.tick('Sex of all kids');first.choose('Sex','half');first.tick('Trim family tree');first.type('Generations above the parents (0–20)',3);
 first.choose('Where the kids go','room');await first.press();first.api.dispose();
 const moved=fixture([{...mother,id:'case:9',away:true},{...father,id:'new-live-id'}]);moved.doc.defaultView.localStorage=storage;
 await moved.api.open('breed');assert.deepEqual(moved.calls,[]);assert.equal(moved.button('Breed').disabled,false);
 await moved.press();assert.deepEqual(moved.calls,[{firstId:'new-live-id',secondId:'case:9',count:4,age:29,sex:'half',tree:3,destination:'room'}]);moved.api.dispose();
 const missing=fixture([father,{...mother,guid:'c'.repeat(32)}]);missing.doc.defaultView.localStorage=storage;
 await missing.api.open('breed');assert.equal(missing.part('first').value,father.id);
 assert.equal(missing.part('second').value,'');assert.equal(missing.button('Breed').disabled,true);missing.api.dispose();
});
test('Multiple male parents checkbox selects one female with two or more males, bumps kid count, reports each kid\'s father, and remembers the selection across reload',async()=>{
 const roster=[
  pet('m1',MALE,false,{guid:'1'.repeat(32)}),
  pet('f1',FEMALE,true,{guid:'2'.repeat(32)}),
  pet('m2',YOUNG_MALE,false,{age:12,away:true,guid:'3'.repeat(32)}),
  pet('m3',OLDER_MALE,false,{guid:'4'.repeat(32)}),
  pet('d1',DOG,false,{species:'dog',guid:'5'.repeat(32)}),
 ];
 const blocked={f1:{d1:dogCat}};
 const values=new Map(),storage={getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,value)};
 const f=fixture(roster,{blocked,answer:(request,state)=>({...state,result:{made:[kid('Calico2',{father:MALE}),kid('Calico3',{father:YOUNG_MALE}),kid('Calico4',{father:OLDER_MALE})],mother:FEMALE,fathers:[MALE,YOUNG_MALE,OLDER_MALE],stopped:null}})});
 f.doc.defaultView.localStorage=storage;
 await f.api.open('breed');
 // If male was first and female second before ticking Multiple male parents, ticking swaps the female into First parent and pre-ticks the male.
 f.choose('First parent','m1');f.choose('Second parent','f1');
 f.tick('Multiple male parents');
 assert.equal(f.part('first').value,'f1');
 assert.deepEqual(f.input('First parent').children.map(o=>o.value),['','f1'],'only females are offered in First parent');
 assert.equal(f.part('fathers').parentElement.hidden,false);
 const fatherBox=id=>{let found=null;const visit=n=>{for(const c of n.children){if(c.dataset?.breedFather===id)found=c;visit(c);}};visit(f.part('fathers'));return found;};
 assert.equal(fatherBox('m1').checked,true,'previous male partner stays ticked');
 assert.equal(f.part('mother').textContent,`Mother: ${FEMALE}. Choose at least two male parents.`);
 assert.equal(f.button('Breed').disabled,true,'needs at least two fathers');
 // Ticking a second and third father automatically bumps Amount of kids from 1 -> 2 -> 3.
 fatherBox('m2').checked=true;fatherBox('m2').fire('change');
 assert.equal(f.input('Amount of kids (1–10)').value,'2');
 assert.equal(f.part('mother').textContent,`Mother: ${FEMALE}. Fathers: ${MALE} and ${YOUNG_MALE}.`);
 assert.equal(f.button('Breed').disabled,false);
 fatherBox('m3').checked=true;fatherBox('m3').fire('change');
 assert.equal(f.input('Amount of kids (1–10)').value,'3');
 assert.equal(f.part('mother').textContent,`Mother: ${FEMALE}. Fathers: ${MALE}, ${YOUNG_MALE} and ${OLDER_MALE}.`);
 // Ticking a blocked cross-kind male shows the Behavior Options boxes to tick and disables Breed.
 assert.equal(fatherBox('d1').parentElement.dataset.breedBlocked,'true');
 fatherBox('d1').checked=true;fatherBox('d1').fire('change');
 assert.equal(f.part('mother').textContent,'Tick Dogz With Catz Courtship, Dogz With Catz Mating and Dogz With Catz Litter in Options > Behavior Options to breed these two.');
 assert.equal(f.button('Breed').disabled,true);
 fatherBox('d1').checked=false;fatherBox('d1').fire('change');
 // Lowering Amount of kids below the number of ticked fathers disables Breed with guidance.
 f.type('Amount of kids (1–10)',2);
 assert.equal(f.part('mother').textContent,'Choose at least 3 kids so each male parent fathers at least one.');
 assert.equal(f.button('Breed').disabled,true);
 f.type('Amount of kids (1–10)',3);
 assert.equal(f.button('Breed').disabled,false);
 const text=await f.press();
 assert.deepEqual(f.calls,[{firstId:'f1',fatherIds:['m1','m2','m3'],count:3,age:null,sex:null,tree:null,destination:'case'}]);
 assert.equal(text,`3 kids of ${FEMALE} with ${MALE}, ${YOUNG_MALE} and ${OLDER_MALE} were made: Calico2 (${MALE}), Calico3 (${YOUNG_MALE}) and Calico4 (${OLDER_MALE}). They are put away and wait in Pick A Pet.`);
 f.api.dispose();

 // Reload with changed room/case IDs restores multi-father mode, female mother, all three fathers, and kid count.
 const reloaded=fixture(roster.map((row,i)=>({...row,id:'new-'+i})),{blocked:{}});
 reloaded.doc.defaultView.localStorage=storage;
 await reloaded.api.open('breed');
 assert.equal(reloaded.input('Multiple male parents').checked,true);
 assert.equal(reloaded.button('Breed').disabled,false);
 await reloaded.press();
 assert.deepEqual(reloaded.calls,[{firstId:'new-1',fatherIds:['new-0','new-2','new-3'],count:3,age:null,sex:null,tree:null,destination:'case'}]);
 reloaded.api.dispose();
});
test('a refused call leaves the last litter intact when browser storage is unavailable',async()=>{
 let refuse=false;
 const f=fixture(cats,{answer:(_request,state)=>refuse?{...state,refused:{code:'start'}}:{...state,result:{made:[kid('Calico2')],mother:FEMALE,father:MALE}}});
 await f.api.open('breed');f.choose('First parent','a');f.choose('Second parent','b');
 f.tick('Trim family tree');f.choose('Family tree','none');await f.press();
 refuse=true;f.type('Amount of kids (1–10)',8);await f.press();
 f.input('Close window').fire('click');await f.api.open('breed');
 assert.equal(f.part('count').value,'1');assert.equal(f.part('tree-on').checked,true);assert.equal(f.part('tree').value,'none');
 assert.deepEqual([f.part('first').value,f.part('second').value],['a','b']);assert.equal(f.calls.length,2);f.api.dispose();
});
test('an unreadable saved selection opens the tool with its defaults',async()=>{
 const f=fixture(cats);f.doc.defaultView.localStorage={getItem:()=>'{bad'};
 await f.api.open('breed');assert.equal(f.part('first').value,'');assert.equal(f.part('count').value,'1');
 assert.equal(f.button('Breed').disabled,true);f.api.dispose();
});

test('the window keeps one line; its Help button, at the right end of the Refresh row, opens the window\'s Help page, and a page without Help gives none',async()=>{
 const asked=[],f=fixture(cats,{help:(page,dialog)=>asked.push([page,dialog])});await f.api.open('breed');
 const dialog=f.container.querySelectorAll('section').find(e=>e.getAttribute('role')==='dialog'),texts=[];const visit=n=>{texts.push(n.textContent);for(const c of n.children)visit(c);};visit(dialog);
 assert.ok(texts.includes('Makes kids of two of your petz at once, with the game’s own breeding.'));
 // What each choice does is in the window's Help page (web/content/help/breed-tool.md).
 for(const moved of ['Any two of your petz','A litter has up to 4 kids','Unticked, every kid is','Unticked, the game draws','Unticked, each kid keeps'])assert.ok(!texts.some(text=>text.startsWith(moved)),moved);
 // No row for Help alone: it shares the window's last row of buttons with Refresh, at its right end, both of the
 // classic size; that row comes last, after the error line, as the window's footer (it stays at the bottom of a
 // window made taller by its size grip).
 const help=f.button('Help'),row=help.parentElement,rows=row.parentElement.children;assert.equal(help.dataset.windowHelp,'breed-tool');
 assert.deepEqual(row.children.map(e=>[e.textContent,e.style.height,e.style.minWidth]),[['Refresh','23px','75px'],['Close','23px','75px'],['Help','23px','75px']]);
 assert.deepEqual([row.style.display,row.style.gap,f.button('Close').style.marginLeft,row.dataset.windowFooter],['flex','6px','auto','true']);
 assert.deepEqual([rows.at(-1),rows.at(-2).getAttribute('role')],[row,'alert']);
 help.fire('click');assert.deepEqual(asked,[['breed-tool',dialog]]);assert.ok(f.overlay(),'Help leaves the window open');f.api.dispose();
 const plain=fixture(cats);await plain.api.open('breed');assert.equal(plain.button('Help'),undefined);assert.deepEqual(plain.button('Refresh').parentElement.children.map(e=>e.textContent),['Refresh','Close']);plain.api.dispose();
});

function target(){const listeners=new Map();return{listeners,addEventListener(type,fn){if(!listeners.has(type))listeners.set(type,new Set());listeners.get(type).add(fn);},removeEventListener(type,fn){listeners.get(type)?.delete(fn);},fire(type,event={}){for(const fn of [...listeners.get(type)??[]])fn(event);}};}
// The menu bar of a window whose resource has the given menus; breed: the page's callback for the Breed window.
function bar(uiConfiguration={},{headers=['File','Options','Web','Help'],main=true,breed=true}={}){
 const doc={...target(),defaultView:target()};
 doc.createElement=tag=>({...target(),tag,ownerDocument:doc,style:{},dataset:{},children:[],disabled:false,offsetLeft:0,setAttribute(){},appendChild(child){child.parentElement=this;this.children.push(child);return child;},remove(){this.parentElement.children=this.parentElement.children.filter(c=>c!==this);},replaceWith(other){const p=this.parentElement;other.parentElement=p;p.children[p.children.indexOf(this)]=other;},contains(node){return node===this||this.children.some(c=>c.contains(node));},querySelector(){return null;},focus(){doc.fire('focusin',{target:this});}});
 const root=doc.createElement('div');root.parentElement={clientHeight:500};
 const menu={},handles=headers.map(()=>({})),sent=[],rows=new Map([[menu,headers.map((text,i)=>({text,children:handles[i],flags:0}))],...handles.map((handle,i)=>[handle,[{text:'Row '+i,id:100+i,flags:0}]])]);let opened=0;
 const platform=createBrowserApplicationMenuPlatform({menuItems:h=>rows.get(h)},{uiConfiguration,optionsPanels:breed?{breed:()=>opened++}:{},sendMessage:(...args)=>sent.push(args)});platform.attachMenu(menu,root,{},{main});
 const header=text=>root.children.find(e=>e.tag==='button'&&e.textContent===text),panel=()=>root.children.find(e=>e.tag==='div');
 return{root,sent,header,panel,names:()=>root.children.filter(e=>e.tag==='button').map(e=>e.textContent),opened:()=>opened};
}
test('Pregnancy loads on keyboard entry and refreshes separately from the breeding pair',async()=>{
 let reads=0;
 const cheats={snapshot:async()=>{reads++;return{ready:true,pets:[cats[1]]};}};
 const f=fixture(cats,{cheats});await f.api.open('breed');
 const [pair,pregnancy]=f.container.querySelectorAll('button').filter(b=>b.getAttribute('role')==='tab');
 assert.equal(reads,0);assert.equal(pair.getAttribute('aria-selected'),'true');
 f.choose('First parent','b');f.choose('Second parent','a');
 pair.fire('keydown',{key:'ArrowRight'});await settle();
 assert.equal(reads,1);assert.equal(pregnancy.getAttribute('aria-selected'),'true');
 assert.equal(f.input('Pet').value,'');f.choose('Pet','b');f.button('Refresh').fire('click');await settle();
 assert.equal(reads,2);assert.equal(f.input('Pet').value,'b');
 pregnancy.fire('keydown',{key:'ArrowLeft'});await settle();
 assert.equal(reads,2);assert.equal(pair.getAttribute('aria-selected'),'true');
 assert.equal(f.input('First parent').value,'b');assert.equal(f.input('Second parent').value,'a');
 assert.deepEqual(f.calls,[]);f.api.dispose();
});

test('a failed Pregnancy refresh clears the live target until a new selection',async()=>{
 const cheats={snapshot:async()=>({ready:true,pets:[{...cats[1],pregnant:true,canStopPregnancy:true}]})};
 const f=fixture(cats,{cheats});await f.api.open('breed');
 f.container.querySelectorAll('button').find(b=>b.dataset.breedTab==='pregnancy').fire('click');await settle();
 f.choose('Pet','b');assert.equal(f.button('Stop Pregnancy').disabled,false);
 cheats.snapshot=async()=>{throw Error('busy');};f.button('Refresh').fire('click');await settle();
 assert.equal(f.input('Pet').value,'');assert.equal(f.button('Stop Pregnancy').disabled,true);f.api.dispose();
});

test('Pregnancy respects existing restrictions without taking away regular breeding',async()=>{
 const base='menu.options.cheat_options';
 for(const key of [base,'command.61202','all']){
  const cheats={control:k=>({hidden:key==='all'&&k.endsWith('_pregnancy'),allowed:k!==key}),snapshot:()=>assert.fail('unavailable pregnancy controls read pet data')};
  const f=fixture(cats,{cheats});await f.api.open('breed');
  assert.ok(!f.container.querySelectorAll('button').some(b=>b.dataset.breedTab==='pregnancy'));
  f.choose('First parent','b');f.choose('Second parent','a');assert.equal(f.button('Breed').disabled,false);f.api.dispose();
 }
 const f=fixture(cats,{cheats:{snapshot:async()=>({ready:true,pets:[cats[1]]}),control:k=>({hidden:k===base+'.speed_up_pregnancy',allowed:true})}});
 await f.api.open('breed');f.container.querySelectorAll('button').find(b=>b.dataset.breedTab==='pregnancy').fire('click');await settle();
 assert.ok(!f.input('Advance By')&&!f.button('Speed Up Pregnancy'));assert.ok(f.button('Stop Pregnancy'));f.api.dispose();
});

test('the main menu bar has Tools after Options, with Breed... as its row; the row asks the page for the window and sends the game nothing',()=>{
 const f=bar();assert.deepEqual(f.names(),['File','Options','Tools','Web','Help']);
 const tools=f.header('Tools');assert.equal(tools.dataset.uiControl,'menu.tools');assert.equal(tools.dataset.uiCommand,undefined);assert.equal(tools.disabled,false);
 tools.fire('click');const rows=f.panel().children;assert.deepEqual(rows.map(row=>[row.textContent,row.dataset.uiControl,row.dataset.uiCommand,row.dataset.portCommand,row.disabled]),[['Breed...','menu.tools.breed','61208','breed',false]]);
 rows[0].fire('click');assert.equal(f.opened(),1);assert.equal(f.panel(),undefined,'the menu closes');assert.deepEqual(f.sent,[],'no window message: the game\'s window procedure does not know this menu');
 // The other menus still open as before.
 f.header('Options').fire('click');assert.deepEqual(f.panel().children.map(row=>row.textContent),['Row 1']);assert.ok(f.sent.some(([,message])=>message===0x117));
 // Where Tools goes when the resource's menus differ, and where it is not: another window's bar, a game without the window.
 assert.deepEqual(bar({hidden:['menu.options']}).names(),['File','Tools','Web','Help']);assert.deepEqual(bar({},{headers:['File','Options']}).names(),['File','Options','Tools']);assert.deepEqual(bar({},{headers:['File']}).names(),['File','Tools']);
 assert.deepEqual(bar({},{main:false}).names(),['File','Options','Web','Help']);assert.deepEqual(bar({},{breed:false}).names(),['File','Options','Web','Help']);
});
test('PETZ_UI_HIDDEN and PETZ_UI_DISABLED restrict Tools > Breed by its own keys and by the two pair cheats\' earlier keys, not by Cheat Options as a whole',()=>{
 assert.deepEqual(BROWSER_BREED_COMMAND,{id:61208,text:'Breed...',parent:'menu.tools',earlier:['menu.options.cheat_options.love','menu.options.cheat_options.make_pregnant']});assert.deepEqual(browserBreedKeys(),['menu.tools','menu.tools.breed','command.61208']);
 const own=browserBreedKeys(),earlier=BROWSER_BREED_COMMAND.earlier,state=config=>browserBreedState(createUiAvailability(config),config);
 assert.deepEqual(state({}),{hidden:false,allowed:true});
 for(const key of [...own,...earlier,'menu']){
  assert.deepEqual(state({hidden:[key]}),{hidden:true,allowed:false},key);assert.deepEqual(state({disabled:[key]}),{hidden:false,allowed:false},key);
  assert.deepEqual(bar({hidden:[key]}).names().includes('Tools'),false,key+' hidden: no Tools menu');
  const f=bar({disabled:[key]}),tools=f.header('Tools');
  if(key==='menu.tools'||key==='menu'){assert.equal(tools.disabled,true,key);tools.fire('click');assert.equal(f.panel(),undefined);}
  else{assert.equal(tools.disabled,false,key);tools.fire('click');const row=f.panel().children[0];assert.equal(row.disabled,true,key);row.fire('click');}
  assert.equal(f.opened(),0,key);
 }
 for(const key of ['menu.options','menu.options.cheat_options','command.61202','menu.options.cheat_options.finish_pregnancy'])for(const list of ['hidden','disabled']){assert.deepEqual(state({[list]:[key]}),{hidden:false,allowed:true},key);const f=bar({[list]:[key]});f.header('Tools').fire('click');f.panel().children[0].fire('click');assert.equal(f.opened(),1,key);}
});
test('the window is wired: the page\'s gate and panel service, the worker commands, the served files; the pair cheats are out of the Cheat Options window and Oddballz has no Tools menu',()=>{
 const page=source('petz/native-application-page.js'),app=source('petz/browser-native-application.js'),worker=source('petz/browser-native-application-worker.js'),host=source('petz/browser-native-application-host.js'),cheat=source('petz/browser-cheat-panel.js');
 assert.match(page,/kind==='breed'\?!browserBreedState\(availability,uiConfiguration\)\.allowed:/);assert.match(page,/breed:\{snapshot:\(\)=>application\.breedOptions\.snapshot\(\),apply:value=>application\.breedOptions\.apply\(value\)\}/);
 assert.match(app,/breed:\(\)=>onOptionsRequest\('breed'\)/);assert.match(app,/allowed:\(\)=>browserBreedState\(cheatPolicy,uiConfiguration\)\.allowed/);assert.match(app,/tool:createBrowserBreedTool\(world,\{live:cheatPets\.live,drive:cheatDrive,kidNames:createBrowserKidNames\(\)\}\)/);assert.match(app,/cheatOptions,breedOptions,/);
 assert.match(worker,/breedSnapshot:\(\)=>application\.breedOptions\.snapshot\(\)/);assert.match(worker,/breedApply:value=>application\.breedOptions\.apply\(value\)/);assert.match(host,/breedOptions:\{snapshot:\(\)=>command\('breedSnapshot'\),apply:value=>command\('breedApply',value\)\}/);
 // The source server answers every file of web/petz at the address of its own path (web_files in server/shared/server.py).
 for(const name of ['browser-breed-options.js','browser-breed-tool.js','browser-breed-panel.js'])assert.ok(existsSync(new URL('../../web/petz/'+name,import.meta.url)),name);
 // The kids' names, which the tool's service in the worker fetches (browser-pet-names.js), are served beside the dice's lists:
 // the server answers the files of web/content/pet-names the same way.
 assert.ok(BROWSER_KID_NAMES_FILE.startsWith('/content/pet-names/')&&existsSync(new URL('../../web'+BROWSER_KID_NAMES_FILE,import.meta.url)),BROWSER_KID_NAMES_FILE);
 assert.doesNotMatch(cheat,/'love'|'make-pregnant'|cheats\.pair|litterSize|'finish-pregnancy'|'stop-pregnancy'|'speed-up-pregnancy'/);
 // The page side loads the light modules only: the tool and its native modules stay in the game's worker.
 assert.doesNotMatch(source('petz/browser-breed-panel.js'),/browser-breed-tool\.js'|native-/);assert.doesNotMatch(source('petz/browser-breed-options.js'),/^import /m);
 assert.doesNotMatch(source('oddballz/app.js'),/breed:\s*\(/);
});
