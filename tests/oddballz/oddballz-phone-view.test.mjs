import test from 'node:test';
import assert from 'node:assert/strict';
import {createOddballzPhoneView,oddballzPhoneLayout} from '../../web/oddballz/phone-view.js';
import {oddballzShelfPlace} from '../../web/oddballz/playpen.js';

function fixture({width=390,touch=true,values=new Map()}={}){
 const media=Object.assign(new EventTarget(),{matches:touch}),win=Object.assign(new EventTarget(),{innerWidth:width,navigator:{maxTouchPoints:touch?1:0},matchMedia:()=>media});
 const doc={createElement(){return Object.assign(new EventTarget(),{ownerDocument:doc,style:{},dataset:{},attrs:{},children:[],
  setAttribute(key,value){this.attrs[key]=value;},appendChild(child){child.parent=this;this.children.push(child);},remove(){this.parent.children=this.parent.children.filter(child=>child!==this);}});}};
 const game=doc.createElement(),box=Object.assign(doc.createElement(),{scrollLeft:0,scrollTop:0}),canvas=doc.createElement();
 const storage={getItem:key=>values.get(key),setItem:(key,value)=>values.set(key,value)};
 const api=createOddballzPhoneView({doc,win,game,box,canvas,storage,t:key=>key}),bar=game.children[0],mode=bar.children.find(e=>e.dataset.phoneRoomMode),row=bar.children.find(e=>e.dataset.phoneZoom),move=bar.children.at(-1);
 return{api,win,box,canvas,bar,mode,move,values,out:row.children[0],reset:row.children[1],plus:row.children[2]};
}
const click=element=>element.dispatchEvent(new Event('click'));

test('Oddballz fits a compact playpen or adapts boundaries without resizing the world for zoom',()=>{
 const fit=oddballzPhoneLayout(390,700,'fit'),native=oddballzPhoneLayout(390,700,'native');
 assert.deepEqual(fit.stage,{width:640,height:480});assert.equal(fit.css.width,390);assert.equal(fit.css.height,292.5);
 const shelf=oddballzShelfPlace(fit.stage,{width:338,height:320});
 assert.ok(shelf.y>=80,'the default shelf leaves a reachable return point above its funnel');
 assert.deepEqual(native.stage,{width:390,height:700});assert.equal(native.scale,1);
 for(const mode of ['fit','native'])for(const zoom of [1,1.25,1.5,2,3,4]){
  const plain=oddballzPhoneLayout(320,260,mode),magnified=oddballzPhoneLayout(320,260,mode,zoom);
  assert.deepEqual(magnified.stage,plain.stage);assert.equal(magnified.scale,plain.scale*zoom);
  assert.ok(plain.css.width<=320&&plain.css.height<=260);
 }
});

test('Oddballz uses shared zoom levels and saves its room choice separately',()=>{
 const f=fixture({values:new Map([['petz-phone-room-view','fit']])});let cancelled=0,changed=0;
 f.api.connect(()=>changed++,()=>cancelled++);
 try{
  assert.equal(f.bar.hidden,false);assert.equal(f.mode.textContent,'mobile.scaleToScreen');
  click(f.mode);assert.deepEqual(f.api.layout(390,700).stage,{width:390,height:700});assert.equal(f.values.get('phone-room-view'),'native');assert.equal(f.values.get('petz-phone-room-view'),'fit');
  click(f.plus);click(f.plus);click(f.plus);assert.equal(f.reset.textContent,'200%');assert.equal(f.api.layout(390,700).zoom,2);
  assert.equal(f.move.hidden,false);click(f.move);assert.equal(f.canvas.style.touchAction,'pan-x pan-y');
  let presses=0;f.canvas.addEventListener('pointerdown',()=>presses++);f.canvas.dispatchEvent(new Event('pointerdown'));assert.equal(presses,0,'panning never presses a creature');
  click(f.move);f.canvas.dispatchEvent(new Event('pointerdown'));assert.equal(presses,1,'ordinary game input resumes');
  click(f.reset);assert.equal(f.reset.textContent,'100%');assert.equal(f.move.hidden,true);assert.equal(f.canvas.style.touchAction,'none');
  assert.ok(cancelled>=7&&changed>=5);
  const reopened=fixture({values:f.values});assert.equal(reopened.mode.textContent,'mobile.nativeRoom');reopened.api.dispose();
 }finally{f.api.dispose();}
});

test('phone zoom keeps its center, responds to rotation and restores desktop presentation',()=>{
 const f=fixture();
 try{
  f.api.place(f.api.layout(390,700),390,700);for(let i=0;i<3;i++)click(f.plus);
  f.api.place(f.api.layout(390,700),390,700);assert.equal(f.canvas.style.left,'0px');assert.equal(f.box.scrollLeft,195);
  assert.equal(f.box.scrollTop,0,'a picture shorter than the viewport remains centered');
  const before=f.box.scrollLeft;f.api.place(f.api.layout(390,700),390,700);assert.equal(f.box.scrollLeft,before);
  click(f.plus);click(f.plus);f.api.place(f.api.layout(390,700),390,700);assert.equal(f.box.scrollTop,235,'zoom centers exclude letterboxed space');
  click(f.out);click(f.out);f.api.place(f.api.layout(390,700),390,700);
  f.win.innerWidth=844;f.win.dispatchEvent(new Event('resize'));assert.equal(f.api.layout(844,260).zoom,2);
  click(f.mode);assert.deepEqual(f.api.layout(844,260).stage,{width:844,height:300});assert.equal(f.reset.textContent,'100%');
  f.win.innerWidth=1200;f.win.dispatchEvent(new Event('resize'));assert.equal(f.api.layout(1200,800),null);assert.equal(f.bar.hidden,true);assert.equal(f.canvas.style.touchAction,'none');
  f.win.innerWidth=390;f.win.dispatchEvent(new Event('resize'));assert.equal(f.api.layout(390,700).zoom,1);assert.equal(f.bar.hidden,false);
 }finally{f.api.dispose();}
 const mouse=fixture({touch:false});assert.equal(mouse.api.layout(390,700),null);assert.equal(mouse.bar.hidden,true);mouse.api.dispose();
});
