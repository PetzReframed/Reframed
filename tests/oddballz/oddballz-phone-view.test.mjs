import test from 'node:test';
import assert from 'node:assert/strict';
import {createOddballzPhoneView,oddballzPhoneLayout} from '../../web/oddballz/phone-view.js';
import {oddballzShelfPlace} from '../../web/oddballz/playpen.js';

function fixture({width=390,height=700,touch=true,values=new Map()}={}){
 const media=Object.assign(new EventTarget(),{matches:touch});
 const win=Object.assign(new EventTarget(),{innerWidth:width,innerHeight:height,navigator:{maxTouchPoints:touch?1:0},matchMedia:()=>media});
 const doc=Object.assign(new EventTarget(),{
  createElement(){
   const el=Object.assign(new EventTarget(),{
    ownerDocument:doc,style:{},dataset:{},attrs:{},children:[],hidden:false,textContent:'',
    setAttribute(key,value){this.attrs[key]=String(value);},
    getAttribute(key){return this.attrs[key]??null;},
    removeAttribute(key){delete this.attrs[key];},
    appendChild(child){child.parent=this;this.children.push(child);return child;},
    remove(){if(this.parent)this.parent.children=this.parent.children.filter(child=>child!==this);},
    contains(target){for(let cur=target;cur;cur=cur.parent)if(cur===this)return true;return false;},
    closest(){return null;},
   });
   return el;
  },
 });
 const game=doc.createElement(),box=Object.assign(doc.createElement(),{scrollLeft:0,scrollTop:0}),canvas=doc.createElement();
 game.appendChild(box);box.appendChild(canvas);
 const storage={getItem:key=>values.get(key),setItem:(key,value)=>values.set(key,value)};
 const api=createOddballzPhoneView({doc,win,game,box,canvas,storage,t:key=>key});
 const bar=game.children.find(e=>e.dataset.phoneControls==='true');
 const group=bar.children[0];
 const lift=group.children.find(e=>e.dataset.mobileLift==='true');
 const mode=group.children.find(e=>e.dataset.phoneRoomMode==='true');
 const row=group.children.find(e=>e.dataset.phoneZoom==='true');
 return{api,doc,win,game,box,canvas,bar,group,lift,mode,values,out:row.children[0],reset:row.children[1],plus:row.children[2]};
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

test('Oddballz shares Petz mobile controls (Lift, room view, zoom, pinch/pan) and saves its room choice separately',()=>{
 const f=fixture({values:new Map([['petz-phone-room-view','fit']])});let cancelled=0,changed=0;
 f.api.connect(()=>changed++,()=>cancelled++);
 try{
  assert.equal(f.bar.hidden,false);
  assert.equal(f.lift.textContent,'mobile.lift');
  assert.equal(f.game.getAttribute('data-touch-mode'),'interact');
  click(f.lift);assert.equal(f.game.getAttribute('data-touch-mode'),'lift');
  const makeTouch=(type)=> {
   const ev=new Event(type);
   Object.defineProperties(ev,{
    pointerType:{value:'touch'},
    isPrimary:{value:true},
    pointerId:{value:1},
    target:{value:f.canvas},
   });
   return ev;
  };
  f.doc.dispatchEvent(makeTouch('pointerdown'));
  f.doc.dispatchEvent(makeTouch('pointerup'));
  assert.equal(f.game.getAttribute('data-touch-mode'),'interact','Lift resets after one playpen touch gesture');

  assert.equal(f.mode.textContent,'mobile.scaleToScreen');
  click(f.mode);assert.deepEqual(f.api.layout(390,700).stage,{width:390,height:700});assert.equal(f.values.get('phone-room-view'),'native');assert.equal(f.values.get('petz-phone-room-view'),'fit');
  click(f.plus);click(f.plus);click(f.plus);assert.equal(f.reset.textContent,'200%');assert.equal(f.api.layout(390,700).zoom,2);

  // Classic Oddballz two-finger creature carry (stationary secondary finger or active world.held) never hijacks into zoom
  let heldInWorld=false;
  f.api.connect(()=>changed++,()=>cancelled++,()=>heldInWorld);
  f.canvas.dispatchEvent(Object.assign(new Event('pointerdown'),{pointerType:'touch',pointerId:20,clientX:120,clientY:220}));
  f.canvas.dispatchEvent(Object.assign(new Event('pointerdown'),{pointerType:'touch',pointerId:21,clientX:150,clientY:220}));
  f.canvas.dispatchEvent(Object.assign(new Event('pointermove'),{pointerType:'touch',pointerId:20,clientX:120,clientY:60}));
  assert.equal(f.api.layout(390,700).zoom,2,'anchored second finger during creature carry does not trigger pinch zoom');
  f.canvas.dispatchEvent(Object.assign(new Event('pointerup'),{pointerType:'touch',pointerId:21}));
  f.canvas.dispatchEvent(Object.assign(new Event('pointerup'),{pointerType:'touch',pointerId:20}));

  heldInWorld=true;
  f.canvas.dispatchEvent(Object.assign(new Event('pointerdown'),{pointerType:'touch',pointerId:30,clientX:100,clientY:100}));
  f.canvas.dispatchEvent(Object.assign(new Event('pointerdown'),{pointerType:'touch',pointerId:31,clientX:160,clientY:100}));
  f.canvas.dispatchEvent(Object.assign(new Event('pointermove'),{pointerType:'touch',pointerId:30,clientX:40,clientY:100}));
  f.canvas.dispatchEvent(Object.assign(new Event('pointermove'),{pointerType:'touch',pointerId:31,clientX:240,clientY:100}));
  assert.equal(f.api.layout(390,700).zoom,2,'active world.held carry never cancels into pinch zoom');
  f.canvas.dispatchEvent(Object.assign(new Event('pointerup'),{pointerType:'touch',pointerId:30}));
  f.canvas.dispatchEvent(Object.assign(new Event('pointerup'),{pointerType:'touch',pointerId:31}));
  heldInWorld=false;

  // Two-finger pan when zoomed (both fingers moving while nothing is held) cancels pending press and scrolls box directly
  f.box.scrollLeft=120;f.box.scrollTop=80;
  let playpenPresses=0;f.canvas.addEventListener('pointermove',()=>playpenPresses++);
  f.canvas.dispatchEvent(Object.assign(new Event('pointerdown'),{pointerType:'touch',pointerId:10,clientX:100,clientY:100}));
  f.canvas.dispatchEvent(Object.assign(new Event('pointerdown'),{pointerType:'touch',pointerId:11,clientX:160,clientY:100}));
  f.canvas.dispatchEvent(Object.assign(new Event('pointermove'),{pointerType:'touch',pointerId:10,clientX:70,clientY:80}));
  f.canvas.dispatchEvent(Object.assign(new Event('pointermove'),{pointerType:'touch',pointerId:11,clientX:130,clientY:80}));
  f.canvas.dispatchEvent(Object.assign(new Event('pointermove'),{pointerType:'touch',pointerId:10,clientX:50,clientY:70}));
  assert.equal(playpenPresses,1,'once both fingers move into an active pan, subsequent pointermoves stop propagating');
  assert.ok(f.box.scrollLeft>120&&f.box.scrollTop>80,'two-finger pan scrolls the magnified playpen');
  f.canvas.dispatchEvent(Object.assign(new Event('pointerup'),{pointerType:'touch',pointerId:10}));
  f.canvas.dispatchEvent(Object.assign(new Event('pointerup'),{pointerType:'touch',pointerId:11}));

  click(f.reset);assert.equal(f.reset.textContent,'100%');
  assert.ok(cancelled>=5&&changed>=4);
  const reopened=fixture({values:f.values});assert.equal(reopened.mode.textContent,'mobile.nativeRoom');reopened.api.dispose();
 }finally{f.api.dispose();}
});

test('phone zoom keeps its center, switches to landscape side column on rotation and restores desktop presentation',()=>{
 const f=fixture();
 try{
  assert.ok(!f.game.style.display,'portrait places touch bar below stage');
  f.api.place(f.api.layout(390,700),390,700);for(let i=0;i<3;i++)click(f.plus);
  f.api.place(f.api.layout(390,700),390,700);assert.equal(f.canvas.style.left,'0px');assert.equal(f.box.scrollLeft,195);
  assert.equal(f.box.scrollTop,0,'a picture shorter than the viewport remains centered');
  const before=f.box.scrollLeft;f.api.place(f.api.layout(390,700),390,700);assert.equal(f.box.scrollLeft,before);
  click(f.plus);click(f.plus);f.api.place(f.api.layout(390,700),390,700);assert.equal(f.box.scrollTop,235,'zoom centers exclude letterboxed space');
  click(f.out);click(f.out);f.api.place(f.api.layout(390,700),390,700);
  f.win.innerWidth=844;f.win.innerHeight=390;f.win.dispatchEvent(new Event('resize'));
  assert.equal(f.api.layout(696,368).zoom,2);
  assert.equal(f.game.style.display,'grid','landscape phone places touch bar in 148px side column');
  assert.match(f.game.style.gridTemplateColumns,/148px$/);
  click(f.mode);assert.deepEqual(f.api.layout(696,368).stage,{width:696,height:368});assert.equal(f.reset.textContent,'100%');
  f.win.innerWidth=1200;f.win.innerHeight=800;f.win.dispatchEvent(new Event('resize'));assert.equal(f.api.layout(1200,800),null);assert.equal(f.bar.hidden,true);assert.equal(f.game.style.display,'');
  f.win.innerWidth=390;f.win.innerHeight=700;f.win.dispatchEvent(new Event('resize'));assert.equal(f.api.layout(390,700).zoom,1);assert.equal(f.bar.hidden,false);
 }finally{f.api.dispose();}
 const mouse=fixture({touch:false});assert.equal(mouse.api.layout(390,700),null);assert.equal(mouse.bar.hidden,true);mouse.api.dispose();
});
