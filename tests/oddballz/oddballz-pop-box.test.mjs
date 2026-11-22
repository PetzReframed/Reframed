import test from 'node:test';
import assert from 'node:assert/strict';
import {createOddballzFilmstripPlayer,createOddballzSprite,moveOddballzSprite} from '../../web/oddballz/egg.js';
import {POP_BOX_CLICK_PIXELS,POP_BOX_CLICK_UPDATES,POP_BOX_REPEAT_WAIT,createOddballzPopBoxJukeboxControl,drawOddballzPopBox,pushOddballzPopBoxHead,startOddballzPopBoxSong,tickOddballzPopBox} from '../../web/oddballz/pop-box.js';
import {oddballzPopBoxList,oddballzPopBoxTracks} from '../../web/oddballz/pop-box-tunes.js';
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

// The Pop Box's panel (Petz 5's Music Box window on the Pop Box): what its commands do to the box, the click that
// opens it and Repeat. The window itself is tested in oddballz-toy-options-page.test.mjs, the sound that is heard in
// oddballz-toy-sound-stop.test.mjs.
const told=events=>events.filter(event=>[116,117,118,119].includes(event));
const slack=first=>[...first,...Array(400).fill(50)];

test('the panel reads the tunes through one list: slot in the box, file, shown name and, for the whole list, the tick',()=>{
 const songs=[{filename:'\\songs\\JB_TUNE1.WAV',selected:true},{filename:'\\songs\\Off.wav',selected:false},{filename:'\\songs\\mine.wav',selected:true,label:'My song'}];
 assert.deepEqual(oddballzPopBoxTracks(songs),[{slot:0,filename:'\\songs\\JB_TUNE1.WAV',label:'JB_TUNE1'},{slot:2,filename:'\\songs\\mine.wav',label:'My song'}]);
 assert.deepEqual(oddballzPopBoxTracks(),[]);
 // The panel lists every tune the box has; the ticked ones above are what the box plays by itself.
 assert.deepEqual(oddballzPopBoxList(songs),[{slot:0,filename:'\\songs\\JB_TUNE1.WAV',label:'JB_TUNE1',ticked:true},
  {slot:1,filename:'\\songs\\Off.wav',label:'Off',ticked:false},{slot:2,filename:'\\songs\\mine.wav',label:'My song',ticked:true}]);
 assert.deepEqual(oddballzPopBoxList(),[]);
});

test('panel commands are the box\'s own start and stop: tune, clock, playing word and the creature\'s events',()=>{
 const draws=[50,2,50],{box,w,events,requests,tick}=fixture(draws);w.retail=true;
 const control=createOddballzPopBoxJukeboxControl(box,w),shown=(index,state,repeat='off')=>({available:true,tracks:['FIRST','SECOND','THIRD'],ticked:[true,false,true],index,state,repeat});
 assert.deepEqual(control.snapshot(),shown(0,'stopped'),'no Repeat until a panel gives one: the original');
 // A choice of a ticked track: 72e6 aimed at the tune, then the drop's event.
 assert.deepEqual(control.command('select',2),shown(2,'playing'));
 assert.deepEqual(requests,['clear',{loop:1000,pan:5,pitch:98,volume:70,id:0,filenameFlag:92,filename:'\\songs\\THIRD.WAV'}]);
 assert.deepEqual([box.field7fcb,box.field7fc7,box.field7fc9,events],[2,1,0,[117]]);
 tick();tick();assert.equal(box.field7fc9,2,'the tune\'s clock runs as after a drop');
 // Next wraps to the first ticked tune (the list's rows are the box's slots); the tune that played is told stopped first, and the clock starts again.
 assert.deepEqual(control.command('next'),shown(0,'playing'));
 assert.equal(requests.findLast(r=>r.filename).filename,'\\songs\\FIRST.WAV');
 assert.deepEqual([box.field7fcb,box.field7fc7,box.field7fc9,events],[0,1,0,[117,118,116]]);
 // Pause is the box stopped: no tune held in its middle, the head stays in.
 assert.deepEqual(control.command('pause'),shown(0,'stopped'));
 assert.deepEqual([box.field7fc7,box.field7fc9,box.field7fd1,box.field7fd3,events.at(-1),requests.at(-1)],[0,0,0,0,118,'clear']);
 const sent=events.length;assert.deepEqual(control.command('pause'),shown(0,'stopped'));assert.equal(events.length,sent,'a stopped box is not told again');
 // Play starts the shown tune from its start.
 assert.deepEqual(control.command('play'),shown(0,'playing'));
 assert.deepEqual([box.field7fcb,box.field7fc9,events.at(-1)],[0,0,117]);
 // Repeat is a mode of the list: setting it moves nothing.
 const before=[events.length,requests.length];assert.deepEqual(control.command('repeat',2),shown(0,'playing','one'));assert.deepEqual([events.length,requests.length],before);
 assert.throws(()=>control.command('repeat',3),RangeError);assert.throws(()=>control.command('repeat'),RangeError);
 assert.throws(()=>control.command('select',3),RangeError);assert.throws(()=>control.command('loop'),TypeError);
 assert.deepEqual(draws,[]);
});

test('the list is every tune with its tick: Play, Previous and Next pass an unticked tune, and choosing one plays the original\'s preview without starting the box',()=>{
 const draws=[50,50,50,50],{box,w,cat,events,requests}=fixture(draws);w.retail=true;
 const previews=[],stops=[];w.shelfSound={previewPopBoxTune:(filename,owner)=>previews.push([filename,owner])};cat.sound={stop:()=>stops.push('creature')};
 const control=createOddballzPopBoxJukeboxControl(box,w),tracks=['FIRST','SECOND','THIRD'];
 assert.deepEqual(control.snapshot().ticked,[true,false,true]);
 control.command('play');assert.equal(box.field7fcb,0);
 assert.equal(control.command('next').index,2,'past the unticked SECOND');assert.equal(box.field7fcb,2);
 assert.equal(control.command('previous').index,0,'and back past it');assert.equal(box.field7fcb,0);
 // An unticked row: the playing tune is stopped as Pause stops it, the file is played by Select Tunes' preview on
 // the creature's sound owner, the row is the selected one and the box has not started.
 const sent=requests.length;
 assert.deepEqual(control.command('select',1),{available:true,tracks,ticked:[true,false,true],index:1,state:'stopped',repeat:'off'});
 assert.deepEqual(previews,[['\\songs\\SECOND.WAV',cat.sound]]);
 assert.deepEqual([box.field7fc7,box.field7fcb,events.at(-1)],[0,0,118]);
 assert.equal(requests.slice(sent).some(request=>request.filename),false,'the box admits no tune');
 assert.equal(control.snapshot().index,1,'the row stays selected');assert.deepEqual(stops,[]);
 // Play from an unticked row starts the next ticked tune after it; the preview is ended first.
 assert.deepEqual(control.command('play'),{available:true,tracks,ticked:[true,false,true],index:2,state:'playing',repeat:'off'});
 assert.deepEqual([stops,box.field7fcb,box.field7fc7],[['creature'],2,1]);
 control.command('pause');assert.deepEqual(stops,['creature'],'no preview is left to end');
 // In a creature's hold the box is left as it is and the preview is still heard; in the hand too.
 box.holder=cat;const told=events.length;control.command('select',1);assert.equal(previews.length,2);assert.equal(events.length,told);
 box.holder=null;
 // With no tune ticked the panel stays (it is where a tune is ticked) and the three commands say what is missing.
 for(const row of w.shell.popBoxTunes)row.selected=false;
 assert.deepEqual(control.snapshot().ticked,[false,false,false]);
 for(const action of ['play','next','previous'])assert.throws(()=>control.command(action),/Tick a tune for the Pop Box to play/);
 assert.deepEqual(draws,[]);
});

test('a tune the panel started ends as a dropped one does: Song Length, the lid, the head and event 119',()=>{
 const {box,w,head,events,requests,tick}=fixture([50,1]);w.retail=true;w.shell.popBoxSongLength=0;
 const control=createOddballzPopBoxJukeboxControl(box,w);
 control.command('play');
 assert.deepEqual([box.field7fc7,box.field7fc9],[1,0]);
 // The Jingle's 100 updates have passed: the next one ends the tune (the draw of 1 opens the lid).
 box.field7fc9=100;
 tick();assert.deepEqual([box.field7fc7,box.field7fd1,box.field7fd3],[0,1,0]);assert.equal(control.snapshot().state,'stopped');
 tick();assert.deepEqual([box.field7fd1,box.field7fd3,head.holder],[0,1,null]);
 assert.deepEqual(events,[117,119,[119,-1]]);assert.equal(requests.at(-1).id,56);
});

test('the panel leaves a box in the hand alone, refuses one a creature carries, and is absent for a box in the Shelf or without tunes',()=>{
 const {box,w,cat,events,requests}=fixture([]);w.retail=true;
 const control=createOddballzPopBoxJukeboxControl(box,w);
 box.held=1;box.field7fc7=1;
 assert.equal(control.snapshot().state,'stopped','a box in the hand is silent');
 for(const action of ['play','next','previous','pause'])control.command(action);control.command('select',2);
 assert.deepEqual([events,requests,box.field7fc7],[[],[],1],'its drop starts its next tune');
 box.held=0;box.field7fc7=0;box.holder=cat;
 assert.equal(control.snapshot().available,true);
 for(const action of ['play','pause','next'])assert.throws(()=>control.command(action),/Put the Pop Box in the playpen/);
 assert.equal(control.command('repeat',1).repeat,'all');assert.deepEqual([events,requests],[[],[]]);
 // Back in the Shelf (by the hand or by Cleanup: the Shelf holds it) there is no panel: an open one closes.
 box.holder=w.resolveSprite(1);
 assert.deepEqual(control.snapshot(),{available:false});assert.deepEqual(control.command('play'),{available:false});
 assert.deepEqual(control.command('select',1),{available:false},'not even the preview');
 box.holder=null;assert.equal(control.snapshot().available,true);
 const tunes=w.shell.popBoxTunes;w.shell.popBoxTunes=[];
 assert.deepEqual(control.snapshot(),{available:false});assert.deepEqual(control.command('play'),{available:false});
 w.shell.popBoxTunes=tunes;w.brain=null;assert.deepEqual(control.snapshot(),{available:false});
 assert.deepEqual([events,requests],[[],[]]);
});

// The hand as 1130:0ed6 leaves it for the box's update: held set on the press, cleared on the release.
function hand(f){
 const {box,w}=f,resolve=w.resolveSprite,opened=[];
 w.resolveSprite=id=>id===30?{showTip(){}}:resolve(id);w.openPopBoxPanel=()=>opened.push(box.holder);
 const update=()=>{f.tick();box.was={...box.was,held:box.held,heldRight:box.heldRight,holder:box.holder};};
 const at=(x,y)=>{w.shell.x[0]=x;w.shell.y[0]=y;};
 at(box.middle.x,box.middle.y);
 return{opened,update,at,press(){box.held=1;update();},release(){box.held=0;update();}};
}

test('a click on the Pop Box opens its panel after the drop, and the box is grabbed and dropped as without it',()=>{
 const f=fixture(slack([])),{box,events}=f,h=hand(f);
 h.press();
 assert.deepEqual(events,[[4,1],111],'the grab: the hand closes, event 111');assert.deepEqual(h.opened,[]);
 h.update();h.update();
 h.release();
 assert.deepEqual(h.opened,[null],'once, on the release, for a box standing in the playpen');
 assert.deepEqual(events.slice(2),[[0,0],117],'the drop starts the next tune and tells the creature');
 assert.equal(box.field7fc7,1);
 // A second click on the playing box: the grab stops the tune (118), the drop starts the next.
 h.press();h.release();
 assert.deepEqual(told(events),[117,118,117]);assert.equal(h.opened.length,2);
});

test('a drag, a long hold, the right button and a box taken from the Shelf open no panel',()=>{
 const drag=fixture(slack([])),d=hand(drag),x=drag.box.middle.x,y=drag.box.middle.y;
 d.press();d.at(x+POP_BOX_CLICK_PIXELS,y-POP_BOX_CLICK_PIXELS);d.update();d.at(x+POP_BOX_CLICK_PIXELS+1,y);d.update();d.at(x,y);d.release();
 assert.deepEqual(d.opened,[],'the hand went farther than a click and came back');assert.equal(drag.box.field7fc7,1,'the drop still starts its tune');
 const near=fixture(slack([])),n=hand(near);
 n.press();n.at(near.box.middle.x+POP_BOX_CLICK_PIXELS,near.box.middle.y);n.release();assert.equal(n.opened.length,1,'a hand that stays within the click\'s pixels');
 const long=fixture(slack([])),l=hand(long);
 l.press();for(let i=0;i<POP_BOX_CLICK_UPDATES;i++)l.update();l.release();assert.deepEqual(l.opened,[]);
 const quick=fixture(slack([])),q=hand(quick);
 q.press();for(let i=0;i<POP_BOX_CLICK_UPDATES-1;i++)q.update();q.release();assert.equal(q.opened.length,1);
 const right=fixture(slack([])),r=hand(right);
 right.box.heldRight=1;r.update();right.box.heldRight=0;r.update();assert.deepEqual(r.opened,[]);
 const shelved=fixture(slack([])),s=hand(shelved);
 shelved.box.was.holder=shelved.w.resolveSprite(1);
 s.press();s.release();assert.deepEqual(s.opened,[],'the press that takes the box out of the Shelf is not a click on a standing box');
});

test('Repeat follows a tune the panel started after its own end: all starts the next ticked tune, one the same, off none',()=>{
 for(const [mode,next] of [[1,2],[2,0],[0,null]]){
  const f=fixture(slack([50,0])),{box,w,events,requests,tick}=f;w.retail=true;w.shell.popBoxSongLength=0;
  const control=createOddballzPopBoxJukeboxControl(box,w);
  control.command('repeat',mode);control.command('play');assert.equal(box.field7fcb,0);
  // The tune ends by Song Length; the draw of 0 arms the box (cue 57, event 118): the original's end, untouched.
  box.field7fc9=100;tick();
  assert.deepEqual([box.field7fc7,box.field7fcf,requests.at(-1).id,told(events)],[0,1,57,[117,118]]);
  let waited=0;while(!box.field7fc7&&waited<POP_BOX_REPEAT_WAIT+10){tick();waited++;}
  if(next===null){assert.equal(box.field7fc7,0);assert.deepEqual(told(events),[117,118]);continue;}
  assert.ok(waited>=POP_BOX_REPEAT_WAIT-2&&waited<=POP_BOX_REPEAT_WAIT,'the reset cue is left its time: '+waited);
  assert.deepEqual([box.field7fc7,box.field7fcb,box.field7fcf],[1,next,1],'started by 72e6 on the box as its end left it');
  assert.deepEqual(told(events),[117,118,117],'the creature is told of the end and of the new start');
  assert.equal(requests.findLast(r=>r.filename).filename,next?'\\songs\\THIRD.WAV':'\\songs\\FIRST.WAV');
  // Repeat off before the next end stops the list.
  control.command('repeat',0);box.field7fc9=100;tick();for(let i=0;i<POP_BOX_REPEAT_WAIT+10;i++)tick();
  assert.equal(box.field7fc7,0);
 }
});

test('Repeat waits for the head: the lid opens with event 119, then the next tune plays with the head out and ends with the stop',()=>{
 const f=fixture(slack([50,1])),{box,w,head,events,requests,tick}=f;w.retail=true;w.shell.popBoxSongLength=0;
 const control=createOddballzPopBoxJukeboxControl(box,w);
 control.command('repeat',1);control.command('play');
 box.field7fc9=100;tick();assert.deepEqual([box.field7fc7,box.field7fd1],[0,1]);
 tick();assert.deepEqual([box.field7fd3,head.holder],[1,null]);
 const popped=requests.findLastIndex(r=>r.id===56);assert.ok(popped>=0);
 let waited=0;while(!box.field7fc7&&waited<POP_BOX_REPEAT_WAIT+10){tick();waited++;}
 assert.ok(waited>=POP_BOX_REPEAT_WAIT-2,'counted from the head\'s release: '+waited);
 assert.deepEqual([box.field7fc7,box.field7fcb,box.field7fd3],[1,2,1]);assert.deepEqual(told(events),[117,119,117]);
 assert.ok(requests.findLastIndex(r=>r.filename)>popped);
 // With the head out the tune ends with the box's stop (cue 96, event 118), and the list goes on.
 box.field7fc9=100;tick();assert.deepEqual([box.field7fc7,requests.at(-1).id,told(events).at(-1)],[0,96,118]);
 waited=0;while(!box.field7fc7&&waited<POP_BOX_REPEAT_WAIT+10){tick();waited++;}
 assert.deepEqual([box.field7fc7,box.field7fcb],[1,0]);
});

test('Repeat leaves a tune the hand started alone, and the hand takes the box back from the list',()=>{
 const f=fixture(slack([0])),{box,w,tick}=f;w.retail=true;w.shell.popBoxSongLength=0;
 const control=createOddballzPopBoxJukeboxControl(box,w);
 control.command('repeat',1);
 startOddballzPopBoxSong(box,w);box.field7fc9=100;tick();assert.equal(box.field7fcf,1);
 for(let i=0;i<POP_BOX_REPEAT_WAIT+10;i++)tick();
 assert.equal(box.field7fc7,0,'a dropped box plays once, as in the original');
 const g=fixture(slack([50,0])),h=hand(g);g.w.retail=true;g.w.shell.popBoxSongLength=0;
 const list=createOddballzPopBoxJukeboxControl(g.box,g.w);
 list.command('repeat',1);list.command('play');g.box.field7fc9=100;h.update();assert.equal(g.box.field7fc7,0);
 // Grabbed while the list waits and held past the wait: nothing starts in the hand, and the drop is the original's.
 h.at(0,0);h.press();for(let i=0;i<POP_BOX_REPEAT_WAIT+10;i++)h.update();
 assert.equal(g.box.field7fc7,0);
});
