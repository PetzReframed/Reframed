import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import * as photoPage from '../../web/oddballz/photo-page.js';
import {bindOddballzPhotoPreview} from '../../web/oddballz/photo-page.js';
import {bindOddballzCameraCommand,bindOddballzGeneralOptions} from '../../web/oddballz/app.js';
import {createOddballzWorld,updateOddballzWorld} from '../../web/oddballz/world.js';
import {initializeOddballzStageContents} from '../../web/oddballz/stage-contents.js';
import {createOddballzPointer,sampleOddballzShell} from '../../web/oddballz/input.js';
import {pointOddballzShelf} from '../../web/oddballz/shelf-contents.js';
import {createOddballzRandom} from '../../web/oddballz/raster.js';
import {oddballzCrateRects,takeOddballzEgg} from '../../web/oddballz/egg.js';
import {readOddballzStageContentsFixture} from './oddballz-stage-contents-fixture.mjs';
import {openOddballzStorage} from '../../web/oddballz/storage.js';
import {memoryOrigin} from './oddballz-origin-storage-model.mjs';

function fixture({automatic=false,retail=true,stageWorld,profile,hasManual=false}={}){
 const nodes=new Map(),alerts=[],writes=[],pixels=[],saves=[];
 for(const id of ['dialog','preview','message','auto','reshoot','save','cancel','help']){
  const listeners=new Map();
  nodes.set(id,{addEventListener(type,fn){listeners.set(type,fn);},
   click(){if(this.disabled)return;if(id==='auto')this.checked=!this.checked;return listeners.get('click')?.();},
   keydown(key,modifiers){let handled=false;listeners.get('keydown')({key,...modifiers,preventDefault(){handled=true;}});return handled;},
   focus(){this.focused=true;doc.activeElement=this;}});
 }
 const el=id=>nodes.get(id),panel=el('dialog');
 Object.assign(panel,{open:false,shows:0,show(){this.open=true;this.shows++;},close(){this.open=false;}});
 el('preview').getContext=()=>({createImageData:()=>({data:new Uint8ClampedArray(4)}),
  putImageData(image){pixels.push([...image.data]);}});
 const doc={getElementById:id=>el(id.slice('odd-photo-'.length))};
 const win=new EventTarget();
 const prefs=profile?.toyOptions??new Map([[0x28,Number(automatic)],[0x44,3]]),rgb=new Uint8Array(768);
 for(let i=1;i<=4;i++)rgb.set([i,i+10,i+20],i*3);
 const world=stageWorld??{retail,shell:{},crate:{out:[{tray:1,slot:0}]},scene:{}};
 Object.assign(world.scene,{rgb,showCameraNotice:message=>alerts.push(message),creatureProfiles:{toyOptions:prefs},writeToyOptions:profile?.write??(change=>writes.push([...change]))});
 let captures=0,refreshed=0,encodes=0;
 const take=bindOddballzPhotoPreview(doc,win,world,(key,args)=>args?key+' '+args.size:key,()=>refreshed++,{
  hasManual,
  capture(w){assert.equal(w,world);return{width:1,height:1,pixels:Uint8Array.of(++captures)};},
  encode(surface,palette){
   assert.equal(palette[3],1);encodes++;return Uint8Array.of(surface.pixels[0]);
  },
  gallery:{save(bytes,{limit}){
   assert.equal(limit,3);const pending=Promise.withResolvers();
   saves.push({...pending,image:bytes[0],bytes});return pending.promise;
  }}

 });
 return {el,panel,doc,win,world,take,prefs,alerts,writes,pixels,saves,get encodes(){return encodes;},get captures(){return captures;},get refreshed(){return refreshed;}};
}

test('camera notices keep one modal, consume Enter or Escape and restore the player’s focus',()=>{
 const win=new EventTarget(),nodes=new Map(),doc={getElementById:id=>nodes.get(id)};
 const node=id=>{
  const n=new EventTarget();n.focus=()=>{doc.activeElement=n;};nodes.set(id,n);return n;
 };
 const panel=node('odd-camera-notice'),message=node('odd-camera-notice-text'),ok=node('odd-camera-notice-ok');
 const save=node('odd-photo-save'),stage=node('oddballz-playpen');let shows=0;
 panel.showModal=()=>{panel.open=true;shows++;};panel.close=()=>{panel.open=false;};
 save.focus();const notice=photoPage.bindOddballzCameraNotice(doc,win);
 notice('Album full');notice('Album full');
 assert.deepEqual([shows,message.textContent,doc.activeElement===ok],[1,'Album full',true]);
 const tab=Object.assign(new Event('keydown',{cancelable:true}),{key:'Tab',shiftKey:true});
 panel.dispatchEvent(tab);assert.ok(tab.defaultPrevented);assert.equal(doc.activeElement,ok);
 notice('Write failed');ok.dispatchEvent(new Event('click'));
 assert.deepEqual([panel.open,shows,message.textContent,doc.activeElement===ok],[true,1,'Write failed',true]);
 const enter=Object.assign(new Event('keydown',{cancelable:true}),{key:'Enter'});
 panel.dispatchEvent(enter);assert.ok(enter.defaultPrevented);assert.equal(panel.open,false);assert.equal(doc.activeElement,save);
 stage.focus();notice('Empty incubator');
 const escape=new Event('cancel',{cancelable:true});panel.dispatchEvent(escape);
 assert.ok(escape.defaultPrevented);assert.equal(panel.open,false);assert.equal(doc.activeElement,stage);
 notice('Instructions');win.dispatchEvent(new Event('pagehide'));assert.equal(panel.open,false);
});

test('Photo Help uses the retail reader when supplied and retains instructions for older bundles',async()=>{
 for(const hasManual of [true,false]){
  const f=fixture({hasManual});await f.take();f.el('help').click();
  assert.equal(f.panel.open,true);
  assert.deepEqual(f.alerts,hasManual?[]:['oddballz.photo.helpText']);
 }
});

async function acceptManual(f){
 const attempt=f.el('save').click();f.saves.at(-1).resolve({name:'oddz0.jxl'});await attempt;
}

test('Photo Reshoot updates the preview and Cancel discards the Auto Save edit without encoding',async()=>{
 const f=fixture();await f.take();f.el('auto').click();await f.el('reshoot').click();
 assert.ok(f.el('auto').checked);assert.deepEqual(f.pixels.at(-1),[2,12,22,255]);
 f.el('cancel').click();assert.equal(f.encodes,0);assert.deepEqual(f.saves,[]);assert.deepEqual(f.writes,[]);
 await f.take();assert.equal(f.el('auto').checked,false);
});

test('manual Save and Auto Save both use the JPEG XL album with the photographed palette',async()=>{
 const f=fixture();await f.take();f.el('auto').click();f.world.scene.rgb[3]=200;
 await acceptManual(f);assert.equal(f.panel.open,false);assert.deepEqual(f.writes,[[[40,1]]]);
 f.world.scene.rgb[3]=1;const next=f.take();f.saves[1].resolve({name:'oddz1.jxl'});await next;
 assert.deepEqual(f.saves.map(row=>row.image),[1,2]);assert.equal(f.refreshed,2);assert.equal(f.panel.shows,1);
});

test('failed manual album save retains the photographed frame and reuses its bytes on retry',async()=>{
 for(const problem of ['write','full']){
  const f=fixture();await f.take();assert.equal(f.doc.activeElement,f.el('reshoot'));
  f.el('save').focus();const attempt=f.doc.activeElement.click();
  if(problem==='write')f.saves[0].reject(Error('disk full'));else f.saves[0].resolve(null);
  await attempt;assert.ok(f.panel.open);assert.equal(f.captures,1);
  assert.deepEqual(f.alerts,[problem==='write'?'oddballz.photo.writeError':'oddballz.photo.full']);
  assert.equal(f.doc.activeElement,f.el('save'),'keyboard retry must target the retained photo');
  const retry=f.doc.activeElement.click();f.saves[1].resolve({name:'oddz0.jxl'});await retry;
  assert.equal(f.captures,1);assert.equal(f.encodes,1);assert.equal(f.saves[1].bytes,f.saves[0].bytes);
 }
});

test('late manual album error preserves a newer photo preview',async()=>{
 const f=fixture();await f.take();const attempt=f.el('save').click();
 await f.take();f.saves[0].reject(Error('unavailable'));await attempt;
 assert.equal(f.panel.open,true);assert.deepEqual(f.pixels.at(-1),[2,12,22,255]);
 await acceptManual(f);assert.equal(f.saves[1].image,2);
});

test('manual Save during automatic Reshoot joins the same JPEG XL album entry',async()=>{
 const f=fixture({automatic:true}),first=f.take();
 f.saves[0].resolve(null);await first;
 const auto=f.el('reshoot').click(),manual=f.el('save').click();
 assert.equal(f.saves.length,2);assert.equal(f.saves[1].image,2);
 f.saves[1].resolve({name:'oddz0.jxl'});await Promise.all([auto,manual]);
 assert.equal(f.refreshed,1);assert.equal(f.panel.open,false);
});

test('closing or reloading while camera writes are pending requests confirmation until the final album write settles',async()=>{
 const f=fixture();
 function leave(){
  const event=new Event('beforeunload',{cancelable:true});
  Object.defineProperty(event,'returnValue',{value:'',writable:true});
  const proceed=f.win.dispatchEvent(event);
  assert.equal(Boolean(event.returnValue),!proceed);
  return proceed;
 }
 await f.take();assert.equal(leave(),true);
 f.el('auto').checked=true;const manual=f.el('save').click();
 assert.equal(f.panel.open,false);assert.equal(leave(),false);
 const automatic=f.take();assert.equal(f.saves.length,2);
 f.saves[1].resolve({name:'oddz0.jxl'});await automatic;
 assert.equal(f.refreshed,1);assert.equal(leave(),false);
 f.saves[0].reject(Error('could not finish'));await manual;
 assert.equal(leave(),true);assert.equal(f.refreshed,1);
 const next=f.take();assert.equal(leave(),false);
 f.saves[2].resolve(null);await next;
 assert.ok(f.panel.open);assert.equal(leave(),true);
 const retry=f.el('save').click();assert.equal(leave(),false);
 f.saves[3].resolve({name:'oddz1.jxl'});await retry;
 assert.equal(leave(),true);assert.equal(f.refreshed,2);
});

test('closing the photo preview while an automatic reshoot is pending keeps it closed',async()=>{
 for(const result of [null,'oddz1.jxl']){
  const f=fixture({automatic:true}),first=f.take();
  f.saves[0].resolve(null);await first;
  assert.equal(f.panel.open,true);assert.deepEqual(f.alerts,['oddballz.photo.full']);
  const later=f.el('reshoot').click();
  f.el('cancel').click();assert.equal(f.panel.open,false);
  f.saves[1].resolve(result);await later;
  assert.equal(f.panel.open,false);assert.equal(f.panel.shows,1);
  assert.deepEqual(f.alerts,['oddballz.photo.full']);
  assert.equal(f.refreshed,result?1:0);
 }
});

test('Photo dialog Alt+A toggles the retail Auto Save checkbox and Save commits the choice',async()=>{
 const f=fixture();f.take();
 assert.equal(f.panel.keydown('a',{}),false);
 assert.equal(f.panel.keydown('a',{altKey:true,ctrlKey:true}),false);
 assert.equal(f.el('auto').checked,false);
 assert.equal(f.panel.keydown('A',{altKey:true}),true);
 f.panel.keydown('A',{altKey:true,repeat:true});
 assert.equal(f.el('auto').focused,true);assert.equal(f.el('auto').checked,true);
 assert.deepEqual(f.writes,[]);f.el('cancel').click();
 await f.take();assert.equal(f.el('auto').checked,false);
 f.panel.keydown('a',{altKey:true});await acceptManual(f);
 assert.deepEqual(f.writes,[[[40,1]]]);
 const starter=fixture({retail:false});starter.take();
 assert.equal(starter.panel.keydown('a',{altKey:true}),false);
 assert.equal(starter.el('auto').checked,false);
});

test('Photo dialog Enter reshoots from the Auto Save checkbox without committing the pending preference',()=>{
 const f=fixture();f.take();
 const checkbox=f.el('auto');
 assert.equal(f.panel.keydown('a',{altKey:true}),true);
 assert.ok(checkbox.checked&&checkbox.focused);
 for(const [key,event] of [[' ',{target:checkbox}],['Enter',{target:f.el('save')}],['Enter',{target:checkbox,altKey:true}]]){
  assert.equal(f.panel.keydown(key,event),false);
 }
 assert.equal(f.panel.keydown('Enter',{target:checkbox}),true);
 assert.equal(f.captures,2);assert.deepEqual(f.pixels.at(-1),[2,12,22,255]);
 assert.equal(f.panel.shows,1);assert.equal(f.panel.open,true);
 assert.ok(checkbox.checked);assert.equal(f.world.shell.field42c,0);
 assert.deepEqual(f.writes,[]);
 f.el('cancel').click();
 assert.equal(f.panel.keydown('Enter',{target:checkbox}),false);assert.equal(f.captures,2);
});

test('General Options and the retail camera share Auto Save Photos across captures and manual saves',async()=>{
 const f=fixture(),button=new EventTarget(),form=new EventTarget(),cancel=new EventTarget(),photo={focus(){}};
 const dialog={showModal(){this.open=true;},close(){this.open=false;},querySelector:()=>form};
 const nodes={'oddballz-general':button,'odd-general-dialog':dialog,'odd-general-photo':photo,
  'odd-general-photo-row':{hidden:true},'odd-general-tips-row':{},'odd-general-cancel':cancel,
  'odd-photo-dialog':f.panel,'odd-photo-auto':f.el('auto')};
 const open=()=>button.dispatchEvent(new Event('click')),ok=()=>form.dispatchEvent(new Event('submit',{cancelable:true}));
 bindOddballzCameraCommand(f.world,f.win,key=>key,f.take);
 bindOddballzGeneralOptions({getElementById:id=>nodes[id]},f.world);
 assert.equal(nodes['odd-general-photo-row'].hidden,false);
 open();assert.equal(photo.checked,false);photo.checked=true;cancel.dispatchEvent(new Event('click'));
 f.take();assert.equal(f.panel.open,true);assert.equal(f.saves.length,0);f.el('cancel').click();
 open();photo.checked=true;ok();f.take();
 assert.equal(f.panel.open,false);assert.equal(f.saves.length,1);assert.deepEqual(f.writes,[[[40,1]]]);
 f.saves[0].resolve('oddz0.jxl');await Promise.resolve();
 open();assert.equal(photo.checked,true);photo.checked=false;ok();await f.take();
 assert.equal(f.panel.open,true);assert.equal(f.el('auto').checked,false);
 f.el('auto').click();await acceptManual(f);
 open();assert.equal(photo.checked,true);assert.deepEqual(f.writes,[[[40,1]],[[40,0]],[[40,1]]]);
 photo.checked=false;ok();await f.take();assert.equal(f.panel.open,true);
 f.el('auto').click();open();ok();assert.equal(f.el('auto').checked,true,'unrelated OK keeps the camera draft');
 f.el('auto').click();open();photo.checked=true;ok();
 assert.equal(f.el('auto').checked,true,'the open preview reflects the change from General Options');
 await acceptManual(f);assert.equal(f.world.shell.field42c,1);assert.equal(f.prefs.get(40),1);
});

test('Auto Save and the photo limit survive closing and reopening the playpen',async()=>{
 const {indexedDB}=memoryOrigin(),first=await openOddballzStorage({indexedDB});
 await first.writeToyOptions(new Map([[0x44,3]]));
 const stored=await first.readCreatureProfiles();
 let saving;
 const manual=fixture({profile:{toyOptions:stored.toyOptions,write:changes=>(saving=first.writeToyOptions(changes))}});
 await manual.take();manual.el('auto').click();await acceptManual(manual);
 await saving;first.close();
 const second=await openOddballzStorage({indexedDB});
 try{
  const reopened=fixture({profile:await second.readCreatureProfiles()});
  reopened.take();
  assert.equal(reopened.saves.length,1);assert.equal(reopened.panel.shows,0);
  reopened.saves[0].resolve('oddz0.jxl');await Promise.resolve();
  assert.equal(reopened.refreshed,1);
 }finally{second.close();}
});

test('saving a manual photo leaves another open playpen’s Auto Save choice intact',async()=>{
 const {indexedDB}=memoryOrigin(),storage=await openOddballzStorage({indexedDB});
 try{
  await storage.writeToyOptions(new Map([[0x44,3]]));
  let pending;
  const openCamera=async()=>fixture({profile:{toyOptions:(await storage.readCreatureProfiles()).toyOptions,
   write:delta=>(pending=storage.writeToyOptions(delta))}});
  const first=await openCamera(),second=await openCamera();
  await first.take();await second.take();
  second.el('auto').click();await acceptManual(second);await pending;
  await acceptManual(first);await pending;
  assert.equal((await storage.readCreatureProfiles()).toyOptions.get(0x28),1);
  assert.deepEqual([first.refreshed,second.refreshed],[1,1]);
 }finally{storage.close();}
});

test('Photo retries a failed Auto Save change on the next manual save',async()=>{
 const written=[];
 const f=fixture({profile:{toyOptions:new Map([[0x44,3]]),async write(delta){
  written.push([...delta]);return written.length>1;
 }}});
 await f.take();f.el('auto').click();await acceptManual(f);
 // An album at its limit opens the manual dialog even with Auto Save enabled.
 const full=f.take();f.saves.at(-1).resolve(null);await full;await acceptManual(f);
 const again=f.take();f.saves.at(-1).resolve(null);await again;await acceptManual(f);
 assert.deepEqual(written,[[[40,1]],[[40,1]]]);
});

test('a full auto photo album previews only the latest requested capture and an older result cannot reopen it',async()=>{
 const f=fixture({automatic:true});f.take();f.take();assert.equal(f.captures,2);assert.equal(f.panel.shows,0);
 f.saves[1].resolve(null);await Promise.resolve();
 assert.deepEqual(f.alerts,['oddballz.photo.full']);assert.deepEqual(f.pixels,[[2,12,22,255]]);
 assert.equal(f.el('auto').checked,true);f.el('cancel').click();
 f.saves[0].resolve(null);await Promise.resolve();
 assert.equal(f.panel.shows,1);assert.equal(f.panel.open,false);assert.equal(f.refreshed,0);
 assert.deepEqual(f.writes,[]);
});

test('camera with an empty incubator shows its original notice without capturing or opening a preview',()=>{
 const f=fixture({automatic:true});f.world.crate.out=[];f.take();
 assert.deepEqual(f.alerts,['oddballz.cameraEmpty']);assert.equal(f.captures,0);
 assert.equal(f.panel.shows,0);assert.deepEqual(f.saves,[]);
});

test('the retail Shelf camera button dispatches the empty notice and opens Photo after a tray pickup',
 {skip:!existsSync(new URL('../../resources/oddballz/common/retail/lnz/LOLP.lnz',import.meta.url))},()=>{
 const stock=readOddballzStageContentsFixture(),pointer=createOddballzPointer();
 const w=createOddballzWorld({shelf:stock.strip,eggs:[{code:'WA',tray:1,slot:7}]},
  {width:640,height:480},createOddballzRandom(1));
 updateOddballzWorld(w,pointer);initializeOddballzStageContents(w,stock.resources,stock.platform);
 const camera=w.publishShelfContents().buttons[4],f=fixture({stageWorld:w});
 const dispatch=bindOddballzCameraCommand(w,f.win,key=>key,f.take);
 function clickCamera(){
  pointer.moveTo((camera.left+camera.right)>>1,(camera.top+camera.bottom)>>1);pointer.leftDown();
  sampleOddballzShell(w.shell,pointer);pointOddballzShelf(w);assert.equal(w.shelf.pressedButton,4);
  pointer.leftUp();sampleOddballzShell(w.shell,pointer);pointOddballzShelf(w);assert.equal(w.shell.field4,7);
  dispatch();dispatch();assert.equal(w.shell.field4,0);
 }
 clickCamera();assert.deepEqual(f.alerts,['oddballz.cameraEmpty']);assert.equal(f.panel.shows,0);
 const slot=oddballzCrateRects(w.crate,w.place).slots[6];
 pointer.moveTo((slot.left+slot.right)>>1,(slot.top+slot.bottom)>>1);sampleOddballzShell(w.shell,pointer);
 assert.equal(takeOddballzEgg(w.crate,w.place,w.shell).egg.code,'WA');
 clickCamera();assert.equal(f.panel.shows,1);assert.equal(f.captures,1);
 assert.deepEqual(f.alerts,['oddballz.cameraEmpty']);
});

test('Starter previews each photo and disables Auto Save, then reports the purchase requirement on Save',async()=>{
 const f=fixture({automatic:true,retail:false});f.take();
 assert.equal(f.panel.open,true);assert.equal(f.el('auto').disabled,true);assert.equal(f.el('auto').checked,true);
 assert.deepEqual(f.saves,[]);await f.el('save').click();assert.equal(f.panel.open,false);
 assert.deepEqual(f.writes,[]);assert.deepEqual(f.alerts,['oddballz.photo.starter']);
});
