import test from 'node:test';
import assert from 'node:assert/strict';
import {createBrowserFramePresenter} from '../web/browser-frame-presenter.js';
import {createBrowserWorkerCanvases,WORKER_CANVAS} from '../web/browser-worker-canvas.js';
function fixture(){
 const pending=[],sent=[],raf=[],element={style:{},hidden:true},field={style:{}};let now=0,pixel=null;
 globalThis.OffscreenCanvas=class{constructor(w,h){this.width=w;this.height=h;this.pixel='initial';}getContext(){return{};}};
 globalThis.createImageBitmap=source=>new Promise(resolve=>{const image={width:source.width,height:source.height,pixel:source.pixel,closed:false,close(){this.closed=true;}};pending.push({image,resolve:()=>resolve(image)});});
 const pageCanvas={width:300,height:150,getContext:()=>({drawImage:image=>{pixel=image.pixel;}})};
 const page=createBrowserFramePresenter({performance:{now:()=>now},requestAnimationFrame:fn=>{raf.push(fn);return raf.length;},cancelAnimationFrame:()=>{}});page.setFrameRate(40);
 const worker=createBrowserWorkerCanvases({send:(_visible,image,motion,frame,records)=>{
  sent.push({frame,pixel:image.pixel,records});
  // Worker bridge serializes records before the page can mutate styles arrays.
  const copy=records?.map(o=>({...o,styles:o.styles.map(a=>[...a])}));page.submit(pageCanvas,image,motion,frame,copy);
 }}),backing=worker.wrap({style:{}}),visible=worker.wrap({style:{}}),producer=worker.presenter();producer.setFrameRate(40);
 const record=(seq,x,styles=[])=>({seq,element,x,y:0,hidden:false,actor:null,styles});
 async function publish(value,records=[]){backing[WORKER_CANVAS].offscreen.pixel=value;for(const r of records)producer.overlay(backing,r);producer.invalidate(backing);await Promise.resolve();return pending.length-1;}
 async function complete(index){now+=50;pending[index].resolve();await Promise.resolve();for(const fn of raf.splice(0))fn(now);}
 producer.bind(backing,visible);
 return{pending,sent,element,field,producer,backing,visible,record,publish,complete,state:()=>({pixel,left:element.style.left,width:field.style.width}),dispose:()=>producer.unbind(backing)};
}
async function ready(){const f=fixture();await Promise.resolve();await f.complete(0);return f;}
test('late old bitmap cannot replace newer pixels while overlay sequence stays new',async()=>{
 const f=await ready();try{const a=await f.publish('old10',[f.record(1,10)]),b=await f.publish('new30',[f.record(2,30)]);await f.complete(b);await f.complete(a);assert.equal(f.state().pixel,'new30');assert.equal(f.state().left,'30px');assert.equal(f.pending[a].image.closed,true);assert.deepEqual(f.sent.map(s=>s.frame),[1,3]);}finally{f.dispose();}
});
test('newer-first delivery includes older pending width style before latest position',async()=>{
 const f=await ready();try{const a=await f.publish('old10',[f.record(1,10,[[f.field,'width','75px']])]),b=await f.publish('new30',[f.record(2,30)]);await f.complete(b);assert.deepEqual(f.state(),{pixel:'new30',left:'30px',width:'75px'});await f.complete(a);assert.equal(f.state().pixel,'new30');}finally{f.dispose();}
});
test('latest style wins over inherited old style and delivered records are not retained for later frames',async()=>{
 const f=await ready();try{await f.publish('old',[f.record(1,10,[[f.field,'width','75px']])]);const b=await f.publish('new',[f.record(2,30,[[f.field,'width','90px']])]);await f.complete(b);assert.equal(f.state().width,'90px');const c=await f.publish('next');await f.complete(c);assert.equal(f.sent.at(-1).records,null,'latest delivery clears pending record references');}finally{f.dispose();}
});
test('an older completion can display while newer bitmap remains pending',async()=>{
 const f=await ready();try{const a=await f.publish('old',[f.record(1,10)]),b=await f.publish('new',[f.record(2,30)]);await f.complete(a);assert.equal(f.state().pixel,'old');assert.equal(f.state().left,'10px');await f.complete(b);assert.equal(f.state().pixel,'new');assert.equal(f.state().left,'30px');assert.deepEqual(f.sent.map(s=>s.frame),[1,2,3]);}finally{f.dispose();}
});
test('rebind drops old generation image and pending styles without rejecting new lower-lifetime state',async()=>{
 const f=await ready();try{const a=await f.publish('old',[f.record(1,10,[[f.field,'width','75px']])]);f.producer.unbind(f.backing);f.producer.bind(f.backing,f.visible);await Promise.resolve();const b=f.pending.length-1;await f.complete(b);await f.complete(a);assert.equal(f.state().width,undefined);assert.equal(f.pending[a].image.closed,true);assert.equal(f.sent.at(-1).records,null);}finally{f.dispose();}
});
