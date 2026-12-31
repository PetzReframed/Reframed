import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {readOddballzFilmstrip,readOddballzFrameTable} from '../../web/oddballz/art.js';
import {remapOddballzFlavorFrames,remapOddballzFoodTube} from '../../web/oddballz/food-filmstrip.js';
import {pointOddballzShelfButtons,refreshOddballzShelfPaint,refreshOddballzShelfLollipop} from '../../web/oddballz/shelf-contents.js';
import {createOddballzCursor} from '../../web/oddballz/cursor.js';
import {createOddballzShell} from '../../web/oddballz/input.js';
import {createOddballzFilmstripPlayer} from '../../web/oddballz/egg.js';
import {emptyOddballzLnzModel} from '../../web/oddballz/lnz.js';

function fixture(){
 const bytes=Uint8Array.of(77,121,77,77,77,77,77,77);
 const frames=['Before','BarsA','','After'].map((name,index)=>({
  name,index,width:3,height:2,stride:4,pixels:bytes.slice(),
 }));
 const strip={frames,named:name=>frames.find(f=>f.name===name)};
 const colours={index:n=>n===250?77:n===112?121:n,patterns:[]};
 return {strip,colours,player:{strip}};
}

test('Shelf flavor resets selected indexed frames before replacing the canonical color and row padding',()=>{
 const {strip,colours,player}=fixture();
 remapOddballzFlavorFrames(player,[1,2],10,colours);
 assert.ok(player.strip.named('BarsA').pixels.every(n=>n===121));
 assert.equal(player.strip.frames[0],strip.frames[0]);assert.equal(player.strip.frames[3],strip.frames[3]);
 remapOddballzFlavorFrames(player,[1,2],1,colours);
 assert.deepEqual([...player.strip.frames[1].pixels],[22,121,22,22,22,22,22,22]);
 assert.deepEqual([...strip.frames[1].pixels],[77,121,77,77,77,77,77,77]);
});

test('Slime Food patterns repeat over bottom-up rows and padding, and an out-of-range tube flavor restores original pixels',()=>{
 const {strip,colours,player}=fixture(),tube={player};
 colours.patterns.push({width:2,stride:4,height:2,pixels:Uint8Array.of(1,2,90,91,3,4,92,93)});
 remapOddballzFoodTube(tube,16,colours);
 for(const frame of player.strip.frames)assert.deepEqual([...frame.pixels],[1,121,1,2,3,4,3,4]);
 assert.deepEqual([tube.fieldb3,tube.fieldb1],[1,1]);
 remapOddballzFoodTube(tube,17,colours);
 assert.deepEqual(player.strip.frames,strip.frames);
 assert.throws(()=>remapOddballzFlavorFrames(player,[1],17,colours),/pattern bitmap/);
});

const table=new URL('../../resources/oddballz/common/retail/filmstrips/FOOD.json',import.meta.url);
test('Incubator refuses an empty slot or a second egg with one sound on the press',()=>{
 const slots=Array.from({length:25},(_,i)=>({left:10*i,right:10*i+6,top:10,bottom:18}));
 const away={left:-100,right:-90,top:-100,bottom:-90};
 // 1150:0214 clears the thirteen button offsets when the Shelf opens; 1150:0efb reads button 2's on every update.
 const shelf={field7f73:1,field7f77:1,buttonFrameOffsets:new Int16Array(13),contents:{slots,home:new Uint8Array(25),
  crateBounds:{left:125,right:250,top:6,bottom:22},buttons:Array(13).fill(away)}};
 const shell=createOddballzShell({width:300,height:100}),actions=[];
 const crate={tray:1,eggs:[{tray:2,slot:1},{tray:1,slot:2}],out:[],most:1};
 const w={shelf,shell,crate,retail:true,shelfSound:{refuseEgg(){actions.push('sound');}},
  textTips:{field7f73:0,showTip(id){actions.push(id);}}};
 function press(x){shell.x[0]=x;shell.y[0]=14;
  for(const [now,previous] of [[1,0],[1,1],[0,1]]){
   shell.left[0]=now;shell.left[1]=previous;pointOddballzShelfButtons(w);
  }
  return actions.splice(0);
 }
 shelf.contents.home[14]=1;
 assert.deepEqual(press(140),[]);
 assert.deepEqual(press(130),['sound',9114]);
 assert.deepEqual(press(139),['sound',9114]);
 crate.out.push({tray:1,slot:1});shelf.contents.home[14]=0;
 assert.deepEqual(press(140),['sound',9047]);
 crate.out[0]={tray:2,slot:0};shelf.contents.home[14]=1;
 assert.deepEqual(press(140),['sound',9047]);
 assert.deepEqual(press(251),[]);
 w.held=1;assert.deepEqual(press(130),[]);
 w.held=0;delete w.textTips;delete w.shelfSound;
 assert.deepEqual(press(140),[]);assert.equal(crate.out.length,1);
});
test('starter Shelf presses explain unavailable toys without resolving them and post the Switch order command',()=>{
 const slots=Array.from({length:25},(_,i)=>({left:50*i,right:50*i+40,top:10,bottom:30}));
 const shelf={field7f73:0,buttonFrameOffsets:new Int16Array(13),contents:{slots,buttons:slots.map(()=>({left:-20,right:-10,top:-20,bottom:-10}))}};
 const shell=createOddballzShell({width:800,height:100}),tips=[];
 const toys=new Map([16,19].map(type=>[type,{type,holder:shelf}]));
 const w={retail:false,shell,shelf,crate:{out:[]},held:0,textTips:{field7f73:1,showTip:id=>tips.push(id)},
  resolveSprite(type){assert.ok(toys.has(type),'starter tried to resolve unavailable owner '+type);return toys.get(type);}};
 function sample(i,now=1,previous=0){
  shell.x[0]=slots[i].left+20;shell.y[0]=20;shell.left[0]=now;shell.left[1]=previous;
  pointOddballzShelfButtons(w);
 }
 const expected=[9020,9035,9038,9026,9040,9046,9039,9042,9037,9030,9036,9041,9041];
 for(let i=0;i<expected.length;i++){shell.field4=0;sample(i);assert.equal(tips.length,i+1);assert.equal(tips.at(-1),expected[i]);assert.equal(shell.field4,i===10?18:0);}
 tips.length=0;for(const toy of toys.values())toy.holder=null;sample(0);sample(3);
 sample(10,1,1);sample(10,0,1);w.held=1;sample(10);w.held=0;w.textTips.field7f73=0;sample(10);
 assert.deepEqual(tips,[]);assert.equal(shell.field4,0);
});

const shelfHeader=new URL('../../resources/oddballz/common/base/filmstrips/SHLF.json',import.meta.url);
// An authored version-101 FLH. The tab's up/pressed/closed/pressed cycle
// is followed by the two single-frame Shelf poses used on release.
function authoredCrateTabFrames(){
 const names=['EgCr_TabA','','','','ShlfA','ShlfB'],bytes=new Uint8Array(12+40*names.length);
 const view=new DataView(bytes.buffer);
 view.setUint32(0,101,true);view.setUint16(4,names.length,true);
 for(const [i,name] of names.entries()){
  const at=12+40*i;
  for(const [word,value] of [13,7,19,10].entries())view.setInt16(at+2*word,value,true);
  bytes.set(new TextEncoder().encode(name),at+16);
  view.setUint32(at+32,i>=3?4:0,true);
  view.setUint32(at+36,i*24,true);
 }
 return readOddballzFrameTable(bytes);
}
function checkCrateTab(frames){
 const strip={frames,named:name=>frames.find(f=>f.name===name)},tab=strip.named('EgCr_TabA');
 const buttons=Array.from({length:12},()=>({left:-20,right:-10,top:-20,bottom:-10}));
 buttons[9]=tab;
 const shelf={field7f73:1,field7f75:0,field7f77:1,contents:{buttons},buttonFrameOffsets:new Int16Array(13),
  player:createOddballzFilmstripPlayer(strip)};
 const shell=createOddballzShell({width:640,height:480});shell.x[0]=tab.right;shell.y[0]=tab.bottom;
 const actions=[];
 const w={shelf,shell,lightSwitch:{field7f73:0},crate:{funnel:1},hand:createOddballzCursor(),cursor(){},
  event:id=>actions.push(id),shelfSound:{setShelfMinimized:value=>actions.push(value)}};
 function point(left){shell.left[1]=shell.left[0];shell.left[0]=left;pointOddballzShelfButtons(w);}
 point(1);assert.equal(shelf.buttonFrameOffsets[9],0);point(0);
 w.lightSwitch.field7f73=1;
 shell.x[0]=tab.right+1;point(1);assert.equal(shelf.buttonFrameOffsets[9],0);point(0);
 shell.x[0]=tab.right;
 point(1);assert.equal(shelf.buttonFrameOffsets[9],1);point(0);
 assert.deepEqual([shelf.buttonFrameOffsets[9],shelf.field7f75,shelf.field7f77],[0,0,1]);
 assert.deepEqual(shelf.player.words,[]);assert.deepEqual(actions,[]);
 w.crate.funnel=0;point(1);point(0);
 assert.deepEqual([shelf.buttonFrameOffsets[9],shelf.field7f75,shelf.field7f77],[2,1,0]);
 point(1);point(0);
 assert.deepEqual([shelf.buttonFrameOffsets[9],shelf.field7f77],[0,1]);
 assert.deepEqual(shelf.player.words.map(i=>frames[i].name).filter(Boolean),['ShlfB','ShlfA']);
 assert.deepEqual(actions,[5,true,6,false]);
}
test('authored crate tab ignores a dark press and blocks release while the funnel is open',()=>{
 checkCrateTab(authoredCrateTabFrames());
});
test('crate tab ignores a dark press and releases without changing the crate while the funnel is open',{skip:!existsSync(shelfHeader)},()=>{
 checkCrateTab(readOddballzFrameTable(readFileSync(shelfHeader)));
});

test('Dropper arrows cancel on drag-out, re-arm on drag-in and wrap through the shell patterns',()=>{
 const frames=['Drop_Button0A','','Drop_Button1A','','DropA','ViewA'].map((name,index)=>({
  name,index,width:1,height:1,stride:1,flags:name.startsWith('Drop_Button')?0:4,pixels:Uint8Array.of(250)}));
 const buttons=[];buttons[6]={left:1,right:5,top:0,bottom:10};buttons[7]={left:10,right:20,top:0,bottom:10};buttons[8]={left:30,right:40,top:0,bottom:10};buttons[9]={left:50,right:60,top:0,bottom:10};
 const shelf={player:{strip:{frames,named:name=>frames.find(f=>f.name===name)}},field7f73:1,contents:{buttons},buttonFrameOffsets:new Int16Array(13)};
 const shell=createOddballzShell({width:100,height:100}),sounds=[],pattern={width:1,height:1,stride:1,pixels:Uint8Array.of(183)};
 const w={shelf,shell,hand:createOddballzCursor(),held:0,cursor(){},cat:{},scene:{colours:{index:n=>n,patterns:[pattern]}},shelfSound:{stepPaintSelector:n=>sounds.push(n)}};
 function point(x,left){shell.x[0]=x;shell.left[1]=shell.left[0];shell.left[0]=left;pointOddballzShelfButtons(w);}
 assert.equal(shell.field404,7);
 point(20,1);assert.equal(shelf.buttonFrameOffsets[7],1);point(21,1);assert.equal(shelf.buttonFrameOffsets[7],0);
 point(21,0);assert.equal(shell.field404,7);assert.deepEqual(sounds,[]);
 shell.field404=0;
 point(20,1);point(21,1);point(10,1);assert.equal(shelf.buttonFrameOffsets[7],1);
 point(10,0);assert.equal(shelf.buttonFrameOffsets[7],0);assert.equal(shell.field404,16);
 assert.equal(shelf.player.strip.named('ViewA').pixels[0],183);
 point(30,1);point(40,0);assert.equal(shell.field404,0);assert.equal(shelf.player.strip.named('DropA').pixels[0],12);
 assert.deepEqual(sounds,[-1,1]);
});
test('Dropper selector recolours both shelf markers and loose frames while Lollipop retains its separately applied paint',()=>{
 const frames=['DropA','ViewA','LPopA','BarsA'].map((name,index)=>({name,index,width:2,height:1,stride:2,pixels:Uint8Array.of(250,82)}));
 const strip={frames,named:name=>frames.find(frame=>frame.name===name)};
 const shelf={player:{strip},field8269:7},dropper={player:{strip}},model=emptyOddballzLnzModel();
 model.colours[6]=145;
 const lollipop={model,ballz:{paintFlags:new Int16Array(8),textureFlags:new Int16Array(8).fill(1),materialTextures:Array(8).fill(null)}};
 const events=[],learned=[],w={shelf,shell:{field404:8},scene:{colours:{index:n=>n}},retail:true,
  resolveSprite:id=>id===23?dropper:lollipop,cat:{field9223:9,field9225:9},event:id=>events.push(id),brain:{recordEvent:(...args)=>learned.push(args)}};
 refreshOddballzShelfPaint(w);refreshOddballzShelfLollipop(w);
 const first=name=>shelf.player.strip.named(name).pixels[0];
 assert.deepEqual(['DropA','ViewA','LPopA','BarsA'].map(first),[92,92,82,250]);
 assert.deepEqual([dropper.field7f71,lollipop.field7f71,model.colours[6],lollipop.ballz.paintFlags[6]],[9,8,85,1]);
 assert.ok(dropper.player.strip.frames.every(f=>f.pixels[0]===92));assert.deepEqual(events,[13]);assert.deepEqual(learned,[[13,9]]);
 w.shell.field404=1;w.cat.field9225=2;refreshOddballzShelfPaint(w);
 assert.deepEqual(['DropA','ViewA','LPopA'].map(first),[22,22,82]);assert.deepEqual(learned,[[13,9],[14,2]]);
 shelf.field8269=1;refreshOddballzShelfLollipop(w);
 assert.deepEqual([...shelf.player.strip.named('LPopA').pixels],[22,82]);assert.equal(model.colours[6],25);
 assert.ok(frames.every(f=>f.pixels[0]===250),'the shared decoded strip is immutable');
});
test('Slime Food flavor covers the authored Grabbed, GrabLoop, Dropped and five PlayLoop sequences',
 {skip:!existsSync(table)&&'Original Food frame table unavailable'},()=>{
 const flh=readFileSync(table),rows=readOddballzFrameTable(flh);
 const samples=new Uint8Array(Math.max(...rows.map(f=>f.offset+f.stride*f.height))).fill(250);
 const strip=readOddballzFilmstrip(flh,samples),player={strip,current:26};
 remapOddballzFoodTube({player},10,{index:n=>n});
 assert.equal(player.current,26);assert.equal(player.strip.frames.length,38);
 for(const [name,index] of Object.entries({GrabbedA:0,GrabLoopA:1,DroppedA:9,PlayLoopA:26,PlayLoopB:34,PlayLoopC:35,PlayLoopD:36,PlayLoopE:37})){
  assert.equal(player.strip.named(name),player.strip.frames[index]);
 }
 for(const frame of player.strip.frames)assert.ok(frame.pixels.every(n=>n===112));
 assert.ok(samples.every(n=>n===250));
});
