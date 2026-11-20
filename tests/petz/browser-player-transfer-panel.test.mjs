import test from 'node:test';import assert from 'node:assert/strict';
import {createBrowserPlayerTransferPanel} from '../../web/petz/browser-player-transfer-panel.js';
const settle=()=>new Promise(resolve=>setImmediate(resolve));
function dom(){
 const doc={activeElement:null,adoptedStyleSheets:[],defaultView:{navigator:{clipboard:{writeText:async()=>{}}},CSSStyleSheet:class{replaceSync(text){this.text=text;}}}};
 doc.createElement=tag=>({tag,ownerDocument:doc,style:{},dataset:{},attributes:{},children:[],listeners:new Map(),disabled:false,checked:false,tabIndex:0,value:'',textContent:'',parentElement:null,
  append(...children){for(const child of children)this.appendChild(child);},insertBefore(child,before){child.parentElement=this;this.children.splice(this.children.indexOf(before),0,child);return child;},showModal(){this.open=true;},close(){this.open=false;},setAttribute(k,v){this.attributes[k]=v;},getAttribute(k){return this.attributes[k];},appendChild(child){child.parentElement=this;this.children.push(child);return child;},remove(){if(this.parentElement)this.parentElement.children=this.parentElement.children.filter(c=>c!==this);this.parentElement=null;},
  get isConnected(){return this===doc.root||Boolean(this.parentElement?.isConnected);},addEventListener(type,fn){if(!this.listeners.has(type))this.listeners.set(type,[]);this.listeners.get(type).push(fn);},
  fire(type,event={}){event.preventDefault??=()=>{event.prevented=true;};event.stopPropagation??=()=>{event.stopped=true;};for(const fn of this.listeners.get(type)??[])fn(event);return event;},
  focus(){doc.activeElement=this;},select(){this.selected=true;},querySelectorAll(selector){const tags=selector.split(','),out=[];const visit=n=>{for(const c of n.children){if(tags.includes(c.tag))out.push(c);visit(c);}};visit(this);return out;}});
 doc.root=doc.createElement('main');const prior=doc.createElement('button');doc.root.appendChild(prior);prior.focus();return{doc,container:doc.root,prior};
}

function fixture(backup,restore){const f=dom(),created=[],revoked=[];f.doc.defaultView.URL={createObjectURL:file=>{created.push(file);return 'blob:backup';},revokeObjectURL:url=>revoked.push(url)};const api=createBrowserPlayerTransferPanel({container:f.container,backup,restore,i18n:{t:k=>k}});return{...f,api,created,revoked,dialog:()=>f.container.children.find(e=>e.tag==='dialog'),find:(tag)=>f.container.querySelectorAll(tag)};}
test('closing a preparing backup abandons late results without creating an orphan URL and permits reopening',async()=>{
 let finish;const f=fixture(()=>new Promise(resolve=>finish=resolve));f.api.open('backup');await settle();f.find('button').find(b=>b.textContent==='transfer.close').fire('click');assert.equal(f.dialog(),undefined);finish({file:{name:'old.zip'}});await settle();assert.equal(f.created.length,0);f.api.open('backup');assert.ok(f.dialog());f.dialog().fire('cancel');assert.equal(f.dialog(),undefined);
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
 finish({file:{name:'late.zip'}});await settle();const link=f.find('a')[0];assert.equal(link.className,'nd-push');
 f.dialog().fire('cancel');f.api.open('restore');const dialog=f.dialog(),input=f.find('input')[0],use=f.find('button').find(b=>b.textContent==='transfer.restoreReload');
 input.files=[{name:'keep.zip'}];input.fire('change');use.fire('click');await settle();
 assert.equal(f.dialog(),dialog);assert.equal(f.find('input')[0],input);assert.equal(input.files[0].name,'keep.zip');assert.equal(dialog.open,true);
 assert.deepEqual(f.doc.adoptedStyleSheets,sheets);dialog.fire('cancel');assert.deepEqual(f.doc.adoptedStyleSheets,sheets);
});
