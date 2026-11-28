import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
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

// Every photo is kept as it is taken (as in Petz 5): the dialog has no Save, Cancel or Auto Save
// Photos. autoSave is a value an older version stored for that choice (toy option 0x28); it is read and ignored.
function fixture({autoSave,retail=true,stageWorld,profile,photoOptions=null,surface=null}={}){
 const nodes=new Map(),alerts=[],writes=[],pixels=[],saves=[],asked=[],chosen=[];
 for(const id of ['dialog','preview','message','reshoot','postcards','camera','next','all']){
  const listeners=new Map();
  nodes.set(id,{addEventListener(type,fn){listeners.set(type,fn);},
   click(){return listeners.get('click')?.();},
   keydown(key,modifiers){let handled=false;listeners.get('keydown')({key,...modifiers,preventDefault(){handled=true;}});return handled;},
   focus(){this.focused=true;doc.activeElement=this;}});
 }
 const el=id=>nodes.get(id),panel=el('dialog');
 Object.assign(panel,{open:false,shows:0,show(){this.open=true;this.shows++;},close(){this.open=false;}});
 el('preview').getContext=()=>({createImageData:(width,height)=>({data:new Uint8ClampedArray(4*width*height)}),
  putImageData(image){pixels.push([...image.data]);}});
 const doc={getElementById:id=>{asked.push(id);return el(id.slice('odd-photo-'.length));}};
 const win=new EventTarget();
 const prefs=profile?.toyOptions??new Map([[0x44,3]]),rgb=new Uint8Array(768);
 if(autoSave!==undefined)prefs.set(0x28,autoSave);
 for(let i=1;i<=4;i++)rgb.set([i,i+10,i+20],i*3);
 const world=stageWorld??{retail,shell:{},crate:{out:[{tray:1,slot:0}]},scene:{}};
 Object.assign(world.scene,{rgb,showCameraNotice:message=>alerts.push(message),creatureProfiles:{toyOptions:prefs},writeToyOptions:profile?.write??(change=>writes.push([...change]))});
 let captures=0,refreshed=0,encodes=0;
 const take=bindOddballzPhotoPreview(doc,win,world,(key,args)=>args?key+' '+args.size:key,()=>refreshed++,{
  photoOptions,
  capture(w,options){assert.equal(w,world);chosen.push(options);return surface??{width:1,height:1,pixels:Uint8Array.of(++captures)};},
  encode(surface,palette){
   assert.equal(palette[3],1);encodes++;return Uint8Array.of(surface.pixels[0]);
  },
  gallery:{save(bytes,{limit}){
   assert.equal(limit,3);const pending=Promise.withResolvers();
   saves.push({...pending,image:bytes[0],bytes});return pending.promise;
  }}

 });
 return {el,panel,doc,win,world,take,prefs,alerts,writes,pixels,saves,asked,chosen,get encodes(){return encodes;},get captures(){return captures;},get refreshed(){return refreshed;}};
}
// One photo from the camera command, with the album's answer to keeping it.
async function shoot(f,result={name:'oddz0.jxl'}){
 const taken=f.take();f.saves.at(-1).resolve(result);await taken;
}

test('camera notices keep one window, consume Enter or Escape and restore the player’s focus',()=>{
 const win=new EventTarget(),nodes=new Map(),doc={getElementById:id=>nodes.get(id)};
 const node=id=>{
  const n=new EventTarget();n.focus=()=>{doc.activeElement=n;};nodes.set(id,n);return n;
 };
 const panel=node('odd-camera-notice'),message=node('odd-camera-notice-text'),ok=node('odd-camera-notice-ok');
 const reshoot=node('odd-photo-reshoot'),stage=node('oddballz-playpen');let shows=0;
 panel.show=()=>{panel.open=true;shows++;};panel.close=()=>{panel.open=false;};
 reshoot.focus();const notice=photoPage.bindOddballzCameraNotice(doc,win);
 notice('Album full');notice('Album full');
 assert.deepEqual([shows,message.textContent,doc.activeElement===ok],[1,'Album full',true]);
 const tab=Object.assign(new Event('keydown',{cancelable:true}),{key:'Tab',shiftKey:true});
 panel.dispatchEvent(tab);assert.ok(tab.defaultPrevented);assert.equal(doc.activeElement,ok);
 notice('Write failed');ok.dispatchEvent(new Event('click'));
 assert.deepEqual([panel.open,shows,message.textContent,doc.activeElement===ok],[true,1,'Write failed',true]);
 const enter=Object.assign(new Event('keydown',{cancelable:true}),{key:'Enter'});
 panel.dispatchEvent(enter);assert.ok(enter.defaultPrevented);assert.equal(panel.open,false);assert.equal(doc.activeElement,reshoot);
 stage.focus();notice('Empty incubator');
 const escape=new Event('cancel',{cancelable:true});panel.dispatchEvent(escape);
 assert.ok(escape.defaultPrevented);assert.equal(panel.open,false);assert.equal(doc.activeElement,stage);
 notice('Instructions');win.dispatchEvent(new Event('pagehide'));assert.equal(panel.open,false);
});

test('the Photo dialog has no Help button: nothing asks for one and no instruction notice is left',async()=>{
 const f=fixture();await shoot(f);
 assert.deepEqual(f.asked.filter(id=>id.includes('help')),[]);assert.deepEqual(f.alerts,[]);
 assert.doesNotMatch(bindOddballzPhotoPreview.toString(),/hasManual|helpText/);
});

test('the window has Petz 5\'s buttons under Oddballz\'s names: Take Another Photo, the next and all-together buttons disabled with one creature out, and Postcards disabled with its reason',async()=>{
 const read=name=>readFileSync(new URL('../../web/'+name,import.meta.url),'utf8'),html=read('oddballz/index.html'),english=JSON.parse(read('content/ui-en.json'));
 const buttons=[...html.matchAll(/<button type="button" id="odd-photo-([a-z]+)" data-i18n="([a-z.]+)" (autofocus|disabled)>([^<]+)</g)].map(match=>match.slice(1));
 assert.deepEqual(buttons,[['reshoot','oddballz.photo.another','autofocus','Take Another Photo'],['next','oddballz.photo.next','disabled','Take Next Oddballz Photo'],
  ['all','oddballz.photo.all','disabled','Take All Oddballz Photo'],['postcards','oddballz.photo.postcards','disabled','Postcards']]);
 for(const [,key,,text] of buttons)assert.equal(english[key],text,key);
 assert.equal(english['oddballz.photo.reshoot'],undefined);assert.equal(typeof english['oddballz.photo.postcards.why'],'string');
 assert.match(html,/<canvas id="odd-photo-camera" aria-hidden="true"><\/canvas>/);
 // The page gives Postcards its reason as a tooltip and binds nothing to it. It finds the next and all-together
 // buttons (several creatures can be out) and keeps them disabled while one creature is out.
 const f=fixture();assert.equal(f.el('postcards').title,'oddballz.photo.postcards.why');
 assert.deepEqual(f.asked.filter(id=>/next|all/.test(id)),['odd-photo-next','odd-photo-all']);assert.equal(f.el('postcards').click(),undefined);assert.equal(f.captures,0);
 // Take Another Photo is Reshoot's button and does what Reshoot did (the tests below press it).
 await shoot(f);const again=f.el('reshoot').click();f.saves[1].resolve({name:'oddz1.jxl'});await again;assert.equal(f.captures,2);
 assert.deepEqual([f.el('next').disabled,f.el('all').disabled],[true,true]);
 // With one out the capture is asked for nothing new.
 for(const options of f.chosen)assert.deepEqual(['subject','all'].filter(name=>name in options),[]);
});

test('with two creatures out, Take Next goes round them, Take All takes both, and Take Another repeats what is shown',async()=>{
 // Two creature units as the world lists them (units.js): each with the entry it put on the crate's list.
 const entries=[{tray:1,slot:0},{tray:1,slot:3}],crate={out:entries};
 const units=[0,1].map(unit=>({unit,cat:{name:'cat '+unit},crate,unitEntries:entries,shell:{eggTray:1,eggSlot:entries[unit].slot}}));
 const stageWorld={retail:true,shell:{},crate,scene:{},unitEntries:entries,allUnits:units,units,touchedCat:null};
 const f=fixture({stageWorld}),press=async id=>{const taken=id?f.el(id).click():f.take();f.saves.at(-1).resolve({name:'oddz.jxl'});await taken;};
 const last=()=>{const {subject,all}=f.chosen.at(-1);return all===true?'all':units.indexOf(subject);};
 // The camera button: the first out, until the hand has taken one.
 await press();assert.equal(last(),0);
 assert.deepEqual([f.el('next').disabled,f.el('all').disabled],[false,false]);
 await press('next');assert.equal(last(),1);
 await press('next');assert.equal(last(),0);
 await press('reshoot');assert.equal(last(),0,'Take Another Photo repeats the creature shown');
 await press('all');assert.equal(last(),'all');
 await press('reshoot');assert.equal(last(),'all','Take Another Photo repeats the photo of all');
 await press('next');assert.equal(last(),0,'after the photo of all, the first');
 // A closed window and a creature the hand took: the camera button photographs that one.
 f.panel.close();stageWorld.touchedCat=units[1].cat;
 await press();assert.equal(last(),1);
 // One goes home: the two buttons are disabled again at the next photo, which is of the one left.
 entries.pop();
 await press('reshoot');
 assert.deepEqual([f.el('next').disabled,f.el('all').disabled,'subject' in f.chosen.at(-1),'all' in f.chosen.at(-1)],[true,true,false,false]);
});

test('the frame at the left shows Oddballz\'s own camera, cut from the Shelf\'s picture, when the dialog opens',async()=>{
 const f=fixture(),drawn=[];
 // The Shelf 4 by 3 at (10, 20), rows stored from the bottom; the camera button's rectangle is its 2 by 2 middle right part.
 const frames={ShlfA:{left:10,top:20,right:14,bottom:23,width:4,height:3,stride:4,pixels:Uint8Array.of(1,4,2,1, 1,2,3,1, 1,1,1,1)},Shlf_Button4A:{left:11,top:21,right:13,bottom:23}};
 f.world.scene.shelf={named:name=>frames[name]};
 f.el('camera').getContext=()=>({createImageData:(width,height)=>({data:new Uint8ClampedArray(4*width*height)}),putImageData(image){drawn.push([...image.data]);}});
 await shoot(f);
 assert.deepEqual([f.el('camera').width,f.el('camera').height],[2,2]);
 assert.deepEqual(drawn,[[2,12,22,255, 3,13,23,255, 4,14,24,255, 2,12,22,255]]);
 await shoot(f,{name:'oddz1.jxl'});assert.equal(drawn.length,1,'drawn when the dialog opens, not for each photo');
 // A bundle whose Shelf has no such frame leaves the frame empty and the camera working.
 const bare=fixture(),warn=console.warn;bare.world.scene.shelf={named(){throw Error('no frame');}};bare.el('camera').getContext=()=>assert.fail('nothing to draw');
 console.warn=()=>{};try{await shoot(bare);}finally{console.warn=warn;}
 assert.equal(bare.panel.open,true);assert.deepEqual(bare.alerts,[]);
});

test('a photo is taken with the three boxes as they are kept: Toyz on, Background and Transparent off at first',async()=>{
 const f=fixture();await shoot(f);
 assert.deepEqual(f.chosen,[{toys:true,background:false,transparent:false}]);
 const options={format:'jxl',toys:false,background:true,transparent:false,setToys(){},setTransparent(){},setBackground(){},subscribe:()=>()=>{}};
 const chosen=[],world={retail:true,shell:{},crate:{out:[{}]},scene:{rgb:new Uint8Array(768),creatureProfiles:{toyOptions:new Map()}}};
 const nodes=new Map(['dialog','preview','message','reshoot'].map(id=>[id,{addEventListener(){},focus(){},open:true,parentNode:{append(){}},
  getContext:()=>({createImageData:()=>({data:new Uint8ClampedArray(4)}),putImageData(){}})}]));
 // With the shared settings (here a stand-in) the boxes are built and each photo reads the choices as they are then.
 const take=bindOddballzPhotoPreview({getElementById:id=>nodes.get(id.slice('odd-photo-'.length)),createElement:()=>({dataset:{},style:{},setAttribute(){},addEventListener(){},appendChild(){}})},
  new EventTarget(),world,key=>key,()=>{},{photoOptions:options,capture(_w,o){chosen.push(o);return{width:1,height:1,pixels:Uint8Array.of(0)};},encode:()=>Uint8Array.of(0),gallery:{save:async()=>({name:'oddz0.jxl'})}});
 await take();options.background=false;options.transparent=true;await take();
 assert.deepEqual(chosen,[{toys:false,background:true,transparent:false},{toys:false,background:false,transparent:true}]);
});

test('a Transparent photo is shown clear where nothing was drawn',async()=>{
 const surface={width:2,height:1,pixels:Uint8Array.of(1,2),clear:Uint8Array.of(0,1)};
 const f=fixture({surface});await shoot(f);
 assert.deepEqual(f.pixels.at(-1),[1,11,21,255,2,12,22,0]);
});

test('every photo is kept in the album as it is taken; the dialog shows it and says it is in the Picture Gallery',async()=>{
 const f=fixture(),first=f.take();
 // The dialog opens with the photo at once; the album write is already under way, with the photographed palette.
 assert.equal(f.panel.open,true);assert.deepEqual(f.pixels.at(-1),[1,11,21,255]);assert.equal(f.doc.activeElement,f.el('reshoot'));
 assert.equal(f.el('message').textContent,'');assert.deepEqual(f.saves.map(row=>row.image),[1]);assert.equal(f.refreshed,0);
 f.saves[0].resolve({name:'oddz0.jxl'});await first;
 assert.equal(f.el('message').textContent,'photo.kept');assert.equal(f.refreshed,1);
 // Reshoot takes another photo into the same dialog and keeps that one too.
 const second=f.el('reshoot').click();
 assert.deepEqual(f.pixels.at(-1),[2,12,22,255]);assert.equal(f.el('message').textContent,'');
 f.saves[1].resolve({name:'oddz1.jxl'});await second;
 assert.deepEqual(f.saves.map(row=>row.image),[1,2]);assert.equal(f.encodes,2);assert.equal(f.refreshed,2);
 assert.equal(f.el('message').textContent,'photo.kept');assert.equal(f.panel.shows,1);assert.equal(f.panel.open,true);
 assert.deepEqual(f.alerts,[]);assert.deepEqual(f.writes,[]);
});

test('an Auto Save Photos choice stored by an older version changes nothing and is not rewritten',async()=>{
 for(const autoSave of [0,1]){
  const f=fixture({autoSave});await shoot(f);
  assert.equal(f.panel.shows,1,'the dialog opens with the photo whatever was stored');assert.equal(f.saves.length,1);
  assert.equal(f.world.shell.field42c,undefined);assert.equal(f.prefs.get(0x28),autoSave);assert.deepEqual(f.writes,[]);
 }
});

test('a full album or a failed write is told by the camera notice; the dialog stays and Reshoot keeps the next photo',async()=>{
 for(const problem of ['write','full']){
  const f=fixture(),taken=f.take();
  if(problem==='write')f.saves[0].reject(Error('disk full'));else f.saves[0].resolve(null);
  await taken;assert.ok(f.panel.open);assert.equal(f.captures,1);
  assert.deepEqual(f.alerts,[problem==='write'?'oddballz.photo.writeError':'oddballz.photo.full']);
  assert.equal(f.el('message').textContent,'','a photo that is not kept does not say it is');assert.equal(f.refreshed,0);
  const again=f.el('reshoot').click();f.saves[1].resolve({name:'oddz0.jxl'});await again;
  assert.equal(f.captures,2);assert.equal(f.saves[1].image,2);assert.equal(f.el('message').textContent,'photo.kept');assert.equal(f.refreshed,1);
 }
});

test('the album answer for an older photo leaves the line of the newer photo shown',async()=>{
 const f=fixture(),first=f.take(),second=f.take();
 assert.equal(f.panel.shows,1);assert.deepEqual(f.pixels.at(-1),[2,12,22,255]);
 f.saves[0].resolve({name:'oddz0.jxl'});await first;
 assert.equal(f.el('message').textContent,'','the photo shown is still being kept');assert.equal(f.refreshed,1);
 f.saves[1].resolve({name:'oddz1.jxl'});await second;
 assert.equal(f.el('message').textContent,'photo.kept');assert.equal(f.refreshed,2);
});

test('closing or reloading while photos are being kept requests confirmation until the last album write settles',async()=>{
 const f=fixture();
 function leave(){
  const event=new Event('beforeunload',{cancelable:true});
  Object.defineProperty(event,'returnValue',{value:'',writable:true});
  const proceed=f.win.dispatchEvent(event);
  assert.equal(Boolean(event.returnValue),!proceed);
  return proceed;
 }
 assert.equal(leave(),true);
 const first=f.take();assert.equal(leave(),false);
 const second=f.el('reshoot').click();assert.equal(f.saves.length,2);
 f.saves[1].resolve({name:'oddz1.jxl'});await second;
 assert.equal(f.refreshed,1);assert.equal(leave(),false);
 f.saves[0].reject(Error('could not finish'));await first;
 assert.equal(leave(),true);assert.equal(f.refreshed,1);assert.deepEqual(f.alerts,['oddballz.photo.writeError']);
 const next=f.take();assert.equal(leave(),false);
 f.saves[2].resolve(null);await next;
 assert.ok(f.panel.open);assert.equal(leave(),true);
});

test('Escape closes the Photo dialog; a photo still being kept stays kept and does not reopen it',async()=>{
 const f=fixture(),taken=f.take();
 for(const [key,modifiers] of [['a',{altKey:true}],['Enter',{}],[' ',{}]])assert.equal(f.panel.keydown(key,modifiers),false,key);
 assert.equal(f.panel.open,true);
 assert.equal(f.panel.keydown('Escape',{}),true);assert.equal(f.panel.open,false);
 f.saves[0].resolve({name:'oddz0.jxl'});await taken;
 assert.equal(f.panel.open,false);assert.equal(f.panel.shows,1);assert.equal(f.refreshed,1);
 assert.equal(f.el('message').textContent,'');assert.deepEqual(f.alerts,[]);
 await shoot(f,{name:'oddz1.jxl'});assert.equal(f.panel.shows,2);assert.equal(f.el('message').textContent,'photo.kept');
});

test('General Options has no Auto Save Photos row and writes nothing for the camera',()=>{
 const f=fixture({autoSave:1}),button=new EventTarget(),form=new EventTarget(),cancel=new EventTarget(),asked=[];
 const dialog={show(){this.open=true;},close(){this.open=false;},querySelector:()=>form};
 const nodes={'oddballz-general':button,'odd-general-dialog':dialog,'odd-general-tips':Object.assign(new EventTarget(),{focus(){}}),
  'odd-general-tips-row':{},'odd-general-cancel':cancel};
 const doc={getElementById:id=>{asked.push(id);return nodes[id];}};
 bindOddballzCameraCommand(f.world,f.win,key=>key,f.take);assert.equal(f.world.scene.cameraAvailable,true);
 assert.equal(bindOddballzGeneralOptions(doc,f.world),undefined,'the camera alone gives the dialog nothing to show');
 f.world.textTips={};assert.equal(bindOddballzGeneralOptions(doc,f.world),dialog);
 button.dispatchEvent(new Event('click'));assert.equal(dialog.open,true);
 form.dispatchEvent(new Event('submit',{cancelable:true}));assert.equal(dialog.open,false,'Enter closes the window');
 assert.deepEqual(asked.filter(id=>id.includes('photo')),[]);
 assert.deepEqual([f.world.shell.field42c,f.prefs.get(0x28)],[undefined,1]);assert.deepEqual(f.writes,[]);
});

test('the photo limit survives closing and reopening the playpen, and a stored Auto Save choice is read without effect',async()=>{
 const {indexedDB}=memoryOrigin(),first=await openOddballzStorage({indexedDB});
 await first.writeToyOptions(new Map([[0x28,1],[0x44,3]]));first.close();
 const second=await openOddballzStorage({indexedDB});
 try{
  const stored=await second.readCreatureProfiles(),written=[];
  assert.deepEqual([stored.toyOptions.get(0x28),stored.toyOptions.get(0x44)],[1,3]);
  const reopened=fixture({profile:{toyOptions:stored.toyOptions,write:changes=>written.push([...changes])}});
  await shoot(reopened);
  assert.equal(reopened.panel.shows,1);assert.equal(reopened.saves.length,1);assert.equal(reopened.refreshed,1);
  assert.deepEqual(written,[]);assert.equal((await second.readCreatureProfiles()).toyOptions.get(0x28),1);
 }finally{second.close();}
});

test('camera with an empty incubator shows its original notice without capturing or opening a preview',()=>{
 const f=fixture();f.world.crate.out=[];f.take();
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

test('Starter shows each photo with the purchase requirement and keeps nothing',async()=>{
 const f=fixture({retail:false});await f.take();
 assert.equal(f.panel.open,true);assert.deepEqual(f.pixels.at(-1),[1,11,21,255]);
 assert.equal(f.el('message').textContent,'oddballz.photo.starter');
 assert.deepEqual(f.saves,[]);assert.equal(f.encodes,0);assert.equal(f.refreshed,0);
 assert.deepEqual(f.writes,[]);assert.deepEqual(f.alerts,[]);
});
