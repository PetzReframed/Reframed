import assert from 'node:assert/strict';
import test from 'node:test';
import {fillWideRoomPixels} from '../../web/petz/native-wide-room.js';
import {createBrowserWideRoom,wideRoomPlacement} from '../../web/petz/browser-wide-room.js';

const roomWorkspace=()=>({style:{setProperty(){},removeProperty(){}},dataset:{}});

test('native phone mode cancels wide artwork and restores it without changing the saved preference',async()=>{
 const installs=[],fetches=[],setting={enabled:true,subscribe(){}},workspace=roomWorkspace();let finish;
 const owner=createBrowserWideRoom({page:{ownerDocument:{defaultView:{fetch:async url=>{fetches.push(url);return{ok:true,blob:async()=>({})};}}}},workspace,setting,
  refresh(){},decode:()=>new Promise(resolve=>{finish=resolve;}),install:(key,pixels)=>{installs.push(key);return Boolean(pixels);}});
 owner.frame({key:'arabia'});await new Promise(resolve=>setImmediate(resolve));
 owner.setPhoneNative(true);finish({width:1920,height:1080,rgba:[]});await new Promise(resolve=>setImmediate(resolve));
 assert.equal(owner.active(),false);assert.equal(owner.phoneDimensions(),null);assert.deepEqual(installs,[null]);assert.equal(setting.enabled,true);
 owner.frame({key:'circus'});await new Promise(resolve=>setImmediate(resolve));assert.equal(fetches.length,1);
 owner.setPhoneNative(false);await new Promise(resolve=>setImmediate(resolve));finish({width:1920,height:1080,rgba:[]});await new Promise(resolve=>setImmediate(resolve));
 assert.equal(owner.active(),true);assert.equal(installs.at(-1),'circus');assert.equal(setting.enabled,true);
 owner.phoneViewport(null,0.5);assert.equal(owner.viewport(),null);assert.equal(workspace.dataset.wideRoomReduced,'true');
});

test('desktop displays native pixels, clipping the added sides equally and the extra floor first',()=>{
 assert.deepEqual(wideRoomPlacement(1920,1102,22),{scale:1,cropLeft:0,width:1920,height:1102});
 assert.deepEqual(wideRoomPlacement(2560,1440,22),{scale:1,cropLeft:0,width:1920,height:1102});
 assert.deepEqual(wideRoomPlacement(1280,900,22),{scale:1,cropLeft:320,width:1280,height:900});
 assert.deepEqual(wideRoomPlacement(1024,790,22),{scale:1,cropLeft:448,width:1024,height:790});
});

test('short desktop and phone crop the room before scaling below the Playpen minimum',()=>{
 const small=wideRoomPlacement(1280,598,22);
 assert.deepEqual(small,{scale:1,cropLeft:320,width:1280,height:598});
 const phone=wideRoomPlacement(480,600,22);
 assert.equal(phone.scale,480/556);assert.equal(phone.cropLeft,682);
 assert.equal(phone.width,480);assert.equal(phone.height,600);
 assert.deepEqual(wideRoomPlacement(800,522,22,1020,718),{scale:1,cropLeft:110,width:800,height:522});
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
 assert.deepEqual(fetched,['/content/images/wide-circus.jxl','/content/images/wide-p4-circus.jxl','/content/images/wide-p4-circus-fixtures.jxl','/content/images/wide-p4-toycloset.jxl']);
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

test('stock Kitchen paintings replace the center as well as the appliance extensions',()=>{
 const stride=1920*3,sourceStride=1024*3;
 const center=new Uint8Array(sourceStride*768).fill(71),out=new Uint8Array(stride*1080);
 const art=new Uint8Array(1920*1080*4);
 const paint=(x,y,rgba)=>art.set(rgba,(y*1920+x)*4);
 const pixel=(x,y)=>Array.from(out.slice((1079-y)*stride+x*3,(1079-y)*stride+x*3+3));
 paint(447,188,[72,39,11,255]);paint(448,188,[0,0,0,255]);paint(1468,182,[51,22,85,255]);
 for(const key of ['kitchen','kitchenn']){
  fillWideRoomPixels(out,stride,center,sourceStride,art,key);
  assert.deepEqual(pixel(447,188),[11,39,72]);assert.deepEqual(pixel(448,188),[0,0,0]);
  assert.deepEqual(pixel(449,188),[0,0,0]);assert.deepEqual(pixel(1468,182),[85,22,51]);
 }
 fillWideRoomPixels(out,stride,center,sourceStride,art,'p4-familyroom');
 assert.deepEqual(pixel(1468,182),[71,71,71]);
 paint(448,0,[0,0,0,255]);
 fillWideRoomPixels(out,stride,center,sourceStride,art,'kitchen');
 assert.deepEqual(pixel(448,188),[0,0,0]);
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
 for(const key of ['p4-clothescloset',null]){
  fillWideRoomPixels(out,stride,center,sourceStride,art,key);
  assert.deepEqual(pixel(1465,128),[71,71,71]);
 }
 for(const key of ['beach','p4-beachn','p4-beachr']){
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

test('restored Circus uses complete interior and intro paintings without altering the original bitmap',()=>{
 const stride=1920*3,sourceStride=1024*3;
 const center=new Uint8Array(sourceStride*768).fill(71),out=new Uint8Array(stride*1080);
 const art=new Uint8Array(1920*1080*4).fill(173);
 const pixel=(x,y)=>Array.from(out.slice((1079-y)*stride+x*3,(1079-y)*stride+x*3+3));
 const points=[[0,0],[447,400],[448,0],[448,178],[700,400],[1471,767],[1472,400],[700,768],[1919,1079]];
 points.forEach(([x,y],i)=>art.set([i+1,i+21,i+41,255],(y*1920+x)*4));
 for(const key of ['circus','circusn','p4-circus','p4-circusn','p4-circustrn']){
  fillWideRoomPixels(out,stride,center,sourceStride,art,key);
  points.forEach(([x,y],i)=>assert.deepEqual(pixel(x,y),[i+41,i+21,i+1],key+' '+x+','+y));
  assert.deepEqual(pixel(1000,500),[173,173,173]);
 }
 assert.equal(center.every(value=>value===71),true);
 // Missing widescreen art keeps the original center in both room sets.
 for(const [key,picture] of [['p4-circus',null],['p4-circustrn',null],['circus',null]]){
  fillWideRoomPixels(out,stride,center,sourceStride,picture,key);
  for(let y=0;y<768;y++){
   const at=(1079-y)*stride+448*3,src=(767-y)*sourceStride;
   assert.deepEqual(out.subarray(at,at+sourceStride),center.subarray(src,src+sourceStride));
  }
 }
});

test('restored Wild West and South Seas intro draw complete paintings while Classic retains the original bitmap',()=>{
 const stride=1920*3,sourceStride=1024*3;
 const center=new Uint8Array(sourceStride*768).fill(71),out=new Uint8Array(stride*1080);
 const art=new Uint8Array(1920*1080*4).fill(173);
 const pixel=(x,y)=>Array.from(out.subarray((1079-y)*stride+x*3,(1079-y)*stride+x*3+3));
 const points=[[0,0],[447,140],[448,0],[700,140],[1000,400],[1471,767],[1472,400],[448,768],[1919,1079]];
 points.forEach(([x,y],i)=>art.set([i+1,i+21,i+41,255],(y*1920+x)*4));
 for(const key of ['wildwest','wildwestn','p4-wildwest','p4-wildwestn','p4-wildwesttrn','p4-southseastrn']){
  fillWideRoomPixels(out,stride,center,sourceStride,art,key);
  points.forEach(([x,y],i)=>assert.deepEqual(pixel(x,y),[i+41,i+21,i+1],key+' '+x+','+y));
  assert.equal(out.includes(71),false,'no original center pixels are pasted over the complete painting');
 }
 assert.equal(center.every(value=>value===71),true,'the original bitmap remains unchanged');
 for(const [key,picture] of [['p4-wildwest',null],['p4-wildwesttrn',null],['p4-southseastrn',null],['wildwest',null]]){
  fillWideRoomPixels(out,stride,center,sourceStride,picture,key);
  for(let y=0;y<768;y++){
   const at=(1079-y)*stride+448*3,src=(767-y)*sourceStride;
   assert.deepEqual(out.subarray(at,at+sourceStride),center.subarray(src,src+sourceStride));
  }
 }
 assert.equal(center.every(value=>value===71),true);
});

test('restored South Seas Island artwork replaces marked border and stone or foliage join pixels by day and is whole in other light',()=>{
 const stride=1920*3,sourceStride=1024*3;
 const center=new Uint8Array(sourceStride*768).fill(71),out=new Uint8Array(stride*1080);
 const art=new Uint8Array(1920*1080*4),expected=center.slice();
 const paint=(x,y,rgba)=>art.set(rgba,(y*1920+x)*4);
 const pixel=(x,y)=>Array.from(out.slice((1079-y)*stride+x*3,(1079-y)*stride+x*3+3));
 // The darker outer edges and the narrow native strips where stones and foliage cross the frame.
 for(const [x,y,rgb] of [
  [448,158,[66,107,132]],[448,400,[181,156,116]],[448,767,[144,132,107]],[1471,767,[215,118,110]],
  [449,324,[173,167,125]],[1470,484,[72,83,68]],[1471,484,[111,134,104]],
  [1471,18,[48,86,39]],[1471,156,[49,79,26]],
 ]){
  paint(x,y,[...rgb,255]);
  expected.set([rgb[2],rgb[1],rgb[0]],(767-y)*sourceStride+(x-448)*3);
 }
 // Unmarked pixels beside the repairs and in the center retain the native picture.
 for(const [x,y] of [[700,400],[450,324],[1470,100],[1471,157]])paint(x,y,[1,2,3,0]);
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
 // The Petz 5 South Seas uses its complete painting too.
 fillWideRoomPixels(out,stride,center,sourceStride,art,'southseas');
 assert.deepEqual(pixel(448,400),[116,156,181]);
 paint(448,0,[0,0,0,255]); // Older RGB-only packs have an opaque native center.
 fillWideRoomPixels(out,stride,center,sourceStride,art,'p4-southseas');
 assert.deepEqual(pixel(448,400),[71,71,71]);assert.deepEqual(pixel(1471,767),[71,71,71]);
});

test('both Snow room sets and the restored intro use complete backdrops',()=>{
 const stride=1920*3,sourceStride=1024*3;
 const center=new Uint8Array(sourceStride*768).fill(71),out=new Uint8Array(stride*1080);
 const art=new Uint8Array(1920*1080*4).fill(173);
 const pixel=(x,y)=>Array.from(out.slice((1079-y)*stride+x*3,(1079-y)*stride+x*3+3));
 const points=[[0,0],[447,400],[448,0],[700,400],[1471,21],[1471,50],[1471,767],[1472,400],[700,768],[1919,1079]];
 points.forEach(([x,y],i)=>art.set([i+1,i+21,i+41,255],(y*1920+x)*4));
 for(const key of ['snowscene','snowscenen','p4-snowscene','p4-snowscenen','p4-snowscenetrn']){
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
  for(const y of [0,21,50,765])assert.deepEqual(pixel(700,y),[173,173,173]);
  assert.deepEqual(pixel(700,400),[44,24,4]);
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

test('both Adoption Centers use complete paintings while restored Back Yard retains its native center',()=>{
 const stride=1920*3,sourceStride=1024*3;
 const center=new Uint8Array(sourceStride*768).fill(71),out=new Uint8Array(stride*1080);
 const art=new Uint8Array(1920*1080*4).fill(173);
 art.set([12,34,56,255],(400*1920+800)*4);
 const at=(1079-400)*stride+800*3,pixel=()=>[...out.subarray(at,at+3)];
 for(const key of ['adoptioncenter','adoptioncentern','adoptioncenterr','p4-adoptioncenter','p4-adoptioncentern','p4-adoptioncenterr']){
  fillWideRoomPixels(out,stride,center,sourceStride,art,key);
  assert.deepEqual(pixel(),[56,34,12]);
 }
 for(const key of ['p4-backyard']){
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

test('restored widescreen centers and missing-art fallbacks keep their repaired borders',()=>{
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
    const complete=value===23&&!key.startsWith('p4-');
    assert.deepEqual(wide.subarray(i,i+classicStride),!complete&&y<nativeHeight?unchanged:corrected,key+' row '+y);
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

test('restored Circus waits for the same machine matte in both lighting states',async()=>{
 const installs=[],requests=[],mask=[],art=[];let finish;
 const view={fetch:async url=>{requests.push(url);return{ok:true,blob:async()=>url};}};
 const owner=createBrowserWideRoom({page:{ownerDocument:{defaultView:view}},workspace:roomWorkspace(),setting:{enabled:true,subscribe(){}},refresh(){},
  decode:async(_blob,url)=>url.endsWith('-fixtures.jxl')?new Promise(resolve=>{finish=()=>resolve({width:640,height:384,rgba:mask});}):{width:1920,height:1080,rgba:art},
  install:(...args)=>{installs.push(args);return true;}});
 for(const [i,key]of ['p4-circus','p4-circusn'].entries()){
  owner.frame({key,revision:i+1});await new Promise(resolve=>setImmediate(resolve));assert.equal(installs.length,i);
  finish();await new Promise(resolve=>setImmediate(resolve));assert.deepEqual(installs.at(-1),[key,art,i+1,mask]);
 }
 assert.equal(requests.filter(url=>url==='/content/images/wide-p4-circus-fixtures.jxl').length,2);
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

test('restored Beach and Wild West install artwork only with their matching lighting lookup',async()=>{
 const requests=[],installs=[],backdrop=[],lighting=[];let finishLighting;
 const owner=createBrowserWideRoom({page:{ownerDocument:{defaultView:{fetch:async url=>{
  requests.push(url);return {ok:true,blob:async()=>url};
 }}}},workspace:roomWorkspace(),setting:{enabled:true,subscribe(){}},refresh(){},
  decode:async(_blob,url)=>url.endsWith('-lighting.jxl')?new Promise(resolve=>{finishLighting=()=>resolve({width:256,height:1,rgba:lighting});}):
   {width:1920,height:1080,rgba:backdrop},install:(...args)=>{installs.push(args);return true;}});
 for(const [i,key]of ['p4-beachn','p4-beachr','p4-wildwestn'].entries()){
  owner.frame({key,revision:i+1});await new Promise(resolve=>setImmediate(resolve));
  assert.equal(installs.length,i);finishLighting();await new Promise(resolve=>setImmediate(resolve));
  assert.deepEqual(installs.at(-1),[key,backdrop,i+1,lighting]);
 }
 for(const [i,key]of ['p4-beach','beachn','beachr','p4-wildwest'].entries()){
  owner.frame({key,revision:i+4});await new Promise(resolve=>setImmediate(resolve));assert.deepEqual(installs.at(-1),[key,backdrop,i+4]);
 }
 assert.deepEqual(requests.filter(url=>url.endsWith('-lighting.jxl')),['p4-beachn','p4-beachr','p4-wildwestn'].map(key=>'/content/images/wide-'+key+'-lighting.jxl'));
});

for(const key of ['p4-beachn','p4-wildwestn'])test(`invalid ${key} lighting lookup dimensions fall back without installing a partial room`,async()=>{
 const installs=[],owner=createBrowserWideRoom({page:{ownerDocument:{defaultView:{fetch:async()=>({ok:true,blob:async()=>({})})}}},
  workspace:roomWorkspace(),setting:{enabled:true,subscribe(){}},refresh(){},decode:async(_blob,url)=>url.endsWith('-lighting.jxl')?
   {width:255,height:1,rgba:[]}:{width:1920,height:1080,rgba:[]},install:(...args)=>{installs.push(args);return false;}});
 owner.frame({key,revision:8});await new Promise(resolve=>setImmediate(resolve));
 assert.deepEqual(installs,[[key,null,8]]);assert.equal(owner.active(),false);
});

for(const desktop of [false,true])test(`cropped room presentation reports the visible physical area in ${desktop?'desktop':'browser'} windows`,()=>{
 const menu={offsetHeight:22,style:{}},client={clientWidth:1020,clientHeight:718,parentElement:{querySelector:()=>menu},getBoundingClientRect:()=>({left:2,top:48})};
 const files={style:{}};
 const workspace={...roomWorkspace(),querySelector:selector=>selector.includes('local-files')?files:client,getBoundingClientRect:()=>({left:0,top:0})};
 let notices=0;
 const view={__REFRAMED_DESKTOP_PETZ__:desktop},page={ownerDocument:{defaultView:view},style:{}},viewport={style:{}};
 const owner=createBrowserWideRoom({page,viewport,workspace,setting:{enabled:false,subscribe(){}},refresh(){},onViewport:()=>notices++});
 const arrange=(width,height)=>owner.arrange({width,height,phone:false,style:(el,values)=>Object.assign(el.style,values)});
 arrange(800,522);
 assert.deepEqual(owner.viewport(),{left:110,top:0,right:910,bottom:500,wide:false});
 assert.equal(workspace.style.left,'-112px');assert.equal(workspace.style.top,'-26px');
 assert.deepEqual(files.style,{left:'112px',top:'26px',right:'auto',bottom:'auto',width:'800px',height:'522px'});
 assert.equal(menu.style.marginLeft,'110px');assert.equal(menu.style.width,'800px');
 assert.equal(viewport.style.margin,desktop?'0':'0 0 0 0px','a full-height crop must not add page overflow');
 assert.equal(notices,1);arrange(800,522);assert.equal(notices,1);
 menu.offsetHeight=0;arrange(800,522);assert.equal(owner.viewport().bottom,522);assert.equal(notices,2);
 assert.equal(arrange(1400,900),null);assert.equal(owner.viewport(),null);assert.equal(notices,3);
 const fit=arrange(390,600);
 for(const [offset,size] of [['left','width'],['top','height']]){
  assert.ok(Math.abs(parseFloat(files.style[offset])*fit.scale+parseFloat(workspace.style[offset]))<1e-6);
  assert.ok(Math.abs(parseFloat(files.style[size])*fit.scale-fit[size])<1e-6);
 }
 assert.notEqual(menu.style.transform,'none');
 assert.equal(menu.style.zIndex,'1','the scaled menu stacking context stays above the canvas so dropdowns receive taps');
});

test('a wide room shown below one screen pixel per room pixel is smoothed instead of losing rows and columns',()=>{
 const workspace={...roomWorkspace(),querySelector:()=>null,getBoundingClientRect:()=>({left:0,top:0})};
 const view={devicePixelRatio:1},page={ownerDocument:{defaultView:view},style:{}};
 const owner=createBrowserWideRoom({page,viewport:{style:{}},workspace,setting:{enabled:true,subscribe(){}},refresh(){}});
 const reduced=(ratio,width,height,phone=false)=>{
  view.devicePixelRatio=ratio;owner.arrange({width,height,phone,style:(el,values)=>Object.assign(el.style,values)});
  return workspace.dataset.wideRoomReduced;
 };
 assert.equal(reduced(0.9,1914,1014),undefined,'a classic room keeps its own presentation');
 owner.frame({key:'kitchen',revision:1},false);assert.equal(owner.active(),true);
 assert.equal(reduced(1,1600,960),undefined,'one screen pixel per room pixel stays exact');
 assert.equal(reduced(1.25,1536,760),undefined,'an enlarged room keeps nearest-neighbour edges');
 assert.equal(reduced(2,480,600,true),undefined,'a phone room scaled below the Playpen minimum is still enlarged on a dense screen');
 assert.equal(reduced(1,480,600,true),'true','the same room on a standard screen is reduced');
 assert.equal(reduced(0.9,1914,1014),'true','a page zoomed out to 90% would lose every tenth row and column');
 owner.frame({key:null,revision:2});assert.equal(owner.active(),false);
 assert.equal(workspace.dataset.wideRoomReduced,undefined,'leaving the wide room clears the flag');
});

test('transient server restart errors retry in-flight and load wide room without falling back to classic',async()=>{
 const installs=[];let calls=0;
 const view={fetch:async()=>{
  calls++;
  if(calls<=2)return{ok:false,status:503};
  return{ok:true,blob:async()=>({})};
 }};
 const owner=createBrowserWideRoom({page:{ownerDocument:{defaultView:view}},workspace:roomWorkspace(),setting:{enabled:true,subscribe(){}},
  refresh(){},decode:async()=>({width:1920,height:1080,rgba:[]}),install:(key,pixels,revision)=>{installs.push([key,Boolean(pixels),revision]);return Boolean(pixels);},
  retryDelays:[0,0,0],recoveryDelays:[5000]});
 owner.frame({key:'arabia',revision:1});
 await new Promise(resolve=>setImmediate(resolve));
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(calls,3);
 assert.equal(owner.active(),true);
 assert.deepEqual(installs,[['arabia',true,1]]);
});

test('sustained server outage falls back to classic and automatically restores widescreen without toggling the option',async()=>{
 const timers=new Map(),listeners=new Map(),installs=[],workspace=roomWorkspace();
 let nextId=1,available=false,calls=0;
 const view={
  fetch:async()=>{
   calls++;
   if(!available)return{ok:false,status:502};
   return{ok:true,blob:async()=>({})};
  },
  setTimeout(fn,delay){const id=nextId++;timers.set(id,{fn,delay});return id;},
  clearTimeout(id){timers.delete(id);},
  addEventListener(type,fn){if(!listeners.has(type))listeners.set(type,new Set());listeners.get(type).add(fn);},
  removeEventListener(type,fn){listeners.get(type)?.delete(fn);},
 };
 const setting={enabled:true,subscribe(){}};
 const owner=createBrowserWideRoom({page:{ownerDocument:{defaultView:view}},workspace,setting,
  refresh(){},decode:async()=>({width:1920,height:1080,rgba:[]}),install:(key,pixels,revision)=>{installs.push([key,Boolean(pixels),revision]);return Boolean(pixels);},
  retryDelays:[0],recoveryDelays:[5000,10000]});
 const flush=async()=>{for(let i=0;i<5;i++)await new Promise(resolve=>setImmediate(resolve));};

 owner.frame({key:'circus',revision:2});
 await flush();
 assert.equal(calls,2,'initial attempt plus one in-flight retry');
 assert.equal(owner.active(),false,'falls back cleanly to classic during outage');
 assert.equal(setting.enabled,true,'widescreen setting stays enabled');
 assert.deepEqual(installs,[['circus',false,2]]);
 assert.equal(timers.size,1,'background recovery timer is armed');
 assert.equal(listeners.get('online')?.size,1,'online listener is armed');

 // First scheduled recovery still hits 502: stays classic without flickering and backs off.
 const [[firstId,firstTimer]]=timers.entries();
 assert.equal(firstTimer.delay,5000);
 timers.delete(firstId);
 firstTimer.fn();
 await flush();
 assert.equal(calls,3);
 assert.equal(owner.active(),false);
 assert.deepEqual(installs,[['circus',false,2]],'classic room is not reinstalled on continued outage');
 assert.equal(timers.size,1);
 assert.equal(timers.values().next().value.delay,10000);

 // Server comes back up and reachability probe calls retry(): widescreen restores automatically.
 available=true;
 owner.retry();
 await flush();
 assert.equal(calls,4);
 assert.equal(owner.active(),true);
 assert.deepEqual(installs,[['circus',false,2],['circus',true,2]]);
 assert.equal(timers.size,0);
 assert.equal(listeners.get('online')?.size,0,'online listener is removed once recovered');
 owner.frame({key:'circus',revision:2,presented:true});
 assert.equal(workspace.dataset.wideRoomLoading,undefined);
 assert.equal(workspace.dataset.wideRoomPresentedKey,'circus');
});

test('leaving the room or disabling widescreen cancels pending background recovery',async()=>{
 const timers=new Map(),listeners=new Map();
 let nextId=1,enabled=true;const subscribers=[];
 const view={
  fetch:async()=>{throw new TypeError('network down');},
  setTimeout(fn,delay){const id=nextId++;timers.set(id,{fn,delay});return id;},
  clearTimeout(id){timers.delete(id);},
  addEventListener(type,fn){if(!listeners.has(type))listeners.set(type,new Set());listeners.get(type).add(fn);},
  removeEventListener(type,fn){listeners.get(type)?.delete(fn);},
 };
 const setting={get enabled(){return enabled;},subscribe(fn){subscribers.push(fn);}};
 const owner=createBrowserWideRoom({page:{ownerDocument:{defaultView:view}},workspace:roomWorkspace(),setting,
  refresh(){},install:()=>false,retryDelays:[],recoveryDelays:[5000]});
 const flush=async()=>{for(let i=0;i<4;i++)await new Promise(resolve=>setImmediate(resolve));};

 owner.frame({key:'arabia',revision:1});
 await flush();
 assert.equal(timers.size,1);
 assert.equal(listeners.get('online')?.size,1);

 // Disabling widescreen cancels pending recovery timer and online listener.
 enabled=false;subscribers.forEach(fn=>fn());
 assert.equal(timers.size,0);
 assert.equal(listeners.get('online')?.size,0);

 // Re-enabling arms again, and room transition cancels it too.
 enabled=true;subscribers.forEach(fn=>fn());
 await flush();
 assert.equal(timers.size,1);
 owner.frame({key:null,revision:2,transition:true});
 assert.equal(timers.size,0);
 assert.equal(listeners.get('online')?.size,0);
});

test('permanent 404 still falls back immediately with zero retries and no recovery timer',async()=>{
 const timers=new Map();let nextId=1,calls=0;
 const view={
  fetch:async()=>{calls++;return{ok:false,status:404};},
  setTimeout(fn,delay){const id=nextId++;timers.set(id,{fn,delay});return id;},
  clearTimeout(id){timers.delete(id);},
 };
 const owner=createBrowserWideRoom({page:{ownerDocument:{defaultView:view}},workspace:roomWorkspace(),setting:{enabled:true,subscribe(){}},
  refresh(){},install:()=>false,retryDelays:[0,0],recoveryDelays:[5000]});
 owner.frame({key:'arabia',revision:1});
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(calls,1);
 assert.equal(owner.active(),false);
 assert.equal(timers.size,0);
});
