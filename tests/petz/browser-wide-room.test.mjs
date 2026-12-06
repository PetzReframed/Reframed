import assert from 'node:assert/strict';
import test from 'node:test';
import {fillWideRoomPixels} from '../../web/petz/native-wide-room.js';
import {createBrowserWideRoom,wideRoomPlacement} from '../../web/petz/browser-wide-room.js';

const roomWorkspace=()=>({style:{setProperty(){},removeProperty(){}},dataset:{}});

test('desktop displays native pixels, clipping the added sides equally and the extra floor first',()=>{
 assert.deepEqual(wideRoomPlacement(1920,1102,22),{scale:1,cropLeft:0,width:1920,height:1102});
 assert.deepEqual(wideRoomPlacement(2560,1440,22),{scale:1,cropLeft:0,width:1920,height:1102});
 assert.deepEqual(wideRoomPlacement(1280,900,22),{scale:1,cropLeft:320,width:1280,height:900});
 assert.deepEqual(wideRoomPlacement(1024,790,22),{scale:1,cropLeft:448,width:1024,height:790});
});

test('short desktop fits the classic area, while a phone fits the entire expanded room',()=>{
 const small=wideRoomPlacement(1280,598,22);
 assert.deepEqual(small,{scale:.75,cropLeft:106,width:1280,height:598});
 const phone=wideRoomPlacement(480,600,22,true);
 assert.deepEqual(phone,{scale:.25,cropLeft:0,width:480,height:292});
});

test('leaving the room during decode prevents an obsolete backdrop from appearing',async()=>{
 let fetched=[],finish;
 const doc={defaultView:{fetch:async url=>{fetched.push(url);return {ok:true,blob:async()=>({})};}},
  createElement(){assert.fail('stale picture reached the document');}};
 const setting={enabled:true,subscribe(){}};
 const owner=createBrowserWideRoom({page:{ownerDocument:doc},workspace:roomWorkspace(),setting,refresh(){},decode:()=>new Promise(resolve=>{finish=resolve;})});
 owner.frame({key:'arabia'});await new Promise(resolve=>setImmediate(resolve));
 owner.frame({key:'custom'});finish({width:1920,height:1080});await new Promise(resolve=>setImmediate(resolve));
 assert.deepEqual(fetched,['/content/images/wide-arabia.jxl']);
 assert.equal(owner.active(),false);
});

test('a failed optional variant leaves the native layout in place',async()=>{
 let fetched=0;
 const doc={defaultView:{fetch:async()=>{fetched++;return {ok:false};}}};
 const owner=createBrowserWideRoom({page:{ownerDocument:doc},workspace:roomWorkspace(),setting:{enabled:true,subscribe(){}},refresh(){}});
 owner.frame({key:'familyroomr'});await new Promise(resolve=>setImmediate(resolve));
 assert.equal(owner.active(),false);
 owner.frame({key:'familyroomr',x:100});assert.equal(fetched,2);
});

test('switching editions requests its own backdrop and restores classic dimensions if it is absent',async()=>{
 const fetched=[],workspace={style:{setProperty(){},removeProperty(){}},dataset:{}};
 const view={fetch:async url=>{fetched.push(url);return {ok:!url.includes('p4-circus'),blob:async()=>({})};}};
 const owner=createBrowserWideRoom({page:{ownerDocument:{defaultView:view}},workspace,setting:{enabled:true,subscribe(){}},
  refresh(){},decode:async()=>({width:1920,height:1080,rgba:[]}),install:(_key,pixels)=>Boolean(pixels)});
 for(const [key,active] of [['circus',true],['p4-circus',false],['p4-toycloset',true]]){
  owner.frame({key});await new Promise(resolve=>setImmediate(resolve));assert.equal(owner.active(),active);
 }
 assert.deepEqual(fetched,['/content/images/wide-circus.jxl','/content/images/wide-p4-circus.jxl','/content/images/wide-p4-toycloset.jxl']);
});

test('startup reserves the wide view before initialization and reveals only the presented revision',async()=>{
 const workspace={...roomWorkspace(),querySelector:()=>null,getBoundingClientRect:()=>({left:0,top:0})},fetches=[],installs=[];
 const view={fetch:async url=>{fetches.push(url);return {ok:true,blob:async()=>({})};}};
 const viewport={style:{}},owner=createBrowserWideRoom({page:{ownerDocument:{defaultView:view},style:{}},viewport,workspace,setting:{enabled:true,subscribe(){}},
  refresh(){},decode:async(_blob,url)=>url.endsWith('fridge-door.jxl')?{width:261,height:366,rgba:[]}:{width:1920,height:1080,rgba:[]},install:(key,pixels,revision)=>{installs.push([key,revision]);return Boolean(pixels);}});
 owner.frame({key:'kitchen',revision:1},false);
 assert.deepEqual(fetches,[]);assert.equal(owner.active(),true);assert.equal(workspace.dataset.wideRoomLoading,'true');
 owner.arrange({width:1600,height:960,phone:false,style:(el,values)=>Object.assign(el.style,values)});
 assert.equal(viewport.style.width,'1600px');assert.equal(viewport.style.height,'960px');
 owner.frame({key:'kitchen',revision:1});await new Promise(resolve=>setImmediate(resolve));
 assert.deepEqual(installs,[['kitchen',1]]);assert.equal(workspace.dataset.wideRoomLoading,'true');
 owner.frame({key:null,revision:2,transition:true});
 owner.frame({key:'kitchen',revision:3});
 owner.frame({key:'kitchen',revision:1,presented:true});
 assert.equal(workspace.dataset.wideRoomLoading,'true');
 await new Promise(resolve=>setImmediate(resolve));assert.deepEqual(installs,[['kitchen',1],['kitchen',3]]);
 owner.frame({key:'kitchen',revision:3,presented:true});assert.equal(workspace.dataset.wideRoomLoading,undefined);
 assert.equal(workspace.dataset.wideRoomPresentedKey,'kitchen');
 assert.equal(workspace.dataset.wideRoomPresentedRevision,'3');
 owner.frame({key:null,revision:4,transition:true});assert.equal(owner.active(),true);
 assert.equal(workspace.dataset.wideRoomPresentedKey,undefined);
 assert.equal(workspace.dataset.wideRoomPresentedRevision,undefined);
 owner.frame({key:null,revision:5});assert.equal(owner.active(),false);
});

test('room travel and superseded weather installs keep the last wide frame visible',async()=>{
 const workspace=roomWorkspace(),bounds=[],pending=new Map();
 const view={fetch:async()=>({ok:true,blob:async()=>({})}),__REFRAMED_DESKTOP_PETZ__:true,
  __REFRAMED_PETZ_ROOM_RESIZE__:true,location:{assign:url=>bounds.push(url)}};
 const owner=createBrowserWideRoom({page:{ownerDocument:{defaultView:view}},workspace,setting:{enabled:true,subscribe(){}},
  refresh(){},decode:async()=>({width:1920,height:1080,rgba:[]}),install:(_key,pixels,revision)=>
   pixels?new Promise(resolve=>pending.set(revision,resolve)):false});
 const settle=()=>new Promise(resolve=>setImmediate(resolve));
 owner.frame({key:'backyard',revision:1});await settle();pending.get(1)(true);
 owner.frame({key:'backyard',revision:1,presented:true});await settle();
 owner.frame({key:null,revision:2,transition:true});
 owner.frame({key:'salon',revision:3});await settle();
 owner.frame({key:'salonn',revision:4});await settle();
 owner.frame({key:'salon',revision:5});await settle();
 pending.get(3)(false);pending.get(4)(false);await settle();
 assert.equal(workspace.dataset.wideRoomLoading,undefined);assert.equal(owner.active(),true);
 pending.get(5)(true);owner.frame({key:'salon',revision:5,presented:true});await settle();
 assert.deepEqual(bounds,['/__desktop/room-layout/wide']);
});

test('native DIB preserves every original byte and fills the adjacent wings and floor',()=>{
 const stride=1920*3,sourceStride=1024*3,center=new Uint8Array(sourceStride*768),art=new Uint8Array(1920*1080*4);
 for(let i=0;i<center.length;i++)center[i]=(i*23+(i>>>9))&255;
 art.fill(173);
 art.set([1,2,3,255]);art.set([4,5,6,255],art.length-4);
 const wide=new Uint8Array(stride*1080);fillWideRoomPixels(wide,stride,center,sourceStride,art);
 for(let y=0;y<768;y++){
  const at=(1079-y)*stride+448*3,src=(767-y)*sourceStride;
  assert.deepEqual(wide.subarray(at,at+sourceStride),center.subarray(src,src+sourceStride));
 }
 const color=(x,y)=>[...wide.subarray((1079-y)*stride+x*3,(1079-y)*stride+x*3+3)];
 assert.deepEqual(color(0,0),[3,2,1]);assert.deepEqual(color(1919,1079),[6,5,4]);
 for(const [x,y] of [[447,767],[1472,0],[448,768],[1471,1079]])assert.deepEqual(color(x,y),[173,173,173]);
});

test('Kitchen appliance paint can cross the native edge while transparent pixels retain the installed room',()=>{
 const stride=1920*3,sourceStride=1024*3;
 const center=new Uint8Array(sourceStride*768).fill(71),out=new Uint8Array(stride*1080);
 const art=new Uint8Array(1920*1080*4);
 const paint=(x,y,rgba)=>art.set(rgba,(y*1920+x)*4);
 const pixel=(x,y)=>Array.from(out.slice((1079-y)*stride+x*3,(1079-y)*stride+x*3+3));
 paint(447,188,[72,39,11,255]);paint(448,188,[0,0,0,255]);paint(1468,182,[51,22,85,255]);
 for(const key of ['kitchen','kitchenn']){
  fillWideRoomPixels(out,stride,center,sourceStride,art,key);
  assert.deepEqual(pixel(447,188),[11,39,72]);assert.deepEqual(pixel(448,188),[0,0,0]);
  assert.deepEqual(pixel(449,188),[71,71,71]);assert.deepEqual(pixel(1468,182),[85,22,51]);
 }
 fillWideRoomPixels(out,stride,center,sourceStride,art,'p4-familyroom');
 assert.deepEqual(pixel(1468,182),[71,71,71]);
 paint(448,0,[0,0,0,255]); // An older RGB-only Kitchen has an opaque, blank center.
 fillWideRoomPixels(out,stride,center,sourceStride,art,'kitchen');
 assert.deepEqual(pixel(448,188),[71,71,71]);
});

test('restored Kitchen appliance paint changes only marked native pixels while night and older opaque packs keep their composition',()=>{
 const stride=1920*3,sourceStride=1024*3,center=new Uint8Array(sourceStride*768),out=new Uint8Array(stride*1080);
 for(let i=0;i<center.length;i++)center[i]=(i*23+(i>>>9))&255;
 const original=center.slice(),expected=center.slice(),art=new Uint8Array(1920*1080*4);
 const paint=(x,y,rgba)=>art.set(rgba,(y*1920+x)*4);
 const pixel=(x,y)=>Array.from(out.slice((1079-y)*stride+x*3,(1079-y)*stride+x*3+3));
 // The dishwasher side crosses a narrow strip of the original left edge.
 for(let y=140;y<353;y++)for(let x=0;x<35;x++){
  const rgb=[73+x,41+y%80,14];paint(448+x,y,[...rgb,255]);
  expected.set([rgb[2],rgb[1],rgb[0]],(767-y)*sourceStride+x*3);
 }
 paint(447,188,[72,39,11,255]);paint(700,400,[1,2,3,0]);
 paint(1471,188,[7,6,5,255]);paint(700,768,[33,40,14,255]);
 fillWideRoomPixels(out,stride,center,sourceStride,art,'p4-kitchen');
 for(let y=0;y<768;y++){
  const at=(1079-y)*stride+448*3,src=(767-y)*sourceStride;
  assert.deepEqual(out.subarray(at,at+1023*3),expected.subarray(src,src+1023*3));
 }
 assert.deepEqual(pixel(447,188),[11,39,72]);assert.deepEqual(pixel(1471,188),[5,6,7]);assert.deepEqual(pixel(700,768),[14,40,33]);
 assert.deepEqual(center,original,'the installed original bitmap remains untouched');
 fillWideRoomPixels(out,stride,center,sourceStride,art,'p4-kitchenn');
 assert.deepEqual(pixel(448,140),[14,101,73]);assert.deepEqual(pixel(700,400),[3,2,1]);assert.deepEqual(pixel(900,500),[0,0,0]);
 paint(448,0,[0,0,0,255]); // An opaque marker identifies the original center-omitting RGB packs.
 fillWideRoomPixels(out,stride,center,sourceStride,art,'p4-kitchen');
 for(let y=0;y<768;y++){
  const at=(1079-y)*stride+448*3,src=(767-y)*sourceStride;
  assert.deepEqual(out.subarray(at,at+1023*3),original.subarray(src,src+1023*3));
 }
 assert.deepEqual(pixel(1471,188),[5,6,7]);assert.deepEqual(center,original);
});

test('restored Beach rope and last-column paint changes only masked native pixels and preserves opaque pack compatibility',()=>{
 const stride=1920*3,sourceStride=1024*3;
 const center=new Uint8Array(sourceStride*768).fill(71),out=new Uint8Array(stride*1080);
 const art=new Uint8Array(1920*1080*4),expected=center.slice();
 const paint=(x,y,rgba)=>art.set(rgba,(y*1920+x)*4);
 const pixel=(x,y)=>Array.from(out.slice((1079-y)*stride+x*3,(1079-y)*stride+x*3+3));
 paint(1465,128,[73,41,14,255]);paint(1471,130,[61,35,18,255]);paint(1472,130,[61,35,18,255]);
 expected.set([14,41,73],(767-128)*sourceStride+(1465-448)*3);
 expected.set([18,35,61],(767-130)*sourceStride+(1471-448)*3);
 // One pixel of the darker strip of the last column, in the sunlit far dune below the rope.
 paint(1471,188,[215,160,20,255]);expected.set([20,160,215],(767-188)*sourceStride+(1471-448)*3);
 fillWideRoomPixels(out,stride,center,sourceStride,art,'p4-beach');
 for(let y=0;y<768;y++){
  const at=(1079-y)*stride+448*3,src=(767-y)*sourceStride;
  assert.deepEqual(out.subarray(at,at+sourceStride),expected.subarray(src,src+sourceStride));
 }
 assert.deepEqual(pixel(1472,130),[18,35,61]);
 assert.equal(center.every(value=>value===71),true);
 for(const key of ['beach','p4-clothescloset',null]){
  fillWideRoomPixels(out,stride,center,sourceStride,art,key);
  assert.deepEqual(pixel(1465,128),[71,71,71]);
 }
 for(const key of ['p4-beachn','p4-beachr']){
  fillWideRoomPixels(out,stride,center,sourceStride,art,key);
  assert.deepEqual(pixel(1465,128),[14,41,73]);assert.deepEqual(pixel(800,400),[0,0,0]);
 }
 paint(448,0,[0,0,0,255]); // Older RGB-only packs have an opaque native center.
 fillWideRoomPixels(out,stride,center,sourceStride,art,'p4-beach');
 assert.deepEqual(pixel(1465,128),[71,71,71]);assert.deepEqual(pixel(1471,130),[71,71,71]);assert.deepEqual(pixel(1471,188),[71,71,71]);
});

test('restored Toy Closet artwork replaces only its marked outer carpet pixels and preserves opaque pack compatibility',()=>{
 const stride=1920*3,sourceStride=1024*3;
 const center=new Uint8Array(sourceStride*768).fill(71),out=new Uint8Array(stride*1080);
 const art=new Uint8Array(1920*1080*4),expected=center.slice();
 const paint=(x,y,rgba)=>art.set(rgba,(y*1920+x)*4);
 const pixel=(x,y)=>Array.from(out.slice((1079-y)*stride+x*3,(1079-y)*stride+x*3+3));
 // One pixel of each darker edge of the carpet: the left column, the right column and the bottom row.
 for(const [x,y,rgb] of [[448,500,[42,66,144]],[1471,600,[0,128,128]],[900,767,[30,137,169]]]){
  paint(x,y,[...rgb,255]);
  expected.set([rgb[2],rgb[1],rgb[0]],(767-y)*sourceStride+(x-448)*3);
 }
 paint(447,500,[25,34,119,255]);
 fillWideRoomPixels(out,stride,center,sourceStride,art,'p4-toycloset');
 for(let y=0;y<768;y++){
  const at=(1079-y)*stride+448*3,src=(767-y)*sourceStride;
  assert.deepEqual(out.subarray(at,at+sourceStride),expected.subarray(src,src+sourceStride));
 }
 assert.deepEqual(pixel(447,500),[119,34,25]);
 assert.equal(center.every(value=>value===71),true);
 // The Clothes Closet keeps its whole native picture.
 fillWideRoomPixels(out,stride,center,sourceStride,art,'p4-clothescloset');
 assert.deepEqual(pixel(448,500),[71,71,71]);
 paint(448,0,[0,0,0,255]); // Older RGB-only packs have an opaque native center.
 fillWideRoomPixels(out,stride,center,sourceStride,art,'p4-toycloset');
 assert.deepEqual(pixel(448,500),[71,71,71]);assert.deepEqual(pixel(900,767),[71,71,71]);
});

test('restored Back Yard artwork replaces the marked pixels of its last row and first column by day and is whole in other light',()=>{
 const stride=1920*3,sourceStride=1024*3;
 const center=new Uint8Array(sourceStride*768).fill(71),out=new Uint8Array(stride*1080);
 const art=new Uint8Array(1920*1080*4),expected=center.slice();
 const paint=(x,y,rgba)=>art.set(rgba,(y*1920+x)*4);
 const pixel=(x,y)=>Array.from(out.slice((1079-y)*stride+x*3,(1079-y)*stride+x*3+3));
 // Pixels of the brighter last row, and one of the lawn in the first column.
 for(const [x,y,rgb] of [[448,767,[16,65,17]],[1000,767,[47,94,43]],[1471,767,[39,98,23]],[448,700,[33,65,43]]]){
  paint(x,y,[...rgb,255]);
  expected.set([rgb[2],rgb[1],rgb[0]],(767-y)*sourceStride+(x-448)*3);
 }
 paint(700,400,[1,2,3,0]); // An unmarked pixel keeps the native picture whatever its colour.
 paint(700,768,[33,40,14,255]);
 fillWideRoomPixels(out,stride,center,sourceStride,art,'p4-backyard');
 for(let y=0;y<768;y++){
  const at=(1079-y)*stride+448*3,src=(767-y)*sourceStride;
  assert.deepEqual(out.subarray(at,at+sourceStride),expected.subarray(src,src+sourceStride));
 }
 assert.deepEqual(pixel(700,768),[14,40,33]);
 assert.equal(center.every(value=>value===71),true);
 // The night and overcast pictures are complete paintings.
 for(const key of ['p4-backyardn','p4-backyardr']){
  fillWideRoomPixels(out,stride,center,sourceStride,art,key);
  assert.deepEqual(pixel(700,400),[3,2,1]);assert.deepEqual(pixel(1000,767),[43,94,47]);
 }
 paint(448,0,[0,0,0,255]); // Older RGB-only packs have an opaque native center.
 fillWideRoomPixels(out,stride,center,sourceStride,art,'p4-backyard');
 assert.deepEqual(pixel(1000,767),[71,71,71]);
});

test('restored Circus uses the complete daytime and nighttime backdrop without altering the original bitmap',()=>{
 const stride=1920*3,sourceStride=1024*3;
 const center=new Uint8Array(sourceStride*768).fill(71),out=new Uint8Array(stride*1080);
 const art=new Uint8Array(1920*1080*4).fill(173);
 const pixel=(x,y)=>Array.from(out.slice((1079-y)*stride+x*3,(1079-y)*stride+x*3+3));
 const points=[[0,0],[447,400],[448,0],[448,178],[700,400],[1471,767],[1472,400],[700,768],[1919,1079]];
 points.forEach(([x,y],i)=>art.set([i+1,i+21,i+41,255],(y*1920+x)*4));
 for(const key of ['p4-circus','p4-circusn']){
  fillWideRoomPixels(out,stride,center,sourceStride,art,key);
  points.forEach(([x,y],i)=>assert.deepEqual(pixel(x,y),[i+41,i+21,i+1],key+' '+x+','+y));
  assert.deepEqual(pixel(1000,500),[173,173,173]);
 }
 assert.equal(center.every(value=>value===71),true);
 // Missing widescreen art and the Petz 5 Circus still use the original center.
 for(const [key,picture] of [['p4-circus',null],['circus',art]]){
  fillWideRoomPixels(out,stride,center,sourceStride,picture,key);
  for(let y=0;y<768;y++){
   const at=(1079-y)*stride+448*3,src=(767-y)*sourceStride;
   assert.deepEqual(out.subarray(at,at+sourceStride),center.subarray(src,src+sourceStride));
  }
 }
});

test('restored Gypsy Circus travel scene artwork replaces the marked pixels of its darker last row and first column',()=>{
 const stride=1920*3,sourceStride=1024*3;
 const center=new Uint8Array(sourceStride*768).fill(71),out=new Uint8Array(stride*1080);
 const art=new Uint8Array(1920*1080*4),expected=center.slice();
 const paint=(x,y,rgba)=>art.set(rgba,(y*1920+x)*4);
 const pixel=(x,y)=>Array.from(out.slice((1079-y)*stride+x*3,(1079-y)*stride+x*3+3));
 // Pixels of the last row under the booth and under a tent, and of the first column in the sky and behind the fence.
 for(const [x,y,rgb] of [[612,767,[90,60,49]],[1046,767,[25,34,119]],[448,190,[58,62,74]],[448,640,[54,56,67]]]){
  paint(x,y,[...rgb,255]);
  expected.set([rgb[2],rgb[1],rgb[0]],(767-y)*sourceStride+(x-448)*3);
 }
 paint(700,400,[1,2,3,0]); // An unmarked pixel keeps the native picture whatever its colour.
 paint(700,768,[195,195,52,255]); // The rows below the room rectangle are artwork.
 fillWideRoomPixels(out,stride,center,sourceStride,art,'p4-circustrn');
 for(let y=0;y<768;y++){
  const at=(1079-y)*stride+448*3,src=(767-y)*sourceStride;
  assert.deepEqual(out.subarray(at,at+sourceStride),expected.subarray(src,src+sourceStride));
 }
 assert.deepEqual(pixel(700,768),[52,195,195]);
 assert.equal(center.every(value=>value===71),true);
 paint(448,0,[0,0,0,255]); // Older RGB-only packs have an opaque native center.
 fillWideRoomPixels(out,stride,center,sourceStride,art,'p4-circustrn');
 assert.deepEqual(pixel(448,190),[71,71,71]);assert.deepEqual(pixel(612,767),[71,71,71]);
});

test('restored South Seas Island artwork replaces the marked pixels of its darker first column and last row by day and is whole in other light',()=>{
 const stride=1920*3,sourceStride=1024*3;
 const center=new Uint8Array(sourceStride*768).fill(71),out=new Uint8Array(stride*1080);
 const art=new Uint8Array(1920*1080*4),expected=center.slice();
 const paint=(x,y,rgba)=>art.set(rgba,(y*1920+x)*4);
 const pixel=(x,y)=>Array.from(out.slice((1079-y)*stride+x*3,(1079-y)*stride+x*3+3));
 // Pixels of the first column in the far sea and on the sand, and of the last row at its two ends.
 for(const [x,y,rgb] of [[448,158,[66,107,132]],[448,400,[181,156,116]],[448,767,[144,132,107]],[1471,767,[215,118,110]]]){
  paint(x,y,[...rgb,255]);
  expected.set([rgb[2],rgb[1],rgb[0]],(767-y)*sourceStride+(x-448)*3);
 }
 paint(700,400,[1,2,3,0]); // An unmarked pixel keeps the native picture whatever its colour.
 paint(700,768,[175,177,119,255]); // The rows below the room rectangle are artwork.
 fillWideRoomPixels(out,stride,center,sourceStride,art,'p4-southseas');
 for(let y=0;y<768;y++){
  const at=(1079-y)*stride+448*3,src=(767-y)*sourceStride;
  assert.deepEqual(out.subarray(at,at+sourceStride),expected.subarray(src,src+sourceStride));
 }
 assert.deepEqual(pixel(700,768),[119,177,175]);
 assert.equal(center.every(value=>value===71),true);
 // The night and overcast pictures are complete paintings.
 for(const key of ['p4-southseasn','p4-southseasr']){
  fillWideRoomPixels(out,stride,center,sourceStride,art,key);
  assert.deepEqual(pixel(700,400),[3,2,1]);assert.deepEqual(pixel(448,400),[116,156,181]);
 }
 // The Petz 5 South Seas keeps its native picture inside its own repaired borders.
 fillWideRoomPixels(out,stride,center,sourceStride,art,'southseas');
 assert.deepEqual(pixel(448,400),[71,71,71]);
 paint(448,0,[0,0,0,255]); // Older RGB-only packs have an opaque native center.
 fillWideRoomPixels(out,stride,center,sourceStride,art,'p4-southseas');
 assert.deepEqual(pixel(448,400),[71,71,71]);assert.deepEqual(pixel(1471,767),[71,71,71]);
});

test('restored Snow room and intro use complete backdrops while stock Snow keeps its native center and repaired bottom rows',()=>{
 const stride=1920*3,sourceStride=1024*3;
 const center=new Uint8Array(sourceStride*768).fill(71),out=new Uint8Array(stride*1080);
 const art=new Uint8Array(1920*1080*4).fill(173);
 const pixel=(x,y)=>Array.from(out.slice((1079-y)*stride+x*3,(1079-y)*stride+x*3+3));
 const points=[[0,0],[447,400],[448,0],[700,400],[1471,21],[1471,50],[1471,767],[1472,400],[700,768],[1919,1079]];
 points.forEach(([x,y],i)=>art.set([i+1,i+21,i+41,255],(y*1920+x)*4));
 for(const key of ['p4-snowscene','p4-snowscenen','p4-snowscenetrn']){
  fillWideRoomPixels(out,stride,center,sourceStride,art,key);
  points.forEach(([x,y],i)=>assert.deepEqual(pixel(x,y),[i+41,i+21,i+1],key+' '+x+','+y));
  assert.deepEqual(pixel(1000,500),[173,173,173]);
 }
 for(const key of ['p4-snowscene','p4-snowscenetrn']){
  fillWideRoomPixels(out,stride,center,sourceStride,null,key);
  for(let y=0;y<768;y++){
   const at=(1079-y)*stride+448*3,src=(767-y)*sourceStride;
   assert.deepEqual(out.subarray(at,at+sourceStride),center.subarray(src,src+sourceStride));
  }
 }
 for(const key of ['snowscene','snowscenen']){
  fillWideRoomPixels(out,stride,center,sourceStride,art,key);
  for(const y of [0,21,50,400,765])assert.deepEqual(pixel(700,y),[71,71,71]);
  for(const y of [766,767])assert.deepEqual(pixel(700,y),[173,173,173]);
 }
 assert.equal(center.every(value=>value===71),true);
});

test('restored Arabia artwork replaces the marked pixels of its darker last row and first column by day and is whole at night',()=>{
 const stride=1920*3,sourceStride=1024*3;
 const center=new Uint8Array(sourceStride*768).fill(71),out=new Uint8Array(stride*1080);
 const art=new Uint8Array(1920*1080*4),expected=center.slice();
 const paint=(x,y,rgba)=>art.set(rgba,(y*1920+x)*4);
 const pixel=(x,y)=>Array.from(out.slice((1079-y)*stride+x*3,(1079-y)*stride+x*3+3));
 // Pixels at both ends of the last row, and of the first column where the floor begins and further down.
 for(const [x,y,rgb] of [[448,767,[213,187,144]],[1471,767,[202,132,153]],[448,488,[70,70,70]],[448,700,[227,149,173]]]){
  paint(x,y,[...rgb,255]);
  expected.set([rgb[2],rgb[1],rgb[0]],(767-y)*sourceStride+(x-448)*3);
 }
 paint(700,400,[1,2,3,0]); // An unmarked pixel keeps the native picture whatever its colour.
 paint(700,768,[203,198,191,255]); // The rows below the room rectangle are artwork.
 fillWideRoomPixels(out,stride,center,sourceStride,art,'p4-arabia');
 for(let y=0;y<768;y++){
  const at=(1079-y)*stride+448*3,src=(767-y)*sourceStride;
  assert.deepEqual(out.subarray(at,at+sourceStride),expected.subarray(src,src+sourceStride));
 }
 assert.deepEqual(pixel(700,768),[191,198,203]);
 assert.equal(center.every(value=>value===71),true);
 // The night picture is a complete painting.
 fillWideRoomPixels(out,stride,center,sourceStride,art,'p4-arabian');
 assert.deepEqual(pixel(700,400),[3,2,1]);assert.deepEqual(pixel(448,700),[173,149,227]);
 paint(448,0,[0,0,0,255]); // Older RGB-only packs have an opaque native center.
 fillWideRoomPixels(out,stride,center,sourceStride,art,'p4-arabia');
 assert.deepEqual(pixel(448,488),[71,71,71]);assert.deepEqual(pixel(1471,767),[71,71,71]);
});

test('restored Arabia travel scene artwork replaces the marked pixels of its darker last row and first column',()=>{
 const stride=1920*3,sourceStride=1024*3;
 const center=new Uint8Array(sourceStride*768).fill(71),out=new Uint8Array(stride*1080);
 const art=new Uint8Array(1920*1080*4),expected=center.slice();
 const paint=(x,y,rgba)=>art.set(rgba,(y*1920+x)*4);
 const pixel=(x,y)=>Array.from(out.slice((1079-y)*stride+x*3,(1079-y)*stride+x*3+3));
 // Pixels at both ends of the last row's replaced stretch, and of the first column near the top and the bottom of its own.
 for(const [x,y,rgb] of [[929,767,[128,113,86]],[1471,767,[117,104,80]],[448,241,[98,72,45]],[448,700,[122,108,83]]]){
  paint(x,y,[...rgb,255]);
  expected.set([rgb[2],rgb[1],rgb[0]],(767-y)*sourceStride+(x-448)*3);
 }
 paint(700,400,[1,2,3,0]); // An unmarked pixel keeps the native picture whatever its colour.
 paint(700,768,[128,113,86,255]); // The rows below the room rectangle are artwork.
 fillWideRoomPixels(out,stride,center,sourceStride,art,'p4-arabiatrn');
 for(let y=0;y<768;y++){
  const at=(1079-y)*stride+448*3,src=(767-y)*sourceStride;
  assert.deepEqual(out.subarray(at,at+sourceStride),expected.subarray(src,src+sourceStride));
 }
 assert.deepEqual(pixel(700,768),[86,113,128]);
 assert.equal(center.every(value=>value===71),true);
 paint(448,0,[0,0,0,255]); // Older RGB-only packs have an opaque native center.
 fillWideRoomPixels(out,stride,center,sourceStride,art,'p4-arabiatrn');
 assert.deepEqual(pixel(448,241),[71,71,71]);assert.deepEqual(pixel(929,767),[71,71,71]);
});

// Each of these pictures marks the pixels of the original's edge rows and columns that it replaces.
for(const [name,key,night,marked,below] of [
 ['restored Wild West artwork replaces the marked pixels of its darker last row and first column by day and is whole at night','p4-wildwest','p4-wildwestn',
  // Both ends of the last row's replaced stretch, and the first column in the sky and above the last row.
  [[448,767,[167,108,57]],[1470,767,[153,126,77]],[448,77,[81,150,220]],[448,766,[181,156,116]]],[168,144,105]],
 ['restored Wild West travel scene artwork replaces the marked pixels of its darker last row and first column','p4-wildwesttrn',null,
  // Both ends of the last row, and the first and the last replaced pixel of the first column.
  [[448,767,[124,113,91]],[1471,767,[90,60,49]],[448,55,[88,105,181]],[448,762,[137,100,88]]],[117,89,74]],
 ['restored South Seas Island travel scene artwork replaces the marked pixels of its last row and of both outer columns','p4-southseastrn',null,
  // Both ends of the last row, the first column where its darker part begins, and both ends of the last column's replaced stretch.
  [[448,767,[25,34,119]],[1471,767,[41,68,117]],[448,450,[42,66,144]],[1471,300,[81,150,220]],[1471,549,[41,68,117]]],[17,25,83]],
])test(name,()=>{
 const stride=1920*3,sourceStride=1024*3;
 const center=new Uint8Array(sourceStride*768).fill(71),out=new Uint8Array(stride*1080);
 const art=new Uint8Array(1920*1080*4),expected=center.slice();
 const paint=(x,y,rgba)=>art.set(rgba,(y*1920+x)*4);
 const pixel=(x,y)=>Array.from(out.slice((1079-y)*stride+x*3,(1079-y)*stride+x*3+3));
 for(const [x,y,rgb] of marked){
  paint(x,y,[...rgb,255]);
  expected.set([rgb[2],rgb[1],rgb[0]],(767-y)*sourceStride+(x-448)*3);
 }
 paint(700,400,[1,2,3,0]); // An unmarked pixel keeps the native picture whatever its colour.
 paint(700,768,[...below,255]); // The rows below the room rectangle are artwork.
 fillWideRoomPixels(out,stride,center,sourceStride,art,key);
 for(let y=0;y<768;y++){
  const at=(1079-y)*stride+448*3,src=(767-y)*sourceStride;
  assert.deepEqual(out.subarray(at,at+sourceStride),expected.subarray(src,src+sourceStride));
 }
 assert.deepEqual(pixel(700,768),[...below].reverse());
 assert.equal(center.every(value=>value===71),true);
 if(night){
  // The night picture is a complete painting.
  fillWideRoomPixels(out,stride,center,sourceStride,art,night);
  assert.deepEqual(pixel(700,400),[3,2,1]);
 }
 paint(448,0,[0,0,0,255]); // Older RGB-only packs have an opaque native center.
 fillWideRoomPixels(out,stride,center,sourceStride,art,key);
 for(const [x,y] of marked)assert.deepEqual(pixel(x,y),[71,71,71]);
});

test('restored Adoption Center uses its complete painting while other daytime rooms retain native artwork',()=>{
 const stride=1920*3,sourceStride=1024*3;
 const center=new Uint8Array(sourceStride*768).fill(71),out=new Uint8Array(stride*1080);
 const art=new Uint8Array(1920*1080*4).fill(173);
 art.set([12,34,56,255],(400*1920+800)*4);
 const at=(1079-400)*stride+800*3,pixel=()=>[...out.subarray(at,at+3)];
 for(const key of ['p4-adoptioncenter','p4-adoptioncentern','p4-adoptioncenterr']){
  fillWideRoomPixels(out,stride,center,sourceStride,art,key);
  assert.deepEqual(pixel(),[56,34,12]);
 }
 for(const key of ['adoptioncenter','p4-backyard']){
  fillWideRoomPixels(out,stride,center,sourceStride,art,key);
  assert.deepEqual(pixel(),[71,71,71]);
 }
 fillWideRoomPixels(out,stride,center,sourceStride,null,'p4-adoptioncenter');
 assert.deepEqual(pixel(),[71,71,71]);
});

test('enabling the layout loads the last stock backdrop without a simulation tick',async()=>{
 const fetched=[];let changed;
 const setting={enabled:false,subscribe(fn){changed=fn;}};
 const doc={defaultView:{fetch:async url=>{fetched.push(url);return {ok:false};}}};
 const owner=createBrowserWideRoom({page:{ownerDocument:doc},workspace:roomWorkspace(),setting,refresh(){}});
 owner.frame({key:'backyardn'});assert.deepEqual(fetched,[]);
 setting.enabled=true;changed(true);await new Promise(resolve=>setImmediate(resolve));
 assert.deepEqual(fetched,['/content/images/wide-backyardn.jxl']);
});

test('disabling large rooms from a non-wide destination releases retained supports without another scene frame',async()=>{
 const fetched=[],installs=[];let changed,retained=false;
 const setting={enabled:true,subscribe(fn){changed=fn;}};
 const view={fetch:async url=>{fetched.push(url);return {ok:true,blob:async()=>({})};}};
 const owner=createBrowserWideRoom({page:{ownerDocument:{defaultView:view}},workspace:roomWorkspace(),setting,refresh(){},
  decode:async(_blob,url)=>url.endsWith('-twig.jxl')?{width:32,height:48,rgba:[]}:{width:1920,height:1080,rgba:[]},install:(key,pixels,revision)=>{
   installs.push([key,pixels,revision]);
   if(pixels)retained=true;else if(!setting.enabled)retained=false;
   return Boolean(pixels);
  }});
 owner.frame({key:'p4-backyard',revision:1});await new Promise(resolve=>setImmediate(resolve));
 owner.frame({key:'p4-backyard',revision:1,presented:true});
 owner.frame({key:null,revision:2,transition:true});
 owner.frame({key:null,revision:3});
 assert.equal(owner.active(),false);assert.equal(retained,true);
 assert.deepEqual(installs.at(-1),[null,null,3]);
 setting.enabled=false;changed(false);
 assert.equal(retained,false);assert.deepEqual(installs.at(-1),[null,null,undefined]);
 assert.equal(installs.length,3);
 owner.frame({key:'p4-backyard',revision:4});
 assert.equal(owner.active(),false);assert.equal(retained,false);
 assert.deepEqual(fetched,['/content/images/wide-p4-backyard.jxl','/content/images/wide-p4-backyard-twig.jxl']);
});

test('widescreen restores each native center up to its edition-specific repaired borders',()=>{
 const stride=1920*3,classicStride=1024*3;
 const source=new Uint8Array(classicStride*768),art=new Uint8Array(1920*1080*4).fill(91);
 const wide=new Uint8Array(stride*1080);
 for(const [key,nativeWidth,nativeHeight] of [
  ['snowscene',1024,766],['snowscenen',1024,766],
  ['southseas',1023,767],['southseasn',1023,767],['southseasr',1023,767],
  ['p4-southseas',1024,768],
  ['p4-backyard',1024,768],
  ['familyroom',1024,768],['p4-familyroom',1023,768],
  ['kitchen',1024,768],['p4-kitchen',1023,768],
 ]){
  source.fill(23);
  fillWideRoomPixels(wide,stride,source,classicStride,art,key);
  for(const value of [23,47]){
   if(value===47){
    // While a new lighting variant decodes, keep the last valid edge artwork.
    source.fill(value);
    fillWideRoomPixels(wide,stride,source,classicStride,null,key);
   }
   const unchanged=new Uint8Array(classicStride).fill(91),corrected=unchanged.slice();
   unchanged.fill(value,0,nativeWidth*3);
   for(let y=0;y<768;y++){
    const i=(1079-y)*stride+448*3;
    assert.deepEqual(wide.subarray(i,i+classicStride),y<nativeHeight?unchanged:corrected,key+' row '+y);
   }
  }
 }
});

test('same-room lighting keeps the desktop wide until a replacement succeeds or definitively fails',async()=>{
 const waits=new Map(),sizes=[],installs=[];
 const view={fetch:url=>new Promise(resolve=>waits.set(url.split('wide-')[1].split('.')[0],resolve)),
  __REFRAMED_DESKTOP_PETZ__:true,__REFRAMED_PETZ_ROOM_RESIZE__:true,location:{assign:url=>sizes.push(url.split('/').at(-1))}};
 const rgba=new Uint8Array(1920*1080*4);
 rgba.set([173,2,249,255]);rgba.set([100,81,62,255],rgba.length-4);
 let installed;
 const doc={defaultView:view,createElement(){throw Error('The decoded backdrop already has native dimensions.');}};
 const workspace={style:{setProperty(){},removeProperty(){}},dataset:{}};
 let changed;const setting={enabled:true,subscribe(fn){changed=fn;}};
 const owner=createBrowserWideRoom({page:{ownerDocument:doc},workspace,setting,refresh(){},decode:async()=>({width:1920,height:1080,rgba}),
  install:(key,pixels)=>{installed=pixels;installs.push([key,Boolean(pixels)]);return Boolean(pixels);}});
 const settle=()=>new Promise(resolve=>setImmediate(resolve));
 const answer=(key,ok)=>waits.get(key)({ok,blob:async()=>({})});
 owner.frame({key:'salon',revision:1});assert.equal(owner.active(),true);
 assert.equal(workspace.dataset.wideRoomLoading,'true');
 answer('salon',true);await settle();
 assert.equal(workspace.dataset.wideRoomLoading,'true');
 owner.frame({key:'salon',revision:1,presented:true});assert.equal(workspace.dataset.wideRoomLoading,undefined);
 assert.strictEqual(installed,rgba);
 assert.deepEqual([...installed.subarray(0,4),...installed.subarray(-4)],[173,2,249,255,100,81,62,255]);
 owner.frame({key:'salonn',revision:2});assert.equal(owner.active(),true);
 answer('salonn',true);await settle();assert.deepEqual(sizes,['wide']);
 owner.frame({key:'salonn',revision:3});assert.equal(owner.active(),true);
 owner.frame({key:'salonr',revision:4});assert.equal(owner.active(),true);
 answer('salonr',false);await settle();assert.equal(owner.active(),false);assert.deepEqual(sizes,['wide','classic']);
 assert.deepEqual(installs,[['salon',true],['salonn',true],['salonr',false]]);
 owner.frame({key:'salon',revision:5});answer('salon',true);await settle();
 owner.frame({key:'salonn',revision:6});setting.enabled=false;changed();
 assert.equal(owner.active(),false);assert.deepEqual(installs.at(-1),[null,false]);
 answer('salonn',true);await settle();assert.equal(owner.active(),false);
 setting.enabled=true;changed();answer('salonn',true);await settle();
 owner.frame({key:'backyard',revision:7});
 assert.equal(owner.active(),true);answer('backyard',true);await settle();assert.equal(owner.active(),true);
 owner.frame({key:'custom',revision:8});
 assert.deepEqual(installs.at(-1),[null,false]);assert.equal(owner.active(),false);
});


test('Family Room fetches the two sash states and the backdrop together and installs their buffers atomically',async()=>{
 const fetches=new Map(),installs=[];
 const view={fetch:url=>new Promise(resolve=>fetches.set(url,resolve))};
 const room=new Uint8Array(1920*1080*4),sashes=new Uint8Array(409*528*4);
 const owner=createBrowserWideRoom({page:{ownerDocument:{defaultView:view}},workspace:roomWorkspace(),
  setting:{enabled:true,subscribe(){}},refresh(){},decode:async bytes=>bytes===room?
   {width:1920,height:1080,rgba:room}:{width:409,height:528,rgba:sashes},
  install:(...args)=>{installs.push(args);return true;}});
 owner.frame({key:'p4-familyroomn',revision:9});
 const base='/content/images/wide-p4-familyroomn';
 assert.deepEqual([...fetches.keys()],[base+'.jxl',base+'-window.jxl']);
 fetches.get(base+'.jxl')({ok:true,blob:async()=>room});
 await new Promise(resolve=>setImmediate(resolve));assert.equal(installs.length,0);
 fetches.get(base+'-window.jxl')({ok:true,blob:async()=>sashes});
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(installs.length,1);assert.equal(installs[0][0],'p4-familyroomn');
 assert.strictEqual(installs[0][1],room);assert.equal(installs[0][2],9);assert.strictEqual(installs[0][3],sashes);
});

test('each wide Kitchen installs its own open fridge sprite, the restored one per lighting state',async()=>{
 const fetches=[],installs=[],backdrop=[],door=[],restoredDoor=[];
 const view={fetch:async url=>{fetches.push(url);return {ok:true,blob:async()=>({})};}};
 const owner=createBrowserWideRoom({page:{ownerDocument:{defaultView:view}},workspace:roomWorkspace(),setting:{enabled:true,subscribe(){}},refresh(){},
  decode:async(_blob,url)=>url.endsWith('/wide-kitchen-fridge-door.jxl')?{width:261,height:366,rgba:door}:
   url.endsWith('fridge-door.jxl')?{width:236,height:397,rgba:restoredDoor}:{width:1920,height:1080,rgba:backdrop},
  install:(...args)=>{installs.push(args);return true;}});
 for(const [index,key] of ['kitchen','kitchenn','p4-kitchen','p4-kitchenn','salon'].entries()){
  owner.frame({key,revision:index+1});await new Promise(resolve=>setImmediate(resolve));
  assert.deepEqual(installs.at(-1),index<4?[key,backdrop,index+1,index<2?door:restoredDoor]:[key,backdrop,index+1]);
  if(index<4)assert.equal(installs.at(-1)[3],index<2?door:restoredDoor);
 }
 assert.deepEqual(fetches.filter(url=>url.endsWith('fridge-door.jxl')),['kitchen','kitchen','p4-kitchen','p4-kitchenn'].map(name=>'/content/images/wide-'+name+'-fridge-door.jxl'));
});

test('restored Snow installs smoke and night goose colours atomically with their matching backdrop',async()=>{
 const requests=[],installs=[],backdrop=[],smoke=[],night=[];
 let finishFixture;
 const view={fetch:async url=>{
  requests.push(url);return {ok:true,blob:async()=>url};
 }};
 const owner=createBrowserWideRoom({page:{ownerDocument:{defaultView:view}},workspace:roomWorkspace(),
  setting:{enabled:true,subscribe(){}},refresh(){},decode:async(_blob,url)=>url.endsWith('-smoke.jxl')||url.endsWith('-fixtures.jxl')?
   new Promise(resolve=>{finishFixture=()=>resolve({width:192,height:url.endsWith('-fixtures.jxl')?322:320,rgba:url.endsWith('-fixtures.jxl')?night:smoke});}):{width:1920,height:1080,rgba:backdrop},
  install:(...args)=>{installs.push(args);return true;}});
 for(const [i,key]of ['p4-snowscene','p4-snowscenen'].entries()){
  owner.frame({key,revision:i+1});await new Promise(resolve=>setImmediate(resolve));
  assert.equal(installs.length,i,'the backdrop waits for its complete matching fixture sheet');
  finishFixture();await new Promise(resolve=>setImmediate(resolve));
  assert.deepEqual(installs.at(-1),[key,backdrop,i+1,i?night:smoke]);
 }
 for(const [i,key]of ['snowscene','snowscenen','p4-snowscenetrn'].entries()){
  owner.frame({key,revision:i+3});await new Promise(resolve=>setImmediate(resolve));
  assert.deepEqual(installs.at(-1),[key,backdrop,i+3]);
 }
 assert.deepEqual(requests.filter(url=>url.endsWith('-smoke.jxl')||url.endsWith('-fixtures.jxl')),
  ['/content/images/wide-p4-snowscene-smoke.jxl','/content/images/wide-p4-snowscenen-fixtures.jxl']);
});

test('invalid Snow smoke atlas dimensions fall back without installing a partial room',async()=>{
 const installs=[],workspace=roomWorkspace();
 const owner=createBrowserWideRoom({page:{ownerDocument:{defaultView:{fetch:async()=>({ok:true,blob:async()=>({})})}}},
  workspace,setting:{enabled:true,subscribe(){}},refresh(){},decode:async(_blob,url)=>url.endsWith('-smoke.jxl')?
   {width:192,height:319,rgba:[]}:{width:1920,height:1080,rgba:[]},install:(...args)=>{installs.push(args);return false;}});
 owner.frame({key:'p4-snowscene',revision:4});await new Promise(resolve=>setImmediate(resolve));
 assert.deepEqual(installs,[['p4-snowscene',null,4]]);assert.equal(owner.active(),false);
});

test('missing or truncated night Snow fixtures do not install a partial lighting state',async()=>{
 for(const missing of [true,false]){
  const installs=[],workspace=roomWorkspace();
  const owner=createBrowserWideRoom({page:{ownerDocument:{defaultView:{fetch:async url=>({ok:!(missing&&url.endsWith('-fixtures.jxl')),blob:async()=>({})})}}},
   workspace,setting:{enabled:true,subscribe(){}},refresh(){},decode:async(_blob,url)=>url.endsWith('-fixtures.jxl')?
    {width:192,height:320,rgba:[]}:{width:1920,height:1080,rgba:[]},install:(...args)=>{installs.push(args);return false;}});
  owner.frame({key:'p4-snowscenen',revision:7});await new Promise(resolve=>setImmediate(resolve));
  assert.deepEqual(installs,[['p4-snowscenen',null,7]]);assert.equal(owner.active(),false);
 }
});

test('restored Back Yard waits for the matching twig layer in each lighting state',async()=>{
 const requests=[],installs=[],backdrop=[],twig=[];let finishTwig;
 const owner=createBrowserWideRoom({page:{ownerDocument:{defaultView:{fetch:async url=>{
  requests.push(url);return {ok:true,blob:async()=>url};
 }}}},workspace:roomWorkspace(),setting:{enabled:true,subscribe(){}},refresh(){},
  decode:async(_blob,url)=>url.endsWith('-twig.jxl')?new Promise(resolve=>{finishTwig=()=>resolve({width:32,height:48,rgba:twig});}):
   {width:1920,height:1080,rgba:backdrop},install:(...args)=>{installs.push(args);return true;}});
 for(const [i,key]of ['p4-backyard','p4-backyardn','p4-backyardr'].entries()){
  owner.frame({key,revision:i+1});await new Promise(resolve=>setImmediate(resolve));
  assert.equal(installs.length,i,'a backdrop cannot install without its twig layer');
  finishTwig();await new Promise(resolve=>setImmediate(resolve));
  assert.deepEqual(installs.at(-1),[key,backdrop,i+1,twig]);
 }
 assert.deepEqual(requests.filter(url=>url.endsWith('-twig.jxl')),['p4-backyard','p4-backyardn','p4-backyardr'].map(key=>'/content/images/wide-'+key+'-twig.jxl'));
});

test('restored Beach installs night and overcast artwork only with its matching lighting lookup',async()=>{
 const requests=[],installs=[],backdrop=[],lighting=[];let finishLighting;
 const owner=createBrowserWideRoom({page:{ownerDocument:{defaultView:{fetch:async url=>{
  requests.push(url);return {ok:true,blob:async()=>url};
 }}}},workspace:roomWorkspace(),setting:{enabled:true,subscribe(){}},refresh(){},
  decode:async(_blob,url)=>url.endsWith('-lighting.jxl')?new Promise(resolve=>{finishLighting=()=>resolve({width:256,height:1,rgba:lighting});}):
   {width:1920,height:1080,rgba:backdrop},install:(...args)=>{installs.push(args);return true;}});
 for(const [i,key]of ['p4-beachn','p4-beachr'].entries()){
  owner.frame({key,revision:i+1});await new Promise(resolve=>setImmediate(resolve));
  assert.equal(installs.length,i);finishLighting();await new Promise(resolve=>setImmediate(resolve));
  assert.deepEqual(installs.at(-1),[key,backdrop,i+1,lighting]);
 }
 for(const [i,key]of ['p4-beach','beachn','beachr'].entries()){
  owner.frame({key,revision:i+3});await new Promise(resolve=>setImmediate(resolve));assert.deepEqual(installs.at(-1),[key,backdrop,i+3]);
 }
 assert.deepEqual(requests.filter(url=>url.endsWith('-lighting.jxl')),['p4-beachn','p4-beachr'].map(key=>'/content/images/wide-'+key+'-lighting.jxl'));
});

test('invalid Beach lighting lookup dimensions fall back without installing a partial room',async()=>{
 const installs=[],owner=createBrowserWideRoom({page:{ownerDocument:{defaultView:{fetch:async()=>({ok:true,blob:async()=>({})})}}},
  workspace:roomWorkspace(),setting:{enabled:true,subscribe(){}},refresh(){},decode:async(_blob,url)=>url.endsWith('-lighting.jxl')?
   {width:255,height:1,rgba:[]}:{width:1920,height:1080,rgba:[]},install:(...args)=>{installs.push(args);return false;}});
 owner.frame({key:'p4-beachn',revision:8});await new Promise(resolve=>setImmediate(resolve));
 assert.deepEqual(installs,[['p4-beachn',null,8]]);assert.equal(owner.active(),false);
});
