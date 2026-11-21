import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {bindOddballzCreatureProfiles,bindOddballzMenubar,oddballzMenuOpen} from '../../web/oddballz/app.js';
import {menuElement,menuDocument} from './oddballz-menubar-fixture.mjs';
import {openOddballzStorage} from '../../web/oddballz/storage.js';
import {memoryOrigin} from './oddballz-origin-storage-model.mjs';
import {bindOddballzEggInfo,bindOddballzEggName} from '../../web/oddballz/egg-info-page.js';
import {createOddballzEggInfo} from '../../web/oddballz/egg-info.js';

const html=readFileSync(new URL('../../web/oddballz/index.html',import.meta.url),'utf8');
// The page's menu bar is Petz 5 Reframed's shared one (app.js bindOddballzMenubar), no longer <details> menus of the
// page's own: run the real bar on the test's document. menu.open: a menu is open; summary: the Help heading, which
// takes the focus back when a dialog opened from the menu closes.
function wireHelpMenu(doc,nodes){
 const bar=menuElement(doc,'NAV',{id:'oddballz-menubar',hidden:true},nodes.get('oddballz-menubar'));
 bar.ownerDocument=menuDocument(doc);bar.parentElement={clientHeight:600};
 for(const [id,node] of nodes){
  // As on the page: a command's button knows its document and its id (the bar finds its heading by them).
  if(node!==bar){node.ownerDocument??=doc;node.id??=id;}
  node.click??=function(){this.dispatchEvent(new Event('click'));};
 }
 doc.querySelector=()=>[nodes.get('egg-info-dialog'),nodes.get('oddballz-about-dialog'),nodes.get('oddballz-order-dialog'),nodes.get('oddballz-startup-dialog')].find(d=>d.open)??null;
 bindOddballzMenubar(doc,key=>key);
 const summary=bar.children[2];assert.equal(summary.dataset.uiControl,'menu.help');
 return {menu:{get open(){return oddballzMenuOpen(bar);}},summary,key(key,props={}){
  const make=()=>Object.assign(new Event('keydown',{cancelable:true}),{key,...props}),event=make();doc.dispatchEvent(event);
  if(event.defaultPrevented||!bar.contains(doc.activeElement))return event.defaultPrevented;
  // A key pressed in the bar reaches the bar's own listener as well (Escape is the shared bar's).
  const own=make();bar.dispatchEvent(own);return own.defaultPrevented;
 }};
}

test('Help menu lets a player read a second original topic, dismiss its popup definition, and reopen the index',async()=>{
 const nodes=new Map(),doc=Object.assign(new EventTarget(),{getElementById:id=>nodes.get(id),
  createElement:()=>Object.assign(new EventTarget(),{setAttribute(key,value){this[key]=value;},focus(){doc.activeElement=this;}})});
 for(const [,id] of html.matchAll(/ id="([^"]+)"/g))
  nodes.set(id,Object.assign(new EventTarget(),{hidden:true,focus(){doc.activeElement=this;}}));
 const node=id=>nodes.get('oddballz-help-'+id),dialog=node('dialog'),select=node('topic');
 const article=node('article');
 article.replaceChildren=(...children)=>{article.children=children;article.textContent=children.map(n=>n.textContent??n).join('');};
 dialog.show=()=>{dialog.open=true;dialog.modal=false;};dialog.showModal=()=>{throw Error('No Oddballz dialog is modal.');};
 dialog.close=()=>{dialog.open=false;dialog.dispatchEvent(new Event('close'));};
 select.replaceChildren=(...options)=>{select.options=options;};
 const {bindOddballzHelp}=await import('../../web/oddballz/app.js');
 const book=[{title:'Contents',paragraphs:['Topic: Feeding.'],links:[{target:'Feeding',paragraph:0,start:7,end:14}]},
  {title:'Feeding',paragraphs:['Try Grubz.','Then play.'],links:[{kind:'popup',target:'Grubz',paragraph:0,start:4,end:9}]},
  {title:'Grubz',paragraphs:['First paragraph.','Second paragraph.']}];
 const pending=[],click=n=>n.dispatchEvent(new Event('click'));
 bindOddballzHelp(doc,key=>key,()=>new Promise(resolve=>pending.push(resolve)));
 const {menu,summary,key}=wireHelpMenu(doc,nodes);
 assert.equal(node('topics').hidden,false);assert.equal(pending.length,0);
 assert.ok(key('H',{altKey:true}));assert.equal(key('A'),false);assert.ok(key('H',{repeat:true}));
 assert.equal(pending.length,0);assert.ok(key('h'));assert.equal(menu.open,false);
 summary.focus();assert.ok(key('h',{altKey:true}));doc.dispatchEvent(new Event('pointerdown'));
 assert.equal(menu.open,false);assert.ok(dialog.open);
 dialog.dispatchEvent(new Event('cancel',{cancelable:true}));node('topics').click();
 pending[0]([]);await Promise.resolve();assert.equal(select.options,undefined);
 pending[1](book);await Promise.resolve();assert.equal(doc.activeElement,select);
 assert.deepEqual(select.options.map(o=>o.textContent),book.map(p=>p.title));
 assert.equal(article.textContent,'Topic: Feeding.');
 const anchor=article.children.find(n=>n.href);
 assert.equal(anchor.href,'#oddballz-help-article');assert.equal(anchor.textContent,'Feeding');
 click(anchor);assert.equal(select.selectedIndex,1);assert.equal(doc.activeElement,article);
 assert.equal(article.textContent,'Try Grubz.\n\nThen play.');
 const trigger=article.children.find(n=>n.type==='button'),popup=node('popup');article.scrollTop=28;
 click(trigger);assert.equal(popup.hidden,false);assert.equal(doc.activeElement,node('popup-title'));
 assert.equal(trigger['aria-expanded'],'true');assert.equal(node('popup-title').textContent,'Grubz');
 assert.equal(node('popup-text').textContent,'First paragraph.\n\nSecond paragraph.');
 assert.equal(select.selectedIndex,1);assert.equal(article.scrollTop,28);
 const escape=Object.assign(new Event('keydown',{cancelable:true}),{key:'Escape'});
 dialog.dispatchEvent(escape);assert.ok(escape.defaultPrevented);assert.ok(dialog.open);assert.ok(popup.hidden);
 assert.equal(doc.activeElement,trigger);assert.equal(trigger['aria-expanded'],'false');
 click(trigger);click(node('popup-close'));assert.ok(popup.hidden);assert.equal(doc.activeElement,trigger);
 select.selectedIndex=0;select.dispatchEvent(new Event('change'));assert.equal(article.textContent,'Topic: Feeding.');
 click(node('close'));assert.equal(doc.activeElement,summary);
 click(node('topics'));assert.equal(node('article').textContent,'Topic: Feeding.');assert.equal(pending.length,2);
 const fromStartup=nodes.get('oddballz-startup-help');click(fromStartup);assert.equal(dialog.modal,false,'no Oddballz dialog is modal: the playpen runs on under each');assert.equal(select.selectedIndex,0);
 click(node('close'));assert.equal(doc.activeElement,fromStartup);
 // Help is a separate command in the Select Tunes form; keyboard activation
 // must never submit the current song choices as if the player pressed OK.
 assert.match(html,/<dialog id="toy-tunes-dialog"[^>]*>(?:(?!<\/dialog>)[\s\S])*?<button type="button" id="toy-tunes-help"/);
 assert.doesNotMatch(html,/odd-photo-help/); // the Photo dialog has no Help button (owner, 2026-11-21)
 for(const [id,modal] of [['toy-help',false],['toy-tunes-help',false],['odd-general-help',false]]){
  const help=nodes.get(id);assert.ok(help,id);assert.equal(help.hidden,false,id);
  click(help);assert.equal(dialog.open,true,id);assert.equal(dialog.modal,modal,id);
  assert.equal(select.selectedIndex,0);click(node('close'));assert.equal(doc.activeElement,help);
 }
});

function manualPictureFixture(){
 const nodes=new Map(),paints=[];
 function element(tag){
  return Object.assign(new EventTarget(),{tag,style:{},dataset:{},children:[],hidden:true,attrs:{},
   setAttribute(k,v){this.attrs[k]=v;},focus(){doc.activeElement=this;},
   append(...children){this.children.push(...children);},replaceChildren(...children){this.children=children;},
   contains(n){return this===n||this.children.some(child=>child?.contains?.(n));},
   getContext:()=>({putImageData:(data,x,y)=>paints.push({data,x,y})})});
 }
 const doc=Object.assign(new EventTarget(),{getElementById:id=>nodes.get(id),createElement:element,
  defaultView:{ImageData:class{constructor(data,width,height){Object.assign(this,{data,width,height});}}}});
 for(const [,id] of html.matchAll(/ id="([^"]+)"/g))nodes.set(id,Object.assign(element('div'),{id}));
 const node=id=>nodes.get('oddballz-help-'+id),dialog=node('dialog');
 dialog.show=()=>{dialog.open=true;};dialog.close=()=>{dialog.open=false;dialog.dispatchEvent(new Event('close'));};
 node('popup').append(node('popup-text'));
 return {doc,nodes,node,paints,click:n=>n.dispatchEvent(new Event('click',{cancelable:true}))};
}

test('Help menu Alt+H then H retries a failed manual read in the open reader',async()=>{
 const {bindOddballzHelp}=await import('../../web/oddballz/app.js');
 const {doc,nodes,node}=manualPictureFixture(),pending=[];
 doc.defaultView=Object.assign(new EventTarget(),doc.defaultView);
 let shows=0;
 node('dialog').show=()=>{assert.ok(!node('dialog').open);node('dialog').open=true;shows++;};
 bindOddballzHelp(doc,key=>key,()=>new Promise((resolve,reject)=>pending.push({resolve,reject})));
 const {key}=wireHelpMenu(doc,nodes);
 function command(){
  nodes.get('oddballz-playpen').focus();
  assert.ok(key('h',{altKey:true}));assert.ok(key('h'));
 }
 command();assert.equal(pending.length,1);
 pending[0].reject(Error('temporary read failure'));await new Promise(resolve=>setImmediate(resolve));
 assert.equal(node('status').textContent,'oddballz.help.failed');
 command();assert.equal(pending.length,2);
 command();assert.equal(pending.length,2);
 assert.equal(shows,1);
 node('close').dispatchEvent(new Event('click'));
 pending[1].resolve([{title:'Closed request',paragraphs:[]}]);await new Promise(resolve=>setImmediate(resolve));
 assert.equal(node('dialog').open,false);assert.equal(node('topic').children.length,0);
 command();assert.equal(pending.length,3);
 nodes.get('oddballz-playpen').focus();
 pending[2].resolve([{title:'Contents',paragraphs:['Welcome']}]);await new Promise(resolve=>setImmediate(resolve));
 assert.equal(doc.activeElement,nodes.get('oddballz-playpen'));
 assert.equal(shows,2);assert.equal(node('status').textContent,'');assert.equal(node('topic').selectedIndex,0);
 assert.equal(node('topic').children[0].textContent,'Contents');
});

test('modeless Help finishing its load preserves focus on the playpen',async()=>{
 const {bindOddballzHelp}=await import('../../web/oddballz/app.js'),{doc,node,click}=manualPictureFixture();
 const request=Promise.withResolvers(),stage=doc.getElementById('oddballz-playpen');
 bindOddballzHelp(doc,k=>k,()=>request.promise);
 click(node('topics'));stage.focus();
 request.resolve([{title:'Contents',paragraphs:['Welcome']}]);await Promise.resolve();
 assert.ok(node('dialog').open);assert.equal(node('topic').selectedIndex,0);assert.equal(doc.activeElement,stage);
});

test('File Install Egg accepts a flat pack, preserves a failed selection for retry and leaves the current stage open',async()=>{
 const {bindOddballzEggPackInstall}=await import('../../web/oddballz/app.js'),{doc,click}=manualPictureFixture();
 doc.defaultView=Object.assign(new EventTarget(),doc.defaultView);
 const get=id=>doc.getElementById('egg-install-'+id),menu=doc.getElementById('odd-file-install');
 const dialog=get('dialog'),files=get('files'),ok=get('ok'),close=get('close'),status=get('status'),form=new EventTarget();
 const submits=[],attempts=[];
 dialog.querySelector=()=>form;dialog.show=()=>{dialog.open=true;};dialog.close=()=>{dialog.open=false;dialog.dispatchEvent(new Event('close'));};
 const t=(key,fields)=>fields?key+' '+fields.reason:key;
 const remaining=[{name:'Grinnz'}];
 assert.equal(bindOddballzEggPackInstall(doc,undefined,t,remaining),undefined);assert.equal(menu.hidden,true);
 assert.equal(bindOddballzEggPackInstall(doc,assert.fail,t,[]),undefined);assert.equal(menu.hidden,true);
 bindOddballzEggPackInstall(doc,selection=>{submits.push(selection);const result=Promise.withResolvers();attempts.push(result);return result.promise;},t,remaining);
 assert.equal(menu.hidden,false);click(menu);assert.equal(doc.activeElement,files);assert.equal(ok.disabled,true);
 const pick=entries=>{files.files=entries;files.dispatchEvent(new Event('change'));};
 const submit=()=>form.dispatchEvent(new Event('submit',{cancelable:true}));
 const blob={name:'ab.bin'},manifest={name:'pack.json'};
 pick([blob]);submit();assert.equal(status.textContent,'oddballz.install.missing');assert.equal(submits.length,0);
 pick([blob,manifest]);files.dispatchEvent(new Event('cancel',{bubbles:true}));assert.equal(dialog.open,true);assert.equal(ok.disabled,false);
 assert.ok(canLeave(doc.defaultView));
 submit();submit();click(close);click(menu);
 assert.equal(canLeave(doc.defaultView),false);
 assert.equal(dialog.dispatchEvent(new Event('cancel',{cancelable:true})),false);
 assert.equal(dialog.open,true);assert.deepEqual(submits,[[blob,manifest]]);
 attempts[0].reject(Error('Missing original texture'));await Promise.resolve();
 assert.equal(status.textContent,'oddballz.install.failed Missing original texture');assert.equal(doc.activeElement,ok);
 assert.ok(canLeave(doc.defaultView));submit();assert.equal(canLeave(doc.defaultView),false);
 assert.deepEqual(submits,[[blob,manifest],[blob,manifest]]);
 attempts[1].resolve('Grinnz');await Promise.resolve();
 assert.ok(dialog.open);assert.equal(ok.disabled,true);assert.equal(files.value,'');assert.equal(menu.hidden,true);
 assert.equal(status.textContent,'oddballz.install.done');assert.equal(doc.activeElement,close);
 assert.ok(canLeave(doc.defaultView));
 // Without a bar on this document the command's own button takes the focus (on the page it is File's heading: oddballz-menubar.test.mjs).
 click(close);assert.equal(dialog.open,false);assert.equal(doc.activeElement,menu);click(menu);assert.equal(dialog.open,false);
});

test('Demo Egg Only stays open, not modal, while Help is open over it and closes on OK',async()=>{
 const {bindOddballzDemoEgg,bindOddballzHelp}=await import('../../web/oddballz/app.js');
 const {doc,node,click}=manualPictureFixture(),egg=id=>doc.getElementById('demo-egg-'+id);
 const prompt=egg('dialog'),manual=node('dialog');
 prompt.show=()=>{prompt.open=true;};prompt.close=()=>{prompt.open=false;};
 manual.show=()=>{assert.ok(prompt.open);manual.open=true;};
 const world={retail:1,crate:{eggs:[{}]},shell:{field4:19}};
 assert.equal(await bindOddballzDemoEgg(doc,world,{}),undefined);
 world.crate.eggs[0].demoEggOnly=true;world.retail=0;
 assert.equal(await bindOddballzDemoEgg(doc,world,{}),undefined);
 world.retail=1;
 const source={module:'program',type:5,name:618,size:503,sha256:'9180d572bd252beef15f046a7f4cd2e96f51ff68e6c91147bf5ab35a2c4bd412'};
 const description={caption:'Demo Egg Only',controls:[{id:1,text:'OK'},{id:10,text:'Help'},{id:65535,text:'First paragraph.\n\nSecond paragraph.'}]};
 const dispatch=await bindOddballzDemoEgg(doc,world,{manifest:{files:{'program/dialogs/618':{source}}},
  file:async()=>new TextEncoder().encode(JSON.stringify(description))});
 bindOddballzHelp(doc,k=>k,async()=>[{title:'Contents',paragraphs:['Welcome']}]);
 assert.equal(dispatch(),true);assert.equal(doc.activeElement,egg('ok'));assert.equal(world.shell.field4,0);
 click(egg('help'));await Promise.resolve();
 assert.equal(manual.open,true);assert.equal(dispatch(),true);
 click(node('close'));assert.equal(manual.open,false);assert.equal(doc.activeElement,egg('help'));assert.equal(dispatch(),true);
 click(egg('ok'));assert.equal(dispatch(),false);
});

test('first-return Name Help opens above the open prompt, not modal, and preserves the draft through Escape and Close',async()=>{
 const {bindOddballzHelp}=await import('../../web/oddballz/app.js'),{doc,node,click}=manualPictureFixture();
 const name=id=>doc.getElementById('egg-name-'+id),prompt=name('dialog'),manual=node('dialog'),form=new EventTarget();
 prompt.querySelector=()=>form;prompt.show=()=>{prompt.open=true;};prompt.close=()=>{prompt.open=false;};
 manual.show=()=>{assert.ok(prompt.open);manual.open=true;};manual.showModal=()=>assert.fail('Help is never modal');
 const stage=doc.getElementById('oddballz-playpen'),writes=[];
 const world={shell:{field4:16,field20c:0,field20e:0},crate:{eggs:[{code:'HK',name:'Honker',tray:1,slot:1}]},
  scene:{eggInfoAvailable:true,creatureProfiles:{},writeEggInfo:async edit=>writes.push(edit)}};
 const dispatch=bindOddballzEggName(doc,world,k=>k,assert.fail);
 bindOddballzHelp(doc,k=>k,async()=>[{title:'Contents',paragraphs:['Welcome']}]);
 stage.focus();assert.equal(dispatch(),true);assert.equal(doc.activeElement,name('input'));name('input').value='Holly';
 assert.equal(name('help').hidden,false);
 for(const dismissal of ['Escape','Close']){
  click(name('help'));await Promise.resolve();
  assert.ok(manual.open);assert.equal(doc.activeElement,node('topic'));assert.equal(dispatch(),true);
  if(dismissal==='Escape')manual.dispatchEvent(Object.assign(new Event('keydown',{cancelable:true}),{key:'Escape'}));
  else click(node('close'));
  assert.equal(manual.open,false);assert.equal(doc.activeElement,name('help'));assert.equal(dispatch(),true);
  assert.equal(name('input').value,'Holly');assert.deepEqual(writes,[]);
 }
 form.dispatchEvent(new Event('submit',{cancelable:true}));assert.equal(name('help').disabled,true);
 await Promise.resolve();assert.equal(name('help').disabled,false);
 assert.deepEqual(writes,[{tray:1,slot:0,name:'Holly'}]);assert.equal(dispatch(),false);assert.equal(doc.activeElement,stage);
});

test('Egg Info Help opens Contents above the book and leaves the current egg and unsaved notes intact',async()=>{
 const {bindOddballzHelp}=await import('../../web/oddballz/app.js'),{doc,node,click}=manualPictureFixture();
 const get=id=>doc.getElementById('egg-info-'+id),book=get('dialog'),manual=node('dialog'),form=new EventTarget();
 book.querySelector=()=>form;book.show=()=>{book.open=true;};book.close=()=>{book.open=false;book.dispatchEvent(new Event('close'));};
 manual.show=()=>{assert.ok(book.open);manual.open=true;};
 const writes=[],save=Promise.withResolvers(),world={shell:{field4:15},cat:{},crate:{out:[{tray:1,slot:0}],eggs:info.entries},
  scene:{eggInfoAvailable:true,creatureProfiles:{},writeEggInfo(edit){writes.push(edit);return save.promise;}}};
 const dispatch=bindOddballzEggInfo(doc,world,k=>k,async()=>info);
 bindOddballzHelp(doc,k=>k,async()=>[{title:'Contents',paragraphs:['Welcome']}]);
 assert.match(html,/<button id="egg-info-help" type="button"/);
 const stage=doc.getElementById('oddballz-playpen');stage.focus();assert.ok(dispatch());
 assert.equal(get('help').disabled,true);await Promise.resolve();
 assert.equal(get('description').textContent,'HK info');assert.equal(get('help').hidden,false);assert.equal(get('help').disabled,false);
 get('name').value='Holly';get('notes').value='Likes music';click(get('help'));await Promise.resolve();
 assert.ok(manual.open);assert.ok(dispatch());assert.equal(node('topic').selectedIndex,0);
 click(node('close'));assert.equal(doc.activeElement,get('help'));assert.ok(book.open);
 assert.deepEqual([get('description').textContent,get('name').value,get('notes').value],['HK info','Holly','Likes music']);
 assert.deepEqual(writes,[]);form.dispatchEvent(new Event('submit',{cancelable:true}));
 assert.equal(get('help').disabled,true);assert.deepEqual(writes,[{tray:1,slot:0,notesKey:'eggz/HK',name:'Holly',notes:'Likes music'}]);
 save.resolve();await save.promise;await Promise.resolve();assert.equal(dispatch(),false);assert.equal(doc.activeElement,stage);
});

test('manual pictures retain inline offsets, original RGBA and focusable jump and definition hotspots',async()=>{
 const {bindOddballzHelp}=await import('../../web/oddballz/app.js'),{doc,node,paints,click}=manualPictureFixture();
 const pixels=Uint8ClampedArray.from({length:32},(_,i)=>i),bitmap={width:4,height:2,rgba:()=>pixels.slice(),
  hotspots:[{x:1,y:0,width:2,height:1,kind:'jump',target:'Destination'},
   {x:0,y:1,width:1,height:1,kind:'popup',target:'Definition'},{x:0,y:0,width:2,height:1,kind:'jump',target:'Unavailable'}]};
 const book=[{title:'Contents',paragraphs:['One Two',''],links:[{paragraph:0,start:4,end:7,target:'Destination'}],
  pictures:[{paragraph:0,offset:3,align:'inline',bitmap},{paragraph:1,offset:0,align:'right',bitmap}]},
  {title:'Destination',paragraphs:['Arrived']},{title:'Definition',paragraphs:[''],pictures:[{paragraph:0,offset:0,align:'left',
   bitmap:{...bitmap,hotspots:[{x:0,y:0,width:4,height:2,kind:'popup',target:'Destination'}]}}]}];
 bindOddballzHelp(doc,k=>k,async()=>book);click(node('topics'));await new Promise(resolve=>setImmediate(resolve));
 const article=node('article'),[before,holder,space,textLink,newline,endPicture]=article.children;
 assert.deepEqual([before,space,textLink.textContent,newline],['One',' ','Two','\n\n']);
 assert.deepEqual([holder.dataset.align,endPicture.dataset.align],['inline','right']);
 const [canvas,jump,definition]=holder.children;assert.equal(holder.children.length,3);
 assert.deepEqual([canvas.width,canvas.height,paints[0].data.data],[4,2,pixels]);assert.equal(paints.length,2);
 assert.deepEqual([jump.tag,jump.attrs['aria-label'],jump.href,jump.style.left,jump.style.width,jump.style.height],
  ['a','Destination','#oddballz-help-article','25%','50%','50%']);
 assert.deepEqual([definition.tag,definition.type,definition.attrs['aria-label'],definition.style.top],['button','button','Definition','50%']);
 click(definition);assert.equal(node('popup').hidden,false);assert.equal(node('popup-text').children[0].dataset.align,'left');
 assert.equal(node('topic').selectedIndex,0);
 click(node('popup-text').children[0].children[1]);assert.equal(node('popup-title').textContent,'Destination');
 click(node('popup-close'));assert.equal(doc.activeElement,definition);assert.equal(definition.attrs['aria-expanded'],'false');
 click(jump);assert.equal(node('topic').selectedIndex,1);assert.deepEqual(article.children,['Arrived']);assert.equal(doc.activeElement,article);
});

const helpDisk=new URL('../../resources/oddballz/help/ODDZHELP.HLP',import.meta.url);
test('retail manual displays the original 447 by 391 image and follows its authored hotspot controls',
 {skip:!existsSync(helpDisk)},async()=>{
 const {bindOddballzHelp}=await import('../../web/oddballz/app.js'),{loadOddballzHelp}=await import('../../web/oddballz/bundle.js');
 const file='help/ODDZHELP.HLP',bundle={manifest:{stageContents:1,files:{[file]:{source:{disk:'ODDZHELP.HLP'}}}},
  file:async key=>{assert.equal(key,file);return readFileSync(helpDisk);}};
 const book=await loadOddballzHelp(bundle),{doc,node,paints,click}=manualPictureFixture();
 bindOddballzHelp(doc,k=>k,async()=>book);click(node('topics'));await new Promise(resolve=>setImmediate(resolve));
 const index=book.findIndex(topic=>topic.pictures?.some(p=>p.bitmap.width===447&&p.bitmap.height===391));
 assert.ok(index>=0,'|bm4 is used by a visible retail Help topic');
 const select=node('topic'),article=node('article');
 select.selectedIndex=index;select.dispatchEvent(new Event('change'));
 const source=book[index].pictures.find(p=>p.bitmap.width===447).bitmap;
 const picture=article.children.find(n=>n.children?.[0]?.width===447);
 assert.equal(picture.children[0].height,391);
 const paint=paints.find(p=>p.data.width===447&&p.data.height===391);assert.deepEqual(paint.data.data,source.rgba());
 const controls=picture.children.slice(1);assert.equal(controls.length,24);
 assert.deepEqual(controls.map(c=>c.attrs['aria-label']),source.hotspots.map(s=>s.target));
 assert.ok(source.hotspots.every(s=>s.kind==='popup'));
 // Its heading is the first display record after a |TOPIC block boundary. The
 // context points to that record (0xc0000), while the title entry is at 0xb89bd.
 const boundary=source.hotspots.findIndex(s=>s.x===102&&s.y===183&&s.width===9&&s.height===44);
 assert.ok(boundary>=0);click(controls[boundary]);assert.equal(node('popup-title').textContent,'Minimize/Maximize Incubator Only');
 assert.match(node('popup-text').textContent,/Click on this tab button to hide your Oddballz Incubator/);
 click(node('popup-close'));assert.equal(doc.activeElement,controls[boundary]);assert.equal(select.selectedIndex,index);
 const jumpIndex=book.findIndex(topic=>topic.pictures?.some(p=>p.bitmap.hotspots?.some(s=>s.kind==='jump')));
 assert.ok(jumpIndex>=0);select.selectedIndex=jumpIndex;select.dispatchEvent(new Event('change'));
 const jump=article.children.flatMap(n=>n.children??[]).find(n=>n.className==='odd-help-hotspot'&&n.tag==='a');
 assert.ok(jump);click(jump);assert.equal(book[select.selectedIndex].title,jump.attrs['aria-label']);assert.equal(doc.activeElement,article);
});

test('retail walkthrough navigates real startup templates, returns from nested order, and ignores superseded pages',async()=>{
 const {bindOddballzStartupScreens}=await import('../../web/oddballz/app.js'),{createUiAvailability}=await import('../../web/shared/ui-availability.js');
 const folder=new URL('../../resources/oddballz/startup/retail/',import.meta.url),source=JSON.parse(readFileSync(new URL('module.json',folder)));
 const templates=new Map(source.entries.filter(e=>e.type===5).map(e=>[e.name,JSON.parse(readFileSync(new URL(e.file,folder)))]));
 for(const mode of ['full','hidden order','disabled next','hidden startup','disabled startup']){
  const nodes=new Map();
  function element(){return Object.assign(new EventTarget(),{hidden:true,dataset:{},children:[],focus(){doc.activeElement=this;},
   append(n){this.children.push(n);},replaceChildren(...children){this.children=children;}});}
  const doc=Object.assign(new EventTarget(),{getElementById:id=>nodes.get(id),createElement:element});
  for(const [,id] of html.matchAll(/ id="([^"]+)"/g))nodes.set(id,element());
  const node=s=>nodes.get('oddballz-startup'+s),dialog=node('-dialog'),body=node('-body');
  dialog.show=()=>{dialog.open=true;};dialog.close=()=>{dialog.open=false;dialog.dispatchEvent(new Event('close'));};
  nodes.get('oddballz-help-topics').hidden=false;
  let delay=null,loads=0;const visits=[],created=[],revoked=[];
  const load=async()=>{loads++;return {pages:[...templates.keys()],done:'Done',exit:'Exit',async page(id){
   visits.push(id);if(delay)await delay;
   const template=templates.get(id);
   return {template,pictures:new Map(template.controls.filter(c=>c.id===6000||c.id===6001).map(c=>[c.id,new Uint8Array([c.id])]))};
  }};};
  const settings={'hidden order':{hidden:['menu.help.how_to_order']},'disabled next':{disabled:['intro.next']},
   'hidden startup':{hidden:['menu.help.startup_screens']},'disabled startup':{disabled:['menu.help.startup_screens']}};
  bindOddballzStartupScreens(doc,k=>k,load,createUiAvailability(settings[mode]),{
   createObjectURL(){const url='blob:test-'+created.length;created.push(url);return url;},revokeObjectURL(url){revoked.push(url);}});
  const {key,summary}=wireHelpMenu(doc,nodes);
  const click=s=>node(s).dispatchEvent(new Event('click')),settle=()=>new Promise(resolve=>setImmediate(resolve));
  assert.ok(key('h',{altKey:true}));
  if(mode.endsWith('startup')){
   assert.equal(key('s'),false);assert.equal(loads,0);continue;
  }
  assert.ok(key('S'));await settle();assert.equal(node('-title').textContent,'Welcome to Oddballz');assert.equal(node('-done').textContent,'Done');
  assert.ok(node('-prev').hidden);assert.equal(body.dataset.page,2001);
  if(mode==='disabled next'){assert.ok(node('-next').disabled);dialog.dispatchEvent(new Event('cancel',{cancelable:true}));
   assert.equal(dialog.open,false);assert.deepEqual(visits,[2001]);continue;}
  click('-next');await settle();assert.equal(node('-title').textContent,'Oddballz Characters');
  if(mode==='full'){
   click('-order');await settle();assert.equal(node('-title').textContent,'How To Order');assert.equal(node('-done').textContent,'OK');
   click('-done');await settle();assert.equal(body.dataset.page,2002);assert.equal(doc.activeElement,node('-order'));
   click('-prev');await settle();assert.equal(body.dataset.page,2001);
   dialog.dispatchEvent(new Event('cancel',{cancelable:true}));await settle();assert.equal(body.dataset.page,2002);
  }else assert.ok(node('-order').hidden);
  click('-next');await settle();assert.equal(body.dataset.page,2003);
  click('-next');await settle();assert.equal(body.dataset.page,2004);
  click('-next');await settle();
  if(mode==='full'){assert.equal(body.dataset.page,2005);click('-done');}
  else assert.ok(!visits.includes(2005));
  assert.equal(dialog.open,false);assert.equal(doc.activeElement,summary);assert.deepEqual(revoked,created);
  let release;delay=new Promise(resolve=>{release=resolve;});assert.ok(key('h',{altKey:true}));assert.ok(key('s'));await settle();
  click('-done');release();await settle();assert.equal(dialog.open,false);assert.equal(body.children.length,0);
 }
});

test('How To Order opens original retail dialog 2005 on demand and closes to the visible Help summary',async()=>{
 const {hasOddballzOrder}=await import('../../web/oddballz/bundle.js');
 const {prepareOddballzOrder}=await import('../../web/oddballz/app.js');
 const read=name=>readFileSync(new URL('../../resources/oddballz/startup/retail/'+name,import.meta.url));
 const path='dialogs/2005 How To Order.json',template=JSON.parse(read(path));
 const entry=JSON.parse(read('module.json')).entries.find(row=>row.name===2005);
 const values=JSON.parse(read('strings.json'));assert.equal(values[1005],'2005');
 const file='startup/retail/order',row={source:{module:'startup/retail',type:5,name:2005,path,size:entry.size,sha256:entry.sha256}};
 let reads=0;
 const bundle={manifest:{stageContents:1,files:{[file]:row}},async file(id){assert.equal(id,file);reads++;return read(path);}};
 assert.equal(hasOddballzOrder({manifest:{stageContents:1,files:{}}}),false);
 const nodes=new Map(),doc=Object.assign(new EventTarget(),{getElementById:id=>nodes.get(id),createElement:tag=>({tag})});
 for(const [,id] of html.matchAll(/ id="([^"]+)"/g))
  nodes.set(id,Object.assign(new EventTarget(),{hidden:true,dataset:{},focus(){doc.activeElement=this;}}));
 const node=s=>nodes.get('oddballz-order'+s),dialog=node('-dialog'),body=node('-text');
 dialog.show=()=>{dialog.open=true;};dialog.close=()=>{dialog.open=false;dialog.dispatchEvent(new Event('close'));};
 body.replaceChildren=(...children)=>{body.children=children;};
 const {key,summary}=wireHelpMenu(doc,nodes,true);
 await prepareOddballzOrder(doc,bundle,k=>k,async(url,init)=>{
  assert.equal(url,'/api/runtime-config');assert.equal(init.cache,'no-store');return {ok:true,json:async()=>({hidden:[],disabled:[]})};
 });
 assert.equal(reads,0);
 assert.ok(key('h',{altKey:true}));assert.equal(key('s'),false);assert.ok(key('o'));
 assert.equal(doc.activeElement,node('-ok'));await new Promise(resolve=>setImmediate(resolve));
 assert.equal(reads,1);assert.equal(node('-title').textContent,template.caption);
 const source=template.controls.filter(c=>c.class==='Static'&&c.text).sort((a,b)=>a.y-b.y);
 assert.deepEqual(body.children.map(p=>[p.tag,p.textContent]),source.map(c=>['p',c.text]));
 assert.match(source[1].text,/£14\.99/);
 node('-ok').dispatchEvent(new Event('click'));assert.equal(dialog.open,false);assert.equal(doc.activeElement,summary);
 assert.ok(key('H',{altKey:true}));assert.ok(key('O'));assert.equal(reads,1);
 dialog.dispatchEvent(new Event('cancel',{cancelable:true}));assert.equal(dialog.open,false);
});

test('Oddballz ordering deployment policy gates the pending command and mnemonic without blocking other Help entries',async()=>{
 const {prepareOddballzOrder}=await import('../../web/oddballz/app.js');
 const controlKey='menu.help.how_to_order';
 for(const mode of ['hidden','disabled','failure','legacy']){
  const nodes=new Map(),doc=Object.assign(new EventTarget(),{getElementById:id=>nodes.get(id)});
  for(const [,id] of html.matchAll(/ id="([^"]+)"/g))
   nodes.set(id,Object.assign(new EventTarget(),{hidden:true,dataset:{},focus(){doc.activeElement=this;}}));
  const order=nodes.get('oddballz-order'),about=nodes.get('oddballz-about');about.hidden=false;
  let aboutOpens=0,requests=0;about.addEventListener('click',()=>aboutOpens++);
  const {key}=wireHelpMenu(doc,nodes,true);
  const bundle={manifest:{stageContents:1,files:mode==='legacy'?{}:{'startup/retail/order':{}}},file:assert.fail};
  let release;const wait=new Promise(resolve=>{release=resolve;});
  const mounting=prepareOddballzOrder(doc,bundle,k=>k,async()=>{
   requests++;await wait;
   return {ok:mode!=='failure',json:async()=>({[mode]:[controlKey]})};
  });
  assert.ok(order.hidden);assert.ok(key('h',{altKey:true}));assert.equal(key('o'),false);assert.ok(key('a'));assert.equal(aboutOpens,1);
  release();if(mode==='failure')await assert.rejects(mounting,/deployment settings/);else assert.equal(await mounting,null);
  assert.equal(requests,mode==='legacy'?0:1);
  assert.equal(order.hidden,mode!=='disabled');
  if(mode==='disabled')assert.equal(order.disabled,true);
  assert.ok(key('h',{altKey:true}));assert.equal(key('o'),false);
  order.dispatchEvent(new Event('click'));assert.ok(!nodes.get('oddballz-order-dialog').open);
 }
});

test('Help About opens retail credits on demand, survives a failed read and restores menu focus',async()=>{
 const nodes=new Map(),doc=Object.assign(new EventTarget(),{getElementById:id=>nodes.get(id)});
 for(const [,id] of html.matchAll(/ id="([^"]+)"/g))
  nodes.set(id,Object.assign(new EventTarget(),{hidden:true,focus(){doc.activeElement=this;}}));
 const menu=nodes.get('oddballz-about');
 assert.ok(menu,'Help menu includes the original About command 107');
 const dialog=nodes.get('oddballz-about-dialog'),credits=nodes.get('oddballz-about-credits'),status=nodes.get('oddballz-about-status');
 dialog.show=()=>{assert.ok(!dialog.open);dialog.open=true;};
 dialog.close=()=>{dialog.open=false;dialog.dispatchEvent(new Event('close'));};
 const {bindOddballzAbout}=await import('../../web/oddballz/app.js');
 const click=node=>node.dispatchEvent(new Event('click')),pending=[];
 bindOddballzAbout(doc,key=>key,()=>new Promise((resolve,reject)=>pending.push({resolve,reject})));
 const {key,summary,menu:group}=wireHelpMenu(doc,nodes);
 assert.equal(menu.hidden,false);assert.equal(pending.length,0);
 assert.ok(key('H',{altKey:true}));assert.equal(key('g'),false);assert.equal(key('h'),false);
 assert.ok(key('A'));assert.equal(group.open,false);assert.ok(dialog.open);assert.equal(pending.length,1);
 pending[0].reject(new Error('missing bytes'));await Promise.resolve();
 assert.equal(status.textContent,'oddballz.about.failed');
 click(nodes.get('oddballz-about-ok'));assert.equal(doc.activeElement,summary);
 click(menu);pending[1].resolve(['Oddballz was Created by','    ','     Julie & Christy']);await Promise.resolve();
 assert.equal(credits.textContent,'Oddballz was Created by\n    \n     Julie & Christy');
 dialog.dispatchEvent(new Event('cancel',{cancelable:true}));assert.equal(dialog.open,false);
 assert.equal(doc.activeElement,summary);click(menu);assert.equal(pending.length,2);
});
const info={
 trayCount:2,entries:[{code:'HK',name:'Honker',tray:1,slot:1,collected:true,description:'HK info',defaultNotes:'HK notes'}],
 welcome:{description:'Welcome',defaultNotes:''},collection:{description:'Collection',defaultNotes:''},
 strings:new Map([[7055,'Oddballz'],[7057,'How to Collect'],[7101,'Just Hatched']])
};
function fixture({view,createBook}={}){
 const nodes=new Map(),doc=Object.assign(new EventTarget(),{body:{},defaultView:view,getElementById:id=>nodes.get(id)});
 const element=()=>Object.assign(new EventTarget(),{focus(){doc.activeElement=this;},click(){if(!this.disabled)this.dispatchEvent(new Event('click'));}});
 for(const [,id] of html.matchAll(/ id="([^"]+)"/g))nodes.set(id,element());
 const get=id=>nodes.get('egg-info-'+id),form=element(),dialog=get('dialog');
 nodes.get('oddballz-help-topics').hidden=nodes.get('oddballz-about').hidden=nodes.get('oddballz-order').hidden=nodes.get('oddballz-startup').hidden=true;
 dialog.querySelector=selector=>{assert.equal(selector,'form');return form;};
 dialog.show=()=>{assert.ok(!dialog.open);dialog.open=true;};
 dialog.close=()=>{dialog.open=false;dialog.dispatchEvent(new Event('close'));};
 doc.activeElement=doc.body;
 const world={scene:{eggInfoAvailable:true,creatureProfiles:{integers:new Map(),eggNames:new Map(),eggNotes:new Map()}},shell:{field4:15},crate:{out:[{tray:1,slot:0}],eggs:[{tray:1,slot:1,code:'HK'}]},cat:{sliders:Array(15).fill({value:4})}};
 world.scene.writeEggInfo=()=>assert.fail('Unexpected Egg Info write');
 const pending=[],dispatch=bindOddballzEggInfo(doc,world,key=>key,()=>new Promise((resolve,reject)=>pending.push({resolve,reject})),createBook);
 const helpMenu=wireHelpMenu(doc,nodes);
 return{world,doc,dialog,form,get,nodes,pending,dispatch,helpMenu};
}

test('Egg Info claims the shelf command once, snapshots the out egg and navigates the modal with real session pages',async()=>{
 const {doc,world,dialog,form,get,nodes,pending,dispatch}=fixture();
 assert.ok(dispatch());assert.equal(world.shell.field4,0);assert.equal(dialog.open,true);
 assert.equal(get('fields').hidden,true);assert.equal(doc.activeElement,get('cancel'));
 world.crate.out.length=0;world.shell.field4=15;assert.ok(dispatch());assert.equal(pending.length,1);
 pending[0].resolve(info);await Promise.resolve();
 assert.equal(get('fields').hidden,false);assert.equal(get('description').textContent,'HK info');
 assert.equal(get('notes').value,'HK notes');
 get('next').click();assert.equal(get('description').textContent,'Collection');
 get('prev').click();assert.equal(get('description').textContent,'HK info');
 const submit=new Event('submit',{cancelable:true});form.dispatchEvent(submit);
 assert.ok(submit.defaultPrevented);assert.equal(dispatch(),false);assert.equal(dialog.open,false);
 assert.equal(doc.activeElement,nodes.get('oddballz-playpen'));
});

test('Egg Info cycles species portraits on delivered ticks and discards stale frames on navigation, hide and close',async()=>{
 const timers=new Map(),loads=[],signals=[],paints=[],images=[];
 let serial=0;
 const view=Object.assign(new EventTarget(),{
  setInterval(fn,ms){assert.equal(ms,30);assert.equal(timers.size,0);timers.set(++serial,fn);return serial;},
  clearInterval(id){assert.ok(timers.delete(id));}
 });
 function createBook(...args){
  const book=createOddballzEggInfo(...args);
  return {...book,get page(){
   const page=book.page;
   return page.kind==='egg'?{...page,portraitDisplay:signal=>{
    signals.push(signal);return new Promise(resolve=>loads.push(resolve));
   }}:page;
  }};
 }
 const {doc,dialog,get,nodes,pending,dispatch}=fixture({view,createBook}),canvas=get('portrait');
 canvas.getContext=()=>({
  createImageData(w,h){assert.deepEqual([w,h],[2,2]);const image={data:new Uint8ClampedArray(w*h*4)};images.push(image);return image;},
  putImageData(image,x,y){assert.equal(image,images.at(-1));assert.deepEqual([x,y],[0,0]);paints.push([...image.data]);}
 });
 const palette=new Uint8Array(768);
 for(let n=0;n<6;n++)palette.set([n,10+n,20+n],n*3);
 const frames=[0,1,2].map(n=>({width:4,height:2,pixels:Uint8Array.of(n,n+1,99,99,n+2,n+3,99,99)}));
 let paletteReads=0;
 const observedPalette=new Proxy(Array.from(palette),{get(values,key){if(/^\d+$/.test(String(key)))paletteReads++;return values[key];}});
 const display={width:2,height:2,palette:observedPalette,frames};
 assert.ok(dispatch());pending[0].resolve(info);await Promise.resolve();
 assert.equal(signals[0].aborted,false);get('next').click();assert.equal(signals[0].aborted,true);
 loads.shift()(display);await Promise.resolve();
 assert.equal(timers.size,0);assert.equal(canvas.hidden,true);
 get('prev').click();loads.shift()(display);await Promise.resolve();
 assert.equal(canvas.hidden,false);assert.equal(paints.length,0);assert.equal(images.length,1);
 const tick=timers.get(serial),readsBeforePlayback=paletteReads;
 tick();assert.equal(paletteReads,readsBeforePlayback,'palette was prepared before playback');doc.hidden=true;doc.dispatchEvent(new Event('visibilitychange'));tick();assert.equal(timers.size,0);
 doc.hidden=false;doc.dispatchEvent(new Event('visibilitychange'));assert.equal(timers.size,1);
 timers.get(serial)();timers.get(serial)();
 assert.deepEqual(paints,[1,2,0].map(first=>[0,1,2,3].flatMap(delta=>{
  const n=first+delta;return [n,10+n,20+n,255];
 })));
 // A queued timer from the old page cannot repaint it after cancellation.
 get('next').click();tick();assert.equal(paints.length,3);assert.equal(timers.size,0);
 get('prev').click();view.dispatchEvent(new Event('pagehide'));loads.shift()(display);await Promise.resolve();
 assert.equal(signals.at(-1).aborted,true);assert.equal(timers.size,0);assert.equal(canvas.width,0);
 view.dispatchEvent(new Event('pageshow'));loads.shift()(display);await Promise.resolve();
 assert.equal(timers.size,1);assert.equal(images.length,2);
 const last=timers.get(serial);get('cancel').click();last();
 assert.equal(signals.at(-1).aborted,true);
 assert.equal(paints.length,3);assert.equal(timers.size,0);assert.equal(canvas.hidden,true);
 assert.equal(dialog.open,false);assert.equal(doc.activeElement,nodes.get('oddballz-playpen'));
});

test('Egg Info defers unfinished portrait generation across visibility changes and cached-page restoration',async()=>{
 const view=new EventTarget(),loads=[];
 function createBook(...args){
  const book=createOddballzEggInfo(...args);
  return {...book,get page(){
   const page=book.page;
   return page.kind==='egg'?{...page,portraitDisplay:signal=>new Promise(resolve=>loads.push({signal,resolve}))}:page;
  }};
 }
 const {doc,dispatch,pending,get}=fixture({view,createBook});
 const visibility=hidden=>{doc.hidden=hidden;doc.dispatchEvent(new Event('visibilitychange'));};
 visibility(true);dispatch();pending[0].resolve(info);await Promise.resolve();
 assert.equal(loads.length,0);
 get('notes').value='unfinished draft';
 visibility(false);assert.equal(loads.length,1);visibility(true);assert.equal(loads[0].signal.aborted,true);
 visibility(false);visibility(false);assert.equal(loads.length,2);
 loads[0].resolve({});await Promise.resolve();assert.equal(get('art-error').hidden,true);
 visibility(true);view.dispatchEvent(new Event('pagehide'));assert.equal(loads[1].signal.aborted,true);
 view.dispatchEvent(new Event('pageshow'));assert.equal(loads.length,2);
 visibility(false);view.dispatchEvent(new Event('pageshow'));assert.equal(loads.length,3);
 loads[1].resolve({});loads[2].resolve(null);await Promise.resolve();
 visibility(true);visibility(false);assert.equal(loads.length,3);
 assert.equal(get('notes').value,'unfinished draft');assert.equal(get('art-error').hidden,true);
 get('cancel').click();
});

test('Egg Info paints only the current introductory card and releases its picture on close',async()=>{
 const {world,get,pending,dispatch}=fixture(),art=get('art'),wait=[];
 art.removeAttribute=key=>{delete art[key];};
 const picture=()=>new Promise((resolve,reject)=>wait.push({resolve,reject}));
 world.crate.out.length=0;dispatch();
 pending[0].resolve({...info,welcome:{...info.welcome,picture},collection:{...info.collection,picture}});
 await Promise.resolve();
 get('next').click();assert.equal(get('description').textContent,'HK info');assert.equal(art.hidden,true);
 wait[0].resolve(Uint8Array.of(1));await Promise.resolve();assert.equal(art.src,undefined);
 get('next').click();wait[1].reject(Error('corrupt collection art'));await Promise.resolve();
 assert.equal(get('art-error').hidden,false);assert.equal(get('notes').readOnly,false);
 get('prev').click();assert.equal(get('art-error').hidden,true);
 get('next').click();wait[2].resolve(Uint8Array.of(56));await Promise.resolve();
 assert.equal(art.hidden,false);assert.deepEqual([...new Uint8Array(await (await fetch(art.src)).arrayBuffer())],[56]);
 const url=art.src;get('cancel').click();assert.equal(art.hidden,true);assert.equal(art.src,undefined);
 await assert.rejects(fetch(url));
 world.shell.field4=15;dispatch();pending[1].resolve({...info,welcome:{...info.welcome,picture}});await Promise.resolve();
 get('cancel').click();wait[3].resolve(Uint8Array.of(2));await Promise.resolve();assert.equal(art.src,undefined);
});

test('Egg Info Enter on the scrollable description accepts the draft while Notes retains multiline Enter',async()=>{
 const {doc,dialog,world,form,get,pending,dispatch,nodes}=fixture(),writes=[];
 form.requestSubmit=button=>{assert.equal(button,get('ok'));form.dispatchEvent(new Event('submit',{cancelable:true}));};
 world.scene.writeEggInfo=edit=>writes.push(edit);
 assert.ok(dispatch());pending[0].resolve(info);await Promise.resolve();
 const press=(target,key,options={})=>target.dispatchEvent(Object.assign(new Event('keydown',{cancelable:true}),{key,...options}));
 get('notes').focus();assert.ok(press(get('notes'),'Enter'));assert.ok(dialog.open);
 get('notes').value='Line one\nLine two';get('name').value='Holly';
 const description=get('description');description.focus();
 assert.ok(press(description,'PageDown'));assert.ok(press(description,'Enter',{isComposing:true}));
 assert.deepEqual(writes,[]);assert.equal(press(description,'Enter'),false);assert.equal(dialog.open,false);
 assert.deepEqual(writes,[{tray:1,slot:0,notesKey:'eggz/HK',name:'Holly',notes:'Line one\nLine two'}]);
 assert.equal(doc.activeElement,nodes.get('oddballz-playpen'));
});

test('Alt H then G opens Get Oddballz Info from its menu without stealing ordinary typing or other commands',async()=>{
 const {world,doc,dialog,get,pending,helpMenu:{menu:help,summary,key}}=fixture();
 world.shell.field4=7;
 assert.equal(key('g'),false);assert.equal(key('h',{altKey:true,ctrlKey:true}),false);
 const editor={closest:()=>true};doc.activeElement=editor;assert.equal(key('h',{altKey:true}),false);
 doc.activeElement=doc.body;assert.equal(key('H',{altKey:true}),true);
 // The shared bar opens its menu with the focus on the first row (the page's old menu left it on the heading).
 assert.equal(help.open,true);assert.equal(doc.activeElement.textContent,'Get Oddballz Info...');
 assert.equal(key('g',{metaKey:true}),false);assert.equal(pending.length,0);
 assert.equal(key('Escape'),true);assert.equal(help.open,false);assert.equal(key('G'),false);
 assert.ok(key('h',{altKey:true}));assert.ok(key('G'));assert.equal(help.open,false);
 assert.equal(dialog.open,true);assert.equal(world.shell.field4,7);assert.equal(pending.length,1);
 assert.equal(key('H',{altKey:true}),false);pending[0].resolve(info);await Promise.resolve();
 assert.equal(get('description').textContent,'HK info');get('cancel').click();assert.equal(doc.activeElement,summary);
});

test('Get Oddballz Info menu opens the first out egg or the welcome page without consuming another shell command',async()=>{
 const {world,doc,dialog,get,nodes,pending,dispatch,helpMenu}=fixture();
 const menu=nodes.get('oddballz-get-info');
 assert.ok(menu,'the player can open Get Oddballz Info from the playpen menu');
 assert.equal(helpMenu.summary.hidden,false);
 world.shell.field4=7;
 for(const [out,description] of [[[{tray:1,slot:0}],'HK info'],[[],'Welcome']]){
  world.crate.out=out;menu.focus();menu.click();
  assert.equal(dialog.open,true);assert.equal(dispatch(),true);
  assert.equal(world.shell.field4,7);
  pending.at(-1).resolve(info);await Promise.resolve();
  assert.equal(get('description').textContent,description);
  get('cancel').click();assert.equal(dispatch(),false);assert.equal(doc.activeElement,helpMenu.summary);
 }
});

test('Egg Info Escape cancels an in-flight page, ignores its stale load and permits a fresh attempt after failure',async()=>{
 const {world,dialog,get,pending,dispatch}=fixture();
 assert.ok(dispatch());const escape=new Event('cancel',{cancelable:true});
 dialog.dispatchEvent(escape);assert.ok(escape.defaultPrevented);assert.equal(dispatch(),false);
 world.shell.field4=15;assert.ok(dispatch());
 pending[0].resolve(info);await Promise.resolve();assert.equal(get('fields').hidden,true);
 pending[1].reject(new Error('missing data'));await Promise.resolve();
 assert.ok(dispatch());assert.equal(get('status').textContent,'oddballz.eggInfo.failed');assert.equal(get('ok').disabled,true);
 get('cancel').click();assert.equal(dispatch(),false);
 world.shell.field4=15;assert.ok(dispatch());pending[2].resolve(info);await Promise.resolve();
 assert.equal(get('description').textContent,'HK info');assert.equal(get('status').textContent,'');
});

test('Egg Info commits the page being left, cancels only current edits, and reopens accepted names and notes',async()=>{
 const {world,doc,dialog,form,get,pending,dispatch}=fixture(),writes=[];
 world.scene.writeEggInfo=delta=>writes.push({...delta});
 const open=async()=>{
  world.shell.field4=15;assert.ok(dispatch());pending.at(-1).resolve(info);await Promise.resolve();
 };
 await open();
 assert.equal(doc.activeElement,get('name'));
 get('name').value='Henry';get('notes').value='Circles the room.';
 get('next').click();assert.equal(get('description').textContent,'Collection');
 get('notes').value='Unfinished note';get('cancel').click();
 assert.equal(dialog.open,false);
 assert.ok(writes.some(delta=>delta.name==='Henry'));
 assert.ok(writes.some(delta=>delta.notes==='Circles the room.'));
 assert.ok(writes.every(delta=>delta.notes!=='Unfinished note'));

 await open();
 assert.deepEqual([get('name').value,get('notes').value],['Henry','Circles the room.']);
 get('notes').value='';form.dispatchEvent(new Event('submit',{cancelable:true}));
 assert.equal(dialog.open,false);
 await open();assert.equal(get('notes').value,'');
 get('name').value='Discarded';dialog.dispatchEvent(new Event('cancel',{cancelable:true}));
 await open();assert.equal(get('name').value,'Henry');
});

test('Egg Info preserves a 128-character saved name when the player only edits notes',async()=>{
 const {world,form,get,pending,dispatch}=fixture(),writes=[];
 const original='H'.repeat(127)+'!';
 world.scene.creatureProfiles.eggNames.set('1/0',original);
 world.scene.writeEggInfo=delta=>writes.push(delta);
 async function open(){
  world.shell.field4=15;assert.ok(dispatch());pending.at(-1).resolve(info);await Promise.resolve();
  assert.equal(get('name').value,original);
 }
 const submit=()=>form.dispatchEvent(new Event('submit',{cancelable:true}));
 await open();submit();assert.deepEqual(writes,[]);
 await open();get('notes').value='First visit';get('next').click();
 assert.deepEqual(writes,[{tray:1,slot:0,notesKey:'eggz/HK',notes:'First visit'}]);
 get('prev').click();assert.equal(get('name').value,original);
 get('name').value='Renamed';submit();assert.equal(writes.at(-1).name,'Renamed');
});

test('Egg Info saves an installed Grinnz through the dialog and reopens it on the correct tray after reload',async()=>{
 const {indexedDB}=memoryOrigin();
 const grinnz={code:'GZ',name:'Grinnz',tray:2,slot:1,collected:true,description:'Grinnz info',defaultNotes:'GZ notes'};
 const data={...info,trayCount:3,entries:[...info.entries,grinnz]};
 async function open(tray){
  const view=fixture();
  view.world.crate.eggs=data.entries;
  view.world.crate.out=[{tray,slot:0}];
  const retire=await bindOddballzCreatureProfiles(view.world.scene,{
   openStorage:options=>openOddballzStorage({...options,indexedDB}),onFailure:assert.fail
  });
  view.dispatch();view.pending[0].resolve(data);
  await Promise.resolve();
  return {...view,retire};
 }
 const first=await open(2);
 assert.equal(first.get('breed').textContent,'Grinnz');
 first.get('name').value='Pepper';first.get('notes').value='Likes the ball.';
 first.get('prev').click();
 await new Promise(setImmediate);
 assert.equal(first.get('breed').textContent,'Honker');
 assert.equal(first.get('name').value,'');
 first.get('name').value='Unfinished';first.get('cancel').click();
 first.retire();

 const second=await open(1);
 assert.equal(second.get('name').value,'');
 second.get('next').click();
 assert.deepEqual([second.get('name').value,second.get('notes').value],['Pepper','Likes the ball.']);
 second.get('notes').value='';
 const closed=new Promise(resolve=>second.dialog.addEventListener('close',resolve,{once:true}));
 second.form.dispatchEvent(new Event('submit',{cancelable:true}));
 await closed;second.retire();

 const third=await open(2);
 assert.deepEqual([third.get('name').value,third.get('notes').value],['Pepper','']);
 third.get('cancel').click();third.retire();
});

test('advertised Jester and installed Eggz Jester retain separate Egg Info notes across reopen',async()=>{
 const {indexedDB}=memoryOrigin();
 const readNotes=path=>readFileSync(new URL('../../resources/oddballz/'+path,import.meta.url),'latin1').split('\0')[0].replace(/\r\n?/g,'\n');
 const advertisedNotes=readNotes('common/base/text/HOW2CLCT.def'),installedNotes=readNotes('eggs/JESTER/odd/text/JE.def');
 async function open(collected){
  const page=fixture();
  const jester={code:'JE',name:'Jester',tray:1,slot:5,collected,description:'Jester',defaultNotes:collected?installedNotes:advertisedNotes};
  page.world.crate.eggs=collected?[...info.entries,jester]:info.entries;
  const retire=await bindOddballzCreatureProfiles(page.world.scene,{openStorage:opts=>openOddballzStorage({...opts,indexedDB}),onFailure:assert.fail});
  page.dispatch();page.pending[0].resolve({...info,entries:[...info.entries,jester]});await Promise.resolve();
  page.get('next').click();assert.equal(page.get('breed').textContent,'Jester');
  assert.equal(page.get('name').disabled,!collected);
  return {...page,retire};
 }
 async function save(page,notes){
  page.get('notes').value=notes;
  const closed=new Promise(resolve=>page.dialog.addEventListener('close',resolve,{once:true}));
  page.form.dispatchEvent(new Event('submit',{cancelable:true}));await closed;page.retire();
 }
 const first=await open(false);assert.equal(first.get('notes').value,advertisedNotes);
 await save(first,'Look for the Jester egg.');
 const installed=await open(true);assert.equal(installed.get('notes').value,installedNotes);
 installed.get('name').value='Jingles';await save(installed,'Likes the Grub Jar.');
 const advertised=await open(false);assert.equal(advertised.get('notes').value,'Look for the Jester egg.');
 advertised.get('cancel').click();advertised.retire();
 const recalled=await open(true);
 assert.deepEqual([recalled.get('name').value,recalled.get('notes').value],['Jingles','Likes the Grub Jar.']);
 recalled.get('cancel').click();recalled.retire();
});

test('legacy Egg Info notes remain readable in both catalogues until each page is edited',async()=>{
 const {createOddballzEggInfo}=await import('../../web/oddballz/egg-info.js');
 const {indexedDB}=memoryOrigin(),storage=await openOddballzStorage({indexedDB});
 await storage.writeEggInfo({notesKey:'egg/JE',notes:'Old notebook'});
 const open=async collected=>{
  const world={cat:{},scene:{creatureProfiles:await storage.readCreatureProfiles(),writeEggInfo:edit=>storage.writeEggInfo(edit)}};
  const entry={code:'JE',name:'Jester',tray:1,slot:5,collected,description:'Jester',defaultNotes:'Original notes'};
  return createOddballzEggInfo(world,{...info,entries:[entry]},null,'JE');
 };
 for(const collected of [false,true])assert.equal((await open(collected)).page.notes,'Old notebook');
 const installed=await open(true);await installed.accept({name:'',notes:''});
 assert.equal((await open(true)).page.notes,'');assert.equal((await open(false)).page.notes,'Old notebook');
 const advertised=await open(false);await advertised.accept({name:'',notes:'Collection list'});
 assert.equal((await open(false)).page.notes,'Collection list');assert.equal((await open(true)).page.notes,'');
 assert.equal((await storage.readCreatureProfiles()).eggNotes.get('egg/JE'),'Old notebook');
 storage.close();
});

test('Egg Info holds the typed draft through a pending and failed write, then navigates after retry',async()=>{
 const {world,doc,dialog,get,pending,dispatch}=fixture();
 let resolve,reject,saves=0;
 world.scene.writeEggInfo=()=>{saves++;return new Promise((yes,no)=>{resolve=yes;reject=no;});};
 dispatch();pending[0].resolve(info);await Promise.resolve();
 get('name').value='H';get('next').focus();get('next').click();get('next').click();
 assert.equal(get('next').disabled,true);doc.activeElement=doc.body; // A disabled focused button loses DOM focus.
 dialog.dispatchEvent(new Event('cancel',{cancelable:true}));
 assert.ok(dispatch());assert.equal(saves,1);assert.equal(get('notes').disabled,true);
 reject(new Error('quota'));await Promise.resolve();await Promise.resolve();
 assert.equal(doc.activeElement,get('next'));
 assert.equal(get('name').value,'H');assert.equal(get('status').textContent,'oddballz.eggInfo.saveFailed');
 assert.equal(world.scene.creatureProfiles.eggNames.has('1/0'),false);
 get('next').click();assert.equal(get('next').disabled,true);doc.activeElement=doc.body;
 resolve();await Promise.resolve();await Promise.resolve();assert.equal(doc.activeElement,get('next'));
 assert.equal(get('description').textContent,'Collection');get('prev').click();
 assert.equal(get('name').value,'H');
});

test('Egg Info permits notes on the special pages and an advertised egg while keeping its name disabled',async()=>{
 const {world,get,pending,dispatch}=fixture(),written=[];
 world.crate.out=[];world.scene.writeEggInfo=edit=>written.push(edit);
 dispatch();pending[0].resolve({...info,entries:[{...info.entries[0],collected:false}]});await Promise.resolve();
 assert.equal(get('description').textContent,'Welcome');get('notes').value='Hello';get('next').click();
 assert.equal(get('name').disabled,true);assert.equal(get('notes').readOnly,false);
 get('notes').value='Find this egg';get('next').click();
 get('notes').value='Catalog';get('prev').click();
 assert.deepEqual(written,[{notesKey:'welcome',notes:'Hello'},{tray:1,slot:0,notesKey:'ptzfiles/odd/HK',notes:'Find this egg'},{notesKey:'collection',notes:'Catalog'}]);
 assert.equal(get('notes').value,'Find this egg');
});

test('Name Your Oddballz accepts a nonempty name and opens Get Info on the returned slot without saving a draft',async()=>{
 const {world,doc,nodes,pending,dispatch,get}=fixture(),writes=[];
 world.crate.out=[];world.crate.eggs[0].name='Honker';world.scene.eggNameAvailable=true;
 world.scene.writeEggInfo=changes=>writes.push(changes);
 const el=id=>nodes.get('egg-name-'+id),panel=el('dialog'),form=new EventTarget();
 panel.show=()=>{panel.open=true;};panel.close=()=>{panel.open=false;};panel.querySelector=()=>form;
 const modal=bindOddballzEggName(doc,world,(_key,{breed})=>breed,dispatch);
 const open=()=>{Object.assign(world.shell,{field4:16,field20c:0,field20e:0});assert.ok(modal());};
 open();assert.equal(el('prompt').textContent,'Honker');assert.equal(doc.activeElement,el('input'));
 el('input').value='Lost';el('cancel').click();
 open();assert.equal(el('input').value,'');form.dispatchEvent(new Event('submit'));
 assert.deepEqual(writes,[]);assert.equal(panel.open,false);
 open();el('input').value='Holly';form.dispatchEvent(new Event('submit'));await Promise.resolve();
 assert.deepEqual(writes,[{tray:1,slot:0,name:'Holly'}]);
 assert.equal(world.scene.creatureProfiles.eggNames.get('1/0'),'Holly');
 open();el('input').value='Discard';el('info').click();
 assert.equal(panel.open,false);pending[0].resolve(info);await Promise.resolve();
 assert.deepEqual([get('name').value,get('description').textContent],['Holly','HK info']);
 assert.equal(writes.length,1);
});

function canLeave(win){
  const event=new Event('beforeunload',{cancelable:true});
  Object.defineProperty(event,'returnValue',{value:'',writable:true});
  const proceed=win.dispatchEvent(event);
  assert.equal(Boolean(event.returnValue),!proceed);
  return proceed;
}

test('Egg Info asks before leaving during a page-turn or OK write and releases the request on settlement',async()=>{
 const win=new EventTarget(),{world,form,get,pending,dispatch}=fixture({view:win});
 let write;
 world.scene.writeEggInfo=()=>{write=Promise.withResolvers();return write.promise;};
 dispatch();pending[0].resolve(info);await Promise.resolve();
 get('notes').value='First visit';assert.ok(canLeave(win));
 get('next').click();assert.equal(canLeave(win),false);
 write.reject(new Error('storage unavailable'));await new Promise(setImmediate);
 assert.ok(canLeave(win));assert.equal(get('notes').value,'First visit');
 get('next').click();assert.equal(canLeave(win),false);
 write.resolve();await new Promise(setImmediate);assert.ok(canLeave(win));
 get('notes').value='Second page';form.dispatchEvent(new Event('submit'));
 assert.equal(canLeave(win),false);write.resolve();await new Promise(setImmediate);
 assert.equal(dispatch(),false);assert.ok(canLeave(win));
});

test('Name Your Oddballz retries a failed write to the original slot and resumes only after it commits',async()=>{
 const win=new EventTarget(),{world,doc,nodes}=fixture({view:win}),writes=[],pending=[];
 world.scene.eggNameAvailable=true;world.crate.out=[];
 world.crate.eggs.push({tray:2,slot:1,code:'GZ',name:'Grinnz'});
 world.scene.writeEggInfo=delta=>{writes.push(delta);return new Promise((resolve,reject)=>pending.push({resolve,reject}));};
 const el=id=>nodes.get('egg-name-'+id),panel=el('dialog'),form=new EventTarget();
 panel.show=()=>{assert.ok(!panel.open);panel.open=true;};panel.close=()=>{panel.open=false;};panel.querySelector=()=>form;
 const dispatch=bindOddballzEggName(doc,world,(key,args)=>args?.breed??key,()=>assert.fail('Get Info during save'));
 Object.assign(world.shell,{field4:16,field20c:0,field20e:0});assert.ok(dispatch());
 assert.ok(canLeave(win));
 el('input').value='Holly';form.dispatchEvent(new Event('submit'));
 assert.equal(canLeave(win),false,'a submitted first-return name is still being saved');
 assert.equal(el('input').disabled,true);
 doc.activeElement=doc.body; // Disabling the focused edit removes keyboard focus.
 Object.assign(world.shell,{field4:16,field20c:1,field20e:0});assert.ok(dispatch());
 panel.dispatchEvent(new Event('cancel',{cancelable:true}));el('info').click();
 assert.ok(panel.open);assert.equal(el('input').value,'Holly');
 pending[0].reject(new Error('storage unavailable'));await Promise.resolve();
 assert.ok(canLeave(win));
 assert.equal(el('status').textContent,'oddballz.eggInfo.saveFailed');assert.ok(dispatch());
 assert.equal(doc.activeElement,el('input'));assert.equal(el('input').value,'Holly');
 assert.equal(world.scene.creatureProfiles.eggNames.size,0);assert.equal(el('ok').disabled,false);
 el('ok').focus();form.dispatchEvent(new Event('submit'));assert.ok(dispatch());
 assert.equal(canLeave(win),false);
 doc.activeElement=doc.body;
 pending[1].reject(new Error('still unavailable'));await Promise.resolve();
 assert.equal(doc.activeElement,el('ok'));
 form.dispatchEvent(new Event('submit'));
 const otherControl=nodes.get('oddballz-help-close');otherControl.focus();
 pending[2].reject(new Error('still unavailable'));await Promise.resolve();
 assert.equal(doc.activeElement,otherControl,'retain focus moved elsewhere while the write was pending');
 form.dispatchEvent(new Event('submit'));pending[3].resolve();await Promise.resolve();
 assert.ok(canLeave(win));
 // The playpen runs on under the prompt: the second egg's first return came while the first name was being kept.
 // It is asked once the first is answered, not lost (the game asks only at an egg's first return).
 assert.equal(dispatch(),true);assert.equal(el('prompt').textContent,'Grinnz');assert.equal(el('input').value,'');
 el('cancel').click();assert.equal(dispatch(),false);
 assert.deepEqual(writes,Array.from({length:4},()=>({tray:1,slot:0,name:'Holly'})));
 assert.deepEqual([...world.scene.creatureProfiles.eggNames],[['1/0','Holly']]);
});

test('first-return naming saves the returned egg when its hatch bundle predates the Info book',async()=>{
 const {world,doc,nodes}=fixture(),writes=[];
 world.scene.eggInfoAvailable=false;
 world.scene.writeEggInfo=edit=>writes.push(edit);
 world.crate.out=[];
 world.crate.eggs.push({tray:2,slot:1,code:'GZ',name:'Grinnz'});
 const el=id=>nodes.get('egg-name-'+id),dialog=el('dialog'),form=new EventTarget();
 dialog.show=()=>{dialog.open=true;};dialog.close=()=>{dialog.open=false;};dialog.querySelector=()=>form;
 const dispatch=bindOddballzEggName(doc,world,(key,args)=>args?.breed??key,()=>assert.fail('unavailable book opened'));
 assert.equal(world.scene.eggNameAvailable,true);
 Object.assign(world.shell,{field4:16,field20c:1,field20e:0});
 assert.ok(dispatch());assert.equal(el('prompt').textContent,'Grinnz');
 assert.ok(el('info').hidden&&el('later').hidden);
 el('info').click();assert.equal(dialog.open,true);
 el('input').value='Grin';form.dispatchEvent(new Event('submit'));await Promise.resolve();
 assert.equal(dialog.open,false);
 assert.deepEqual(writes,[{tray:2,slot:0,name:'Grin'}]);
 assert.equal(world.scene.creatureProfiles.eggNames.get('2/0'),'Grin');
});

test('a database version change preserves the open Egg Info draft and makes reopened pages read-only',async()=>{
 const {indexedDB}=memoryOrigin(),{world,doc,dialog,form,get,pending,dispatch,nodes}=fixture();
 const seed=await openOddballzStorage({indexedDB});
 await seed.writeEggInfo({tray:1,slot:0,name:'Holly',notesKey:'egg/HK',notes:'Saved note'});
 seed.close();
 let request;
 const tracked={open(...args){request=indexedDB.open(...args);return request;}};
 await bindOddballzCreatureProfiles(world.scene,{openStorage:options=>openOddballzStorage({...options,indexedDB:tracked}),
  onFailure:key=>assert.equal(key,'oddballz.profilesUnavailable')});
 dispatch();pending[0].resolve(info);await Promise.resolve();
 get('notes').value='My unfinished note';request.result.onversionchange({oldVersion:1,newVersion:2});
 get('next').click();await new Promise(setImmediate);
 assert.equal(get('status').textContent,'oddballz.eggInfo.saveFailed');
 assert.equal(get('notes').value,'My unfinished note');assert.ok(dialog.open);
 get('cancel').click();
 world.shell.field4=15;dispatch();pending[1].resolve(info);await Promise.resolve();
 assert.equal(get('status').textContent,'oddballz.eggInfo.saveUnavailable');
 assert.deepEqual([get('name').value,get('notes').value],['Holly','Saved note']);
 assert.ok(get('name').disabled&&get('notes').readOnly);
 get('next').click();assert.equal(get('description').textContent,'Collection');
 form.dispatchEvent(new Event('submit'));assert.equal(dialog.open,false);

 const el=id=>nodes.get('egg-name-'+id),panel=el('dialog'),nameForm=new EventTarget();
 panel.querySelector=()=>nameForm;panel.show=()=>{panel.open=true;};panel.close=()=>{panel.open=false;};
 const name=bindOddballzEggName(doc,world,key=>key,dispatch);
 Object.assign(world.shell,{field4:16,field20c:0,field20e:0});assert.ok(name());
 assert.ok(el('input').disabled);assert.equal(el('status').textContent,'oddballz.eggInfo.saveUnavailable');
 const reopened=await openOddballzStorage({indexedDB});
 assert.equal((await reopened.readCreatureProfiles()).eggNotes.get('egg/HK'),'Saved note');
 reopened.close();
});

test('unavailable IndexedDB keeps the book browsable and the first-return prompt dismissible',async()=>{
 const {world,doc,get,nodes,dialog,form,pending,dispatch}=fixture();
 delete world.scene.writeEggInfo;
 delete world.scene.creatureProfiles;
 const messages=[];
 await bindOddballzCreatureProfiles(world.scene,{win:new EventTarget(),
  openStorage:()=>openOddballzStorage({indexedDB:null}),onFailure:key=>messages.push(key)});
 assert.deepEqual(messages,['oddballz.profilesUnavailable']);
 assert.ok(dispatch());pending[0].resolve(info);await Promise.resolve();
 assert.equal(get('status').textContent,'oddballz.eggInfo.saveUnavailable');
 assert.ok(get('name').disabled&&get('notes').readOnly);
 assert.equal(doc.activeElement,get('ok'));assert.equal(get('description').textContent,'HK info');
 get('next').click();assert.equal(get('description').textContent,'Collection');
 get('prev').click();assert.equal(get('notes').value,'HK notes');
 form.dispatchEvent(new Event('submit'));assert.equal(dialog.open,false);
 const el=id=>nodes.get('egg-name-'+id),panel=el('dialog'),nameForm=new EventTarget();
 panel.show=()=>{panel.open=true;};panel.close=()=>{panel.open=false;};panel.querySelector=()=>nameForm;
 const name=bindOddballzEggName(doc,world,key=>key,dispatch);
 Object.assign(world.shell,{field4:16,field20c:0,field20e:0});assert.ok(name());
 assert.equal(el('status').textContent,'oddballz.eggInfo.saveUnavailable');
 assert.equal(doc.activeElement,el('ok'));assert.ok(el('input').disabled);
 nameForm.dispatchEvent(new Event('submit'));assert.equal(panel.open,false);
});
