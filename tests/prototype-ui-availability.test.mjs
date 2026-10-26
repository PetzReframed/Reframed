import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {installPrototypeUiAvailability,prototypeControlAllowed,PROTOTYPE_UI_CONTROLS} from '../web/prototype-ui-availability.js';
function fixture(config){
 const elements=new Map(Object.keys(PROTOTYPE_UI_CONTROLS).map(id=>[id,{id,dataset:{},hidden:false,disabled:false,tabIndex:0,attributes:{},getAttribute(k){return this.attributes[k];},setAttribute(k,v){this.attributes[k]=v;}}]));
 // The workbench toggle is a real link rather than a native disabled button.
 delete elements.get('game-view-link').disabled;
 const listeners=new Map();let mutated;
 const doc={body:{},getElementById:id=>elements.get(id),addEventListener:(name,fn,capture)=>{assert.equal(capture,true);listeners.set(name,fn);},removeEventListener:name=>listeners.delete(name)};
 class Observer{constructor(fn){mutated=fn;}observe(){}disconnect(){}}
 const session=installPrototypeUiAvailability(doc,config,{Observer});
 const fire=(id,type='click')=>{let blocked=false;listeners.get(type)({target:elements.get(id),preventDefault(){blocked=true;},stopImmediatePropagation(){blocked=true;}});return blocked;};
 return{elements,listeners,session,fire,mutate:()=>mutated()};
}
test('prototype menu restrictions apply to workbench controls and synthetic actions',()=>{
 const f=fixture({hidden:['menu.web'],disabled:['menu.options','menu.file.import_from']});
 try{
  for(const id of ['game-menu-web','game-web-info']){assert.equal(f.elements.get(id).hidden,true);assert.equal(f.fire(id),true);}
  for(const id of ['game-settings','game-toolbox-toggle','game-debug','local-files']){
   assert.equal(f.elements.get(id).disabled,true);assert.equal(prototypeControlAllowed(f.elements.get(id)),false);
   for(const type of ['click','pointerover','keydown','submit'])assert.equal(f.fire(id,type),true);
  }
  assert.equal(f.fire('game-pet-panel'),false);
 }finally{f.session.dispose();}
});
test('policy survives later runtime enabling and guards before observer runs',()=>{
 const f=fixture({hidden:['menu.options.debug']});
 try{const e=f.elements.get('game-debug');e.hidden=false;e.disabled=false;assert.equal(f.fire(e.id),true);f.mutate();assert.equal(e.hidden,true);assert.equal(e.disabled,true);}
 finally{f.session.dispose();}
});
test('toolbar container restrictions block links and nested event targets',()=>{
 const f=fixture({disabled:['toolbar']});
 try{
  const link=f.elements.get('game-view-link');assert.equal(link.getAttribute('aria-disabled'),'true');assert.equal(link.tabIndex,-1);assert.equal(f.fire(link.id),true);
  let blocked=false;f.listeners.get('click')({target:{parentElement:link},preventDefault(){blocked=true;},stopImmediatePropagation(){}});assert.equal(blocked,true);
  assert.equal(f.fire('game-menu-file'),false);
 }finally{f.session.dispose();}
});
test('unrestricted runtime availability is preserved and disposal removes capture guards',()=>{
 const f=fixture({});const e=f.elements.get('game-settings');e.disabled=true;e.hidden=true;f.mutate();assert.equal(e.disabled,true);assert.equal(e.hidden,true);assert.equal(f.fire(e.id),false);f.session.dispose();assert.equal(f.listeners.size,0);assert.equal(prototypeControlAllowed(e),true);
});
test('every prototype top toolbar and menubar action has a stable policy key',()=>{
 const html=readFileSync(new URL('../web/index.html',import.meta.url),'utf8');
 const top=html.slice(html.indexOf('id="game-pet-panel"'),html.indexOf('id="game-menu-overlay"'));
 for(const match of top.matchAll(/<(?:button|a)\b[^>]*id="([^"]+)"/g))assert.ok(PROTOTYPE_UI_CONTROLS[match[1]],match[1]);
});
