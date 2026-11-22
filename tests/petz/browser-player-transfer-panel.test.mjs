import test from 'node:test';import assert from 'node:assert/strict';
import {createBrowserPlayerTransferPanel} from '../../web/petz/browser-player-transfer-panel.js';
const settle=()=>new Promise(resolve=>setImmediate(resolve));
function dom(){
 const doc={activeElement:null,adoptedStyleSheets:[],defaultView:{navigator:{clipboard:{writeText:async()=>{}}},CSSStyleSheet:class{replaceSync(text){this.text=text;}}}};
 doc.createElement=tag=>({tag,ownerDocument:doc,style:{},dataset:{},attributes:{},children:[],listeners:new Map(),disabled:false,checked:false,tabIndex:0,value:'',textContent:'',parentElement:null,
  append(...children){for(const child of children)this.appendChild(child);},insertBefore(child,before){child.parentElement=this;this.children.splice(this.children.indexOf(before),0,child);return child;},showModal(){this.open=true;},close(){this.open=false;},setAttribute(k,v){this.attributes[k]=v;},getAttribute(k){return this.attributes[k];},removeAttribute(k){delete this.attributes[k];delete this[k];},replaceChildren(...children){this.children=[];this.append(...children);},appendChild(child){child.parentElement=this;this.children.push(child);return child;},remove(){if(this.parentElement)this.parentElement.children=this.parentElement.children.filter(c=>c!==this);this.parentElement=null;},
  get isConnected(){return this===doc.root||Boolean(this.parentElement?.isConnected);},addEventListener(type,fn){if(!this.listeners.has(type))this.listeners.set(type,[]);this.listeners.get(type).push(fn);},
  fire(type,event={}){event.preventDefault??=()=>{event.prevented=true;};event.stopPropagation??=()=>{event.stopped=true;};for(const fn of this.listeners.get(type)??[])fn(event);return event;},
  focus(){doc.activeElement=this;},select(){this.selected=true;},querySelectorAll(selector){const tags=selector.split(','),out=[];const visit=n=>{for(const c of n.children){if(tags.includes(c.tag))out.push(c);visit(c);}};visit(this);return out;}});
 doc.root=doc.createElement('main');const prior=doc.createElement('button');doc.root.appendChild(prior);prior.focus();return{doc,container:doc.root,prior};
}

function fixture(backup,restore){const f=dom(),created=[],revoked=[];f.doc.defaultView.URL={createObjectURL:file=>{created.push(file);return 'blob:backup';},revokeObjectURL:url=>revoked.push(url)};const api=createBrowserPlayerTransferPanel({container:f.container,backup,restore,i18n:{t:k=>k}});return{...f,api,created,revoked,dialog:()=>f.container.children.find(e=>e.tag==='dialog'),find:(tag)=>f.container.querySelectorAll(tag)};}
test('closing a preparing backup abandons late results without creating an orphan URL and permits reopening',async()=>{
 let finish;const f=fixture(()=>new Promise(resolve=>finish=resolve));f.api.open('backup');await settle();f.find('button').find(b=>b.className==='nd-close').fire('click');assert.equal(f.dialog(),undefined);finish({file:{name:'old.zip'}});await settle();assert.equal(f.created.length,0);f.api.open('backup');assert.ok(f.dialog());f.dialog().fire('cancel');assert.equal(f.dialog(),undefined);
});
test('Back Up\'s one bottom button is Download: gray and no link until the backup is made, and it stays so after a failure or with nothing to back up',async()=>{
 let finish;const f=fixture(()=>new Promise(resolve=>finish=resolve));f.api.open('backup');
 const [link]=f.find('a'),state=()=>[link.href,link.className,link.attributes['aria-disabled']];
 assert.deepEqual([link.textContent,link.parentElement.className,f.doc.activeElement===link],['transfer.download','nd-msg-buttons',true]);assert.deepEqual(state(),[undefined,'nd-push nd-disabled','true']);
 assert.deepEqual(f.dialog().querySelectorAll('button').map(b=>[b.className,b.attributes['aria-label']]),[['nd-close','transfer.close']],'no Close button: the caption\'s close box and Escape close the window');
 await settle();finish({file:{name:'made.zip'}});await settle();assert.deepEqual(state(),['blob:backup','nd-push','false']);assert.equal(f.find('a').length,1);
 assert.ok(f.dialog(),'the window stays open; a download does not close it');f.dialog().fire('cancel');
 for(const [made,said]of[[async()=>null,'backup.none'],[async()=>{throw Error('no room');},'no room']]){
  const g=fixture(made);g.api.open('backup');await settle();const [gray]=g.find('a');
  assert.deepEqual([gray.href,gray.className,gray.attributes['aria-disabled']],[undefined,'nd-push nd-disabled','true']);assert.ok(g.find('p').some(p=>p.textContent===said));
 }
 // Restore is as it was: its two buttons.
 const r=fixture(null,async()=>false);r.api.open('restore');assert.deepEqual(r.dialog().querySelectorAll('button').map(b=>[b.textContent,b.className]),[['transfer.restoreReload','nd-push'],['transfer.close','nd-push']]);assert.equal(r.find('a').length,0);
 r.find('button').find(b=>b.textContent==='transfer.close').fire('click');assert.equal(r.dialog(),undefined);
});
test('a game\'s choice stands under the description; changing it makes the download again, and a result may list what was left out or give no file',async()=>{
 const f=dom(),created=[],revoked=[],asked=[],pending=[];let urls=0;f.doc.defaultView.URL={createObjectURL:file=>{created.push(file);return 'blob:'+(++urls);},revokeObjectURL:url=>revoked.push(url)};
 let value='five',changed=null;const select=f.doc.createElement('select'),element=f.doc.createElement('label');element.append(select);
 const api=createBrowserPlayerTransferPanel({container:f.container,i18n:{t:k=>k},restore:async()=>false,backup:()=>{asked.push(value);return new Promise(resolve=>pending.push(resolve));},
  choice:(doc,tell)=>{assert.equal(doc,f.doc);changed=tell;return{element,select,note:()=>value==='four'?'a set of files, not a backup':''};}});
 const dialog=()=>f.container.children.find(e=>e.tag==='dialog'),body=()=>dialog().children[1],link=()=>dialog().querySelectorAll('a')[0],state=()=>[link().href,link().download,link().className,link().attributes['aria-disabled']];
 api.open('backup');await settle();
 // The description, the choice, its note (hidden while it says nothing), the status line, the list (hidden while empty).
 assert.deepEqual(body().children.map(e=>[e.tag,e.hidden===true]),[['p',false],['label',false],['p',true],['p',false],['div',true]]);assert.equal(body().children[1],element);
 assert.deepEqual([asked,select.disabled,body().children[3].textContent],[['five'],true,'transfer.preparing']);
 pending.shift()({file:{name:'five.zip'}});await settle();
 assert.deepEqual(state(),['blob:1','five.zip','nd-push','false']);assert.deepEqual([select.disabled,body().children[3].textContent,body().children[4].hidden],[false,'transfer.ready',true]);
 // Another game is chosen: the made file is given up, Download is gray again, and the download is made for that game.
 value='four';changed();await settle();
 assert.deepEqual(revoked,['blob:1']);assert.deepEqual(state(),[undefined,undefined,'nd-push nd-disabled','true']);
 assert.deepEqual([asked,select.disabled,body().children[2].textContent,body().children[2].hidden,body().children[3].textContent],[['five','four'],true,'a set of files, not a backup',false,'transfer.preparing']);
 pending.shift()({file:{name:'four.zip'},said:'files are ready',notesTitle:'Left out:',notes:['one pet: why','two skins: why']});await settle();
 assert.deepEqual(state(),['blob:2','four.zip','nd-push','false']);assert.equal(body().children[3].textContent,'files are ready');
 const listed=body().children[4];assert.deepEqual([listed.hidden,listed.dataset.transferNotes,listed.children[0].textContent,listed.children[1].tag,listed.children[1].children.map(li=>[li.tag,li.textContent])],[false,'true','Left out:','ul',[['li','one pet: why'],['li','two skins: why']]]);
 // Nothing can be given: no link, the result's sentence, and the list all the same. Back to the first game: the list goes.
 changed();await settle();pending.shift()({file:null,said:'nothing for that game',notesTitle:'Left out:',notes:['one pet: why']});await settle();
 assert.deepEqual(state(),[undefined,undefined,'nd-push nd-disabled','true']);assert.deepEqual([body().children[3].textContent,listed.hidden,listed.children[1].children.length,select.disabled],['nothing for that game',false,1,false]);
 value='five';changed();await settle();assert.deepEqual([listed.hidden,body().children[2].hidden],[true,true]);
 // A failure says why and frees the choice.
 pending.shift()(Promise.reject(Error('no room')));await settle();assert.deepEqual([body().children[3].textContent,select.disabled],['no room',false]);
 // A result that comes after the window closed is dropped.
 changed();await settle();dialog().fire('cancel');pending.shift()({file:{name:'late.zip'}});await settle();assert.equal(created.length,2);assert.deepEqual(revoked,['blob:1','blob:2']);
 // A backup already made (the Back up now icon's) is offered as it is, without the choice.
 api.open('backup',{file:{name:'made.zip'}});await settle();assert.deepEqual(body().children.map(e=>e.tag),['p','p']);assert.equal(link().download,'made.zip');assert.equal(asked.length,5);
});
test('prepared backup exposes a direct download link and revokes it exactly on close',async()=>{
 const file={name:'save.zip'},f=fixture(async()=>({file}));f.api.open('backup');await settle();const [link]=f.find('a');assert.equal(link.href,'blob:backup');assert.equal(link.download,'save.zip');assert.equal(link.listeners.has('click'),false,'browser follows a direct link under the user gesture');assert.deepEqual(f.created,[file]);assert.deepEqual(f.revoked,[]);f.dialog().fire('cancel');assert.deepEqual(f.revoked,['blob:backup']);assert.equal(f.doc.activeElement,f.prior);
});
test('invalid restore and cancelled native Close reopen the modal; pending restore cannot run twice or block native prompts',async()=>{
 const pending=[],files=[],f=fixture(null,file=>{files.push(file);return new Promise((resolve,reject)=>pending.push({resolve,reject}));});f.api.open('restore');const dialog=f.dialog(),[input]=f.find('input'),use=f.find('button').find(b=>b.textContent==='transfer.restoreReload');assert.equal(use.disabled,true);input.files=[{name:'bad.zip'}];input.fire('change');use.fire('click');assert.equal(dialog.open,false,'native prompts must be outside the browser modal');use.fire('click');dialog.fire('cancel');await settle();assert.equal(files.length,1);pending.shift().reject(Error('invalid archive'));await settle();assert.equal(dialog.open,true);assert.equal(use.disabled,false);assert.ok(f.find('p').some(e=>e.textContent==='invalid archive'));
 input.files=[{name:'valid.zip'}];input.fire('change');use.fire('click');await settle();pending.shift().resolve(false);await settle();assert.equal(dialog.open,true);assert.equal(use.disabled,false);use.fire('click');await settle();pending.shift().resolve(true);await settle();assert.equal(f.dialog(),undefined);assert.equal(files.length,3);
});

function startModRestore(restore){
 const f=fixture(null,restore);f.api.open('restore');
 const zip={name:'save.zip'},zipInput=f.find('input')[0],use=f.find('button').find(b=>b.textContent==='transfer.restoreReload');
 zipInput.files=[zip];zipInput.fire('change');use.fire('click');
 return{...f,zip,zipInput,use,modDialog:()=>f.find('dialog').find(d=>d.dataset.playerTransfer==='mods'),
  button:key=>f.find('button').find(b=>b.textContent===key)};
}
test('restore mod package picker returns the selected key and original file, retaining the ZIP through a mismatch',async()=>{
 const requests=[],keys=['demo.first@1.0.0','demo.second@1.0.0'];
 const f=startModRestore(async(zip,{requestModFile})=>{
  assert.equal(zip,f.zip);
  requests.push(await requestModFile({message:'Choose a missing pack.',keys}));
  requests.push(await requestModFile({message:'Package digest mismatch.',keys:[keys[1]]}));
  return true;
 });
 await settle();
 assert.equal(f.dialog().open,false);assert.equal(f.modDialog().open,true);
 const select=f.find('select')[0],input=f.find('input')[1],verify=f.button('transfer.verifyModFiles');
 assert.equal(f.doc.activeElement,select);assert.deepEqual(select.children.map(o=>[o.textContent,o.value]),keys.map(k=>[k,k]));
 assert.equal(input.accept,'.petzmod');assert.equal(verify.disabled,true);
 input.files=[{name:'unused.petzmod'}];input.fire('change');select.value=keys[1];select.fire('change');
 assert.equal(verify.disabled,true,'changing the locked pack requires selecting its file again');
 const wrong={name:'renamed.petzmod'};input.files=[wrong];input.fire('change');verify.fire('click');await settle();
 assert.deepEqual(requests,[{key:keys[1],file:wrong}]);
 assert.equal(f.zipInput.files[0],f.zip);assert.equal(f.modDialog().open,true);
 assert.ok(f.modDialog().querySelectorAll('p').some(p=>p.textContent==='Package digest mismatch.'));
 const right={name:'also-renamed.petzmod'},retry=f.find('input')[1];
 assert.equal(f.doc.activeElement,retry);assert.equal(f.button('transfer.verifyModFiles').disabled,true);
 retry.files=[right];retry.fire('change');f.button('transfer.verifyModFiles').fire('click');await settle();
 assert.deepEqual(requests[1],{key:keys[1],file:right});assert.equal(f.dialog(),undefined);assert.equal(f.doc.activeElement,f.prior);
});
test('restore mod package picker supports files-only, Cancel and Escape without losing the selected ZIP',async()=>{
 for(const choice of ['transfer.filesOnly','transfer.cancel','Escape']){
  const answers=[],f=startModRestore(async(zip,{requestModFile})=>{
   const answer=await requestModFile({message:'A pack is missing.',keys:['demo.local@2.0.0']});
   answers.push(answer);return Boolean(answer?.filesOnly);
  });
  await settle();if(choice==='Escape')f.modDialog().fire('cancel');else f.button(choice).fire('click');
  await settle();assert.equal(f.modDialog(),undefined);
  if(choice==='transfer.filesOnly'){assert.deepEqual(answers,[{filesOnly:true}]);assert.equal(f.dialog(),undefined);}
  else{assert.deepEqual(answers,[null]);assert.equal(f.dialog().open,true);assert.equal(f.zipInput.files[0],f.zip);assert.equal(f.doc.activeElement,f.use);}
 }
});

test('transfer style is installed once per document across late backup and reopened restore',async()=>{
 let finish;const f=fixture(()=>new Promise(resolve=>finish=resolve),async()=>false);
 f.api.open('backup');await settle();const sheets=[...f.doc.adoptedStyleSheets];assert.equal(sheets.length,2);
 // The phone layout: the button row keeps to the bottom edge of the scrolling window (Download stays on the screen
 // under a tall text), a choice is a full-width 44-pixel control, and the close box is a 44-pixel target.
 const phone=sheets[1].text.slice(sheets[1].text.indexOf('@media(max-width:1055px)'));
 assert.match(phone,/dialog\[data-player-transfer\] \.nd-msg-buttons\{[^}]*position:sticky;bottom:0;background:#d4d0c8\}/);assert.match(phone,/dialog\[data-player-transfer\] select\{width:100%;min-height:44px;font:inherit\}/);
 assert.match(phone,/dialog\[data-player-transfer\] \.nd-close,[^{]*\{width:44px;height:44px;/);assert.doesNotMatch(sheets[1].text.slice(0,sheets[1].text.indexOf('@media')),/sticky/,'the desktop layout is as it was');
 finish({file:{name:'late.zip'}});await settle();const link=f.find('a')[0];assert.equal(link.className,'nd-push');
 f.dialog().fire('cancel');f.api.open('restore');const dialog=f.dialog(),input=f.find('input')[0],use=f.find('button').find(b=>b.textContent==='transfer.restoreReload');
 input.files=[{name:'keep.zip'}];input.fire('change');use.fire('click');await settle();
 assert.equal(f.dialog(),dialog);assert.equal(f.find('input')[0],input);assert.equal(input.files[0].name,'keep.zip');assert.equal(dialog.open,true);
 assert.deepEqual(f.doc.adoptedStyleSheets,sheets);dialog.fire('cancel');assert.deepEqual(f.doc.adoptedStyleSheets,sheets);
});
