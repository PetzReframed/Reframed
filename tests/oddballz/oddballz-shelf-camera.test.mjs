import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {bindOddballzCameraCommand,bindOddballzCameraKey} from '../../web/oddballz/app.js';
import {captureOddballzPhoto,hasOddballzPhotoResources,oddballzPhotoPng,prepareOddballzCatPhoto,renderOddballzPhoto} from '../../web/oddballz/camera.js';
import {createOddballzShelfSound} from '../../web/oddballz/shelf-sound.js';
import {createOddballzDrawState} from '../../web/oddballz/draw.js';
import {emptyOddballzLnzModel} from '../../web/oddballz/lnz.js';
import {createOddballzSpanTables} from '../../web/oddballz/raster.js';
import {createOddballzPointer,sampleOddballzShell} from '../../web/oddballz/input.js';
import {createOddballzRandom} from '../../web/oddballz/raster.js';
import {pointOddballzShelf,pointOddballzShelfButtons} from '../../web/oddballz/shelf-contents.js';
import {createOddballzSurface,drawOddballzShelf} from '../../web/oddballz/playpen.js';
import {createOddballzShell} from '../../web/oddballz/input.js';
import {createOddballzCursor} from '../../web/oddballz/cursor.js';
import {initializeOddballzStageContents} from '../../web/oddballz/stage-contents.js';
import {createOddballzWorld,updateOddballzWorld} from '../../web/oddballz/world.js';
import {readOddballzStageContentsFixture} from './oddballz-stage-contents-fixture.mjs';

const assets=new URL('../../resources/oddballz/',import.meta.url);
test('retail Shelf camera displays message 7009 once for an empty incubator on release inside',
 {skip:!existsSync(new URL('common/retail/lnz/LOLP.lnz',assets))},()=>{
  const fixture=readOddballzStageContentsFixture(),pointer=createOddballzPointer(),messages=[];
  const w=createOddballzWorld({shelf:fixture.strip,eggs:[]},{width:640,height:480},createOddballzRandom(1));
  // The first timer update publishes the handle rectangle. Before it, the
  // inherited physical hit test falls back to the entire Shelf rectangle.
  updateOddballzWorld(w,pointer);
  initializeOddballzStageContents(w,fixture.resources,fixture.platform);
  const rect=w.publishShelfContents().buttons[4];
  const strings=JSON.parse(readFileSync(new URL('program/strings.json',assets),'utf8'));
  const english=JSON.parse(readFileSync(new URL('../../web/content/ui-en.json',import.meta.url),'utf8'));
  w.scene.showCameraNotice=message=>messages.push(message);
  const dispatch=bindOddballzCameraCommand(w,{},key=>english[key]);
  function tick(){sampleOddballzShell(w.shell,pointer);pointOddballzShelf(w);}
  function press(){
   pointer.moveTo((rect.left+rect.right)>>1,(rect.top+rect.bottom)>>1);
   pointer.leftDown();tick();
  }
  press();assert.equal(w.shelf.pressedButton,4,JSON.stringify({rect,handle:w.shelf.clampRect,held:w.held}));
  pointer.moveTo(rect.left-5,rect.top);tick();pointer.leftUp();tick();dispatch();
  assert.deepEqual(messages,[]);assert.equal(w.shelf.buttonFrameOffsets[4],0);
  press();pointer.leftUp();tick();assert.equal(w.shell.field4,7);
  dispatch();dispatch();assert.deepEqual(messages,[strings[7009]]);assert.equal(w.shell.field4,0);
  w.crate.out.push({tray:1,slot:0});
  press();assert.notEqual(w.shelf.pressedButton,4);pointer.leftUp();tick();dispatch();
  assert.equal(w.shell.field4,0);assert.equal(messages.length,1);
 });

test('Cat photo tests against the attachment but frames the Cat and visible toy in stage-list order',()=>{
 const cat={type:8,attachedType:9,field94b3:16,rect:{left:20,top:30,right:50,bottom:70},z:-20};
 const food={type:9,rect:{left:45,top:24,right:110,bottom:80},shown:0};
 const toy={type:16,rect:{left:90,top:32,right:100,bottom:61},shown:1,z:50};
 const world={cat,list:[toy,food,cat],resolveSprite(type){return this.list.find(owner=>owner.type===type);}};
 const first=prepareOddballzCatPhoto(world);
 assert.deepEqual(first,{catRect:cat.rect,bounds:{left:15,top:25,right:105,bottom:75},behind:toy,inFront:null});
 world.list.reverse();assert.equal(prepareOddballzCatPhoto(world).inFront,toy);
 toy.shown=0;assert.deepEqual(prepareOddballzCatPhoto(world).bounds,{left:20,top:24,right:110,bottom:80});
 toy.shown=1;toy.rect.left=110;toy.rect.right=120;
 assert.equal(prepareOddballzCatPhoto(world).inFront,null,'touching the outer edge is outside the intersection');
 cat.field94b3=15;cat.attachedType=0;
 assert.deepEqual(prepareOddballzCatPhoto(world),{catRect:cat.rect,bounds:cat.rect,behind:null,inFront:null});
 assert.notEqual(first.catRect,cat.rect);
});

test('Cat photo paints the live ball over or under the selected toy on its own padded surface',()=>{
 const catRect={left:100,top:90,right:111,bottom:100};
 const colours={index:c=>c},drawing={...colours,tables:createOddballzSpanTables(),textures:()=>null};
 const model=emptyOddballzLnzModel();model.irises=[-1,-1];model.eyes=[-1,-1];model.colours[0]=180;model.outlines[0]=180;
 const being={model,ballz:{balls:1,added:0},rect:catRect,state:new Int16Array(128),drawState:createOddballzDrawState(),scene:drawing,
  pose:{positions:Int16Array.of(5,5,0),radii:[3],bounds:{left:0,top:0},zRange:0}};
 const cat={type:8,rect:catRect,being,sm:{state:21},attachedType:0,field94b3:17};
 const toy={type:17,shown:1,holder:null,rect:{left:104,top:94,right:108,bottom:98},
  player:{current:0,strip:{frames:[{width:4,height:4,stride:4,pixels:new Uint8Array(16).fill(182)}]}}};
 const w={cat,shell:{field424:115},scene:{colours,drawing},list:[cat,toy],resolveSprite:()=>toy};
 const front=renderOddballzPhoto(w);
 assert.equal(w.shell.field424,100);
 assert.deepEqual([front.width,front.height,front.pixels[0],front.pixels[10*front.width+10]],[24,20,245,182]);
 w.list.reverse();const back=renderOddballzPhoto(w);
 assert.equal(back.pixels[10*back.width+10],180);

 // A Transformer hidden from its own stage pass still draws at the Cat's
 // anchor in the captured bitmap, relative to the unpadded capture origin.
 toy.type=16;toy.shown=0;cat.field94b3=16;cat.attachedType=16;cat.attachedBall=0;
 const attached=renderOddballzPhoto(w);
 assert.deepEqual([attached.width,attached.height,attached.pixels[5*attached.width+5]],[12,10,182]);
 toy.holder=cat;
 const swallowed=renderOddballzPhoto(w);
 assert.equal(swallowed.pixels[5*swallowed.width+5],180);
});

test('unhatched Egg camera paints the current bottom-up filmstrip onto colour 245',()=>{
 const colours={index:c=>c===245?8:c===253?7:c},frame={width:2,height:2,stride:4,pixels:Uint8Array.of(3,7,0,0,7,4,0,0)};
 const w={scene:{colours},cat:{sm:{state:0x54}},resolveSprite(type){assert.equal(type,14);return {player:{current:1,strip:{frames:[null,frame]}}};}};
 const image=renderOddballzPhoto(w);
 assert.deepEqual([image.width,image.height,...image.pixels],[2,2,8,4,3,8]);
});

test('older hatch bundles photograph a loose egg with the authored Shelf button and Space without optional camera cues',()=>{
 const make=(index,left,top,color,flags)=>({index,left,top,right:left+2,bottom:top+1,width:2,height:1,stride:4,
  pixels:Uint8Array.of(color,color,0,0),flags});
 const frames=[make(0,10,5,80,4),make(1,14,7,81,0),make(2,14,7,82,4)];
 frames[1].name='Shlf_Button4A';
 const strip={frames,named:name=>frames[name==='Shlf_Button4A'?1:0]};
 const scene={shelf:strip,colours:{index:i=>i},eggs:[{code:'WA'}],creatures:new Map([['WA',{}]]),drawing:{}};
 assert.ok(hasOddballzPhotoResources(scene));assert.equal(hasOddballzPhotoResources({...scene,creatures:null}),false);
 const shots=[],events=[],pointer=createOddballzPointer(),shell=createOddballzShell({width:50,height:30});
 const w={scene,shell,retail:true,hand:createOddballzCursor(),shelf:{},crate:{out:[{code:'WA'}]},cat:{sm:{state:84}},
  cursor(){},event:id=>events.push(id),resolveSprite:type=>type===14?{player:{strip,current:1}}:null};
 w.scene.showCameraNotice=assert.fail;
 const take=()=>shots.push([...captureOddballzPhoto(w).pixels]),dispatch=bindOddballzCameraCommand(w,{},v=>v,take);
 const stage=createOddballzSurface(50,30),staticButtons=w.shelf.staticButtons;
 const draw=()=>drawOddballzShelf(stage,strip,{clear:253,place:{x:20,y:10},funnel:false,toys:[],staticButtons});
 const tick=()=>{sampleOddballzShell(shell,pointer);pointOddballzShelfButtons(w,staticButtons);dispatch();};
 draw();assert.deepEqual(staticButtons.entries[4].rect,{left:24,right:26,top:12,bottom:13});
 pointer.moveTo(25,12);pointer.leftDown();tick();draw();assert.equal(stage.pixels[12*50+25],82);
 pointer.moveTo(3,3);pointer.leftUp();tick();assert.deepEqual(shots,[]);
 pointer.moveTo(25,12);pointer.leftDown();tick();pointer.leftUp();tick();
 assert.deepEqual(shots,[[81,81]]);assert.deepEqual(events,[9]);
 const canvas=new EventTarget(),doc={body:{},getElementById:()=>null,querySelector:()=>null,
  addEventListener(name,callback){this[name]=callback;}};
 const keyboard=bindOddballzCameraKey(doc,canvas,w,take);
 doc.keydown({target:canvas,key:' ',preventDefault(){}});keyboard();
 assert.deepEqual(shots,[[81,81],[81,81]]);assert.deepEqual(events,[9,9,9]);
});

test('retail camera plays the original shutter, displays tip 9034, captures the loose egg and sends event 9 in order',
 {skip:!existsSync(new URL('sounds/base/sounds/CAMERA.wav',assets))},()=>{
 const calls=[],wave=readFileSync(new URL('sounds/base/sounds/CAMERA.wav',assets));
 const table=readFileSync(new URL('common/base/text/ODDSND.txt',assets));
 const sound=createOddballzShelfSound({table,bytes:new Map([['CAMERA.WAV',wave]])},
  {running:true,playWave(bytes,flags){if(bytes){assert.ok(wave.equals(bytes));assert.equal(flags,7);calls.push('shutter');}return 1;}},createOddballzRandom(1),()=>100);
 const world={cat:{sm:{state:84}},scene:{colours:{index:i=>i}},crate:{out:[]},shelfSound:sound,retail:true,
  resolveSprite(type){
   if(type===30)return {showTip:id=>calls.push(id)};
   assert.equal(type,14);calls.push('egg');
   return {player:{current:0,strip:{frames:[{width:1,height:1,stride:4,pixels:Uint8Array.of(30,0,0,0)}]}}};
  },event:id=>calls.push(id)};
 sound.bindShell({active:true,width:640});
 assert.equal(captureOddballzPhoto(world),null);assert.deepEqual(calls,[]);
 world.crate.out.push({tray:1,slot:6});
 assert.deepEqual([...captureOddballzPhoto(world).pixels],[30]);
 assert.deepEqual(calls,['shutter',9034,'egg',9]);
});

test('Spacebar photographs the loose egg before simulation, coalesces keys and repeats the native Cat and shutter calls',()=>{
 const canvas=new EventTarget(),preview={open:false},doc={body:{},getElementById:()=>preview,querySelector:()=>null,
  addEventListener(type,listener){this[type]=listener;}};
 const calls=[],photos=[],world={retail:true,cat:{sm:{state:84}},scene:{colours:{index:i=>i}},crate:{out:[]},
  shelfSound:{camera(){calls.push('shutter');}},event:id=>calls.push(id),resolveSprite(type){
   if(type===30)return {showTip:id=>calls.push(id)};
   assert.equal(type,14);calls.push('egg');
   return {player:{current:0,strip:{frames:[{width:1,height:1,stride:4,pixels:Uint8Array.of(31,0,0,0)}]}}};
  }};
 const tick=bindOddballzCameraKey(doc,canvas,world,()=>{
  if(!world.crate.out.length){calls.push('empty');return;}
  photos.push([...captureOddballzPhoto(world).pixels]);
 });
 const key=(extra={})=>{let prevented=false;doc.keydown({key:' ',target:canvas,preventDefault(){prevented=true;},...extra});return prevented;};
 assert.equal(key({target:{}}),false);assert.equal(key({altKey:true}),false);assert.equal(key({isComposing:true}),false);
 tick();assert.deepEqual(calls,[]);
 assert.ok(key({target:doc.body}));assert.ok(key({repeat:true}));assert.deepEqual(calls,[]);
 tick();tick();assert.deepEqual(calls,['empty']);calls.length=0;
 world.crate.out.push({tray:1,slot:6});
 for(const modifiers of [{shiftKey:true},{ctrlKey:true,repeat:true}]){
  assert.ok(key(modifiers));tick();
  assert.deepEqual(calls.splice(0),['shutter',9034,'egg',9,9,'shutter']);
 }
 assert.deepEqual(photos,[[31],[31]]);
 assert.ok(key());preview.open=true;tick();assert.deepEqual(calls,[]);
 preview.open=false;tick();assert.deepEqual(calls,[]);
 doc.querySelector=()=>({});assert.equal(key(),false);tick();assert.deepEqual(calls,[]);
});

test('a queued playpen Space expires when a modal or page suspension intervenes before the next update',()=>{
 const win=new EventTarget(),doc=Object.assign(new EventTarget(),{defaultView:win,visibilityState:'visible'});
 const stage=new EventTarget(),preview={open:false};let modal=null;
 doc.body=doc;doc.getElementById=()=>preview;doc.querySelector=()=>modal;
 const calls=[],tick=bindOddballzCameraKey(doc,stage,{crate:{out:[{}]},event:id=>calls.push(id),shelfSound:{camera:()=>calls.push('shutter')}},()=>calls.push('photo'));
 const space=repeat=>doc.dispatchEvent(Object.assign(new Event('keydown',{cancelable:true}),{key:' ',repeat}));
 for(const transition of ['modal','blur','hidden','pagehide']){
  assert.equal(space(false),false,'a stage Space is accepted');
  if(transition==='modal'){
   modal={};doc.dispatchEvent(new Event('focusin'));modal=null;
  }else if(transition==='hidden'){
   doc.visibilityState='hidden';doc.dispatchEvent(new Event('visibilitychange'));
   doc.visibilityState='visible';doc.dispatchEvent(new Event('visibilitychange'));
  }else{
   win.dispatchEvent(new Event(transition));win.dispatchEvent(new Event(transition==='blur'?'focus':'pageshow'));
  }
  tick();assert.deepEqual(calls,[],transition+' must not replay the old Space');
  assert.equal(space(true),false);tick();assert.deepEqual(calls.splice(0),['photo',9,'shutter']);
 }
});

test('camera stages top-down indexed colours through the same Petz photo writer as a 24-bit Petz capture',async()=>{
 const {encodePhotoPng}=await import('../../web/shared/browser-photo-encoding.js');
 const surface={width:3,height:2,pixels:Uint8Array.of(1,2,1,2,2,1)},palette=new Uint8Array(768);
 palette.set([17,34,51,9,8,7],3);
 const dib=new Uint8Array(64),view=new DataView(dib.buffer);
 view.setUint32(0,40,true);view.setInt32(4,3,true);view.setInt32(8,2,true);
 view.setUint16(12,1,true);view.setUint16(14,24,true);
 dib.set([7,8,9,7,8,9,51,34,17],40);dib.set([51,34,17,7,8,9,51,34,17],52);
 assert.deepEqual(oddballzPhotoPng(surface,palette),encodePhotoPng(dib));
});
