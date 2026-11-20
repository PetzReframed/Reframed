import test from 'node:test';
import assert from 'node:assert/strict';
import {createBrowserModsPanel} from '../../web/petz/browser-mods-panel.js';

class Element extends EventTarget{
 constructor(doc){super();this.ownerDocument=doc;this.children=[];this.style={};this.dataset={};this.attrs={};this.classList={toggle(){}};this.value='';this.textContent='';}
 appendChild(child){this.append(child);return child;}
 append(...children){for(const child of children){child.parentElement=this;this.children.push(child);}}
 remove(){const parent=this.parentElement;if(parent)parent.children=parent.children.filter(child=>child!==this);}
 replaceChildren(){this.children=[];}
 setAttribute(key,value){this.attrs[key]=String(value);}
 removeAttribute(key){delete this.attrs[key];}
 find(predicate){if(predicate(this))return this;for(const child of this.children){const match=child.find(predicate);if(match)return match;}}
 contains(node){return Boolean(this.find(child=>child===node));}
 querySelector(selector){const [,key,value]=selector.match(/^\[([\w-]+)="?([\w-]+)"?\]$/);return this.find(child=>child.attrs[key]===value);}
 focus(){this.ownerDocument.activeElement=this;}
 click(){this.dispatchEvent(new Event('click'));}
 get isConnected(){return this.ownerDocument.body.contains(this);}
}

function panelDocument(view={}){
 const doc={createElement:()=>new Element(doc),adoptedStyleSheets:[],defaultView:{CSSStyleSheet:class{replaceSync(){}},...view}};
 doc.body=doc.createElement();
 return doc;
}

test('Mods opening twice or closing during installer startup leaves only the requested dialog',async()=>{
 for(const cancel of [false,true]){
  const doc=panelDocument();
  let resolveService,subscriptions=0;
  const panel=createBrowserModsPanel({container:doc.body,service:new Promise(resolve=>{resolveService=resolve;}),
   boot:{subscribe(){subscriptions++;return()=>{subscriptions--;};},setActive(){}}});
  const first=panel.open(),second=panel.open();
  if(cancel)panel.close();
  resolveService({state:()=>({active:[],packs:[],catalog:false})});
  await Promise.all([first,second]);
  assert.equal(doc.body.children.length,cancel?0:1);
  assert.equal(subscriptions,cancel?0:1);
  panel.close();
  assert.equal(doc.body.children.length,0);
  assert.equal(subscriptions,0);
 }
});

test('Mods Installed restores a preview after switching tabs and ignores an older read of the same pack',async()=>{
 const revoked=[],reads=[];
 let nextUrl=0;
 const doc=panelDocument({Blob,URL:{createObjectURL:()=>'blob:preview-'+(++nextUrl),revokeObjectURL:url=>revoked.push(url)}});
 const pack={key:'pack@1',id:'pack',name:'Example',version:'1',preview:true,authors:[],categories:[],content:[],dependencies:[],conflicts:[],missing:[]};
 const panel=createBrowserModsPanel({container:doc.body,service:{
  state:()=>({active:[],packs:[pack],catalog:false}),preview:()=>new Promise(resolve=>reads.push(resolve))
 },boot:{subscribe:()=>()=>{},setActive(){}}});
 const tab=name=>doc.body.find(e=>e.dataset.modsTab===name).click();
 const img=()=>doc.body.find(e=>e.alt!==undefined);
 const settle=()=>new Promise(resolve=>setImmediate(resolve));
 try{
  await panel.open();
  doc.body.find(e=>e.dataset.modsRow===pack.key).click();
  tab('updates');tab('installed');
  assert.equal(reads.length,2);
  reads[1](new Uint8Array([2]));await settle();
  reads[0](new Uint8Array([1]));await settle();
  assert.equal(img().src,'blob:preview-1');assert.deepEqual(revoked,[]);
  tab('updates');assert.deepEqual(revoked,['blob:preview-1']);
  tab('installed');reads[2](new Uint8Array([2]));await settle();
  assert.equal(img().hidden,false);
 }finally{panel.close();}
 assert.deepEqual(revoked,['blob:preview-1','blob:preview-2']);
});

test('installed breed pack details use singular and plural catalog labels',async()=>{
 const doc=panelDocument();
 const packs=[1,2].map(count=>({id:'pack'+count,key:'pack'+count+'@1',version:'1',name:'Example',
  authors:[],categories:['breeds'],content:Array.from({length:count},()=>({type:'breeds'})),dependencies:[],conflicts:[],missing:[]}));
 const panel=createBrowserModsPanel({container:doc.body,service:{state:()=>({active:[],packs,catalog:false})},
  boot:{subscribe:()=>()=>{},setActive(){}}});
 try{
  await panel.open();
  for(const [index,text]of ['1 breed','2 breeds'].entries()){
   doc.body.find(e=>e.dataset.modsRow===packs[index].key).click();
   assert.ok(doc.body.find(e=>e.textContent==='Contents: '+text));
  }
 }finally{panel.close();}
});

test('catalog confirmation installs the reviewed plan and offers a fresh review if it changed',async()=>{
 const doc=panelDocument({AbortController}),body=doc.body;
 const project={id:'pack',name:'Pack',authors:[],categories:[],description:''};
 const release={version:'1.0.0',bytes:22,dependencies:[],conflicts:[],support:{installable:true}};
 const key='pack@1.0.0',approved={root:key,packs:[{key,name:'Pack'}],downloadBytes:22,replaced:[]};
 let plans=0,submitted;
 const service={
  state:()=>({active:[],packs:[],catalog:true}),browse:()=>({configured:true,projects:[project]}),
  details:()=>({...project,releases:[release]}),plan:()=>{plans++;return approved;},
  install:(id,version,options)=>{submitted=options.approvedPlan;throw Object.assign(Error('changed'),{code:'plan-changed'});}
 };
 const panel=createBrowserModsPanel({container:body,service,boot:{subscribe:()=>()=>{},setActive(){}},
  i18n:{t:key=>key,list:items=>items.join(', ')}});
 const button=text=>body.find(e=>e.textContent===text);
 const settle=()=>new Promise(resolve=>setImmediate(resolve));
 try{
  await panel.open();await settle();
  body.find(e=>e.dataset.modsRow==='pack').click();await settle();
  button('mods.action.install').click();await settle();
  button('mods.action.confirm').click();await settle();
  assert.equal(submitted,approved);
  assert.ok(body.find(e=>e.dataset.modsError).textContent);
  assert.equal(button('mods.action.confirm'),undefined);
  button('mods.action.install').click();await settle();
  assert.equal(plans,2);assert.ok(button('mods.action.confirm'));
 }finally{panel.close();}
});

test('Updates shows the selected download and replacements before updating the reviewed packs',async()=>{
 const doc=panelDocument({AbortController}),body=doc.body;
 const updates=['first','second'].map(id=>({id,name:id,installed:'1',latest:'2',bytes:100}));
 const plans=[],installed=[];
 const service={
  state:()=>({active:[],packs:[],catalog:true}),browse:()=>({configured:true,projects:[]}),
  checkUpdates:()=>({updates,notices:[]}),
  plan:(id,version,{signal})=>new Promise(resolve=>plans.push({id,version,signal,resolve})),
  install:(id,version,{approvedPlan})=>installed.push({id,version,approvedPlan})
 };
 const panel=createBrowserModsPanel({container:body,service,boot:{subscribe:()=>()=>{},setActive(){}},
  i18n:{t:(key,args)=>key==='mods.plan.replace'||key==='mods.plan.download'?key+' '+args.packs:key,list:items=>items.join(', ')}});
 const button=text=>body.find(e=>e.textContent===text),choose=id=>body.find(e=>e.dataset.modsRow===id).click();
 const settle=()=>new Promise(resolve=>setImmediate(resolve));
 const plan=id=>({root:id+'@2',downloadBytes:100,packs:[{key:'shared@2',name:'Shared'}, {key:id+'@2',name:id}],replaced:[id+'@1']});
 try{
  await panel.open();body.find(e=>e.dataset.modsTab==='updates').click();
  button('mods.action.check').click();await settle();
  choose('first');choose('second');await settle();
  assert.equal(Boolean(button('mods.action.update')),false,'wait for the selected plan before offering Update');
  assert.deepEqual(plans.map(p=>p.id),['first','second']);
  assert.equal(plans[0].signal.aborted,true);
  const reviewed=plan('second');
  plans[1].resolve(reviewed);await settle();plans[0].resolve(plan('first'));await settle();
  assert.ok(button('mods.plan.download Shared (shared@2), second (second@2)'));
  assert.ok(button('mods.plan.replace second@1'));
  assert.deepEqual(installed,[]);
  button('mods.action.update').click();await settle();
  assert.deepEqual(installed,[{id:'second',version:'2',approvedPlan:reviewed}]);
  assert.equal(Boolean(body.find(e=>e.dataset.modsPlan)),false);
 }finally{panel.close();}
});

for(const staleOutcome of ['success','failure'])test('Mods Browse keeps the newer Refresh and Details after an older '+staleOutcome,async()=>{
 const doc=panelDocument(),body=doc.body;
 const reads=[],detailReads=[];
 const request=list=>new Promise((resolve,reject)=>list.push({resolve,reject}));
 const service={state:()=>({active:[],packs:[],catalog:true}),browse:()=>request(reads),details:()=>request(detailReads)};
 const panel=createBrowserModsPanel({container:body,service,boot:{subscribe:()=>()=>{},setActive(){}},i18n:{t:key=>key,list:items=>items.join(', ')}});
 const button=text=>body.find(e=>e.textContent===text);
 const row=()=>body.find(e=>e.dataset.modsRow==='pack');
 const catalog=name=>({configured:true,projects:[{id:'pack',name,categories:[]}]});
 const settle=()=>new Promise(resolve=>setImmediate(resolve));
 const old=(read,value)=>staleOutcome==='success'?read.resolve(value):read.reject(Object.assign(Error('offline'),{code:'network'}));
 try{
  await panel.open();
  button('mods.refresh').click();
  reads[1].resolve(catalog('First refresh'));await settle();
  row().click();
  button('mods.refresh').click();
  reads[2].resolve(catalog('Latest refresh'));await settle();
  const details={id:'pack',name:'Latest details',authors:[],categories:[],releases:[],description:'Current release'};
  detailReads[1].resolve(details);await settle();
  old(detailReads[0],{...details,name:'Outdated details'});await settle();
  assert.ok(button('Latest details'),'stale details completion for the same ID must preserve its new details');
  old(reads[0],catalog('Outdated list'));await settle();
  assert.ok(button('Latest details'),'stale Browse completion must preserve the refreshed selection');
  assert.equal(body.find(e=>e.dataset.modsError).textContent,'');
  assert.equal(detailReads.length,2);
  button('mods.refresh').click();
  reads[3].reject(Object.assign(Error('offline'),{code:'network'}));await settle();
  assert.ok(body.find(e=>e.dataset.modsError).textContent,'the latest Refresh failure remains visible');
 }finally{panel.close();}
});
