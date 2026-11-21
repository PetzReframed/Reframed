import test from 'node:test';
import assert from 'node:assert/strict';
import {createOddballzFilmstripPlayer,createOddballzSprite,moveOddballzSprite} from '../../web/oddballz/egg.js';
import {drawOddballzPopBox,pushOddballzPopBoxHead,startOddballzPopBoxSong,tickOddballzPopBox} from '../../web/oddballz/pop-box.js';
import {initializeJackHead,putOddballzPhysicalInLimbo} from '../../web/oddballz/physical-owner.js';

function fixture(draws=[]){
 const stage={width:400,height:400},shelf=createOddballzSprite(1),limbo=createOddballzSprite(4);
 const box=createOddballzSprite(20),head=createOddballzSprite(37),cat=createOddballzSprite(8),events=[],requests=[],updates=[];
 const frames=['TakeOutA','DroppedA','DroppedB','DroppedC','GrabbedA','GrabbedB','PlayLoopA','HeadA','PopA','PopA1'].map((name,index)=>
  ({index,name,flags:name==='PopA'?0:4,left:0,top:0,right:4,bottom:4,width:4,height:4,stride:4,pixels:new Uint8Array(16).fill(index+1)}));
 const strip={frames,named:name=>frames.find(f=>f.name===name)};
 box.player=createOddballzFilmstripPlayer(strip);initializeJackHead(box,{next:()=>0});
 // +1c4 (1130:1ffb) stops the device before it empties the queue: oddballz-toy-sound-stop.test.mjs follows the stops.
 box.sound={requestDefaults:{field3a:0,field3c:5,field40:98,field44:70},stop(){},clear:()=>requests.push('clear'),
  admit:r=>requests.push({...r}),enqueue:bytes=>requests.push(bytes.slice())};
 head.holder=limbo;head.updateFrame=(...args)=>updates.push(args);
 const w={stage,shell:{rightDouble:[0],x:[0,0],y:[0,0],popBoxSongLength:1,
  popBoxTunes:['FIRST','SECOND','THIRD'].map((name,i)=>({filename:'\\songs\\'+name+'.WAV',selected:i!==1}))},
  cat,resolveSprite:id=>({1:shelf,4:limbo,37:head})[id],random:{next:()=>draws.shift()??assert.fail('unexpected Pop Box random draw')},
  cursor:(...args)=>events.push(args),event:id=>events.push(id),brain:{recordEvent:(...args)=>events.push(args)}};
 moveOddballzSprite(box,200,200,stage);
 return {box,w,cat,head,events,requests,updates,tick:()=>tickOddballzPopBox(box,w)};
}

test('Pop Box direct play advances past its randomized slot and scans only enabled filenames',()=>{
 const draws=[0],{box,w,requests}=fixture(draws);box.field7fd5=1;
 startOddballzPopBoxSong(box,w);
 assert.deepEqual(requests,['clear',{loop:1000,pan:5,pitch:98,volume:70,id:0,filenameFlag:92,filename:'\\songs\\THIRD.WAV'}]);
 assert.deepEqual([box.field7fcb,box.field7fc7,box.field7fc9,draws],[2,1,0,[]]);
 w.shell.popBoxTunes.forEach(row=>{row.selected=false;});box.field7fd5=0;box.field7fc9=12;
 startOddballzPopBoxSong(box,w);assert.equal(requests.length,3);assert.equal(box.field7fc9,12);
});

test('Pop Box hand release starts a song and the next free tick queues its complete original filename request',()=>{
 const draws=[20],{box,tick,events,requests,updates}=fixture(draws);
 box.was.held=1;box.field7fd5=1;box.field7fcb=0;
 tick();
 assert.deepEqual(events,[[0,0],117]);assert.equal(box.player.strip.frames[box.player.current].name,'DroppedA');
 assert.equal(requests[1].filename,'\\songs\\THIRD.WAV');assert.equal(box.field7fc9,0);
 box.was.held=0;tick();
 const bytes=requests.at(-1),v=new DataView(bytes.buffer);
 assert.equal(bytes.length,0x110);
 assert.deepEqual([v.getInt16(0,true),v.getInt32(2,true),v.getInt32(6,true),v.getInt32(10,true),v.getInt16(14,true)],[1000,5,98,70,0]);
 assert.equal(String.fromCharCode(...bytes.slice(16,bytes.indexOf(0,16))),'\\songs\\THIRD.WAV');
 assert.equal(box.field7fc9,1);assert.equal(updates.length,2);assert.deepEqual(draws,[]);
});

test('Pop Box song length uses strict 100, 300 and 600 tick limits and retains its single random choice',()=>{
 for(const [choice,limit,draws] of [[0,100,[]],[1,300,[]],[2,600,[]],[3,600,[2]]]){
  const {box,w,cat,tick,events,requests}=fixture(draws);
  box.holder=box.was.holder=cat;box.field7fc7=1;box.field7fc9=limit-1;w.shell.popBoxSongLength=choice;
  tick();assert.equal(box.field7fc7,1);assert.equal(box.field7fc9,limit);assert.equal(box.field7fcd,choice===3?2:-1);
  tick();assert.deepEqual([box.field7fc7,box.field7fc9,events,requests.at(-1).id,draws],[0,0,[118],96,[]]);
 }
});

test('an armed Pop Box waits at 70 pixels and opens on a closer creature or a distant player pickup',()=>{
 for(const trigger of ['approach','pickup']){
  const {box,w,cat,head,events,requests,tick}=fixture([0]);
  putOddballzPhysicalInLimbo(head,1,w);
  w.shell.popBoxSongLength=0;box.field7fc7=1;box.field7fcb=0;box.field7fc9=100;
  const tip=[];const resolve=w.resolveSprite;
  w.resolveSprite=id=>id===30?{showTip:n=>tip.push(n)}:resolve(id);
  // The zero remainder at 1158:6032 arms the lid instead of popping it.
  tick();
  assert.deepEqual([box.field7fcf,box.field7fd1,box.field7fd3,requests.at(-1).id,events],[1,0,0,57,[118]]);
  cat.middle={x:box.middle.x+70,y:box.middle.y};tick();
  assert.deepEqual([box.field7fcf,box.field7fd1,head.shown],[1,0,0]);
  if(trigger==='approach'){cat.middle.x=box.middle.x+69;}
  else{
   cat.middle={x:0,y:0};w.shell.x[0]=box.middle.x;w.shell.y[0]=box.middle.y;
   box.held=1;
  }
  tick();
  assert.deepEqual([box.field7fcf,box.field7fd1,box.field7fd3,box.player.current],[0,1,0,8]);
  assert.deepEqual(tip,trigger==='pickup'?[0x2343]:[]);
  assert.ok(head.holder,'the independent head stays in Limbo on the lid-opening frame');
  box.was.held=box.held;w.shell.x[1]=w.shell.x[0];w.shell.y[1]=w.shell.y[0];tick();
  assert.deepEqual([box.field7fd1,box.field7fd3,head.holder,head.shown],[0,1,null,1]);
  assert.deepEqual(events.slice(-2),[119,[119,-1]]);
 }
});

test('Pop Box ending a Jingle advances PopA to its launch frame before exposing the independent spring head',()=>{
 const draws=[1,99],{box,w,head,tick,events,requests}=fixture(draws);
 w.shell.popBoxSongLength=0;box.field7fc7=1;box.field7fcb=0;box.field7fc9=100;
 tick();assert.deepEqual([box.field7fd1,box.field7fd3,box.player.current],[1,0,8]);assert.ok(head.holder);
 tick();assert.deepEqual([box.field7fd1,box.field7fd3,box.field7fad,head.holder,head.shown],[0,1,1,null,1]);
 assert.deepEqual(events,[119,[119,-1]]);assert.equal(requests.at(-1).id,56);
 const surface={width:256,height:256,pixels:new Uint8Array(256*256)};
 drawOddballzPopBox(box,w,surface,253);assert.equal(box.field7fad,0);
 assert.equal(surface.pixels[box.rect.top*surface.width+box.rect.left],10);
 const y=box.field7f89;tick();assert.ok(box.field7f89<y);assert.deepEqual(draws,[]);
 box.field7f91=0;box.field7f99=3;pushOddballzPopBoxHead(box,4,Math.PI/2);
 assert.ok(Math.abs(box.field7f99-5)<1e-6);
});
