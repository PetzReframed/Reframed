import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createBrowserLicenceDialog,validateBrowserHelpMenu} from '../../web/petz/browser-help-content.js';
import {createBrowserModService} from '../../web/petz/browser-mod-service.js';
import {buildPack,buildArchive,skinBmp,ENGINE} from './mod-pack-fixture.mjs';
import {idbModel} from '../shared/mod-music-idb-model.mjs';
function dom(){
 const doc={activeElement:null,adoptedStyleSheets:[],defaultView:{navigator:{clipboard:{writeText:async()=>{}}},CSSStyleSheet:class{replaceSync(text){this.text=text;}}}};
 doc.createElement=tag=>({tag,ownerDocument:doc,style:{},dataset:{},attributes:{},children:[],listeners:new Map(),disabled:false,checked:false,tabIndex:0,value:'',textContent:'',parentElement:null,
  append(...items){for(const item of items)this.appendChild(item);},setAttribute(k,v){this.attributes[k]=v;},getAttribute(k){return this.attributes[k];},appendChild(child){child.parentElement=this;this.children.push(child);return child;},remove(){if(this.parentElement)this.parentElement.children=this.parentElement.children.filter(c=>c!==this);this.parentElement=null;},
  get isConnected(){return this===doc.root||Boolean(this.parentElement?.isConnected);},addEventListener(type,fn){if(!this.listeners.has(type))this.listeners.set(type,[]);this.listeners.get(type).push(fn);},
  fire(type,event={}){event.preventDefault??=()=>{event.prevented=true;};event.stopPropagation??=()=>{event.stopped=true;};for(const fn of this.listeners.get(type)??[])fn(event);return event;},
  focus(){doc.activeElement=this;},select(){this.selected=true;},querySelectorAll(selector){const tags=selector.split(','),out=[];const visit=n=>{for(const c of n.children){if(tags.includes(c.tag))out.push(c);visit(c);}};visit(this);return out;}});
 doc.root=doc.createElement('main');const prior=doc.createElement('button');doc.root.appendChild(prior);prior.focus();return{doc,container:doc.root,prior};
}


const messages={'licence.title':'Licence','licence.ok':'OK','licence.loading':'Loading licence…','dialog.closeWindow':'Close window',
 'helpPage.loadError':'This page could not be loaded ({error}).'};
const i18n={t:(key,values={})=>{assert.ok(Object.hasOwn(messages,key),key);return messages[key].replace(/\{(\w+)\}/g,(_,name)=>String(values[name]));}};
const nodes=n=>[n,...n.children.flatMap(nodes)];
test('the concise editable licence preserves component credits and authoritative links',async()=>{
 const source=await readFile(new URL('../../web/content/licence.md',import.meta.url),'utf8'),f=dom();
 const api=createBrowserLicenceDialog({container:f.container,i18n,fetch:async()=>({ok:true,text:async()=>source})});await api.open();
 const all=nodes(f.container.children.find(n=>n.dataset.licence));
 const links=[...source.matchAll(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g)].map(match=>[match[1],match[2]]);
 assert.ok(links.length>5);assert.deepEqual(all.filter(n=>n.tag==='a').map(n=>[n.textContent,n.dataset.href]),links);
 for(const name of ['fflate','Vosk','Moonshine','CMU'])assert.ok(all.some(n=>n.textContent.includes(name)),name);
 assert.ok(source.length<20000,'Licence should remain a concise credits page');assert.ok(all.every(n=>!['script','iframe','img'].includes(n.tag)));api.dispose();
});
test('the public Licence details display the full verified notice of a pack from the previous engine',async()=>{
 const {indexedDB}=idbModel(),notice='Earlier build licence text.\n'.repeat(810);
 const pack=await buildPack({id:'earlier.case',engine:ENGINE,files:{'assets/skins/a.bmp':skinBmp(),'notices/LICENSE.txt':new TextEncoder().encode(notice)}});
 const first=await createBrowserModService({config:{engineVersion:ENGINE,localImport:true},indexedDB,catalogCache:null});
 await first.importLocal((await buildArchive(pack)).file());first.close();
 const next=await createBrowserModService({config:{engineVersion:'git-'+'4'.repeat(40)},indexedDB,catalogCache:null});
 const f=dom(),api=createBrowserLicenceDialog({container:f.container,installedMods:async()=>next,fetch:async()=>({ok:true,text:async()=>'# Licence'})});
 try{
  await api.open();
  const picker=nodes(f.container).find(n=>n.tag==='select');assert.ok(picker.children.some(n=>n.value===pack.key));
  picker.value=pack.key;await picker.listeners.get('change')[0]();
  const notices=nodes(f.container).filter(n=>n.tag==='select')[1];
  assert.equal(notices.children[1].textContent,'notices/LICENSE.txt');
  notices.value='0';await notices.listeners.get('change')[0]();
  assert.ok(nodes(f.container).some(n=>n.textContent===notice));
  assert.deepEqual(await next.notices(pack.key),[{path:'notices/LICENSE.txt',text:notice}]);
  assert.deepEqual(await next.notices('missing.pack@1.0.0'),[]);
 }finally{api.dispose();next.close();}
});
test('installed mod credits open on demand and late reads cannot replace a different version',async()=>{
 const f=dom(),reads=[],signals=[],pending=[];
 const service={state:async()=>({packs:['a','b'].map(key=>({key,name:'Same name'}))}),credits:(key,{signal})=>{reads.push(key);signals.push(signal);return new Promise(resolve=>pending.push(resolve));}};
 const api=createBrowserLicenceDialog({container:f.container,installedMods:async()=>service,fetch:async()=>({ok:true,text:async()=>'# Licence'})});
 await api.open();
 const all=()=>nodes(f.container),picker=all().find(n=>n.tag==='select');
 assert.deepEqual(picker.children.map(n=>n.value),['','a','b']);assert.deepEqual(reads,[]);
 const choose=async(select,value)=>{select.value=value;await select.listeners.get('change')[0]();};
 const first=choose(picker,'a'),second=choose(picker,'b');assert.equal(signals[0].aborted,true);
 pending[1]({authors:['Alice','Bob'],license:'MIT',notices:[{path:'FIRST.txt',text:'First notice'},{path:'SECOND.txt',text:'<script>literal</script>'}]});await second;
 pending[0]({authors:['Stale author'],license:'Z',notices:[]});await first;
 assert.ok(all().some(n=>n.textContent.includes('Alice, Bob')));assert.ok(!all().some(n=>n.textContent.includes('Stale author')));
 const noticePicker=all().filter(n=>n.tag==='select')[1];await choose(noticePicker,'1');
 assert.ok(all().some(n=>n.textContent==='<script>literal</script>'));assert.ok(!all().some(n=>n.tag==='script'));
 await choose(picker,'');assert.equal(all().filter(n=>n.tag==='select').length,1);
 const late=choose(picker,'a');api.close();assert.equal(signals[2].aborted,true);pending[2]({authors:['Closed'],license:'MIT',notices:[]});await late;
 assert.equal(f.container.children.length,1);
});
test('installed mod storage failure leaves the built-in licence readable',async()=>{
 const f=dom(),api=createBrowserLicenceDialog({container:f.container,installedMods:async()=>{throw Error('unavailable');},fetch:async()=>({ok:true,text:async()=>'# Licence\n\nCore notice'})});
 await api.open();assert.ok(nodes(f.container).some(n=>n.textContent==='Core notice'));assert.ok(nodes(f.container).some(n=>n.attributes.role==='alert'));api.dispose();
});
test('Licence is separate from native About and rejects mixed actions and paths',()=>{
 const row={key:'licence',label:'Licence...',command:61311,action:'licence',page:'licence.md'};
 const menu=validateBrowserHelpMenu({version:1,items:[row,{key:'about',label:'About',command:20024,page:'about.md'}]});
 assert.equal(menu.aboutPage,'about.md');assert.equal(menu.items[0].nativeCommand,undefined);
 for(const patch of [{command:20024},{page:'../licence.md'},{page:'licence.md?x'},{nativeCommand:20024},{url:'https://example.test'},{key:'about'}])assert.throws(()=>validateBrowserHelpMenu({version:1,items:[{...row,...patch}]}));
});
test('Licence reloads editable text, preserves safe renderer, traps focus and restores it',async()=>{
 const f=dom(),calls=[];let source='# Licence\n\n<script>bad</script> [source](https://example.test)';
 const api=createBrowserLicenceDialog({container:f.container,i18n,fetch:async(...args)=>{calls.push(args);return{ok:true,text:async()=>source};}});
 assert.equal(await api.open(),true);let overlay=f.container.children.find(n=>n.dataset.licence),all=nodes(overlay);
 assert.equal(overlay.parentElement,f.container);assert.equal(all.filter(n=>n.attributes.role==='dialog').length,1);
 // About's look: About's window size and box (createBrowserAboutBox), its list the one scrolling element, the dialog font, and OK as About's default button.
 const dialog=all.find(n=>n.attributes.role==='dialog'),list=all.find(n=>n.dataset.portAboutList==='true'),scrolls=all.filter(n=>[n.style.overflow,n.style.overflowY].some(v=>v==='auto'||v==='scroll'));
 assert.deepEqual([dialog.style.width,dialog.style.height,dialog.className],['438px','429px','nd-window nd-frame3']);assert.deepEqual(scrolls,[list]);
 // About's size to open with, and the port windows' size grip, as About has: the list fills what the grip adds.
 assert.deepEqual([dialog.children.at(-1).className,dialog.children.at(-1).dataset.windowGrip],['nd-grip','true']);
 assert.deepEqual([list.className,list.style.overflowY,list.style.flex,list.style.minHeight],['nd-list nd-sunken nd-scroll','scroll','1 1 0','0']);assert.ok(!all.some(n=>n.style.fontSize||n.style.lineHeight&&n!==dialog));
 assert.equal(all.filter(n=>n.className==='nd-group').length,1);assert.ok(!all.some(n=>n.tag==='script'));assert.ok(!all.some(n=>n.textContent==='Loading licence…'));
 const link=all.find(n=>n.tag==='a'),done=all.find(n=>n.tag==='button'&&n.textContent==='OK');assert.equal(f.doc.activeElement,done);assert.equal(done.className,'nd-push nd-default');
 // Small screens: 14-pixel text and a 44-pixel OK, from the constructed sheet.
 const sheet=f.doc.adoptedStyleSheets.find(s=>s.text.includes('[data-licence]'));assert.match(sheet.text,/\.nd-push\{width:78px;height:28px\}@media\(max-width:1055\.98px\)\{.*font-size:14px;line-height:20px.*height:44px/);
 overlay.fire('keydown',{key:'Tab'});assert.equal(f.doc.activeElement,link);overlay.fire('keydown',{key:'Tab',shiftKey:true});assert.equal(f.doc.activeElement,done);
 overlay.fire('keydown',{key:'Escape'});assert.equal(f.doc.activeElement,f.prior);
 source='# Changed';await api.open();overlay=f.container.children.find(n=>n.dataset.licence);assert.ok(nodes(overlay).some(n=>n.textContent==='Changed'));
 assert.deepEqual(calls,Array(2).fill(['/content/licence.md',{cache:'no-store'}]));api.dispose();assert.equal(f.container.children.length,1);
});
test('a slow previous request cannot replace the latest opened Licence page',async()=>{
 const f=dom(),pending=[];const api=createBrowserLicenceDialog({container:f.container,i18n,fetch:()=>new Promise(resolve=>pending.push(resolve))});
 const first=api.open(),second=api.open();pending[1]({ok:true,text:async()=>'# New'});assert.equal(await second,true);pending[0]({ok:true,text:async()=>'# Old'});assert.equal(await first,false);
 const overlay=f.container.children.find(n=>n.dataset.licence);assert.ok(nodes(overlay).some(n=>n.textContent==='New'));assert.ok(!nodes(overlay).some(n=>n.textContent==='Old'));assert.equal(f.container.children.filter(n=>n.dataset.licence).length,1);api.dispose();
});
test('closed or replaced pending loads never resurrect a page; load errors remain dismissible',async()=>{
 const f=dom();let resolve;const api=createBrowserLicenceDialog({container:f.container,i18n,fetch:()=>new Promise(r=>resolve=r)});
 const pending=api.open();api.close();resolve({ok:true,text:async()=>'# Old'});assert.equal(await pending,false);assert.equal(f.container.children.length,1);
 const bad=createBrowserLicenceDialog({container:f.container,i18n,fetch:async()=>({ok:false,status:404})});await bad.open();const overlay=f.container.children.find(n=>n.dataset.licence);assert.ok(nodes(overlay).some(n=>n.attributes.role==='alert'&&n.textContent.includes('404')));bad.dispose();
});
