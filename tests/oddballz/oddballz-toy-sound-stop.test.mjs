// A Pop Box tune must not outlive the box's own stop. The toys end their sound
// through Physical +1c4 (1130:1ffb): the sound player's +1c (1018:1f02, which
// silences every sample of the device and draws rand) and then +18 (1f44, the
// queue is emptied). The tune is admitted with loop 1000, which 1018:1580 holds
// to 100 repeats, so on the mixing output only that stop ends it.
// The stage here is made of port code and made-up sounds: no game files.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createOddballzFilmstripPlayer,createOddballzSprite,moveOddballzSprite} from '../../web/oddballz/egg.js';
import {createOddballzPopBoxJukeboxControl,startOddballzPopBoxSong,tickOddballzPopBox} from '../../web/oddballz/pop-box.js';
import {initializeJackHead,playOddballzPhysicalSound,stopOddballzPhysicalSound} from '../../web/oddballz/physical-owner.js';
import {oddballzLinkSprite} from '../../web/oddballz/toy-copies.js';
import {createOddballzShelfSound} from '../../web/oddballz/shelf-sound.js';
import {createOddballzSoundOwner} from '../../web/oddballz/sound-queue.js';

// A plain 8-bit mono Wave of 22,050 Hz: a 44-byte header, then the samples.
function wave(samples){
 const bytes=new Uint8Array(44+samples).fill(128),view=new DataView(bytes.buffer);
 const text=(at,word)=>{for(let i=0;i<4;i++)bytes[at+i]=word.charCodeAt(i);};
 text(0,'RIFF');view.setUint32(4,36+samples,true);text(8,'WAVE');text(12,'fmt ');view.setUint32(16,16,true);
 view.setUint16(20,1,true);view.setUint16(22,1,true);view.setUint32(24,22050,true);view.setUint32(28,22050,true);
 view.setUint16(32,1,true);view.setUint16(34,8,true);text(36,'data');view.setUint32(40,samples,true);
 return bytes;
}
// The three HMI calls (sound-wave.js createOddballzMixerDevice) on the test's clock.
function mixer(now){
 const playing=new Map();
 const finish=handle=>{const {done}=playing.get(handle);playing.delete(handle);done();};
 return {running:true,playing,playWave:()=>1,samplesPlaying:()=>playing.size,
  startSample(sample,done){
   const frames=Math.min(sample.field10,sample.bytes.length-0x2c);
   let handle=0;while(playing.has(handle))handle++;
   playing.set(handle,{sample,end:now()+(sample.field34+1)*frames*1000/sample.field38,done});
   return handle;
  },
  stopAllSamples(){for(const handle of [...playing.keys()])finish(handle);},
  // One sample, while that handle still plays it (sound-wave.js stopSample): an owner that stops only its own.
  stopSample(handle,sample){if(playing.get(handle)?.sample===sample)finish(handle);},
  advance(){for(const handle of [...playing.keys()])if(playing.get(handle).end<=now())finish(handle);}};
}

function stage(){
 const clock={ms:1000},random={draws:0,next(){this.draws++;return 7;}};
 const tune=wave(22050),cue=wave(2205),output=mixer(()=>clock.ms);
 const table=new TextEncoder().encode('Sounds root path=Sounds\r\n'+Array.from({length:100},(_,i)=>'S'+i+'.WAV\r\n').join(''));
 const playback=createOddballzShelfSound({table,bytes:new Map([56,57,96,98,99].map(id=>['S'+id+'.WAV',cue])),
  popBoxSongs:new Map([['\\songs\\TUNE.WAV',tune]])},output,random,()=>clock.ms);
 const shell=playback.bindShell({active:true,rightDouble:[0],x:[0,0],y:[0,0],popBoxSongLength:0,
  popBoxTunes:[{filename:'\\songs\\TUNE.WAV',selected:true}]});
 const size={width:400,height:400},shelf=createOddballzSprite(1),limbo=createOddballzSprite(4);
 const box=createOddballzSprite(20),head=createOddballzSprite(37),cat=createOddballzSprite(8),events=[];
 const frames=['TakeOutA','DroppedA','DroppedB','DroppedC','GrabbedA','GrabbedB','PlayLoopA','HeadA','PopA','PopA1'].map((name,index)=>
  ({index,name,flags:name==='PopA'?0:4,left:0,top:0,right:4,bottom:4,width:4,height:4,stride:4,pixels:new Uint8Array(16).fill(index+1)}));
 box.player=createOddballzFilmstripPlayer({frames,named:name=>frames.find(frame=>frame.name===name)});
 initializeJackHead(box,{next:()=>0});
 box.sound=createOddballzSoundOwner(playback.soundContext.shared,{...playback.soundContext,random});
 box.sound.setup(table,'');
 head.holder=limbo;head.updateFrame=()=>{};
 const w={stage:size,shell,cat,random,resolveSprite:id=>({1:shelf,4:limbo,30:{showTip(){}},37:head})[id],
  cursor(){},event:id=>events.push(id),brain:{recordEvent(){}}};
 moveOddballzSprite(box,200,200,size);moveOddballzSprite(cat,20,20,size);
 const sounding=()=>[...output.playing.values()].map(({sample})=>sample.bytes===tune?'tune':'cue');
 // One stage update: 30 ms, ended samples report, the box's own tick.
 function tick(){
  clock.ms+=30;output.advance();
  tickOddballzPopBox(box,w);
  box.was={...box.was,held:box.held,heldRight:box.heldRight,holder:box.holder};
 }
 // Another Pop Box of the same playpen with its own sound owner and head (toy-copies.js), and any other owner of
 // the device (a creature's voice).
 const owner=()=>{const made=createOddballzSoundOwner(playback.soundContext.shared,{...playback.soundContext,random});made.setup(table,'');return made;};
 function twin(){
  const other=createOddballzSprite(20),otherHead=createOddballzSprite(37);
  other.player=createOddballzFilmstripPlayer({frames,named:name=>frames.find(frame=>frame.name===name)});
  initializeJackHead(other,{next:()=>0});
  other.sound=owner();
  otherHead.holder=limbo;otherHead.updateFrame=()=>{};
  oddballzLinkSprite(other,otherHead);
  moveOddballzSprite(other,320,200,size);
  return other;
 }
 return {box,w,cat,shelf,events,random,output,sounding,tick,clock,twin,owner};
}
// The box plays on the floor: the tune sounds once, however often 5ce6 queues it again.
function playing(){
 const s=stage();
 startOddballzPopBoxSong(s.box,s.w);
 assert.deepEqual(s.sounding(),['tune']);
 assert.equal([...s.output.playing.values()][0].sample.field34,100,'1018:1580 holds loop 1000 to 100 repeats');
 for(let i=0;i<20;i++)s.tick();
 assert.deepEqual(s.sounding(),['tune'],'the tune queued again every update does not start a second time');
 assert.equal(s.box.field7fc7,1);
 return s;
}

test('Pop Box tune stops when the box goes back to the Shelf, and nothing starts while it is there',()=>{
 const s=playing(),{box,shelf}=s,draws=s.random.draws;
 box.holder=shelf;
 s.tick();
 assert.deepEqual(s.sounding(),['cue'],'only the put-away sound (99) is left');
 assert.equal(s.random.draws,draws+4,'three draws of the head set-up (1158:5a42) and the one of 1018:1f02');
 assert.equal(s.events.at(-1),110);
 for(let i=0;i<200;i++)s.tick();
 assert.deepEqual(s.sounding(),[]);
 assert.equal(box.sound.count,0);
});

test('Pop Box tune stops when the hand takes the box and when the song time is up',()=>{
 const taken=playing();
 taken.box.held=1;
 taken.tick();
 assert.deepEqual(taken.sounding(),[],'a pick-up stops the tune and plays nothing');
 assert.deepEqual(taken.events.slice(-2),[118,111]);

 const timed=playing(),{box,cat}=timed;
 box.holder=cat;box.was.holder=cat;box.field7fc9=100;
 timed.tick();
 assert.deepEqual([box.field7fc7,box.field7fc9,timed.events.at(-1)],[0,0,118]);
 assert.deepEqual(timed.sounding(),['cue'],'the closing sound (96) replaces the tune');
 for(let i=0;i<40;i++)timed.tick();
 assert.deepEqual(timed.sounding(),[]);
});

test('Physical +1c4 silences a looped sample that emptying the queue alone would leave',()=>{
 const s=playing(),{box}=s;
 box.sound.clear();
 assert.deepEqual(s.sounding(),['tune'],'1f44 only empties the queue');
 stopOddballzPhysicalSound(box);
 assert.deepEqual(s.sounding(),[]);
 assert.equal(s.output.samplesPlaying(),0);
});

// The panel (pop-box.js createOddballzPopBoxJukeboxControl) on the box's real sound owner and the mixing output.
test('the panel\'s Play, Pause and track changes are heard as the box does them, and the tune still ends by Song Length',()=>{
 const s=stage(),{box}=s;s.w.retail=true;
 const control=createOddballzPopBoxJukeboxControl(box,s.w);
 assert.equal(control.command('play').state,'playing');
 assert.deepEqual(s.sounding(),['tune']);assert.deepEqual(s.events,[117]);
 for(let i=0;i<10;i++)s.tick();
 assert.deepEqual(s.sounding(),['tune']);
 assert.equal(control.command('pause').state,'stopped');
 assert.deepEqual(s.sounding(),[],'Pause silences the tune and plays no cue');assert.equal(s.events.at(-1),118);
 for(let i=0;i<10;i++)s.tick();
 assert.deepEqual(s.sounding(),[],'a stopped box queues nothing');assert.equal(box.sound.count,0);
 control.command('next');assert.deepEqual(s.sounding(),['tune']);
 control.command('select',0);
 assert.deepEqual(s.sounding(),['tune'],'a change of tune leaves one tune sounding');
 assert.deepEqual(s.events.slice(-3),[117,118,117]);
 // Jingle: after 100 updates the lid opens (the fixed draw is not the 1 in 5 reset) and the head comes out.
 for(let i=0;i<140;i++)s.tick();
 assert.equal(s.sounding().includes('tune'),false);
 assert.deepEqual([box.field7fc7,box.field7fd3],[0,1]);assert.ok(s.events.includes(119));
});

test('Repeat all is heard as pop, a pause for the cue, then the next tune with the head out',()=>{
 const s=stage(),{box}=s;s.w.retail=true;
 const control=createOddballzPopBoxJukeboxControl(box,s.w);
 control.command('repeat',1);control.command('play');
 let updates=0;while(!box.field7fd3&&updates<140){s.tick();updates++;}
 assert.equal(box.field7fd3,1,'the head came out by Song Length');
 assert.deepEqual(s.sounding(),['cue'],'the pop cue, the tune stopped by the release');
 updates=0;while(!box.field7fc7&&updates<60){s.tick();updates++;}
 assert.equal(box.field7fc7,1);assert.ok(updates>=20,'the cue had its time: '+updates);
 assert.deepEqual(s.sounding(),['tune'],'one tune, the cue over');
 assert.deepEqual(s.events.filter(event=>[117,119].includes(event)),[117,119,117]);
});

// Several Pop Boxes (web/oddballz/toy-copies.js). The original's stop of a sound owner silences the whole device,
// which the one box keeps. A box that has copies stops only the samples it started (stage-contents.js gives every
// sprite of a copied type sound.ownSamplesOnly), as each of Petz 5's Music Boxes stops its own song.
test('two Pop Boxes sound their tunes together, also the same tune, and a start or a stop of one cuts neither the other nor another owner\'s sound',()=>{
 // What the original's stop does with two boxes: the second box's start silences the first box's tune.
 const plain=stage(),second=plain.twin();
 startOddballzPopBoxSong(plain.box,plain.w);startOddballzPopBoxSong(second,plain.w);
 assert.deepEqual(plain.sounding(),['tune'],'with the device-wide stop one tune is left of two starts');

 const s=stage(),{box,w,output,clock}=s,other=s.twin(),voice={sound:s.owner()};
 for(const each of [box,other])each.sound.ownSamplesOnly=()=>true;
 const tick=()=>{
  clock.ms+=30;output.advance();
  for(const each of [box,other]){tickOddballzPopBox(each,w);each.was={...each.was,held:each.held,heldRight:each.heldRight,holder:each.holder};}
 };
 startOddballzPopBoxSong(box,w);startOddballzPopBoxSong(other,w);
 assert.deepEqual(s.sounding(),['tune','tune'],'each box started its own sample of the one tune file');
 for(let i=0;i<20;i++)tick();
 assert.deepEqual(s.sounding(),['tune','tune'],'both play on, each queued again by its own box every update');
 // Another owner's sound (a creature's voice is one) while both play.
 playOddballzPhysicalSound(voice,98,w.shell);
 assert.deepEqual(s.sounding().sort(),['cue','tune','tune']);
 // The hand takes the second box: its tune stops, and nothing else does.
 other.held=1;tick();
 assert.deepEqual(s.sounding().sort(),['cue','tune'],'the first box\'s tune and the other owner\'s sound go on');
 assert.deepEqual([box.field7fc7,s.events.slice(-2)],[1,[118,111]]);
 for(let i=0;i<20;i++)tick();
 assert.deepEqual(s.sounding(),['tune'],'the first box still plays after the cue has ended');
 // The first box taken too: silence.
 box.held=1;tick();
 assert.deepEqual(s.sounding(),[]);
});
