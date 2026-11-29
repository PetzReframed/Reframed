import test from 'node:test';import assert from 'node:assert/strict';
import {createBrowserPlayerTransferPanel} from '../../web/petz/browser-player-transfer-panel.js';
import {createBrowserExportTargetSelect} from '../../web/petz/browser-export-target.js';
import {browserDialogInGameArea,browserDialogArea} from '../../web/shared/browser-classic-dialog-style.js';
const settle=()=>new Promise(resolve=>setImmediate(resolve));
function dom(){
 const doc={activeElement:null,adoptedStyleSheets:[],defaultView:{navigator:{clipboard:{writeText:async()=>{}}},CSSStyleSheet:class{replaceSync(text){this.text=text;}}}};
 doc.createElement=tag=>({tag,ownerDocument:doc,style:{},dataset:{},attributes:{},children:[],listeners:new Map(),disabled:false,checked:false,tabIndex:0,value:'',textContent:'',parentElement:null,
  append(...children){for(const child of children)this.appendChild(child);},insertBefore(child,before){child.parentElement=this;this.children.splice(this.children.indexOf(before),0,child);return child;},showModal(){this.open=true;},close(){this.open=false;},setAttribute(k,v){this.attributes[k]=v;},getAttribute(k){return this.attributes[k];},removeAttribute(k){delete this.attributes[k];delete this[k];},replaceChildren(...children){this.children=[];this.append(...children);},appendChild(child){child.parentElement=this;this.children.push(child);return child;},remove(){if(this.parentElement)this.parentElement.children=this.parentElement.children.filter(c=>c!==this);this.parentElement=null;},
  get isConnected(){return this===doc.root||Boolean(this.parentElement?.isConnected);},addEventListener(type,fn){if(!this.listeners.has(type))this.listeners.set(type,[]);this.listeners.get(type).push(fn);},removeEventListener(type,fn){const rows=this.listeners.get(type)??[],at=rows.indexOf(fn);if(at>=0)rows.splice(at,1);},
  fire(type,event={}){event.preventDefault??=()=>{event.prevented=true;};event.stopPropagation??=()=>{event.stopped=true;};for(const fn of this.listeners.get(type)??[])fn(event);return event;},
  focus(){doc.activeElement=this;},select(){this.selected=true;},querySelectorAll(selector){const tags=selector.split(','),out=[];const visit=n=>{for(const c of n.children){if(tags.includes(c.tag))out.push(c);visit(c);}};visit(this);return out;}});
 doc.root=doc.createElement('main');const prior=doc.createElement('button');doc.root.appendChild(prior);prior.focus();return{doc,container:doc.root,prior};
}

// started: the files whose download the window started; f.gate.allow false is a browser that lets no download start now
// (the press's user activation has run out). asked: for each try, whether it was made in a press of Download itself.
function fixture(backup,restore,options={}){const f=dom(),started=[],asked=[],gate={allow:true};const api=createBrowserPlayerTransferPanel({container:f.container,backup,restore,i18n:{t:k=>k},download:(view,file,pressed)=>{assert.equal(view,f.doc.defaultView);asked.push(pressed);if(!gate.allow)return false;started.push(file);return true;},...options});
 const dialog=()=>f.container.children.find(e=>e.tag==='dialog'),find=tag=>f.container.querySelectorAll(tag);
 return{...f,api,started,asked,gate,dialog,find,get:()=>find('button').find(b=>b.textContent==='transfer.download'),status:()=>find('p').find(p=>p.attributes.role==='status').textContent};}
test('closing Backup while the backup is made abandons the late result: nothing is downloaded and the window opens again',async()=>{
 let finish;const f=fixture(()=>new Promise(resolve=>finish=resolve));f.api.open('backup');f.get().fire('click');await settle();f.find('button').find(b=>b.className==='nd-close').fire('click');assert.equal(f.dialog(),undefined);finish({file:{name:'old.zip'}});await settle();assert.deepEqual(f.started,[]);f.api.open('backup');assert.ok(f.dialog());f.dialog().fire('cancel');assert.equal(f.dialog(),undefined);assert.equal(f.doc.activeElement,f.prior);
});
test('Backup makes nothing when it opens: a press of Download makes the backup once and downloads it, and Download is a classic push button before and after',async()=>{
 const pending=[];let calls=0;const f=fixture(()=>{calls++;return new Promise(resolve=>pending.push(resolve));});f.api.open('backup');await settle();
 const get=f.get(),look=()=>[get.tag,get.type,get.className,get.disabled];
 assert.deepEqual([calls,f.status(),f.started],[0,'',[]],'opening the window makes no backup');
 assert.deepEqual([get.parentElement.className,f.doc.activeElement===get,f.find('a').length],['nd-msg-buttons',true,0]);assert.deepEqual(look(),['button','button','nd-push',false]);
 assert.deepEqual(f.dialog().querySelectorAll('button').map(b=>[b.className,b.attributes['aria-label']??b.textContent]),[['nd-close','transfer.close'],['nd-push','transfer.download']],'no Close button: the caption\'s close box and Escape close the window');
 // The press: the backup is made, Download waits, and a second press meanwhile does nothing.
 get.fire('click');await settle();assert.deepEqual([calls,f.status()],[1,'transfer.preparing']);assert.deepEqual(look(),['button','button','nd-push',true]);
 get.fire('click');await settle();assert.equal(calls,1);
 const file={name:'made.zip'};pending.shift()({file});await settle();
 assert.deepEqual([f.started,f.status(),f.doc.activeElement===get],[[file],'transfer.started',true]);assert.deepEqual(look(),['button','button','nd-push',false],'the same button, the same classes');
 assert.ok(f.dialog(),'the window stays open; a download does not close it');
 // Each later press makes a new backup.
 get.fire('click');await settle();assert.equal(calls,2);pending.shift()({file:{name:'next.zip'}});await settle();assert.deepEqual(f.started.map(made=>made.name),['made.zip','next.zip']);f.dialog().fire('cancel');
 // Nothing to back up, and a failure: the line says why, nothing is downloaded, and Download can be pressed again.
 for(const [made,said]of[[async()=>null,'backup.none'],[async()=>false,'backup.none'],[async()=>({file:null,said:'nothing for that game'}),'nothing for that game'],[async()=>{throw Error('no room');},'no room'],[()=>{throw Error('at once');},'at once']]){
  const g=fixture(made);g.api.open('backup');g.get().fire('click');await settle();
  assert.deepEqual([g.status(),g.started,g.get().disabled,g.get().className],[said,[],false,'nd-push']);
 }
 // A game's own sentence for nothing to back up (Oddballz).
 const o=fixture(async()=>false,null,{titles:{backup:'odd.title',restore:'odd.restore',none:'odd.none'}});o.api.open('backup');assert.ok(o.find('p').some(p=>p.textContent==='odd.title'));o.get().fire('click');await settle();assert.equal(o.status(),'odd.none');
 // Restore is as it was: its two buttons.
 const r=fixture(null,async()=>false);r.api.open('restore');assert.deepEqual(r.dialog().querySelectorAll('button').map(b=>[b.textContent,b.className]),[['transfer.restoreReload','nd-push'],['transfer.close','nd-push']]);assert.equal(r.find('a').length,0);
 r.find('button').find(b=>b.textContent==='transfer.close').fire('click');assert.equal(r.dialog(),undefined);
});
test('a download the browser does not let start is kept: the line says to press Download, and that press downloads it without making it again',async()=>{
 let calls=0;const file={name:'slow.zip'},f=fixture(async()=>{calls++;return{file};});f.api.open('backup');f.gate.allow=false;
 f.get().fire('click');await settle();assert.deepEqual([calls,f.started,f.status(),f.get().disabled,f.get().className],[1,[],'transfer.ready',false,'nd-push']);
 // Still refused: the file stays for the next press.
 f.get().fire('click');await settle();assert.deepEqual([calls,f.started,f.status()],[1,[],'transfer.ready']);
 f.gate.allow=true;f.get().fire('click');await settle();assert.deepEqual([calls,f.started,f.status()],[1,[file],'transfer.started']);
 assert.deepEqual(f.asked,[false,true,true],'after the backup is made the browser is asked; a press of Download with a made file is the activation itself');
 f.get().fire('click');await settle();assert.equal(calls,2,'once it is downloaded, a press makes a new backup');
 // A result's own sentence stands before either line.
 const g=fixture(async()=>({file,said:'files are ready'}));g.api.open('backup');g.gate.allow=false;g.get().fire('click');await settle();assert.equal(g.status(),'files are ready transfer.press');
 g.gate.allow=true;g.get().fire('click');await settle();assert.equal(g.status(),'files are ready transfer.started');assert.deepEqual(g.started,[file]);
 // A backup already made (the Backup now icon's, whose press could not start the download): the first press downloads it.
 const made={name:'icon.zip'},h=fixture(async()=>{calls++;return{file};});calls=0;h.api.open('backup',{file:made});await settle();
 assert.deepEqual([h.status(),h.started,calls],['transfer.ready',[],0]);h.get().fire('click');await settle();assert.deepEqual([h.started,calls,h.status()],[[made],0,'transfer.started']);
});
test('a game\'s choice stands under the description; changing it makes nothing, and the next press of Download makes the file for it',async()=>{
 const asked=[],pending=[];let value='five',changed=null,select,element;
 const f=fixture(()=>{asked.push(value);return new Promise(resolve=>pending.push(resolve));},async()=>false,{choice:(doc,tell)=>{select=doc.createElement('select');element=doc.createElement('label');element.append(select);changed=tell;return{element,select,note:()=>value==='four'?'a set of files, not a backup':''};}});
 const body=()=>f.dialog().children[1],get=()=>f.get();
 f.api.open('backup');await settle();
 // The description, the choice, its note (hidden while it says nothing), the status line, the list (hidden while empty).
 assert.deepEqual(body().children.map(e=>[e.tag,e.hidden===true]),[['p',false],['label',false],['p',true],['p',false],['div',true]]);assert.equal(body().children[1],element);
 assert.deepEqual([asked,select.disabled,f.status()],[[],false,''],'nothing is made for the choice the window opens with');
 // Another game is chosen: its note shows, and still nothing is made.
 value='four';changed();await settle();
 assert.deepEqual([asked,select.disabled,get().disabled,body().children[2].textContent,body().children[2].hidden,f.status()],[[],false,false,'a set of files, not a backup',false,'']);
 get().fire('click');await settle();assert.deepEqual([asked,select.disabled,get().disabled,f.status()],[['four'],true,true,'transfer.preparing']);
 const four={name:'four.zip'};pending.shift()({file:four,said:'files are ready',notesTitle:'Left out:',notes:['one pet: why','two skins: why']});await settle();
 assert.deepEqual([f.started,select.disabled,get().disabled,f.status()],[[four],false,false,'files are ready transfer.started']);
 const listed=body().children[4];assert.deepEqual([listed.hidden,listed.dataset.transferNotes,listed.children[0].textContent,listed.children[1].tag,listed.children[1].children.map(li=>[li.tag,li.textContent])],[false,'true','Left out:','ul',[['li','one pet: why'],['li','two skins: why']]]);
 // Nothing can be given: the result's sentence, and the list all the same. Back to the first game: the list and the line go.
 get().fire('click');await settle();assert.equal(listed.hidden,true);pending.shift()({file:null,said:'nothing for that game',notesTitle:'Left out:',notes:['one pet: why']});await settle();
 assert.deepEqual([f.status(),listed.hidden,listed.children[1].children.length,select.disabled,f.started.length],['nothing for that game',false,1,false,1]);
 value='five';changed();await settle();assert.deepEqual([listed.hidden,body().children[2].hidden,f.status(),asked],[true,true,'',['four','four']]);
 // A file the browser did not let start is given up when the choice changes: the next press makes the other game's.
 f.gate.allow=false;get().fire('click');await settle();pending.shift()({file:{name:'five.zip'}});await settle();assert.deepEqual([f.status(),asked.length],['transfer.ready',3]);
 value='four';changed();await settle();f.gate.allow=true;get().fire('click');await settle();assert.deepEqual([asked,f.started.length],[['four','four','five','four'],1]);
 // A failure says why and frees the choice and the button.
 pending.shift()(Promise.reject(Error('no room')));await settle();assert.deepEqual([f.status(),select.disabled,get().disabled],['no room',false,false]);
 // A result that comes after the window closed is dropped.
 get().fire('click');await settle();f.dialog().fire('cancel');pending.shift()({file:{name:'late.zip'}});await settle();assert.equal(f.started.length,1);
 // A backup already made is offered as it is, without the choice.
 f.api.open('backup',{file:{name:'made.zip'}});await settle();assert.deepEqual(body().children.map(e=>e.tag),['p','p']);assert.equal(asked.length,5);
});
test('Backup, Restore and the mod pack box are moved by their captions and open in the middle of the shown game area',async()=>{
 // The game area: 1024 by 768 at (128, 4) of a 1280 by 900 browser window, shown from its game view's top (30) down.
 const game={offsetWidth:1024,getBoundingClientRect:()=>({left:128,top:4,right:1152,bottom:772,width:1024,height:768}),closest:selector=>selector==='[data-game-view]'?{getBoundingClientRect:()=>({top:30})}:null};
 const placed=dialog=>[dialog.style.left,dialog.style.top,dialog.style.right,dialog.style.bottom];
 for(const kind of ['backup','restore']){
  const f=fixture(async()=>null,async()=>false,{area:()=>game});Object.assign(f.doc.defaultView,{innerWidth:1280,innerHeight:900});f.api.open(kind);
  const dialog=f.dialog(),caption=dialog.children[0];
  assert.deepEqual(placed(dialog),['128px','30px','128px','128px'],kind+': the game area\'s edges, between which its automatic margins centre it');
  // The port windows' size grip in its corner; the row of buttons is the footer it keeps at the bottom edge.
  const grip=dialog.children.at(-1);assert.deepEqual([grip.className,grip.dataset.windowGrip,dialog.children[2].className,dialog.children[2].dataset.windowFooter],['nd-grip','true','nd-msg-buttons','true'],kind);
  assert.deepEqual([caption.className.split(' ')[0],caption.style.userSelect,caption.style.touchAction,caption.listeners.get('pointerdown')?.length],['nd-caption','none','none',1]);
  // A press on the caption moves the window with the pointer, held inside the shown game area.
  dialog.getBoundingClientRect=()=>({left:430,top:300,right:850,bottom:480});caption.setPointerCapture=()=>{};
  caption.fire('pointerdown',{button:0,pointerId:1,clientX:500,clientY:310,target:caption});caption.fire('pointermove',{pointerId:1,clientX:560,clientY:330});assert.equal(dialog.style.translate,'60px 20px');
  caption.fire('pointermove',{pointerId:1,clientX:-5000,clientY:-5000});assert.equal(dialog.style.translate,'-302px -270px','not past the game area\'s left edge or above the game view\'s top');
  caption.fire('pointermove',{pointerId:1,clientX:5000,clientY:5000});assert.equal(dialog.style.translate,'302px 292px');caption.fire('pointerup',{pointerId:1});
  // The close box is not caption.
  if(kind==='backup'){const close=f.find('button').find(b=>b.className==='nd-close');dialog.style.translate='';caption.fire('pointerdown',{button:0,pointerId:2,clientX:840,clientY:305,target:close});caption.fire('pointermove',{pointerId:2,clientX:700,clientY:400});assert.equal(dialog.style.translate,'');}
 }
 // A small screen, and a page whose game area is not shown, keep the browser's own place (the middle of the window).
 const small=fixture(async()=>null,null,{area:()=>game});Object.assign(small.doc.defaultView,{innerWidth:800,innerHeight:600});small.api.open('backup');assert.deepEqual(placed(small.dialog()),[undefined,undefined,undefined,undefined]);
 const hidden=fixture(async()=>null,null,{area:()=>({getBoundingClientRect:()=>({left:0,top:0,right:0,bottom:0,width:0,height:0})})});Object.assign(hidden.doc.defaultView,{innerWidth:1280,innerHeight:900});hidden.api.open('backup');assert.deepEqual(placed(hidden.dialog()),[undefined,undefined,undefined,undefined]);
 const none=fixture(async()=>null);Object.assign(none.doc.defaultView,{innerWidth:1280,innerHeight:900});none.api.open('backup');assert.deepEqual(placed(none.dialog()),[undefined,undefined,undefined,undefined]);
 // The mod pack box of a restore: placed and moved the same way, with the classic drop-down.
 const m=fixture(null,async(zip,{requestModFile})=>{await requestModFile({message:'A pack is missing.',keys:['demo.one@1.0.0']});return true;},{area:()=>game});Object.assign(m.doc.defaultView,{innerWidth:1280,innerHeight:900});m.api.open('restore');
 const input=m.find('input')[0];input.files=[{name:'save.zip'}];input.fire('change');m.find('button').find(b=>b.textContent==='transfer.restoreReload').fire('click');await settle();
 const box=m.find('dialog').find(d=>d.dataset.playerTransfer==='mods');assert.deepEqual(placed(box),['128px','30px','128px','128px']);assert.equal(box.children[0].listeners.get('pointerdown')?.length,1);assert.equal(m.find('select')[0].className,'nd-combo');
 assert.equal(box.children.some(child=>child.dataset.windowGrip),false,'the question for a pack\'s files keeps its size');
});
test('a page-owned dialog takes the shown game area\'s edges, held inside the browser window, and is moved inside the game area or the page',()=>{
 const page={},view={innerWidth:1280,innerHeight:700},doc={defaultView:view,documentElement:page},made=()=>({style:{},ownerDocument:doc});
 const area=(rect,viewTop)=>{const game={getBoundingClientRect:()=>rect,closest:()=>viewTop===undefined?null:{getBoundingClientRect:()=>({top:viewTop})}};return()=>game;};
 // A game area partly scrolled out of a window that is lower than it: the part that shows.
 let dialog=made();assert.equal(browserDialogInGameArea(dialog,area({left:-40,top:-60,right:984,bottom:708,width:1024,height:768},-34)),true);assert.deepEqual(dialog.style,{left:'0px',top:'0px',right:'296px',bottom:'0px'});
 // A game area without a game view around it (Oddballz's game window).
 dialog=made();assert.equal(browserDialogInGameArea(dialog,area({left:100,top:50,right:1124,bottom:650,width:1024,height:600})),true);assert.deepEqual(dialog.style,{left:'100px',top:'50px',right:'156px',bottom:'50px'});
 // Out of the window altogether, not shown, or none: the browser's own place.
 for(const given of [area({left:2000,top:0,right:3024,bottom:768,width:1024,height:768}),area({left:0,top:0,right:0,bottom:0,width:0,height:0}),()=>null,null]){dialog=made();assert.equal(browserDialogInGameArea(dialog,given),false);assert.deepEqual(dialog.style,{});}
 // A window made small while the dialog is open: the edges it was given go, and the browser places it again.
 const whole=area({left:0,top:0,right:1024,bottom:700,width:1024,height:700});dialog=made();assert.equal(browserDialogInGameArea(dialog,whole),true);assert.equal(dialog.style.right,'256px');
 view.innerWidth=1055;assert.equal(browserDialogInGameArea(dialog,whole),false);assert.deepEqual(dialog.style,{left:'',top:'',right:'',bottom:''});
 dialog=made();assert.equal(browserDialogInGameArea(dialog,area({left:0,top:0,right:1024,bottom:768,width:1024,height:768})),false,'a small screen');assert.deepEqual(dialog.style,{});
 const shown=area({left:0,top:0,right:1024,bottom:768,width:1024,height:768});
 assert.equal(browserDialogArea(doc,shown),shown());assert.equal(browserDialogArea(doc,area({width:0})),page);assert.equal(browserDialogArea(doc,()=>null),page);assert.equal(browserDialogArea(doc,null),page);
});
test('the game choice of Backup and of Local Files is one classic drop-down, kept in this browser',()=>{
 const f=dom(),kept=new Map(),storage={getItem:key=>kept.get(key)??null,setItem:(key,value)=>kept.set(key,value),removeItem:key=>kept.delete(key)},changes=[];
 const made=createBrowserExportTargetSelect(f.doc,{t:k=>k,storage,onChange:value=>changes.push(value)});
 assert.deepEqual([made.element.tag,made.element.dataset.exportTarget,made.select.tag,made.select.className,made.select.style.font],['label','true','select','nd-combo',undefined],'the class of every classic drop-down, and no look of its own');
 assert.deepEqual(made.select.children.map(o=>[o.value,o.textContent]),[['reframed','exportTarget.reframed'],['petz5','exportTarget.petz5'],['petz4','exportTarget.petz4']]);assert.equal(made.select.value,'reframed');
 made.select.value='petz4';made.select.fire('change');assert.deepEqual([changes,[...kept]],[['petz4'],[['petz-port.export-target','petz4']]]);
 made.select.value='reframed';made.select.fire('change');assert.deepEqual([changes,[...kept]],[['petz4','reframed'],[]],'the default keeps no key');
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
 assert.match(phone,/dialog\[data-player-transfer\] \.nd-msg-buttons\{[^}]*position:sticky;bottom:0;background:#d4d0c8\}/);assert.match(phone,/dialog\[data-player-transfer\] select\.nd-combo\{width:100%;height:44px;font:inherit;background-position:right 2px center\}/);
 assert.match(phone,/dialog\[data-player-transfer\] \.nd-close,[^{]*\{width:44px;height:44px;/);assert.equal(sheets[1].text.indexOf('@media'),0,'the window has no desktop rules of its own: its controls are the shared classic ones');
 // The classic rules that draw Download and the drop-down the same at rest, under the pointer and when enabled again.
 assert.match(sheets[0].text,/\.nd-window \.nd-push,\.nd-window \.nd-push:hover:not\(:disabled\)\{/);assert.match(sheets[0].text,/\.nd-window select\.nd-combo\{appearance:none;/);
 f.get().fire('click');await settle();finish({file:{name:'late.zip'}});await settle();assert.equal(f.get().className,'nd-push');assert.equal(f.find('a').length,0);
 f.dialog().fire('cancel');f.api.open('restore');const dialog=f.dialog(),input=f.find('input')[0],use=f.find('button').find(b=>b.textContent==='transfer.restoreReload');
 input.files=[{name:'keep.zip'}];input.fire('change');use.fire('click');await settle();
 assert.equal(f.dialog(),dialog);assert.equal(f.find('input')[0],input);assert.equal(input.files[0].name,'keep.zip');assert.equal(dialog.open,true);
 assert.deepEqual(f.doc.adoptedStyleSheets,sheets);dialog.fire('cancel');assert.deepEqual(f.doc.adoptedStyleSheets,sheets);
});
