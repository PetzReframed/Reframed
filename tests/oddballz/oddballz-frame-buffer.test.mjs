// Presentation allocation checks: synthetic palette/one-frame header, no assets or browser.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createOddballzPlaypen,createOddballzSurface,oddballzSurfaceRgba,oddballzPackedPalette,updateOddballzShownPicture} from '../../web/oddballz/playpen.js';
import {drawOddballzWorld} from '../../web/oddballz/world.js';
import {loadOddballzPlaypen,openOddballzBundle,ODDBALLZ_BUNDLE_ROUTE} from '../../web/oddballz/bundle.js';
import {authoredPlaypenBundle} from './oddballz-authored-playpen-bundle.mjs';
import {bindOddballzCreatureProfiles,bindOddballzGeneralOptions,mountOddballzPage,mountOddballzPlaypen,oddballzBundleNotice} from '../../web/oddballz/app.js';
import {createBrowserI18n} from '../../web/shared/browser-i18n.js';
import {bindOddballzBackgroundOptions,restoreOddballzBackground} from '../../web/oddballz/background-options.js';
import {existsSync,readFileSync} from 'node:fs';
import {openStockOddballzPictures} from './oddballz-stock-pictures-fixture.mjs';
import {openOddballzStorage} from '../../web/oddballz/storage.js';
import {memoryOrigin} from './oddballz-origin-storage-model.mjs';
import {createOddballzGameSpeed} from '../../web/oddballz/game-speed.js';

const rgb=Uint8Array.from({length:768},(_,i)=>(i*37+11)&255);
const expected=pixels=>Uint8ClampedArray.from([...pixels].flatMap(p=>[rgb[p*3],rgb[p*3+1],rgb[p*3+2],255]));

test('stage composition preserves paint order with up to one hundred egg owners',()=>{
 for(const count of [1,2,10,100]){
  const stage={width:2,height:1},surface=createOddballzSurface(2,1),background=createOddballzSurface(2,1);
  background.pixels.fill(201);
  const list=[],allUnits=[];
  for(let i=0;i<count;i++){
   const cat={type:8,shown:0},frame={width:1,height:1,stride:1,pixels:Uint8Array.of(i+1)};
   const egg={type:14,shown:1,player:{strip:{frames:[frame]},current:0},rect:{left:0,top:0}};
   allUnits.push({cat,egg});
   list.unshift(egg,cat);
  }
  const world={stage,scene:{colours:{index:i=>i}},shelf:{rect:{left:0,top:0,right:0,bottom:0}},list,allUnits};
  const draw=()=>drawOddballzWorld(world,background,surface);
  draw();assert.deepEqual([...surface.pixels],[1,201]);
  list.reverse();draw();assert.deepEqual([...surface.pixels],[count,201]);
 }
});

test('stage paint resolves egg ownership again after a sprite callback changes the roster',()=>{
 const stage={width:2,height:1},background=createOddballzSurface(2,1);
 const egg=(left,colour)=>({type:14,shown:1,rect:{left,top:0},player:{current:0,strip:{frames:[{width:1,height:1,stride:1,pixels:Uint8Array.of(colour)}]}}});
 const first=egg(0,31),second=egg(1,63);
 // The second unit also names the first egg as its cat. Egg dispatch takes
 // precedence when either unit owns the sprite as an egg.
 const units=[{egg:first,cat:{}},{egg:{},cat:first}];
 Object.defineProperty(first.player,'current',{get(){units[1].egg=second;return 0;}});
 const world={stage,scene:{colours:{index:i=>i}},shelf:{rect:{left:0,top:0,right:0,bottom:0}},allUnits:units,list:[first,second]};
 assert.deepEqual([...drawOddballzWorld(world,background).surface.pixels],[31,63]);
});

test('RGBA conversion can fill an existing offset view without allocating a replacement',()=>{
 const surface={pixels:Uint8Array.of(0,1,128,255),width:2,height:2},storage=new Uint8ClampedArray(24).fill(71),out=storage.subarray(4,20);
 assert.equal(oddballzSurfaceRgba(surface,rgb,out),out);
 assert.deepEqual(out,expected(surface.pixels));
 assert.deepEqual([...storage.subarray(0,4),...storage.subarray(20)],Array(8).fill(71));
 surface.pixels.set([255,128,1,0]);out.fill(0);
 assert.equal(oddballzSurfaceRgba(surface,rgb,out),out);assert.deepEqual(out,expected(surface.pixels));
});

// The page's paint (app.js) puts on the canvas only what a new picture changed, found by updateOddballzShownPicture four
// pixels at a time. Against the comparison of every pixel's colour it replaced: the same words and the same box, over
// odd and even widths, a palette whose colours are all different and one where many indices share a colour, changes
// anywhere in a row or none, a run to the picture's end, and pictures that do not start on a four-byte boundary.
test('the part of a new picture that changed is found as comparing every pixel would find it',()=>{
 let seed=11;const random=()=>{seed=(Math.imul(seed,1103515245)+12345)>>>0;return seed/2**32;};
 const everyPixel=(pixels,words,palette,width,height)=>{
  let left=width,right=0,top=height,bottom=0;
  for(let y=0;y<height;y++){
   const row=y*width,end=row+width;let first=row,last=end;
   while(first<end&&words[first]===palette[pixels[first]])first++;
   if(first===end)continue;
   while(last>first+1&&words[last-1]===palette[pixels[last-1]])last--;
   for(let i=first;i<last;i++)words[i]=palette[pixels[i]];
   left=Math.min(left,first-row);right=Math.max(right,last-row);top=Math.min(top,y);bottom=y+1;
  }
  return top<height?[left,top,right,bottom]:null;
 };
 for(const [width,height] of [[1,1],[3,2],[4,4],[5,3],[37,11],[64,9],[375,7],[1280,3]])for(const shared of [false,true]){
  const palette=Uint32Array.from({length:256},(_,i)=>(shared?(i%7)*0x10101:i*0x10307)+0xff000000);
  const shown=Uint8Array.from({length:width*height},()=>Math.floor(random()*256)),words=Uint32Array.from(shown,p=>palette[p]),wordsBefore=words.slice();
  for(let round=0;round<40;round++){
   let pixels=shown.slice();
   for(let n=[0,1,3,width*height][round%4];n>0;n--)pixels[Math.floor(random()*pixels.length)]=Math.floor(random()*256);
   if(round%5===4)pixels.fill(Math.floor(random()*256),Math.floor(random()*pixels.length));
   if(round%3===2){const backing=new Uint8Array(pixels.length+1);backing.set(pixels,1);pixels=backing.subarray(1);}
   const expected=everyPixel(pixels,wordsBefore,palette,width,height),box=updateOddballzShownPicture(pixels,shown,words,palette,width,height);
   assert.deepEqual(box,expected,`${width} by ${height}, ${shared?'shared colours':'one colour an index'}, round ${round}`);
   assert.deepEqual(words,wordsBefore);assert.deepEqual(shown,Uint8Array.from(pixels));
  }
 }
});

test('unchanged aligned frames skip the history copy, including partial final words',()=>{
 for(const width of [3,4,7]){
  const shown=new Uint8Array(width),pixels=shown.slice(),words=new Uint32Array(width);
  const palette=new Uint32Array(256);
  let copies=0;
  shown.set=function(source,offset){copies++;return Uint8Array.prototype.set.call(this,source,offset);};
  assert.equal(updateOddballzShownPicture(pixels,shown,words,palette,width,1),null);
  assert.equal(copies,0);
  pixels[width-1]=1; // Same colour, different index: history must still advance.
  assert.equal(updateOddballzShownPicture(pixels,shown,words,palette,width,1),null);
  assert.equal(shown[width-1],1);
 }
});

test('a localized index change copies only its changed word into frame history',()=>{
 const width=1280,height=3,pixels=new Uint8Array(width*height),shown=pixels.slice();
 const words=new Uint32Array(pixels.length),palette=new Uint32Array(256);
 palette[3]=17;
 pixels[width+31]=3;
 let copy;
 shown.set=function(source,offset){copy=[source.length,offset];Uint8Array.prototype.set.call(this,source,offset);};
 assert.deepEqual(updateOddballzShownPicture(pixels,shown,words,palette,width,height),[31,1,32,2]);
 assert.deepEqual(copy,[4,width+28]);
 assert.deepEqual(Uint8Array.from(shown),pixels);
});

test('separated changed rows skip the intervening index history, including a palette alias',()=>{
 const width=1280,height=240,pixels=new Uint8Array(width*height),shown=pixels.slice();
 const words=new Uint32Array(pixels.length),palette=new Uint32Array(256);
 palette[1]=211;
 // Two visible changes on the first row and an index with the same colour on the last.
 pixels[1]=1;pixels[width-2]=1;pixels[pixels.length-1]=2;
 const copies=[];
 shown.set=function(source,offset){copies.push([offset,source.length]);Uint8Array.prototype.set.call(this,source,offset);};
 assert.deepEqual(updateOddballzShownPicture(pixels,shown,words,palette,width,height),[1,0,width-1,1]);
 assert.deepEqual(copies,[[0,width],[pixels.length-4,4]]);
 assert.deepEqual(Uint8Array.from(shown),pixels);
 assert.equal(words[1],211);assert.equal(words[width-2],211);
 assert.equal(updateOddballzShownPicture(pixels,shown,words,palette,width,height),null);
 assert.equal(copies.length,2);
});

test('RGBA conversion retains independent default outputs and all palette entries',()=>{
 const surface={pixels:Uint8Array.from({length:256},(_,i)=>i)},a=oddballzSurfaceRgba(surface,rgb),b=oddballzSurfaceRgba(surface,rgb);
 assert.notEqual(a,b);assert.deepEqual(a,expected(surface.pixels));assert.deepEqual(b,a);b.fill(0);assert.deepEqual(a,expected(surface.pixels));
});

test('packed stage colours match the independent RGBA converter for every original index',()=>{
 const palette=oddballzPackedPalette(rgb),pixels=Uint8Array.from({length:256},(_,i)=>(i*137+19)&255);
 const words=Uint32Array.from(pixels,index=>palette[index]);
 assert.deepEqual(new Uint8ClampedArray(words.buffer),oddballzSurfaceRgba({pixels},rgb));
});

test('RGBA conversion rejects wrong destination size or type before writing',()=>{
 const surface={pixels:Uint8Array.of(5,9)},short=new Uint8ClampedArray(7).fill(23),long=new Uint8ClampedArray(9).fill(24);
 for(const out of [short,long,new Uint8Array(8)])assert.throws(()=>oddballzSurfaceRgba(surface,rgb,out),/RGBA destination/);
 assert.deepEqual([...short],Array(7).fill(23));assert.deepEqual([...long],Array(9).fill(24));
 const out=new Uint8ClampedArray();assert.equal(oddballzSurfaceRgba({pixels:new Uint8Array()},rgb,out),out);
});

test('overlapping background selections read and decode once, then retry after a failed read',async()=>{
 const {bundle,data}=fixture(),requests=[];
 bundle.manifest.playpens=['A'];
 bundle.file=key=>{
  if(key==='palette')return data.palette;
  assert.equal(key,'playpens/A.bmp');
  return new Promise((resolve,reject)=>requests.push({resolve,reject}));
 };
 const scene=await loadOddballzPlaypen(bundle);
 const first=scene.loadBackground('A'),second=scene.loadBackground('A');
 assert.equal(requests.length,1);
 requests[0].reject(Error('transfer interrupted'));
 await Promise.all([assert.rejects(first,/transfer interrupted/),assert.rejects(second,/transfer interrupted/)]);
 const retry=scene.loadBackground('A'),overlap=scene.loadBackground('A');
 assert.equal(requests.length,2);
 const offset=54+256*4,bitmap=new Uint8Array(offset+4),view=new DataView(bitmap.buffer);
 bitmap.set([0x42,0x4d]);view.setUint32(10,offset,true);view.setUint32(14,40,true);
 view.setInt32(18,1,true);view.setInt32(22,1,true);view.setUint16(26,1,true);view.setUint16(28,8,true);
 bitmap[offset]=40;bitmap.set([...scene.rgb.subarray(120,123)].reverse(),54+4*40);
 requests[1].resolve(bitmap);
 const [a,b]=await Promise.all([retry,overlap]);
 assert.equal(a.bitmap,bitmap);assert.equal(a.tile,b.tile);assert.equal(a.tile.pixels[0],40);
 const later=scene.loadBackground('A');assert.equal(requests.length,3);
 requests[2].resolve(bitmap);assert.notEqual((await later).tile,a.tile);
});

// General Options has no OK (app.js bindOddballzGeneralOptions): the background the slider moves to shows in the
// playpen as soon as its picture has loaded and its row (46) is saved; Cancel puts back the one the window opened with.
const settled=()=>new Promise(resolve=>setImmediate(resolve));
test('Playpen Background can keep a missing preference until the slider moves, then shows and saves the choice, and Cancel puts the opening one back',async()=>{
 const dialog=Object.assign(new EventTarget(),{open:true}),range=new EventTarget(),name={},notice={hidden:false};
 dialog.querySelector=()=>null;range.setAttribute=()=>{};
 const ctx={createImageData:()=>({data:new Uint8ClampedArray(4)}),putImageData(){},clearRect(){}};
 const nodes={'odd-background-range':range,'odd-general-background':{},'odd-background-name':name,'oddballz-background-status':notice,
  'odd-background-preview':{width:5,height:5,getContext:()=>ctx}};
 const tile={width:1,height:1,stride:1,pixels:Uint8Array.of(7)},saved={...tile},requests=[],chosen=[];
 let available=false,draws=0;
 const scene={background:'Logo',unavailableBackground:'EMERALD',backgroundNames:['EMERALD','Logo'],tile,rgb,
  async loadBackground(n){requests.push(n);if(n==='EMERALD'&&!available)throw Error('picture unavailable');return {tile:n==='EMERALD'?saved:tile};}};
 const control=bindOddballzBackgroundOptions({getElementById:id=>nodes[id]},dialog,scene,()=>draws++,()=>{const changes=new Map();chosen.push(control.accept(changes)?[...changes]:null);});
 // Opened on the saved choice, which cannot be shown: the playpen keeps its picture and nothing is saved.
 control.open();await settled();assert.deepEqual(requests,['EMERALD']);assert.equal(name.textContent,'picture unavailable');
 assert.deepEqual([chosen,scene.tile,scene.unavailableBackground,notice.hidden],[[],tile,'EMERALD',false]);
 // Shown again it is only previewed: opening the window changes nothing.
 available=true;control.open();await settled();assert.deepEqual([chosen,scene.tile,draws],[[],tile,0]);
 // The slider moved to Logo: shown and saved ('' is Logo) at once; the missing preference and its notice go.
 range.value='1';range.dispatchEvent(new Event('input'));await settled();
 assert.deepEqual(chosen,[[[46,'']]]);assert.deepEqual([scene.background,scene.unavailableBackground,notice.hidden,draws],['Logo',null,true,1]);
 // And back to EMERALD, which loads now.
 range.value='0';range.dispatchEvent(new Event('input'));await settled();
 assert.deepEqual(chosen.at(-1),[[46,'EMERALD.BMP']]);assert.deepEqual([scene.tile,scene.background],[saved,'EMERALD']);
 // Cancel: the background the window opened with, its missing preference, its notice and its row.
 const back=new Map();control.revert(back);
 assert.deepEqual([...back],[[46,'EMERALD.BMP']]);assert.deepEqual([scene.background,scene.tile,scene.unavailableBackground,notice.hidden,draws],['Logo',tile,'EMERALD',false,3]);
 // Nothing changed since the window opened: Cancel saves nothing.
 control.open();await settled();const none=new Map();control.revert(none);assert.equal(none.size,0);
});

test('Playpen Background retries a failed save when the window closes, after saving its choice at once',async()=>{
 const {indexedDB}=memoryOrigin(),storage=await openOddballzStorage({indexedDB});
 const tile={width:1,height:1,stride:1,pixels:Uint8Array.of(7)};
 const writes=[],applied=[];
 const scene={stageContents:{},background:'Logo',tile,rgb,backgroundNames:['EMERALD','Logo'],
  async loadBackground(){return {tile};},async writeToyOptions(changes){
   writes.push([...changes]);
   if(writes.length===1)return false;
   await storage.writeToyOptions(changes);return true;
  }};
 const form=new EventTarget(),open=new EventTarget(),cancel=new EventTarget(),control=new EventTarget();
 control.focus=control.setAttribute=()=>{};
 const dialog=Object.assign(new EventTarget(),{open:false,show(){this.open=true;},
  close(){this.open=false;this.dispatchEvent(new Event('close'));},querySelector:s=>s==='form'?form:null});
 const ctx={createImageData:()=>({data:new Uint8ClampedArray(4)}),putImageData(){}};
 const nodes={'odd-general-dialog':dialog,'oddballz-general':open,'odd-general-cancel':cancel,'odd-general-tips-row':{},
  'odd-general-background':{},'odd-background-name':{},'odd-background-range':control,'odd-background-preview':{width:5,height:5,getContext:()=>ctx}};
 bindOddballzGeneralOptions({getElementById:id=>nodes[id]},{retail:true,scene,shell:{}},()=>applied.push(scene.background));
 const click=node=>node.dispatchEvent(new Event('click'));
 try{
  click(open);await settled();control.value='0';control.dispatchEvent(new Event('input'));await settled();
  assert.deepEqual(applied,['EMERALD']);assert.deepEqual(writes,[[[46,'EMERALD.BMP']]]);
  assert.equal((await storage.readCreatureProfiles()).toyOptions.has(46),false,'that save failed');
  // The caption's X, a close that keeps, makes it again.
  dialog.close();await settled();assert.deepEqual(writes,[[[46,'EMERALD.BMP']],[[46,'EMERALD.BMP']]]);
  const fresh={...scene,background:'Logo',creatureProfiles:await storage.readCreatureProfiles()};
  await restoreOddballzBackground(fresh,null);
  assert.equal(fresh.background,'EMERALD');
  // Opened and closed again, by Cancel and by the X, with nothing changed: nothing more is written or drawn.
  click(open);await settled();click(cancel);await settled();click(open);await settled();dialog.close();await settled();
  assert.equal(writes.length,2);assert.deepEqual(applied,['EMERALD']);
 }finally{storage.close();}
});

async function backgroundTab(storage,onFailure){
 const tile={width:1,height:1,stride:1,pixels:Uint8Array.of(7)};
 const scene={stageContents:{},background:'Logo',tile,rgb,backgroundNames:['EMERALD','OCEAN','Logo'],async loadBackground(){return {tile};}};
 const retire=await bindOddballzCreatureProfiles(scene,{openStorage:async()=>storage,onFailure});
 await restoreOddballzBackground(scene,null);
 const node=()=>new EventTarget(),open=node(),form=node(),control=node(),tips=node();
 control.setAttribute=tips.focus=()=>{};
 const dialog=Object.assign(node(),{open:false,show(){this.open=true;},
  close(){this.open=false;this.dispatchEvent(new Event('close'));},querySelector:s=>s==='form'?form:null});
 const ctx={createImageData:()=>({data:new Uint8ClampedArray(4)}),putImageData(){}};
 const nodes={'odd-general-dialog':dialog,'oddballz-general':open,'odd-general-cancel':node(),
  'odd-general-tips':tips,'odd-general-background':{},'odd-background-name':{},'odd-background-range':control,
  'odd-background-preview':{width:5,height:5,getContext:()=>ctx}};
 bindOddballzGeneralOptions({getElementById:id=>nodes[id]},{retail:true,scene,shell:{field442:0},textTips:{}},()=>{});
 const write=scene.writeToyOptions,submissions=[];
 scene.writeToyOptions=(...args)=>{const promise=write(...args);submissions.push(promise);return promise;};
 return {tips,submissions,retire,async open(){open.dispatchEvent(new Event('click'));await settled();},
  async select(name){control.value=String(scene.backgroundNames.indexOf(name));control.dispatchEvent(new Event('input'));await settled();},
  async tick(checked){tips.checked=checked;tips.dispatchEvent(new Event('change'));await settled();},
  close(){dialog.close();}}; // the caption's X: closes and keeps
}

test('an implicit Playpen Background retry preserves a peer selection and saves a changed checkbox',async()=>{
 const {indexedDB}=memoryOrigin(),first=await openOddballzStorage({indexedDB}),peer=await openOddballzStorage({indexedDB});
 const errors=[];let fail=true;
 const a=await backgroundTab({...first,writeToyOptions(...args){
  if(fail){fail=false;throw Error('background write failed');}
  return first.writeToyOptions(...args);
 }},key=>errors.push(key)),b=await backgroundTab(peer,assert.fail);
 try{
  // a's choice shows, and its save fails; a's window stays open.
  await a.open();await a.select('EMERALD');assert.equal(await a.submissions[0],false);
  assert.deepEqual(errors,['oddballz.profileSaveFailed']);
  // Another playpen saves OCEAN meanwhile.
  await b.open();await b.select('OCEAN');await b.submissions[0];
  // a's next change saves its own row with the failed background again, under that row's guard: OCEAN stays.
  await a.tick(true);await a.submissions[1];
  let rows=(await peer.readCreatureProfiles()).toyOptions;
  assert.equal(rows.get(0x60),1);assert.equal(rows.get(46),'OCEAN.BMP');
  a.close();assert.equal(a.submissions.length,2,'nothing failed is left to save');
  await a.open();await a.select('Logo');await a.submissions[2];
  rows=(await peer.readCreatureProfiles()).toyOptions;assert.equal(rows.get(46),'');
  fail=true;
  await a.select('EMERALD');assert.equal(await a.submissions[3],false);
  a.close();await a.submissions[4];
  assert.equal((await peer.readCreatureProfiles()).toyOptions.get(46),'EMERALD.BMP');
 }finally{a.retire();b.retire();}
});

test('a late failed Playpen Background submission cannot replay an older choice after a new save',async()=>{
 const {indexedDB}=memoryOrigin(),store=await openOddballzStorage({indexedDB});
 let rejectFirst;
 const tab=await backgroundTab({...store,writeToyOptions(...args){
  if(!rejectFirst)return new Promise((_,reject)=>{rejectFirst=reject;});
  return store.writeToyOptions(...args);
 }},()=>{});
 try{
  await tab.open();await tab.select('EMERALD');
  await tab.select('OCEAN');await tab.submissions[1];
  rejectFirst(Error('delayed write failed'));assert.equal(await tab.submissions[0],false);
  tab.close();assert.equal(tab.submissions.length,2,'the older choice is not sent again');
  assert.equal((await store.readCreatureProfiles()).toyOptions.get(46),'OCEAN.BMP');
 }finally{tab.retire();}
});

test('slow Playpen Background requests cannot replace a newer choice or a reopened dialog',async()=>{
 const pending=[],writes=[],redraws=[],pixels=[],clears=[];
 const tile=value=>({width:1,height:1,stride:1,pixels:Uint8Array.of(value)});
 const initial=tile(7),scene={stageContents:{},background:'Logo',tile:initial,rgb,
  backgroundNames:['A','B','Logo'],loadBackground(name){
   return new Promise((resolve,reject)=>pending.push({name,resolve,reject}));
  },writeToyOptions:changes=>writes.push([...changes])};
 const control=new EventTarget(),open=new EventTarget(),cancel=new EventTarget(),form=new EventTarget();
 control.focus=()=>{};control.setAttribute=()=>{};
 const dialog=Object.assign(new EventTarget(),{open:false,show(){this.open=true;},
  close(){this.open=false;this.dispatchEvent(new Event('close'));},querySelector:s=>s==='form'?form:null});
 const ctx={createImageData:()=>({data:new Uint8ClampedArray(4)}),
  putImageData:image=>pixels.push([...image.data]),clearRect:()=>clears.push(true)};
 const label={},nodes={'odd-general-dialog':dialog,'oddballz-general':open,'odd-general-cancel':cancel,
  'odd-general-tips-row':{},'odd-general-background':{},'odd-background-name':label,'odd-background-range':control,
  'odd-background-preview':{width:5,height:5,getContext:()=>ctx}};
 bindOddballzGeneralOptions({getElementById:id=>nodes[id]},{retail:true,scene,shell:{}},()=>redraws.push(scene.background));
 const click=node=>node.dispatchEvent(new Event('click'));
 const select=value=>{control.value=String(value);control.dispatchEvent(new Event('input'));};
 click(open);select(0);select(1);
 // B, the last choice, loads first: it shows in the preview and the playpen, and is saved.
 const b=tile(19);pending[2].resolve({tile:b});await Promise.resolve();
 const bPixel=[...rgb.subarray(19*3,19*3+3),255];
 assert.deepEqual(pixels,[bPixel]);assert.deepEqual([scene.tile,writes,redraws],[b,[[[46,'B.BMP']]],['B']]);
 // A, an older choice, fails later: nothing changes.
 pending[1].reject(Error('stale A'));await Promise.resolve();
 assert.equal(label.textContent,'B');assert.deepEqual(clears,[]);
 // A chosen again and unavailable: the window says so and the playpen keeps B.
 select(0);pending[3].reject(Error('A unavailable'));await Promise.resolve();
 assert.equal(label.textContent,'A unavailable');assert.equal(scene.tile,b);
 // Cancel: the background the window opened with, and its row.
 click(cancel);assert.equal(dialog.open,false);assert.equal(scene.tile,initial);
 assert.deepEqual([writes,redraws],[[[[46,'B.BMP']],[[46,'']]],['B','Logo']]);
 click(open);select(1);
 // The first window's very late Logo changes nothing.
 pending[0].resolve({tile:tile(55)});await Promise.resolve();
 assert.deepEqual(pixels,[bPixel]);assert.equal(label.textContent,'B');
 pending[5].resolve({tile:b});await Promise.resolve();
 pending[4].reject(Error('stale Logo'));await Promise.resolve();
 assert.deepEqual(pixels,[bPixel,bPixel]);assert.equal(clears.length,1);
 // Enter closes the window and keeps B.
 form.dispatchEvent(new Event('submit',{cancelable:true}));
 assert.equal(scene.tile,b);assert.equal(dialog.open,false);
 assert.deepEqual(writes,[[[46,'B.BMP']],[[46,'']],[[46,'B.BMP']]]);assert.deepEqual(redraws,['B','Logo','B']);
});

test('retail Playpen Background previews stock bitmaps, shows each in the playpen as the slider moves, puts the opening one back on Cancel and redraws the same stage',{
 skip:!existsSync(new URL('../../resources/oddballz/playpens/EMERALD.jxl',import.meta.url))
},async()=>{
 const pictures=await openStockOddballzPictures(),stems=['AGAR','EMERALD','PLAIN'];
 const bmps=new Map(stems.map(stem=>[stem,pictures.bitmap('art/playpenz/'+stem+'.BMP')]));
 const palette=readFileSync(new URL('../../resources/oddballz/common/base/text/PAL.out',import.meta.url));
 const bundle={manifest:{eggs:[],playpens:stems},file:async key=>key==='palette'?palette:bmps.get(key.slice(9,-4)),
  filmstrip:async key=>pictures.filmstrip('common/base',key.split('/').pop())};
 const scene=await loadOddballzPlaypen(bundle),game=createOddballzPlaypen(scene,{width:640,height:480}),w=game.world;
 assert.deepEqual([scene.background,scene.tile.width,scene.tile.height,new Set(scene.tile.pixels).size],['PLAIN',32,32,1]);
 w.scene.stageContents={};const before=game.draw().surface.pixels.slice(),frames=[],writes=[];
 w.scene.writeToyOptions=changes=>writes.push([...changes]);
 const form=new EventTarget(),open=new EventTarget(),cancel=new EventTarget(),submit={},range=new EventTarget();
 range.setAttribute=()=>{};range.focus=()=>{};
 const dialog={querySelector:s=>s==='form'?form:submit,show(){this.open=true;},close(){this.open=false;}};
 const preview=[],canvas={width:14,height:12,getContext:()=>({
  createImageData:(width,height)=>({data:new Uint8ClampedArray(width*height*4)}),
  putImageData:(image,x,y)=>{assert.deepEqual([x,y],[2,2]);preview.push(image.data);}
 })};
 const nodes={'odd-general-dialog':dialog,'odd-general-tips-row':{},'oddballz-general':open,'odd-general-cancel':cancel,
  'odd-general-background':{},'odd-background-range':range,'odd-background-name':{},'odd-background-preview':canvas};
 bindOddballzGeneralOptions({getElementById:id=>nodes[id]},w,()=>frames.push(game.draw().surface.pixels.slice()));
 const settle=()=>new Promise(resolve=>setImmediate(resolve));
 const key=k=>{const event=new Event('keydown',{cancelable:true});Object.defineProperty(event,'key',{value:k});range.dispatchEvent(event);};
 open.dispatchEvent(new Event('click'));await settle();
 assert.equal(range.value,'2');key('ArrowLeft');await settle();
 assert.equal(nodes['odd-background-name'].textContent,'Emerald');
 const bytes=bmps.get('EMERALD'),dv=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 // Preview is a centre crop of the 44×44 DIB, drawn through its own BGR table.
 const colour=54+4*bytes[dv.getUint32(10,true)+(43-18)*44+17];
 assert.deepEqual([...preview.at(-1).subarray(0,4)],[bytes[colour+2],bytes[colour+1],bytes[colour],255]);
 // The window has no OK: EMERALD is in the playpen and saved as soon as it has loaded.
 assert.deepEqual(writes,[[[46,'EMERALD.BMP']]]);assert.equal(w.scene.background,'EMERALD');
 const expected=(await scene.loadBackground('EMERALD')).tile;
 assert.notDeepEqual(frames[0].subarray(0,128),before.subarray(0,128));
 for(let x=0;x<128;x++)assert.equal(frames[0][x],expected.pixels[(expected.height-1)*expected.stride+x%expected.width]);
 // Cancel puts PLAIN back, the same stage as before, and saves it.
 cancel.dispatchEvent(new Event('click'));assert.deepEqual(writes[1],[[46,'PLAIN.BMP']]);assert.equal(w.scene.background,'PLAIN');
 assert.deepEqual(frames[1],before);assert.deepEqual(game.draw().surface.pixels,before);
 open.dispatchEvent(new Event('click'));await settle();key('PageUp');await settle();
 assert.equal(range.value,'0');key('ArrowRight');await settle();form.dispatchEvent(new Event('submit',{cancelable:true}));
 assert.deepEqual(writes.slice(2),[[[46,'AGAR.BMP']],[[46,'EMERALD.BMP']]]);assert.equal(w.scene.background,'EMERALD');
 open.dispatchEvent(new Event('click'));await settle();key('PageDown');await settle();
 form.dispatchEvent(new Event('submit',{cancelable:true}));assert.deepEqual(writes[4],[[46,'']]);assert.equal(w.scene.background,'Logo');
 assert.notDeepEqual(frames[4].subarray(0,128*128),before.subarray(0,128*128));
 open.dispatchEvent(new Event('click'));await settle();key('ArrowLeft');await settle();
 form.dispatchEvent(new Event('submit',{cancelable:true}));assert.deepEqual(writes[5],[[46,'PLAIN.BMP']]);assert.deepEqual(frames[5],before);
});

function fixture(){
 const palette=new TextEncoder().encode(['// p','1 PAL BEGIN',"  '00 03 00 00'",...Array.from({length:256},(_,i)=>`  '${i.toString(16)} 0 0 00'`),'END;'].join('\r\n'));
 const header=new Uint8Array(3834),view=new DataView(header.buffer);
 for(const [at,value] of [[0,3830],[2,14],[4,11],[6,1],[8,1],[1428,1],[1430,1]])view.setUint16(at,value,true);
 view.setInt16(28,20,true);view.setUint32(3830,7,true);
 const master=Uint8Array.of(0),animation=new Uint8Array(29),frameData=new DataView(animation.buffer);
 frameData.setUint32(0,animation.length,true);frameData.setUint16(4,11,true);
 const record=data=>({size:data.length,sha256:createHash('sha256').update(data).digest('hex')});
 const data={palette,'creature/master':master,'creature/header':header,'creature/animations':animation};
 const manifest={playpens:[],eggs:[],hatchable:[],creature:{animation:0,frame:0},files:{
  'creature/master':{...record(master),resource:record(master)},'creature/header':{...record(header),resource:record(header)},'creature/animations':{...record(animation),parts:[record(animation)]}}};
 const frame=(name,pixel,left=0)=>({name,left,top:0,right:left+1,bottom:1,width:1,height:1,stride:4,pixels:Uint8Array.of(pixel,0,0,0)});
 const names=['ShlfA','Shlf_FnlA','RGunA','BallA','MagnA','MoleA','JackA','WindA','FireA','BarsA','LPopA','GJarA','SwchA','DropA','ViewA',...[...'ABCDEFGHIJKL'].map(l=>'Egg'+l),'EggA_Shadow','EggH_Shadow'];
 const tile=frame('Tile',5),shelf=names.map((name,i)=>frame(name,20+i,i));
 const strip=frames=>({frames,named:name=>frames.find(f=>f.name===name)});
 const bundle={manifest,file:async name=>data[name],filmstrip:async name=>strip(name==='filmstrips/PLAY'?[tile]:shelf)};
 const listeners=()=>({addEventListener(){}}),images=[],publications=[],callbacks=[],observers=[];
 const node=()=>({...listeners(),dataset:{},style:{},textContent:'',setAttribute(){}});
 const canvas=node(),note=node(),size={width:375,height:300},box={getBoundingClientRect:()=>({left:0,top:0,right:size.width,bottom:size.height,...size})};
 canvas.getContext=()=>({putImageData(image,x,y,...dirty){assert.deepEqual([x,y],[0,0]);publications.push({image,pixels:image.data.slice(),dirty});}});
 const {indexedDB}=memoryOrigin();
 // These tests count their frames in the 30 ms the program's timer asks for: Game Speed's "timer" choice
 // (the default, the original's 54.925 ms, is oddballz-game-speed.test.mjs's).
 const gameSpeed=createOddballzGameSpeed(null);gameSpeed.choose('timer');
 const nodes={'oddballz-playpen':canvas,'oddballz-playpen-note':note,'oddballz-stage':box},doc={...listeners(),getElementById:id=>nodes[id]};
 class ImageData{constructor(data,width,height){Object.assign(this,{data,width,height});images.push(this);}}
 class ResizeObserver{constructor(fn){observers.push(fn);}observe(){}}
 return{doc,canvas,note,size,images,publications,callbacks,observers,bundle,data,options:{
  open:async()=>bundle,openStorage:options=>openOddballzStorage({...options,indexedDB}),ImageData,ResizeObserver,win:null,gameSpeed,requestFrame:fn=>callbacks.push(fn)}};
}

test('mounted phone zoom changes canvas presentation without reallocating the game frame',async()=>{
 const f=fixture();let refresh,zoom=1,placed=0;
 const phoneView={connect(fn){refresh=fn;},layout(){return{stage:{width:375,height:300},zoom,css:{width:375*zoom,height:300*zoom}};},place(){placed++;}};
 await mountOddballzPlaypen(f.doc,{...f.options,phoneView});
 assert.equal(f.canvas.hidden,false);assert.equal(typeof refresh,'function');const allocated=f.images.length;
 zoom=4;refresh();assert.equal(f.canvas.style.width,'1500px');assert.equal(f.canvas.style.height,'1200px');
 assert.equal(f.canvas.width,375);assert.equal(f.canvas.height,300);assert.equal(f.images.length,allocated);assert.equal(placed,2);
});

test('mounted playpen samples its startup seed once across paints and resizes',async t=>{
 let elapsed=0x1234*17+16;
 t.mock.method(performance,'now',()=>elapsed);
 const imul=Math.imul;let firstDraw=null,draws=0,afterTables=null;
 t.after(()=>{Math.imul=imul;});
 Math.imul=(state,multiplier)=>{
  if(multiplier===0x015a4e35){
   if(draws===0)firstDraw=state;
   if(draws===65024)afterTables=state;
   draws++;
  }
  return imul(state,multiplier);
 };
 const f=fixture();await mountOddballzPlaypen(f.doc,f.options);
 assert.equal(f.canvas.dataset.startupSeed,String(0x1234));
 assert.equal(firstDraw,0x1234);
 let expected=0x1234;
 for(let i=0;i<65024;i++)expected=(imul(expected,0x015a4e35)+1)>>>0;
 assert.equal(afterTables,expected,'gameplay continues from the actual mounted fuzz tables');
 elapsed+=34;f.callbacks.shift()(0);f.callbacks.shift()(30);
 f.size.width=400;f.observers[0]();
 assert.equal(f.canvas.dataset.startupSeed,String(0x1234));
 draws=0;firstDraw=null;
 const reopened=fixture();await mountOddballzPlaypen(reopened.doc,reopened.options);
 assert.equal(reopened.canvas.dataset.startupSeed,String(0x1236));
 assert.equal(firstDraw,0x1236);
});

// Every egg ships in the bundle: a start opens no store of installed eggs, and a failed load offers no way round one
// (the "Play without installed eggs" link and its ?eggs=retail address went with Install Egg).
test('a failed playpen load stops the bundle reads and the bundle is opened without any installed egg storage',async t=>{
 t.mock.method(console,'error',()=>{});
 for(const search of ['?background=Logo&tag=one','?background=Logo&eggs=retail']){
  const f=fixture(),opens=[];
  f.note.setAttribute=()=>{};
  const failure=Error('Bad resource');
  const open=async options=>{opens.push(options);return {...f.bundle,filmstrip:async()=>{throw failure;}};};
  await mountOddballzPlaypen(f.doc,{...f.options,open,search,win:{location:{hash:'#play'}}});
  assert.equal(opens.length,1,search);
  assert.equal(opens[0].signal?.aborted,true,'a failed playpen stops outstanding bundle reads');
  assert.equal(Object.hasOwn(opens[0],'openEggStorage'),false,search);
  assert.equal(f.canvas.hidden,true);assert.equal(f.note.hidden,false);
 }
});

test('full playpen roster needs no bundle notice and a missing installed model names only its own egg',()=>{
 const eggs=['HK','QP','AN','WA','DI','AE','LP','GZ'].map(code=>({code,name:code==='GZ'?'Grinnz':code}));
 const scene={eggs,stageContents:{},creatures:new Map(eggs.map(egg=>[egg.code,{}]))};
 const {t}=createBrowserI18n();
 assert.equal(oddballzBundleNotice(scene,t),'');
 scene.creatures.delete('GZ');
 assert.equal(oddballzBundleNotice(scene,t),'Eggs that cannot hatch here: Grinnz.');
});

test('mounted older playpen names its unavailable crate eggs while the stage keeps drawing',async()=>{
 const f=fixture(),lookup=f.doc.getElementById,status={hidden:true,textContent:''};
 f.doc.getElementById=id=>id==='oddballz-bundle-status'?status:lookup(id);
 f.bundle.manifest.eggs=[{code:'DI',name:'Dynaroo',tray:1,slot:8},{code:'HK',name:'Honker',tray:1,slot:1}];
 const filmstrip=f.bundle.filmstrip;
 f.bundle.filmstrip=async key=>{
  if(!key.startsWith('eggs/'))return filmstrip(key);
  const frame={name:'PutAwayA',left:0,top:0,right:1,bottom:1,width:1,height:1,stride:4,pixels:Uint8Array.of(7,0,0,0)};
  return {frames:[frame],named:name=>name===frame.name?frame:undefined};
 };
 await mountOddballzPlaypen(f.doc,f.options);
 assert.equal(f.canvas.hidden,false,f.note.textContent);
 assert.equal(f.note.hidden,true);
 assert.ok(f.publications.length>0);
 assert.equal(status.hidden,false);
 assert.equal(status.textContent,'This playpen has no shelf toys or food. Eggs that cannot hatch here: Dynaroo, Honker.');
});

// The game page's own parts (shared/browser-game-page.js) stood in for: the start button, the loading line, the notices
// over the game and the failure window.
function pageFrame(){
 const clicks=[],said=[],failures=[],lines=[];
 const label={set textContent(text){lines.push(text);},get textContent(){return lines.at(-1)??'';}};
 return{clicks,said,failures,lines,frame:{start:{hidden:false,disabled:false,addEventListener(type,fn){assert.equal(type,'click');clicks.push(fn);}},
  progress:{hidden:true},label,overlay:{style:{}},notice:(...args)=>said.push(args),fail:(...args)=>failures.push(args)}};
}
test('the Oddballz page waits for its start button, shows the loading line until the playpen is up and preserves a profile warning',async()=>{
 const f=fixture(),lookup=f.doc.getElementById,game={dataset:{}},p=pageFrame(),{frame}=p;
 f.doc.getElementById=id=>id==='oddballz-window'?game:lookup(id);
 f.doc.querySelectorAll=()=>[];
 const status=Promise.withResolvers(),drawn=Promise.withResolvers();
 let opened=false;
 const pageLoad=mountOddballzPage(f.doc,{...f.options,frame,t:key=>key,indexedDB:memoryOrigin().indexedDB,
  fetch:()=>status.promise,open:({onProgress})=>{opened=true;onProgress({files:{done:1,count:3},bytes:{loaded:1572864,total:4194304}});return f.bundle;},
  openStorage:options=>openOddballzStorage({...options,indexedDB:null}),
  requestFrame:()=>drawn.resolve()});
 try{
  // Mounted: the start button alone; nothing is loaded before it is pressed.
  assert.deepEqual([opened,frame.start.hidden,frame.start.disabled,frame.progress.hidden,frame.overlay.style.display,p.clicks.length],[false,false,false,true,'flex',1]);
  const playing=p.clicks[0]();
  assert.deepEqual([opened,frame.start.hidden,frame.start.disabled,frame.progress.hidden,frame.overlay.style.display],[true,true,true,false,'flex']);
  // The loading line: the game page's first line, then the bundle's files as they come.
  assert.deepEqual(p.lines,['progress.files','oddballz.progress.load']);
  p.clicks[0](); // a second press starts nothing
  // A start that ends without a frame (a failed mount) fails the lines below instead of waiting for one for ever.
  await Promise.race([drawn.promise,playing]);await playing;
  assert.equal(f.canvas.hidden,false);assert.ok(f.publications.length);
  assert.deepEqual([frame.progress.hidden,frame.overlay.style.display],[true,'none']);
  assert.deepEqual(p.said,[['oddballz.profilesUnavailable','status',{duration:12000}]]);assert.deepEqual(p.failures,[]);
  assert.equal(game.dataset.storageNotice,'oddballz.profilesUnavailable');
 }finally{
  status.resolve({ok:true,json:async()=>({format:'oddballz-status-v1',milestone:6,milestones:12,name:'Hatching and hands'})});
  await pageLoad;
 }
 assert.equal(game.dataset.storage,undefined,'a failure of the saved data is not followed by the ready mark');
});

test('packaged Oddballz opens its bundle without pressing the picture',async()=>{
 const f=fixture(),p=pageFrame(),release=Promise.withResolvers();let opens=0;
 f.doc.querySelectorAll=()=>[];
 const win=Object.assign(new EventTarget(),{__REFRAMED_DESKTOP__:true});
 const page=await mountOddballzPage(f.doc,{...f.options,win,frame:p.frame,t:key=>key,
  indexedDB:memoryOrigin().indexedDB,fetch:async()=>({ok:true,json:async()=>({format:'oddballz-status-v1',milestone:6,milestones:12,name:'Hatching and hands'})}),open:()=>{opens++;return release.promise;}});
 assert.equal(opens,1);assert.equal(page.snapshot().phase,'loading');assert.equal(p.frame.start.hidden,true);
 await page.start();assert.equal(opens,1);
 release.reject(Object.assign(Error('no sample art'),{missing:true}));
});
test('an Oddballz start that fails opens the failure window with the reason; a server without the art is no failure',async()=>{
 const status=async()=>({ok:true,json:async()=>({format:'oddballz-status-v1',milestone:6,milestones:12,name:'Hatching and hands'})});
 const error=console.error;console.error=()=>{};
 try{
  for(const [reason,expected] of [[Error('not the file its manifest names'),'oddballz.playpenError not the file its manifest names'],[Object.assign(Error('none'),{missing:true}),null]]){
   const f=fixture(),p=pageFrame(),{frame}=p;f.doc.querySelectorAll=()=>[];
   const page=await mountOddballzPage(f.doc,{...f.options,frame,t:key=>key,indexedDB:memoryOrigin().indexedDB,fetch:status,open:async()=>{throw reason;}});
   await page.start();
   assert.deepEqual([page.snapshot().phase,frame.start.hidden,frame.progress.hidden,frame.overlay.style.display,f.canvas.hidden],['failed',true,true,'none',true]);
   assert.deepEqual(p.failures,expected?[[reason,expected]]:[]);
   assert.equal(f.note.textContent,expected?'oddballz.playpenError':'oddballz.artMissing');
  }
 }finally{console.error=error;}
});

test('hatching playpen without IndexedDB marks the saved-progress warning and keeps drawing without console errors',async()=>{
 const f=fixture(),errors=[],log=console.error,lookup=f.doc.getElementById,game={dataset:{}};console.error=e=>errors.push(e);
 f.doc.getElementById=id=>id==='oddballz-window'?game:lookup(id);
 try{
  await mountOddballzPlaypen(f.doc,{...f.options,t:key=>key,openStorage:options=>openOddballzStorage({...options,indexedDB:null})});
 }finally{console.error=log;}
 assert.equal(game.dataset.storageNotice,'oddballz.profilesUnavailable');
 assert.equal(f.canvas.hidden,false);assert.ok(f.publications.length>0);assert.equal(errors.length,0);
});

const magnetWaves=[[67,'MA_CRAK1'],[68,'MA_FDOT1'],[69,'MA_FDOT2'],[70,'MA_HIT3'],[71,'MA_NUET1'],[72,'MA_ON1'],
 [73,'MA_PICK1'],[74,'MA_STUK1'],[84,'MUTATE17'],[85,'MUTATE18','base'],[86,'MUTATE3'],[89,'MUTATE7'],[87,'MUTATE5']];
function mountSoundFixture({iris=false,shelfTab=false,rotateTray=false,fire=false,slime=false,ball=false,magnet=false,popBox=false,popBoxStop=false,roboPogo=false,dropper=false,spray=false}={}){
 const f=fixture(),read=[],files=f.bundle.manifest.files;
 const bytes=Uint8Array.from([82,73,70,70,38,0,0,0,87,65,86,69,102,109,116,32,16,0,0,0,1,0,1,0,34,86,0,0,34,86,0,0,1,0,8,0,100,97,116,97,2,0,0,0,128,129]);
 const names=Array.from({length:roboPogo?149:dropper?124:slime?115:fire?100:popBoxStop?97:magnet?90:popBox?58:47},(_,i)=>'N'+i);
 function add(key,raw,module,type,name,path){
  const resource={size:raw.length,sha256:createHash('sha256').update(raw).digest('hex')};
  f.data[key]=raw;files[key]={...resource,resource,source:{module,type,name,path}};
 }
 const cues=[[38,'EC_CLOS1'],[43,'EC_OPEN1'],[46,'EC_SUCK1']];
 if(dropper)cues.push([13,'CAMOFLG1','retail'],[24,'DY_DROP2','retail'],[25,'DY_PICK1','retail'],[26,'DY_PUT1','retail'],
  [36,'EC_BUTA1','base'],[97,'POP2','base'],[123,'SS_BUTA1','base']);
 if(rotateTray)cues.push([44,'EC_ROTA1']);
 if(spray)cues.push([49,'FE_SPRA1','retail'],[47,'EXPLODE1','base']);
 if(shelfTab)cues.push([41,'EC_MAX1'],[42,'EC_MIN1']);
 if(iris)cues.push([40,'EC_IRSO1'],[39,'EC_IRSC1']);
 if(fire)cues.push([98,'PULL1'],[99,'PUT2']);
 if(ball)cues.push(...['BB_FDIN1','BB_FDOT1','BB_HIT1','BB_MOVE2','BB_ROLL4','BB_THUD2'].map((stem,id)=>[id,stem,'retail']));
 if(magnet)cues.push(...magnetWaves.map(([id,stem,edition='retail'])=>[id,stem,edition]));
 if(roboPogo)for(const [i,name] of ['WU_HOP1','WU_HOP2','WU_OFF1','WU_ON1','WU_POKE1','WU_SOFT2','WU_WIND1'].entries())
  cues.push([142+i,name,'retail']);
 if(popBox){
  cues.push([56,'JB_POP1','retail'],[57,'JB_RSET1','retail']);
  if(popBoxStop)cues.push([96,'POP1','retail']);
  for(let n=1;n<=4;n++){
   const key='songs/JB_TUNE'+n+'.WAV',raw=bytes.slice();raw[45]=n;
   files[key]={source:{archive:'ODDBALLZ.Z',path:key}};f.data[key]=raw;
  }
 }
 if(slime)cues.push([111,'SF_PICK1','retail'],[112,'SF_PICK2','retail'],[113,'SF_PUT1','retail'],[114,'SF_PUT2','retail']);
 for(const [id,stem,edition='base'] of cues){
  names[id]=stem+'.WAV';const raw=bytes.slice();raw[45]=id;add('sounds/'+stem,raw,'sounds/'+edition,'WAV',stem,'sounds/'+stem+'.wav');
 }
 const table=new TextEncoder().encode('Sounds root path=Sounds\n'+names.join('\n')+'\n\n');
 add('common/default_sounds',table,'common/base','TXT','ODDSND','text/ODDSND.txt');
 f.bundle.file=async key=>{read.push(key);return f.data[key];};
 return{...f,read,add};
}

test('Flavorizer sounds share the original Cat recordings and load each WAV once',async()=>{
 const {loadOddballzShelfWaves}=await import('../../web/oddballz/shelf-sound.js');
 const f=mountSoundFixture({dropper:true}),waves=await loadOddballzShelfWaves(f.bundle);
 for(const [i,stem] of [[24,'DY_DROP2'],[25,'DY_PICK1'],[26,'DY_PUT1'],[36,'EC_BUTA1'],[97,'POP2'],[123,'SS_BUTA1']]){
  assert.equal(waves.bytes.get(stem+'.WAV')[45],i);
  assert.equal(f.read.filter(key=>key==='sounds/'+stem).length,1);
 }
 assert.equal(waves.bytes.get('DY_DROP2.WAV'),waves.catDrop);
 assert.equal(waves.bytes.get('POP2.WAV'),waves.sharedCatWaves.get('POP2'));
});

test('Robo Pogo loads all seven retail Wave slots and rejects a partial sound group',async()=>{
 const {loadOddballzShelfWaves}=await import('../../web/oddballz/shelf-sound.js');
 const f=mountSoundFixture({roboPogo:true}),waves=await loadOddballzShelfWaves(f.bundle);
 for(const [i,stem] of ['WU_HOP1','WU_HOP2','WU_OFF1','WU_ON1','WU_POKE1','WU_SOFT2','WU_WIND1'].entries())
  assert.equal(waves.bytes.get(stem+'.WAV')[45],142+i);
 assert.equal(waves.sharedCatWaves.get('WU_POKE1'),waves.bytes.get('WU_POKE1.WAV'));
 delete f.bundle.manifest.files['sounds/WU_WIND1'];
 await assert.rejects(loadOddballzShelfWaves(f.bundle));
});

async function checkPopBoxStopCue(f,wave){
 const {loadOddballzShelfWaves,createOddballzShelfSound}=await import('../../web/oddballz/shelf-sound.js');
 const {createOddballzSoundOwner}=await import('../../web/oddballz/sound-queue.js');
 const {createOddballzSprite}=await import('../../web/oddballz/egg.js');
 const {tickOddballzPopBox}=await import('../../web/oddballz/pop-box.js');
 const resources=await loadOddballzShelfWaves(f.bundle),heard=[],events=[];
 const random={next:()=>0},output={running:true,playWave(bytes){if(bytes)heard.push(bytes.slice());return 1;}};
 let clock=500;
 const playback=createOddballzShelfSound(resources,output,random,()=>clock);
 const shell=playback.bindShell({active:true,popBoxSongLength:0});
 const cat=createOddballzSprite(8),box=createOddballzSprite(20);
 box.sound=createOddballzSoundOwner(playback.soundContext.shared,{...playback.soundContext,random});
 box.sound.setup(resources.table,'');
 box.holder=box.was.holder=cat;box.field7fc7=1;box.field7fc9=100;
 tickOddballzPopBox(box,{cat,shell,stage:{width:640,height:480},random,event:id=>events.push(id)});
 assert.deepEqual([box.field7fc7,box.field7fc9,events],[0,0,[118]]);
 assert.equal(heard.length,1);
 assert.deepEqual(heard[0],wave);
 assert.equal(f.read.filter(key=>key==='sounds/POP1').length,1);
 assert.equal(resources.bytes.get('POP1.WAV'),resources.sharedCatWaves.get('POP1'));
 // With a different owner's table the same numeric slot still follows its own filename.
 const otherTable=new TextDecoder().decode(resources.table).replace(/^POP1\.WAV(?=\r?$)/mi,'JB_RSET1.WAV');
 const other=createOddballzSoundOwner(playback.soundContext.shared,{...playback.soundContext,random});
 other.setup(new TextEncoder().encode(otherTable),'');
 assert.equal(other.table.names[96],'JB_RSET1.WAV');
 clock+=5000;
 box.sound=other;box.field7fc7=1;box.field7fc9=100;
 tickOddballzPopBox(box,{cat,shell,stage:{width:640,height:480},random,event:id=>events.push(id)});
 assert.deepEqual(events,[118,118]);assert.equal(heard.length,2);
 assert.deepEqual(heard[1],f.data['sounds/JB_RSET1']);
}

test('authored Pop Box stop cue plays the waveform selected by its own sound table',async()=>{
 const f=mountSoundFixture({popBox:true,popBoxStop:true}),wave=f.data['sounds/POP1'];
 assert.deepEqual([...wave.subarray(44)],[128,96]);
 assert.deepEqual([...f.data['sounds/JB_RSET1'].subarray(44)],[128,57]);
 await checkPopBoxStopCue(f,wave);
});

test('Pop Box stop cue plays the retail POP1 through its own ODDSND table',{
 skip:!existsSync(new URL('../../resources/oddballz/sounds/retail/sounds/POP1.wav',import.meta.url)) ||
      !existsSync(new URL('../../resources/oddballz/common/base/text/ODDSND.txt',import.meta.url))
},async()=>{
 const f=mountSoundFixture({popBox:true});
 const stock=path=>new Uint8Array(readFileSync(new URL('../../resources/oddballz/'+path,import.meta.url)));
 const wave=stock('sounds/retail/sounds/POP1.wav');
 f.add('sounds/POP1',wave,'sounds/retail','WAV','POP1','sounds/POP1.wav');
 f.add('common/default_sounds',stock('common/base/text/ODDSND.txt'),'common/base','TXT','ODDSND','text/ODDSND.txt');
 await checkPopBoxStopCue(f,wave);
});

test('Pop Box plays installed and imported Songs by their exact filename through the shared Wave device',async()=>{
 const {loadOddballzShelfWaves,createOddballzShelfSound}=await import('../../web/oddballz/shelf-sound.js');
 const f=mountSoundFixture({popBox:true}),r=await loadOddballzShelfWaves(f.bundle);
 const names=Array.from({length:4},(_,i)=>'\\songs\\JB_TUNE'+(i+1)+'.WAV');
 assert.deepEqual([...r.popBoxSongs.keys()],names);
 assert.deepEqual([r.bytes.get('JB_POP1.WAV')[45],r.bytes.get('JB_RSET1.WAV')[45]],[56,57]);
 const heard=[],output={running:true,playWave(bytes,flags){if(bytes)heard.push([bytes[45],flags]);return 1;}};
 const sound=createOddballzShelfSound(r,output,{next:()=>0},()=>100);
 const {createOddballzSoundOwner}=await import('../../web/oddballz/sound-queue.js');
 const owner=createOddballzSoundOwner(sound.soundContext.shared,{...sound.soundContext,random:{next:()=>0}});
 owner.setup(r.table,'');const shell=sound.bindShell({active:true});
 const imported=r.popBoxSongs.get(names[3]).slice();imported[45]=99;
 sound.registerPopBoxTune('\\songs\\My favorite custom tune.wav',imported);
 for(const filename of [names[3],'\\songs\\My favorite custom tune.wav'])
  owner.admit({id:0,loop:1000,pan:0,pitch:100,volume:100,filename,filenameFlag:92},shell);
 sound.previewPopBoxTune(names[0]);assert.deepEqual(heard,[[4,7],[99,7],[1,7]]);
 output.running=false;assert.equal(sound.previewPopBoxTune(names[2]),4);assert.equal(heard.length,3);
 delete f.bundle.manifest.files['songs/JB_TUNE2.WAV'];
 await assert.rejects(()=>loadOddballzShelfWaves(f.bundle),/installed Pop Box song/);
 const old=await loadOddballzShelfWaves(mountSoundFixture().bundle);assert.equal(old.popBoxSongs,undefined);
});

test('the four installed Pop Box tunes load together and keep their original playback order',async()=>{
 const {loadOddballzShelfWaves}=await import('../../web/oddballz/shelf-sound.js');
 const f=mountSoundFixture({popBox:true}),read=f.bundle.file;
 const tracks=Array.from({length:4},(_,i)=>'songs/JB_TUNE'+(i+1)+'.WAV');
 const held=new Map(),order=[];
 let batchStarted;
 const nextBatch=()=>new Promise(resolve=>{batchStarted=resolve;});
 let fail=false;
 f.bundle.file=async key=>{
  if(!tracks.includes(key))return read(key);
  order.push(key);
  await new Promise(resolve=>{held.set(key,resolve);batchStarted();});
  if(fail&&key!==tracks[0])throw Error('unreadable '+key);
  return read(key);
 };
 async function releaseBatch(started){
  await started;
  assert.deepEqual([...held.keys()],tracks);
  for(const key of [...tracks].reverse())held.get(key)();
  held.clear();
 }
 const started=nextBatch(),first=loadOddballzShelfWaves(f.bundle);
 await releaseBatch(started);
 const songs=(await first).popBoxSongs;
 assert.deepEqual([...songs.values()].map(wav=>wav[45]),[1,2,3,4]);
 assert.deepEqual(order,tracks);
 fail=true;
 const retryStarted=nextBatch();
 let firstError;
 const bad=loadOddballzShelfWaves(f.bundle).catch(error=>{firstError=error;});
 await retryStarted;
 // The third tune fails first while the fourth transfer remains outstanding.
 held.get(tracks[2])();held.get(tracks[1])();held.get(tracks[0])();
 try{
  await new Promise(resolve=>setImmediate(resolve));
  assert.match(firstError?.message??'',/unreadable songs\/JB_TUNE2/);
 }finally{held.get(tracks[3])();await bad;}
});

test('BigMetalBall resolves every recorded Wave from the original retail module',async()=>{
 const {loadOddballzShelfWaves}=await import('../../web/oddballz/shelf-sound.js');
 const f=mountSoundFixture({ball:true}),{bytes}=await loadOddballzShelfWaves(f.bundle);
 for(const [id,stem] of ['BB_FDIN1','BB_FDOT1','BB_HIT1','BB_MOVE2','BB_ROLL4','BB_THUD2'].entries())
  assert.equal(bytes.get(stem+'.WAV')[45],id);
 f.bundle.manifest.files['sounds/BB_ROLL4'].source.module='sounds/base';
 await assert.rejects(()=>loadOddballzShelfWaves(f.bundle),/source/);
});

test('individually available Shelf sounds share a startup read group',async()=>{
 const {loadOddballzShelfWaves}=await import('../../web/oddballz/shelf-sound.js');
 const f=mountSoundFixture({dropper:true,spray:true}),read=f.bundle.file;
 const stems=['EC_BUTA1','SS_BUTA1','FE_SPRA1','EXPLODE1'];
 const keys=stems.map(stem=>'sounds/'+stem);
 let active=0,peak=0;
 f.bundle.file=async key=>{
  if(!keys.includes(key))return read(key);
  active++;peak=Math.max(peak,active);
  try{await new Promise(resolve=>setImmediate(resolve));return await read(key);}finally{active--;}
 };
 const resources=await loadOddballzShelfWaves(f.bundle);
 assert.equal(peak,4);
 assert.deepEqual([...resources.bytes.keys()].filter(name=>stems.includes(name.slice(0,-4))),stems.map(stem=>stem+'.WAV'));
 assert.deepEqual(f.read.filter(key=>keys.includes(key)),keys);
 assert.ok(!resources.bytes.has('SS_BUTB1.WAV'));
});

test('Shelf toy WAV reads overlap in groups of four and keep native sound order',async()=>{
 const {loadOddballzShelfWaves}=await import('../../web/oddballz/shelf-sound.js');
 const f=mountSoundFixture({magnet:true}),read=f.bundle.file;
 const keys=magnetWaves.map(([,stem])=>'sounds/'+stem);
 let inFlight=0,peak=0;
 f.bundle.file=async key=>{
  if(!keys.includes(key))return read(key);
  inFlight++;peak=Math.max(peak,inFlight);
  try{await new Promise(resolve=>setImmediate(resolve));return await read(key);}
  finally{inFlight--;}
 };
 const resources=await loadOddballzShelfWaves(f.bundle);
 assert.equal(peak,4);
 assert.deepEqual([...resources.bytes.keys()].slice(-keys.length),magnetWaves.map(([,stem])=>stem+'.WAV'));
 f.read.length=0;
 for(const index of [1,2])f.data[keys[index]][45]^=1;
 await assert.rejects(loadOddballzShelfWaves(f.bundle),/sounds\/MA_FDOT1/);
 assert.deepEqual(f.read.filter(key=>keys.includes(key)),keys.slice(0,4));
});

test('a damaged Magnet cue is reported while a later transfer is pending',async()=>{
 const {loadOddballzShelfWaves}=await import('../../web/oddballz/shelf-sound.js');
 const fixture=mountSoundFixture({magnet:true}),read=fixture.bundle.file;
 let started,release;
 const waiting=new Promise(resolve=>{started=resolve;});
 const gate=new Promise(resolve=>{release=resolve;});
 fixture.bundle.file=async key=>{
  if(key==='sounds/MA_HIT3'){started();await gate;}
  return read(key);
 };
 delete fixture.bundle.manifest.files['sounds/MA_CRAK1'];
 let error;
 const loading=loadOddballzShelfWaves(fixture.bundle).catch(reason=>{error=reason;});
 try{
  await waiting;
  await new Promise(resolve=>setImmediate(resolve));
  assert.match(error?.message??'',/no resource sounds\/MA_CRAK1/);
 }finally{release();await loading;}
});

test('Magnet resolves its eight sounds and five size-change cues once across the native Wave modules',async()=>{
 const {loadOddballzShelfWaves}=await import('../../web/oddballz/shelf-sound.js');
 const f=mountSoundFixture({magnet:true}),resources=await loadOddballzShelfWaves(f.bundle);
 for(const [id,stem] of magnetWaves){
  const wave=resources.bytes.get(stem+'.WAV');assert.equal(wave[45],id);
  assert.equal(f.read.filter(key=>key==='sounds/'+stem).length,1);
  if(id>=84)assert.equal(resources.sharedCatWaves.get(stem),wave);
 }
 f.bundle.manifest.files['sounds/MUTATE18'].source.module='sounds/retail';
 await assert.rejects(()=>loadOddballzShelfWaves(f.bundle),/source/);
 delete f.bundle.manifest.files['sounds/MA_PICK1'];
 await assert.rejects(()=>loadOddballzShelfWaves(f.bundle),/no resource sounds\/MA_PICK1/);
 const old=mountSoundFixture({ball:true});
 const previous=await loadOddballzShelfWaves(old.bundle);
 assert.equal(previous.bytes.has('MA_ON1.WAV'),false);assert.equal(previous.bytes.get('BB_ROLL4.WAV')[45],4);
});

test('Slime Food resolves all four retail Wave resources when its sound group is present',async()=>{
 const {loadOddballzShelfWaves}=await import('../../web/oddballz/shelf-sound.js');
 const f=mountSoundFixture({slime:true}),{bytes}=await loadOddballzShelfWaves(f.bundle);
 assert.deepEqual(['SF_PICK1','SF_PICK2','SF_PUT1','SF_PUT2'].map(name=>bytes.get(name+'.WAV')[45]),[111,112,113,114]);
 f.bundle.manifest.files['sounds/SF_PUT1'].source.module='sounds/base';
 await assert.rejects(()=>loadOddballzShelfWaves(f.bundle),/source/);
 delete f.bundle.manifest.files['sounds/SF_PUT1'];
 await assert.rejects(()=>loadOddballzShelfWaves(f.bundle),/no resource sounds\/SF_PUT1/);
});

test('retail Fire resolves its shelf removal and return cues through the original base sound slots',async()=>{
 const {loadOddballzShelfWaves}=await import('../../web/oddballz/shelf-sound.js');
 const f=mountSoundFixture({fire:true}),{bytes}=await loadOddballzShelfWaves(f.bundle);
 assert.equal(bytes.get('PULL1.WAV')[45],98);assert.equal(bytes.get('PUT2.WAV')[45],99);
 f.bundle.manifest.files['sounds/PUT2'].source.module='sounds/retail';
 await assert.rejects(()=>loadOddballzShelfWaves(f.bundle),/source/);
});

test('optional Cat drop Wave loads only from its authored retail row and earlier camouflage catalogs still open',async()=>{
 const {loadOddballzShelfWaves}=await import('../../web/oddballz/shelf-sound.js');
 const f=mountSoundFixture(),camouflage=Uint8Array.of(13),drop=Uint8Array.of(24);
 f.add('sounds/CAMOFLG1',camouflage,'sounds/retail','WAV','CAMOFLG1','sounds/CAMOFLG1.wav');
 const old=await loadOddballzShelfWaves(f.bundle);
 assert.deepEqual(old.catCamouflage,camouflage);assert.equal(old.catDrop,undefined);
 assert.ok(!f.read.includes('sounds/DY_DROP2'));
 f.add('sounds/DY_DROP2',drop,'sounds/retail','WAV','DY_DROP2','sounds/DY_DROP2.wav');
 assert.deepEqual((await loadOddballzShelfWaves(f.bundle)).catDrop,drop);
 f.bundle.manifest.files['sounds/DY_DROP2'].source.module='sounds/base';
 await assert.rejects(()=>loadOddballzShelfWaves(f.bundle),/source/);
});

test('Cat walk and swat Wave resources authenticate shared and egg-local source modules',async()=>{
 const {loadOddballzShelfWaves}=await import('../../web/oddballz/shelf-sound.js'),f=mountSoundFixture();
 f.bundle.manifest.eggs=[{code:'HK',sourceModule:'EGGZ/HONKER/HONKER.ODD'},{code:'WA',sourceModule:'EGGZ/WALRET/WALRET.ODD'},{code:'LP',sourceModule:'EGGZ/LIPS/LIPS.ODD'}];
 for(const [key,module,stem] of [['sounds/THUD1','sounds/base','THUD1'],['cat-waves/WA/COW','eggs/WALRET/odd','COW'],
  ['cat-waves/HK/COW','eggs/HONKER/odd','COW'],['cat-waves/HK/HK_EGOT1','eggs/HONKER/odd','HK_EGOT1'],
  ['cat-waves/HK/HK_EGOT2','eggs/HONKER/odd','HK_EGOT2'],['cat-waves/LP/TURKEY1','eggs/LIPS/odd','TURKEY1'],
  ['cat-waves/WA/WA_SING1','eggs/WALRET/odd','WA_SING1'],['cat-waves/LP/LP_SNG16','eggs/LIPS/odd','LP_SNG16']]){
  f.add(key,Uint8Array.of(stem.length),module,'WAV',stem,'sounds/'+stem+'.wav');
 }
 let moduleReads=0;
 for(const egg of f.bundle.manifest.eggs){
  const source=egg.sourceModule;
  Object.defineProperty(egg,'sourceModule',{get(){moduleReads++;return source;}});
 }
 const waves=await loadOddballzShelfWaves(f.bundle);
 assert.equal(moduleReads,3,'resolve each egg once across Wave batches');
 assert.equal(waves.sharedCatWaves.get('THUD1')[0],5);assert.equal(waves.eggWaves.get('WA').get('COW')[0],3);
 assert.equal(waves.eggWaves.get('LP').get('TURKEY1')[0],7);
 assert.equal(waves.eggWaves.get('LP').get('LP_SNG16')[0],8);
 assert.equal(waves.eggWaves.get('WA').get('WA_SING1')[0],8);
 assert.equal(waves.eggWaves.get('HK').get('COW')[0],3);
 assert.deepEqual([...waves.eggWaves.get('HK').keys()],['COW','HK_EGOT1','HK_EGOT2']);
 const hatchCues=[['QP','QUADRPUS','QP_EGOT1'],['AN','ZOTT','AN_EGOT2'],['WA','WALRET','WA_EGOT1'],
  ['DI','DYNAROO','DI_EGOT2'],['AE','MODVARK','AE_EGOT1'],['LP','LIPS','LP_EGOT2']];
 for(const [code,folder,stem] of hatchCues){
  if(!f.bundle.manifest.eggs.some(egg=>egg.code===code))f.bundle.manifest.eggs.push({code,sourceModule:'EGGZ/'+folder+'/'+folder+'.ODD'});
  f.add('cat-waves/'+code+'/'+stem,Uint8Array.of(code.charCodeAt(0)),'eggs/'+folder+'/odd','WAV',stem,'sounds/'+stem+'.wav');
 }
 const all=await loadOddballzShelfWaves(f.bundle);
 for(const [code,,stem] of hatchCues){
  assert.equal(all.eggWaves.get(code).get(stem)[0],code.charCodeAt(0));
 }
 f.bundle.manifest.files['cat-waves/HK/COW'].source.module='eggs/WALRET/odd';
 await assert.rejects(()=>loadOddballzShelfWaves(f.bundle),/source/);
});

test('transform names select the active egg, inherit its parent and resolve its texture before common libraries',async()=>{
 const {loadOddballzTransformations}=await import('../../web/oddballz/bundle.js'),f=mountSoundFixture(),encode=s=>new TextEncoder().encode(s);
 const rows=f.bundle.manifest.files,eggs=[['WA','WALRET'],['LP','LIPS']];
 f.bundle.manifest.eggs=eggs.map(([code,folder])=>({code,sourceModule:'EGGZ/'+folder+'/'+folder+'.ODD'}));
 f.bundle.manifest.hatchable=eggs.map(([code])=>({code}));
 const master=encode('[Clumsiness]\n33\n'),warm=new Uint8Array(8192),raw=new Uint8Array(10),picture={size:raw.length,sha256:createHash('sha256').update(raw).digest('hex')};
 assert.equal(await loadOddballzTransformations(f.bundle,{master}),null);
 for(let block=576;block<=579;block++){
  const words=[];
  for(let i=0;i<16;i++){
   const id=(block-1)*16+i,stem=({9200:'TURKEY',9201:'PIG',9227:'COW',9249:'DOG',9250:'DOG2'})[id]??('F'+id);
   const name=encode('\\ptzfiles\\odd\\'+stem+'.lnz');words.push(name.length,...name);
  }
  f.add('transforms/names/'+block,Uint8Array.from(words),'program',6,block,'strings.json');
 }
 for(const [scope,module,name,parent,extra] of [['WA/odd','eggs/WALRET/odd','DOG','MASTER','[Swat Type]\n1\n'],
  ['WA/odx','eggs/WALRET/odx','DOG2','DOG','[Texture List]\n\\art\\textures\\HAIR10.bmp 1\n'],
  ['LP/odd','eggs/LIPS/odd','TURKEY','MASTER',''],['retail','common/retail','PIG','MASTER','']]){
  f.add('transforms/'+scope+'/'+name,encode('[Default Linez File]\n\\ptzfiles\\odd\\'+parent+'.lnz\n\n'+extra),module,'LNZ',name,'lnz/'+name+'.lnz');
 }
 const texture='transforms/textures/WA/odd/HAIR10';
 f.data[texture]=raw;
 rows[texture]={picture,source:{module:'eggs/WALRET/odd',type:'BMP',name:'HAIR10',path:'bitmaps/HAIR10.jxl'}};
 const resolve=await loadOddballzTransformations(f.bundle,{master,texturePixels:new Map([[picture.sha256,warm]])});
 assert.equal(resolve('WA',9200),null);assert.equal(resolve('LP',9250),null);assert.equal(resolve('WA',9227),null);
 assert.ok(resolve('LP',9200).model.valid);assert.ok(resolve('WA',9201).model.valid);
 const dog=resolve('WA',9250);
 assert.equal(dog.model.clumsiness,33);assert.equal(dog.model.swatType,1);assert.equal(dog.textures(0),warm);assert.equal(dog.textures(1),null);
 assert.equal(f.read.includes(texture),true);
 rows[texture].source.module='eggs/LIPS/odd';
 await assert.rejects(()=>loadOddballzTransformations(f.bundle,{master}),/source/);
});

test('food Wave catalog binds the four native Grub paths and rejects incomplete or substituted retail resources',async()=>{
 const {loadOddballzShelfWaves}=await import('../../web/oddballz/shelf-sound.js');
 for(const variant of ['complete','missing','source']){
  const f=mountSoundFixture();
  for(const [n,edition] of [[1,'retail'],[3,'base'],[4,'retail'],[5,'base']]){
   if(variant==='missing'&&n===4)continue;
   const stem='GR_FEAR'+n;
   f.add('sounds/'+stem,Uint8Array.of(n),'sounds/'+(variant==='source'&&n===1?'base':edition),'WAV',stem,'sounds/'+stem+'.wav');
  }
  if(variant==='complete'){
   const {bytes}=await loadOddballzShelfWaves(f.bundle);
   assert.equal(bytes.size,7);assert.deepEqual([1,3,4,5].map(n=>bytes.get('GR\\GR_FEAR'+n+'.WAV')[0]),[1,3,4,5]);
  }else await assert.rejects(()=>loadOddballzShelfWaves(f.bundle),variant==='missing'?/no resource.*GR_FEAR4/:/source.*GR_FEAR1/);
 }
});

test('Shelf cover opens and closes through its original ODDSND slots; early modern bundles keep the three funnel cues',async()=>{
 const {loadOddballzShelfWaves,createOddballzShelfSound}=await import('../../web/oddballz/shelf-sound.js');
 const old=mountSoundFixture();old.bundle.manifest.stageContents=1;
 const earlier=await loadOddballzShelfWaves(old.bundle);assert.equal(earlier.bytes.size,3);
 const f=mountSoundFixture({iris:true}),resources=await loadOddballzShelfWaves(f.bundle),heard=[];
 const sound=createOddballzShelfSound(resources,{running:true,playWave(bytes,flags){heard.push([bytes[45],flags]);return 1;}},
  {next:()=>assert.fail('iris admission consumed RNG')},()=>500);
 sound.irisOpen();sound.irisClose();
 assert.deepEqual(heard,[[40,7],[39,7]]);
});

test('Play Sound Effects is no choice of the port: the Shell word +432 stays set whatever profile row 43 kept, and General Options has no such box',{
 skip:!existsSync(new URL('../../resources/oddballz/sounds/base/sounds/EC_MIN1.wav',import.meta.url))
},async()=>{
 const {loadOddballzShelfWaves,createOddballzShelfSound}=await import('../../web/oddballz/shelf-sound.js');
 const fixture=mountSoundFixture({shelfTab:true}),heard=[];
 const original=readFileSync(new URL('../../resources/oddballz/sounds/base/sounds/EC_MIN1.wav',import.meta.url));
 fixture.add('sounds/EC_MIN1',original,'sounds/base','WAV','EC_MIN1','sounds/EC_MIN1.wav');
 const resources=await loadOddballzShelfWaves(fixture.bundle);
 const {indexedDB}=memoryOrigin(),store=await openOddballzStorage({indexedDB});
 async function room(){
  const scene=await loadOddballzPlaypen(fixture.bundle);
  scene.creatureProfiles=await store.readCreatureProfiles();
  scene.createShelfSound=random=>createOddballzShelfSound(resources,{running:true,
   playWave(bytes,flags){heard.push([Buffer.from(bytes),flags]);return 1;}},random,()=>500);
  const {world}=createOddballzPlaypen(scene,{width:400,height:300});
  // General Options asks for no sound box, and Sound Options has none either (oddballz-sound-options.test.mjs).
  const asked=[];bindOddballzGeneralOptions({getElementById:id=>{asked.push(id);return id==='odd-general-dialog'?{querySelector:()=>new EventTarget()}:new EventTarget();}},world);
  assert.deepEqual(asked.filter(id=>id.includes('sound')),[]);
  return {world,cue:()=>world.shelfSound.setShelfMinimized(true)};
 }
 const first=await room();assert.equal(first.world.shell.field432,1);first.cue();
 assert.deepEqual(heard,[[original,7]]);
 // The word is still the program's gate (1018:1580): cleared, no sound starts. Nothing in the port clears it now.
 first.world.shell.field432=0;first.cue();assert.equal(heard.length,1);
 // A row an earlier build kept as "off" is not read by a new playpen: the page turned that choice into Sound
 // Options' Mute (retireOddballzSoundEffectsChoice: oddballz-sound-options.test.mjs), and the game starts its sounds.
 await store.writeToyOptions(new Map([[43,0]]));
 const reopened=await room();assert.equal(reopened.world.shell.field432,1);
 reopened.cue();assert.deepEqual(heard,[[original,7],[original,7]]);store.close();
});

test('Walret paw sounds are admitted from the base Wave library for modern bundles',async()=>{
 const {loadOddballzShelfWaves}=await import('../../web/oddballz/shelf-sound.js'),f=mountSoundFixture();
 const older=await loadOddballzShelfWaves(f.bundle);assert.equal(older.sharedCatWaves.has('PAW1'),false);
 const names=['PAW1','PAW2'];
 for(const [i,stem] of names.entries()){
  const pcm=f.data['sounds/EC_CLOS1'].slice();pcm[45]=91+i;
  f.add('sounds/'+stem,pcm,'sounds/base','WAV',stem,'sounds/'+stem+'.wav');
 }
 const loaded=await loadOddballzShelfWaves(f.bundle);
 for(const stem of names)assert.deepEqual(loaded.sharedCatWaves.get(stem),f.data['sounds/'+stem]);
 f.bundle.manifest.files['sounds/PAW1'].source.module='sounds/retail';
 await assert.rejects(loadOddballzShelfWaves(f.bundle),/source/);
});

test('Shelf tab plays the original minimize and restore sounds when its pair is available',async()=>{
 const {loadOddballzShelfWaves,createOddballzShelfSound}=await import('../../web/oddballz/shelf-sound.js');
 const heard=[],output={running:true,playWave(bytes,flags){heard.push([bytes[45],flags]);return 1;}};
 for(const shelfTab of [false,true]){
  const f=mountSoundFixture({shelfTab});
  const sound=createOddballzShelfSound(await loadOddballzShelfWaves(f.bundle),output,{next:()=>0},()=>500);
  sound.setShelfMinimized(true);sound.setShelfMinimized(false);
  assert.deepEqual(heard,shelfTab?[[42,7],[41,7]]:[]);
  if(shelfTab){
   delete f.bundle.manifest.files['sounds/EC_MAX1'];
   await assert.rejects(()=>loadOddballzShelfWaves(f.bundle),/EC_MAX1/);
  }
 }
});

test('turning the egg tray plays slot 44 when the bundle carries the original Wave',async()=>{
 const {loadOddballzShelfWaves,createOddballzShelfSound}=await import('../../web/oddballz/shelf-sound.js');
 for(const rotateTray of [false,true]){
  const f=mountSoundFixture({rotateTray}),heard=[];
  const sound=createOddballzShelfSound(await loadOddballzShelfWaves(f.bundle),
   {running:true,playWave(bytes,flags){heard.push([bytes[45],flags]);return 1;}},{next:()=>0},()=>500);
  sound.turnEggTray();
  assert.deepEqual(heard,rotateTray?[[44,7]]:[]);
  if(rotateTray){
   f.bundle.manifest.files['sounds/EC_ROTA1'].source.module='sounds/retail';
   await assert.rejects(()=>loadOddballzShelfWaves(f.bundle),/source.*EC_ROTA1/);
  }
 }
});

test('declared Shelf iris sound resources require the authored pair, correct module and matching ODDSND slots',async()=>{
 const {loadOddballzShelfWaves}=await import('../../web/oddballz/shelf-sound.js');
 for(const [damage,expected] of [['EC_IRSO1',/no resource.*EC_IRSO1/],['EC_IRSC1',/no resource.*EC_IRSC1/],
  ['module',/source.*EC_IRSO1/],['slot',/sound name at 39/]]){
  const f=mountSoundFixture({iris:true}),files=f.bundle.manifest.files;
  if(damage==='module')files['sounds/EC_IRSO1'].source.module='sounds/retail';
  else if(damage==='slot'){
   const key='common/default_sounds';
   const table=new TextDecoder().decode(f.data[key]).replace('EC_IRSC1.WAV','EC_IRSO1.WAV');
   f.add(key,new TextEncoder().encode(table),'common/base','TXT','ODDSND','text/ODDSND.txt');
  }else delete files['sounds/'+damage];
  await assert.rejects(()=>loadOddballzShelfWaves(f.bundle),expected);
 }
});

test('normal playpen mount loads the three named Shelf WAV resources and defers AudioContext until activation',async()=>{
 const f=mountSoundFixture(),events=[];
 f.options.win={AudioContext:class{constructor(){assert.fail('context at boot');}},addEventListener:type=>events.push(type)};
 await mountOddballzPlaypen(f.doc,f.options);assert.equal(f.canvas.hidden,false);
 assert.deepEqual(f.read.filter(key=>key.startsWith('sounds/')).sort(),['sounds/EC_CLOS1','sounds/EC_OPEN1','sounds/EC_SUCK1']);
 assert.ok(f.read.includes('common/default_sounds'));assert.ok(events.includes('pagehide'));
});

test('playpen mount reads the declared Brain packet once and detects a corrupted packet before startup',async()=>{
 for(const corrupt of [false,true]){
  const f=fixture(),raw=new Uint8Array(5276),sha256=createHash('sha256').update(raw).digest('hex');
  f.bundle.manifest.brain={file:'brain/defaults'};
  f.bundle.manifest.files['brain/defaults']={size:raw.length,sha256,file:sha256+'.bin',
   tables:{events:{offset:0,rows:198,stride:20},responses:{offset:3960,rows:179,stride:4},groups:{offset:4676,rows:25,stride:24}},
   source:{module:'program',install:'ODDBALLZ.WAD',path:'native/brain-defaults.bin',size:18176,sha256:'7'.repeat(64),segment:60,selector:0x11d8,offset:0x2d56,fileOffset:12630}};
  if(corrupt)raw[0]=1;
  const original=f.bundle.file;let reads=0;
  f.bundle.file=async key=>{if(key==='brain/defaults'){reads++;return raw;}return original(key);};
  const errors=[],log=console.error;console.error=e=>errors.push(e);
  try{await mountOddballzPlaypen(f.doc,f.options);}finally{console.error=log;}
  assert.equal(reads,1);assert.equal(f.canvas.hidden,corrupt);
  if(corrupt){assert.equal(f.callbacks.length,0);assert.match(errors[0].message,/brain packet/);}
  else assert.equal(errors.length,0);
 }
});

test('a partially supplied or misnamed Shelf sound catalog is rejected during mount',async()=>{
 for(const damage of ['missing','name','source']){
  const f=mountSoundFixture(),files=f.bundle.manifest.files;
  if(damage==='missing')delete files['sounds/EC_SUCK1'];
  if(damage==='name'){
   const raw=f.data['common/default_sounds'];raw[raw.indexOf(69)]=88;
   files['common/default_sounds'].resource.sha256=createHash('sha256').update(raw).digest('hex');
  }
  if(damage==='source')files['sounds/EC_OPEN1'].source.module='eggs/WA/odd';
  const errors=[],log=console.error;console.error=e=>errors.push(e);
  try{await mountOddballzPlaypen(f.doc,f.options);}finally{console.error=log;}
  assert.equal(f.canvas.hidden,true);assert.equal(errors.length,1);
  const expected={missing:/no resource sounds\/EC_SUCK1/,name:/Shelf sound name at 38/,source:/source is not sounds\/base\/sounds\/EC_OPEN1\.wav/};
  assert.match(errors[0].message,expected[damage]);assert.ok(f.read.includes('common/default_sounds'));
  assert.equal(f.callbacks.length,0);
 }
});

test('indexed playpen draws repaint a caller-owned surface while independent snapshots keep their pixels',async()=>{
 const f=fixture(),scene=await loadOddballzPlaypen(f.bundle),stage={width:375,height:300};
 const game=createOddballzPlaypen(scene,stage),out=createOddballzSurface(stage.width,stage.height);
 const first=game.draw().surface,saved=first.pixels.slice();
 out.pixels.fill(255);
 assert.ok(game.draw(out).surface===out);
 assert.deepEqual(out.pixels,saved);
 game.world.place.x+=17;
 game.draw(out);
 assert.ok(out.pixels.some((value,i)=>value!==saved[i]));
 assert.deepEqual(game.draw().surface.pixels,out.pixels);
 assert.deepEqual(first.pixels,saved);
 game.resize({width:400,height:300});
 assert.throws(()=>game.draw(out),/stage size/);
 const resized=createOddballzSurface(400,300);
 assert.ok(game.draw(resized).surface===resized);
 assert.deepEqual(game.draw().surface.pixels,resized.pixels);
});

test('a stopped playpen releases its audio context and ignores later activation gestures',async t=>{
 const f=mountSoundFixture(),gestures=new Map(),contexts=[];
 const win=Object.assign(new EventTarget(),{
  AudioContext:class{
   constructor(){this.state='running';this.destination={};contexts.push(this);}
   createBuffer(){} createBufferSource(){}
   async close(){this.state='closed';}
  }
 });
 win.addEventListener=(type,handler,capture)=>{
  if(capture===true&&['pointerdown','pointerup','keydown'].includes(type))gestures.set(type,handler);
  EventTarget.prototype.addEventListener.call(win,type,handler,capture);
 };
 win.removeEventListener=(type,handler,capture)=>{
  if(capture===true&&gestures.get(type)===handler)gestures.delete(type);
  EventTarget.prototype.removeEventListener.call(win,type,handler,capture);
 };
 t.mock.method(console,'error',()=>{});
 await mountOddballzPlaypen(f.doc,{...f.options,win});
 assert.equal(f.note.hidden,true);
 const activate=gestures.get('pointerup');
 activate({isTrusted:true,pointerType:'touch'});
 assert.equal(contexts.length,1);
 f.canvas.getContext=()=>{throw Error('stage drawing interrupted');};
 f.size.width+=40;f.observers[0]();
 assert.match(f.note.textContent,/stage drawing interrupted/);
 assert.equal(contexts[0].state,'closed');
 assert.equal(gestures.size,0);
 activate({isTrusted:true,pointerType:'touch'});
 assert.equal(contexts.length,1);
});

test('a playpen frame or resize failure is visible and stops subsequent updates and profile writes',async t=>{
 for(const source of ['frame','resize']){
  const f=fixture(),fault=Error('stage drawing interrupted'),logged=[];
  let closed=0,disconnected=0;
  const log=t.mock.method(console,'error',e=>logged.push(e));
  await mountOddballzPlaypen(f.doc,{...f.options,
   openStorage:async()=>({readCreatureProfiles:async()=>({}),close(){closed++;}}),
   ResizeObserver:class{constructor(callback){f.observers.push(callback);}observe(){}disconnect(){disconnected++;}}
  });
  assert.equal(f.note.hidden,true);
  f.callbacks.shift()(0);
  f.canvas.getContext=()=>{throw fault;};
  if(source==='frame'){
   const strip=await f.bundle.filmstrip('filmstrips/SHLF');
   strip.named('ShlfA').pixels[0]++;
   f.callbacks.shift()(30);
  }else{
   f.size.width+=40;f.observers[0]();
  }
  assert.equal(f.note.hidden,false);assert.match(f.note.textContent,/stage drawing interrupted/);
  assert.equal(f.canvas.hidden,true);
  for(const queued of f.callbacks.splice(0))queued(60);
  f.size.width+=40;f.observers[0]();
  assert.deepEqual([closed,disconnected,f.callbacks.length,logged.length],[1,1,0,1]);
  assert.equal(logged[0],fault);log.mock.restore();
 }
});

test('an idle stage updates its public tick without rewriting unchanged canvas attributes',async()=>{
 const f=fixture(),writes=[];
 f.canvas.dataset=new Proxy({},{
  set(data,key,value){writes.push([key,value]);return Reflect.set(data,key,value);}
 });
 await mountOddballzPlaypen(f.doc,f.options);
 const opening={...f.canvas.dataset};
 assert.equal(opening.stage,'375x300');assert.equal(opening.egg,'');
 f.callbacks.shift()(0);writes.length=0;
 f.callbacks.shift()(30);f.callbacks.shift()(60);
 assert.deepEqual(writes,[['updates','1'],['updates','2']]);
 assert.deepEqual({...f.canvas.dataset},{...opening,updates:'2'});
 f.size.width=400;f.observers[0]();
 assert.equal(f.canvas.dataset.stage,'400x300');
 assert.equal(f.canvas.dataset.updates,'2');
});
test('mounted playpen remaps a held touch when only the canvas display size changes',async()=>{
 const f=fixture(),events=new EventTarget(),canvas=f.canvas;
 canvas.addEventListener=events.addEventListener.bind(events);
 canvas.getBoundingClientRect=()=>({
  left:parseFloat(canvas.style.left),top:parseFloat(canvas.style.top),
  width:parseFloat(canvas.style.width),height:parseFloat(canvas.style.height)
 });
 await mountOddballzPlaypen(f.doc,f.options);
 const down=Object.assign(new Event('pointerdown',{cancelable:true}),{pointerType:'touch',pointerId:1,clientX:80,clientY:64});
 events.dispatchEvent(down);assert.equal(canvas.dataset.pointer,'80,64');
 Object.assign(f.size,{width:300,height:240});f.observers[0]();
 assert.equal(canvas.dataset.stage,'375x300');assert.equal(canvas.style.width,'300px');
 assert.equal(canvas.dataset.pointer,'100,80');assert.equal(f.images.length,1);
});

test('mounted playpen uploads the changed shelf pixel and restores it on the next draw',async()=>{
 const f=fixture();await mountOddballzPlaypen(f.doc,f.options);
 const scene=await loadOddballzPlaypen(f.bundle),reference=createOddballzPlaypen(scene,{width:375,height:300});
 const frame=scene.shelf.named('ShlfA'),original=frame.pixels[0],first=f.publications[0];
 f.callbacks.shift()(0);
 frame.pixels[0]=210;
 f.callbacks.shift()(30);
 const expected=oddballzSurfaceRgba(reference.draw().surface,scene.rgb),changed=[];
 for(let i=0;i<expected.length;i+=4)if(expected[i]!==first.pixels[i])changed.push(i/4);
 assert.equal(changed.length,1,'fixture changes one visible shelf pixel');
 const box=[changed[0]%375,Math.floor(changed[0]/375),1,1];
 assert.deepEqual(f.publications[1].dirty,box);
 assert.deepEqual(f.publications[1].pixels,expected);
 f.callbacks.shift()(60);assert.equal(f.publications.length,2);
 frame.pixels[0]=original;f.callbacks.shift()(90);
 assert.deepEqual(f.publications[2].dirty,box);
 assert.deepEqual(f.publications[2].pixels,first.pixels);
});

for(const pending of [false,true])test('a stopped stage releases cursor artwork '+(pending?'still loading':'already displayed'),async t=>{
 const f=fixture(),events=new EventTarget(),win=new EventTarget(),read=Promise.withResolvers(),created=[],revoked=[];
 const cur=new Uint8Array(326);cur[6]=cur[7]=32;
 f.bundle.manifest.cursors=[1000];
 f.bundle.manifest.files.cursors={parts:[{size:cur.length,sha256:createHash('sha256').update(cur).digest('hex')}]};
 let hover,reads=0;
 f.canvas.addEventListener=(type,fn,opts)=>{
  if(type==='pointerover')hover=fn;
  events.addEventListener(type,fn,opts);
 };
 f.canvas.removeEventListener=events.removeEventListener.bind(events);
 win.matchMedia=query=>({matches:query==='(any-pointer: coarse)'});
 const file=f.bundle.file;
 f.bundle.file=key=>{if(key!=='cursors')return file(key);reads++;return read.promise;};
 const urls={createObjectURL(){created.push('blob:hand');return created.at(-1);},revokeObjectURL(url){revoked.push(url);}};
 t.mock.method(console,'error',()=>{});
 await mountOddballzPlaypen(f.doc,{...f.options,win,URL:urls});
 const load=hover({pointerType:'mouse'});
 if(!pending){read.resolve(cur);await load;assert.deepEqual(created,['blob:hand']);}
 f.canvas.getContext=()=>{throw Error('stage drawing interrupted');};
 f.size.width+=40;f.observers[0]();
 assert.match(f.note.textContent,/stage drawing interrupted/);
 if(pending){read.resolve(cur);await load;}
 assert.deepEqual(created,pending?[]:['blob:hand']);
 assert.deepEqual(revoked,created);
 assert.equal(f.canvas.style.cursor,'');
 await hover({pointerType:'pen'});
 assert.equal(reads,1);
});

test('touch-only startup keeps the native hand state and fetches cursor art on first fine pointer use',async t=>{
 const f=fixture(),events=new EventTarget(),win=new EventTarget(),applied=Promise.withResolvers(),warning=Promise.withResolvers();
 t.mock.method(console,'warn',(_message,error)=>warning.resolve(error));
 f.canvas.addEventListener=events.addEventListener.bind(events);
 f.canvas.removeEventListener=events.removeEventListener.bind(events);
 win.matchMedia=query=>({matches:query==='(any-pointer: coarse)'});
 const cur=new Uint8Array(326);cur[6]=cur[7]=32;cur[10]=7;cur[12]=11;
 f.bundle.manifest.cursors=[1000];
 f.bundle.manifest.files.cursors={parts:[{size:cur.length,sha256:createHash('sha256').update(cur).digest('hex')}]};
 const file=f.bundle.file;let reads=0,styles=0;
 f.bundle.file=async name=>{if(name!=='cursors')return file(name);
  return ++reads===1?new Uint8Array(cur.length):cur;};
 await mountOddballzPlaypen(f.doc,{...f.options,win,URL:{createObjectURL(){styles++;applied.resolve();return 'test-hand';}}});
 assert.deepEqual([reads,styles,f.canvas.hidden,f.canvas.dataset.cursor],[0,0,false,'1000']);
 const enter=pointerType=>events.dispatchEvent(Object.assign(new Event('pointerover'),{pointerType}));
 enter('touch');f.callbacks.shift()(0);f.callbacks.shift()(30);
 assert.deepEqual([reads,styles,f.canvas.dataset.updates],[0,0,'1']);
 enter('mouse');enter('pen');
 assert.match((await warning.promise).message,/cursor 1000/);
 assert.deepEqual([reads,styles,f.canvas.hidden],[1,0,false]);
 enter('pen');enter('mouse');await applied.promise;
 assert.equal(f.canvas.style.cursor,'url("test-hand") 7 11, default');
 assert.equal(f.canvas.dataset.cursor,'1000','unchanged native cursor acquires the verified art');
 enter('mouse');assert.deepEqual([reads,styles],[2,1]);
});

async function observingMountedPlaypen(diagnostic=false){
 const app=new URL('../../web/oddballz/app.js',import.meta.url);
 const source=readFileSync(app,'utf8').replace(/from '(\.[^']+)'/g,(_,path)=>"from '"+new URL(path,app).href+"'")
  .replace('import {createOddballzPlaypen,','import {createOddballzPlaypen as constructPlaypen,');
 const observer='export let observedPlaypen;function createOddballzPlaypen(scene,stage,options){return observedPlaypen=constructPlaypen(scene,stage,'+
  (diagnostic?'{...options,retainTrace:true}':'options')+');}';
 return import('data:text/javascript;base64,'+Buffer.from(source+'\n'+observer).toString('base64'));
}

test('mounted playpen whistles and drains the native Cat queue without retaining its diagnostic history',async t=>{
 let elapsed=0;t.mock.method(performance,'now',()=>elapsed);
 async function visit(diagnostic){
  const mounted=await observingMountedPlaypen(diagnostic),f=fixture(),canvasEvents=new EventTarget();
  f.canvas.addEventListener=canvasEvents.addEventListener.bind(canvasEvents);
  f.canvas.getBoundingClientRect=()=>({left:0,top:0,width:375,height:300});
  await mounted.mountOddballzPlaypen(f.doc,f.options);
  return {world:mounted.observedPlaypen.world,advance:time=>f.callbacks.shift()(time),
   whistle:()=>canvasEvents.dispatchEvent(Object.assign(new Event('mousedown',{cancelable:true}),{button:0,detail:2,clientX:100,clientY:100}))};
 }
 const player=await visit(false),reference=await visit(true),w=player.world;
 assert.equal(w.random.state,reference.world.random.state);
 for(let id=1;id<=11;id++){w.event(id);reference.world.event(id);}
 const accepted=Array.from({length:10},(_,i)=>i+1);
 assert.deepEqual([...w.cat.events],accepted);assert.deepEqual([...reference.world.cat.events],accepted);
 assert.deepEqual(reference.world.cat.heard.at(-1),['warning','too many events',11]);
 let whistles=0;const reset=w.cursorReset;w.cursorReset=(...args)=>{whistles++;return reset(...args);};
 player.advance(0);reference.advance(0);
 for(let i=1;i<=8;i++){
  elapsed=30*i;player.whistle();reference.whistle();player.advance(elapsed);reference.advance(elapsed);
  assert.deepEqual([...w.cat.events],Array(10).fill(-1));
 }
 assert.equal(whistles,8);
 assert.deepEqual(w.random.state,reference.world.random.state);
 assert.equal(reference.world.cat.heard.filter(row=>row[0]==='event'&&row[1]===15).length,7);
 assert.equal(w.cat.heard?.length??0,0);
});

test('mounted native-scale hand preserves both cursor footprints across unchanged and partially repainted stages',async()=>{
 // A Cat swat can move the native hand without a physical mousemove.
 const mounted=await observingMountedPlaypen();
 const f=fixture(),width=375,height=300,screen=new Uint8ClampedArray(width*height*4);
 const cur=new Uint8Array(326);cur[6]=cur[7]=32;cur[36]=1;
 cur.fill(255,70); // AND and XOR planes both set: invert every underlying RGB channel.
 const ids=Array.from({length:20},(_,i)=>1000+i),sha256=createHash('sha256').update(cur).digest('hex');
 f.bundle.manifest.cursors=ids;
 f.bundle.manifest.files.cursors={parts:ids.map(()=>({size:cur.length,sha256}))};
 f.data.cursors=Buffer.concat(ids.map(()=>cur));
 const events=new EventTarget();
 f.doc.addEventListener=events.addEventListener.bind(events);
 f.canvas.getBoundingClientRect=()=>({left:0,top:0,width,height});
 f.canvas.getContext=()=>({putImageData(image,x,y,sx=0,sy=0,w=image.width,h=image.height){
  for(let row=sy;row<sy+h;row++){
   const start=4*(row*image.width+sx);
   screen.set(image.data.subarray(start,start+4*w),4*((row+y)*width+sx+x));
  }
 }});
 await mounted.mountOddballzPlaypen(f.doc,{...f.options,URL:{createObjectURL:()=>'test-cursor'}});
 const scene=await loadOddballzPlaypen(f.bundle),reference=createOddballzPlaypen(scene,{width,height});
 const game=mounted.observedPlaypen,frame=scene.shelf.named('ShlfA');
 function expectPixels(label,point){
  const expected=oddballzSurfaceRgba(reference.draw().surface,scene.rgb);
  if(point)for(let y=point.y;y<Math.min(point.y+32,height);y++)for(let x=point.x;x<Math.min(point.x+32,width);x++){
   const offset=4*(y*width+x);
   for(let channel=0;channel<3;channel++)expected[offset+channel]^=255;
  }
  assert.equal(screen.findIndex((value,i)=>value!==expected[i]),-1,label);
 }
 const mouseMove=()=>events.dispatchEvent(Object.assign(new Event('mousemove'),{clientX:100,clientY:100}));
 const advance=time=>f.callbacks.shift()(time);
 advance(0);mouseMove();expectPixels('initial base');
 const a={x:10,y:12},b={x:game.shelf.x-4,y:game.shelf.y-4};
 game.pointer.moveTo(a.x,a.y);advance(30);expectPixels('first displaced hand',a);
 game.pointer.moveTo(b.x,b.y);advance(60);expectPixels('old footprint erased even without stage damage',b);
 frame.pixels[0]=210;advance(90);expectPixels('cursor inversion uses the newly painted shelf pixel',b);
 game.pointer.moveTo(a.x,a.y);frame.pixels[0]=211;advance(120);
 expectPixels('partial shelf repaint and hand movement on the same frame',a);
 mouseMove();expectPixels('physical mouse resumes and clears the last native footprint');
});

test('mounted authored bundle paints the tray and starts the hatchable playpen clock',async()=>{
 const f=fixture(),{manifest,blobs}=authoredPlaypenBundle(),attributes=new Map();
 f.canvas.setAttribute=(key,value)=>attributes.set(key,value);
 const fetch=async url=>{
  if(url===ODDBALLZ_BUNDLE_ROUTE+'manifest.json')return Response.json(manifest);
  const data=blobs.get(url.slice(ODDBALLZ_BUNDLE_ROUTE.length));
  return data?new Response(data):new Response(null,{status:404});
 };
 await mountOddballzPlaypen(f.doc,{...f.options,open:openOddballzBundle,fetch,t:key=>key});
 assert.equal(f.note.textContent,'');
 assert.equal(f.canvas.hidden,false);
 assert.equal(attributes.get('aria-label'),'oddballz.playpenEggs');
 const {image,pixels}=f.publications[0];
 assert.deepEqual([image.width,image.height],[375,300]);
 for(const [x,y,colour] of [[302,243,71],[80,100,5]]){
  const at=4*(y*image.width+x);
  assert.deepEqual([...pixels.subarray(at,at+4)],[colour,colour,colour,255]);
 }
 assert.equal(f.callbacks.length,1);
 f.callbacks.shift()(0);f.callbacks.shift()(30);
 assert.equal(f.canvas.dataset.updates,'1');
 assert.equal(f.callbacks.length,1);
});

test('mounted playpen reuses one ImageData across timer frames and replaces it only on resize',async()=>{
 const f=fixture();await mountOddballzPlaypen(f.doc,f.options);
 assert.equal(f.canvas.hidden,false);assert.equal(f.callbacks.length,1);assert.equal(f.images.length,1);
 const first=f.images[0],pixels=f.publications[0].pixels;
 const scene=await loadOddballzPlaypen(f.bundle),reference=createOddballzPlaypen(scene,{width:375,height:300});
 assert.deepEqual(pixels,oddballzSurfaceRgba(reference.draw().surface,scene.rgb));
 for(const time of [0,30,60,90,120])f.callbacks.shift()(time);
 assert.equal(f.canvas.dataset.updates,'4');assert.equal(f.publications.length,1,'four unchanged ticks need no canvas uploads');
 assert.equal(f.images.length,1,'updates must not allocate a stage-sized RGBA array and ImageData');
 for(const entry of f.publications){assert.equal(entry.image,first);assert.deepEqual(entry.pixels,pixels);}
 f.size.width=400;f.observers[0]();assert.equal(f.images.length,2);assert.notEqual(f.images[1],first);
 assert.deepEqual([f.images[1].width,f.images[1].height,f.images[1].data.length],[400,300,400*300*4]);
 reference.resize({width:400,height:300});
 assert.deepEqual(f.images[1].data,oddballzSurfaceRgba(reference.draw().surface,scene.rgb));
 f.callbacks.shift()(150);assert.equal(f.images.length,2);assert.equal(f.publications.at(-1).image,f.images[1]);
 assert.deepEqual(first.data,pixels,'resizing leaves the old frame buffer unchanged');
 f.observers[0]();assert.equal(f.images.length,2,'an unchanged stage size needs no replacement');
});

// No menu or window stops the game. The frame loop once skipped its updates while any of these
// dialogs was open (and after a dispatcher opened one). The original's timer runs under its modal dialogs too.
test('no open dialog holds the updates: the stage ticks on under every dialog that once paused it',async()=>{
 const f=fixture(),dialogs={},known=f.doc.getElementById;
 const ids=['odd-camera-notice','new-egg-dialog','demo-egg-dialog','oddballz-startup-dialog','oddballz-about-dialog','oddballz-order-dialog',
  'oddballz-cleanup-dialog','oddballz-photos'];
 f.doc.getElementById=id=>ids.includes(id)?(dialogs[id]??={addEventListener(){},open:true,dataset:{},style:{}}):known(id);
 await mountOddballzPlaypen(f.doc,f.options);
 f.callbacks.shift()(0);
 for(const time of [30,60,90])f.callbacks.shift()(time);
 assert.equal(f.canvas.dataset.updates,'3');
 assert.deepEqual(Object.keys(dialogs).filter(id=>!dialogs[id].open),[],'and the loop closed none of them');
 assert.equal(f.callbacks.length,1,'one frame is asked for at a time');
});

// With "Mute when the game is in the background" unticked the game keeps playing in another
// tab. A hidden page gets no animation frame: its updates come from the background ticker, counted on the same clock.
test('a hidden page keeps its updates at the game\'s rate on the background ticker, puts nothing on the canvas and brings no burst back',async()=>{
 const f=fixture(),listeners=new Map();let time=0,ticker=null;
 f.doc.visibilityState='visible';
 f.doc.addEventListener=(type,fn)=>{listeners.set(type,[...(listeners.get(type)??[]),fn]);};
 f.doc.removeEventListener=(type,fn)=>{listeners.set(type,(listeners.get(type)??[]).filter(other=>other!==fn));};
 const visibility=state=>{f.doc.visibilityState=state;for(const fn of listeners.get('visibilitychange')??[])fn({type:'visibilitychange'});};
 await mountOddballzPlaypen(f.doc,{...f.options,now:()=>time,createTicker(win,onTick){
  assert.equal(ticker,null,'one ticker a playpen');
  return ticker={running:false,start(){this.running=true;},stop(){this.running=false;},turn:onTick};
 }});
 f.callbacks.shift()(0);f.callbacks.shift()(30);
 assert.equal(f.canvas.dataset.updates,'1');assert.equal(ticker.running,false);
 ticker.turn();assert.equal(f.canvas.dataset.updates,'1','a turn of the ticker is nothing while the page is shown');
 time=30;visibility('hidden');assert.equal(ticker.running,true);
 const shown=f.publications.length;
 // One update for each period, whether the turns come on time or two periods late.
 for(time=60;time<=600;time+=30)ticker.turn();          // 19 turns, 19 updates
 time=660;ticker.turn();                                 // two periods at once: both updates
 // A browser that held the turns back for ten seconds gets two updates, not three hundred.
 time=10660;ticker.turn();time=10690;ticker.turn();
 assert.equal(f.publications.length,shown,'nothing is put on the canvas of a hidden page');
 assert.equal(f.canvas.dataset.updates,'1');
 visibility('visible');assert.equal(ticker.running,false);
 // The last hidden update is shown on return: its count is published with it.
 assert.equal(f.canvas.dataset.updates,String(1+19+2+2+1));
 // The animation frames take over on the same clock: a frame stamped before the last hidden turn is no time at all.
 f.callbacks.shift()(10680);assert.equal(f.canvas.dataset.updates,'25');
 f.callbacks.shift()(10720);assert.equal(f.canvas.dataset.updates,'26');
 time=10720;visibility('hidden');f.options.gameSpeed.chooseRate(0);
 time=90720;ticker.turn();visibility('visible');
 assert.equal(f.canvas.dataset.updates,'26','a hidden ticker turn while paused produces no updates');
 visibility('hidden');f.options.gameSpeed.chooseRate(0.5);
 time+=110;ticker.turn();visibility('visible');assert.equal(f.canvas.dataset.updates,'27');
 assert.equal(f.callbacks.length,1);
});

// The game's running speed against the original's. General Options > Game Speed
// (web/oddballz/game-speed.js) is the time between two updates; an update is the same update at every speed.
test('the playpen counts its updates by Game Speed, the original\'s 54.925 ms by default, and a seeded run is the same run at every speed',async t=>{
 t.mock.method(performance,'now',()=>0x1234*17);
 const mounted=await observingMountedPlaypen();
 async function play(speed,updates=20){
  const f=fixture(),gameSpeed=createOddballzGameSpeed(null);
  if(speed)gameSpeed.choose(speed);
  await mounted.mountOddballzPlaypen(f.doc,{...f.options,gameSpeed});
  // A frame every 5 ms: no update is ever late enough to be dropped, and each arrives in a frame of its own.
  let time=0;f.callbacks.shift()(0);
  while(Number(f.canvas.dataset.updates??0)<updates){time+=5;f.callbacks.shift()(time);}
  return {time,random:mounted.observedPlaypen.world.random.state,data:{...f.canvas.dataset},pixels:f.publications.at(-1).pixels};
 }
 const original=await play(null);
 // Twenty updates: the first frame at or after 20 periods (1098.5 ms, 600 ms, 549.3 ms, 366.2 ms).
 assert.equal(original.time,1100,'nothing chosen is the original speed');
 for(const [speed,time] of [['0.5',2200],['original',1100],['1.5',735],['timer',600],['double',550],['2.5',440],['triple',370]]){
  const run=await play(speed);
  assert.equal(run.time,time,speed);
  assert.deepEqual(run.random,original.random,speed+': the random stream');
  assert.deepEqual(run.data,original.data,speed+': what the canvas says it holds');
  assert.deepEqual(run.pixels,original.pixels,speed+': the picture');
 }
 // A change of speed is taken at the next frame: one more update after the new period, not the old one.
 const f=fixture(),gameSpeed=createOddballzGameSpeed(null);
 let now=0;await mountOddballzPlaypen(f.doc,{...f.options,gameSpeed,now:()=>now});
 f.callbacks.shift()(0);f.callbacks.shift()(30);assert.equal(Number(f.canvas.dataset.updates??0),0,'30 ms is no update at the original speed');
 f.callbacks.shift()(55);assert.equal(f.canvas.dataset.updates,'1');
 gameSpeed.choose('timer');f.callbacks.shift()(85);assert.equal(f.canvas.dataset.updates,'2');
 now=85;gameSpeed.chooseRate(0);f.callbacks.shift()(1000);assert.equal(f.canvas.dataset.updates,'2');
 now=5000;gameSpeed.chooseRate(2.5);f.callbacks.shift()(5001);assert.equal(f.canvas.dataset.updates,'2','paused time creates no updates');
 f.callbacks.shift()(5022);assert.equal(f.canvas.dataset.updates,'3');
});

// The load hardening: a start that throws before the playpen's own failure path (nothing known does) is said
// in the failure window like any other, and the page does not stay on its loading line.
test('an Oddballz start that throws before the playpen can report it still opens the failure window with the reason',async()=>{
 const status=async()=>({ok:true,json:async()=>({format:'oddballz-status-v1',milestone:6,milestones:12,name:'Hatching and hands'})});
 const error=console.error,logged=[];console.error=(...args)=>logged.push(args);
 try{
  const f=fixture(),p=pageFrame(),{frame}=p,lookup=f.doc.getElementById;f.doc.querySelectorAll=()=>[];
  const page=await mountOddballzPage(f.doc,{...f.options,frame,t:key=>key,indexedDB:memoryOrigin().indexedDB,fetch:status,open:async()=>assert.fail('nothing is loaded')});
  const reason=Error('no canvas here');
  f.doc.getElementById=id=>{if(id==='oddballz-playpen')throw reason;return lookup(id);};
  await page.start();
  assert.deepEqual([page.snapshot().phase,frame.start.hidden,frame.progress.hidden,frame.overlay.style.display],['failed',true,true,'none']);
  assert.deepEqual(p.failures,[[reason,'oddballz.playpenError no canvas here']]);
  assert.ok(logged.some(args=>args[0]===reason),'the console has it too');
 }finally{console.error=error;}
});
