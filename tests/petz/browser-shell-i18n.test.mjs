import test from 'node:test';

import assert from 'node:assert/strict';

import {mountNativeApplicationPage} from '../../web/petz/native-application-page.js';

import {createBrowserI18n} from '../../web/shared/browser-i18n.js';

import {browserImportPetKeys} from '../../web/shared/browser-application-menu-platform.js';

function page(){

 const observers=[],elements=[],saved=new Map([['user.setting','keep']]);

 const view={requestAnimationFrame:()=>0,localStorage:{getItem:k=>saved.get(k)??null,setItem:(k,v)=>saved.set(k,v)},addEventListener(){},innerWidth:1200,innerHeight:900,MutationObserver:class{constructor(fn){observers.push(fn);}observe(){}disconnect(){}},console,navigator:{}};

 const doc={documentElement:{lang:''},defaultView:view,addEventListener(){},hasFocus:()=>true,createElement(tag){const e={tag,ownerDocument:doc,style:{},dataset:{},children:[],events:{},attributes:{},querySelectorAll(selector){return selector==='[data-port-command]'?elements.filter(e=>e.dataset.portCommand):[];},querySelector(){return this.children.find(e=>e.tag==='button'&&!e.disabled)??null;},remove(){},setAttribute(k,v){this.attributes[k]=v;},appendChild(row){this.children.push(row);row.parentElement=this;return row;},append(...rows){for(const row of rows)this.appendChild(row);},replaceChildren(...rows){this.children=rows;},addEventListener(k,fn){this.events[k]=fn;},showModal(){this.open=true;},close(){this.open=false;},focus(){},select(){}};Object.defineProperty(e,'innerHTML',{set(){throw Error('Translated markup must never use innerHTML');}});elements.push(e);return e;}};

 view.document=doc;doc.body=doc.createElement('body');return {root:doc.body,elements,saved,flush:()=>observers.forEach(fn=>fn())};

}

test('English mounted shell preserves labels and original availability keys',()=>{

 const f=page(),session=mountNativeApplicationPage(f.root,{uiConfiguration:{hidden:['toolbar.back_up'],disabled:['toolbar.start']}});

 assert.equal(f.root.ownerDocument.documentElement.lang,'en');const buttons=f.elements.filter(e=>e.tag==='button'&&e.className!=='nd-close');assert.equal(f.elements.some(e=>e.className==='nd-close'),false);assert.deepEqual(buttons.map(e=>e.textContent),['Run','Copy error report','Download report (.log)','Send report','Reload game','Lift / right-click','Zoom','','','Arrow keys','↑','↓','←','→','File','Options']);for(const [index,kind]of [[7,'back-up-now'],[8,'save-now']]){const icon=buttons[index];assert.equal(icon.dataset.portCommand,kind);assert.equal(icon.hidden,true,'the touch bar\'s '+kind+' button (a picture, no text) waits for phone mode');}

 const main=f.elements.find(e=>e.tag==='main');assert.ok(main.children.every(e=>e.tag==='div'||e.hidden===true),'no visible controls outside the game viewport');const run=buttons[0];assert.equal(run.dataset.uiControl,'toolbar.start');assert.equal(run.disabled,true);buttons.find(button=>button.textContent==='File').events.click();assert.equal(f.elements.some(e=>e.dataset.uiControl==='menu.file.back_up'),false);const restore=f.elements.find(e=>e.dataset.uiControl==='menu.file.restore');assert.equal(restore.textContent,'Restore...');assert.equal(restore.dataset.uiCommand,'61401');assert.equal(session.snapshot().phase,'idle');assert.deepEqual([...f.saved],[['user.setting','keep']]);

});

test('injected text affects presentation only, preserving commands, policy keys, content and settings',async()=>{

 const f=page(),keys=browserImportPetKeys(),help={helpPage:'about.md',items:[{key:'custom',label:'User authored',command:61301,nativeCommand:20024}]},before=structuredClone(help);

 const i18n=createBrowserI18n({messages:{'action.run':'<b>Begin</b>','action.restore':'Another label','error.copyManual':'<script>literal</script>'}});

 const session=mountNativeApplicationPage(f.root,{i18n,helpMenu:help,uiConfiguration:{disabled:['toolbar.start'],hidden:['toolbar.restore']}});

 f.elements.find(e=>e.dataset.uiControl==='menu.file').events.click();const run=f.elements.find(e=>e.dataset.uiControl==='toolbar.start');

 assert.equal(run.textContent,'<b>Begin</b>');assert.equal(run.children.length,0);assert.equal(run.disabled,true);assert.equal(f.elements.some(e=>e.dataset.uiControl==='menu.file.restore'),false);assert.equal(f.elements.find(e=>e.dataset.uiControl==='menu.file.back_up').dataset.uiCommand,'61400');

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

test('failed page offers identical Copy/Download report and uploads only after manual Send',async()=>{
 const f=page(),view=f.root.ownerDocument.defaultView,doc=f.root.ownerDocument;let copied,download,blob,requests=0;let reloads=0;view.location={reload(){reloads++;}};
 view.console={error(){}};view.AudioContext=class{constructor(){throw Error('Startup test failure');}};
 view.navigator.clipboard={writeText:async text=>{copied=text;}};view.navigator.userAgent='test-browser';
 view.Blob=Blob;view.URL={createObjectURL:value=>{blob=value;return'blob:test';},revokeObjectURL(){}};
 let id=0;const timers=new Map();view.setTimeout=fn=>{timers.set(++id,fn);return id;};view.clearTimeout=id=>timers.delete(id);
 view.fetch=async(url,options)=>{requests++;assert.equal(url,'/api/crash-reports');assert.deepEqual(Object.keys(JSON.parse(options.body)),['code','report']);return{status:201,json:async()=>({id:'page_report'})};};
 const create=doc.createElement;doc.createElement=tag=>{const node=create(tag);node.click=()=>{if(tag==='a')download=node.download;};return node;};
 const session=mountNativeApplicationPage(f.root,{uiConfiguration:{buildId:'stable-build',frameInterpolation:'off',crashReports:{enabled:true,maxBytes:65536}}});
 await session.start();assert.equal(session.snapshot().phase,'failed');assert.equal(requests,0);
 const button=label=>f.elements.find(e=>e.tag==='button'&&e.textContent===label),text=f.elements.find(e=>e.tag==='textarea').value;
 assert.ok(text.includes('Build: stable-build'));assert.ok(text.includes('Configured interpolation: off'));assert.ok(text.includes('Action: run'));assert.ok(text.includes('Startup test failure'));
 await button('Copy error report').events.click();assert.equal(copied,text);
 button('Download report (.log)').events.click();assert.match(download,/^petz-error-RF-[A-F0-9]{8}\.log$/);assert.equal(await blob.text(),text);
 const send=button('Send report');assert.equal(send.hidden,false);await send.events.click();assert.equal(requests,1);assert.equal(send.disabled,true);await send.events.click();assert.equal(requests,1);
 const committed=[...f.saved];button('Reload game').events.click();button('Reload game').events.click();assert.equal(reloads,1);assert.deepEqual([...f.saved],committed);assert.equal(session.snapshot().phase,'failed');assert.equal(button('View error report'),undefined);assert.equal(button('Close game'),undefined);
});


test('preload File menu omits Save Petz and Local Files while keeping localized backup and restore',()=>{
 const f=page(),i18n=createBrowserI18n({messages:{'action.save':'Keep Petz','action.backup':'Archive','action.restore':'Recover','menu.file.title':'My files','picturePicker.gallery':'My photos'}}),session=mountNativeApplicationPage(f.root,{i18n});
 assert.ok(!f.elements.some(e=>e.dataset.uiControl==='toolbar.save_pets'));
 const header=f.elements.find(e=>e.dataset.uiControl==='menu.file');assert.equal(header.textContent,'My files');header.events.click();f.flush();
 for(const key of ['menu.file.save_petz','menu.file.local_files'])assert.equal(f.elements.some(e=>e.dataset.uiControl===key),false,key);
 assert.equal(f.elements.some(e=>e.dataset.portCommand==='save'),false);
 const backup=f.elements.find(e=>e.dataset.portCommand==='backup'),restore=f.elements.find(e=>e.dataset.portCommand==='restore');
 assert.equal(backup.textContent,'Archive...');assert.equal(backup.dataset.uiCommand,'61400');assert.equal(backup.disabled,false);
 assert.equal(restore.textContent,'Recover...');assert.equal(restore.dataset.uiCommand,'61401');
 assert.equal(f.elements.find(e=>e.dataset.uiControl==='menu.file.picture_gallery').textContent,'My photos');
 assert.equal(session.snapshot().phase,'idle');assert.deepEqual([...f.saved],[['user.setting','keep']]);
});
