import test from 'node:test';

import assert from 'node:assert/strict';

import {mountNativeApplicationPage} from '../web/native-application-page.js';

import {createBrowserI18n} from '../web/browser-i18n.js';

import {browserImportPetKeys} from '../web/browser-application-menu-platform.js';

function page(){

 const elements=[],saved=new Map([['user.setting','keep']]);

 const view={localStorage:{getItem:k=>saved.get(k)??null,setItem:(k,v)=>saved.set(k,v)},addEventListener(){},console,navigator:{}};

 const doc={defaultView:view,addEventListener(){},hasFocus:()=>true,createElement(tag){const e={tag,ownerDocument:doc,style:{},dataset:{},children:[],events:{},attributes:{},setAttribute(k,v){this.attributes[k]=v;},append(...rows){this.children.push(...rows);},replaceChildren(...rows){this.children=rows;},addEventListener(k,fn){this.events[k]=fn;},focus(){},select(){}};Object.defineProperty(e,'innerHTML',{set(){throw Error('Translated markup must never use innerHTML');}});elements.push(e);return e;}};

 view.document=doc;doc.body=doc.createElement('body');return {root:doc.body,elements,saved};

}

test('English mounted shell preserves labels and original availability keys',()=>{

 const f=page(),session=mountNativeApplicationPage(f.root,{uiConfiguration:{hidden:['toolbar.back_up'],disabled:['toolbar.start']}});

 const buttons=f.elements.filter(e=>e.tag==='button');assert.deepEqual(buttons.map(e=>e.textContent),['Run','Save pets','Close game','Back up','Restore','Copy error report']);

 const run=buttons[0],backup=buttons[3];assert.equal(run.dataset.uiControl,'toolbar.start');assert.equal(run.disabled,true);assert.equal(backup.dataset.uiControl,'toolbar.back_up');assert.equal(backup.hidden,true);assert.equal(session.snapshot().phase,'idle');assert.deepEqual([...f.saved],[['user.setting','keep']]);

});

test('injected text affects presentation only, preserving commands, policy keys, content and settings',async()=>{

 const f=page(),keys=browserImportPetKeys(),help={helpPage:'about.md',items:[{key:'custom',label:'User authored',command:61301,nativeCommand:20024}]},before=structuredClone(help);

 const i18n=createBrowserI18n({messages:{'action.run':'<b>Begin</b>','action.restore':'Another label','error.copyManual':'<script>literal</script>'}});

 const session=mountNativeApplicationPage(f.root,{i18n,helpMenu:help,uiConfiguration:{disabled:['toolbar.start'],hidden:['toolbar.restore']}});

 const run=f.elements.find(e=>e.dataset.uiControl==='toolbar.start'),restore=f.elements.find(e=>e.dataset.uiControl==='toolbar.restore');

 assert.equal(run.textContent,'<b>Begin</b>');assert.equal(run.children.length,0);assert.equal(run.disabled,true);assert.equal(restore.textContent,'Another label');assert.equal(restore.hidden,true);

 await session.start();assert.equal(session.snapshot().phase,'idle');

 assert.deepEqual(browserImportPetKeys(),keys);assert.deepEqual(help,before);assert.deepEqual([...f.saved],[['user.setting','keep']]);

 const copy=f.elements.find(e=>e.textContent==='Copy error report');await copy.events.click();assert.ok(f.elements.some(e=>e.textContent==='<script>literal</script>'&&e.children.length===0));

});


test('page captures selected pet limit without mutating deployment config or following later storage changes',()=>{
 const f=page(),config=Object.freeze({maxPets:2,disabled:['toolbar.start']});f.saved.set('petz-native.application.v1:max-pets','9');
 const session=mountNativeApplicationPage(f.root,{uiConfiguration:config});assert.deepEqual(session.snapshot().petLimit,{current:9,next:9,pending:false});assert.equal(config.maxPets,2);
 f.saved.set('petz-native.application.v1:max-pets','3');assert.equal(session.snapshot().petLimit.current,9);
 const fresh=page();fresh.saved.set('petz-native.application.v1:max-pets','3');assert.equal(mountNativeApplicationPage(fresh.root,{uiConfiguration:config}).snapshot().petLimit.current,3);
});

test('denied localStorage access still mounts with the deployment pet-limit default',()=>{
 const f=page();Object.defineProperty(f.root.ownerDocument.defaultView,'localStorage',{get(){throw Error('storage blocked');}});
 const session=mountNativeApplicationPage(f.root,{uiConfiguration:{maxPets:4,disabled:['toolbar.start']}});
 assert.deepEqual(session.snapshot().petLimit,{current:4,next:4,pending:false});assert.equal(session.snapshot().phase,'idle');
});
