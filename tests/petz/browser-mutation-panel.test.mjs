// Options > Mutation Options (port addition): a window of its own (browser-mutation-panel.js), not a tab of Behavior
// Options. A note, then one group box with a line for each mutation of native-mutation-rates.js: its name, the classic
// sunken number box of the port's other number fields (21 by 60 pixels) with "%" after it, the "(Reframed)" mark of the
// one mutation only the port has, and a "?" in the last column. A change applies at once and is the game's chance,
// Cancel restores the opening chances, the caption's X and Escape keep them. Then the stored record
// (browser-mutation-options.js), its reset and backup, and the wiring from the menu row to the game.
import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {createBrowserOptionsPanels} from '../../web/petz/browser-options-panels.js';
import {createBrowserHexSettings,BROWSER_HEX_OPTIONS_KEY} from '../../web/petz/browser-hex-options.js';
import {createBrowserMutationSettings,BROWSER_MUTATION_OPTIONS_KEY} from '../../web/petz/browser-mutation-options.js';
import {MUTATION_DEFAULTS,mutationRate} from '../../web/petz/native-mutation-rates.js';
const settle=()=>new Promise(resolve=>setImmediate(resolve));
const source=name=>readFileSync(new URL('../../web/'+name,import.meta.url),'utf8');
const catalog=JSON.parse(source('content/ui-en.json'));
function dom(){
 const doc={activeElement:null,adoptedStyleSheets:[],defaultView:{navigator:{},CSSStyleSheet:class{replaceSync(text){this.text=text;}}}};
 doc.createElement=tag=>({tag,ownerDocument:doc,style:{},dataset:{},attributes:{},children:[],listeners:new Map(),disabled:false,checked:false,tabIndex:0,value:'',textContent:'',parentElement:null,
  setAttribute(k,v){this.attributes[k]=v;},getAttribute(k){return this.attributes[k];},appendChild(child){child.parentElement=this;this.children.push(child);return child;},remove(){if(this.parentElement)this.parentElement.children=this.parentElement.children.filter(c=>c!==this);this.parentElement=null;},
  get isConnected(){return this===doc.root||Boolean(this.parentElement?.isConnected);},addEventListener(type,fn){if(!this.listeners.has(type))this.listeners.set(type,[]);this.listeners.get(type).push(fn);},
  fire(type,event={}){event.preventDefault??=()=>{event.prevented=true;};event.stopPropagation??=()=>{event.stopped=true;};for(const fn of this.listeners.get(type)??[])fn(event);return event;},
  focus(){doc.activeElement=this;},querySelectorAll(selector){const tags=selector.split(','),out=[];const visit=n=>{for(const c of n.children){if(tags.includes(c.tag))out.push(c);visit(c);}};visit(this);return out;}});
 doc.root=doc.createElement('main');return{doc,container:doc.root};
}
// The game's side as browser-native-application.js gives it (browserMutationOptions): the stored chances.
function fixture({help=null,hex=null}={}){
 const f=dom(),values=new Map(),storage={getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,String(value))};
 const settings=createBrowserMutationSettings({storage}),applied=[];
 const mutations={snapshot:async()=>settings.snapshot(),apply:async value=>{applied.push({...value});settings.apply(value);return settings.snapshot();}};
 const api=createBrowserOptionsPanels({container:f.container,mutations,hex,help,onError:()=>{}});
 const overlay=()=>f.container.children.find(e=>e.dataset.browserOptions),dialog=()=>overlay()?.children.find(e=>e.getAttribute('role')==='dialog');
 const every=()=>{const out=[];const visit=n=>{for(const c of n.children){out.push(c);visit(c);}};if(dialog())visit(dialog());return out;};
 const button=name=>every().find(e=>e.tag==='button'&&e.textContent===name),box=key=>every().find(e=>e.tag==='input'&&e.dataset.mutation===key);
 const grid=()=>every().find(e=>e.style.display==='grid'),type=(key,text)=>{const e=box(key);e.value=text;e.fire('change');};
 return{...f,api,values,settings,mutations,applied,overlay,dialog,every,button,box,grid,type};
}
test('Reframed Hex settings edit one part at a time and preserve the opening values on Cancel',async()=>{
 let record=null;const storage={getItem:()=>record,setItem:(key,value)=>{record=value;}};
 const load=()=>createBrowserHexSettings({storage,palettes:()=>[]}),f=fixture({hex:load().service});
 const field=key=>f.every().find(element=>element.dataset.reframedHex===key);
 const set=(key,value)=>{const box=field(key);box.value=value;box.fire('change');};
 await f.api.open('hex');
 const mark=f.every().find(e=>e.dataset.reframed==='true');
 assert.equal(mark.textContent,'(Reframed)');
 assert.equal(field('eyePairs').getAttribute('aria-describedby'),mark.id);
 assert.equal(field('eyePairs').className,'nd-edit nd-sunken');
 assert.equal(field('eyeY').value,'-110');
 set('eyePairs','2');set('eyeY','-201');assert.equal(field('eyeY').value,'-110');
 set('eyeY','-120');set('part','heads');set('heads','3');set('headX','90');
 set('part','tails');set('tails','5');assert.equal(field('tails').value,'1');set('tails','4');
 set('tailScale','24');assert.equal(field('tailScale').value,'100');set('tailScale','25');
 set('part','opacity');set('ballOpacity','80');set('addBallOpacity','0');set('index','511');set('opacity','25');
 set('index','512');assert.equal(field('index').value,'511');
 set('index','0');assert.equal(field('opacity').value,'');set('opacity','100');
 set('index','511');assert.equal(field('opacity').value,'25');field('opacity').value='45';
 f.every().find(e=>e.className==='nd-close').fire('click');await settle();
 const saved={eyePairs:2,eyeY:-120,heads:3,headX:90,tails:4,tailScale:25,ballOpacity:80,addBallOpacity:0,opacity:{0:100,511:45}};
 assert.deepEqual(load().options.reframed,saved);
 await f.api.open('hex');set('part','opacity');set('index','511');f.button('Clear Ball').fire('click');await settle();
 assert.deepEqual(load().options.reframed.opacity,{0:100});
 set('part','heads');f.button('Defaults').fire('click');await settle();
 assert.equal(load().options.reframed.heads,undefined);assert.equal(load().options.reframed.headX,undefined);
 f.button('Cancel').fire('click');await settle();
 assert.deepEqual(load().options.reframed,saved);
 f.api.dispose();
});

test('Hex Options saves all choices, restores them on Cancel, and keeps the default palette when its file is disabled',async()=>{
 let record=null,palettes=['Blue'];const storage={getItem:key=>key===BROWSER_HEX_OPTIONS_KEY?record:null,setItem:(key,value)=>{assert.equal(key,BROWSER_HEX_OPTIONS_KEY);record=value;}};
 const load=()=>createBrowserHexSettings({storage,palettes:()=>palettes}),{service,options}=load(),asked=[];
 const f=fixture({hex:service,help:page=>asked.push(page)}),field=name=>f.every().find(e=>e.getAttribute('aria-label')===name);
 const toggle=name=>{const box=field(name);box.checked=!box.checked;box.fire('change');};
 await f.api.open('hex');
 assert.equal(f.dialog().getAttribute('aria-label'),'Hex Options');
 assert.deepEqual(options,{enablePaletteSwaps:true,defaultPalette:'',unlockPalette:false,tweakEyelidColors:false});
 assert.deepEqual(f.every().filter(e=>e.tag==='legend').map(e=>e.textContent),['Palettes','Breeding','Appearance']);
 for(const name of ['Textured Irises','Enable Transparency'])assert.equal(field(name),undefined);
 f.button('Help').fire('click');assert.deepEqual(asked,['hex-options']);
 const select=field('Default Palette');assert.equal(select.className,'nd-combo');assert.deepEqual(select.children.map(e=>e.textContent),['Game Palette','Blue']);
 select.value='Blue';select.fire('change');
 for(const name of ['Unlock Palette','Use Alternate Eyelid Gene Colors'])toggle(name);
 f.every().find(e=>e.className==='nd-close').fire('click');await settle();
 assert.equal(f.overlay(),undefined);assert.deepEqual(load().options,{enablePaletteSwaps:true,defaultPalette:'Blue',unlockPalette:true,tweakEyelidColors:true});
 palettes=[];await f.api.open('hex');
 assert.equal(field('Default Palette').children.at(-1).textContent,'Blue (Unavailable)');
 toggle('Enable Palette Swaps');assert.equal(field('Default Palette').disabled,true);await settle();assert.equal(options.enablePaletteSwaps,false);
 toggle('Unlock Palette');f.button('Cancel').fire('click');await settle();
 assert.equal(f.overlay(),undefined);assert.equal(load().options.enablePaletteSwaps,true);assert.equal(load().options.unlockPalette,true);
 await f.api.open('hex');toggle('Use Alternate Eyelid Gene Colors');f.dialog().fire('keydown',{key:'Enter',target:field('Use Alternate Eyelid Gene Colors')});await settle();
 assert.equal(f.overlay(),undefined);assert.equal(load().options.tweakEyelidColors,false);
 assert.throws(()=>service.apply({...options,texturedIrises:true}),TypeError);
 assert.throws(()=>service.apply({...options,defaultPalette:'../Blue'}),TypeError);
 record='{';assert.equal(load().options.defaultPalette,'');
 f.api.dispose();
});

const NAMES=['Eye Color','Eyelid Color','Coat Color 1','Coat Color 2','Coat Color 3','Coat Color 4','Markings','Spots','Eye Shade','Odd Eyes'];

test('Mutation Options is a window of its own: a note, then one group box with a line for each mutation, no tabs and no fixed height',async()=>{
 const f=fixture();await f.api.open('mutation');
 assert.equal(f.overlay().dataset.browserOptions,'mutation');assert.equal(f.dialog().getAttribute('aria-label'),'Mutation Options');
 assert.equal(f.dialog().style.height,undefined,'as tall as its lines');
 assert.ok(!f.every().some(e=>['tab','tablist','tabpanel'].includes(e.getAttribute('role'))),'no tabs');
 const body=f.dialog().children[1],[note,group]=body.children;
 assert.deepEqual([note.tag,note.textContent],['p',catalog['mutation.note']]);
 assert.deepEqual([group.tag,group.children[0].tag,group.children[0].textContent,group.children[1]],['fieldset','legend','Mutation Chances',f.grid()]);
 assert.deepEqual(f.every().filter(e=>e.tag==='label').map(e=>e.textContent),NAMES);
 assert.deepEqual(f.every().filter(e=>e.tag==='input').map(e=>e.dataset.mutation),Object.keys(MUTATION_DEFAULTS),'in the order of native-mutation-rates.js');
 assert.deepEqual(f.every().filter(e=>e.tag==='input').map(e=>e.value),Object.values(MUTATION_DEFAULTS).map(String),'the default chances');
 f.api.dispose();
});

test('one grid: names, classic number boxes of 21 by 60 pixels with "%" after them, the mark of Odd Eyes and every "?" each in a column of their own',async()=>{
 const f=fixture();await f.api.open('mutation');const grid=f.grid();
 assert.deepEqual([grid.style.gridTemplateColumns,grid.style.alignItems],['minmax(0,max-content) 60px max-content 1fr max-content','center']);
 for(const [key,standard] of Object.entries(MUTATION_DEFAULTS)){
  const box=f.box(key),at=grid.children.indexOf(box),label=grid.children[at-1],percent=grid.children[at+1],marked=key==='heterochromia';
  assert.deepEqual([label.tag,label.attributes.for,box.id],['label','mutation-rate-'+key,'mutation-rate-'+key],key);
  // The classic edit box of Tools > Breed's number fields: without its classes the page's rule for every input drew a
  // tall, rounded box too narrow for "100".
  assert.deepEqual([box.type,box.className,box.min,box.max,box.step,box.style.font,box.style.height,box.style.width],['number','nd-edit nd-sunken','0','100','1','inherit','21px','60px'],key);
  assert.deepEqual([box.getAttribute('aria-label'),box.value,box.disabled],[label.textContent,String(standard),false],key);
  assert.deepEqual([percent.tag,percent.textContent],['span','%'],key);
  if(marked){const mark=grid.children[at+2];assert.deepEqual([mark.textContent,mark.dataset.reframed,mark.id,mark.style.gridColumn,mark.style.marginLeft],['(Reframed)','true','mutation-reframed','4','auto']);assert.equal(box.getAttribute('aria-describedby'),mark.id);}
  else assert.equal(box.getAttribute('aria-describedby'),undefined,key);
  const info=grid.children[at+(marked?3:2)];
  assert.deepEqual([info.tag,info.textContent,info.className,info.style.gridColumn,info.style.width,info.style.height,info.style.padding],['button','?','nd-push','5','17px','15px','0'],key);
 }
 assert.equal(f.every().filter(e=>e.dataset.reframed==='true').length,1,'only Odd Eyes is the port\'s own');
 f.api.dispose();
});

test('a whole number from 0 to 100 applies at once and is the game\'s chance; anything else shows the chance again',async()=>{
 const f=fixture();await f.api.open('mutation');
 f.type('14','55');await settle();
 assert.equal(f.settings.snapshot()[14],55);assert.deepEqual(JSON.parse(f.values.get(BROWSER_MUTATION_OPTIONS_KEY)),{version:1,rates:{...MUTATION_DEFAULTS,14:55}});
 assert.deepEqual(f.applied,[{...MUTATION_DEFAULTS,14:55}],'the window sends every chance');
 for(const text of ['','-1','101','12.5','abc','1e2']){f.type('14',text);await settle();assert.equal(f.box('14').value,'55',JSON.stringify(text));}
 assert.equal(f.applied.length,1,'nothing more is sent');
 f.type('heterochromia',' 007 ');await settle();assert.equal(f.box('heterochromia').value,'7');assert.equal(f.settings.snapshot().heterochromia,7);
 f.type('eyeShade','0');f.type('20','100');await settle();assert.deepEqual([f.settings.snapshot().eyeShade,f.settings.snapshot()[20]],[0,100]);
 f.type('20','100');await settle();assert.equal(f.applied.length,3,'the same chance again sends nothing');
 f.api.dispose();
});

test('Cancel restores the opening chances; the caption X, Escape and another window keep them, a number typed and not yet entered too',async()=>{
 const g=fixture();await g.api.open('mutation');g.button('Cancel').fire('click');await settle();assert.equal(g.overlay(),undefined);assert.equal(g.applied.length,0,'nothing changed: nothing is sent');
 const f=fixture();f.settings.apply({12:30});
 await f.api.open('mutation');assert.deepEqual([f.button('OK')?.className,f.button('Close')?.className,f.button('Cancel')?.className],['nd-push',undefined,'nd-push']);assert.equal(f.box('12').value,'30');
 f.type('12','40');f.type('19','0');await settle();assert.deepEqual([f.settings.snapshot()[12],f.settings.snapshot()[19]],[40,0]);
 f.button('Cancel').fire('click');await settle();assert.equal(f.overlay(),undefined);assert.deepEqual(f.settings.snapshot(),{...MUTATION_DEFAULTS,12:30},'the opening chances');
 await f.api.open('mutation');f.type('13','50');await settle();f.overlay().fire('keydown',{key:'Escape'});await settle();assert.equal(f.overlay(),undefined);assert.equal(f.settings.snapshot()[13],50,'Escape keeps');
 await f.api.open('mutation');f.box('16').value='75';f.overlay().fire('keydown',{key:'Escape'});await settle();assert.equal(f.overlay(),undefined);assert.equal(f.settings.snapshot()[16],75,'a number typed and not yet entered is kept too');
 await f.api.open('mutation');f.box('17').value='101';f.every().find(e=>e.className==='nd-close').fire('click');await settle();assert.equal(f.overlay(),undefined);assert.equal(f.settings.snapshot()[17],10,'the caption X keeps no number that is not a chance');
 await f.api.open('mutation');f.type('15','5');await f.api.open('mutation');assert.equal(f.settings.snapshot()[15],5,'another window opened over it keeps too');assert.equal(f.box('15').value,'5');f.api.dispose();
});

// Numbers typed quickly, through the worker: one write at a time, and the game ends with the last chance.
test('quick changes while a write is under way end in the last chance; Cancel queues the opening chances behind it and allows retry if restoring fails',async()=>{
 const f=fixture(),apply=f.mutations.apply,pending=[];f.mutations.apply=value=>new Promise((resolve,reject)=>pending.push({save:()=>resolve(apply(value)),reject}));
 await f.api.open('mutation');
 f.type('12','1');await settle();assert.equal(pending.length,1);
 for(let i=2;i<=6;i++)f.type('12',String(i));
 await settle();assert.equal(pending.length,1,'the later changes wait');pending.shift().save();await settle();assert.equal(pending.length,1,'then one write');
 f.button('Cancel').fire('click');await settle();assert.equal(f.box('12').disabled,true);assert.equal(f.dialog().getAttribute('aria-busy'),'true');
 pending.shift().save();await settle();assert.equal(f.settings.snapshot()[12],6,'the last change');
 pending.shift().reject(Error('Write failed'));await settle();
 assert.equal(f.every().find(e=>e.getAttribute('role')==='alert').textContent,'Write failed');assert.equal(f.box('12').disabled,false);assert.equal(f.dialog().getAttribute('aria-busy'),'false');
 f.button('Cancel').fire('click');await settle();pending.shift().save();await settle();
 assert.equal(f.overlay(),undefined);assert.equal(f.settings.snapshot()[12],10,'the opening chance');f.api.dispose();
});

test('every "?" shows and hides a box under its line, in the ToolTip colours: what can come out different and the default chance; it changes no chance',async()=>{
 const f=fixture();await f.api.open('mutation');
 for(const [key,standard] of Object.entries(MUTATION_DEFAULTS)){
  const b=f.every().find(e=>e.dataset.mutationInfo===key),about=f.every().find(e=>e.id===b.getAttribute('aria-controls'));
  assert.equal(b.getAttribute('aria-label'),'About '+catalog['mutation.'+key]);
  assert.deepEqual([about.hidden,about.style.display,b.getAttribute('aria-expanded'),about.style.gridColumn,about.style.background,about.style.border],[true,'none','false','1 / -1','#ffffe1','1px solid #000'],key);
  assert.deepEqual(about.children.map(e=>e.textContent),[catalog['mutation.info.'+key],`Default chance: ${standard}%.`],key);
  assert.equal(about.parentElement,f.grid());assert.equal(f.grid().children.indexOf(about),f.grid().children.indexOf(b)+1,'under its line');
  assert.equal(b.fire('click').prevented,true);assert.deepEqual([about.hidden,about.style.display,b.getAttribute('aria-expanded')],[false,'block','true'],key);
  b.fire('click');assert.deepEqual([about.hidden,about.style.display,b.getAttribute('aria-expanded')],[true,'none','false'],key);
 }
 await settle();assert.equal(f.applied.length,0,'no chance was sent');f.api.dispose();
});

test('the text says in a player\'s words what can come out different in a kitten or puppy, in one or two sentences',()=>{
 assert.deepEqual(Object.keys(MUTATION_DEFAULTS).map(key=>catalog['mutation.'+key]),NAMES);
 for(const key of Object.keys(MUTATION_DEFAULTS)){
  const text=catalog['mutation.info.'+key];assert.match(text,/kitten or puppy/,key);assert.ok(text.split(/(?<=\.) /).length<=2,key);
  assert.doesNotMatch(catalog['mutation.'+key]+' '+text,/gene|maternal|reroll|palette|phase|index|allele|chromosome/i,key);
 }
 assert.match(catalog['mutation.note'],/kitten or puppy/);assert.match(catalog['mutation.note'],/Tools > Breed/);assert.equal(catalog['mutation.default'],'Default chance: {rate}%.');
 assert.deepEqual([catalog['menu.options.mutation'],catalog['mutation.title'],catalog['mutation.cancel']],['Mutation Options...','Mutation Options','Cancel']);
 assert.equal(catalog['behavior.tab.mutations'],undefined,'Behavior Options has no Mutations tab');
});

test('the window keeps one note, and its Help button, after Cancel on its row, opens the window\'s Help page; a failed read leaves the boxes disabled and says why',async()=>{
 const asked=[],f=fixture({help:(page,dialog)=>asked.push([page,dialog])});await f.api.open('mutation');
 const row=f.button('Help').parentElement;assert.deepEqual(row.children.map(e=>[e.textContent,e.style.height,e.style.minWidth]),[['OK','23px','75px'],['Cancel','23px','75px'],['Help','23px','75px']]);
 f.button('Help').fire('click');assert.deepEqual(asked,[['mutation-options',f.dialog()]]);assert.ok(f.overlay(),'Help leaves the window open');f.api.dispose();
 const g=dom(),failing=createBrowserOptionsPanels({container:g.container,mutations:{snapshot:async()=>{throw Error('read unavailable');},apply:async()=>{}},onError:()=>{}});
 await failing.open('mutation');const every=[];const visit=n=>{for(const c of n.children){every.push(c);visit(c);}};visit(g.container);
 assert.equal(every.filter(e=>e.tag==='input').length,10);assert.ok(every.filter(e=>e.tag==='input').every(box=>box.disabled===true));assert.ok(every.some(e=>e.getAttribute('role')==='alert'&&/read unavailable/.test(e.textContent)));
 every.find(e=>e.tag==='button'&&e.textContent==='Cancel').fire('click');await settle();assert.equal(g.container.children.some(e=>e.dataset.browserOptions),false);
});

test('the stored chances: one versioned record a browser; a record that cannot be read counts as the defaults, a rate out of range as its default; a value that is no chance is refused',()=>{
 assert.equal(BROWSER_MUTATION_OPTIONS_KEY,'petz-port.mutation-options');
 const make=text=>{const values=new Map(text===undefined?[]:[[BROWSER_MUTATION_OPTIONS_KEY,text]]);return{values,settings:createBrowserMutationSettings({storage:{getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,String(value))}})};};
 assert.deepEqual(make().settings.snapshot(),{...MUTATION_DEFAULTS});
 for(const text of ['not json','null','{"version":2,"rates":{"12":50}}','{"rates":{"12":50}}'])assert.deepEqual(make(text).settings.snapshot(),{...MUTATION_DEFAULTS},text);
 assert.deepEqual(make(JSON.stringify({version:1,rates:{12:50,13:101,14:-1,15:2.5,16:'7',heterochromia:0,other:3}})).settings.snapshot(),{...MUTATION_DEFAULTS,12:50,heterochromia:0});
 const {values,settings}=make(),heard=[];settings.subscribe(rates=>heard.push(rates));
 for(const value of [null,7,{12:101},{12:-1},{12:1.5},{12:'5'},{gene:5},{eyeShade:null}])assert.throws(()=>settings.apply(value),TypeError,JSON.stringify(value));
 assert.equal(values.size,0,'nothing is written');assert.equal(heard.length,0);
 settings.apply({eyeShade:35});assert.deepEqual(JSON.parse(values.get(BROWSER_MUTATION_OPTIONS_KEY)),{version:1,rates:{...MUTATION_DEFAULTS,eyeShade:35}});assert.deepEqual(heard,[{...MUTATION_DEFAULTS,eyeShade:35}]);
 settings.apply({eyeShade:35});assert.equal(heard.length,1,'the same chances again: no write and no listener');
 const copy=settings.snapshot();copy.eyeShade=99;assert.equal(settings.snapshot().eyeShade,35,'a snapshot is a copy');
 assert.equal(make(values.get(BROWSER_MUTATION_OPTIONS_KEY)).settings.snapshot().eyeShade,35,'read back');
});

test('the game reads the chances it publishes; Reset Game removes the record and Back Up carries it, like the other petz-port settings',async()=>{
 // As browser-native-application.js publishes them: world.nativeMutationRates, read by mutationRate.
 const world={},settings=createBrowserMutationSettings();world.nativeMutationRates=settings.snapshot();settings.subscribe(rates=>{world.nativeMutationRates=rates;});
 settings.apply({heterochromia:0,12:100});assert.deepEqual([mutationRate(world,'heterochromia'),mutationRate(world,12),mutationRate(world,'eyeShade')],[0,100,20]);
 const {resetBrowserGame}=await import('../../web/petz/browser-game-reset.js'),{browserSettingsBackupKey}=await import('../../web/petz/browser-player-backup.js');
 const map=new Map([[BROWSER_MUTATION_OPTIONS_KEY,JSON.stringify({version:1,rates:{12:50}})],['unrelated','kept']]),storage={get length(){return map.size;},key:i=>[...map.keys()][i]??null,getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,String(v)),removeItem:k=>map.delete(k)};
 let reloaded=0;assert.equal(await resetBrowserGame({scope:'rooms',storage,close:async()=>true,reload:()=>{reloaded++;}}),true);
 assert.deepEqual([...map],[['unrelated','kept']]);assert.equal(reloaded,1);assert.equal(browserSettingsBackupKey(BROWSER_MUTATION_OPTIONS_KEY),true);
});

test('the window is wired: menu row 61211 after Behavior Options, the page panel, the worker commands, the game\'s chances, the reset key and the served files',()=>{
 const menu=source('shared/browser-application-menu-platform.js'),page=source('petz/native-application-page.js'),worker=source('petz/browser-native-application-worker.js'),host=source('petz/browser-native-application-host.js'),application=source('petz/browser-native-application.js'),reset=source('petz/browser-game-reset.js'),panels=source('petz/browser-options-panels.js');
 assert.match(menu,/\['behavior',61207,'Behavior Options\.\.\.'\],\['mutation',61211,'Mutation Options\.\.\.'\]/);assert.match(menu,/'behavior_options','mutation_options','hex_options','keybind_options'/);
 assert.match(page,/'keybind','mutation','hex'\]\.includes\(kind\)/);assert.match(page,/mutation:61211,hex:61214\}/);assert.match(page,/mutations:\{snapshot:\(\)=>application\.mutationOptions\.snapshot\(\),apply:value=>application\.mutationOptions\.apply\(value\)\}/);
 assert.match(application,/mutation:\(\)=>onOptionsRequest\('mutation'\)/);assert.match(application,/mutationOptions:browserMutationOptions/);
 assert.match(application,/world\.nativeMutationOptions=createBrowserMutationSettings\(\{storage:optionStorage\}\);const publishMutationRates=rates=>\{world\.nativeMutationRates=rates;\};publishMutationRates\(world\.nativeMutationOptions\.snapshot\(\)\);world\.nativeMutationOptions\.subscribe\(publishMutationRates\);/);
 assert.match(worker,/mutationSnapshot:\(\)=>application\.mutationOptions\.snapshot\(\)/);assert.match(worker,/mutationApply:value=>application\.mutationOptions\.apply\(value\)/);assert.match(host,/mutationOptions:\{snapshot:\(\)=>command\('mutationSnapshot'\),apply:value=>command\('mutationApply',value\)\}/);
 assert.match(reset,/key==='petz-port\.mutation-options'/);
 assert.match(panels,/footer\(p,\{cancel:true,cancelLabel:t\('mutation\.cancel'\),help:'mutation-options'\}\)/);
 // Behavior Options is as it was before the chances: no Mutations tab, no number box, no chance in its record.
 for(const name of ['petz/browser-behavior-panel.js','petz/browser-behavior-options.js'])assert.doesNotMatch(source(name),/mutation/i,name);
 assert.doesNotMatch(application,/nativeBehaviorOptions\.mutations/);
 // The source server answers every file of web/petz at the address of its own path (web_files in server/shared/server.py).
 for(const name of ['native-mutation-rates.js','browser-mutation-options.js','browser-mutation-panel.js'])assert.ok(existsSync(new URL('../../web/petz/'+name,import.meta.url)),name);
});
