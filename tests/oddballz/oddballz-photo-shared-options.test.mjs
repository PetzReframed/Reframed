import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as shared from '../../web/shared/browser-photo-options.js';
import * as petz from '../../web/petz/browser-photo-format-settings.js';
import {bindOddballzPhotoPreview,oddballzPhotoOptions,ODDBALLZ_PHOTO_PLACES} from '../../web/oddballz/photo-page.js';
import {prepareOddballzCatPhoto} from '../../web/oddballz/camera.js';
import {oddballzDialogTemplate} from '../../web/oddballz/dialog-templates.js';

function element(tag){
 return{tag,listeners:new Map(),children:[],style:{},dataset:{},attributes:{},
  addEventListener(type,fn){this.listeners.set(type,fn);},fire(type){return this.listeners.get(type)?.({});},
  setAttribute(name,value){this.attributes[name]=value;},appendChild(node){this.children.push(node);return node;},
  append(...nodes){this.children.push(...nodes);},focus(){}};
}
// The Photo dialog as the page has it: no Save, Cancel, Help or Auto Save Photos element (index.html).
function page(){
 const nodes=new Map(['dialog','preview','message','reshoot'].map(id=>[id,element()]));
 const el=id=>nodes.get(id),client=element('div'),values=new Map();
 el('preview').parentNode=client;
 Object.assign(el('dialog'),{open:false,show(){this.open=true;},close(){this.open=false;}});
 el('preview').getContext=()=>({createImageData:()=>({data:new Uint8ClampedArray(4)}),putImageData(){}});
 const doc={getElementById:id=>el(id.slice('odd-photo-'.length)),createElement:tag=>element(tag)};
 const win=Object.assign(new EventTarget(),{localStorage:{getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,value)}});
 const world={retail:true,shell:{},crate:{out:[{tray:1,slot:0}]},scene:{rgb:new Uint8Array(768),creatureProfiles:{toyOptions:new Map()}}};
 return{el,client,doc,win,world,values};
}
const kept={encode:()=>Uint8Array.of(0),gallery:{save:async()=>({name:'oddz0.jxl'})}};

test('Petz 5 and Oddballz use one camera settings module and one builder of the Photo dialog\'s port controls',()=>{
 for(const name of ['createBrowserPhotoFormatSettings','BROWSER_PHOTO_TOYS_KEY','BROWSER_PHOTO_TRANSPARENT_KEY','BROWSER_PHOTO_FORMAT_KEY','BROWSER_PHOTO_FORMATS','BROWSER_PHOTO_ALPHA_FORMATS',
  'BROWSER_PHOTO_TOYS_CONTROL','BROWSER_PHOTO_TRANSPARENT_CONTROL','BROWSER_PHOTO_GALLERY_CONTROL'])
  assert.equal(petz[name],shared[name],name);
 assert.deepEqual(shared.BROWSER_PHOTO_FORMATS,['jxl']);
 // Petz 5's extension is the shared builder with its camera key; the Oddballz dialog calls the same builder.
 const source=name=>readFileSync(new URL('../../web/'+name,import.meta.url),'utf8');
 assert.ok(source('petz/browser-photo-format-settings.js').includes('export function createBrowserPhotoFormatExtension(options){return createBrowserPhotoDialogControls({...options,shortcutEvent:browserPhotoShortcutEvent});}'));
 assert.match(source('oddballz/photo-page.js'),/createBrowserPhotoDialogControls\(\{photoFormat:photoOptions,/);
 assert.doesNotMatch(source('oddballz/photo-page.js'),/createElement/,'the Oddballz page builds no control of its own');
});

test('the Oddballz Photo dialog has Petz 5\'s three boxes and Gallery button, built by Petz 5\'s code and kept under Oddballz names',async()=>{
 const f=page(),shots=[],opened=[];
 const take=bindOddballzPhotoPreview(f.doc,f.win,f.world,key=>key,()=>{},{...kept,
  capture(world,options){shots.push(options);return{width:1,height:1,pixels:Uint8Array.of(0)};},
  photoOptions:oddballzPhotoOptions(f.win),openGallery:from=>opened.push(from)});
 assert.equal(f.client.children.length,1,'one group of port controls beside the preview');
 const controls=f.client.children[0],part=name=>controls.children.find(node=>node.dataset.photoControl===name);
 assert.equal(controls.dataset.portPhotoFormat,'true');
 // Petz 5's order: Background, Toyz, Transparent, then Gallery.
 assert.deepEqual(controls.children.map(node=>node.dataset.photoControl),['background','toys','transparent','gallery']);
 const [box,text]=part('toys').children,[behind,behindText]=part('background').children,[clear,clearText]=part('transparent').children,button=part('gallery');
 assert.deepEqual([box.type,behind.type,clear.type],['checkbox','checkbox','checkbox']);
 // As kept at first: the original Oddballz photo (toys, plain colour, no clear pixels).
 assert.deepEqual([behind.checked,box.checked,clear.checked,clear.disabled],[false,true,false,false]);
 assert.deepEqual([behindText.textContent,text.textContent,clearText.textContent],['photo.background','photo.toys','photo.transparent']);
 assert.equal(button.textContent,'photo.gallery');assert.equal(button.type,'button');
 // The three boxes in the row where the template has Auto Save Photos (10063) and Gallery where it has Cancel (2), in dialog units.
 const rect=node=>[node.style.left,node.style.top,node.style.width,node.style.height],px=place=>place.map(n=>n+'px');
 const original=id=>{const c=oddballzDialogTemplate(614).controls.find(c=>c.id===id);return [c.x,c.y,c.width,c.height];};
 for(const name of ['background','toys','transparent','gallery'])assert.deepEqual(rect(part(name)),px(ODDBALLZ_PHOTO_PLACES[name]),name);
 assert.deepEqual(ODDBALLZ_PHOTO_PLACES.gallery,original(2));
 const row=['background','toys','transparent'].map(name=>ODDBALLZ_PHOTO_PLACES[name]),auto=original(10063);
 for(const [x,y,width,height] of row)assert.deepEqual([y,height,x>=0&&x+width<=231],[auto[1],auto[3],true]);
 assert.ok(row[0][0]+row[0][2]<=row[1][0]&&row[1][0]+row[1][2]<=row[2][0],'the boxes do not overlap');
 await take();assert.deepEqual(shots,[{toys:true,background:false,transparent:false}]);assert.equal(f.el('dialog').open,true);
 assert.equal(f.el('message').textContent,'photo.kept','the photo is kept at once, with Petz 5\'s line');
 box.checked=false;box.fire('change');
 assert.deepEqual([...f.values],[['oddballz.petz-port.photo-toys','false']]);
 await take();assert.deepEqual(shots[1],{toys:false,background:false,transparent:false});
 assert.equal(oddballzPhotoOptions(f.win).toys,false,'the choice is read again by a new playpen');
 // Transparent is kept at once and applies to the next photo.
 clear.checked=true;clear.fire('change');
 assert.equal(f.values.get('oddballz.petz-port.photo-transparent'),'true');
 await take();assert.deepEqual(shots[2],{toys:false,background:false,transparent:true});
 // Background ticked: Transparent is greyed with Petz 5's reason, and the photo has its background.
 behind.checked=true;behind.fire('change');
 assert.equal(f.values.get('oddballz.petz-port.photo-background'),'true');
 assert.deepEqual([clear.disabled,clear.title,clearText.className],[true,'photo.transparent.why','nd-disabled']);
 await take();assert.deepEqual(shots[3],{toys:false,background:true,transparent:true});
 const again=oddballzPhotoOptions(f.win);assert.deepEqual([again.toys,again.background,again.transparent],[false,true,true]);
 behind.checked=false;behind.fire('change');assert.deepEqual([clear.disabled,clear.title],[false,'']);
 button.fire('click');assert.deepEqual(opened,[button]);
});

test('Petz 5\'s own dialog gets no Background box from the builder: its box is the original dialog\'s',()=>{
 const doc={createElement:tag=>element(tag)},settings=shared.createBrowserPhotoFormatSettings();
 const node=shared.createBrowserPhotoDialogControls({photoFormat:settings,i18n:{t:key=>key}})(doc);
 assert.deepEqual(node.children.map(child=>child.dataset.photoControl),['toys','transparent']);
 // The Background choice is not one of the two the game's worker and the page exchange.
 assert.deepEqual(Object.keys(settings.snapshot()),[shared.BROWSER_PHOTO_TOYS_KEY,shared.BROWSER_PHOTO_TRANSPARENT_KEY]);
 assert.equal(settings.background,false);
});

test('without the port options the Photo dialog has no added control and photographs toys on the plain colour',async()=>{
 const f=page(),shots=[];
 const take=bindOddballzPhotoPreview(f.doc,f.win,f.world,key=>key,()=>{},{...kept,
  capture(world,options){shots.push(options);return{width:1,height:1,pixels:Uint8Array.of(0)};}});
 assert.deepEqual(f.client.children,[]);
 await take();assert.deepEqual(shots,[{toys:true,background:false,transparent:false}]);
});

test('Toyz unticked leaves the overlapping shelf toy out of the Cat photo and keeps what the Cat holds',()=>{
 const cat={type:8,attachedType:9,field94b3:16,rect:{left:20,top:30,right:50,bottom:70}};
 const food={type:9,rect:{left:45,top:24,right:110,bottom:80},shown:0};
 const toy={type:16,rect:{left:90,top:32,right:100,bottom:61},shown:1};
 const world={cat,list:[toy,food,cat],resolveSprite(type){return this.list.find(owner=>owner.type===type);}};
 assert.equal(prepareOddballzCatPhoto(world).behind,toy);
 assert.equal(prepareOddballzCatPhoto(world,{toys:true}).behind,toy);
 assert.deepEqual(prepareOddballzCatPhoto(world,{toys:false}),
  {catRect:cat.rect,bounds:{left:20,top:24,right:110,bottom:80},behind:null,inFront:null});
});
