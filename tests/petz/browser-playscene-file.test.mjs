import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync,readdirSync} from 'node:fs';
import {join} from 'node:path';
import {readEditorPlayscene,editorPlaysceneFileName,EditorPlaysceneError,EDITOR_PLAYSCENE_LIMITS} from '../../web/petz/browser-playscene-file.js';
import {buildEditorPlayscene,fullEditorPlayscene,playsceneBox as box,playsceneBmp as bmp,playsceneIcon as icon,playsceneWave as wave,playsceneImaWave as ima,playsceneMsWave as ms,playsceneRiff as riff,playsceneWaveFormat as format} from './playscene-fixture.mjs';

const REASONS=new Set(['size','header','truncated','trailing','text','count','value','outline','horizon','picture','icon','sound','sound-missing']);
// The file is refused for exactly this reason (and, when given, about this part).
const refused=(bytes,reason,part=null)=>assert.throws(()=>readEditorPlayscene(bytes),error=>{assert.ok(error instanceof EditorPlaysceneError,String(error?.stack??error));assert.equal(error.reason,reason,error.message);if(part!==null)assert.ok(error.detail.includes(part),error.message);return true;});
const sprite=(pictures,more={})=>({interactions:[{points:box(1,1,9,9),sprite:{pictures,...more}}]});
const sound=(bytes,name='Bird1.wav')=>({sounds:[{name,bytes}]});
const edit=(bytes,work)=>{const copy=bytes.slice();work(copy,new DataView(copy.buffer));return copy;};

test('reads the empty scene the Editor saves and a scene with one of everything',()=>{
 const empty=readEditorPlayscene(buildEditorPlayscene());
 assert.deepEqual(empty.objects,{ledges:0,mouseholes:0,below:0,above:0,interactions:0,paths:0});assert.equal(empty.icon,null);assert.equal(empty.backdrop,null);assert.equal(empty.pictures,0);assert.deepEqual(empty.sounds,[]);
 const bytes=fullEditorPlayscene(),full=readEditorPlayscene(bytes);
 assert.deepEqual(full.objects,{ledges:1,mouseholes:1,below:1,above:1,interactions:2,paths:2});
 assert.deepEqual(full.icon,{width:32,height:32,bits:8});assert.deepEqual(full.backdrop,{width:64,height:48,bits:24});assert.equal(full.pictures,6);
 assert.deepEqual(full.sounds,['Bird1.wav','Loop 01.WAV','Click.wav','Ocean1.wav','Loop 05.WAV']);
 // Each embedded copy by the file name the playscene recorded for it, and where its bytes lie.
 assert.deepEqual(full.files.map(f=>[f.kind,f.name]),[['icon','C:\\Uploads\\icon.bmp'],['picture','C:\\Uploads\\frame1.bmp'],['picture','C:\\Uploads\\frame2.bmp'],['picture','C:\\Uploads\\bird.bmp'],['picture','C:\\Uploads\\bird2.bmp'],['picture','C:\\Uploads\\bird3.bmp'],['picture','C:\\Uploads\\backdrop.bmp'],['sound','Bird1.wav'],['sound','Loop 01.WAV'],['sound','Click.wav'],['sound','Ocean1.wav'],['sound','Loop 05.WAV']]);
 const part=n=>{const f=full.files[n];return bytes.subarray(f.start,f.start+f.length);};
 assert.deepEqual(part(0),icon(32,32,8));assert.deepEqual(part(6),bmp(64,48,24));assert.deepEqual(part(1),bmp(20,12,24,{seed:1}));assert.deepEqual(part(7),wave());assert.deepEqual(part(11),ms());
 assert.equal(full.size,bytes.length);assert.equal(full.author,'Tester');assert.equal(full.name,'Garden');assert.equal(full.description,'A corner for flowers.\r\nSecond line.');
 // The bytes are only read.
 const before=bytes.slice();readEditorPlayscene(bytes);assert.deepEqual(bytes,before);
 // A view into a larger buffer reads the same.
 const padded=new Uint8Array(bytes.length+64);padded.set(bytes,32);assert.deepEqual(readEditorPlayscene(padded.subarray(32,32+bytes.length)),full);
});

test('every shortened copy of a scene is refused, and never by anything but the reader',()=>{
 const bytes=fullEditorPlayscene(),seen=new Map();
 for(let n=0;n<bytes.length;n++){
  try{readEditorPlayscene(bytes.subarray(0,n));assert.fail('accepted '+n+' of '+bytes.length+' bytes');}
  catch(error){if(!(error instanceof EditorPlaysceneError))throw error;assert.ok(REASONS.has(error.reason),error.message);seen.set(error.reason,(seen.get(error.reason)??0)+1);}
 }
 // Nearly all of them end inside a field; the rest end where a count or a marker no longer fits what follows.
 assert.ok(seen.get('truncated')>bytes.length*0.9,JSON.stringify([...seen]));
 refused(bytes.subarray(0,bytes.length-1),'truncated','sound marker');
 refused(fullEditorPlayscene({trailing:Uint8Array.of(0)}),'trailing','1');
});

test('a changed byte anywhere gives a scene or a refusal, nothing else',()=>{
 const bytes=fullEditorPlayscene();let accepted=0,refusals=0;
 for(let at=0;at<bytes.length;at++)for(const value of [0x00,0xff,bytes[at]^0x80]){
  if(value===bytes[at])continue;const copy=bytes.slice();copy[at]=value;
  try{readEditorPlayscene(copy);accepted++;}catch(error){if(!(error instanceof EditorPlaysceneError))throw Object.assign(error,{message:`byte ${at} = ${value}: ${error.message}`});assert.ok(REASONS.has(error.reason),error.message);refusals++;}
 }
 // Most bytes are pixels and samples, which may hold anything; the structure around them may not.
 assert.ok(accepted>0&&refusals>1000,JSON.stringify({accepted,refusals}));
});

test('the header, the size and the texts',()=>{
 refused(new Uint8Array(0),'header','magic');refused('nothing','size');
 refused(buildEditorPlayscene({magic:Uint8Array.of(5,0,0,0)}),'header','magic');
 refused(buildEditorPlayscene({signature:'Playscene Editor (c) 2002 Ubi Soft Inc!'}),'header','signature');
 refused(buildEditorPlayscene({signature:'Playscene Editor'}),'header','signature');
 refused(new Uint8Array(EDITOR_PLAYSCENE_LIMITS.fileBytes+1),'size','32');
 // A length the game would allocate and read: far more than the file, negative, or past the limit of its kind.
 refused(buildEditorPlayscene({},{author:0x7fffffff}),'text','author');
 refused(buildEditorPlayscene({},{author:-1}),'text','author');
 refused(buildEditorPlayscene({},{description:40000}),'text','description');
 refused(buildEditorPlayscene({author:'a\0b'}),'text','author');refused(buildEditorPlayscene({name:'a\nb'}),'text','name');
 assert.equal(readEditorPlayscene(buildEditorPlayscene({description:'one\r\n\ttwo'})).description,'one\r\n\ttwo');
 refused(buildEditorPlayscene({backdropFile:'C:\\'+'x'.repeat(260)+'.bmp'}),'text','backdrop file');
 for(const part of ['headerByte','saved','hangable','gazeable'])refused(buildEditorPlayscene({[part]:2}),'value');
 refused(buildEditorPlayscene({end:'stop'}),'sound','marker');
});

test('the numbers the game uses as indices',()=>{
 const floor=change=>buildEditorPlayscene({floor:change}),below=change=>buildEditorPlayscene({below:[{points:[[1,1],[5,5],[1,1]],...change}]});
 // The footprint picks one of five letters, the hole one of four; the sliders run from 0 to 100.
 refused(floor({footprint:5}),'value','scene footprint');refused(floor({footprint:-1}),'value','footprint');refused(floor({hole:4}),'value','scene hole');
 refused(floor({bounciness:101}),'value','bounciness');refused(floor({rollable:2}),'value','rollable');
 refused(below({footprint:9}),'value','area below 1 footprint');refused(below({hole:-2}),'value','area below 1 hole');refused(below({growable:7}),'value','growable');
 refused(buildEditorPlayscene({mode:9}),'value','backdrop mode');refused(buildEditorPlayscene({mode:-1}),'value','backdrop mode');
 refused(buildEditorPlayscene({rates:[15,42,62,101]}),'value','background rate 4');
 const path=change=>buildEditorPlayscene({paths:[{points:[[0,5],[9,5]],...change}]});
 // The pause indexes a table by pause * rows / 101.
 refused(path({pause:101}),'value','pause');refused(path({pause:-1}),'value','pause');refused(path({speed:1000}),'value','speed');refused(path({direction:4}),'value','direction');
 refused(path({rate:-5}),'value','frame rate');refused(path({frameDirection:3}),'value','frame direction');refused(path({colour:256}),'value','colour');
 const interaction=change=>buildEditorPlayscene({interactions:[{points:box(1,1,9,9),...change}]});
 refused(interaction({show:3}),'value','show mode');refused(interaction({colour:0x1000000}),'value','colour');refused(interaction({spriteByte:2}),'value','sprite byte');
 refused(buildEditorPlayscene(sprite([{bytes:bmp(4,4)}],{rate:101})),'value','frame rate');
 refused(buildEditorPlayscene(sprite([{bytes:bmp(4,4)}],{rect:[10,10,5,20]})),'value','rectangle');
 refused(buildEditorPlayscene(sprite([{bytes:bmp(4,4)}],{rect:[0,0,70000,20]})),'value','rectangle');
 for(const colour of [-1,-2,-0x80000000,0,255])readEditorPlayscene(interaction({colour}));
});

test('counts and outlines',()=>{
 // A count far beyond the file (the game allocates count * 8 bytes), negative, or beyond the bound.
 refused(buildEditorPlayscene({},{horizon:0x10000000}),'outline','horizon');refused(buildEditorPlayscene({},{horizon:-1}),'outline','horizon');
 refused(buildEditorPlayscene({},{ledges:0x7fffffff}),'count','ledge');refused(buildEditorPlayscene({},{ledges:-1}),'count','ledge');
 refused(buildEditorPlayscene({},{paths:EDITOR_PLAYSCENE_LIMITS.objects+1}),'count','path');
 refused(buildEditorPlayscene({},{ledges:1}),'outline','ledge 1'); //a ledge that is not there: the next list is read as its points
 refused(buildEditorPlayscene({},{'floor.sounds':-3}),'count','contact sounds');refused(buildEditorPlayscene({},{'background.2':257}),'count','background sounds 3');
 refused(buildEditorPlayscene({horizon:Array.from({length:EDITOR_PLAYSCENE_LIMITS.points+1},(_,i)=>[i,0])}),'outline','horizon');
 // The Horizon fills a 1,024-entry table by column, left to right.
 refused(buildEditorPlayscene({horizon:[[0,256],[1025,256]]}),'horizon');refused(buildEditorPlayscene({horizon:[[-1,256],[1024,256]]}),'horizon');
 refused(buildEditorPlayscene({horizon:[[0,256],[600,256],[599,256],[1024,256]]}),'horizon');refused(buildEditorPlayscene({horizon:[[0,256]]}),'outline','horizon');
 refused(buildEditorPlayscene({horizon:[[0,256],[1024,40000]]}),'outline','horizon');refused(buildEditorPlayscene({horizon:{points:[[0,1],[9,1]],selected:2}}),'value','horizon');
 // A ledge and a mousehole are the five points of a rectangle; the Editor writes them by position.
 refused(buildEditorPlayscene({ledges:[[[1,1],[9,1],[9,9],[1,1]]]}),'outline','ledge 1');
 refused(buildEditorPlayscene({ledges:[box(1,1,9,9),[[1,1],[9,2],[9,9],[1,9],[1,1]]]}),'outline','ledge 2');
 refused(buildEditorPlayscene({mouseholes:[[[1,1],[9,1],[9,9],[1,9],[2,1]]]}),'outline','mousehole 1');
 refused(buildEditorPlayscene({mouseholes:[[...box(1,1,9,9),[1,1]]]}),'outline','mousehole 1');
 readEditorPlayscene(buildEditorPlayscene({ledges:[box(9,9,1,1)],mouseholes:[box(-5,-5,-5,-5)]})); //dragged inside out, or to a line
 // An area and an interaction close on their first point; a path needs two points to fly a sprite along.
 refused(buildEditorPlayscene({above:[{points:[[1,1],[9,1],[9,9]]}]}),'outline','area above 1');refused(buildEditorPlayscene({below:[{points:[[1,1]]}]}),'outline','area below 1');
 refused(buildEditorPlayscene({interactions:[{points:[]}]}),'outline','interaction 1');refused(buildEditorPlayscene({paths:[{points:[]}]}),'outline','path 1');
 refused(buildEditorPlayscene({paths:[{points:[[3,3]],pictures:[{bytes:bmp(4,4)}]}]}),'outline','path 1');
 refused(buildEditorPlayscene({paths:[{points:[[0,5],[-40000,5]]}]}),'outline','path 1');
});

test('pictures',()=>{
 const one=(bytes,part)=>refused(buildEditorPlayscene({backdrop:bytes}),'picture',part);
 for(const [bits,height]of[[8,5],[16,5],[24,5],[32,5],[24,-5]])assert.deepEqual(readEditorPlayscene(buildEditorPlayscene({backdrop:bmp(7,height,bits)})).backdrop,{width:7,height:5,bits});
 readEditorPlayscene(buildEditorPlayscene({backdrop:bmp(40,40,8,{colours:16})})); //a short colour table, with room for any index a pixel can name
 // The game reads at fixed offsets whatever the file's own offset and colour count say, and the Editor takes any
 // uncompressed BMP: a longer Windows header, another stated offset or a colour count are read as the game reads them.
 const long=new Uint8Array(bmp(7,5).length+84);long.set(bmp(7,5).subarray(0,54));long.set(bmp(7,5).subarray(54),138);new DataView(long.buffer).setUint32(14,124,true);new DataView(long.buffer).setUint32(10,138,true);
 for(const bytes of [long,bmp(7,5,24,{offset:58}),bmp(7,5,24,{colours:3}),bmp(7,5,8,{colours:300})])readEditorPlayscene(buildEditorPlayscene({backdrop:bytes}));
 one(bmp(7,5,4),'depth');one(bmp(7,5,1),'depth');one(bmp(7,5,24,{compression:1}),'header');one(bmp(7,5,24,{compression:3}),'header');
 one(bmp(EDITOR_PLAYSCENE_LIMITS.pictureSide+1,1),'dimensions');one(edit(bmp(40,40,8),(b,d)=>d.setUint32(46,0xffff,true)),'pixels'); //a colour count that moves the rows out of the file
 one(edit(bmp(7,5),(b,d)=>d.setInt32(18,0,true)),'dimensions');one(edit(bmp(7,5),(b,d)=>d.setInt32(18,-7,true)),'dimensions');one(edit(bmp(7,5),(b,d)=>d.setInt32(22,-0x80000000,true)),'dimensions');
 one(edit(bmp(7,5),(b,d)=>d.setInt32(22,4000,true)),'pixels');one(edit(bmp(7,5),(b,d)=>d.setInt32(18,4000,true)),'pixels'); //rows the file does not hold
 one(bmp(2,2,8,{colours:4}),'pixels'); //8 bits with fewer than 1,024 bytes after the header: a pixel could name a colour outside the file
 one(edit(bmp(7,5),b=>{b[0]=0x50;}),'header');one(edit(bmp(7,5),(b,d)=>d.setUint32(14,12,true)),'header');one(edit(bmp(7,5),(b,d)=>d.setUint32(14,64,true)),'header');one(bmp(7,5).subarray(0,53),'size');
 // A tiled backdrop is drawn tile by tile at every entry: at most 16,384 tiles over the scene.
 for(const [w,h]of[[1,1],[4,4],[2,16],[6,8]])refused(buildEditorPlayscene({backdrop:bmp(w,h),mode:1}),'picture','backdrop tile');
 for(const [w,h,mode]of[[8,8,1],[7,8,1],[4,16,1],[1,768,1],[1,1,0],[1,1,2]])readEditorPlayscene(buildEditorPlayscene({backdrop:bmp(w,h),mode}));
 // The embedding: its signature and its size.
 refused(buildEditorPlayscene({backdrop:bmp(7,5)},{'backdrop.signature':0x15aa8}),'picture','embedding');
 refused(buildEditorPlayscene({backdrop:bmp(7,5)},{'backdrop.length':0x7fffffff}),'picture','backdrop size');refused(buildEditorPlayscene({backdrop:bmp(7,5)},{'backdrop.length':-1}),'picture','backdrop size');
 refused(buildEditorPlayscene({backdrop:bmp(7,5)},{'backdrop.length':bmp(7,5).length+40}),'truncated','backdrop');
 // The backdrop is there exactly when it is named; a sprite has a picture for every name, and at least one.
 // A recorded file name is a full path of the game's kind: the Editor opens the picture by it.
 for(const name of ['backdrop.bmp','\\Uploads\\a.bmp','C:\\Uploads\\..\\a.bmp','C:\\Uploads\\.\\a.bmp','C:/Uploads/a.bmp','C:\\Uploads\\a?.bmp','C:\\'])refused(buildEditorPlayscene({backdrop:bmp(7,5),backdropFile:name}),'picture','backdrop file name');
 refused(buildEditorPlayscene(sprite([{name:'..\\frame.bmp',bytes:bmp(4,4)}])),'picture','picture name');refused(buildEditorPlayscene({icon:icon(8,8),iconFile:'icon.bmp'}),'icon','icon file name');
 readEditorPlayscene(buildEditorPlayscene({backdrop:bmp(7,5),backdropFile:'D:\\My Pictures\\Summer 2003\\beach.bmp'}));
 refused(buildEditorPlayscene({backdropFile:'C:\\Uploads\\a.bmp'}),'picture','backdrop name');refused(buildEditorPlayscene({backdrop:bmp(7,5),backdropFile:''}),'picture','backdrop name');
 refused(buildEditorPlayscene(sprite([])),'picture','count');
 refused(buildEditorPlayscene(sprite([{bytes:bmp(4,4)},{bytes:bmp(4,4)}],{embedded:[{bytes:bmp(4,4)}]})),'picture','count');
 refused(buildEditorPlayscene(sprite([{bytes:bmp(4,4)}]),{'interactions.0.pictures.embedded':0}),'picture','count');
 refused(buildEditorPlayscene(sprite([{bytes:bmp(4,4)}]),{'interactions.0.pictures':EDITOR_PLAYSCENE_LIMITS.frames+1}),'count','picture');
 refused(buildEditorPlayscene(sprite([{name:'',bytes:bmp(4,4)}])),'picture','name');refused(buildEditorPlayscene(sprite([{bytes:bmp(4,4,4)}])),'picture','depth');
 refused(buildEditorPlayscene({paths:[{points:[[0,5],[9,5]],pictures:[{bytes:bmp(4,4)}],embedded:[]}]}),'picture','count');
 refused(buildEditorPlayscene({paths:[{points:[[0,5],[9,5]],pictures:[{bytes:bmp(4,4)}]}]},{'paths.0.pictures.0.length':3}),'picture','size');
});

test('the menu icon',()=>{
 const one=(bytes,part)=>refused(buildEditorPlayscene({icon:bytes}),'icon',part);
 for(const [w,h,bits]of[[32,32,24],[32,32,8],[1,1,24],[17,5,8]])assert.deepEqual(readEditorPlayscene(buildEditorPlayscene({icon:icon(w,h,bits)})).icon,{width:w,height:h,bits});
 readEditorPlayscene(buildEditorPlayscene({icon:icon(8,8,8,{colours:16})}));
 one(icon(32,32,16),'depth');one(icon(32,32,32),'depth');one(icon(33,32),'dimensions');one(icon(32,33),'dimensions'); //the game draws 8 and 24 bits, 32 by 32 at most
 one(edit(icon(8,8),(b,d)=>d.setInt32(8,-8,true)),'dimensions');one(edit(icon(8,8),(b,d)=>d.setUint32(0,12,true)),'header');one(edit(icon(8,8),(b,d)=>d.setUint32(16,1,true)),'header');
 one(edit(icon(8,8),(b,d)=>d.setUint16(12,2,true)),'header');one(icon(8,8).subarray(0,100),'pixels');one(icon(8,8,24,{colours:2}),'palette');one(icon(8,8,8,{colours:257}),'palette');
 one(edit(icon(8,8,8,{colours:16}),b=>{b[b.length-1]=16;}),'pixels'); //a pixel naming a colour past the table
 refused(buildEditorPlayscene({icon:icon(8,8)},{'icon.signature':0}),'icon','embedding');refused(buildEditorPlayscene({icon:icon(8,8)},{'icon.length':0x7fffffff}),'icon','size');
 refused(buildEditorPlayscene({icon:icon(8,8),iconFile:''}),'icon','name');refused(buildEditorPlayscene({iconFile:'C:\\Uploads\\i.bmp'}),'icon','name');
});

test('sounds and their names',()=>{
 const named=(floorSounds,sounds)=>buildEditorPlayscene({floor:{sounds:floorSounds},sounds});
 assert.deepEqual(readEditorPlayscene(named(['Bird1.wav'],[{name:'Bird1.wav',bytes:wave()}])).sounds,['Bird1.wav']);
 // Every sound a scene names is one it carries; the game looks a carried sound up by exactly its name.
 refused(named(['Bird1.wav'],[]),'sound-missing','Bird1.wav');refused(named(['bird1.wav'],[{name:'Bird1.wav',bytes:wave()}]),'sound-missing','bird1.wav');
 refused(buildEditorPlayscene({background:[[],[],[],['Gone.wav']]}),'sound-missing','Gone.wav');
 refused(buildEditorPlayscene({interactions:[{points:box(1,1,9,9),sounds:['Gone.wav']}]}),'sound-missing','Gone.wav');
 // A name is a .wav file name: no folder, nothing Windows refuses in a name.
 for(const name of ['..\\..\\Skinz\\Default.bmp','..\\x.wav','a/b.wav','C:x.wav','x.wav ','x.bmp','.wav\\','a?.wav',''])refused(named([name],[]),'sound','name');
 refused(named(['x'.repeat(230)+'.wav'],[]),'text','contact sounds');
 for(const path of ['Bird1.wav','\\Resource\\Playscene Editor\\Bird1.wav','\\resource\\playscene editor\\..\\Bird1.wav','\\resource\\playscene editor\\','\\resource\\playscene editor\\Bird1.txt'])refused(buildEditorPlayscene({sounds:[{path,bytes:wave()}]}),'sound','name');
 refused(buildEditorPlayscene({sounds:[{name:'a.wav',bytes:wave()},{name:'a.wav',bytes:wave()}]}),'sound','name');
 refused(buildEditorPlayscene({sounds:[{marker:'',name:'a.wav',bytes:wave()}]}),'sound','marker'); //what the Editor writes for a sound file it could not read
 refused(buildEditorPlayscene({sounds:[{marker:'More',name:'a.wav',bytes:wave()}]}),'sound','marker');
 refused(buildEditorPlayscene({sounds:[{marker:'more!',name:'a.wav',bytes:wave()}]}),'text','sound marker');
 refused(buildEditorPlayscene(sound(wave()),{'sound.0.signature':7}),'sound','embedding');refused(buildEditorPlayscene(sound(wave()),{'sound.0.length':-5}),'sound','size');
 refused(buildEditorPlayscene({sounds:Array.from({length:EDITOR_PLAYSCENE_LIMITS.sounds+1},(_,i)=>({name:i+'.wav',bytes:wave({frames:1})}))}),'sound','marker');
});

test('the sound files',()=>{
 const one=(bytes,part)=>refused(buildEditorPlayscene(sound(bytes)),'sound',part),ok=bytes=>readEditorPlayscene(buildEditorPlayscene(sound(bytes)));
 for(const options of [{},{bits:16},{channels:2,bits:16,rate:44100},{rate:8000},{rate:48000},{frames:1}])ok(wave(options));
 ok(ima());ok(ms());ok(ima({block:512,blocks:1,index:88}));ok(ms({predictor:6}));ok(wave({extraChunks:[['cue ',new Uint8Array(28)],['LIST',new Uint8Array(5)]]}));
 ok(riff([['LIST',new Uint8Array(9)],['fmt ',format(1,1,22050,22050,1,8)],['data',new Uint8Array(40)]]));
 const pcm=(tag,channels,rate,average,block,bits,data=64)=>riff([['fmt ',format(tag,channels,rate,average,block,bits)],['data',new Uint8Array(data)]]);
 one(pcm(3,1,22050,88200,4,32),'format');one(pcm(1,3,22050,66150,3,8),'format');one(pcm(1,1,22050,22050,1,24),'format');one(pcm(1,1,4000,4000,1,8),'format');one(pcm(1,1,96000,96000,1,8),'format');
 one(pcm(1,1,22050,0,1,8),'format'); //the game divides by this
 one(pcm(1,2,22050,88200,2,16),'format');one(pcm(1,1,22050,44100,2,16,63),'format');one(pcm(1,1,22050,22050,1,8,0),'format');
 one(riff([['fmt ',new Uint8Array(14)],['data',new Uint8Array(40)]]),'format');one(riff([['fmt ',format(1,1,22050,22050,1,8)],['fmt ',format(1,1,22050,22050,1,8)],['data',new Uint8Array(40)]]),'format');
 one(riff([['fmt ',format(1,1,22050,22050,1,8)],['LIST',new Uint8Array(40)]]),'chunks');one(riff([['data',new Uint8Array(40)],['LIST',new Uint8Array(4)]]),'chunks');
 one(riff([['data',new Uint8Array(40)],['data',new Uint8Array(40)],['fmt ',format(1,1,22050,22050,1,8)]]),'chunks');
 // Sizes the game's reader would follow out of the file.
 one(edit(wave(),(b,d)=>d.setUint32(40,0x7ffffff0,true)),'chunks');one(edit(wave(),(b,d)=>d.setUint32(16,0xfffffff0,true)),'chunks');one(edit(wave(),(b,d)=>d.setUint32(4,b.length,true)),'size');
 one(edit(wave(),(b,d)=>d.setUint32(4,4,true)),'size');one(edit(wave(),b=>{b[0]=0x58;}),'header');one(edit(wave(),b=>{b[8]=0x58;}),'header');one(wave().subarray(0,43),'size');
 one(riff([['fmt ',format(1,1,22050,22050,1,8)],['junk',new Uint8Array(2)],['junk',new Uint8Array(2)],...Array.from({length:70},()=>['pad ',new Uint8Array(0)]),['data',new Uint8Array(40)]]),'chunks');
 // The converter reads a step index (IMA) or a predictor (Microsoft) from every block.
 one(ima({index:89}),'blocks');one(edit(ima(),b=>{b[b.length-256+3]=1;}),'blocks');one(ms({predictor:7}),'blocks');
 one(riff([['fmt ',format(17,1,22050,11100,256,4,[0xf9,0x01])],['data',new Uint8Array(100)]]),'format'); //less than a block
 one(riff([['fmt ',format(17,1,22050,11100,256,4,[0xf8,0x01])],['data',new Uint8Array(256)]]),'format'); //samples per block that do not fit the block
 one(riff([['fmt ',format(17,2,22050,22200,512,4,[0xf9,0x01])],['data',new Uint8Array(512)]]),'format');one(riff([['fmt ',format(17,1,11025,5550,256,4,[0xf9,0x01])],['data',new Uint8Array(256)]]),'format');
 one(riff([['fmt ',format(2,1,22050,10752,256,4,[0xf4,0x01,7,0])],['data',new Uint8Array(256)]]),'format'); //no coefficient table
 one(riff([['fmt ',format(85,2,44100,16000,1,0,new Array(12).fill(0))],['data',new Uint8Array(256)]]),'format');
 one(wave({rate:48000,channels:2,bits:8,frames:9*1024*1024}),'size'); //more than a sound may hold
});

test('a playscene file name',()=>{
 assert.equal(editorPlaysceneFileName('Flower Corner.env'),'Flower Corner.env');assert.equal(editorPlaysceneFileName("Tom's (2nd) room.ENV"),"Tom's (2nd) room.env");assert.equal(editorPlaysceneFileName('x'.repeat(49)+'.env'),'x'.repeat(49)+'.env');
 const bad=(name,detail)=>assert.throws(()=>editorPlaysceneFileName(name),error=>error instanceof EditorPlaysceneError&&error.reason==='name'&&error.detail===detail,name);
 bad('x'.repeat(50)+'.env','length');bad('.env','empty');bad('Scene.bmp','ending');bad('Scene','ending');bad(7,'ending');
 // Go To lists a file up to its first dot, the Editor refuses these characters, and Area names are compared as ASCII.
 for(const name of ['a.b.env','a\\b.env','a/b.env','a:b.env','a*.env','a?.env','"a".env','a<b.env','a|b.env',' a.env','a .env','a\tb.env','Jardín.env','日本.env','😀.env'])bad(name,'characters');
});

// The sounds the Editor offers are the ones a scene of the game carries: all of them must pass.
const editorSounds=process.env.PETZ_GAME_DIR?join(process.env.PETZ_GAME_DIR,'Resource','Playscene Editor'):null;
test('a scene carrying each of the original Editor sounds is read',{skip:!editorSounds||!existsSync(editorSounds)},()=>{
 const names=readdirSync(editorSounds).filter(n=>/\.wav$/i.test(n));assert.ok(names.length>=40,String(names.length));
 const sounds=names.map(name=>({name,bytes:new Uint8Array(readFileSync(join(editorSounds,name)))}));
 assert.deepEqual(readEditorPlayscene(buildEditorPlayscene({background:[names,[],[],[]],sounds})).sounds,names);
});
// Playscenes saved by the Editor in a browser (a folder of .env files): each must pass.
const saved=process.env.PETZ_EDITOR_SCENES_DIR??null;
test('playscenes saved by the Editor are read',{skip:!saved||!existsSync(saved)},()=>{
 const names=readdirSync(saved).filter(n=>/\.env$/i.test(n));assert.ok(names.length>0);
 for(const name of names)assert.doesNotThrow(()=>readEditorPlayscene(new Uint8Array(readFileSync(join(saved,name)))),name);
});
