import {clearOddballzFilmstrip,oddballzFilmstripIdle,oddballzSpriteEdges,queueOddballzFilmstrip,setOddballzSpriteRect,stepOddballzFilmstrip,updateOddballzSprite} from './egg.js';
import {initializeJackHead,playOddballzPhysicalSound,putOddballzPhysicalInLimbo,stopOddballzPhysicalSound} from './physical-owner.js';
import {drawOddballzFrame} from './playpen.js';
import {drawOddballzJackHead} from './jack-head.js';

const word=n=>n<<16>>16;
const draw=(w,n)=>word(w.random.next())%n;
const songLimits=[100,300,600];

// 1158:72e6. First choose the starting slot, then advance at least once
// to find an enabled filename. No selected songs still starts the timer state.
export function startOddballzPopBoxSong(box,w){
 const songs=w.shell.popBoxTunes??[];
 stopOddballzPhysicalSound(box);
 if(box.field7fd5&&songs.length)box.field7fcb=draw(w,songs.length);
 if(songs.some(song=>song.selected)){
  do{box.field7fcb=word(box.field7fcb+1)%songs.length;}while(!songs[box.field7fcb].selected);
  const {filename}=songs[box.field7fcb],d=box.sound.requestDefaults;
  box.sound.admit({loop:1000,pan:d.field3c,pitch:d.field40,volume:d.field44,id:0,
   filenameFlag:filename.charCodeAt(0),filename},w.shell);
 }
 if(!box.field7fc7){box.field7fc9=0;box.field7fc7=1;}
}

// 1018:1061 copies all 0x110 bytes synchronously. A fixed request can be
// rewritten while the sound queue retains its own previous filename.
function queueCurrentSong(box,filename){
 const bytes=box.songRequest??=new Uint8Array(0x110),header=box.songHeader??=new DataView(bytes.buffer),d=box.sound.requestDefaults;
 header.setInt16(0,1000,true);header.setInt32(2,d.field3c,true);
 header.setInt32(6,d.field40,true);header.setInt32(10,d.field44,true);
 for(let i=0;i<filename.length;i++)bytes[16+i]=filename.charCodeAt(i);
 bytes[16+filename.length]=0;box.sound.enqueue(bytes);
}

// 1158:5f4d / 6a99. Fixed choices discard a previous random duration.
function expired(box,w){
 let choice=w.shell.popBoxSongLength;
 if(choice<3)box.field7fcd=-1;
 else{if(box.field7fcd===-1)box.field7fcd=draw(w,3);choice=box.field7fcd;}
 return box.field7fc9>songLimits[choice];
}

export function openOddballzPopBoxLid(box){
 box.field7fc7=0;box.field7fc9=0;box.field7fcf=0;box.field7fd1=1;
 queueOddballzFilmstrip(box.player,'PopA');
}

// 1158:7720. Snow resets playback, sends the actual Head to Limbo, then
// appends GrabbedA after any frames already queued on Jack's player.
export function resetOddballzPopBoxHead(box,w){
 box.field7fc7=0;box.field7fc9=0;box.field7fcf=1;box.field7fd3=0;box.field7fd1=0;
 stopOddballzPhysicalSound(box);playOddballzPhysicalSound(box,57,w.shell);
 putOddballzPhysicalInLimbo(w.resolveSprite(37),1,w);
 queueOddballzFilmstrip(box.player,'GrabbedA');
}

function releaseHead(box,w){
 box.field7fd1=0;box.field7fd3=1;stopOddballzPhysicalSound(box);playOddballzPhysicalSound(box,56,w.shell);
 box.field7f81=word(box.middle.x+10);box.field7f89=box.middle.y;box.field7fad=1;
 box.field7f99=20;box.field7f91=-1.570796326794895;
 const head=w.resolveSprite(37);putOddballzPhysicalInLimbo(head,0,w);
 setOddballzSpriteRect(head,box.rect,w.stage);w.event(119);w.brain.recordEvent(119,-1);
}

function stopSong(box,w){
 box.field7fc7=0;box.field7fc9=0;stopOddballzPhysicalSound(box);
 playOddballzPhysicalSound(box,96,w.shell);w.event(118);
}

function updateSong(box,w,edge){
 if(!box.field7fc7)return;
 if(box.holder===w.cat){
  box.field7fc9=word(box.field7fc9+1);
  if(expired(box,w))stopSong(box,w);
  return;
 }
 if(box.holder!==null)return;
 const song=w.shell.popBoxTunes?.[box.field7fcb];
 if(!song?.selected)return;
 if(!box.held&&!edge.dropped){
  box.sound.clear();queueCurrentSong(box,song.filename);
  box.field7fc9=word(box.field7fc9+1);
 }
 if(!expired(box,w))return;
 if(box.field7fd3)stopSong(box,w);
 else if(draw(w,5)!==0)openOddballzPopBoxLid(box);
 else{
  box.field7fc7=0;box.field7fc9=0;box.field7fcf=1;box.field7fd3=0;box.field7fd1=0;
  stopOddballzPhysicalSound(box);playOddballzPhysicalSound(box,57,w.shell);w.event(118);
 }
}

const centre=(a,b)=>Math.trunc(word(a+b)/2);
// 1158:77dc. The stage's hit handler supplies the sampled speed and angle.
export function pushOddballzPopBoxHead(box,speed,angle){
 const f=Math.fround,a=f(box.field7f91),s=f(box.field7f99),b=f(angle),v=f(speed);
 const dx=Math.cos(a)*s+Math.cos(b)*v,dy=Math.sin(a)*s+Math.sin(b)*v;
 box.field7f99=Math.sqrt(f(dx*dx+dy*dy));box.field7f91=dx||dy?Math.atan2(dy,dx):0;
}

// 1158:6051..691e. Position changes first; the spring's new velocity
// advances the head frame, and is retained for the next update.
function moveHead(box,w,previous){
 const r=box.rect,f=Math.fround;
 if(box.middle.x!==previous.x||box.middle.y!==previous.y||(box.field7fc7&&!box.held&&!box.heldRight)){
  box.field7fbf+=.21;
  while(box.field7fbf>3.14159265358979)box.field7fbf-=6.28318530717959;
 }
 box.field7faf=centre(r.left,r.right)+Math.cos(box.field7fbf)*30+10;
 box.field7fb7=centre(r.top,r.bottom)+Math.sin(box.field7fbf)*10-100+box.field7fc9%10;
 const angle=f(box.field7f91),speed=f(box.field7f99);
 let vx=Math.cos(angle)*speed,vy=Math.sin(angle)*speed;
 box.field7f81=Math.max(word(r.left-70),Math.min(word(r.right+70),box.field7f81+vx));
 box.field7f89=Math.max(word(r.top-150),Math.min(word(r.bottom-60),box.field7f89+vy));
 const dx=box.field7faf-box.field7f81,dy=box.field7fb7-box.field7f89;
 const direction=f(dx||dy?Math.atan2(dy,dx):0),force=f(Math.sqrt(f(dx*dx+dy*dy))/3);
 vx+=Math.cos(direction)*force;vy+=Math.sin(direction)*force;
 box.field7f99=Math.sqrt(f(vx*vx+vy*vy))*box.field7fa1;
 box.field7f91=vx||vy?Math.atan2(vy,vx):0;
 const moving=box.field7f99>.25;
 if(moving)box.field7f7b=word(box.field7f7b+1)%box.field7f7f;
 else box.field7f99=0;
 const frame=box.player.strip.frames[box.field7f7d+box.field7f7b];
 const x=word(Math.trunc(box.field7f81)-box.field7fa9),y=word(Math.trunc(box.field7f89)-box.field7fab);
 box.field7f73=word(frame.left+x);box.field7f75=word(frame.top+y);
 box.field7f77=word(frame.right+x);box.field7f79=word(frame.bottom+y);
 if(box.field7f99>0&&draw(w,101)<2)w.event(120);
 return moving;
}

function songEvent(box,w){w.event(box.field7fc7?(draw(w,101)<5?116:117):112);}

function handEdges(box,w,edge){
 const p=box.player;
 if(edge.leftHolder){
  box.field7fd5=1;clearOddballzFilmstrip(p);queueOddballzFilmstrip(p,'TakeOutA');
  playOddballzPhysicalSound(box,98,w.shell);
  if(box.was.field7e49||!box.field7e49){w.cursor(4,1);w.event(109);}
  else{queueOddballzFilmstrip(p,'DroppedB');box.field7fd5=0;startOddballzPopBoxSong(box,w);songEvent(box,w);}
 }else if(edge.enteredHolder){
  Object.assign(box.clampRect,{left:0,right:0,top:0,bottom:0});initializeJackHead(box,w.random);
  stopOddballzPhysicalSound(box);playOddballzPhysicalSound(box,99,w.shell);
  w.cursor(0,0);w.event(110);putOddballzPhysicalInLimbo(w.resolveSprite(37),1,w);
 }else if(edge.dropped||edge.droppedRight||(!box.was.field7e47&&box.field7e47)){
  if(!box.field7fd1){clearOddballzFilmstrip(p);queueOddballzFilmstrip(p,box.field7fd3?'DroppedC':box.field7fd5?'DroppedA':'DroppedB');}
  box.field7fd5=0;
  if(edge.dropped||draw(w,101)<25){w.cursor(0,0);startOddballzPopBoxSong(box,w);if(box.speed>50)w.event(113);else songEvent(box,w);}
 }else if(edge.grabbed||edge.grabbedRight){
  if(!box.field7fd1){clearOddballzFilmstrip(p);queueOddballzFilmstrip(p,box.field7fd3?'GrabbedB':'GrabbedA');}
  stopOddballzPhysicalSound(box);
  if(edge.grabbed){w.cursor(4,1);w.resolveSprite(30).showTip(0x2343);if(box.field7fc7)w.event(118);w.event(111);}
 }
}

export function tickOddballzPopBox(box,w){
 const previous={...box.middle},edge=oddballzSpriteEdges(box);
 updateOddballzSprite(box,w.shell,w.stage,w.random);
 let moved=false;
 if(box.holder===null){
  const {shell}=w,r=box.rect,x=shell.x[0],y=shell.y[0];
  if(shell.rightDouble[0]&&x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom)shell.field4=2;
  updateSong(box,w,edge);
  if(box.field7fd3)moved=moveHead(box,w,previous);
  if(box.field7fcf){
   const dx=centre(r.left,r.right)-w.cat.middle.x,dy=centre(r.top,r.bottom)-w.cat.middle.y;
   if(edge.grabbed||Math.sqrt(Math.fround(dx*dx+dy*dy))<70)openOddballzPopBoxLid(box);
  }
 }else if(box.holder===w.cat)updateSong(box,w,edge);
 handEdges(box,w,edge);
 if(box.holder!==null)return;
 if(box.field7fc7&&!box.field7fd3&&!box.held&&!box.heldRight&&oddballzFilmstripIdle(box.player))queueOddballzFilmstrip(box.player,'PlayLoopA');
 const rect=stepOddballzFilmstrip(box.player,box.rect);
 if(rect||moved){
  setOddballzSpriteRect(box,rect??box.rect,w.stage);
  w.resolveSprite(37).updateFrame(box.rect,{left:box.field7f73,top:box.field7f75,right:box.field7f77,bottom:box.field7f79},box.field7f7d+box.field7f7b);
 }
 if(box.field7fd1&&box.player.current===box.player.strip.named('PopA1').index)releaseHead(box,w);
 Object.assign(box.clampRect,box.rect,{top:Math.max(box.rect.top,word(box.rect.bottom-55))});
}

// Jack +1c (1158:797d) suppresses the head on its first draw after launch.
export function drawOddballzPopBox(box,w,surface,clear,originX=0,originY=0){
 drawOddballzFrame(surface,box.player.strip.frames[box.player.current],box.rect.left-originX,box.rect.top-originY,clear);
 if(box.field7fd3){
  if(!box.field7fad)drawOddballzJackHead(w.resolveSprite(37),surface,w.scene.colours,originX,originY);
  box.field7fad=0;
 }
}
