import test from 'node:test';
import assert from 'node:assert/strict';
import {drawOddballzShelf,createOddballzSurface} from '../../web/oddballz/playpen.js';
import * as shelfContents from '../../web/oddballz/shelf-contents.js';
import {bindOddballzGeneralOptions} from '../../web/oddballz/app.js';

function fixture(){
 const names=['ShlfA','ShlfB','Shlf_FnlA','BarsA','BarsB','GJarA','GJarB','SwchA','SwchB','ViewA'];
 const frames=names.map((name,index)=>({name,index,left:20+index,top:25,right:21+index,bottom:26,width:1,height:1,
  stride:4,pixels:Uint8Array.of(index+1,0,0,0)}));
 const strip={frames,named:name=>frames.find(f=>f.name===name)??assert.fail('unexpected '+name)};
 const home=new Int16Array(25);home[7]=1;home[9]=1;
 const slots=Array.from({length:25},(_,i)=>({left:3+i,top:3,right:4+i,bottom:4}));
 const owner={field7f73:1,field7f77:1,field825f:1,field8265:1,player:{current:1,strip},
  contents:{lights:1,home,slots,funnel:{left:1,top:1}},buttonFrameOffsets:new Int16Array(13)};
 const surface=createOddballzSurface(24,6),place={x:0,y:0};
 const draw=(options={})=>drawOddballzShelf(surface,strip,{clear:253,place,home,owner,...options});
 return {draw,owner,surface,at:(x,y)=>surface.pixels[y*surface.width+x]};
}
test('retail shelf paints the active base, jar and bars frames at their published destinations and draws the away Flavor slot',()=>{
 const f=fixture();f.draw();
 assert.deepEqual([f.at(0,0),f.at(1,1),f.at(10,3),f.at(12,3),f.at(15,3)],[2,3,5,7,10]);
 f.surface.pixels.fill(0);f.owner.contents.home[9]=0;f.owner.field8265=0;f.draw();
 assert.deepEqual([f.at(10,3),f.at(12,3),f.at(15,3)],[4,0,10]);
});
test('retail shelf with lights off paints only SwchB in the published switch slot',()=>{
 const f=fixture();f.owner.contents.lights=0;f.draw();
 assert.equal(f.at(13,3),9);assert.deepEqual([...f.surface.pixels].filter(Boolean),[9]);
});

test('open crate positions its tray number relative to the Shelf before drawing the toy controls',()=>{
 const f=fixture(),locations=[];
 const drawEggTrayNumber=(surface,tray,x,y)=>{
  assert.equal(surface,f.surface);locations.push([tray,x,y]);
  surface.pixels[3*surface.width+15]=244;
 };
 const draw=tray=>f.draw({tray,place:{x:5,y:-2},drawEggTrayNumber});
 draw(9);assert.equal(f.at(15,3),10);
 draw(10);f.owner.contents.lights=0;draw(1);
 f.owner.field7f77=0;draw(2);f.owner.field7f77=1;f.owner.field7f73=0;draw(3);
 assert.deepEqual(locations,[[9,134,57],[10,131,57],[1,134,57]]);
});

function coverWorld(){
 const {owner}=fixture(),cues=[];
 Object.assign(owner,{field825b:0,field825d:5,field825f:0,field8261:0,field8263:7,field8265:0,
  fieldaf:1,fieldb1:0,fieldb3:0,fieldb5:0,fieldb7:0,fieldb9:0,fieldbb:0});
 const shell={field436:0,field438:0,field43a:0,field43c:0,x:[-1],y:[-1]};
 return {shelf:owner,shell,held:0,cues,shelfSound:{irisOpen(){cues.push('open');},irisClose(){cues.push('close');}}};
}
test('Close Grubz Hole from General Options closes the open shelf iris until the hand returns',()=>{
 const w=coverWorld();w.scene={};w.foodOwners=[];
 const form=new EventTarget(),button=new EventTarget(),grub=Object.assign(new EventTarget(),{focus(){}});
 const dialog={querySelector:()=>form,show(){this.open=true;},close(){this.open=false;}};
 const nodes={'oddballz-general':button,'odd-general-dialog':dialog,'odd-general-grub':grub,
  'odd-general-grub-row':{},'odd-general-tips-row':{},'odd-general-cancel':new EventTarget()};
 bindOddballzGeneralOptions({getElementById:id=>nodes[id]},w);
 const tick=()=>shelfContents.tickOddballzShelfCovers(w);
 for(let i=0;i<4;i++)tick();
 assert.deepEqual([w.shelf.field825f,w.shell.field438,w.cues],[4,1,['open']]);
 // The box applies as it is ticked (the window has no OK).
 button.dispatchEvent(new Event('click'));grub.checked=true;grub.dispatchEvent(new Event('change'));tick();
 assert.deepEqual([w.shelf.field825f,w.shell.field438,w.cues],[3,0,['open','close']]);
 w.shell.x[0]=12;w.shell.y[0]=3;tick();
 // Reversing from frame 3 restores availability immediately and silently.
 assert.deepEqual([w.shelf.field825f,w.shell.field438,w.cues],[4,1,['open','close']]);
 w.shell.x[0]=-1;w.shell.y[0]=-1;
 for(let frame=3;frame>=0;frame--){
  tick();assert.deepEqual([w.shelf.field825f,w.shell.field438],[frame,0]);
 }
 assert.deepEqual(w.cues,['open','close','close']);
 w.shell.x[0]=12;w.shell.y[0]=3;tick();
 assert.deepEqual([w.shelf.field825f,w.shell.field438,w.cues],[1,1,['open','close','close','open']]);
});
test('default jar opens over four ticks; Bars opens on inclusive hover and closes on exit',()=>{
 const w=coverWorld(),s=w.shelf,h=w.shell;
 const tick=()=>shelfContents.tickOddballzShelfCovers(w);
 tick();assert.deepEqual([s.field825f,s.field825b,h.field438,s.field8265,s.field8261,h.field43c],[1,1,1,0,0,0]);
 assert.deepEqual(w.cues,['open']);
 assert.deepEqual([s.fieldb5,s.fieldb7,s.fieldb9,s.fieldbb],[12,3,13,4]);
 h.x[0]=11;h.y[0]=4;
 for(let n=0;n<7;n++)tick();
 assert.deepEqual([s.field825f,s.field8265,h.field43c,s.field8261],[4,6,1,1]);assert.deepEqual(w.cues,['open','open']);
 w.held=1;h.field436=1;h.x[0]=12;h.y[0]=3;tick();
 assert.deepEqual([s.field825f,s.field8265,h.field438,h.field43c],[4,5,1,0]);assert.equal(w.cues.at(-1),'close');
 h.x[0]=0;tick();assert.equal(s.field825f,3);assert.equal(h.field438,0);assert.equal(w.cues.at(-1),'close');
});

test('Auto-feed in General Options opens the stocked dispenser while the pointer stays away',()=>{
 const w=coverWorld(),s=w.shelf;w.scene={};w.retail=true;w.foodOwners=[];w.slimeFood={type:24};
 const form=new EventTarget(),button=new EventTarget(),feed=Object.assign(new EventTarget(),{focus(){}}),cancel=new EventTarget();
 const dialog={querySelector:()=>form,show(){this.open=true;},close(){this.open=false;}};
 const nodes={'oddballz-general':button,'odd-general-dialog':dialog,'odd-general-feed':feed,
  'odd-general-feed-row':{hidden:true},'odd-general-tips-row':{},'odd-general-cancel':cancel};
 const writes=[];w.scene.writeToyOptions=changes=>writes.push([...changes]);
 bindOddballzGeneralOptions({getElementById:id=>nodes[id]},w);
 const tick=()=>shelfContents.tickOddballzShelfCovers(w);
 w.shell.field436=1;assert.equal(s.contents.home[7],1);
 const change=checked=>{feed.checked=checked;feed.dispatchEvent(new Event('change'));};
 // Ticked, then Cancel before an update: the row was saved at once and Cancel saves it back, so nothing opens.
 button.dispatchEvent(new Event('click'));assert.equal(nodes['odd-general-feed-row'].hidden,false);
 assert.equal(feed.checked,false);change(true);assert.equal(w.shell.field43a,1);cancel.dispatchEvent(new Event('click'));
 tick();assert.deepEqual([s.field8265,w.shell.field43c,w.shell.field43a,writes],[0,0,0,[[[48,1]],[[48,0]]]]);
 // Ticked and kept: Enter closes the window and the dispenser opens.
 button.dispatchEvent(new Event('click'));assert.equal(feed.checked,false);change(true);
 form.dispatchEvent(new Event('submit',{cancelable:true}));
 for(let frame=1;frame<=6;frame++){tick();assert.deepEqual([s.field8265,w.shell.field43c],[frame,1]);}
 button.dispatchEvent(new Event('click'));assert.equal(feed.checked,true);change(false);
 form.dispatchEvent(new Event('submit',{cancelable:true}));tick();
 assert.deepEqual([s.field8265,w.shell.field43c,w.cues],[5,0,['open','close']]);
 assert.deepEqual(writes,[[[48,1]],[[48,0]],[[48,1]],[[48,0]]]);
});
test('native cover sound admission precedes the offset and availability stores, and away Bars opens automatically',()=>{
 const w=coverWorld(),s=w.shelf,h=w.shell,error=Error('sound');
 w.shelfSound.irisOpen=()=>{throw error;};
 assert.throws(()=>shelfContents.tickOddballzShelfCovers(w),e=>e===error);
 assert.deepEqual([s.field825f,s.field825b,h.field438,s.field8265],[0,0,0,0]);
 w.shelfSound.irisOpen=()=>w.cues.push('open');s.contents.home[7]=0;w.held=1;
 shelfContents.tickOddballzShelfCovers(w);assert.deepEqual(w.cues,['open','open']);
 assert.deepEqual([s.field8265,s.field8261,h.field43c],[1,1,1]);
});
